CREATE TABLE app.food_safety_control_checks (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,hazard_id uuid NOT NULL,
 check_type text NOT NULL CHECK(check_type IN ('validation','verification')),
 method text NOT NULL CHECK(length(btrim(method)) BETWEEN 1 AND 2000),
 result text NOT NULL CHECK(result IN ('effective','ineffective','inconclusive')),
 checked_on timestamptz NOT NULL,note text NOT NULL CHECK(length(btrim(note)) BETWEEN 1 AND 4000),
 evidence_reference text NOT NULL DEFAULT '' CHECK(length(evidence_reference)<=1000),
 checked_by uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id),FOREIGN KEY(tenant_id,hazard_id,site_id) REFERENCES app.food_safety_hazards(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,checked_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX food_safety_control_checks_history_idx ON app.food_safety_control_checks(tenant_id,hazard_id,checked_on DESC,id);
CREATE FUNCTION app.guard_food_safety_control_check() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE hazard app.food_safety_hazards%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.checked_by) OR NEW.checked_by<>identity.actor_id() THEN
  RAISE EXCEPTION 'Food safety control check site access denied' USING ERRCODE='42501';
 END IF;
 SELECT * INTO hazard FROM app.food_safety_hazards h WHERE h.tenant_id=NEW.tenant_id AND h.site_id=NEW.site_id AND h.id=NEW.hazard_id
  AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id);
 IF NOT FOUND OR hazard.created_by=NEW.checked_by OR NOT EXISTS(SELECT 1 FROM app.food_safety_hazard_decisions d WHERE d.tenant_id=NEW.tenant_id AND d.hazard_id=NEW.hazard_id AND d.decision='validated') THEN
  RAISE EXCEPTION 'Validation/verification requires a current, reviewed hazard' USING ERRCODE='23514';
 END IF;
 IF NEW.checked_on>clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'Control check cannot be dated in the future' USING ERRCODE='23514'; END IF;
 NEW.recorded_at:=clock_timestamp(); RETURN NEW;
END $$;
CREATE TRIGGER food_safety_control_check_guard BEFORE INSERT ON app.food_safety_control_checks FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_control_check();
CREATE TRIGGER food_safety_control_check_immutable BEFORE UPDATE OR DELETE ON app.food_safety_control_checks FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();

CREATE TABLE app.food_safety_lab_plans (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,product_id uuid NOT NULL,hazard_id uuid,lot_id uuid,
 test_name text NOT NULL CHECK(length(btrim(test_name)) BETWEEN 1 AND 300),method text NOT NULL CHECK(length(btrim(method)) BETWEEN 1 AND 1000),
 analyte text NOT NULL DEFAULT '' CHECK(length(analyte)<=300),frequency text NOT NULL CHECK(length(btrim(frequency)) BETWEEN 1 AND 300),
 unit text NOT NULL DEFAULT '' CHECK(length(unit)<=40),minimum_value numeric(14,4),maximum_value numeric(14,4),
 owner_id uuid NOT NULL,active boolean NOT NULL DEFAULT true,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id),FOREIGN KEY(tenant_id,product_id,site_id) REFERENCES app.food_safety_products(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,hazard_id,site_id) REFERENCES app.food_safety_hazards(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK((minimum_value IS NULL)=(maximum_value IS NULL)),CHECK(minimum_value IS NULL OR minimum_value<maximum_value),
 CHECK((minimum_value IS NULL AND maximum_value IS NULL) OR length(btrim(unit))>0),
 CHECK(hazard_id IS NULL OR product_id IS NOT NULL)
);
CREATE INDEX food_safety_lab_plans_site_idx ON app.food_safety_lab_plans(tenant_id,site_id,active,created_at DESC);
CREATE FUNCTION app.guard_food_safety_lab_plan() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.created_by<>identity.actor_id() OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id) THEN RAISE EXCEPTION 'Laboratory plan site access denied' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM app.food_safety_products p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.product_id AND NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)) THEN RAISE EXCEPTION 'Laboratory plan requires a current product' USING ERRCODE='23514'; END IF;
 IF NEW.hazard_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards h WHERE h.tenant_id=NEW.tenant_id AND h.site_id=NEW.site_id AND h.product_id=NEW.product_id AND h.id=NEW.hazard_id AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id)) THEN RAISE EXCEPTION 'Laboratory plan hazard is not current for this product' USING ERRCODE='23514'; END IF;
 IF NEW.lot_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.food_safety_lots l WHERE l.tenant_id=NEW.tenant_id AND l.site_id=NEW.site_id AND l.product_id=NEW.product_id AND l.id=NEW.lot_id AND NOT EXISTS(SELECT 1 FROM app.food_safety_lots n WHERE n.tenant_id=l.tenant_id AND n.supersedes_id=l.id)) THEN RAISE EXCEPTION 'Laboratory plan lot is not current for this product' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_lab_plan_guard BEFORE INSERT ON app.food_safety_lab_plans FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_lab_plan();
