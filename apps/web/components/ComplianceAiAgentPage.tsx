'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  Globe,
  History,
  Radar,
  Scale,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { exportExcelWorkbook, exportOfficialPdf } from '../lib/report-export';
import BottomDrawer from './ui/BottomDrawer';
import StatusBadge from './ui/StatusBadge';
import { BulletList, StepStrip } from './ui/ReadableGuide';

type RegulatoryProposal = {
  id: string;
  jurisdiction: string;
  domain: string;
  title: string;
  sourceTitle: string;
  article: string;
  sourceVersion: string;
  sourceUrl: string;
  excerpt: string;
  impactSummary: string;
  confidence: number;
  status: 'pending_validation' | 'validated' | 'rejected';
  detectedAt: string;
  validatedBy: string | null;
  validatedAt: string | null;
  obligationId: string | null;
};

type QaItem = {
  id: string;
  question: string;
  answer: string;
  citations: Array<{ title: string; url: string }>;
  jurisdiction: string;
  engine: string;
  actorName: string;
  createdAt: string;
};

type DueDiligenceItem = {
  id: string;
  thirdPartyName: string;
  country: string;
  category: string;
  riskLevel: 'high' | 'medium' | 'low';
  summary: string;
  redFlags: string[];
  recommendedChecks: string[];
  status: string;
  createdAt: string;
};

type AiPayload = {
  profile: {
    jurisdictions: string[];
    sectors: string[];
    domains: string[];
    headcountBand: string;
    icpeClassified: boolean;
    exportEurope: boolean;
    lastScanAt: string;
  };
  proposals: RegulatoryProposal[];
  qaHistory: QaItem[];
  dueDiligence: DueDiligenceItem[];
  auditLog: Array<{ id: string; action: string; actorName: string; detail: string; occurredAt: string }>;
  stats: {
    pendingProposals: number;
    validatedProposals: number;
    totalQuestions: number;
    dueDiligenceCount: number;
  };
};

type SubTab = 'watch' | 'qa' | 'profile' | 'audit';

