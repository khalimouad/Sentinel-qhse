-- Keep the original five-parent lock independent from later overload wrappers.
CREATE FUNCTION app.lock_file_parent_core5(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE document uuid;parent_site uuid;
BEGIN
 IF num_nonnulls(target_version,target_report,target_audit,target_control_test)<>1 THEN RAISE EXCEPTION 'Invalid file parent' USING ERRCODE='23514'; END IF;
 IF target_version IS NOT NULL THEN
  SELECT document_id INTO document FROM app.document_versions WHERE tenant_id=target_tenant AND id=target_version AND identity.has_site_access(tenant_id,site_id) AND (status IN ('published','archived') OR identity.actor_id() IN (author_id,reviewer_id,approver_id));
  IF document IS NULL THEN RAISE EXCEPTION 'File parent unavailable' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(document::text,0));
 ELSIF target_report IS NOT NULL THEN
  PERFORM 1 FROM app.reports WHERE tenant_id=target_tenant AND id=target_report AND identity.has_site_access(tenant_id,site_id) AND (reported_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id)) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'File parent unavailable' USING ERRCODE='42501'; END IF;
 ELSIF target_audit IS NOT NULL THEN
  SELECT site_id INTO parent_site FROM app.audits WHERE tenant_id=target_tenant AND id=target_audit AND identity.can_write_site(tenant_id,site_id) AND status IN ('planned','in_progress') FOR UPDATE;
  IF parent_site IS NULL THEN RAISE EXCEPTION 'Audit attachment parent is frozen or unavailable' USING ERRCODE='42501'; END IF;
 ELSE
  SELECT site_id INTO parent_site FROM app.control_tests WHERE tenant_id=target_tenant AND id=target_control_test AND identity.can_write_site(tenant_id,site_id) AND status='planned' FOR UPDATE;
  IF parent_site IS NULL THEN RAISE EXCEPTION 'Control test evidence parent is frozen or unavailable' USING ERRCODE='42501'; END IF;
 END IF;
END $$;

CREATE OR REPLACE FUNCTION app.lock_file_parent_core8(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE parent_site uuid;parent_user uuid;parent_standard text;
BEGIN
 IF num_nonnulls(target_version,target_report,target_audit,target_control_test,target_qualification,target_competency,target_equipment_event)<>1 THEN RAISE EXCEPTION 'Invalid file parent' USING ERRCODE='23514';END IF;
 IF target_equipment_event IS NOT NULL THEN RAISE EXCEPTION 'Equipment event evidence is immutable' USING ERRCODE='42501';
 ELSIF target_competency IS NOT NULL THEN SELECT site_id INTO parent_site FROM app.competency_records WHERE tenant_id=target_tenant AND id=target_competency AND identity.can_write_site(tenant_id,site_id) AND created_at>clock_timestamp()-interval '1 hour' FOR UPDATE; IF parent_site IS NULL THEN RAISE EXCEPTION 'Competency evidence window closed' USING ERRCODE='42501';END IF;
 ELSIF target_qualification IS NOT NULL THEN
  SELECT site_id,user_id,standard INTO parent_site,parent_user,parent_standard FROM app.auditor_qualifications WHERE tenant_id=target_tenant AND id=target_qualification;
  IF parent_site IS NULL OR NOT identity.can_write_site(target_tenant,parent_site) THEN RAISE EXCEPTION 'Qualification parent unavailable' USING ERRCODE='42501';END IF;
  PERFORM app.lock_auditor_qualification(target_tenant,parent_site,parent_user,parent_standard);
  IF EXISTS(SELECT 1 FROM app.auditor_qualification_revocations WHERE tenant_id=target_tenant AND qualification_id=target_qualification) OR EXISTS(SELECT 1 FROM app.auditor_qualification_verifications WHERE tenant_id=target_tenant AND qualification_id=target_qualification AND result='verified') OR EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=target_tenant AND a.status IN ('in_progress','completed') AND (a.lead_qualification_id=target_qualification OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(a.team_snapshot,'[]'::jsonb)) m WHERE m->'qualification'->>'id'=target_qualification::text) OR EXISTS(SELECT 1 FROM app.audit_team_members m WHERE m.tenant_id=a.tenant_id AND m.audit_id=a.id AND m.qualification_snapshot->>'id'=target_qualification::text))) THEN RAISE EXCEPTION 'Qualification evidence is frozen or revoked' USING ERRCODE='42501';END IF;
 ELSE PERFORM app.lock_file_parent_core5(target_tenant,target_version,target_report,target_audit,target_control_test);
 END IF;
END $$;

REVOKE ALL ON FUNCTION app.lock_file_parent_core5(uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.lock_file_parent_core5(uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;
