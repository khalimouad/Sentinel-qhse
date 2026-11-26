ALTER TABLE app.attachments ADD COLUMN competency_record_id uuid;
ALTER TABLE app.attachments DROP CONSTRAINT attachments_one_parent;
ALTER TABLE app.attachments ADD CONSTRAINT attachments_one_parent CHECK(num_nonnulls(document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id)=1);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_competency_scope FOREIGN KEY(tenant_id,competency_record_id,site_id) REFERENCES app.competency_records(tenant_id,id,site_id);
CREATE INDEX attachments_competency_idx ON app.attachments(tenant_id,competency_record_id,status);

CREATE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT identity.has_site_access($1,$2) AND (
  ($3 IS NOT NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=$1 AND v.site_id=$2 AND v.id=$3 AND (v.status IN ('published','archived') OR identity.actor_id() IN (v.author_id,v.reviewer_id,v.approver_id)))) OR
  ($4 IS NOT NULL AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.id=$4 AND (r.reported_by=identity.actor_id() OR identity.can_write_site($1,$2)))) OR
  ($5 IS NOT NULL AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=$5 AND identity.can_write_site($1,$2))) OR
  ($6 IS NOT NULL AND EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=$1 AND t.site_id=$2 AND t.id=$6 AND identity.can_write_site($1,$2))) OR
  ($7 IS NOT NULL AND EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=$1 AND q.site_id=$2 AND q.id=$7 AND (q.user_id=identity.actor_id() OR identity.can_write_site($1,$2)))) OR
  ($8 IS NOT NULL AND EXISTS(SELECT 1 FROM app.competency_records c WHERE c.tenant_id=$1 AND c.site_id=$2 AND c.id=$8 AND (c.member_id=identity.actor_id() OR identity.can_write_site($1,$2)))))
$$;
CREATE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT identity.has_site_access($1,$2) AND (
  ($3 IS NOT NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=$1 AND v.site_id=$2 AND v.id=$3 AND v.status='draft' AND v.author_id=identity.actor_id() AND identity.can_write_site($1,$2))) OR
  ($4 IS NOT NULL AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.id=$4 AND ((r.status IN ('reported','in_analysis','action_plan') AND identity.can_write_site($1,$2)) OR (r.status='reported' AND r.reported_by=identity.actor_id())))) OR
  ($5 IS NOT NULL AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=$5 AND a.status IN ('planned','in_progress') AND identity.can_write_site($1,$2))) OR
  ($6 IS NOT NULL AND EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=$1 AND t.site_id=$2 AND t.id=$6 AND t.status='planned' AND identity.can_write_site($1,$2))) OR
  ($7 IS NOT NULL AND identity.can_write_site($1,$2)
   AND EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=$1 AND q.site_id=$2 AND q.id=$7)
   AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=$1 AND r.qualification_id=$7)
   AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_verifications v WHERE v.tenant_id=$1 AND v.qualification_id=$7 AND v.result='verified')
   AND NOT EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.status IN ('in_progress','completed') AND
    (a.lead_qualification_id=$7 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(a.team_snapshot,'[]'::jsonb)) m WHERE m->'qualification'->>'id'=$7::text)
     OR EXISTS(SELECT 1 FROM app.audit_team_members m WHERE m.tenant_id=a.tenant_id AND m.audit_id=a.id AND m.qualification_snapshot->>'id'=$7::text)))) OR
  ($8 IS NOT NULL AND EXISTS(SELECT 1 FROM app.competency_records c WHERE c.tenant_id=$1 AND c.site_id=$2 AND c.id=$8 AND c.created_at>clock_timestamp()-interval '1 hour' AND identity.can_write_site($1,$2))))
