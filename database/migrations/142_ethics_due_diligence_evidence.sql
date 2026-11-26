-- Append-only evidence for enhanced due diligence on high-risk third parties.
CREATE TABLE app.ethics_due_diligence_entries(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,assessment_id uuid NOT NULL,
 check_code text NOT NULL CHECK(check_code IN('ownership_verified','sanctions_screened','adverse_media_reviewed','public_officials_checked','intermediary_reviewed','policy_reviewed')),
 outcome text NOT NULL CHECK(outcome IN('no_concern','concern','not_verified')),
 source_reference text NOT NULL CHECK(length(btrim(source_reference)) BETWEEN 1 AND 2000),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=3000),performed_by uuid NOT NULL,checked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,assessment_id,site_id) REFERENCES app.ethics_records(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,performed_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX ethics_due_diligence_assessment_idx ON app.ethics_due_diligence_entries(tenant_id,assessment_id,checked_at DESC,id);
ALTER TABLE app.ethics_due_diligence_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ethics_due_diligence_entries FORCE ROW LEVEL SECURITY;
CREATE POLICY ethics_due_diligence_read ON app.ethics_due_diligence_entries FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY ethics_due_diligence_insert ON app.ethics_due_diligence_entries FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND performed_by=identity.actor_id());
CREATE TRIGGER ethics_due_diligence_immutable BEFORE UPDATE OR DELETE ON app.ethics_due_diligence_entries FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE FUNCTION app.guard_ethics_due_diligence_entry() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent_kind text;creator uuid;party_risk text;
BEGIN
 SELECT e.kind,e.created_by,p.risk INTO parent_kind,creator,party_risk FROM app.ethics_records e JOIN app.ethics_records p ON p.tenant_id=e.tenant_id AND p.id=e.party_id WHERE e.tenant_id=NEW.tenant_id AND e.site_id=NEW.site_id AND e.id=NEW.assessment_id;
 IF parent_kind IS DISTINCT FROM 'assessment' OR party_risk IS DISTINCT FROM 'high' THEN RAISE EXCEPTION 'Enhanced due diligence requires an assessment of a high-risk third party on the same site' USING ERRCODE='23514'; END IF;
 IF creator=NEW.performed_by THEN RAISE EXCEPTION 'The due-diligence checker must be different from the assessment creator' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ethics_due_diligence_guard BEFORE INSERT ON app.ethics_due_diligence_entries FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_due_diligence_entry();
REVOKE ALL ON app.ethics_due_diligence_entries FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_ethics_due_diligence_entry() FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,assessment_id,check_code,outcome,source_reference,note,performed_by) ON app.ethics_due_diligence_entries TO sentinelle_app;

-- New decisions must be made by someone other than the creator; old rows remain readable.
CREATE FUNCTION app.guard_ethics_decision_separation() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.decision IS NOT NULL AND (NEW.decision IS DISTINCT FROM OLD.decision OR NEW.decision_note IS DISTINCT FROM OLD.decision_note OR NEW.decided_by IS DISTINCT FROM OLD.decided_by) AND NEW.decided_by=NEW.created_by THEN
  RAISE EXCEPTION 'The decision maker must be different from the record creator' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ethics_decision_separation BEFORE UPDATE OF decision,decision_note,decided_by ON app.ethics_records FOR EACH ROW EXECUTE FUNCTION app.guard_ethics_decision_separation();
REVOKE ALL ON FUNCTION app.guard_ethics_decision_separation() FROM PUBLIC,sentinelle_app;
