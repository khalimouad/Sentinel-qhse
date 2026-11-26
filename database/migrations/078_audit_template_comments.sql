ALTER TABLE app.record_comments DROP CONSTRAINT record_comments_target_type_check;
ALTER TABLE app.record_comments ADD CONSTRAINT record_comments_target_type_check
  CHECK(target_type IN ('report','risk','obligation','audit','control_test','process','document','context_review','context_factor','interested_party','process_indicator','audit_programme','audit_template'));

CREATE OR REPLACE FUNCTION app.record_comment_parent_exists(target_tenant uuid,target_site uuid,target_type text,target_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE $3
  WHEN 'report' THEN EXISTS(SELECT 1 FROM app.reports p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'risk' THEN EXISTS(SELECT 1 FROM app.risks p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'obligation' THEN EXISTS(SELECT 1 FROM app.obligations p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'audit' THEN EXISTS(SELECT 1 FROM app.audits p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'control_test' THEN EXISTS(SELECT 1 FROM app.control_tests p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'process' THEN EXISTS(SELECT 1 FROM app.processes p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'document' THEN EXISTS(SELECT 1 FROM app.documents p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'context_review' THEN EXISTS(SELECT 1 FROM app.context_reviews p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'context_factor' THEN EXISTS(SELECT 1 FROM app.context_factors p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'interested_party' THEN EXISTS(SELECT 1 FROM app.interested_parties p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'process_indicator' THEN EXISTS(SELECT 1 FROM app.process_indicators p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'audit_programme' THEN EXISTS(SELECT 1 FROM app.audit_programmes p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'audit_template' THEN EXISTS(SELECT 1 FROM app.audit_templates p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  ELSE false
 END
$$;
