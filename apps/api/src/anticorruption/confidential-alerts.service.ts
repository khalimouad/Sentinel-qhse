import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,HttpException,HttpStatus} from '@nestjs/common';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import type {Principal} from '../auth.js';
import {Database} from '../database.js';
import {AssignConfidentialAlertInvestigatorDto,ConfidentialAlertQuery,CreateConfidentialAlertDto,CreateConfidentialAlertNoteDto,RevokeConfidentialAlertReporterDto,UpdateConfidentialAlertDto,CreateConfidentialIntakeLinkDto,RevokeConfidentialIntakeLinkDto,SubmitAnonymousConfidentialAlertDto,AnonymousConfidentialFollowupDto,AnonymousConfidentialReplyDto} from './confidential-alerts.dto.js';

@Injectable() export class ConfidentialAlertsService {
 constructor(private readonly database:Database){}
 list(principal:Principal,tenant:string|undefined,query:ConfidentialAlertQuery){return this.database.withTenant(principal,tenant,async session=>{
  const count=await session.db.query<{total:number}>('SELECT count(*)::int AS total FROM app.ethics_confidential_cases WHERE tenant_id=$1',[session.tenant.id]);
  const {rows}=await session.db.query(`SELECT c.id,c.site_id AS "siteId",s.name AS "siteName",c.title,c.category,c.status,c.closure_conclusion AS "closureConclusion",c.reporter_access_active AS "reporterAccessActive",c.reporter_access_code_expires_at AS "reporterAccessCodeExpiresAt",(c.reporter_id IS NULL) AS "isAnonymous",c.revision,c.created_at AS "createdAt",c.updated_at AS "updatedAt",(c.reporter_id=$2) AS "isReporter" FROM app.ethics_confidential_cases c JOIN app.sites s ON s.tenant_id=c.tenant_id AND s.id=c.site_id WHERE c.tenant_id=$1 ORDER BY c.updated_at DESC,c.id DESC LIMIT $3 OFFSET $4`,[session.tenant.id,session.actor.id,query.limit,query.offset]);
  return {items:rows,total:count.rows[0].total};
 });}
 create(principal:Principal,tenant:string|undefined,input:CreateConfidentialAlertDto){return this.database.withTenant(principal,tenant,async session=>{
  const eligible=await session.db.query('SELECT identity.has_site_access($1,$2) AS site,identity.can_review_site($1,$2,$3) AS investigator',[session.tenant.id,input.siteId,input.investigatorId]);
  if(!eligible.rows[0]?.site)throw new BadRequestException('Site introuvable ou non accessible.');
  if(!eligible.rows[0]?.investigator)throw new BadRequestException('L’enquêteur doit être habilité sur ce site.');
  if(input.investigatorId===session.actor.id)throw new BadRequestException('Un déclarant ne peut pas enquêter sur son propre signalement.');
  const id=randomUUID();
  await session.db.query('INSERT INTO app.ethics_confidential_cases(id,tenant_id,site_id,title,category,description,reporter_id) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,session.tenant.id,input.siteId,input.title,input.category,input.description,session.actor.id]);
  await session.db.query('INSERT INTO app.ethics_confidential_case_members(tenant_id,site_id,case_id,user_id,assigned_by) VALUES($1,$2,$3,$4,$5)',[session.tenant.id,input.siteId,id,input.investigatorId,session.actor.id]);
  await session.db.query(`INSERT INTO app.ethics_confidential_case_events(tenant_id,site_id,case_id,actor_id,operation,note) VALUES($1,$2,$3,$4,'submitted','Signalement reçu dans le canal confidentiel'),($1,$2,$3,$4,'investigator_assigned','Enquêteur habilité affecté')`,[session.tenant.id,input.siteId,id,session.actor.id]);
  return this.detailIn(session,id);
 });}
 detail(principal:Principal,tenant:string|undefined,id:string){return this.database.withTenant(principal,tenant,session=>this.detailIn(session,id));}
 private async detailIn(session:{db:import('pg').PoolClient;tenant:{id:string};actor:{id:string}},id:string){
  const {rows}=await session.db.query(`SELECT c.id,c.site_id AS "siteId",s.name AS "siteName",c.title,c.category,c.description,c.status,c.closure_conclusion AS "closureConclusion",c.reporter_access_active AS "reporterAccessActive",c.reporter_access_code_expires_at AS "reporterAccessCodeExpiresAt",(c.reporter_id IS NULL) AS "isAnonymous",c.revision,c.created_at AS "createdAt",c.updated_at AS "updatedAt",(c.reporter_id=$3) AS "isReporter",coalesce((SELECT jsonb_agg(jsonb_build_object('userId',m.user_id,'name',u.name,'assignedAt',m.assigned_at) ORDER BY u.name) FROM app.ethics_confidential_case_members m JOIN identity.list_members($1) u ON u.id=m.user_id WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id),'[]'::jsonb) AS investigators FROM app.ethics_confidential_cases c JOIN app.sites s ON s.tenant_id=c.tenant_id AND s.id=c.site_id WHERE c.tenant_id=$1 AND c.id=$2`,[session.tenant.id,id,session.actor.id]);
  if(!rows[0])throw new NotFoundException('Dossier confidentiel introuvable.');
  const events=await session.db.query(`SELECT e.id,e.operation,e.note,e.reporter_visible AS "reporterVisible",e.actor_id AS "actorId",coalesce(e.actor_label,u.name) AS "actorName",e.occurred_at AS "occurredAt" FROM app.ethics_confidential_case_events e LEFT JOIN identity.list_members($1) u ON u.id=e.actor_id WHERE e.tenant_id=$1 AND e.case_id=$2 ORDER BY e.occurred_at,e.id`,[session.tenant.id,id]);
  return {...rows[0],events:events.rows};
 }
 update(principal:Principal,tenant:string|undefined,id:string,input:UpdateConfidentialAlertDto){return this.database.withTenant(principal,tenant,async session=>{
  if(input.status==='closed'&&!input.closureConclusion?.trim())throw new BadRequestException('Une conclusion motivée est requise pour clôturer le dossier.');
  if(input.status!=='closed'&&input.closureConclusion)throw new BadRequestException('La conclusion finale ne peut être fournie qu’à la clôture.');
  const changed=await session.db.query(`UPDATE app.ethics_confidential_cases SET status=$4,closure_conclusion=CASE WHEN $4='closed' THEN $5 ELSE closure_conclusion END WHERE tenant_id=$1 AND id=$2 AND revision=$3 AND status<>$4 AND status<>'closed' AND app.ethics_confidential_status_transition_allowed(status,$4) RETURNING site_id AS "siteId"`,[session.tenant.id,id,input.revision,input.status,input.status==='closed'?input.closureConclusion:null]);
  if(!changed.rowCount){const exists=await session.db.query<{revision:number;status:string}>('SELECT revision,status FROM app.ethics_confidential_cases WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);if(!exists.rowCount)throw new NotFoundException('Dossier confidentiel introuvable.');if(exists.rows[0].revision!==input.revision)throw new ConflictException('Le dossier a changé; actualisez avant de modifier.');if(exists.rows[0].status==='closed')throw new ConflictException('Le dossier est clôturé et ne peut pas être rouvert.');if(exists.rows[0].status===input.status)throw new ConflictException('Le dossier est déjà à cette étape.');throw new BadRequestException(`Passage non autorisé de « ${exists.rows[0].status} » à « ${input.status} ».`);}
  await session.db.query(`INSERT INTO app.ethics_confidential_case_events(tenant_id,site_id,case_id,actor_id,operation,note) VALUES($1,$2,$3,$4,$5,$6)`,[session.tenant.id,changed.rows[0].siteId,id,session.actor.id,input.status==='closed'?'case_closed':'status_changed',input.note]);
  return this.detailIn(session,id);
 });}
 addNote(principal:Principal,tenant:string|undefined,id:string,input:CreateConfidentialAlertNoteDto){return this.database.withTenant(principal,tenant,async session=>{
  const allowed=await session.db.query(`SELECT c.site_id AS "siteId",c.status,c.reporter_id=$3 AS "isReporter",EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id AND m.user_id=$3) AS investigator FROM app.ethics_confidential_cases c WHERE c.tenant_id=$1 AND c.id=$2`,[session.tenant.id,id,session.actor.id]);
  if(!allowed.rowCount)throw new NotFoundException('Dossier confidentiel introuvable.');
  if(allowed.rows[0].status==='closed')throw new ConflictException('Le dossier est clôturé et son historique est en lecture seule.');
  if(allowed.rows[0].isReporter&&input.visibility!=='reporter')throw new ForbiddenException('Le déclarant ne peut pas ajouter de note réservée aux enquêteurs.');
  if(!allowed.rows[0].isReporter&&!allowed.rows[0].investigator)throw new NotFoundException('Dossier confidentiel introuvable.');
  await session.db.query(`INSERT INTO app.ethics_confidential_case_events(tenant_id,site_id,case_id,actor_id,operation,note,reporter_visible) VALUES($1,$2,$3,$4,'note_added',$5,$6)`,[session.tenant.id,allowed.rows[0].siteId,id,session.actor.id,input.note,input.visibility==='reporter']);
  return this.detailIn(session,id);
 });}
 assignInvestigator(principal:Principal,tenant:string|undefined,id:string,input:AssignConfidentialAlertInvestigatorDto){return this.database.withTenant(principal,tenant,async session=>{
  const target=await session.db.query(`SELECT c.site_id AS "siteId",c.status,EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id AND m.user_id=$3) AS already_assigned,identity.can_review_site(c.tenant_id,c.site_id,$4) AS eligible, (c.reporter_id=$3) AS reporter,EXISTS(SELECT 1 FROM app.ethics_confidential_case_members m WHERE m.tenant_id=c.tenant_id AND m.case_id=c.id AND m.user_id=$3) AS investigator FROM app.ethics_confidential_cases c WHERE c.tenant_id=$1 AND c.id=$2`,[session.tenant.id,id,session.actor.id,input.investigatorId]);
  if(!target.rowCount)throw new NotFoundException('Dossier confidentiel introuvable.');
  if(!target.rows[0].reporter&&!target.rows[0].investigator)throw new NotFoundException('Dossier confidentiel introuvable.');
  if(target.rows[0].status==='closed')throw new ConflictException('Le dossier est clôturé; aucune nouvelle affectation n’est possible.');
  if(!target.rows[0].eligible)throw new BadRequestException('Le nouvel enquêteur doit être habilité sur ce site.');
  if(target.rows[0].already_assigned)throw new ConflictException('Cette personne est déjà affectée à ce dossier.');
  await session.db.query('INSERT INTO app.ethics_confidential_case_members(tenant_id,site_id,case_id,user_id,assigned_by) VALUES($1,$2,$3,$4,$5)',[session.tenant.id,target.rows[0].siteId,id,input.investigatorId,session.actor.id]);
  await session.db.query(`INSERT INTO app.ethics_confidential_case_events(tenant_id,site_id,case_id,actor_id,operation,note,reporter_visible) VALUES($1,$2,$3,$4,'investigator_assigned','Un nouvel enquêteur habilité a été affecté',true)`,[session.tenant.id,target.rows[0].siteId,id,session.actor.id]);
  return this.detailIn(session,id);
 });}

 listIntakeLinks(principal:Principal,tenant:string|undefined,siteId:string){return this.database.withTenant(principal,tenant,async session=>{
  const {rows}=await session.db.query(`SELECT l.id,l.site_id AS "siteId",l.investigator_id AS "investigatorId",coalesce(m.name,'Enquêteur indisponible') AS "investigatorName",l.created_at AS "createdAt",l.expires_at AS "expiresAt",l.revoked_at AS "revokedAt",l.revoke_reason AS "revokeReason" FROM app.ethics_confidential_intake_links l LEFT JOIN identity.list_members($1) m ON m.id=l.investigator_id WHERE l.tenant_id=$1 AND l.site_id=$2 ORDER BY l.created_at DESC,l.id DESC`,[session.tenant.id,siteId]);
  return {items:rows};
 });}
 createIntakeLink(principal:Principal,tenant:string|undefined,input:CreateConfidentialIntakeLinkDto){return this.database.withTenant(principal,tenant,async session=>{
  const allowed=await session.db.query('SELECT identity.can_write_site($1,$2) AS writer,identity.can_review_site($1,$2,$3) AS reviewer',[session.tenant.id,input.siteId,input.investigatorId]);
  if(!allowed.rows[0]?.writer)throw new ForbiddenException('La création du canal exige un droit de gestion sur ce site.');
  if(!allowed.rows[0]?.reviewer)throw new BadRequestException('L’enquêteur doit être habilité sur ce site.');
  if(input.investigatorId===session.actor.id)throw new BadRequestException('Le déclarant du canal ne peut pas être son propre enquêteur.');
  const token=randomBytes(32).toString('base64url'),tokenHash=createHash('sha256').update(token).digest('hex');
  const {rows}=await session.db.query(`INSERT INTO app.ethics_confidential_intake_links(tenant_id,site_id,investigator_id,created_by,token_hash,expires_at) VALUES($1,$2,$3,$4,$5,clock_timestamp()+($6::int*interval '1 day')) RETURNING id,expires_at AS "expiresAt"`,[session.tenant.id,input.siteId,input.investigatorId,session.actor.id,tokenHash,input.expiresInDays]);
  return {...rows[0],token};
 });}
 revokeIntakeLink(principal:Principal,tenant:string|undefined,id:string,input:RevokeConfidentialIntakeLinkDto){return this.database.withTenant(principal,tenant,async session=>{
  const result=await session.db.query(`UPDATE app.ethics_confidential_intake_links SET revoked_at=clock_timestamp(),revoked_by=$3,revoke_reason=$4 WHERE tenant_id=$1 AND id=$2 AND revoked_at IS NULL RETURNING id`,[session.tenant.id,id,session.actor.id,input.reason]);
  if(!result.rowCount){const existing=await session.db.query('SELECT id FROM app.ethics_confidential_intake_links WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);if(!existing.rowCount)throw new NotFoundException('Lien de signalement introuvable.');throw new ConflictException('Ce lien a déjà été révoqué.');}
  return {id,revoked:true};
 });}
 async submitAnonymous(input:SubmitAnonymousConfidentialAlertDto){
  const token=input.token;
  if(input.website)throw new BadRequestException('Requête invalide.');
  if(!/^[A-Za-z0-9_-]{43}$/.test(token))throw new BadRequestException('Lien de signalement invalide ou expiré.');
  const tokenHash=createHash('sha256').update(token).digest('hex');
  return this.database.withConfidentialIntake(tokenHash,async db=>{
   const link=await db.query<{id:string;tenantId:string;siteId:string;investigatorId:string;createdBy:string}>(`SELECT id,tenant_id AS "tenantId",site_id AS "siteId",investigator_id AS "investigatorId",created_by AS "createdBy" FROM app.ethics_confidential_intake_links WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>clock_timestamp()`,[tokenHash]);
   if(!link.rowCount)throw new NotFoundException('Lien de signalement invalide ou expiré.');
   const row=link.rows[0];
   const quota=await db.query(`INSERT INTO app.ethics_confidential_intake_daily_limits(tenant_id,link_id,day_utc,submissions) VALUES($1,$2,(now() AT TIME ZONE 'UTC')::date,1) ON CONFLICT(tenant_id,link_id,day_utc) DO UPDATE SET submissions=app.ethics_confidential_intake_daily_limits.submissions+1 WHERE app.ethics_confidential_intake_daily_limits.submissions<30 RETURNING submissions`,[row.tenantId,row.id]);
   if(!quota.rowCount)throw new HttpException('Ce canal a atteint sa limite quotidienne. Réessayez demain (UTC) ou utilisez un autre canal que votre organisation vous a communiqué.',HttpStatus.TOO_MANY_REQUESTS);
   const id=randomUUID(),followupCode=randomBytes(24).toString('base64url'),followupHash=createHash('sha256').update(followupCode).digest('hex');
   await db.query(`INSERT INTO app.ethics_confidential_cases(id,tenant_id,site_id,title,category,description,reporter_id,intake_link_id,reporter_access_code_hash,reporter_access_code_expires_at) VALUES($1,$2,$3,$4,$5,$6,NULL,$7,$8,clock_timestamp()+interval '365 days')`,[id,row.tenantId,row.siteId,input.title,input.category,input.description,row.id,followupHash]);
   await db.query('INSERT INTO app.ethics_confidential_case_members(tenant_id,site_id,case_id,user_id,assigned_by) VALUES($1,$2,$3,$4,$5)',[row.tenantId,row.siteId,id,row.investigatorId,row.createdBy]);
   await db.query(`INSERT INTO app.ethics_confidential_case_events(tenant_id,site_id,case_id,actor_id,actor_label,operation,note,reporter_visible) VALUES($1,$2,$3,NULL,'Déclarant anonyme','submitted','Signalement transmis via le canal anonyme',false)`,[row.tenantId,row.siteId,id]);
   return {accepted:true,followupCode};
  });
 }
 async readAnonymousFollowup(input:AnonymousConfidentialFollowupDto){
  const tokenHash=createHash('sha256').update(input.code).digest('hex');
  return this.database.withConfidentialTracking(tokenHash,db=>this.followupIn(db,tokenHash));
 }
 async replyAnonymousFollowup(input:AnonymousConfidentialReplyDto){
  const tokenHash=createHash('sha256').update(input.code).digest('hex');
  return this.database.withConfidentialTracking(tokenHash,async db=>{
   const current=await db.query<{id:string;tenantId:string;siteId:string;status:string}>(`SELECT id,tenant_id AS "tenantId",site_id AS "siteId",status FROM app.ethics_confidential_cases WHERE reporter_id IS NULL AND reporter_access_active AND reporter_access_code_hash=$1 AND reporter_access_code_expires_at>clock_timestamp()`,[tokenHash]);
   if(!current.rowCount)throw new NotFoundException('Code de suivi invalide, révoqué ou expiré.');
   if(current.rows[0].status==='closed')throw new ConflictException('Ce dossier est clôturé; le suivi est en lecture seule.');
   const quota=await db.query(`INSERT INTO app.ethics_confidential_followup_daily_limits(tenant_id,case_id,day_utc,replies) VALUES($1,$2,(now() AT TIME ZONE 'UTC')::date,1) ON CONFLICT(tenant_id,case_id,day_utc) DO UPDATE SET replies=app.ethics_confidential_followup_daily_limits.replies+1 WHERE app.ethics_confidential_followup_daily_limits.replies<20 RETURNING replies`,[current.rows[0].tenantId,current.rows[0].id]);
   if(!quota.rowCount)throw new HttpException('La limite quotidienne de réponses est atteinte. Réessayez demain (UTC).',HttpStatus.TOO_MANY_REQUESTS);
   await db.query(`INSERT INTO app.ethics_confidential_case_events(tenant_id,site_id,case_id,actor_id,actor_label,operation,note,reporter_visible) VALUES($1,$2,$3,NULL,'Déclarant anonyme','note_added',$4,true)`,[current.rows[0].tenantId,current.rows[0].siteId,current.rows[0].id,input.note]);
   return this.followupIn(db,tokenHash);
  });
 }
 private async followupIn(db:import('pg').PoolClient,tokenHash:string){
  const {rows}=await db.query(`SELECT c.title,c.category,c.description,c.status,c.created_at AS "createdAt",c.updated_at AS "updatedAt" FROM app.ethics_confidential_cases c WHERE c.reporter_id IS NULL AND c.reporter_access_active AND c.reporter_access_code_hash=$1 AND c.reporter_access_code_expires_at>clock_timestamp()`,[tokenHash]);
  if(!rows[0])throw new NotFoundException('Code de suivi invalide, révoqué ou expiré.');
  const events=await db.query(`SELECT e.operation,e.note,e.actor_label AS "actorLabel",e.occurred_at AS "occurredAt" FROM app.ethics_confidential_case_events e JOIN app.ethics_confidential_cases c ON c.tenant_id=e.tenant_id AND c.id=e.case_id WHERE c.reporter_id IS NULL AND c.reporter_access_active AND c.reporter_access_code_hash=$1 AND c.reporter_access_code_expires_at>clock_timestamp() AND e.reporter_visible ORDER BY e.occurred_at,e.id`,[tokenHash]);
  return {...rows[0],canReply:rows[0].status!=='closed',events:events.rows};
 }
 revokeReporterAccess(principal:Principal,tenant:string|undefined,id:string,input:RevokeConfidentialAlertReporterDto){return this.database.withTenant(principal,tenant,async session=>{
  const changed=await session.db.query(`UPDATE app.ethics_confidential_cases SET reporter_access_active=false WHERE tenant_id=$1 AND id=$2 AND revision=$3 AND reporter_access_active RETURNING site_id AS "siteId"`,[session.tenant.id,id,input.revision]);
  if(!changed.rowCount){const existing=await session.db.query('SELECT id FROM app.ethics_confidential_cases WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);if(!existing.rowCount)throw new NotFoundException('Dossier confidentiel introuvable.');throw new ConflictException('L’accès du déclarant a déjà été retiré ou le dossier a changé. Actualisez.');}
  await session.db.query(`INSERT INTO app.ethics_confidential_case_events(tenant_id,site_id,case_id,actor_id,operation,note,reporter_visible) VALUES($1,$2,$3,$4,'reporter_access_revoked',$5,false)`,[session.tenant.id,changed.rows[0].siteId,id,session.actor.id,input.reason]);
  return this.detailIn(session,id);
 });}
}
