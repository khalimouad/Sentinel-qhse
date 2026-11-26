-- Explicit next-due dates avoid guessing schedules from free-text frequency fields.
ALTER TABLE app.food_safety_lab_results ADD COLUMN next_due_on date;
ALTER TABLE app.food_safety_prerequisite_records ADD COLUMN next_due_on date;
CREATE TABLE app.food_safety_lab_reminder_receipts(
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,result_id uuid NOT NULL,recipient_id uuid NOT NULL,due_on date NOT NULL,
 read_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(tenant_id,result_id,recipient_id,due_on),
 FOREIGN KEY(tenant_id,result_id,site_id) REFERENCES app.food_safety_lab_results(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE TABLE app.food_safety_prerequisite_reminder_receipts(
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,record_id uuid NOT NULL,recipient_id uuid NOT NULL,due_on date NOT NULL,
 read_at timestamptz NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(tenant_id,record_id,recipient_id,due_on),
 FOREIGN KEY(tenant_id,record_id,site_id) REFERENCES app.food_safety_prerequisite_records(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX food_safety_lab_reminder_recipient_idx ON app.food_safety_lab_reminder_receipts(tenant_id,recipient_id,read_at);
CREATE INDEX food_safety_prp_reminder_recipient_idx ON app.food_safety_prerequisite_reminder_receipts(tenant_id,recipient_id,read_at);
ALTER TABLE app.food_safety_lab_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_lab_reminder_receipts FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_prerequisite_reminder_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_prerequisite_reminder_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_lab_reminder_read ON app.food_safety_lab_reminder_receipts FOR SELECT USING(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_prp_reminder_read ON app.food_safety_prerequisite_reminder_receipts FOR SELECT USING(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_lab_reminder_insert ON app.food_safety_lab_reminder_receipts FOR INSERT WITH CHECK(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND EXISTS(
 SELECT 1 FROM app.food_safety_lab_results x JOIN app.food_safety_lab_plans p ON p.tenant_id=x.tenant_id AND p.id=x.plan_id
 WHERE x.tenant_id=food_safety_lab_reminder_receipts.tenant_id AND x.site_id=food_safety_lab_reminder_receipts.site_id AND x.id=food_safety_lab_reminder_receipts.result_id AND x.next_due_on=food_safety_lab_reminder_receipts.due_on AND p.owner_id=food_safety_lab_reminder_receipts.recipient_id AND p.active
 AND NOT EXISTS(SELECT 1 FROM app.food_safety_lab_plan_retirements d WHERE d.tenant_id=p.tenant_id AND d.plan_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM app.food_safety_lab_results n WHERE n.tenant_id=x.tenant_id AND n.plan_id=x.plan_id AND (n.tested_at,n.id)>(x.tested_at,x.id))
));
CREATE POLICY food_safety_prp_reminder_insert ON app.food_safety_prerequisite_reminder_receipts FOR INSERT WITH CHECK(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND EXISTS(
 SELECT 1 FROM app.food_safety_prerequisite_records x JOIN app.food_safety_prerequisite_programs p ON p.tenant_id=x.tenant_id AND p.id=x.program_id
 WHERE x.tenant_id=food_safety_prerequisite_reminder_receipts.tenant_id AND x.site_id=food_safety_prerequisite_reminder_receipts.site_id AND x.id=food_safety_prerequisite_reminder_receipts.record_id AND x.next_due_on=food_safety_prerequisite_reminder_receipts.due_on AND p.owner_id=food_safety_prerequisite_reminder_receipts.recipient_id AND p.active
 AND NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_retirements d WHERE d.tenant_id=p.tenant_id AND d.program_id=p.id)
 AND NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_records n WHERE n.tenant_id=x.tenant_id AND n.program_id=x.program_id AND (n.performed_at,n.id)>(x.performed_at,x.id))
));
CREATE FUNCTION app.protect_food_safety_schedule_reminder() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Food safety schedule reminder receipts are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER food_safety_lab_reminder_immutable BEFORE UPDATE OR DELETE ON app.food_safety_lab_reminder_receipts FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_schedule_reminder();
CREATE TRIGGER food_safety_prp_reminder_immutable BEFORE UPDATE OR DELETE ON app.food_safety_prerequisite_reminder_receipts FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_schedule_reminder();
REVOKE ALL ON app.food_safety_lab_reminder_receipts,app.food_safety_prerequisite_reminder_receipts FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,result_id,recipient_id,due_on) ON app.food_safety_lab_reminder_receipts TO sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,record_id,recipient_id,due_on) ON app.food_safety_prerequisite_reminder_receipts TO sentinelle_app;
REVOKE ALL ON FUNCTION app.protect_food_safety_schedule_reminder() FROM PUBLIC,sentinelle_app;
GRANT INSERT(next_due_on) ON app.food_safety_lab_results,app.food_safety_prerequisite_records TO sentinelle_app;
CREATE FUNCTION app.guard_food_safety_next_due_date() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_TABLE_NAME='food_safety_lab_results' AND NEW.next_due_on IS NOT NULL AND NEW.next_due_on<(NEW.tested_at AT TIME ZONE 'UTC')::date THEN RAISE EXCEPTION 'Next laboratory due date precedes the test' USING ERRCODE='23514'; END IF;
 IF TG_TABLE_NAME='food_safety_prerequisite_records' AND NEW.next_due_on IS NOT NULL AND NEW.next_due_on<(NEW.performed_at AT TIME ZONE 'UTC')::date THEN RAISE EXCEPTION 'Next prerequisite due date precedes the record' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_lab_next_due_guard BEFORE INSERT ON app.food_safety_lab_results FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_next_due_date();
CREATE TRIGGER food_safety_prp_next_due_guard BEFORE INSERT ON app.food_safety_prerequisite_records FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_next_due_date();
REVOKE ALL ON FUNCTION app.guard_food_safety_next_due_date() FROM PUBLIC,sentinelle_app;
