'use client';
import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Edit3, MessageSquare, Plus, RefreshCw, Send } from 'lucide-react';
import type { AuditProgramme, AuditProgrammeEvent, AuditProgrammeVersion, QualityAudit, WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import ActionDiscussion from './ActionDiscussion';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge, statusTone } from './ui/StatusBadge';

const months = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const STATUS_LABEL: Record<string, string> = { draft: 'Brouillon', submitted: 'Soumis', approved: 'Approuvé', returned: 'Retourné' };

export default function AuditProgrammePanel({
  context,
  year,
  siteId,
  status,
  search,
  selectedMonth,
  disabled,
  reload,
  onMonth,
}: {
  context: WorkspaceContext;
  year: number;
  siteId?: string;
  status: string;
  search: string;
  selectedMonth: number | null;
  disabled: boolean;
  reload: number;
  onMonth: (month: number | null) => void;
}) {
  const tenant = context.tenant.id;
  const [data, setData] = useState<AuditProgramme | null>(null);
  const [versions, setVersions] = useState<AuditProgrammeVersion[]>([]);
  const [audits, setAudits] = useState<QualityAudit[]>([]);
  const [events, setEvents] = useState<AuditProgrammeEvent[]>([]);
  const [selected, setSelected] = useState<AuditProgrammeVersion | null>(null);
  const [recordDiscussion, setRecordDiscussion] = useState(false);
  const [draft, setDraft] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError('');
    const params = new URLSearchParams({ year: String(year), search });
    if (siteId) params.set('siteId', siteId);
    if (status) params.set('status', status);
    const timer = setTimeout(() => {
      void api<AuditProgramme>(`audits/programme?${params}`, tenant, { signal: controller.signal })
        .then((result) => {
          if (!controller.signal.aborted) setData(result);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Impossible de charger le planning annuel.');
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tenant, year, siteId, status, search, reload, retry]);

  useEffect(() => {
    if (!siteId) {
      setAudits([]);
      setVersions([]);
      return;
    }
    const c = new AbortController();
    void (async () => {
      const [programme, first] = await Promise.all([
        api<AuditProgrammeVersion[]>(`audits/programmes?siteId=${siteId}&year=${year}`, tenant, { signal: c.signal }),
        api<{ items: QualityAudit[]; total: number }>(`audits?siteId=${encodeURIComponent(siteId)}&year=${year}&limit=100&offset=0`, tenant, { signal: c.signal }),
      ]);
      const items = [...first.items];
      for (let offset = items.length; offset < first.total; offset += 100) {
        const next = await api<{ items: QualityAudit[]; total: number }>(
          `audits?siteId=${encodeURIComponent(siteId)}&year=${year}&limit=100&offset=${offset}`,
          tenant,
          { signal: c.signal },
        );
        if (next.total !== first.total || !next.items.length) throw new Error('Le registre des audits a changé pendant le chargement. Réessayez.');
        items.push(...next.items);
      }
      if (items.length !== first.total || new Set(items.map((a) => a.id)).size !== first.total) {
        throw new Error('Le registre des audits a changé pendant le chargement. Réessayez.');
      }
      const start = `${year}-01-01`;
      const end = `${year}-12-31`;
      const annual = items.filter((a) => a.startsOn >= start && a.endsOn <= end);
      if (!c.signal.aborted) {
        setVersions(programme);
        setAudits(annual);
      }
    })().catch((e) => {
      if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Impossible de charger le programme annuel.');
    });
    return () => c.abort();
  }, [siteId, year, tenant, reload, retry]);

  async function openVersion(v: AuditProgrammeVersion) {
    setSelected(v);
    setDraft(false);
    setDecisionOpen(false);
    setNote('');
    try {
      setEvents(await api<AuditProgrammeEvent[]>(`audits/programmes/${v.id}/history`, tenant));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Historique indisponible.');
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!siteId) return;
    const f = new FormData(e.currentTarget);
    const body = {
      siteId,
      year,
      objectives: String(f.get('objectives')),
      criteria: String(f.get('criteria')),
      resources: String(f.get('resources') || ''),
      budgetAmount: String(f.get('budgetAmount')),
      budgetCurrency: String(f.get('budgetCurrency')) as AuditProgrammeVersion['budgetCurrency'],
      auditIds: f.getAll('auditIds').map(String),
    };
    setBusy(true);
    setError('');
    try {
      if (selected?.status === 'draft') {
        const saved = await api<{ id: string; draftVersion: number }>(`audits/programmes/${selected.id}`, tenant, {
          method: 'PATCH',
          body: JSON.stringify({ ...body, expectedRevision: selected.draftVersion }),
        });
        setSelected({ ...selected, ...body, draftVersion: saved.draftVersion } as AuditProgrammeVersion);
        setDraft(false);
        setEvents(await api<AuditProgrammeEvent[]>(`audits/programmes/${selected.id}/history`, tenant));
      } else {
        const revising = selected && ['returned', 'approved'].includes(selected.status);
        const path = revising ? `audits/programmes/${selected.id}/revisions` : 'audits/programmes';
        await api(path, tenant, {
          method: 'POST',
          body: JSON.stringify(revising ? { ...body, expectedRevision: selected.revision } : body),
        });
        setDraft(false);
        setSelected(null);
      }
      setRetry((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function transition(path: string, body?: unknown) {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const v = await api<AuditProgrammeVersion>(`audits/programmes/${selected.id}/${path}`, tenant, {
        method: 'POST',
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      setDecisionOpen(false);
      await openVersion(v);
      setRetry((x) => x + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Opération impossible.');
    } finally {
      setBusy(false);
    }
  }

  const eligibleAudits = selected?.supersedesId
    ? audits.filter((a) => a.status !== 'cancelled')
    : audits.filter((a) => a.status === 'planned');

  return (
    <section className="panel audit-programme" aria-label={`Planning annuel des audits ${year}`}>
      <div className="audit-template-heading">
        <h2>
          <CalendarDays size={18} aria-hidden="true" /> Planning annuel · {year}
        </h2>
        {selectedMonth && (
          <button type="button" className="button button-outline" disabled={disabled} onClick={() => onMonth(null)}>
            Tous les mois
          </button>
        )}
      </div>

      {error ? (
        <p className="document-error" role="alert">
          {error}{' '}
          <button type="button" className="button button-outline" onClick={() => setRetry((value) => value + 1)}>
            <RefreshCw size={13} aria-hidden="true" /> Réessayer
          </button>
        </p>
      ) : !data ? (
        <p className="attachments-hint" role="status">
          Chargement du planning…
        </p>
      ) : (
        <>
          <dl className="audit-programme-totals">
            <div><dt>Missions</dt><dd>{data.counts.total}</dd></div>
            <div><dt>Planifiées</dt><dd>{data.counts.planned}</dd></div>
            <div><dt>En cours</dt><dd>{data.counts.inProgress}</dd></div>
            <div><dt>Finalisées</dt><dd>{data.counts.completed}</dd></div>
            <div><dt>Annulées</dt><dd>{data.counts.cancelled}</dd></div>
            <div className={data.counts.overdue ? 'audit-programme-late' : ''}><dt>En retard</dt><dd>{data.counts.overdue}</dd></div>
          </dl>
          <div className="audit-programme-months">
            {data.months.map((month) => (
              <button
                type="button"
                key={month.month}
                disabled={disabled}
                aria-pressed={selectedMonth === month.month}
                className={`audit-programme-month ${selectedMonth === month.month ? 'selected' : ''}`}
                onClick={() => onMonth(selectedMonth === month.month ? null : month.month)}
              >
                <b>{months[month.month - 1]}</b>
                <strong>{month.total}</strong>
                {month.total > 0 ? (
                  <>
                    <span>{month.planned} planifiée(s) · {month.inProgress} en cours</span>
                    <span>{month.completed} finalisée(s) · {month.cancelled} annulée(s)</span>
                  </>
                ) : (
                  <span>Aucune mission</span>
                )}
                {month.overdue > 0 && <em>{month.overdue} en retard</em>}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="audit-template-heading" style={{ marginTop: 14 }}>
        <h3>Programme annuel formel · {year}</h3>
        {siteId && (
          <button
            type="button"
            className="button button-primary"
            disabled={disabled || busy || versions.some((v) => v.supersedesId === null)}
            onClick={() => {
              setSelected(null);
              setDraft(true);
            }}
          >
            <Plus size={15} aria-hidden="true" /> Préparer le programme
          </button>
        )}
      </div>

      {!siteId ? (
        <p className="attachments-hint">Sélectionnez un site pour gérer son programme.</p>
      ) : versions.length ? (
        <div className="document-commands">
          {versions.map((v) => (
            <button type="button" className="button button-outline" key={v.id} onClick={() => void openVersion(v)}>
              Version {v.revision} · <StatusBadge tone={statusTone(v.status)} compact label={STATUS_LABEL[v.status] || v.status} />
            </button>
          ))}
        </div>
      ) : (
        <p className="attachments-hint">Aucun programme annuel enregistré pour ce site.</p>
      )}

      {selected && (
        <div className="audit-template-provenance">
          <div className="section-title-row">
            <h4>
              Programme v{selected.revision}{' '}
              <StatusBadge tone={statusTone(selected.status)} compact label={STATUS_LABEL[selected.status] || selected.status} />
            </h4>
            <div className="document-commands">
              {selected.status === 'draft' && (
                <>
                  <button type="button" className="button button-outline" disabled={busy} onClick={() => setDraft(true)}>
                    <Edit3 size={14} aria-hidden="true" /> Modifier
                  </button>
                  <button type="button" className="button button-primary" disabled={busy} onClick={() => void transition('submit')}>
                    <Send size={14} aria-hidden="true" /> Soumettre
                  </button>
                </>
              )}
              {selected.status === 'submitted' &&
                selected.submittedBy !== context.actor.id &&
                selected.createdBy !== context.actor.id && (
                  <button type="button" className="button button-primary" disabled={busy} onClick={() => setDecisionOpen(true)}>
                    <CheckCircle2 size={14} aria-hidden="true" /> Décider
                  </button>
                )}
              {['returned', 'approved'].includes(selected.status) && versions[0]?.id === selected.id && (
                <button type="button" className="button button-outline" onClick={() => setDraft(true)}>
                  <Plus size={14} aria-hidden="true" /> Nouvelle version
                </button>
              )}
              <button type="button" className="button button-outline" onClick={() => setRecordDiscussion(true)}>
                <MessageSquare size={14} aria-hidden="true" /> Discussion
              </button>
            </div>
          </div>

          <div className="fact-grid">
            <div><dt>Période</dt><dd>{selected.periodStart} → {selected.periodEnd}</dd></div>
            <div><dt>Budget prévu</dt><dd>{Number(selected.budgetAmount).toLocaleString('fr-FR')} {selected.budgetCurrency}</dd></div>
            <div><dt>Objectifs</dt><dd>{selected.objectives}</dd></div>
            <div><dt>Critères & méthode</dt><dd>{selected.criteria}</dd></div>
          </div>

          {selected.decisionNote && (
            <p className="attachments-hint">
              Décision : {selected.decisionNote} · {selected.decidedBy === context.actor.id ? 'vous' : context.members.find((m) => m.id === selected.decidedBy)?.name || 'Membre habilité'}
            </p>
          )}
          <ul>
            {(selected.linkedAudits.length ? selected.linkedAudits : audits.filter((a) => selected.auditIds.includes(a.id))).map((a) => (
              <li key={a.id}>
                <strong>{a.title}</strong> · {a.standard} · {a.startsOn}–{a.endsOn}
              </li>
            ))}
          </ul>
          {events.length > 0 && (
            <details>
              <summary>Historique immuable ({events.length})</summary>
              {events.map((e) => (
                <p key={e.id} className="document-history">
                  {e.operation} · {context.members.find((m) => m.id === e.actorId)?.name || 'Membre habilité'} ·{' '}
                  {new Date(e.occurredAt).toLocaleString('fr-FR')}
                </p>
              ))}
            </details>
          )}
        </div>
      )}

      {recordDiscussion && selected && (
        <ActionDiscussion
          key={`audit-programme-${selected.id}`}
          context={context}
          actionId={selected.id}
          targetType="audit_programme"
          title={`Programme annuel ${selected.year} · version ${selected.revision}`}
          onClose={() => setRecordDiscussion(false)}
        />
      )}

      <BottomDrawer
        open={Boolean(draft && siteId)}
        onClose={() => setDraft(false)}
        title={selected?.status === 'draft' ? 'Modifier le brouillon' : selected ? 'Nouvelle version du programme' : `Nouveau programme annuel · ${year}`}
        subtitle={`Période fixe : 1er janvier au 31 décembre ${year}`}
        icon={<CalendarDays size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void submit(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Objectifs
              <input name="objectives" required maxLength={4000} defaultValue={selected?.objectives} />
            </label>
            <label className="field-label">
              Critères, référentiels et méthode
              <textarea name="criteria" required maxLength={4000} rows={3} defaultValue={selected?.criteria} />
            </label>
            <label className="field-label">
              Ressources prévues
              <textarea name="resources" maxLength={4000} rows={2} defaultValue={selected?.resources} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Budget annuel
                <input name="budgetAmount" type="number" min="0" step="0.01" required defaultValue={selected?.budgetAmount || '0'} />
              </label>
              <label className="field-label">
                Devise
                <select name="budgetCurrency" defaultValue={selected?.budgetCurrency || 'EUR'}>
                  {['XOF', 'XAF', 'MAD', 'EUR', 'USD', 'GBP'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <fieldset>
              <legend>Missions d’audit planifiées ({year})</legend>
              {eligibleAudits.length ? (
                eligibleAudits.map((a) => (
                  <label key={a.id} className="field-label">
                    <span>
                      <input type="checkbox" name="auditIds" value={a.id} defaultChecked={selected?.auditIds.includes(a.id)} /> {a.title} · {a.standard} · {a.startsOn}–{a.endsOn}
                    </span>
                  </label>
                ))
              ) : (
                <p className="attachments-hint">Aucune mission planifiée sur cette période. Créez d’abord les missions.</p>
              )}
            </fieldset>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDraft(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy || !audits.length}>
                Enregistrer le brouillon
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={decisionOpen && Boolean(selected)}
        onClose={() => setDecisionOpen(false)}
        title={`Décision sur le programme v${selected?.revision}`}
        icon={<CheckCircle2 size={20} />}
        busy={busy}
      >
        <form
          className="audit-plan-form"
          onSubmit={(e) => {
            e.preventDefault();
            void transition('decision', { decision: String(new FormData(e.currentTarget).get('decision')), note });
          }}
        >
          <fieldset disabled={busy}>
            <label className="field-label">
              Décision
              <select name="decision" defaultValue="approve">
                <option value="approve">Approuver</option>
                <option value="return">Retourner pour révision</option>
              </select>
            </label>
            <label className="field-label">
              Motif de décision
              <textarea required minLength={1} maxLength={4000} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setDecisionOpen(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy}>
                Enregistrer la décision
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </section>
  );
}
