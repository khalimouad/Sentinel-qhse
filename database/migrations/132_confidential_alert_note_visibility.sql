ALTER TABLE app.ethics_confidential_case_events ADD COLUMN reporter_visible boolean NOT NULL DEFAULT true;
DROP POLICY ethics_confidential_events_read ON app.ethics_confidential_case_events;
CREATE POLICY ethics_confidential_events_read ON app.ethics_confidential_case_events FOR SELECT USING(EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND
 (EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id AND m.user_id=identity.actor_id()) OR (c.reporter_id=identity.actor_id() AND ethics_confidential_case_events.reporter_visible))));
DROP POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events;
CREATE POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events FOR INSERT WITH CHECK(actor_id=identity.actor_id() AND EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND
 (EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id AND m.user_id=identity.actor_id()) OR
 (c.reporter_id=identity.actor_id() AND ethics_confidential_case_events.reporter_visible))));
GRANT SELECT ON app.ethics_confidential_case_events TO sentinelle_app;
GRANT INSERT(reporter_visible) ON app.ethics_confidential_case_events TO sentinelle_app;
