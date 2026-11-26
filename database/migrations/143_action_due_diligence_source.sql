-- Keep a direct, immutable source link from treatment actions to the due-diligence finding.
ALTER TABLE app.ethics_due_diligence_entries ADD CONSTRAINT ethics_due_diligence_scope UNIQUE(tenant_id,id,site_id);
ALTER TABLE app.actions ADD COLUMN ethics_due_diligence_id uuid;
ALTER TABLE app.actions ADD CONSTRAINT action_ethics_due_diligence_scope FOREIGN KEY(tenant_id,ethics_due_diligence_id,site_id) REFERENCES app.ethics_due_diligence_entries(tenant_id,id,site_id);
ALTER TABLE app.actions DROP CONSTRAINT action_single_origin;
ALTER TABLE app.actions ADD CONSTRAINT action_single_origin CHECK(
 (ethics_due_diligence_id IS NULL AND num_nonnulls(report_id,risk_id,obligation_id,control_test_id,context_review_id,hls_diagnostic_clause_id,supplier_evaluation_id,ethics_record_id)<=1)
 OR (ethics_due_diligence_id IS NOT NULL AND ethics_record_id IS NOT NULL AND num_nonnulls(report_id,risk_id,obligation_id,control_test_id,context_review_id,hls_diagnostic_clause_id,supplier_evaluation_id)=0)
);
CREATE INDEX actions_ethics_due_diligence_idx ON app.actions(tenant_id,ethics_due_diligence_id,site_id) WHERE ethics_due_diligence_id IS NOT NULL;

CREATE FUNCTION app.guard_ethics_due_diligence_action() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE source_site uuid;source_party uuid;source_valid boolean;
BEGIN
 IF NEW.ethics_due_diligence_id IS NULL THEN RETURN NEW; END IF;
 SELECT d.site_id,p.id,(d.outcome='concern' AND p.kind='third_party' AND p.risk='high') INTO source_site,source_party,source_valid
 FROM app.ethics_due_diligence_entries d JOIN app.ethics_records e ON e.tenant_id=d.tenant_id AND e.id=d.assessment_id
 JOIN app.ethics_records p ON p.tenant_id=e.tenant_id AND p.id=e.party_id
 WHERE d.tenant_id=NEW.tenant_id AND d.id=NEW.ethics_due_diligence_id AND e.site_id=d.site_id;
 IF source_site IS NULL OR source_site<>NEW.site_id OR source_party IS DISTINCT FROM NEW.ethics_record_id OR NOT coalesce(source_valid,false) THEN
  RAISE EXCEPTION 'Action source must be a concerning due-diligence finding for the linked high-risk third party at the same site' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER actions_ethics_due_diligence_guard BEFORE INSERT OR UPDATE OF ethics_due_diligence_id,ethics_record_id,site_id ON app.actions FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_due_diligence_action();
REVOKE ALL ON FUNCTION app.guard_ethics_due_diligence_action() FROM PUBLIC,sentinelle_app;
GRANT INSERT(ethics_due_diligence_id) ON app.actions TO sentinelle_app;

DROP POLICY actions_read ON app.actions;
CREATE POLICY actions_read ON app.actions FOR SELECT USING(identity.has_site_access(tenant_id,site_id)
 AND (report_id IS NULL OR EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.report_id))
 AND (risk_id IS NULL OR EXISTS(SELECT 1 FROM app.risks r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.risk_id))
 AND (obligation_id IS NULL OR EXISTS(SELECT 1 FROM app.obligations o WHERE o.tenant_id=actions.tenant_id AND o.id=actions.obligation_id))
 AND (control_test_id IS NULL OR EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=actions.tenant_id AND t.id=actions.control_test_id))
 AND (context_review_id IS NULL OR EXISTS(SELECT 1 FROM app.context_reviews r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.context_review_id))
 AND (hls_diagnostic_clause_id IS NULL OR EXISTS(SELECT 1 FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=actions.tenant_id AND c.id=actions.hls_diagnostic_clause_id AND c.site_id=actions.site_id))
 AND (supplier_evaluation_id IS NULL OR EXISTS(SELECT 1 FROM app.supplier_evaluations e WHERE e.tenant_id=actions.tenant_id AND e.id=actions.supplier_evaluation_id AND e.site_id=actions.site_id))
 AND (ethics_record_id IS NULL OR EXISTS(SELECT 1 FROM app.ethics_records e WHERE e.tenant_id=actions.tenant_id AND e.id=actions.ethics_record_id AND e.site_id=actions.site_id AND e.kind='third_party'))
 AND (ethics_due_diligence_id IS NULL OR EXISTS(SELECT 1 FROM app.ethics_due_diligence_entries d WHERE d.tenant_id=actions.tenant_id AND d.id=actions.ethics_due_diligence_id AND d.site_id=actions.site_id AND d.outcome='concern')));
DROP POLICY actions_create ON app.actions;
CREATE POLICY actions_create ON app.actions FOR INSERT WITH CHECK(
 identity.can_write_site(tenant_id,site_id) AND identity.can_assign_site(tenant_id,site_id,owner_id)
 AND (context_review_id IS NULL OR EXISTS(SELECT 1 FROM app.context_reviews r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.context_review_id AND r.site_id=actions.site_id AND NOT EXISTS(SELECT 1 FROM app.context_reviews newer WHERE newer.tenant_id=r.tenant_id AND newer.supersedes_id=r.id)))
 AND (supplier_evaluation_id IS NULL OR EXISTS(SELECT 1 FROM app.supplier_evaluations e WHERE e.tenant_id=actions.tenant_id AND e.id=actions.supplier_evaluation_id AND e.site_id=actions.site_id AND e.recommendation IN ('conditional','suspended')))
 AND (ethics_record_id IS NULL OR EXISTS(SELECT 1 FROM app.ethics_records e WHERE e.tenant_id=actions.tenant_id AND e.id=actions.ethics_record_id AND e.site_id=actions.site_id AND e.kind='third_party' AND e.risk='high'))
 AND (ethics_due_diligence_id IS NULL OR EXISTS(SELECT 1 FROM app.ethics_due_diligence_entries d WHERE d.tenant_id=actions.tenant_id AND d.id=actions.ethics_due_diligence_id AND d.site_id=actions.site_id AND d.outcome='concern' AND d.assessment_id IN (SELECT e.id FROM app.ethics_records e WHERE e.tenant_id=actions.tenant_id AND e.site_id=actions.site_id AND e.kind='assessment')))
);
