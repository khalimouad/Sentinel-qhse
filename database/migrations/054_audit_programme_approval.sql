CREATE TABLE app.audit_programmes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,year integer NOT NULL CHECK(year BETWEEN 2000 AND 2100),
 revision integer NOT NULL CHECK(revision>0),draft_version integer NOT NULL DEFAULT 1 CHECK(draft_version>0),supersedes_id uuid,
 period_start date NOT NULL,period_end date NOT NULL CHECK(period_end>=period_start),objectives text NOT NULL CHECK(length(btrim(objectives)) BETWEEN 1 AND 4000),
 criteria text NOT NULL CHECK(length(btrim(criteria)) BETWEEN 1 AND 4000),resources text NOT NULL DEFAULT '' CHECK(length(resources)<=4000),
 budget_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK(budget_amount>=0),budget_currency text NOT NULL DEFAULT 'EUR' CHECK(budget_currency IN ('XOF','XAF','MAD','EUR','USD','GBP')),
 CHECK(budget_currency NOT IN ('XOF','XAF') OR budget_amount=trunc(budget_amount)),
 audit_ids uuid[] NOT NULL CHECK(cardinality(audit_ids) BETWEEN 1 AND 200),
 audit_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(audit_snapshot)='array' AND jsonb_array_length(audit_snapshot)<=200),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','approved','returned')),
 submitted_by uuid,submitted_at timestamptz,decided_by uuid,decided_at timestamptz,decision_note text NOT NULL DEFAULT '' CHECK(length(decision_note)<=4000),
 created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),UNIQUE(tenant_id,site_id,year,revision),UNIQUE(tenant_id,supersedes_id),
 FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
 FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.audit_programmes(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,submitted_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,decided_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_programmes_scope_idx ON app.audit_programmes(tenant_id,site_id,year,created_at DESC);
CREATE UNIQUE INDEX audit_programmes_one_root ON app.audit_programmes(tenant_id,site_id,year) WHERE supersedes_id IS NULL;
CREATE TABLE app.audit_programme_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,programme_id uuid NOT NULL,actor_id uuid NOT NULL,
 operation text NOT NULL CHECK(operation IN ('CREATE','SUBMIT','APPROVE','RETURN','REVISE')),occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),before_data jsonb,after_data jsonb NOT NULL,
 FOREIGN KEY(tenant_id,programme_id,site_id) REFERENCES app.audit_programmes(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_programme_events_parent_idx ON app.audit_programme_events(tenant_id,programme_id,occurred_at DESC,id);
ALTER TABLE app.audit_programmes ENABLE ROW LEVEL SECURITY;ALTER TABLE app.audit_programmes FORCE ROW LEVEL SECURITY;
ALTER TABLE app.audit_programme_events ENABLE ROW LEVEL SECURITY;ALTER TABLE app.audit_programme_events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_programmes_read ON app.audit_programmes FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY audit_programmes_create ON app.audit_programmes FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id());
CREATE POLICY audit_programmes_update ON app.audit_programmes FOR UPDATE USING(identity.can_write_site(tenant_id,site_id)) WITH CHECK(identity.can_write_site(tenant_id,site_id));
CREATE POLICY audit_programme_events_read ON app.audit_programme_events FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY audit_programme_events_create ON app.audit_programme_events FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());
CREATE FUNCTION app.guard_audit_programme() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE existing app.audit_programmes;allow_started boolean:=false;
BEGIN
 IF NEW.supersedes_id IS NOT NULL THEN
  SELECT * INTO existing FROM app.audit_programmes WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
  allow_started:=coalesce(existing.status IN ('approved','returned'),false);
 END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status<>'draft' OR NEW.draft_version<>1 OR NEW.created_by<>identity.actor_id()
   OR NEW.submitted_by IS NOT NULL OR NEW.submitted_at IS NOT NULL OR NEW.decided_by IS NOT NULL OR NEW.decided_at IS NOT NULL OR NEW.decision_note<>'' OR NEW.audit_snapshot<>'[]'::jsonb
   OR NEW.period_start<>make_date(NEW.year,1,1) OR NEW.period_end<>make_date(NEW.year,12,31)
   OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.created_by) THEN RAISE EXCEPTION 'Invalid initial audit programme' USING ERRCODE='23514'; END IF;
  IF NEW.supersedes_id IS NULL AND NEW.revision<>1 THEN RAISE EXCEPTION 'Initial programme revision must be one' USING ERRCODE='23514'; END IF;
  IF NEW.supersedes_id IS NOT NULL THEN
   SELECT * INTO existing FROM app.audit_programmes WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id FOR UPDATE;
   IF existing.id IS NULL OR existing.status NOT IN ('returned','approved') OR existing.year<>NEW.year OR NEW.revision<>existing.revision+1 THEN RAISE EXCEPTION 'Programme revision must follow a decided version' USING ERRCODE='23514'; END IF;
  END IF;
 ELSE
  IF OLD.status='draft' AND NEW.status='draft' THEN
   IF ROW(NEW.tenant_id,NEW.site_id,NEW.year,NEW.revision,NEW.supersedes_id,NEW.created_by,NEW.created_at,NEW.status,NEW.submitted_by,NEW.submitted_at,NEW.decided_by,NEW.decided_at,NEW.decision_note,NEW.audit_snapshot)
      IS DISTINCT FROM ROW(OLD.tenant_id,OLD.site_id,OLD.year,OLD.revision,OLD.supersedes_id,OLD.created_by,OLD.created_at,OLD.status,OLD.submitted_by,OLD.submitted_at,OLD.decided_by,OLD.decided_at,OLD.decision_note,OLD.audit_snapshot)
    OR NEW.draft_version<>OLD.draft_version+1 OR ROW(NEW.period_start,NEW.period_end,NEW.objectives,NEW.criteria,NEW.resources,NEW.budget_amount,NEW.budget_currency,NEW.audit_ids)
      IS NOT DISTINCT FROM ROW(OLD.period_start,OLD.period_end,OLD.objectives,OLD.criteria,OLD.resources,OLD.budget_amount,OLD.budget_currency,OLD.audit_ids)
    THEN RAISE EXCEPTION 'Invalid or unchanged draft edit' USING ERRCODE='23514'; END IF;
  ELSE
   IF ROW(NEW.tenant_id,NEW.site_id,NEW.year,NEW.revision,NEW.draft_version,NEW.supersedes_id,NEW.period_start,NEW.period_end,NEW.objectives,NEW.criteria,NEW.resources,NEW.budget_amount,NEW.budget_currency,NEW.audit_ids,NEW.created_by,NEW.created_at)
    IS DISTINCT FROM ROW(OLD.tenant_id,OLD.site_id,OLD.year,OLD.revision,OLD.draft_version,OLD.supersedes_id,OLD.period_start,OLD.period_end,OLD.objectives,OLD.criteria,OLD.resources,OLD.budget_amount,OLD.budget_currency,OLD.audit_ids,OLD.created_by,OLD.created_at)
    THEN RAISE EXCEPTION 'Programme versions are immutable after submission' USING ERRCODE='42501'; END IF;
   IF OLD.status NOT IN ('draft','submitted') THEN RAISE EXCEPTION 'A decided programme version is frozen' USING ERRCODE='23514'; END IF;
  END IF;
  IF OLD.status='draft' AND NEW.status='submitted' THEN
   SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'standard',a.standard,'startsOn',a.starts_on,'endsOn',a.ends_on,'leadId',a.lead_id,'auditeeId',a.auditee_id,'status',a.status) ORDER BY a.starts_on,a.id),'[]'::jsonb)
    INTO NEW.audit_snapshot FROM app.audits a WHERE a.tenant_id=NEW.tenant_id AND a.site_id=NEW.site_id AND a.id=ANY(NEW.audit_ids)
     AND (a.status='planned' OR (allow_started AND a.status IN ('in_progress','completed'))) AND a.starts_on>=NEW.period_start AND a.ends_on<=NEW.period_end;
   IF jsonb_array_length(NEW.audit_snapshot)<>cardinality(NEW.audit_ids) THEN RAISE EXCEPTION 'All programme audits must still be planned and in period at submission' USING ERRCODE='23514'; END IF;
   IF NEW.submitted_by IS NULL OR NEW.submitted_by<>identity.actor_id() OR NEW.decided_by IS NOT NULL OR NEW.submitted_at IS NULL OR NEW.submitted_at<OLD.created_at
    OR NEW.decision_note IS DISTINCT FROM OLD.decision_note OR NEW.decided_at IS DISTINCT FROM OLD.decided_at
    OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.submitted_by) THEN RAISE EXCEPTION 'Invalid programme submission' USING ERRCODE='23514'; END IF;
  ELSIF OLD.status='draft' AND NEW.status='draft' THEN
   NULL;
  ELSIF OLD.status='submitted' AND NEW.status IN ('approved','returned') THEN
   IF NEW.decided_by IS NULL OR NEW.decided_by<>identity.actor_id() OR NEW.decided_by IN (OLD.submitted_by,OLD.created_by) OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
    OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at OR NEW.audit_snapshot IS DISTINCT FROM OLD.audit_snapshot OR NEW.decided_at IS NULL OR NEW.decided_at<OLD.submitted_at
    OR length(btrim(NEW.decision_note))=0 OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.decided_by) THEN RAISE EXCEPTION 'Programme decision requires a distinct reviewer and reason' USING ERRCODE='23514'; END IF;
  ELSE RAISE EXCEPTION 'Invalid programme workflow transition' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.period_start<>make_date(NEW.year,1,1) OR NEW.period_end<>make_date(NEW.year,12,31) THEN RAISE EXCEPTION 'Programme period must cover the full calendar year' USING ERRCODE='23514'; END IF;
 IF cardinality(NEW.audit_ids)<>cardinality(ARRAY(SELECT DISTINCT u.audit_id FROM unnest(NEW.audit_ids) AS u(audit_id))) THEN RAISE EXCEPTION 'Duplicate audit in programme' USING ERRCODE='23514'; END IF;
 IF cardinality(NEW.audit_ids)>0 AND EXISTS(
  SELECT 1 FROM unnest(NEW.audit_ids) x(id) LEFT JOIN app.audits a ON a.tenant_id=NEW.tenant_id AND a.id=x.id AND a.site_id=NEW.site_id
   WHERE a.id IS NULL OR (a.status<>'planned' AND NOT (allow_started AND a.status IN ('in_progress','completed'))) OR a.starts_on<NEW.period_start OR a.ends_on>NEW.period_end
   OR EXTRACT(YEAR FROM a.starts_on)::int<>NEW.year OR EXTRACT(YEAR FROM a.ends_on)::int<>NEW.year
 ) THEN RAISE EXCEPTION 'Programme audits must match site and annual period' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_programme_guard BEFORE INSERT OR UPDATE ON app.audit_programmes FOR EACH ROW EXECUTE FUNCTION app.guard_audit_programme();
