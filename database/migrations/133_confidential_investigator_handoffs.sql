CREATE FUNCTION app.is_ethics_confidential_investigator(target_tenant uuid,target_case uuid,target_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=target_tenant AND m.case_id=target_case AND m.user_id=target_user)
$$;
REVOKE ALL ON FUNCTION app.is_ethics_confidential_investigator(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.is_ethics_confidential_investigator(uuid,uuid,uuid) TO sentinelle_app;
DROP POLICY ethics_confidential_member_assign ON app.ethics_confidential_case_members;
CREATE POLICY ethics_confidential_member_assign ON app.ethics_confidential_case_members FOR INSERT WITH CHECK(
 assigned_by=identity.actor_id() AND identity.can_review_site(tenant_id,site_id,user_id) AND EXISTS(
  SELECT 1 FROM app.ethics_confidential_cases c WHERE c.tenant_id=ethics_confidential_case_members.tenant_id
   AND c.id=ethics_confidential_case_members.case_id AND c.site_id=ethics_confidential_case_members.site_id
   AND (c.reporter_id=identity.actor_id() OR app.is_ethics_confidential_investigator(c.tenant_id,c.id,identity.actor_id()))));
