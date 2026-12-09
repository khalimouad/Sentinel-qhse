'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  HeartHandshake,
  Plus,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { exportExcelWorkbook, exportOfficialPdf } from '../lib/report-export';
import BottomDrawer from './ui/BottomDrawer';
import StatusBadge from './ui/StatusBadge';
import { StepStrip } from './ui/ReadableGuide';

type RseSubject = {
  id: string;
  code: string;
  name: string;
  score: number;
  maturity: string;
  owner: string;
  evidence: string;
  lastAssessed: string;
};

type RseIndicator = {
  id: string;
  domain: string;
  label: string;
  value: string;
  target: string;
  status: 'on_track' | 'watch';
  period: string;
};

type RsePayload = {
  subjects: RseSubject[];
  indicators: RseIndicator[];
  summary: {
    avgScore: number;
    advancedCount: number;
    indicatorCount: number;
    rseActionsCount: number;
  };
};

export default function RseIso26000Page({
  context,
  siteName,
}: {
  context: WorkspaceContext;
  siteName: string;
}) {
  const [data, setData] = useState<RsePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [editSubject, setEditSubject] = useState<RseSubject | null>(null);
  const [drawer, setDrawer] = useState<'indicator' | 'action' | null>(null);

  const tenant = context.tenant.id;
  const activeSite = context.sites.find((s) => s.name === siteName) || context.sites[0];

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<RsePayload>('rse', tenant);
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger le module RSE ISO 26000.');
    } finally {
      setLoading(false);
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveSubject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editSubject) return;
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await api(`rse/subjects/${editSubject.id}`, tenant, {
        method: 'PATCH',
        body: JSON.stringify({
          score: Number(form.get('score')),
          evidence: String(form.get('evidence') || ''),
        }),
      });
      setEditSubject(null);
      await load();
      setFeedback('Auto-évaluation ISO 26000 mise à jour.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de mise à jour.');
    } finally {
      setBusy(false);
    }
  }

  async function addIndicator(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await api('rse/indicators', tenant, {
        method: 'POST',
        body: JSON.stringify({
          domain: String(form.get('domain') || 'Social'),
          label: String(form.get('label') || ''),
          value: String(form.get('value') || ''),
          target: String(form.get('target') || ''),
          status: String(form.get('status') || 'on_track'),
        }),
      });
      setDrawer(null);
      await load();
      setFeedback('Indicateur RSE ajouté.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur ajout indicateur.');
    } finally {
      setBusy(false);
    }
  }

  async function addRseAction(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await api('rse/actions', tenant, {
        method: 'POST',
        body: JSON.stringify({
          title: String(form.get('title') || ''),
          siteId: activeSite?.id,
          ownerId: String(form.get('ownerId') || context.actor.id),
          priority: String(form.get('priority') || 'normal'),
          dueDate: String(form.get('dueDate') || ''),
        }),
      });
      setDrawer(null);
      await load();
      setFeedback('Action RSE créée dans le plan d’actions unifié.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création action RSE.');
    } finally {
      setBusy(false);
    }
  }

  function exportPdf() {
    if (!data) return;
    exportOfficialPdf({
      title: 'Rapport RSE — Auto-évaluation ISO 26000',
      subtitle: '7 questions centrales, maturité et indicateurs RSE',
      organization: context.tenant.name,
      site: siteName,
      reference: `RSE-26000-${new Date().toISOString().slice(0, 10)}`,
      kpis: [
        { label: 'Score moyen RSE', value: `${data.summary.avgScore} %` },
        { label: 'Questions avancées', value: `${data.summary.advancedCount} / 7` },
        { label: 'Indicateurs suivis', value: data.summary.indicatorCount },
        { label: 'Actions RSE liées', value: data.summary.rseActionsCount },
      ],
      sections: [
        {
          heading: '7 Questions centrales ISO 26000',
          table: {
            headers: ['Code', 'Question centrale', 'Score', 'Maturité', 'Preuves principales'],
            rows: data.subjects.map((s) => [s.code, s.name, `${s.score} %`, s.maturity, s.evidence]),
          },
        },
        {
          heading: 'Indicateurs RSE',
          table: {
            headers: ['Domaine', 'Indicateur', 'Valeur', 'Cible', 'Période'],
            rows: data.indicators.map((i) => [i.domain, i.label, i.value, i.target, i.period]),
          },
        },
      ],
    });
  }

  function exportExcel() {
    if (!data) return;
    exportExcelWorkbook(`rse-iso26000-${new Date().toISOString().slice(0, 10)}`, [
      {
        name: '7 Questions Centrales',
        headers: ['Code', 'Question centrale', 'Score (%)', 'Maturité', 'Pilote', 'Preuves'],
        rows: data.subjects.map((s) => [s.code, s.name, s.score, s.maturity, s.owner, s.evidence]),
      },
      {
        name: 'Indicateurs RSE',
        headers: ['Domaine', 'Indicateur', 'Valeur', 'Cible', 'Période'],
        rows: data.indicators.map((i) => [i.domain, i.label, i.value, i.target, i.period]),
      },
    ]);
  }

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> MODULE SPÉCIALISÉ · ISO 26000 (§2.8)
          </div>
          <h1>RSE — ISO 26000</h1>
          <p className="welcome-sub">
            Auto-évaluation des 7 questions centrales, suivi des indicateurs sociaux/environnementaux et lien direct au plan d’actions.
          </p>
        </div>
        <div className="module-header-actions">
          <button type="button" className="button button-outline" onClick={exportPdf} disabled={!data}>
            <FileDown size={15} aria-hidden="true" /> Rapport PDF
          </button>
          <button type="button" className="button button-outline" onClick={exportExcel} disabled={!data}>
            <FileSpreadsheet size={15} aria-hidden="true" /> Excel
          </button>
          <button type="button" className="button button-outline" onClick={() => setDrawer('indicator')}>
            <Plus size={15} aria-hidden="true" /> Indicateur
          </button>
          <button type="button" className="button button-primary" onClick={() => setDrawer('action')}>
            <Send size={15} aria-hidden="true" /> Action RSE
          </button>
        </div>
      </div>

      <StepStrip
        ariaLabel="Démarche ISO 26000"
        steps={[
          { label: '1. Auto-évaluation', detail: '7 questions centrales', done: true },
          { label: '2. Indicateurs RSE', detail: 'Social, Env., Local', active: true },
          { label: '3. Plan d’actions', detail: 'Relié à Mes actions' },
          { label: '4. Rapport RSE', detail: 'Export PDF & Excel' },
        ]}
      />

      {error && <div className="document-error" role="alert">{error}</div>}
      {feedback && <div className="status-banner-ok" role="status"><CheckCircle2 size={16} /> {feedback}</div>}

      {data && (
        <div className="kpi-strip">
          <div className="kpi-tile"><span>Maturité moyenne</span><strong>{data.summary.avgScore} %</strong></div>
          <div className="kpi-tile"><span>Questions avancées</span><strong>{data.summary.advancedCount} / 7</strong></div>
          <div className="kpi-tile"><span>Indicateurs RSE</span><strong>{data.summary.indicatorCount}</strong></div>
          <div className="kpi-tile"><span>Actions RSE liées</span><strong>{data.summary.rseActionsCount}</strong></div>
        </div>
      )}

      {loading ? (
        <p className="register-message" role="status">Chargement ISO 26000…</p>
      ) : data ? (
        <div className="ai-card-stack">
          <section className="panel">
            <div className="document-title">
              <div>
                <span className="section-kicker">AUTO-ÉVALUATION MATURITÉ</span>
                <h2>Les 7 questions centrales ISO 26000</h2>
              </div>
              <HeartHandshake size={20} aria-hidden="true" />
            </div>
            <div className="rse-subjects-grid">
              {data.subjects.map((subj) => (
                <article key={subj.id} className="decision-card">
                  <div className="ai-proposal-head">
                    <div>
                      <span className="section-kicker">{subj.code} · {subj.owner}</span>
                      <h3>{subj.name}</h3>
                    </div>
                    <StatusBadge tone={subj.score >= 75 ? 'ok' : subj.score >= 55 ? 'info' : 'warn'}>
                      {subj.score} % · {subj.maturity}
                    </StatusBadge>
                  </div>
                  <div className="rse-progress-track" aria-hidden="true">
                    <div className="rse-progress-fill" style={{ width: `${subj.score}%` }} />
                  </div>
                  <p className="muted-inline" style={{ marginTop: 8 }}>{subj.evidence}</p>
                  <div style={{ marginTop: 10 }}>
                    <button type="button" className="button button-outline" onClick={() => setEditSubject(subj)}>
                      <SlidersHorizontal size={14} aria-hidden="true" /> Ajuster le score
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="panel">
            <span className="section-kicker">PILOTAGE EXTRA-FINANCIER</span>
            <h2>Indicateurs RSE suivis</h2>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Domaine</th>
                    <th>Indicateur</th>
                    <th>Valeur</th>
                    <th>Cible</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {data.indicators.map((ind) => (
                    <tr key={ind.id}>
                      <td><StatusBadge tone="info">{ind.domain}</StatusBadge></td>
                      <td><strong>{ind.label}</strong></td>
                      <td>{ind.value}</td>
                      <td>{ind.target}</td>
                      <td>
                        <StatusBadge tone={ind.status === 'on_track' ? 'ok' : 'warn'}>
                          {ind.status === 'on_track' ? 'En cible' : 'À renforcer'}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}

      <BottomDrawer
        open={Boolean(editSubject)}
        onClose={() => setEditSubject(null)}
        title={editSubject ? `${editSubject.code} — ${editSubject.name}` : 'Auto-évaluation'}
        subtitle="Mettez à jour le score de maturité et les éléments de preuve."
      >
        {editSubject && (
          <form className="audit-plan-form" onSubmit={(e) => void saveSubject(e)}>
            <label className="field-label">
              Score de maturité (0 à 100 %)
              <input name="score" type="number" min={0} max={100} defaultValue={editSubject.score} className="field-input" required />
            </label>
            <label className="field-label">
              Preuves &amp; pratiques en place
              <textarea name="evidence" rows={3} defaultValue={editSubject.evidence} className="field-input" required />
            </label>
            <div className="drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setEditSubject(null)}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
            </div>
          </form>
        )}
      </BottomDrawer>

      <BottomDrawer
        open={drawer === 'indicator'}
        onClose={() => setDrawer(null)}
        title="Nouvel indicateur RSE"
        subtitle="Suivez un indicateur social, environnemental, éthique ou territorial."
      >
        <form className="audit-plan-form" onSubmit={(e) => void addIndicator(e)}>
          <label className="field-label">
            Domaine
            <select name="domain" className="field-input" defaultValue="Social">
              <option value="Social">Social</option>
              <option value="Environnement">Environnement</option>
              <option value="Éthique">Éthique</option>
              <option value="Local">Développement local</option>
            </select>
          </label>
          <label className="field-label">
            Intitulé de l’indicateur
            <input name="label" className="field-input" placeholder="Ex. : Part d’énergie renouvelable sur site" required />
          </label>
          <div className="field-pair">
            <label className="field-label">
              Valeur actuelle
              <input name="value" className="field-input" placeholder="Ex. : 34 %" required />
            </label>
            <label className="field-label">
              Cible
              <input name="target" className="field-input" placeholder="Ex. : 50 %" />
            </label>
          </div>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setDrawer(null)}>Annuler</button>
            <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
          </div>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={drawer === 'action'}
        onClose={() => setDrawer(null)}
        title="Créer une action RSE dans le plan unifié"
        subtitle="L’action apparaîtra immédiatement dans Mes actions avec l’origine RSE ISO 26000."
      >
        <form className="audit-plan-form" onSubmit={(e) => void addRseAction(e)}>
          <label className="field-label">
            Action RSE à mener
            <input name="title" className="field-input" placeholder="Ex. : Déployer la charte achats responsables auprès des 20 premiers fournisseurs" required />
          </label>
          <div className="field-pair">
            <label className="field-label">
              Responsable
              <select name="ownerId" className="field-input" defaultValue={context.actor.id}>
                {context.members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Échéance
              <input name="dueDate" type="date" className="field-input" />
            </label>
          </div>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setDrawer(null)}>Annuler</button>
            <button type="submit" className="button button-primary" disabled={busy}>Créer l’action</button>
          </div>
        </form>
      </BottomDrawer>
    </div>
  );
}
