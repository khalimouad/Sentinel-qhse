DROP TRIGGER immutable_audit_template_use ON app.audit_template_uses;
ALTER TABLE app.audit_template_uses ADD COLUMN template_site_id uuid;
UPDATE app.audit_template_uses SET template_site_id=site_id;
ALTER TABLE app.audit_template_uses ALTER COLUMN template_site_id SET NOT NULL;
ALTER TABLE app.audit_template_uses DROP CONSTRAINT audit_template_uses_tenant_id_template_id_site_id_fkey;
ALTER TABLE app.audit_template_uses ADD CONSTRAINT audit_template_use_template_fk FOREIGN KEY(tenant_id,template_id,template_site_id) REFERENCES app.audit_templates(tenant_id,id,site_id);
CREATE TRIGGER immutable_audit_template_use BEFORE UPDATE OR DELETE ON app.audit_template_uses FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();

CREATE TABLE app.audit_template_shares(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,source_site_id uuid NOT NULL,target_site_id uuid NOT NULL,template_id uuid NOT NULL,
 status text NOT NULL CHECK(status IN ('active','revoked')),revision integer NOT NULL DEFAULT 1 CHECK(revision>0),reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),
 changed_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(source_site_id<>target_site_id),UNIQUE(tenant_id,id),UNIQUE(tenant_id,template_id,target_site_id),
 FOREIGN KEY(tenant_id,source_site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,target_site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,template_id,source_site_id) REFERENCES app.audit_templates(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,changed_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_template_shares_target_idx ON app.audit_template_shares(tenant_id,target_site_id,status,template_id);
CREATE INDEX audit_template_shares_source_idx ON app.audit_template_shares(tenant_id,source_site_id,status,template_id);
CREATE TABLE app.audit_template_share_events(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,share_id uuid NOT NULL,source_site_id uuid NOT NULL,target_site_id uuid NOT NULL,actor_id uuid NOT NULL,
 operation text NOT NULL CHECK(operation IN ('SHARE','REVOKE','RESTORE')),occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),reason text NOT NULL,before_data jsonb,after_data jsonb NOT NULL,
 FOREIGN KEY(tenant_id,share_id) REFERENCES app.audit_template_shares(tenant_id,id),FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_template_share_events_idx ON app.audit_template_share_events(tenant_id,share_id,occurred_at DESC,id);
ALTER TABLE app.audit_template_shares ENABLE ROW LEVEL SECURITY;ALTER TABLE app.audit_template_shares FORCE ROW LEVEL SECURITY;
ALTER TABLE app.audit_template_share_events ENABLE ROW LEVEL SECURITY;ALTER TABLE app.audit_template_share_events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_template_shares_read ON app.audit_template_shares FOR SELECT USING(identity.can_write_site(tenant_id,source_site_id) OR identity.can_write_site(tenant_id,target_site_id));
CREATE POLICY audit_template_shares_create ON app.audit_template_shares FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,source_site_id) AND identity.can_write_site(tenant_id,target_site_id) AND changed_by=identity.actor_id());
CREATE POLICY audit_template_shares_update ON app.audit_template_shares FOR UPDATE USING(identity.can_write_site(tenant_id,source_site_id) AND identity.can_write_site(tenant_id,target_site_id)) WITH CHECK(identity.can_write_site(tenant_id,source_site_id) AND identity.can_write_site(tenant_id,target_site_id) AND changed_by=identity.actor_id());
CREATE POLICY audit_template_share_events_read ON app.audit_template_share_events FOR SELECT USING(EXISTS(SELECT 1 FROM app.audit_template_shares s WHERE s.tenant_id=audit_template_share_events.tenant_id AND s.id=audit_template_share_events.share_id));
CREATE POLICY audit_template_share_events_create ON app.audit_template_share_events FOR INSERT WITH CHECK(actor_id=identity.actor_id() AND (identity.can_write_site(tenant_id,source_site_id) OR identity.can_write_site(tenant_id,target_site_id)));
CREATE FUNCTION app.can_read_audit_template(target_tenant uuid,target_site uuid,target_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT identity.tenant_id()=target_tenant AND identity.is_member(target_tenant) AND (
  identity.can_write_site(target_tenant,target_site) OR EXISTS(SELECT 1 FROM app.audit_template_shares sh WHERE sh.tenant_id=target_tenant AND sh.source_site_id=target_site AND sh.template_id=target_id AND sh.status='active' AND identity.can_write_site(target_tenant,sh.target_site_id)) OR
  EXISTS(SELECT 1 FROM app.audit_template_uses u JOIN app.audits a ON a.tenant_id=u.tenant_id AND a.id=u.audit_id WHERE u.tenant_id=target_tenant AND u.template_site_id=target_site AND u.template_id=target_id AND identity.can_write_site(target_tenant,a.site_id)))
$$;
DROP POLICY audit_templates_read ON app.audit_templates;
CREATE POLICY audit_templates_read ON app.audit_templates FOR SELECT USING(app.can_read_audit_template(tenant_id,site_id,id));
DROP POLICY audit_template_controls_read ON app.audit_template_controls;
CREATE POLICY audit_template_controls_read ON app.audit_template_controls FOR SELECT USING(identity.can_write_site(tenant_id,site_id) OR EXISTS(SELECT 1 FROM app.audit_templates t WHERE t.tenant_id=audit_template_controls.tenant_id AND t.site_id=audit_template_controls.site_id AND t.code=audit_template_controls.code AND app.can_read_audit_template(t.tenant_id,t.site_id,t.id)));
CREATE FUNCTION app.guard_audit_template_share() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE template_code text;
BEGIN
 SELECT code INTO template_code FROM app.audit_templates WHERE tenant_id=NEW.tenant_id AND id=NEW.template_id AND site_id=NEW.source_site_id;
 IF template_code IS NULL THEN RAISE EXCEPTION 'Template is unavailable' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('audit-template:'||NEW.tenant_id::text||':'||NEW.source_site_id::text||':'||template_code,0));
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.source_site_id) OR NOT identity.can_write_site(NEW.tenant_id,NEW.target_site_id) OR NEW.changed_by<>identity.actor_id()
 THEN RAISE EXCEPTION 'Template sharing requires management access to both sites' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status<>'active' OR NEW.revision<>1 OR EXISTS(SELECT 1 FROM app.audit_template_controls c WHERE c.tenant_id=NEW.tenant_id AND c.site_id=NEW.source_site_id AND c.code=template_code AND c.status='retired')
  THEN RAISE EXCEPTION 'Only an active template can be shared' USING ERRCODE='23514'; END IF;
 ELSE
  IF ROW(NEW.id,NEW.tenant_id,NEW.source_site_id,NEW.target_site_id,NEW.template_id,NEW.created_at) IS DISTINCT FROM ROW(OLD.id,OLD.tenant_id,OLD.source_site_id,OLD.target_site_id,OLD.template_id,OLD.created_at)
   OR NEW.changed_by<>identity.actor_id() OR NEW.revision<>OLD.revision+1 OR length(btrim(NEW.reason))=0 OR NOT ((OLD.status='active' AND NEW.status='revoked') OR (OLD.status='revoked' AND NEW.status='active'))
  THEN RAISE EXCEPTION 'Invalid template sharing transition' USING ERRCODE='23514'; END IF;
  IF NEW.status='active' AND EXISTS(SELECT 1 FROM app.audit_template_controls c WHERE c.tenant_id=NEW.tenant_id AND c.site_id=NEW.source_site_id AND c.code=template_code AND c.status='retired')
  THEN RAISE EXCEPTION 'A retired template cannot be shared' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_template_share_guard BEFORE INSERT OR UPDATE ON app.audit_template_shares FOR EACH ROW EXECUTE FUNCTION app.guard_audit_template_share();
