-- Private binary evidence for anticorruption control tests. Test evidence is
-- frozen into the test record when its designated tester completes it.
ALTER TABLE app.control_tests ADD COLUMN attachments_sha256 text NOT NULL DEFAULT encode(sha256('[]'::bytea),'hex');
ALTER TABLE app.control_tests ADD COLUMN attachment_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(attachment_snapshot)='array');
ALTER TABLE app.attachments ADD COLUMN control_test_id uuid;
DO $$ DECLARE constraint_name text; BEGIN
 SELECT conname INTO constraint_name FROM pg_constraint WHERE conrelid='app.attachments'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%num_nonnulls(document_version_id, report_id, audit_id)%';
 IF constraint_name IS NULL THEN RAISE EXCEPTION 'Attachment parent constraint was not found'; END IF;
 EXECUTE format('ALTER TABLE app.attachments DROP CONSTRAINT %I',constraint_name);
END $$;
ALTER TABLE app.attachments ADD CONSTRAINT attachments_one_parent CHECK(num_nonnulls(document_version_id,report_id,audit_id,control_test_id)=1);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_control_test_fk FOREIGN KEY(tenant_id,control_test_id,site_id) REFERENCES app.control_tests(tenant_id,id,site_id);
CREATE INDEX attachments_control_test_idx ON app.attachments(tenant_id,control_test_id,status);

CREATE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT identity.has_site_access($1,$2) AND (
  ($3 IS NOT NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=$1 AND v.site_id=$2 AND v.id=$3 AND (v.status IN ('published','archived') OR identity.actor_id() IN (v.author_id,v.reviewer_id,v.approver_id)))) OR
  ($4 IS NOT NULL AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.id=$4 AND (r.reported_by=identity.actor_id() OR identity.can_write_site($1,$2)))) OR
  ($5 IS NOT NULL AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=$5 AND identity.can_write_site($1,$2))) OR
  ($6 IS NOT NULL AND EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=$1 AND t.site_id=$2 AND t.id=$6 AND identity.can_write_site($1,$2))))
$$;
CREATE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT identity.has_site_access($1,$2) AND (
  ($3 IS NOT NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=$1 AND v.site_id=$2 AND v.id=$3 AND v.status='draft' AND v.author_id=identity.actor_id() AND identity.can_write_site($1,$2))) OR
  ($4 IS NOT NULL AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.id=$4 AND ((r.status IN ('reported','in_analysis','action_plan') AND identity.can_write_site($1,$2)) OR (r.status='reported' AND r.reported_by=identity.actor_id())))) OR
  ($5 IS NOT NULL AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=$5 AND a.status IN ('planned','in_progress') AND identity.can_write_site($1,$2))) OR
  ($6 IS NOT NULL AND EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=$1 AND t.site_id=$2 AND t.id=$6 AND t.status='planned' AND identity.can_write_site($1,$2))))
$$;
CREATE OR REPLACE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_read_file_parent($1,$2,$3,$4,$5,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,NULL::uuid) $$;

CREATE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE document uuid;parent_site uuid;
BEGIN
 IF num_nonnulls(target_version,target_report,target_audit,target_control_test)<>1 THEN RAISE EXCEPTION 'Invalid file parent' USING ERRCODE='23514'; END IF;
 IF target_version IS NOT NULL THEN
  SELECT document_id INTO document FROM app.document_versions WHERE tenant_id=target_tenant AND id=target_version AND identity.has_site_access(tenant_id,site_id) AND (status IN ('published','archived') OR identity.actor_id() IN (author_id,reviewer_id,approver_id));
  IF document IS NULL THEN RAISE EXCEPTION 'File parent unavailable' USING ERRCODE='42501'; END IF;PERFORM pg_advisory_xact_lock(hashtextextended(document::text,0));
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
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,NULL::uuid); END $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,NULL::uuid,NULL::uuid); END $$;

DROP POLICY attachments_read ON app.attachments;
CREATE POLICY attachments_read ON app.attachments FOR SELECT USING(app.can_read_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id) AND (status='ready' OR created_by=identity.actor_id() OR app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id)));
DROP POLICY attachments_create ON app.attachments;
CREATE POLICY attachments_create ON app.attachments FOR INSERT WITH CHECK(created_by=identity.actor_id() AND app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id));
DROP POLICY attachments_update ON app.attachments;
CREATE POLICY attachments_update ON app.attachments FOR UPDATE USING(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id) AND (created_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id))) WITH CHECK(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id));

