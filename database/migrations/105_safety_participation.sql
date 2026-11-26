CREATE TABLE app.safety_participation_records(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,signal_code text NOT NULL CHECK(length(btrim(signal_code)) BETWEEN 1 AND 100),signal_type text NOT NULL CHECK(signal_type IN('hazard','improvement')),title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),description text NOT NULL CHECK(length(btrim(description)) BETWEEN 1 AND 5000),work_unit text NOT NULL DEFAULT '' CHECK(length(work_unit)<=200),urgency text NOT NULL CHECK(urgency IN('routine','soon','immediate')),
 status text NOT NULL CHECK(status IN('submitted','acknowledged','actioned','closed')),response text NOT NULL DEFAULT '',action_id uuid REFERENCES app.actions(id),revision integer NOT NULL CHECK(revision>=1),supersedes_id uuid,
 reporter_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),event_by uuid NOT NULL,event_reason text NOT NULL CHECK(length(btrim(event_reason)) BETWEEN 1 AND 2000),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,reporter_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,event_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_participation_records(tenant_id,id,site_id),
 CHECK((revision=1 AND supersedes_id IS NULL AND status='submitted' AND response='' AND action_id IS NULL) OR (revision>1 AND supersedes_id IS NOT NULL AND status<>'submitted' AND length(btrim(response))>0)),CHECK((status='actioned' AND action_id IS NOT NULL) OR status<>'actioned')
);
CREATE UNIQUE INDEX safety_participation_successor_idx ON app.safety_participation_records(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_participation_site_status_idx ON app.safety_participation_records(tenant_id,site_id,status,created_at DESC);
CREATE INDEX safety_participation_reporter_idx ON app.safety_participation_records(tenant_id,reporter_id,created_at DESC);
CREATE FUNCTION app.guard_safety_participation_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_participation_records%ROWTYPE;
BEGIN
 IF NEW.event_by<>identity.actor_id() OR NOT identity.has_site_access(NEW.tenant_id,NEW.site_id) THEN RAISE EXCEPTION 'Safety participation access denied' USING ERRCODE='42501'; END IF;
 IF NEW.supersedes_id IS NULL THEN
  IF NEW.reporter_id<>identity.actor_id() OR NEW.event_by<>NEW.reporter_id OR NEW.status<>'submitted' THEN RAISE EXCEPTION 'Only the participant can submit a new signal' USING ERRCODE='42501'; END IF;
 ELSE
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) THEN RAISE EXCEPTION 'Only site managers can process participation signals' USING ERRCODE='42501'; END IF;
  SELECT * INTO prior FROM app.safety_participation_records WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM app.safety_participation_records n WHERE n.tenant_id=NEW.tenant_id AND n.supersedes_id=prior.id) OR NEW.revision<>prior.revision+1 OR NEW.signal_code<>prior.signal_code OR NEW.signal_type<>prior.signal_type OR NEW.title<>prior.title OR NEW.description<>prior.description OR NEW.work_unit<>prior.work_unit OR NEW.urgency<>prior.urgency OR NEW.reporter_id<>prior.reporter_id OR prior.status IN('actioned','closed') OR (NEW.action_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.actions a WHERE a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id AND a.id=NEW.action_id)) THEN RAISE EXCEPTION 'Invalid safety participation response' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_participation_insert_guard BEFORE INSERT ON app.safety_participation_records FOR EACH ROW EXECUTE FUNCTION app.guard_safety_participation_insert();
CREATE FUNCTION app.protect_safety_participation_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Safety participation history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_participation_immutable BEFORE UPDATE OR DELETE ON app.safety_participation_records FOR EACH ROW EXECUTE FUNCTION app.protect_safety_participation_history();
ALTER TABLE app.safety_participation_records ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_participation_records FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_participation_read ON app.safety_participation_records FOR SELECT USING(identity.has_site_access(tenant_id,site_id) AND (reporter_id=identity.actor_id() OR identity.can_write_site(tenant_id,site_id)));
CREATE POLICY safety_participation_insert ON app.safety_participation_records FOR INSERT WITH CHECK(identity.has_site_access(tenant_id,site_id) AND event_by=identity.actor_id() AND (reporter_id=identity.actor_id() OR identity.can_write_site(tenant_id,site_id)));
REVOKE ALL ON app.safety_participation_records FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,signal_code,signal_type,title,description,work_unit,urgency,status,response,action_id,revision,supersedes_id,reporter_id,event_by,event_reason) ON app.safety_participation_records TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_participation_insert(),app.protect_safety_participation_history() FROM PUBLIC,sentinelle_app;
