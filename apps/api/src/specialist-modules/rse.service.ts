import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';

const DEFAULT_SUBJECTS = [
  ['QC1', 'Gouvernance de l’organisation', 'Direction Générale'],
  ['QC2', 'Droits de l’Homme', 'DRH & Conformité'],
  ['QC3', 'Relations et conditions de travail', 'DRH / SST'],
  ['QC4', 'Environnement', 'Resp. Environnement'],
  ['QC5', 'Loyauté des pratiques', 'Resp. Conformité'],
  ['QC6', 'Questions relatives aux consommateurs', 'Resp. Qualité'],
  ['QC7', 'Communautés et développement local', 'Direction Site'],
] as const;

@Injectable()
export class RseService {
  constructor(private readonly database: Database) {}

  async overview(principal: Principal, tenantId: string | undefined) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      let subjRes = await db.query('SELECT * FROM app.rse_subjects WHERE tenant_id=$1 ORDER BY code ASC', [tenant.id]);
      if (subjRes.rows.length === 0 && canWrite) {
        for (const [code, name, owner] of DEFAULT_SUBJECTS) {
          await db.query(
            `INSERT INTO app.rse_subjects (id, tenant_id, code, name, score, maturity, owner)
             VALUES ($1,$2,$3,$4,50,'En progrès',$5) ON CONFLICT (tenant_id, code) DO NOTHING`,
            [randomUUID(), tenant.id, code, name, owner],
          );
        }
        subjRes = await db.query('SELECT * FROM app.rse_subjects WHERE tenant_id=$1 ORDER BY code ASC', [tenant.id]);
      }
      const [indRes, actCountRes] = await Promise.all([
        db.query('SELECT * FROM app.rse_indicators WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query("SELECT count(*)::int AS cnt FROM app.actions WHERE tenant_id=$1 AND origin ILIKE '%RSE%'", [tenant.id]),
      ]);
      const subjects = subjRes.rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        score: r.score,
        maturity: r.maturity,
        owner: r.owner,
        evidence: r.evidence,
        lastAssessed: String(r.last_assessed).slice(0, 10),
      }));
      const avgScore = subjects.length ? Math.round(subjects.reduce((a, b) => a + b.score, 0) / subjects.length) : 0;
      return {
        subjects,
        indicators: indRes.rows.map((r) => ({
          id: r.id,
          domain: r.domain,
          label: r.label,
          value: r.value,
          target: r.target,
          status: r.status,
          period: r.period,
        })),
        summary: {
          avgScore,
          advancedCount: subjects.filter((s) => s.score >= 75).length,
          indicatorCount: indRes.rows.length,
          rseActionsCount: actCountRes.rows[0]?.cnt ?? 0,
        },
      };
    });
  }

  async updateSubject(principal: Principal, tenantId: string | undefined, subjectId: string, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const score = Math.max(0, Math.min(100, Number(input.score ?? 50)));
      const maturity = score >= 75 ? 'Avancé' : score >= 55 ? 'Structuré' : 'En progrès';
      const { rows } = await db.query(
        `UPDATE app.rse_subjects
         SET score=$1, maturity=$2, evidence=COALESCE($3, evidence), last_assessed=current_date
         WHERE tenant_id=$4 AND id=$5 RETURNING *`,
        [score, maturity, typeof input.evidence === 'string' ? input.evidence.trim() : null, tenant.id, subjectId],
      );
      if (!rows[0]) throw new NotFoundException('Question centrale ISO 26000 introuvable.');
      return rows[0];
    });
  }

  async createIndicator(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const label = String(input.label || '').trim();
      const value = String(input.value || '').trim();
      if (!label || !value) throw new BadRequestException('Intitulé et valeur requis.');
      const { rows } = await db.query(
        `INSERT INTO app.rse_indicators (id, tenant_id, domain, label, value, target, status, period)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [
          randomUUID(),
          tenant.id,
          String(input.domain || 'Social'),
          label,
          value,
          String(input.target || '—').trim(),
          input.status === 'watch' ? 'watch' : 'on_track',
          String(input.period || new Date().getUTCFullYear()),
        ],
      );
      return rows[0];
    });
  }

  async createRseAction(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const title = String(input.title || '').trim();
      if (!title) throw new BadRequestException('Titre d’action RSE requis.');
      const siteId = String(input.siteId || '').trim();
      const siteRes = await db.query(
        "SELECT id FROM app.sites WHERE tenant_id=$1 AND ($2::text='' OR id::text=$2) LIMIT 1",
        [tenant.id, siteId],
      );
      if (!siteRes.rows[0]) throw new BadRequestException('Site introuvable.');
      const { rows } = await db.query(
        `INSERT INTO app.actions (id, tenant_id, site_id, title, origin, owner_id, priority, status, due_date)
         VALUES ($1,$2,$3,$4,'RSE ISO 26000',$5,$6,'open',$7::date) RETURNING *`,
        [
          randomUUID(),
          tenant.id,
          siteRes.rows[0].id,
          `[ISO 26000 · RSE] ${title}`,
          String(input.ownerId || actor.id),
          String(input.priority || 'normal'),
          input.dueDate ? String(input.dueDate).slice(0, 10) : null,
        ],
      );
      return rows[0];
    });
  }
}
