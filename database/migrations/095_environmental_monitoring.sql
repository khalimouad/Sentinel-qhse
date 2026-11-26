CREATE TABLE app.environmental_monitoring_records (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  record_kind text NOT NULL CHECK(record_kind IN ('consumption','emission','waste','emergency')),
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),
  period_start date NOT NULL,
  period_end date NOT NULL,
  quantity numeric(18,6),
  unit text,
  emission_factor numeric(18,9),
  emission_factor_source text,
  co2e_kg numeric(24,6) GENERATED ALWAYS AS (CASE WHEN emission_factor IS NULL THEN NULL ELSE round(quantity*emission_factor,6) END) STORED,
  manifest_reference text,
  description text NOT NULL DEFAULT '' CHECK(length(description)<=4000),
  response text NOT NULL DEFAULT '' CHECK(length(response)<=4000),
  related_aspect_id uuid,
  owner_id uuid NOT NULL,
  evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,related_aspect_id,site_id) REFERENCES app.environmental_aspects(tenant_id,id,site_id),
  CHECK(period_end>=period_start),
  CHECK((emission_factor IS NULL AND emission_factor_source IS NULL) OR (emission_factor>=0 AND length(btrim(emission_factor_source)) BETWEEN 1 AND 2000)),
  CHECK(CASE record_kind
    WHEN 'consumption' THEN quantity IS NOT NULL AND quantity>=0 AND unit IS NOT NULL AND length(btrim(unit)) BETWEEN 1 AND 40 AND manifest_reference IS NULL AND period_start<=period_end
    WHEN 'emission' THEN quantity IS NOT NULL AND quantity>=0 AND unit IS NOT NULL AND length(btrim(unit)) BETWEEN 1 AND 40 AND manifest_reference IS NULL AND period_start<=period_end
    WHEN 'waste' THEN quantity IS NOT NULL AND quantity>=0 AND unit IS NOT NULL AND length(btrim(unit)) BETWEEN 1 AND 40 AND manifest_reference IS NOT NULL AND length(btrim(manifest_reference)) BETWEEN 1 AND 200 AND period_start<=period_end
    WHEN 'emergency' THEN quantity IS NULL AND unit IS NULL AND emission_factor IS NULL AND manifest_reference IS NULL AND period_start=period_end AND length(btrim(description))>0 AND length(btrim(response))>0
    ELSE false END)
);
CREATE INDEX environmental_monitoring_site_period_idx ON app.environmental_monitoring_records(tenant_id,site_id,period_end DESC,created_at DESC);
CREATE INDEX environmental_monitoring_owner_idx ON app.environmental_monitoring_records(tenant_id,owner_id,created_at DESC);
CREATE FUNCTION app.guard_environmental_monitoring_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id) OR NEW.created_by<>identity.actor_id() THEN
    RAISE EXCEPTION 'Environmental monitoring site access denied' USING ERRCODE='42501';
  END IF;
  IF NEW.related_aspect_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.environmental_aspects a WHERE a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id AND a.id=NEW.related_aspect_id AND NOT EXISTS(SELECT 1 FROM app.environmental_aspects n WHERE n.tenant_id=a.tenant_id AND n.supersedes_id=a.id)) THEN
    RAISE EXCEPTION 'Environmental aspect link is not current or is outside site' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER environmental_monitoring_insert_guard BEFORE INSERT ON app.environmental_monitoring_records FOR EACH ROW EXECUTE FUNCTION app.guard_environmental_monitoring_insert();
CREATE FUNCTION app.protect_environmental_monitoring_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Environmental monitoring records are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER environmental_monitoring_immutable BEFORE UPDATE OR DELETE ON app.environmental_monitoring_records FOR EACH ROW EXECUTE FUNCTION app.protect_environmental_monitoring_history();
ALTER TABLE app.environmental_monitoring_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.environmental_monitoring_records FORCE ROW LEVEL SECURITY;
CREATE POLICY environmental_monitoring_read ON app.environmental_monitoring_records FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY environmental_monitoring_insert ON app.environmental_monitoring_records FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,owner_id) AND created_by=identity.actor_id());
REVOKE ALL ON app.environmental_monitoring_records FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,record_kind,title,period_start,period_end,quantity,unit,emission_factor,emission_factor_source,manifest_reference,description,response,related_aspect_id,owner_id,evidence_reference,created_by) ON app.environmental_monitoring_records TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_environmental_monitoring_insert() FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_environmental_monitoring_history() FROM PUBLIC,sentinelle_app;
