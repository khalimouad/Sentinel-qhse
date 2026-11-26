CREATE TABLE app.food_safety_hazards (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  product_id uuid NOT NULL,
  code text NOT NULL CHECK (code ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$'),
  revision integer NOT NULL CHECK (revision BETWEEN 1 AND 100000),
  process_step_index smallint NOT NULL CHECK (process_step_index BETWEEN 0 AND 49),
  process_step text NOT NULL CHECK (length(btrim(process_step)) BETWEEN 1 AND 500),
  hazard_type text NOT NULL CHECK (hazard_type IN ('biological','chemical','physical','allergen')),
  hazard_description text NOT NULL CHECK (length(btrim(hazard_description)) BETWEEN 1 AND 2000),
  source_or_cause text NOT NULL CHECK (length(btrim(source_or_cause)) BETWEEN 1 AND 2000),
  severity smallint NOT NULL CHECK (severity BETWEEN 1 AND 5),
  probability smallint NOT NULL CHECK (probability BETWEEN 1 AND 5),
  risk_score integer GENERATED ALWAYS AS (severity::integer*probability::integer) STORED,
  control_type text NOT NULL CHECK (control_type IN ('prp','prpo','ccp')),
  control_measure text NOT NULL CHECK (length(btrim(control_measure)) BETWEEN 1 AND 4000),
  decision_rationale text NOT NULL CHECK (length(btrim(decision_rationale)) BETWEEN 1 AND 4000),
  critical_limit text NOT NULL DEFAULT '' CHECK (length(critical_limit)<=1000),
  action_criterion text NOT NULL DEFAULT '' CHECK (length(action_criterion)<=1000),
  monitoring_method text NOT NULL DEFAULT '' CHECK (length(monitoring_method)<=2000),
  monitoring_frequency text NOT NULL DEFAULT '' CHECK (length(monitoring_frequency)<=500),
  corrective_action text NOT NULL DEFAULT '' CHECK (length(corrective_action)<=2000),
  verification_method text NOT NULL DEFAULT '' CHECK (length(verification_method)<=2000),
  owner_id uuid NOT NULL,
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id,id,site_id),
  UNIQUE (tenant_id,id,site_id,product_id,code),
  FOREIGN KEY (tenant_id,product_id,site_id) REFERENCES app.food_safety_products(tenant_id,id,site_id),
  FOREIGN KEY (tenant_id,site_id) REFERENCES app.sites(tenant_id,id),
  FOREIGN KEY (tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  FOREIGN KEY (tenant_id,supersedes_id,site_id,product_id,code) REFERENCES app.food_safety_hazards(tenant_id,id,site_id,product_id,code),
  CHECK (supersedes_id IS NULL OR supersedes_id<>id),
  CHECK (control_type<>'ccp' OR length(btrim(critical_limit))>0),
  CHECK (control_type<>'prpo' OR length(btrim(action_criterion))>0),
  CHECK (control_type='prp' OR (length(btrim(monitoring_method))>0 AND length(btrim(monitoring_frequency))>0
    AND length(btrim(corrective_action))>0 AND length(btrim(verification_method))>0))
);
CREATE UNIQUE INDEX food_safety_hazard_root_code_idx
  ON app.food_safety_hazards(tenant_id,site_id,product_id,lower(code)) WHERE supersedes_id IS NULL;
CREATE UNIQUE INDEX food_safety_hazard_revision_idx
  ON app.food_safety_hazards(tenant_id,site_id,product_id,lower(code),revision);
CREATE UNIQUE INDEX food_safety_hazard_one_successor_idx
  ON app.food_safety_hazards(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX food_safety_hazard_product_step_idx
  ON app.food_safety_hazards(tenant_id,product_id,process_step_index,created_at DESC,id);

CREATE FUNCTION app.guard_food_safety_hazard_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE product_steps jsonb; prior app.food_safety_hazards%ROWTYPE;
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id)
     OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.owner_id)
     OR NEW.created_by<>identity.actor_id() THEN
    RAISE EXCEPTION 'Food safety hazard site access denied' USING ERRCODE='42501';
  END IF;
  SELECT p.process_steps INTO product_steps FROM app.food_safety_products p
    WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.product_id
      AND (NEW.supersedes_id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id));
  IF NOT FOUND OR NEW.process_step_index>=jsonb_array_length(product_steps) THEN
    RAISE EXCEPTION 'Food safety hazard must reference a real product step' USING ERRCODE='23514';
  END IF;
  NEW.process_step:=product_steps->>NEW.process_step_index;
  IF NEW.supersedes_id IS NULL THEN
    IF NEW.revision<>1 THEN RAISE EXCEPTION 'Initial hazard revision must be 1' USING ERRCODE='23514'; END IF;
  ELSE
    SELECT * INTO prior FROM app.food_safety_hazards h
      WHERE h.tenant_id=NEW.tenant_id AND h.site_id=NEW.site_id AND h.product_id=NEW.product_id AND h.id=NEW.supersedes_id
        AND lower(h.code)=lower(NEW.code)
        AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id);
    IF NOT FOUND OR prior.code<>NEW.code OR NEW.revision<>prior.revision+1 THEN
      RAISE EXCEPTION 'Food safety hazard revision chain is invalid' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER food_safety_hazard_insert_guard BEFORE INSERT ON app.food_safety_hazards
  FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_hazard_insert();
