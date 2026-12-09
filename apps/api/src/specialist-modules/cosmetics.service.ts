import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';

@Injectable()
export class CosmeticsService {
  constructor(private readonly database: Database) {}

  async overview(principal: Principal, tenantId: string | undefined) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant }) => {
      const [rmRes, batchRes, devRes] = await Promise.all([
        db.query('SELECT * FROM app.cosmetics_raw_materials WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query('SELECT * FROM app.cosmetics_batches WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query('SELECT * FROM app.cosmetics_deviations WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
      ]);
      const rawMaterials = rmRes.rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        supplier: r.supplier,
        lot: r.lot,
        coaVerified: r.coa_verified,
        status: r.status,
        receivedOn: String(r.received_on).slice(0, 10),
      }));
      const batches = batchRes.rows.map((r) => ({
        id: r.id,
        batchNumber: r.batch_number,
        productName: r.product_name,
        dipRef: r.dip_ref,
        quantity: r.quantity,
        microCheck: r.micro_check,
        status: r.status,
        releasedBy: r.released_by,
        date: String(r.batch_date).slice(0, 10),
      }));
      const deviations = devRes.rows.map((r) => ({
        id: r.id,
        reference: r.reference,
        kind: r.kind,
        batchNumber: r.batch_number,
        summary: r.summary,
        status: r.status,
        date: String(r.deviation_date).slice(0, 10),
      }));
      return {
        rawMaterials,
        batches,
        deviations,
        summary: {
          rawQuarantine: rawMaterials.filter((r) => r.status === 'quarantine').length,
          batchesReleased: batches.filter((b) => b.status === 'released').length,
          batchesQuarantine: batches.filter((b) => b.status === 'quarantine').length,
          openDeviations: deviations.filter((d) => d.status !== 'closed').length,
        },
      };
    });
  }

  async createRawMaterial(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const name = String(input.name || '').trim();
      const lot = String(input.lot || '').trim().toUpperCase();
      if (!name || !lot) throw new BadRequestException('Nom et numéro de lot requis.');
      const coaVerified = Boolean(input.coaVerified);
      const { rows } = await db.query(
        `INSERT INTO app.cosmetics_raw_materials (id, tenant_id, code, name, supplier, lot, coa_verified, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [
          randomUUID(),
          tenant.id,
          String(input.code || `MP-${String(Date.now()).slice(-4)}`).toUpperCase(),
          name,
          String(input.supplier || '').trim(),
          lot,
          coaVerified,
          coaVerified ? 'released' : 'quarantine',
        ],
      );
      return rows[0];
    });
  }

  async releaseRawMaterial(principal: Principal, tenantId: string | undefined, id: string) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const { rows } = await db.query(
        `UPDATE app.cosmetics_raw_materials SET status='released', coa_verified=true
         WHERE tenant_id=$1 AND id=$2 RETURNING *`,
        [tenant.id, id],
      );
      if (!rows[0]) throw new NotFoundException('Matière première introuvable.');
      return rows[0];
    });
  }

  async createBatch(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const batchNumber = String(input.batchNumber || '').trim().toUpperCase();
      const productName = String(input.productName || '').trim();
      if (!batchNumber || !productName) throw new BadRequestException('Numéro de lot et produit requis.');
      const { rows } = await db.query(
        `INSERT INTO app.cosmetics_batches (id, tenant_id, batch_number, product_name, dip_ref, quantity, micro_check)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [
          randomUUID(),
          tenant.id,
          batchNumber,
          productName,
          String(input.dipRef || 'DIP-COS-001').toUpperCase(),
          Math.max(0, Number(input.quantity || 0)),
          String(input.microCheck || 'En cours labo'),
        ],
      );
      return rows[0];
    });
  }

  async releaseBatch(principal: Principal, tenantId: string | undefined, id: string) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const { rows } = await db.query(
        `UPDATE app.cosmetics_batches SET status='released', micro_check='Conforme', released_by=$1
         WHERE tenant_id=$2 AND id=$3 RETURNING *`,
        [actor.name, tenant.id, id],
      );
      if (!rows[0]) throw new NotFoundException('Lot cosmétique introuvable.');
      return rows[0];
    });
  }

  async createDeviation(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const summary = String(input.summary || '').trim();
      if (!summary) throw new BadRequestException('Description requise.');
      const ref = `DEV-BPF-${String(Date.now()).slice(-4)}`;
      const { rows } = await db.query(
        `INSERT INTO app.cosmetics_deviations (id, tenant_id, reference, kind, batch_number, summary)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [randomUUID(), tenant.id, ref, String(input.kind || 'Déviation BPF'), String(input.batchNumber || ''), summary],
      );
      return rows[0];
    });
  }
}
