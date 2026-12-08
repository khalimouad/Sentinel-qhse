'use client';
import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, ShieldCheck } from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge } from './ui/StatusBadge';

type Entry = {
  id: string;
  checkCode: string;
  outcome: 'no_concern' | 'concern' | 'not_verified';
  sourceReference: string;
  note: string;
  screeningSubject: string | null;
  sourceName: string | null;
  sourceVersion: string | null;
  sourceCheckedOn: string | null;
  matchDisposition: 'no_match' | 'possible_match' | 'confirmed_match' | 'inconclusive' | null;
  performedBy: string;
  performedByName: string | null;
  checkedAt: string;
  hasOpenTreatment: boolean;
};

const checks: Record<string, string> = {
  ownership_verified: 'Vérification de la propriété effective',
  sanctions_screened: 'Recherche dans les listes de sanctions',
  pep_screened: 'Recherche PEP · personnes politiquement exposées',
  adverse_media_reviewed: 'Examen des informations défavorables',
  public_officials_checked: 'Vérification des liens avec des responsables publics',
  intermediary_reviewed: 'Examen du recours aux intermédiaires',
  policy_reviewed: 'Examen des politiques et contrôles anticorruption',
};

const outcomes: Record<string, string> = {
  no_concern: 'Aucun signal relevé',
  concern: 'Signal à analyser',
  not_verified: 'Non vérifié',
};

const dispositions: Record<string, string> = {
  no_match: 'Aucune correspondance trouvée',
  possible_match: 'Correspondance potentielle',
  confirmed_match: 'Correspondance confirmée par le réviseur',
  inconclusive: 'Résultat non concluant',
};

const screeningCodes = ['sanctions_screened', 'pep_screened', 'public_officials_checked'];

