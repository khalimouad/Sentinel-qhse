-- Preserve actor labels in append-only food safety history when a membership is disabled.
ALTER TABLE app.food_safety_lots ADD COLUMN created_by_name text;
ALTER TABLE app.food_safety_lot_links ADD COLUMN recorded_by_name text;
ALTER TABLE app.food_safety_recalls ADD COLUMN owner_name text, ADD COLUMN created_by_name text;
ALTER TABLE app.food_safety_recall_events ADD COLUMN actor_name text;
ALTER TABLE app.food_safety_lot_status_events ADD COLUMN actor_name text;

-- Permit only the migration role to backfill tables that FORCE row-level security.
DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['food_safety_lots','food_safety_lot_links','food_safety_recalls','food_safety_recall_events','food_safety_lot_status_events'] LOOP
  EXECUTE format('CREATE POLICY food_safety_snapshot_backfill ON app.%I FOR ALL TO %I USING (true) WITH CHECK (true)',table_name,current_user);
 END LOOP;
END $$;

UPDATE app.food_safety_lots l SET created_by_name=u.name FROM identity.users u WHERE u.id=l.created_by;
UPDATE app.food_safety_lot_links x SET recorded_by_name=u.name FROM identity.users u WHERE u.id=x.recorded_by;
UPDATE app.food_safety_recalls r SET owner_name=owner.name,created_by_name=creator.name
 FROM identity.users owner,identity.users creator WHERE owner.id=r.owner_id AND creator.id=r.created_by;
UPDATE app.food_safety_recall_events e SET actor_name=u.name FROM identity.users u WHERE u.id=e.actor_id;
UPDATE app.food_safety_lot_status_events e SET actor_name=u.name FROM identity.users u WHERE u.id=e.actor_id;

DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['food_safety_lots','food_safety_lot_links','food_safety_recalls','food_safety_recall_events','food_safety_lot_status_events'] LOOP
  EXECUTE format('DROP POLICY food_safety_snapshot_backfill ON app.%I',table_name);
 END LOOP;
END $$;

ALTER TABLE app.food_safety_lots ALTER COLUMN created_by_name SET NOT NULL;
ALTER TABLE app.food_safety_lot_links ALTER COLUMN recorded_by_name SET NOT NULL;
ALTER TABLE app.food_safety_recalls ALTER COLUMN owner_name SET NOT NULL, ALTER COLUMN created_by_name SET NOT NULL;
ALTER TABLE app.food_safety_recall_events ALTER COLUMN actor_name SET NOT NULL;
ALTER TABLE app.food_safety_lot_status_events ALTER COLUMN actor_name SET NOT NULL;


-- The database, not the API payload, is authoritative for actor labels.
CREATE FUNCTION app.capture_food_safety_actor_names() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor_id uuid; actor_name text; snapshot jsonb;
BEGIN
 CASE TG_TABLE_NAME
  WHEN 'food_safety_lots' THEN actor_id:=NEW.created_by;
  WHEN 'food_safety_lot_links' THEN actor_id:=NEW.recorded_by;
  WHEN 'food_safety_recalls' THEN actor_id:=NEW.created_by;
  WHEN 'food_safety_recall_events' THEN actor_id:=NEW.actor_id;
  WHEN 'food_safety_lot_status_events' THEN actor_id:=NEW.actor_id;
  ELSE RAISE EXCEPTION 'Unsupported food safety actor snapshot table' USING ERRCODE='23514';
 END CASE;
 SELECT u.name INTO actor_name FROM identity.users u WHERE u.id=actor_id;
 IF actor_name IS NULL THEN RAISE EXCEPTION 'Food safety actor has no identity name' USING ERRCODE='23514'; END IF;
 CASE TG_TABLE_NAME
  WHEN 'food_safety_lots' THEN snapshot:=jsonb_build_object('created_by_name',actor_name);
  WHEN 'food_safety_lot_links' THEN snapshot:=jsonb_build_object('recorded_by_name',actor_name);
  WHEN 'food_safety_recalls' THEN
   SELECT u.name INTO actor_name FROM identity.users u WHERE u.id=NEW.owner_id;
   IF actor_name IS NULL THEN RAISE EXCEPTION 'Recall owner has no identity name' USING ERRCODE='23514'; END IF;
   snapshot:=jsonb_build_object('created_by_name',(SELECT name FROM identity.users WHERE id=NEW.created_by),'owner_name',actor_name);
  WHEN 'food_safety_recall_events' THEN snapshot:=jsonb_build_object('actor_name',actor_name);
  WHEN 'food_safety_lot_status_events' THEN snapshot:=jsonb_build_object('actor_name',actor_name);
 END CASE;
 NEW:=jsonb_populate_record(NEW,snapshot);
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_actor_snapshot_lot BEFORE INSERT ON app.food_safety_lots
 FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_actor_names();
CREATE TRIGGER food_safety_actor_snapshot_link BEFORE INSERT ON app.food_safety_lot_links
 FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_actor_names();
CREATE TRIGGER food_safety_actor_snapshot_recall BEFORE INSERT ON app.food_safety_recalls
 FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_actor_names();
CREATE TRIGGER food_safety_actor_snapshot_recall_event BEFORE INSERT ON app.food_safety_recall_events
 FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_actor_names();
CREATE TRIGGER food_safety_actor_snapshot_lot_status BEFORE INSERT ON app.food_safety_lot_status_events
 FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_actor_names();
REVOKE ALL ON FUNCTION app.capture_food_safety_actor_names() FROM PUBLIC,sentinelle_app;


-- Reads need immutable labels; INSERT grants remain column-scoped so the
-- application cannot provide or alter database-captured snapshots.
GRANT SELECT(created_by_name) ON app.food_safety_lots TO sentinelle_app;
GRANT SELECT(recorded_by_name) ON app.food_safety_lot_links TO sentinelle_app;
GRANT SELECT(owner_name) ON app.food_safety_recalls TO sentinelle_app;
GRANT SELECT(actor_name) ON app.food_safety_recall_events,app.food_safety_lot_status_events TO sentinelle_app;
