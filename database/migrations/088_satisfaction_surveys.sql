CREATE TABLE app.satisfaction_surveys(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,site_id uuid NOT NULL,kind text NOT NULL CHECK(kind IN ('customer','collaborator')),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 300),questions jsonb NOT NULL CHECK(jsonb_typeof(questions)='array' AND jsonb_array_length(questions) BETWEEN 1 AND 30),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),closed_at timestamptz,
 UNIQUE(tenant_id,id,site_id),FOREIGN KEY(tenant_id,site_id) REFERENCES app.sites(tenant_id,id),FOREIGN KEY(tenant_id,created_by) REFERENCES identity.memberships(tenant_id,user_id),CHECK((status='open' AND closed_at IS NULL) OR (status='closed' AND closed_at IS NOT NULL)));
CREATE TABLE app.satisfaction_survey_tokens(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,survey_id uuid NOT NULL,site_id uuid NOT NULL,token_hash text NOT NULL UNIQUE CHECK(token_hash~'^[a-f0-9]{64}$'),used_at timestamptz,
 FOREIGN KEY(tenant_id,survey_id,site_id) REFERENCES app.satisfaction_surveys(tenant_id,id,site_id));
CREATE TABLE app.satisfaction_survey_responses(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),tenant_id uuid NOT NULL,survey_id uuid NOT NULL,site_id uuid NOT NULL,answers jsonb NOT NULL CHECK(jsonb_typeof(answers)='object'),submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(tenant_id,survey_id,site_id) REFERENCES app.satisfaction_surveys(tenant_id,id,site_id));
CREATE INDEX satisfaction_surveys_site_idx ON app.satisfaction_surveys(tenant_id,site_id,created_at DESC);
CREATE INDEX satisfaction_responses_summary_idx ON app.satisfaction_survey_responses(tenant_id,survey_id,submitted_at);
ALTER TABLE app.satisfaction_surveys ENABLE ROW LEVEL SECURITY;ALTER TABLE app.satisfaction_surveys FORCE ROW LEVEL SECURITY;
ALTER TABLE app.satisfaction_survey_tokens ENABLE ROW LEVEL SECURITY;ALTER TABLE app.satisfaction_survey_tokens FORCE ROW LEVEL SECURITY;
ALTER TABLE app.satisfaction_survey_responses ENABLE ROW LEVEL SECURITY;ALTER TABLE app.satisfaction_survey_responses FORCE ROW LEVEL SECURITY;
CREATE POLICY satisfaction_survey_read ON app.satisfaction_surveys FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY satisfaction_survey_insert ON app.satisfaction_surveys FOR INSERT WITH CHECK(identity.can_write_site(tenant_id,site_id) AND created_by=identity.actor_id());
CREATE POLICY satisfaction_survey_update ON app.satisfaction_surveys FOR UPDATE USING(identity.can_write_site(tenant_id,site_id)) WITH CHECK(identity.can_write_site(tenant_id,site_id));
CREATE POLICY satisfaction_token_manager ON app.satisfaction_survey_tokens FOR SELECT USING(identity.can_write_site(tenant_id,site_id));
CREATE POLICY satisfaction_response_no_direct_access ON app.satisfaction_survey_responses FOR SELECT USING(false);
CREATE FUNCTION app.guard_satisfaction_survey() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN IF OLD.questions IS DISTINCT FROM NEW.questions OR OLD.kind IS DISTINCT FROM NEW.kind OR OLD.site_id IS DISTINCT FROM NEW.site_id OR OLD.tenant_id IS DISTINCT FROM NEW.tenant_id OR OLD.title IS DISTINCT FROM NEW.title THEN RAISE EXCEPTION 'Survey content is immutable' USING ERRCODE='23514'; END IF; IF OLD.status='closed' OR NEW.status<>'closed' THEN RAISE EXCEPTION 'Survey may only be closed once' USING ERRCODE='23514'; END IF; NEW.closed_at:=clock_timestamp();RETURN NEW;END $$;
CREATE TRIGGER satisfaction_survey_immutable BEFORE UPDATE ON app.satisfaction_surveys FOR EACH ROW EXECUTE FUNCTION app.guard_satisfaction_survey();
CREATE FUNCTION app.issue_satisfaction_tokens(target_tenant uuid,target_survey uuid,amount integer) RETURNS TABLE(token text) LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE survey_site uuid; raw text; BEGIN
 IF amount<1 OR amount>500 THEN RAISE EXCEPTION 'Invalid invite count' USING ERRCODE='22023'; END IF;
 SELECT site_id INTO survey_site FROM app.satisfaction_surveys WHERE tenant_id=target_tenant AND id=target_survey AND status='open' AND identity.can_write_site(tenant_id,site_id) FOR UPDATE;
 IF survey_site IS NULL THEN RAISE EXCEPTION 'Survey unavailable' USING ERRCODE='42501'; END IF;
 IF (SELECT count(*) FROM app.satisfaction_survey_tokens WHERE tenant_id=target_tenant AND survey_id=target_survey)+amount>500 THEN RAISE EXCEPTION 'Survey invite limit reached' USING ERRCODE='22023'; END IF;
 FOR i IN 1..amount LOOP raw:=gen_random_uuid()::text; INSERT INTO app.satisfaction_survey_tokens(tenant_id,survey_id,site_id,token_hash) VALUES(target_tenant,target_survey,survey_site,encode(sha256(convert_to(raw,'UTF8')),'hex'));token:=raw;RETURN NEXT;END LOOP;
