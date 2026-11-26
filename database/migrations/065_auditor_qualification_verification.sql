CREATE TABLE app.auditor_qualification_verifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,qualification_id uuid NOT NULL,
 method text NOT NULL CHECK(method IN ('issuer_contact','accreditation_registry','document_review','other')),
 result text NOT NULL CHECK(result IN ('verified','inconclusive','rejected')),
 source_reference text NOT NULL CHECK(length(btrim(source_reference)) BETWEEN 1 AND 1000),
 note text NOT NULL CHECK(length(btrim(note)) BETWEEN 1 AND 3000),verified_by uuid NOT NULL,checked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,qualification_id,site_id) REFERENCES app.auditor_qualifications(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,verified_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX auditor_qualification_verification_latest_idx ON app.auditor_qualification_verifications(tenant_id,qualification_id,checked_at DESC,id DESC);
ALTER TABLE app.auditor_qualification_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.auditor_qualification_verifications FORCE ROW LEVEL SECURITY;
CREATE POLICY auditor_qualification_verifications_read ON app.auditor_qualification_verifications FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY auditor_qualification_verifications_insert ON app.auditor_qualification_verifications FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND verified_by=identity.actor_id());
CREATE FUNCTION app.guard_auditor_qualification_verification() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE qualification app.auditor_qualifications;
BEGIN
 SELECT * INTO qualification FROM app.auditor_qualifications WHERE tenant_id=NEW.tenant_id AND id=NEW.qualification_id AND site_id=NEW.site_id;
 IF qualification.id IS NULL THEN RAISE EXCEPTION 'Qualification is not accessible' USING ERRCODE='42501'; END IF;
 PERFORM app.lock_auditor_qualification(qualification.tenant_id,qualification.site_id,qualification.user_id,qualification.standard);
 IF NEW.verified_by<>identity.actor_id() OR NEW.verified_by IN (qualification.user_id,qualification.assessed_by)
   OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.verified_by)
 THEN RAISE EXCEPTION 'Verification requires an independent site reviewer' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER auditor_qualification_verification_guard BEFORE INSERT ON app.auditor_qualification_verifications FOR EACH ROW EXECUTE FUNCTION app.guard_auditor_qualification_verification();
CREATE TRIGGER immutable_auditor_qualification_verification BEFORE UPDATE OR DELETE ON app.auditor_qualification_verifications FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();

CREATE FUNCTION app.require_verified_auditor_qualification() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE candidate record;
BEGIN
 IF OLD.status='planned' AND NEW.status='in_progress' THEN
  FOR candidate IN SELECT NEW.lead_id AS user_id UNION SELECT m.user_id FROM app.audit_team_members m WHERE m.tenant_id=NEW.tenant_id AND m.site_id=NEW.site_id AND m.audit_id=NEW.id AND m.status='active' AND m.role='co_auditor' LOOP
   PERFORM app.lock_auditor_qualification(NEW.tenant_id,NEW.site_id,candidate.user_id,NEW.standard);
   IF NOT EXISTS(SELECT 1 FROM app.auditor_qualifications q
     WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=candidate.user_id AND q.standard=NEW.standard
       AND q.valid_from<=least(NEW.starts_on,(statement_timestamp() AT TIME ZONE 'UTC')::date)
       AND q.valid_until>=greatest(NEW.ends_on,(statement_timestamp() AT TIME ZONE 'UTC')::date)
       AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id)
       AND (SELECT v.result FROM app.auditor_qualification_verifications v WHERE v.tenant_id=q.tenant_id AND v.qualification_id=q.id ORDER BY v.checked_at DESC,v.id DESC LIMIT 1)='verified')
   THEN RAISE EXCEPTION 'An independently verified qualification is required for each auditor' USING ERRCODE='23514'; END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_a_verified_qualifications BEFORE UPDATE ON app.audits FOR EACH ROW EXECUTE FUNCTION app.require_verified_auditor_qualification();
CREATE FUNCTION app.require_verified_replacement_qualification() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent app.audits;
BEGIN
 SELECT * INTO parent FROM app.audits WHERE tenant_id=NEW.tenant_id AND id=NEW.audit_id AND site_id=NEW.site_id;
 IF parent.status='in_progress' AND NEW.role='co_auditor' AND NOT EXISTS(SELECT 1 FROM app.auditor_qualifications q
   WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=NEW.user_id AND q.standard=parent.standard
     AND q.valid_from<=least(parent.starts_on,(statement_timestamp() AT TIME ZONE 'UTC')::date)
     AND q.valid_until>=greatest(parent.ends_on,(statement_timestamp() AT TIME ZONE 'UTC')::date)
     AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id)
     AND (SELECT v.result FROM app.auditor_qualification_verifications v WHERE v.tenant_id=q.tenant_id AND v.qualification_id=q.id ORDER BY v.checked_at DESC,v.id DESC LIMIT 1)='verified')
 THEN RAISE EXCEPTION 'An independently verified qualification is required for a replacement' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_team_verified_replacement BEFORE INSERT ON app.audit_team_members FOR EACH ROW EXECUTE FUNCTION app.require_verified_replacement_qualification();

CREATE FUNCTION app.freeze_qualification_verifications_report() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE proofs jsonb;
BEGIN
 IF OLD.status='in_progress' AND NEW.status='completed' THEN
  WITH qualification_ids AS (
   SELECT NEW.lead_qualification_id AS id WHERE NEW.lead_qualification_id IS NOT NULL
   UNION SELECT NULLIF(item->'qualification'->>'id','')::uuid FROM jsonb_array_elements(coalesce(NEW.team_snapshot,'[]'::jsonb)) item WHERE item->'qualification'->>'id' IS NOT NULL
   UNION SELECT NULLIF(m.qualification_snapshot->>'id','')::uuid FROM app.audit_team_members m WHERE m.tenant_id=NEW.tenant_id AND m.audit_id=NEW.id AND m.qualification_snapshot->>'id' IS NOT NULL
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('qualificationId',v.qualification_id,'result',v.result,'method',v.method,'sourceReference',v.source_reference,'note',v.note,'verifiedBy',v.verified_by,'verifierName',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=v.verified_by),'checkedAt',v.checked_at) ORDER BY v.checked_at,v.id),'[]'::jsonb)
    INTO proofs FROM app.auditor_qualification_verifications v JOIN qualification_ids q ON q.id=v.qualification_id WHERE v.tenant_id=NEW.tenant_id;
  NEW.report_snapshot:=coalesce(NEW.report_snapshot,'{}'::jsonb)||jsonb_build_object('qualificationVerifications',proofs);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_zzqualification_verifications_report BEFORE UPDATE ON app.audits FOR EACH ROW EXECUTE FUNCTION app.freeze_qualification_verifications_report();

REVOKE ALL ON app.auditor_qualification_verifications FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,qualification_id,method,result,source_reference,note,verified_by) ON app.auditor_qualification_verifications TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_auditor_qualification_verification(),app.require_verified_auditor_qualification(),app.require_verified_replacement_qualification(),app.freeze_qualification_verifications_report() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.lock_auditor_qualification(uuid,uuid,uuid,text) TO sentinelle_app;
