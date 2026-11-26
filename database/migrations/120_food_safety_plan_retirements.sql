-- Retire obsolete food-safety plans/programs without rewriting history.
CREATE TABLE app.food_safety_lab_plan_retirements(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,plan_id uuid NOT NULL,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),actor_id uuid NOT NULL,
 retired_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(tenant_id,plan_id),
 FOREIGN KEY(tenant_id,plan_id) REFERENCES app.food_safety_lab_plans(tenant_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE TABLE app.food_safety_prerequisite_retirements(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,program_id uuid NOT NULL,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000),actor_id uuid NOT NULL,
 retired_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(tenant_id,program_id),
 FOREIGN KEY(tenant_id,program_id) REFERENCES app.food_safety_prerequisite_programs(tenant_id,id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE FUNCTION app.guard_food_safety_plan_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP<>'INSERT' OR NEW.actor_id<>identity.actor_id() OR NOT identity.can_write_site(NEW.tenant_id,NEW.site_id)
 THEN RAISE EXCEPTION 'Laboratory plan retirement is not authorized' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM app.food_safety_lab_plans p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.plan_id AND p.active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Laboratory plan is already inactive' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION app.guard_food_safety_prerequisite_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF TG_OP<>'INSERT' OR NEW.actor_id<>identity.actor_id() OR NOT identity.can_write_site(NEW.tenant_id,NEW.site_id)
 THEN RAISE EXCEPTION 'Prerequisite program retirement is not authorized' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM app.food_safety_prerequisite_programs p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.program_id AND p.active FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Prerequisite program is already inactive' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_plan_retirement_guard BEFORE INSERT ON app.food_safety_lab_plan_retirements FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_plan_retirement();
CREATE TRIGGER food_safety_plan_retirement_immutable BEFORE UPDATE OR DELETE ON app.food_safety_lab_plan_retirements FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();
CREATE TRIGGER food_safety_prerequisite_retirement_guard BEFORE INSERT ON app.food_safety_prerequisite_retirements FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_prerequisite_retirement();
CREATE TRIGGER food_safety_prerequisite_retirement_immutable BEFORE UPDATE OR DELETE ON app.food_safety_prerequisite_retirements FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();
CREATE FUNCTION app.guard_food_safety_plan_active_update() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.active=OLD.active THEN RETURN NEW; END IF;
 IF NOT OLD.active OR NEW.active OR NOT EXISTS(SELECT 1 FROM app.food_safety_lab_plan_retirements x WHERE x.tenant_id=NEW.tenant_id AND x.plan_id=NEW.id)
 THEN RAISE EXCEPTION 'A laboratory plan can only be deactivated with an immutable retirement record' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION app.guard_food_safety_prerequisite_active_update() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.active=OLD.active THEN RETURN NEW; END IF;
 IF NOT OLD.active OR NEW.active OR NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_retirements x WHERE x.tenant_id=NEW.tenant_id AND x.program_id=NEW.id)
 THEN RAISE EXCEPTION 'A prerequisite program can only be deactivated with an immutable retirement record' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_lab_plan_active_update BEFORE UPDATE OF active ON app.food_safety_lab_plans FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_plan_active_update();
CREATE TRIGGER food_safety_prerequisite_active_update BEFORE UPDATE OF active ON app.food_safety_prerequisite_programs FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_prerequisite_active_update();
ALTER TABLE app.food_safety_lab_plan_retirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_lab_plan_retirements FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_prerequisite_retirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_prerequisite_retirements FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_plan_retirement_read ON app.food_safety_lab_plan_retirements FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_plan_retirement_insert ON app.food_safety_lab_plan_retirements FOR INSERT WITH CHECK(actor_id=identity.actor_id() AND identity.can_write_site(tenant_id,site_id));
CREATE POLICY food_safety_prerequisite_retirement_read ON app.food_safety_prerequisite_retirements FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_prerequisite_retirement_insert ON app.food_safety_prerequisite_retirements FOR INSERT WITH CHECK(actor_id=identity.actor_id() AND identity.can_write_site(tenant_id,site_id));
CREATE POLICY food_safety_plan_update_active ON app.food_safety_lab_plans FOR UPDATE USING(identity.can_write_site(tenant_id,site_id)) WITH CHECK(identity.can_write_site(tenant_id,site_id));
CREATE POLICY food_safety_prerequisite_update_active ON app.food_safety_prerequisite_programs FOR UPDATE USING(identity.can_write_site(tenant_id,site_id)) WITH CHECK(identity.can_write_site(tenant_id,site_id));
GRANT SELECT,INSERT(id,tenant_id,site_id,plan_id,reason,actor_id) ON app.food_safety_lab_plan_retirements TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,program_id,reason,actor_id) ON app.food_safety_prerequisite_retirements TO sentinelle_app;
GRANT UPDATE(active) ON app.food_safety_lab_plans,app.food_safety_prerequisite_programs TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_plan_retirement(),app.guard_food_safety_prerequisite_retirement(),app.guard_food_safety_plan_active_update(),app.guard_food_safety_prerequisite_active_update() FROM PUBLIC,sentinelle_app;

