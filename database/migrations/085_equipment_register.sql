CREATE TABLE app.equipment_register (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 300),asset_tag text NOT NULL CHECK(length(btrim(asset_tag)) BETWEEN 1 AND 120),
 serial_number text NOT NULL DEFAULT '' CHECK(length(serial_number)<=200),manufacturer text NOT NULL DEFAULT '' CHECK(length(manufacturer)<=200),
 model text NOT NULL DEFAULT '' CHECK(length(model)<=200),location text NOT NULL DEFAULT '' CHECK(length(location)<=300),
 criticality text NOT NULL CHECK(criticality IN ('low','medium','high')),calibration_interval_months smallint CHECK(calibration_interval_months BETWEEN 1 AND 60),
 owner_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),UNIQUE(tenant_id,site_id,asset_tag),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX equipment_register_site_idx ON app.equipment_register(tenant_id,site_id,name,id);
CREATE TABLE app.equipment_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,equipment_id uuid NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('inspection','maintenance','repair','calibration')),
 performed_on date NOT NULL,next_due_on date,result text NOT NULL CHECK(result IN ('conform','nonconform','not_applicable')),
 provider text NOT NULL DEFAULT '' CHECK(length(provider)<=200),evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
 conclusion text NOT NULL CHECK(length(btrim(conclusion)) BETWEEN 1 AND 4000),performed_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,equipment_id,site_id) REFERENCES app.equipment_register(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,performed_by) REFERENCES identity.memberships(tenant_id,user_id),CHECK(next_due_on IS NULL OR next_due_on>=performed_on)
);
ALTER TABLE app.attachments ADD COLUMN equipment_event_id uuid;
ALTER TABLE app.attachments DROP CONSTRAINT attachments_one_parent;
ALTER TABLE app.attachments ADD CONSTRAINT attachments_one_parent CHECK(num_nonnulls(document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id)=1);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_equipment_event_scope FOREIGN KEY(tenant_id,equipment_event_id,site_id) REFERENCES app.equipment_events(tenant_id,id,site_id);
CREATE INDEX attachments_equipment_event_idx ON app.attachments(tenant_id,equipment_event_id,status);
CREATE FUNCTION app.can_read_file_parent_core8(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT identity.has_site_access($1,$2) AND (
  ($3 IS NOT NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=$1 AND v.site_id=$2 AND v.id=$3 AND (v.status IN ('published','archived') OR identity.actor_id() IN (v.author_id,v.reviewer_id,v.approver_id)))) OR
  ($4 IS NOT NULL AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.id=$4 AND (r.reported_by=identity.actor_id() OR identity.can_write_site($1,$2)))) OR
  ($5 IS NOT NULL AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=$5 AND identity.can_write_site($1,$2))) OR
  ($6 IS NOT NULL AND EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=$1 AND t.site_id=$2 AND t.id=$6 AND identity.can_write_site($1,$2))) OR
  ($7 IS NOT NULL AND EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=$1 AND q.site_id=$2 AND q.id=$7 AND (q.user_id=identity.actor_id() OR identity.can_write_site($1,$2)))) OR
  ($8 IS NOT NULL AND EXISTS(SELECT 1 FROM app.competency_records c WHERE c.tenant_id=$1 AND c.site_id=$2 AND c.id=$8 AND (c.member_id=identity.actor_id() OR identity.can_write_site($1,$2))))) $$;
CREATE FUNCTION app.can_manage_file_parent_core8(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT identity.has_site_access($1,$2) AND (
  ($3 IS NOT NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=$1 AND v.site_id=$2 AND v.id=$3 AND v.status='draft' AND v.author_id=identity.actor_id() AND identity.can_write_site($1,$2))) OR
  ($4 IS NOT NULL AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=$1 AND r.site_id=$2 AND r.id=$4 AND ((r.status IN ('reported','in_analysis','action_plan') AND identity.can_write_site($1,$2)) OR (r.status='reported' AND r.reported_by=identity.actor_id())))) OR
  ($5 IS NOT NULL AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=$5 AND a.status IN ('planned','in_progress') AND identity.can_write_site($1,$2))) OR
  ($6 IS NOT NULL AND EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=$1 AND t.site_id=$2 AND t.id=$6 AND t.status='planned' AND identity.can_write_site($1,$2))) OR
  ($7 IS NOT NULL AND identity.can_write_site($1,$2) AND EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=$1 AND q.site_id=$2 AND q.id=$7) AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=$1 AND r.qualification_id=$7) AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_verifications v WHERE v.tenant_id=$1 AND v.qualification_id=$7 AND v.result='verified') AND NOT EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=$1 AND a.status IN ('in_progress','completed') AND (a.lead_qualification_id=$7 OR EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(a.team_snapshot,'[]'::jsonb)) m WHERE m->'qualification'->>'id'=$7::text) OR EXISTS(SELECT 1 FROM app.audit_team_members m WHERE m.tenant_id=a.tenant_id AND m.audit_id=a.id AND m.qualification_snapshot->>'id'=$7::text)))) OR
  ($8 IS NOT NULL AND EXISTS(SELECT 1 FROM app.competency_records c WHERE c.tenant_id=$1 AND c.site_id=$2 AND c.id=$8 AND c.created_at>clock_timestamp()-interval '1 hour' AND identity.can_write_site($1,$2)))) $$;
CREATE FUNCTION app.lock_file_parent_core8(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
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
 ELSE PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test);
 END IF;
