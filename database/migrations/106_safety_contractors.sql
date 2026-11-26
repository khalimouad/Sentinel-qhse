CREATE TABLE app.safety_contractors(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,contractor_code text NOT NULL CHECK(length(btrim(contractor_code)) BETWEEN 1 AND 100),company_name text NOT NULL CHECK(length(btrim(company_name)) BETWEEN 1 AND 300),registration_reference text NOT NULL DEFAULT '' CHECK(length(registration_reference)<=200),service_scope text NOT NULL CHECK(length(btrim(service_scope)) BETWEEN 1 AND 2000),risk_level text NOT NULL CHECK(risk_level IN('low','medium','high')),
 insurance_provider text NOT NULL CHECK(length(btrim(insurance_provider)) BETWEEN 1 AND 300),insurance_reference text NOT NULL CHECK(length(btrim(insurance_reference)) BETWEEN 1 AND 300),insurance_valid_until date NOT NULL,safety_qualification text NOT NULL CHECK(length(btrim(safety_qualification)) BETWEEN 1 AND 2000),
 evidence_document_id uuid NOT NULL,evidence_version_id uuid NOT NULL,owner_id uuid NOT NULL,review_on date NOT NULL,status text NOT NULL CHECK(status IN('pending','approved','conditional','suspended')),
 revision integer NOT NULL CHECK(revision>=1),supersedes_id uuid,decision_reason text NOT NULL DEFAULT '',created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,evidence_document_id,site_id) REFERENCES app.documents(tenant_id,id,site_id),FOREIGN KEY(tenant_id,evidence_version_id,site_id) REFERENCES app.document_versions(tenant_id,id,site_id),FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_contractors(tenant_id,id,site_id),
 CHECK(review_on<=insurance_valid_until),CHECK((revision=1 AND supersedes_id IS NULL) OR (revision>1 AND supersedes_id IS NOT NULL))
);
CREATE UNIQUE INDEX safety_contractor_successor_idx ON app.safety_contractors(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_contractor_review_idx ON app.safety_contractors(tenant_id,site_id,review_on,status);
CREATE FUNCTION app.guard_safety_contractor_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_contractors%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id) OR NEW.created_by<>identity.actor_id() THEN RAISE EXCEPTION 'Contractor safety register access denied' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=NEW.tenant_id AND v.site_id=NEW.site_id AND v.document_id=NEW.evidence_document_id AND v.id=NEW.evidence_version_id AND v.status IN('published','archived')) THEN RAISE EXCEPTION 'Contractor evidence must reference a published document on this site' USING ERRCODE='23514'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':'||NEW.site_id::text||':'||NEW.contractor_code,0));
 IF NEW.supersedes_id IS NULL THEN
  IF NEW.status<>'pending' THEN RAISE EXCEPTION 'New contractor registration must await an independent review' USING ERRCODE='23514'; END IF;
  IF EXISTS(SELECT 1 FROM app.safety_contractors x WHERE x.tenant_id=NEW.tenant_id AND x.site_id=NEW.site_id AND x.contractor_code=NEW.contractor_code AND NOT EXISTS(SELECT 1 FROM app.safety_contractors n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)) THEN RAISE EXCEPTION 'Contractor already exists; create a revision' USING ERRCODE='23505'; END IF;
 ELSE
  SELECT * INTO prior FROM app.safety_contractors WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM app.safety_contractors n WHERE n.tenant_id=NEW.tenant_id AND n.supersedes_id=prior.id) OR NEW.revision<>prior.revision+1 OR NEW.contractor_code<>prior.contractor_code THEN RAISE EXCEPTION 'Invalid contractor revision chain' USING ERRCODE='23514'; END IF;
  IF NEW.status<>'pending' AND (prior.status<>'pending' OR NEW.created_by=prior.created_by OR length(btrim(NEW.decision_reason))=0 OR NEW.company_name IS DISTINCT FROM prior.company_name OR NEW.registration_reference IS DISTINCT FROM prior.registration_reference OR NEW.service_scope IS DISTINCT FROM prior.service_scope OR NEW.risk_level IS DISTINCT FROM prior.risk_level OR NEW.insurance_provider IS DISTINCT FROM prior.insurance_provider OR NEW.insurance_reference IS DISTINCT FROM prior.insurance_reference OR NEW.insurance_valid_until IS DISTINCT FROM prior.insurance_valid_until OR NEW.safety_qualification IS DISTINCT FROM prior.safety_qualification OR NEW.evidence_document_id IS DISTINCT FROM prior.evidence_document_id OR NEW.evidence_version_id IS DISTINCT FROM prior.evidence_version_id OR NEW.owner_id IS DISTINCT FROM prior.owner_id OR NEW.review_on IS DISTINCT FROM prior.review_on) THEN RAISE EXCEPTION 'Contractor decision requires a separate reviewer, rationale and unchanged submitted dossier' USING ERRCODE='23514'; END IF;
  IF NEW.status='approved' AND NEW.insurance_valid_until<(statement_timestamp() AT TIME ZONE 'UTC')::date THEN RAISE EXCEPTION 'Expired insurance cannot be approved' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_contractor_insert_guard BEFORE INSERT ON app.safety_contractors FOR EACH ROW EXECUTE FUNCTION app.guard_safety_contractor_insert();
