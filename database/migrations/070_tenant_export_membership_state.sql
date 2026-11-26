DROP FUNCTION identity.export_members(uuid);

CREATE OR REPLACE FUNCTION identity.can_export_tenant(target_tenant uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT $1=identity.tenant_id() AND EXISTS(
    SELECT 1 FROM identity.memberships m
    WHERE m.tenant_id=$1 AND m.user_id=identity.actor_id() AND m.role='admin' AND m.all_sites AND m.enabled
  )
$$;

CREATE FUNCTION identity.export_members(target_tenant uuid)
RETURNS TABLE(id uuid,name text,role text,all_sites boolean,site_ids uuid[],enabled boolean,revision integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT u.id,u.name,m.role,m.all_sites,
    coalesce(array_agg(g.site_id ORDER BY g.site_id) FILTER(WHERE g.site_id IS NOT NULL),'{}'::uuid[]),
    m.enabled,m.revision
  FROM identity.memberships m JOIN identity.users u ON u.id=m.user_id
  LEFT JOIN identity.site_grants g ON g.tenant_id=m.tenant_id AND g.user_id=m.user_id
  WHERE m.tenant_id=$1 AND identity.can_export_tenant($1)
  GROUP BY u.id,u.name,m.role,m.all_sites,m.enabled,m.revision
  ORDER BY u.name,u.id
$$;

REVOKE ALL ON FUNCTION identity.can_export_tenant(uuid),identity.export_members(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION identity.can_export_tenant(uuid),identity.export_members(uuid) TO sentinelle_app;