export default function ThirdPartyDueDiligence({
  assessmentId,
  createdBy,
  siteId,
  context,
  onActionsChanged,
}: {
  assessmentId: string;
  createdBy: string;
  siteId: string;
  context: WorkspaceContext;
  onActionsChanged: () => void;
}) {
  const tenant = context.tenant.id;
  const [items, setItems] = useState<Entry[]>([]);
  const [checkCode, setCheckCode] = useState('ownership_verified');
  const [openAdd, setOpenAdd] = useState(false);
  const [actionEntry, setActionEntry] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const result = await api<{ items: Entry[] }>(`ethics/${assessmentId}/due-diligence`, tenant, { signal });
        if (!signal?.aborted) setItems(result.items);
      } catch (e) {
        if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Journal de diligence indisponible.');
      }
    },
    [assessmentId, tenant],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load, reload]);

  async function createAction(event: React.FormEvent<HTMLFormElement>, entry: Entry) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api(`ethics/${assessmentId}/due-diligence/${entry.id}/actions`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          title: String(f.get('title')),
          ownerId: String(f.get('ownerId')),
          priority: 'high',
          dueDate: String(f.get('dueDate')) || undefined,
        }),
      });
      setActionEntry(null);
      setReload((v) => v + 1);
      onActionsChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Création de l’action impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const screening = screeningCodes.includes(checkCode);
    const matchDisposition = String(f.get('matchDisposition') || '');
    const outcome = screening
      ? matchDisposition === 'no_match'
        ? 'no_concern'
        : ['possible_match', 'confirmed_match'].includes(matchDisposition)
          ? 'concern'
          : 'not_verified'
      : String(f.get('outcome'));
    setBusy(true);
    setError('');
    try {
      await api(`ethics/${assessmentId}/due-diligence`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          checkCode,
          outcome,
          sourceReference: String(f.get('sourceReference')),
          note: String(f.get('note') || ''),
          ...(screening
            ? {
                screeningSubject: String(f.get('screeningSubject')),
                sourceName: String(f.get('sourceName')),
                sourceVersion: String(f.get('sourceVersion') || ''),
                sourceCheckedOn: String(f.get('sourceCheckedOn')),
                matchDisposition,
              }
            : {}),
        }),
      });
      form.reset();
      setCheckCode('ownership_verified');
      setOpenAdd(false);
      setReload((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="document-history">
      <div className="section-title-row">
        <h3>
          <ShieldCheck size={16} aria-hidden="true" /> Diligence renforcée ({items.length})
        </h3>
        {createdBy !== context.actor.id && context.canWrite && (
          <button type="button" className="button button-primary" disabled={busy} onClick={() => setOpenAdd(true)}>
            <Plus size={14} aria-hidden="true" /> Consigner une vérification
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      {items.length ? (
        <ol>
          {items.map((entry) => (
            <li key={entry.id}>
              <b>{checks[entry.checkCode] || entry.checkCode}</b>{' '}
              <StatusBadge
                tone={entry.outcome === 'no_concern' ? 'success' : entry.outcome === 'concern' ? 'danger' : 'warning'}
                compact
                label={outcomes[entry.outcome] || entry.outcome}
              />
              {entry.matchDisposition && (
                <p>
                  <b>Rapprochement :</b> {dispositions[entry.matchDisposition]} · {entry.screeningSubject}
                </p>
              )}
              {entry.sourceName && (
                <p>
                  Source : {entry.sourceName}
                  {entry.sourceVersion ? ` (${entry.sourceVersion})` : ''} · {entry.sourceCheckedOn}
                </p>
              )}
              <p>Référence : {entry.sourceReference}</p>
              {entry.note && <p>Constat : {entry.note}</p>}
              <small>
                {entry.performedByName || 'Membre indisponible'} · {new Date(entry.checkedAt).toLocaleString('fr-FR')}
              </small>
              {entry.outcome === 'concern' && (
                <div style={{ marginTop: 6 }}>
                  {entry.hasOpenTreatment ? (
                    <StatusBadge tone="info" compact label="Action de traitement ouverte" />
                  ) : createdBy === context.actor.id ? (
                    <small>Le créateur de l’évaluation doit confier le traitement à un autre membre habilité.</small>
                  ) : (
                    <button type="button" className="button button-outline" disabled={busy} onClick={() => setActionEntry(entry)}>
                      <AlertTriangle size={13} aria-hidden="true" /> Créer une action de traitement
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="attachments-hint">Aucune vérification documentée.</p>
      )}

      {createdBy === context.actor.id && (
        <p className="attachments-hint">Le créateur de l’évaluation ne peut pas documenter sa propre vérification.</p>
      )}

      <BottomDrawer
        open={openAdd}
        onClose={() => setOpenAdd(false)}
        title="Consigner une vérification de diligence"
        subtitle="Tiers classé à risque élevé — journal append-only."
        icon={<ShieldCheck size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void submit(e)}>
          <fieldset disabled={busy || !context.canWrite}>
            <label className="field-label">
              Contrôle
              <select name="checkCode" value={checkCode} onChange={(e) => setCheckCode(e.target.value)}>
                {Object.entries(checks).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {screeningCodes.includes(checkCode) ? (
              <>
                <label className="field-label">
                  Personne examinée
                  <input name="screeningSubject" required maxLength={300} placeholder="Nom vérifié" />
                </label>
                <label className="field-label">
                  Nom de la liste / source utilisée
                  <input name="sourceName" required maxLength={300} />
                </label>
                <div className="field-pair">
                  <label className="field-label">
                    Version / date de la liste
                    <input name="sourceVersion" maxLength={200} />
                  </label>
                  <label className="field-label">
                    Consultée le
                    <input name="sourceCheckedOn" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
                  </label>
                </div>
                <label className="field-label">
                  Résultat du rapprochement humain
                  <select name="matchDisposition" defaultValue="inconclusive">
                    <option value="no_match">Aucune correspondance trouvée</option>
                    <option value="possible_match">Correspondance potentielle</option>
                    <option value="confirmed_match">Correspondance confirmée après analyse humaine</option>
                    <option value="inconclusive">Non concluant · vérification à poursuivre</option>
                  </select>
                </label>
              </>
            ) : (
              <label className="field-label">
                Résultat
                <select name="outcome">
                  <option value="no_concern">Aucun signal relevé</option>
                  <option value="concern">Signal à analyser</option>
                  <option value="not_verified">Non vérifié</option>
                </select>
              </label>
            )}
            <label className="field-label">
              Référence précise de la source consultée
              <input name="sourceReference" required maxLength={2000} placeholder="URL, document ou identifiant de recherche" />
            </label>
            <label className="field-label">
              Constat
              <textarea name="note" maxLength={3000} rows={3} />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenAdd(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy}>
                Ajouter au journal
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(actionEntry)}
        onClose={() => setActionEntry(null)}
        title="Créer une action de traitement"
        subtitle={actionEntry ? checks[actionEntry.checkCode] || actionEntry.checkCode : undefined}
        icon={<AlertTriangle size={20} />}
        busy={busy}
      >
        {actionEntry && (
          <form className="audit-plan-form" onSubmit={(e) => void createAction(e, actionEntry)}>
            <fieldset disabled={busy}>
              <label className="field-label">
                Action à réaliser
                <input
                  name="title"
                  required
                  maxLength={500}
                  defaultValue={`Analyser le signal · ${checks[actionEntry.checkCode] || actionEntry.checkCode}`}
                />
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
                  Échéance
                  <input name="dueDate" type="date" defaultValue={new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)} />
                </label>
              </div>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setActionEntry(null)}>
                  Annuler
                </button>
                <button className="button button-primary" disabled={busy}>
                  Créer l’action prioritaire
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </section>
  );
}
