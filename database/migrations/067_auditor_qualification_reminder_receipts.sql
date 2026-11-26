CREATE TABLE app.auditor_qualification_reminder_receipts (
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  qualification_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  valid_until date NOT NULL,
  read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(tenant_id,qualification_id,recipient_id,valid_until),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,qualification_id,site_id) REFERENCES app.auditor_qualifications(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX auditor_qualification_reminder_recipient_idx ON app.auditor_qualification_reminder_receipts(tenant_id,recipient_id,read_at);
CREATE POLICY auditor_qualification_holder_read ON app.auditor_qualifications FOR SELECT USING(
  user_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY auditor_qualification_holder_revocation_read ON app.auditor_qualification_revocations FOR SELECT USING(
  EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=auditor_qualification_revocations.tenant_id
    AND q.id=auditor_qualification_revocations.qualification_id AND q.user_id=identity.actor_id()));
ALTER TABLE app.auditor_qualification_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.auditor_qualification_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY auditor_qualification_reminder_read ON app.auditor_qualification_reminder_receipts FOR SELECT USING(
  recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY auditor_qualification_reminder_insert ON app.auditor_qualification_reminder_receipts FOR INSERT WITH CHECK(
  recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND EXISTS(
    SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=auditor_qualification_reminder_receipts.tenant_id
      AND q.site_id=auditor_qualification_reminder_receipts.site_id AND q.id=auditor_qualification_reminder_receipts.qualification_id
      AND q.user_id=auditor_qualification_reminder_receipts.recipient_id AND q.valid_until=auditor_qualification_reminder_receipts.valid_until
      AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id)));
CREATE FUNCTION app.protect_auditor_qualification_reminder_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Auditor qualification reminder receipts are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER auditor_qualification_reminder_receipt_immutable BEFORE UPDATE OR DELETE ON app.auditor_qualification_reminder_receipts
  FOR EACH ROW EXECUTE FUNCTION app.protect_auditor_qualification_reminder_receipt();
REVOKE ALL ON app.auditor_qualification_reminder_receipts FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_auditor_qualification_reminder_receipt() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,qualification_id,recipient_id,valid_until) ON app.auditor_qualification_reminder_receipts TO sentinelle_app;
