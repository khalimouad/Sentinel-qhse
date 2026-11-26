CREATE TABLE app.safety_participation_notifications(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,signal_id uuid NOT NULL,signal_revision integer NOT NULL,kind text NOT NULL CHECK(kind IN('urgent_manager','response_reporter')),
 recipient_id uuid NOT NULL,actor_id uuid NOT NULL REFERENCES identity.users(id),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),read_at timestamptz,
 UNIQUE(tenant_id,signal_id,signal_revision,recipient_id),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,signal_id,site_id) REFERENCES app.safety_participation_records(tenant_id,id,site_id)
);
CREATE INDEX safety_participation_notification_inbox_idx ON app.safety_participation_notifications(tenant_id,recipient_id,created_at DESC,id DESC);
ALTER TABLE app.safety_participation_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.safety_participation_notifications FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_participation_notification_read ON app.safety_participation_notifications FOR SELECT USING(
 recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND EXISTS(
  SELECT 1 FROM app.safety_participation_records r WHERE r.tenant_id=safety_participation_notifications.tenant_id AND r.site_id=safety_participation_notifications.site_id AND r.id=safety_participation_notifications.signal_id AND r.revision=safety_participation_notifications.signal_revision AND ((safety_participation_notifications.kind='urgent_manager' AND identity.can_write_site(tenant_id,site_id) AND r.urgency='immediate') OR (safety_participation_notifications.kind='response_reporter' AND r.reporter_id=identity.actor_id())) AND NOT EXISTS(SELECT 1 FROM app.safety_participation_records n WHERE n.tenant_id=r.tenant_id AND n.supersedes_id=r.id)
 ));
CREATE POLICY safety_participation_notification_update ON app.safety_participation_notifications FOR UPDATE USING(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND read_at IS NULL AND EXISTS(
 SELECT 1 FROM app.safety_participation_records r WHERE r.tenant_id=safety_participation_notifications.tenant_id AND r.site_id=safety_participation_notifications.site_id AND r.id=safety_participation_notifications.signal_id AND r.revision=safety_participation_notifications.signal_revision AND ((safety_participation_notifications.kind='urgent_manager' AND identity.can_write_site(tenant_id,site_id) AND r.urgency='immediate') OR (safety_participation_notifications.kind='response_reporter' AND r.reporter_id=identity.actor_id())) AND NOT EXISTS(SELECT 1 FROM app.safety_participation_records n WHERE n.tenant_id=r.tenant_id AND n.supersedes_id=r.id)
)) WITH CHECK(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id) AND read_at IS NOT NULL);
CREATE POLICY safety_participation_notification_insert ON app.safety_participation_notifications FOR INSERT WITH CHECK(actor_id=identity.actor_id() AND EXISTS(
  SELECT 1 FROM app.safety_participation_records r WHERE r.tenant_id=safety_participation_notifications.tenant_id AND r.site_id=safety_participation_notifications.site_id AND r.id=safety_participation_notifications.signal_id AND r.revision=safety_participation_notifications.signal_revision AND NOT EXISTS(SELECT 1 FROM app.safety_participation_records n WHERE n.tenant_id=r.tenant_id AND n.supersedes_id=r.id) AND ((safety_participation_notifications.kind='urgent_manager' AND r.reporter_id=identity.actor_id() AND r.urgency='immediate' AND r.status='submitted' AND identity.has_site_access(tenant_id,site_id) AND recipient_id<>actor_id AND EXISTS(SELECT 1 FROM identity.memberships m WHERE m.tenant_id=safety_participation_notifications.tenant_id AND m.user_id=safety_participation_notifications.recipient_id AND m.role IN('admin','manager') AND (m.all_sites OR EXISTS(SELECT 1 FROM identity.site_grants g WHERE g.tenant_id=m.tenant_id AND g.user_id=m.user_id AND g.site_id=safety_participation_notifications.site_id)))) OR (safety_participation_notifications.kind='response_reporter' AND identity.can_write_site(tenant_id,site_id) AND r.reporter_id=safety_participation_notifications.recipient_id AND r.event_by=identity.actor_id() AND recipient_id<>actor_id))
 ));
