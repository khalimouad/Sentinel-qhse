'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  Landmark,
  Plus,
  Shield,
  Users,
} from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { exportOfficialPdf } from '../lib/report-export';
import BottomDrawer from './ui/BottomDrawer';
import StatusBadge from './ui/StatusBadge';
import { StepStrip } from './ui/ReadableGuide';

type GovPayload = {
  delegations: Array<{
    id: string;
    role: string;
    holder: string;
    scope: string;
    threshold: string;
    validUntil: string;
    status: string;
  }>;
  committees: Array<{
    id: string;
    name: string;
    cadence: string;
    chair: string;
    lastMeeting: string;
    nextMeeting: string;
    quorumMet: boolean;
    keyDecision: string;
  }>;
  bcpPlans: Array<{
    id: string;
    title: string;
    rto: string;
    rpo: string;
    owner: string;
    lastExercise: string;
    nextExercise: string;
    status: string;
  }>;
  summary: {
    delegations: number;
    committees: number;
    bcpTested: number;
    bcpReviewDue: number;
  };
};

export default function GovernancePage({
  context,
  siteName,
}: {
  context: WorkspaceContext;
  siteName: string;
}) {
  const [data, setData] = useState<GovPayload | null>(null);
  const [tab, setTab] = useState<'delegations' | 'committees' | 'bcp'>('delegations');
  const [drawer, setDrawer] = useState<'delegation' | 'committee' | 'bcp' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const tenant = context.tenant.id;

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api<GovPayload>('governance', tenant));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger la gouvernance ISO 37000.');
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(endpoint: string, payload: Record<string, unknown>, msg: string) {
    setBusy(true);
    setError('');
    try {
      await api(`governance/${endpoint}`, tenant, { method: 'POST', body: JSON.stringify(payload) });
      setDrawer(null);
      await load();
      setFeedback(msg);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur d’enregistrement.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow"><span className="live-dot" /> GOUVERNANCE &amp; RÉSILIENCE · ISO 37000 (§2.5)</div>
          <h1>Gouvernance &amp; Continuité (ISO 37000)</h1>
          <p className="welcome-sub">Délégations de pouvoirs, comités de gouvernance et plans de continuité d’activité (PCA/BCP).</p>
        </div>
        <div className="module-header-actions">
          <button
            type="button"
            className="button button-outline"
            disabled={!data}
            onClick={() =>
              data &&
              exportOfficialPdf({
                title: 'Synthèse Gouvernance & Continuité (ISO 37000)',
                organization: context.tenant.name,
                site: siteName,
                reference: `GOV-37000-${new Date().toISOString().slice(0, 10)}`,
                kpis: [
                  { label: 'Délégations actives', value: data.summary.delegations },
                  { label: 'Comités', value: data.summary.committees },
                  { label: 'PCA testés', value: data.summary.bcpTested },
                ],
                sections: [
                  {
                    heading: 'Délégations de pouvoirs',
                    table: {
                      headers: ['Poste', 'Titulaire', 'Périmètre', 'Seuil', 'Validité'],
                      rows: data.delegations.map((d) => [d.role, d.holder, d.scope, d.threshold, d.validUntil]),
                    },
                  },
                  {
                    heading: 'Plans de continuité (PCA/BCP)',
                    table: {
                      headers: ['Scénario', 'RTO', 'RPO', 'Pilote', 'Prochain test'],
                      rows: data.bcpPlans.map((b) => [b.title, b.rto, b.rpo, b.owner, b.nextExercise]),
                    },
                  },
                ],
              })
            }
          >
            <FileDown size={15} /> PDF
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => setDrawer(tab === 'delegations' ? 'delegation' : tab === 'committees' ? 'committee' : 'bcp')}
          >
            <Plus size={15} /> {tab === 'delegations' ? 'Délégation' : tab === 'committees' ? 'Comité' : 'Plan PCA'}
          </button>
        </div>
      </div>

      <StepStrip
        ariaLabel="Piliers ISO 37000"
        steps={[
          { label: '1. Pouvoirs', detail: 'Délégations & seuils', active: tab === 'delegations' },
          { label: '2. Comités', detail: 'Quorum & décisions', active: tab === 'committees' },
          { label: '3. Continuité', detail: 'PCA / RTO / RPO', active: tab === 'bcp' },
        ]}
      />

      {error && <div className="document-error" role="alert">{error}</div>}
      {feedback && <div className="status-banner-ok" role="status"><CheckCircle2 size={16} /> {feedback}</div>}

      {data && (
        <div className="kpi-strip">
          <div className="kpi-tile"><span>Délégations actives</span><strong>{data.summary.delegations}</strong></div>
          <div className="kpi-tile"><span>Comités de gouvernance</span><strong>{data.summary.committees}</strong></div>
          <div className="kpi-tile"><span>PCA testés</span><strong>{data.summary.bcpTested}</strong></div>
          <div className="kpi-tile"><span>PCA à retester</span><strong>{data.summary.bcpReviewDue}</strong></div>
        </div>
      )}

      <div className="sub-tabs-bar" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'delegations'} className={`sub-tab-btn ${tab === 'delegations' ? 'is-active' : ''}`} onClick={() => setTab('delegations')}>
          <Landmark size={15} /> Délégations de pouvoirs
        </button>
        <button type="button" role="tab" aria-selected={tab === 'committees'} className={`sub-tab-btn ${tab === 'committees' ? 'is-active' : ''}`} onClick={() => setTab('committees')}>
          <Users size={15} /> Comités &amp; Décisions
        </button>
        <button type="button" role="tab" aria-selected={tab === 'bcp'} className={`sub-tab-btn ${tab === 'bcp' ? 'is-active' : ''}`} onClick={() => setTab('bcp')}>
          <Shield size={15} /> Continuité (PCA / BCP)
        </button>
      </div>

      {data && tab === 'delegations' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Fonction</th><th>Titulaire</th><th>Périmètre</th><th>Seuil d’engagement</th><th>Validité</th></tr>
              </thead>
              <tbody>
                {data.delegations.map((d) => (
                  <tr key={d.id}>
                    <td><strong>{d.role}</strong></td>
                    <td>{d.holder}</td>
                    <td>{d.scope}</td>
                    <td><StatusBadge tone="info">{d.threshold}</StatusBadge></td>
                    <td>{d.validUntil}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && tab === 'committees' && (
        <div className="ai-card-stack">
          {data.committees.map((c) => (
            <article key={c.id} className="panel">
              <div className="ai-proposal-head">
                <div>
                  <span className="section-kicker">{c.cadence} · Présidence : {c.chair}</span>
                  <h3>{c.name}</h3>
                </div>
                <StatusBadge tone="ok">Quorum atteint</StatusBadge>
              </div>
              <p style={{ margin: '8px 0', fontSize: 13 }}>{c.keyDecision}</p>
              <div className="muted-inline">Dernière session : {c.lastMeeting} · Prochaine session : {c.nextMeeting}</div>
            </article>
          ))}
        </div>
      )}

      {data && tab === 'bcp' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Scénario PCA / BCP</th><th>RTO</th><th>RPO</th><th>Pilote</th><th>Prochain exercice</th><th>Statut</th></tr>
              </thead>
              <tbody>
                {data.bcpPlans.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.title}</strong></td>
                    <td>{b.rto}</td>
                    <td>{b.rpo}</td>
                    <td>{b.owner}</td>
                    <td>{b.nextExercise}</td>
                    <td>
                      <StatusBadge tone={b.status === 'tested' ? 'ok' : 'warn'}>
                        {b.status === 'tested' ? 'Testé' : 'Exercice à planifier'}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <BottomDrawer open={drawer === 'delegation'} onClose={() => setDrawer(null)} title="Nouvelle délégation de pouvoir">
        <form
          className="audit-plan-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void submit('delegations', { role: f.get('role'), holder: f.get('holder'), scope: f.get('scope'), threshold: f.get('threshold') }, 'Délégation enregistrée.');
          }}
        >
          <div className="field-pair">
            <label className="field-label">Fonction<input name="role" className="field-input" required /></label>
            <label className="field-label">Titulaire<input name="holder" className="field-input" required /></label>
          </div>
          <label className="field-label">Périmètre délégué<input name="scope" className="field-input" required /></label>
          <label className="field-label">Seuil financier / signature<input name="threshold" className="field-input" placeholder="Ex. : Jusqu’à 10 M XOF" required /></label>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setDrawer(null)}>Annuler</button>
            <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
          </div>
        </form>
      </BottomDrawer>

      <BottomDrawer open={drawer === 'committee'} onClose={() => setDrawer(null)} title="Enregistrer un comité de gouvernance">
        <form
          className="audit-plan-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void submit('committees', { name: f.get('name'), cadence: f.get('cadence'), chair: f.get('chair'), keyDecision: f.get('keyDecision') }, 'Comité enregistré.');
          }}
        >
          <label className="field-label">Nom du comité<input name="name" className="field-input" required /></label>
          <div className="field-pair">
            <label className="field-label">Fréquence<select name="cadence" className="field-input"><option>Mensuelle</option><option>Trimestrielle</option><option>Semestrielle</option></select></label>
            <label className="field-label">Président(e)<input name="chair" className="field-input" defaultValue={context.actor.name} required /></label>
          </div>
          <label className="field-label">Décision clé<textarea name="keyDecision" rows={3} className="field-input" required /></label>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setDrawer(null)}>Annuler</button>
            <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
          </div>
        </form>
      </BottomDrawer>

      <BottomDrawer open={drawer === 'bcp'} onClose={() => setDrawer(null)} title="Ajouter un scénario PCA / BCP">
        <form
          className="audit-plan-form"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void submit('bcp', { title: f.get('title'), rto: f.get('rto'), rpo: f.get('rpo'), owner: f.get('owner') }, 'Plan de continuité ajouté.');
          }}
        >
          <label className="field-label">Scénario de crise<input name="title" className="field-input" required /></label>
          <div className="field-pair">
            <label className="field-label">RTO (durée max arrêt)<input name="rto" className="field-input" defaultValue="4 h" required /></label>
            <label className="field-label">RPO (perte données max)<input name="rpo" className="field-input" defaultValue="1 h" required /></label>
          </div>
          <label className="field-label">Pilote<input name="owner" className="field-input" defaultValue={context.actor.name} required /></label>
          <div className="drawer-actions">
            <button type="button" className="button button-outline" onClick={() => setDrawer(null)}>Annuler</button>
            <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
          </div>
        </form>
      </BottomDrawer>
    </div>
  );
}
