-- Private file evidence for immutable food-safety assurance records.
ALTER TABLE app.food_safety_control_checks ADD CONSTRAINT food_safety_checks_attachment_scope UNIQUE(tenant_id,id,site_id);
ALTER TABLE app.food_safety_lab_results ADD CONSTRAINT food_safety_lab_results_attachment_scope UNIQUE(tenant_id,id,site_id);
ALTER TABLE app.food_safety_prerequisite_records ADD CONSTRAINT food_safety_prp_records_attachment_scope UNIQUE(tenant_id,id,site_id);
ALTER TABLE app.food_safety_recall_events ADD CONSTRAINT food_safety_recall_events_attachment_scope UNIQUE(tenant_id,id,site_id);

ALTER TABLE app.attachments ADD COLUMN food_safety_control_check_id uuid;
ALTER TABLE app.attachments ADD COLUMN food_safety_lab_result_id uuid;
ALTER TABLE app.attachments ADD COLUMN food_safety_prerequisite_record_id uuid;
ALTER TABLE app.attachments ADD COLUMN food_safety_recall_event_id uuid;
ALTER TABLE app.attachments DROP CONSTRAINT attachments_one_parent;
ALTER TABLE app.attachments ADD CONSTRAINT attachments_one_parent CHECK(num_nonnulls(document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id)=1);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_food_safety_check_scope FOREIGN KEY(tenant_id,food_safety_control_check_id,site_id) REFERENCES app.food_safety_control_checks(tenant_id,id,site_id);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_food_safety_lab_result_scope FOREIGN KEY(tenant_id,food_safety_lab_result_id,site_id) REFERENCES app.food_safety_lab_results(tenant_id,id,site_id);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_food_safety_prp_record_scope FOREIGN KEY(tenant_id,food_safety_prerequisite_record_id,site_id) REFERENCES app.food_safety_prerequisite_records(tenant_id,id,site_id);
ALTER TABLE app.attachments ADD CONSTRAINT attachments_food_safety_recall_event_scope FOREIGN KEY(tenant_id,food_safety_recall_event_id,site_id) REFERENCES app.food_safety_recall_events(tenant_id,id,site_id);
CREATE INDEX attachments_food_safety_check_idx ON app.attachments(tenant_id,food_safety_control_check_id,status);
CREATE INDEX attachments_food_safety_lab_result_idx ON app.attachments(tenant_id,food_safety_lab_result_id,status);
CREATE INDEX attachments_food_safety_prp_record_idx ON app.attachments(tenant_id,food_safety_prerequisite_record_id,status);
CREATE INDEX attachments_food_safety_recall_event_idx ON app.attachments(tenant_id,food_safety_recall_event_id,status);

