'use client';
import { useCallback, useEffect, useState } from 'react';
import { LogIn, LogOut, Plus, UserCheck, XCircle } from 'lucide-react';
import type { SafetyContractorList, SafetyVisit, SafetyVisitList, WorkspaceContext } from '@sentinelle/contracts';
import { BottomDrawer } from './ui/BottomDrawer';
import { RegisterPagination } from './ui/RegisterControls';
import { StatusBadge, statusTone } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';

const err = (e: unknown) =>
  e instanceof Error ? e.message : 'Le registre des visites est indisponible.';

const STATUS_LABEL: Record<string, string> = {
  scheduled: 'Attendue',
  checked_in: 'Sur site',
  completed: 'Sortie enregistrée',
  cancelled: 'Annulée',
};

export default function SafetyVisitorsPage({
  context,
  siteName,
  onContractors,
}: {
  context: WorkspaceContext;
  siteName: string;
  onContractors: () => void;
}) {
  const siteId = context.sites.find((s) => s.name === siteName)?.id || context.sites[0]?.id || '';
  const tenant = context.tenant.id;
  const [items, setItems] = useState<SafetyVisit[]>([]);
  const [contractors, setContractors] = useState<SafetyContractorList['items']>([]);
  const [form, setForm] = useState(false);
  const [transitionDraft, setTransitionDraft] = useState<{
    row: SafetyVisit;
    action: 'check-in' | 'check-out' | 'cancel';
  } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const [r, c] = await Promise.all([
          api<SafetyVisitList>(
            `safety-visits?siteId=${encodeURIComponent(siteId)}&search=${encodeURIComponent(search)}&limit=25&offset=${page * 25}`,
            tenant,
            { signal },
          ),
          api<SafetyContractorList>(`safety-contractors?siteId=${siteId}`, tenant, { signal }),
        ]);
        setItems(r.items);
        setTotal(r.total);
        setContractors(
          c.items.filter(
            (x) =>
              x.isCurrent &&
              ['approved', 'conditional'].includes(x.status) &&
              x.insuranceValidUntil >= new Date().toISOString().slice(0, 10),
          ),
        );
        setError('');
      } catch (e) {
        if (!signal.aborted) setError(err(e));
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
      await api('safety-visits', tenant, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          visitNumber: f.get('visitNumber'),
          contractorId: f.get('contractorId'),
          visitorName: f.get('visitorName'),
          hostId: f.get('hostId'),
          purpose: f.get('purpose'),
          emergencyInstructions: f.get('emergencyInstructions'),
          plannedFrom: new Date(String(f.get('plannedFrom'))).toISOString(),
          plannedUntil: new Date(String(f.get('plannedUntil'))).toISOString(),
        }),
      });
      setForm(false);
      setPage(0);
      setReload((x) => x + 1);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  async function transition(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!transitionDraft) return;
    const f = new FormData(e.currentTarget);
    const reason = String(f.get('reason') || '').trim();
    if (!reason) return;
    setBusy(true);
    setError('');
    try {
      await api(`safety-visits/${transitionDraft.row.id}/${transitionDraft.action}`, tenant, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      setTransitionDraft(null);
      setReload((x) => x + 1);
    } catch (e) {
      setError(err(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="module-page">
      <div className="module-header">
        <div>
          <div className="eyebrow">SANTÉ ET SÉCURITÉ AU TRAVAIL · ISO 45001</div>
          <h1>Entreprises extérieures & visiteurs</h1>
          <p>Planifiez les interventions, consignez l’accueil sécurité et tracez les entrées et sorties.</p>
        </div>
        {context.canWrite && (
          <button className="button button-primary" onClick={() => setForm(true)}>
            <Plus size={16} aria-hidden="true" /> Planifier une visite
          </button>
        )}
      </div>

      {error && (
        <p className="document-error" role="alert">
          {error}
        </p>
      )}

      <label className="field-label">
        Rechercher une visite
        <input
          value={search}
          maxLength={200}
          placeholder="Visiteur, entreprise ou référence…"
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </label>

      <section className="panel">
        <div className="section-title-row">
          <h2>
            <UserCheck size={18} aria-hidden="true" /> Registre de site · {total}
          </h2>
        </div>
        {items.length ? (
          <div className="table-scroll">
            <table className="responsive-register" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader">Visite</th>
                  <th role="columnheader">Entreprise</th>
                  <th role="columnheader">Hôte</th>
                  <th role="columnheader">Créneau</th>
                  <th role="columnheader">État</th>
                  <th role="columnheader">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {items.map((x) => (
                  <tr role="row" key={x.id}>
                    <td role="cell" data-label="Visite">
                      <strong>{x.visitorName}</strong>
                      <br />
                      <small>
                        {x.visitNumber} · {x.purpose}
                      </small>
                    </td>
                    <td role="cell" data-label="Entreprise">
                      {x.companyName}
                    </td>
                    <td role="cell" data-label="Hôte">
                      {x.hostName}
                    </td>
                    <td role="cell" data-label="Créneau">
                      {new Date(x.plannedFrom).toLocaleString()} – {new Date(x.plannedUntil).toLocaleString()}
                    </td>
                    <td role="cell" data-label="État">
                      <StatusBadge tone={statusTone(x.status)} label={STATUS_LABEL[x.status] || x.status} />
                      {x.checkedInAt && (
                        <>
                          <br />
                          <small>Entrée : {new Date(x.checkedInAt).toLocaleString()}</small>
                        </>
                      )}
                      {x.checkedOutAt && (
                        <>
                          <br />
                          <small>Sortie : {new Date(x.checkedOutAt).toLocaleString()}</small>
                        </>
                      )}
                    </td>
                    <td role="cell" data-label="Actions">
                      <div className="document-commands">
                        {context.canWrite && x.status === 'scheduled' && (
                          <>
                            <button
                              className="button button-primary"
                              disabled={busy}
                              onClick={() => setTransitionDraft({ row: x, action: 'check-in' })}
                            >
                              <LogIn size={14} aria-hidden="true" /> Accueil / entrée
                            </button>
                            <button
                              className="button button-outline"
                              disabled={busy}
                              onClick={() => setTransitionDraft({ row: x, action: 'cancel' })}
                            >
                              <XCircle size={14} aria-hidden="true" /> Annuler
                            </button>
                          </>
                        )}
                        {context.canWrite && x.status === 'checked_in' && (
                          <button
                            className="button button-primary"
                            disabled={busy}
                            onClick={() => setTransitionDraft({ row: x, action: 'check-out' })}
                          >
                            <LogOut size={14} aria-hidden="true" /> Enregistrer la sortie
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>{search ? 'Aucune visite ne correspond à cette recherche.' : 'Aucune visite planifiée pour ce site.'}</p>
        )}
      </section>

      <RegisterPagination total={total} page={page} size={25} busy={busy} onChange={setPage} />
      <p className="document-history">
        Le registre contient les coordonnées minimales nécessaires à l’accueil. Ne saisissez pas de données médicales ou de
        copies de pièces d’identité.
      </p>

      <BottomDrawer
        open={form}
        onClose={() => setForm(false)}
        title="Nouvelle visite planifiée"
        subtitle="Sélectionnez une entreprise évaluée avec assurance valide."
        icon={<UserCheck size={20} />}
      >
        {contractors.length === 0 && (
          <p className="attachments-hint">
            Aucune entreprise approuvée avec assurance valide.{' '}
            <button type="button" className="button button-outline" onClick={onContractors}>
              Ouvrir l’évaluation des entreprises
            </button>
          </p>
        )}
        <form className="audit-plan-form" onSubmit={(e) => void submit(e)}>
          <fieldset disabled={busy}>
            <div className="field-pair">
              <label className="field-label">
                Référence visite
                <input name="visitNumber" required maxLength={100} />
              </label>
              <label className="field-label">
                Entreprise évaluée
                <select name="contractorId" required defaultValue="">
                  <option value="">Choisir une entreprise approuvée…</option>
                  {contractors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName} · assurance au {c.insuranceValidUntil}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="field-pair">
              <label className="field-label">
                Visiteur / intervenant
                <input name="visitorName" required maxLength={200} />
              </label>
              <label className="field-label">
                Hôte du site
                <select name="hostId" defaultValue={context.actor.id}>
                  {context.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field-label">
              Objet de la visite ou intervention
              <textarea name="purpose" required maxLength={2000} />
            </label>
            <label className="field-label">
              Consignes d’urgence à communiquer
              <textarea
                name="emergencyInstructions"
                required
                maxLength={2000}
                placeholder="Point de rassemblement, alarme, consignes d’évacuation…"
              />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Arrivée prévue
                <input
                  name="plannedFrom"
                  type="datetime-local"
                  required
                  defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
                />
              </label>
              <label className="field-label">
                Départ prévu
                <input
                  name="plannedUntil"
                  type="datetime-local"
                  required
                  defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000 + 3600000)
                    .toISOString()
                    .slice(0, 16)}
                />
              </label>
            </div>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setForm(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={!contractors.length}>
                Enregistrer la visite
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(transitionDraft)}
        onClose={() => setTransitionDraft(null)}
        title={
          transitionDraft
            ? `${
                transitionDraft.action === 'check-in'
                  ? 'Accueil sécurité et entrée'
                  : transitionDraft.action === 'check-out'
                    ? 'Sortie du site'
                    : 'Annulation de la visite'
              } · ${transitionDraft.row.visitorName}`
            : ''
        }
        icon={
          transitionDraft?.action === 'check-in' ? (
            <LogIn size={20} />
          ) : transitionDraft?.action === 'check-out' ? (
            <LogOut size={20} />
          ) : (
            <XCircle size={20} />
          )
        }
      >
        {transitionDraft && (
          <form className="audit-plan-form" onSubmit={(e) => void transition(e)}>
            <fieldset disabled={busy}>
              <label className="field-label">
                {transitionDraft.action === 'check-in'
                  ? 'Confirmez la communication des consignes d’urgence et consignez les observations'
                  : transitionDraft.action === 'check-out'
                    ? 'État à la sortie et observations'
                    : 'Motif d’annulation'}
                <textarea name="reason" required minLength={3} maxLength={2000} rows={4} />
              </label>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setTransitionDraft(null)}>
                  Annuler
                </button>
                <button className="button button-primary">Enregistrer</button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </div>
  );
}
