CREATE FUNCTION app.valid_food_process_steps(value jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT CASE WHEN jsonb_typeof(value)='array' THEN
    jsonb_array_length(value) BETWEEN 1 AND 50
    AND (SELECT coalesce(bool_and(jsonb_typeof(step)='string' AND length(btrim(step #>> '{}')) BETWEEN 1 AND 500),false)
         FROM jsonb_array_elements(value) AS items(step))
  ELSE false END
$$;

CREATE TABLE app.food_safety_products (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  code text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 80),
  revision integer NOT NULL CHECK (revision BETWEEN 1 AND 100000),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 300),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  intended_use text NOT NULL CHECK (length(btrim(intended_use)) BETWEEN 1 AND 2000),
  target_consumers text NOT NULL CHECK (length(btrim(target_consumers)) BETWEEN 1 AND 1000),
  allergens text NOT NULL DEFAULT '' CHECK (length(allergens) <= 2000),
  packaging text NOT NULL DEFAULT '' CHECK (length(packaging) <= 1000),
  storage_conditions text NOT NULL CHECK (length(btrim(storage_conditions)) BETWEEN 1 AND 1000),
  shelf_life_days integer CHECK (shelf_life_days BETWEEN 1 AND 36500),
  process_steps jsonb NOT NULL CHECK (app.valid_food_process_steps(process_steps)),
  owner_id uuid NOT NULL,
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id,id,site_id),
  UNIQUE (tenant_id,id,site_id,code),
  FOREIGN KEY (tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY (tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,supersedes_id,site_id,code) REFERENCES app.food_safety_products(tenant_id,id,site_id,code),
  CHECK (supersedes_id IS NULL OR supersedes_id<>id)
);

CREATE UNIQUE INDEX food_safety_product_root_code_idx
  ON app.food_safety_products(tenant_id,site_id,lower(code)) WHERE supersedes_id IS NULL;
CREATE UNIQUE INDEX food_safety_product_revision_idx
  ON app.food_safety_products(tenant_id,site_id,lower(code),revision);
CREATE UNIQUE INDEX food_safety_product_one_successor_idx
  ON app.food_safety_products(tenant_id,site_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX food_safety_product_site_created_idx
  ON app.food_safety_products(tenant_id,site_id,created_at DESC,id);

CREATE FUNCTION app.guard_food_safety_product_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.food_safety_products%ROWTYPE;
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id)
     OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id)
     OR NEW.created_by<>identity.actor_id() THEN
    RAISE EXCEPTION 'Food safety product site access denied' USING ERRCODE='42501';
  END IF;
  IF NEW.supersedes_id IS NULL THEN
    IF NEW.revision<>1 THEN RAISE EXCEPTION 'Food product initial revision must be 1' USING ERRCODE='23514'; END IF;
  ELSE
    SELECT * INTO prior FROM app.food_safety_products p
      WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.supersedes_id
        AND lower(p.code)=lower(NEW.code)
        AND NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)
      FOR UPDATE;
    IF NOT FOUND OR NEW.revision<>prior.revision+1 THEN
      RAISE EXCEPTION 'Food product revision chain is invalid' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER food_safety_product_insert_guard BEFORE INSERT ON app.food_safety_products
  FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_product_insert();

CREATE FUNCTION app.protect_food_safety_product_history() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Food safety product history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER food_safety_product_immutable BEFORE UPDATE OR DELETE ON app.food_safety_products
  FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_product_history();

ALTER TABLE app.food_safety_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_products FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_product_read ON app.food_safety_products FOR SELECT
  USING (identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_product_insert ON app.food_safety_products FOR INSERT
  WITH CHECK (identity.can_write_site(tenant_id,site_id)
    AND identity.can_review_site(tenant_id,site_id,owner_id)
    AND created_by=identity.actor_id());
REVOKE ALL ON app.food_safety_products FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,code,revision,name,description,intended_use,target_consumers,allergens,packaging,storage_conditions,shelf_life_days,process_steps,owner_id,supersedes_id,created_by)
  ON app.food_safety_products TO sentinelle_app;
REVOKE ALL ON FUNCTION app.valid_food_process_steps(jsonb),app.guard_food_safety_product_insert(),app.protect_food_safety_product_history() FROM PUBLIC,sentinelle_app;
GRANT EXECUTE ON FUNCTION app.valid_food_process_steps(jsonb) TO sentinelle_app;
