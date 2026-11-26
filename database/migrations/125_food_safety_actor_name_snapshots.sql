-- Preserve names in all food safety registers when a tenant membership is disabled.
ALTER TABLE app.food_safety_products ADD COLUMN owner_name text, ADD COLUMN created_by_name text;
ALTER TABLE app.food_safety_team_members ADD COLUMN member_name text, ADD COLUMN created_by_name text, ADD COLUMN updated_by_name text;
ALTER TABLE app.food_safety_team_events ADD COLUMN actor_name text;
ALTER TABLE app.food_safety_hazards ADD COLUMN owner_name text, ADD COLUMN created_by_name text;
ALTER TABLE app.food_safety_hazard_decisions ADD COLUMN decided_by_name text;
ALTER TABLE app.food_safety_monitoring_records ADD COLUMN recorded_by_name text;
ALTER TABLE app.food_safety_control_checks ADD COLUMN checked_by_name text;
ALTER TABLE app.food_safety_lab_plans ADD COLUMN owner_name text, ADD COLUMN created_by_name text;
ALTER TABLE app.food_safety_lab_results ADD COLUMN performed_by_name text;
ALTER TABLE app.food_safety_prerequisite_programs ADD COLUMN owner_name text, ADD COLUMN created_by_name text;
ALTER TABLE app.food_safety_prerequisite_records ADD COLUMN performed_by_name text;

-- Permit only the migration role to backfill tables that FORCE row-level security.
DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['food_safety_products','food_safety_team_members','food_safety_team_events','food_safety_hazards','food_safety_hazard_decisions','food_safety_monitoring_records','food_safety_control_checks','food_safety_lab_plans','food_safety_lab_results','food_safety_prerequisite_programs','food_safety_prerequisite_records'] LOOP
  EXECUTE format('CREATE POLICY food_safety_snapshot_backfill ON app.%I FOR ALL TO %I USING (true) WITH CHECK (true)',table_name,current_user);
 END LOOP;
END $$;

UPDATE app.food_safety_products p SET owner_name=o.name,created_by_name=c.name FROM identity.users o,identity.users c WHERE o.id=p.owner_id AND c.id=p.created_by;
UPDATE app.food_safety_team_members t SET member_name=m.name,created_by_name=c.name,updated_by_name=u.name FROM identity.users m,identity.users c,identity.users u WHERE m.id=t.member_id AND c.id=t.created_by AND u.id=t.updated_by;
UPDATE app.food_safety_team_events e SET actor_name=u.name FROM identity.users u WHERE u.id=e.actor_id;
UPDATE app.food_safety_hazards h SET owner_name=o.name,created_by_name=c.name FROM identity.users o,identity.users c WHERE o.id=h.owner_id AND c.id=h.created_by;
UPDATE app.food_safety_hazard_decisions d SET decided_by_name=u.name FROM identity.users u WHERE u.id=d.decided_by;
UPDATE app.food_safety_monitoring_records r SET recorded_by_name=u.name FROM identity.users u WHERE u.id=r.recorded_by;
UPDATE app.food_safety_control_checks c SET checked_by_name=u.name FROM identity.users u WHERE u.id=c.checked_by;
UPDATE app.food_safety_lab_plans p SET owner_name=o.name,created_by_name=c.name FROM identity.users o,identity.users c WHERE o.id=p.owner_id AND c.id=p.created_by;
UPDATE app.food_safety_lab_results r SET performed_by_name=u.name FROM identity.users u WHERE u.id=r.performed_by;
UPDATE app.food_safety_prerequisite_programs p SET owner_name=o.name,created_by_name=c.name FROM identity.users o,identity.users c WHERE o.id=p.owner_id AND c.id=p.created_by;
UPDATE app.food_safety_prerequisite_records r SET performed_by_name=u.name FROM identity.users u WHERE u.id=r.performed_by;

DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['food_safety_products','food_safety_team_members','food_safety_team_events','food_safety_hazards','food_safety_hazard_decisions','food_safety_monitoring_records','food_safety_control_checks','food_safety_lab_plans','food_safety_lab_results','food_safety_prerequisite_programs','food_safety_prerequisite_records'] LOOP
  EXECUTE format('DROP POLICY food_safety_snapshot_backfill ON app.%I',table_name);
 END LOOP;
END $$;

ALTER TABLE app.food_safety_products ALTER COLUMN owner_name SET NOT NULL, ALTER COLUMN created_by_name SET NOT NULL;
ALTER TABLE app.food_safety_team_members ALTER COLUMN member_name SET NOT NULL, ALTER COLUMN created_by_name SET NOT NULL, ALTER COLUMN updated_by_name SET NOT NULL;
ALTER TABLE app.food_safety_team_events ALTER COLUMN actor_name SET NOT NULL;
ALTER TABLE app.food_safety_hazards ALTER COLUMN owner_name SET NOT NULL, ALTER COLUMN created_by_name SET NOT NULL;
ALTER TABLE app.food_safety_hazard_decisions ALTER COLUMN decided_by_name SET NOT NULL;
ALTER TABLE app.food_safety_monitoring_records ALTER COLUMN recorded_by_name SET NOT NULL;
ALTER TABLE app.food_safety_control_checks ALTER COLUMN checked_by_name SET NOT NULL;
ALTER TABLE app.food_safety_lab_plans ALTER COLUMN owner_name SET NOT NULL, ALTER COLUMN created_by_name SET NOT NULL;
ALTER TABLE app.food_safety_lab_results ALTER COLUMN performed_by_name SET NOT NULL;
ALTER TABLE app.food_safety_prerequisite_programs ALTER COLUMN owner_name SET NOT NULL, ALTER COLUMN created_by_name SET NOT NULL;
ALTER TABLE app.food_safety_prerequisite_records ALTER COLUMN performed_by_name SET NOT NULL;

