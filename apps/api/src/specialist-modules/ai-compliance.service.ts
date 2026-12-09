import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Principal } from '../auth.js';
import { Database } from '../database.js';

@Injectable()
export class AiComplianceService {
  constructor(private readonly database: Database) {}

  async overview(principal: Principal, tenantId: string | undefined) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant }) => {
      const [profileRes, proposalsRes, qaRes, ddRes, logRes] = await Promise.all([
        db.query('SELECT * FROM app.ai_compliance_profiles WHERE tenant_id=$1', [tenant.id]),
        db.query('SELECT * FROM app.ai_compliance_proposals WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 100', [tenant.id]),
        db.query('SELECT * FROM app.ai_compliance_qa WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 50', [tenant.id]),
        db.query('SELECT * FROM app.ai_compliance_due_diligence WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 50', [tenant.id]),
        db.query('SELECT * FROM app.ai_compliance_audit_log WHERE tenant_id=$1 ORDER BY occurred_at DESC LIMIT 100', [tenant.id]),
      ]);
      const p = profileRes.rows[0];
      const profile = p
        ? {
            jurisdictions: p.jurisdictions,
            sectors: p.sectors,
            domains: p.domains,
            headcountBand: p.headcount_band,
            icpeClassified: p.icpe_classified,
            exportEurope: p.export_europe,
            lastScanAt: p.last_scan_at,
          }
        : {
            jurisdictions: tenant.jurisdictions || ['CI', 'FR'],
            sectors: [],
            domains: ['ISO 9001', 'ISO 14001', 'ISO 45001'],
            headcountBand: '50-249 salariés',
            icpeClassified: false,
            exportEurope: false,
            lastScanAt: new Date().toISOString(),
          };
      const proposals = proposalsRes.rows.map((r) => ({
        id: r.id,
        jurisdiction: r.jurisdiction,
        domain: r.domain,
        title: r.title,
        sourceTitle: r.source_title,
        article: r.article,
        sourceVersion: r.source_version,
        sourceUrl: r.source_url,
        excerpt: r.excerpt,
        impactSummary: r.impact_summary,
        confidence: Number(r.confidence),
        status: r.status,
        detectedAt: String(r.detected_at).slice(0, 10),
        validatedBy: r.validated_by,
        validatedAt: r.validated_at,
        obligationId: r.obligation_id,
      }));
      return {
        profile,
        proposals,
        qaHistory: qaRes.rows.map((r) => ({
          id: r.id,
          question: r.question,
          answer: r.answer,
          citations: r.citations || [],
          jurisdiction: r.jurisdiction,
          engine: r.engine,
          actorName: r.actor_name,
          createdAt: r.created_at,
        })),
        dueDiligence: ddRes.rows.map((r) => ({
          id: r.id,
          thirdPartyName: r.third_party_name,
          country: r.country,
          category: r.category,
          riskLevel: r.risk_level,
          summary: r.summary,
          redFlags: r.red_flags || [],
          recommendedChecks: r.recommended_checks || [],
          status: r.status,
          createdAt: r.created_at,
        })),
        auditLog: logRes.rows.map((r) => ({
          id: r.id,
          action: r.action,
          actorName: r.actor_name,
          detail: r.detail,
          occurredAt: r.occurred_at,
        })),
        stats: {
          pendingProposals: proposals.filter((x) => x.status === 'pending_validation').length,
          validatedProposals: proposals.filter((x) => x.status === 'validated').length,
          totalQuestions: qaRes.rows.length,
          dueDiligenceCount: ddRes.rows.length,
        },
      };
    });
  }

  async updateProfile(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const jurisdictions = Array.isArray(input.jurisdictions) ? input.jurisdictions : tenant.jurisdictions || ['CI', 'FR'];
      const sectors = Array.isArray(input.sectors) ? input.sectors : [];
      const domains = Array.isArray(input.domains) ? input.domains : [];
      const { rows } = await db.query(
        `INSERT INTO app.ai_compliance_profiles (tenant_id, jurisdictions, sectors, domains, headcount_band, icpe_classified, export_europe, last_scan_at, updated_at)
         VALUES ($1,$2::jsonb,$3::jsonb,$4::jsonb,$5,$6,$7,clock_timestamp(),clock_timestamp())
         ON CONFLICT (tenant_id) DO UPDATE SET
           jurisdictions=EXCLUDED.jurisdictions, sectors=EXCLUDED.sectors, domains=EXCLUDED.domains,
           headcount_band=EXCLUDED.headcount_band, icpe_classified=EXCLUDED.icpe_classified,
           export_europe=EXCLUDED.export_europe, updated_at=clock_timestamp()
         RETURNING *`,
        [
          tenant.id,
          JSON.stringify(jurisdictions),
          JSON.stringify(sectors),
          JSON.stringify(domains),
          String(input.headcountBand || '50-249 salariés'),
          Boolean(input.icpeClassified),
          Boolean(input.exportEurope),
        ],
      );
      await db.query(
        'INSERT INTO app.ai_compliance_audit_log (id, tenant_id, action, actor_id, actor_name, detail) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(), tenant.id, 'PROFILE_UPDATE', actor.id, actor.name, `Profil réglementaire mis à jour (${jurisdictions.join(', ')}).`],
      );
      return rows[0];
    });
  }

  async createWatchProposal(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const jurisdiction = String(input.jurisdiction || 'CI').trim();
      const domain = String(input.domain || 'Environnement').trim();
      const id = randomUUID();
      const { rows } = await db.query(
        `INSERT INTO app.ai_compliance_proposals
           (id, tenant_id, jurisdiction, domain, title, source_title, article, source_version, source_url, excerpt, impact_summary, confidence)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          id,
          tenant.id,
          jurisdiction,
          domain,
          String(input.title || `Veille à qualifier — ${domain} (${jurisdiction})`).trim(),
          String(input.sourceTitle || `Source officielle à vérifier (${jurisdiction})`).trim(),
          String(input.article || 'À préciser').trim(),
          String(input.sourceVersion || new Date().getUTCFullYear()).trim(),
          String(input.sourceUrl || 'https://www.iso.org/standards.html').trim(),
          String(input.excerpt || 'Exigence en attente de qualification humaine et de vérification du texte officiel.').trim(),
          String(input.impactSummary || 'Vérifier l’applicabilité site par site avant validation.').trim(),
          0.85,
        ],
      );
      await db.query(
        'INSERT INTO app.ai_compliance_audit_log (id, tenant_id, action, actor_id, actor_name, detail) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(), tenant.id, 'VEILLE_SCAN', actor.id, actor.name, `Proposition de veille créée (${jurisdiction} · ${domain}).`],
      );
      return rows[0];
    });
  }

  async decideProposal(principal: Principal, tenantId: string | undefined, proposalId: string, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const propRes = await db.query('SELECT * FROM app.ai_compliance_proposals WHERE tenant_id=$1 AND id=$2', [tenant.id, proposalId]);
      const prop = propRes.rows[0];
      if (!prop) throw new NotFoundException('Proposition réglementaire introuvable.');
      const status = input.decision === 'reject' ? 'rejected' : 'validated';
      await db.query(
        `UPDATE app.ai_compliance_proposals
         SET status=$1, validated_by=$2, validated_at=clock_timestamp()
         WHERE tenant_id=$3 AND id=$4`,
        [status, actor.name, tenant.id, proposalId],
      );
      await db.query(
        'INSERT INTO app.ai_compliance_audit_log (id, tenant_id, action, actor_id, actor_name, detail) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(), tenant.id, status === 'validated' ? 'PROPOSAL_VALIDATED' : 'PROPOSAL_REJECTED', actor.id, actor.name, `${status}: ${prop.title}`],
      );
      return { id: proposalId, status, validatedBy: actor.name };
    });
  }

  async recordQa(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const question = String(input.question || '').trim();
      const answer = String(input.answer || '').trim();
      if (!question || !answer) throw new BadRequestException('Question et réponse requises.');
      const id = randomUUID();
      const { rows } = await db.query(
        `INSERT INTO app.ai_compliance_qa (id, tenant_id, question, answer, citations, jurisdiction, engine, actor_id, actor_name)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9) RETURNING *`,
        [
          id,
          tenant.id,
          question,
          answer,
          JSON.stringify(Array.isArray(input.citations) ? input.citations : []),
          String(input.jurisdiction || 'CI'),
          String(input.engine || 'Assistant IA'),
          actor.id,
          actor.name,
        ],
      );
      await db.query(
        'INSERT INTO app.ai_compliance_audit_log (id, tenant_id, action, actor_id, actor_name, detail) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(), tenant.id, 'QA_RECORDED', actor.id, actor.name, `Question enregistrée : ${question.slice(0, 90)}`],
      );
      return rows[0];
    });
  }

  async createDueDiligence(principal: Principal, tenantId: string | undefined, input: Record<string, unknown>) {
    return this.database.withTenant(principal, tenantId, async ({ db, tenant, actor, canWrite }) => {
      if (!canWrite) throw new ForbiddenException('Droits d’écriture requis.');
      const thirdPartyName = String(input.thirdPartyName || '').trim();
      if (!thirdPartyName) throw new BadRequestException('Nom du tiers requis.');
      const country = String(input.country || 'CI').trim();
      const category = String(input.category || 'Fournisseur').trim();
      const high = /douan|interméd|agent|public|apporteur|import/i.test(category);
      const riskLevel = high ? 'high' : 'medium';
      const id = randomUUID();
      const { rows } = await db.query(
        `INSERT INTO app.ai_compliance_due_diligence
           (id, tenant_id, third_party_name, country, category, risk_level, summary, red_flags, recommended_checks, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10) RETURNING *`,
        [
          id,
          tenant.id,
          thirdPartyName,
          country,
          category,
          riskLevel,
          `Pré-analyse documentée pour ${thirdPartyName} (${country}) — validation du Responsable Conformité requise.`,
          JSON.stringify(high ? ['Catégorie exposée ISO 37001 — vérification UBO/PPE requise'] : ['Contrôle standard RCCM / bénéficiaires effectifs']),
          JSON.stringify(['Collecter extrait légal récent et déclaration UBO', 'Faire signer la clause anticorruption']),
          actor.id,
        ],
      );
      await db.query(
        'INSERT INTO app.ai_compliance_audit_log (id, tenant_id, action, actor_id, actor_name, detail) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(), tenant.id, 'DUE_DILIGENCE_PRECHECK', actor.id, actor.name, `Pré-analyse tiers « ${thirdPartyName} » (${riskLevel}).`],
      );
      return rows[0];
    });
  }
}