CREATE FUNCTION app.protect_food_safety_hazard_history() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Food safety hazard history is immutable' USING ERRCODE='23514'; END $$;
CREATE TRIGGER food_safety_hazard_immutable BEFORE UPDATE OR DELETE ON app.food_safety_hazards
  FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();

CREATE TABLE app.food_safety_hazard_decisions (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  hazard_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('validated','returned')),
  note text NOT NULL CHECK (length(btrim(note)) BETWEEN 1 AND 2000),
  decided_by uuid NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id,hazard_id),
  FOREIGN KEY (tenant_id,hazard_id,site_id) REFERENCES app.food_safety_hazards(tenant_id,id,site_id),
  FOREIGN KEY (tenant_id,decided_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX food_safety_hazard_decision_site_idx ON app.food_safety_hazard_decisions(tenant_id,site_id,decided_at DESC);
CREATE FUNCTION app.guard_food_safety_hazard_decision() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE hazard app.food_safety_hazards%ROWTYPE;
BEGIN
  SELECT * INTO hazard FROM app.food_safety_hazards h
    WHERE h.tenant_id=NEW.tenant_id AND h.site_id=NEW.site_id AND h.id=NEW.hazard_id;
  IF NOT FOUND OR NOT identity.can_write_site(NEW.tenant_id,NEW.site_id)
     OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.decided_by)
     OR NEW.decided_by<>identity.actor_id() OR NEW.decided_by=hazard.created_by
     OR EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=hazard.tenant_id AND n.supersedes_id=hazard.id) THEN
    RAISE EXCEPTION 'Food safety hazard decision requires an independent site reviewer' USING ERRCODE='42501';
  END IF;
  NEW.decided_at:=clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER food_safety_hazard_decision_guard BEFORE INSERT ON app.food_safety_hazard_decisions
  FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_hazard_decision();
CREATE TRIGGER food_safety_hazard_decision_immutable BEFORE UPDATE OR DELETE ON app.food_safety_hazard_decisions
  FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();

