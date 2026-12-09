import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';

@Injectable()
export class GovernanceService {
  constructor(private readonly database: Database) {}

  async overview(principal: Principal, tenantId: string | undefined) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant }) => {
      const [delRes, comRes, bcpRes] = await Promise.all([
        db.query('SELECT * FROM app.governance_delegations WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query('SELECT * FROM app.governance_committees WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query('SELECT * FROM app.governance_bcp_plans WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
      ]);
      const bcpPlans = bcpRes.rows.map((r) => ({
        id: r.id,
        title: r.title,
        rto: r.rto,
        rpo: r.rpo,
        owner: r.owner,
        lastExercise: String(r.last_exercise).slice(0, 10),
        nextExercise: String(r.next_exercise).slice(0, 10),
        status: r.status,
      }));
      return {
        delegations: delRes.rows.map((r) => ({
          id: r.id,
          role: r.role,
          holder: r.holder,
          scope: r.scope,
          threshold: r.threshold,
          validUntil: String(r.valid_until).slice(0, 10),
          status: r.status,
        })),
        committees: comRes.rows.map((r) => ({
          id: r.id,
          name: r.name,
          cadence: r.cadence,
          chair: r.chair,
          lastMeeting: String(r.last_meeting).slice(0, 10),
          nextMeeting: String(r.next_meeting).slice(0, 10),
          quorumMet: r.quorum_met,
          keyDecision: r.key_decision,
        })),
        bcpPlans,
        summary: {
          delegations: delRes.rows.length,
          committees: comRes.rows.length,
          bcpTested: bcpPlans.filter((b) => b.status === 'tested').length,
          bcpReviewDue: bcpPlans.filter((b) => b.status === 'review_due').length,
        },
      };
    });
  }

  async createDelegation(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const role = String(input.role || '').trim();
      const holder = String(input.holder || '').trim();
      if (!role || !holder) throw new BadRequestException('Poste et titulaire requis.');
      const validUntil = String(input.validUntil || new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)).slice(0, 10);
      const { rows } = await db.query(
        `INSERT INTO app.governance_delegations (id, tenant_id, role, holder, scope, threshold, valid_until)
         VALUES ($1,$2,$3,$4,$5,$6,$7::date) RETURNING *`,
        [randomUUID(), tenant.id, role, holder, String(input.scope || '').trim(), String(input.threshold || '').trim(), validUntil],
      );
      return rows[0];
    });
  }

  async createCommittee(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const name = String(input.name || '').trim();
      if (!name) throw new BadRequestException('Nom du comité requis.');
      const nextMeeting = String(input.nextMeeting || new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10)).slice(0, 10);
      const { rows } = await db.query(
        `INSERT INTO app.governance_committees (id, tenant_id, name, cadence, chair, next_meeting, key_decision)
         VALUES ($1,$2,$3,$4,$5,$6::date,$7) RETURNING *`,
        [randomUUID(), tenant.id, name, String(input.cadence || 'Trimestrielle'), String(input.chair || actor.name).trim(), nextMeeting, String(input.keyDecision || '').trim()],
      );
      return rows[0];
    });
  }

  async createBcp(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const title = String(input.title || '').trim();
      if (!title) throw new BadRequestException('Scénario PCA/BCP requis.');
      const nextExercise = String(input.nextExercise || new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10)).slice(0, 10);
      const { rows } = await db.query(
        `INSERT INTO app.governance_bcp_plans (id, tenant_id, title, rto, rpo, owner, next_exercise)
         VALUES ($1,$2,$3,$4,$5,$6,$7::date) RETURNING *`,
        [randomUUID(), tenant.id, title, String(input.rto || '4 h'), String(input.rpo || '1 h'), String(input.owner || actor.name).trim(), nextExercise],
      );
      return rows[0];
    });
  }
}
