CREATE TABLE app.competency_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  member_id uuid NOT NULL,
  competency text NOT NULL CHECK(length(btrim(competency)) BETWEEN 1 AND 200),
  record_type text NOT NULL CHECK(record_type IN ('assessment','training','authorization')),
  level integer CHECK(level BETWEEN 0 AND 5),
  outcome text NOT NULL CHECK(length(btrim(outcome)) BETWEEN 1 AND 2000),
  provider text CHECK(provider IS NULL OR length(btrim(provider)) BETWEEN 1 AND 200),
  completed_on date NOT NULL,
  valid_until date,
  evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
  assessed_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,member_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,assessed_by) REFERENCES identity.memberships(tenant_id,user_id),
  CHECK(valid_until IS NULL OR valid_until>=completed_on),
  CHECK(record_type<>'training' OR provider IS NOT NULL)
);
CREATE INDEX competency_records_site_member_idx ON app.competency_records(tenant_id,site_id,member_id,competency,completed_on DESC,id);
CREATE INDEX competency_records_expiry_idx ON app.competency_records(tenant_id,site_id,valid_until) WHERE valid_until IS NOT NULL;
ALTER TABLE app.competency_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.competency_records FORCE ROW LEVEL SECURITY;
CREATE POLICY competency_records_read ON app.competency_records FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY competency_records_holder_read ON app.competency_records FOR SELECT USING(member_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY competency_records_insert ON app.competency_records FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND assessed_by=identity.actor_id() AND assessed_by<>member_id AND identity.can_review_site(tenant_id,site_id,member_id));
CREATE TRIGGER competency_records_immutable BEFORE UPDATE OR DELETE ON app.competency_records FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.competency_records FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,member_id,competency,record_type,level,outcome,provider,completed_on,valid_until,evidence_reference,assessed_by) ON app.competency_records TO sentinelle_app;
