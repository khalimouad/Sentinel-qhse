CREATE TABLE app.process_interactions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id uuid NOT NULL,
 site_id uuid NOT NULL,
 source_process_id uuid NOT NULL,
 target_process_id uuid NOT NULL,
 relation text NOT NULL CHECK (relation IN ('feeds','supports','controls')),
 description text NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK (source_process_id <> target_process_id),
 UNIQUE (tenant_id, source_process_id, target_process_id),
 FOREIGN KEY (tenant_id, source_process_id, site_id)
   REFERENCES app.processes(tenant_id, id, site_id),
 FOREIGN KEY (tenant_id, target_process_id, site_id)
   REFERENCES app.processes(tenant_id, id, site_id),
 FOREIGN KEY (tenant_id, created_by)
   REFERENCES identity.memberships(tenant_id, user_id)
);

CREATE INDEX process_interactions_source_idx
 ON app.process_interactions(tenant_id, source_process_id, created_at DESC, id DESC);
CREATE INDEX process_interactions_target_idx
 ON app.process_interactions(tenant_id, target_process_id, created_at DESC, id DESC);
CREATE INDEX process_interactions_site_idx
 ON app.process_interactions(tenant_id, site_id);

ALTER TABLE app.process_interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.process_interactions FORCE ROW LEVEL SECURITY;

CREATE POLICY process_interaction_read ON app.process_interactions FOR SELECT
 USING (identity.can_write_site(tenant_id, site_id));
CREATE POLICY process_interaction_insert ON app.process_interactions FOR INSERT
 WITH CHECK (
   identity.can_write_site(tenant_id, site_id)
   AND created_by = identity.actor_id()
   AND EXISTS (
     SELECT 1 FROM app.processes source
     JOIN app.processes target ON target.tenant_id = source.tenant_id
       AND target.site_id = source.site_id
     WHERE source.tenant_id = process_interactions.tenant_id
       AND source.site_id = process_interactions.site_id
       AND source.id = process_interactions.source_process_id
       AND target.id = process_interactions.target_process_id
       AND source.status = 'active' AND target.status = 'active'
   )
 );

CREATE TRIGGER process_interaction_immutable
 BEFORE UPDATE OR DELETE ON app.process_interactions
 FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();

REVOKE ALL ON app.process_interactions FROM PUBLIC, sentinelle_app;
GRANT SELECT ON app.process_interactions TO sentinelle_app;
GRANT INSERT(id,tenant_id,site_id,source_process_id,target_process_id,relation,description,created_by)
 ON app.process_interactions TO sentinelle_app;
