-- Internal, targeted distribution for a frozen audit report. No email or report copy is created.
CREATE TABLE app.audit_report_distribution (
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,audit_id uuid NOT NULL,recipient_id uuid NOT NULL,assigned_by uuid NOT NULL,
 assigned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(tenant_id,audit_id,recipient_id),
 FOREIGN KEY(tenant_id,audit_id,site_id) REFERENCES app.audits(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,assigned_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_report_distribution_site_idx ON app.audit_report_distribution(tenant_id,site_id,audit_id);
CREATE INDEX audit_report_distribution_recipient_idx ON app.audit_report_distribution(tenant_id,recipient_id,assigned_at DESC);
ALTER TABLE app.audit_report_distribution ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_report_distribution FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_report_distribution_read ON app.audit_report_distribution FOR SELECT USING(
 identity.has_site_access(tenant_id,site_id) AND (identity.can_write_site(tenant_id,site_id) OR recipient_id=identity.actor_id())
 AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=audit_report_distribution.tenant_id AND a.id=audit_report_distribution.audit_id AND a.status='completed' AND a.report_snapshot IS NOT NULL));
CREATE POLICY audit_report_distribution_create ON app.audit_report_distribution FOR INSERT WITH CHECK(
 assigned_by=identity.actor_id() AND identity.can_write_site(tenant_id,site_id)
 AND identity.can_review_site(tenant_id,site_id,recipient_id)
 AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=audit_report_distribution.tenant_id AND a.id=audit_report_distribution.audit_id AND a.site_id=audit_report_distribution.site_id AND a.status='completed' AND a.report_snapshot IS NOT NULL));
CREATE TRIGGER audit_report_distribution_immutable BEFORE UPDATE OR DELETE ON app.audit_report_distribution FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.audit_report_distribution FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,audit_id,recipient_id,assigned_by) ON app.audit_report_distribution TO sentinelle_app;

CREATE TABLE app.audit_report_distribution_cancellations (
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,audit_id uuid NOT NULL,recipient_id uuid NOT NULL,cancelled_by uuid NOT NULL,
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 2000),request_key uuid NOT NULL,cancelled_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(tenant_id,audit_id,recipient_id),UNIQUE(tenant_id,audit_id,cancelled_by,request_key),
 FOREIGN KEY(tenant_id,audit_id,recipient_id) REFERENCES app.audit_report_distribution(tenant_id,audit_id,recipient_id),
 FOREIGN KEY(tenant_id,audit_id,site_id) REFERENCES app.audits(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,cancelled_by) REFERENCES identity.memberships(tenant_id,user_id)
);
ALTER TABLE app.audit_report_distribution_cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_report_distribution_cancellations FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_report_distribution_cancellation_read ON app.audit_report_distribution_cancellations FOR SELECT USING(
 identity.has_site_access(tenant_id,site_id) AND (identity.can_write_site(tenant_id,site_id) OR recipient_id=identity.actor_id()));
CREATE POLICY audit_report_distribution_cancellation_create ON app.audit_report_distribution_cancellations FOR INSERT WITH CHECK(
 cancelled_by=identity.actor_id() AND identity.can_write_site(tenant_id,site_id)
 AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=audit_report_distribution_cancellations.tenant_id AND a.id=audit_report_distribution_cancellations.audit_id AND a.status='completed' AND a.report_snapshot IS NOT NULL)
 AND EXISTS(SELECT 1 FROM app.audit_report_distribution d WHERE d.tenant_id=audit_report_distribution_cancellations.tenant_id AND d.audit_id=audit_report_distribution_cancellations.audit_id AND d.recipient_id=audit_report_distribution_cancellations.recipient_id));
CREATE TRIGGER audit_report_distribution_cancellation_immutable BEFORE UPDATE OR DELETE ON app.audit_report_distribution_cancellations FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.audit_report_distribution_cancellations FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,audit_id,recipient_id,cancelled_by,reason,request_key) ON app.audit_report_distribution_cancellations TO sentinelle_app;

CREATE TABLE app.audit_report_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,audit_id uuid NOT NULL,recipient_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES identity.users(id),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),read_at timestamptz,
 UNIQUE(tenant_id,audit_id,recipient_id),
 FOREIGN KEY(tenant_id,audit_id,recipient_id) REFERENCES app.audit_report_distribution(tenant_id,audit_id,recipient_id),
 FOREIGN KEY(tenant_id,audit_id,site_id) REFERENCES app.audits(tenant_id,id,site_id)
);
CREATE INDEX audit_report_notifications_inbox_idx ON app.audit_report_notifications(tenant_id,recipient_id,created_at DESC,id DESC);
ALTER TABLE app.audit_report_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_report_notifications FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_report_notifications_read ON app.audit_report_notifications FOR SELECT USING(
 recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id)
 AND EXISTS(SELECT 1 FROM app.audits a WHERE a.tenant_id=audit_report_notifications.tenant_id AND a.id=audit_report_notifications.audit_id AND a.status='completed' AND a.report_snapshot IS NOT NULL)
 AND NOT EXISTS(SELECT 1 FROM app.audit_report_distribution_cancellations c WHERE c.tenant_id=audit_report_notifications.tenant_id AND c.audit_id=audit_report_notifications.audit_id AND c.recipient_id=audit_report_notifications.recipient_id));
CREATE POLICY audit_report_notifications_update ON app.audit_report_notifications FOR UPDATE USING(
 recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id)
 AND NOT EXISTS(SELECT 1 FROM app.audit_report_distribution_cancellations c WHERE c.tenant_id=audit_report_notifications.tenant_id AND c.audit_id=audit_report_notifications.audit_id AND c.recipient_id=audit_report_notifications.recipient_id))
 WITH CHECK(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE FUNCTION app.notify_audit_report_distribution() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.recipient_id<>NEW.assigned_by THEN INSERT INTO app.audit_report_notifications(tenant_id,site_id,audit_id,recipient_id,actor_id)
 VALUES(NEW.tenant_id,NEW.site_id,NEW.audit_id,NEW.recipient_id,NEW.assigned_by); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_report_distribution_notify AFTER INSERT ON app.audit_report_distribution FOR EACH ROW EXECUTE FUNCTION app.notify_audit_report_distribution();
CREATE TRIGGER audit_report_notification_receipt_guard BEFORE UPDATE OR DELETE ON app.audit_report_notifications FOR EACH ROW EXECUTE FUNCTION app.guard_notification_receipt();
REVOKE ALL ON app.audit_report_notifications FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.notify_audit_report_distribution() FROM PUBLIC;
GRANT SELECT,UPDATE(read_at) ON app.audit_report_notifications TO sentinelle_app;
