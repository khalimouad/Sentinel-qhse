'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Barcode,
  CheckCircle2,
  FileDown,
  FolderKanban,
  Plus,
  Stethoscope,
} from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { exportOfficialPdf } from '../lib/report-export';
import BottomDrawer from './ui/BottomDrawer';
import StatusBadge from './ui/StatusBadge';
import { StepStrip } from './ui/ReadableGuide';

type MedicalPayload = {
  techFiles: Array<{
    id: string;
    code: string;
    deviceName: string;
    deviceClass: string;
    udiDi: string;
    version: string;
    status: string;
    updatedAt: string;
  }>;
  risks14971: Array<{
    id: string;
    deviceCode: string;
    hazard: string;
    harm: string;
    severity: number;
    probability: number;
    residualAcceptable: boolean;
    controlMeasure: string;
  }>;
  udiLots: Array<{
    id: string;
    udiPi: string;
    deviceName: string;
    manufacturedOn: string;
    expiryOn: string;
    quantity: number;
    clientsCount: number;
    traceDrillMinutes: number;
    status: string;
  }>;
  vigilance: Array<{
    id: string;
    reference: string;
    deviceCode: string;
    reportType: string;
    description: string;
    authorityNotified: boolean;
    status: string;
    reportedOn: string;
  }>;
  summary: {
    techFiles: number;
    risksCount: number;
    lotsReleased: number;
    maxTraceMinutes: number;
  };
};

