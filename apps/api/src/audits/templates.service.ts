import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuditTemplate, AuditTemplateControlEvent, AuditTemplateList, AuditTemplateShare, AuditTemplateShareEvent, AuditTemplateUse } from '@sentinelle/contracts';
import type { Principal } from '../auth.js';
import { Database, type TenantSession } from '../database.js';
import { AuditTemplateLifecycleDto, AuditTemplateQuery, AuditTemplateShareDecisionDto, AuditTemplateShareDto, PublishAuditTemplateDto } from './templates.dto.js';
export const templateColumns=`id,site_id AS "siteId",code,number,title,standard,change_note AS "changeNote",checklist,
  content_sha256 AS "contentSha256",created_by AS "createdBy",created_at AS "createdAt",lifecycle_status AS "lifecycleStatus",control_revision AS "controlRevision",lifecycle_reason AS "lifecycleReason",source_site_id AS "sourceSiteId",is_shared AS "isShared",share_id AS "shareId"`;
const templateScope=`SELECT t.*,coalesce(c.status,'active') AS lifecycle_status,coalesce(c.revision,0) AS control_revision,c.reason AS lifecycle_reason
 ,t.site_id AS source_site_id,false AS is_shared,NULL::uuid AS share_id FROM app.audit_templates t LEFT JOIN app.audit_template_controls c ON c.tenant_id=t.tenant_id AND c.site_id=t.site_id AND c.code=t.code`;