CREATE FUNCTION app.guard_safety_participation_notification() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Urgent participation notifications cannot be deleted' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.actor_id<>identity.actor_id() OR NEW.read_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM app.safety_participation_records r WHERE r.tenant_id=NEW.tenant_id AND r.site_id=NEW.site_id AND r.id=NEW.signal_id AND r.revision=NEW.signal_revision AND ((NEW.kind='urgent_manager' AND r.reporter_id=NEW.actor_id AND r.urgency='immediate' AND identity.has_site_access(NEW.tenant_id,NEW.site_id)) OR (NEW.kind='response_reporter' AND identity.can_write_site(NEW.tenant_id,NEW.site_id) AND r.event_by=NEW.actor_id AND r.reporter_id=NEW.recipient_id))) THEN RAISE EXCEPTION 'Invalid urgent participation notification' USING ERRCODE='42501'; END IF;
 ELSE
  IF NEW.id<>OLD.id OR NEW.tenant_id<>OLD.tenant_id OR NEW.site_id<>OLD.site_id OR NEW.signal_id<>OLD.signal_id OR NEW.signal_revision<>OLD.signal_revision OR NEW.kind<>OLD.kind OR NEW.recipient_id<>OLD.recipient_id OR NEW.actor_id<>OLD.actor_id OR NEW.created_at<>OLD.created_at OR OLD.read_at IS NOT NULL OR NEW.read_at IS NULL THEN RAISE EXCEPTION 'Urgent participation receipt is immutable' USING ERRCODE='23514'; END IF;
  NEW.read_at:=clock_timestamp();
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_participation_notification_guard BEFORE INSERT OR UPDATE OR DELETE ON app.safety_participation_notifications FOR EACH ROW EXECUTE FUNCTION app.guard_safety_participation_notification();
CREATE FUNCTION app.notify_safety_participation_urgent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.supersedes_id IS NULL AND NEW.urgency='immediate' THEN
  INSERT INTO app.safety_participation_notifications(id,tenant_id,site_id,signal_id,signal_revision,kind,recipient_id,actor_id)
  SELECT gen_random_uuid(),NEW.tenant_id,NEW.site_id,NEW.id,NEW.revision,'urgent_manager',m.user_id,NEW.reporter_id
  FROM identity.memberships m
  WHERE m.tenant_id=NEW.tenant_id AND m.role IN('admin','manager') AND m.user_id<>NEW.reporter_id
   AND (m.all_sites OR EXISTS(SELECT 1 FROM identity.site_grants g WHERE g.tenant_id=m.tenant_id AND g.user_id=m.user_id AND g.site_id=NEW.site_id))
  ON CONFLICT(tenant_id,signal_id,signal_revision,recipient_id) DO NOTHING;
 ELSIF NEW.supersedes_id IS NOT NULL AND NEW.reporter_id<>NEW.event_by THEN
  INSERT INTO app.safety_participation_notifications(id,tenant_id,site_id,signal_id,signal_revision,kind,recipient_id,actor_id)
  VALUES(gen_random_uuid(),NEW.tenant_id,NEW.site_id,NEW.id,NEW.revision,'response_reporter',NEW.reporter_id,NEW.event_by)
  ON CONFLICT(tenant_id,signal_id,signal_revision,recipient_id) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_participation_urgent_notification AFTER INSERT ON app.safety_participation_records FOR EACH ROW EXECUTE FUNCTION app.notify_safety_participation_urgent();
REVOKE ALL ON app.safety_participation_notifications FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_participation_notification(),app.notify_safety_participation_urgent() FROM PUBLIC,sentinelle_app;
GRANT SELECT,UPDATE(read_at) ON app.safety_participation_notifications TO sentinelle_app;
