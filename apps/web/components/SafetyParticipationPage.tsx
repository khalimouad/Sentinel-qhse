'use client';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Megaphone, Plus } from 'lucide-react';
import type { SafetyParticipationList, SafetyParticipationRecord, WorkspaceContext } from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge, statusTone } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'Le registre de participation SST est indisponible.';

const STATUS_LABEL: Record<string, string> = {
  submitted: 'À traiter',
  acknowledged: 'Pris en compte',
  actioned: 'Action créée',
  closed: 'Clôturé',
};

const TYPE_LABEL: Record<string, string> = {
  hazard: 'Situation dangereuse',
  improvement: 'Proposition d’amélioration',
};

const URGENCY_LABEL: Record<string, string> = {
  routine: 'Normale',
  soon: 'À traiter rapidement',
  immediate: 'Immédiate',
};

export default function SafetyParticipationPage({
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
  const [items, setItems] = useState<SafetyParticipationRecord[]>([]);
  const [summary, setSummary] = useState({ total: 0, current: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const [respondingRow, setRespondingRow] = useState<SafetyParticipationRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const r = await api<SafetyParticipationList>(
          `safety-participation?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(search)}&limit=25&offset=${page * 25}`,
          tenant,
          { signal },
        );
        setItems(r.items);
        setSummary({ total: r.total, current: r.current });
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

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api('safety-participation', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          signalType: f.get('signalType'),
          title: f.get('title'),
          description: f.get('description'),
          workUnit: f.get('workUnit'),
          urgency: f.get('urgency'),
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

  async function respond(e: React.FormEvent<HTMLFormElement>, row: SafetyParticipationRecord) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api(`safety-participation/${row.id}/responses`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          status: f.get('status'),
          response: f.get('response'),
          reason: f.get('reason'),
          actionTitle: f.get('actionTitle') || undefined,
          actionOwnerId: f.get('actionOwnerId') || undefined,
          actionDueDate: f.get('actionDueDate') || undefined,
        }),
      });
      setRespondingRow(null);
      setReload((x) => x + 1);
      if (f.get('status') === 'actioned') onActionsChanged();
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
          <div className="eyebrow">PARTICIPATION DES TRAVAILLEURS · ISO 45001</div>
          <h1>Situations dangereuses & propositions</h1>
          <p>
            Remontez un danger ou une amélioration ; les responsables du site assurent le suivi. Une priorité immédiate
            envoie une notification interne aux responsables habilités du site, sans remplacer les consignes d’urgence locales.
          </p>
        </div>
        <button className="button button-primary" onClick={() => setCreating(true)}>
          <Plus size={16} aria-hidden="true" /> Faire un signalement
        </button>
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      <label className="field-label">
        Rechercher un signalement
        <input
          value={search}
          maxLength={200}
          placeholder="Référence, intitulé ou unité de travail…"
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </label>

      <section className="panel">
        <div className="section-title-row">
          <h2>
            <Megaphone size={18} aria-hidden="true" /> Signalements courants visibles · {summary.current}
          </h2>
        </div>
        {current.length ? (
          <div className="table-scroll">
            <table className="responsive-register" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Référence / type</th>
                  <th role="columnheader">Détail</th>
                  <th role="columnheader">Auteur</th>
                  <th role="columnheader">Priorité</th>
                  <th role="columnheader">Suivi</th>
                  <th role="columnheader">Action corrective</th>
                  <th role="columnheader">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {current.map((x) => (
                  <tr role="row" key={x.id}>
                    <td role="cell" data-label="Référence / type">
                      <strong>{x.signalCode}</strong>
                      <br />
                      {TYPE_LABEL[x.signalType] || x.signalType}
                      {x.workUnit && (
                        <>
                          <br />
                          <small>{x.workUnit}</small>
                        </>
                      )}
                    </td>
                    <td role="cell" data-label="Détail">
                      <b>{x.title}</b>
                      <br />
                      {x.description}
                    </td>
                    <td role="cell" data-label="Auteur">
                      {x.reporterName}
                    </td>
                    <td role="cell" data-label="Priorité">
                      <StatusBadge
                        tone={x.urgency === 'immediate' ? 'danger' : x.urgency === 'soon' ? 'warning' : 'neutral'}
                        label={URGENCY_LABEL[x.urgency] || x.urgency}
                      />
                    </td>
                    <td role="cell" data-label="Suivi">
                      <StatusBadge tone={statusTone(x.status)} label={STATUS_LABEL[x.status] || x.status} />
                      {x.response && (
                        <>
                          <br />
                          <small>{x.response}</small>
                        </>
                      )}
                    </td>
                    <td role="cell" data-label="Action corrective">
                      {x.actionId ? `${x.actionTitle} · ${x.actionOwnerName} · ${x.actionDueDate}` : '—'}
                    </td>
                    <td role="cell" data-label="Actions">
                      {context.canWrite && ['submitted', 'acknowledged'].includes(x.status) && (
                        <button className="button button-primary" onClick={() => setRespondingRow(x)}>
                          <CheckCircle2 size={14} aria-hidden="true" /> Traiter
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{search ? 'Aucun signalement ne correspond à cette recherche.' : 'Aucun signalement visible pour ce site.'}</p>
        )}
      </section>

      {history.length > 0 && (
        <details className="panel workflow-history">
          <summary>Historique des décisions · {Math.max(0, summary.total - summary.current)}</summary>
          {history.map((x) => (
            <p className="document-history" key={x.id}>
              {x.signalCode} · v{x.revision} · {STATUS_LABEL[x.status] || x.status} · {x.eventName} · {x.eventReason}{' '}
              {x.response && `— ${x.response}`}
            </p>
          ))}
        </details>
      )}

      <RegisterPagination total={summary.total} page={page} size={25} busy={busy} onChange={setPage} />

      <BottomDrawer
        open={creating}
        onClose={() => setCreating(false)}
        title="Nouveau signalement de participation"
        subtitle="Nominatif : visible uniquement par vous et les responsables habilités du site."
        icon={<Megaphone size={20} />}
      >
        <form className="audit-plan-form" onSubmit={(e) => void submit(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Type
                <select name="signalType">
                  <option value="hazard">Situation dangereuse / risque</option>
                  <option value="improvement">Proposition d’amélioration</option>
                </select>
              </label>
              <label className="field-label">
                Priorité
                <select name="urgency">
                  <option value="routine">Normale</option>
                  <option value="soon">À traiter rapidement</option>
                  <option value="immediate">Immédiate</option>
                </select>
              </label>
            </div>
            <label className="field-label">
              Intitulé
              <input name="title" required maxLength={300} />
            </label>
            <label className="field-label">
              Description et emplacement
              <textarea name="description" required maxLength={5000} />
            </label>
            <label className="field-label">
              Unité de travail (facultatif)
              <input name="workUnit" maxLength={200} />
            </label>
            <p className="document-error" role="note">
              En cas de danger immédiat, appliquez d’abord les consignes d’urgence locales et contactez directement les
              secours ou responsables prévus. Cette notification interne n’est pas un service d’urgence.
            </p>
            <div className="bottom-drawer-actions">
              <button className="button button-outline" type="button" onClick={() => setCreating(false)}>
                Annuler
              </button>
              <button className="button button-primary">Envoyer aux responsables du site</button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(respondingRow)}
        onClose={() => setRespondingRow(null)}
        title={respondingRow ? `Réponse · ${respondingRow.signalCode}` : ''}
        subtitle={respondingRow?.title}
        icon={<CheckCircle2 size={20} />}
      >
        {respondingRow && (
          <form className="audit-plan-form" onSubmit={(e) => void respond(e, respondingRow)}>
            <fieldset disabled={busy}>
              <label className="field-label">
                Décision
                <select name="status">
                  <option value="acknowledged">Prendre en compte</option>
                  <option value="actioned">Créer une action corrective</option>
                  <option value="closed">Clôturer sans action</option>
                </select>
              </label>
              <label className="field-label">
                Réponse au déclarant
                <textarea name="response" required maxLength={3000} />
              </label>
              <label className="field-label">
                Motif et trace de traitement
                <textarea name="reason" required maxLength={2000} />
              </label>
              <h3>Action corrective (si sélectionnée)</h3>
              <label className="field-label">
                Intitulé
                <input name="actionTitle" maxLength={500} />
              </label>
              <div className="field-pair">
                <label className="field-label">
                  Responsable
                  <select name="actionOwnerId" defaultValue="">
                    <option value="">Choisir si action créée</option>
                    {context.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Échéance
                  <input type="date" name="actionDueDate" />
                </label>
              </div>
              <div className="bottom-drawer-actions">
                <button className="button button-outline" type="button" onClick={() => setRespondingRow(null)}>
                  Annuler
                </button>
                <button className="button button-primary">Enregistrer la réponse</button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </div>
  );
}