ALTER TABLE app.food_safety_hazards ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_hazards FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_hazard_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_hazard_decisions FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_hazard_read ON app.food_safety_hazards FOR SELECT
  USING (identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_hazard_insert ON app.food_safety_hazards FOR INSERT
  WITH CHECK (identity.can_write_site(tenant_id,site_id)
    AND identity.can_review_site(tenant_id,site_id,owner_id) AND created_by=identity.actor_id());
CREATE POLICY food_safety_hazard_decision_read ON app.food_safety_hazard_decisions FOR SELECT
  USING (identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_hazard_decision_insert ON app.food_safety_hazard_decisions FOR INSERT
  WITH CHECK (identity.can_write_site(tenant_id,site_id)
    AND identity.can_review_site(tenant_id,site_id,decided_by) AND decided_by=identity.actor_id());
REVOKE ALL ON app.food_safety_hazards,app.food_safety_hazard_decisions FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,product_id,code,revision,process_step_index,hazard_type,hazard_description,source_or_cause,severity,probability,control_type,control_measure,decision_rationale,critical_limit,action_criterion,monitoring_method,monitoring_frequency,corrective_action,verification_method,owner_id,supersedes_id,created_by)
  ON app.food_safety_hazards TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,hazard_id,decision,note,decided_by)
  ON app.food_safety_hazard_decisions TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_hazard_insert(),app.protect_food_safety_hazard_history(),app.guard_food_safety_hazard_decision() FROM PUBLIC,sentinelle_app;

-- The monitoring specification is explicit numeric bounds stored with the
-- approved hazard; records are append-only and never infer missing limits.
CREATE TABLE app.food_safety_monitoring_records (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  hazard_id uuid NOT NULL,
  measured_value numeric(14,4) NOT NULL,
  unit text NOT NULL CHECK (length(btrim(unit)) BETWEEN 1 AND 40),
  observed_at timestamptz NOT NULL,
  within_limit boolean NOT NULL,
  deviation_note text NOT NULL DEFAULT '' CHECK (length(deviation_note)<=2000),
  correction text NOT NULL DEFAULT '' CHECK (length(correction)<=2000),
  recorded_by uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (tenant_id,hazard_id,site_id) REFERENCES app.food_safety_hazards(tenant_id,id,site_id),
  FOREIGN KEY (tenant_id,recorded_by) REFERENCES identity.memberships(tenant_id,user_id),
  CHECK (within_limit OR (length(btrim(deviation_note))>0 AND length(btrim(correction))>0)),
  CHECK (observed_at<=recorded_at + interval '5 minutes')
);
CREATE INDEX food_safety_monitoring_history_idx
  ON app.food_safety_monitoring_records(tenant_id,hazard_id,observed_at DESC,id);
CREATE FUNCTION app.guard_food_safety_monitoring_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE hazard app.food_safety_hazards%ROWTYPE; spec jsonb; lower_bound numeric; upper_bound numeric;
BEGIN
  IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id)
     OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.recorded_by)
     OR NEW.recorded_by<>identity.actor_id() THEN
    RAISE EXCEPTION 'Food safety monitoring site access denied' USING ERRCODE='42501';
  END IF;
  SELECT * INTO hazard FROM app.food_safety_hazards h
    WHERE h.tenant_id=NEW.tenant_id AND h.site_id=NEW.site_id AND h.id=NEW.hazard_id
      AND h.control_type IN ('prpo','ccp')
      AND NOT EXISTS(SELECT 1 FROM app.food_safety_hazards n WHERE n.tenant_id=h.tenant_id AND n.supersedes_id=h.id);
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM app.food_safety_hazard_decisions d
      WHERE d.tenant_id=NEW.tenant_id AND d.site_id=NEW.site_id AND d.hazard_id=NEW.hazard_id AND d.decision='validated') THEN
    RAISE EXCEPTION 'Monitoring requires a current, independently validated PRPo/CCP' USING ERRCODE='23514';
  END IF;
  spec:=coalesce(nullif(hazard.critical_limit,''),nullif(hazard.action_criterion,''),'')::jsonb;
  IF jsonb_typeof(spec)<>'object' OR jsonb_typeof(spec->'minimum')<>'number' OR jsonb_typeof(spec->'maximum')<>'number'
     OR jsonb_typeof(spec->'unit')<>'string' OR btrim(spec->>'unit')='' THEN
    RAISE EXCEPTION 'Numeric minimum, maximum and unit are required for monitoring' USING ERRCODE='23514';
  END IF;
  lower_bound:=(spec->>'minimum')::numeric; upper_bound:=(spec->>'maximum')::numeric;
  IF lower_bound>=upper_bound OR lower(NEW.unit)<>lower(spec->>'unit') THEN
    RAISE EXCEPTION 'Monitoring range must increase and use the configured unit' USING ERRCODE='23514';
  END IF;
  IF (NEW.measured_value BETWEEN lower_bound AND upper_bound)<>NEW.within_limit THEN
    RAISE EXCEPTION 'Monitoring status does not match the configured limits' USING ERRCODE='23514';
  END IF;
  NEW.recorded_at:=clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER food_safety_monitoring_insert_guard BEFORE INSERT ON app.food_safety_monitoring_records
  FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_monitoring_insert();
