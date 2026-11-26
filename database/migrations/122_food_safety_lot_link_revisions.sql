-- Keep an explicit immutable pointer from a lot link copied during a lot revision
-- to the exact historical link it continues.
ALTER TABLE app.food_safety_lot_links
  ADD COLUMN supersedes_link_id uuid REFERENCES app.food_safety_lot_links(id);
CREATE INDEX food_safety_lot_link_revision_origin_idx
  ON app.food_safety_lot_links(tenant_id,supersedes_link_id)
  WHERE supersedes_link_id IS NOT NULL;

CREATE FUNCTION app.guard_food_safety_lot_link_revision() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.food_safety_lot_links%ROWTYPE; prior_source text; prior_target text; new_source text; new_target text;
BEGIN
 IF NEW.supersedes_link_id IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO prior FROM app.food_safety_lot_links WHERE id=NEW.supersedes_link_id;
 IF NOT FOUND OR prior.tenant_id<>NEW.tenant_id OR prior.site_id<>NEW.site_id
    OR prior.link_type<>NEW.link_type OR prior.quantity IS DISTINCT FROM NEW.quantity
    OR prior.unit<>NEW.unit OR prior.counterparty<>NEW.counterparty
    OR prior.reference<>NEW.reference OR prior.occurred_at<>NEW.occurred_at THEN
  RAISE EXCEPTION 'Revised lot link must preserve its source link attributes' USING ERRCODE='23514';
 END IF;
 SELECT lot_code INTO prior_source FROM app.food_safety_lots WHERE tenant_id=prior.tenant_id AND id=prior.source_lot_id;
 SELECT lot_code INTO prior_target FROM app.food_safety_lots WHERE tenant_id=prior.tenant_id AND id=prior.target_lot_id;
 SELECT lot_code INTO new_source FROM app.food_safety_lots WHERE tenant_id=NEW.tenant_id AND id=NEW.source_lot_id;
 SELECT lot_code INTO new_target FROM app.food_safety_lots WHERE tenant_id=NEW.tenant_id AND id=NEW.target_lot_id;
 IF lower(prior_source)<>lower(new_source) OR lower(prior_target)<>lower(new_target) THEN
  RAISE EXCEPTION 'Revised lot link must preserve both lot identities' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_lot_link_revision_guard
  BEFORE INSERT ON app.food_safety_lot_links
  FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_lot_link_revision();
REVOKE ALL ON FUNCTION app.guard_food_safety_lot_link_revision() FROM PUBLIC,sentinelle_app;
GRANT INSERT(supersedes_link_id) ON app.food_safety_lot_links TO sentinelle_app;