END $$;
CREATE FUNCTION app.submit_satisfaction_response(raw_token text,response jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE t app.satisfaction_survey_tokens%ROWTYPE; question_set jsonb; item jsonb; BEGIN
 IF raw_token!~'^[0-9a-f-]{36}$' OR jsonb_typeof(response)<>'object' THEN RETURN false;END IF;
 SELECT * INTO t FROM app.satisfaction_survey_tokens WHERE token_hash=encode(sha256(convert_to(raw_token,'UTF8')),'hex') AND used_at IS NULL FOR UPDATE;
 IF t.id IS NULL THEN RETURN false;END IF;
 SELECT questions INTO question_set FROM app.satisfaction_surveys WHERE tenant_id=t.tenant_id AND id=t.survey_id AND status='open' FOR SHARE;IF question_set IS NULL THEN RETURN false;END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(response))<>(SELECT jsonb_array_length(question_set)) THEN RETURN false;END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(question_set) LOOP IF NOT response ? (item->>'id') OR (response->>(item->>'id')) !~ '^[1-5]$' THEN RETURN false;END IF;END LOOP;
 INSERT INTO app.satisfaction_survey_responses(tenant_id,survey_id,site_id,answers) VALUES(t.tenant_id,t.survey_id,t.site_id,response);UPDATE app.satisfaction_survey_tokens SET used_at=clock_timestamp() WHERE id=t.id;RETURN true;
END $$;
CREATE FUNCTION app.satisfaction_survey_summary(target_tenant uuid,target_survey uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE out jsonb; response_count integer; questions_out jsonb;BEGIN
 IF NOT EXISTS(SELECT 1 FROM app.satisfaction_surveys s WHERE s.tenant_id=target_tenant AND s.id=target_survey AND identity.can_write_site(s.tenant_id,s.site_id)) THEN RAISE EXCEPTION 'Survey unavailable' USING ERRCODE='42501';END IF;
 SELECT count(*)::int INTO response_count FROM app.satisfaction_survey_responses WHERE tenant_id=target_tenant AND survey_id=target_survey;
 IF response_count<5 THEN RETURN jsonb_build_object('responses',response_count,'suppressed',true); END IF;
 SELECT jsonb_agg(jsonb_build_object('id',question_json->>'id','label',question_json->>'label','average',x.average,'distribution',x.distribution) ORDER BY n) INTO questions_out
 FROM app.satisfaction_surveys s CROSS JOIN LATERAL jsonb_array_elements(s.questions) WITH ORDINALITY j(question_json,n)
 CROSS JOIN LATERAL (SELECT round(avg((r.answers->>(question_json->>'id'))::int)::numeric,2) AS average,
   (SELECT jsonb_object_agg(score,cnt) FROM (SELECT r2.answers->>(question_json->>'id') score,count(*)::int cnt FROM app.satisfaction_survey_responses r2 WHERE r2.tenant_id=target_tenant AND r2.survey_id=target_survey GROUP BY 1) d) AS distribution
   FROM app.satisfaction_survey_responses r WHERE r.tenant_id=target_tenant AND r.survey_id=target_survey) x
 WHERE s.tenant_id=target_tenant AND s.id=target_survey;
 RETURN jsonb_build_object('responses',response_count,'suppressed',false,'questions',coalesce(questions_out,'[]'::jsonb));END $$;
REVOKE ALL ON app.satisfaction_surveys,app.satisfaction_survey_tokens,app.satisfaction_survey_responses FROM PUBLIC,sentinelle_app;
GRANT SELECT,INSERT(id,tenant_id,site_id,kind,title,questions,created_by) ON app.satisfaction_surveys TO sentinelle_app;
GRANT UPDATE(status,closed_at) ON app.satisfaction_surveys TO sentinelle_app;
GRANT SELECT ON app.satisfaction_survey_tokens TO sentinelle_app;
REVOKE ALL ON FUNCTION app.guard_satisfaction_survey(),app.issue_satisfaction_tokens(uuid,uuid,integer),app.submit_satisfaction_response(text,jsonb),app.satisfaction_survey_summary(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.issue_satisfaction_tokens(uuid,uuid,integer),app.satisfaction_survey_summary(uuid,uuid) TO sentinelle_app;
GRANT EXECUTE ON FUNCTION app.submit_satisfaction_response(text,jsonb) TO PUBLIC;
CREATE FUNCTION app.public_satisfaction_form(raw_token text) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT jsonb_build_object('title',s.title,'kind',s.kind,'questions',s.questions) FROM app.satisfaction_survey_tokens t JOIN app.satisfaction_surveys s ON s.tenant_id=t.tenant_id AND s.id=t.survey_id WHERE t.token_hash=encode(sha256(convert_to(raw_token,'UTF8')),'hex') AND t.used_at IS NULL AND s.status='open' $$;
REVOKE ALL ON FUNCTION app.public_satisfaction_form(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.public_satisfaction_form(text) TO sentinelle_app;