CREATE TRIGGER food_safety_monitoring_immutable BEFORE UPDATE OR DELETE ON app.food_safety_monitoring_records
  FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();
ALTER TABLE app.food_safety_monitoring_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_monitoring_records FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_monitoring_read ON app.food_safety_monitoring_records FOR SELECT
  USING (identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_monitoring_insert ON app.food_safety_monitoring_records FOR INSERT
  WITH CHECK (identity.can_write_site(tenant_id,site_id) AND identity.can_review_site(tenant_id,site_id,recorded_by) AND recorded_by=identity.actor_id());
REVOKE ALL ON app.food_safety_monitoring_records FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,hazard_id,measured_value,unit,observed_at,within_limit,deviation_note,correction,recorded_by)
  ON app.food_safety_monitoring_records TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_monitoring_insert() FROM PUBLIC,sentinelle_app;

CREATE TABLE app.food_safety_lots (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  site_id uuid NOT NULL,
  product_id uuid NOT NULL,
  lot_code text NOT NULL CHECK (length(btrim(lot_code)) BETWEEN 1 AND 120),
  manufactured_at timestamptz,
  expires_at timestamptz,
  quantity numeric(14,4),
  unit text NOT NULL DEFAULT '' CHECK(length(unit)<=40),
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','blocked','released','recalled','disposed')),
  change_reason text NOT NULL DEFAULT '' CHECK(length(change_reason)<=2000),
  revision integer NOT NULL DEFAULT 1 CHECK(revision BETWEEN 1 AND 100000),
  supersedes_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,product_id,site_id) REFERENCES app.food_safety_products(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,supersedes_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
  CHECK(expires_at IS NULL OR manufactured_at IS NULL OR expires_at>=manufactured_at),
  CHECK(quantity IS NULL OR quantity>=0),
  CHECK((supersedes_id IS NULL AND revision=1) OR (supersedes_id IS NOT NULL AND revision>1)),
  CHECK(supersedes_id IS NULL OR length(btrim(change_reason))>0)
);
CREATE UNIQUE INDEX food_safety_lot_code_idx ON app.food_safety_lots(tenant_id,site_id,lower(lot_code),revision);
CREATE UNIQUE INDEX food_safety_lot_single_successor_idx ON app.food_safety_lots(tenant_id,supersedes_id) WHERE supersedes_id IS NOT NULL;
CREATE INDEX food_safety_lot_lookup_idx ON app.food_safety_lots(tenant_id,site_id,lower(lot_code));
CREATE FUNCTION app.guard_food_safety_lot_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE prior app.food_safety_lots%ROWTYPE; product app.food_safety_products%ROWTYPE;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.created_by<>identity.actor_id() THEN
  RAISE EXCEPTION 'Food lot site access denied' USING ERRCODE='42501';
 END IF;
 SELECT * INTO product FROM app.food_safety_products p WHERE p.tenant_id=NEW.tenant_id AND p.site_id=NEW.site_id AND p.id=NEW.product_id
  AND NOT EXISTS(SELECT 1 FROM app.food_safety_products n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id);
 IF NOT FOUND THEN RAISE EXCEPTION 'Lot must reference a current product version' USING ERRCODE='23514'; END IF;
 IF NEW.supersedes_id IS NOT NULL THEN
  SELECT * INTO prior FROM app.food_safety_lots l WHERE l.tenant_id=NEW.tenant_id AND l.site_id=NEW.site_id AND l.id=NEW.supersedes_id
   AND lower(l.lot_code)=lower(NEW.lot_code)
   AND NOT EXISTS(SELECT 1 FROM app.food_safety_lots n WHERE n.tenant_id=l.tenant_id AND n.supersedes_id=l.id);
  IF NOT FOUND OR prior.product_id<>NEW.product_id OR NEW.revision<>prior.revision+1 THEN
   RAISE EXCEPTION 'Lot revision chain is invalid' USING ERRCODE='23514';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_lot_insert_guard BEFORE INSERT ON app.food_safety_lots FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_lot_insert();
