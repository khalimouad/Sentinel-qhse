-- Freeze the exact lot-to-lot edges present when a recall dossier is opened.
ALTER TABLE app.food_safety_lot_links
  ADD CONSTRAINT food_safety_lot_links_tenant_id_site_unique UNIQUE(tenant_id,id,site_id);

CREATE TABLE app.food_safety_recall_link_scope (
 tenant_id uuid NOT NULL,
 site_id uuid NOT NULL,
 recall_id uuid NOT NULL,
 link_id uuid NOT NULL,
 PRIMARY KEY(tenant_id,recall_id,link_id),
 FOREIGN KEY(tenant_id,recall_id,site_id) REFERENCES app.food_safety_recalls(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,link_id,site_id) REFERENCES app.food_safety_lot_links(tenant_id,id,site_id)
);
CREATE INDEX food_safety_recall_link_scope_link_idx
 ON app.food_safety_recall_link_scope(tenant_id,link_id,recall_id);

CREATE FUNCTION app.guard_food_safety_recall_link_scope_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) THEN
  RAISE EXCEPTION 'Recall link scope site access denied' USING ERRCODE='42501';
 END IF;
 IF NOT EXISTS(
   SELECT 1 FROM app.food_safety_lot_links x
   JOIN app.food_safety_recall_scope a ON a.tenant_id=x.tenant_id AND a.site_id=x.site_id AND a.recall_id=NEW.recall_id AND a.lot_id=x.source_lot_id
   JOIN app.food_safety_recall_scope b ON b.tenant_id=x.tenant_id AND b.site_id=x.site_id AND b.recall_id=NEW.recall_id AND b.lot_id=x.target_lot_id
   WHERE x.tenant_id=NEW.tenant_id AND x.site_id=NEW.site_id AND x.id=NEW.link_id
 ) THEN
  RAISE EXCEPTION 'Recall link must connect lots in the frozen scope' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_recall_link_scope_insert_guard
 BEFORE INSERT ON app.food_safety_recall_link_scope
 FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_recall_link_scope_insert();
CREATE TRIGGER food_safety_recall_link_scope_immutable
 BEFORE UPDATE OR DELETE ON app.food_safety_recall_link_scope
 FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();
ALTER TABLE app.food_safety_recall_link_scope ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_recall_link_scope FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_recall_link_scope_read ON app.food_safety_recall_link_scope FOR SELECT
 USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_recall_link_scope_insert ON app.food_safety_recall_link_scope FOR INSERT
 WITH CHECK(identity.can_write_site(tenant_id,site_id));
REVOKE ALL ON app.food_safety_recall_link_scope FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,recall_id,link_id) ON app.food_safety_recall_link_scope TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_recall_link_scope_insert() FROM PUBLIC,sentinelle_app;
