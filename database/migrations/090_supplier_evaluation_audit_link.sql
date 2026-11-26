ALTER TABLE app.supplier_evaluations ADD COLUMN audit_id uuid;
ALTER TABLE app.supplier_evaluations ADD CONSTRAINT supplier_evaluations_audit_scope
 FOREIGN KEY(tenant_id,audit_id,site_id) REFERENCES app.audits(tenant_id,id,site_id);
CREATE INDEX supplier_evaluations_audit_idx ON app.supplier_evaluations(tenant_id,audit_id) WHERE audit_id IS NOT NULL;

CREATE FUNCTION app.guard_supplier_evaluation_audit() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.audit_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM app.audits a WHERE a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id
   AND a.id=NEW.audit_id AND a.status='completed' AND a.report_snapshot IS NOT NULL
 ) THEN RAISE EXCEPTION 'Supplier evaluations may reference only a completed audit on the same site' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER supplier_evaluation_audit_guard BEFORE INSERT ON app.supplier_evaluations
 FOR EACH ROW EXECUTE FUNCTION app.guard_supplier_evaluation_audit();

REVOKE ALL ON FUNCTION app.guard_supplier_evaluation_audit() FROM PUBLIC,sentinelle_app;
GRANT INSERT(audit_id) ON app.supplier_evaluations TO sentinelle_app;
