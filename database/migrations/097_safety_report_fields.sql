ALTER TABLE app.reports
  ADD COLUMN safety_related boolean NOT NULL DEFAULT false,
  ADD COLUMN safety_work_unit text NOT NULL DEFAULT '' CHECK(length(safety_work_unit)<=200),
  ADD COLUMN safety_outcome text NOT NULL DEFAULT 'not_applicable' CHECK(safety_outcome IN ('not_applicable','near_miss','first_aid','medical_treatment','lost_time','fatal')),
  ADD COLUMN lost_work_days integer NOT NULL DEFAULT 0 CHECK(lost_work_days BETWEEN 0 AND 36500),
  ADD COLUMN affected_persons integer NOT NULL DEFAULT 0 CHECK(affected_persons BETWEEN 0 AND 100000);
ALTER TABLE app.reports ADD CONSTRAINT report_safety_consistency CHECK(
  (NOT safety_related AND safety_work_unit='' AND safety_outcome='not_applicable' AND lost_work_days=0 AND affected_persons=0)
  OR (safety_related AND kind IN ('incident','near_miss') AND length(btrim(safety_work_unit))>0 AND (
    (kind='near_miss' AND safety_outcome='near_miss' AND lost_work_days=0 AND affected_persons=0)
    OR (kind='incident' AND safety_outcome IN ('first_aid','medical_treatment','lost_time','fatal') AND affected_persons>0 AND ((safety_outcome='lost_time' AND lost_work_days>0) OR (safety_outcome IN ('first_aid','medical_treatment') AND lost_work_days=0) OR safety_outcome='fatal'))
  ))
);
GRANT INSERT(safety_related,safety_work_unit,safety_outcome,lost_work_days,affected_persons) ON app.reports TO sentinelle_app;
