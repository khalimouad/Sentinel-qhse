import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';

@Injectable()
export class MedicalDevicesService {
  constructor(private readonly database: Database) {}

  async overview(principal: Principal, tenantId: string | undefined) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant }) => {
      const [tfRes, riskRes, udiRes, vigRes] = await Promise.all([
        db.query('SELECT * FROM app.medical_tech_files WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query('SELECT * FROM app.medical_risks_14971 WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query('SELECT * FROM app.medical_udi_lots WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
        db.query('SELECT * FROM app.medical_vigilance WHERE tenant_id=$1 ORDER BY created_at DESC', [tenant.id]),
      ]);
      const udiLots = udiRes.rows.map((r) => ({
        id: r.id,
        udiPi: r.udi_pi,
        deviceName: r.device_name,
        manufacturedOn: String(r.manufactured_on).slice(0, 10),
        expiryOn: String(r.expiry_on).slice(0, 10),
        quantity: r.quantity,
        clientsCount: r.clients_count,
        traceDrillMinutes: r.trace_drill_minutes,
        status: r.status,
      }));
      return {
        techFiles: tfRes.rows.map((r) => ({
          id: r.id,
          code: r.code,
          deviceName: r.device_name,
          deviceClass: r.device_class,
          udiDi: r.udi_di,
          version: r.version,
          status: r.status,
          updatedAt: String(r.updated_at).slice(0, 10),
        })),
        risks14971: riskRes.rows.map((r) => ({
          id: r.id,
          deviceCode: r.device_code,
          hazard: r.hazard,
          harm: r.harm,
          severity: r.severity,
          probability: r.probability,
          residualAcceptable: r.residual_acceptable,
          controlMeasure: r.control_measure,
        })),
        udiLots,
        vigilance: vigRes.rows.map((r) => ({
          id: r.id,
          reference: r.reference,
          deviceCode: r.device_code,
          reportType: r.report_type,
          description: r.description,
          authorityNotified: r.authority_notified,
          status: r.status,
          reportedOn: String(r.reported_on).slice(0, 10),
        })),
        summary: {
          techFiles: tfRes.rows.length,
          risksCount: riskRes.rows.length,
          lotsReleased: udiLots.filter((l) => l.status === 'released').length,
          maxTraceMinutes: udiLots.length ? Math.max(...udiLots.map((l) => l.traceDrillMinutes)) : 0,
        },
      };
    });
  }

  async createTechFile(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const code = String(input.code || '').trim().toUpperCase();
      const deviceName = String(input.deviceName || '').trim();
      if (!code || !deviceName) throw new BadRequestException('Code et nom du dispositif requis.');
      const { rows } = await db.query(
        `INSERT INTO app.medical_tech_files (id, tenant_id, code, device_name, device_class, udi_di, version)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [randomUUID(), tenant.id, code, deviceName, String(input.deviceClass || 'Classe IIa'), String(input.udiDi || ''), String(input.version || 'v1.0')],
      );
      return rows[0];
    });
  }

  async createRisk(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const hazard = String(input.hazard || '').trim();
      const harm = String(input.harm || '').trim();
      if (!hazard || !harm) throw new BadRequestException('Danger et dommage ISO 14971 requis.');
      const severity = Math.max(1, Math.min(5, Number(input.severity || 4)));
      const probability = Math.max(1, Math.min(5, Number(input.probability || 2)));
      const { rows } = await db.query(
        `INSERT INTO app.medical_risks_14971 (id, tenant_id, device_code, hazard, harm, severity, probability, control_measure)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [randomUUID(), tenant.id, String(input.deviceCode || 'DT-MD-001'), hazard, harm, severity, probability, String(input.controlMeasure || '').trim()],
      );
      return rows[0];
    });
  }

  async createUdiLot(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const udiPi = String(input.udiPi || '').trim().toUpperCase();
      const deviceName = String(input.deviceName || '').trim();
      if (!udiPi || !deviceName) throw new BadRequestException('UDI-PI et nom du dispositif requis.');
      const expiryOn = String(input.expiryOn || new Date(Date.now() + 730 * 86400000).toISOString().slice(0, 10)).slice(0, 10);
      const { rows } = await db.query(
        `INSERT INTO app.medical_udi_lots (id, tenant_id, udi_pi, device_name, expiry_on, quantity, clients_count, trace_drill_minutes)
         VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8) RETURNING *`,
        [randomUUID(), tenant.id, udiPi, deviceName, expiryOn, Math.max(0, Number(input.quantity || 0)), Math.max(0, Number(input.clientsCount || 0)), Math.max(0, Number(input.traceDrillMinutes || 30))],
      );
      return rows[0];
    });
  }

  async createVigilance(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const description = String(input.description || '').trim();
      if (!description) throw new BadRequestException('Description matériovigilance requise.');
      const ref = `MAT-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-4)}`;
      const { rows } = await db.query(
        `INSERT INTO app.medical_vigilance (id, tenant_id, reference, device_code, report_type, description, authority_notified)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [randomUUID(), tenant.id, ref, String(input.deviceCode || 'DT-MD-001'), String(input.reportType || 'Matériovigilance'), description, Boolean(input.authorityNotified)],
      );
      return rows[0];
    });
  }
}
