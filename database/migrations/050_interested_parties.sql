CREATE TABLE app.interested_parties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  party_name text NOT NULL CHECK (length(btrim(party_name)) BETWEEN 1 AND 300),
  party_type text NOT NULL CHECK (party_type IN ('customer','employee','supplier','authority','community','owner','partner','other')),
  needs text NOT NULL CHECK (length(btrim(needs)) BETWEEN 1 AND 4000),
  expectations text NOT NULL CHECK (length(btrim(expectations)) BETWEEN 1 AND 4000),
  monitoring text NOT NULL DEFAULT '' CHECK (length(monitoring) <= 2000),
  owner_id uuid NOT NULL,
  review_on date NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id,id,site_id),
  FOREIGN KEY (tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY (tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,supersedes_id,site_id) REFERENCES app.interested_parties(tenant_id,id,site_id),
  CHECK ((supersedes_id IS NULL AND revision=1) OR (supersedes_id IS NOT NULL AND revision>1))
);

CREATE INDEX interested_parties_site_idx ON app.interested_parties(tenant_id,site_id,created_at DESC,id DESC);
CREATE UNIQUE INDEX interested_parties_one_successor ON app.interested_parties(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
ALTER TABLE app.interested_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.interested_parties FORCE ROW LEVEL SECURITY;
CREATE POLICY interested_parties_read ON app.interested_parties FOR SELECT USING (identity.can_write_site(tenant_id,site_id));
CREATE POLICY interested_parties_insert ON app.interested_parties FOR INSERT WITH CHECK (
  identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id()
  AND identity.can_review_site(tenant_id,site_id,owner_id)
);

CREATE FUNCTION app.guard_interested_party_revision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE previous_revision integer;
BEGIN
  IF NEW.supersedes_id IS NULL THEN RETURN NEW; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.tenant_id::text||':'||NEW.supersedes_id::text,0));
  SELECT revision INTO previous_revision FROM app.interested_parties
   WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
  IF NOT FOUND OR previous_revision<>NEW.revision-1 THEN
    RAISE EXCEPTION 'Interested party revision is stale' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT 1 FROM app.interested_parties WHERE tenant_id=NEW.tenant_id AND supersedes_id=NEW.supersedes_id) THEN
    RAISE EXCEPTION 'Interested party revision already exists' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER interested_party_revision_guard BEFORE INSERT ON app.interested_parties FOR EACH ROW EXECUTE FUNCTION app.guard_interested_party_revision();
CREATE TRIGGER interested_party_immutable BEFORE UPDATE OR DELETE ON app.interested_parties FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.interested_parties FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,party_name,party_type,needs,expectations,monitoring,owner_id,review_on,status,revision,supersedes_id,created_by)
  ON app.interested_parties TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_interested_party_revision() FROM PUBLIC;
