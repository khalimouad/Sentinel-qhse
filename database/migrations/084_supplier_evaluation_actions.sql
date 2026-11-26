ALTER TABLE app.actions ADD COLUMN supplier_evaluation_id uuid;
ALTER TABLE app.actions ADD CONSTRAINT action_supplier_evaluation_scope FOREIGN KEY(tenant_id,supplier_evaluation_id,site_id)
 REFERENCES app.supplier_evaluations(tenant_id,id,site_id);
ALTER TABLE app.actions DROP CONSTRAINT action_single_origin;
ALTER TABLE app.actions ADD CONSTRAINT action_single_origin CHECK(num_nonnulls(report_id,risk_id,obligation_id,control_test_id,context_review_id,hls_diagnostic_clause_id,supplier_evaluation_id)<=1);
CREATE INDEX actions_supplier_evaluation_idx ON app.actions(tenant_id,supplier_evaluation_id,site_id) WHERE supplier_evaluation_id IS NOT NULL;
DROP POLICY actions_read ON app.actions;
CREATE POLICY actions_read ON app.actions FOR SELECT USING(identity.has_site_access(tenant_id,site_id)
 AND (report_id IS NULL OR EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.report_id))
 AND (risk_id IS NULL OR EXISTS(SELECT 1 FROM app.risks r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.risk_id))
 AND (obligation_id IS NULL OR EXISTS(SELECT 1 FROM app.obligations o WHERE o.tenant_id=actions.tenant_id AND o.id=actions.obligation_id))
 AND (control_test_id IS NULL OR EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=actions.tenant_id AND t.id=actions.control_test_id))
 AND (context_review_id IS NULL OR EXISTS(SELECT 1 FROM app.context_reviews r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.context_review_id))
 AND (hls_diagnostic_clause_id IS NULL OR EXISTS(SELECT 1 FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=actions.tenant_id AND c.id=actions.hls_diagnostic_clause_id AND c.site_id=actions.site_id))
 AND (supplier_evaluation_id IS NULL OR EXISTS(SELECT 1 FROM app.supplier_evaluations e WHERE e.tenant_id=actions.tenant_id AND e.id=actions.supplier_evaluation_id AND e.site_id=actions.site_id)));
GRANT INSERT(supplier_evaluation_id) ON app.actions TO sentinelle_app;
DROP POLICY actions_create ON app.actions;
CREATE POLICY actions_create ON app.actions FOR INSERT WITH CHECK(
 identity.can_write_site(tenant_id,site_id) AND identity.can_assign_site(tenant_id,site_id,owner_id)
 AND (context_review_id IS NULL OR EXISTS(SELECT 1 FROM app.context_reviews r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.context_review_id
  AND r.site_id=actions.site_id AND NOT EXISTS(SELECT 1 FROM app.context_reviews newer WHERE newer.tenant_id=r.tenant_id AND newer.supersedes_id=r.id)))
 AND (supplier_evaluation_id IS NULL OR EXISTS(SELECT 1 FROM app.supplier_evaluations e WHERE e.tenant_id=actions.tenant_id AND e.id=actions.supplier_evaluation_id AND e.site_id=actions.site_id AND e.recommendation IN ('conditional','suspended')))
);
