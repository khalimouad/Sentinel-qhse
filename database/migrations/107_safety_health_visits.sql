CREATE FUNCTION app.has_active_occupational_health_authorization(target_tenant uuid,target_site uuid,target_member uuid,target_date date) RETURNS boolean
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM app.competency_records c WHERE c.tenant_id=$1 AND c.site_id=$2 AND c.member_id=$3 AND c.record_type='authorization' AND lower(btrim(c.competency))='médecine du travail' AND c.completed_on<=$4 AND c.valid_until IS NOT NULL AND c.valid_until>=$4
  AND NOT EXISTS(SELECT 1 FROM app.competency_records n WHERE n.tenant_id=c.tenant_id AND n.site_id=c.site_id AND n.member_id=c.member_id AND n.record_type='authorization' AND lower(btrim(n.competency))=lower(btrim(c.competency)) AND (n.completed_on,n.created_at,n.id)>(c.completed_on,c.created_at,c.id)))
$$;
REVOKE ALL ON FUNCTION app.has_active_occupational_health_authorization(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.has_active_occupational_health_authorization(uuid,uuid,uuid,date) TO sentinelle_app;

CREATE TABLE app.safety_health_appointments(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,employee_id uuid NOT NULL,provider_id uuid NOT NULL,appointment_on date NOT NULL,
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,employee_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,provider_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK(employee_id<>provider_id)
);
CREATE INDEX safety_health_appointment_site_date_idx ON app.safety_health_appointments(tenant_id,site_id,appointment_on);
CREATE INDEX safety_health_appointment_employee_idx ON app.safety_health_appointments(tenant_id,employee_id,appointment_on);

CREATE TABLE app.safety_health_assessments(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,appointment_id uuid NOT NULL,employee_id uuid NOT NULL,provider_id uuid NOT NULL,
 assessed_on date NOT NULL,fitness_status text NOT NULL CHECK(fitness_status IN('fit','fit_with_restrictions','temporarily_unfit','unfit')),valid_until date NOT NULL,
 revision integer NOT NULL CHECK(revision>=1),supersedes_id uuid,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),UNIQUE(tenant_id,appointment_id,revision),FOREIGN KEY(tenant_id,appointment_id,site_id) REFERENCES app.safety_health_appointments(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,employee_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,provider_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_health_assessments(tenant_id,id,site_id),
 CHECK(assessed_on<=valid_until),CHECK((revision=1 AND supersedes_id IS NULL) OR (revision>1 AND supersedes_id IS NOT NULL))
);
CREATE UNIQUE INDEX safety_health_assessment_successor_idx ON app.safety_health_assessments(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_health_assessment_employee_idx ON app.safety_health_assessments(tenant_id,employee_id,assessed_on DESC);

CREATE TABLE app.safety_health_appointment_events(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,appointment_id uuid NOT NULL,event_kind text NOT NULL CHECK(event_kind IN('completed','cancelled')),
 event_note text NOT NULL DEFAULT '' CHECK(event_note IN('','rescheduled','employee_unavailable','provider_unavailable','other')),event_by uuid NOT NULL,event_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(tenant_id,appointment_id),
 FOREIGN KEY(tenant_id,appointment_id,site_id) REFERENCES app.safety_health_appointments(tenant_id,id,site_id),FOREIGN KEY(tenant_id,event_by) REFERENCES identity.memberships(tenant_id,user_id)
);

CREATE FUNCTION app.guard_safety_health_appointment_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.created_by<>identity.actor_id() OR NOT identity.can_assign_site(NEW.tenant_id,NEW.site_id,NEW.employee_id) OR NOT identity.can_assign_site(NEW.tenant_id,NEW.site_id,NEW.provider_id) OR NOT app.has_active_occupational_health_authorization(NEW.tenant_id,NEW.site_id,NEW.provider_id,NEW.appointment_on) THEN RAISE EXCEPTION 'Appointment requires a site member and a currently authorized occupational health provider' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_health_appointment_insert_guard BEFORE INSERT ON app.safety_health_appointments FOR EACH ROW EXECUTE FUNCTION app.guard_safety_health_appointment_insert();
CREATE FUNCTION app.protect_safety_health_appointment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Health appointment schedule is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_health_appointment_immutable BEFORE UPDATE OR DELETE ON app.safety_health_appointments FOR EACH ROW EXECUTE FUNCTION app.protect_safety_health_appointment();

CREATE FUNCTION app.guard_safety_health_assessment_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE appointment app.safety_health_appointments%ROWTYPE;prior app.safety_health_assessments%ROWTYPE;
BEGIN
 SELECT * INTO appointment FROM app.safety_health_appointments WHERE tenant_id=NEW.tenant_id AND site_id=NEW.site_id AND id=NEW.appointment_id;
 IF NOT FOUND OR NEW.employee_id<>appointment.employee_id OR NEW.provider_id<>appointment.provider_id OR NEW.provider_id<>identity.actor_id() OR NEW.created_by<>identity.actor_id() OR NOT identity.can_assign_site(NEW.tenant_id,NEW.site_id,NEW.provider_id) OR NEW.assessed_on<appointment.appointment_on OR NEW.assessed_on>(statement_timestamp() AT TIME ZONE 'UTC')::date OR NEW.valid_until<NEW.assessed_on OR NOT app.has_active_occupational_health_authorization(NEW.tenant_id,NEW.site_id,NEW.provider_id,NEW.assessed_on) OR EXISTS(SELECT 1 FROM app.safety_health_appointment_events e WHERE e.tenant_id=NEW.tenant_id AND e.appointment_id=NEW.appointment_id AND e.event_kind='cancelled') THEN RAISE EXCEPTION 'Assessment requires the assigned authorized provider with current site access and a valid appointment' USING ERRCODE='42501'; END IF;
 IF NEW.supersedes_id IS NULL THEN IF NEW.revision<>1 OR EXISTS(SELECT 1 FROM app.safety_health_assessments x WHERE x.tenant_id=NEW.tenant_id AND x.appointment_id=NEW.appointment_id) THEN RAISE EXCEPTION 'Appointment already has an assessment' USING ERRCODE='23505'; END IF;
 ELSE
  SELECT * INTO prior FROM app.safety_health_assessments WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR prior.appointment_id<>NEW.appointment_id OR prior.employee_id<>NEW.employee_id OR prior.provider_id<>NEW.provider_id OR NEW.revision<>prior.revision+1 OR EXISTS(SELECT 1 FROM app.safety_health_assessments n WHERE n.tenant_id=NEW.tenant_id AND n.supersedes_id=prior.id) THEN RAISE EXCEPTION 'Invalid health assessment revision chain' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_health_assessment_insert_guard BEFORE INSERT ON app.safety_health_assessments FOR EACH ROW EXECUTE FUNCTION app.guard_safety_health_assessment_insert();
CREATE FUNCTION app.protect_safety_health_assessment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Health assessment history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_health_assessment_immutable BEFORE UPDATE OR DELETE ON app.safety_health_assessments FOR EACH ROW EXECUTE FUNCTION app.protect_safety_health_assessment();
CREATE FUNCTION app.record_safety_health_assessment_completion() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.revision=1 THEN INSERT INTO app.safety_health_appointment_events(id,tenant_id,site_id,appointment_id,event_kind,event_by) VALUES(gen_random_uuid(),NEW.tenant_id,NEW.site_id,NEW.appointment_id,'completed',NEW.provider_id); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_health_assessment_completion AFTER INSERT ON app.safety_health_assessments FOR EACH ROW EXECUTE FUNCTION app.record_safety_health_assessment_completion();

CREATE FUNCTION app.guard_safety_health_appointment_event() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE appointment app.safety_health_appointments%ROWTYPE;
BEGIN
 SELECT * INTO appointment FROM app.safety_health_appointments WHERE tenant_id=NEW.tenant_id AND site_id=NEW.site_id AND id=NEW.appointment_id;
 IF NOT FOUND OR NEW.event_by<>identity.actor_id() THEN RAISE EXCEPTION 'Invalid health appointment event' USING ERRCODE='42501'; END IF;
 IF NEW.event_kind='cancelled' AND (NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR EXISTS(SELECT 1 FROM app.safety_health_assessments a WHERE a.tenant_id=NEW.tenant_id AND a.appointment_id=NEW.appointment_id)) THEN RAISE EXCEPTION 'Only managers may cancel an appointment without a completed assessment' USING ERRCODE='42501'; END IF;
 IF NEW.event_kind='completed' AND (NEW.event_note<>'' OR NEW.event_by<>appointment.provider_id OR NOT EXISTS(SELECT 1 FROM app.safety_health_assessments a WHERE a.tenant_id=NEW.tenant_id AND a.appointment_id=NEW.appointment_id AND NOT EXISTS(SELECT 1 FROM app.safety_health_assessments n WHERE n.tenant_id=a.tenant_id AND n.supersedes_id=a.id))) THEN RAISE EXCEPTION 'Appointment completion requires its assigned provider assessment' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_health_appointment_event_guard BEFORE INSERT ON app.safety_health_appointment_events FOR EACH ROW EXECUTE FUNCTION app.guard_safety_health_appointment_event();
CREATE FUNCTION app.protect_safety_health_appointment_event() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Health appointment events are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_health_appointment_event_immutable BEFORE UPDATE OR DELETE ON app.safety_health_appointment_events FOR EACH ROW EXECUTE FUNCTION app.protect_safety_health_appointment_event();

ALTER TABLE app.safety_health_appointments ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_health_appointments FORCE ROW LEVEL SECURITY;
ALTER TABLE app.safety_health_assessments ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_health_assessments FORCE ROW LEVEL SECURITY;
ALTER TABLE app.safety_health_appointment_events ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_health_appointment_events FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_health_appointment_read ON app.safety_health_appointments FOR SELECT USING(identity.can_write_site(tenant_id,site_id) OR employee_id=identity.actor_id() OR provider_id=identity.actor_id());
CREATE POLICY safety_health_appointment_insert ON app.safety_health_appointments FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id());
CREATE POLICY safety_health_assessment_read ON app.safety_health_assessments FOR SELECT USING(employee_id=identity.actor_id() OR provider_id=identity.actor_id());
CREATE POLICY safety_health_assessment_insert ON app.safety_health_assessments FOR INSERT WITH CHECK(provider_id=identity.actor_id() AND created_by=identity.actor_id());
CREATE POLICY safety_health_appointment_event_read ON app.safety_health_appointment_events FOR SELECT USING(identity.can_write_site(tenant_id,site_id) OR EXISTS(SELECT 1 FROM app.safety_health_appointments a WHERE a.tenant_id=safety_health_appointment_events.tenant_id AND a.site_id=safety_health_appointment_events.site_id AND a.id=safety_health_appointment_events.appointment_id AND (a.employee_id=identity.actor_id() OR a.provider_id=identity.actor_id())));
CREATE POLICY safety_health_appointment_event_insert ON app.safety_health_appointment_events FOR INSERT WITH CHECK(event_by=identity.actor_id() AND (identity.can_write_site(tenant_id,site_id) OR EXISTS(SELECT 1 FROM app.safety_health_appointments a WHERE a.tenant_id=safety_health_appointment_events.tenant_id AND a.site_id=safety_health_appointment_events.site_id AND a.id=safety_health_appointment_events.appointment_id AND a.provider_id=identity.actor_id())));
REVOKE ALL ON app.safety_health_appointments,app.safety_health_assessments,app.safety_health_appointment_events FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,employee_id,provider_id,appointment_on,created_by) ON app.safety_health_appointments TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,appointment_id,employee_id,provider_id,assessed_on,fitness_status,valid_until,revision,supersedes_id,created_by) ON app.safety_health_assessments TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,appointment_id,event_kind,event_note,event_by) ON app.safety_health_appointment_events TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_health_appointment_insert(),app.protect_safety_health_appointment(),app.guard_safety_health_assessment_insert(),app.protect_safety_health_assessment(),app.record_safety_health_assessment_completion(),app.guard_safety_health_appointment_event(),app.protect_safety_health_appointment_event() FROM PUBLIC,sentinelle_app;
