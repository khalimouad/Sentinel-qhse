import { Injectable,NotFoundException } from '@nestjs/common';
import type { OverviewSummary } from '@sentinelle/contracts';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';
import { actionColumns } from '../actions/action-query.js';
import { OverviewQuery } from './dto.js';
@Injectable()
export class OverviewService {
  constructor(private readonly database:Database){}
  summary(principal:Principal,tenant:string|undefined,query:OverviewQuery):Promise<OverviewSummary>{
    return this.database.withTenant(principal,tenant,async session=>{
      if(query.siteId){
        const exists=await session.db.query('SELECT id FROM app.sites WHERE tenant_id=$1 AND id=$2',[session.tenant.id,query.siteId]);
        if(!exists.rowCount)throw new NotFoundException('Site introuvable dans votre périmètre.');
      }
      // Every relation retains its own FORCE RLS policy. Global counts and
      // personal follow-ups are read in one SQL statement, without pagination.
      const {rows}=await session.db.query<OverviewSummary>(`WITH today AS (
        SELECT (statement_timestamp() AT TIME ZONE 'UTC')::date AS day
      ), scoped_actions AS (
        SELECT a.* FROM app.actions a WHERE a.tenant_id=$1 AND ($2::uuid IS NULL OR a.site_id=$2)
      ), my_actions AS (
        SELECT a.*,row_number() OVER(ORDER BY CASE WHEN a.due_date<today.day THEN 0 ELSE 1 END,
          CASE WHEN a.priority='high' THEN 0 ELSE 1 END,a.due_date ASC NULLS LAST,a.created_at DESC,a.id) AS rank
        FROM scoped_actions a CROSS JOIN today WHERE a.status='open' AND a.owner_id=identity.actor_id()
      ), published AS (
        SELECT v.id FROM app.document_versions v WHERE v.tenant_id=$1 AND ($2::uuid IS NULL OR v.site_id=$2) AND v.status='published'
      ), scoped_reports AS (
        SELECT r.id,r.title,r.kind,r.status,r.severity,r.occurred_at,r.site_id,r.verifier_id FROM app.reports r WHERE r.tenant_id=$1 AND ($2::uuid IS NULL OR r.site_id=$2)
      ), scoped_audits AS (
        SELECT a.status,a.starts_on,a.ends_on FROM app.audits a WHERE $3::boolean AND a.tenant_id=$1 AND ($2::uuid IS NULL OR a.site_id=$2)
      ), scoped_risks AS (
        SELECT r.residual_score,r.residual_likelihood,r.residual_severity,r.next_review_on FROM app.risks r WHERE $3::boolean AND r.tenant_id=$1
          AND ($2::uuid IS NULL OR r.site_id=$2) AND r.status<>'archived'
      ), scoped_obligations AS (
        SELECT o.source_status,o.assessment_status,o.next_review_on FROM app.obligations o WHERE $3::boolean AND o.tenant_id=$1
          AND ($2::uuid IS NULL OR o.site_id=$2) AND o.lifecycle='active'
      ) SELECT statement_timestamp() AS "asOf",(SELECT day::text FROM today) AS "asOfDate",
        (SELECT count(*)::int FROM app.sites WHERE tenant_id=$1 AND ($2::uuid IS NULL OR id=$2)) AS "siteCount",
        (SELECT jsonb_build_object('total',count(*)::int,'open',count(*) FILTER(WHERE a.status='open')::int,
          'closed',count(*) FILTER(WHERE a.status='closed')::int,
          'overdue',count(*) FILTER(WHERE a.status='open' AND a.due_date<today.day)::int,
          'dueSoon',count(*) FILTER(WHERE a.status='open' AND a.due_date>=today.day AND a.due_date<today.day+30)::int,
          'owners',count(DISTINCT a.owner_id) FILTER(WHERE a.status='open')::int) FROM scoped_actions a CROSS JOIN today) AS actions,
        (SELECT jsonb_build_object('published',count(*)::int,'unread',count(*) FILTER(WHERE NOT EXISTS(
          SELECT 1 FROM app.document_receipts receipt WHERE receipt.tenant_id=$1 AND receipt.version_id=p.id AND receipt.user_id=identity.actor_id()))::int,
          'toReview',(SELECT count(*)::int FROM app.document_versions v WHERE v.tenant_id=$1 AND ($2::uuid IS NULL OR v.site_id=$2) AND v.status='in_review' AND v.reviewer_id=identity.actor_id()),
          'toApprove',(SELECT count(*)::int FROM app.document_versions v WHERE v.tenant_id=$1 AND ($2::uuid IS NULL OR v.site_id=$2) AND v.status='pending_approval' AND v.approver_id=identity.actor_id()))
          FROM published p) AS documents,
        (SELECT jsonb_build_object('open',count(*) FILTER(WHERE r.status<>'closed')::int,
          'criticalOpen',count(*) FILTER(WHERE r.status<>'closed' AND r.severity='critical')::int,
          'effectivenessReviews',count(*) FILTER(WHERE r.status='effectiveness_review' AND r.verifier_id=identity.actor_id())::int) FROM scoped_reports r) AS reports,
        CASE WHEN $3::boolean THEN (SELECT jsonb_build_object('planned',count(*) FILTER(WHERE a.status='planned')::int,
          'inProgress',count(*) FILTER(WHERE a.status='in_progress')::int,
          'completed',count(*) FILTER(WHERE a.status='completed')::int,
          'overdue',count(*) FILTER(WHERE (a.status='planned' AND a.starts_on<today.day) OR (a.status='in_progress' AND a.ends_on<today.day))::int)
          FROM scoped_audits a CROSS JOIN today) ELSE NULL END AS audits,
        CASE WHEN $3::boolean THEN (SELECT jsonb_build_object('tracked',count(*)::int,
          'critical',count(*) FILTER(WHERE r.residual_score>=17)::int,
          'high',count(*) FILTER(WHERE r.residual_score BETWEEN 10 AND 16)::int,
          'moderate',count(*) FILTER(WHERE r.residual_score BETWEEN 5 AND 9)::int,
          'low',count(*) FILTER(WHERE r.residual_score<=4)::int,
          'reviewOverdue',count(*) FILTER(WHERE r.next_review_on<today.day)::int,
          'matrix',(SELECT coalesce(jsonb_agg(cell ORDER BY likelihood,severity),'[]'::jsonb) FROM (
            SELECT r.residual_likelihood AS likelihood,r.residual_severity AS severity,count(*)::int AS count
            FROM scoped_risks r GROUP BY r.residual_likelihood,r.residual_severity
          ) cell))
          FROM scoped_risks r CROSS JOIN today) ELSE NULL END AS risks,
        CASE WHEN $3::boolean THEN (SELECT jsonb_build_object('total',count(*)::int,
          'unverified',count(*) FILTER(WHERE o.source_status='unverified')::int,
          'notAssessed',count(*) FILTER(WHERE o.assessment_status='not_assessed')::int,
          'compliant',count(*) FILTER(WHERE o.assessment_status='compliant')::int,
          'partial',count(*) FILTER(WHERE o.assessment_status='partial')::int,
          'noncompliant',count(*) FILTER(WHERE o.assessment_status='noncompliant')::int,
          'notApplicable',count(*) FILTER(WHERE o.assessment_status='not_applicable')::int,
          'overdue',count(*) FILTER(WHERE o.next_review_on<today.day)::int) FROM scoped_obligations o CROSS JOIN today) ELSE NULL END AS compliance,
        jsonb_build_object('days',(SELECT coalesce(jsonb_agg(day_activity ORDER BY day_activity.date),'[]'::jsonb) FROM (
          SELECT series.day::date::text AS date,
            (SELECT count(*)::int FROM app.audit_events e JOIN scoped_actions a ON a.id=e.action_id
              WHERE (e.occurred_at AT TIME ZONE 'UTC')::date=series.day::date AND e.operation='INSERT') AS created,
            (SELECT count(*)::int FROM app.audit_events e JOIN scoped_actions a ON a.id=e.action_id
              WHERE (e.occurred_at AT TIME ZONE 'UTC')::date=series.day::date AND e.operation='UPDATE'
                AND e.before_data->>'status' IS DISTINCT FROM e.after_data->>'status' AND e.after_data->>'status'='closed') AS closed
          FROM generate_series((SELECT day FROM today)-29,(SELECT day FROM today),interval '1 day') series(day)
        ) day_activity)) AS activity,
        (SELECT coalesce(jsonb_agg(to_jsonb(item) ORDER BY item."occurredAt" DESC),'[]'::jsonb) FROM (
          SELECT r.id,r.title,r.kind,r.severity,r.status,r.occurred_at AS "occurredAt",s.name AS "siteName"
          FROM scoped_reports r JOIN app.sites s ON s.tenant_id=$1 AND s.id=r.site_id
          WHERE r.status<>'closed' ORDER BY r.occurred_at DESC,r.id LIMIT 5
        ) item) AS "latestReports",
        ((SELECT count(*) FROM app.notifications n WHERE n.tenant_id=$1 AND n.recipient_id=identity.actor_id() AND ($2::uuid IS NULL OR n.site_id=$2) AND n.read_at IS NULL)+(SELECT count(*) FROM app.document_notifications n WHERE n.tenant_id=$1 AND n.recipient_id=identity.actor_id() AND ($2::uuid IS NULL OR n.site_id=$2) AND n.read_at IS NULL)+(SELECT count(*) FROM app.document_reminders n WHERE n.tenant_id=$1 AND n.recipient_id=identity.actor_id() AND ($2::uuid IS NULL OR n.site_id=$2) AND n.read_at IS NULL AND EXISTS(SELECT 1 FROM app.document_versions v WHERE v.tenant_id=n.tenant_id AND v.id=n.version_id AND v.status='published') AND NOT EXISTS(SELECT 1 FROM app.document_distribution_cancellations c WHERE c.tenant_id=n.tenant_id AND c.version_id=n.version_id AND c.recipient_id=n.recipient_id) AND NOT EXISTS(SELECT 1 FROM app.document_receipts r WHERE r.tenant_id=n.tenant_id AND r.version_id=n.version_id AND r.user_id=n.recipient_id))+(SELECT count(*) FROM app.audit_report_notifications n WHERE n.tenant_id=$1 AND n.recipient_id=identity.actor_id() AND ($2::uuid IS NULL OR n.site_id=$2) AND n.read_at IS NULL)+(SELECT count(*) FROM app.record_comment_mentions n WHERE n.tenant_id=$1 AND n.recipient_id=identity.actor_id() AND ($2::uuid IS NULL OR n.site_id=$2) AND n.read_at IS NULL))::int AS "notificationUnread",
        (SELECT jsonb_build_object('open',count(*)::int,
          'overdue',count(*) FILTER(WHERE a.due_date<today.day)::int,
          'dueSoon',count(*) FILTER(WHERE a.due_date>=today.day AND a.due_date<today.day+30)::int,
          'items',coalesce((SELECT jsonb_agg(to_jsonb(item)-'rank' ORDER BY item.rank) FROM (
            SELECT ${actionColumns},a.rank FROM my_actions a JOIN app.sites s ON s.id=a.site_id
            JOIN identity.list_members($1) u ON u.id=a.owner_id WHERE a.rank<=6
          ) item),'[]'::jsonb)) FROM my_actions a CROSS JOIN today) AS "myActions"`,[session.tenant.id,query.siteId||null,session.canWrite]);
      return rows[0];
    });
  }
}