CREATE OR REPLACE FUNCTION app.guard_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE active_files integer;
BEGIN
 PERFORM app.lock_file_parent(NEW.tenant_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id);
 IF NOT app.can_manage_file_parent(NEW.tenant_id,NEW.site_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id) THEN RAISE EXCEPTION 'File parent is immutable or unavailable' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  SELECT count(*) INTO active_files FROM app.attachments WHERE tenant_id=NEW.tenant_id AND (document_version_id=NEW.document_version_id OR report_id=NEW.report_id OR audit_id=NEW.audit_id OR control_test_id=NEW.control_test_id) AND status IN ('pending','ready');
  IF active_files>=20 THEN RAISE EXCEPTION 'Maximum number of attachments reached' USING ERRCODE='23514'; END IF;
 ELSE
  IF OLD.status='deleted' OR (OLD.status IN ('ready','rejected') AND NEW.status<>'deleted') OR (OLD.status='pending' AND NEW.status NOT IN ('ready','rejected','deleted')) THEN RAISE EXCEPTION 'Invalid attachment transition' USING ERRCODE='23514'; END IF;
  IF OLD.object_key IS NOT NULL AND NEW.object_key IS DISTINCT FROM OLD.object_key THEN RAISE EXCEPTION 'Verified file identity is immutable' USING ERRCODE='23514'; END IF;NEW.revision:=OLD.revision+1;
 END IF;RETURN NEW;
END $$;
CREATE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid) RETURNS text LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('id',id,'filename',filename,'size',size,'mimeType',mime_type,'sha256',sha256) ORDER BY id)::text,'[]'),'UTF8')),'hex')
 FROM app.attachments WHERE tenant_id=$1 AND (document_version_id=$2 OR report_id=$3 OR audit_id=$4 OR control_test_id=$5) AND status='ready'
$$;
CREATE OR REPLACE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid) RETURNS text LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.file_manifest($1,$2,$3,$4,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid) RETURNS text LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.file_manifest($1,$2,$3,NULL::uuid,NULL::uuid) $$;

CREATE OR REPLACE FUNCTION app.refresh_file_parent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.document_version_id IS NOT NULL THEN
  UPDATE app.document_versions SET attachments_sha256=app.file_manifest(NEW.tenant_id,NEW.document_version_id,NULL,NULL,NULL),revision=revision+1 WHERE tenant_id=NEW.tenant_id AND id=NEW.document_version_id;
  UPDATE app.documents SET updated_at=clock_timestamp() WHERE tenant_id=NEW.tenant_id AND id=(SELECT document_id FROM app.document_versions WHERE tenant_id=NEW.tenant_id AND id=NEW.document_version_id);
 ELSIF NEW.report_id IS NOT NULL THEN UPDATE app.reports SET attachments_sha256=app.file_manifest(NEW.tenant_id,NULL,NEW.report_id,NULL,NULL),last_change_note='Pièce jointe : '||NEW.status WHERE tenant_id=NEW.tenant_id AND id=NEW.report_id;
 END IF;RETURN NEW;
END $$;
CREATE FUNCTION app.freeze_control_test_attachments() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.status='planned' AND NEW.status='completed' THEN
  IF EXISTS(SELECT 1 FROM app.attachments WHERE tenant_id=NEW.tenant_id AND control_test_id=NEW.id AND status='pending') THEN RAISE EXCEPTION 'Finish or cancel pending test evidence uploads before completing' USING ERRCODE='23514'; END IF;
  NEW.attachments_sha256:=app.file_manifest(NEW.tenant_id,NULL,NULL,NULL,NEW.id);
  NEW.attachment_snapshot:=coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'filename',filename,'mimeType',mime_type,'size',size,'sha256',sha256,'readyAt',ready_at) ORDER BY id) FROM app.attachments WHERE tenant_id=NEW.tenant_id AND control_test_id=NEW.id AND status='ready'),'[]'::jsonb);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER control_test_zz_attachment_snapshot BEFORE UPDATE ON app.control_tests FOR EACH ROW EXECUTE FUNCTION app.freeze_control_test_attachments();

REVOKE ALL ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid),app.freeze_control_test_attachments() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;
GRANT INSERT(id,tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,filename,mime_type,size,sha256,staging_key,created_by) ON app.attachments TO sentinelle_app;
