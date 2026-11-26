ALTER TABLE app.actions ADD COLUMN context_review_id uuid;
ALTER TABLE app.actions ADD CONSTRAINT action_context_review_scope
 FOREIGN KEY(tenant_id,context_review_id,site_id) REFERENCES app.context_reviews(tenant_id,id,site_id);
ALTER TABLE app.actions DROP CONSTRAINT action_single_origin;
ALTER TABLE app.actions ADD CONSTRAINT action_single_origin
 CHECK(num_nonnulls(report_id,risk_id,obligation_id,control_test_id,context_review_id)<=1);
CREATE INDEX actions_context_review_idx ON app.actions(tenant_id,context_review_id,site_id) WHERE context_review_id IS NOT NULL;
DROP POLICY actions_create ON app.actions;
CREATE POLICY actions_create ON app.actions FOR INSERT WITH CHECK (
 identity.can_write_site(tenant_id,site_id)
 AND identity.can_assign_site(tenant_id,site_id,owner_id)
 AND (context_review_id IS NULL OR EXISTS(
  SELECT 1 FROM app.context_reviews r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.context_review_id
   AND r.site_id=actions.site_id AND NOT EXISTS(SELECT 1 FROM app.context_reviews newer
    WHERE newer.tenant_id=r.tenant_id AND newer.supersedes_id=r.id)
 ))
);
GRANT INSERT(context_review_id) ON app.actions TO sentinelle_app;
