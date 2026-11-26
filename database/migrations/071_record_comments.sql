CREATE TABLE app.record_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,
  target_type text NOT NULL CHECK(target_type IN ('report','risk','obligation','audit','control_test','process','document')),target_id uuid NOT NULL,
  author_id uuid NOT NULL,body text NOT NULL CHECK(length(btrim(body)) BETWEEN 1 AND 4000),request_key uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,target_type,target_id,author_id,request_key),
  FOREIGN KEY(tenant_id,author_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX record_comments_list_idx ON app.record_comments(tenant_id,target_type,target_id,created_at DESC,id DESC);
CREATE INDEX record_comments_site_idx ON app.record_comments(tenant_id,site_id);
CREATE INDEX record_comments_author_idx ON app.record_comments(tenant_id,author_id);

CREATE FUNCTION app.record_comment_parent_exists(target_tenant uuid,target_site uuid,target_type text,target_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE $3
  WHEN 'report' THEN EXISTS(SELECT 1 FROM app.reports p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'risk' THEN EXISTS(SELECT 1 FROM app.risks p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'obligation' THEN EXISTS(SELECT 1 FROM app.obligations p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'audit' THEN EXISTS(SELECT 1 FROM app.audits p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'control_test' THEN EXISTS(SELECT 1 FROM app.control_tests p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'process' THEN EXISTS(SELECT 1 FROM app.processes p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  WHEN 'document' THEN EXISTS(SELECT 1 FROM app.documents p WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.id=$4)
  ELSE false
 END
$$;

ALTER TABLE app.record_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.record_comments FORCE ROW LEVEL SECURITY;
CREATE POLICY record_comments_read ON app.record_comments FOR SELECT USING(
 identity.has_site_access(tenant_id,site_id) AND app.record_comment_parent_exists(tenant_id,site_id,target_type,target_id));
CREATE POLICY record_comments_create ON app.record_comments FOR INSERT WITH CHECK(
 identity.can_write_site(tenant_id,site_id) AND author_id=identity.actor_id()
 AND app.record_comment_parent_exists(tenant_id,site_id,target_type,target_id));
CREATE TRIGGER immutable_record_comments BEFORE UPDATE OR DELETE ON app.record_comments
 FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.record_comments FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.record_comment_parent_exists(uuid,uuid,text,uuid) FROM PUBLIC;
GRANT SELECT ON app.record_comments TO sentinelle_app;
GRANT INSERT(id,tenant_id,site_id,target_type,target_id,author_id,body,request_key) ON app.record_comments TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.record_comment_parent_exists(uuid,uuid,text,uuid) TO sentinelle_app;
