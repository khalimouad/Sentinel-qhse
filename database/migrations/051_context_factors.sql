CREATE TABLE app.context_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  framework text NOT NULL CHECK (framework IN ('swot','pestel')),
  category text NOT NULL CHECK (category IN ('strength','weakness','opportunity','threat','political','economic','social','technological','environmental','legal')),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 4000),
  impact text NOT NULL CHECK (length(btrim(impact)) BETWEEN 1 AND 3000),
  response text NOT NULL DEFAULT '' CHECK (length(response) <= 3000),
  owner_id uuid NOT NULL,
  review_on date NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id,id,site_id),
  FOREIGN KEY (tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY (tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,supersedes_id,site_id) REFERENCES app.context_factors(tenant_id,id,site_id),
  CHECK ((supersedes_id IS NULL AND revision=1) OR (supersedes_id IS NOT NULL AND revision>1)),
  CHECK ((framework='swot' AND category IN ('strength','weakness','opportunity','threat')) OR (framework='pestel' AND category IN ('political','economic','social','technological','environmental','legal')))
);
CREATE INDEX context_factors_site_idx ON app.context_factors(tenant_id,site_id,framework,category,created_at DESC,id DESC);
CREATE UNIQUE INDEX context_factors_one_successor ON app.context_factors(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
ALTER TABLE app.context_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.context_factors FORCE ROW LEVEL SECURITY;
CREATE POLICY context_factors_read ON app.context_factors FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY context_factors_insert ON app.context_factors FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,owner_id));
CREATE FUNCTION app.guard_context_factor_revision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE previous_revision integer; previous_framework text;
BEGIN
 IF NEW.supersedes_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.tenant_id::text||':'||NEW.supersedes_id::text,0));
 SELECT revision,framework INTO previous_revision,previous_framework FROM app.context_factors WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
 IF NOT FOUND OR previous_revision<>NEW.revision-1 OR previous_framework<>NEW.framework THEN RAISE EXCEPTION 'Context factor revision is stale or changes framework' USING ERRCODE='23514'; END IF;
 IF EXISTS(SELECT 1 FROM app.context_factors WHERE tenant_id=NEW.tenant_id AND supersedes_id=NEW.supersedes_id) THEN RAISE EXCEPTION 'Context factor revision already exists' USING ERRCODE='23505'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER context_factor_revision_guard BEFORE INSERT ON app.context_factors FOR EACH ROW EXECUTE FUNCTION app.guard_context_factor_revision();
CREATE TRIGGER context_factor_immutable BEFORE UPDATE OR DELETE ON app.context_factors FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.context_factors FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,framework,category,description,impact,response,owner_id,review_on,revision,supersedes_id,created_by) ON app.context_factors TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_context_factor_revision() FROM PUBLIC;