export default function MedicalDevicesPage({
  context,
  siteName,
}: {
  context: WorkspaceContext;
  siteName: string;
}) {
  const [data, setData] = useState<MedicalPayload | null>(null);
  const [tab, setTab] = useState<'files' | 'risks' | 'udi' | 'vigilance'>('files');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const tenant = context.tenant.id;

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api<MedicalPayload>('medical-devices', tenant));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de charger le module ISO 13485.');
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(endpoint: string, payload: Record<string, unknown>, msg: string) {
    setBusy(true);
    setError('');
    try {
      await api(`medical-devices/${endpoint}`, tenant, { method: 'POST', body: JSON.stringify(payload) });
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
          <div className="eyebrow"><span className="live-dot" /> MODULE SPÉCIALISÉ · ISO 13485 &amp; ISO 14971 (§2.9)</div>
          <h1>Dispositifs médicaux (ISO 13485)</h1>
          <p className="welcome-sub">Dossiers techniques, analyse des risques produit ISO 14971, traçabilité UDI &lt; 2 h et matériovigilance / PMS.</p>
        </div>
        <div className="module-header-actions">
          <button
            type="button"
            className="button button-outline"
            disabled={!data}
            onClick={() =>
              data &&
              exportOfficialPdf({
                title: 'Dossier Réglementaire Dispositifs Médicaux — ISO 13485 / 14971',
                organization: context.tenant.name,
                site: siteName,
                reference: `MD-13485-${new Date().toISOString().slice(0, 10)}`,
                kpis: [
                  { label: 'Dossiers techniques', value: data.summary.techFiles },
                  { label: 'Risques ISO 14971', value: data.summary.risksCount },
                  { label: 'Lots UDI libérés', value: data.summary.lotsReleased },
                  { label: 'Test traçabilité max', value: `${data.summary.maxTraceMinutes} min` },
                ],
                sections: [
                  {
                    heading: 'Dossiers techniques',
                    table: {
                      headers: ['Code', 'Dispositif', 'Classe', 'UDI-DI', 'Version', 'Statut'],
                      rows: data.techFiles.map((f) => [f.code, f.deviceName, f.deviceClass, f.udiDi, f.version, f.status]),
                    },
                  },
                  {
                    heading: 'Traçabilité UDI / Lots (< 2 h)',
                    table: {
                      headers: ['UDI-PI / Lot', 'Dispositif', 'Quantité', 'Temps rappel', 'Statut'],
                      rows: data.udiLots.map((l) => [l.udiPi, l.deviceName, l.quantity, `${l.traceDrillMinutes} min`, l.status]),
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
        ariaLabel="Cycle ISO 13485"
        steps={[
          { label: '1. Dossier technique', detail: 'Conception & UDI-DI', active: tab === 'files' },
          { label: '2. ISO 14971', detail: 'Risques produit', active: tab === 'risks' },
          { label: '3. Lots UDI', detail: 'Traçabilité < 2 h', active: tab === 'udi' },
          { label: '4. Vigilance', detail: 'Matériovigilance & PMS', active: tab === 'vigilance' },
        ]}
      />

      {error && <div className="document-error" role="alert">{error}</div>}
      {feedback && <div className="status-banner-ok" role="status"><CheckCircle2 size={16} /> {feedback}</div>}

      {data && (
        <div className="kpi-strip">
          <div className="kpi-tile"><span>Dossiers techniques</span><strong>{data.summary.techFiles}</strong></div>
          <div className="kpi-tile"><span>Risques ISO 14971</span><strong>{data.summary.risksCount}</strong></div>
          <div className="kpi-tile"><span>Lots UDI libérés</span><strong>{data.summary.lotsReleased}</strong></div>
          <div className="kpi-tile"><span>Rappel UDI max (cible &lt; 120 min)</span><strong>{data.summary.maxTraceMinutes} min</strong></div>
        </div>
      )}

      <div className="sub-tabs-bar" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'files'} className={`sub-tab-btn ${tab === 'files' ? 'is-active' : ''}`} onClick={() => setTab('files')}>
          <FolderKanban size={15} /> Dossiers techniques
        </button>
        <button type="button" role="tab" aria-selected={tab === 'risks'} className={`sub-tab-btn ${tab === 'risks' ? 'is-active' : ''}`} onClick={() => setTab('risks')}>
          <AlertTriangle size={15} /> Risques ISO 14971
        </button>
        <button type="button" role="tab" aria-selected={tab === 'udi'} className={`sub-tab-btn ${tab === 'udi' ? 'is-active' : ''}`} onClick={() => setTab('udi')}>
          <Barcode size={15} /> Traçabilité UDI
        </button>
        <button type="button" role="tab" aria-selected={tab === 'vigilance'} className={`sub-tab-btn ${tab === 'vigilance' ? 'is-active' : ''}`} onClick={() => setTab('vigilance')}>
          <Activity size={15} /> Matériovigilance &amp; PMS
        </button>
      </div>

      {data && tab === 'files' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Code</th><th>Dispositif médical</th><th>Classe</th><th>UDI-DI</th><th>Version</th><th>Statut</th></tr></thead>
              <tbody>
                {data.techFiles.map((f) => (
                  <tr key={f.id}>
                    <td><code>{f.code}</code></td>
                    <td><strong>{f.deviceName}</strong></td>
                    <td>{f.deviceClass}</td>
                    <td><code>{f.udiDi}</code></td>
                    <td>{f.version}</td>
                    <td><StatusBadge tone={f.status === 'approved' ? 'ok' : 'warn'}>{f.status === 'approved' ? 'Approuvé' : 'En revue'}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && tab === 'risks' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Dossier</th><th>Danger</th><th>Dommage clinique</th><th>G × P</th><th>Mesure de maîtrise</th><th>Résiduel</th></tr></thead>
              <tbody>
                {data.risks14971.map((r) => (
                  <tr key={r.id}>
                    <td><code>{r.deviceCode}</code></td>
                    <td><strong>{r.hazard}</strong></td>
                    <td>{r.harm}</td>
                    <td>{r.severity} × {r.probability} = <b>{r.severity * r.probability}</b></td>
                    <td>{r.controlMeasure}</td>
                    <td><StatusBadge tone={r.residualAcceptable ? 'ok' : 'danger'}>{r.residualAcceptable ? 'Acceptable' : 'Non acceptable'}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && tab === 'udi' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Lot / UDI-PI</th><th>Dispositif</th><th>Quantité</th><th>Clients livrés</th><th>Test traçabilité</th><th>Statut</th></tr></thead>
              <tbody>
                {data.udiLots.map((l) => (
                  <tr key={l.id}>
                    <td><code>{l.udiPi}</code></td>
                    <td><strong>{l.deviceName}</strong></td>
                    <td>{l.quantity.toLocaleString('fr-FR')}</td>
                    <td>{l.clientsCount}</td>
                    <td><StatusBadge tone={l.traceDrillMinutes <= 120 ? 'ok' : 'danger'}>{l.traceDrillMinutes} min</StatusBadge></td>
                    <td><StatusBadge tone={l.status === 'released' ? 'ok' : 'warn'}>{l.status === 'released' ? 'Libéré' : 'Quarantaine'}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data && tab === 'vigilance' && (
        <section className="panel">
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Réf.</th><th>Dossier</th><th>Type</th><th>Description</th><th>Autorité notifiée</th><th>Statut</th></tr></thead>
              <tbody>
                {data.vigilance.map((v) => (
                  <tr key={v.id}>
                    <td><code>{v.reference}</code></td>
                    <td>{v.deviceCode}</td>
                    <td>{v.reportType}</td>
                    <td>{v.description}</td>
                    <td>{v.authorityNotified ? 'Oui' : 'Non requise'}</td>
                    <td><StatusBadge tone={v.status === 'closed' ? 'ok' : 'warn'}>{v.status === 'closed' ? 'Clôturé' : 'Ouvert'}</StatusBadge></td>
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
          tab === 'files'
            ? 'Nouveau dossier technique ISO 13485'
            : tab === 'risks'
              ? 'Nouvelle analyse de risque ISO 14971'
              : tab === 'udi'
                ? 'Enregistrer un lot UDI'
                : 'Signaler un événement matériovigilance / PMS'
        }
      >
        {tab === 'files' && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submit('tech-files', { code: f.get('code'), deviceName: f.get('deviceName'), deviceClass: f.get('deviceClass'), udiDi: f.get('udiDi') }, 'Dossier technique créé.');
            }}
          >
            <div className="field-pair">
              <label className="field-label">Code dossier<input name="code" className="field-input" placeholder="DT-MD-025" required /></label>
              <label className="field-label">Classe<select name="deviceClass" className="field-input"><option>Classe I</option><option>Classe IIa</option><option>Classe IIb</option><option>Classe III</option></select></label>
            </div>
            <label className="field-label">Nom du dispositif<input name="deviceName" className="field-input" required /></label>
            <label className="field-label">Identifiant UDI-DI<input name="udiDi" className="field-input" placeholder="(01)03760123450099" required /></label>
            <div className="drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDrawerOpen(false)}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy}><Stethoscope size={14} /> Enregistrer</button>
            </div>
          </form>
        )}
        {tab === 'risks' && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submit('risks', { hazard: f.get('hazard'), harm: f.get('harm'), severity: Number(f.get('severity')), probability: Number(f.get('probability')), controlMeasure: f.get('controlMeasure') }, 'Risque ISO 14971 ajouté.');
            }}
          >
            <label className="field-label">Danger identifié<input name="hazard" className="field-input" required /></label>
            <label className="field-label">Dommage clinique potentiel<input name="harm" className="field-input" required /></label>
            <div className="field-pair">
              <label className="field-label">Gravité (1-5)<input name="severity" type="number" min={1} max={5} defaultValue={4} className="field-input" /></label>
              <label className="field-label">Probabilité (1-5)<input name="probability" type="number" min={1} max={5} defaultValue={2} className="field-input" /></label>
            </div>
            <label className="field-label">Mesure de maîtrise<input name="controlMeasure" className="field-input" required /></label>
            <div className="drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDrawerOpen(false)}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
            </div>
          </form>
        )}
        {tab === 'udi' && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submit('udi-lots', { udiPi: f.get('udiPi'), deviceName: f.get('deviceName'), quantity: Number(f.get('quantity')), traceDrillMinutes: Number(f.get('traceDrillMinutes')) }, 'Lot UDI enregistré.');
            }}
          >
            <div className="field-pair">
              <label className="field-label">Numéro de lot UDI-PI<input name="udiPi" className="field-input" placeholder="LOT-2026-0601C" required /></label>
              <label className="field-label">Quantité<input name="quantity" type="number" defaultValue={5000} className="field-input" required /></label>
            </div>
            <label className="field-label">Dispositif<input name="deviceName" className="field-input" required /></label>
            <label className="field-label">Durée test traçabilité (minutes)<input name="traceDrillMinutes" type="number" defaultValue={35} className="field-input" required /></label>
            <div className="drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDrawerOpen(false)}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy}>Enregistrer</button>
            </div>
          </form>
        )}
        {tab === 'vigilance' && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void submit('vigilance', { reportType: f.get('reportType'), description: f.get('description'), authorityNotified: f.get('authorityNotified') === 'on' }, 'Signalement matériovigilance enregistré.');
            }}
          >
            <label className="field-label">Type<select name="reportType" className="field-input"><option>Matériovigilance</option><option>PMS / Surveillance post-marché</option><option>Rappel lot</option></select></label>
            <label className="field-label">Description<textarea name="description" rows={3} className="field-input" required /></label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input type="checkbox" name="authorityNotified" /> Autorité compétente notifiée
            </label>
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
