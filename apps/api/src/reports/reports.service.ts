import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Action, Report, ReportDetail, ReportEvent, ReportList } from '@sentinelle/contracts';
import { Database, type TenantSession } from '../database.js';
import type { Principal } from '../auth.js';
import { actionColumns,actionJoins } from '../actions/action-query.js';
import { AnalyzeReportDto,CreateReportDto,DecideReportDto,IgnoreSuggestionDto,ReportActionDto,ReportExportQuery, ReportQuery } from './dto.js';
import { decideReport,ReportWorkflowError,validateCost } from './workflow.mjs';

const columns=`r.id,r.title,r.description,r.kind,r.severity,r.site_id AS "siteId",s.name AS "siteName",r.occurred_at AS "occurredAt",r.reported_by AS "reportedBy",r.status,
  r.supplier_party_id AS "supplierPartyId",sp.title AS "supplierName",
  r.safety_related AS "safetyRelated",r.safety_work_unit AS "safetyWorkUnit",r.safety_outcome AS "safetyOutcome",r.lost_work_days AS "lostWorkDays",r.affected_persons AS "affectedPersons",
  r.owner_id AS "ownerId",r.verifier_id AS "verifierId",r.correction,r.root_cause AS "rootCause",r.five_whys AS "fiveWhys",r.ishikawa,r.cause_tree AS "causeTree",r.cost_amount::text AS "costAmount",r.currency,r.revision,
  r.effectiveness,r.effectiveness_note AS "effectivenessNote",r.reviewed_by AS "reviewedBy",r.reviewed_at AS "reviewedAt",r.closed_at AS "closedAt",r.created_at AS "createdAt",r.updated_at AS "updatedAt",r.attachments_sha256 AS "attachmentsSha256"`;
const joins='FROM app.reports r JOIN app.sites s ON s.id=r.site_id LEFT JOIN app.ethics_records sp ON sp.tenant_id=r.tenant_id AND sp.site_id=r.site_id AND sp.id=r.supplier_party_id';
const kinds={ incident:'Incident',near_miss:'Presque-accident',nonconformity:'Non-conformité',complaint:'Réclamation' };