$$;
CREATE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE parent_site uuid;
BEGIN
 IF num_nonnulls(target_version,target_report,target_audit,target_control_test,target_qualification,target_competency)<>1 THEN RAISE EXCEPTION 'Invalid file parent' USING ERRCODE='23514'; END IF;
 IF target_competency IS NOT NULL THEN
  SELECT site_id INTO parent_site FROM app.competency_records WHERE tenant_id=target_tenant AND id=target_competency AND identity.can_write_site(tenant_id,site_id) AND created_at>clock_timestamp()-interval '1 hour' FOR UPDATE;
  IF parent_site IS NULL THEN RAISE EXCEPTION 'Competency record evidence window is closed or unavailable' USING ERRCODE='42501'; END IF;
 ELSE
  PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test,target_qualification);
 END IF;
END $$;

CREATE OR REPLACE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_read_file_parent($1,$2,$3,$4,$5,$6,$7,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,$6,$7,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_read_file_parent($1,$2,$3,$4,$5,$6,NULL::uuid,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,$6,NULL::uuid,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test,target_qualification,NULL::uuid); END $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test,NULL::uuid,NULL::uuid); END $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,NULL::uuid,NULL::uuid,NULL::uuid); END $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid); END $$;
CREATE OR REPLACE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('id',id,'filename',filename,'size',size,'mimeType',mime_type,'sha256',sha256) ORDER BY id)::text,'[]'),'UTF8')),'hex') FROM app.attachments WHERE tenant_id=$1 AND (document_version_id=$2 OR report_id=$3 OR audit_id=$4 OR control_test_id=$5 OR auditor_qualification_id=$6 OR competency_record_id=$7) AND status='ready' $$;
CREATE OR REPLACE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.file_manifest($1,$2,$3,$4,$5,$6,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.file_manifest($1,$2,$3,$4,$5,NULL::uuid,NULL::uuid) $$;

DROP POLICY attachments_read ON app.attachments;
CREATE POLICY attachments_read ON app.attachments FOR SELECT USING(app.can_read_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id) AND (status='ready' OR created_by=identity.actor_id() OR app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id)));
DROP POLICY attachments_create ON app.attachments;
CREATE POLICY attachments_create ON app.attachments FOR INSERT WITH CHECK(created_by=identity.actor_id() AND app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id));
DROP POLICY attachments_update ON app.attachments;
CREATE POLICY attachments_update ON app.attachments FOR UPDATE USING(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id) AND (created_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id))) WITH CHECK(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id));

CREATE OR REPLACE FUNCTION app.guard_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE active_files integer;
BEGIN
 PERFORM app.lock_file_parent(NEW.tenant_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id);
 IF NOT app.can_manage_file_parent(NEW.tenant_id,NEW.site_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id) THEN RAISE EXCEPTION 'File parent is immutable or unavailable' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  SELECT count(*) INTO active_files FROM app.attachments WHERE tenant_id=NEW.tenant_id AND (document_version_id=NEW.document_version_id OR report_id=NEW.report_id OR audit_id=NEW.audit_id OR control_test_id=NEW.control_test_id OR auditor_qualification_id=NEW.auditor_qualification_id OR competency_record_id=NEW.competency_record_id) AND status IN ('pending','ready');
  IF active_files>=20 THEN RAISE EXCEPTION 'Maximum number of attachments reached' USING ERRCODE='23514'; END IF;
 ELSE
  IF OLD.status='deleted' OR (OLD.status IN ('ready','rejected') AND NEW.status<>'deleted') OR (OLD.status='pending' AND NEW.status NOT IN ('ready','rejected','deleted')) THEN RAISE EXCEPTION 'Invalid attachment transition' USING ERRCODE='23514'; END IF;
  IF OLD.object_key IS NOT NULL AND NEW.object_key IS DISTINCT FROM OLD.object_key THEN RAISE EXCEPTION 'Verified file identity is immutable' USING ERRCODE='23514'; END IF;
  NEW.revision:=OLD.revision+1;
 END IF;RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT SELECT,INSERT(id,tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,filename,mime_type,size,sha256,staging_key,created_by) ON app.attachments TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;

-- Équipements étendent le périmètre fichier dans la migration 085.
