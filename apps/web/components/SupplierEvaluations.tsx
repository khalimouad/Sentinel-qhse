'use client';
import { useCallback, useEffect, useState } from 'react';
import { Award, Download, Paperclip, Plus } from 'lucide-react';
import type { Action, QualityAuditList, ReportList, SupplierEvaluation, WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { downloadRegisterCsv, downloadSupplierEvaluationsCsv } from '../lib/register-csv.mjs';
import AttachmentsPanel from './AttachmentsPanel';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge, statusTone } from './ui/StatusBadge';

type ReviewReminder = {
  evaluationId: string;
  evaluatedOn: string;
  recommendation: string;
  nextReviewOn: string;
  daysRemaining: number;
  status: 'overdue' | 'due_soon' | 'current';
};

const scores = [
  ['qualityScore', 'Qualité'],
  ['deliveryScore', 'Livraison'],
  ['serviceScore', 'Service'],
  ['complianceScore', 'Conformité'],
  ['sustainabilityScore', 'Environnement & RSE'],
] as const;

const decisions = { approved: 'Approuvé', conditional: 'Sous conditions', suspended: 'Suspendu' } as const;
const complaintStatuses = {
  reported: 'Déclarée',
  in_analysis: 'En analyse',
  action_plan: 'Plan d’actions',
  effectiveness_review: 'Vérification d’efficacité',
  closed: 'Clôturée',
} as const;

