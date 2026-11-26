ALTER TABLE app.actions ADD COLUMN food_safety_source_kind text CHECK(food_safety_source_kind IN('monitoring_deviation','lab_nonconformity','prerequisite_deviation'));
ALTER TABLE app.actions ADD COLUMN food_safety_source_id uuid;
ALTER TABLE app.actions ADD CONSTRAINT actions_food_safety_source_pair CHECK((food_safety_source_kind IS NULL)=(food_safety_source_id IS NULL));
CREATE UNIQUE INDEX actions_food_safety_source_unique ON app.actions(tenant_id,food_safety_source_kind,food_safety_source_id) WHERE food_safety_source_id IS NOT NULL;
CREATE FUNCTION app.guard_food_safety_action_source() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE source_site uuid; source_valid boolean;
BEGIN
 IF NEW.food_safety_source_id IS NULL THEN RETURN NEW; END IF;
 IF NEW.food_safety_source_kind='monitoring_deviation' THEN
  SELECT site_id,NOT within_limit INTO source_site,source_valid FROM app.food_safety_monitoring_records WHERE tenant_id=NEW.tenant_id AND id=NEW.food_safety_source_id;
 ELSIF NEW.food_safety_source_kind='lab_nonconformity' THEN
  SELECT site_id,verdict='nonconform' INTO source_site,source_valid FROM app.food_safety_lab_results WHERE tenant_id=NEW.tenant_id AND id=NEW.food_safety_source_id;
 ELSE
  SELECT site_id,outcome='nonconform' INTO source_site,source_valid FROM app.food_safety_prerequisite_records WHERE tenant_id=NEW.tenant_id AND id=NEW.food_safety_source_id;
 END IF;
 IF source_site IS DISTINCT FROM NEW.site_id OR source_valid IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Food safety action source must be a deviation at the same site' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER actions_food_safety_source_guard BEFORE INSERT OR UPDATE OF food_safety_source_kind,food_safety_source_id,site_id ON app.actions
 FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_action_source();
REVOKE ALL ON FUNCTION app.guard_food_safety_action_source() FROM PUBLIC,sentinelle_app;
GRANT INSERT(food_safety_source_kind,food_safety_source_id) ON app.actions TO sentinelle_app;
