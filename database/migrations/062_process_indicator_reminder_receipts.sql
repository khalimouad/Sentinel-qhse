CREATE TABLE app.process_indicator_reminder_receipts (
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  indicator_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  baseline_on date NOT NULL,
  read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(tenant_id,indicator_id,recipient_id,baseline_on),
  FOREIGN KEY(tenant_id,indicator_id,site_id) REFERENCES app.process_indicators(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
ALTER TABLE app.process_indicator_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.process_indicator_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY process_indicator_reminder_receipt_read ON app.process_indicator_reminder_receipts FOR SELECT USING(
  recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY process_indicator_reminder_receipt_insert ON app.process_indicator_reminder_receipts FOR INSERT WITH CHECK(
  recipient_id=identity.actor_id() AND identity.can_write_site(tenant_id,site_id) AND EXISTS(
    SELECT 1 FROM app.process_indicators i WHERE i.tenant_id=process_indicator_reminder_receipts.tenant_id
      AND i.site_id=process_indicator_reminder_receipts.site_id AND i.id=process_indicator_reminder_receipts.indicator_id
      AND i.owner_id=process_indicator_reminder_receipts.recipient_id));
CREATE FUNCTION app.protect_process_indicator_reminder_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  RAISE EXCEPTION 'Indicator reminder receipts are immutable' USING ERRCODE='23514';
END $$;
CREATE TRIGGER process_indicator_reminder_receipt_immutable BEFORE UPDATE OR DELETE ON app.process_indicator_reminder_receipts
  FOR EACH ROW EXECUTE FUNCTION app.protect_process_indicator_reminder_receipt();
REVOKE ALL ON app.process_indicator_reminder_receipts FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_process_indicator_reminder_receipt() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,indicator_id,recipient_id,baseline_on) ON app.process_indicator_reminder_receipts TO sentinelle_app;
