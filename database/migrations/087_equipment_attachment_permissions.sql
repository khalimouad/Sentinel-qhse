-- Rebind the legacy attachment overloads to the final nine-argument policies.
CREATE OR REPLACE FUNCTION app.can_read_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_read_file_parent($1,$2,$3,$4,$5,$6,$7,$8,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.can_manage_file_parent(target_tenant uuid,target_site uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.can_manage_file_parent($1,$2,$3,$4,$5,$6,$7,$8,NULL::uuid) $$;
CREATE OR REPLACE FUNCTION app.lock_file_parent(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN PERFORM app.lock_file_parent(target_tenant,target_version,target_report,target_audit,target_control_test,target_qualification,target_competency,NULL::uuid); END $$;
CREATE OR REPLACE FUNCTION app.file_manifest(target_tenant uuid,target_version uuid,target_report uuid,target_audit uuid,target_control_test uuid,target_qualification uuid,target_competency uuid) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$ SELECT app.file_manifest($1,$2,$3,$4,$5,$6,$7,NULL::uuid) $$;
REVOKE ALL ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.can_read_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.can_manage_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.lock_file_parent(uuid,uuid,uuid,uuid,uuid,uuid,uuid),app.file_manifest(uuid,uuid,uuid,uuid,uuid,uuid,uuid) TO sentinelle_app;
