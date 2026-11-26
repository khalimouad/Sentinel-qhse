CREATE TABLE app.context_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,
 meeting_on date NOT NULL,period_start date NOT NULL,period_end date NOT NULL,
 participant_ids uuid[] NOT NULL CHECK(cardinality(participant_ids) BETWEEN 1 AND 30),
 agenda text NOT NULL CHECK(length(btrim(agenda)) BETWEEN 1 AND 4000),
 summary text NOT NULL CHECK(length(btrim(summary)) BETWEEN 1 AND 6000),
 decisions text NOT NULL CHECK(length(btrim(decisions)) BETWEEN 1 AND 6000),
 input_snapshot jsonb NOT NULL CHECK(jsonb_typeof(input_snapshot)='object'),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>0),supersedes_id uuid,
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.context_reviews(tenant_id,id,site_id),
 CHECK(period_start<=period_end),
 CHECK((supersedes_id IS NULL AND revision=1) OR (supersedes_id IS NOT NULL AND revision>1))
);
CREATE INDEX context_reviews_site_idx ON app.context_reviews(tenant_id,site_id,meeting_on DESC,id DESC);
CREATE UNIQUE INDEX context_reviews_one_successor ON app.context_reviews(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
ALTER TABLE app.context_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.context_reviews FORCE ROW LEVEL SECURITY;
CREATE POLICY context_reviews_read ON app.context_reviews FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY context_reviews_insert ON app.context_reviews FOR INSERT WITH CHECK(
 identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id()
 AND (SELECT count(*)=cardinality(participant_ids) AND bool_and(identity.can_assign_site(tenant_id,site_id,x.user_id)) FROM unnest(participant_ids) AS x(user_id))
);
CREATE FUNCTION app.guard_context_review_revision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE previous_revision integer;
BEGIN
 IF NEW.supersedes_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(NEW.tenant_id::text||':'||NEW.supersedes_id::text,0));
 SELECT revision INTO previous_revision FROM app.context_reviews WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
 IF NOT FOUND OR previous_revision<>NEW.revision-1 THEN RAISE EXCEPTION 'Context review revision is stale' USING ERRCODE='23514'; END IF;
 IF EXISTS(SELECT 1 FROM app.context_reviews WHERE tenant_id=NEW.tenant_id AND supersedes_id=NEW.supersedes_id) THEN RAISE EXCEPTION 'Context review revision already exists' USING ERRCODE='23505'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER context_review_revision_guard BEFORE INSERT ON app.context_reviews FOR EACH ROW EXECUTE FUNCTION app.guard_context_review_revision();
CREATE TRIGGER context_review_immutable BEFORE UPDATE OR DELETE ON app.context_reviews FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.context_reviews FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,meeting_on,period_start,period_end,participant_ids,agenda,summary,decisions,input_snapshot,revision,supersedes_id,created_by) ON app.context_reviews TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_context_review_revision() FROM PUBLIC;
