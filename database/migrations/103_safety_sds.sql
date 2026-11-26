CREATE TABLE app.safety_sds_records(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,product_code text NOT NULL CHECK(length(btrim(product_code)) BETWEEN 1 AND 100),product_name text NOT NULL CHECK(length(btrim(product_name)) BETWEEN 1 AND 300),supplier text NOT NULL CHECK(length(btrim(supplier)) BETWEEN 1 AND 300),
 storage_location text NOT NULL CHECK(length(btrim(storage_location)) BETWEEN 1 AND 500),hazard_summary text NOT NULL CHECK(length(btrim(hazard_summary)) BETWEEN 1 AND 3000),sds_revision text NOT NULL CHECK(length(btrim(sds_revision)) BETWEEN 1 AND 100),
 document_id uuid NOT NULL,document_version_id uuid NOT NULL,issued_on date NOT NULL,review_due_on date NOT NULL,owner_id uuid NOT NULL,evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
 revision integer NOT NULL CHECK(revision>=1),supersedes_id uuid,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,document_id,site_id) REFERENCES app.documents(tenant_id,id,site_id),FOREIGN KEY(tenant_id,document_version_id,site_id) REFERENCES app.document_versions(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_sds_records(tenant_id,id,site_id),
 CHECK(review_due_on>=issued_on),CHECK((revision=1 AND supersedes_id IS NULL) OR (revision>1 AND supersedes_id IS NOT NULL))
);
CREATE UNIQUE INDEX safety_sds_successor_idx ON app.safety_sds_records(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_sds_review_idx ON app.safety_sds_records(tenant_id,site_id,review_due_on);
CREATE FUNCTION app.guard_safety_sds_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_sds_records%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id) OR NEW.created_by<>identity.actor_id() THEN RAISE EXCEPTION 'Safety data sheet register access denied' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=NEW.tenant_id AND v.site_id=NEW.site_id AND v.document_id=NEW.document_id AND v.id=NEW.document_version_id AND v.status IN('published','archived')) THEN RAISE EXCEPTION 'SDS must reference a published document version on the same site' USING ERRCODE='23514'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':'||NEW.site_id::text||':'||NEW.product_code,0));
 IF NEW.supersedes_id IS NULL AND EXISTS(SELECT 1 FROM app.safety_sds_records x WHERE x.tenant_id=NEW.tenant_id AND x.site_id=NEW.site_id AND x.product_code=NEW.product_code AND NOT EXISTS(SELECT 1 FROM app.safety_sds_records n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)) THEN RAISE EXCEPTION 'SDS product already registered; create a revision' USING ERRCODE='23505'; END IF;
 IF NEW.supersedes_id IS NOT NULL THEN SELECT * INTO prior FROM app.safety_sds_records WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM app.safety_sds_records n WHERE n.tenant_id=NEW.tenant_id AND n.supersedes_id=prior.id) OR NEW.revision<>prior.revision+1 OR NEW.product_code<>prior.product_code OR NEW.issued_on<prior.issued_on THEN RAISE EXCEPTION 'Invalid SDS revision chain' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_sds_insert_guard BEFORE INSERT ON app.safety_sds_records FOR EACH ROW EXECUTE FUNCTION app.guard_safety_sds_insert();
CREATE FUNCTION app.protect_safety_sds_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'SDS register history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_sds_immutable BEFORE UPDATE OR DELETE ON app.safety_sds_records FOR EACH ROW EXECUTE FUNCTION app.protect_safety_sds_history();
ALTER TABLE app.safety_sds_records ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_sds_records FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_sds_read ON app.safety_sds_records FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY safety_sds_insert ON app.safety_sds_records FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,owner_id) AND created_by=identity.actor_id());
REVOKE ALL ON app.safety_sds_records FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,product_code,product_name,supplier,storage_location,hazard_summary,sds_revision,document_id,document_version_id,issued_on,review_due_on,owner_id,evidence_reference,revision,supersedes_id,created_by) ON app.safety_sds_records TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_sds_insert(),app.protect_safety_sds_history() FROM PUBLIC,sentinelle_app;