CREATE FUNCTION app.record_audit_template_share() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO app.audit_template_share_events(tenant_id,share_id,source_site_id,target_site_id,actor_id,operation,reason,before_data,after_data)
 VALUES(NEW.tenant_id,NEW.id,NEW.source_site_id,NEW.target_site_id,identity.actor_id(),CASE WHEN TG_OP='INSERT' THEN 'SHARE' WHEN NEW.status='active' THEN 'RESTORE' ELSE 'REVOKE' END,NEW.reason,CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) END,to_jsonb(NEW));RETURN NEW;
END $$;
CREATE TRIGGER audit_template_share_history AFTER INSERT OR UPDATE ON app.audit_template_shares FOR EACH ROW EXECUTE FUNCTION app.record_audit_template_share();
CREATE TRIGGER audit_template_share_event_immutable BEFORE UPDATE OR DELETE ON app.audit_template_share_events FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE OR REPLACE FUNCTION app.guard_audit_template_use() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent app.audits;source app.audit_templates;copied jsonb;original jsonb;allowed boolean;
BEGIN
 SELECT * INTO parent FROM app.audits WHERE tenant_id=NEW.tenant_id AND id=NEW.audit_id FOR UPDATE;
 SELECT * INTO source FROM app.audit_templates WHERE tenant_id=NEW.tenant_id AND id=NEW.template_id AND site_id=NEW.template_site_id;
 allowed:=source.site_id=parent.site_id OR EXISTS(SELECT 1 FROM app.audit_template_shares sh WHERE sh.tenant_id=NEW.tenant_id AND sh.template_id=source.id AND sh.source_site_id=source.site_id AND sh.target_site_id=parent.site_id AND sh.status='active');
 IF parent.id IS NULL OR source.id IS NULL OR NOT allowed OR NEW.site_id<>parent.site_id OR parent.status<>'planned' OR parent.lead_id<>identity.actor_id() OR NEW.applied_revision<>parent.revision OR parent.standard<>source.standard
 THEN RAISE EXCEPTION 'Template must match a planned audit or an active explicit share' USING ERRCODE='42501'; END IF;
 SELECT jsonb_agg(value-'id' ORDER BY ord) INTO copied FROM jsonb_array_elements(parent.checklist) WITH ORDINALITY x(value,ord);
 SELECT jsonb_agg(value-'id' ORDER BY ord) INTO original FROM jsonb_array_elements(source.checklist) WITH ORDINALITY x(value,ord);
 IF copied IS DISTINCT FROM original THEN RAISE EXCEPTION 'Applied checklist must match the immutable template' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION app.freeze_audit_template_sources() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.status='completed' AND OLD.status='in_progress' THEN
  NEW.report_snapshot:=NEW.report_snapshot||jsonb_build_object('templateSources',coalesce((
   SELECT jsonb_agg(jsonb_build_object('templateId',t.id,'sourceSiteId',t.site_id,'targetSiteId',u.site_id,
    'shareId',sh.id,'code',t.code,'number',t.number,'title',t.title,'contentSha256',t.content_sha256,'appliedRevision',u.applied_revision,'appliedBy',u.applied_by,'appliedAt',u.applied_at) ORDER BY u.applied_revision)
   FROM app.audit_template_uses u JOIN app.audit_templates t ON t.tenant_id=u.tenant_id AND t.id=u.template_id
   LEFT JOIN LATERAL (SELECT s.id FROM app.audit_template_shares s WHERE s.tenant_id=u.tenant_id AND s.template_id=t.id AND s.target_site_id=u.site_id ORDER BY s.created_at DESC,s.id DESC LIMIT 1) sh ON true
   WHERE u.tenant_id=NEW.tenant_id AND u.audit_id=NEW.id),'[]'::jsonb));
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON app.audit_template_shares,app.audit_template_share_events FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.can_read_audit_template(uuid,uuid,uuid),app.guard_audit_template_share(),app.record_audit_template_share() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.can_read_audit_template(uuid,uuid,uuid) TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,source_site_id,target_site_id,template_id,status,revision,reason,changed_by) ON app.audit_template_shares TO sentinelle_app;
GRANT UPDATE(status,revision,reason,changed_by,updated_at) ON app.audit_template_shares TO sentinelle_app;
GRANT SELECT ON app.audit_template_share_events TO sentinelle_app;
GRANT INSERT(id,tenant_id,site_id,audit_id,template_id,template_site_id,applied_revision,applied_by) ON app.audit_template_uses TO sentinelle_app;