CREATE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid,target_supplier_evaluation uuid,target_safety_ppe_record uuid,target_record_comment uuid,target_action_comment uuid,target_food_safety_check uuid,target_food_safety_lab_result uuid,target_food_safety_prp_record uuid,target_food_safety_recall_event uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT app.can_read_file_parent($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
 OR ($14 IS NOT NULL AND identity.has_site_access($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_control_checks x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$14))
 OR ($15 IS NOT NULL AND identity.has_site_access($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_lab_results x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$15))
 OR ($16 IS NOT NULL AND identity.has_site_access($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_prerequisite_records x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$16))
 OR ($17 IS NOT NULL AND identity.has_site_access($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_recall_events x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$17))
$$;
CREATE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid,target_supplier_evaluation uuid,target_safety_ppe_record uuid,target_record_comment uuid,target_action_comment uuid,target_food_safety_check uuid,target_food_safety_lab_result uuid,target_food_safety_prp_record uuid,target_food_safety_recall_event uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
 OR ($14 IS NOT NULL AND identity.can_write_site($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_control_checks x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$14))
 OR ($15 IS NOT NULL AND identity.can_write_site($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_lab_results x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$15))
 OR ($16 IS NOT NULL AND identity.can_write_site($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_prerequisite_records x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$16))
 OR ($17 IS NOT NULL AND identity.can_write_site($1,$2) AND EXISTS(SELECT 1 FROM app.food_safety_recall_events x WHERE x.tenant_id=$1 AND x.site_id=$2 AND x.id=$17 AND NOT EXISTS(SELECT 1 FROM app.food_safety_recall_events c WHERE c.tenant_id=x.tenant_id AND c.recall_id=x.recall_id AND c.event_type='closed')))
$$;
CREATE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid,target_supplier_evaluation uuid,target_safety_ppe_record uuid,target_record_comment uuid,target_action_comment uuid,target_food_safety_check uuid,target_food_safety_lab_result uuid,target_food_safety_prp_record uuid,target_food_safety_recall_event uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF $16 IS NOT NULL THEN
  PERFORM 1 FROM app.food_safety_recall_events e JOIN app.food_safety_recalls r ON r.tenant_id=e.tenant_id AND r.id=e.recall_id WHERE e.tenant_id=$1 AND e.id=$16 FOR UPDATE OF r;
  RETURN;
 END IF;
 IF $13 IS NOT NULL OR $14 IS NOT NULL OR $15 IS NOT NULL THEN RETURN; END IF;
 PERFORM app.lock_file_parent($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
END $$;
CREATE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid,target_equipment_event uuid,target_supplier_evaluation uuid,target_safety_ppe_record uuid,target_record_comment uuid,target_action_comment uuid,target_food_safety_check uuid,target_food_safety_lab_result uuid,target_food_safety_prp_record uuid,target_food_safety_recall_event uuid) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT encode(sha256(convert_to(coalesce(jsonb_agg(jsonb_build_object('id',id,'filename',filename,'size',size,'mimeType',mime_type,'sha256',sha256) ORDER BY id)::text,'[]'),'UTF8')),'hex')
 FROM app.attachments WHERE tenant_id=$1 AND (document_version_id=$2 OR report_id=$3 OR audit_id=$4 OR control_test_id=$5 OR auditor_qualification_id=$6 OR competency_record_id=$7 OR equipment_event_id=$8 OR supplier_evaluation_id=$9 OR safety_ppe_record_id=$10 OR record_comment_id=$11 OR action_comment_id=$12 OR food_safety_control_check_id=$13 OR food_safety_lab_result_id=$14 OR food_safety_prerequisite_record_id=$15 OR food_safety_recall_event_id=$16) AND status='ready'
$$;

CREATE OR REPLACE FUNCTION app.guard_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE active_files integer;
BEGIN
 PERFORM app.lock_file_parent(NEW.tenant_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id,NEW.equipment_event_id,NEW.supplier_evaluation_id,NEW.safety_ppe_record_id,NEW.record_comment_id,NEW.action_comment_id,NEW.food_safety_control_check_id,NEW.food_safety_lab_result_id,NEW.food_safety_prerequisite_record_id,NEW.food_safety_recall_event_id);
 IF NOT app.can_manage_file_parent(NEW.tenant_id,NEW.site_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id,NEW.equipment_event_id,NEW.supplier_evaluation_id,NEW.safety_ppe_record_id,NEW.record_comment_id,NEW.action_comment_id,NEW.food_safety_control_check_id,NEW.food_safety_lab_result_id,NEW.food_safety_prerequisite_record_id,NEW.food_safety_recall_event_id) THEN RAISE EXCEPTION 'File parent is immutable or unavailable' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  SELECT count(*) INTO active_files FROM app.attachments WHERE tenant_id=NEW.tenant_id AND (document_version_id=NEW.document_version_id OR report_id=NEW.report_id OR audit_id=NEW.audit_id OR control_test_id=NEW.control_test_id OR auditor_qualification_id=NEW.auditor_qualification_id OR competency_record_id=NEW.competency_record_id OR equipment_event_id=NEW.equipment_event_id OR supplier_evaluation_id=NEW.supplier_evaluation_id OR safety_ppe_record_id=NEW.safety_ppe_record_id OR record_comment_id=NEW.record_comment_id OR action_comment_id=NEW.action_comment_id OR food_safety_control_check_id=NEW.food_safety_control_check_id OR food_safety_lab_result_id=NEW.food_safety_lab_result_id OR food_safety_prerequisite_record_id=NEW.food_safety_prerequisite_record_id OR food_safety_recall_event_id=NEW.food_safety_recall_event_id) AND status IN ('pending','ready');
  IF active_files>=20 THEN RAISE EXCEPTION 'Maximum number of attachments reached' USING ERRCODE='23514'; END IF;
 ELSE
  IF OLD.status='deleted' OR (OLD.status IN ('ready','rejected') AND NEW.status<>'deleted') OR (OLD.status='pending' AND NEW.status NOT IN ('ready','rejected','deleted')) THEN RAISE EXCEPTION 'Invalid attachment transition' USING ERRCODE='23514'; END IF;
  IF OLD.object_key IS NOT NULL AND NEW.object_key IS DISTINCT FROM OLD.object_key THEN RAISE EXCEPTION 'Verified file identity is immutable' USING ERRCODE='23514'; END IF;
  NEW.revision:=OLD.revision+1;
 END IF;
 RETURN NEW;
END $$;

DROP POLICY attachments_read ON app.attachments;
CREATE POLICY attachments_read ON app.attachments FOR SELECT USING(app.can_read_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id) AND (status='ready' OR (status='deleted' AND food_safety_recall_event_id IS NOT NULL) OR created_by=identity.actor_id() OR app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id)));
DROP POLICY attachments_create ON app.attachments;
CREATE POLICY attachments_create ON app.attachments FOR INSERT WITH CHECK(created_by=identity.actor_id() AND app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id));
DROP POLICY attachments_update ON app.attachments;
CREATE POLICY attachments_update ON app.attachments FOR UPDATE USING(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id) AND (created_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id))) WITH CHECK(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id));

REVOKE ALL ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT INSERT(id,tenant_id,site_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id,filename,mime_type,size,sha256,staging_key,created_by) ON app.attachments TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;