CREATE FUNCTION app.protect_safety_contractor_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Contractor safety history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_contractor_immutable BEFORE UPDATE OR DELETE ON app.safety_contractors FOR EACH ROW EXECUTE FUNCTION app.protect_safety_contractor_history();
ALTER TABLE app.safety_contractors ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_contractors FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_contractor_read ON app.safety_contractors FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY safety_contractor_insert ON app.safety_contractors FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,owner_id) AND created_by=identity.actor_id());
REVOKE ALL ON app.safety_contractors FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,contractor_code,company_name,registration_reference,service_scope,risk_level,insurance_provider,insurance_reference,insurance_valid_until,safety_qualification,evidence_document_id,evidence_version_id,owner_id,review_on,status,revision,supersedes_id,decision_reason,created_by) ON app.safety_contractors TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_contractor_insert(),app.protect_safety_contractor_history() FROM PUBLIC,sentinelle_app;

ALTER TABLE app.safety_visits ADD COLUMN contractor_id uuid;
ALTER TABLE app.safety_visits ADD CONSTRAINT safety_visits_contractor_fk FOREIGN KEY(tenant_id,contractor_id,site_id) REFERENCES app.safety_contractors(tenant_id,id,site_id);
GRANT INSERT(contractor_id) ON app.safety_visits TO sentinelle_app;
CREATE FUNCTION app.guard_safety_visit_contractor() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior_contractor uuid;
BEGIN
 IF NEW.supersedes_id IS NULL THEN
  IF NEW.contractor_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.safety_contractors c WHERE c.tenant_id=NEW.tenant_id AND c.site_id=NEW.site_id AND c.id=NEW.contractor_id AND c.company_name=NEW.company_name AND c.status IN('approved','conditional') AND c.insurance_valid_until>=(NEW.planned_until AT TIME ZONE 'UTC')::date AND NOT EXISTS(SELECT 1 FROM app.safety_contractors n WHERE n.tenant_id=c.tenant_id AND n.supersedes_id=c.id)) THEN RAISE EXCEPTION 'Visit company must be a current approved contractor with valid insurance' USING ERRCODE='23514'; END IF;
 ELSE
  SELECT contractor_id INTO prior_contractor FROM app.safety_visits WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
  IF prior_contractor IS DISTINCT FROM NEW.contractor_id THEN RAISE EXCEPTION 'Visit contractor reference is immutable' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_visit_contractor_guard BEFORE INSERT ON app.safety_visits FOR EACH ROW EXECUTE FUNCTION app.guard_safety_visit_contractor();
REVOKE ALL ON FUNCTION app.guard_safety_visit_contractor() FROM PUBLIC,sentinelle_app;
