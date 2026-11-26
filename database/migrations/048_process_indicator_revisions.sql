ALTER TABLE app.process_indicators
  ADD COLUMN revision_no integer NOT NULL DEFAULT 1 CHECK (revision_no > 0),
  ADD COLUMN supersedes_id uuid,
  ADD CONSTRAINT process_indicator_revision_shape CHECK (
    (supersedes_id IS NULL AND revision_no = 1)
    OR (supersedes_id IS NOT NULL AND revision_no > 1)
  ),
  ADD CONSTRAINT process_indicator_revision_identity UNIQUE (tenant_id,id,site_id,process_id),
  ADD CONSTRAINT process_indicator_supersedes_fk
    FOREIGN KEY (tenant_id,supersedes_id,site_id,process_id)
    REFERENCES app.process_indicators(tenant_id,id,site_id,process_id);

CREATE UNIQUE INDEX process_indicator_one_successor
  ON app.process_indicators(tenant_id,supersedes_id)
  WHERE supersedes_id IS NOT NULL;

CREATE FUNCTION app.guard_process_indicator_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE previous_revision integer;
BEGIN
  IF NEW.supersedes_id IS NULL THEN
    IF NEW.revision_no <> 1 THEN
      RAISE EXCEPTION 'Initial indicator revision must be one' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.tenant_id::text || ':' || NEW.supersedes_id::text,0)
  );
  SELECT i.revision_no INTO previous_revision
    FROM app.process_indicators i
   WHERE i.tenant_id=NEW.tenant_id AND i.id=NEW.supersedes_id
     AND i.site_id=NEW.site_id AND i.process_id=NEW.process_id
   ;
  IF NOT FOUND OR previous_revision <> NEW.revision_no - 1 THEN
    RAISE EXCEPTION 'Indicator revision is stale' USING ERRCODE='23514';
  END IF;
  IF EXISTS (SELECT 1 FROM app.process_indicators newer
       WHERE newer.tenant_id=NEW.tenant_id AND newer.supersedes_id=NEW.supersedes_id) THEN
    RAISE EXCEPTION 'Indicator revision already has a successor' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER process_indicator_revision_guard
  BEFORE INSERT ON app.process_indicators
  FOR EACH ROW EXECUTE FUNCTION app.guard_process_indicator_revision();

REVOKE ALL ON FUNCTION app.guard_process_indicator_revision() FROM PUBLIC;
GRANT INSERT(supersedes_id,revision_no) ON app.process_indicators TO sentinelle_app;
