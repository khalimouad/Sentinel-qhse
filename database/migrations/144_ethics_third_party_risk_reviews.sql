-- Human, reasoned risk reassessments for third-party records.
CREATE TABLE app.ethics_risk_reviews(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,party_id uuid NOT NULL,
 revision integer NOT NULL CHECK(revision>0),previous_risk text NOT NULL CHECK(previous_risk IN('unassessed','low','medium','high')),
 new_risk text NOT NULL CHECK(new_risk IN('unassessed','low','medium','high')),
 rationale text NOT NULL CHECK(length(btrim(rationale)) BETWEEN 1 AND 4000),reviewer_id uuid NOT NULL,reviewed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,party_id,site_id) REFERENCES app.ethics_records(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,reviewer_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX ethics_risk_reviews_party_idx ON app.ethics_risk_reviews(tenant_id,party_id,reviewed_at DESC,id);
ALTER TABLE app.ethics_risk_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ethics_risk_reviews FORCE ROW LEVEL SECURITY;
CREATE POLICY ethics_risk_reviews_read ON app.ethics_risk_reviews FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY ethics_risk_reviews_insert ON app.ethics_risk_reviews FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND reviewer_id=identity.actor_id());
CREATE TRIGGER ethics_risk_reviews_immutable BEFORE UPDATE OR DELETE ON app.ethics_risk_reviews FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE FUNCTION app.guard_ethics_risk_review() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent_kind text;creator uuid;current_risk text;current_revision integer;
BEGIN
 SELECT kind,created_by,risk,revision INTO parent_kind,creator,current_risk,current_revision FROM app.ethics_records WHERE tenant_id=NEW.tenant_id AND site_id=NEW.site_id AND id=NEW.party_id;
 IF parent_kind IS DISTINCT FROM 'third_party' OR current_risk IS DISTINCT FROM NEW.previous_risk OR current_revision<>NEW.revision THEN RAISE EXCEPTION 'Risk review is stale or not linked to a third party' USING ERRCODE='40001'; END IF;
 IF creator=NEW.reviewer_id THEN RAISE EXCEPTION 'The third-party creator cannot review its risk' USING ERRCODE='23514'; END IF;
 IF EXISTS(SELECT 1 FROM app.action_effectiveness v JOIN app.actions a ON a.tenant_id=v.tenant_id AND a.id=v.action_id WHERE a.tenant_id=NEW.tenant_id AND a.ethics_record_id=NEW.party_id AND v.verifier_id=NEW.reviewer_id AND v.result='ineffective') THEN RAISE EXCEPTION 'The person who found an action ineffective cannot independently reassess the third-party risk' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ethics_risk_review_guard BEFORE INSERT ON app.ethics_risk_reviews FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_risk_review();
CREATE FUNCTION app.guard_ethics_record_risk_review() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.kind='third_party' AND NEW.risk IS DISTINCT FROM OLD.risk AND NOT EXISTS(SELECT 1 FROM app.ethics_risk_reviews r WHERE r.tenant_id=NEW.tenant_id AND r.site_id=NEW.site_id AND r.party_id=NEW.id AND r.revision=OLD.revision AND r.previous_risk=OLD.risk AND r.new_risk=NEW.risk AND r.reviewer_id=identity.actor_id()) THEN
  RAISE EXCEPTION 'Third-party risk changes require a reasoned risk review' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ethics_record_risk_review_guard BEFORE UPDATE OF risk ON app.ethics_records FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_record_risk_review();
REVOKE ALL ON app.ethics_risk_reviews FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_ethics_risk_review(),app.guard_ethics_record_risk_review() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,party_id,revision,previous_risk,new_risk,rationale,reviewer_id) ON app.ethics_risk_reviews TO sentinelle_app;