CREATE FUNCTION app.capture_food_safety_register_names() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE snapshot jsonb;
BEGIN
 CASE TG_TABLE_NAME
  WHEN 'food_safety_products' THEN snapshot:=jsonb_build_object('owner_name',(SELECT name FROM identity.users WHERE id=NEW.owner_id),'created_by_name',(SELECT name FROM identity.users WHERE id=NEW.created_by));
  WHEN 'food_safety_team_members' THEN snapshot:=jsonb_build_object('member_name',CASE WHEN TG_OP='UPDATE' THEN OLD.member_name ELSE (SELECT name FROM identity.users WHERE id=NEW.member_id) END,'created_by_name',CASE WHEN TG_OP='UPDATE' THEN OLD.created_by_name ELSE (SELECT name FROM identity.users WHERE id=NEW.created_by) END,'updated_by_name',(SELECT name FROM identity.users WHERE id=NEW.updated_by));
  WHEN 'food_safety_team_events' THEN snapshot:=jsonb_build_object('actor_name',(SELECT name FROM identity.users WHERE id=NEW.actor_id));
  WHEN 'food_safety_hazards' THEN snapshot:=jsonb_build_object('owner_name',(SELECT name FROM identity.users WHERE id=NEW.owner_id),'created_by_name',(SELECT name FROM identity.users WHERE id=NEW.created_by));
  WHEN 'food_safety_hazard_decisions' THEN snapshot:=jsonb_build_object('decided_by_name',(SELECT name FROM identity.users WHERE id=NEW.decided_by));
  WHEN 'food_safety_monitoring_records' THEN snapshot:=jsonb_build_object('recorded_by_name',(SELECT name FROM identity.users WHERE id=NEW.recorded_by));
  WHEN 'food_safety_control_checks' THEN snapshot:=jsonb_build_object('checked_by_name',(SELECT name FROM identity.users WHERE id=NEW.checked_by));
  WHEN 'food_safety_lab_plans' THEN snapshot:=jsonb_build_object('owner_name',(SELECT name FROM identity.users WHERE id=NEW.owner_id),'created_by_name',(SELECT name FROM identity.users WHERE id=NEW.created_by));
  WHEN 'food_safety_lab_results' THEN snapshot:=jsonb_build_object('performed_by_name',(SELECT name FROM identity.users WHERE id=NEW.performed_by));
  WHEN 'food_safety_prerequisite_programs' THEN snapshot:=jsonb_build_object('owner_name',(SELECT name FROM identity.users WHERE id=NEW.owner_id),'created_by_name',(SELECT name FROM identity.users WHERE id=NEW.created_by));
  WHEN 'food_safety_prerequisite_records' THEN snapshot:=jsonb_build_object('performed_by_name',(SELECT name FROM identity.users WHERE id=NEW.performed_by));
  ELSE RAISE EXCEPTION 'Unsupported food safety register snapshot table' USING ERRCODE='23514';
 END CASE;
 IF EXISTS(SELECT 1 FROM jsonb_each_text(snapshot) WHERE value IS NULL OR btrim(value)='') THEN
  RAISE EXCEPTION 'Food safety register actor has no identity name' USING ERRCODE='23514';
 END IF;
 NEW:=jsonb_populate_record(NEW,snapshot);
 RETURN NEW;
END $$;

CREATE TRIGGER food_safety_register_names_product BEFORE INSERT ON app.food_safety_products FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_team BEFORE INSERT OR UPDATE ON app.food_safety_team_members FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_team_event BEFORE INSERT ON app.food_safety_team_events FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_hazard BEFORE INSERT ON app.food_safety_hazards FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_decision BEFORE INSERT ON app.food_safety_hazard_decisions FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_monitoring BEFORE INSERT ON app.food_safety_monitoring_records FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_check BEFORE INSERT ON app.food_safety_control_checks FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_lab_plan BEFORE INSERT ON app.food_safety_lab_plans FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_lab_result BEFORE INSERT ON app.food_safety_lab_results FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_prerequisite_program BEFORE INSERT ON app.food_safety_prerequisite_programs FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
CREATE TRIGGER food_safety_register_names_prerequisite_record BEFORE INSERT ON app.food_safety_prerequisite_records FOR EACH ROW EXECUTE FUNCTION app.capture_food_safety_register_names();
REVOKE ALL ON FUNCTION app.capture_food_safety_register_names() FROM PUBLIC,sentinelle_app;

-- Snapshot fields are readable by the application but remain trigger-owned:
-- the existing column-scoped INSERT grants do not include these columns.
GRANT SELECT(owner_name,created_by_name) ON app.food_safety_products TO sentinelle_app;
GRANT SELECT(member_name,created_by_name,updated_by_name) ON app.food_safety_team_members TO sentinelle_app;
GRANT SELECT(actor_name) ON app.food_safety_team_events TO sentinelle_app;
GRANT SELECT(owner_name,created_by_name) ON app.food_safety_hazards TO sentinelle_app;
GRANT SELECT(decided_by_name) ON app.food_safety_hazard_decisions TO sentinelle_app;
GRANT SELECT(recorded_by_name) ON app.food_safety_monitoring_records TO sentinelle_app;
GRANT SELECT(checked_by_name) ON app.food_safety_control_checks TO sentinelle_app;
GRANT SELECT(owner_name,created_by_name) ON app.food_safety_lab_plans TO sentinelle_app;
GRANT SELECT(performed_by_name) ON app.food_safety_lab_results TO sentinelle_app;
GRANT SELECT(owner_name,created_by_name) ON app.food_safety_prerequisite_programs TO sentinelle_app;
GRANT SELECT(performed_by_name) ON app.food_safety_prerequisite_records TO sentinelle_app;