export async function templateUses(session:TenantSession,auditId:string):Promise<AuditTemplateUse[]> {
  const {rows}=await session.db.query<AuditTemplateUse>(`SELECT u.id,u.template_id AS "templateId",t.site_id AS "sourceSiteId",u.site_id AS "targetSiteId",t.code,t.number,t.title,t.content_sha256 AS "contentSha256",
    u.applied_revision AS "appliedRevision",u.applied_by AS "appliedBy",u.applied_at AS "appliedAt"
    FROM app.audit_template_uses u JOIN app.audit_templates t ON t.tenant_id=u.tenant_id AND t.id=u.template_id
    WHERE u.tenant_id=$1 AND u.audit_id=$2 ORDER BY u.applied_revision DESC`,[session.tenant.id,auditId]);
  return rows;
}
@Injectable()
export class AuditTemplatesService {
  constructor(private readonly database:Database) {}
  private access(session:TenantSession) {if(!session.canWrite)throw new ForbiddenException('Les modèles d’audit sont réservés aux responsables habilités.');}
  list(principal:Principal,tenant:string|undefined,query:AuditTemplateQuery):Promise<AuditTemplateList> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const latest=`WITH candidates AS (
        SELECT t.*,coalesce(c.status,'active') AS lifecycle_status,coalesce(c.revision,0) AS control_revision,c.reason AS lifecycle_reason,t.site_id AS source_site_id,false AS is_shared,NULL::uuid AS share_id
        FROM app.audit_templates t LEFT JOIN app.audit_template_controls c ON c.tenant_id=t.tenant_id AND c.site_id=t.site_id AND c.code=t.code WHERE t.tenant_id=$1 AND t.site_id=$2
        UNION ALL
        SELECT t.*,coalesce(c.status,'active'),coalesce(c.revision,0),c.reason,t.site_id,true,sh.id
        FROM app.audit_template_shares sh JOIN app.audit_templates t ON t.tenant_id=sh.tenant_id AND t.id=sh.template_id AND t.site_id=sh.source_site_id
        LEFT JOIN app.audit_template_controls c ON c.tenant_id=t.tenant_id AND c.site_id=t.site_id AND c.code=t.code
        WHERE sh.tenant_id=$1 AND sh.target_site_id=$2 AND sh.status='active' AND NOT EXISTS(SELECT 1 FROM app.audit_templates local WHERE local.tenant_id=$1 AND local.site_id=$2 AND local.code=t.code)
      ), latest AS (SELECT DISTINCT ON (code,source_site_id) * FROM candidates ORDER BY code,source_site_id,is_shared,number DESC)`;
      const where=`WHERE ($3::text='' OR standard=$3) AND ($4::text='' OR strpos(lower(code||' '||title),lower($4))>0)`;
      const args=[session.tenant.id,query.siteId,query.standard||'',query.search||''];
      const count=await session.db.query(`${latest} SELECT count(*)::int AS total FROM latest ${where}`,args);
      const {rows}=await session.db.query<AuditTemplate>(`${latest} SELECT ${templateColumns} FROM latest ${where} ORDER BY code LIMIT $5 OFFSET $6`,[...args,query.limit,query.offset]);
      const shares=rows.length?await session.db.query<AuditTemplateShare>(`SELECT sh.id,sh.template_id AS "templateId",sh.target_site_id AS "targetSiteId",s.name AS "targetSiteName",sh.status,sh.revision,sh.reason,sh.changed_by AS "changedBy",sh.updated_at AS "updatedAt" FROM app.audit_template_shares sh LEFT JOIN app.sites s ON s.tenant_id=sh.tenant_id AND s.id=sh.target_site_id WHERE sh.tenant_id=$1 AND sh.template_id=ANY($2::uuid[]) ORDER BY s.name NULLS LAST,sh.target_site_id`,[session.tenant.id,rows.filter(t=>!t.isShared).map(t=>t.id)]):{rows:[] as AuditTemplateShare[]};
      return {items:rows.map(template=>({...template,shares:shares.rows.filter(share=>share.templateId===template.id)})),total:count.rows[0].total};
    });
  }
  versions(principal:Principal,tenant:string|undefined,id:string):Promise<AuditTemplate[]> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const source=await session.db.query('SELECT site_id,code FROM app.audit_templates WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);
      if(!source.rows[0])throw new NotFoundException('Modèle introuvable.');
      const {rows}=await session.db.query<AuditTemplate>(`WITH versions AS (${templateScope}) SELECT ${templateColumns} FROM versions WHERE tenant_id=$1 AND site_id=$2 AND code=$3 ORDER BY number DESC LIMIT 100`,[session.tenant.id,source.rows[0].site_id,source.rows[0].code]);
      return rows;
    });
  }
  lifecycle(principal:Principal,tenant:string|undefined,id:string,input:AuditTemplateLifecycleDto):Promise<AuditTemplate>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const source=await session.db.query<{siteId:string;code:string;revision:number;status:string}>(`SELECT t.site_id AS "siteId",t.code,coalesce(c.revision,0) AS revision,coalesce(c.status,'active') AS status FROM app.audit_templates t LEFT JOIN app.audit_template_controls c ON c.tenant_id=t.tenant_id AND c.site_id=t.site_id AND c.code=t.code WHERE t.tenant_id=$1 AND t.id=$2`,[session.tenant.id,id]);
      if(!source.rows[0])throw new NotFoundException('Modèle introuvable.');
      const {siteId,code,revision,status}=source.rows[0];
      await session.db.query("SELECT pg_advisory_xact_lock(hashtextextended('audit-template:'||$1::uuid::text||':'||$2::uuid::text||':'||$3::text,0))",[session.tenant.id,siteId,code]);
      if(revision!==input.expectedRevision)throw new ConflictException('L’état du modèle a changé. Actualisez avant de recommencer.');
      const target=input.operation==='retire'?'retired':'active';
      if((input.operation==='retire'&&status==='retired')||(input.operation==='restore'&&status==='active'))throw new ConflictException('Le modèle est déjà dans cet état.');
      if(status==='active'){
        await session.db.query(`INSERT INTO app.audit_template_controls(tenant_id,site_id,code,status,revision,reason,changed_by) VALUES($1,$2,$3,'retired',1,$4,$5)`,[session.tenant.id,siteId,code,input.reason,session.actor.id]);
      }else{
        const changed=await session.db.query(`UPDATE app.audit_template_controls SET status=$4,revision=revision+1,reason=$5,changed_by=$6,updated_at=clock_timestamp() WHERE tenant_id=$1 AND site_id=$2 AND code=$3 AND revision=$7 RETURNING revision`,[session.tenant.id,siteId,code,target,input.reason,session.actor.id,input.expectedRevision]);
        if(!changed.rowCount)throw new ConflictException('L’état du modèle a changé. Actualisez avant de recommencer.');
      }
      const {rows}=await session.db.query<AuditTemplate>(`WITH versions AS (${templateScope}) SELECT ${templateColumns} FROM versions WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id]);
      return rows[0];
    });
  }
  lifecycleHistory(principal:Principal,tenant:string|undefined,id:string):Promise<AuditTemplateControlEvent[]>{
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);const source=await session.db.query('SELECT site_id,code FROM app.audit_templates WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);
      if(!source.rowCount)throw new NotFoundException('Modèle introuvable.');
      const {rows}=await session.db.query<AuditTemplateControlEvent>(`SELECT id,code,actor_id AS "actorId",operation,occurred_at AS "occurredAt",reason,before_data AS "before",after_data AS "after" FROM app.audit_template_control_events WHERE tenant_id=$1 AND site_id=$2 AND code=$3 ORDER BY occurred_at DESC,id LIMIT 100`,[session.tenant.id,source.rows[0].site_id,source.rows[0].code]);return rows;
    });
  }
  shares(principal:Principal,tenant:string|undefined,id:string):Promise<AuditTemplateShare[]>{return this.database.withTenant(principal,tenant,async session=>{this.access(session);const source=await session.db.query('SELECT id FROM app.audit_templates WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);if(!source.rowCount)throw new NotFoundException('Modèle introuvable.');const {rows}=await session.db.query<AuditTemplateShare>(`SELECT sh.id,sh.template_id AS "templateId",sh.target_site_id AS "targetSiteId",s.name AS "targetSiteName",sh.status,sh.revision,sh.reason,sh.changed_by AS "changedBy",sh.updated_at AS "updatedAt" FROM app.audit_template_shares sh JOIN app.sites s ON s.tenant_id=sh.tenant_id AND s.id=sh.target_site_id WHERE sh.tenant_id=$1 AND sh.template_id=$2 ORDER BY s.name`,[session.tenant.id,id]);return rows;});}
  share(principal:Principal,tenant:string|undefined,id:string,input:AuditTemplateShareDto):Promise<AuditTemplateShare>{return this.database.withTenant(principal,tenant,async session=>{this.access(session);const source=await session.db.query<{siteId:string;code:string;status:string}>(`SELECT t.site_id AS "siteId",t.code,coalesce(c.status,'active') AS status FROM app.audit_templates t LEFT JOIN app.audit_template_controls c ON c.tenant_id=t.tenant_id AND c.site_id=t.site_id AND c.code=t.code WHERE t.tenant_id=$1 AND t.id=$2`,[session.tenant.id,id]);if(!source.rowCount)throw new NotFoundException('Modèle introuvable.');if(source.rows[0].status==='retired')throw new ConflictException('Un modèle retiré ne peut pas être partagé.');if(source.rows[0].siteId===input.targetSiteId)throw new BadRequestException('Choisissez un autre site de la même entreprise.');const access=await session.db.query('SELECT identity.can_write_site($1,$2) AND identity.can_write_site($1,$3) AS allowed',[session.tenant.id,source.rows[0].siteId,input.targetSiteId]);if(!access.rows[0]?.allowed)throw new ForbiddenException('Vous devez gérer le site source et le site destinataire.');await session.db.query("SELECT pg_advisory_xact_lock(hashtextextended('audit-template:'||$1::uuid::text||':'||$2::uuid::text||':'||$3::text,0))",[session.tenant.id,source.rows[0].siteId,source.rows[0].code]);const existing=await session.db.query<{id:string;revision:number;status:string}>(`SELECT id,revision,status FROM app.audit_template_shares WHERE tenant_id=$1 AND template_id=$2 AND target_site_id=$3 FOR UPDATE`,[session.tenant.id,id,input.targetSiteId]);if(existing.rows[0]?.status==='active')throw new ConflictException('Cette version est déjà partagée avec ce site.');let shareId=existing.rows[0]?.id;if(existing.rows[0])await session.db.query(`UPDATE app.audit_template_shares SET status='active',revision=revision+1,reason=$4,changed_by=$5,updated_at=clock_timestamp() WHERE tenant_id=$1 AND id=$2 AND revision=$3`,[session.tenant.id,shareId,existing.rows[0].revision,input.reason,session.actor.id]);else{shareId=randomUUID();await session.db.query(`INSERT INTO app.audit_template_shares(id,tenant_id,source_site_id,target_site_id,template_id,status,reason,changed_by) VALUES($1,$2,$3,$4,$5,'active',$6,$7)`,[shareId,session.tenant.id,source.rows[0].siteId,input.targetSiteId,id,input.reason,session.actor.id]);}const {rows}=await session.db.query<AuditTemplateShare>(`SELECT sh.id,sh.template_id AS "templateId",sh.target_site_id AS "targetSiteId",s.name AS "targetSiteName",sh.status,sh.revision,sh.reason,sh.changed_by AS "changedBy",sh.updated_at AS "updatedAt" FROM app.audit_template_shares sh LEFT JOIN app.sites s ON s.tenant_id=sh.tenant_id AND s.id=sh.target_site_id WHERE sh.tenant_id=$1 AND sh.id=$2`,[session.tenant.id,shareId]);return rows[0];});}
  decideShare(principal:Principal,tenant:string|undefined,id:string,input:AuditTemplateShareDecisionDto):Promise<AuditTemplateShare>{return this.database.withTenant(principal,tenant,async session=>{this.access(session);const key=await session.db.query<{sourceSiteId:string;code:string}>(`SELECT sh.source_site_id AS "sourceSiteId",t.code FROM app.audit_template_shares sh JOIN app.audit_templates t ON t.tenant_id=sh.tenant_id AND t.id=sh.template_id WHERE sh.tenant_id=$1 AND sh.id=$2`,[session.tenant.id,id]);if(!key.rowCount)throw new NotFoundException('Partage introuvable.');await session.db.query("SELECT pg_advisory_xact_lock(hashtextextended('audit-template:'||$1::uuid::text||':'||$2::uuid::text||':'||$3::text,0))",[session.tenant.id,key.rows[0].sourceSiteId,key.rows[0].code]);const target=input.operation==='revoke'?'revoked':'active';const result=await session.db.query(`UPDATE app.audit_template_shares SET status=$3,revision=revision+1,reason=$4,changed_by=$5,updated_at=clock_timestamp() WHERE tenant_id=$1 AND id=$2 AND revision=$6 AND status<>$3 RETURNING id`,[session.tenant.id,id,target,input.reason,session.actor.id,input.expectedRevision]);if(!result.rowCount)throw new ConflictException('Le partage a changé ou cette action est déjà faite.');const {rows}=await session.db.query<AuditTemplateShare>(`SELECT sh.id,sh.template_id AS "templateId",sh.target_site_id AS "targetSiteId",s.name AS "targetSiteName",sh.status,sh.revision,sh.reason,sh.changed_by AS "changedBy",sh.updated_at AS "updatedAt" FROM app.audit_template_shares sh JOIN app.sites s ON s.tenant_id=sh.tenant_id AND s.id=sh.target_site_id WHERE sh.tenant_id=$1 AND sh.id=$2`,[session.tenant.id,id]);return rows[0];});}
  shareHistory(principal:Principal,tenant:string|undefined,id:string):Promise<AuditTemplateShareEvent[]>{return this.database.withTenant(principal,tenant,async session=>{this.access(session);const {rows}=await session.db.query<AuditTemplateShareEvent>(`SELECT e.id,e.share_id AS "shareId",e.actor_id AS "actorId",e.operation,e.occurred_at AS "occurredAt",e.reason,e.before_data AS "before",e.after_data AS "after" FROM app.audit_template_share_events e WHERE e.tenant_id=$1 AND e.share_id=$2 ORDER BY e.occurred_at DESC,e.id LIMIT 100`,[session.tenant.id,id]);return rows;});}
  publish(principal:Principal,tenant:string|undefined,input:PublishAuditTemplateDto):Promise<AuditTemplate> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const site=await session.db.query('SELECT id FROM app.sites WHERE tenant_id=$1 AND id=$2',[session.tenant.id,input.siteId]);
      if(!site.rowCount)throw new BadRequestException('Site non disponible.');
      await session.db.query("SELECT pg_advisory_xact_lock(hashtextextended('audit-template:'||$1::uuid::text||':'||$2::uuid::text||':'||$3::text,0))",[session.tenant.id,input.siteId,input.code]);
      const lifecycle=await session.db.query("SELECT status FROM app.audit_template_controls WHERE tenant_id=$1 AND site_id=$2 AND code=$3",[session.tenant.id,input.siteId,input.code]);
      if(lifecycle.rows[0]?.status==='retired')throw new ConflictException('Ce modèle est retiré. Restaurez-le avant de publier une nouvelle version.');
      const current=await session.db.query('SELECT coalesce(max(number),0)::int AS number FROM app.audit_templates WHERE tenant_id=$1 AND site_id=$2 AND code=$3',[session.tenant.id,input.siteId,input.code]);
      if(current.rows[0].number!==input.expectedVersion)throw new ConflictException('Une autre version de ce modèle existe. Actualisez avant de publier.');
      const checklist=input.questions.map(question=>({id:randomUUID(),clause:question.clause,question:question.question,result:'pending',evidence:''}));
      const id=randomUUID();
      await session.db.query(`INSERT INTO app.audit_templates(id,tenant_id,site_id,code,number,title,standard,change_note,checklist,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,[id,session.tenant.id,input.siteId,input.code,input.expectedVersion+1,input.title,input.standard,input.changeNote,JSON.stringify(checklist),session.actor.id]);
      const {rows}=await session.db.query<AuditTemplate>(`WITH versions AS (${templateScope}) SELECT ${templateColumns} FROM versions WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id]);
      return rows[0];
    });
  }
}
