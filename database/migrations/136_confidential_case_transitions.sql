CREATE FUNCTION app.ethics_confidential_status_transition_allowed(current_status text,next_status text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT (current_status='received' AND next_status='triage')
  OR (current_status='triage' AND next_status IN('received','investigation','closed'))
  OR (current_status='investigation' AND next_status IN('triage','closed'))
$$;
REVOKE ALL ON FUNCTION app.ethics_confidential_status_transition_allowed(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.ethics_confidential_status_transition_allowed(text,text) TO sentinelle_app;

CREATE OR REPLACE FUNCTION app.guard_ethics_confidential_case() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.tenant_id<>OLD.tenant_id OR NEW.site_id<>OLD.site_id OR NEW.reporter_id IS DISTINCT FROM OLD.reporter_id OR NEW.title<>OLD.title OR NEW.category<>OLD.category OR NEW.description<>OLD.description THEN
  RAISE EXCEPTION 'Confidential report details cannot be rewritten' USING ERRCODE='23514';
 END IF;
 IF OLD.reporter_access_active=false AND NEW.reporter_access_active=true THEN RAISE EXCEPTION 'Reporter access revocation is permanent' USING ERRCODE='23514'; END IF;
 IF OLD.status='closed' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.closure_conclusion IS DISTINCT FROM OLD.closure_conclusion) THEN
  RAISE EXCEPTION 'Closed confidential reports cannot be reopened or edited' USING ERRCODE='23514';
 END IF;
 IF NEW.status IS DISTINCT FROM OLD.status AND NOT app.ethics_confidential_status_transition_allowed(OLD.status,NEW.status) THEN
  RAISE EXCEPTION 'Confidential report status transition is not allowed' USING ERRCODE='23514';
 END IF;
 IF OLD.status<>'closed' AND NEW.status='closed' AND (NEW.closure_conclusion IS NULL OR btrim(NEW.closure_conclusion)='') THEN
  RAISE EXCEPTION 'A closure conclusion is required' USING ERRCODE='23514';
 END IF;
 IF NEW.status<>OLD.status OR NEW.reporter_access_active<>OLD.reporter_access_active THEN NEW.revision:=OLD.revision+1;NEW.updated_at:=clock_timestamp();
 ELSE NEW.revision:=OLD.revision;NEW.updated_at:=OLD.updated_at; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.guard_ethics_confidential_case() FROM PUBLIC,sentinelle_app;
