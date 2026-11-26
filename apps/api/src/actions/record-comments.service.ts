import { BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { RecordComment,RecordCommentList } from '@sentinelle/contracts';
import type { Principal } from '../auth.js';
import { Database,type TenantSession } from '../database.js';
import { ActionCommentQuery,CreateRecordCommentDto } from './comments.dto.js';

const targetTables={report:'reports',risk:'risks',obligation:'obligations',audit:'audits',control_test:'control_tests',process:'processes',document:'documents',context_review:'context_reviews',context_factor:'context_factors',interested_party:'interested_parties',process_indicator:'process_indicators',audit_programme:'audit_programmes',audit_template:'audit_templates'} as const;
type RecordCommentTarget=keyof typeof targetTables;
const columns=`c.id,c.target_type AS "targetType",c.target_id AS "targetId",c.author_id AS "authorId",u.name AS "authorName",c.body,c.created_at AS "createdAt",
 COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.recipient_id,'name',mu.name) ORDER BY mu.name,mu.id) FROM app.record_comment_mentions m JOIN identity.list_members($1) mu ON mu.id=m.recipient_id WHERE m.tenant_id=c.tenant_id AND m.comment_id=c.id),'[]'::jsonb) AS mentions`;
const joins='FROM app.record_comments c JOIN identity.list_members($1) u ON u.id=c.author_id';

@Injectable()
export class RecordCommentsService {
  constructor(private readonly database:Database){}
  private targetType(value:string):RecordCommentTarget {if(Object.hasOwn(targetTables,value))return value as RecordCommentTarget;throw new BadRequestException('Type de dossier non pris en charge.');}
  private async parent(session:TenantSession,type:RecordCommentTarget,id:string):Promise<{site_id:string}>{
    const table=targetTables[type];
    const {rows}=await session.db.query<{site_id:string}>(`SELECT site_id FROM app.${table} WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id]);
    if(!rows[0])throw new NotFoundException('Dossier introuvable ou inaccessible.');return rows[0];
  }
  list(principal:Principal,tenant:string|undefined,targetType:string,targetId:string,query:ActionCommentQuery):Promise<RecordCommentList>{
    return this.database.withTenant(principal,tenant,async session=>{
      const type=this.targetType(targetType),parent=await this.parent(session,type,targetId);
      const args=[session.tenant.id,type,targetId];
      const count=await session.db.query('SELECT count(*)::int AS total FROM app.record_comments WHERE tenant_id=$1 AND target_type=$2 AND target_id=$3',args);
      const {rows}=await session.db.query<RecordComment>(`SELECT ${columns} ${joins} WHERE c.tenant_id=$1 AND c.target_type=$2 AND c.target_id=$3 ORDER BY c.created_at DESC,c.id DESC LIMIT $4 OFFSET $5`,[...args,query.limit,query.offset]);
      const candidates=await session.db.query<{id:string;name:string}>('SELECT m.id,m.name FROM identity.list_members($1) m WHERE identity.can_review_site($1,$2,m.id) ORDER BY m.name,m.id',[session.tenant.id,parent.site_id]);
      return {items:rows,total:count.rows[0].total,mentionCandidates:candidates.rows};
    });
  }
  create(principal:Principal,tenant:string|undefined,targetType:string,targetId:string,input:CreateRecordCommentDto):Promise<RecordComment>{
    return this.database.withTenant(principal,tenant,async session=>{
      if(!session.canWrite)throw new ForbiddenException('Seuls les responsables habilités peuvent commenter ce dossier.');
      const type=this.targetType(targetType),parent=await this.parent(session,type,targetId),mentionIds=[...new Set(input.mentionIds||[])].sort();
      if(mentionIds.includes(session.actor.id))throw new BadRequestException('Vous ne pouvez pas vous mentionner vous-même.');
      if(mentionIds.length>20)throw new BadRequestException('Vous pouvez mentionner 20 membres au maximum.');
      if(mentionIds.length){
        const allowed=await session.db.query<{id:string}>('SELECT x.id FROM unnest($3::uuid[]) AS x(id) WHERE identity.can_review_site($1,$2,x.id)',[session.tenant.id,parent.site_id,mentionIds]);
        if(allowed.rows.length!==mentionIds.length)throw new BadRequestException('Chaque personne mentionnée doit être habilitée à consulter ce dossier.');
      }
      const inserted=await session.db.query(`INSERT INTO app.record_comments(id,tenant_id,site_id,target_type,target_id,author_id,body,request_key)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(tenant_id,target_type,target_id,author_id,request_key) DO NOTHING RETURNING id`,
        [randomUUID(),session.tenant.id,parent.site_id,type,targetId,session.actor.id,input.body,input.idempotencyKey]);
      const {rows}=await session.db.query<RecordComment>(`SELECT ${columns} ${joins} WHERE c.tenant_id=$1 AND c.target_type=$2 AND c.target_id=$3 AND c.author_id=$4 AND c.request_key=$5`,
        [session.tenant.id,type,targetId,session.actor.id,input.idempotencyKey]);
      const comment=rows[0];
      if(!comment||comment.body!==input.body)throw new ConflictException('Cette clé d’envoi correspond déjà à un autre commentaire. Utilisez une nouvelle clé pour un nouveau contenu.');
      if(!inserted.rows.length){
        const existing=await session.db.query<{recipient_id:string}>('SELECT recipient_id FROM app.record_comment_mentions WHERE tenant_id=$1 AND comment_id=$2 ORDER BY recipient_id',[session.tenant.id,comment.id]);
        const existingIds=existing.rows.map(row=>row.recipient_id).sort();
        if(existingIds.length!==mentionIds.length||existingIds.some((id,index)=>id!==mentionIds[index]))throw new ConflictException('Cette clé d’envoi correspond déjà à un autre commentaire ou à d’autres mentions. Utilisez une nouvelle clé.');
      }else if(mentionIds.length){
        await session.db.query(`INSERT INTO app.record_comment_mentions(id,tenant_id,site_id,comment_id,recipient_id,actor_id)
          SELECT gen_random_uuid(),$1,$2,$3,x.id,$4 FROM unnest($5::uuid[]) AS x(id) ON CONFLICT(tenant_id,comment_id,recipient_id) DO NOTHING`,[session.tenant.id,parent.site_id,comment.id,session.actor.id,mentionIds]);
      }
      const saved=await session.db.query<RecordComment>(`SELECT ${columns} ${joins} WHERE c.tenant_id=$1 AND c.id=$2`,[session.tenant.id,comment.id]);
      const savedIds=(saved.rows[0]?.mentions||[]).map(m=>m.id).sort();
      if(savedIds.length!==mentionIds.length||savedIds.some((id,index)=>id!==mentionIds[index]))throw new ConflictException('Cette clé d’envoi correspond déjà à un autre commentaire ou à d’autres mentions. Utilisez une nouvelle clé.');
      return saved.rows[0];
    });
  }
}
