'use client';
import { useCallback, useEffect, useState } from 'react';
import { Download, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import type { Action, WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { downloadRiskReviewsCsv } from '../lib/register-csv.mjs';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge, statusTone } from './ui/StatusBadge';

type DueDiligenceSource = {
  checkCode: string;
  outcome: string;
  sourceReference: string;
  note: string;
  checkedAt: string;
  performedByName: string;
  assessmentTitle: string;
};
type PartyAction = Action & {
  latestEffectivenessResult: 'effective' | 'ineffective' | null;
  latestEffectivenessEvidence: string | null;
  latestEffectivenessVerifierId: string | null;
  latestEffectivenessBy: string | null;
  latestEffectivenessAt: string | null;
  latestEffectivenessCurrent: boolean | null;
};
type RiskReview = {
  id: string;
  revision: number;
  previousRisk: string;
  newRisk: string;
  rationale: string;
  reviewerName: string;
  reviewedAt: string;
};

const checks: Record<string, string> = {
  ownership_verified: 'Propriété effective',
  sanctions_screened: 'Sanctions',
  pep_screened: 'Personnes politiquement exposées',
  adverse_media_reviewed: 'Informations défavorables',
  public_officials_checked: 'Liens avec responsables publics',
  intermediary_reviewed: 'Intermédiaires',
  policy_reviewed: 'Politique anticorruption',
};

const risks: Record<string, string> = { unassessed: 'À évaluer', low: 'Faible', medium: 'Moyen', high: 'Élevé' };

export default function ThirdPartyActions({
  partyId,
  partyTitle,
  siteId,
  risk,
  revision,
  createdBy,
  context,
  onChanged,
  onRiskReviewed,
}: {
  partyId: string;
  partyTitle: string;
  siteId: string;
  risk: string;
  revision: number;
  createdBy: string;
  context: WorkspaceContext;
  onChanged: () => void;
  onRiskReviewed: (risk: string, revision: number) => void;
}) {
  const tenant = context.tenant.id;
  const [items, setItems] = useState<PartyAction[]>([]);
  const [reviews, setReviews] = useState<RiskReview[]>([]);
  const [reviewPage, setReviewPage] = useState(0);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [source, setSource] = useState<{ action: Action; detail: DueDiligenceSource } | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openReview, setOpenReview] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const [actions, history] = await Promise.all([
          api<PartyAction[]>(`ethics/${partyId}/actions`, tenant, { signal }),
          api<{ items: RiskReview[]; total: number }>(`ethics/${partyId}/risk-reviews?limit=25&offset=${reviewPage * 25}`, tenant, { signal }),
        ]);
        if (!signal?.aborted) {
          setItems(actions);
          setReviews(history.items);
          setReviewTotal(history.total);
          if (reviewPage > 0 && reviewPage * 25 >= history.total) setReviewPage(Math.max(0, Math.ceil(history.total / 25) - 1));
        }
      } catch (e) {
        if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Actions ou historique du tiers indisponibles.');
      }
    },
    [partyId, tenant, reviewPage],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load, reload]);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api(`ethics/${partyId}/actions`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          title: String(f.get('title')),
          ownerId: String(f.get('ownerId')),
          priority: 'high',
          dueDate: String(f.get('dueDate')) || undefined,
        }),
      });
      setOpenCreate(false);
      setReload((v) => v + 1);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Création impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function exportRiskHistory() {
    setBusy(true);
    setError('');
    try {
      const result = await api<{ items: RiskReview[]; total: number }>(`ethics/${partyId}/risk-reviews/export`, tenant);
      if (result.items.length !== result.total) throw new Error('L’export de l’historique est incomplet.');
      downloadRiskReviewsCsv(result.items, partyTitle);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export de l’historique impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function reviewRisk(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const updated = await api<{ risk: string; revision: number }>(`ethics/${partyId}/risk-reviews`, tenant, {
        method: 'POST',
        body: JSON.stringify({ revision, risk: String(f.get('risk')), rationale: String(f.get('rationale')) }),
      });
      setOpenReview(false);
      onRiskReviewed(updated.risk, updated.revision);
      setReviewPage(0);
      setReload((v) => v + 1);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Réévaluation impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function openSource(action: PartyAction) {
    if (!action.ethicsDueDiligenceId) return;
    setBusy(true);
    setError('');
    try {
      const detail = await api<DueDiligenceSource>(`ethics/due-diligence/${action.ethicsDueDiligenceId}`, tenant);
      setSource({ action, detail });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Constat source indisponible.');
    } finally {
      setBusy(false);
    }
  }

  const suggestedDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const open = items.some((item) => item.status === 'open');
  const ineffective = items.filter((item) => item.status === 'closed' && item.latestEffectivenessCurrent && item.latestEffectivenessResult === 'ineffective');
  const canReviewRisk =
    ineffective.length > 0 &&
    context.canWrite &&
    createdBy !== context.actor.id &&
    !ineffective.some((item) => item.latestEffectivenessVerifierId === context.actor.id);

  return (
    <>
      <section className="document-history">
        <div className="section-title-row">
          <h3>
            <ShieldAlert size={16} aria-hidden="true" /> Suivi du tiers ·{' '}
            <StatusBadge tone={statusTone(risk)} compact label={risks[risk] || risk} />
          </h3>
          <div className="document-commands">
            {risk === 'high' && !open && context.canWrite && (
              <button type="button" className="button button-primary" disabled={busy} onClick={() => setOpenCreate(true)}>
                <Plus size={14} aria-hidden="true" /> Créer une action
              </button>
            )}
            {canReviewRisk && (
              <button type="button" className="button button-outline" disabled={busy} onClick={() => setOpenReview(true)}>
                <RefreshCw size={14} aria-hidden="true" /> Réévaluer le risque
              </button>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="document-error">
            {error}
          </p>
        )}

        {items.length ? (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <b>{item.title}</b> · <StatusBadge tone={statusTone(item.status)} compact label={item.status === 'open' ? 'En cours' : 'Clôturée'} /> ·{' '}
                {item.ownerName} · échéance {item.dueDate || 'à planifier'}
                <p>
                  <b>Efficacité :</b>{' '}
                  {item.status === 'open'
                    ? item.latestEffectivenessResult
                      ? 'Action rouverte'
                      : 'À effectuer après clôture'
                    : !item.latestEffectivenessResult
                      ? 'À effectuer'
                      : !item.latestEffectivenessCurrent
                        ? 'À reprendre'
                        : item.latestEffectivenessResult === 'effective'
                          ? 'Efficace'
                          : 'Non efficace'}
                </p>
                {item.ethicsDueDiligenceId && (
                  <button type="button" className="action-source-link" disabled={busy} onClick={() => void openSource(item)}>
                    Consulter le constat source
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="attachments-hint">Aucune action de diligence liée.</p>
        )}

        {ineffective.length > 0 && !canReviewRisk && (
          <p className="document-decision-note">
            Réévaluation requise par un responsable distinct du créateur et du vérificateur d’efficacité.
          </p>
        )}

        {reviewTotal > 0 && (
          <div className="document-decision-note">
            <div className="module-header">
              <h4>Historique des réévaluations · {reviewTotal}</h4>
              <button type="button" className="button button-outline" disabled={busy} onClick={() => void exportRiskHistory()}>
                <Download size={14} aria-hidden="true" /> CSV
              </button>
            </div>
            <ol>
              {reviews.map((item) => (
                <li key={item.id}>
                  <b>
                    {risks[item.previousRisk] || item.previousRisk} → {risks[item.newRisk] || item.newRisk}
                  </b>
                  <p>{item.rationale}</p>
                  <small>
                    {item.reviewerName} · {new Date(item.reviewedAt).toLocaleString('fr-FR')}
                  </small>
                </li>
              ))}
            </ol>
            <div className="document-commands">
              <button type="button" className="button button-outline" disabled={busy || reviewPage === 0} onClick={() => setReviewPage((v) => v - 1)}>
                Plus récentes
              </button>
              <span>
                {Math.min(reviewPage * 25 + 1, reviewTotal)}–{Math.min((reviewPage + 1) * 25, reviewTotal)} / {reviewTotal}
              </span>
              <button
                type="button"
                className="button button-outline"
                disabled={busy || (reviewPage + 1) * 25 >= reviewTotal}
                onClick={() => setReviewPage((v) => v + 1)}
              >
                Précédentes
              </button>
            </div>
          </div>
        )}
      </section>

      <BottomDrawer
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Créer une action de traitement"
        subtitle={partyTitle}
        icon={<Plus size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void create(e)}>
          <fieldset disabled={busy || !context.canWrite}>
            <label className="field-label">
              Vérification à réaliser
              <input name="title" required maxLength={500} defaultValue={`Réaliser la diligence renforcée de ${partyTitle}`} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Responsable
                <select name="ownerId" required defaultValue="">
                  <option value="" disabled>Choisir</option>
                  {(context.documentReviewers[siteId] || []).map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Échéance (30 jours suggérés)
                <input name="dueDate" type="date" defaultValue={suggestedDate} />
              </label>
            </div>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenCreate(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy || !(context.documentReviewers[siteId] || []).length}>
                Créer l’action
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={openReview}
        onClose={() => setOpenReview(false)}
        title="Réévaluer le risque du tiers"
        subtitle={partyTitle}
        icon={<RefreshCw size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void reviewRisk(e)}>
          <fieldset disabled={busy || !context.canWrite}>
            <label className="field-label">
              Nouveau niveau de risque
              <select name="risk" defaultValue={risk}>
                <option value="unassessed">À évaluer</option>
                <option value="low">Faible</option>
                <option value="medium">Moyen</option>
                <option value="high">Élevé</option>
              </select>
            </label>
            <label className="field-label">
              Motif de la réévaluation
              <textarea name="rationale" required minLength={1} maxLength={4000} rows={4} />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenReview(false)}>
                Annuler
              </button>
              <button className="button button-primary">Enregistrer la réévaluation</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(source)}
        onClose={() => setSource(null)}
        title={source ? `Constat source · ${source.action.title}` : ''}
        icon={<ShieldAlert size={20} />}
      >
        {source && (
          <div className="fact-grid">
            <div><dt>Évaluation</dt><dd>{source.detail.assessmentTitle}</dd></div>
            <div><dt>Contrôle</dt><dd>{checks[source.detail.checkCode] || source.detail.checkCode}</dd></div>
            <div><dt>Source vérifiée</dt><dd>{source.detail.sourceReference}</dd></div>
            <div><dt>Auteur</dt><dd>{source.detail.performedByName} · {new Date(source.detail.checkedAt).toLocaleString('fr-FR')}</dd></div>
            {source.detail.note && <div><dt>Constat</dt><dd>{source.detail.note}</dd></div>}
          </div>
        )}
      </BottomDrawer>
    </>
  );
}
