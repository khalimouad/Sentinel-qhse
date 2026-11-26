CREATE TABLE app.equipment_reminder_receipts(
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,event_id uuid NOT NULL,recipient_id uuid NOT NULL,due_on date NOT NULL,read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(tenant_id,event_id,recipient_id,due_on),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,event_id,site_id) REFERENCES app.equipment_events(tenant_id,id,site_id),FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id));
CREATE INDEX equipment_reminder_recipient_idx ON app.equipment_reminder_receipts(tenant_id,recipient_id,read_at);
ALTER TABLE app.equipment_reminder_receipts ENABLE ROW LEVEL SECURITY; ALTER TABLE app.equipment_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY equipment_reminder_read ON app.equipment_reminder_receipts FOR SELECT USING(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY equipment_reminder_insert ON app.equipment_reminder_receipts FOR INSERT WITH CHECK(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND EXISTS(SELECT 1 FROM app.equipment_events e JOIN app.equipment_register a ON a.tenant_id=e.tenant_id AND a.id=e.equipment_id WHERE e.tenant_id=equipment_reminder_receipts.tenant_id AND e.site_id=equipment_reminder_receipts.site_id AND e.id=equipment_reminder_receipts.event_id AND a.owner_id=equipment_reminder_receipts.recipient_id AND e.next_due_on=equipment_reminder_receipts.due_on));
CREATE FUNCTION app.protect_equipment_reminder_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Equipment reminder receipts are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER equipment_reminder_receipt_immutable BEFORE UPDATE OR DELETE ON app.equipment_reminder_receipts FOR EACH ROW EXECUTE FUNCTION app.protect_equipment_reminder_receipt();
REVOKE ALL ON app.equipment_reminder_receipts FROM PUBLIC,sentinelle_app; REVOKE ALL ON FUNCTION app.protect_equipment_reminder_receipt() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,event_id,recipient_id,due_on) ON app.equipment_reminder_receipts TO sentinelle_app;