END $$;
CREATE OR REPLACE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_read_file_parent_core8($1,$2,$3,$4,$5,$6,$7,$8) OR ($9 IS NOT NULL AND identity.has_site_access($1,$2) AND EXISTS(SELECT 1 FROM app.equipment_events e WHERE e.tenant_id=$1 AND e.site_id=$2 AND e.id=$9 AND identity.can_write_site($1,$2))) $$;
CREATE OR REPLACE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_manage_file_parent_core8($1,$2,$3,$4,$5,$6,$7,$8) OR ($9 IS NOT NULL AND identity.can_write_site($1,$2) AND EXISTS(SELECT 1 FROM app.equipment_events e WHERE e.tenant_id=$1 AND e.site_id=$2 AND e.id=$9 AND e.performed_by=identity.actor_id() AND e.created_at>clock_timestamp()-interval '1 hour')) $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent_core8($1,$2,$3,$4,$5,$6,$7,$8); END $$;
CREATE OR REPLACE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid) RETURNS text LANGUAGE sql STABLE SET search_path='' AS $$ SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('id',id,'filename',filename,'size',size,'mimeType',mime_type,'sha256',sha256) ORDER BY id)::text,'[]'),'UTF8')),'hex') FROM app.attachments WHERE tenant_id=$1 AND (document_version_id=$2 OR report_id=$3 OR audit_id=$4 OR control_test_id=$5 OR auditor_qualification_id=$6 OR competency_record_id=$7 OR equipment_event_id=$8) AND status='ready' $$;
CREATE OR REPLACE FUNCTION app.guard_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ DECLARE active_files integer; BEGIN
 PERFORM app.lock_file_parent(NEW.tenant_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id,NEW.equipment_event_id);
 IF NOT app.can_manage_file_parent(NEW.tenant_id,NEW.site_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id,NEW.equipment_event_id) THEN RAISE EXCEPTION 'File parent is immutable or unavailable' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN SELECT count(*) INTO active_files FROM app.attachments WHERE tenant_id=NEW.tenant_id AND (document_version_id=NEW.document_version_id OR report_id=NEW.report_id OR audit_id=NEW.audit_id OR control_test_id=NEW.control_test_id OR auditor_qualification_id=NEW.auditor_qualification_id OR competency_record_id=NEW.competency_record_id OR equipment_event_id=NEW.equipment_event_id) AND status IN ('pending','ready'); IF active_files>=20 THEN RAISE EXCEPTION 'Maximum number of attachments reached' USING ERRCODE='23514'; END IF;
 ELSE IF OLD.status='deleted' OR (OLD.status IN ('ready','rejected') AND NEW.status<>'deleted') OR (OLD.status='pending' AND NEW.status NOT IN ('ready','rejected','deleted')) THEN RAISE EXCEPTION 'Invalid attachment transition' USING ERRCODE='23514'; END IF; IF OLD.object_key IS NOT NULL AND NEW.object_key IS DISTINCT FROM OLD.object_key THEN RAISE EXCEPTION 'Verified file identity is immutable' USING ERRCODE='23514'; END IF; NEW.revision:=OLD.revision+1; END IF; RETURN NEW; END $$;
DROP POLICY attachments_read ON app.attachments;
CREATE POLICY attachments_read ON app.attachments FOR SELECT USING(app.can_read_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id) AND (status='ready' OR created_by=identity.actor_id() OR app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id)));
DROP POLICY attachments_create ON app.attachments;
CREATE POLICY attachments_create ON app.attachments FOR INSERT WITH CHECK(created_by=identity.actor_id() AND app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id));
DROP POLICY attachments_update ON app.attachments;
CREATE POLICY attachments_update ON app.attachments FOR UPDATE USING(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id) AND (created_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id))) WITH CHECK(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id));
REVOKE ALL ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT SELECT,INSERT(id,tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,filename,mime_type,size,sha256,staging_key,created_by) ON app.attachments TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;
CREATE INDEX equipment_events_latest_idx ON app.equipment_events(tenant_id,site_id,equipment_id,performed_on DESC,id DESC);
CREATE INDEX equipment_events_due_idx ON app.equipment_events(tenant_id,site_id,next_due_on) WHERE next_due_on IS NOT NULL;
ALTER TABLE app.equipment_register ENABLE ROW LEVEL SECURITY; ALTER TABLE app.equipment_register FORCE ROW LEVEL SECURITY;
ALTER TABLE app.equipment_events ENABLE ROW LEVEL SECURITY; ALTER TABLE app.equipment_events FORCE ROW LEVEL SECURITY;
CREATE POLICY equipment_register_read ON app.equipment_register FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY equipment_register_insert ON app.equipment_register FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,owner_id));
CREATE POLICY equipment_events_read ON app.equipment_events FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY equipment_events_insert ON app.equipment_events FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND performed_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,performed_by));
CREATE TRIGGER equipment_register_immutable BEFORE UPDATE OR DELETE ON app.equipment_register FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE TRIGGER equipment_events_immutable BEFORE UPDATE OR DELETE ON app.equipment_events FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.equipment_register,app.equipment_events FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,name,asset_tag,serial_number,manufacturer,model,location,criticality,calibration_interval_months,owner_id,created_by) ON app.equipment_register TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,equipment_id,event_type,performed_on,next_due_on,result,provider,evidence_reference,conclusion,performed_by) ON app.equipment_events TO sentinelle_app;

REVOKE ALL ON FUNCTION app.can_read_file_parent_core8(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent_core8(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent_core8(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.can_read_file_parent_core8(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent_core8(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent_core8(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;
