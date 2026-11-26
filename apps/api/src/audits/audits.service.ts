import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Action, AuditFinding, AuditProgramme, AuditProgrammeEvent, AuditProgrammeVersion, AuditReportDistribution, AuditTeamEvent, AuditTeamMember, AuditTemplate, QualityAudit, QualityAuditDetail, QualityAuditList, ReportEvent } from '@sentinelle/contracts';
import type { Principal } from '../auth.js';
import { Database, type TenantSession } from '../database.js';
import { qualifiedForAudit } from './qualifications.service.js';
import { ApplyAuditTemplateDto } from './templates.dto.js';
import { templateColumns, templateUses } from './templates.service.js';
import { actionColumns,actionJoins } from '../actions/action-query.js';
import { AuditFindingDto, AuditProgrammeDecisionDto, AuditProgrammeDraftDto, AuditProgrammeDto, AuditProgrammeQuery, AuditProgrammeRevisionDto, AuditQuery, AuditReportCancellationDto, AuditReportDistributionDto, AuditTeamMemberDto, AuditTeamMemberUpdateDto, CreateAuditDto, DecideAuditDto, SaveChecklistDto, UpdateAuditPlanDto } from './dto.js';
const columns=`a.id,a.title,a.standard,a.scope,a.site_id AS "siteId",s.name AS "siteName",a.starts_on::text AS "startsOn",a.ends_on::text AS "endsOn",
  a.lead_id AS "leadId",a.auditee_id AS "auditeeId",a.created_by AS "createdBy",a.status,a.checklist,a.conclusion,a.replan_reason AS "replanReason",a.revision,
  a.lead_qualification_id AS "leadQualificationId",a.lead_qualification_snapshot AS "leadQualificationSnapshot",a.report_snapshot AS "reportSnapshot",a.team_snapshot AS "teamSnapshot",a.attachments_sha256 AS "attachmentsSha256",a.completed_at AS "completedAt",a.created_at AS "createdAt",a.updated_at AS "updatedAt"`;
