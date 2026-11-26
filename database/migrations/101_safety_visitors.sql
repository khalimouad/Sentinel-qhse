CREATE TABLE app.safety_visits(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,visit_number text NOT NULL CHECK(length(btrim(visit_number)) BETWEEN 1 AND 100),
 company_name text NOT NULL CHECK(length(btrim(company_name)) BETWEEN 1 AND 300),visitor_name text NOT NULL CHECK(length(btrim(visitor_name)) BETWEEN 1 AND 200),host_id uuid NOT NULL,
 purpose text NOT NULL CHECK(length(btrim(purpose)) BETWEEN 1 AND 2000),emergency_instructions text NOT NULL CHECK(length(btrim(emergency_instructions)) BETWEEN 1 AND 2000),
 instructions_acknowledged boolean NOT NULL DEFAULT false,planned_from timestamptz NOT NULL,planned_until timestamptz NOT NULL,checked_in_at timestamptz,checked_out_at timestamptz,
 status text NOT NULL CHECK(status IN('scheduled','checked_in','completed','cancelled')),revision integer NOT NULL CHECK(revision>=1),supersedes_id uuid,
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),event_by uuid NOT NULL,event_reason text NOT NULL DEFAULT '' CHECK(length(event_reason)<=1000),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,host_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,event_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_visits(tenant_id,id,site_id),CHECK(planned_until>planned_from),
 CHECK((revision=1 AND supersedes_id IS NULL) OR (revision>1 AND supersedes_id IS NOT NULL)),CHECK((status='checked_in' AND checked_in_at IS NOT NULL AND checked_out_at IS NULL) OR status<>'checked_in'),
 CHECK((status='completed' AND checked_in_at IS NOT NULL AND checked_out_at IS NOT NULL AND checked_out_at>=checked_in_at) OR (status<>'completed' AND checked_out_at IS NULL)),
 CHECK(status NOT IN('checked_in','completed') OR instructions_acknowledged)
);
CREATE UNIQUE INDEX safety_visit_successor_idx ON app.safety_visits(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_visit_site_time_idx ON app.safety_visits(tenant_id,site_id,planned_from DESC);
CREATE FUNCTION app.guard_safety_visit_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_visits%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.host_id) OR (NEW.supersedes_id IS NULL AND NEW.created_by<>identity.actor_id()) OR NEW.event_by<>identity.actor_id() THEN RAISE EXCEPTION 'Visitor log access denied' USING ERRCODE='42501'; END IF;
 IF NEW.supersedes_id IS NULL THEN IF NEW.status<>'scheduled' OR NEW.revision<>1 OR NEW.checked_in_at IS NOT NULL OR NEW.checked_out_at IS NOT NULL THEN RAISE EXCEPTION 'Invalid new visitor entry' USING ERRCODE='23514'; END IF;
 ELSE
  SELECT * INTO prior FROM app.safety_visits WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR length(btrim(NEW.event_reason))=0 OR NEW.revision<>prior.revision+1 OR NEW.visit_number<>prior.visit_number OR NEW.created_by<>prior.created_by OR NEW.company_name<>prior.company_name OR NEW.visitor_name<>prior.visitor_name OR NEW.host_id<>prior.host_id OR NEW.purpose<>prior.purpose OR NEW.emergency_instructions<>prior.emergency_instructions OR NEW.planned_from<>prior.planned_from OR NEW.planned_until<>prior.planned_until OR NEW.instructions_acknowledged<prior.instructions_acknowledged THEN RAISE EXCEPTION 'Visitor entry history mismatch' USING ERRCODE='23514'; END IF;
  IF prior.status='scheduled' AND NEW.status='checked_in' AND NEW.instructions_acknowledged AND NEW.checked_in_at IS NOT NULL AND NEW.checked_out_at IS NULL THEN NULL;
  ELSIF prior.status='checked_in' AND NEW.status='completed' AND NEW.checked_in_at=prior.checked_in_at AND NEW.checked_out_at IS NOT NULL AND NEW.checked_out_at>=prior.checked_in_at THEN NULL;
  ELSIF prior.status='scheduled' AND NEW.status='cancelled' AND NEW.checked_in_at IS NULL AND NEW.checked_out_at IS NULL THEN NULL;
  ELSE RAISE EXCEPTION 'Invalid visitor entry transition' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_visit_insert_guard BEFORE INSERT ON app.safety_visits FOR EACH ROW EXECUTE FUNCTION app.guard_safety_visit_insert();
CREATE FUNCTION app.protect_safety_visit_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Visitor log history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_visit_immutable BEFORE UPDATE OR DELETE ON app.safety_visits FOR EACH ROW EXECUTE FUNCTION app.protect_safety_visit_history();
ALTER TABLE app.safety_visits ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_visits FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_visit_read ON app.safety_visits FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY safety_visit_insert ON app.safety_visits FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,host_id) AND event_by=identity.actor_id());
REVOKE ALL ON app.safety_visits FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,visit_number,company_name,visitor_name,host_id,purpose,emergency_instructions,instructions_acknowledged,planned_from,planned_until,checked_in_at,checked_out_at,status,revision,supersedes_id,created_by,event_by,event_reason) ON app.safety_visits TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_visit_insert(),app.protect_safety_visit_history() FROM PUBLIC,sentinelle_app;
