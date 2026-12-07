'use client';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Flame, Plus, XCircle } from 'lucide-react';
import type { SafetyEmergencyExercise, SafetyEmergencyExerciseList, WorkspaceContext } from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Le registre des exercices est indisponible.';

export default function SafetyExercisesPage({
  context,
  siteName,
  onActionsChanged,
}: {
  context: WorkspaceContext;
  siteName: string;
  onActionsChanged: () => void;
}) {
  const siteId = context.sites.find((s) => s.name === siteName)?.id || context.sites[0]?.id || '';
  const tenant = context.tenant.id;
  const [items, setItems] = useState<SafetyEmergencyExercise[]>([]);
  const [counts, setCounts] = useState({ total: 0, planned: 0, completed: 0, cancelled: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const [completeRow, setCompleteRow] = useState<SafetyEmergencyExercise | null>(null);
  const [cancelDraft, setCancelDraft] = useState<SafetyEmergencyExercise | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const r = await api<SafetyEmergencyExerciseList>(
          `safety-exercises?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(search)}&limit=25&offset=${page * 25}`,
          tenant,
          { signal },
        );
        setItems(r.items);
        setCounts({ total: r.total, planned: r.planned, completed: r.completed, cancelled: r.cancelled });
        setError('');
      } catch (e) {
        if (!signal.aborted) setError(errorText(e));
      }
    },
    [siteId, tenant, search, page],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load, reload]);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('safety-exercises', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          exerciseCode: f.get('exerciseCode'),
          title: f.get('title'),
          scenario: f.get('scenario'),
          objectives: f.get('objectives'),
          plannedOn: f.get('plannedOn'),
          reason: f.get('reason'),
        }),
      });
      setCreating(false);
      setPage(0);
      setReload((x) => x + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function complete(e: React.FormEvent<HTMLFormElement>, row: SafetyEmergencyExercise) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api(`safety-exercises/${row.id}/complete`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          performedOn: f.get('performedOn'),
          participants: f.get('participants'),
          objectivesMet: f.get('objectivesMet') === 'true',
          evacuationSeconds: f.get('evacuationSeconds') || undefined,
          findings: f.get('findings'),
          reason: f.get('reason'),
          actionTitle: f.get('actionTitle') || undefined,
          actionOwnerId: f.get('actionOwnerId') || undefined,
          actionDueDate: f.get('actionDueDate') || undefined,
        }),
      });
      setCompleteRow(null);
      setReload((x) => x + 1);
      onActionsChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  async function cancel(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!cancelDraft) return;
    const f = new FormData(e.currentTarget);
    const reason = String(f.get('reason') || '').trim();
    if (!reason) return;
    setBusy(true);
    setError('');
    try {
      await api(`safety-exercises/${cancelDraft.id}/cancel`, tenant, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setCancelDraft(null);
      setReload((x) => x + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const current = items.filter((x) => x.isCurrent);
  const history = items.filter((x) => !x.isCurrent);

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">SANTÉ ET SÉCURITÉ AU TRAVAIL · ISO 45001</div>
          <h1>Exercices d’urgence</h1>
          <p>Planifiez les scénarios, consignez la participation et les résultats, puis suivez les actions correctives.</p>
        </div>
        {context.canWrite && (
          <button className="button button-primary" onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" /> Planifier un exercice
          </button>
        )}
      </div>

      {error && (
        <p className="document-error" role="alert">
          {error}
        </p>
      )}

      <div className="stats-grid">
        <article className="panel">
          <b>{counts.planned}</b>
          <span>Planifiés</span>
        </article>
        <article className="panel">
          <b>{counts.completed}</b>
          <span>Réalisés</span>
        </article>
        <article className="panel">
          <b>{counts.cancelled}</b>
          <span>Annulés</span>
        </article>
      </div>

      <label className="field-label">
        Rechercher un exercice
        <input
          value={search}
          maxLength={200}
          placeholder="Code, scénario ou intitulé…"
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </label>

      <section className="panel">
        <div className="section-title-row">
          <h2>
            <Flame size={18} aria-hidden="true" /> Exercices courants · {counts.planned + counts.completed + counts.cancelled}
          </h2>
        </div>
        {current.length ? (
          <div className="table-scroll">
            <table className="responsive-register" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Exercice</th>
                  <th role="columnheader">Scénario / objectifs</th>
                  <th role="columnheader">Date</th>
                  <th role="columnheader">État / résultat</th>
                  <th role="columnheader">Action corrective</th>
                  <th role="columnheader">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {current.map((x) => (
                  <tr role="row" key={x.id}>
                    <td role="cell" data-label="Exercice">
                      <strong>
                        {x.exerciseCode} · {x.title}
                      </strong>
                    </td>
                    <td role="cell" data-label="Scénario / objectifs">
                      {x.scenario}
                      <br />
                      <small>{x.objectives}</small>
                    </td>
                    <td role="cell" data-label="Date">
                      Prévu : {x.plannedOn}
                      {x.performedOn && (
                        <>
                          <br />
                          Réalisé : {x.performedOn}
                        </>
                      )}
                    </td>
                    <td role="cell" data-label="État / résultat">
                      {x.status === 'planned' ? (
                        <StatusBadge tone="info" label="Planifié" />
                      ) : x.status === 'cancelled' ? (
                        <StatusBadge tone="neutral" label="Annulé" />
                      ) : (
                        <StatusBadge
                          tone={x.objectivesMet ? 'success' : 'warning'}
                          label={`${x.objectivesMet ? 'Objectifs atteints' : 'Écart aux objectifs'}${x.evacuationSeconds !== null ? ` · ${x.evacuationSeconds}s` : ''}`}
                        />
                      )}
                      {x.participants && (
                        <>
                          <br />
                          <small>{x.participants}</small>
                        </>
                      )}
                    </td>
                    <td role="cell" data-label="Action corrective">
                      {x.actionId ? (
                        <>
                          {x.actionTitle}
                          <br />
                          <small>
                            {x.actionOwnerName} · {x.actionDueDate}
                          </small>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td role="cell" data-label="Actions">
                      {context.canWrite && x.status === 'planned' && (
                        <div className="document-commands">
                          <button className="button button-primary" disabled={busy} onClick={() => setCompleteRow(x)}>
                            <CheckCircle2 size={14} aria-hidden="true" /> Compte rendu
                          </button>
                          <button className="button button-outline" disabled={busy} onClick={() => setCancelDraft(x)}>
                            <XCircle size={14} aria-hidden="true" /> Annuler
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{search ? 'Aucun exercice ne correspond à cette recherche.' : 'Aucun exercice planifié ou réalisé.'}</p>
        )}
      </section>

      {history.length > 0 && (
        <details className="panel workflow-history">
          <summary>
            Révisions précédentes · {Math.max(0, counts.total - counts.planned - counts.completed - counts.cancelled)}
          </summary>
          {history.map((x) => (
            <p key={x.id} className="document-history">
              {x.exerciseCode} · v{x.revision} ·{' '}
              {x.status === 'planned' ? 'plan initial' : x.status === 'completed' ? 'compte rendu' : 'annulation'} ·{' '}
              {x.eventName} · {x.eventReason}
            </p>
          ))}
        </details>
      )}

      <RegisterPagination total={counts.total} page={page} size={25} busy={busy} onChange={setPage} />

      <BottomDrawer
        open={creating}
        onClose={() => setCreating(false)}
        title="Planifier un exercice d’urgence"
        subtitle="Définissez le scénario, les objectifs mesurables et la date prévue."
        icon={<Flame size={20} />}
      >
        <form className="audit-plan-form" onSubmit={(e) => void create(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Code
                <input name="exerciseCode" required maxLength={100} />
              </label>
              <label className="field-label">
                Intitulé
                <input name="title" required maxLength={300} placeholder="Évacuation, déversement, incendie…" />
              </label>
            </div>
            <label className="field-label">
              Scénario
              <textarea name="scenario" required maxLength={3000} />
            </label>
            <label className="field-label">
              Objectifs mesurables
              <textarea name="objectives" required maxLength={2000} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Date prévue
                <input name="plannedOn" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
              </label>
              <label className="field-label">
                Justification
                <textarea name="reason" required maxLength={2000} />
              </label>
            </div>
            <div className="bottom-drawer-actions">
              <button className="button button-outline" type="button" onClick={() => setCreating(false)}>
                Annuler
              </button>
              <button className="button button-primary">Enregistrer le plan</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(completeRow)}
        onClose={() => setCompleteRow(null)}
        title={completeRow ? `Compte rendu · ${completeRow.exerciseCode}` : ''}
        subtitle={completeRow?.title}
        icon={<CheckCircle2 size={20} />}
      >
        {completeRow && (
          <form className="audit-plan-form" onSubmit={(e) => void complete(e, completeRow)}>
            <fieldset disabled={busy}>
              <div className="field-pair">
                <label className="field-label">
                  Réalisé le
                  <input name="performedOn" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
                </label>
                <label className="field-label">
                  Objectifs atteints ?
                  <select name="objectivesMet">
                    <option value="true">Oui</option>
                    <option value="false">Partiellement / non</option>
                  </select>
                </label>
              </div>
              <label className="field-label">
                Participants et rôles
                <textarea name="participants" required maxLength={3000} />
              </label>
              <div className="field-pair">
                <label className="field-label">
                  Temps d’évacuation (secondes, facultatif)
                  <input name="evacuationSeconds" type="number" min="0" max="86400" />
                </label>
                <label className="field-label">
                  Constats et enseignements
                  <textarea name="findings" required maxLength={4000} />
                </label>
              </div>
              <label className="field-label">
                Motif de clôture du compte rendu
                <textarea name="reason" required maxLength={2000} />
              </label>
              <h3>Action corrective (facultatif)</h3>
              <label className="field-label">
                Intitulé
                <input name="actionTitle" maxLength={500} />
              </label>
              <div className="field-pair">
                <label className="field-label">
                  Responsable
                  <select name="actionOwnerId" defaultValue="">
                    <option value="">Choisir un responsable si action créée</option>
                    {context.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Échéance
                  <input name="actionDueDate" type="date" />
                </label>
              </div>
              <div className="bottom-drawer-actions">
                <button className="button button-outline" type="button" onClick={() => setCompleteRow(null)}>
                  Annuler
                </button>
                <button className="button button-primary">Enregistrer le compte rendu</button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(cancelDraft)}
        onClose={() => setCancelDraft(null)}
        title={cancelDraft ? `Annuler l’exercice · ${cancelDraft.exerciseCode}` : ''}
        icon={<XCircle size={20} />}
      >
        {cancelDraft && (
          <form className="audit-plan-form" onSubmit={(e) => void cancel(e)}>
            <fieldset disabled={busy}>
              <label className="field-label">
                Motif d’annulation
                <textarea name="reason" required minLength={3} maxLength={2000} rows={4} />
              </label>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setCancelDraft(null)}>
                  Retour
                </button>
                <button className="button button-primary">Confirmer l’annulation</button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </div>
  );
}
