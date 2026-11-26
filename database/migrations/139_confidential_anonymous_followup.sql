ALTER TABLE app.ethics_confidential_cases
 ADD COLUMN reporter_access_code_hash text,
 ADD COLUMN reporter_access_code_expires_at timestamptz,
 ADD CONSTRAINT ethics_confidential_case_reporter_code_hash_format
  CHECK(reporter_access_code_hash IS NULL OR reporter_access_code_hash ~ '^[0-9a-f]{64}$'),
 ADD CONSTRAINT ethics_confidential_case_reporter_code_pair
  CHECK((reporter_access_code_hash IS NULL)=(reporter_access_code_expires_at IS NULL));
GRANT INSERT(reporter_access_code_hash,reporter_access_code_expires_at) ON app.ethics_confidential_cases TO sentinelle_app;

CREATE FUNCTION app.guard_ethics_confidential_reporter_code() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF NEW.reporter_access_code_hash IS DISTINCT FROM OLD.reporter_access_code_hash OR NEW.reporter_access_code_expires_at IS DISTINCT FROM OLD.reporter_access_code_expires_at THEN
  RAISE EXCEPTION 'Anonymous follow-up credentials are immutable' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.guard_ethics_confidential_reporter_code() FROM PUBLIC,sentinelle_app;
CREATE TRIGGER ethics_confidential_reporter_code_guard BEFORE UPDATE OF reporter_access_code_hash,reporter_access_code_expires_at ON app.ethics_confidential_cases FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_confidential_reporter_code();

DROP POLICY ethics_confidential_case_read ON app.ethics_confidential_cases;
CREATE POLICY ethics_confidential_case_read ON app.ethics_confidential_cases FOR SELECT USING(
 (reporter_id=identity.actor_id() AND reporter_access_active)
 OR app.is_ethics_confidential_investigator(tenant_id,id,identity.actor_id())
 OR (intake_link_id IS NOT NULL AND EXISTS(SELECT 1 FROM app.ethics_confidential_intake_links l WHERE l.tenant_id=ethics_confidential_cases.tenant_id AND l.id=ethics_confidential_cases.intake_link_id AND l.token_hash=current_setting('app.confidential_intake_token_hash',true) AND l.revoked_at IS NULL AND l.expires_at>clock_timestamp()))
 OR (reporter_id IS NULL AND reporter_access_active AND reporter_access_code_hash=current_setting('app.confidential_tracking_token_hash',true) AND reporter_access_code_expires_at>clock_timestamp())
);

DROP POLICY ethics_confidential_events_read ON app.ethics_confidential_case_events;
CREATE POLICY ethics_confidential_events_read ON app.ethics_confidential_case_events FOR SELECT USING(EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND
 (app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id())
  OR (c.reporter_id=identity.actor_id() AND c.reporter_access_active AND ethics_confidential_case_events.reporter_visible)
  OR (c.reporter_id IS NULL AND c.reporter_access_active AND c.reporter_access_code_hash=current_setting('app.confidential_tracking_token_hash',true) AND c.reporter_access_code_expires_at>clock_timestamp() AND ethics_confidential_case_events.reporter_visible))));

CREATE POLICY ethics_confidential_events_followup_append ON app.ethics_confidential_case_events FOR INSERT WITH CHECK(
 actor_id IS NULL AND actor_label='Déclarant anonyme' AND operation='note_added' AND reporter_visible AND EXISTS(
  SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND c.site_id=ethics_confidential_case_events.site_id
   AND c.reporter_id IS NULL AND c.status<>'closed' AND c.reporter_access_active
   AND c.reporter_access_code_hash=current_setting('app.confidential_tracking_token_hash',true)
   AND c.reporter_access_code_expires_at>clock_timestamp()));

CREATE TABLE app.ethics_confidential_followup_daily_limits(
 tenant_id uuid NOT NULL,case_id uuid NOT NULL,day_utc date NOT NULL,replies integer NOT NULL DEFAULT 0 CHECK(replies BETWEEN 0 AND 20),
 PRIMARY KEY(tenant_id,case_id,day_utc),FOREIGN KEY(case_id) REFERENCES app.ethics_confidential_cases(id) ON DELETE CASCADE
);
ALTER TABLE app.ethics_confidential_followup_daily_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ethics_confidential_followup_daily_limits FORCE ROW LEVEL SECURITY;
CREATE POLICY ethics_confidential_followup_limit_public ON app.ethics_confidential_followup_daily_limits FOR ALL USING(EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_followup_daily_limits.tenant_id AND c.id=ethics_confidential_followup_daily_limits.case_id AND c.reporter_id IS NULL AND c.reporter_access_active AND c.reporter_access_code_hash=current_setting('app.confidential_tracking_token_hash',true) AND c.reporter_access_code_expires_at>clock_timestamp())) WITH CHECK(EXISTS(
 SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_followup_daily_limits.tenant_id AND c.id=ethics_confidential_followup_daily_limits.case_id AND c.reporter_id IS NULL AND c.reporter_access_active AND c.reporter_access_code_hash=current_setting('app.confidential_tracking_token_hash',true) AND c.reporter_access_code_expires_at>clock_timestamp()));
GRANT SELECT,INSERT(tenant_id,case_id,day_utc,replies),UPDATE(replies) ON app.ethics_confidential_followup_daily_limits TO sentinelle_app;
COMMENT ON COLUMN app.ethics_confidential_cases.reporter_access_code_hash IS 'One-time-issued anonymous follow-up capability hash; revoked with reporter_access_active.';
COMMENT ON TABLE app.ethics_confidential_followup_daily_limits IS 'Per-case UTC throttle for anonymous follow-up replies; no reporter IP or identity is stored.';
