CREATE TABLE app.record_comment_mentions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,comment_id uuid NOT NULL,
 recipient_id uuid NOT NULL,actor_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),read_at timestamptz,
 UNIQUE(tenant_id,comment_id,recipient_id),
 FOREIGN KEY(tenant_id,comment_id,site_id) REFERENCES app.record_comments(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,recipient_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK(recipient_id<>actor_id)
);
CREATE INDEX record_comment_mentions_inbox_idx ON app.record_comment_mentions(tenant_id,recipient_id,created_at DESC,id DESC);
ALTER TABLE app.record_comment_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.record_comment_mentions FORCE ROW LEVEL SECURITY;
CREATE POLICY record_comment_mentions_read ON app.record_comment_mentions FOR SELECT USING(
 identity.has_site_access(tenant_id,site_id) AND EXISTS(
  SELECT 1 FROM app.record_comments c WHERE c.tenant_id=record_comment_mentions.tenant_id AND c.site_id=record_comment_mentions.site_id AND c.id=record_comment_mentions.comment_id AND app.record_comment_parent_exists(c.tenant_id,c.site_id,c.target_type,c.target_id)));
CREATE POLICY record_comment_mentions_create ON app.record_comment_mentions FOR INSERT WITH CHECK(
 actor_id=identity.actor_id() AND recipient_id<>identity.actor_id() AND identity.can_review_site(tenant_id,site_id,recipient_id) AND EXISTS(
  SELECT 1 FROM app.record_comments c WHERE c.tenant_id=record_comment_mentions.tenant_id AND c.site_id=record_comment_mentions.site_id AND c.id=record_comment_mentions.comment_id AND c.author_id=identity.actor_id() AND app.record_comment_parent_exists(c.tenant_id,c.site_id,c.target_type,c.target_id)));
CREATE POLICY record_comment_mentions_update ON app.record_comment_mentions FOR UPDATE USING(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id)) WITH CHECK(recipient_id=identity.actor_id() AND identity.has_site_access(tenant_id,site_id));
CREATE FUNCTION app.guard_record_comment_mention() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Comment mentions cannot be deleted' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' THEN IF NEW.id<>OLD.id OR NEW.tenant_id<>OLD.tenant_id OR NEW.site_id<>OLD.site_id OR NEW.comment_id<>OLD.comment_id OR NEW.recipient_id<>OLD.recipient_id OR NEW.actor_id<>OLD.actor_id OR NEW.created_at<>OLD.created_at OR OLD.read_at IS NOT NULL OR NEW.read_at IS NULL THEN RAISE EXCEPTION 'Only an unread mention may be acknowledged' USING ERRCODE='23514'; END IF; NEW.read_at:=clock_timestamp();
 ELSE IF NEW.actor_id<>identity.actor_id() OR NEW.read_at IS NOT NULL THEN RAISE EXCEPTION 'Invalid comment mention' USING ERRCODE='42501'; END IF; END IF; RETURN NEW; END $$;
CREATE TRIGGER record_comment_mention_guard BEFORE INSERT OR UPDATE OR DELETE ON app.record_comment_mentions FOR EACH ROW EXECUTE FUNCTION app.guard_record_comment_mention();
REVOKE ALL ON app.record_comment_mentions FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_record_comment_mention() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,comment_id,recipient_id,actor_id),UPDATE(read_at) ON app.record_comment_mentions TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.record_comment_parent_exists(uuid,uuid,text,uuid),identity.can_review_site(uuid,uuid,uuid) TO sentinelle_app;