CREATE FUNCTION app.guard_audit_programme_event() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE programme app.audit_programmes;
BEGIN
 SELECT * INTO programme FROM app.audit_programmes WHERE tenant_id=NEW.tenant_id AND id=NEW.programme_id;
 IF programme.id IS NULL OR NEW.actor_id<>identity.actor_id() OR NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) THEN RAISE EXCEPTION 'Invalid audit programme event' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_programme_event_guard BEFORE INSERT ON app.audit_programme_events FOR EACH ROW EXECUTE FUNCTION app.guard_audit_programme_event();
CREATE FUNCTION app.record_audit_programme() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO app.audit_programme_events(tenant_id,site_id,programme_id,actor_id,operation,before_data,after_data)
 VALUES(NEW.tenant_id,NEW.site_id,NEW.id,identity.actor_id(),CASE WHEN TG_OP='INSERT' AND NEW.revision=1 THEN 'CREATE' WHEN TG_OP='INSERT' THEN 'REVISE' WHEN NEW.status='submitted' THEN 'SUBMIT' WHEN NEW.status='approved' THEN 'APPROVE' WHEN NEW.status='returned' THEN 'RETURN' ELSE 'REVISE' END,CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) END,to_jsonb(NEW));
 RETURN NEW;
END $$;
CREATE TRIGGER audit_programme_history AFTER INSERT OR UPDATE ON app.audit_programmes FOR EACH ROW EXECUTE FUNCTION app.record_audit_programme();
CREATE TRIGGER audit_programme_immutable BEFORE UPDATE OR DELETE ON app.audit_programme_events FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.audit_programmes,app.audit_programme_events FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_audit_programme(),app.guard_audit_programme_event(),app.record_audit_programme() FROM PUBLIC;
GRANT SELECT,INSERT(id,tenant_id,site_id,year,revision,draft_version,supersedes_id,period_start,period_end,objectives,criteria,resources,budget_amount,budget_currency,audit_ids,audit_snapshot,status,submitted_by,submitted_at,decided_by,decided_at,decision_note,created_by) ON app.audit_programmes TO sentinelle_app;
GRANT UPDATE(period_start,period_end,objectives,criteria,resources,budget_amount,budget_currency,audit_ids,draft_version,status,submitted_by,submitted_at,audit_snapshot,decided_by,decided_at,decision_note) ON app.audit_programmes TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,programme_id,actor_id,operation,before_data,after_data) ON app.audit_programme_events TO sentinelle_app;
