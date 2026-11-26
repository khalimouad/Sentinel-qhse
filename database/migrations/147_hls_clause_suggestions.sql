-- Append-only decisions for suggested treatment actions on HLS clauses.
ALTER TABLE app.hls_diagnostic_clauses ADD CONSTRAINT hls_diagnostic_clause_diag_id_unique UNIQUE(tenant_id,diagnostic_id,id);
CREATE TABLE app.hls_clause_suggestion_decisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,
 diagnostic_id uuid NOT NULL,clause_id uuid NOT NULL,
 decision text NOT NULL CHECK(decision IN('accepted','ignored')),
 action_id uuid REFERENCES app.actions(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES identity.users(id),actor_name text NOT NULL,
 reason text,occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,diagnostic_id,site_id) REFERENCES app.hls_diagnostics(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,clause_id,diagnostic_id) REFERENCES app.hls_diagnostic_clauses(tenant_id,id,diagnostic_id),
 CHECK((decision='accepted' AND action_id IS NOT NULL AND reason IS NULL) OR
       (decision='ignored' AND action_id IS NULL AND reason IS NOT NULL AND length(btrim(reason)) BETWEEN 1 AND 2000))
);
CREATE INDEX hls_clause_suggestion_current_idx ON app.hls_clause_suggestion_decisions(tenant_id,diagnostic_id,clause_id,occurred_at DESC,id DESC);
CREATE UNIQUE INDEX hls_clause_suggestion_action_idx ON app.hls_clause_suggestion_decisions(tenant_id,action_id) WHERE action_id IS NOT NULL;
ALTER TABLE app.hls_clause_suggestion_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.hls_clause_suggestion_decisions FORCE ROW LEVEL SECURITY;
CREATE POLICY hls_clause_suggestion_read ON app.hls_clause_suggestion_decisions FOR SELECT
 USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY hls_clause_suggestion_insert ON app.hls_clause_suggestion_decisions FOR INSERT
 WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());

CREATE FUNCTION app.stamp_hls_clause_suggestion_decision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 SELECT name INTO NEW.actor_name FROM identity.users WHERE id=identity.actor_id();
 IF NEW.actor_name IS NULL THEN RAISE EXCEPTION 'Suggestion actor identity unavailable' USING ERRCODE='23514'; END IF;
 IF NEW.decision='accepted' AND NOT EXISTS(SELECT 1 FROM app.actions a WHERE a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id AND a.id=NEW.action_id AND a.hls_diagnostic_clause_id=NEW.clause_id) THEN
  RAISE EXCEPTION 'Accepted suggestion must reference an action linked to its clause' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER hls_clause_suggestion_actor_snapshot BEFORE INSERT ON app.hls_clause_suggestion_decisions
 FOR EACH ROW EXECUTE FUNCTION app.stamp_hls_clause_suggestion_decision();

CREATE FUNCTION app.capture_hls_clause_suggestion() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE clause app.hls_diagnostic_clauses%ROWTYPE;actor_label text;
BEGIN
 SELECT * INTO clause FROM app.hls_diagnostic_clauses WHERE tenant_id=NEW.tenant_id AND id=NEW.hls_diagnostic_clause_id;
 IF NOT FOUND OR clause.site_id<>NEW.site_id THEN RETURN NEW; END IF;
 SELECT name INTO actor_label FROM identity.users WHERE id=identity.actor_id();
 IF actor_label IS NULL THEN RAISE EXCEPTION 'Suggestion actor identity unavailable' USING ERRCODE='23514'; END IF;
 INSERT INTO app.hls_clause_suggestion_decisions(tenant_id,site_id,diagnostic_id,clause_id,decision,action_id,actor_id,actor_name)
 VALUES(NEW.tenant_id,NEW.site_id,clause.diagnostic_id,clause.id,'accepted',NEW.id,identity.actor_id(),actor_label);
 RETURN NEW;
END $$;
CREATE TRIGGER hls_clause_action_accepts_suggestion AFTER INSERT ON app.actions
 FOR EACH ROW WHEN(NEW.hls_diagnostic_clause_id IS NOT NULL) EXECUTE FUNCTION app.capture_hls_clause_suggestion();

CREATE FUNCTION app.protect_hls_clause_suggestion_decision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'HLS suggestion decisions are immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER hls_clause_suggestion_immutable BEFORE UPDATE OR DELETE ON app.hls_clause_suggestion_decisions
 FOR EACH ROW EXECUTE FUNCTION app.protect_hls_clause_suggestion_decision();
REVOKE ALL ON app.hls_clause_suggestion_decisions FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.capture_hls_clause_suggestion(),app.stamp_hls_clause_suggestion_decision(),app.protect_hls_clause_suggestion_decision() FROM PUBLIC,sentinelle_app;
GRANT SELECT ON app.hls_clause_suggestion_decisions TO sentinelle_app;
GRANT INSERT(tenant_id,site_id,diagnostic_id,clause_id,decision,action_id,actor_id,reason) ON app.hls_clause_suggestion_decisions TO sentinelle_app;