CREATE TABLE app.food_safety_lab_results (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,plan_id uuid NOT NULL,lot_id uuid,
 sample_reference text NOT NULL CHECK(length(btrim(sample_reference)) BETWEEN 1 AND 120),
 sampled_at timestamptz NOT NULL,tested_at timestamptz NOT NULL,result_value numeric(14,4),result_text text NOT NULL DEFAULT '' CHECK(length(result_text)<=2000),
 verdict text NOT NULL CHECK(verdict IN ('conform','nonconform','inconclusive')),
 deviation_note text NOT NULL DEFAULT '' CHECK(length(deviation_note)<=2000),corrective_action text NOT NULL DEFAULT '' CHECK(length(corrective_action)<=2000),
 evidence_reference text NOT NULL DEFAULT '' CHECK(length(evidence_reference)<=1000),performed_by uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,plan_id,sample_reference),
 FOREIGN KEY(tenant_id,plan_id) REFERENCES app.food_safety_lab_plans(tenant_id,id),
 FOREIGN KEY(tenant_id,lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,performed_by) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK(tested_at>=sampled_at),CHECK(verdict<>'nonconform' OR (length(btrim(deviation_note))>0 AND length(btrim(corrective_action))>0))
);
CREATE INDEX food_safety_lab_results_trend_idx ON app.food_safety_lab_results(tenant_id,plan_id,tested_at DESC,id);
CREATE FUNCTION app.guard_food_safety_lab_result() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE plan app.food_safety_lab_plans%ROWTYPE; lot_product uuid; expected text;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.performed_by) OR NEW.performed_by<>identity.actor_id() THEN
  RAISE EXCEPTION 'Food safety laboratory result site access denied' USING ERRCODE='42501';
 END IF;
 SELECT * INTO plan FROM app.food_safety_lab_plans p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.plan_id AND p.active;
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
CREATE TRIGGER food_safety_lab_result_guard BEFORE INSERT ON app.food_safety_lab_results FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_lab_result();
CREATE TRIGGER food_safety_lab_result_immutable BEFORE UPDATE OR DELETE ON app.food_safety_lab_results FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();

