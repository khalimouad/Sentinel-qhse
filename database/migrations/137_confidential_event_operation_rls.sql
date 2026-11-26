DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM app.ethics_confidential_case_events WHERE operation='submitted' GROUP BY tenant_id,case_id HAVING count(*)>1) THEN
  RAISE EXCEPTION 'Duplicate initial confidential submission events require review before migration 137';
 END IF;
END $$;
CREATE UNIQUE INDEX ethics_confidential_case_single_submission_event ON app.ethics_confidential_case_events(tenant_id,case_id) WHERE operation='submitted';

DROP POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events;
CREATE POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events FOR INSERT WITH CHECK(
 actor_id=identity.actor_id() AND EXISTS(
  SELECT 1 FROM app.ethics_confidential_cases c
  WHERE c.tenant_id=ethics_confidential_case_events.tenant_id
   AND c.id=ethics_confidential_case_events.case_id
   AND c.site_id=ethics_confidential_case_events.site_id
   AND (
    (
     c.reporter_id=identity.actor_id()
     AND c.reporter_access_active
     AND (
      (c.status<>'closed' AND ethics_confidential_case_events.operation='note_added' AND ethics_confidential_case_events.reporter_visible)
      OR (c.status='received' AND ethics_confidential_case_events.operation='submitted')
     )
    )
    OR (
     c.reporter_id IS DISTINCT FROM identity.actor_id()
     AND app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id())
     AND (
      (c.status<>'closed' AND ethics_confidential_case_events.operation IN('status_changed','note_added','investigator_assigned'))
      OR (c.status='closed' AND ethics_confidential_case_events.operation IN('case_closed','reporter_access_revoked'))
      OR (c.status<>'closed' AND ethics_confidential_case_events.operation='reporter_access_revoked' AND NOT c.reporter_access_active)
     )
    )
   )
  )
 );