@Injectable()
export class ReportsService {
  constructor(private readonly database: Database) {}
  private write(session: TenantSession) { if(!session.canWrite) throw new ForbiddenException('Seuls les responsables habilités peuvent traiter les signalements.'); }
  private async lock(session: TenantSession,id: string,revision: number) {
    this.write(session);
    const { rows }=await session.db.query<Report>(`SELECT ${columns} ${joins} WHERE r.tenant_id=$1 AND r.id=$2 FOR UPDATE OF r`,[session.tenant.id,id]);
    if(!rows[0]) throw new NotFoundException('Signalement introuvable.');
    if(rows[0].revision!==revision) throw new ConflictException('Le signalement a changé. Actualisez avant de recommencer.');
    return rows[0];
  }
  private async detailIn(session: TenantSession,id: string): Promise<ReportDetail> {
    const report=await session.db.query<Report>(`SELECT ${columns} ${joins} WHERE r.tenant_id=$1 AND r.id=$2`,[session.tenant.id,id]);
    if(!report.rows[0]) throw new NotFoundException('Signalement introuvable.');
    const actions=await session.db.query<Action>(`SELECT ${actionColumns} ${actionJoins} WHERE a.tenant_id=$1 AND a.report_id=$2 ORDER BY a.created_at,a.id`,[session.tenant.id,id]);
    const source=await session.db.query<{auditId:string;title:string;standard:string;clause:string}>(`SELECT a.id AS "auditId",a.title,a.standard,item->>'clause' AS clause
      FROM app.audit_findings f JOIN app.audits a ON a.tenant_id=f.tenant_id AND a.site_id=f.site_id AND a.id=f.audit_id
      CROSS JOIN LATERAL jsonb_array_elements(a.checklist) item
      WHERE f.tenant_id=$1 AND f.report_id=$2 AND item->>'id'=f.item_id::text LIMIT 1`,[session.tenant.id,id]);
    const decision=source.rows[0]?await session.db.query<{decision:'accepted'|'ignored';actorName:string;occurredAt:string;reason:string|null;actionId:string|null}>(`SELECT decision,actor_name AS "actorName",occurred_at AS "occurredAt",reason,action_id AS "actionId" FROM app.report_suggestion_decisions WHERE tenant_id=$1 AND report_id=$2 AND suggestion_key='audit_corrective_action' ORDER BY occurred_at DESC,id DESC LIMIT 1`,[session.tenant.id,id]):{rows:[] as {decision:'accepted'|'ignored';actorName:string;occurredAt:string;reason:string|null;actionId:string|null}[]};
    return { report:report.rows[0],actions:actions.rows,auditSource:source.rows[0]||null,auditActionSuggestionDecision:decision.rows[0]?.decision||null,auditActionSuggestionDetail:decision.rows[0]||null };
  }
  private validateCauseTree(nodes:NonNullable<AnalyzeReportDto['causeTree']>){
    if(nodes.length===0)return [];
    const byId=new Map(nodes.map(node=>[node.id,node]));if(byId.size!==nodes.length)throw new BadRequestException('Chaque cause de l’arbre doit avoir un identifiant distinct.');
    const roots=nodes.filter(node=>!node.parentId);if(roots.length!==1)throw new BadRequestException('L’arbre des causes doit comporter une seule cause racine.');
    for(const node of nodes){if(node.parentId&&!byId.has(node.parentId))throw new BadRequestException('Chaque cause doit être reliée à une cause parente existante.');const seen=new Set<string>();let current:typeof node|undefined=node;while(current){if(seen.has(current.id))throw new BadRequestException('L’arbre des causes ne peut pas contenir de boucle.');seen.add(current.id);if(!current.parentId)break;current=byId.get(current.parentId);}if(current?.id!==roots[0].id)throw new BadRequestException('Toutes les causes doivent être reliées à la cause racine.');}
    return nodes.map(node=>({id:node.id,parentId:node.parentId||null,cause:node.cause.trim()}));
  }
  list(principal: Principal,tenant: string|undefined,query: ReportQuery): Promise<ReportList> {
    return this.database.withTenant(principal,tenant,async session=>{
      const where=`WHERE r.tenant_id=$1 AND ($2::uuid IS NULL OR r.site_id=$2) AND ($3::text IS NULL OR r.status=$3) AND ($4::text='' OR strpos(lower(r.title),lower($4))>0) AND ($5::uuid IS NULL OR r.supplier_party_id=$5)`;
      const params=[session.tenant.id,query.siteId||null,query.status||null,query.search||'',query.supplierPartyId||null];
      const count=await session.db.query(`SELECT count(*)::integer AS total FROM app.reports r ${where}`,params);
      const result=await session.db.query<Report>(`SELECT ${columns} ${joins} ${where} ORDER BY r.created_at DESC,r.id LIMIT $6 OFFSET $7`,[...params,query.limit,query.offset]);
      return { items:result.rows,total:count.rows[0].total };
    });
  }
  export(principal: Principal,tenant: string|undefined,query: ReportExportQuery):Promise<ReportList> {
    return this.database.withTenant(principal,tenant,async session=>{
      const args=[session.tenant.id,query.siteId||null,query.status||null,query.search||'',query.supplierPartyId||null];
      const {rows}=await session.db.query<Report>(`SELECT ${columns} ${joins}
        WHERE r.tenant_id=$1 AND ($2::uuid IS NULL OR r.site_id=$2) AND ($3::text IS NULL OR r.status=$3)
        AND ($4::text='' OR strpos(lower(r.title),lower($4))>0) AND ($5::uuid IS NULL OR r.supplier_party_id=$5) ORDER BY r.created_at DESC,r.id LIMIT 10001`,args);
      if(rows.length>10000)throw new BadRequestException('L’export dépasse 10 000 signalements. Affinez les filtres.');
      return {items:rows,total:rows.length};
    });
  }
  detail(principal: Principal,tenant: string|undefined,id: string) { return this.database.withTenant(principal,tenant,session=>this.detailIn(session,id)); }
  create(principal: Principal,tenant: string|undefined,input: CreateReportDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      if(new Date(input.occurredAt).getTime()>Date.now()+60000) throw new BadRequestException('La date de survenue ne peut pas être future.');
      const safetyRelated=input.safetyRelated===true;
      if(safetyRelated&&(!['incident','near_miss'].includes(input.kind)||!input.safetyWorkUnit?.trim()||!input.safetyOutcome))throw new BadRequestException('Un signalement SST exige un incident ou presque-accident, une unité de travail et une classification.');
      if(safetyRelated&&input.kind==='near_miss'&&(input.safetyOutcome!=='near_miss'||(input.lostWorkDays||0)!==0||(input.affectedPersons||0)!==0))throw new BadRequestException('Un presque-accident ne déclare ni blessé ni jour d’absence.');
      if(safetyRelated&&input.kind==='incident'&&(!['first_aid','medical_treatment','lost_time','fatal'].includes(input.safetyOutcome||'')||(input.affectedPersons||0)<1||((input.safetyOutcome==='lost_time')?(input.lostWorkDays||0)<1:(['first_aid','medical_treatment'].includes(input.safetyOutcome||'')&&(input.lostWorkDays||0)!==0))))throw new BadRequestException('Précisez les personnes touchées et des jours d’absence uniquement pour un accident avec arrêt ou décès.');
      const site=await session.db.query('SELECT id FROM app.sites WHERE tenant_id=$1 AND id=$2',[session.tenant.id,input.siteId]);
      if(!site.rowCount) throw new BadRequestException('Le site n’est pas accessible.');
      if(input.supplierPartyId){if(input.kind!=='complaint')throw new BadRequestException('Seules les réclamations peuvent être liées à un fournisseur.');const supplier=await session.db.query("SELECT id FROM app.ethics_records WHERE tenant_id=$1 AND site_id=$2 AND id=$3 AND kind='third_party' AND party_type='supplier'",[session.tenant.id,input.siteId,input.supplierPartyId]);if(!supplier.rowCount)throw new BadRequestException('Le fournisseur doit appartenir au même site.');}
      const id=randomUUID();
      await session.db.query(`INSERT INTO app.reports(id,tenant_id,site_id,title,description,kind,severity,occurred_at,reported_by,correction,currency,supplier_party_id,safety_related,safety_work_unit,safety_outcome,lost_work_days,affected_persons)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,[id,session.tenant.id,input.siteId,input.title,input.description,input.kind,input.severity,input.occurredAt,session.actor.id,input.correction||'',input.currency,input.supplierPartyId||null,safetyRelated,safetyRelated?input.safetyWorkUnit!.trim():'',safetyRelated?input.safetyOutcome:'not_applicable',safetyRelated?input.lostWorkDays||0:0,safetyRelated?input.affectedPersons||0:0]);
      return this.detailIn(session,id);
    });
  }
  analyze(principal: Principal,tenant: string|undefined,id: string,input: AnalyzeReportDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const report=await this.lock(session,id,input.revision);
      if(!['reported','in_analysis','action_plan'].includes(report.status)) throw new ConflictException('Retournez ou rouvrez le signalement avant de modifier son analyse.');
      if(input.ownerId===input.verifierId) throw new BadRequestException('Le responsable et le vérificateur doivent être différents.');
      try{ validateCost(input.costAmount,input.currency); }catch(e){ if(e instanceof ReportWorkflowError) throw new HttpException(e.message,e.status); throw e; }
      const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AND identity.can_review_site($1,$2,$4) AS allowed',[session.tenant.id,report.siteId,input.ownerId,input.verifierId]);
      if(!eligible.rows[0].allowed) throw new BadRequestException('Le responsable ou le vérificateur n’est pas habilité pour ce site.');
      const causeTree=input.causeTree===undefined?report.causeTree:this.validateCauseTree(input.causeTree);
      if(report.safetyRelated&&report.status==='action_plan'&&!causeTree.length)throw new BadRequestException('Complétez l’arbre des causes SST avant de poursuivre le plan d’actions.');
      await session.db.query(`UPDATE app.reports SET owner_id=$2,verifier_id=$3,correction=$4,root_cause=$5,five_whys=$6,cost_amount=$7,currency=$8,ishikawa=coalesce($9::jsonb,ishikawa),cause_tree=coalesce($10::jsonb,cause_tree),last_change_note='Analyse mise à jour' WHERE id=$1`,
        [id,input.ownerId,input.verifierId,input.correction,input.rootCause,JSON.stringify(input.fiveWhys),input.costAmount,input.currency,input.ishikawa===undefined?null:JSON.stringify(input.ishikawa),input.causeTree===undefined?null:JSON.stringify(causeTree)]);
      return this.detailIn(session,id);
    });
  }
  decide(principal: Principal,tenant: string|undefined,id: string,input: DecideReportDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const report=await this.lock(session,id,input.revision);
      if(report.safetyRelated&&input.command==='plan_actions'&&!report.causeTree.length)throw new BadRequestException('Documentez l’arbre des causes SST avant de créer les actions de traitement.');
      const detail=await this.detailIn(session,id);
      if(['start_analysis','request_review','close'].includes(input.command)){
        const pending=await session.db.query("SELECT id FROM app.attachments WHERE tenant_id=$1 AND report_id=$2 AND status='pending' LIMIT 1",[session.tenant.id,id]);
        if(pending.rowCount)throw new ConflictException('Terminez ou annulez les envois de fichiers avant de poursuivre.');
      }
      let status:string;
      try{ status=decideReport(report,input.command,session.actor.id,session.canWrite,detail.actions,input.note||''); }
      catch(e){ if(e instanceof ReportWorkflowError) throw new HttpException(e.message,e.status); throw e; }
      const review=['close','return_for_action'].includes(input.command);
      const effectiveness=input.command==='close' ? 'effective' : input.command==='return_for_action' ? 'ineffective' : 'not_evaluated';
      await session.db.query(`UPDATE app.reports SET status=$2,effectiveness=$3,effectiveness_note=$4,reviewed_by=$5,reviewed_at=NULL,last_change_note=$6 WHERE id=$1`,
        [id,status,effectiveness,review ? input.note?.trim() : null,review ? session.actor.id : null,input.note?.trim()||input.command]);
      return this.detailIn(session,id);
    });
  }
  addAction(principal: Principal,tenant: string|undefined,id: string,input: ReportActionDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const report=await this.lock(session,id,input.revision);
      if(report.status!=='action_plan') throw new ConflictException('Le signalement doit être au stade du plan d’actions.');
      const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AS allowed',[session.tenant.id,report.siteId,input.ownerId]);
      if(!eligible.rows[0].allowed) throw new BadRequestException('Le responsable de l’action n’est pas habilité pour ce site.');
      const actionId=randomUUID();
      await session.db.query(`INSERT INTO app.actions(id,tenant_id,site_id,owner_id,title,origin,priority,due_date,report_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [actionId,session.tenant.id,report.siteId,input.ownerId,input.title,`${kinds[report.kind]} · ${id.slice(0,8)}`,input.priority,input.dueDate||null,id]);
      return this.detailIn(session,id);
    });
  }
  ignoreAuditActionSuggestion(principal:Principal,tenant:string|undefined,id:string,input:IgnoreSuggestionDto){
    return this.database.withTenant(principal,tenant,async session=>{
      this.write(session);
      const locked=await session.db.query(`SELECT id FROM app.reports WHERE tenant_id=$1 AND id=$2 FOR UPDATE`,[session.tenant.id,id]);
      if(!locked.rowCount)throw new NotFoundException('Signalement introuvable.');
      const report=await this.detailIn(session,id);
      if(report.report.status!=='action_plan'||!report.auditSource)throw new ConflictException('Cette suggestion n’est plus applicable à ce signalement.');
      if(report.actions.length)throw new ConflictException('Une action corrective est déjà liée à ce signalement. Consultez son suivi avant de décider d’ignorer la suggestion.');
      if(report.auditActionSuggestionDecision==='ignored')throw new ConflictException('Cette suggestion a déjà été ignorée.');
      await session.db.query(`INSERT INTO app.report_suggestion_decisions(tenant_id,site_id,report_id,suggestion_key,decision,actor_id,reason) VALUES($1,$2,$3,'audit_corrective_action','ignored',$4,$5)`,[session.tenant.id,report.report.siteId,id,session.actor.id,input.reason]);
      return this.detailIn(session,id);
    });
  }
  history(principal: Principal,tenant: string|undefined,id: string,cursor?:string): Promise<{items:ReportEvent[];nextCursor:string|null}> {
    return this.database.withTenant(principal,tenant,async session=>{
      await this.detailIn(session,id);
      let cursorAt:string|null=null,cursorId:string|null=null;
      if(cursor){try{const decoded=Buffer.from(cursor,'base64url').toString('utf8').split('\n');if(decoded.length!==2||!decoded[0]||!Number.isFinite(Date.parse(decoded[0]))||! /^(?:action:)?[0-9a-f-]{36}$/i.test(decoded[1]))throw new Error('invalid cursor');cursorAt=decoded[0];cursorId=decoded[1];}catch{throw new BadRequestException('Le curseur d’historique est invalide.');}}
      const result=await session.db.query<ReportEvent>(`WITH events AS (
          SELECT id::text AS id,actor_id AS "actorId",actor_name AS "actorName",operation,occurred_at AS sort_at,before_data AS "before",after_data AS "after" FROM app.report_events WHERE tenant_id=$1 AND report_id=$2
          UNION ALL SELECT id::text AS id,actor_id AS "actorId",actor_name AS "actorName",'SUGGESTION_'||upper(decision) AS operation,occurred_at AS sort_at,NULL::jsonb AS "before",jsonb_build_object('suggestion_key',suggestion_key,'decision',decision,'action_id',action_id,'reason',reason) AS "after" FROM app.report_suggestion_decisions WHERE tenant_id=$1 AND report_id=$2
          UNION ALL SELECT 'action:'||e.id::text AS id,e.actor_id AS "actorId",e.actor_name AS "actorName",'SUGGESTION_ACTION_STATUS' AS operation,e.occurred_at AS sort_at,
            jsonb_build_object('status',e.prior_status) AS "before",jsonb_build_object('id',e.action_id,'status',e.status) AS "after"
            FROM app.report_suggestion_action_events e WHERE e.tenant_id=$1 AND e.report_id=$2
        ), page AS (
          SELECT * FROM events WHERE $3::timestamptz IS NULL OR sort_at<$3::timestamptz OR (sort_at=$3::timestamptz AND id>$4::text)
          ORDER BY sort_at DESC,id ASC LIMIT 101
        ) SELECT id,"actorId","actorName",operation,to_char(sort_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "occurredAt","before","after" FROM page ORDER BY sort_at DESC,id ASC`,[session.tenant.id,id,cursorAt,cursorId]);
      const hasMore=result.rows.length>100,items=result.rows.slice(0,100),last=items.at(-1);
      return {items,nextCursor:hasMore&&last?Buffer.from(`${last.occurredAt}\n${last.id}`).toString('base64url'):null};
    });
  }
}
