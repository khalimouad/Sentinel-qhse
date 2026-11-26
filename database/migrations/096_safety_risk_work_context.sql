ALTER TABLE app.risks
  ADD COLUMN work_unit text NOT NULL DEFAULT '' CHECK(length(work_unit)<=200),
  ADD COLUMN job_position text NOT NULL DEFAULT '' CHECK(length(job_position)<=200),
  ADD COLUMN work_situation text NOT NULL DEFAULT '' CHECK(length(work_situation)<=1000),
  ADD COLUMN exposed_persons text NOT NULL DEFAULT '' CHECK(length(exposed_persons)<=1000);

CREATE FUNCTION app.guard_safety_risk_context() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.category='safety' AND (length(btrim(NEW.work_unit))=0 OR length(btrim(NEW.job_position))=0 OR length(btrim(NEW.work_situation))=0 OR length(btrim(NEW.exposed_persons))=0) THEN
      RAISE EXCEPTION 'Safety risks require work unit, position, situation and exposed persons' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.category='safety' AND (ROW(NEW.work_unit,NEW.job_position,NEW.work_situation,NEW.exposed_persons) IS DISTINCT FROM ROW(OLD.work_unit,OLD.job_position,OLD.work_situation,OLD.exposed_persons) OR NEW.category IS DISTINCT FROM OLD.category)
    AND (length(btrim(NEW.work_unit))=0 OR length(btrim(NEW.job_position))=0 OR length(btrim(NEW.work_situation))=0 OR length(btrim(NEW.exposed_persons))=0) THEN
    RAISE EXCEPTION 'Safety risks require work unit, position, situation and exposed persons' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND NEW.status IS DISTINCT FROM OLD.status AND
    ROW(NEW.work_unit,NEW.job_position,NEW.work_situation,NEW.exposed_persons) IS DISTINCT FROM ROW(OLD.work_unit,OLD.job_position,OLD.work_situation,OLD.exposed_persons) THEN
    RAISE EXCEPTION 'Safety risk work context can only change with a separate assessment' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER risk_safety_context_guard BEFORE INSERT OR UPDATE ON app.risks FOR EACH ROW EXECUTE FUNCTION app.guard_safety_risk_context();
REVOKE ALL ON FUNCTION app.guard_safety_risk_context() FROM PUBLIC,sentinelle_app;
GRANT INSERT(work_unit,job_position,work_situation,exposed_persons) ON app.risks TO sentinelle_app;
GRANT UPDATE(work_unit,job_position,work_situation,exposed_persons) ON app.risks TO sentinelle_app;
