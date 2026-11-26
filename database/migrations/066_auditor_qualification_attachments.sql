ALTER TABLE app.attachments ADD COLUMN auditor_qualification_id uuid;
DO $$ DECLARE constraint_name text; BEGIN
 SELECT conname INTO constraint_name FROM pg_constraint WHERE conrelid='app.attachments'::regclass AND contype='c'
  AND pg_get_constraintdef(oid) LIKE '%num_nonnulls(document_version_id, report_id, audit_id, control_test_id)%';
 IF constraint_name IS NULL THEN RAISE EXCEPTION 'Attachment parent constraint was not found'; END IF;
 EXECUTE format('ALTER TABLE app.attachments DROP CONSTRAINT %I',constraint_name);
END $$;
ALTER TABLE app.attachments ADD CONSTRAINT attachments_one_parent CHECK(num_nonnulls(document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id)=1);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_qualification_fk FOREIGN KEY(tenant_id,auditor_qualification_id,site_id) REFERENCES app.auditor_qualifications(tenant_id,id,site_id);
CREATE INDEX attachments_auditor_qualification_idx ON app.attachments(tenant_id,auditor_qualification_id,status);

CREATE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT app.can_read_file_parent($1,$2,$3,$4,$5,$6) OR ($7 IS NOT NULL AND identity.has_site_access($1,$2)
  AND EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=$1 AND q.site_id=$2 AND q.id=$7))
$$;
CREATE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,$6) OR ($7 IS NOT NULL AND identity.can_write_site($1,$2)
  AND EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=$1 AND q.site_id=$2 AND q.id=$7)
  AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=$1 AND r.qualification_id=$7)
  AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_verifications v WHERE v.tenant_id=$1 AND v.qualification_id=$7 AND v.result='verified')
  AND NOT EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.status IN ('in_progress','completed') AND
   (a.lead_qualification_id=$7 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(a.team_snapshot,'[]'::jsonb)) m WHERE m->'qualification'->>'id'=$7::text)
    OR EXISTS(SELECT 1 FROM app.audit_team_members m WHERE m.tenant_id=a.tenant_id AND m.audit_id=a.id AND m.qualification_snapshot->>'id'=$7::text))))
$$;

CREATE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE parent_site uuid;parent_user uuid;parent_standard text;
BEGIN
 IF num_nonnulls(target_version,target_report,target_audit,target_control_test,target_qualification)<>1 THEN RAISE EXCEPTION 'Invalid file parent' USING ERRCODE='23514'; END IF;
 IF target_qualification IS NOT NULL THEN
  SELECT site_id,user_id,standard INTO parent_site,parent_user,parent_standard FROM app.auditor_qualifications WHERE tenant_id=target_tenant AND id=target_qualification;
  IF parent_site IS NULL OR NOT identity.can_write_site(target_tenant,parent_site) THEN RAISE EXCEPTION 'Qualification file parent unavailable' USING ERRCODE='42501'; END IF;
  PERFORM app.lock_auditor_qualification(target_tenant,parent_site,parent_user,parent_standard);
  IF EXISTS(SELECT 1 FROM app.auditor_qualification_revocations WHERE tenant_id=target_tenant AND qualification_id=target_qualification)
    OR EXISTS(SELECT 1 FROM app.auditor_qualification_verifications WHERE tenant_id=target_tenant AND qualification_id=target_qualification AND result='verified')
    OR EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=target_tenant AND a.status IN ('in_progress','completed') AND
      (a.lead_qualification_id=target_qualification OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(a.team_snapshot,'[]'::jsonb)) m WHERE m->'qualification'->>'id'=target_qualification::text)
       OR EXISTS(SELECT 1 FROM app.audit_team_members m WHERE m.tenant_id=a.tenant_id AND m.audit_id=a.id AND m.qualification_snapshot->>'id'=target_qualification::text)))
  THEN RAISE EXCEPTION 'Qualification evidence is frozen or revoked' USING ERRCODE='42501'; END IF;
 ELSIF target_version IS NOT NULL THEN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test);
 ELSIF target_report IS NOT NULL THEN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test);
 ELSIF target_audit IS NOT NULL THEN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test);
 ELSE PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test);
 END IF;
END $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test,NULL::uuid); END $$;

DROP POLICY attachments_read ON app.attachments;
CREATE POLICY attachments_read ON app.attachments FOR SELECT USING(app.can_read_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id) AND (status='ready' OR created_by=identity.actor_id() OR app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id)));
DROP POLICY attachments_create ON app.attachments;
CREATE POLICY attachments_create ON app.attachments FOR INSERT WITH CHECK(created_by=identity.actor_id() AND app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id));
DROP POLICY attachments_update ON app.attachments;
CREATE POLICY attachments_update ON app.attachments FOR UPDATE USING(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id) AND (created_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id))) WITH CHECK(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id));