CREATE OR REPLACE FUNCTION app.guard_food_safety_lab_result() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE plan app.food_safety_lab_plans%ROWTYPE; lot_product uuid; expected text;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.performed_by) OR NEW.performed_by<>identity.actor_id() THEN
  RAISE EXCEPTION 'Food safety laboratory result site access denied' USING ERRCODE='42501'; END IF;
 SELECT * INTO plan FROM app.food_safety_lab_plans p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.plan_id AND p.active
  AND NOT EXISTS(SELECT 1 FROM app.food_safety_lab_plan_retirements x WHERE x.tenant_id=p.tenant_id AND x.plan_id=p.id) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Laboratory plan missing or inactive' USING ERRCODE='23514'; END IF;
 IF NEW.lot_id IS NOT NULL THEN
  SELECT product_id INTO lot_product FROM app.food_safety_lots l WHERE l.tenant_id=NEW.tenant_id AND l.site_id=NEW.site_id AND l.id=NEW.lot_id
   AND NOT EXISTS(SELECT 1 FROM app.food_safety_lots n WHERE n.tenant_id=l.tenant_id AND n.supersedes_id=l.id);
  IF NOT FOUND OR lot_product<>plan.product_id OR (plan.lot_id IS NOT NULL AND plan.lot_id<>NEW.lot_id) THEN RAISE EXCEPTION 'Sample lot does not match plan' USING ERRCODE='23514'; END IF;
 ELSIF plan.lot_id IS NOT NULL THEN RAISE EXCEPTION 'Laboratory plan requires its assigned lot' USING ERRCODE='23514'; END IF;
 IF plan.minimum_value IS NOT NULL THEN
  IF NEW.result_value IS NULL THEN RAISE EXCEPTION 'Numeric analysis result required' USING ERRCODE='23514'; END IF;
  expected:=CASE WHEN NEW.result_value BETWEEN plan.minimum_value AND plan.maximum_value THEN 'conform' ELSE 'nonconform' END;
  IF NEW.verdict<>expected THEN RAISE EXCEPTION 'Laboratory verdict does not match configured acceptance limits' USING ERRCODE='23514'; END IF;
 ELSE
  IF NEW.result_value IS NOT NULL OR length(btrim(NEW.result_text))=0 THEN RAISE EXCEPTION 'Qualitative plan requires a textual result and no numeric value' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.tested_at>clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'Laboratory result cannot be dated in the future' USING ERRCODE='23514'; END IF;
 NEW.recorded_at:=clock_timestamp(); RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION app.guard_food_safety_prerequisite_record() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.performed_by) OR NEW.performed_by<>identity.actor_id()
 THEN RAISE EXCEPTION 'Prerequisite record requires an active site program and authorized actor' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM app.food_safety_prerequisite_programs p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.program_id AND p.active
  AND NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_retirements x WHERE x.tenant_id=p.tenant_id AND x.program_id=p.id) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Prerequisite record requires an active site program' USING ERRCODE='23514'; END IF;
 IF NEW.performed_at>clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'Prerequisite record cannot be dated in the future' USING ERRCODE='23514'; END IF;
 NEW.recorded_at:=clock_timestamp();RETURN NEW;
END $$;