const joins='FROM app.audits a JOIN app.sites s ON s.id=a.site_id';
@Injectable()
export class AuditsService {
  constructor(private readonly database:Database) {}
  private access(session:TenantSession) {
    if(!session.canWrite) throw new ForbiddenException('Les audits opérationnels sont réservés aux responsables habilités du site.');
  }
  reportDistribution(principal:Principal,tenant:string|undefined,id:string):Promise<AuditReportDistribution> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const audit=await session.db.query<{siteId:string;status:string;reportSnapshot:unknown}>(`SELECT site_id AS "siteId",status,report_snapshot AS "reportSnapshot" FROM app.audits WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id]);
      if(!audit.rows[0])throw new NotFoundException('Audit introuvable.');
      if(audit.rows[0].status!=='completed'||!audit.rows[0].reportSnapshot)throw new ConflictException('Seul un rapport d’audit finalisé peut être diffusé.');
      const [items,candidates]=await Promise.all([
        session.db.query(`SELECT d.recipient_id::text||':'||d.audit_id::text AS id,d.recipient_id AS "recipientId",u.name AS "recipientName",d.assigned_by AS "assignedBy",a.name AS "assignedByName",d.assigned_at AS "assignedAt",n.read_at AS "readAt",c.cancelled_at AS "cancelledAt",c.cancelled_by AS "cancelledBy",cu.name AS "cancelledByName",c.reason AS "cancellationReason" FROM app.audit_report_distribution d JOIN identity.list_members($1) u ON u.id=d.recipient_id JOIN identity.list_members($1) a ON a.id=d.assigned_by LEFT JOIN app.audit_report_notifications n ON n.tenant_id=d.tenant_id AND n.audit_id=d.audit_id AND n.recipient_id=d.recipient_id LEFT JOIN app.audit_report_distribution_cancellations c ON c.tenant_id=d.tenant_id AND c.audit_id=d.audit_id AND c.recipient_id=d.recipient_id LEFT JOIN identity.list_members($1) cu ON cu.id=c.cancelled_by WHERE d.tenant_id=$1 AND d.audit_id=$2 ORDER BY d.assigned_at DESC,d.recipient_id`,[session.tenant.id,id]),
        session.db.query(`SELECT u.id,u.name FROM identity.list_members($1) u WHERE identity.can_review_site($1,$2,u.id) AND u.id<>$3 AND NOT EXISTS(SELECT 1 FROM app.audit_report_distribution d WHERE d.tenant_id=$1 AND d.audit_id=$4 AND d.recipient_id=u.id) ORDER BY u.name`,[session.tenant.id,audit.rows[0].siteId,session.actor.id,id])
      ]);
      return {items:items.rows,candidates:candidates.rows};
    });
  }
  distributeReport(principal:Principal,tenant:string|undefined,id:string,input:AuditReportDistributionDto):Promise<AuditReportDistribution> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const {rows}=await session.db.query<{siteId:string;status:string;reportSnapshot:unknown}>(`SELECT site_id AS "siteId",status,report_snapshot AS "reportSnapshot" FROM app.audits WHERE tenant_id=$1 AND id=$2 FOR SHARE`,[session.tenant.id,id]);
      if(!rows[0])throw new NotFoundException('Audit introuvable.');
      if(rows[0].status!=='completed'||!rows[0].reportSnapshot)throw new ConflictException('Seul un rapport d’audit finalisé peut être diffusé.');
      if(input.recipientIds.some(recipient=>recipient===session.actor.id))throw new BadRequestException('Les destinataires doivent être distincts de l’émetteur.');
      const eligible=await session.db.query<{id:string}>(`SELECT u.id FROM identity.list_members($1) u WHERE u.id=ANY($3::uuid[]) AND identity.can_review_site($1,$2,u.id)`,[session.tenant.id,rows[0].siteId,input.recipientIds]);
      if(eligible.rowCount!==new Set(input.recipientIds).size)throw new ForbiddenException('Chaque destinataire doit être responsable actif habilité sur le site.');
      for(const recipient of input.recipientIds) await session.db.query(`INSERT INTO app.audit_report_distribution(tenant_id,site_id,audit_id,recipient_id,assigned_by) VALUES($1,$2,$3,$4,$5) ON CONFLICT(tenant_id,audit_id,recipient_id) DO NOTHING`,[session.tenant.id,rows[0].siteId,id,recipient,session.actor.id]);
      return this.reportDistributionIn(session,id);
    });
  }
  cancelReportDistribution(principal:Principal,tenant:string|undefined,id:string,recipientId:string,input:AuditReportCancellationDto):Promise<AuditReportDistribution> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const {rows}=await session.db.query<{siteId:string;status:string;reportSnapshot:unknown}>(`SELECT site_id AS "siteId",status,report_snapshot AS "reportSnapshot" FROM app.audits WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id]);
      if(!rows[0])throw new NotFoundException('Audit introuvable.');
      if(rows[0].status!=='completed'||!rows[0].reportSnapshot)throw new ConflictException('Le rapport n’est plus disponible à la diffusion.');
      await session.db.query(`INSERT INTO app.audit_report_distribution_cancellations(tenant_id,site_id,audit_id,recipient_id,cancelled_by,reason,request_key) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(tenant_id,audit_id,recipient_id) DO NOTHING`,[session.tenant.id,rows[0].siteId,id,recipientId,session.actor.id,input.reason,input.requestKey]);
      const duplicate=await session.db.query(`SELECT 1 FROM app.audit_report_distribution_cancellations WHERE tenant_id=$1 AND audit_id=$2 AND recipient_id=$3 AND (cancelled_by<>$4 OR request_key<>$5)`,[session.tenant.id,id,recipientId,session.actor.id,input.requestKey]);
      if(duplicate.rowCount)throw new ConflictException('Cette diffusion est déjà annulée.');
      return this.reportDistributionIn(session,id);
    });
  }
  private async reportDistributionIn(session:TenantSession,id:string):Promise<AuditReportDistribution>{
    const distribution=await session.db.query(`SELECT d.recipient_id::text||':'||d.audit_id::text AS id,d.recipient_id AS "recipientId",u.name AS "recipientName",d.assigned_by AS "assignedBy",a.name AS "assignedByName",d.assigned_at AS "assignedAt",n.read_at AS "readAt",c.cancelled_at AS "cancelledAt",c.cancelled_by AS "cancelledBy",cu.name AS "cancelledByName",c.reason AS "cancellationReason" FROM app.audit_report_distribution d JOIN identity.list_members($1) u ON u.id=d.recipient_id JOIN identity.list_members($1) a ON a.id=d.assigned_by LEFT JOIN app.audit_report_notifications n ON n.tenant_id=d.tenant_id AND n.audit_id=d.audit_id AND n.recipient_id=d.recipient_id LEFT JOIN app.audit_report_distribution_cancellations c ON c.tenant_id=d.tenant_id AND c.audit_id=d.audit_id AND c.recipient_id=d.recipient_id LEFT JOIN identity.list_members($1) cu ON cu.id=c.cancelled_by WHERE d.tenant_id=$1 AND d.audit_id=$2 ORDER BY d.assigned_at DESC,d.recipient_id`,[session.tenant.id,id]);
    const candidates=await session.db.query(`SELECT u.id,u.name FROM identity.list_members($1) u JOIN app.audits a ON a.tenant_id=$1 AND a.id=$2 WHERE identity.can_review_site($1,a.site_id,u.id) AND u.id<>$3 AND NOT EXISTS(SELECT 1 FROM app.audit_report_distribution d WHERE d.tenant_id=$1 AND d.audit_id=$2 AND d.recipient_id=u.id) ORDER BY u.name`,[session.tenant.id,id,session.actor.id]);
    return {items:distribution.rows,candidates:candidates.rows};
  }
  private async detailIn(session:TenantSession,id:string):Promise<QualityAuditDetail> {
    this.access(session);
    const {rows}=await session.db.query<QualityAudit>(`SELECT ${columns} ${joins} WHERE a.tenant_id=$1 AND a.id=$2`,[session.tenant.id,id]);
    if(!rows[0])throw new NotFoundException('Audit introuvable.');
    const findings=await session.db.query<AuditFinding>(`SELECT f.id,f.item_id AS "itemId",f.report_id AS "reportId",f.created_by AS "createdBy",f.created_at AS "createdAt",r.status AS "reportStatus"
      FROM app.audit_findings f JOIN app.reports r ON r.id=f.report_id AND r.tenant_id=f.tenant_id WHERE f.tenant_id=$1 AND f.audit_id=$2 ORDER BY f.created_at,f.id`,[session.tenant.id,id]);
    const linkedActions=findings.rows.length?await session.db.query<Action&{reportId:string}>(`SELECT ${actionColumns},a.report_id AS "reportId" ${actionJoins}
      WHERE a.tenant_id=$1 AND a.report_id=ANY($2::uuid[]) ORDER BY a.created_at,a.id`,[session.tenant.id,findings.rows.map(item=>item.reportId)]):{rows:[] as (Action&{reportId:string})[]};
    const team=await session.db.query<AuditTeamMember>(`SELECT m.id,m.user_id AS "userId",u.name,m.role,m.status,m.version,m.change_reason AS "changeReason",m.created_by AS "createdBy",m.changed_by AS "changedBy",m.created_at AS "createdAt",m.updated_at AS "updatedAt",CASE WHEN m.role='co_auditor' THEN EXISTS(SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=m.tenant_id AND q.site_id=m.site_id AND q.user_id=m.user_id AND q.standard=$3 AND q.valid_from<=least(a.starts_on,(statement_timestamp() AT TIME ZONE 'UTC')::date) AND q.valid_until>=greatest(a.ends_on,(statement_timestamp() AT TIME ZONE 'UTC')::date) AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id) AND (SELECT v.result FROM app.auditor_qualification_verifications v WHERE v.tenant_id=q.tenant_id AND v.qualification_id=q.id ORDER BY v.checked_at DESC,v.id DESC LIMIT 1)='verified') ELSE NULL END AS "qualificationReady" FROM app.audit_team_members m JOIN app.audits a ON a.tenant_id=m.tenant_id AND a.id=m.audit_id JOIN identity.list_members($1) u ON u.id=m.user_id WHERE m.tenant_id=$1 AND m.audit_id=$2 ORDER BY m.created_at,m.id`,[session.tenant.id,id,rows[0].standard]);
    return {audit:rows[0],findings:findings.rows.map(item=>({...item,actions:linkedActions.rows.filter(action=>action.reportId===item.reportId)})),templateUses:await templateUses(session,id),leadQualificationReady:rows[0].status==='planned'?await qualifiedForAudit(session,rows[0]):false,teamMembers:team.rows,teamSnapshot:rows[0].teamSnapshot||[]};
  }
  private async lock(session:TenantSession,id:string,revision:number,leadOnly=true) {
    this.access(session);
    const locked=await session.db.query('SELECT id FROM app.audits WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[session.tenant.id,id]);
    if(!locked.rowCount)throw new NotFoundException('Audit introuvable.');
    const detail=await this.detailIn(session,id);
    if(detail.audit.revision!==revision)throw new ConflictException('L’audit a changé. Actualisez avant de recommencer.');
    if(leadOnly&&detail.audit.leadId!==session.actor.id)throw new ForbiddenException('Cette étape est réservée au responsable d’audit désigné.');
    return detail;
  }
  list(principal:Principal,tenant:string|undefined,query:AuditQuery):Promise<QualityAuditList> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      if(query.month&&!query.year)throw new BadRequestException('Une année est obligatoire pour filtrer par mois.');
      const {where,args}=auditPeriodFilter(session.tenant.id,query);
      const count=await session.db.query(`SELECT count(*)::int AS total FROM app.audits a ${where}`,args);
      const {rows}=await session.db.query<QualityAudit>(`SELECT ${columns} ${joins} ${where} ORDER BY a.starts_on DESC,a.id LIMIT $7 OFFSET $8`,[...args,query.limit,query.offset]);
      return {items:rows,total:count.rows[0].total};
    });
  }
  programme(principal:Principal,tenant:string|undefined,query:AuditProgrammeQuery):Promise<AuditProgramme> {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      const {where,args}=auditPeriodFilter(session.tenant.id,query);
      // Counts are computed across the entire authorized scope in one SQL snapshot.
      // A mission spanning multiple months belongs to each overlapping month.
      const {rows}=await session.db.query<AuditProgramme>(`WITH filtered AS (
        SELECT a.status,a.starts_on,a.ends_on FROM app.audits a ${where}
      ), today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day),
      months AS (SELECT n AS month,make_date($7::int,n,1) AS begins,
        (make_date($7::int,n,1)+interval '1 month')::date AS ends FROM generate_series(1,12) n)
      SELECT $7::int AS year,(SELECT day::text FROM today) AS "asOf",
        (SELECT ${programmeCounts} FROM filtered f CROSS JOIN today) AS counts,
        (SELECT jsonb_agg(data ORDER BY month) FROM (
          SELECT m.month,jsonb_build_object('month',m.month)||
            (SELECT ${programmeCounts} FROM filtered f CROSS JOIN today WHERE f.starts_on<m.ends AND f.ends_on>=m.begins) AS data
          FROM months m
        ) monthly) AS months`,[...args,query.year]);
      return rows[0];
    });
  }
  programmes(principal:Principal,tenant:string|undefined,siteId:string,year:number){
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);if(!Number.isInteger(year)||year<2000||year>2100)throw new BadRequestException('Année de programme invalide.');
      const {rows}=await session.db.query<AuditProgrammeVersion>(`SELECT p.id,p.site_id AS "siteId",s.name AS "siteName",p.year,p.revision,p.draft_version AS "draftVersion",p.supersedes_id AS "supersedesId",p.period_start::text AS "periodStart",p.period_end::text AS "periodEnd",p.objectives,p.criteria,p.resources,p.budget_amount::text AS "budgetAmount",p.budget_currency AS "budgetCurrency",p.audit_ids AS "auditIds",p.status,p.submitted_by AS "submittedBy",p.submitted_at AS "submittedAt",p.decided_by AS "decidedBy",p.decided_at AS "decidedAt",p.decision_note AS "decisionNote",p.created_by AS "createdBy",p.created_at AS "createdAt",p.audit_snapshot AS "linkedAudits"
       FROM app.audit_programmes p JOIN app.sites s ON s.tenant_id=p.tenant_id AND s.id=p.site_id WHERE p.tenant_id=$1 AND p.site_id=$2 AND p.year=$3 ORDER BY p.revision DESC`,[session.tenant.id,siteId,year]);return rows;
    });
  }
  programmeDetail(principal:Principal,tenant:string|undefined,id:string){return this.database.withTenant(principal,tenant,async session=>{this.access(session);const {rows}=await session.db.query<AuditProgrammeVersion>(`SELECT p.id,p.site_id AS "siteId",s.name AS "siteName",p.year,p.revision,p.draft_version AS "draftVersion",p.supersedes_id AS "supersedesId",p.period_start::text AS "periodStart",p.period_end::text AS "periodEnd",p.objectives,p.criteria,p.resources,p.budget_amount::text AS "budgetAmount",p.budget_currency AS "budgetCurrency",p.audit_ids AS "auditIds",p.status,p.submitted_by AS "submittedBy",p.submitted_at AS "submittedAt",p.decided_by AS "decidedBy",p.decided_at AS "decidedAt",p.decision_note AS "decisionNote",p.created_by AS "createdBy",p.created_at AS "createdAt",p.audit_snapshot AS "linkedAudits" FROM app.audit_programmes p JOIN app.sites s ON s.tenant_id=p.tenant_id AND s.id=p.site_id WHERE p.tenant_id=$1 AND p.id=$2`,[session.tenant.id,id]);if(!rows[0])throw new NotFoundException('Programme annuel introuvable.');return rows[0];});}
  private async insertProgramme(session:TenantSession,input:AuditProgrammeDto,revision:number,supersedesId:string|null){
    const periodStart=`${input.year}-01-01`,periodEnd=`${input.year}-12-31`;
    if(['XOF','XAF'].includes(input.budgetCurrency)&&input.budgetAmount.includes('.'))throw new BadRequestException('Les budgets en XOF et XAF doivent être des montants entiers.');
    if(!input.auditIds.length)throw new BadRequestException('Rattachez au moins une mission d’audit réelle au programme.');
    if(!await session.db.query('SELECT identity.can_review_site($1,$2,$3) AS ok',[session.tenant.id,input.siteId,session.actor.id]).then(r=>r.rows[0]?.ok))throw new ForbiddenException('Accès de préparation requis pour ce site.');
    const statusCondition=supersedesId?"a.status IN ('planned','in_progress','completed')":"a.status='planned'";const standards=await session.db.query(`SELECT count(*)::int AS total FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=ANY($3::uuid[]) AND ${statusCondition} AND a.starts_on>=$4 AND a.ends_on<=$5`,[session.tenant.id,input.siteId,input.auditIds,periodStart,periodEnd]);
    if(standards.rows[0].total!==input.auditIds.length)throw new BadRequestException('Chaque mission doit appartenir au même site et à la période du programme.');
    const existing=supersedesId?await session.db.query(`WITH RECURSIVE chain AS (SELECT id,supersedes_id FROM app.audit_programmes WHERE tenant_id=$1 AND id=$3 UNION ALL SELECT parent.id,parent.supersedes_id FROM app.audit_programmes parent JOIN chain child ON child.supersedes_id=parent.id WHERE parent.tenant_id=$1) SELECT a.id FROM app.audit_programmes a WHERE a.tenant_id=$1 AND a.status='approved' AND a.audit_ids&&$2::uuid[] AND NOT EXISTS(SELECT 1 FROM chain c WHERE c.id=a.id)`,[session.tenant.id,input.auditIds,supersedesId]):await session.db.query(`SELECT a.id FROM app.audit_programmes a WHERE a.tenant_id=$1 AND a.status='approved' AND a.audit_ids&&$2::uuid[]`,[session.tenant.id,input.auditIds]);
    if(existing.rowCount)throw new ConflictException('Une mission est déjà incluse dans un programme approuvé.');
    const id=randomUUID();try{await session.db.query(`INSERT INTO app.audit_programmes(id,tenant_id,site_id,year,revision,supersedes_id,period_start,period_end,objectives,criteria,resources,budget_amount,budget_currency,audit_ids,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,[id,session.tenant.id,input.siteId,input.year,revision,supersedesId,periodStart,periodEnd,input.objectives,input.criteria,input.resources||'',input.budgetAmount,input.budgetCurrency,input.auditIds,session.actor.id]);}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Une version ou une mission a été rattachée entre-temps. Actualisez le programme.');throw e;}return {id,revision,status:'draft'};
  }
  createProgramme(principal:Principal,tenant:string|undefined,input:AuditProgrammeDto){return this.database.withTenant(principal,tenant,async session=>{this.access(session);await session.db.query("SELECT pg_advisory_xact_lock(hashtextextended('audit-programme-scope:'||$1::text||':'||$2::text||':'||$3::text,0))",[session.tenant.id,input.siteId,input.year]);const current=await session.db.query('SELECT id FROM app.audit_programmes WHERE tenant_id=$1 AND site_id=$2 AND year=$3 AND supersedes_id IS NULL',[session.tenant.id,input.siteId,input.year]);if(current.rowCount)throw new ConflictException('Un programme existe déjà pour ce site et cette année. Créez une révision après retour ou actualisez.');return this.insertProgramme(session,input,1,null);});}
  updateProgrammeDraft(principal:Principal,tenant:string|undefined,id:string,input:AuditProgrammeDraftDto){return this.database.withTenant(principal,tenant,async session=>{this.access(session);await session.db.query("SELECT pg_advisory_xact_lock(hashtextextended('audit-programme:'||$1::text||':'||$2::text,0))",[session.tenant.id,id]);const parent=await session.db.query(`SELECT site_id AS "siteId",year,draft_version AS "draftVersion",revision,supersedes_id AS "supersedesId",status FROM app.audit_programmes WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id]);if(!parent.rowCount)throw new NotFoundException('Programme annuel introuvable.');if(parent.rows[0].status!=='draft')throw new ConflictException('Seul un brouillon peut être modifié.');if(parent.rows[0].draftVersion!==input.expectedRevision)throw new ConflictException('Le brouillon a changé. Actualisez avant de le modifier.');if(parent.rows[0].siteId!==input.siteId||parent.rows[0].year!==input.year)throw new BadRequestException('Le site et l’année ne peuvent pas changer.');const start=`${input.year}-01-01`,end=`${input.year}-12-31`;if(['XOF','XAF'].includes(input.budgetCurrency)&&input.budgetAmount.includes('.'))throw new BadRequestException('Les budgets en XOF et XAF doivent être des montants entiers.');const statusCondition=parent.rows[0].supersedesId?"a.status IN ('planned','in_progress','completed')":"a.status='planned'";const count=await session.db.query(`SELECT count(*)::int AS total FROM app.audits a WHERE a.tenant_id=$1 AND a.site_id=$2 AND a.id=ANY($3::uuid[]) AND ${statusCondition} AND a.starts_on>=$4 AND a.ends_on<=$5`,[session.tenant.id,input.siteId,input.auditIds,start,end]);if(!input.auditIds.length||count.rows[0].total!==input.auditIds.length)throw new BadRequestException('Sélectionnez au moins une mission planifiée sur ce site et cette année.');const family=parent.rows[0].supersedesId||id;const conflict=await session.db.query(`WITH RECURSIVE family AS (SELECT id,supersedes_id FROM app.audit_programmes WHERE tenant_id=$1 AND id=$3 UNION ALL SELECT p.id,p.supersedes_id FROM app.audit_programmes p JOIN family f ON f.supersedes_id=p.id WHERE p.tenant_id=$1) SELECT id FROM app.audit_programmes WHERE tenant_id=$1 AND status='approved' AND audit_ids&&$2::uuid[] AND id NOT IN(SELECT id FROM family)`,[session.tenant.id,input.auditIds,family]);if(conflict.rowCount)throw new ConflictException('Une mission est déjà dans un autre programme approuvé.');const result=await session.db.query(`UPDATE app.audit_programmes SET period_start=$3,period_end=$4,objectives=$5,criteria=$6,resources=$7,budget_amount=$8,budget_currency=$9,audit_ids=$10,draft_version=draft_version+1 WHERE tenant_id=$1 AND id=$2 AND status='draft' AND draft_version=$11 RETURNING id,draft_version AS "draftVersion"`,[session.tenant.id,id,start,end,input.objectives,input.criteria,input.resources||'',input.budgetAmount,input.budgetCurrency,input.auditIds,input.expectedRevision]);if(!result.rowCount)throw new ConflictException('Le brouillon a changé. Actualisez avant de le modifier.');return {...result.rows[0],revision:parent.rows[0].revision};});}
  reviseProgramme(principal:Principal,tenant:string|undefined,id:string,input:AuditProgrammeRevisionDto){return this.database.withTenant(principal,tenant,async session=>{this.access(session);await session.db.query("SELECT pg_advisory_xact_lock(hashtextextended('audit-programme:'||$1::text||':'||$2::text,0))",[session.tenant.id,id]);const parent=await session.db.query(`SELECT p.site_id AS "siteId",p.year,p.revision,p.status FROM app.audit_programmes p WHERE p.tenant_id=$1 AND p.id=$2 AND NOT EXISTS(SELECT 1 FROM app.audit_programmes n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)`,[session.tenant.id,id]);if(!parent.rowCount)throw new NotFoundException('Programme courant introuvable.');if(!['returned','approved'].includes(parent.rows[0].status))throw new ConflictException('Seul un programme décidé peut être révisé.');if(parent.rows[0].revision!==input.expectedRevision)throw new ConflictException('Le programme a changé. Actualisez avant de le réviser.');if(parent.rows[0].siteId!==input.siteId||parent.rows[0].year!==input.year)throw new BadRequestException('Le site et l’année ne peuvent pas changer dans une révision.');return this.insertProgramme(session,input,input.expectedRevision+1,id);});}
  submitProgramme(principal:Principal,tenant:string|undefined,id:string){return this.database.withTenant(principal,tenant,async session=>{this.access(session);const r=await session.db.query(`UPDATE app.audit_programmes SET status='submitted',submitted_by=$3,submitted_at=clock_timestamp() WHERE tenant_id=$1 AND id=$2 AND status='draft' RETURNING id`,[session.tenant.id,id,session.actor.id]);if(!r.rowCount)throw new ConflictException('Seul un brouillon courant peut être soumis.');return this.programmeDetail(principal,session.tenant.id,id);});}
  decideProgramme(principal:Principal,tenant:string|undefined,id:string,input:AuditProgrammeDecisionDto){return this.database.withTenant(principal,tenant,async session=>{this.access(session);const status=input.decision==='approve'?'approved':'returned';const r=await session.db.query(`UPDATE app.audit_programmes SET status=$3,decided_by=$4,decided_at=clock_timestamp(),decision_note=$5 WHERE tenant_id=$1 AND id=$2 AND status='submitted' RETURNING id`,[session.tenant.id,id,status,session.actor.id,input.note]);if(!r.rowCount)throw new ConflictException('Seul un programme soumis peut recevoir une décision.');return this.programmeDetail(principal,session.tenant.id,id);});}
  programmeHistory(principal:Principal,tenant:string|undefined,id:string):Promise<AuditProgrammeEvent[]>{return this.database.withTenant(principal,tenant,async session=>{this.access(session);const p=await session.db.query('SELECT id FROM app.audit_programmes WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id]);if(!p.rowCount)throw new NotFoundException('Programme annuel introuvable.');const {rows}=await session.db.query<AuditProgrammeEvent>(`WITH RECURSIVE chain AS (SELECT id,supersedes_id FROM app.audit_programmes WHERE tenant_id=$1 AND id=$2 UNION ALL SELECT old.id,old.supersedes_id FROM app.audit_programmes old JOIN chain newer ON old.tenant_id=$1 AND old.id=newer.supersedes_id) SELECT e.id,e.actor_id AS "actorId",e.operation,e.occurred_at AS "occurredAt",e.before_data AS "before",e.after_data AS "after" FROM app.audit_programme_events e JOIN chain c ON c.id=e.programme_id WHERE e.tenant_id=$1 ORDER BY e.occurred_at,e.id`,[session.tenant.id,id]);return rows;});}
  detail(principal:Principal,tenant:string|undefined,id:string) { return this.database.withTenant(principal,tenant,session=>this.detailIn(session,id)); }
  addTeamMember(principal:Principal,tenant:string|undefined,id:string,input:AuditTeamMemberDto){return this.database.withTenant(principal,tenant,async session=>{this.access(session);const parent=await session.db.query(`SELECT site_id AS "siteId",status,lead_id AS "leadId",auditee_id AS "auditeeId",standard,starts_on AS "startsOn",ends_on AS "endsOn" FROM app.audits WHERE tenant_id=$1 AND id=$2 FOR UPDATE`,[session.tenant.id,id]);if(!parent.rowCount)throw new NotFoundException('Audit introuvable.');const audit=parent.rows[0];if(!['planned','in_progress'].includes(audit.status))throw new ConflictException('L’équipe est figée après clôture.');if(audit.status==='in_progress'&&(input.role!=='co_auditor'||!input.reason))throw new BadRequestException('En cours de mission, ajoutez un co-auditeur qualifié avec un motif de remplacement.');if([audit.leadId,audit.auditeeId].includes(input.userId))throw new BadRequestException('Le responsable d’audit et le responsable audité ne sont pas ajoutés comme membres d’équipe.');const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AS allowed',[session.tenant.id,audit.siteId,input.userId]);if(!eligible.rows[0]?.allowed)throw new BadRequestException('Le membre d’équipe doit être habilité sur ce site.');if(audit.status==='in_progress'){await session.db.query('SELECT app.lock_auditor_qualification($1,$2,$3,$4)',[session.tenant.id,audit.siteId,input.userId,audit.standard]);const qualified=await session.db.query(`SELECT 1 FROM app.auditor_qualifications q WHERE q.tenant_id=$1 AND q.site_id=$2 AND q.user_id=$3 AND q.standard=$4 AND q.valid_from<=least($5::date,(statement_timestamp() AT TIME ZONE 'UTC')::date) AND q.valid_until>=greatest($6::date,(statement_timestamp() AT TIME ZONE 'UTC')::date) AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations r WHERE r.tenant_id=q.tenant_id AND r.qualification_id=q.id) AND (SELECT v.result FROM app.auditor_qualification_verifications v WHERE v.tenant_id=q.tenant_id AND v.qualification_id=q.id ORDER BY v.checked_at DESC,v.id DESC LIMIT 1)='verified' LIMIT 1`,[session.tenant.id,audit.siteId,input.userId,audit.standard,audit.startsOn,audit.endsOn]);if(!qualified.rowCount)throw new BadRequestException('Le remplaçant doit avoir une qualification non révoquée et valide aujourd’hui, couvrant toute la mission.');}const memberId=randomUUID();try{await session.db.query(`INSERT INTO app.audit_team_members(id,tenant_id,site_id,audit_id,user_id,role,change_reason,created_by,changed_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8)`,[memberId,session.tenant.id,audit.siteId,id,input.userId,input.role,input.reason||'',session.actor.id]);}catch(e){if((e as {code?:string}).code==='23505')throw new ConflictException('Cette personne est déjà dans l’équipe de l’audit.');if((e as {code?:string}).code==='23514')throw new BadRequestException('La qualification ou le motif de remplacement ne satisfait pas les règles de la mission.');throw e;}return this.detailIn(session,id);});}
  updateTeamMember(principal:Principal,tenant:string|undefined,id:string,memberId:string,input:AuditTeamMemberUpdateDto){return this.database.withTenant(principal,tenant,async session=>{this.access(session);const parent=await session.db.query(`SELECT status FROM app.audits WHERE tenant_id=$1 AND id=$2 FOR UPDATE`,[session.tenant.id,id]);if(!parent.rowCount)throw new NotFoundException('Audit introuvable.');if(parent.rows[0].status==='completed')throw new ConflictException('L’équipe est figée après clôture.');if(parent.rows[0].status==='in_progress'){if(input.status!=='inactive')throw new ConflictException('Pendant la mission, seule la suspension motivée d’un membre actif est autorisée.');const member=await session.db.query('SELECT role,status,version FROM app.audit_team_members WHERE tenant_id=$1 AND audit_id=$2 AND id=$3',[session.tenant.id,id,memberId]);if(!member.rowCount||member.rows[0].status!=='active'||member.rows[0].role!==input.role)throw new ConflictException('Seul un membre actif peut être suspendu sans changer son rôle. Actualisez l’équipe.');}const result=await session.db.query(`UPDATE app.audit_team_members SET role=$4,status=$5,version=version+1,change_reason=$6,changed_by=$7,updated_at=clock_timestamp() WHERE tenant_id=$1 AND audit_id=$2 AND id=$3 AND version=$8 RETURNING id`,[session.tenant.id,id,memberId,input.role,input.status,input.reason,session.actor.id,input.expectedVersion]);if(!result.rowCount)throw new ConflictException('Le membre d’équipe a changé ou ne fait pas partie de cet audit. Actualisez.');return this.detailIn(session,id);});}
  teamHistory(principal:Principal,tenant:string|undefined,id:string):Promise<AuditTeamEvent[]>{return this.database.withTenant(principal,tenant,async session=>{await this.detailIn(session,id);const {rows}=await session.db.query<AuditTeamEvent>(`SELECT e.id,e.member_id AS "memberId",e.actor_id AS "actorId",e.operation,e.occurred_at AS "occurredAt",e.before_data AS "before",e.after_data AS "after" FROM app.audit_team_events e WHERE e.tenant_id=$1 AND e.audit_id=$2 ORDER BY e.occurred_at,e.id`,[session.tenant.id,id]);return rows;});}
  create(principal:Principal,tenant:string|undefined,input:CreateAuditDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      this.access(session);
      if(input.endsOn<input.startsOn)throw new BadRequestException('La fin de l’audit doit suivre son début.');
      if(input.leadId.toLowerCase()===input.auditeeId.toLowerCase())throw new BadRequestException('Le responsable d’audit et le responsable audité doivent être différents.');
      const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AND identity.can_review_site($1,$2,$4) AS allowed',[session.tenant.id,input.siteId,input.leadId,input.auditeeId]);
      if(!eligible.rows[0].allowed)throw new BadRequestException('Les participants doivent être responsables habilités sur ce site.');
      const id=randomUUID();
      await session.db.query(`INSERT INTO app.audits(id,tenant_id,site_id,title,standard,scope,starts_on,ends_on,lead_id,auditee_id,created_by)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,[id,session.tenant.id,input.siteId,input.title,input.standard,input.scope,input.startsOn,input.endsOn,input.leadId,input.auditeeId,session.actor.id]);
      return this.detailIn(session,id);
    });
  }
  replan(principal:Principal,tenant:string|undefined,id:string,input:UpdateAuditPlanDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const {audit}=await this.lock(session,id,input.revision,false);
      if(audit.status!=='planned')throw new ConflictException('La planification est figée dès le démarrage de l’audit.');
      if(input.endsOn<input.startsOn)throw new BadRequestException('La fin de l’audit doit suivre son début.');
      const leadId=input.leadId.toLowerCase(),auditeeId=input.auditeeId.toLowerCase();
      if(leadId===auditeeId)throw new BadRequestException('Le responsable d’audit et le responsable audité doivent être différents.');
      const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AND identity.can_review_site($1,$2,$4) AS allowed',[session.tenant.id,audit.siteId,leadId,auditeeId]);
      if(!eligible.rows[0].allowed)throw new BadRequestException('Les participants doivent être responsables habilités sur ce site.');
      if(input.title===audit.title&&input.standard===audit.standard&&input.scope===audit.scope&&input.startsOn===audit.startsOn&&input.endsOn===audit.endsOn&&leadId===audit.leadId&&auditeeId===audit.auditeeId)
        throw new BadRequestException('Modifiez au moins un élément du plan avant d’enregistrer.');
      await session.db.query(`UPDATE app.audits SET title=$3,standard=$4,scope=$5,starts_on=$6,ends_on=$7,lead_id=$8,auditee_id=$9,replan_reason=$10
        WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,id,input.title,input.standard,input.scope,input.startsOn,input.endsOn,leadId,auditeeId,input.reason]);
      return this.detailIn(session,id);
    });
  }
  checklist(principal:Principal,tenant:string|undefined,id:string,input:SaveChecklistDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const {audit,findings}=await this.lock(session,id,input.revision);
      if(!['planned','in_progress'].includes(audit.status))throw new ConflictException('Cet audit est figé.');
      if(audit.status==='planned'&&input.checklist.some(item=>item.result!=='pending'||item.evidence))throw new BadRequestException('Démarrez l’audit avant de saisir des résultats.');
      if(audit.status==='in_progress'){
        if(input.checklist.length!==audit.checklist.length||audit.checklist.some(old=>!input.checklist.some(item=>item.id===old.id&&item.clause===old.clause&&item.question===old.question)))
          throw new ConflictException('Les questions et clauses sont figées après le démarrage.');
        if(findings.some(f=>!input.checklist.some(item=>item.id===f.itemId&&item.result==='nonconform')))
          throw new ConflictException('Un constat lié à une non-conformité ne peut pas être reclassé.');
      }
      await session.db.query('UPDATE app.audits SET checklist=$3 WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id,JSON.stringify(input.checklist)]);
      return this.detailIn(session,id);
    });
  }
  applyTemplate(principal:Principal,tenant:string|undefined,id:string,input:ApplyAuditTemplateDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const {audit}=await this.lock(session,id,input.revision);
      if(audit.status!=='planned')throw new ConflictException('La checklist ne peut plus être remplacée après le démarrage.');
      if(audit.checklist.length&&!input.replace)throw new ConflictException('Confirmez le remplacement de la checklist existante.');
      const {rows}=await session.db.query<AuditTemplate>(`WITH templates AS (SELECT t.*,coalesce(c.status,'active') AS lifecycle_status,coalesce(c.revision,0) AS control_revision,c.reason AS lifecycle_reason,t.site_id AS source_site_id,false AS is_shared,NULL::uuid AS share_id FROM app.audit_templates t LEFT JOIN app.audit_template_controls c ON c.tenant_id=t.tenant_id AND c.site_id=t.site_id AND c.code=t.code) SELECT ${templateColumns} FROM templates WHERE tenant_id=$1 AND id=$2`,[session.tenant.id,input.templateId]);
      const template=rows[0];
      if(!template)throw new NotFoundException('Modèle introuvable pour ce site.');
      if(template.siteId!==audit.siteId){const shared=await session.db.query("SELECT 1 FROM app.audit_template_shares WHERE tenant_id=$1 AND template_id=$2 AND source_site_id=$3 AND target_site_id=$4 AND status='active'",[session.tenant.id,template.id,template.siteId,audit.siteId]);if(!shared.rowCount)throw new ForbiddenException('Ce modèle n’est pas partagé avec le site de l’audit.');}
      if(template.lifecycleStatus==='retired')throw new ConflictException('Ce modèle a été retiré.');
      if(template.standard!==audit.standard)throw new BadRequestException('Le référentiel et son édition doivent correspondre exactement à ceux de l’audit.');
      const checklist=template.checklist.map(item=>({...item,id:randomUUID(),result:'pending',evidence:''}));
      const updated=await session.db.query<{revision:number}>('UPDATE app.audits SET checklist=$3 WHERE tenant_id=$1 AND id=$2 RETURNING revision',[session.tenant.id,id,JSON.stringify(checklist)]);
      await session.db.query(`INSERT INTO app.audit_template_uses(id,tenant_id,site_id,audit_id,template_id,template_site_id,applied_revision,applied_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        [randomUUID(),session.tenant.id,audit.siteId,id,template.id,template.siteId,updated.rows[0].revision,session.actor.id]);
      return this.detailIn(session,id);
    });
  }
  decide(principal:Principal,tenant:string|undefined,id:string,input:DecideAuditDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const {audit,findings}=await this.lock(session,id,input.revision,input.command!=='cancel');
      const status=input.command==='start'?'in_progress':input.command==='complete'?'completed':'cancelled';
      if((input.command==='complete'&&audit.status!=='in_progress')||(input.command!=='complete'&&audit.status!=='planned'))throw new ConflictException('Le statut ne permet plus cette opération.');
      if(input.command==='start'&&!audit.checklist.length)throw new BadRequestException('Ajoutez au moins une question au préalable.');
      if(input.command==='start'){
        await session.db.query('SELECT app.lock_auditor_qualification($1,$2,$3,$4)',[session.tenant.id,audit.siteId,audit.leadId,audit.standard]);
        if(!await qualifiedForAudit(session,audit))throw new ConflictException('Une qualification non révoquée, valide aujourd’hui et couvrant toute la période de l’audit, est requise pour le responsable désigné.');
        const eligible=await session.db.query('SELECT identity.can_review_site($1,$2,$3) AND identity.can_review_site($1,$2,$4) AS allowed',[session.tenant.id,audit.siteId,audit.leadId,audit.auditeeId]);
        if(!eligible.rows[0].allowed)throw new ConflictException('Un participant n’est plus habilité. Replanifiez avant de démarrer.');
      }
      const conclusion=input.conclusion?.trim()||'';
      if(input.command!=='start'&&!conclusion)throw new BadRequestException('Une conclusion ou un motif d’annulation est obligatoire.');
      if(input.command==='complete'&&audit.checklist.some(item=>item.result==='pending'||!item.evidence.trim()||(item.result==='nonconform'&&!findings.some(f=>f.itemId===item.id))))
        throw new BadRequestException('Renseignez chaque résultat et sa preuve, puis créez une non-conformité pour chaque écart.');
      await session.db.query('UPDATE app.audits SET status=$3,conclusion=$4 WHERE tenant_id=$1 AND id=$2',[session.tenant.id,id,status,conclusion]);
      return this.detailIn(session,id);
    });
  }
  finding(principal:Principal,tenant:string|undefined,id:string,input:AuditFindingDto) {
    return this.database.withTenant(principal,tenant,async session=>{
      const {audit,findings}=await this.lock(session,id,input.revision);
      if(audit.status!=='in_progress')throw new ConflictException('Les constats sont enregistrés pendant la réalisation de l’audit.');
      const item=audit.checklist.find(item=>item.id===input.itemId.toLowerCase());
      if(!item||item.result!=='nonconform'||!item.evidence.trim())throw new BadRequestException('Enregistrez un écart et sa preuve avant de créer la non-conformité.');
      if(findings.some(f=>f.itemId===item.id))throw new ConflictException('Une non-conformité existe déjà pour ce constat.');
      const reportId=randomUUID();
      const title=`${audit.standard} · ${item.clause} · ${item.question}`.slice(0,300);
      const description=`Audit : ${audit.title}\nRéférentiel : ${audit.standard}\nClause : ${item.clause}\nQuestion : ${item.question}\nPreuve : ${item.evidence}\nAudit ID : ${audit.id}`;
      await session.db.query(`INSERT INTO app.reports(id,tenant_id,site_id,title,description,kind,severity,occurred_at,reported_by,currency)
        VALUES($1,$2,$3,$4,$5,'nonconformity',$6,clock_timestamp(),$7,$8)`,[reportId,session.tenant.id,audit.siteId,title,description,input.severity,session.actor.id,input.currency]);
      await session.db.query(`INSERT INTO app.audit_findings(id,tenant_id,site_id,audit_id,item_id,report_id,created_by) VALUES($1,$2,$3,$4,$5,$6,$7)`,[randomUUID(),session.tenant.id,audit.siteId,id,item.id,reportId,session.actor.id]);
      return this.detailIn(session,id);
    });
  }
  history(principal:Principal,tenant:string|undefined,id:string):Promise<ReportEvent[]> {
    return this.database.withTenant(principal,tenant,async session=>{
      await this.detailIn(session,id);
      const {rows}=await session.db.query<ReportEvent>(`SELECT id,actor_id AS "actorId",operation,occurred_at AS "occurredAt",before_data AS "before",after_data AS "after"
        FROM app.audit_session_events WHERE tenant_id=$1 AND audit_id=$2 ORDER BY occurred_at DESC,id LIMIT 100`,[session.tenant.id,id]);
      return rows;
    });
  }
}

function auditPeriodFilter(tenantId:string,query:{siteId?:string;status?:string;search?:string;year?:number;month?:number}) {
  let from:string|null=null,until:string|null=null;
  if(query.year){
    const month=query.month||1;
    from=`${query.year}-${String(month).padStart(2,'0')}-01`;
    until=query.month&&month<12?`${query.year}-${String(month+1).padStart(2,'0')}-01`:`${query.year+1}-01-01`;
  }
  return {
    where:`WHERE a.tenant_id=$1 AND ($2::uuid IS NULL OR a.site_id=$2) AND ($3::text IS NULL OR a.status=$3)
      AND ($4::text='' OR strpos(lower(a.title||' '||a.standard),lower($4))>0)
      AND ($5::date IS NULL OR (a.starts_on<$6::date AND a.ends_on>=$5::date))`,
    args:[tenantId,query.siteId||null,query.status||null,query.search||'',from,until],
  };
}
const programmeCounts=`jsonb_build_object('total',count(*)::int,
  'planned',count(*) FILTER(WHERE f.status='planned')::int,
  'inProgress',count(*) FILTER(WHERE f.status='in_progress')::int,
  'completed',count(*) FILTER(WHERE f.status='completed')::int,
  'cancelled',count(*) FILTER(WHERE f.status='cancelled')::int,
  'overdue',count(*) FILTER(WHERE (f.status='planned' AND f.starts_on<today.day) OR (f.status='in_progress' AND f.ends_on<today.day))::int)`;
