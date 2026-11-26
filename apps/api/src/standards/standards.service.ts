import { BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Principal } from '../auth.js';
import { Database,type TenantSession } from '../database.js';
import type { Action } from '@sentinelle/contracts';
import { actionColumns,actionJoins } from '../actions/action-query.js';
import { CreateHlsDiagnosticDto,HlsClauseDto,HlsDiagnosticActionDto,HlsDiagnosticQuery,IgnoreHlsSuggestionDto,ReviseHlsDiagnosticDto } from './dto.js';

const columns=`d.id,d.site_id AS "siteId",s.name AS "siteName",d.standard_title AS "standardTitle",d.standard_edition AS "standardEdition",d.scope,d.review_on::text AS "reviewOn",d.revision,d.supersedes_id AS "supersedesId",d.created_by AS "createdBy",d.created_at AS "createdAt"`;
type Diagnostic=Record<string,unknown>&{id:string;siteId:string;revision:number;supersedesId:string|null};
@Injectable()
export class StandardsService {
  constructor(private readonly database:Database){}
  private access(session:TenantSession){if(!session.canWrite)throw new ForbiddenException('Les diagnostics de référentiel sont réservés aux responsables habilités du site.');}
  private async lockDiagnostic(session:TenantSession,id:string){await session.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1::uuid::text,0))',[id]);}
  private async owners(session:TenantSession,siteId:string,clauses:HlsClauseDto[]){
    const refs=new Set<string>();
    for(const [index,item] of clauses.entries()){
      const key=item.clauseRef.trim().toLocaleLowerCase('fr');
      if(refs.has(key))throw new BadRequestException(`La clause « ${item.clauseRef} » apparaît plusieurs fois.`);refs.add(key);
    }
    const result=await session.db.query('SELECT coalesce(bool_and(identity.can_review_site($1,$2,user_id)),false) AS allowed FROM unnest($3::uuid[]) AS selected(user_id)',[session.tenant.id,siteId,clauses.map(item=>item.ownerId)]);
    if(!result.rows[0]?.allowed)throw new BadRequestException('Chaque responsable doit être habilité sur le site du diagnostic.');
  }
  private async insert(session:TenantSession,input:CreateHlsDiagnosticDto,supersedesId:string|null,revision:number){
    const id=randomUUID();
    await session.db.query(`INSERT INTO app.hls_diagnostics(id,tenant_id,site_id,standard_title,standard_edition,scope,review_on,revision,supersedes_id,created_by)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,[id,session.tenant.id,input.siteId,input.standardTitle,input.standardEdition,input.scope,input.reviewOn,revision,supersedesId,session.actor.id]);
    await session.db.query(`INSERT INTO app.hls_diagnostic_clauses(id,tenant_id,site_id,diagnostic_id,clause_ref,title,assessment_status,justification,evidence_reference,owner_id,created_by)
      SELECT gen_random_uuid(),$1,$2,$3,clause_ref,title,assessment_status,justification,evidence_reference,owner_id,$4
      FROM jsonb_to_recordset($5::jsonb) AS clause(clause_ref text,title text,assessment_status text,justification text,evidence_reference text,owner_id uuid)`,[session.tenant.id,input.siteId,id,session.actor.id,JSON.stringify(input.clauses.map(clause=>({...clause,clause_ref:clause.clauseRef.trim(),assessment_status:clause.assessmentStatus,evidence_reference:clause.evidenceReference,owner_id:clause.ownerId}))) ]);
    return this.get(session,id);
  }
  private async get(session:TenantSession,id:string){
    this.access(session);
    const parent=await session.db.query<Diagnostic>(`SELECT ${columns},EXISTS(SELECT 1 FROM app.hls_diagnostics newer WHERE newer.tenant_id=d.tenant_id AND newer.supersedes_id=d.id) AS "hasSuccessor" FROM app.hls_diagnostics d JOIN app.sites s ON s.tenant_id=d.tenant_id AND s.id=d.site_id WHERE d.tenant_id=$1 AND d.id=$2`,[session.tenant.id,id]);
    if(!parent.rows[0])throw new NotFoundException('Diagnostic introuvable.');
    const clauses=await session.db.query(`SELECT id,clause_ref AS "clauseRef",title,assessment_status AS "assessmentStatus",justification,evidence_reference AS "evidenceReference",owner_id AS "ownerId",created_by AS "createdBy",created_at AS "createdAt" FROM app.hls_diagnostic_clauses WHERE tenant_id=$1 AND diagnostic_id=$2 ORDER BY clause_ref,id`,[session.tenant.id,id]);
    return {...parent.rows[0],clauses:clauses.rows};
  }
  list(principal:Principal,tenant:string|undefined,query:HlsDiagnosticQuery){return this.database.withTenant(principal,tenant,async session=>{
    this.access(session);const args=[session.tenant.id,query.siteId||null];
    const count=await session.db.query('SELECT count(*)::int AS total FROM app.hls_diagnostics d WHERE d.tenant_id=$1 AND ($2::uuid IS NULL OR d.site_id=$2)',args);
    const {rows}=await session.db.query(`SELECT ${columns},EXISTS(SELECT 1 FROM app.hls_diagnostics newer WHERE newer.tenant_id=d.tenant_id AND newer.supersedes_id=d.id) AS "hasSuccessor",(SELECT count(*)::int FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=d.tenant_id AND c.diagnostic_id=d.id) AS "clauseCount",
      (SELECT count(*)::int FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=d.tenant_id AND c.diagnostic_id=d.id AND c.assessment_status='noncompliant') AS "noncompliantCount",
      (SELECT count(*)::int FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=d.tenant_id AND c.diagnostic_id=d.id AND c.assessment_status='partial') AS "partialCount"
      FROM app.hls_diagnostics d JOIN app.sites s ON s.tenant_id=d.tenant_id AND s.id=d.site_id WHERE d.tenant_id=$1 AND ($2::uuid IS NULL OR d.site_id=$2)
      ORDER BY d.created_at DESC,d.id DESC LIMIT $3 OFFSET $4`,[...args,query.limit,query.offset]);
    return {items:rows,total:count.rows[0].total};
  });}
  detail(principal:Principal,tenant:string|undefined,id:string){return this.database.withTenant(principal,tenant,session=>this.get(session,id));}
  actions(principal:Principal,tenant:string|undefined,id:string){return this.database.withTenant(principal,tenant,async session=>{
    await this.get(session,id);
    const {rows}=await session.db.query<Action>(`SELECT ${actionColumns} ${actionJoins} WHERE a.tenant_id=$1 AND a.hls_diagnostic_clause_id IN(SELECT c.id FROM app.hls_diagnostic_clauses c WHERE c.tenant_id=$1 AND c.diagnostic_id=$2) ORDER BY a.created_at,a.id`,[session.tenant.id,id]);return rows;
  });}
  clauseSource(principal:Principal,tenant:string|undefined,clauseId:string){return this.database.withTenant(principal,tenant,async session=>{
    const {rows}=await session.db.query<{diagnosticId:string;siteId:string;clauseRef:string;title:string}>('SELECT diagnostic_id AS "diagnosticId",site_id AS "siteId",clause_ref AS "clauseRef",title FROM app.hls_diagnostic_clauses WHERE tenant_id=$1 AND id=$2',[session.tenant.id,clauseId]);
    const clause=rows[0];if(!clause)throw new NotFoundException('Clause source introuvable.');
    await this.get(session,clause.diagnosticId);
    return {...clause,clauseId};
  });}
  suggestions(principal:Principal,tenant:string|undefined,id:string){return this.database.withTenant(principal,tenant,async session=>{
    await this.get(session,id);
    const {rows}=await session.db.query(`SELECT c.id AS "clauseId",coalesce(decision.decision,CASE WHEN linked.id IS NOT NULL THEN 'accepted' END) AS decision,
      coalesce(decision.action_id,linked.id) AS "actionId",coalesce(decision_action.title,linked.title) AS "actionTitle",decision.actor_name AS "actorName",decision.reason,decision.occurred_at AS "occurredAt",
      coalesce(history.events,'[]'::jsonb) AS history
      FROM app.hls_diagnostic_clauses c
      LEFT JOIN LATERAL(SELECT d.decision,d.action_id,d.actor_name,d.reason,d.occurred_at FROM app.hls_clause_suggestion_decisions d WHERE d.tenant_id=c.tenant_id AND d.clause_id=c.id ORDER BY d.occurred_at DESC,d.id DESC LIMIT 1) decision ON true
      LEFT JOIN app.actions decision_action ON decision_action.tenant_id=c.tenant_id AND decision_action.id=decision.action_id
      LEFT JOIN LATERAL(SELECT a.id,a.title FROM app.actions a WHERE a.tenant_id=c.tenant_id AND a.hls_diagnostic_clause_id=c.id ORDER BY a.created_at DESC,a.id DESC LIMIT 1) linked ON decision.decision IS NULL
      LEFT JOIN LATERAL(SELECT jsonb_agg(jsonb_build_object('decision',d.decision,'actionId',d.action_id,'actionTitle',a.title,'actorName',d.actor_name,'reason',d.reason,'occurredAt',d.occurred_at) ORDER BY d.occurred_at,d.id) AS events FROM app.hls_clause_suggestion_decisions d LEFT JOIN app.actions a ON a.tenant_id=d.tenant_id AND a.id=d.action_id WHERE d.tenant_id=c.tenant_id AND d.clause_id=c.id) history ON true
      WHERE c.tenant_id=$1 AND c.diagnostic_id=$2 AND c.assessment_status IN('partial','noncompliant') ORDER BY c.clause_ref,c.id`,[session.tenant.id,id]);
    return rows;
  });}
  ignoreSuggestion(principal:Principal,tenant:string|undefined,id:string,clauseId:string,input:IgnoreHlsSuggestionDto){return this.database.withTenant(principal,tenant,async session=>{
    await this.lockDiagnostic(session,id);
    const diagnostic=await this.get(session,id);
    if((diagnostic as {hasSuccessor?:boolean}).hasSuccessor)throw new ConflictException('Une version plus récente du diagnostic existe.');
    const {rows}=await session.db.query<{siteId:string;assessmentStatus:string}>('SELECT site_id AS "siteId",assessment_status AS "assessmentStatus" FROM app.hls_diagnostic_clauses WHERE tenant_id=$1 AND diagnostic_id=$2 AND id=$3',[session.tenant.id,id,clauseId]);
    const clause=rows[0];if(!clause)throw new NotFoundException('Clause introuvable dans ce diagnostic.');
    if(!['partial','noncompliant'].includes(clause.assessmentStatus))throw new ConflictException('Aucune suggestion de traitement ne s’applique à cette clause.');
    const linked=await session.db.query('SELECT 1 FROM app.actions WHERE tenant_id=$1 AND hls_diagnostic_clause_id=$2 LIMIT 1',[session.tenant.id,clauseId]);
    if(linked.rowCount)throw new ConflictException('Une action liée existe déjà; la suggestion est engagée.');
    const {rows:latest}=await session.db.query<{decision:string}>('SELECT decision FROM app.hls_clause_suggestion_decisions WHERE tenant_id=$1 AND diagnostic_id=$2 AND clause_id=$3 ORDER BY occurred_at DESC,id DESC LIMIT 1',[session.tenant.id,id,clauseId]);
    if(latest[0]?.decision==='accepted')throw new ConflictException('La suggestion est déjà acceptée.');
    await session.db.query(`INSERT INTO app.hls_clause_suggestion_decisions(tenant_id,site_id,diagnostic_id,clause_id,decision,actor_id,reason) VALUES($1,$2,$3,$4,'ignored',$5,$6)`,[session.tenant.id,clause.siteId,id,clauseId,session.actor.id,input.reason]);
    return {ignored:true};
  });}
  addAction(principal:Principal,tenant:string|undefined,id:string,clauseId:string,input:HlsDiagnosticActionDto){return this.database.withTenant(principal,tenant,async session=>{
    await this.lockDiagnostic(session,id);
    const diagnostic=await this.get(session,id);
    if((diagnostic as {hasSuccessor?:boolean}).hasSuccessor)throw new ConflictException('Créez les suites sur la version courante du diagnostic.');
    const {rows}=await session.db.query<{siteId:string;clauseRef:string;title:string;assessmentStatus:string;standardTitle:string}>('SELECT c.site_id AS "siteId",c.clause_ref AS "clauseRef",c.title,c.assessment_status AS "assessmentStatus",d.standard_title AS "standardTitle" FROM app.hls_diagnostic_clauses c JOIN app.hls_diagnostics d ON d.tenant_id=c.tenant_id AND d.id=c.diagnostic_id WHERE c.tenant_id=$1 AND c.diagnostic_id=$2 AND c.id=$3',[session.tenant.id,id,clauseId]);
    const clause=rows[0];if(!clause)throw new NotFoundException('Clause introuvable dans ce diagnostic.');
    if(!['partial','noncompliant'].includes(clause.assessmentStatus))throw new ConflictException('Une action de traitement ne peut être créée que pour une clause partielle ou non conforme.');
    const activeAction=await session.db.query('SELECT 1 FROM app.actions WHERE tenant_id=$1 AND hls_diagnostic_clause_id=$2 AND status=\'open\' LIMIT 1',[session.tenant.id,clauseId]);
    if(activeAction.rowCount)throw new ConflictException('Une action de traitement est déjà ouverte pour cette clause. Consultez-la avant d’en créer une autre.');
    const owner=await session.db.query('SELECT identity.can_assign_site($1,$2,$3) AS allowed',[session.tenant.id,clause.siteId,input.ownerId]);if(!owner.rows[0]?.allowed)throw new BadRequestException('Le responsable doit être habilité à recevoir des actions sur ce site.');
    const actionId=randomUUID();await session.db.query(`INSERT INTO app.actions(id,tenant_id,site_id,owner_id,title,origin,priority,due_date,hls_diagnostic_clause_id)
      VALUES($1,$2,$3,$4,$5,'Diagnostic HLS',$6,$7,$8)`,[actionId,session.tenant.id,clause.siteId,input.ownerId,input.title,input.priority,input.dueDate||null,clauseId]);
    return {id:actionId};
  });}
  create(principal:Principal,tenant:string|undefined,input:CreateHlsDiagnosticDto){return this.database.withTenant(principal,tenant,async session=>{
    this.access(session);await this.owners(session,input.siteId,input.clauses);return this.insert(session,input,null,1);
  });}
  revise(principal:Principal,tenant:string|undefined,id:string,input:ReviseHlsDiagnosticDto){return this.database.withTenant(principal,tenant,async session=>{
    this.access(session);await this.lockDiagnostic(session,id);await this.owners(session,input.siteId,input.clauses);
    const current=await session.db.query<Diagnostic>('SELECT id,site_id AS "siteId",revision,supersedes_id AS "supersedesId" FROM app.hls_diagnostics WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);
    const old=current.rows[0];if(!old)throw new NotFoundException('Diagnostic introuvable.');
    if(old.siteId!==input.siteId)throw new BadRequestException('Le diagnostic doit rester sur son site d’origine.');
    if(old.revision!==input.expectedRevision)throw new ConflictException('Le diagnostic a changé. Actualisez avant de créer une version.');
    const child=await session.db.query('SELECT 1 FROM app.hls_diagnostics WHERE tenant_id=$1 AND supersedes_id=$2',[session.tenant.id,id]);
    if(child.rowCount)throw new ConflictException('Une version plus récente existe déjà.');
    try{return await this.insert(session,input,id,old.revision+1);}catch(error){if((error as {code?:string}).code==='23505')throw new ConflictException('Une autre version vient d’être créée. Actualisez le diagnostic.');throw error;}
  });}
}
