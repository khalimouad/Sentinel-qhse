ALTER TABLE app.audit_team_members ADD COLUMN qualification_snapshot jsonb
  CHECK(qualification_snapshot IS NULL OR jsonb_typeof(qualification_snapshot)='object');

CREATE OR REPLACE FUNCTION app.guard_audit_team_member() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE parent app.audits; qualification app.auditor_qualifications; today date:=(statement_timestamp() AT TIME ZONE 'UTC')::date;
BEGIN
 SELECT * INTO parent FROM app.audits WHERE tenant_id=NEW.tenant_id AND id=NEW.audit_id AND site_id=NEW.site_id FOR UPDATE;
 IF parent.id IS NULL OR parent.status NOT IN ('planned','in_progress') THEN RAISE EXCEPTION 'Audit team is frozen after completion' USING ERRCODE='23514'; END IF;
 IF NEW.user_id IN (parent.lead_id,parent.auditee_id) OR NOT identity.can_review_site(NEW.tenant_id,NEW.site_id,NEW.user_id) THEN RAISE EXCEPTION 'Team members must be distinct eligible site members' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.created_by<>identity.actor_id() OR NEW.changed_by<>identity.actor_id() OR NEW.status<>'active' OR NEW.version<>1 THEN RAISE EXCEPTION 'Invalid team assignment' USING ERRCODE='23514'; END IF;
  IF (SELECT count(*) FROM app.audit_team_members WHERE tenant_id=NEW.tenant_id AND audit_id=NEW.audit_id AND status='active')>=30 THEN RAISE EXCEPTION 'Audit team limit reached' USING ERRCODE='23514'; END IF;
  IF parent.status='in_progress' THEN
   IF length(btrim(NEW.change_reason))=0 THEN RAISE EXCEPTION 'A reason is required for an in-progress replacement' USING ERRCODE='23514'; END IF;
   IF NEW.role<>'co_auditor' THEN RAISE EXCEPTION 'Only a qualified co-auditor can join an audit in progress' USING ERRCODE='23514'; END IF;
   PERFORM app.lock_auditor_qualification(NEW.tenant_id,NEW.site_id,NEW.user_id,parent.standard);
   SELECT q.* INTO qualification FROM app.auditor_qualifications q WHERE q.tenant_id=NEW.tenant_id AND q.site_id=NEW.site_id AND q.user_id=NEW.user_id AND q.standard=parent.standard
    AND q.valid_from<=least(parent.starts_on,today) AND q.valid_until>=greatest(parent.ends_on,today)
    AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id)
    ORDER BY q.valid_until DESC,q.created_at DESC,q.id LIMIT 1;
   IF qualification.id IS NULL THEN RAISE EXCEPTION 'A valid qualification covering the remaining audit is required' USING ERRCODE='23514'; END IF;
   NEW.qualification_snapshot:=jsonb_build_object('id',qualification.id,'userId',qualification.user_id,'siteId',qualification.site_id,'standard',qualification.standard,'validFrom',qualification.valid_from,'validUntil',qualification.valid_until,'evidenceReference',qualification.evidence_reference,'assessment',qualification.assessment,'assessedBy',qualification.assessed_by,'assessorName',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=qualification.assessed_by),'auditorName',(SELECT name FROM identity.list_members(NEW.tenant_id) WHERE id=qualification.user_id),'issuedAt',qualification.created_at,'checkedAt',clock_timestamp());
  ELSIF NEW.qualification_snapshot IS NOT NULL THEN RAISE EXCEPTION 'Qualification snapshots are server generated' USING ERRCODE='23514'; END IF;
 ELSE
  IF ROW(NEW.id,NEW.tenant_id,NEW.site_id,NEW.audit_id,NEW.user_id,NEW.created_by,NEW.created_at) IS DISTINCT FROM ROW(OLD.id,OLD.tenant_id,OLD.site_id,OLD.audit_id,OLD.user_id,OLD.created_by,OLD.created_at)
   OR NEW.changed_by<>identity.actor_id() OR NEW.version<>OLD.version+1 OR NEW.change_reason IS NULL OR length(btrim(NEW.change_reason))=0
   OR NEW.status NOT IN ('active','inactive') OR NEW.qualification_snapshot IS DISTINCT FROM OLD.qualification_snapshot
  THEN RAISE EXCEPTION 'Invalid team revision' USING ERRCODE='23514'; END IF;
  IF parent.status='in_progress' THEN
   IF OLD.status<>'active' OR NEW.status<>'inactive' OR NEW.role<>OLD.role THEN RAISE EXCEPTION 'Only removal is allowed while an audit is in progress' USING ERRCODE='23514'; END IF;
  ELSIF ROW(NEW.role,NEW.status) IS NOT DISTINCT FROM ROW(OLD.role,OLD.status) THEN RAISE EXCEPTION 'Invalid team revision' USING ERRCODE='23514';
  END IF;
  IF OLD.status='inactive' AND NEW.status='active' AND (SELECT count(*) FROM app.audit_team_members WHERE tenant_id=NEW.tenant_id AND audit_id=NEW.audit_id AND status='active')>=30 THEN RAISE EXCEPTION 'Audit team limit reached' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION app.guard_audit_team_member() FROM PUBLIC;
REVOKE INSERT ON app.audit_team_members FROM sentinelle_app;
GRANT INSERT(id,tenant_id,site_id,audit_id,user_id,role,status,version,change_reason,created_by,changed_by) ON app.audit_team_members TO sentinelle_app;
