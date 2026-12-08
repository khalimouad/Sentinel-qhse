'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardList, Copy, Eye, History, MessageSquare, Plus, Share2, Trash2, X } from 'lucide-react';
import type {
  AuditTemplate,
  AuditTemplateControlEvent,
  AuditTemplateList,
  AuditTemplateShare,
  QualityAudit,
  WorkspaceContext,
} from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import ActionDiscussion from './ActionDiscussion';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge } from './ui/StatusBadge';

type Question = { key: string; clause: string; question: string };
type Draft = { source: AuditTemplate | null; code: string; title: string; standard: string; note: string; questions: Question[] };
const errorText = (error: unknown) => (error instanceof Error ? error.message : 'L’opération a échoué.');

export default function AuditTemplatesPanel({
  context,
  siteName,
  audit,
  disabled,
  allowApply,
  onApply,
  onClose,
  onBusyChange,
  onDraftChange,
}: {
  context: WorkspaceContext;
  siteName: string;
  audit?: QualityAudit;
  disabled: boolean;
  allowApply: boolean;
  onApply: (templateId: string, replace: boolean) => Promise<void>;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onDraftChange: (dirty: boolean) => void;
}) {
  const [siteId, setSiteId] = useState(audit?.siteId || context.sites.find((site) => site.name === siteName)?.id || context.sites[0]?.id || '');
  const [result, setResult] = useState<AuditTemplateList>({ items: [], total: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [shareTargets, setShareTargets] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<AuditTemplate | null>(null);
  const [recordDiscussion, setRecordDiscussion] = useState(false);
  const [versions, setVersions] = useState<AuditTemplate[] | null>(null);
  const [lifecycleEvents, setLifecycleEvents] = useState<AuditTemplateControlEvent[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const alive = useRef(true);
  const request = useRef(0);
  const historyRequest = useRef(0);
  const saving = useRef(false);
  const busy = disabled || publishing;
  const canApply = !!audit && audit.status === 'planned' && audit.leadId === context.actor.id;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!siteId) return;
      const generation = ++request.current;
      const params = new URLSearchParams({ siteId, search, limit: '20', offset: String(page * 20) });
      if (audit) params.set('standard', audit.standard);
      const items = await api<AuditTemplateList>(`audit-templates?${params}`, context.tenant.id, { signal });
      if (alive.current && !signal?.aborted && generation === request.current) setResult(items);
    },
    [siteId, search, page, audit?.standard, context.tenant.id],
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      historyRequest.current++;
    };
  }, []);

  useEffect(() => {
    onDraftChange(!!draft);
    return () => onDraftChange(false);
  }, [!!draft, onDraftChange]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      void load(controller.signal)
        .catch((e) => {
          if (!controller.signal.aborted) setError(errorText(e));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  function edit(source: AuditTemplate | null) {
    if (busy) return;
    historyRequest.current++;
    setVersions(null);
    setError('');
    setNotice('');
    setDraft({
      source,
      code: source?.code || '',
      title: source?.title || '',
      standard: source?.standard || audit?.standard || '',
      note: '',
      questions: source?.checklist.map((item) => ({ key: crypto.randomUUID(), clause: item.clause, question: item.question })) || [
        { key: crypto.randomUUID(), clause: '', question: '' },
      ],
    });
  }

  async function publish() {
    if (!draft || busy || saving.current) return;
    saving.current = true;
    setPublishing(true);
    onBusyChange(true);
    setError('');
    setNotice('');
    try {
      const saved = await api<AuditTemplate>('audit-templates', context.tenant.id, {
        method: 'POST',
        body: JSON.stringify({
          siteId,
          code: draft.code,
          title: draft.title,
          standard: draft.standard,
          changeNote: draft.note,
          expectedVersion: draft.source?.number || 0,
          questions: draft.questions.map(({ clause, question }) => ({ clause, question })),
        }),
      });
      if (alive.current) {
        setDraft(null);
        setSelected(saved);
        setVersions(null);
        setNotice(`${saved.code} · Version ${saved.number} publiée.`);
        await load().catch(() => {
          if (alive.current) setError('Version publiée. Actualisez la bibliothèque pour la retrouver.');
        });
      }
    } catch (e) {
      if (alive.current) setError(errorText(e));
    } finally {
      saving.current = false;
      onBusyChange(false);
      if (alive.current) setPublishing(false);
    }
  }

  async function history(template: AuditTemplate) {
    const generation = ++historyRequest.current;
    setError('');
    setSelected(template);
    setVersions(null);
    try {
      const items = await api<AuditTemplate[]>(`audit-templates/${template.id}/versions`, context.tenant.id);
      if (alive.current && generation === historyRequest.current) setVersions(items);
    } catch (e) {
      if (alive.current && generation === historyRequest.current) setError(errorText(e));
    }
  }

  async function lifecycle(template: AuditTemplate) {
    const retiring = template.lifecycleStatus !== 'retired';
    const reason = window.prompt(retiring ? 'Motif du retrait du modèle :' : 'Motif de la restauration du modèle :')?.trim();
    if (!reason || busy) return;
    setPublishing(true);
    onBusyChange(true);
    setError('');
    setNotice('');
    try {
      const updated = await api<AuditTemplate>(`audit-templates/${template.id}/lifecycle`, context.tenant.id, {
        method: 'PATCH',
        body: JSON.stringify({ expectedRevision: template.controlRevision || 0, operation: retiring ? 'retire' : 'restore', reason }),
      });
      if (alive.current) {
        setSelected((current) => (current?.id === template.id ? updated : current));
        setNotice(`${template.code} ${retiring ? 'retiré' : 'restauré'} ; historique conservé.`);
        await load();
      }
    } catch (e) {
      if (alive.current) setError(errorText(e));
    } finally {
      onBusyChange(false);
      if (alive.current) setPublishing(false);
    }
  }

  async function showLifecycleHistory(template: AuditTemplate) {
    setError('');
    try {
      setLifecycleEvents(await api<AuditTemplateControlEvent[]>(`audit-templates/${template.id}/lifecycle/history`, context.tenant.id));
    } catch (e) {
      setError(errorText(e));
    }
  }

  async function shareWith(template: AuditTemplate, targetSiteId: string) {
    const reason = window.prompt('Motif du partage avec ce site :')?.trim();
    if (!reason || busy) return;
    setPublishing(true);
    onBusyChange(true);
    setError('');
    try {
      await api<AuditTemplateShare>(`audit-templates/${template.id}/shares`, context.tenant.id, {
        method: 'POST',
        body: JSON.stringify({ targetSiteId, reason }),
      });
      setNotice(`${template.code} · V${template.number} partagé avec ${context.sites.find((s) => s.id === targetSiteId)?.name || targetSiteId}.`);
      setShareTargets((current) => ({ ...current, [template.id]: '' }));
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      onBusyChange(false);
      setPublishing(false);
    }
  }

  async function changeShare(share: AuditTemplateShare) {
    const operation = share.status === 'active' ? 'revoke' : 'restore';
    const reason = window.prompt(operation === 'revoke' ? 'Motif du retrait du partage :' : 'Motif de la restauration du partage :')?.trim();
    if (!reason || busy) return;
    setPublishing(true);
    onBusyChange(true);
    setError('');
    try {
      await api<AuditTemplateShare>(`audit-templates/shares/${share.id}`, context.tenant.id, {
        method: 'PATCH',
        body: JSON.stringify({ expectedRevision: share.revision, operation, reason }),
      });
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      onBusyChange(false);
      setPublishing(false);
    }
  }

  function changeQuestion(key: string, patch: Partial<Question>) {
    setDraft((current) => (current ? { ...current, questions: current.questions.map((item) => (item.key === key ? { ...item, ...patch } : item)) } : null));
  }

  return (
    <section className="panel audit-template-panel" aria-label="Bibliothèque des modèles d’audit">
      <div className="audit-template-heading">
        <h2>
          <ClipboardList size={18} aria-hidden="true" /> Modèles de checklist
        </h2>
        <button type="button" className="button button-outline" disabled={busy} onClick={onClose}>
          <X size={15} aria-hidden="true" /> Fermer
        </button>
      </div>

      <div className="audit-template-filters">
        <label className="field-label">
          Site
          <select
            className="field-input"
            value={siteId}
            disabled={busy || !!audit || !!draft}
            onChange={(e) => {
              historyRequest.current++;
              setSiteId(e.target.value);
              setPage(0);
              setSelected(null);
              setVersions(null);
              setResult({ items: [], total: 0 });
            }}
          >
            {context.sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Rechercher
          <input
            className="field-input"
            value={search}
            disabled={busy}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Code ou titre"
          />
        </label>
        <button type="button" className="button button-primary" disabled={busy || !siteId} onClick={() => edit(null)}>
          <Plus size={15} aria-hidden="true" /> Créer un modèle
        </button>
      </div>

      {error && (
        <p className="document-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="report-privacy">
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="attachments-hint">
          Chargement des modèles…
        </p>
      ) : (
        <ul className="audit-template-list">
          {result.items.map((template) => (
            <li key={template.id}>
              <div>
                <b>
                  {template.code} · V{template.number} · {template.title}
                </b>
                <span>
                  {template.standard} · {template.checklist.length} questions ·{' '}
                  <StatusBadge tone={template.lifecycleStatus === 'retired' ? 'neutral' : 'success'} compact label={template.lifecycleStatus === 'retired' ? 'Retiré' : 'Actif'} />
                </span>
                {template.shares?.map((share) => (
                  <small key={share.id}>
                    Partage {share.status === 'active' ? 'actif' : 'retiré'} avec {share.targetSiteName || share.targetSiteId} · {share.reason}{' '}
                    <button type="button" className="button button-outline" disabled={busy} onClick={() => void changeShare(share)}>
                      {share.status === 'active' ? 'Retirer' : 'Restaurer'}
                    </button>
                  </small>
                ))}
                {!template.isShared && context.sites.length > 1 && (
                  <div className="document-commands" style={{ marginTop: 6 }}>
                    <select
                      className="field-input"
                      value={shareTargets[template.id] || ''}
                      disabled={busy}
                      onChange={(e) => setShareTargets((current) => ({ ...current, [template.id]: e.target.value }))}
                    >
                      <option value="">Partager avec un site…</option>
                      {context.sites
                        .filter((site) => site.id !== template.siteId)
                        .map((site) => (
                          <option key={site.id} value={site.id}>
                            {site.name}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      className="button button-outline"
                      disabled={busy || template.lifecycleStatus === 'retired' || !shareTargets[template.id]}
                      onClick={() => void shareWith(template, shareTargets[template.id])}
                    >
                      <Share2 size={13} aria-hidden="true" /> Partager
                    </button>
                  </div>
                )}
              </div>
              <div className="document-commands">
                <button
                  type="button"
                  className="button button-outline"
                  disabled={busy}
                  onClick={() => {
                    historyRequest.current++;
                    setSelected(template);
                    setVersions(null);
                  }}
                >
                  <Eye size={13} aria-hidden="true" /> Consulter
                </button>
                {!template.isShared && (
                  <>
                    <button
                      type="button"
                      className="button button-outline"
                      disabled={busy || template.lifecycleStatus === 'retired'}
                      onClick={() => edit(template)}
                    >
                      <Plus size={13} aria-hidden="true" /> Nouvelle version
                    </button>
                    <button type="button" className="button button-outline" disabled={busy} onClick={() => void lifecycle(template)}>
                      {template.lifecycleStatus === 'retired' ? 'Restaurer' : 'Retirer'}
                    </button>
                  </>
                )}
                {canApply && (
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={busy || !allowApply || template.lifecycleStatus === 'retired'}
                    onClick={() => {
                      const replace = !!audit?.checklist.length;
                      if (window.confirm(replace ? 'Remplacer toutes les questions de cet audit ?' : 'Copier ces questions dans l’audit ?')) {
                        void onApply(template.id, replace);
                      }
                    }}
                  >
                    <Copy size={13} aria-hidden="true" /> Copier dans l’audit
                  </button>
                )}
              </div>
            </li>
          ))}
          {!result.items.length && <li>Aucun modèle publié dans ce périmètre.</li>}
        </ul>
      )}

      <div className="document-commands">
        <button type="button" className="button button-outline" disabled={busy || loading || page === 0} onClick={() => setPage((c) => c - 1)}>
          Précédent
        </button>
        <span className="attachments-hint">
          {result.total} modèles · Page {page + 1}
        </span>
        <button
          type="button"
          className="button button-outline"
          disabled={busy || loading || (page + 1) * 20 >= result.total}
          onClick={() => setPage((c) => c + 1)}
        >
          Suivant
        </button>
      </div>

      {selected && (
        <div className="audit-template-preview">
          <h3>
            {selected.code} · V{selected.number} · {selected.title}{' '}
            <StatusBadge tone={selected.lifecycleStatus === 'retired' ? 'neutral' : 'success'} compact label={selected.lifecycleStatus === 'retired' ? 'Retiré' : 'Actif'} />
          </h3>
          <p>{selected.changeNote}</p>
          <ol>
            {selected.checklist.map((item) => (
              <li key={item.id}>
                <b>{item.clause}</b> · {item.question}
              </li>
            ))}
          </ol>
          <div className="document-commands">
            {!selected.isShared && selected.siteId === siteId && (
              <button type="button" className="button button-outline" onClick={() => setRecordDiscussion(true)}>
                <MessageSquare size={14} aria-hidden="true" /> Discussion
              </button>
            )}
            <button type="button" className="button button-outline" disabled={busy} onClick={() => void history(selected)}>
              <History size={14} aria-hidden="true" /> Versions
            </button>
            <button type="button" className="button button-outline" disabled={busy} onClick={() => void showLifecycleHistory(selected)}>
              Historique cycle de vie
            </button>
          </div>
          {versions && (
            <ul>
              {versions.map((version) => (
                <li key={version.id}>
                  <button type="button" className="button button-outline" disabled={busy} onClick={() => setSelected(version)}>
                    V{version.number} · {new Date(version.createdAt).toLocaleDateString('fr-FR')} · {version.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {lifecycleEvents && (
            <ul>
              {lifecycleEvents.map((event) => (
                <li key={event.id}>
                  {event.operation === 'RETIRE' ? 'Retrait' : 'Restauration'} · {new Date(event.occurredAt).toLocaleString('fr-FR')} · {event.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {recordDiscussion && selected && !selected.isShared && selected.siteId === siteId && (
        <ActionDiscussion
          key={`audit-template-${selected.id}`}
          context={context}
          actionId={selected.id}
          targetType="audit_template"
          title={`${selected.code} · V${selected.number} · ${selected.title}`}
          onClose={() => setRecordDiscussion(false)}
        />
      )}

      <BottomDrawer
        open={Boolean(draft)}
        onClose={() => setDraft(null)}
        title={draft?.source ? `${draft.source.code} · Nouvelle version (après V${draft.source.number})` : 'Nouveau modèle de checklist'}
        subtitle="La publication fige cette version et ne modifie aucun audit existant."
        icon={<ClipboardList size={20} />}
        busy={busy}
      >
        {draft && (
          <form
            className="audit-plan-form"
            onSubmit={(e) => {
              e.preventDefault();
              void publish();
            }}
          >
            <fieldset disabled={busy}>
              <div className="field-pair">
                <label className="field-label">
                  Code
                  <input
                    className="field-input"
                    value={draft.code}
                    required
                    minLength={2}
                    maxLength={40}
                    pattern="[A-Za-z0-9][A-Za-z0-9_-]{1,39}"
                    readOnly={!!draft.source}
                    onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
                  />
                </label>
                <label className="field-label">
                  Référentiel et édition
                  <input className="field-input" required maxLength={200} value={draft.standard} onChange={(e) => setDraft({ ...draft, standard: e.target.value })} />
                </label>
              </div>
              <label className="field-label">
                Titre
                <input className="field-input" required maxLength={300} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </label>
              <label className="field-label">
                Description de cette version
                <textarea required maxLength={2000} rows={2} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
              </label>
              {draft.questions.map((item, index) => (
                <div className="audit-question" key={item.key}>
                  <div className="audit-question-heading">
                    <b>Question {index + 1}</b>
                    <button
                      type="button"
                      className="button button-outline"
                      disabled={draft.questions.length === 1}
                      onClick={() => setDraft({ ...draft, questions: draft.questions.filter((q) => q.key !== item.key) })}
                    >
                      <Trash2 size={13} aria-hidden="true" /> Retirer
                    </button>
                  </div>
                  <label className="field-label">
                    Clause
                    <input className="field-input" required maxLength={100} value={item.clause} onChange={(e) => changeQuestion(item.key, { clause: e.target.value })} />
                  </label>
                  <label className="field-label">
                    Question
                    <textarea required maxLength={500} rows={2} value={item.question} onChange={(e) => changeQuestion(item.key, { question: e.target.value })} />
                  </label>
                </div>
              ))}
              <button
                type="button"
                className="button button-outline"
                disabled={draft.questions.length >= 30}
                onClick={() => setDraft({ ...draft, questions: [...draft.questions, { key: crypto.randomUUID(), clause: '', question: '' }] })}
              >
                <Plus size={14} aria-hidden="true" /> Ajouter une question ({draft.questions.length}/30)
              </button>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setDraft(null)}>
                  Annuler
                </button>
                <button className="button button-primary" type="submit">
                  Publier la version
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </section>
  );
}
