CREATE TABLE app.environmental_permits (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  permit_number text NOT NULL CHECK(length(btrim(permit_number)) BETWEEN 1 AND 100),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),
  jurisdiction text NOT NULL CHECK(jurisdiction ~ '^[A-Z][A-Z0-9_-]{1,19}$'),
  issuing_authority text NOT NULL CHECK(length(btrim(issuing_authority)) BETWEEN 1 AND 300),
  issued_on date NOT NULL,
  valid_until date NOT NULL,
  owner_id uuid NOT NULL,
  evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
  notes text NOT NULL DEFAULT '' CHECK(length(notes)<=4000),
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.environmental_permits(tenant_id,id,site_id),
  CHECK(valid_until>=issued_on),
  CHECK(supersedes_id IS NULL OR supersedes_id<>id)
);
CREATE UNIQUE INDEX environmental_permit_one_successor_idx ON app.environmental_permits(tenant_id,site_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX environmental_permit_owner_expiry_idx ON app.environmental_permits(tenant_id,owner_id,valid_until);

CREATE FUNCTION app.guard_environmental_permit_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.environmental_permits%ROWTYPE;
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id) OR NEW.created_by<>identity.actor_id() THEN
    RAISE EXCEPTION 'Environmental permit site access denied' USING ERRCODE='42501';
  END IF;
  IF NEW.supersedes_id IS NOT NULL THEN
    SELECT * INTO prior FROM app.environmental_permits WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
    IF NOT FOUND OR prior.permit_number<>NEW.permit_number OR NEW.issued_on<=prior.issued_on THEN
      RAISE EXCEPTION 'Environmental permit renewal chain is invalid' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER environmental_permit_insert_guard BEFORE INSERT ON app.environmental_permits FOR EACH ROW EXECUTE FUNCTION app.guard_environmental_permit_insert();
CREATE FUNCTION app.protect_environmental_permit_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Environmental permit history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER environmental_permit_immutable BEFORE UPDATE OR DELETE ON app.environmental_permits FOR EACH ROW EXECUTE FUNCTION app.protect_environmental_permit_history();
ALTER TABLE app.environmental_permits ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.environmental_permits FORCE ROW LEVEL SECURITY;
CREATE POLICY environmental_permit_read ON app.environmental_permits FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY environmental_permit_insert ON app.environmental_permits FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,owner_id) AND created_by=identity.actor_id());
REVOKE ALL ON app.environmental_permits FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,permit_number,title,jurisdiction,issuing_authority,issued_on,valid_until,owner_id,evidence_reference,notes,supersedes_id,created_by) ON app.environmental_permits TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_environmental_permit_insert() FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_environmental_permit_history() FROM PUBLIC,sentinelle_app;

ALTER TABLE app.governance_review_reminder_receipts DROP CONSTRAINT governance_review_reminder_receipts_reminder_kind_check;
ALTER TABLE app.governance_review_reminder_receipts ADD CONSTRAINT governance_review_reminder_receipts_reminder_kind_check CHECK(reminder_kind IN ('risk_review_reminder','obligation_review_reminder','permit_expiry_reminder'));
DROP POLICY governance_review_receipt_insert ON app.governance_review_reminder_receipts;
CREATE POLICY governance_review_receipt_insert ON app.governance_review_reminder_receipts FOR INSERT WITH CHECK(
  recipient_id=identity.actor_id() AND identity.can_write_site(tenant_id,site_id) AND (
    (reminder_kind='risk_review_reminder' AND EXISTS(SELECT 1 FROM app.risks r WHERE r.tenant_id=governance_review_reminder_receipts.tenant_id AND r.site_id=governance_review_reminder_receipts.site_id AND r.id=governance_review_reminder_receipts.object_id AND r.owner_id=governance_review_reminder_receipts.recipient_id AND r.status<>'archived' AND r.next_review_on=governance_review_reminder_receipts.review_on))
    OR (reminder_kind='obligation_review_reminder' AND EXISTS(SELECT 1 FROM app.obligations o WHERE o.tenant_id=governance_review_reminder_receipts.tenant_id AND o.site_id=governance_review_reminder_receipts.site_id AND o.id=governance_review_reminder_receipts.object_id AND o.owner_id=governance_review_reminder_receipts.recipient_id AND o.lifecycle='active' AND o.next_review_on=governance_review_reminder_receipts.review_on))
    OR (reminder_kind='permit_expiry_reminder' AND EXISTS(SELECT 1 FROM app.environmental_permits p WHERE p.tenant_id=governance_review_reminder_receipts.tenant_id AND p.site_id=governance_review_reminder_receipts.site_id AND p.id=governance_review_reminder_receipts.object_id AND p.owner_id=governance_review_reminder_receipts.recipient_id AND p.valid_until=governance_review_reminder_receipts.review_on AND p.valid_until<=(statement_timestamp() AT TIME ZONE 'UTC')::date+30 AND NOT EXISTS(SELECT 1 FROM app.environmental_permits n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)))
  ));