CREATE TRIGGER food_safety_lot_immutable BEFORE UPDATE OR DELETE ON app.food_safety_lots FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();

CREATE TABLE app.food_safety_lot_links (
  id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,source_lot_id uuid NOT NULL,target_lot_id uuid NOT NULL,
  link_type text NOT NULL CHECK(link_type IN ('input','output','transformation','shipment','customer_return')),
  quantity numeric(14,4),unit text NOT NULL DEFAULT '' CHECK(length(unit)<=40),counterparty text NOT NULL DEFAULT '' CHECK(length(counterparty)<=300),
  reference text NOT NULL DEFAULT '' CHECK(length(reference)<=300),occurred_at timestamptz NOT NULL,recorded_by uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY(tenant_id,source_lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,target_lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
  FOREIGN KEY(tenant_id,recorded_by) REFERENCES identity.memberships(tenant_id,user_id),
  CHECK(source_lot_id<>target_lot_id),CHECK(quantity IS NULL OR quantity>0)
);
CREATE INDEX food_safety_lot_links_source_idx ON app.food_safety_lot_links(tenant_id,source_lot_id,occurred_at);
CREATE INDEX food_safety_lot_links_target_idx ON app.food_safety_lot_links(tenant_id,target_lot_id,occurred_at);
CREATE FUNCTION app.guard_food_safety_lot_link() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.recorded_by<>identity.actor_id() THEN
  RAISE EXCEPTION 'Food lot link site access denied' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.tenant_id::text||':'||NEW.site_id::text,0));
 IF EXISTS(SELECT 1 FROM app.food_safety_lots l WHERE l.tenant_id=NEW.tenant_id AND l.site_id=NEW.site_id AND l.id IN(NEW.source_lot_id,NEW.target_lot_id)
   AND EXISTS(SELECT 1 FROM app.food_safety_lots n WHERE n.tenant_id=l.tenant_id AND n.supersedes_id=l.id)) THEN
  RAISE EXCEPTION 'Lot links must reference current lot revisions' USING ERRCODE='23514';
 END IF;
 IF EXISTS(WITH RECURSIVE reach(id) AS (SELECT NEW.target_lot_id UNION SELECT x.target_lot_id FROM reach r JOIN app.food_safety_lot_links x ON x.tenant_id=NEW.tenant_id AND x.source_lot_id=r.id) SELECT 1 FROM reach WHERE id=NEW.source_lot_id) THEN
  RAISE EXCEPTION 'Food lot lineage cannot contain a cycle' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_lot_link_guard BEFORE INSERT ON app.food_safety_lot_links FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_lot_link();
CREATE TRIGGER food_safety_lot_link_immutable BEFORE UPDATE OR DELETE ON app.food_safety_lot_links FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();