export default function SupplierEvaluations({
  partyId,
  siteId,
  context,
  onActionsChanged,
  onOpenComplaintReport,
}: {
  partyId: string;
  siteId: string;
  context: WorkspaceContext;
  onActionsChanged: () => void;
  onOpenComplaintReport: (id: string) => void;
}) {
  const tenant = context.tenant.id;
  const [items, setItems] = useState<SupplierEvaluation[]>([]);
  const [total, setTotal] = useState(0);
  const [reviewReminder, setReviewReminder] = useState<ReviewReminder | null>(null);
  const [page, setPage] = useState(0);
  const [audits, setAudits] = useState<QualityAuditList['items']>([]);
  const [complaints, setComplaints] = useState<ReportList['items']>([]);
  const [complaintTotal, setComplaintTotal] = useState(0);
  const [complaintPage, setComplaintPage] = useState(0);
  const [complaintsLoading, setComplaintsLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [complaintSearch, setComplaintSearch] = useState('');
  const [actions, setActions] = useState<Record<string, Action[]>>({});
  const [actionFor, setActionFor] = useState<string | null>(null);
  const [filesFor, setFilesFor] = useState<string | null>(null);
  const [openEval, setOpenEval] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await api<{ items: SupplierEvaluation[]; total: number; reviewReminder: ReviewReminder | null }>(
          `ethics/${partyId}/supplier-evaluations?limit=25&offset=${page * 25}`,
          tenant,
          { signal },
        );
        if (!signal?.aborted) {
          setItems(response.items);
          setTotal(response.total);
          setReviewReminder(response.reviewReminder);
          if (page > 0 && page * 25 >= response.total) setPage(Math.max(0, Math.ceil(response.total / 25) - 1));
          setError('');
        }
      } catch (e) {
        if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Évaluations indisponibles.');
      }
    },
    [partyId, tenant, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reload]);

  useEffect(() => {
    const controller = new AbortController();
    void api<QualityAuditList>(
      `audits?siteId=${encodeURIComponent(siteId)}&status=completed&search=${encodeURIComponent(auditSearch)}&limit=100`,
      tenant,
      { signal: controller.signal },
    )
      .then((result) => {
        if (!controller.signal.aborted) setAudits(result.items.filter((audit) => audit.reportSnapshot !== null));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [siteId, tenant, auditSearch]);

  useEffect(() => {
    const controller = new AbortController();
    setComplaintsLoading(true);
    void api<ReportList>(
      `reports?siteId=${encodeURIComponent(siteId)}&supplierPartyId=${encodeURIComponent(partyId)}&search=${encodeURIComponent(complaintSearch)}&limit=25&offset=${complaintPage * 25}`,
      tenant,
      { signal: controller.signal },
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setComplaints(result.items);
          setComplaintTotal(result.total);
          if (complaintPage > 0 && complaintPage * 25 >= result.total) {
            setComplaintPage(Math.max(0, Math.ceil(result.total / 25) - 1));
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Les réclamations de ce fournisseur sont indisponibles.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setComplaintsLoading(false);
      });
    return () => controller.abort();
  }, [partyId, siteId, tenant, complaintSearch, complaintPage]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError('');
    try {
      await api(`ethics/${partyId}/supplier-evaluations`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          evaluatedOn: String(form.get('evaluatedOn')),
          qualityScore: Number(form.get('qualityScore')),
          deliveryScore: Number(form.get('deliveryScore')),
          serviceScore: Number(form.get('serviceScore')),
          complianceScore: Number(form.get('complianceScore')),
          sustainabilityScore: Number(form.get('sustainabilityScore')),
          complaintsCount: Number(form.get('complaintsCount') || 0),
          auditId: String(form.get('auditId') || '') || undefined,
          auditReference: String(form.get('auditReference') || ''),
          evidenceReference: String(form.get('evidenceReference')),
          conclusion: String(form.get('conclusion')),
          recommendation: String(form.get('recommendation')),
          nextReviewOn: String(form.get('nextReviewOn')),
        }),
      });
      setOpenEval(false);
      setPage(0);
      setReload((v) => v + 1);
      formElement.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Évaluation impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function exportComplaints() {
    setBusy(true);
    setError('');
    try {
      const params = new URLSearchParams({ siteId, supplierPartyId: partyId, search: complaintSearch });
      const result = await api<ReportList>(`reports/export?${params}`, tenant);
      if (result.items.length !== result.total) throw new Error('L’export des réclamations est incomplet.');
      downloadRegisterCsv('reports', result.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export des réclamations impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function exportEvaluations() {
    setBusy(true);
    setError('');
    try {
      const result = await api<{ items: SupplierEvaluation[]; total: number }>(`ethics/${partyId}/supplier-evaluations/export`, tenant);
      if (result.items.length !== result.total) throw new Error('L’export des évaluations est incomplet.');
      downloadSupplierEvaluationsCsv(result.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export des évaluations impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function loadActions(evaluationId: string) {
    try {
      const result = await api<Action[]>(`ethics/supplier-evaluations/${evaluationId}/actions`, tenant);
      setActions((current) => ({ ...current, [evaluationId]: result }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Actions indisponibles.');
    }
  }

  async function addAction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!actionFor) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api(`ethics/supplier-evaluations/${actionFor}/actions`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          title: String(form.get('title')),
          ownerId: String(form.get('ownerId')),
          priority: String(form.get('priority')),
          dueDate: String(form.get('dueDate') || '') || undefined,
        }),
      });
      await loadActions(actionFor);
      setActionFor(null);
      onActionsChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Création de l’action impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="document-history">
      <div className="module-header">
        <h3>
          <Award size={16} aria-hidden="true" /> Évaluations qualité fournisseur · {total}
        </h3>
        <div className="document-commands">
          {context.canWrite && (
            <button type="button" className="button button-primary" disabled={busy} onClick={() => setOpenEval(true)}>
              <Plus size={14} aria-hidden="true" /> Nouvelle évaluation
            </button>
          )}
          <button type="button" className="button button-outline" disabled={busy || !total} onClick={() => void exportEvaluations()}>
            <Download size={13} aria-hidden="true" /> CSV
          </button>
        </div>
      </div>

      {reviewReminder && (
        <p className={reviewReminder.status === 'overdue' ? 'document-error' : 'document-decision-note'} role="status">
          <StatusBadge
            tone={statusTone(reviewReminder.status)}
            compact
            label={
              reviewReminder.status === 'overdue'
                ? `En retard (${Math.abs(reviewReminder.daysRemaining)} j)`
                : reviewReminder.status === 'due_soon'
                  ? `Dans ${reviewReminder.daysRemaining} j`
                  : 'À jour'
            }
          />{' '}
          Prochaine revue : <strong>{reviewReminder.nextReviewOn}</strong>
        </p>
      )}

      <section className="document-decision-note">
        <div className="section-title-row">
          <h4>Réclamations liées · {complaintTotal}</h4>
          <button type="button" className="button button-outline" disabled={busy || !complaintTotal} onClick={() => void exportComplaints()}>
            <Download size={13} aria-hidden="true" /> CSV
          </button>
        </div>
        <label className="field-label">
          Rechercher
          <input
            value={complaintSearch}
            maxLength={200}
            onChange={(event) => {
              setComplaintSearch(event.target.value);
              setComplaintPage(0);
            }}
          />
        </label>
        {complaintsLoading ? (
          <p role="status">Chargement des réclamations…</p>
        ) : complaints.length ? (
          <ul>
            {complaints.map((complaint) => (
              <li key={complaint.id}>
                <button type="button" className="button button-outline" onClick={() => onOpenComplaintReport(complaint.id)}>
                  {complaint.title}
                </button>{' '}
                <StatusBadge tone={statusTone(complaint.status)} compact label={complaintStatuses[complaint.status]} /> ·{' '}
                {new Date(complaint.occurredAt).toLocaleDateString('fr-FR')}
              </li>
            ))}
          </ul>
        ) : (
          <p className="attachments-hint">Aucune réclamation rattachée.</p>
        )}
      </section>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      {items.length ? (
        <>
          <ol>
            {items.map((item) => (
              <li key={item.id} className="document-decision-note">
                <div className="section-title-row">
                  <b>{item.evaluatedOn}</b>
                  <StatusBadge tone={statusTone(item.recommendation)} compact label={decisions[item.recommendation]} />
                </div>
                <p>{scores.map(([key, label]) => `${label} : ${item[key]}/5`).join(' · ')}</p>
                <p>{item.conclusion}</p>
                <small>
                  Réclamations : {item.complaintsCount} · Preuve : {item.evidenceReference} · Prochaine revue : {item.nextReviewOn}
                </small>
                <div className="document-commands" style={{ marginTop: 8 }}>
                  <button type="button" className="button button-outline" onClick={() => setFilesFor((v) => (v === item.id ? null : item.id))}>
                    <Paperclip size={13} aria-hidden="true" /> Pièces
                  </button>
                  {['conditional', 'suspended'].includes(item.recommendation) && (
                    <button
                      type="button"
                      className="button button-outline"
                      onClick={() => {
                        setActionFor(item.id);
                        void loadActions(item.id);
                      }}
                    >
                      <Plus size={13} aria-hidden="true" /> Action de traitement
                    </button>
                  )}
                </div>
                {filesFor === item.id && (
                  <AttachmentsPanel
                    tenantId={tenant}
                    parentType="supplier_evaluation"
                    parentId={item.id}
                    uploadExpiresAt={item.uploadExpiresAt}
                    disabled={!context.canWrite || item.evaluatedBy !== context.actor.id}
                    onChanged={async () => {
                      await load();
                    }}
                    onBusyChange={setBusy}
                  />
                )}
                {(actions[item.id] || []).length > 0 && (
                  <ul>
                    {(actions[item.id] || []).map((action) => (
                      <li key={action.id}>
                        {action.title} · <StatusBadge tone={statusTone(action.status)} compact label={action.status} /> · {action.ownerName}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          <div className="pagination">
            <button type="button" className="button button-outline" disabled={busy || page === 0} onClick={() => setPage((v) => v - 1)}>
              Plus récentes
            </button>
            <span>
              {Math.min(page * 25 + 1, total)}–{Math.min((page + 1) * 25, total)} / {total}
            </span>
            <button type="button" className="button button-outline" disabled={busy || (page + 1) * 25 >= total} onClick={() => setPage((v) => v + 1)}>
              Plus anciennes
            </button>
          </div>
        </>
      ) : (
        <p className="attachments-hint">Aucune évaluation qualité fournisseur enregistrée.</p>
      )}

      <BottomDrawer
        open={openEval}
        onClose={() => setOpenEval(false)}
        title="Nouvelle évaluation fournisseur"
        subtitle="Scores de 1 à 5 et recommandation motivée."
        icon={<Award size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void save(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Date
                <input type="date" name="evaluatedOn" required defaultValue={new Date().toISOString().slice(0, 10)} />
              </label>
              <label className="field-label">
                Réclamations sur la période
                <input type="number" name="complaintsCount" min="0" max="100000" defaultValue="0" />
              </label>
            </div>
            <div className="field-pair">
              {scores.map(([key, label]) => (
                <label className="field-label" key={key}>
                  {label} (1–5)
                  <select name={key} defaultValue="3">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <label className="field-label">
              Rechercher un audit finalisé
              <input value={auditSearch} maxLength={200} onChange={(e) => setAuditSearch(e.target.value)} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Audit fournisseur finalisé
                <select name="auditId" defaultValue="">
                  <option value="">Aucun audit lié</option>
                  {audits.map((audit) => (
                    <option key={audit.id} value={audit.id}>
                      {audit.title} · {audit.startsOn}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Référence d’audit externe
                <input name="auditReference" maxLength={1000} />
              </label>
            </div>
            <label className="field-label">
              Conclusion
              <textarea name="conclusion" required maxLength={4000} rows={3} />
            </label>
            <label className="field-label">
              Référence de preuve
              <input name="evidenceReference" required maxLength={2000} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Recommandation
                <select name="recommendation">
                  <option value="approved">Approuvé</option>
                  <option value="conditional">Sous conditions</option>
                  <option value="suspended">Suspendu</option>
                </select>
              </label>
              <label className="field-label">
                Prochaine revue
                <input type="date" name="nextReviewOn" required defaultValue={new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)} />
              </label>
            </div>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenEval(false)}>
                Annuler
              </button>
              <button className="button button-primary">Enregistrer l’évaluation</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(actionFor)}
        onClose={() => setActionFor(null)}
        title="Créer une action de traitement fournisseur"
        icon={<Plus size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void addAction(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Action
              <input name="title" required maxLength={500} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Responsable
                <select name="ownerId" required defaultValue="">
                  <option value="">Choisir</option>
                  {(context.documentReviewers[siteId] || []).map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Priorité
                <select name="priority">
                  <option value="normal">Normale</option>
                  <option value="high">Haute</option>
                </select>
              </label>
            </div>
            <label className="field-label">
              Échéance
              <input name="dueDate" type="date" />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setActionFor(null)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy}>
                Créer l’action
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </section>
  );
}
