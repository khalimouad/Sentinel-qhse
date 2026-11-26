CREATE TABLE app.food_safety_team_members (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  member_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('team_lead','team_member','technical_expert','alternate')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  expertise text NOT NULL DEFAULT '' CHECK (length(expertise) <= 2000),
  responsibilities text NOT NULL CHECK (length(btrim(responsibilities)) BETWEEN 1 AND 2000),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  change_reason text NOT NULL DEFAULT '' CHECK (length(change_reason) <= 2000),
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id,id,site_id),
  UNIQUE (tenant_id,site_id,member_id),
  FOREIGN KEY (tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY (tenant_id,member_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,updated_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE UNIQUE INDEX food_safety_team_one_active_lead_idx
  ON app.food_safety_team_members(tenant_id,site_id) WHERE role='team_lead' AND status='active';
CREATE INDEX food_safety_team_site_idx ON app.food_safety_team_members(tenant_id,site_id,status,role,created_at);

CREATE TABLE app.food_safety_team_events (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  team_member_id uuid NOT NULL,
  actor_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('INSERT','UPDATE')),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  before_data jsonb,
  after_data jsonb NOT NULL,
  FOREIGN KEY (tenant_id,team_member_id,site_id) REFERENCES app.food_safety_team_members(tenant_id,id,site_id),
  FOREIGN KEY (tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX food_safety_team_events_history_idx ON app.food_safety_team_events(tenant_id,team_member_id,occurred_at DESC,id);

CREATE FUNCTION app.guard_food_safety_team_member() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) THEN
    RAISE EXCEPTION 'Food safety team site access denied' USING ERRCODE='42501';
  END IF;
  IF TG_OP='INSERT' THEN
    IF NOT identity.can_assign_site(NEW.tenant_id,NEW.site_id,NEW.member_id)
       OR NEW.created_by<>identity.actor_id() OR NEW.updated_by<>identity.actor_id()
       OR NEW.status<>'active' OR NEW.version<>1 OR NEW.change_reason<>'' THEN
      RAISE EXCEPTION 'Invalid initial food safety team assignment' USING ERRCODE='23514';
    END IF;
  ELSE
    NEW.updated_at:=clock_timestamp();
    IF ROW(NEW.id,NEW.tenant_id,NEW.site_id,NEW.member_id,NEW.created_by,NEW.created_at)
         IS DISTINCT FROM ROW(OLD.id,OLD.tenant_id,OLD.site_id,OLD.member_id,OLD.created_by,OLD.created_at)
       OR NEW.updated_by<>identity.actor_id() OR NEW.version<>OLD.version+1
       OR length(btrim(NEW.change_reason))=0
       OR ROW(NEW.role,NEW.status,NEW.expertise,NEW.responsibilities)
         IS NOT DISTINCT FROM ROW(OLD.role,OLD.status,OLD.expertise,OLD.responsibilities) THEN
      RAISE EXCEPTION 'Invalid food safety team revision' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER food_safety_team_member_guard BEFORE INSERT OR UPDATE ON app.food_safety_team_members
  FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_team_member();

CREATE FUNCTION app.record_food_safety_team_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  INSERT INTO app.food_safety_team_events(id,tenant_id,site_id,team_member_id,actor_id,operation,before_data,after_data)
  VALUES(gen_random_uuid(),NEW.tenant_id,NEW.site_id,NEW.id,identity.actor_id(),TG_OP,
    CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) END,to_jsonb(NEW));
  RETURN NEW;
END $$;
CREATE TRIGGER food_safety_team_member_event AFTER INSERT OR UPDATE ON app.food_safety_team_members
  FOR EACH ROW EXECUTE FUNCTION app.record_food_safety_team_event();

CREATE FUNCTION app.protect_food_safety_team_event() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Food safety team history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER food_safety_team_event_immutable BEFORE UPDATE OR DELETE ON app.food_safety_team_events
  FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_team_event();
CREATE TRIGGER food_safety_team_member_delete_guard BEFORE DELETE ON app.food_safety_team_members
  FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_team_event();

ALTER TABLE app.food_safety_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_team_members FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_team_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_team_events FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_team_member_read ON app.food_safety_team_members FOR SELECT
  USING (identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_team_member_insert ON app.food_safety_team_members FOR INSERT
  WITH CHECK (identity.can_write_site(tenant_id,site_id) AND identity.can_assign_site(tenant_id,site_id,member_id)
    AND created_by=identity.actor_id() AND updated_by=identity.actor_id());
CREATE POLICY food_safety_team_member_update ON app.food_safety_team_members FOR UPDATE
  USING (identity.can_write_site(tenant_id,site_id))
  WITH CHECK (identity.can_write_site(tenant_id,site_id) AND updated_by=identity.actor_id());
CREATE POLICY food_safety_team_event_read ON app.food_safety_team_events FOR SELECT
  USING (identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_team_event_insert ON app.food_safety_team_events FOR INSERT
  WITH CHECK (identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());

REVOKE ALL ON app.food_safety_team_members,app.food_safety_team_events FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,member_id,role,status,expertise,responsibilities,version,change_reason,created_by,updated_by),
  UPDATE(role,status,expertise,responsibilities,version,change_reason,updated_by,updated_at)
  ON app.food_safety_team_members TO sentinelle_app;
GRANT SELECT ON app.food_safety_team_events TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_team_member(),app.record_food_safety_team_event(),app.protect_food_safety_team_event() FROM PUBLIC,sentinelle_app;
