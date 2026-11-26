-- Configure recurring control-test cadence. The next test is created in the
-- completion transaction, so no external scheduler or seeded test is needed.
ALTER TABLE app.ethics_records ADD COLUMN test_frequency_months smallint;
ALTER TABLE app.ethics_records ADD CONSTRAINT ethics_control_test_frequency_check
 CHECK(test_frequency_months IS NULL OR (kind='control' AND test_frequency_months BETWEEN 1 AND 60));
GRANT INSERT(test_frequency_months),UPDATE(test_frequency_months) ON app.ethics_records TO sentinelle_app;

ALTER TABLE app.control_tests ADD CONSTRAINT control_tests_tenant_id_unique UNIQUE(tenant_id,id);
ALTER TABLE app.control_tests ADD COLUMN auto_generated boolean NOT NULL DEFAULT false;
ALTER TABLE app.control_tests ADD COLUMN source_test_id uuid;
ALTER TABLE app.control_tests ADD CONSTRAINT control_test_generated_source_check
 CHECK((auto_generated AND source_test_id IS NOT NULL) OR (NOT auto_generated AND source_test_id IS NULL));
ALTER TABLE app.control_tests ADD CONSTRAINT control_test_source_unique UNIQUE(tenant_id,source_test_id);
ALTER TABLE app.control_tests ADD CONSTRAINT control_test_source_fk FOREIGN KEY(tenant_id,source_test_id) REFERENCES app.control_tests(tenant_id,id);
GRANT SELECT ON app.ethics_records TO sentinelle_app;

CREATE FUNCTION app.schedule_next_control_test() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE interval_months smallint; next_date date; control_status text;
BEGIN
 IF OLD.status='planned' AND NEW.status='completed' THEN
  SELECT e.test_frequency_months,e.status INTO interval_months,control_status
  FROM app.ethics_records e WHERE e.tenant_id=NEW.tenant_id AND e.id=NEW.control_id AND e.kind='control' FOR UPDATE;
  IF interval_months IS NOT NULL AND control_status<>'closed' THEN
   next_date:=(NEW.tested_on+make_interval(months=>interval_months))::date;
   INSERT INTO app.control_tests(tenant_id,site_id,control_id,title,planned_on,tester_id,created_by,request_key,auto_generated,source_test_id)
   VALUES(NEW.tenant_id,NEW.site_id,NEW.control_id,NEW.title,next_date,NEW.tester_id,NEW.completed_by,NEW.id,true,NEW.id)
   ON CONFLICT(tenant_id,source_test_id) DO NOTHING;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER control_test_schedule_next AFTER UPDATE OF status ON app.control_tests FOR EACH ROW EXECUTE FUNCTION app.schedule_next_control_test();
REVOKE ALL ON FUNCTION app.schedule_next_control_test() FROM PUBLIC,sentinelle_app;
