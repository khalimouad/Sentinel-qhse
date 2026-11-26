-- Confidential anticorruption cases are isolated from the ordinary ethics register.
CREATE TABLE app.ethics_confidential_cases(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),category text NOT NULL CHECK(category IN('bribery','conflict_of_interest','fraud','retaliation','other')),
 description text NOT NULL CHECK(length(btrim(description)) BETWEEN 1 AND 12000),reporter_id uuid,
 status text NOT NULL DEFAULT 'received' CHECK(status IN('received','triage','investigation','closed')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,reporter_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE TABLE app.ethics_confidential_case_members(
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,case_id uuid NOT NULL,user_id uuid NOT NULL,assigned_by uuid NOT NULL,assigned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(tenant_id,case_id,user_id),FOREIGN KEY(tenant_id,case_id,site_id) REFERENCES app.ethics_confidential_cases(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,user_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,assigned_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE TABLE app.ethics_confidential_case_events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,case_id uuid NOT NULL,actor_id uuid NOT NULL REFERENCES identity.users(id),
 operation text NOT NULL CHECK(operation IN('submitted','status_changed','note_added','investigator_assigned')),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=12000),occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,case_id,site_id) REFERENCES app.ethics_confidential_cases(tenant_id,id,site_id)
);
CREATE INDEX ethics_confidential_case_site_idx ON app.ethics_confidential_cases(tenant_id,site_id,created_at DESC,id);
CREATE INDEX ethics_confidential_member_user_idx ON app.ethics_confidential_case_members(tenant_id,user_id,case_id);
CREATE INDEX ethics_confidential_event_parent_idx ON app.ethics_confidential_case_events(tenant_id,case_id,occurred_at DESC,id);
ALTER TABLE app.ethics_confidential_cases ENABLE ROW LEVEL SECURITY; ALTER TABLE app.ethics_confidential_cases FORCE ROW LEVEL SECURITY;
ALTER TABLE app.ethics_confidential_case_members ENABLE ROW LEVEL SECURITY; ALTER TABLE app.ethics_confidential_case_members FORCE ROW LEVEL SECURITY;
ALTER TABLE app.ethics_confidential_case_events ENABLE ROW LEVEL SECURITY; ALTER TABLE app.ethics_confidential_case_events FORCE ROW LEVEL SECURITY;
CREATE POLICY ethics_confidential_case_read ON app.ethics_confidential_cases FOR SELECT USING(
 reporter_id=identity.actor_id() OR EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=ethics_confidential_cases.tenant_id AND m.case_id=ethics_confidential_cases.id AND m.user_id=identity.actor_id()));
CREATE POLICY ethics_confidential_case_create ON app.ethics_confidential_cases FOR INSERT WITH CHECK(
 identity.has_site_access(tenant_id,site_id) AND reporter_id=identity.actor_id());
CREATE POLICY ethics_confidential_case_investigator_update ON app.ethics_confidential_cases FOR UPDATE USING(
 EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=ethics_confidential_cases.tenant_id AND m.case_id=ethics_confidential_cases.id AND m.user_id=identity.actor_id()) AND identity.can_write_site(tenant_id,site_id))
 WITH CHECK(EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=ethics_confidential_cases.tenant_id AND m.case_id=ethics_confidential_cases.id AND m.user_id=identity.actor_id()) AND identity.can_write_site(tenant_id,site_id));
CREATE POLICY ethics_confidential_member_read ON app.ethics_confidential_case_members FOR SELECT USING(user_id=identity.actor_id() OR EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_members.tenant_id AND c.id=ethics_confidential_case_members.case_id AND c.reporter_id=identity.actor_id()));
CREATE POLICY ethics_confidential_member_assign ON app.ethics_confidential_case_members FOR INSERT WITH CHECK(
 assigned_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,user_id) AND EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_members.tenant_id AND c.id=ethics_confidential_case_members.case_id AND c.site_id=ethics_confidential_case_members.site_id AND c.reporter_id=identity.actor_id()));
CREATE POLICY ethics_confidential_events_read ON app.ethics_confidential_case_events FOR SELECT USING(EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND (c.reporter_id=identity.actor_id() OR EXISTS(
 SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id AND m.user_id=identity.actor_id()))));
CREATE POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events FOR INSERT WITH CHECK(actor_id=identity.actor_id() AND EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND (c.reporter_id=identity.actor_id() OR EXISTS(
 SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id AND m.user_id=identity.actor_id()))));
CREATE TRIGGER ethics_confidential_events_immutable BEFORE UPDATE OR DELETE ON app.ethics_confidential_case_events FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE FUNCTION app.guard_ethics_confidential_case() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.tenant_id<>OLD.tenant_id OR NEW.site_id<>OLD.site_id OR NEW.reporter_id IS DISTINCT FROM OLD.reporter_id OR NEW.title<>OLD.title OR NEW.category<>OLD.category OR NEW.description<>OLD.description THEN RAISE EXCEPTION 'Confidential report details cannot be rewritten' USING ERRCODE='23514'; END IF;
  IF NEW.status<>OLD.status THEN NEW.revision:=OLD.revision+1;NEW.updated_at:=clock_timestamp(); ELSE NEW.revision:=OLD.revision;NEW.updated_at:=OLD.updated_at; END IF;
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER ethics_confidential_case_guard BEFORE UPDATE ON app.ethics_confidential_cases FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_confidential_case();
REVOKE ALL ON app.ethics_confidential_cases,app.ethics_confidential_case_members,app.ethics_confidential_case_events FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_ethics_confidential_case() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,title,category,description,reporter_id) ON app.ethics_confidential_cases TO sentinelle_app;
GRANT SELECT,UPDATE(status,revision,updated_at) ON app.ethics_confidential_cases TO sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,case_id,user_id,assigned_by) ON app.ethics_confidential_case_members TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,case_id,actor_id,operation,note) ON app.ethics_confidential_case_events TO sentinelle_app;