CREATE OR REPLACE FUNCTION app.guard_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE active_files integer;
BEGIN
 PERFORM app.lock_file_parent(NEW.tenant_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id);
 IF NOT app.can_manage_file_parent(NEW.tenant_id,NEW.site_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id) THEN RAISE EXCEPTION 'File parent is immutable or unavailable' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  SELECT count(*) INTO active_files FROM app.attachments WHERE tenant_id=NEW.tenant_id AND (document_version_id=NEW.document_version_id OR report_id=NEW.report_id OR audit_id=NEW.audit_id OR control_test_id=NEW.control_test_id OR auditor_qualification_id=NEW.auditor_qualification_id) AND status IN ('pending','ready');
  IF active_files>=20 THEN RAISE EXCEPTION 'Maximum number of attachments reached' USING ERRCODE='23514'; END IF;
 ELSE
  IF OLD.status='deleted' OR (OLD.status IN ('ready','rejected') AND NEW.status<>'deleted') OR (OLD.status='pending' AND NEW.status NOT IN ('ready','rejected','deleted')) THEN RAISE EXCEPTION 'Invalid attachment transition' USING ERRCODE='23514'; END IF;
  IF OLD.object_key IS NOT NULL AND NEW.object_key IS DISTINCT FROM OLD.object_key THEN RAISE EXCEPTION 'Verified file identity is immutable' USING ERRCODE='23514'; END IF;NEW.revision:=OLD.revision+1;
 END IF;RETURN NEW;
END $$;

CREATE FUNCTION app.qualification_file_manifest(target_tenant uuid,target_qualification uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'filename',filename,'mimeType',mime_type,'size',size,'sha256',sha256,'readyAt',ready_at) ORDER BY id),'[]'::jsonb)
 FROM app.attachments WHERE tenant_id=$1 AND auditor_qualification_id=$2 AND status='ready'
$$;
CREATE FUNCTION app.require_qualification_evidence_before_verification() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE qualification app.auditor_qualifications;
BEGIN
 SELECT * INTO qualification FROM app.auditor_qualifications WHERE tenant_id=NEW.tenant_id AND id=NEW.qualification_id AND site_id=NEW.site_id;
 IF qualification.id IS NULL THEN RAISE EXCEPTION 'Qualification is not accessible' USING ERRCODE='42501'; END IF;
 PERFORM app.lock_auditor_qualification(NEW.tenant_id,NEW.site_id,qualification.user_id,qualification.standard);
 IF NEW.result='verified' AND (NOT EXISTS(SELECT 1 FROM app.attachments a WHERE a.tenant_id=NEW.tenant_id AND a.auditor_qualification_id=NEW.qualification_id AND a.status='ready')
  OR EXISTS(SELECT 1 FROM app.attachments a WHERE a.tenant_id=NEW.tenant_id AND a.auditor_qualification_id=NEW.qualification_id AND a.status='pending'))
 THEN RAISE EXCEPTION 'A verified binary qualification document is required and all uploads must be complete' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER auditor_qualification_evidence_gate BEFORE INSERT ON app.auditor_qualification_verifications FOR EACH ROW EXECUTE FUNCTION app.require_qualification_evidence_before_verification();
CREATE FUNCTION app.require_ready_replacement_evidence() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent app.audits;
BEGIN
 SELECT * INTO parent FROM app.audits WHERE tenant_id=NEW.tenant_id AND id=NEW.audit_id AND site_id=NEW.site_id;
 IF parent.status='in_progress' AND NEW.role='co_auditor' AND (NOT EXISTS(SELECT 1 FROM app.auditor_qualifications q JOIN app.attachments a ON a.tenant_id=q.tenant_id AND a.auditor_qualification_id=q.id AND a.status='ready' WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=NEW.user_id AND q.standard=parent.standard AND q.valid_from<=least(parent.starts_on,(statement_timestamp() AT TIME ZONE 'UTC')::date) AND q.valid_until>=greatest(parent.ends_on,(statement_timestamp() AT TIME ZONE 'UTC')::date) AND (SELECT v.result FROM app.auditor_qualification_verifications v WHERE v.tenant_id=q.tenant_id AND v.qualification_id=q.id ORDER BY v.checked_at DESC,v.id DESC LIMIT 1)='verified') OR EXISTS(SELECT 1 FROM app.auditor_qualifications q JOIN app.attachments a ON a.tenant_id=q.tenant_id AND a.auditor_qualification_id=q.id AND a.status='pending' WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=NEW.user_id AND q.standard=parent.standard))
 THEN RAISE EXCEPTION 'Replacement qualification evidence must be complete before assignment' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_team_z_ready_replacement_evidence BEFORE INSERT ON app.audit_team_members FOR EACH ROW EXECUTE FUNCTION app.require_ready_replacement_evidence();
