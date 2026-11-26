CREATE TABLE app.safety_hours_worked (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  month_on date NOT NULL CHECK(month_on=date_trunc('month',month_on)::date),
  hours_worked numeric(14,2) NOT NULL CHECK(hours_worked>0),
  method_reference text NOT NULL CHECK(length(btrim(method_reference)) BETWEEN 1 AND 2000),
  evidence_reference text NOT NULL CHECK(length(btrim(evidence_reference)) BETWEEN 1 AND 2000),
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.safety_hours_worked(tenant_id,id,site_id),
  CHECK(supersedes_id IS NULL OR supersedes_id<>id)
);
CREATE UNIQUE INDEX safety_hours_root_month_idx ON app.safety_hours_worked(tenant_id,site_id,month_on) WHERE supersedes_id IS NULL;
CREATE UNIQUE INDEX safety_hours_one_revision_idx ON app.safety_hours_worked(tenant_id,site_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX safety_hours_period_idx ON app.safety_hours_worked(tenant_id,site_id,month_on);
CREATE FUNCTION app.guard_safety_hours_insert() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.safety_hours_worked%ROWTYPE;
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.created_by<>identity.actor_id() THEN RAISE EXCEPTION 'Safety hours site access denied' USING ERRCODE='42501'; END IF;
  IF NEW.supersedes_id IS NOT NULL THEN
    SELECT * INTO prior FROM app.safety_hours_worked WHERE tenant_id=NEW.tenant_id AND id=NEW.supersedes_id AND site_id=NEW.site_id;
    IF NOT FOUND OR prior.month_on<>NEW.month_on OR EXISTS(SELECT 1 FROM app.safety_hours_worked n WHERE n.tenant_id=prior.tenant_id AND n.supersedes_id=prior.id) THEN
      RAISE EXCEPTION 'Safety hours revision chain is invalid' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER safety_hours_insert_guard BEFORE INSERT ON app.safety_hours_worked FOR EACH ROW EXECUTE FUNCTION app.guard_safety_hours_insert();
CREATE FUNCTION app.protect_safety_hours_history() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Safety hours history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER safety_hours_immutable BEFORE UPDATE OR DELETE ON app.safety_hours_worked FOR EACH ROW EXECUTE FUNCTION app.protect_safety_hours_history();
ALTER TABLE app.safety_hours_worked ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.safety_hours_worked FORCE ROW LEVEL SECURITY;
CREATE POLICY safety_hours_read ON app.safety_hours_worked FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY safety_hours_insert ON app.safety_hours_worked FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id());
REVOKE ALL ON app.safety_hours_worked FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,month_on,hours_worked,method_reference,evidence_reference,supersedes_id,created_by) ON app.safety_hours_worked TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_safety_hours_insert(),app.protect_safety_hours_history() FROM PUBLIC,sentinelle_app;
