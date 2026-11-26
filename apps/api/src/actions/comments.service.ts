import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ActionComment, ActionCommentList } from '@sentinelle/contracts';
import type { Principal } from '../auth.js';
import { Database, type TenantSession } from '../database.js';
import { ActionCommentQuery, CreateActionCommentDto } from './comments.dto.js';
const columns=`c.id,c.action_id AS "actionId",c.author_id AS "authorId",u.name AS "authorName",c.body,c.created_at AS "createdAt",
 COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.recipient_id,'name',mu.name) ORDER BY mu.name,mu.id) FROM app.action_comment_mentions m JOIN identity.list_members($1) mu ON mu.id=m.recipient_id WHERE m.tenant_id=c.tenant_id AND m.comment_id=c.id),'[]'::jsonb) AS mentions`;
const joins='FROM app.action_comments c JOIN identity.list_members($1) u ON u.id=c.author_id';
@Injectable()
export class ActionCommentsService {
  constructor(private readonly database:Database) {}
  private async action(session:TenantSession,id:string):Promise<{site_id:string}> {
    const {rows}=await session.db.query<{site_id:string}>('SELECT site_id FROM app.actions WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);
    if(!rows[0])throw new NotFoundException('Action introuvable.');
    return rows[0];
  }
  list(principal:Principal,tenant:string|undefined,id:string,query:ActionCommentQuery):Promise<ActionCommentList> {
    return this.database.withTenant(principal,tenant,async session=>{
      const action=await this.action(session,id),args=[session.tenant.id,id];
      const count=await session.db.query('SELECT count(*)::int AS total FROM app.action_comments WHERE tenant_id=$1 AND action_id=$2',args);
      const {rows}=await session.db.query<ActionComment>(`SELECT ${columns} ${joins} WHERE c.tenant_id=$1 AND c.action_id=$2 ORDER BY c.created_at DESC,c.id DESC LIMIT $3 OFFSET $4`,[...args,query.limit,query.offset]);
      const candidates=await session.db.query<{id:string;name:string}>('SELECT m.id,m.name FROM identity.list_members($1) m WHERE identity.can_review_site($1,$2,m.id) ORDER BY m.name,m.id',[session.tenant.id,action.site_id]);
      return {items:rows,total:count.rows[0].total,mentionCandidates:candidates.rows};
    });
  }
  create(principal:Principal,tenant:string|undefined,id:string,input:CreateActionCommentDto):Promise<ActionComment> {
    return this.database.withTenant(principal,tenant,async session=>{
      if(!session.canWrite)throw new ForbiddenException('Seuls les responsables habilités peuvent ajouter un commentaire de suivi.');
      const action=await this.action(session,id),mentionIds=[...new Set(input.mentionIds||[])].sort();
      if(mentionIds.includes(session.actor.id))throw new BadRequestException('Vous ne pouvez pas vous mentionner vous-même.');
      if(mentionIds.length){
        const allowed=await session.db.query<{id:string}>('SELECT x.id FROM unnest($3::uuid[]) AS x(id) WHERE identity.can_review_site($1,$2,x.id)',[session.tenant.id,action.site_id,mentionIds]);
        if(allowed.rows.length!==mentionIds.length)throw new BadRequestException('Chaque personne mentionnée doit être habilitée à consulter cette action.');
      }
      const inserted=await session.db.query(`INSERT INTO app.action_comments(id,tenant_id,site_id,action_id,author_id,body,request_key)
        VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(tenant_id,action_id,author_id,request_key) DO NOTHING RETURNING id`,
        [randomUUID(),session.tenant.id,action.site_id,id,session.actor.id,input.body,input.idempotencyKey]);
      const {rows}=await session.db.query<ActionComment>(`SELECT ${columns} ${joins} WHERE c.tenant_id=$1 AND c.action_id=$2 AND c.author_id=$3 AND c.request_key=$4`,
        [session.tenant.id,id,session.actor.id,input.idempotencyKey]);
      const comment=rows[0];
      if(!comment||comment.body!==input.body)throw new ConflictException('Cette clé d’envoi correspond déjà à un autre commentaire. Utilisez une nouvelle clé pour un nouveau contenu.');
      if(!inserted.rows.length){
        const existing=await session.db.query<{recipient_id:string}>('SELECT recipient_id FROM app.action_comment_mentions WHERE tenant_id=$1 AND comment_id=$2 ORDER BY recipient_id',[session.tenant.id,comment.id]);
        const existingIds=existing.rows.map(row=>row.recipient_id).sort();
        if(existingIds.length!==mentionIds.length||existingIds.some((recipient,index)=>recipient!==mentionIds[index]))throw new ConflictException('Cette clé d’envoi correspond déjà à un autre commentaire ou à d’autres mentions. Utilisez une nouvelle clé.');
      }else if(mentionIds.length){
        await session.db.query('SELECT app.add_action_comment_mentions($1,$2,$3,$4,$5::uuid[])',[session.tenant.id,action.site_id,id,comment.id,mentionIds]);
      }
      const saved=await session.db.query<ActionComment>(`SELECT ${columns} ${joins} WHERE c.tenant_id=$1 AND c.id=$2`,[session.tenant.id,comment.id]);
      const savedIds=(saved.rows[0]?.mentions||[]).map(member=>member.id).sort();
      if(savedIds.length!==mentionIds.length||savedIds.some((recipient,index)=>recipient!==mentionIds[index]))throw new ConflictException('Cette clé d’envoi correspond déjà à un autre commentaire ou à d’autres mentions. Utilisez une nouvelle clé.');
      return saved.rows[0];
    });
  }
}
