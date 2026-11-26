CREATE TABLE app.hls_diagnostics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  standard_title text NOT NULL CHECK(length(btrim(standard_title)) BETWEEN 1 AND 300),
  standard_edition text NOT NULL CHECK(length(btrim(standard_edition)) BETWEEN 1 AND 200),
  scope text NOT NULL CHECK(length(btrim(scope)) BETWEEN 1 AND 4000),
  review_on date NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK(revision>0),
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,id,site_id),
  UNIQUE(tenant_id,supersedes_id),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.hls_diagnostics(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  CHECK((supersedes_id IS NULL AND revision=1) OR (supersedes_id IS NOT NULL AND revision>1))
);
CREATE INDEX hls_diagnostics_site_idx ON app.hls_diagnostics(tenant_id,site_id,created_at DESC,id DESC);

CREATE TABLE app.hls_diagnostic_clauses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  diagnostic_id uuid NOT NULL,
  clause_ref text NOT NULL CHECK(length(btrim(clause_ref)) BETWEEN 1 AND 120),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 500),
  assessment_status text NOT NULL CHECK(assessment_status IN ('not_assessed','compliant','partial','noncompliant','not_applicable')),
  justification text NOT NULL CHECK(length(btrim(justification)) BETWEEN 1 AND 4000),
  evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
  owner_id uuid NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,diagnostic_id,clause_ref),
  UNIQUE(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,diagnostic_id,site_id) REFERENCES app.hls_diagnostics(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX hls_diagnostic_clauses_parent_idx ON app.hls_diagnostic_clauses(tenant_id,diagnostic_id,clause_ref);
CREATE INDEX hls_diagnostic_clauses_owner_idx ON app.hls_diagnostic_clauses(tenant_id,owner_id);

ALTER TABLE app.hls_diagnostics ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.hls_diagnostics FORCE ROW LEVEL SECURITY;
ALTER TABLE app.hls_diagnostic_clauses ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.hls_diagnostic_clauses FORCE ROW LEVEL SECURITY;
CREATE POLICY hls_diagnostics_read ON app.hls_diagnostics FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY hls_diagnostics_insert ON app.hls_diagnostics FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id());
CREATE POLICY hls_clauses_read ON app.hls_diagnostic_clauses FOR SELECT USING(identity.can_write_site(tenant_id,site_id) AND EXISTS(SELECT 1 FROM app.hls_diagnostics d WHERE d.tenant_id=hls_diagnostic_clauses.tenant_id AND d.id=hls_diagnostic_clauses.diagnostic_id));
CREATE POLICY hls_clauses_insert ON app.hls_diagnostic_clauses FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id() AND EXISTS(SELECT 1 FROM app.hls_diagnostics d WHERE d.tenant_id=hls_diagnostic_clauses.tenant_id AND d.id=hls_diagnostic_clauses.diagnostic_id AND d.created_by=identity.actor_id()));
CREATE TRIGGER hls_diagnostics_immutable BEFORE UPDATE OR DELETE ON app.hls_diagnostics FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE TRIGGER hls_diagnostic_clauses_immutable BEFORE UPDATE OR DELETE ON app.hls_diagnostic_clauses FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.hls_diagnostics,app.hls_diagnostic_clauses FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,standard_title,standard_edition,scope,review_on,revision,supersedes_id,created_by) ON app.hls_diagnostics TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,diagnostic_id,clause_ref,title,assessment_status,justification,evidence_reference,owner_id,created_by) ON app.hls_diagnostic_clauses TO sentinelle_app;

ALTER TABLE app.actions ADD COLUMN hls_diagnostic_clause_id uuid;
ALTER TABLE app.actions ADD CONSTRAINT action_hls_clause_scope FOREIGN KEY(tenant_id,hls_diagnostic_clause_id,site_id)
  REFERENCES app.hls_diagnostic_clauses(tenant_id,id,site_id);
ALTER TABLE app.actions DROP CONSTRAINT action_single_origin;
ALTER TABLE app.actions ADD CONSTRAINT action_single_origin CHECK(num_nonnulls(report_id,risk_id,obligation_id,control_test_id,context_review_id,hls_diagnostic_clause_id)<=1);
CREATE INDEX actions_hls_diagnostic_clause_idx ON app.actions(tenant_id,hls_diagnostic_clause_id,site_id);
DROP POLICY actions_read ON app.actions;
CREATE POLICY actions_read ON app.actions FOR SELECT USING(identity.has_site_access(tenant_id,site_id)
  AND (report_id IS NULL OR EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.report_id))
  AND (risk_id IS NULL OR EXISTS(SELECT 1 FROM app.risks r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.risk_id))
  AND (obligation_id IS NULL OR EXISTS(SELECT 1 FROM app.obligations o WHERE o.tenant_id=actions.tenant_id AND o.id=actions.obligation_id))
  AND (control_test_id IS NULL OR EXISTS(SELECT 1 FROM app.control_tests t WHERE t.tenant_id=actions.tenant_id AND t.id=actions.control_test_id))
  AND (context_review_id IS NULL OR EXISTS(SELECT 1 FROM app.context_reviews r WHERE r.tenant_id=actions.tenant_id AND r.id=actions.context_review_id))
  AND (hls_diagnostic_clause_id IS NULL OR EXISTS(SELECT 1 FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=actions.tenant_id AND c.id=actions.hls_diagnostic_clause_id AND c.site_id=actions.site_id)));
GRANT INSERT(hls_diagnostic_clause_id) ON app.actions TO sentinelle_app;
