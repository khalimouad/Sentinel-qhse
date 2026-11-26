-- Record explicit, reasoned decisions to ignore report workflow suggestions.
CREATE TABLE app.report_suggestion_decisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, site_id uuid NOT NULL,
 report_id uuid NOT NULL, suggestion_key text NOT NULL CHECK (suggestion_key='audit_corrective_action'),
 decision text NOT NULL CHECK (decision IN ('accepted','ignored')), action_id uuid REFERENCES app.actions(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES identity.users(id), actor_name text NOT NULL,
 reason text,
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,report_id,site_id) REFERENCES app.reports(tenant_id,id,site_id),
 CHECK ((decision='ignored' AND reason IS NOT NULL AND length(btrim(reason)) BETWEEN 1 AND 2000 AND action_id IS NULL)
     OR (decision='accepted' AND reason IS NULL AND action_id IS NOT NULL))
);
CREATE INDEX report_suggestion_decisions_site_idx ON app.report_suggestion_decisions(tenant_id,site_id,occurred_at DESC);
CREATE INDEX report_suggestion_decisions_current_idx ON app.report_suggestion_decisions(tenant_id,report_id,suggestion_key,occurred_at DESC,id DESC);
CREATE UNIQUE INDEX report_suggestion_decisions_action_idx ON app.report_suggestion_decisions(tenant_id,action_id) WHERE decision='accepted';
ALTER TABLE app.report_suggestion_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.report_suggestion_decisions FORCE ROW LEVEL SECURITY;
CREATE POLICY report_suggestion_decisions_read ON app.report_suggestion_decisions FOR SELECT
 USING(identity.has_site_access(tenant_id,site_id) AND EXISTS(SELECT 1 FROM app.reports r WHERE r.tenant_id=report_suggestion_decisions.tenant_id AND r.id=report_suggestion_decisions.report_id));
CREATE POLICY report_suggestion_decisions_append ON app.report_suggestion_decisions FOR INSERT
 WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());
CREATE FUNCTION app.capture_report_suggestion_actor() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 SELECT name INTO NEW.actor_name FROM identity.users WHERE id=NEW.actor_id;
 IF NEW.actor_name IS NULL THEN RAISE EXCEPTION 'Suggestion decision actor has no identity name' USING ERRCODE='23514'; END IF;
 IF NEW.decision='accepted' AND NOT EXISTS(SELECT 1 FROM app.actions a WHERE a.id=NEW.action_id AND a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id AND a.report_id=NEW.report_id) THEN
  RAISE EXCEPTION 'Accepted suggestion must reference an action linked to the report' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER report_suggestion_actor_snapshot BEFORE INSERT ON app.report_suggestion_decisions
 FOR EACH ROW EXECUTE FUNCTION app.capture_report_suggestion_actor();
CREATE FUNCTION app.protect_report_suggestion_decision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Report suggestion decisions are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER report_suggestion_decision_immutable BEFORE UPDATE OR DELETE ON app.report_suggestion_decisions
 FOR EACH ROW EXECUTE FUNCTION app.protect_report_suggestion_decision();
CREATE FUNCTION app.record_audit_suggestion_acceptance() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE current_decision text;
BEGIN
 IF NEW.report_id IS NULL OR NOT EXISTS(SELECT 1 FROM app.audit_findings f WHERE f.tenant_id=NEW.tenant_id AND f.report_id=NEW.report_id) THEN RETURN NEW; END IF;
 SELECT decision INTO current_decision FROM app.report_suggestion_decisions
  WHERE tenant_id=NEW.tenant_id AND report_id=NEW.report_id AND suggestion_key='audit_corrective_action'
  ORDER BY occurred_at DESC,id DESC LIMIT 1;
 IF current_decision IS DISTINCT FROM 'accepted' THEN
  INSERT INTO app.report_suggestion_decisions(tenant_id,site_id,report_id,suggestion_key,decision,action_id,actor_id,reason)
  VALUES(NEW.tenant_id,NEW.site_id,NEW.report_id,'audit_corrective_action','accepted',NEW.id,identity.actor_id(),NULL);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER action_accepts_audit_suggestion AFTER INSERT ON app.actions
 FOR EACH ROW EXECUTE FUNCTION app.record_audit_suggestion_acceptance();
-- Preserve acceptances that predate this migration using the immutable action audit log.
DO $$ BEGIN
 EXECUTE format('CREATE POLICY report_suggestion_decisions_backfill ON app.report_suggestion_decisions FOR INSERT TO %I WITH CHECK(true)',current_user);
END $$;
WITH first_linked_action AS (
 SELECT a.tenant_id,a.site_id,a.report_id,a.id AS action_id,e.actor_id,e.occurred_at,
  row_number() OVER(PARTITION BY a.tenant_id,a.report_id ORDER BY e.occurred_at,a.created_at,a.id) AS position
 FROM app.actions a
 JOIN app.audit_events e ON e.tenant_id=a.tenant_id AND e.action_id=a.id AND e.operation='INSERT'
 JOIN app.audit_findings f ON f.tenant_id=a.tenant_id AND f.report_id=a.report_id
 WHERE a.report_id IS NOT NULL
)
INSERT INTO app.report_suggestion_decisions(tenant_id,site_id,report_id,suggestion_key,decision,action_id,actor_id,reason,occurred_at)
SELECT tenant_id,site_id,report_id,'audit_corrective_action','accepted',action_id,actor_id,NULL,occurred_at
FROM first_linked_action WHERE position=1;
DROP POLICY report_suggestion_decisions_backfill ON app.report_suggestion_decisions;
REVOKE ALL ON app.report_suggestion_decisions FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.capture_report_suggestion_actor(),app.protect_report_suggestion_decision(),app.record_audit_suggestion_acceptance() FROM PUBLIC,sentinelle_app;
GRANT SELECT ON app.report_suggestion_decisions TO sentinelle_app;
GRANT INSERT(tenant_id,site_id,report_id,suggestion_key,decision,action_id,actor_id,reason) ON app.report_suggestion_decisions TO sentinelle_app;
