ALTER TABLE app.ethics_confidential_cases ADD COLUMN reporter_access_active boolean NOT NULL DEFAULT true;
ALTER TABLE app.ethics_confidential_case_events DROP CONSTRAINT ethics_confidential_case_events_operation_check;
ALTER TABLE app.ethics_confidential_case_events ADD CONSTRAINT ethics_confidential_case_events_operation_check
 CHECK(operation IN('submitted','status_changed','note_added','investigator_assigned','reporter_access_revoked'));

CREATE OR REPLACE FUNCTION app.guard_ethics_confidential_case() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.tenant_id<>OLD.tenant_id OR NEW.site_id<>OLD.site_id OR NEW.reporter_id IS DISTINCT FROM OLD.reporter_id OR NEW.title<>OLD.title OR NEW.category<>OLD.category OR NEW.description<>OLD.description THEN
  RAISE EXCEPTION 'Confidential report details cannot be rewritten' USING ERRCODE='23514';
 END IF;
 IF OLD.reporter_access_active=false AND NEW.reporter_access_active=true THEN RAISE EXCEPTION 'Reporter access revocation is permanent' USING ERRCODE='23514'; END IF;
 IF NEW.status<>OLD.status OR NEW.reporter_access_active<>OLD.reporter_access_active THEN NEW.revision:=OLD.revision+1;NEW.updated_at:=clock_timestamp();
 ELSE NEW.revision:=OLD.revision;NEW.updated_at:=OLD.updated_at; END IF;
 RETURN NEW;
END $$;

DROP POLICY ethics_confidential_case_read ON app.ethics_confidential_cases;
CREATE POLICY ethics_confidential_case_read ON app.ethics_confidential_cases FOR SELECT USING(
 (reporter_id=identity.actor_id() AND reporter_access_active) OR EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=ethics_confidential_cases.tenant_id AND m.case_id=ethics_confidential_cases.id AND m.user_id=identity.actor_id()));
DROP POLICY ethics_confidential_member_read ON app.ethics_confidential_case_members;
CREATE POLICY ethics_confidential_member_read ON app.ethics_confidential_case_members FOR SELECT USING(user_id=identity.actor_id() OR EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_members.tenant_id AND c.id=ethics_confidential_case_members.case_id AND c.reporter_id=identity.actor_id() AND c.reporter_access_active));
DROP POLICY ethics_confidential_member_assign ON app.ethics_confidential_case_members;
CREATE POLICY ethics_confidential_member_assign ON app.ethics_confidential_case_members FOR INSERT WITH CHECK(
 assigned_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,user_id) AND EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_members.tenant_id AND c.id=ethics_confidential_case_members.case_id AND c.site_id=ethics_confidential_case_members.site_id
 AND ((c.reporter_id=identity.actor_id() AND c.reporter_access_active) OR app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id()))));
DROP POLICY ethics_confidential_events_read ON app.ethics_confidential_case_events;
CREATE POLICY ethics_confidential_events_read ON app.ethics_confidential_case_events FOR SELECT USING(EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND
 (app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id()) OR (c.reporter_id=identity.actor_id() AND c.reporter_access_active AND ethics_confidential_case_events.reporter_visible))));
DROP POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events;
CREATE POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events FOR INSERT WITH CHECK(actor_id=identity.actor_id() AND EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND
 (app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id()) OR (c.reporter_id=identity.actor_id() AND c.reporter_access_active AND ethics_confidential_case_events.reporter_visible))));
GRANT SELECT ON app.ethics_confidential_cases TO sentinelle_app;
GRANT UPDATE(reporter_access_active) ON app.ethics_confidential_cases TO sentinelle_app;
