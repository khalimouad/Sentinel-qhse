import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';

@Injectable()
export class ManagementReviewsService {
  constructor(private readonly database: Database) {}

  async list(principal: Principal, tenantId: string | undefined, siteId?: string) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant }) => {
      const siteFilter = siteId && /^[0-9a-f-]{36}$/i.test(siteId) ? siteId : null;
      const reviewsRes = await db.query(
        `SELECT r.*, s.name AS site_name
         FROM app.management_reviews r
         JOIN app.sites s ON s.tenant_id = r.tenant_id AND s.id = r.site_id
         WHERE r.tenant_id = $1 AND ($2::uuid IS NULL OR r.site_id = $2::uuid)
         ORDER BY r.review_date DESC, r.created_at DESC`,
        [tenant.id, siteFilter],
      );
      const decisionsRes = await db.query(
        `SELECT d.*, u.name AS owner_name
         FROM app.management_review_decisions d
         LEFT JOIN identity.users u ON u.id = d.owner_id
         WHERE d.tenant_id = $1
         ORDER BY d.created_at ASC`,
        [tenant.id],
      );
      const liveRes = await db.query(
        `SELECT
           (SELECT count(*)::int FROM app.actions WHERE tenant_id=$1 AND status='open' AND ($2::uuid IS NULL OR site_id=$2::uuid)) AS open_actions,
           (SELECT count(*)::int FROM app.actions WHERE tenant_id=$1 AND status='closed' AND ($2::uuid IS NULL OR site_id=$2::uuid)) AS closed_actions,
           (SELECT count(*)::int FROM app.actions WHERE tenant_id=$1 AND status='open' AND due_date < current_date AND ($2::uuid IS NULL OR site_id=$2::uuid)) AS overdue_actions,
           (SELECT count(*)::int FROM app.reports WHERE tenant_id=$1 AND ($2::uuid IS NULL OR site_id=$2::uuid)) AS total_reports,
           (SELECT count(*)::int FROM app.risks WHERE tenant_id=$1 AND ($2::uuid IS NULL OR site_id=$2::uuid)) AS total_risks,
           (SELECT count(*)::int FROM app.obligations WHERE tenant_id=$1 AND ($2::uuid IS NULL OR site_id=$2::uuid)) AS total_obligations,
           (SELECT count(*)::int FROM app.documents WHERE tenant_id=$1 AND ($2::uuid IS NULL OR site_id=$2::uuid)) AS published_docs`,
        [tenant.id, siteFilter],
      );
      const live = liveRes.rows[0] || {};
      const byReview = new Map<string, unknown[]>();
      for (const d of decisionsRes.rows) {
        const arr = byReview.get(d.review_id) || [];
        arr.push({
          id: d.id,
          title: d.title,
          ownerId: d.owner_id,
          ownerName: d.owner_name || 'Responsable',
          dueDate: String(d.due_date).slice(0, 10),
          actionId: d.action_id,
        });
        byReview.set(d.review_id, arr);
      }
      const items = reviewsRes.rows.map((r) => ({
        id: r.id,
        siteId: r.site_id,
        siteName: r.site_name,
        title: r.title,
        periodLabel: r.period_label,
        reviewDate: String(r.review_date).slice(0, 10),
        standards: r.standards || ['ISO 9001'],
        chairperson: r.chairperson,
        participants: r.participants,
        status: r.status,
        summary: r.summary,
        inputs: r.inputs_snapshot || {},
        decisions: byReview.get(r.id) || [],
        signedBy: r.signed_by,
        signedAt: r.signed_at,
        signatureHash: r.signature_hash,
        createdAt: r.created_at,
      }));
      return {
        items,
        total: items.length,
        liveInputs: {
          openActions: live.open_actions ?? 0,
          closedActions: live.closed_actions ?? 0,
          overdueActions: live.overdue_actions ?? 0,
          totalReports: live.total_reports ?? 0,
          totalRisks: live.total_risks ?? 0,
          totalObligations: live.total_obligations ?? 0,
          publishedDocs: live.published_docs ?? 0,
        },
      };
    });
  }

  async create(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const title = String(input.title || '').trim();
      if (!title) throw new BadRequestException('Le titre de la revue est requis.');
      const siteId = String(input.siteId || '').trim();
      const siteRes = await db.query(
        'SELECT id, name FROM app.sites WHERE tenant_id=$1 AND ($2::text=\'\' OR id::text=$2) ORDER BY name LIMIT 1',
        [tenant.id, siteId],
      );
      if (!siteRes.rows[0]) throw new BadRequestException('Site introuvable.');
      const id = randomUUID();
      const reviewDate = String(input.reviewDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const standards = Array.isArray(input.standards) ? input.standards : ['ISO 9001'];
      const { rows } = await db.query(
        `INSERT INTO app.management_reviews
           (id, tenant_id, site_id, title, period_label, review_date, standards, chairperson, participants, summary, created_by)
         VALUES ($1,$2,$3,$4,$5,$6::date,$7::jsonb,$8,$9,$10,$11)
         RETURNING *`,
        [
          id,
          tenant.id,
          siteRes.rows[0].id,
          title,
          String(input.periodLabel || '').trim(),
          reviewDate,
          JSON.stringify(standards),
          String(input.chairperson || actor.name).trim(),
          String(input.participants || '').trim(),
          String(input.summary || '').trim(),
          actor.id,
        ],
      );
      const r = rows[0];
      return {
        id: r.id,
        siteId: r.site_id,
        siteName: siteRes.rows[0].name,
        title: r.title,
        periodLabel: r.period_label,
        reviewDate: String(r.review_date).slice(0, 10),
        standards: r.standards,
        chairperson: r.chairperson,
        participants: r.participants,
        status: r.status,
        summary: r.summary,
        inputs: r.inputs_snapshot || {},
        decisions: [],
        signedBy: r.signed_by,
        signedAt: r.signed_at,
        signatureHash: r.signature_hash,
        createdAt: r.created_at,
      };
    });
  }

  async addDecision(principal: Principal, tenantId: string | undefined, reviewId: string, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const title = String(input.title || '').trim();
      if (!title) throw new BadRequestException('Intitulé de décision requis.');
      const rev = await db.query('SELECT id FROM app.management_reviews WHERE tenant_id=$1 AND id=$2', [tenant.id, reviewId]);
      if (!rev.rows[0]) throw new NotFoundException('Revue de direction introuvable.');
      const ownerId = String(input.ownerId || actor.id);
      const dueDate = String(input.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)).slice(0, 10);
      await db.query(
        `INSERT INTO app.management_review_decisions (id, tenant_id, review_id, title, owner_id, due_date)
         VALUES ($1,$2,$3,$4,$5,$6::date)`,
        [randomUUID(), tenant.id, reviewId, title, ownerId, dueDate],
      );
      return this.getOne(db, tenant.id, reviewId);
    });
  }

  async promoteDecisionToAction(principal: Principal, tenantId: string | undefined, reviewId: string, decisionId: string) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const decRes = await db.query(
        `SELECT d.*, r.site_id, r.title AS review_title
         FROM app.management_review_decisions d
         JOIN app.management_reviews r ON r.tenant_id=d.tenant_id AND r.id=d.review_id
         WHERE d.tenant_id=$1 AND d.review_id=$2 AND d.id=$3`,
        [tenant.id, reviewId, decisionId],
      );
      const dec = decRes.rows[0];
      if (!dec) throw new NotFoundException('Décision introuvable.');
      if (!dec.action_id) {
        const actionId = randomUUID();
        await db.query(
          `INSERT INTO app.actions (id, tenant_id, site_id, title, origin, owner_id, priority, status, due_date)
           VALUES ($1,$2,$3,$4,$5,$6,'high','open',$7::date)`,
          [actionId, tenant.id, dec.site_id, dec.title, `Revue de direction · ${dec.review_title}`, dec.owner_id, dec.due_date],
        );
        await db.query(
          'UPDATE app.management_review_decisions SET action_id=$1 WHERE tenant_id=$2 AND id=$3',
          [actionId, tenant.id, decisionId],
        );
      }
      return this.getOne(db, tenant.id, reviewId);
    });
  }

  async finalize(principal: Principal, tenantId: string | undefined, reviewId: string, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const rev = await db.query('SELECT id, title, summary FROM app.management_reviews WHERE tenant_id=$1 AND id=$2', [tenant.id, reviewId]);
      if (!rev.rows[0]) throw new NotFoundException('Revue de direction introuvable.');
      const signer = String(input.signer || actor.name).trim();
      const signedAt = new Date().toISOString();
      const hash = `sha256:${createHash('sha256').update(`${tenant.id}|${reviewId}|${signer}|${signedAt}|${rev.rows[0].summary}`).digest('hex')}`;
      await db.query(
        `UPDATE app.management_reviews
         SET status='approved', signed_by=$1, signed_at=$2::timestamptz, signature_hash=$3, updated_at=clock_timestamp()
         WHERE tenant_id=$4 AND id=$5`,
        [signer, signedAt, hash, tenant.id, reviewId],
      );
      return this.getOne(db, tenant.id, reviewId);
    });
  }

  private async getOne(db: import('pg').PoolClient, tenantId: string, reviewId: string) {
    const rRes = await db.query(
      `SELECT r.*, s.name AS site_name FROM app.management_reviews r
       JOIN app.sites s ON s.tenant_id=r.tenant_id AND s.id=r.site_id
       WHERE r.tenant_id=$1 AND r.id=$2`,
      [tenantId, reviewId],
    );
    const r = rRes.rows[0];
    const dRes = await db.query(
      `SELECT d.*, u.name AS owner_name FROM app.management_review_decisions d
       LEFT JOIN identity.users u ON u.id=d.owner_id
       WHERE d.tenant_id=$1 AND d.review_id=$2 ORDER BY d.created_at ASC`,
      [tenantId, reviewId],
    );
    return {
      id: r.id,
      siteId: r.site_id,
      siteName: r.site_name,
      title: r.title,
      periodLabel: r.period_label,
      reviewDate: String(r.review_date).slice(0, 10),
      standards: r.standards || ['ISO 9001'],
      chairperson: r.chairperson,
      participants: r.participants,
      status: r.status,
      summary: r.summary,
      inputs: r.inputs_snapshot || {},
      decisions: dRes.rows.map((d) => ({
        id: d.id,
        title: d.title,
        ownerId: d.owner_id,
        ownerName: d.owner_name || 'Responsable',
        dueDate: String(d.due_date).slice(0, 10),
        actionId: d.action_id,
      })),
      signedBy: r.signed_by,
      signedAt: r.signed_at,
      signatureHash: r.signature_hash,
      createdAt: r.created_at,
    };
  }
}
