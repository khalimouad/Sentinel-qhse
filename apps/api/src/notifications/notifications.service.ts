import { Injectable, NotFoundException } from '@nestjs/common';
import type { NotificationList,NotificationPreferences,NotificationReceipt,WorkspaceNotification } from '@sentinelle/contracts';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';
import { NotificationQuery } from './dto.js';
const indicatorReminderCtes=`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day), action_reminders AS (
 SELECT a.id,a.tenant_id,a.site_id,a.owner_id AS recipient_id,a.title,a.due_date AS due_on,r.read_at
 FROM app.actions a CROSS JOIN today LEFT JOIN app.action_due_reminder_receipts r ON r.tenant_id=a.tenant_id AND r.action_id=a.id AND r.recipient_id=a.owner_id AND r.due_on=a.due_date
 WHERE a.tenant_id=$1 AND a.owner_id=$2 AND a.status='open' AND a.due_date IS NOT NULL AND a.due_date<=today.day+30
), current_indicators AS (
 SELECT i.id,i.tenant_id,i.site_id,i.process_id,i.title,i.owner_id,i.frequency,
  coalesce(m.measured_on,(i.created_at AT TIME ZONE 'UTC')::date) AS baseline_on,
  (coalesce(m.measured_on,(i.created_at AT TIME ZONE 'UTC')::date)+CASE i.frequency WHEN 'monthly' THEN interval '1 month' WHEN 'quarterly' THEN interval '3 months' WHEN 'annual' THEN interval '1 year' END)::date AS due_on
 FROM app.process_indicators i JOIN app.processes p ON p.tenant_id=i.tenant_id AND p.id=i.process_id AND p.status='active'
 LEFT JOIN LATERAL (SELECT measured_on FROM app.indicator_measurements WHERE tenant_id=i.tenant_id AND indicator_id=i.id ORDER BY measured_on DESC,id DESC LIMIT 1) m ON true
 WHERE i.tenant_id=$1 AND i.owner_id=$2 AND i.frequency<>'other'
 AND NOT EXISTS(SELECT 1 FROM app.process_indicators n WHERE n.tenant_id=i.tenant_id AND n.supersedes_id=i.id)
), indicator_reminders AS (
 SELECT i.*,r.read_at FROM current_indicators i CROSS JOIN today
 LEFT JOIN app.process_indicator_reminder_receipts r ON r.tenant_id=i.tenant_id AND r.indicator_id=i.id AND r.recipient_id=$2 AND r.baseline_on=i.baseline_on
 WHERE i.due_on<=today.day
), review_items AS (
 SELECT 'risk_review_reminder'::text AS kind,r.id AS object_id,r.tenant_id,r.site_id,r.owner_id AS recipient_id,r.title AS item_title,r.next_review_on AS review_on,r.id AS risk_id,NULL::uuid AS obligation_id
 FROM app.risks r WHERE r.tenant_id=$1 AND r.owner_id=$2 AND r.status<>'archived'
 UNION ALL
 SELECT 'obligation_review_reminder'::text,o.id,o.tenant_id,o.site_id,o.owner_id,o.title,o.next_review_on,NULL::uuid,o.id
 FROM app.obligations o WHERE o.tenant_id=$1 AND o.owner_id=$2 AND o.lifecycle='active'
 UNION ALL
 SELECT 'permit_expiry_reminder'::text,p.id,p.tenant_id,p.site_id,p.owner_id,p.title,p.valid_until,NULL::uuid,NULL::uuid
 FROM app.environmental_permits p WHERE p.tenant_id=$1 AND p.owner_id=$2
 AND NOT EXISTS(SELECT 1 FROM app.environmental_permits n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)
), review_reminders AS (
 SELECT i.*,r.read_at FROM review_items i CROSS JOIN today
 LEFT JOIN app.governance_review_reminder_receipts r ON r.tenant_id=i.tenant_id AND r.reminder_kind=i.kind AND r.object_id=i.object_id AND r.recipient_id=i.recipient_id AND r.review_on=i.review_on
 WHERE (i.kind='permit_expiry_reminder' AND i.review_on<=today.day+30) OR (i.kind<>'permit_expiry_reminder' AND i.review_on<today.day)
), qualification_reminders AS (
 SELECT q.id AS object_id,q.tenant_id,q.site_id,q.user_id AS recipient_id,q.standard,q.valid_until AS due_on,r.read_at
 FROM app.auditor_qualifications q CROSS JOIN today
 LEFT JOIN app.auditor_qualification_reminder_receipts r ON r.tenant_id=q.tenant_id AND r.qualification_id=q.id AND r.recipient_id=q.user_id AND r.valid_until=q.valid_until
 WHERE q.tenant_id=$1 AND q.user_id=$2 AND q.valid_until<=today.day+30
 AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations x WHERE x.tenant_id=q.tenant_id AND x.qualification_id=q.id)
), competency_reminders AS (
 SELECT c.id AS object_id,c.tenant_id,c.site_id,c.member_id AS recipient_id,c.competency,c.valid_until AS due_on,r.read_at
 FROM app.competency_records c CROSS JOIN today
 LEFT JOIN app.competency_reminder_receipts r ON r.tenant_id=c.tenant_id AND r.record_id=c.id AND r.recipient_id=$2 AND r.valid_until=c.valid_until
 WHERE c.tenant_id=$1 AND c.member_id=$2 AND c.valid_until IS NOT NULL AND c.valid_until<=today.day+30
 AND NOT EXISTS(SELECT 1 FROM app.competency_records n WHERE n.tenant_id=c.tenant_id AND n.site_id=c.site_id AND n.member_id=c.member_id AND lower(n.competency)=lower(c.competency) AND (n.completed_on,n.created_at,n.id)>(c.completed_on,c.created_at,c.id))
), equipment_reminders AS (
 SELECT v.id AS object_id,v.tenant_id,v.site_id,e.owner_id AS recipient_id,e.name,e.asset_tag,v.next_due_on AS due_on,r.read_at
 FROM app.equipment_events v JOIN app.equipment_register e ON e.tenant_id=v.tenant_id AND e.id=v.equipment_id AND e.site_id=v.site_id CROSS JOIN today
 LEFT JOIN app.equipment_reminder_receipts r ON r.tenant_id=v.tenant_id AND r.event_id=v.id AND r.recipient_id=e.owner_id AND r.due_on=v.next_due_on
 WHERE v.tenant_id=$1 AND e.owner_id=$2 AND v.next_due_on IS NOT NULL AND v.next_due_on<=today.day+30
 AND NOT EXISTS(SELECT 1 FROM app.equipment_events n WHERE n.tenant_id=v.tenant_id AND n.equipment_id=v.equipment_id AND (n.performed_on,n.created_at,n.id)>(v.performed_on,v.created_at,v.id))
), safety_sds_reminders AS (
 SELECT x.id AS object_id,x.tenant_id,x.site_id,x.owner_id AS recipient_id,x.product_name,x.review_due_on AS due_on,r.read_at
 FROM app.safety_sds_records x CROSS JOIN today
 LEFT JOIN app.safety_register_reminder_receipts r ON r.tenant_id=x.tenant_id AND r.reminder_kind='safety_sds_reminder' AND r.object_id=x.id AND r.recipient_id=x.owner_id AND r.due_on=x.review_due_on
 WHERE x.tenant_id=$1 AND x.owner_id=$2 AND x.review_due_on<=today.day+30
 AND NOT EXISTS(SELECT 1 FROM app.safety_sds_records n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)
), safety_contractor_reminders AS (
 SELECT c.id AS object_id,c.tenant_id,c.site_id,c.owner_id AS recipient_id,c.company_name,c.insurance_valid_until AS due_on,r.read_at
 FROM app.safety_contractors c CROSS JOIN today
 LEFT JOIN app.safety_register_reminder_receipts r ON r.tenant_id=c.tenant_id AND r.reminder_kind='safety_contractor_insurance_reminder' AND r.object_id=c.id AND r.recipient_id=c.owner_id AND r.due_on=c.insurance_valid_until
 WHERE c.tenant_id=$1 AND c.owner_id=$2 AND c.insurance_valid_until<=today.day+30 AND c.status IN('approved','conditional')
 AND NOT EXISTS(SELECT 1 FROM app.safety_contractors n WHERE n.tenant_id=c.tenant_id AND n.supersedes_id=c.id)
), safety_ppe_reminders AS (
 SELECT x.id AS object_id,x.tenant_id,x.site_id,x.holder_id AS recipient_id,x.ppe_tag,x.ppe_type,x.inspection_due_on AS due_on,r.read_at
 FROM app.safety_ppe_records x CROSS JOIN today
 LEFT JOIN app.safety_register_reminder_receipts r ON r.tenant_id=x.tenant_id AND r.reminder_kind='safety_ppe_inspection_reminder' AND r.object_id=x.id AND r.recipient_id=x.holder_id AND r.due_on=x.inspection_due_on
 WHERE x.tenant_id=$1 AND x.holder_id=$2 AND x.status='assigned' AND x.inspection_due_on IS NOT NULL AND x.inspection_due_on<=today.day+30
 AND NOT EXISTS(SELECT 1 FROM app.safety_ppe_records n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)
), food_safety_lab_reminders AS (
 SELECT x.id AS object_id,x.tenant_id,x.site_id,p.owner_id AS recipient_id,p.test_name AS item_title,x.next_due_on AS due_on,r.read_at
 FROM app.food_safety_lab_plans p JOIN LATERAL(SELECT q.id,q.tenant_id,q.site_id,q.next_due_on FROM app.food_safety_lab_results q WHERE q.tenant_id=p.tenant_id AND q.plan_id=p.id ORDER BY q.tested_at DESC,q.id DESC LIMIT 1)x ON true CROSS JOIN today
 LEFT JOIN app.food_safety_lab_reminder_receipts r ON r.tenant_id=x.tenant_id AND r.result_id=x.id AND r.recipient_id=p.owner_id AND r.due_on=x.next_due_on
 WHERE p.tenant_id=$1 AND p.owner_id=$2 AND p.active AND x.next_due_on IS NOT NULL AND x.next_due_on<=today.day+30
 AND NOT EXISTS(SELECT 1 FROM app.food_safety_lab_plan_retirements z WHERE z.tenant_id=p.tenant_id AND z.plan_id=p.id)
), food_safety_prerequisite_reminders AS (
 SELECT x.id AS object_id,x.tenant_id,x.site_id,p.owner_id AS recipient_id,p.title AS item_title,x.next_due_on AS due_on,r.read_at
 FROM app.food_safety_prerequisite_programs p JOIN LATERAL(SELECT q.id,q.tenant_id,q.site_id,q.next_due_on FROM app.food_safety_prerequisite_records q WHERE q.tenant_id=p.tenant_id AND q.program_id=p.id ORDER BY q.performed_at DESC,q.id DESC LIMIT 1)x ON true CROSS JOIN today
 LEFT JOIN app.food_safety_prerequisite_reminder_receipts r ON r.tenant_id=x.tenant_id AND r.record_id=x.id AND r.recipient_id=p.owner_id AND r.due_on=x.next_due_on
 WHERE p.tenant_id=$1 AND p.owner_id=$2 AND p.active AND x.next_due_on IS NOT NULL AND x.next_due_on<=today.day+30
 AND NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_retirements z WHERE z.tenant_id=p.tenant_id AND z.program_id=p.id)
)`;
@Injectable()
export class NotificationsService {
  constructor(private readonly database:Database) {}
  preferences(principal:Principal,tenant:string|undefined):Promise<NotificationPreferences> {
    return this.database.withTenant(principal,tenant,async session=>{
      const {rows}=await session.db.query<NotificationPreferences>(`SELECT coalesce(p.action_assigned,true) AS "actionAssigned",coalesce(p.action_comment,true) AS "actionComment",coalesce(p.document_assigned,true) AS "documentAssigned",coalesce(p.audit_report_assigned,true) AS "auditReportAssigned",coalesce(p.updated_at,clock_timestamp()) AS "updatedAt" FROM (SELECT $1::uuid tenant_id,$2::uuid user_id) x LEFT JOIN app.notification_preferences p USING(tenant_id,user_id)`,[session.tenant.id,session.actor.id]);
      return rows[0];
    });
  }
  updatePreferences(principal:Principal,tenant:string|undefined,input:{actionAssigned:boolean;actionComment:boolean;documentAssigned:boolean;auditReportAssigned:boolean}):Promise<NotificationPreferences> {
    return this.database.withTenant(principal,tenant,async session=>{
      const {rows}=await session.db.query<NotificationPreferences>(`INSERT INTO app.notification_preferences(tenant_id,user_id,action_assigned,action_comment,document_assigned,audit_report_assigned) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(tenant_id,user_id) DO UPDATE SET action_assigned=EXCLUDED.action_assigned,action_comment=EXCLUDED.action_comment,document_assigned=EXCLUDED.document_assigned,audit_report_assigned=EXCLUDED.audit_report_assigned RETURNING action_assigned AS "actionAssigned",action_comment AS "actionComment",document_assigned AS "documentAssigned",audit_report_assigned AS "auditReportAssigned",updated_at AS "updatedAt"`,[session.tenant.id,session.actor.id,input.actionAssigned,input.actionComment,input.documentAssigned,input.auditReportAssigned]);
      return rows[0];
    });
  }
  unread(principal:Principal,tenant:string|undefined):Promise<{unread:number}> {
    return this.database.withTenant(principal,tenant,async session=>{
      const {rows}=await session.db.query<{unread:number}>(`${indicatorReminderCtes} SELECT ((SELECT count(*) FROM app.notifications n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.read_at IS NULL AND coalesce((SELECT CASE n.kind WHEN 'action_assigned' THEN p.action_assigned ELSE p.action_comment END FROM app.notification_preferences p WHERE p.tenant_id=n.tenant_id AND p.user_id=n.recipient_id),true))+(SELECT count(*) FROM app.document_notifications n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.read_at IS NULL AND coalesce((SELECT p.document_assigned FROM app.notification_preferences p WHERE p.tenant_id=n.tenant_id AND p.user_id=n.recipient_id),true))+(SELECT count(*) FROM app.document_reminders n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.read_at IS NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=n.tenant_id AND v.id=n.version_id AND v.status='published') AND NOT EXISTS(SELECT 1 FROM app.document_distribution_cancellations c WHERE c.tenant_id=n.tenant_id AND c.version_id=n.version_id AND c.recipient_id=n.recipient_id) AND NOT EXISTS(SELECT 1 FROM app.document_receipts r WHERE r.tenant_id=n.tenant_id AND r.version_id=n.version_id AND r.user_id=n.recipient_id))+(SELECT count(*) FROM app.audit_report_notifications n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.read_at IS NULL AND coalesce((SELECT p.audit_report_assigned FROM app.notification_preferences p WHERE p.tenant_id=n.tenant_id AND p.user_id=n.recipient_id),true))+(SELECT count(*) FROM action_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM indicator_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM review_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM qualification_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM competency_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM equipment_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM safety_sds_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM safety_contractor_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM safety_ppe_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM app.record_comment_mentions n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.read_at IS NULL)+(SELECT count(*) FROM food_safety_lab_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM food_safety_prerequisite_reminders WHERE read_at IS NULL)+(SELECT count(*) FROM app.food_safety_alerts n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.read_at IS NULL)+(SELECT count(*) FROM app.safety_participation_notifications n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.read_at IS NULL AND EXISTS(SELECT 1 FROM app.safety_participation_records r WHERE r.tenant_id=n.tenant_id AND r.id=n.signal_id AND r.site_id=n.site_id AND r.revision=n.signal_revision AND ((n.kind='urgent_manager' AND r.urgency='immediate') OR (n.kind='response_reporter' AND r.reporter_id=$2)) AND NOT EXISTS(SELECT 1 FROM app.safety_participation_records x WHERE x.tenant_id=r.tenant_id AND x.supersedes_id=r.id))))::int AS unread`,[session.tenant.id,session.actor.id]);
      return rows[0];
    });
  }
  list(principal:Principal,tenant:string|undefined,query:NotificationQuery):Promise<NotificationList> {
    return this.database.withTenant(principal,tenant,async session=>{
      const args=[session.tenant.id,session.actor.id,query.filter];
      const inbox=`${indicatorReminderCtes}, inbox AS (
        SELECT n.id,n.kind,n.action_id AS "actionId",a.title AS "actionTitle",NULL::uuid AS "documentId",NULL::text AS "documentTitle",NULL::uuid AS "auditId",NULL::text AS "auditTitle",NULL::uuid AS "processId",NULL::text AS "indicatorTitle",NULL::date AS "dueOn",a.report_id AS "reportId",a.risk_id AS "riskId",a.obligation_id AS "obligationId",n.actor_id AS "actorId",n.created_at AS "createdAt",n.read_at AS "readAt",NULL::text AS "reminderTitle"
        FROM app.notifications n JOIN app.actions a ON a.tenant_id=n.tenant_id AND a.id=n.action_id WHERE n.tenant_id=$1 AND n.recipient_id=$2
        UNION ALL
        SELECT n.id,'document_assigned'::text,NULL::uuid,NULL::text,v.document_id,d.title,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::date,NULL::uuid,NULL::uuid,NULL::uuid,n.actor_id,n.created_at,n.read_at,NULL::text
        FROM app.document_notifications n JOIN app.document_versions v ON v.tenant_id=n.tenant_id AND v.id=n.version_id JOIN app.documents d ON d.tenant_id=v.tenant_id AND d.id=v.document_id WHERE n.tenant_id=$1 AND n.recipient_id=$2
        UNION ALL
        SELECT n.id,'document_reminder'::text,NULL::uuid,NULL::text,v.document_id,d.title,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::date,NULL::uuid,NULL::uuid,NULL::uuid,n.actor_id,n.created_at,n.read_at,NULL::text
        FROM app.document_reminders n JOIN app.document_versions v ON v.tenant_id=n.tenant_id AND v.id=n.version_id JOIN app.documents d ON d.tenant_id=v.tenant_id AND d.id=v.document_id
        WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND v.status='published' AND NOT EXISTS(SELECT 1 FROM app.document_distribution_cancellations c WHERE c.tenant_id=n.tenant_id AND c.version_id=n.version_id AND c.recipient_id=n.recipient_id)
        AND NOT EXISTS(SELECT 1 FROM app.document_receipts r WHERE r.tenant_id=n.tenant_id AND r.version_id=n.version_id AND r.user_id=n.recipient_id)
        UNION ALL
        SELECT n.id,'audit_report_assigned'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,n.audit_id,a.title,NULL::uuid,NULL::text,NULL::date,NULL::uuid,NULL::uuid,NULL::uuid,n.actor_id,n.created_at,n.read_at,NULL::text
        FROM app.audit_report_notifications n JOIN app.audits a ON a.tenant_id=n.tenant_id AND a.id=n.audit_id
        WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND a.status='completed' AND a.report_snapshot IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM app.audit_report_distribution_cancellations c WHERE c.tenant_id=n.tenant_id AND c.audit_id=n.audit_id AND c.recipient_id=n.recipient_id)
        UNION ALL
        SELECT i.id,'action_due_reminder'::text,i.id,i.title,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Échéance de votre action'
        FROM action_reminders i
        UNION ALL
        SELECT i.id,'process_indicator_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.process_id,i.title,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,NULL::text
        FROM indicator_reminders i
        UNION ALL
        SELECT i.object_id,i.kind,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.review_on,NULL::uuid,i.risk_id,i.obligation_id,NULL::uuid,(i.review_on::timestamp AT TIME ZONE 'UTC'),i.read_at,i.item_title
        FROM review_reminders i
        UNION ALL
        SELECT i.object_id,'auditor_qualification_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Qualification '||i.standard||' à renouveler'
        FROM qualification_reminders i
        UNION ALL
        SELECT i.object_id,'competency_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Validité à renouveler : '||i.competency
        FROM competency_reminders i
        UNION ALL
        SELECT i.object_id,'equipment_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Échéance équipement : '||i.name||' · '||i.asset_tag
        FROM equipment_reminders i
        UNION ALL
        SELECT i.object_id,'safety_sds_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Révision FDS : '||i.product_name
        FROM safety_sds_reminders i
        UNION ALL
        SELECT i.object_id,'safety_contractor_insurance_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Assurance sous-traitant : '||i.company_name
        FROM safety_contractor_reminders i
        UNION ALL
        SELECT i.object_id,'safety_ppe_inspection_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Contrôle EPI : '||i.ppe_type||' · '||i.ppe_tag
        FROM safety_ppe_reminders i
        UNION ALL
        SELECT m.id,'record_comment_mention'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::date,NULL::uuid,NULL::uuid,NULL::uuid,m.actor_id,m.created_at,m.read_at,'Vous avez été mentionné dans un commentaire'::text
        FROM app.record_comment_mentions m JOIN app.record_comments c ON c.tenant_id=m.tenant_id AND c.id=m.comment_id AND c.site_id=m.site_id
        WHERE m.tenant_id=$1 AND m.recipient_id=$2 AND app.record_comment_parent_exists(c.tenant_id,c.site_id,c.target_type,c.target_id)
        UNION ALL
        SELECT i.object_id,'food_safety_lab_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Analyse à réaliser : '||i.item_title
        FROM food_safety_lab_reminders i
        UNION ALL
        SELECT i.object_id,'food_safety_prerequisite_reminder'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,i.due_on,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,(i.due_on::timestamp AT TIME ZONE 'UTC'),i.read_at,'Exécution prérequis : '||i.item_title
        FROM food_safety_prerequisite_reminders i
        UNION ALL
        SELECT n.id,'food_safety_alert'::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::date,NULL::uuid,NULL::uuid,NULL::uuid,NULL::uuid,n.created_at,n.read_at,n.title||' — '||n.detail
        FROM app.food_safety_alerts n WHERE n.tenant_id=$1 AND n.recipient_id=$2
        UNION ALL
        SELECT n.id,CASE n.kind WHEN 'urgent_manager' THEN 'safety_participation_urgent' ELSE 'safety_participation_response' END,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::uuid,NULL::text,NULL::date,NULL::uuid,NULL::uuid,NULL::uuid,n.actor_id,n.created_at,n.read_at,CASE n.kind WHEN 'urgent_manager' THEN 'Une situation SST urgente requiert votre prise en charge' ELSE 'Une réponse a été ajoutée à votre signalement SST' END
        FROM app.safety_participation_notifications n JOIN app.safety_participation_records r ON r.tenant_id=n.tenant_id AND r.id=n.signal_id AND r.revision=n.signal_revision
        WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND ((n.kind='urgent_manager' AND r.urgency='immediate') OR (n.kind='response_reporter' AND r.reporter_id=$2)) AND NOT EXISTS(SELECT 1 FROM app.safety_participation_records x WHERE x.tenant_id=r.tenant_id AND x.supersedes_id=r.id)
      )`;
      const visibleInbox=`${inbox}, visible_inbox AS (SELECT i.*,c.target_type AS "commentTargetType",c.target_id AS "commentTargetId",m.comment_id AS "commentId",coalesce(fa.site_id,lr.site_id,pr.site_id) AS "foodSafetySiteId",fa.alert_kind AS "foodSafetyAlertKind",fa.object_id AS "foodSafetyObjectId",coalesce(fh.product_id,lp.product_id) AS "foodSafetyProductId",coalesce(fh.id,lp.hazard_id) AS "foodSafetyHazardId",lp.id AS "foodSafetyPlanId",pp.id AS "foodSafetyPrerequisiteProgramId" FROM inbox i LEFT JOIN app.record_comment_mentions m ON i.kind='record_comment_mention' AND m.tenant_id=$1 AND m.id=i.id LEFT JOIN app.record_comments c ON c.tenant_id=m.tenant_id AND c.id=m.comment_id LEFT JOIN app.food_safety_alerts fa ON i.kind='food_safety_alert' AND fa.tenant_id=$1 AND fa.id=i.id LEFT JOIN app.food_safety_monitoring_records fm ON fa.alert_kind='monitoring_deviation' AND fm.tenant_id=fa.tenant_id AND fm.id=fa.object_id LEFT JOIN app.food_safety_hazards fh ON fh.tenant_id=fm.tenant_id AND fh.id=fm.hazard_id LEFT JOIN app.food_safety_lab_results lr ON ((fa.alert_kind='lab_nonconformity' AND lr.tenant_id=fa.tenant_id AND lr.id=fa.object_id) OR (i.kind='food_safety_lab_reminder' AND lr.tenant_id=$1 AND lr.id=i.id)) LEFT JOIN app.food_safety_lab_plans lp ON lp.tenant_id=lr.tenant_id AND lp.id=lr.plan_id LEFT JOIN app.food_safety_prerequisite_records pr ON ((fa.alert_kind='prerequisite_deviation' AND pr.tenant_id=fa.tenant_id AND pr.id=fa.object_id) OR (i.kind='food_safety_prerequisite_reminder' AND pr.tenant_id=$1 AND pr.id=i.id)) LEFT JOIN app.food_safety_prerequisite_programs pp ON pp.tenant_id=pr.tenant_id AND pp.id=pr.program_id WHERE NOT EXISTS(SELECT 1 FROM app.notification_preferences p WHERE p.tenant_id=$1 AND p.user_id=$2 AND ((i.kind='action_assigned' AND NOT p.action_assigned) OR (i.kind='action_comment' AND NOT p.action_comment) OR (i.kind='document_assigned' AND NOT p.document_assigned) OR (i.kind='audit_report_assigned' AND NOT p.audit_report_assigned))))`;
      const counts=await session.db.query<{total:number;unread:number}>(`${visibleInbox} SELECT count(*) FILTER(WHERE $3::text='all' OR "readAt" IS NULL)::int AS total,count(*) FILTER(WHERE "readAt" IS NULL)::int AS unread FROM visible_inbox`,args);
      const {rows}=await session.db.query<WorkspaceNotification>(`${visibleInbox} SELECT i.*,CASE WHEN i.kind LIKE '%_reminder' THEN 'Rappel automatique' ELSE coalesce(u.name,'Membre de l’organisation') END AS "actorName" FROM visible_inbox i LEFT JOIN identity.list_members($1) u ON u.id=i."actorId"
        WHERE ($3::text='all' OR i."readAt" IS NULL) ORDER BY i."createdAt" DESC,i.id DESC LIMIT $4 OFFSET $5`,[...args,query.limit,query.offset]);
      return {items:rows,...counts.rows[0]};
    });
  }
  read(principal:Principal,tenant:string|undefined,id:string):Promise<NotificationReceipt> {
    return this.database.withTenant(principal,tenant,async session=>{
      const foodSafety=await session.db.query<NotificationReceipt>(`UPDATE app.food_safety_alerts SET read_at=clock_timestamp() WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 AND read_at IS NULL RETURNING id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(foodSafety.rows[0])return foodSafety.rows[0];
      const actionDue=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day) INSERT INTO app.action_due_reminder_receipts(tenant_id,site_id,action_id,recipient_id,due_on) SELECT a.tenant_id,a.site_id,a.id,a.owner_id,a.due_date FROM app.actions a CROSS JOIN today WHERE a.tenant_id=$1 AND a.owner_id=$2 AND a.id=$3 AND a.status='open' AND a.due_date IS NOT NULL AND a.due_date<=today.day+30 ON CONFLICT DO NOTHING RETURNING action_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(actionDue.rows[0])return actionDue.rows[0];
      const labDue=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day) INSERT INTO app.food_safety_lab_reminder_receipts(tenant_id,site_id,result_id,recipient_id,due_on) SELECT x.tenant_id,x.site_id,x.id,p.owner_id,x.next_due_on FROM app.food_safety_lab_plans p JOIN app.food_safety_lab_results x ON x.tenant_id=p.tenant_id AND x.plan_id=p.id CROSS JOIN today WHERE p.tenant_id=$1 AND p.owner_id=$2 AND x.id=$3 AND p.active AND x.next_due_on IS NOT NULL AND x.next_due_on<=today.day+30 AND NOT EXISTS(SELECT 1 FROM app.food_safety_lab_plan_retirements d WHERE d.tenant_id=p.tenant_id AND d.plan_id=p.id) AND NOT EXISTS(SELECT 1 FROM app.food_safety_lab_results n WHERE n.tenant_id=x.tenant_id AND n.plan_id=x.plan_id AND (n.tested_at,n.id)>(x.tested_at,x.id)) ON CONFLICT DO NOTHING RETURNING result_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(labDue.rows[0])return labDue.rows[0];
      const prerequisiteDue=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day) INSERT INTO app.food_safety_prerequisite_reminder_receipts(tenant_id,site_id,record_id,recipient_id,due_on) SELECT x.tenant_id,x.site_id,x.id,p.owner_id,x.next_due_on FROM app.food_safety_prerequisite_programs p JOIN app.food_safety_prerequisite_records x ON x.tenant_id=p.tenant_id AND x.program_id=p.id CROSS JOIN today WHERE p.tenant_id=$1 AND p.owner_id=$2 AND x.id=$3 AND p.active AND x.next_due_on IS NOT NULL AND x.next_due_on<=today.day+30 AND NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_retirements d WHERE d.tenant_id=p.tenant_id AND d.program_id=p.id) AND NOT EXISTS(SELECT 1 FROM app.food_safety_prerequisite_records n WHERE n.tenant_id=x.tenant_id AND n.program_id=x.program_id AND (n.performed_at,n.id)>(x.performed_at,x.id)) ON CONFLICT DO NOTHING RETURNING record_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(prerequisiteDue.rows[0])return prerequisiteDue.rows[0];
      const updated=await session.db.query<NotificationReceipt>(`UPDATE app.notifications SET read_at=clock_timestamp()
        WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 AND read_at IS NULL RETURNING id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(updated.rows[0])return updated.rows[0];
      const document=await session.db.query<NotificationReceipt>(`UPDATE app.document_notifications SET read_at=clock_timestamp() WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 AND read_at IS NULL RETURNING id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(document.rows[0])return document.rows[0];
      const reminder=await session.db.query<NotificationReceipt>(`UPDATE app.document_reminders SET read_at=clock_timestamp() WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 AND read_at IS NULL RETURNING id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(reminder.rows[0])return reminder.rows[0];
      const auditReport=await session.db.query<NotificationReceipt>(`UPDATE app.audit_report_notifications SET read_at=clock_timestamp() WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 AND read_at IS NULL RETURNING id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(auditReport.rows[0])return auditReport.rows[0];
      const mention=await session.db.query<NotificationReceipt>(`UPDATE app.record_comment_mentions SET read_at=clock_timestamp() WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 AND read_at IS NULL RETURNING id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(mention.rows[0])return mention.rows[0];
      const indicator=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day), current_indicator AS (
        SELECT i.id,i.site_id,i.process_id,i.owner_id,i.frequency,coalesce(m.measured_on,(i.created_at AT TIME ZONE 'UTC')::date) AS baseline_on
        FROM app.process_indicators i JOIN app.processes p ON p.tenant_id=i.tenant_id AND p.id=i.process_id AND p.status='active'
        LEFT JOIN LATERAL (SELECT measured_on FROM app.indicator_measurements WHERE tenant_id=i.tenant_id AND indicator_id=i.id ORDER BY measured_on DESC,id DESC LIMIT 1) m ON true
        WHERE i.tenant_id=$1 AND i.id=$3 AND i.owner_id=$2 AND i.frequency<>'other'
          AND NOT EXISTS(SELECT 1 FROM app.process_indicators n WHERE n.tenant_id=i.tenant_id AND n.supersedes_id=i.id)
      ), due AS (SELECT i.*,(i.baseline_on+CASE i.frequency WHEN 'monthly' THEN interval '1 month' WHEN 'quarterly' THEN interval '3 months' WHEN 'annual' THEN interval '1 year' END)::date AS due_on FROM current_indicator i)
      INSERT INTO app.process_indicator_reminder_receipts(tenant_id,site_id,indicator_id,recipient_id,baseline_on)
      SELECT $1,i.site_id,i.id,$2,i.baseline_on FROM due i CROSS JOIN today WHERE i.due_on<=today.day
      ON CONFLICT(tenant_id,indicator_id,recipient_id,baseline_on) DO NOTHING
      RETURNING indicator_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(indicator.rows[0])return indicator.rows[0];
      const review=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day), review_items AS (
        SELECT 'risk_review_reminder'::text AS kind,r.id,r.site_id,r.owner_id,r.next_review_on FROM app.risks r WHERE r.tenant_id=$1 AND r.owner_id=$2 AND r.id=$3 AND r.status<>'archived'
        UNION ALL SELECT 'obligation_review_reminder'::text,o.id,o.site_id,o.owner_id,o.next_review_on FROM app.obligations o WHERE o.tenant_id=$1 AND o.owner_id=$2 AND o.id=$3 AND o.lifecycle='active'
        UNION ALL SELECT 'permit_expiry_reminder'::text,p.id,p.site_id,p.owner_id,p.valid_until FROM app.environmental_permits p WHERE p.tenant_id=$1 AND p.owner_id=$2 AND p.id=$3 AND NOT EXISTS(SELECT 1 FROM app.environmental_permits n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)
      ) INSERT INTO app.governance_review_reminder_receipts(tenant_id,site_id,reminder_kind,object_id,recipient_id,review_on)
      SELECT $1,i.site_id,i.kind,i.id,$2,i.next_review_on FROM review_items i CROSS JOIN today WHERE (i.kind='permit_expiry_reminder' AND i.next_review_on<=today.day+30) OR (i.kind<>'permit_expiry_reminder' AND i.next_review_on<today.day)
      ON CONFLICT(tenant_id,reminder_kind,object_id,recipient_id,review_on) DO NOTHING
      RETURNING object_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(review.rows[0])return review.rows[0];
      const qualification=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day)
        INSERT INTO app.auditor_qualification_reminder_receipts(tenant_id,site_id,qualification_id,recipient_id,valid_until)
        SELECT q.tenant_id,q.site_id,q.id,q.user_id,q.valid_until FROM app.auditor_qualifications q CROSS JOIN today
        WHERE q.tenant_id=$1 AND q.id=$3 AND q.user_id=$2 AND q.valid_until<=today.day+30
          AND NOT EXISTS(SELECT 1 FROM app.auditor_qualification_revocations x WHERE x.tenant_id=q.tenant_id AND x.qualification_id=q.id)
        ON CONFLICT(tenant_id,qualification_id,recipient_id,valid_until) DO NOTHING
        RETURNING qualification_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(qualification.rows[0])return qualification.rows[0];
      const competency=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day)
        INSERT INTO app.competency_reminder_receipts(tenant_id,site_id,record_id,recipient_id,valid_until)
        SELECT c.tenant_id,c.site_id,c.id,c.member_id,c.valid_until FROM app.competency_records c CROSS JOIN today
        WHERE c.tenant_id=$1 AND c.id=$3 AND c.member_id=$2 AND c.valid_until<=today.day+30
          AND NOT EXISTS(SELECT 1 FROM app.competency_records n WHERE n.tenant_id=c.tenant_id AND n.site_id=c.site_id AND n.member_id=c.member_id AND lower(n.competency)=lower(c.competency) AND (n.completed_on,n.created_at,n.id)>(c.completed_on,c.created_at,c.id))
        ON CONFLICT(tenant_id,record_id,recipient_id,valid_until) DO NOTHING
        RETURNING record_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(competency.rows[0])return competency.rows[0];
      const equipment=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day), latest AS (
       SELECT v.id,v.site_id,v.next_due_on,e.owner_id,row_number() OVER(PARTITION BY v.equipment_id ORDER BY v.performed_on DESC,v.created_at DESC,v.id DESC) AS rn FROM app.equipment_events v JOIN app.equipment_register e ON e.tenant_id=v.tenant_id AND e.id=v.equipment_id WHERE v.tenant_id=$1 AND e.owner_id=$2 AND v.id=$3 AND v.next_due_on IS NOT NULL)
       INSERT INTO app.equipment_reminder_receipts(tenant_id,site_id,event_id,recipient_id,due_on) SELECT $1,l.site_id,l.id,$2,l.next_due_on FROM latest l CROSS JOIN today WHERE l.rn=1 AND l.next_due_on<=today.day+30 ON CONFLICT(tenant_id,event_id,recipient_id,due_on) DO NOTHING RETURNING event_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(equipment.rows[0])return equipment.rows[0];
      const safety=await session.db.query<NotificationReceipt>(`WITH today AS (SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day), items AS (
       SELECT 'safety_sds_reminder'::text kind,x.id,x.site_id,x.owner_id recipient_id,x.review_due_on due_on FROM app.safety_sds_records x WHERE x.tenant_id=$1 AND x.id=$3 AND x.owner_id=$2 AND NOT EXISTS(SELECT 1 FROM app.safety_sds_records n WHERE n.tenant_id=x.tenant_id AND n.supersedes_id=x.id)
       UNION ALL SELECT 'safety_contractor_insurance_reminder',c.id,c.site_id,c.owner_id,c.insurance_valid_until FROM app.safety_contractors c WHERE c.tenant_id=$1 AND c.id=$3 AND c.owner_id=$2 AND c.status IN('approved','conditional') AND NOT EXISTS(SELECT 1 FROM app.safety_contractors n WHERE n.tenant_id=c.tenant_id AND n.supersedes_id=c.id)
       UNION ALL SELECT 'safety_ppe_inspection_reminder',p.id,p.site_id,p.holder_id,p.inspection_due_on FROM app.safety_ppe_records p WHERE p.tenant_id=$1 AND p.id=$3 AND p.holder_id=$2 AND p.status='assigned' AND p.inspection_due_on IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.safety_ppe_records n WHERE n.tenant_id=p.tenant_id AND n.supersedes_id=p.id)
      ) INSERT INTO app.safety_register_reminder_receipts(tenant_id,site_id,reminder_kind,object_id,recipient_id,due_on)
      SELECT $1,i.site_id,i.kind,i.id,$2,i.due_on FROM items i CROSS JOIN today WHERE i.due_on<=today.day+30
      ON CONFLICT(tenant_id,reminder_kind,object_id,recipient_id,due_on) DO NOTHING RETURNING object_id AS id,read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(safety.rows[0])return safety.rows[0];
      const urgent=await session.db.query<NotificationReceipt>(`UPDATE app.safety_participation_notifications n SET read_at=clock_timestamp()
       WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.id=$3 AND n.read_at IS NULL
       AND EXISTS(SELECT 1 FROM app.safety_participation_records r WHERE r.tenant_id=n.tenant_id AND r.id=n.signal_id AND r.site_id=n.site_id AND r.revision=n.signal_revision AND ((n.kind='urgent_manager' AND r.urgency='immediate') OR (n.kind='response_reporter' AND r.reporter_id=$2)) AND NOT EXISTS(SELECT 1 FROM app.safety_participation_records x WHERE x.tenant_id=r.tenant_id AND x.supersedes_id=r.id))
       RETURNING n.id,n.read_at AS "readAt"`,[session.tenant.id,session.actor.id,id]);
      if(urgent.rows[0])return urgent.rows[0];
      const {rows}=await session.db.query<NotificationReceipt>(`SELECT id,read_at AS "readAt" FROM app.notifications WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 UNION ALL SELECT id,read_at AS "readAt" FROM app.document_notifications WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 UNION ALL SELECT n.id,n.read_at AS "readAt" FROM app.document_reminders n WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.id=$3 AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=n.tenant_id AND v.id=n.version_id AND v.status='published') AND NOT EXISTS(SELECT 1 FROM app.document_distribution_cancellations c WHERE c.tenant_id=n.tenant_id AND c.version_id=n.version_id AND c.recipient_id=n.recipient_id) AND NOT EXISTS(SELECT 1 FROM app.document_receipts r WHERE r.tenant_id=n.tenant_id AND r.version_id=n.version_id AND r.user_id=n.recipient_id) UNION ALL SELECT n.id,n.read_at AS "readAt" FROM app.audit_report_notifications n JOIN app.audits a ON a.tenant_id=n.tenant_id AND a.id=n.audit_id WHERE n.tenant_id=$1 AND n.recipient_id=$2 AND n.id=$3 AND a.status='completed' AND a.report_snapshot IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.audit_report_distribution_cancellations c WHERE c.tenant_id=n.tenant_id AND c.audit_id=n.audit_id AND c.recipient_id=n.recipient_id) UNION ALL SELECT action_id AS id,read_at AS "readAt" FROM app.action_due_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND action_id=$3 UNION ALL SELECT indicator_id AS id,read_at AS "readAt" FROM app.process_indicator_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND indicator_id=$3 UNION ALL SELECT object_id AS id,read_at AS "readAt" FROM app.governance_review_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND object_id=$3 UNION ALL SELECT qualification_id AS id,read_at AS "readAt" FROM app.auditor_qualification_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND qualification_id=$3 UNION ALL SELECT record_id AS id,read_at AS "readAt" FROM app.competency_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND record_id=$3 UNION ALL SELECT event_id AS id,read_at AS "readAt" FROM app.equipment_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND event_id=$3 UNION ALL SELECT object_id AS id,read_at AS "readAt" FROM app.safety_register_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND object_id=$3 UNION ALL SELECT id,read_at AS "readAt" FROM app.safety_participation_notifications WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 UNION ALL SELECT id,read_at AS "readAt" FROM app.record_comment_mentions WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 UNION ALL SELECT id,read_at AS "readAt" FROM app.food_safety_alerts WHERE tenant_id=$1 AND recipient_id=$2 AND id=$3 UNION ALL SELECT result_id AS id,read_at AS "readAt" FROM app.food_safety_lab_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND result_id=$3 UNION ALL SELECT record_id AS id,read_at AS "readAt" FROM app.food_safety_prerequisite_reminder_receipts WHERE tenant_id=$1 AND recipient_id=$2 AND record_id=$3`,[session.tenant.id,session.actor.id,id]);
      if(!rows[0])throw new NotFoundException('Notification introuvable.');
      return rows[0];
    });
  }
}
