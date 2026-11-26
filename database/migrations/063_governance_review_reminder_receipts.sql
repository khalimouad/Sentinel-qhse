CREATE TABLE app.governance_review_reminder_receipts (
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  reminder_kind text NOT NULL CHECK(reminder_kind IN ('risk_review_reminder','obligation_review_reminder')),
  object_id uuid NOT NULL,
  recipient_id uuid NOT NULL,
  review_on date NOT NULL,
  read_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(tenant_id,reminder_kind,object_id,recipient_id,review_on),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX governance_review_receipt_recipient_idx ON app.governance_review_reminder_receipts(tenant_id,recipient_id,read_at);
ALTER TABLE app.governance_review_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.governance_review_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY governance_review_receipt_read ON app.governance_review_reminder_receipts FOR SELECT USING(
  recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY governance_review_receipt_insert ON app.governance_review_reminder_receipts FOR INSERT WITH CHECK(
  recipient_id=identity.actor_id() AND identity.can_write_site(tenant_id,site_id) AND (
    (reminder_kind='risk_review_reminder' AND EXISTS(SELECT 1 FROM app.risks r WHERE r.tenant_id=governance_review_reminder_receipts.tenant_id AND r.site_id=governance_review_reminder_receipts.site_id AND r.id=governance_review_reminder_receipts.object_id AND r.owner_id=governance_review_reminder_receipts.recipient_id AND r.status<>'archived' AND r.next_review_on=governance_review_reminder_receipts.review_on))
    OR (reminder_kind='obligation_review_reminder' AND EXISTS(SELECT 1 FROM app.obligations o WHERE o.tenant_id=governance_review_reminder_receipts.tenant_id AND o.site_id=governance_review_reminder_receipts.site_id AND o.id=governance_review_reminder_receipts.object_id AND o.owner_id=governance_review_reminder_receipts.recipient_id AND o.lifecycle='active' AND o.next_review_on=governance_review_reminder_receipts.review_on))
  ));
CREATE FUNCTION app.protect_governance_review_reminder_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  RAISE EXCEPTION 'Governance review reminder receipts are immutable' USING ERRCODE='23514';
END $$;
CREATE TRIGGER governance_review_reminder_receipt_immutable BEFORE UPDATE OR DELETE ON app.governance_review_reminder_receipts
  FOR EACH ROW EXECUTE FUNCTION app.protect_governance_review_reminder_receipt();
REVOKE ALL ON app.governance_review_reminder_receipts FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_governance_review_reminder_receipt() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,reminder_kind,object_id,recipient_id,review_on) ON app.governance_review_reminder_receipts TO sentinelle_app;