CREATE FUNCTION app.require_ready_qualification_evidence_before_audit() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE candidate record;qualification_id uuid;
BEGIN
 IF OLD.status='planned' AND NEW.status='in_progress' THEN
  FOR candidate IN SELECT NEW.lead_id AS user_id UNION SELECT m.user_id FROM app.audit_team_members m WHERE m.tenant_id=NEW.tenant_id AND m.site_id=NEW.site_id AND m.audit_id=NEW.id AND m.status='active' AND m.role='co_auditor' LOOP
   SELECT q.id INTO qualification_id FROM app.auditor_qualifications q WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=candidate.user_id AND q.standard=NEW.standard
    AND q.valid_from<=least(NEW.starts_on,(statement_timestamp() AT TIME ZONE 'UTC')::date) AND q.valid_until>=greatest(NEW.ends_on,(statement_timestamp() AT TIME ZONE 'UTC')::date)
    AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id)
    AND (SELECT v.result FROM app.auditor_qualification_verifications v WHERE v.tenant_id=q.tenant_id AND v.qualification_id=q.id ORDER BY v.checked_at DESC,v.id DESC LIMIT 1)='verified'
    ORDER BY q.valid_until DESC,q.created_at DESC,q.id LIMIT 1;
   IF qualification_id IS NULL OR EXISTS(SELECT 1 FROM app.attachments a WHERE a.tenant_id=NEW.tenant_id AND a.auditor_qualification_id=qualification_id AND a.status='pending')
   THEN RAISE EXCEPTION 'Qualification evidence upload must be complete before the audit starts' USING ERRCODE='23514'; END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_b_ready_qualification_evidence BEFORE UPDATE ON app.audits FOR EACH ROW EXECUTE FUNCTION app.require_ready_qualification_evidence_before_audit();
CREATE FUNCTION app.freeze_qualification_attachments_report() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE evidence jsonb;
BEGIN
 IF OLD.status='planned' AND NEW.status='in_progress' THEN
  IF NEW.lead_qualification_snapshot IS NOT NULL THEN NEW.lead_qualification_snapshot:=NEW.lead_qualification_snapshot||jsonb_build_object('attachments',app.qualification_file_manifest(NEW.tenant_id,NEW.lead_qualification_id)); END IF;
  SELECT coalesce(jsonb_agg(CASE WHEN item->'qualification'->>'id' IS NOT NULL THEN item||jsonb_build_object('qualification',item->'qualification'||jsonb_build_object('attachments',app.qualification_file_manifest(NEW.tenant_id,(item->'qualification'->>'id')::uuid))) ELSE item END ORDER BY ord),'[]'::jsonb)
   INTO evidence FROM jsonb_array_elements(coalesce(NEW.team_snapshot,'[]'::jsonb)) WITH ORDINALITY AS x(item,ord);
  NEW.team_snapshot:=evidence;
 ELSIF OLD.status='in_progress' AND NEW.status='completed' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('qualificationId',q.id,'files',app.qualification_file_manifest(NEW.tenant_id,q.id)) ORDER BY q.id),'[]'::jsonb) INTO evidence
   FROM app.auditor_qualifications q WHERE q.tenant_id=NEW.tenant_id AND (q.id=NEW.lead_qualification_id
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(NEW.team_snapshot,'[]'::jsonb)) item WHERE item->'qualification'->>'id'=q.id::text)
    OR EXISTS(SELECT 1 FROM app.audit_team_members m WHERE m.tenant_id=NEW.tenant_id AND m.audit_id=NEW.id AND m.qualification_snapshot->>'id'=q.id::text));
  NEW.report_snapshot:=coalesce(NEW.report_snapshot,'{}'::jsonb)||jsonb_build_object('qualificationAttachments',evidence);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_qualification_zattachments_snapshot BEFORE UPDATE ON app.audits FOR EACH ROW EXECUTE FUNCTION app.freeze_qualification_attachments_report();

GRANT INSERT(auditor_qualification_id) ON app.attachments TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid),app.qualification_file_manifest(uuid,uuid),app.require_qualification_evidence_before_verification(),app.require_ready_qualification_evidence_before_audit(),app.require_ready_replacement_evidence(),app.freeze_qualification_attachments_report() TO sentinelle_app;
REVOKE ALL ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid),app.qualification_file_manifest(uuid,uuid),app.require_qualification_evidence_before_verification(),app.require_ready_qualification_evidence_before_audit(),app.require_ready_replacement_evidence(),app.freeze_qualification_attachments_report() FROM PUBLIC;
