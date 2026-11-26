-- Preserve the displayed actor name on immutable report-history events.
ALTER TABLE app.report_events ADD COLUMN actor_name text;

-- Backfill legacy events from the current identity directory while the migration
-- transaction holds the table lock. The immutable trigger is restored below.
DO $$ BEGIN
  EXECUTE format('CREATE POLICY report_event_actor_snapshot_backfill ON app.report_events FOR UPDATE TO %I USING (true) WITH CHECK (true)',current_user);
END $$;
ALTER TABLE app.report_events DISABLE TRIGGER immutable_report_history;
UPDATE app.report_events e SET actor_name=u.name
FROM identity.users u WHERE u.id=e.actor_id;
ALTER TABLE app.report_events ENABLE TRIGGER immutable_report_history;
DROP POLICY report_event_actor_snapshot_backfill ON app.report_events;
ALTER TABLE app.report_events ALTER COLUMN actor_name SET NOT NULL;
COMMENT ON COLUMN app.report_events.actor_name IS 'Name snapshot for the immutable event actor; read under the existing report-event RLS policy.';

CREATE OR REPLACE FUNCTION app.record_report_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor_name_snapshot text;
BEGIN
  SELECT u.name INTO actor_name_snapshot FROM identity.users u WHERE u.id=identity.actor_id();
  IF actor_name_snapshot IS NULL THEN
    RAISE EXCEPTION 'Report event actor has no identity name' USING ERRCODE='23514';
  END IF;
  INSERT INTO app.report_events(tenant_id,site_id,report_id,actor_id,actor_name,operation,before_data,after_data)
  VALUES(NEW.tenant_id,NEW.site_id,NEW.id,identity.actor_id(),actor_name_snapshot,TG_OP,
    CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE NULL END,to_jsonb(NEW));
  RETURN NEW;
END $$;
