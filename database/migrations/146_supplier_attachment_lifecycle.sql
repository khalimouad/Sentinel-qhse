-- Allow the evaluating author to finish or cancel an existing upload after
-- the one-hour upload window, without allowing any new file to be created.
CREATE FUNCTION app.can_manage_supplier_attachment_lifecycle(target_tenant uuid,target_site uuid,target_evaluation uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT target_evaluation IS NOT NULL AND identity.can_write_site($1,$2)
  AND EXISTS(SELECT 1 FROM app.supplier_evaluations e WHERE e.tenant_id=$1 AND e.site_id=$2 AND e.id=$3 AND e.evaluated_by=identity.actor_id())
$$;

DROP POLICY attachments_update ON app.attachments;
CREATE POLICY attachments_update ON app.attachments FOR UPDATE
 USING((app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id,ethics_confidential_case_id)
   OR app.can_manage_supplier_attachment_lifecycle(tenant_id,site_id,supplier_evaluation_id))
  AND (created_by=identity.actor_id() OR identity.can_write_site(tenant_id,site_id)))
 WITH CHECK(app.can_manage_file_parent(tenant_id,site_id,document_version_id,report_id,audit_id,control_test_id,auditor_qualification_id,competency_record_id,equipment_event_id,supplier_evaluation_id,safety_ppe_record_id,record_comment_id,action_comment_id,food_safety_control_check_id,food_safety_lab_result_id,food_safety_prerequisite_record_id,food_safety_recall_event_id,ethics_confidential_case_id)
   OR app.can_manage_supplier_attachment_lifecycle(tenant_id,site_id,supplier_evaluation_id));

CREATE OR REPLACE FUNCTION app.guard_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE active_files integer;
BEGIN
 PERFORM app.lock_file_parent(NEW.tenant_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id,NEW.equipment_event_id,NEW.supplier_evaluation_id,NEW.safety_ppe_record_id,NEW.record_comment_id,NEW.action_comment_id,NEW.food_safety_control_check_id,NEW.food_safety_lab_result_id,NEW.food_safety_prerequisite_record_id,NEW.food_safety_recall_event_id,NEW.ethics_confidential_case_id);
 IF TG_OP='INSERT' THEN
  IF NOT app.can_manage_file_parent(NEW.tenant_id,NEW.site_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id,NEW.equipment_event_id,NEW.supplier_evaluation_id,NEW.safety_ppe_record_id,NEW.record_comment_id,NEW.action_comment_id,NEW.food_safety_control_check_id,NEW.food_safety_lab_result_id,NEW.food_safety_prerequisite_record_id,NEW.food_safety_recall_event_id,NEW.ethics_confidential_case_id) THEN RAISE EXCEPTION 'File parent is immutable or unavailable' USING ERRCODE='42501'; END IF;
  SELECT count(*) INTO active_files FROM app.attachments WHERE tenant_id=NEW.tenant_id AND (document_version_id=NEW.document_version_id OR report_id=NEW.report_id OR audit_id=NEW.audit_id OR control_test_id=NEW.control_test_id OR auditor_qualification_id=NEW.auditor_qualification_id OR competency_record_id=NEW.competency_record_id OR equipment_event_id=NEW.equipment_event_id OR supplier_evaluation_id=NEW.supplier_evaluation_id OR safety_ppe_record_id=NEW.safety_ppe_record_id OR record_comment_id=NEW.record_comment_id OR action_comment_id=NEW.action_comment_id OR food_safety_control_check_id=NEW.food_safety_control_check_id OR food_safety_lab_result_id=NEW.food_safety_lab_result_id OR food_safety_prerequisite_record_id=NEW.food_safety_prerequisite_record_id OR food_safety_recall_event_id=NEW.food_safety_recall_event_id OR ethics_confidential_case_id=NEW.ethics_confidential_case_id) AND status IN ('pending','ready');
  IF active_files>=20 THEN RAISE EXCEPTION 'Maximum number of attachments reached' USING ERRCODE='23514'; END IF;
 ELSE
  IF NOT (app.can_manage_file_parent(NEW.tenant_id,NEW.site_id,NEW.document_version_id,NEW.report_id,NEW.audit_id,NEW.control_test_id,NEW.auditor_qualification_id,NEW.competency_record_id,NEW.equipment_event_id,NEW.supplier_evaluation_id,NEW.safety_ppe_record_id,NEW.record_comment_id,NEW.action_comment_id,NEW.food_safety_control_check_id,NEW.food_safety_lab_result_id,NEW.food_safety_prerequisite_record_id,NEW.food_safety_recall_event_id,NEW.ethics_confidential_case_id)
   OR app.can_manage_supplier_attachment_lifecycle(NEW.tenant_id,NEW.site_id,NEW.supplier_evaluation_id)) THEN RAISE EXCEPTION 'File parent is immutable or unavailable' USING ERRCODE='42501'; END IF;
  IF OLD.status='deleted' OR (OLD.status IN ('ready','rejected') AND NEW.status<>'deleted') OR (OLD.status='pending' AND NEW.status NOT IN ('ready','rejected','deleted')) THEN RAISE EXCEPTION 'Invalid attachment transition' USING ERRCODE='23514'; END IF;
  IF OLD.object_key IS NOT NULL AND NEW.object_key IS DISTINCT FROM OLD.object_key THEN RAISE EXCEPTION 'Verified file identity is immutable' USING ERRCODE='23514'; END IF;
  NEW.revision:=OLD.revision+1;
 END IF;
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION app.can_manage_supplier_attachment_lifecycle(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.can_manage_supplier_attachment_lifecycle(uuid,uuid,uuid) TO sentinelle_app;
