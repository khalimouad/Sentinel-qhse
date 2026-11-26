CREATE TABLE app.safety_ppe_records(
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,assignment_id uuid NOT NULL,ppe_tag text NOT NULL CHECK(length(btrim(ppe_tag)) BETWEEN 1 AND 120),
 ppe_type text NOT NULL CHECK(length(btrim(ppe_type)) BETWEEN 1 AND 200),manufacturer text NOT NULL DEFAULT '' CHECK(length(manufacturer)<=200),model text NOT NULL DEFAULT '' CHECK(length(model)<=200),
 standard_reference text NOT NULL CHECK(length(btrim(standard_reference)) BETWEEN 1 AND 500),holder_id uuid NOT NULL,issued_on date NOT NULL,inspection_due_on date,
 status text NOT NULL CHECK(status IN('assigned','returned','withdrawn')),event_kind text NOT NULL CHECK(event_kind IN('issued','inspection','returned','withdrawn')),
 inspection_result text NOT NULL CHECK(inspection_result IN('conform','nonconform','not_applicable')),event_on date NOT NULL,evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
 revision integer NOT NULL CHECK(revision>=1),supersedes_id uuid,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),event_by uuid NOT NULL,event_reason text NOT NULL CHECK(length(btrim(event_reason)) BETWEEN 1 AND 2000),
 UNIQUE(tenant_id,id,site_id),UNIQUE(tenant_id,assignment_id,revision),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,holder_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,event_by) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_ppe_records(tenant_id,id,site_id),
 CHECK((revision=1 AND supersedes_id IS NULL AND event_kind='issued' AND status='assigned') OR (revision>1 AND supersedes_id IS NOT NULL AND event_kind<>'issued')),
 CHECK((event_kind='inspection' AND inspection_result IN('conform','nonconform') AND status IN('assigned','withdrawn')) OR (event_kind='issued' AND inspection_result='not_applicable') OR (event_kind IN('returned','withdrawn') AND inspection_result='not_applicable')),
 CHECK(inspection_due_on IS NULL OR inspection_due_on>=event_on),
 CHECK((event_kind='returned' AND status='returned') OR (event_kind='withdrawn' AND status='withdrawn') OR (event_kind IN('issued','inspection') AND status IN('assigned','withdrawn')))
);
CREATE INDEX safety_ppe_site_holder_idx ON app.safety_ppe_records(tenant_id,site_id,holder_id,created_at DESC);
CREATE INDEX safety_ppe_chain_idx ON app.safety_ppe_records(tenant_id,assignment_id,revision DESC);
CREATE UNIQUE INDEX safety_ppe_one_successor_idx ON app.safety_ppe_records(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE FUNCTION app.guard_safety_ppe_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_ppe_records%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.holder_id) OR NEW.created_by<>identity.actor_id() OR NEW.event_by<>identity.actor_id() THEN RAISE EXCEPTION 'PPE register access denied' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':'||NEW.site_id::text||':'||NEW.ppe_tag,0));
 IF NEW.supersedes_id IS NULL THEN
  IF EXISTS(SELECT 1 FROM app.safety_ppe_records x WHERE x.tenant_id=NEW.tenant_id AND x.site_id=NEW.site_id AND x.ppe_tag=NEW.ppe_tag AND x.status='assigned' AND NOT EXISTS(SELECT 1 FROM app.safety_ppe_records n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)) THEN RAISE EXCEPTION 'PPE already assigned' USING ERRCODE='23505'; END IF;
 ELSE
  SELECT * INTO prior FROM app.safety_ppe_records WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
  IF NOT FOUND OR prior.assignment_id<>NEW.assignment_id OR NEW.revision<>prior.revision+1 OR NEW.ppe_tag<>prior.ppe_tag OR NEW.ppe_type<>prior.ppe_type OR NEW.manufacturer<>prior.manufacturer OR NEW.model<>prior.model OR NEW.standard_reference<>prior.standard_reference OR NEW.holder_id<>prior.holder_id OR NEW.issued_on<>prior.issued_on OR prior.status<>'assigned' THEN RAISE EXCEPTION 'Invalid PPE record revision' USING ERRCODE='23514'; END IF;
  IF NEW.event_kind='inspection' AND NEW.event_on<prior.issued_on THEN RAISE EXCEPTION 'Invalid PPE inspection date' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER safety_ppe_insert_guard BEFORE INSERT ON app.safety_ppe_records FOR EACH ROW EXECUTE FUNCTION app.guard_safety_ppe_insert();
CREATE FUNCTION app.protect_safety_ppe_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RAISE EXCEPTION 'PPE history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_ppe_immutable BEFORE UPDATE OR DELETE ON app.safety_ppe_records FOR EACH ROW EXECUTE FUNCTION app.protect_safety_ppe_history();
ALTER TABLE app.safety_ppe_records ENABLE ROW LEVEL SECURITY;ALTER TABLE app.safety_ppe_records FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_ppe_read ON app.safety_ppe_records FOR SELECT USING(identity.has_site_access(tenant_id,site_id) AND (holder_id=identity.actor_id() OR identity.can_write_site(tenant_id,site_id)));
CREATE POLICY safety_ppe_insert ON app.safety_ppe_records FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,holder_id) AND created_by=identity.actor_id() AND event_by=identity.actor_id());
REVOKE ALL ON app.safety_ppe_records FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,assignment_id,ppe_tag,ppe_type,manufacturer,model,standard_reference,holder_id,issued_on,inspection_due_on,status,event_kind,inspection_result,event_on,evidence_reference,revision,supersedes_id,created_by,event_by,event_reason) ON app.safety_ppe_records TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_ppe_insert(),app.protect_safety_ppe_history() FROM PUBLIC,sentinelle_app;