CREATE TABLE app.food_safety_recalls (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,reference text NOT NULL CHECK(length(btrim(reference)) BETWEEN 1 AND 100),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 4000),status text NOT NULL CHECK(status IN ('exercise','active','closed')),
 started_at timestamptz NOT NULL DEFAULT clock_timestamp(),closed_at timestamptz,root_lot_id uuid NOT NULL,owner_id uuid NOT NULL,created_by uuid NOT NULL,
 UNIQUE(tenant_id,site_id,reference),UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,root_lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,owner_id) REFERENCES identity.memberships(tenant_id,user_id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 CHECK(closed_at IS NULL OR closed_at>=started_at)
);
CREATE TABLE app.food_safety_recall_events (
 id uuid PRIMARY KEY,tenant_id uuid NOT NULL,site_id uuid NOT NULL,recall_id uuid NOT NULL,lot_id uuid NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('identified','blocked','customer_notified','authority_notified','recovered','disposed','note','closed')),
 quantity numeric(14,4),counterparty text NOT NULL DEFAULT '' CHECK(length(counterparty)<=300),note text NOT NULL CHECK(length(btrim(note)) BETWEEN 1 AND 2000),
 occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),actor_id uuid NOT NULL,
 FOREIGN KEY(tenant_id,recall_id,site_id) REFERENCES app.food_safety_recalls(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id),CHECK(quantity IS NULL OR quantity>=0)
);
CREATE TABLE app.food_safety_recall_scope (
 tenant_id uuid NOT NULL,site_id uuid NOT NULL,recall_id uuid NOT NULL,lot_id uuid NOT NULL,direction text NOT NULL CHECK(direction IN ('root','upstream','downstream','both')),
 PRIMARY KEY(tenant_id,recall_id,lot_id),
 FOREIGN KEY(tenant_id,recall_id,site_id) REFERENCES app.food_safety_recalls(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,lot_id,site_id) REFERENCES app.food_safety_lots(tenant_id,id,site_id)
);
CREATE INDEX food_safety_recall_scope_lot_idx ON app.food_safety_recall_scope(tenant_id,lot_id,recall_id);
CREATE FUNCTION app.guard_food_safety_recall_scope_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE root uuid;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) THEN RAISE EXCEPTION 'Recall scope site access denied' USING ERRCODE='42501'; END IF;
 SELECT root_lot_id INTO root FROM app.food_safety_recalls WHERE tenant_id=NEW.tenant_id AND id=NEW.recall_id AND site_id=NEW.site_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Recall scope has no matching dossier' USING ERRCODE='23514'; END IF;
 IF NEW.direction='root' AND NEW.lot_id<>root THEN RAISE EXCEPTION 'Invalid recall root' USING ERRCODE='23514'; END IF;
 IF NEW.direction='upstream' AND NOT EXISTS(WITH RECURSIVE up(id) AS (SELECT root UNION SELECT x.source_lot_id FROM up u JOIN app.food_safety_lot_links x ON x.tenant_id=NEW.tenant_id AND x.target_lot_id=u.id) SELECT 1 FROM up WHERE id=NEW.lot_id) THEN RAISE EXCEPTION 'Lot is not upstream of recall root' USING ERRCODE='23514'; END IF;
 IF NEW.direction='downstream' AND NOT EXISTS(WITH RECURSIVE down(id) AS (SELECT root UNION SELECT x.target_lot_id FROM down d JOIN app.food_safety_lot_links x ON x.tenant_id=NEW.tenant_id AND x.source_lot_id=d.id) SELECT 1 FROM down WHERE id=NEW.lot_id) THEN RAISE EXCEPTION 'Lot is not downstream of recall root' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_recall_scope_insert_guard BEFORE INSERT ON app.food_safety_recall_scope FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_recall_scope_insert();
