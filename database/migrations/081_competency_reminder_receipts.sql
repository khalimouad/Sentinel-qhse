CREATE TABLE app.competency_reminder_receipts (
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,record_id uuid NOT NULL,recipient_id uuid NOT NULL,valid_until date NOT NULL,
 read_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(tenant_id,record_id,recipient_id,valid_until),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,record_id,site_id) REFERENCES app.competency_records(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX competency_reminder_recipient_idx ON app.competency_reminder_receipts(tenant_id,recipient_id,read_at);
ALTER TABLE app.competency_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.competency_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY competency_reminder_read ON app.competency_reminder_receipts FOR SELECT USING(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY competency_reminder_insert ON app.competency_reminder_receipts FOR INSERT WITH CHECK(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND EXISTS(
 SELECT 1 FROM app.competency_records c WHERE c.tenant_id=competency_reminder_receipts.tenant_id AND c.site_id=competency_reminder_receipts.site_id AND c.id=competency_reminder_receipts.record_id AND c.member_id=competency_reminder_receipts.recipient_id AND c.valid_until=competency_reminder_receipts.valid_until));
CREATE FUNCTION app.protect_competency_reminder_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Competency reminder receipts are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER competency_reminder_receipt_immutable BEFORE UPDATE OR DELETE ON app.competency_reminder_receipts FOR EACH ROW EXECUTE FUNCTION app.protect_competency_reminder_receipt();
REVOKE ALL ON app.competency_reminder_receipts FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_competency_reminder_receipt() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,record_id,recipient_id,valid_until) ON app.competency_reminder_receipts TO sentinelle_app;