export default function ComplianceAiAgentPage({
  context,
  siteName,
}: {
  context: WorkspaceContext;
  siteName: string;
}) {
  const [data, setData] = useState<AiPayload | null>(null);
  const [tab, setTab] = useState<SubTab>('watch');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [question, setQuestion] = useState('');
  const [qaJurisdiction, setQaJurisdiction] = useState('CI');
  const [scanOpen, setScanOpen] = useState(false);
  const [ddOpen, setDdOpen] = useState(false);

  const tenant = context.tenant.id;
  const activeSite = context.sites.find((s) => s.name === siteName) || context.sites[0];

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<AiPayload>('ai-compliance', tenant);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger l’Agent IA Conformité.');
    } finally {
      setLoading(false);
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decideProposal(proposalId: string, decision: 'validate' | 'reject') {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await api(`ai-compliance/proposals/${proposalId}`, tenant, {
        method: 'POST',
        body: JSON.stringify({ decision, siteId: activeSite?.id }),
      });
      await load();
      setFeedback(
        decision === 'validate'
          ? 'Exigence validée humainement et intégrée au registre Conformité (§2.6).'
          : 'Proposition écartée et tracée dans le journal IA.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible d’enregistrer la décision.');
    } finally {
      setBusy(false);
    }
  }

  async function runScan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('ai-compliance/scan', tenant, {
        method: 'POST',
        body: JSON.stringify({
          jurisdiction: String(form.get('jurisdiction') || 'CI'),
          domain: String(form.get('domain') || 'Environnement'),
        }),
      });
      setScanOpen(false);
      await load();
      setFeedback('Veille réglementaire exécutée : nouvelle proposition soumise à validation humaine.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec du scan réglementaire.');
    } finally {
      setBusy(false);
    }
  }

  async function askQuestion(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const isDemo =
        typeof window !== 'undefined' &&
        (window.location.pathname === '/demo' || window.location.pathname.startsWith('/demo/'));
      let apiAnswer: { answer?: string; citations?: Array<{ title: string; url: string }>; engine?: string } = {};
      if (!isDemo) {
        const res = await fetch('/api/ai/compliance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: question.trim(),
            jurisdiction: qaJurisdiction,
            sectors: data?.profile.sectors || [],
          }),
        });
        const parsed = (await res.json()) as typeof apiAnswer & { error?: string };
        if (!res.ok) {
          throw new Error(parsed.error || 'Le service IA est indisponible ou requiert une connexion.');
        }
        apiAnswer = parsed;
      }
      await api('ai-compliance/ask', tenant, {
        method: 'POST',
        body: JSON.stringify({
          question: question.trim(),
          jurisdiction: qaJurisdiction,
          ...(isDemo ? { engine: 'Simulation démo (non vérifié juridiquement)' } : apiAnswer),
        }),
      });
      setQuestion('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de générer une réponse.');
    } finally {
      setBusy(false);
    }
  }

  async function runDueDiligence(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('ai-compliance/due-diligence', tenant, {
        method: 'POST',
        body: JSON.stringify({
          thirdPartyName: String(form.get('thirdPartyName') || ''),
          country: String(form.get('country') || 'CI'),
          category: String(form.get('category') || ''),
        }),
      });
      setDdOpen(false);
      await load();
      setFeedback('Pré-analyse tiers générée (aide à la décision — validation humaine requise).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de lancer la pré-analyse.');
    } finally {
      setBusy(false);
    }
  }

  function exportReport() {
    if (!data) return;
    exportOfficialPdf({
      title: 'Rapport Agent IA Conformité Réglementaire',
      subtitle: `Juridictions : ${data.profile.jurisdictions.join(', ')}`,
      organization: context.tenant.name,
      site: siteName,
      reference: `AI-VEILLE-${new Date().toISOString().slice(0, 10)}`,
      kpis: [
        { label: 'Propositions à valider', value: data.stats.pendingProposals },
        { label: 'Validées au registre', value: data.stats.validatedProposals },
        { label: 'Questions sourcées', value: data.stats.totalQuestions },
        { label: 'Pré-analyses tiers', value: data.stats.dueDiligenceCount },
      ],
      sections: [
        {
          heading: 'Propositions réglementaires détectées',
          table: {
            headers: ['Juridiction', 'Domaine', 'Exigence', 'Source', 'Statut'],
            rows: data.proposals.map((p) => [
              p.jurisdiction,
              p.domain,
              p.title,
              `${p.sourceTitle} (${p.article})`,
              p.status === 'validated' ? 'Validée' : p.status === 'rejected' ? 'Écartée' : 'À valider',
            ]),
          },
        },
        {
          heading: 'Gouvernance IA & Traçabilité',
          bullets: [
            'Aucune exigence réglementaire n’est activée sans validation humaine explicite.',
            'Chaque réponse Q&A cite ses sources juridiques ou normatives.',
            'Toutes les interactions sont journalisées (utilisateur, horodatage, moteur).',
          ],
        },
      ],
    });
  }

  function exportExcel() {
    if (!data) return;
    exportExcelWorkbook(`veille-ia-conformite-${new Date().toISOString().slice(0, 10)}`, [
      {
        name: 'Veille IA',
        headers: ['Juridiction', 'Domaine', 'Titre', 'Source', 'Article', 'Statut', 'Détecté le'],
        rows: data.proposals.map((p) => [
          p.jurisdiction,
          p.domain,
          p.title,
          p.sourceTitle,
          p.article,
          p.status,
          p.detectedAt,
        ]),
      },
      {
        name: 'Journal IA',
        headers: ['Date', 'Action', 'Utilisateur', 'Détail'],
        rows: data.auditLog.map((l) => [l.occurredAt, l.action, l.actorName, l.detail]),
      },
    ]);
  }

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> AGENT IA CONFORMITÉ · VEILLE &amp; AIDE À LA DÉCISION (§3)
          </div>
          <h1>Agent IA Conformité Réglementaire</h1>
          <p className="welcome-sub">
            Veille multi-juridictions sourcée, extraction d’exigences avec validation humaine obligatoire et assistant Q&amp;A cité.
          </p>
        </div>
        <div className="module-header-actions">
          <button type="button" className="button button-outline" onClick={exportReport} disabled={!data}>
            <FileDown size={15} aria-hidden="true" /> PDF
          </button>
          <button type="button" className="button button-outline" onClick={exportExcel} disabled={!data}>
            <FileSpreadsheet size={15} aria-hidden="true" /> Excel
          </button>
          <button type="button" className="button button-primary" onClick={() => setScanOpen(true)} disabled={busy}>
            <Radar size={15} aria-hidden="true" /> Lancer une veille
          </button>
        </div>
      </div>

      <StepStrip
        ariaLabel="Circuit de gouvernance IA"
        steps={[
          { label: '1. Profil site', detail: 'Pays, secteur & normes', done: true },
          { label: '2. Détection sourcée', detail: 'Textes & articles cités', active: tab === 'watch' },
          { label: '3. Validation humaine', detail: 'Intégration registre §2.6', active: tab === 'qa' },
          { label: '4. Audit IA', detail: 'Traçabilité complète', active: tab === 'audit' },
        ]}
      />

      {error && (
        <div className="document-error" role="alert">
          {error}
        </div>
      )}
      {feedback && (
        <div className="status-banner-ok" role="status">
          <CheckCircle2 size={16} aria-hidden="true" /> {feedback}
        </div>
      )}

      {data && (
        <div className="kpi-strip">
          <div className="kpi-tile">
            <span>Propositions à valider</span>
            <strong>{data.stats.pendingProposals}</strong>
          </div>
          <div className="kpi-tile">
            <span>Intégrées au registre</span>
            <strong>{data.stats.validatedProposals}</strong>
          </div>
          <div className="kpi-tile">
            <span>Questions sourcées</span>
            <strong>{data.stats.totalQuestions}</strong>
          </div>
          <div className="kpi-tile">
            <span>Juridictions suivies</span>
            <strong>{data.profile.jurisdictions.length}</strong>
          </div>
        </div>
      )}

      <div className="sub-tabs-bar" role="tablist" aria-label="Vues Agent IA">
        <button type="button" role="tab" aria-selected={tab === 'watch'} className={`sub-tab-btn ${tab === 'watch' ? 'is-active' : ''}`} onClick={() => setTab('watch')}>
          <Radar size={15} aria-hidden="true" /> Veille &amp; Propositions
        </button>
        <button type="button" role="tab" aria-selected={tab === 'qa'} className={`sub-tab-btn ${tab === 'qa' ? 'is-active' : ''}`} onClick={() => setTab('qa')}>
          <Bot size={15} aria-hidden="true" /> Assistant Q&amp;A sourcé
        </button>
        <button type="button" role="tab" aria-selected={tab === 'profile'} className={`sub-tab-btn ${tab === 'profile' ? 'is-active' : ''}`} onClick={() => setTab('profile')}>
          <Globe size={15} aria-hidden="true" /> Profil réglementaire
        </button>
        <button type="button" role="tab" aria-selected={tab === 'audit'} className={`sub-tab-btn ${tab === 'audit' ? 'is-active' : ''}`} onClick={() => setTab('audit')}>
          <History size={15} aria-hidden="true" /> Journal IA &amp; Appui Tiers
        </button>
      </div>

      {loading ? (
        <p className="register-message" role="status">
          Chargement de l’Agent IA Conformité…
        </p>
      ) : !data ? null : tab === 'watch' ? (
        <div className="ai-card-stack">
          {data.proposals.map((prop) => (
            <article key={prop.id} className="panel ai-proposal-card">
              <div className="ai-proposal-head">
                <div>
                  <span className="section-kicker">
                    {prop.jurisdiction} · {prop.domain} · Confiance {Math.round(prop.confidence * 100)} %
                  </span>
                  <h3>{prop.title}</h3>
                </div>
                <StatusBadge
                  tone={prop.status === 'validated' ? 'ok' : prop.status === 'rejected' ? 'muted' : 'warn'}
                >
                  {prop.status === 'validated'
                    ? 'Validée au registre'
                    : prop.status === 'rejected'
                      ? 'Écartée'
                      : 'Validation humaine requise'}
                </StatusBadge>
              </div>
              <p className="ai-proposal-excerpt">« {prop.excerpt} »</p>
              <BulletList
                items={[
                  {
                    icon: <Scale size={14} />,
                    title: 'Référence officielle',
                    text: `${prop.sourceTitle} — ${prop.article} (${prop.sourceVersion})`,
                  },
                  {
                    icon: <Sparkles size={14} />,
                    title: 'Impact opérationnel',
                    text: prop.impactSummary,
                  },
                ]}
              />
              <div className="ai-proposal-footer">
                <a className="button button-outline" href={prop.sourceUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={14} aria-hidden="true" /> Consulter la source
                </a>
                {prop.status === 'pending_validation' ? (
                  <div className="module-header-actions">
                    <button
                      type="button"
                      className="button button-outline"
                      disabled={busy}
                      onClick={() => void decideProposal(prop.id, 'reject')}
                    >
                      <XCircle size={14} aria-hidden="true" /> Écarter
                    </button>
                    <button
                      type="button"
                      className="button button-primary"
                      disabled={busy}
                      onClick={() => void decideProposal(prop.id, 'validate')}
                    >
                      <UserCheck size={14} aria-hidden="true" /> Valider et ajouter au registre
                    </button>
                  </div>
                ) : (
                  <span className="muted-inline">
                    Décision par <b>{prop.validatedBy}</b>
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : tab === 'qa' ? (
        <div className="ai-card-stack">
          <section className="panel">
            <div className="document-title">
              <div>
                <span className="section-kicker">ASSISTANT RÉGLEMENTAIRE SOURCÉ</span>
                <h2>Poser une question QHSE, SST, Environnement ou Anticorruption</h2>
              </div>
            </div>
            <form className="audit-plan-form" onSubmit={(e) => void askQuestion(e)}>
              <div className="field-pair">
                <label className="field-label">
                  Juridiction ciblée
                  <select className="field-input" value={qaJurisdiction} onChange={(e) => setQaJurisdiction(e.target.value)}>
                    <option value="CI">Côte d’Ivoire (CI)</option>
                    <option value="FR">France / UE (FR)</option>
                    <option value="MA">Maroc (MA)</option>
                    <option value="UEMOA">UEMOA / CEDEAO</option>
                    <option value="ISO">Normes ISO / Codex</option>
                  </select>
                </label>
                <label className="field-label">
                  Exemples rapides
                  <div className="pill-filter-bar" style={{ marginTop: 4 }}>
                    <button type="button" className="pill-filter-chip" onClick={() => setQuestion('Quelles sont les obligations d’audit ICPE et suivi des rejets en Côte d’Ivoire ?')}>
                      ICPE / Environnement
                    </button>
                    <button type="button" className="pill-filter-chip" onClick={() => setQuestion('Quelles sont les règles HACCP et traçabilité ISO 22000 ?')}>
                      HACCP / ISO 22000
                    </button>
                    <button type="button" className="pill-filter-chip" onClick={() => setQuestion('Comment structurer la due diligence tiers ISO 37001 / Sapin II ?')}>
                      ISO 37001 / Tiers
                    </button>
                  </div>
                </label>
              </div>
              <label className="field-label">
                Votre question réglementaire
                <textarea
                  className="field-input"
                  rows={3}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ex. : Quelle est la périodicité obligatoire des réunions du CSST et des déclarations d’accident ?"
                  required
                />
              </label>
              <button type="submit" className="button button-primary" disabled={busy || !question.trim()}>
                <Send size={15} aria-hidden="true" /> {busy ? 'Analyse en cours…' : 'Interroger l’Agent IA sourcé'}
              </button>
            </form>
          </section>

          {data.qaHistory.map((item) => (
            <article key={item.id} className="panel ai-qa-card">
              <div className="ai-proposal-head">
                <div>
                  <span className="section-kicker">
                    {item.jurisdiction} · {item.engine} · {new Date(item.createdAt).toLocaleString('fr-FR')}
                  </span>
                  <h3>{item.question}</h3>
                </div>
                <StatusBadge tone="info">Sourcé</StatusBadge>
              </div>
              <p className="ai-qa-answer">{item.answer}</p>
              {item.citations.length > 0 && (
                <div className="ai-citations">
                  <strong>Sources citées :</strong>
                  <ul>
                    {item.citations.map((c, idx) => (
                      <li key={idx}>
                        <a href={c.url} target="_blank" rel="noreferrer">
                          <ExternalLink size={12} aria-hidden="true" /> {c.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : tab === 'profile' ? (
        <section className="panel">
          <span className="section-kicker">PROFIL RÉGLEMENTAIRE MULTI-JURIDICTIONS</span>
          <h2>Paramètres d’applicabilité du site ({siteName})</h2>
          <BulletList
            items={[
              {
                icon: <Globe size={15} />,
                title: 'Juridictions actives',
                text: data.profile.jurisdictions.join(' · '),
              },
              {
                icon: <Scale size={15} />,
                title: 'Secteurs & activités',
                text: data.profile.sectors.join(' · '),
              },
              {
                icon: <ShieldAlert size={15} />,
                title: 'Régimes spécifiques',
                text: `Effectif ${data.profile.headcountBand} · ICPE : ${data.profile.icpeClassified ? 'Oui' : 'Non'} · Export UE : ${data.profile.exportEurope ? 'Oui' : 'Non'}`,
              },
              {
                icon: <Bot size={15} />,
                title: 'Domaines surveillés',
                text: data.profile.domains.join(' · '),
              },
            ]}
          />
        </section>
      ) : (
        <div className="ai-card-stack">
          <section className="panel">
            <div className="document-title">
              <div>
                <span className="section-kicker">APPUI DUE DILIGENCE TIERS (§3.5 · ISO 37001)</span>
                <h2>Pré-analyses de risque tiers (aide à la décision)</h2>
              </div>
              <button type="button" className="button button-primary" onClick={() => setDdOpen(true)}>
                <ShieldAlert size={14} aria-hidden="true" /> Pré-analyser un tiers
              </button>
            </div>
            <div className="ai-card-stack">
              {data.dueDiligence.map((dd) => (
                <article key={dd.id} className="decision-card">
                  <div className="ai-proposal-head">
                    <div>
                      <strong>{dd.thirdPartyName}</strong>
                      <div className="muted-inline">
                        {dd.country} · {dd.category}
                      </div>
                    </div>
                    <StatusBadge tone={dd.riskLevel === 'high' ? 'danger' : 'warn'}>
                      Risque {dd.riskLevel === 'high' ? 'élevé' : 'modéré'}
                    </StatusBadge>
                  </div>
                  <p style={{ margin: '8px 0', fontSize: 13 }}>{dd.summary}</p>
                  <BulletList
                    items={dd.recommendedChecks.map((check) => ({
                      icon: <CheckCircle2 size={13} />,
                      title: 'Vérification recommandée',
                      text: check,
                    }))}
                  />
                </article>
              ))}
            </div>
          </section>

          <section className="panel">
            <span className="section-kicker">JOURNAL D’AUDIT IA (§3.4)</span>
            <h2>Traçabilité complète des opérations IA</h2>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Horodatage</th>
                    <th>Action</th>
                    <th>Utilisateur</th>
                    <th>Détail</th>
                  </tr>
                </thead>
                <tbody>
                  {data.auditLog.map((log) => (
                    <tr key={log.id}>
                      <td>{new Date(log.occurredAt).toLocaleString('fr-FR')}</td>
                      <td>
                        <StatusBadge tone="info">{log.action}</StatusBadge>
                      </td>
                      <td>{log.actorName}</td>
                      <td>{log.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <BottomDrawer
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        title="Lancer une veille réglementaire IA"
        subtitle="L’Agent analyse les textes officiels et propose des exigences soumises à validation humaine."
      >
        <form className="audit-plan-form" onSubmit={(e) => void runScan(e)}>
          <label className="field-label">
            Juridiction
            <select name="jurisdiction" className="field-input" defaultValue="CI">
              <option value="CI">Côte d’Ivoire (CI)</option>
              <option value="FR">France / UE (FR)</option>
              <option value="MA">Maroc (MA)</option>
              <option value="UEMOA">UEMOA / CEDEAO</option>
            </select>
          </label>
          <label className="field-label">
            Domaine réglementaire
            <select name="domain" className="field-input" defaultValue="Environnement">
              <option value="SST">Santé &amp; Sécurité au Travail</option>
              <option value="Environnement">Environnement &amp; ICPE</option>
              <option value="Sécurité alimentaire">Sécurité alimentaire / HACCP</option>
              <option value="Anticorruption">Anticorruption &amp; Éthique</option>
              <option value="Dispositifs médicaux">Dispositifs médicaux (ISO 13485)</option>
              <option value="Cosmétiques BPF">Cosmétiques BPF (ISO 22716)</option>
            </select>
          </label>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setScanOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="button button-primary" disabled={busy}>
              <Radar size={15} aria-hidden="true" /> Exécuter la veille
            </button>
          </div>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={ddOpen}
        onClose={() => setDdOpen(false)}
        title="Pré-analyse IA d’un tiers (ISO 37001)"
        subtitle="Aide à la décision documentée — ne remplace jamais la validation du Responsable Conformité."
      >
        <form className="audit-plan-form" onSubmit={(e) => void runDueDiligence(e)}>
          <label className="field-label">
            Raison sociale du tiers
            <input name="thirdPartyName" className="field-input" placeholder="Ex. : Société Logistique Abidjan SA" required />
          </label>
          <div className="field-pair">
            <label className="field-label">
              Pays
              <input name="country" className="field-input" defaultValue="CI" required />
            </label>
            <label className="field-label">
              Catégorie de tiers
              <input name="category" className="field-input" placeholder="Ex. : Intermédiaire douanier, Fournisseur IT" required />
            </label>
          </div>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setDdOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="button button-primary" disabled={busy}>
              <ShieldAlert size={15} aria-hidden="true" /> Générer la pré-analyse
            </button>
          </div>
        </form>
      </BottomDrawer>
    </div>
  );
}
