CREATE TABLE app.safety_emergency_exercises(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,exercise_code text NOT NULL CHECK(length(btrim(exercise_code)) BETWEEN 1 AND 100),title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),scenario text NOT NULL CHECK(length(btrim(scenario)) BETWEEN 1 AND 3000),objectives text NOT NULL CHECK(length(btrim(objectives)) BETWEEN 1 AND 2000),planned_on date NOT NULL,
 status text NOT NULL CHECK(status IN('planned','completed','cancelled')),performed_on date,participants text NOT NULL DEFAULT '',objectives_met boolean,evacuation_seconds integer CHECK(evacuation_seconds BETWEEN 0 AND 86400),findings text NOT NULL DEFAULT '',action_id uuid REFERENCES app.actions(id),
 revision integer NOT NULL CHECK(revision>=1),supersedes_id uuid,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),event_by uuid NOT NULL,event_reason text NOT NULL CHECK(length(btrim(event_reason)) BETWEEN 1 AND 2000),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,event_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_emergency_exercises(tenant_id,id,site_id),
 CHECK((revision=1 AND supersedes_id IS NULL AND status='planned') OR (revision>1 AND supersedes_id IS NOT NULL AND status<>'planned')),
 CHECK((status='completed' AND performed_on IS NOT NULL AND length(btrim(participants))>0 AND objectives_met IS NOT NULL AND length(btrim(findings))>0) OR status<>'completed'),
 CHECK(status='completed' OR (performed_on IS NULL AND participants='' AND objectives_met IS NULL AND evacuation_seconds IS NULL AND findings='' AND action_id IS NULL))
);
CREATE UNIQUE INDEX safety_exercise_successor_idx ON app.safety_emergency_exercises(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_exercise_site_date_idx ON app.safety_emergency_exercises(tenant_id,site_id,planned_on DESC);
CREATE FUNCTION app.guard_safety_exercise_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_emergency_exercises%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.event_by<>identity.actor_id() OR (NEW.supersedes_id IS NULL AND NEW.created_by<>identity.actor_id()) THEN RAISE EXCEPTION 'Emergency exercise access denied' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':'||NEW.site_id::text||':'||NEW.exercise_code,0));
 IF NEW.supersedes_id IS NULL THEN IF NEW.status<>'planned' OR NEW.created_by<>identity.actor_id() OR EXISTS(SELECT 1 FROM app.safety_emergency_exercises x WHERE x.tenant_id=NEW.tenant_id AND x.site_id=NEW.site_id AND x.exercise_code=NEW.exercise_code AND NOT EXISTS(SELECT 1 FROM app.safety_emergency_exercises n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)) THEN RAISE EXCEPTION 'New exercise code must be unique on the site' USING ERRCODE='23505'; END IF;
 ELSE
  SELECT * INTO prior FROM app.safety_emergency_exercises WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM app.safety_emergency_exercises n WHERE n.tenant_id=NEW.tenant_id AND n.supersedes_id=prior.id) OR NEW.revision<>prior.revision+1 OR NEW.exercise_code<>prior.exercise_code OR NEW.title<>prior.title OR NEW.scenario<>prior.scenario OR NEW.objectives<>prior.objectives OR NEW.planned_on<>prior.planned_on OR NEW.created_by<>prior.created_by OR prior.status<>'planned' THEN RAISE EXCEPTION 'Invalid emergency exercise revision' USING ERRCODE='23514'; END IF;
  IF NEW.status='completed' AND NEW.performed_on<prior.planned_on THEN RAISE EXCEPTION 'Exercise completion cannot precede its planned date' USING ERRCODE='23514'; END IF;
  IF NEW.status='completed' AND NEW.action_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.actions a WHERE a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id AND a.id=NEW.action_id AND a.origin='Exercice SST' AND a.due_date>=NEW.performed_on AND identity.can_assign_site(NEW.tenant_id,NEW.site_id,a.owner_id)) THEN RAISE EXCEPTION 'Corrective action must be assigned on the exercise site and due after completion' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_exercise_insert_guard BEFORE INSERT ON app.safety_emergency_exercises FOR EACH ROW EXECUTE FUNCTION app.guard_safety_exercise_insert();
CREATE FUNCTION app.protect_safety_exercise_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Emergency exercise history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_exercise_immutable BEFORE UPDATE OR DELETE ON app.safety_emergency_exercises FOR EACH ROW EXECUTE FUNCTION app.protect_safety_exercise_history();
ALTER TABLE app.safety_emergency_exercises ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_emergency_exercises FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_exercise_read ON app.safety_emergency_exercises FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY safety_exercise_insert ON app.safety_emergency_exercises FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND event_by=identity.actor_id());
REVOKE ALL ON app.safety_emergency_exercises FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,exercise_code,title,scenario,objectives,planned_on,status,performed_on,participants,objectives_met,evacuation_seconds,findings,action_id,revision,supersedes_id,created_by,event_by,event_reason) ON app.safety_emergency_exercises TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_exercise_insert(),app.protect_safety_exercise_history() FROM PUBLIC,sentinelle_app;
