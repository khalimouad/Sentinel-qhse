-- Migration 149: PostgreSQL persistence with strict tenant RLS for Phases A-C specialist modules
-- Modules: Management Reviews (ISO 9.3), AI Compliance Watch (§3), RSE (ISO 26000),
--          Governance & BCP (ISO 37000), Medical Devices (ISO 13485/14971), Cosmetics GMP (ISO 22716).

-- ============================================================================
-- 1. Management Reviews (ISO 9001 §9.3 / HLS)
-- ============================================================================
CREATE TABLE app.management_reviews (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  period_label text NOT NULL DEFAULT '' CHECK (length(period_label) <= 120),
  review_date date NOT NULL,
  standards jsonb NOT NULL DEFAULT '["ISO 9001"]'::jsonb,
  chairperson text NOT NULL DEFAULT '' CHECK (length(chairperson) <= 200),
  participants text NOT NULL DEFAULT '' CHECK (length(participants) <= 2000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved')),
  summary text NOT NULL DEFAULT '' CHECK (length(summary) <= 8000),
  inputs_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  signed_by text,
  signed_at timestamptz,
  signature_hash text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, site_id) REFERENCES app.sites(tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES identity.memberships(tenant_id, user_id)
);

CREATE TABLE app.management_review_decisions (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  review_id uuid NOT NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 400),
  owner_id uuid NOT NULL,
  due_date date NOT NULL,
  action_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (tenant_id, review_id) REFERENCES app.management_reviews(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, owner_id) REFERENCES identity.memberships(tenant_id, user_id)
);

CREATE INDEX management_reviews_tenant_date_idx ON app.management_reviews(tenant_id, review_date DESC, id);
CREATE INDEX management_review_decisions_review_idx ON app.management_review_decisions(tenant_id, review_id, created_at);

