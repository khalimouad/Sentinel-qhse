CREATE TABLE app.ethics_confidential_intake_links(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,
 investigator_id uuid NOT NULL,created_by uuid NOT NULL,token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),expires_at timestamptz NOT NULL,
 revoked_at timestamptz,revoked_by uuid,revoke_reason text,
 UNIQUE(tenant_id,id),UNIQUE(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,investigator_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,revoked_by) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK(expires_at>created_at),CHECK(revoke_reason IS NULL OR length(btrim(revoke_reason)) BETWEEN 1 AND 4000),
 CHECK((revoked_at IS NULL AND revoked_by IS NULL AND revoke_reason IS NULL) OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revoke_reason IS NOT NULL))
);
CREATE FUNCTION app.guard_ethics_confidential_intake_link() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF NEW.tenant_id<>OLD.tenant_id OR NEW.site_id<>OLD.site_id OR NEW.investigator_id<>OLD.investigator_id OR NEW.created_by<>OLD.created_by OR NEW.token_hash<>OLD.token_hash OR NEW.expires_at<>OLD.expires_at OR NEW.created_at<>OLD.created_at THEN RAISE EXCEPTION 'Confidential intake link details are immutable' USING ERRCODE='23514'; END IF;
 IF OLD.revoked_at IS NOT NULL AND (NEW.revoked_at IS DISTINCT FROM OLD.revoked_at OR NEW.revoked_by IS DISTINCT FROM OLD.revoked_by OR NEW.revoke_reason IS DISTINCT FROM OLD.revoke_reason) THEN RAISE EXCEPTION 'Confidential intake link revocation is permanent' USING ERRCODE='23514'; END IF;
 IF OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL AND (NEW.revoked_by IS NULL OR NEW.revoke_reason IS NULL OR btrim(NEW.revoke_reason)='') THEN RAISE EXCEPTION 'A revocation reason is required' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION app.guard_ethics_confidential_intake_link() FROM PUBLIC,sentinelle_app;
CREATE TRIGGER ethics_confidential_intake_link_guard BEFORE UPDATE ON app.ethics_confidential_intake_links FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_confidential_intake_link();
CREATE INDEX ethics_confidential_intake_active_idx ON app.ethics_confidential_intake_links(token_hash,expires_at) WHERE revoked_at IS NULL;
ALTER TABLE app.ethics_confidential_intake_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ethics_confidential_intake_links FORCE ROW LEVEL SECURITY;
CREATE POLICY ethics_confidential_intake_manage_read ON app.ethics_confidential_intake_links FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY ethics_confidential_intake_manage_insert ON app.ethics_confidential_intake_links FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,investigator_id));
CREATE POLICY ethics_confidential_intake_manage_revoke ON app.ethics_confidential_intake_links FOR UPDATE USING(identity.can_write_site(tenant_id,site_id)) WITH CHECK(identity.can_write_site(tenant_id,site_id));
CREATE POLICY ethics_confidential_intake_public_read ON app.ethics_confidential_intake_links FOR SELECT USING(token_hash=current_setting('app.confidential_intake_token_hash',true) AND revoked_at IS NULL AND expires_at>clock_timestamp());
GRANT SELECT,INSERT(id,tenant_id,site_id,investigator_id,created_by,token_hash,expires_at),UPDATE(revoked_at,revoked_by,revoke_reason) ON app.ethics_confidential_intake_links TO sentinelle_app;

ALTER TABLE app.ethics_confidential_cases ADD COLUMN intake_link_id uuid;
ALTER TABLE app.ethics_confidential_cases ADD CONSTRAINT ethics_confidential_case_intake_link_fk FOREIGN KEY(tenant_id,intake_link_id,site_id) REFERENCES app.ethics_confidential_intake_links(tenant_id,id,site_id);
GRANT INSERT(intake_link_id) ON app.ethics_confidential_cases TO sentinelle_app;
CREATE FUNCTION app.guard_ethics_confidential_case_intake_link() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF NEW.intake_link_id IS DISTINCT FROM OLD.intake_link_id THEN RAISE EXCEPTION 'Confidential intake link attribution is immutable' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION app.guard_ethics_confidential_case_intake_link() FROM PUBLIC,sentinelle_app;
CREATE TRIGGER ethics_confidential_case_intake_link_guard BEFORE UPDATE OF intake_link_id ON app.ethics_confidential_cases FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_confidential_case_intake_link();

DROP POLICY ethics_confidential_case_read ON app.ethics_confidential_cases;
CREATE POLICY ethics_confidential_case_read ON app.ethics_confidential_cases FOR SELECT USING(
 (reporter_id=identity.actor_id() AND reporter_access_active)
 OR app.is_ethics_confidential_investigator(tenant_id,id,identity.actor_id())
 OR (intake_link_id IS NOT NULL AND EXISTS(SELECT 1 FROM app.ethics_confidential_intake_links l WHERE l.tenant_id=ethics_confidential_cases.tenant_id AND l.id=ethics_confidential_cases.intake_link_id AND l.token_hash=current_setting('app.confidential_intake_token_hash',true) AND l.revoked_at IS NULL AND l.expires_at>clock_timestamp())));

