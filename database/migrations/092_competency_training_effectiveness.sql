ALTER TABLE app.competency_records ADD COLUMN assessed_training_id uuid;
ALTER TABLE app.competency_records ADD COLUMN training_effectiveness text
 CHECK(training_effectiveness IS NULL OR training_effectiveness IN ('effective','partial','ineffective'));
ALTER TABLE app.competency_records ADD CONSTRAINT competency_assessed_training_scope
 FOREIGN KEY(tenant_id,assessed_training_id,site_id)
 REFERENCES app.competency_records(tenant_id,id,site_id);
ALTER TABLE app.competency_records ADD CONSTRAINT competency_assessed_training_type
 CHECK(record_type='assessment' OR assessed_training_id IS NULL);
ALTER TABLE app.competency_records ADD CONSTRAINT competency_training_effectiveness_pair
 CHECK((assessed_training_id IS NULL AND training_effectiveness IS NULL)
  OR (assessed_training_id IS NOT NULL AND training_effectiveness IS NOT NULL));
CREATE UNIQUE INDEX competency_training_assessment_once
 ON app.competency_records(tenant_id,assessed_training_id) WHERE assessed_training_id IS NOT NULL;

CREATE FUNCTION app.guard_competency_training_assessment() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.assessed_training_id IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM app.competency_records t WHERE t.tenant_id=NEW.tenant_id AND t.site_id=NEW.site_id
   AND t.id=NEW.assessed_training_id AND t.member_id=NEW.member_id AND t.record_type='training'
   AND t.competency=NEW.competency AND t.completed_on<=NEW.completed_on
 ) THEN RAISE EXCEPTION 'Effectiveness assessment must reference a training record for the same member and site' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER competency_training_assessment_guard BEFORE INSERT ON app.competency_records
 FOR EACH ROW EXECUTE FUNCTION app.guard_competency_training_assessment();

REVOKE ALL ON FUNCTION app.guard_competency_training_assessment() FROM PUBLIC,sentinelle_app;
GRANT INSERT(assessed_training_id,training_effectiveness) ON app.competency_records TO sentinelle_app;
