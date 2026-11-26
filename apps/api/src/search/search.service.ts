import { Injectable } from '@nestjs/common';
import type { GlobalSearchResponse } from '@sentinelle/contracts';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';
import { GlobalSearchQuery } from './dto.js';

@Injectable()
export class GlobalSearchService {
  constructor(private readonly database:Database){}
  query(principal:Principal,tenant:string|undefined,query:GlobalSearchQuery):Promise<GlobalSearchResponse>{
    return this.database.withTenant(principal,tenant,async session=>{
      const q=query.q.trim();
      if(q.length<2)return {items:[]};
      const {rows}=await session.db.query<GlobalSearchResponse['items'][number]>(`WITH hits AS (
        SELECT 'action'::text AS kind,a.id,a.title,a.origin AS detail,s.name AS "siteName",a.updated_at AS "updatedAt"
        FROM app.actions a JOIN app.sites s ON s.tenant_id=a.tenant_id AND s.id=a.site_id
        WHERE a.tenant_id=$1 AND ($2::uuid IS NULL OR a.site_id=$2)
          AND strpos(lower(a.title||' '||a.origin),lower($3))>0
        UNION ALL
        SELECT 'report'::text,r.id,r.title,
          CASE r.kind WHEN 'near_miss' THEN 'Presque-accident' WHEN 'nonconformity' THEN 'Non-conformité' WHEN 'complaint' THEN 'Réclamation' ELSE 'Incident' END,
          s.name,r.updated_at
        FROM app.reports r JOIN app.sites s ON s.tenant_id=r.tenant_id AND s.id=r.site_id
        WHERE r.tenant_id=$1 AND ($2::uuid IS NULL OR r.site_id=$2)
          AND strpos(lower(r.title||' '||r.kind||' '||CASE r.kind
            WHEN 'near_miss' THEN 'Presque-accident' WHEN 'nonconformity' THEN 'Non-conformité'
            WHEN 'complaint' THEN 'Réclamation' ELSE 'Incident' END),lower($3))>0
        UNION ALL
        SELECT 'audit'::text,a.id,a.title,a.standard,s.name,a.updated_at
        FROM app.audits a JOIN app.sites s ON s.tenant_id=a.tenant_id AND s.id=a.site_id
        WHERE $4::boolean AND a.tenant_id=$1 AND ($2::uuid IS NULL OR a.site_id=$2)
          AND strpos(lower(a.title||' '||a.standard),lower($3))>0
        UNION ALL
        SELECT 'document'::text,d.id,d.title||' · '||d.code,v.status,s.name,d.updated_at
        FROM app.documents d JOIN app.sites s ON s.tenant_id=d.tenant_id AND s.id=d.site_id
        JOIN LATERAL (SELECT version.status FROM app.document_versions version WHERE version.tenant_id=d.tenant_id
          AND version.document_id=d.id ORDER BY version.number DESC LIMIT 1) v ON true
        WHERE d.tenant_id=$1 AND ($2::uuid IS NULL OR d.site_id=$2)
          AND strpos(lower(d.title||' '||d.code),lower($3))>0
      ) SELECT kind,id::text,title,detail,"siteName","updatedAt" FROM hits ORDER BY "updatedAt" DESC,id LIMIT 12`,
      [session.tenant.id,query.siteId||null,q,session.canWrite]);
      return {items:rows};
    });
  }
}
