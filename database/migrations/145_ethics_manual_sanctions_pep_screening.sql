-- Structured evidence for human-led sanctions and PEP screening; no external lists or matching engine.
ALTER TABLE app.ethics_due_diligence_entries
 ADD COLUMN screening_subject text,
 ADD COLUMN source_name text,
 ADD COLUMN source_version text,
 ADD COLUMN source_checked_on date,
 ADD COLUMN match_disposition text;

DO $$
DECLARE old_check text;
BEGIN
 SELECT conname INTO old_check FROM pg_catalog.pg_constraint
 WHERE conrelid='app.ethics_due_diligence_entries'::regclass AND contype='c'
 AND pg_get_constraintdef(oid) ILIKE '%check_code%' LIMIT 1;
 IF old_check IS NOT NULL THEN
  EXECUTE format('ALTER TABLE app.ethics_due_diligence_entries DROP CONSTRAINT %I',old_check);
 END IF;
END $$;
ALTER TABLE app.ethics_due_diligence_entries ADD CONSTRAINT ethics_due_diligence_check_code
 CHECK(check_code IN('ownership_verified','sanctions_screened','pep_screened','adverse_media_reviewed','public_officials_checked','intermediary_reviewed','policy_reviewed'));
ALTER TABLE app.ethics_due_diligence_entries ADD CONSTRAINT ethics_due_diligence_screening_detail CHECK(
 check_code NOT IN('sanctions_screened','pep_screened','public_officials_checked') OR
 (screening_subject IS NOT NULL AND source_name IS NOT NULL AND source_checked_on IS NOT NULL AND match_disposition IS NOT NULL
  AND length(btrim(screening_subject)) BETWEEN 1 AND 300 AND length(btrim(source_name)) BETWEEN 1 AND 300
  AND (source_version IS NULL OR length(source_version)<=200) AND match_disposition IN('no_match','possible_match','confirmed_match','inconclusive')
  AND ((match_disposition='no_match' AND outcome='no_concern')
   OR (match_disposition IN('possible_match','confirmed_match') AND outcome='concern')
   OR (match_disposition='inconclusive' AND outcome='not_verified')))
) NOT VALID;

CREATE OR REPLACE FUNCTION app.guard_ethics_due_diligence_entry() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent_kind text;creator uuid;party_risk text;
BEGIN
 SELECT e.kind,e.created_by,p.risk INTO parent_kind,creator,party_risk FROM app.ethics_records e JOIN app.ethics_records p ON p.tenant_id=e.tenant_id AND p.id=e.party_id WHERE e.tenant_id=NEW.tenant_id AND e.site_id=NEW.site_id AND e.id=NEW.assessment_id;
 IF parent_kind IS DISTINCT FROM 'assessment' OR party_risk IS DISTINCT FROM 'high' THEN RAISE EXCEPTION 'Enhanced due diligence requires an assessment of a high-risk third party on the same site' USING ERRCODE='23514'; END IF;
 IF creator=NEW.performed_by THEN RAISE EXCEPTION 'The due-diligence checker must be different from the assessment creator' USING ERRCODE='23514'; END IF;
 IF NEW.check_code IN('sanctions_screened','pep_screened','public_officials_checked') AND NEW.source_checked_on>(statement_timestamp() AT TIME ZONE 'UTC')::date THEN RAISE EXCEPTION 'Screening source check date cannot be in the future' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
GRANT INSERT(screening_subject,source_name,source_version,source_checked_on,match_disposition) ON app.ethics_due_diligence_entries TO sentinelle_app;
