CREATE TABLE app.action_due_reminder_receipts (
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  action_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  due_on date NOT NULL,
  read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(tenant_id,action_id,recipient_id,due_on),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(action_id) REFERENCES app.actions(id),
  FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX action_due_reminder_recipient_idx ON app.action_due_reminder_receipts(tenant_id,recipient_id,read_at);
ALTER TABLE app.action_due_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.action_due_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY action_due_reminder_read ON app.action_due_reminder_receipts FOR SELECT USING(
  recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY action_due_reminder_insert ON app.action_due_reminder_receipts FOR INSERT WITH CHECK(
  recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND EXISTS(
    SELECT 1 FROM app.actions a WHERE a.tenant_id=action_due_reminder_receipts.tenant_id
      AND a.site_id=action_due_reminder_receipts.site_id AND a.id=action_due_reminder_receipts.action_id
      AND a.owner_id=action_due_reminder_receipts.recipient_id AND a.status='open'
      AND a.due_date=action_due_reminder_receipts.due_on));
CREATE FUNCTION app.protect_action_due_reminder_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Action due reminder receipts are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER action_due_reminder_receipt_immutable BEFORE UPDATE OR DELETE ON app.action_due_reminder_receipts
  FOR EACH ROW EXECUTE FUNCTION app.protect_action_due_reminder_receipt();
REVOKE ALL ON app.action_due_reminder_receipts FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_action_due_reminder_receipt() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,action_id,recipient_id,due_on) ON app.action_due_reminder_receipts TO sentinelle_app;
