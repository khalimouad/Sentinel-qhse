-- Preserve actor-name snapshots for status changes on audit-suggestion actions.
CREATE TABLE app.report_suggestion_action_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, site_id uuid NOT NULL,
 report_id uuid NOT NULL, action_id uuid NOT NULL REFERENCES app.actions(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES identity.users(id), actor_name text NOT NULL,
 prior_status text NOT NULL CHECK (prior_status IN ('open','closed')),
 status text NOT NULL CHECK (status IN ('open','closed') AND status<>prior_status),
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,report_id,site_id) REFERENCES app.reports(tenant_id,id,site_id)
);
CREATE INDEX report_suggestion_action_events_history_idx ON app.report_suggestion_action_events(tenant_id,report_id,occurred_at DESC,id DESC);
ALTER TABLE app.report_suggestion_action_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.report_suggestion_action_events FORCE ROW LEVEL SECURITY;
CREATE POLICY report_suggestion_action_events_read ON app.report_suggestion_action_events FOR SELECT
 USING(identity.has_site_access(tenant_id,site_id) AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=report_suggestion_action_events.tenant_id AND r.id=report_suggestion_action_events.report_id));
CREATE POLICY report_suggestion_action_events_append ON app.report_suggestion_action_events FOR INSERT
 WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());
CREATE FUNCTION app.capture_report_suggestion_action_actor() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 SELECT name INTO NEW.actor_name FROM identity.users WHERE id=NEW.actor_id;
 IF NEW.actor_name IS NULL THEN RAISE EXCEPTION 'Suggestion action actor has no identity name' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(SELECT 1 FROM app.actions a JOIN app.report_suggestion_decisions d ON d.tenant_id=a.tenant_id AND d.action_id=a.id AND d.decision='accepted'
   WHERE a.id=NEW.action_id AND a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id AND a.report_id=NEW.report_id
     AND NEW.status IN ('open','closed') AND NEW.prior_status IN ('open','closed')) THEN
  RAISE EXCEPTION 'Suggestion action status event is outside its accepted report scope' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER report_suggestion_action_actor_snapshot BEFORE INSERT ON app.report_suggestion_action_events
 FOR EACH ROW EXECUTE FUNCTION app.capture_report_suggestion_action_actor();
CREATE FUNCTION app.protect_report_suggestion_action_event() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Report suggestion action events are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER report_suggestion_action_event_immutable BEFORE UPDATE OR DELETE ON app.report_suggestion_action_events
 FOR EACH ROW EXECUTE FUNCTION app.protect_report_suggestion_action_event();
CREATE FUNCTION app.record_report_suggestion_action_status() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.report_id IS NOT NULL AND OLD.status IS DISTINCT FROM NEW.status AND EXISTS(
   SELECT 1 FROM app.report_suggestion_decisions d WHERE d.tenant_id=NEW.tenant_id AND d.report_id=NEW.report_id AND d.action_id=NEW.id AND d.decision='accepted') THEN
  INSERT INTO app.report_suggestion_action_events(tenant_id,site_id,report_id,action_id,actor_id,prior_status,status)
  VALUES(NEW.tenant_id,NEW.site_id,NEW.report_id,NEW.id,identity.actor_id(),OLD.status,NEW.status);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER report_suggestion_action_status_history AFTER UPDATE ON app.actions
 FOR EACH ROW EXECUTE FUNCTION app.record_report_suggestion_action_status();

-- Backfill action-state changes already present in the immutable action journal.
DO $$ BEGIN
 EXECUTE format('CREATE POLICY report_suggestion_action_events_backfill ON app.report_suggestion_action_events FOR INSERT TO %I WITH CHECK(true)',current_user);
END $$;
INSERT INTO app.report_suggestion_action_events(tenant_id,site_id,report_id,action_id,actor_id,prior_status,status,occurred_at)
SELECT a.tenant_id,a.site_id,a.report_id,a.id,e.actor_id,e.before_data->>'status',e.after_data->>'status',e.occurred_at
FROM app.audit_events e
JOIN app.actions a ON a.tenant_id=e.tenant_id AND a.id=e.action_id
JOIN app.report_suggestion_decisions d ON d.tenant_id=a.tenant_id AND d.report_id=a.report_id AND d.action_id=a.id AND d.decision='accepted'
WHERE e.operation='UPDATE' AND e.before_data->>'status' IS DISTINCT FROM e.after_data->>'status'
 AND e.before_data->>'status' IN ('open','closed') AND e.after_data->>'status' IN ('open','closed')
 AND e.occurred_at>=d.occurred_at;
DROP POLICY report_suggestion_action_events_backfill ON app.report_suggestion_action_events;
REVOKE ALL ON app.report_suggestion_action_events FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.capture_report_suggestion_action_actor(),app.protect_report_suggestion_action_event(),app.record_report_suggestion_action_status() FROM PUBLIC,sentinelle_app;
GRANT SELECT ON app.report_suggestion_action_events TO sentinelle_app;
