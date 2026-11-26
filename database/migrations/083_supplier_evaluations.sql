CREATE TABLE app.supplier_evaluations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,party_id uuid NOT NULL,
 evaluated_on date NOT NULL,quality_score smallint NOT NULL CHECK(quality_score BETWEEN 1 AND 5),delivery_score smallint NOT NULL CHECK(delivery_score BETWEEN 1 AND 5),
 service_score smallint NOT NULL CHECK(service_score BETWEEN 1 AND 5),compliance_score smallint NOT NULL CHECK(compliance_score BETWEEN 1 AND 5),
 sustainability_score smallint NOT NULL CHECK(sustainability_score BETWEEN 1 AND 5),complaints_count integer NOT NULL DEFAULT 0 CHECK(complaints_count BETWEEN 0 AND 100000),
 audit_reference text NOT NULL DEFAULT '' CHECK(length(audit_reference)<=1000),evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
 conclusion text NOT NULL CHECK(length(btrim(conclusion)) BETWEEN 1 AND 4000),recommendation text NOT NULL CHECK(recommendation IN ('approved','conditional','suspended')),
 next_review_on date NOT NULL,evaluated_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,party_id,site_id) REFERENCES app.ethics_records(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,evaluated_by) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK(next_review_on>=evaluated_on)
);
CREATE INDEX supplier_evaluations_party_idx ON app.supplier_evaluations(tenant_id,site_id,party_id,evaluated_on DESC,id);
ALTER TABLE app.supplier_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.supplier_evaluations FORCE ROW LEVEL SECURITY;
CREATE POLICY supplier_evaluations_read ON app.supplier_evaluations FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY supplier_evaluations_insert ON app.supplier_evaluations FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND evaluated_by=identity.actor_id() AND EXISTS(
 SELECT 1 FROM app.ethics_records p WHERE p.tenant_id=supplier_evaluations.tenant_id AND p.site_id=supplier_evaluations.site_id AND p.id=supplier_evaluations.party_id AND p.kind='third_party' AND p.party_type='supplier' AND p.created_by<>identity.actor_id()));
CREATE TRIGGER supplier_evaluations_immutable BEFORE UPDATE OR DELETE ON app.supplier_evaluations FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE FUNCTION app.guard_supplier_party_kind() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.party_type='supplier' AND NEW.party_type IS DISTINCT FROM OLD.party_type AND EXISTS(SELECT 1 FROM app.supplier_evaluations e WHERE e.tenant_id=OLD.tenant_id AND e.party_id=OLD.id) THEN
  RAISE EXCEPTION 'A supplier with quality evaluations cannot change relationship type' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER supplier_party_kind_guard BEFORE UPDATE ON app.ethics_records FOR EACH ROW EXECUTE FUNCTION app.guard_supplier_party_kind();
REVOKE ALL ON app.supplier_evaluations FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_supplier_party_kind() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,party_id,evaluated_on,quality_score,delivery_score,service_score,compliance_score,sustainability_score,complaints_count,audit_reference,evidence_reference,conclusion,recommendation,next_review_on,evaluated_by) ON app.supplier_evaluations TO sentinelle_app;
