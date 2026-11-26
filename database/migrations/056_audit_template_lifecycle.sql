CREATE TABLE app.audit_template_controls (
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,code text NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','retired')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),reason text NOT NULL DEFAULT '',
 changed_by uuid NOT NULL,updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(tenant_id,site_id,code),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,changed_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE TABLE app.audit_template_control_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,code text NOT NULL,
 actor_id uuid NOT NULL,operation text NOT NULL CHECK(operation IN ('RETIRE','RESTORE')),
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),reason text NOT NULL,
 before_data jsonb,after_data jsonb NOT NULL,
 FOREIGN KEY(tenant_id,site_id,code) REFERENCES app.audit_template_controls(tenant_id,site_id,code),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_template_control_events_idx ON app.audit_template_control_events(tenant_id,site_id,code,occurred_at DESC,id);
ALTER TABLE app.audit_template_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_template_controls FORCE ROW LEVEL SECURITY;
ALTER TABLE app.audit_template_control_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_template_control_events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_template_controls_read ON app.audit_template_controls FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY audit_template_controls_insert ON app.audit_template_controls FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND changed_by=identity.actor_id());
CREATE POLICY audit_template_controls_update ON app.audit_template_controls FOR UPDATE USING(identity.can_write_site(tenant_id,site_id)) WITH CHECK(identity.can_write_site(tenant_id,site_id) AND changed_by=identity.actor_id());
CREATE POLICY audit_template_control_events_read ON app.audit_template_control_events FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY audit_template_control_events_insert ON app.audit_template_control_events FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());
CREATE FUNCTION app.guard_audit_template_control() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('audit-template:'||NEW.tenant_id::text||':'||NEW.site_id::text||':'||NEW.code,0));
 IF TG_OP='INSERT' THEN
  IF NEW.status<>'retired' OR NEW.revision<>1 OR NEW.changed_by<>identity.actor_id() OR length(btrim(NEW.reason))=0
   OR NOT EXISTS(SELECT 1 FROM app.audit_templates t WHERE t.tenant_id=NEW.tenant_id AND t.site_id=NEW.site_id AND t.code=NEW.code)
  THEN RAISE EXCEPTION 'Invalid audit template retirement' USING ERRCODE='23514'; END IF;
 ELSE
  IF ROW(NEW.tenant_id,NEW.site_id,NEW.code) IS DISTINCT FROM ROW(OLD.tenant_id,OLD.site_id,OLD.code)
   OR NEW.changed_by<>identity.actor_id() OR NEW.revision<>OLD.revision+1 OR length(btrim(NEW.reason))=0
   OR NOT ((OLD.status='active' AND NEW.status='retired') OR (OLD.status='retired' AND NEW.status='active'))
  THEN RAISE EXCEPTION 'Invalid audit template lifecycle transition' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_template_control_guard BEFORE INSERT OR UPDATE ON app.audit_template_controls FOR EACH ROW EXECUTE FUNCTION app.guard_audit_template_control();
CREATE FUNCTION app.record_audit_template_control() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO app.audit_template_control_events(tenant_id,site_id,code,actor_id,operation,reason,before_data,after_data)
 VALUES(NEW.tenant_id,NEW.site_id,NEW.code,identity.actor_id(),CASE WHEN NEW.status='retired' THEN 'RETIRE' ELSE 'RESTORE' END,NEW.reason,
  CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) END,to_jsonb(NEW));
 RETURN NEW;
END $$;
CREATE TRIGGER audit_template_control_history AFTER INSERT OR UPDATE ON app.audit_template_controls FOR EACH ROW EXECUTE FUNCTION app.record_audit_template_control();
CREATE TRIGGER audit_template_control_immutable BEFORE UPDATE OR DELETE ON app.audit_template_control_events FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE FUNCTION app.guard_active_audit_template() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE template_code text;template_site uuid;template_tenant uuid;
BEGIN
 IF TG_TABLE_NAME='audit_templates' THEN template_code:=NEW.code;template_site:=NEW.site_id;template_tenant:=NEW.tenant_id;
 ELSE SELECT code,site_id,tenant_id INTO template_code,template_site,template_tenant FROM app.audit_templates WHERE tenant_id=NEW.tenant_id AND id=NEW.template_id; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('audit-template:'||template_tenant::text||':'||template_site::text||':'||template_code,0));
 IF EXISTS(SELECT 1 FROM app.audit_template_controls c WHERE c.tenant_id=template_tenant AND c.site_id=template_site AND c.code=template_code AND c.status='retired')
 THEN RAISE EXCEPTION 'Retired audit template cannot be published or applied' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_template_active_before_publish BEFORE INSERT ON app.audit_templates FOR EACH ROW EXECUTE FUNCTION app.guard_active_audit_template();
CREATE TRIGGER audit_template_active_before_use BEFORE INSERT ON app.audit_template_uses FOR EACH ROW EXECUTE FUNCTION app.guard_active_audit_template();
REVOKE ALL ON app.audit_template_controls,app.audit_template_control_events FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_audit_template_control(),app.record_audit_template_control(),app.guard_active_audit_template() FROM PUBLIC;
GRANT SELECT,INSERT(tenant_id,site_id,code,status,revision,reason,changed_by) ON app.audit_template_controls TO sentinelle_app;
GRANT UPDATE(status,revision,reason,changed_by,updated_at) ON app.audit_template_controls TO sentinelle_app;
GRANT SELECT ON app.audit_template_control_events TO sentinelle_app;
