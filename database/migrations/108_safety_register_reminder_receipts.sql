CREATE TABLE app.safety_register_reminder_receipts(
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,reminder_kind text NOT NULL CHECK(reminder_kind IN('safety_sds_reminder','safety_contractor_insurance_reminder','safety_ppe_inspection_reminder')),
 object_id uuid NOT NULL,recipient_id uuid NOT NULL,due_on date NOT NULL,read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(tenant_id,reminder_kind,object_id,recipient_id,due_on),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX safety_register_reminder_recipient_idx ON app.safety_register_reminder_receipts(tenant_id,recipient_id,read_at);
ALTER TABLE app.safety_register_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.safety_register_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_register_reminder_read ON app.safety_register_reminder_receipts FOR SELECT USING(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY safety_register_reminder_insert ON app.safety_register_reminder_receipts FOR INSERT WITH CHECK(
 recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND (
  (reminder_kind='safety_sds_reminder' AND EXISTS(SELECT 1 FROM app.safety_sds_records x WHERE x.tenant_id=safety_register_reminder_receipts.tenant_id AND x.site_id=safety_register_reminder_receipts.site_id AND x.id=safety_register_reminder_receipts.object_id AND x.owner_id=safety_register_reminder_receipts.recipient_id AND x.review_due_on=safety_register_reminder_receipts.due_on AND NOT EXISTS(SELECT 1 FROM app.safety_sds_records n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)))
  OR (reminder_kind='safety_contractor_insurance_reminder' AND EXISTS(SELECT 1 FROM app.safety_contractors c WHERE c.tenant_id=safety_register_reminder_receipts.tenant_id AND c.site_id=safety_register_reminder_receipts.site_id AND c.id=safety_register_reminder_receipts.object_id AND c.owner_id=safety_register_reminder_receipts.recipient_id AND c.insurance_valid_until=safety_register_reminder_receipts.due_on AND c.status IN('approved','conditional') AND NOT EXISTS(SELECT 1 FROM app.safety_contractors n WHERE n.tenant_id=c.tenant_id AND n.supersedes_id=c.id)))
  OR (reminder_kind='safety_ppe_inspection_reminder' AND EXISTS(SELECT 1 FROM app.safety_ppe_records p WHERE p.tenant_id=safety_register_reminder_receipts.tenant_id AND p.site_id=safety_register_reminder_receipts.site_id AND p.id=safety_register_reminder_receipts.object_id AND p.holder_id=safety_register_reminder_receipts.recipient_id AND p.inspection_due_on=safety_register_reminder_receipts.due_on AND p.status='assigned' AND NOT EXISTS(SELECT 1 FROM app.safety_ppe_records n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)))
 ));
CREATE FUNCTION app.protect_safety_register_reminder_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Safety register reminder receipts are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_register_reminder_receipt_immutable BEFORE UPDATE OR DELETE ON app.safety_register_reminder_receipts FOR EACH ROW EXECUTE FUNCTION app.protect_safety_register_reminder_receipt();
REVOKE ALL ON app.safety_register_reminder_receipts FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_safety_register_reminder_receipt() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,reminder_kind,object_id,recipient_id,due_on) ON app.safety_register_reminder_receipts TO sentinelle_app;