CREATE TRIGGER food_safety_recall_scope_immutable BEFORE UPDATE OR DELETE ON app.food_safety_recall_scope FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();
CREATE UNIQUE INDEX food_safety_recall_close_once_idx ON app.food_safety_recall_events(tenant_id,recall_id) WHERE event_type='closed';
CREATE INDEX food_safety_recall_events_idx ON app.food_safety_recall_events(tenant_id,recall_id,occurred_at,id);
CREATE FUNCTION app.guard_food_safety_recall_event() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE root uuid; site uuid;
BEGIN
 IF NOT identity.can_write_site(NEW.tenant_id,NEW.site_id) OR NEW.actor_id<>identity.actor_id() THEN RAISE EXCEPTION 'Recall event site access denied' USING ERRCODE='42501'; END IF;
 SELECT r.root_lot_id,r.site_id INTO root,site FROM app.food_safety_recalls r WHERE r.tenant_id=NEW.tenant_id AND r.id=NEW.recall_id;
 IF NOT FOUND OR site<>NEW.site_id OR EXISTS(SELECT 1 FROM app.food_safety_recall_events e WHERE e.tenant_id=NEW.tenant_id AND e.recall_id=NEW.recall_id AND e.event_type='closed') THEN
  RAISE EXCEPTION 'Recall is missing, closed or has a mismatched site' USING ERRCODE='23514';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM app.food_safety_recall_scope sc WHERE sc.tenant_id=NEW.tenant_id AND sc.site_id=NEW.site_id AND sc.recall_id=NEW.recall_id AND sc.lot_id=NEW.lot_id) THEN RAISE EXCEPTION 'Recall event lot is outside the snapshotted impacted trace' USING ERRCODE='23514'; END IF;
 IF NEW.event_type='closed' AND NEW.lot_id<>root THEN RAISE EXCEPTION 'Recall must close against its root lot' USING ERRCODE='23514'; END IF;
 NEW.occurred_at:=clock_timestamp();
 RETURN NEW;
END $$;
CREATE TRIGGER food_safety_recall_event_guard BEFORE INSERT ON app.food_safety_recall_events FOR EACH ROW EXECUTE FUNCTION app.guard_food_safety_recall_event();
CREATE TRIGGER food_safety_recall_events_immutable BEFORE UPDATE OR DELETE ON app.food_safety_recall_events FOR EACH ROW EXECUTE FUNCTION app.protect_food_safety_hazard_history();
ALTER TABLE app.food_safety_lots ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_lots FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_lot_links ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_lot_links FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_recalls ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_recalls FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_recall_events ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_recall_events FORCE ROW LEVEL SECURITY;
ALTER TABLE app.food_safety_recall_scope ENABLE ROW LEVEL SECURITY; ALTER TABLE app.food_safety_recall_scope FORCE ROW LEVEL SECURITY;
CREATE POLICY food_safety_lots_read ON app.food_safety_lots FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_lots_insert ON app.food_safety_lots FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id());
CREATE POLICY food_safety_lot_links_read ON app.food_safety_lot_links FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_lot_links_insert ON app.food_safety_lot_links FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND recorded_by=identity.actor_id());
CREATE POLICY food_safety_recalls_read ON app.food_safety_recalls FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_recalls_insert ON app.food_safety_recalls FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,owner_id));
CREATE POLICY food_safety_recall_events_read ON app.food_safety_recall_events FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_recall_events_insert ON app.food_safety_recall_events FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());
CREATE POLICY food_safety_recall_scope_read ON app.food_safety_recall_scope FOR SELECT USING(identity.has_site_access(tenant_id,site_id));
CREATE POLICY food_safety_recall_scope_insert ON app.food_safety_recall_scope FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id));
REVOKE ALL ON app.food_safety_lots,app.food_safety_lot_links,app.food_safety_recalls,app.food_safety_recall_events,app.food_safety_recall_scope FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,product_id,lot_code,manufactured_at,expires_at,quantity,unit,status,change_reason,revision,supersedes_id,created_by) ON app.food_safety_lots TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,source_lot_id,target_lot_id,link_type,quantity,unit,counterparty,reference,occurred_at,recorded_by) ON app.food_safety_lot_links TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,reference,reason,status,root_lot_id,owner_id,created_by) ON app.food_safety_recalls TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,recall_id,lot_id,event_type,quantity,counterparty,note,actor_id) ON app.food_safety_recall_events TO sentinelle_app;
GRANT SELECT,INSERT(tenant_id,site_id,recall_id,lot_id,direction) ON app.food_safety_recall_scope TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_food_safety_lot_insert(),app.guard_food_safety_lot_link(),app.guard_food_safety_recall_event(),app.guard_food_safety_recall_scope_insert() FROM PUBLIC,sentinelle_app;