CREATE TABLE app.food_safety_prerequisite_programs (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,
 program_type text NOT NULL CHECK(program_type IN ('cleaning','pest_control','personnel_hygiene','allergen_management','food_defense','food_fraud','other')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),procedure_text text NOT NULL CHECK(length(btrim(procedure_text)) BETWEEN 1 AND 5000),
 frequency text NOT NULL CHECK(length(btrim(frequency)) BETWEEN 1 AND 300),owner_id uuid NOT NULL,active boolean NOT NULL DEFAULT true,
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX food_safety_prerequisite_site_idx ON app.food_safety_prerequisite_programs(tenant_id,site_id,active,program_type);
CREATE TABLE app.food_safety_prerequisite_records (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,program_id uuid NOT NULL,performed_at timestamptz NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('conform','nonconform','inconclusive')),note text NOT NULL CHECK(length(btrim(note)) BETWEEN 1 AND 3000),
 corrective_action text NOT NULL DEFAULT '' CHECK(length(corrective_action)<=2000),evidence_reference text NOT NULL DEFAULT '' CHECK(length(evidence_reference)<=1000),
 performed_by uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,program_id) REFERENCES app.food_safety_prerequisite_programs(tenant_id,id),
 FOREIGN KEY(tenant_id,performed_by) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK(outcome<>'nonconform' OR length(btrim(corrective_action))>0)
);
CREATE INDEX food_safety_prerequisite_records_history_idx ON app.food_safety_prerequisite_records(tenant_id,program_id,performed_at DESC,id);
CREATE FUNCTION app.guard_food_safety_prerequisite_record() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.performed_by) OR NEW.performed_by<>identity.actor_id()
  OR NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_programs p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.program_id AND p.active)
  THEN RAISE EXCEPTION 'Prerequisite record requires an active site program and authorized actor' USING ERRCODE='42501'; END IF;
 IF NEW.performed_at>clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'Prerequisite record cannot be dated in the future' USING ERRCODE='23514'; END IF;
 NEW.recorded_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER food_safety_prerequisite_record_guard BEFORE INSERT ON app.food_safety_prerequisite_records FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_prerequisite_record();
CREATE TRIGGER food_safety_prerequisite_record_immutable BEFORE UPDATE OR DELETE ON app.food_safety_prerequisite_records FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();

ALTER TABLE app.food_safety_control_checks ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_control_checks FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_lab_plans ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_lab_plans FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_lab_results ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_lab_results FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_prerequisite_programs ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_prerequisite_programs FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_prerequisite_records ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_prerequisite_records FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_checks_read ON app.food_safety_control_checks FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_checks_insert ON app.food_safety_control_checks FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND checked_by=identity.actor_id());
CREATE POLICY food_safety_lab_plans_read ON app.food_safety_lab_plans FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_lab_plans_insert ON app.food_safety_lab_plans FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,owner_id));
CREATE POLICY food_safety_lab_results_read ON app.food_safety_lab_results FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_lab_results_insert ON app.food_safety_lab_results FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND performed_by=identity.actor_id());
CREATE POLICY food_safety_prerequisite_programs_read ON app.food_safety_prerequisite_programs FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_prerequisite_programs_insert ON app.food_safety_prerequisite_programs FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,owner_id));
CREATE POLICY food_safety_prerequisite_records_read ON app.food_safety_prerequisite_records FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_prerequisite_records_insert ON app.food_safety_prerequisite_records FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND performed_by=identity.actor_id());
REVOKE ALL ON app.food_safety_control_checks,app.food_safety_lab_plans,app.food_safety_lab_results,app.food_safety_prerequisite_programs,app.food_safety_prerequisite_records FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,hazard_id,check_type,method,result,checked_on,note,evidence_reference,checked_by) ON app.food_safety_control_checks TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,product_id,hazard_id,lot_id,test_name,method,analyte,frequency,unit,minimum_value,maximum_value,owner_id,active,created_by) ON app.food_safety_lab_plans TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,plan_id,lot_id,sample_reference,sampled_at,tested_at,result_value,result_text,verdict,deviation_note,corrective_action,evidence_reference,performed_by) ON app.food_safety_lab_results TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,program_type,title,procedure_text,frequency,owner_id,active,created_by) ON app.food_safety_prerequisite_programs TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,program_id,performed_at,outcome,note,corrective_action,evidence_reference,performed_by) ON app.food_safety_prerequisite_records TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_control_check(),app.guard_food_safety_lab_plan(),app.guard_food_safety_lab_result(),app.guard_food_safety_prerequisite_record() FROM PUBLIC,sentinelle_app;
