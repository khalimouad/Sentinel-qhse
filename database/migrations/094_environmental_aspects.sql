CREATE TABLE app.environmental_aspects (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  code text NOT NULL CHECK(length(btrim(code)) BETWEEN 1 AND 80),
  activity text NOT NULL CHECK(length(btrim(activity)) BETWEEN 1 AND 300),
  aspect text NOT NULL CHECK(length(btrim(aspect)) BETWEEN 1 AND 2000),
  impact text NOT NULL CHECK(length(btrim(impact)) BETWEEN 1 AND 2000),
  lifecycle_stage text NOT NULL CHECK(length(btrim(lifecycle_stage)) BETWEEN 1 AND 200),
  condition text NOT NULL CHECK(condition IN ('normal','abnormal','emergency')),
  severity smallint NOT NULL CHECK(severity BETWEEN 1 AND 5),
  frequency smallint NOT NULL CHECK(frequency BETWEEN 1 AND 5),
  significance_threshold smallint NOT NULL CHECK(significance_threshold BETWEEN 1 AND 25),
  legal_duty boolean NOT NULL DEFAULT false,
  controls text NOT NULL CHECK(length(btrim(controls)) BETWEEN 1 AND 4000),
  owner_id uuid NOT NULL,
  review_on date NOT NULL,
  evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.environmental_aspects(tenant_id,id,site_id),
  CHECK(supersedes_id IS NULL OR supersedes_id<>id)
);
CREATE UNIQUE INDEX environmental_aspect_root_code_idx ON app.environmental_aspects(tenant_id,site_id,lower(code)) WHERE supersedes_id IS NULL;
CREATE UNIQUE INDEX environmental_aspect_one_successor_idx ON app.environmental_aspects(tenant_id,site_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX environmental_aspect_owner_review_idx ON app.environmental_aspects(tenant_id,owner_id,review_on);

CREATE FUNCTION app.guard_environmental_aspect_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.environmental_aspects%ROWTYPE;
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id) OR NEW.created_by<>identity.actor_id() THEN
    RAISE EXCEPTION 'Environmental aspect site access denied' USING ERRCODE='42501';
  END IF;
  IF NEW.supersedes_id IS NOT NULL THEN
    SELECT * INTO prior FROM app.environmental_aspects WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
    IF NOT FOUND OR lower(prior.code)<>lower(NEW.code) THEN
      RAISE EXCEPTION 'Environmental aspect revision chain is invalid' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER environmental_aspect_insert_guard BEFORE INSERT ON app.environmental_aspects FOR EACH ROW EXECUTE FUNCTION app.guard_environmental_aspect_insert();
CREATE FUNCTION app.protect_environmental_aspect_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Environmental aspect history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER environmental_aspect_immutable BEFORE UPDATE OR DELETE ON app.environmental_aspects FOR EACH ROW EXECUTE FUNCTION app.protect_environmental_aspect_history();
ALTER TABLE app.environmental_aspects ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.environmental_aspects FORCE ROW LEVEL SECURITY;
CREATE POLICY environmental_aspect_read ON app.environmental_aspects FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY environmental_aspect_insert ON app.environmental_aspects FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,owner_id) AND created_by=identity.actor_id());
REVOKE ALL ON app.environmental_aspects FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,code,activity,aspect,impact,lifecycle_stage,condition,severity,frequency,significance_threshold,legal_duty,controls,owner_id,review_on,evidence_reference,supersedes_id,created_by) ON app.environmental_aspects TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_environmental_aspect_insert() FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_environmental_aspect_history() FROM PUBLIC,sentinelle_app;
