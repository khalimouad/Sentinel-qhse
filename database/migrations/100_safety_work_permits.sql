CREATE TABLE app.safety_work_permits (
 id uuid PRIMARY KEY, tenant_id uuid NOT NULL, site_id uuid NOT NULL,
 permit_number text NOT NULL CHECK(length(btrim(permit_number)) BETWEEN 1 AND 100),
 work_type text NOT NULL CHECK(work_type IN ('hot_work','confined_space','electrical','work_at_height','excavation','other')),
 work_description text NOT NULL CHECK(length(btrim(work_description)) BETWEEN 1 AND 3000),
 location text NOT NULL CHECK(length(btrim(location)) BETWEEN 1 AND 500),
 contractor text NOT NULL CHECK(length(btrim(contractor)) BETWEEN 1 AND 300),
 supervisor_id uuid NOT NULL, worker_names text NOT NULL CHECK(length(btrim(worker_names)) BETWEEN 1 AND 2000),
 hazards text NOT NULL CHECK(length(btrim(hazards)) BETWEEN 1 AND 3000),
 controls text NOT NULL CHECK(length(btrim(controls)) BETWEEN 1 AND 3000),
 emergency_plan text NOT NULL CHECK(length(btrim(emergency_plan)) BETWEEN 1 AND 2000),
 valid_from timestamptz NOT NULL, valid_until timestamptz NOT NULL,
 status text NOT NULL CHECK(status IN ('draft','authorized','closed','void')),
 revision integer NOT NULL CHECK(revision>=1), supersedes_id uuid,
 decision_by uuid NOT NULL, decision_at timestamptz NOT NULL DEFAULT clock_timestamp(), decision_reason text NOT NULL DEFAULT '' CHECK(length(decision_reason)<=2000),
 created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id), UNIQUE(tenant_id,site_id,permit_number,revision),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,supervisor_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,decision_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_work_permits(tenant_id,id,site_id),
 CHECK(valid_until>valid_from), CHECK(supersedes_id IS NULL OR supersedes_id<>id),
 CHECK((revision=1 AND supersedes_id IS NULL) OR (revision>1 AND supersedes_id IS NOT NULL)),
 CHECK((status='draft' AND decision_reason='') OR status<>'draft')
);
CREATE UNIQUE INDEX safety_work_permit_one_revision_idx ON app.safety_work_permits(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_work_permit_site_status_idx ON app.safety_work_permits(tenant_id,site_id,status,valid_from DESC);
CREATE FUNCTION app.guard_safety_work_permit_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_work_permits%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.supervisor_id) OR NEW.created_by<>identity.actor_id() OR NEW.decision_by<>identity.actor_id() THEN RAISE EXCEPTION 'Safety work permit access denied' USING ERRCODE='42501'; END IF;
 IF NEW.supersedes_id IS NULL THEN
  IF NEW.status<>'draft' OR NEW.revision<>1 OR NEW.decision_by<>NEW.created_by OR NEW.decision_reason<>'' THEN RAISE EXCEPTION 'A new safety work permit must start as an unapproved draft' USING ERRCODE='23514'; END IF;
 ELSE
  SELECT * INTO prior FROM app.safety_work_permits WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR length(btrim(NEW.decision_reason))=0 OR prior.status IN ('closed','void') OR prior.permit_number<>NEW.permit_number OR NEW.revision<>prior.revision+1 OR NEW.status NOT IN ('authorized','closed','void') OR NEW.work_type<>prior.work_type OR NEW.work_description<>prior.work_description OR NEW.location<>prior.location OR NEW.contractor<>prior.contractor OR NEW.supervisor_id<>prior.supervisor_id OR NEW.worker_names<>prior.worker_names OR NEW.hazards<>prior.hazards OR NEW.controls<>prior.controls OR NEW.emergency_plan<>prior.emergency_plan OR NEW.valid_from<>prior.valid_from OR NEW.valid_until<>prior.valid_until THEN RAISE EXCEPTION 'Invalid safety permit revision' USING ERRCODE='23514'; END IF;
  IF NEW.status='authorized' AND (prior.status<>'draft' OR NEW.decision_by=prior.created_by OR NEW.valid_until<=statement_timestamp()) THEN RAISE EXCEPTION 'Permit authorization requires an independent approver and a non-expired validity window' USING ERRCODE='23514'; END IF;
  IF NEW.status='closed' AND prior.status<>'authorized' THEN RAISE EXCEPTION 'Only an authorized permit can be closed' USING ERRCODE='23514'; END IF;
  IF NEW.status='void' AND prior.status NOT IN ('draft','authorized') THEN RAISE EXCEPTION 'Only an open permit can be voided' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_work_permit_insert_guard BEFORE INSERT ON app.safety_work_permits FOR EACH ROW EXECUTE FUNCTION app.guard_safety_work_permit_insert();
CREATE FUNCTION app.protect_safety_work_permit_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'Safety work permit history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_work_permit_immutable BEFORE UPDATE OR DELETE ON app.safety_work_permits FOR EACH ROW EXECUTE FUNCTION app.protect_safety_work_permit_history();
ALTER TABLE app.safety_work_permits ENABLE ROW LEVEL SECURITY; ALTER TABLE app.safety_work_permits FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_work_permit_read ON app.safety_work_permits FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY safety_work_permit_insert ON app.safety_work_permits FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,supervisor_id) AND created_by=identity.actor_id());
REVOKE ALL ON app.safety_work_permits FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,permit_number,work_type,work_description,location,contractor,supervisor_id,worker_names,hazards,controls,emergency_plan,valid_from,valid_until,status,revision,supersedes_id,decision_by,decision_reason,created_by) ON app.safety_work_permits TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_work_permit_insert(),app.protect_safety_work_permit_history() FROM PUBLIC,sentinelle_app;
