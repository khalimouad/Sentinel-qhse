CREATE TABLE app.notification_preferences (
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  action_assigned boolean NOT NULL DEFAULT true,
  action_comment boolean NOT NULL DEFAULT true,
  document_assigned boolean NOT NULL DEFAULT true,
  audit_report_assigned boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (tenant_id,user_id),
  FOREIGN KEY (tenant_id,user_id) REFERENCES identity.memberships(tenant_id,user_id) ON DELETE CASCADE
);
ALTER TABLE app.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.notification_preferences FORCE ROW LEVEL SECURITY;
CREATE POLICY notification_preferences_self ON app.notification_preferences
  USING (user_id=identity.actor_id() AND identity.current_role(tenant_id) IS NOT NULL)
  WITH CHECK (user_id=identity.actor_id() AND identity.current_role(tenant_id) IS NOT NULL);
REVOKE ALL ON app.notification_preferences FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT,UPDATE ON app.notification_preferences TO sentinelle_app;

CREATE FUNCTION app.guard_notification_preferences() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Notification preference owner cannot change';
  END IF;
  NEW.updated_at:=clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER notification_preferences_guard BEFORE UPDATE ON app.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION app.guard_notification_preferences();
REVOKE ALL ON FUNCTION app.guard_notification_preferences() FROM PUBLIC;
