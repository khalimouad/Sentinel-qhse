CREATE TABLE app.food_safety_lot_status_events (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,lot_id uuid NOT NULL,
 status text NOT NULL CHECK(status IN ('blocked','released','recalled','disposed')),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),recall_id uuid,actor_id uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,recall_id,site_id) REFERENCES app.food_safety_recalls(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX food_safety_lot_status_latest_idx ON app.food_safety_lot_status_events(tenant_id,lot_id,recorded_at DESC,id DESC);
CREATE FUNCTION app.guard_food_safety_lot_status_event() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE current_status text;current_recall uuid;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.actor_id<>identity.actor_id() THEN RAISE EXCEPTION 'Lot status change requires an authorized site actor' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':'||NEW.lot_id::text,0));
 IF EXISTS(SELECT 1 FROM app.food_safety_lots l JOIN app.food_safety_lots n ON n.tenant_id=l.tenant_id AND n.supersedes_id=l.id WHERE l.tenant_id=NEW.tenant_id AND l.site_id=NEW.site_id AND l.id=NEW.lot_id) THEN
   RAISE EXCEPTION 'A superseded lot revision cannot receive a new status event' USING ERRCODE='23514';
 END IF;
 SELECT e.status,e.recall_id INTO current_status,current_recall FROM app.food_safety_lot_status_events e WHERE e.tenant_id=NEW.tenant_id AND e.lot_id=NEW.lot_id ORDER BY e.recorded_at DESC,e.id DESC LIMIT 1;
 current_status:=coalesce(current_status,'active');
 IF current_status='disposed' OR current_status=NEW.status OR NOT (
   (current_status='active' AND NEW.status IN('blocked','recalled','disposed')) OR
   (current_status='blocked' AND NEW.status IN('released','recalled','disposed')) OR
   (current_status='recalled' AND NEW.status IN('released','disposed')) OR
   (current_status='released' AND NEW.status IN('blocked','recalled','disposed'))
 ) THEN RAISE EXCEPTION 'Invalid lot disposition transition' USING ERRCODE='23514'; END IF;
 IF NEW.status='recalled' AND (NEW.recall_id IS NULL OR NOT EXISTS(SELECT 1 FROM app.food_safety_recalls r JOIN app.food_safety_recall_scope s ON s.tenant_id=r.tenant_id AND s.recall_id=r.id AND s.site_id=r.site_id WHERE r.tenant_id=NEW.tenant_id AND r.site_id=NEW.site_id AND r.id=NEW.recall_id AND r.status='active' AND s.lot_id=NEW.lot_id)) THEN
   RAISE EXCEPTION 'A recalled lot must belong to an active real recall' USING ERRCODE='23514';
 END IF;
 IF NEW.status<>'recalled' AND NEW.recall_id IS NOT NULL AND current_recall IS NOT NULL AND NEW.recall_id<>current_recall THEN RAISE EXCEPTION 'Disposition recall reference does not match current state' USING ERRCODE='23514'; END IF;
 NEW.recorded_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER food_safety_lot_status_guard BEFORE INSERT ON app.food_safety_lot_status_events FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_lot_status_event();
CREATE TRIGGER food_safety_lot_status_immutable BEFORE UPDATE OR DELETE ON app.food_safety_lot_status_events FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();
ALTER TABLE app.food_safety_lot_status_events ENABLE ROW LEVEL SECURITY;ALTER TABLE app.food_safety_lot_status_events FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_lot_status_read ON app.food_safety_lot_status_events FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_lot_status_insert ON app.food_safety_lot_status_events FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());
REVOKE ALL ON app.food_safety_lot_status_events FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,lot_id,status,reason,recall_id,actor_id) ON app.food_safety_lot_status_events TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_lot_status_event() FROM PUBLIC,sentinelle_app;

