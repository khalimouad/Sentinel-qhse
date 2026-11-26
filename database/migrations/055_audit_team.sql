ALTER TABLE app.audits ADD COLUMN team_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(team_snapshot)='array' AND jsonb_array_length(team_snapshot)<=30);
CREATE TABLE app.audit_team_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,audit_id uuid NOT NULL,user_id uuid NOT NULL,
 role text NOT NULL CHECK(role IN ('co_auditor','technical_expert','observer','translator')),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),version integer NOT NULL DEFAULT 1 CHECK(version>0),change_reason text NOT NULL DEFAULT '' CHECK(length(change_reason)<=2000),
 created_by uuid NOT NULL,changed_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(tenant_id,id,site_id),UNIQUE(tenant_id,audit_id,user_id),
 FOREIGN KEY(tenant_id,audit_id,site_id) REFERENCES app.audits(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,user_id) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),
 FOREIGN KEY(tenant_id,changed_by) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_team_parent_idx ON app.audit_team_members(tenant_id,site_id,audit_id,status,role);
CREATE TABLE app.audit_team_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,audit_id uuid NOT NULL,member_id uuid NOT NULL,actor_id uuid NOT NULL,
 operation text NOT NULL CHECK(operation IN ('INSERT','UPDATE')),occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),before_data jsonb,after_data jsonb NOT NULL,
 FOREIGN KEY(tenant_id,audit_id,site_id) REFERENCES app.audits(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,member_id,site_id) REFERENCES app.audit_team_members(tenant_id,id,site_id),
 FOREIGN KEY(tenant_id,actor_id) REFERENCES identity.memberships(tenant_id,user_id)
);
CREATE INDEX audit_team_events_idx ON app.audit_team_events(tenant_id,audit_id,occurred_at DESC,id);
ALTER TABLE app.audit_team_members ENABLE ROW LEVEL SECURITY;ALTER TABLE app.audit_team_members FORCE ROW LEVEL SECURITY;
ALTER TABLE app.audit_team_events ENABLE ROW LEVEL SECURITY;ALTER TABLE app.audit_team_events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_team_read ON app.audit_team_members FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY audit_team_insert ON app.audit_team_members FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id() AND changed_by=identity.actor_id());
CREATE POLICY audit_team_update ON app.audit_team_members FOR UPDATE USING(identity.can_write_site(tenant_id,site_id)) WITH CHECK(identity.can_write_site(tenant_id,site_id) AND changed_by=identity.actor_id());
CREATE POLICY audit_team_events_read ON app.audit_team_events FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY audit_team_events_insert ON app.audit_team_events FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND actor_id=identity.actor_id());
CREATE FUNCTION app.guard_audit_team_member() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent app.audits;
BEGIN
 SELECT * INTO parent FROM app.audits WHERE tenant_id=NEW.tenant_id AND id=NEW.audit_id AND site_id=NEW.site_id FOR UPDATE;
 IF parent.id IS NULL OR parent.status<>'planned' THEN RAISE EXCEPTION 'Audit team is frozen after start' USING ERRCODE='23514'; END IF;
 IF NEW.user_id IN (parent.lead_id,parent.auditee_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.user_id) THEN RAISE EXCEPTION 'Team members must be distinct eligible site members' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.created_by<>identity.actor_id() OR NEW.changed_by<>identity.actor_id() OR NEW.status<>'active' OR NEW.version<>1 THEN RAISE EXCEPTION 'Invalid team assignment' USING ERRCODE='23514'; END IF;
  IF (SELECT count(*) FROM app.audit_team_members WHERE tenant_id=NEW.tenant_id AND audit_id=NEW.audit_id AND status='active')>=30 THEN RAISE EXCEPTION 'Audit team limit reached' USING ERRCODE='23514'; END IF;
 ELSE
  IF ROW(NEW.id,NEW.tenant_id,NEW.site_id,NEW.audit_id,NEW.user_id,NEW.created_by,NEW.created_at) IS DISTINCT FROM ROW(OLD.id,OLD.tenant_id,OLD.site_id,OLD.audit_id,OLD.user_id,OLD.created_by,OLD.created_at)
   OR NEW.changed_by<>identity.actor_id() OR NEW.version<>OLD.version+1 OR NEW.change_reason IS NULL OR length(btrim(NEW.change_reason))=0
   OR NEW.status NOT IN ('active','inactive') OR ROW(NEW.role,NEW.status) IS NOT DISTINCT FROM ROW(OLD.role,OLD.status)
  THEN RAISE EXCEPTION 'Invalid team revision' USING ERRCODE='23514'; END IF;
  IF OLD.status='inactive' AND NEW.status='active' AND (SELECT count(*) FROM app.audit_team_members WHERE tenant_id=NEW.tenant_id AND audit_id=NEW.audit_id AND status='active')>=30 THEN RAISE EXCEPTION 'Audit team limit reached' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER audit_team_member_guard BEFORE INSERT OR UPDATE ON app.audit_team_members FOR EACH ROW EXECUTE FUNCTION app.guard_audit_team_member();
CREATE FUNCTION app.record_audit_team_member() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO app.audit_team_events(tenant_id,site_id,audit_id,member_id,actor_id,operation,before_data,after_data)
 VALUES(NEW.tenant_id,NEW.site_id,NEW.audit_id,NEW.id,identity.actor_id(),TG_OP,CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) END,to_jsonb(NEW));RETURN NEW;