-- ============================================================================
-- 2. Regulatory Compliance AI Watch & Audit Log (§3)
-- ============================================================================
CREATE TABLE app.ai_compliance_profiles (
  tenant_id uuid PRIMARY KEY REFERENCES app.tenants(id),
  jurisdictions jsonb NOT NULL DEFAULT '["CI","FR"]'::jsonb,
  sectors jsonb NOT NULL DEFAULT '[]'::jsonb,
  domains jsonb NOT NULL DEFAULT '[]'::jsonb,
  headcount_band text NOT NULL DEFAULT '50-249 salariés' CHECK (length(headcount_band) <= 120),
  icpe_classified boolean NOT NULL DEFAULT false,
  export_europe boolean NOT NULL DEFAULT false,
  last_scan_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.ai_compliance_proposals (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  jurisdiction text NOT NULL CHECK (length(btrim(jurisdiction)) BETWEEN 1 AND 40),
  domain text NOT NULL CHECK (length(btrim(domain)) BETWEEN 1 AND 120),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 400),
  source_title text NOT NULL CHECK (length(btrim(source_title)) BETWEEN 1 AND 400),
  article text NOT NULL DEFAULT '' CHECK (length(article) <= 120),
  source_version text NOT NULL DEFAULT '' CHECK (length(source_version) <= 120),
  source_url text NOT NULL DEFAULT '' CHECK (length(source_url) <= 1000),
  excerpt text NOT NULL DEFAULT '' CHECK (length(excerpt) <= 4000),
  impact_summary text NOT NULL DEFAULT '' CHECK (length(impact_summary) <= 2000),
  confidence numeric(4,2) NOT NULL DEFAULT 0.85 CHECK (confidence >= 0 AND confidence <= 1),
  status text NOT NULL DEFAULT 'pending_validation' CHECK (status IN ('pending_validation', 'validated', 'rejected')),
  detected_at date NOT NULL DEFAULT current_date,
  validated_by text,
  validated_at timestamptz,
  obligation_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.ai_compliance_qa (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  question text NOT NULL CHECK (length(btrim(question)) BETWEEN 1 AND 2000),
  answer text NOT NULL CHECK (length(btrim(answer)) BETWEEN 1 AND 12000),
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  jurisdiction text NOT NULL DEFAULT 'CI' CHECK (length(jurisdiction) <= 40),
  engine text NOT NULL DEFAULT 'Assistant IA' CHECK (length(engine) <= 200),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES identity.memberships(tenant_id, user_id)
);

CREATE TABLE app.ai_compliance_due_diligence (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  third_party_name text NOT NULL CHECK (length(btrim(third_party_name)) BETWEEN 1 AND 300),
  country text NOT NULL DEFAULT 'CI' CHECK (length(country) <= 40),
  category text NOT NULL DEFAULT '' CHECK (length(category) <= 200),
  risk_level text NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high')),
  summary text NOT NULL DEFAULT '' CHECK (length(summary) <= 4000),
  red_flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  recommended_checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewed')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (tenant_id, created_by) REFERENCES identity.memberships(tenant_id, user_id)
);

CREATE TABLE app.ai_compliance_audit_log (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  action text NOT NULL CHECK (length(btrim(action)) BETWEEN 1 AND 80),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL DEFAULT '',
  detail text NOT NULL CHECK (length(btrim(detail)) BETWEEN 1 AND 2000),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (tenant_id, actor_id) REFERENCES identity.memberships(tenant_id, user_id)
);

CREATE INDEX ai_proposals_tenant_idx ON app.ai_compliance_proposals(tenant_id, created_at DESC);
CREATE INDEX ai_qa_tenant_idx ON app.ai_compliance_qa(tenant_id, created_at DESC);
CREATE INDEX ai_dd_tenant_idx ON app.ai_compliance_due_diligence(tenant_id, created_at DESC);
CREATE INDEX ai_audit_tenant_idx ON app.ai_compliance_audit_log(tenant_id, occurred_at DESC);

-- ============================================================================
-- 3. RSE — ISO 26000 (§2.8)
-- ============================================================================
CREATE TABLE app.rse_subjects (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  code text NOT NULL CHECK (code IN ('QC1','QC2','QC3','QC4','QC5','QC6','QC7')),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  score integer NOT NULL DEFAULT 50 CHECK (score BETWEEN 0 AND 100),
  maturity text NOT NULL DEFAULT 'En progrès' CHECK (length(maturity) <= 60),
  owner text NOT NULL DEFAULT '' CHECK (length(owner) <= 200),
  evidence text NOT NULL DEFAULT '' CHECK (length(evidence) <= 4000),
  last_assessed date NOT NULL DEFAULT current_date,
  UNIQUE (tenant_id, code)
);

CREATE TABLE app.rse_indicators (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  domain text NOT NULL CHECK (length(btrim(domain)) BETWEEN 1 AND 80),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 300),
  value text NOT NULL CHECK (length(btrim(value)) BETWEEN 1 AND 120),
  target text NOT NULL DEFAULT '—' CHECK (length(target) <= 120),
  status text NOT NULL DEFAULT 'on_track' CHECK (status IN ('on_track', 'watch')),
  period text NOT NULL DEFAULT '2026' CHECK (length(period) <= 40),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ============================================================================
-- 4. Governance & Continuity — ISO 37000 (§2.5)
-- ============================================================================
CREATE TABLE app.governance_delegations (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  role text NOT NULL CHECK (length(btrim(role)) BETWEEN 1 AND 200),
  holder text NOT NULL CHECK (length(btrim(holder)) BETWEEN 1 AND 200),
  scope text NOT NULL DEFAULT '' CHECK (length(scope) <= 1000),
  threshold text NOT NULL DEFAULT '' CHECK (length(threshold) <= 400),
  valid_until date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.governance_committees (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  cadence text NOT NULL DEFAULT 'Trimestrielle' CHECK (length(cadence) <= 60),
  chair text NOT NULL DEFAULT '' CHECK (length(chair) <= 200),
  last_meeting date NOT NULL DEFAULT current_date,
  next_meeting date NOT NULL,
  quorum_met boolean NOT NULL DEFAULT true,
  key_decision text NOT NULL DEFAULT '' CHECK (length(key_decision) <= 4000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.governance_bcp_plans (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  rto text NOT NULL DEFAULT '4 h' CHECK (length(rto) <= 40),
  rpo text NOT NULL DEFAULT '1 h' CHECK (length(rpo) <= 40),
  owner text NOT NULL DEFAULT '' CHECK (length(owner) <= 200),
  last_exercise date NOT NULL DEFAULT current_date,
  next_exercise date NOT NULL,
  status text NOT NULL DEFAULT 'tested' CHECK (status IN ('tested', 'review_due')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ============================================================================
-- 5. Medical Devices — ISO 13485 & ISO 14971 (§2.9)
-- ============================================================================
CREATE TABLE app.medical_tech_files (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 80),
  device_name text NOT NULL CHECK (length(btrim(device_name)) BETWEEN 1 AND 300),
  device_class text NOT NULL DEFAULT 'Classe IIa' CHECK (length(device_class) <= 60),
  udi_di text NOT NULL DEFAULT '' CHECK (length(udi_di) <= 120),
  version text NOT NULL DEFAULT 'v1.0' CHECK (length(version) <= 40),
  status text NOT NULL DEFAULT 'in_review' CHECK (status IN ('in_review', 'approved')),
  updated_at date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.medical_risks_14971 (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  device_code text NOT NULL CHECK (length(btrim(device_code)) BETWEEN 1 AND 80),
  hazard text NOT NULL CHECK (length(btrim(hazard)) BETWEEN 1 AND 400),
  harm text NOT NULL CHECK (length(btrim(harm)) BETWEEN 1 AND 400),
  severity integer NOT NULL CHECK (severity BETWEEN 1 AND 5),
  probability integer NOT NULL CHECK (probability BETWEEN 1 AND 5),
  residual_acceptable boolean NOT NULL DEFAULT true,
  control_measure text NOT NULL DEFAULT '' CHECK (length(control_measure) <= 1000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.medical_udi_lots (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  udi_pi text NOT NULL CHECK (length(btrim(udi_pi)) BETWEEN 1 AND 120),
  device_name text NOT NULL CHECK (length(btrim(device_name)) BETWEEN 1 AND 300),
  manufactured_on date NOT NULL DEFAULT current_date,
  expiry_on date NOT NULL,
  quantity integer NOT NULL CHECK (quantity >= 0),
  clients_count integer NOT NULL DEFAULT 0 CHECK (clients_count >= 0),
  trace_drill_minutes integer NOT NULL DEFAULT 30 CHECK (trace_drill_minutes >= 0),
  status text NOT NULL DEFAULT 'released' CHECK (status IN ('quarantine', 'released')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.medical_vigilance (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  reference text NOT NULL CHECK (length(btrim(reference)) BETWEEN 1 AND 80),
  device_code text NOT NULL CHECK (length(btrim(device_code)) BETWEEN 1 AND 80),
  report_type text NOT NULL DEFAULT 'Matériovigilance' CHECK (length(report_type) <= 120),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 4000),
  authority_notified boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  reported_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ============================================================================
-- 6. Cosmetics GMP — ISO 22716 (§2.10)
-- ============================================================================
CREATE TABLE app.cosmetics_raw_materials (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 80),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  supplier text NOT NULL DEFAULT '' CHECK (length(supplier) <= 200),
  lot text NOT NULL CHECK (length(btrim(lot)) BETWEEN 1 AND 120),
  coa_verified boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'quarantine' CHECK (status IN ('quarantine', 'released')),
  received_on date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.cosmetics_batches (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  batch_number text NOT NULL CHECK (length(btrim(batch_number)) BETWEEN 1 AND 120),
  product_name text NOT NULL CHECK (length(btrim(product_name)) BETWEEN 1 AND 300),
  dip_ref text NOT NULL DEFAULT '' CHECK (length(dip_ref) <= 120),
  quantity integer NOT NULL CHECK (quantity >= 0),
  micro_check text NOT NULL DEFAULT 'En cours labo' CHECK (length(micro_check) <= 200),
  status text NOT NULL DEFAULT 'quarantine' CHECK (status IN ('quarantine', 'released')),
  released_by text,
  batch_date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE app.cosmetics_deviations (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES app.tenants(id),
  reference text NOT NULL CHECK (length(btrim(reference)) BETWEEN 1 AND 80),
  kind text NOT NULL DEFAULT 'Déviation BPF' CHECK (length(kind) <= 120),
  batch_number text NOT NULL DEFAULT '' CHECK (length(batch_number) <= 120),
  summary text NOT NULL CHECK (length(btrim(summary)) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  deviation_date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ============================================================================
-- Strict Tenant / Site RLS & Least-Privilege Grants to sentinelle_app
-- ============================================================================

-- 1. Site-scoped Management Reviews (enforce site-level access & write rules)
ALTER TABLE app.management_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.management_reviews FORCE ROW LEVEL SECURITY;
CREATE POLICY management_reviews_site_select ON app.management_reviews FOR SELECT
  USING (identity.has_site_access(tenant_id, site_id));
CREATE POLICY management_reviews_site_insert ON app.management_reviews FOR INSERT
  WITH CHECK (identity.can_write_site(tenant_id, site_id) AND created_by = identity.actor_id());
CREATE POLICY management_reviews_site_update ON app.management_reviews FOR UPDATE
  USING (identity.can_write_site(tenant_id, site_id))
  WITH CHECK (identity.can_write_site(tenant_id, site_id));
REVOKE ALL ON app.management_reviews FROM PUBLIC, sentinelle_app;
GRANT SELECT, INSERT, UPDATE ON app.management_reviews TO sentinelle_app;

ALTER TABLE app.management_review_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.management_review_decisions FORCE ROW LEVEL SECURITY;
CREATE POLICY management_review_decisions_site_select ON app.management_review_decisions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM app.management_reviews r
    WHERE r.tenant_id = management_review_decisions.tenant_id AND r.id = management_review_decisions.review_id AND identity.has_site_access(r.tenant_id, r.site_id)
  ));
CREATE POLICY management_review_decisions_site_insert ON app.management_review_decisions FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM app.management_reviews r
    WHERE r.tenant_id = management_review_decisions.tenant_id AND r.id = management_review_decisions.review_id AND identity.can_write_site(r.tenant_id, r.site_id)
  ));
CREATE POLICY management_review_decisions_site_update ON app.management_review_decisions FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM app.management_reviews r
    WHERE r.tenant_id = management_review_decisions.tenant_id AND r.id = management_review_decisions.review_id AND identity.can_write_site(r.tenant_id, r.site_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM app.management_reviews r
    WHERE r.tenant_id = management_review_decisions.tenant_id AND r.id = management_review_decisions.review_id AND identity.can_write_site(r.tenant_id, r.site_id)
  ));
REVOKE ALL ON app.management_review_decisions FROM PUBLIC, sentinelle_app;
GRANT SELECT, INSERT, UPDATE ON app.management_review_decisions TO sentinelle_app;

-- 2. Append-only AI Compliance Audit Log (no UPDATE/DELETE policy, grant, or mutation)
CREATE FUNCTION app.protect_ai_compliance_audit_log() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'AI compliance audit log is append-only' USING ERRCODE = '23514';
END $$;
CREATE TRIGGER ai_compliance_audit_log_immutable
  BEFORE UPDATE OR DELETE ON app.ai_compliance_audit_log
  FOR EACH ROW EXECUTE FUNCTION app.protect_ai_compliance_audit_log();
REVOKE ALL ON FUNCTION app.protect_ai_compliance_audit_log() FROM PUBLIC, sentinelle_app;

ALTER TABLE app.ai_compliance_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_compliance_audit_log FORCE ROW LEVEL SECURITY;
CREATE POLICY ai_compliance_audit_log_tenant_select ON app.ai_compliance_audit_log FOR SELECT
  USING (identity.current_role(tenant_id) IS NOT NULL);
CREATE POLICY ai_compliance_audit_log_tenant_insert ON app.ai_compliance_audit_log FOR INSERT
  WITH CHECK (identity.current_role(tenant_id) IN ('admin', 'manager') AND actor_id = identity.actor_id());
REVOKE ALL ON app.ai_compliance_audit_log FROM PUBLIC, sentinelle_app;
GRANT SELECT, INSERT ON app.ai_compliance_audit_log TO sentinelle_app;

-- 3. Remaining Tenant-Scoped Specialist Tables
DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'ai_compliance_profiles',
    'ai_compliance_proposals',
    'ai_compliance_qa',
    'ai_compliance_due_diligence',
    'rse_subjects',
    'rse_indicators',
    'governance_delegations',
    'governance_committees',
    'governance_bcp_plans',
    'medical_tech_files',
    'medical_risks_14971',
    'medical_udi_lots',
    'medical_vigilance',
    'cosmetics_raw_materials',
    'cosmetics_batches',
    'cosmetics_deviations'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR SELECT USING (identity.current_role(tenant_id) IS NOT NULL)',
      tbl || '_tenant_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR INSERT WITH CHECK (identity.current_role(tenant_id) IN (''admin'',''manager''))',
      tbl || '_tenant_insert', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON app.%I FOR UPDATE USING (identity.current_role(tenant_id) IN (''admin'',''manager'')) WITH CHECK (identity.current_role(tenant_id) IN (''admin'',''manager''))',
      tbl || '_tenant_update', tbl
    );
    EXECUTE format('REVOKE ALL ON app.%I FROM PUBLIC, sentinelle_app', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON app.%I TO sentinelle_app', tbl);
  END LOOP;
END $$;
