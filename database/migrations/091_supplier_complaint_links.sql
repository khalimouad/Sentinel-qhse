ALTER TABLE app.reports ADD COLUMN supplier_party_id uuid;
ALTER TABLE app.reports ADD CONSTRAINT reports_supplier_party_scope
 FOREIGN KEY(tenant_id,supplier_party_id,site_id) REFERENCES app.ethics_records(tenant_id,id,site_id);
CREATE INDEX reports_supplier_party_idx ON app.reports(tenant_id,site_id,supplier_party_id,created_at DESC) WHERE supplier_party_id IS NOT NULL;

CREATE FUNCTION app.guard_supplier_complaint_link() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.supplier_party_id IS DISTINCT FROM OLD.supplier_party_id THEN
  RAISE EXCEPTION 'Supplier complaint association is immutable' USING ERRCODE='23514';
 END IF;
 IF NEW.supplier_party_id IS NOT NULL AND (
  NEW.kind<>'complaint' OR NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT EXISTS(
   SELECT 1 FROM app.ethics_records e WHERE e.tenant_id=NEW.tenant_id AND e.site_id=NEW.site_id
    AND e.id=NEW.supplier_party_id AND e.kind='third_party' AND e.party_type='supplier'
  )
 ) THEN RAISE EXCEPTION 'Only a site manager may link a complaint to a supplier on the same site' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER supplier_complaint_link_guard BEFORE INSERT OR UPDATE ON app.reports
 FOR EACH ROW EXECUTE FUNCTION app.guard_supplier_complaint_link();

CREATE OR REPLACE FUNCTION app.guard_supplier_party_kind() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.party_type='supplier' AND NEW.party_type IS DISTINCT FROM OLD.party_type AND (
  EXISTS(SELECT 1 FROM app.supplier_evaluations e WHERE e.tenant_id=OLD.tenant_id AND e.party_id=OLD.id)
  OR EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=OLD.tenant_id AND r.supplier_party_id=OLD.id)
 ) THEN RAISE EXCEPTION 'A supplier with quality records cannot change relationship type' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION app.guard_supplier_complaint_link() FROM PUBLIC,sentinelle_app;
GRANT INSERT(supplier_party_id) ON app.reports TO sentinelle_app;