END $$;
CREATE TRIGGER audit_team_member_history AFTER INSERT OR UPDATE ON app.audit_team_members FOR EACH ROW EXECUTE FUNCTION app.record_audit_team_member();
CREATE TRIGGER audit_team_event_immutable BEFORE UPDATE OR DELETE ON app.audit_team_events FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
CREATE OR REPLACE FUNCTION app.require_auditor_qualification() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE qualification app.auditor_qualifications; member record; qualification_user record; today date:=(statement_timestamp() AT TIME ZONE 'UTC')::date; team jsonb:='[]'::jsonb; evidence jsonb;
BEGIN
 IF OLD.status='planned' AND NEW.status='in_progress' THEN
  FOR qualification_user IN SELECT user_id FROM (SELECT NEW.lead_id AS user_id UNION SELECT m.user_id FROM app.audit_team_members m WHERE m.tenant_id=NEW.tenant_id AND m.site_id=NEW.site_id AND m.audit_id=NEW.id AND m.status='active' AND m.role='co_auditor') q ORDER BY user_id LOOP
   PERFORM app.lock_auditor_qualification(NEW.tenant_id,NEW.site_id,qualification_user.user_id,NEW.standard);
  END LOOP;
  SELECT q.* INTO qualification FROM app.auditor_qualifications q WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=NEW.lead_id AND q.standard=NEW.standard
   AND q.valid_from<=least(NEW.starts_on,today) AND q.valid_until>=greatest(NEW.ends_on,today)
   AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id)
   ORDER BY q.valid_until DESC,q.created_at DESC,q.id LIMIT 1;
  IF qualification.id IS NULL THEN RAISE EXCEPTION 'A valid lead qualification covering the audit is required' USING ERRCODE='23514'; END IF;
  NEW.lead_qualification_id:=qualification.id;
  NEW.lead_qualification_snapshot:=jsonb_build_object('id',qualification.id,'userId',qualification.user_id,'siteId',qualification.site_id,'standard',qualification.standard,'validFrom',qualification.valid_from,'validUntil',qualification.valid_until,'evidenceReference',qualification.evidence_reference,'assessment',qualification.assessment,'assessedBy',qualification.assessed_by,'assessorName',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=qualification.assessed_by),'auditorName',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=qualification.user_id),'issuedAt',qualification.created_at,'checkedAt',clock_timestamp());
  FOR member IN SELECT m.* FROM app.audit_team_members m WHERE m.tenant_id=NEW.tenant_id AND m.site_id=NEW.site_id AND m.audit_id=NEW.id AND m.status='active' AND m.role='co_auditor' ORDER BY m.user_id LOOP
   SELECT q.* INTO qualification FROM app.auditor_qualifications q WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=member.user_id AND q.standard=NEW.standard
    AND q.valid_from<=least(NEW.starts_on,today) AND q.valid_until>=greatest(NEW.ends_on,today)
    AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id)
    ORDER BY q.valid_until DESC,q.created_at DESC,q.id LIMIT 1;
   IF qualification.id IS NULL THEN RAISE EXCEPTION 'Every co-auditor needs a valid qualification covering the audit' USING ERRCODE='23514'; END IF;
   evidence:=jsonb_build_object('id',qualification.id,'userId',qualification.user_id,'standard',qualification.standard,'validFrom',qualification.valid_from,'validUntil',qualification.valid_until,'evidenceReference',qualification.evidence_reference,'assessment',qualification.assessment,'assessedBy',qualification.assessed_by,'assessorName',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=qualification.assessed_by),'auditorName',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=qualification.user_id),'issuedAt',qualification.created_at,'checkedAt',clock_timestamp());
   team:=team||jsonb_build_array(jsonb_build_object('userId',member.user_id,'role',member.role,'name',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=member.user_id),'qualification',evidence));
  END LOOP;
  SELECT team||coalesce((SELECT jsonb_agg(jsonb_build_object('userId',m.user_id,'role',m.role,'status',m.status,'name',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=m.user_id)) ORDER BY m.user_id)
    FROM app.audit_team_members m WHERE m.tenant_id=NEW.tenant_id AND m.site_id=NEW.site_id AND m.audit_id=NEW.id AND m.status='active' AND m.role<>'co_auditor'),'[]'::jsonb)
   INTO NEW.team_snapshot;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION app.freeze_auditor_qualification() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.status='in_progress' AND NEW.status='completed' THEN
  NEW.report_snapshot:=NEW.report_snapshot||jsonb_build_object('leadQualification',NEW.lead_qualification_snapshot,'team',NEW.team_snapshot,
   'teamChanges',coalesce((SELECT jsonb_agg(jsonb_build_object('operation',e.operation,'occurredAt',e.occurred_at,'actorId',e.actor_id,'after',e.after_data) ORDER BY e.occurred_at,e.id)
    FROM app.audit_team_events e WHERE e.tenant_id=NEW.tenant_id AND e.audit_id=NEW.id),'[]'::jsonb));
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER audit_zqualification_report ON app.audits;
CREATE TRIGGER audit_zqualification_report BEFORE UPDATE ON app.audits FOR EACH ROW EXECUTE FUNCTION app.freeze_auditor_qualification();
CREATE TRIGGER audit_team_member_delete_guard BEFORE DELETE ON app.audit_team_members FOR EACH ROW EXECUTE FUNCTION app.protect_audit_history();
REVOKE ALL ON app.audit_team_members,app.audit_team_events FROM PUBLIC,sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_audit_team_member(),app.record_audit_team_member(),app.require_auditor_qualification(),app.freeze_auditor_qualification() FROM PUBLIC;
GRANT SELECT,INSERT(id,tenant_id,site_id,audit_id,user_id,role,status,version,change_reason,created_by,changed_by) ON app.audit_team_members TO sentinelle_app;
GRANT UPDATE(role,status,version,change_reason,changed_by) ON app.audit_team_members TO sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,audit_id,member_id,actor_id,operation,before_data,after_data) ON app.audit_team_events TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.lock_auditor_qualification(uuid,uuid,uuid,text) TO sentinelle_app;