CREATE TABLE app.food_safety_alerts (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,recipient_id uuid NOT NULL,
 alert_kind text NOT NULL CHECK(alert_kind IN ('monitoring_deviation','lab_nonconformity','prerequisite_deviation')),
 object_id uuid NOT NULL,title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),detail text NOT NULL CHECK(length(btrim(detail)) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),read_at timestamptz,
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id),
 UNIQUE(tenant_id,recipient_id,alert_kind,object_id)
);
CREATE INDEX food_safety_alert_inbox_idx ON app.food_safety_alerts(tenant_id,recipient_id,created_at DESC,id);
ALTER TABLE app.food_safety_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY food_safety_alert_read ON app.food_safety_alerts FOR SELECT USING(identity.has_site_access(tenant_id,site_id) AND recipient_id=identity.actor_id());
CREATE POLICY food_safety_alert_update ON app.food_safety_alerts FOR UPDATE USING(identity.has_site_access(tenant_id,site_id) AND recipient_id=identity.actor_id() AND read_at IS NULL)
 WITH CHECK(identity.has_site_access(tenant_id,site_id) AND recipient_id=identity.actor_id() AND read_at IS NOT NULL);
REVOKE ALL ON app.food_safety_alerts FROM PUBLIC,sentinelle_app;
GRANT SELECT ON app.food_safety_alerts TO sentinelle_app;
GRANT UPDATE(read_at) ON app.food_safety_alerts TO sentinelle_app;

CREATE FUNCTION app.emit_food_safety_alerts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE alert_title text;alert_detail text;target_site uuid;target_tenant uuid;target_owner uuid;object_id uuid;alert_kind text;
BEGIN
 IF TG_TABLE_NAME='food_safety_monitoring_records' AND NOT NEW.within_limit THEN
  SELECT h.site_id,h.tenant_id,h.owner_id INTO target_site,target_tenant,target_owner FROM app.food_safety_hazards h WHERE h.id=NEW.hazard_id;
  object_id:=NEW.id;alert_kind:='monitoring_deviation';alert_title:='Dépassement de surveillance alimentaire';alert_detail:=left('Mesure hors plage : '||NEW.measured_value::text||' '||NEW.unit||'. Correction requise : '||NEW.correction,2000);
 ELSIF TG_TABLE_NAME='food_safety_lab_results' AND NEW.verdict='nonconform' THEN
  SELECT p.site_id,p.tenant_id,p.owner_id INTO target_site,target_tenant,target_owner FROM app.food_safety_lab_plans p WHERE p.id=NEW.plan_id;
  object_id:=NEW.id;alert_kind:='lab_nonconformity';alert_title:='Résultat laboratoire non conforme';alert_detail:=left('Échantillon '||NEW.sample_reference||' : '||coalesce(NEW.result_value::text,NEW.result_text)||'. Correction requise : '||NEW.corrective_action,2000);
 ELSIF TG_TABLE_NAME='food_safety_prerequisite_records' AND NEW.outcome='nonconform' THEN
  SELECT p.site_id,p.tenant_id,p.owner_id INTO target_site,target_tenant,target_owner FROM app.food_safety_prerequisite_programs p WHERE p.id=NEW.program_id;
  object_id:=NEW.id;alert_kind:='prerequisite_deviation';alert_title:='Écart à un programme prérequis';alert_detail:=left(NEW.note||'. Correction requise : '||NEW.corrective_action,2000);
 ELSE RETURN NEW; END IF;
 INSERT INTO app.food_safety_alerts(id,tenant_id,site_id,recipient_id,alert_kind,object_id,title,detail)
 SELECT gen_random_uuid(),target_tenant,target_site,m.id,alert_kind,object_id,alert_title,alert_detail FROM identity.list_members(target_tenant) m
 WHERE identity.can_review_site(target_tenant,target_site,m.id) ON CONFLICT(tenant_id,recipient_id,alert_kind,object_id) DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_monitoring_alert AFTER INSERT ON app.food_safety_monitoring_records FOR EACH ROW EXECUTE FUNCTION app.emit_food_safety_alerts();
CREATE TRIGGER food_safety_lab_result_alert AFTER INSERT ON app.food_safety_lab_results FOR EACH ROW EXECUTE FUNCTION app.emit_food_safety_alerts();
CREATE TRIGGER food_safety_prerequisite_alert AFTER INSERT ON app.food_safety_prerequisite_records FOR EACH ROW EXECUTE FUNCTION app.emit_food_safety_alerts();
REVOKE ALL ON FUNCTION app.emit_food_safety_alerts() FROM PUBLIC,sentinelle_app;