CREATE TABLE app.ethics_confidential_intake_daily_limits(
 tenant_id uuid NOT NULL,link_id uuid NOT NULL,day_utc date NOT NULL,submissions integer NOT NULL DEFAULT 0 CHECK(submissions BETWEEN 0 AND 30),
 PRIMARY KEY(tenant_id,link_id,day_utc),FOREIGN KEY(tenant_id,link_id) REFERENCES app.ethics_confidential_intake_links(tenant_id,id) ON DELETE CASCADE
);
ALTER TABLE app.ethics_confidential_intake_daily_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ethics_confidential_intake_daily_limits FORCE ROW LEVEL SECURITY;
CREATE POLICY ethics_confidential_intake_limit_public ON app.ethics_confidential_intake_daily_limits FOR ALL USING(EXISTS(
 SELECT 1 FROM app.ethics_confidential_intake_links l WHERE l.tenant_id=ethics_confidential_intake_daily_limits.tenant_id AND l.id=ethics_confidential_intake_daily_limits.link_id AND l.token_hash=current_setting('app.confidential_intake_token_hash',true) AND l.revoked_at IS NULL AND l.expires_at>clock_timestamp())) WITH CHECK(EXISTS(
 SELECT 1 FROM app.ethics_confidential_intake_links l WHERE l.tenant_id=ethics_confidential_intake_daily_limits.tenant_id AND l.id=ethics_confidential_intake_daily_limits.link_id AND l.token_hash=current_setting('app.confidential_intake_token_hash',true) AND l.revoked_at IS NULL AND l.expires_at>clock_timestamp()));
GRANT SELECT,INSERT(tenant_id,link_id,day_utc,submissions),UPDATE(submissions) ON app.ethics_confidential_intake_daily_limits TO sentinelle_app;

DROP POLICY ethics_confidential_case_create ON app.ethics_confidential_cases;
CREATE POLICY ethics_confidential_case_create ON app.ethics_confidential_cases FOR INSERT WITH CHECK(
 (identity.has_site_access(tenant_id,site_id) AND reporter_id=identity.actor_id())
 OR (reporter_id IS NULL AND intake_link_id IS NOT NULL AND EXISTS(SELECT 1 FROM app.ethics_confidential_intake_links l WHERE l.tenant_id=ethics_confidential_cases.tenant_id AND l.id=ethics_confidential_cases.intake_link_id AND l.site_id=ethics_confidential_cases.site_id AND l.token_hash=current_setting('app.confidential_intake_token_hash',true) AND l.revoked_at IS NULL AND l.expires_at>clock_timestamp()))
);

DROP POLICY ethics_confidential_member_assign ON app.ethics_confidential_case_members;
CREATE POLICY ethics_confidential_member_assign ON app.ethics_confidential_case_members FOR INSERT WITH CHECK(
 (assigned_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,user_id) AND EXISTS(
  SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_members.tenant_id AND c.id=ethics_confidential_case_members.case_id AND c.site_id=ethics_confidential_case_members.site_id AND c.status<>'closed'
  AND ((c.reporter_id=identity.actor_id() AND c.reporter_access_active) OR app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id()))))
 OR EXISTS(SELECT 1 FROM app.ethics_confidential_intake_links l JOIN app.ethics_confidential_cases c ON c.tenant_id=l.tenant_id AND c.site_id=l.site_id AND c.intake_link_id=l.id AND c.id=ethics_confidential_case_members.case_id WHERE l.tenant_id=ethics_confidential_case_members.tenant_id AND l.site_id=ethics_confidential_case_members.site_id AND l.investigator_id=ethics_confidential_case_members.user_id AND l.created_by=ethics_confidential_case_members.assigned_by AND c.reporter_id IS NULL AND c.status='received' AND l.token_hash=current_setting('app.confidential_intake_token_hash',true) AND l.revoked_at IS NULL AND l.expires_at>clock_timestamp() AND identity.can_review_site(c.tenant_id,c.site_id,l.investigator_id))
);

ALTER TABLE app.ethics_confidential_case_events ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE app.ethics_confidential_case_events ADD COLUMN actor_label text;
DROP POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events;
CREATE POLICY ethics_confidential_events_append ON app.ethics_confidential_case_events FOR INSERT WITH CHECK(
 (actor_id=identity.actor_id() AND actor_label IS NULL AND EXISTS(
  SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND c.site_id=ethics_confidential_case_events.site_id AND (
   (c.reporter_id=identity.actor_id() AND c.reporter_access_active AND ((c.status<>'closed' AND operation='note_added' AND reporter_visible) OR (c.status='received' AND operation='submitted')))
   OR (c.reporter_id IS DISTINCT FROM identity.actor_id() AND app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id()) AND ((c.status<>'closed' AND operation IN('status_changed','note_added','investigator_assigned')) OR (c.status='closed' AND operation='case_closed') OR (operation='reporter_access_revoked' AND NOT c.reporter_access_active)))
 )))
 OR (actor_id IS NULL AND actor_label='Déclarant anonyme' AND operation='submitted' AND reporter_visible=false AND EXISTS(
  SELECT 1 FROM app.ethics_confidential_cases c JOIN app.ethics_confidential_intake_links l ON l.tenant_id=c.tenant_id AND l.site_id=c.site_id AND l.id=c.intake_link_id
  WHERE c.tenant_id=ethics_confidential_case_events.tenant_id AND c.id=ethics_confidential_case_events.case_id AND c.site_id=ethics_confidential_case_events.site_id AND c.reporter_id IS NULL AND c.status='received' AND l.token_hash=current_setting('app.confidential_intake_token_hash',true) AND l.revoked_at IS NULL AND l.expires_at>clock_timestamp()))
);
GRANT INSERT(id,tenant_id,site_id,case_id,actor_id,operation,note,reporter_visible,actor_label) ON app.ethics_confidential_case_events TO sentinelle_app;
COMMENT ON TABLE app.ethics_confidential_intake_links IS 'Revocable bearer links for anonymous confidential case intake; only the token hash is stored.';
COMMENT ON TABLE app.ethics_confidential_intake_daily_limits IS 'Per-link UTC submission counters; no reporter IP or identity is stored.';
