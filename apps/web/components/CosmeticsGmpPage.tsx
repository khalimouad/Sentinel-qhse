'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileDown,
  FlaskConical,
  PackageCheck,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { exportOfficialPdf } from '../lib/report-export';
import BottomDrawer from './ui/BottomDrawer';
import StatusBadge from './ui/StatusBadge';
import { StepStrip } from './ui/ReadableGuide';

type CosmeticsPayload = {
  rawMaterials: Array<{
    id: string;
    code: string;
    name: string;
    supplier: string;
    lot: string;
    coaVerified: boolean;
    status: 'quarantine' | 'released';
    receivedOn: string;
  }>;
  batches: Array<{
    id: string;
    batchNumber: string;
    productName: string;
    dipRef: string;
    quantity: number;
    microCheck: string;
    status: 'quarantine' | 'released';
    releasedBy: string | null;
    date: string;
  }>;
  deviations: Array<{
    id: string;
    reference: string;
    kind: string;
    batchNumber: string;
    summary: string;
    status: string;
    date: string;
  }>;
  summary: {
    rawQuarantine: number;
    batchesReleased: number;
    batchesQuarantine: number;
    openDeviations: number;
  };
};

export default function CosmeticsGmpPage({
  context,
  siteName,
}: {
  context: WorkspaceContext;
  siteName: string;
}) {
  const [data, setData] = useState<CosmeticsPayload | null>(null);
  const [tab, setTab] = useState<'raw' | 'batches' | 'deviations'>('batches');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const tenant = context.tenant.id;

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api<CosmeticsPayload>('cosmetics', tenant));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger le module Cosmétiques ISO 22716.');
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function releaseRaw(id: string) {
    setBusy(true);
    try {
      await api(`cosmetics/raw-materials/${id}`, tenant, { method: 'PATCH', body: JSON.stringify({ status: 'released' }) });
      await load();
      setFeedback('Matière première libérée après vérification CoA.');
    } finally {
      setBusy(false);
    }
  }

  async function releaseBatch(id: string) {
    setBusy(true);
    try {
      await api(`cosmetics/batches/${id}`, tenant, { method: 'PATCH', body: JSON.stringify({ status: 'released' }) });
      await load();
      setFeedback('Lot cosmétique libéré sous votre identité (dossier DIP vérifié).');
    } finally {
      setBusy(false);
    }
  }

  async function submit(endpoint: string, payload: Record<string, unknown>, msg: string) {
    setBusy(true);
    setError('');
    try {
      await api(`cosmetics/${endpoint}`, tenant, { method: 'POST', body: JSON.stringify(payload) });
      setDrawerOpen(false);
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
          <div className="eyebrow"><span className="live-dot" /> MODULE SPÉCIALISÉ · ISO 22716 (§2.10)</div>
          <h1>Cosmétiques — BPF (ISO 22716)</h1>
          <p className="welcome-sub">Quarantaine/libération matières premières, dossiers de lot &amp; DIP, déviations BPF et cosmétovigilance.</p>
        </div>
        <div className="module-header-actions">
          <button
            type="button"
            className="button button-outline"
            disabled={!data}
            onClick={() =>
              data &&
              exportOfficialPdf({
                title: 'Registre BPF Cosmétiques — ISO 22716',
                organization: context.tenant.name,
                site: siteName,
                reference: `COS-22716-${new Date().toISOString().slice(0, 10)}`,
                kpis: [
                  { label: 'MP en quarantaine', value: data.summary.rawQuarantine },
                  { label: 'Lots libérés', value: data.summary.batchesReleased },
                  { label: 'Lots en quarantaine', value: data.summary.batchesQuarantine },
                  { label: 'Déviations ouvertes', value: data.summary.openDeviations },
                ],
                sections: [
                  {
                    heading: 'Dossiers de lot & DIP',
                    table: {
                      headers: ['Lot', 'Produit', 'DIP', 'Quantité', 'Microbiologie', 'Statut'],
                      rows: data.batches.map((b) => [b.batchNumber, b.productName, b.dipRef, b.quantity, b.microCheck, b.status]),
                    },
                  },
                ],
              })
            }
          >
            <FileDown size={15} /> PDF
          </button>
          <button type="button" className="button button-primary" onClick={() => setDrawerOpen(true)}>
            <Plus size={15} /> Ajouter
          </button>
        </div>
      </div>

      <StepStrip
        ariaLabel="Flux BPF ISO 22716"
        steps={[
          { label: '1. Matières 1res', detail: 'CoA & quarantaine', active: tab === 'raw' },
          { label: '2. Dossiers de lot', detail: 'Contrôle & libération DIP', active: tab === 'batches' },
          { label: '3. Vigilance', detail: 'Déviations & cosmétovigilance', active: tab === 'deviations' },
        ]}
      />

      {error && <div className="document-error" role="alert">{error}</div>}
      {feedback && <div className="status-banner-ok" role="status"><CheckCircle2 size={16} /> {feedback}</div>}

      {data && (
        <div className="kpi-strip">
          <div className="kpi-tile"><span>MP en quarantaine</span><strong>{data.summary.rawQuarantine}</strong></div>
          <div className="kpi-tile"><span>Lots libérés</span><strong>{data.summary.batchesReleased}</strong></div>
          <div className="kpi-tile"><span>Lots en quarantaine</span><strong>{data.summary.batchesQuarantine}</strong></div>
          <div className="kpi-tile"><span>Déviations ouvertes</span><strong>{data.summary.openDeviations}</strong></div>
        </div>
      )}

      <div className="sub-tabs-bar" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'batches'} className={`sub-tab-btn ${tab === 'batches' ? 'is-active' : ''}`} onClick={() => setTab('batches')}>
          <PackageCheck size={15} /> Lots &amp; Libération DIP
        </button>
        <button type="button" role="tab" aria-selected={tab === 'raw'} className={`sub-tab-btn ${tab === 'raw' ? 'is-active' : ''}`} onClick={() => setTab('raw')}>
          <FlaskConical size={15} /> Matières premières
        </button>
        <button type="button" role="tab" aria-selected={tab === 'deviations'} className={`sub-tab-btn ${tab === 'deviations' ? 'is-active' : ''}`} onClick={() => setTab('deviations')}>
          <AlertCircle size={15} /> Déviations &amp; Cosmétovigilance
        </button>
      </div>

      {data && tab === 'batches' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Lot</th><th>Produit cosmétique</th><th>Réf. DIP</th><th>Quantité</th><th>Microbio</th><th>Statut</th><th>Action</th></tr></thead>
              <tbody>
                {data.batches.map((b) => (
                  <tr key={b.id}>
                    <td><code>{b.batchNumber}</code></td>
                    <td><strong>{b.productName}</strong></td>
                    <td><code>{b.dipRef}</code></td>
                    <td>{b.quantity.toLocaleString('fr-FR')}</td>
                    <td>{b.microCheck}</td>
                    <td><StatusBadge tone={b.status === 'released' ? 'ok' : 'warn'}>{b.status === 'released' ? 'Libéré' : 'Quarantaine'}</StatusBadge></td>
                    <td>
                      {b.status === 'quarantine' ? (
                        <button type="button" className="button button-primary" disabled={busy} onClick={() => void releaseBatch(b.id)}>
                          Libérer le lot
                        </button>
                      ) : (
                        <span className="muted-inline">Par {b.releasedBy}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && tab === 'raw' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Code</th><th>Matière première</th><th>Fournisseur</th><th>Lot</th><th>Statut</th><th>Action</th></tr></thead>
              <tbody>
                {data.rawMaterials.map((r) => (
                  <tr key={r.id}>
                    <td><code>{r.code}</code></td>
                    <td><strong>{r.name}</strong></td>
                    <td>{r.supplier}</td>
                    <td><code>{r.lot}</code></td>
                    <td><StatusBadge tone={r.status === 'released' ? 'ok' : 'warn'}>{r.status === 'released' ? 'Libérée (CoA OK)' : 'Quarantaine'}</StatusBadge></td>
                    <td>
                      {r.status === 'quarantine' ? (
                        <button type="button" className="button button-primary" disabled={busy} onClick={() => void releaseRaw(r.id)}>
                          Valider CoA &amp; libérer
                        </button>
                      ) : (
                        <span className="muted-inline">Conforme</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && tab === 'deviations' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Réf.</th><th>Type</th><th>Lot concerné</th><th>Description</th><th>Statut</th></tr></thead>
              <tbody>
                {data.deviations.map((d) => (
                  <tr key={d.id}>
                    <td><code>{d.reference}</code></td>
                    <td>{d.kind}</td>
                    <td><code>{d.batchNumber}</code></td>
                    <td>{d.summary}</td>
                    <td><StatusBadge tone={d.status === 'closed' ? 'ok' : 'warn'}>{d.status === 'closed' ? 'Clôturée' : 'Ouverte'}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <BottomDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          tab === 'batches'
            ? 'Nouveau dossier de lot cosmétique'
            : tab === 'raw'
              ? 'Réceptionner une matière première'
              : 'Déclarer une déviation BPF / cosmétovigilance'
        }
      >
        {tab === 'batches' && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submit('batches', { batchNumber: f.get('batchNumber'), productName: f.get('productName'), dipRef: f.get('dipRef'), quantity: Number(f.get('quantity')) }, 'Lot créé en quarantaine.');
            }}
          >
            <div className="field-pair">
              <label className="field-label">Numéro de lot<input name="batchNumber" className="field-input" placeholder="LOT-COS-26070" required /></label>
              <label className="field-label">Réf. DIP<input name="dipRef" className="field-input" placeholder="DIP-KAR-001" required /></label>
            </div>
            <label className="field-label">Produit cosmétique<input name="productName" className="field-input" required /></label>
            <label className="field-label">Quantité produite<input name="quantity" type="number" defaultValue={3000} className="field-input" required /></label>
            <div className="drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDrawerOpen(false)}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy}><Sparkles size={14} /> Créer le lot</button>
            </div>
          </form>
        )}
        {tab === 'raw' && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submit('raw-materials', { name: f.get('name'), supplier: f.get('supplier'), lot: f.get('lot'), coaVerified: f.get('coaVerified') === 'on' }, 'Matière première enregistrée.');
            }}
          >
            <label className="field-label">Nom de la matière première<input name="name" className="field-input" required /></label>
            <div className="field-pair">
              <label className="field-label">Fournisseur<input name="supplier" className="field-input" required /></label>
              <label className="field-label">Lot fournisseur<input name="lot" className="field-input" required /></label>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input type="checkbox" name="coaVerified" /> Certificat d’analyse (CoA) déjà vérifié
            </label>
            <div className="drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDrawerOpen(false)}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
            </div>
          </form>
        )}
        {tab === 'deviations' && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submit('deviations', { kind: f.get('kind'), batchNumber: f.get('batchNumber'), summary: f.get('summary') }, 'Déviation enregistrée.');
            }}
          >
            <div className="field-pair">
              <label className="field-label">Type<select name="kind" className="field-input"><option>Déviation BPF</option><option>Cosmétovigilance</option><option>Réclamation client</option></select></label>
              <label className="field-label">Lot concerné<input name="batchNumber" className="field-input" defaultValue={data?.batches[0]?.batchNumber || ''} /></label>
            </div>
            <label className="field-label">Description<textarea name="summary" rows={3} className="field-input" required /></label>
            <div className="drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDrawerOpen(false)}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
            </div>
          </form>
        )}
      </BottomDrawer>
    </div>
  );
}
