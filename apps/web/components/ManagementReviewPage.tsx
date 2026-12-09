'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  PenTool,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { downloadCalendarIcs, exportExcelWorkbook, exportOfficialPdf } from '../lib/report-export';
import BottomDrawer from './ui/BottomDrawer';
import { StepStrip } from './ui/ReadableGuide';
import { StatusBadge } from './ui/StatusBadge';

interface ReviewDecision {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  dueDate: string;
  actionId: string | null;
}

interface ReviewInputs {
  openActions: number;
  totalAudits: number;
  totalReports: number;
  totalRisks: number;
  totalObligations: number;
  publishedDocs: number;
}

interface ManagementReview {
  id: string;
  siteId: string;
  siteName: string;
  title: string;
  periodLabel: string;
  reviewDate: string;
  standards: string[];
  chairperson: string;
  participants: string;
  status: 'draft' | 'approved';
  summary: string;
  inputs: ReviewInputs;
  decisions: ReviewDecision[];
  signedBy: string | null;
  signedAt: string | null;
  signatureHash: string | null;
}

export default function ManagementReviewPage({
  context,
  siteName,
  onActionsChanged,
}: {
  context: WorkspaceContext;
  siteName: string;
  onActionsChanged: () => void;
}) {
  const siteId = context.sites.find((s) => s.name === siteName)?.id || '';
  const tenant = context.tenant.id;
  const [items, setItems] = useState<ManagementReview[]>([]);
  const [liveInputs, setLiveInputs] = useState<ReviewInputs | null>(null);
  const [selected, setSelected] = useState<ManagementReview | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openDecision, setOpenDecision] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const q = siteId ? `?siteId=${encodeURIComponent(siteId)}` : '';
        const res = await api<{ items: ManagementReview[]; total: number; liveInputs: ReviewInputs }>(
          `management-reviews${q}`,
          tenant,
          { signal },
        );
        if (!signal?.aborted) {
          setItems(res.items);
          setLiveInputs(res.liveInputs);
          setSelected((prev) => res.items.find((x) => x.id === prev?.id) || res.items[0] || null);
          setError('');
        }
      } catch (e) {
        if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Revues de direction indisponibles.');
      }
    },
    [siteId, tenant],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load, reload]);

  async function createReview(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const created = await api<ManagementReview>('management-reviews', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId: String(f.get('siteId') || siteId || context.sites[0]?.id || ''),
          title: f.get('title'),
          periodLabel: f.get('periodLabel'),
          reviewDate: f.get('reviewDate'),
          chairperson: f.get('chairperson'),
          participants: f.get('participants'),
          summary: f.get('summary'),
          standards: f.getAll('standards').map(String),
        }),
      });
      setSelected(created);
      setOpenCreate(false);
      setReload((x) => x + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function addDecision(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const updated = await api<ManagementReview>(`management-reviews/${selected.id}/decisions`, tenant, {
        method: 'POST',
        body: JSON.stringify({ title: f.get('title'), ownerId: f.get('ownerId'), dueDate: f.get('dueDate') }),
      });
      setSelected(updated);
      setOpenDecision(false);
      setReload((x) => x + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ajout impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function sendDecisionToActions(decId: string) {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const updated = await api<ManagementReview>(`management-reviews/${selected.id}/decisions/${decId}/action`, tenant, {
        method: 'POST',
        body: '{}',
      });
      setSelected(updated);
      onActionsChanged();
      setReload((x) => x + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Création de l’action impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function finalizeReview() {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const updated = await api<ManagementReview>(`management-reviews/${selected.id}/finalize`, tenant, {
        method: 'POST',
        body: JSON.stringify({ signer: context.actor.name }),
      });
      setSelected(updated);
      setReload((x) => x + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Validation impossible.');
    } finally {
      setBusy(false);
    }
  }

  function handleExportPdf(review: ManagementReview) {
    exportOfficialPdf({
      title: review.title,
      subtitle: `${review.siteName} · Période : ${review.periodLabel} · Normes : ${review.standards.join(', ')}`,
      organization: context.tenant.name,
      reference: review.id.toUpperCase(),
      sections: [
        {
          title: '1. Données d’entrée générées (ISO 9001 §9.3)',
          items: [
            { label: 'Actions ouvertes', value: String(review.inputs.openActions) },
            { label: 'Audits enregistrés', value: String(review.inputs.totalAudits) },
            { label: 'Incidents & NC', value: String(review.inputs.totalReports) },
            { label: 'Risques cartographiés', value: String(review.inputs.totalRisks) },
            { label: 'Obligations suivies', value: String(review.inputs.totalObligations) },
            { label: 'Documents publiés', value: String(review.inputs.publishedDocs) },
          ],
        },
        {
          title: '2. Synthèse & orientations de la direction',
          notes: [review.summary || 'Aucune synthèse saisie.', `Présidence : ${review.chairperson}`, `Participants : ${review.participants}`],
        },
        {
          title: '3. Décisions & suivi plan d’actions',
          table: {
            headers: ['Décision', 'Responsable', 'Échéance', 'Lien plan d’actions'],
            rows: review.decisions.map((d) => [d.title, d.ownerName, d.dueDate, d.actionId ? 'Action créée' : 'À créer']),
          },
        },
      ],
      signature: review.signedBy
        ? { signer: review.signedBy, date: new Date(review.signedAt || '').toLocaleString('fr-FR'), hash: review.signatureHash || undefined }
        : undefined,
    });
  }

  function handleExportExcel(review: ManagementReview) {
    exportExcelWorkbook(`revue-direction-${review.reviewDate}.xls`, [
      {
        name: 'Synthèse',
        headers: ['Indicateur', 'Valeur'],
        rows: [
          ['Revue', review.title],
          ['Site', review.siteName],
          ['Période', review.periodLabel],
          ['Actions ouvertes', review.inputs.openActions],
          ['Audits', review.inputs.totalAudits],
          ['Incidents & NC', review.inputs.totalReports],
          ['Risques', review.inputs.totalRisks],
          ['Obligations', review.inputs.totalObligations],
          ['Documents publiés', review.inputs.publishedDocs],
        ],
      },
      {
        name: 'Décisions',
        headers: ['Décision', 'Responsable', 'Échéance', 'Statut action'],
        rows: review.decisions.map((d) => [d.title, d.ownerName, d.dueDate, d.actionId ? 'Action créée' : 'En attente']),
      },
    ]);
  }

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">PILOTAGE · ISO 9001 §9.3 / HLS</div>
          <h1>
            <ClipboardCheck size={22} aria-hidden="true" /> Revue de direction
          </h1>
          <p>Génération automatique des données d’entrée, compte rendu signé et décisions reliées au plan d’actions.</p>
        </div>
        {context.canWrite && (
          <button type="button" className="button button-primary" onClick={() => setOpenCreate(true)}>
            <Plus size={16} aria-hidden="true" /> Nouvelle revue
          </button>
        )}
      </div>

      <StepStrip
        steps={[
          { label: '1. Données d’entrée', detail: 'Agrégées automatiquement', done: Boolean(liveInputs) },
          { label: '2. Décisions', detail: 'Envoyées au plan d’actions', active: selected?.status === 'draft', done: selected?.status === 'approved' },
          { label: '3. Validation & PDF', detail: 'Signature horodatée', done: selected?.status === 'approved' },
        ]}
      />

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      {liveInputs && (
        <div className="stats-grid">
          <article className="panel"><b>{liveInputs.openActions}</b><span>Actions ouvertes</span></article>
          <article className="panel"><b>{liveInputs.totalAudits}</b><span>Audits</span></article>
          <article className="panel"><b>{liveInputs.totalReports}</b><span>Incidents &amp; NC</span></article>
          <article className="panel"><b>{liveInputs.totalRisks}</b><span>Risques</span></article>
          <article className="panel"><b>{liveInputs.totalObligations}</b><span>Obligations</span></article>
          <article className="panel"><b>{liveInputs.publishedDocs}</b><span>Documents publiés</span></article>
        </div>
      )}

      <div className="sub-tabs-bar" role="tablist" aria-label="Revues enregistrées">
        {items.map((rev) => (
          <button
            key={rev.id}
            type="button"
            role="tab"
            aria-selected={selected?.id === rev.id}
            className={`sub-tab-pill ${selected?.id === rev.id ? 'is-active' : ''}`}
            onClick={() => setSelected(rev)}
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>{rev.title}</span>
            <small>{rev.status === 'approved' ? 'Validée' : 'Brouillon'}</small>
          </button>
        ))}
      </div>

      {selected && (
        <section className="panel">
          <div className="module-header">
            <div>
              <h2>
                {selected.title}{' '}
                <StatusBadge
                  tone={selected.status === 'approved' ? 'success' : 'warning'}
                  label={selected.status === 'approved' ? 'Approuvée & signée' : 'Brouillon'}
                />
              </h2>
              <p>
                {selected.siteName} · {selected.periodLabel} · Date : {selected.reviewDate}
              </p>
            </div>
            <div className="document-commands">
              <button type="button" className="button button-outline" onClick={() => handleExportPdf(selected)}>
                <FileText size={14} aria-hidden="true" /> PDF
              </button>
              <button type="button" className="button button-outline" onClick={() => handleExportExcel(selected)}>
                <FileSpreadsheet size={14} aria-hidden="true" /> Excel
              </button>
              <button
                type="button"
                className="button button-outline"
                onClick={() =>
                  downloadCalendarIcs({
                    title: selected.title,
                    description: selected.summary,
                    location: selected.siteName,
                    startDate: selected.reviewDate,
                  })
                }
              >
                <CalendarPlus size={14} aria-hidden="true" /> Agenda (.ics)
              </button>
              {context.canWrite && selected.status === 'draft' && (
                <button type="button" className="button button-primary" disabled={busy} onClick={() => void finalizeReview()}>
                  <PenTool size={14} aria-hidden="true" /> Signer &amp; approuver
                </button>
              )}
            </div>
          </div>

          <div className="fact-grid">
            <div><dt>Présidence</dt><dd>{selected.chairperson}</dd></div>
            <div><dt>Participants</dt><dd>{selected.participants || '—'}</dd></div>
            <div><dt>Référentiels</dt><dd>{selected.standards.join(' · ')}</dd></div>
            <div><dt>Synthèse</dt><dd>{selected.summary || '—'}</dd></div>
          </div>

          {selected.signedBy && (
            <div className="document-decision-note">
              <StatusBadge tone="success" compact label="Signature électronique" />{' '}
              Signé par <strong>{selected.signedBy}</strong> le {new Date(selected.signedAt || '').toLocaleString('fr-FR')} ·{' '}
              <code>{selected.signatureHash}</code>
            </div>
          )}

          <div className="section-title-row" style={{ marginTop: 14 }}>
            <h3>
              <Target size={16} aria-hidden="true" /> Décisions de la direction ({selected.decisions.length})
            </h3>
            {context.canWrite && selected.status === 'draft' && (
              <button type="button" className="button button-primary" onClick={() => setOpenDecision(true)}>
                <Plus size={14} aria-hidden="true" /> Ajouter une décision
              </button>
            )}
          </div>

          {selected.decisions.length ? (
            <div className="table-scroll">
              <table className="responsive-register" role="table">
                <thead>
                  <tr>
                    <th>Décision</th>
                    <th>Responsable</th>
                    <th>Échéance</th>
                    <th>Plan d’actions</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.decisions.map((d) => (
                    <tr key={d.id}>
                      <td data-label="Décision"><strong>{d.title}</strong></td>
                      <td data-label="Responsable">{d.ownerName}</td>
                      <td data-label="Échéance">{d.dueDate}</td>
                      <td data-label="Plan d’actions">
                        {d.actionId ? (
                          <StatusBadge tone="success" compact label="Action créée" />
                        ) : (
                          context.canWrite && (
                            <button
                              type="button"
                              className="button button-outline"
                              disabled={busy}
                              onClick={() => void sendDecisionToActions(d.id)}
                            >
                              <CheckCircle2 size={13} aria-hidden="true" /> Envoyer au plan d’actions
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="attachments-hint">Aucune décision enregistrée pour cette revue.</p>
          )}
        </section>
      )}

      <BottomDrawer
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Nouvelle revue de direction"
        subtitle="Les indicateurs d’entrée du site sont agrégés automatiquement."
        icon={<ClipboardCheck size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void createReview(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Site
              <select name="siteId" defaultValue={siteId || context.sites[0]?.id || ''}>
                {context.sites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <div className="field-pair">
              <label className="field-label">
                Intitulé
                <input name="title" required maxLength={200} placeholder={`Revue de direction S2 ${new Date().getUTCFullYear()}`} />
              </label>
              <label className="field-label">
                Période couverte
                <input name="periodLabel" required maxLength={100} placeholder="Juillet – Décembre" />
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Date de la revue
                <input name="reviewDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
              </label>
              <label className="field-label">
                Présidence
                <input name="chairperson" required maxLength={200} defaultValue={context.actor.name} />
              </label>
            </div>
            <label className="field-label">
              Participants
              <input name="participants" maxLength={500} defaultValue={context.members.map((m) => m.name).join(', ')} />
            </label>
            <fieldset>
              <legend>Référentiels examinés</legend>
              <div className="document-commands">
                {['ISO 9001', 'ISO 45001', 'ISO 14001', 'ISO 22000', 'ISO 37001', 'ISO 26000'].map((std) => (
                  <label key={std}>
                    <input type="checkbox" name="standards" value={std} defaultChecked={['ISO 9001', 'ISO 45001'].includes(std)} /> {std}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field-label">
              Synthèse et conclusions
              <textarea name="summary" rows={3} maxLength={4000} />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenCreate(false)}>Annuler</button>
              <button className="button button-primary">Créer la revue</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={openDecision}
        onClose={() => setOpenDecision(false)}
        title="Ajouter une décision de direction"
        subtitle={selected?.title}
        icon={<Target size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void addDecision(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Décision / orientation
              <input name="title" required maxLength={400} placeholder="Ex. Renforcer les audits internes sur la ligne 2" />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Responsable
                <select name="ownerId" defaultValue={context.actor.id}>
                  {context.members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Échéance
                <input name="dueDate" type="date" required defaultValue={new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)} />
              </label>
            </div>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenDecision(false)}>Annuler</button>
              <button className="button button-primary">Enregistrer la décision</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </div>
  );
}
