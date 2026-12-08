'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, CheckCircle2, History, Paperclip, Plus, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type {
  AuditorQualification,
  AuditorQualificationList,
  AuditorQualificationVerificationEvent,
  QualityAudit,
  WorkspaceContext,
} from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import AttachmentsPanel from './AttachmentsPanel';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge, statusTone } from './ui/StatusBadge';

const statuses: Record<string, string> = { valid: 'Valide', future: 'À venir', expired: 'Expirée', revoked: 'Révoquée' };
const verificationLabels: Record<string, string> = { verified: 'Vérifiée', inconclusive: 'À confirmer', rejected: 'Non vérifiée' };
const verificationMethods = {
  issuer_contact: 'Contact de l’émetteur',
  accreditation_registry: 'Registre d’accréditation',
  document_review: 'Examen du justificatif',
  other: 'Autre source',
};

export default function AuditorQualificationsPanel({
  context,
  siteName,
  audit,
  disabled,
  onClose,
  onBusyChange,
  onDraftChange,
  onChanged,
}: {
  context: WorkspaceContext;
  siteName: string;
  audit?: QualityAudit;
  disabled: boolean;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  onDraftChange: (dirty: boolean) => void;
  onChanged: () => Promise<void>;
}) {
  const [siteId, setSiteId] = useState(audit?.siteId || context.sites.find((site) => site.name === siteName)?.id || context.sites[0]?.id || '');
  const [standard, setStandard] = useState(audit?.standard || '');
  const [person, setPerson] = useState(audit?.leadId || '');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<AuditorQualificationList>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verifying, setVerifying] = useState<AuditorQualification | null>(null);
  const [verificationHistoryId, setVerificationHistoryId] = useState('');
  const [verificationHistory, setVerificationHistory] = useState<AuditorQualificationVerificationEvent[]>([]);
  const [attachmentId, setAttachmentId] = useState('');
  const alive = useRef(true);
  const pending = useRef(false);
  const generation = useRef(0);
  const busy = disabled || saving;
  const name = (id: string) => context.members.find((p) => p.id === id)?.name || id;
  const candidates = (context.documentReviewers[siteId] || []).filter((p) => p.id !== context.actor.id);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!siteId) return;
      const request = ++generation.current;
      const params = new URLSearchParams({ siteId, standard, limit: '20', offset: String(page * 20) });
      if (person) params.set('userId', person);
      const result = await api<AuditorQualificationList>(`auditor-qualifications?${params}`, context.tenant.id, { signal });
      if (alive.current && !signal?.aborted && request === generation.current) {
        setData(result);
        if (page > 0 && page * 20 >= result.total) setPage(Math.max(0, Math.ceil(result.total / 20) - 1));
      }
    },
    [siteId, standard, person, page, context.tenant.id],
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      generation.current++;
    };
  }, []);

  useEffect(() => {
    onDraftChange(editing);
    return () => onDraftChange(false);
  }, [editing, onDraftChange]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      void load(controller.signal)
        .catch((e) => {
          if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Chargement impossible.');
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

  async function mutate(path: string, input: unknown) {
    if (pending.current || busy) return;
    pending.current = true;
    setSaving(true);
    onBusyChange(true);
    setError('');
    setNotice('');
    try {
      await api<AuditorQualification>(path, context.tenant.id, { method: 'POST', body: JSON.stringify(input) });
      if (alive.current) {
        setEditing(false);
        setVerifying(null);
        setNotice('Enregistrement effectué.');
        await Promise.all([load(), onChanged()]).catch(() => {
          if (alive.current) setError('Enregistrement effectué. Actualisez le registre.');
        });
      }
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      pending.current = false;
      onBusyChange(false);
      if (alive.current) setSaving(false);
    }
  }

  async function showVerificationHistory(qualification: AuditorQualification) {
    try {
      const events = await api<AuditorQualificationVerificationEvent[]>(
        `auditor-qualifications/${qualification.id}/verifications`,
        context.tenant.id,
      );
      setVerificationHistory(events);
      setVerificationHistoryId(qualification.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Historique de vérification indisponible.');
    }
  }

  async function verify(event: React.FormEvent<HTMLFormElement>, qualification: AuditorQualification) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    await mutate(`auditor-qualifications/${qualification.id}/verifications`, values);
  }

  async function revoke(qualification: AuditorQualification) {
    const reason = window.prompt('Motif de révocation (conservé dans le registre) :')?.trim();
    if (!reason) return;
    await mutate(`auditor-qualifications/${qualification.id}/revocations`, { reason });
  }

  return (
    <section className="panel audit-template-panel" aria-label="Registre de qualification des auditeurs">
      <div className="audit-template-heading">
        <h2>
          <Award size={18} aria-hidden="true" /> Qualification des auditeurs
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
            disabled={busy || editing || !!audit}
            value={siteId}
            onChange={(e) => {
              setSiteId(e.target.value);
              setPerson('');
              setPage(0);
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
          Auditeur
          <select
            className="field-input"
            disabled={busy || editing}
            value={person}
            onChange={(e) => {
              setPerson(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Tous</option>
            {context.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Référentiel
          <input
            className="field-input"
            maxLength={200}
            disabled={busy || editing || !!audit}
            value={standard}
            onChange={(e) => {
              setStandard(e.target.value);
              setPage(0);
            }}
            placeholder="Tous les référentiels"
          />
        </label>
        <button
          className="button button-primary"
          type="button"
          disabled={busy || editing || !siteId}
          onClick={() => {
            setEditing(true);
            setNotice('');
            setError('');
          }}
        >
          <Plus size={15} aria-hidden="true" /> Enregistrer une qualification
        </button>
      </div>

      {error && (
        <p className="document-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="report-privacy" role="status">
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="attachments-hint">
          Chargement du registre…
        </p>
      ) : (
        <ul className="auditor-qualification-list">
          {data.items.map((qualification) => (
            <li key={qualification.id}>
              <div className="audit-template-heading">
                <h3>
                  {name(qualification.userId)} · {qualification.standard}
                </h3>
                <StatusBadge tone={statusTone(qualification.status)} label={statuses[qualification.status] || qualification.status} />
              </div>
              <div className="fact-grid">
                <div><dt>Validité</dt><dd>{qualification.validFrom} → {qualification.validUntil}</dd></div>
                <div>
                  <dt>Vérification indépendante</dt>
                  <dd>
                    <StatusBadge
                      tone={statusTone(qualification.verificationStatus || 'pending')}
                      compact
                      label={qualification.verificationStatus ? verificationLabels[qualification.verificationStatus] : 'Non vérifiée'}
                    />
                  </dd>
                </div>
                <div><dt>Justificatif</dt><dd>{qualification.evidenceReference}</dd></div>
                <div><dt>Évaluateur</dt><dd>{name(qualification.assessedBy)}</dd></div>
              </div>
              <div className="document-commands">
                <button
                  className="button button-outline"
                  type="button"
                  disabled={busy}
                  onClick={() => setAttachmentId((v) => (v === qualification.id ? '' : qualification.id))}
                >
                  <Paperclip size={13} aria-hidden="true" /> Justificatifs
                </button>
                <button className="button button-outline" type="button" disabled={busy} onClick={() => void showVerificationHistory(qualification)}>
                  <History size={13} aria-hidden="true" /> Historique
                </button>
                {qualification.status !== 'revoked' &&
                  qualification.userId !== context.actor.id &&
                  qualification.assessedBy !== context.actor.id && (
                    <button className="button button-primary" type="button" disabled={busy} onClick={() => setVerifying(qualification)}>
                      <CheckCircle2 size={13} aria-hidden="true" /> Vérifier
                    </button>
                  )}
                {!qualification.revokedAt && (
                  <button className="button button-outline" type="button" disabled={busy || editing} onClick={() => void revoke(qualification)}>
                    <ShieldAlert size={13} aria-hidden="true" /> Révoquer
                  </button>
                )}
              </div>
              {attachmentId === qualification.id && (
                <AttachmentsPanel
                  tenantId={context.tenant.id}
                  parentType="auditor_qualification"
                  parentId={qualification.id}
                  disabled={busy || qualification.verificationStatus === 'verified' || qualification.status === 'revoked'}
                  onBusyChange={setSaving}
                  onChanged={async () => {
                    await load();
                  }}
                />
              )}
              {verificationHistoryId === qualification.id && (
                <ul>
                  {verificationHistory.map((event) => (
                    <li key={event.id}>
                      {verificationLabels[event.result]} · {verificationMethods[event.method as keyof typeof verificationMethods]} · {event.verifierName} ·{' '}
                      {new Date(event.checkedAt).toLocaleString('fr-FR')} — {event.note}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
          {!data.items.length && <li>Aucune qualification dans ce périmètre.</li>}
        </ul>
      )}

      <div className="document-commands">
        <button type="button" className="button button-outline" disabled={busy || loading || page === 0} onClick={() => setPage((v) => v - 1)}>
          Précédent
        </button>
        <span className="attachments-hint">
          {data.total} évaluations · Page {page + 1}
        </span>
        <button type="button" className="button button-outline" disabled={busy || loading || (page + 1) * 20 >= data.total} onClick={() => setPage((v) => v + 1)}>
          Suivant
        </button>
        <button
          type="button"
          className="button button-outline"
          disabled={busy}
          onClick={() => void Promise.all([load(), onChanged()]).catch((e) => setError(e instanceof Error ? e.message : 'Actualisation impossible.'))}
        >
          <RefreshCw size={13} aria-hidden="true" /> Actualiser
        </button>
      </div>

      <BottomDrawer
        open={editing}
        onClose={() => setEditing(false)}
        title="Enregistrer une qualification d’auditeur"
        subtitle={`Évaluateur : ${context.actor.name}`}
        icon={<Award size={20} />}
        busy={busy}
      >
        <form
          className="audit-plan-form"
          onSubmit={(event) => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(event.currentTarget).entries());
            void mutate('auditor-qualifications', { ...values, siteId });
          }}
        >
          <fieldset disabled={busy}>
            <label className="field-label">
              Auditeur évalué
              <select className="field-input" name="userId" required defaultValue={candidates.some((c) => c.id === person) ? person : ''}>
                <option value="" disabled>Choisir une autre personne</option>
                {candidates.map((candidate) => (
                  <option value={candidate.id} key={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Référentiel et édition
              <input className="field-input" name="standard" required maxLength={200} defaultValue={audit?.standard || standard} />
            </label>
            <div className="field-pair">
              <label className="field-label">
                Valide à partir du
                <input className="field-input" name="validFrom" type="date" required />
              </label>
              <label className="field-label">
                Valide jusqu’au (inclus)
                <input className="field-input" name="validUntil" type="date" required />
              </label>
            </div>
            <label className="field-label">
              Référence du justificatif
              <input className="field-input" name="evidenceReference" required maxLength={500} placeholder="Certificat, dossier de formation…" />
            </label>
            <label className="field-label">
              Conclusion de l’évaluation
              <textarea name="assessment" required rows={3} maxLength={4000} />
            </label>
            {!candidates.length && <p className="document-error">Aucun autre responsable habilité pour ce site.</p>}
            <div className="bottom-drawer-actions">
              <button className="button button-outline" type="button" onClick={() => setEditing(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={!candidates.length} type="submit">
                Enregistrer l’évaluation
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(verifying)}
        onClose={() => setVerifying(null)}
        title={verifying ? `Vérification indépendante · ${name(verifying.userId)}` : ''}
        subtitle={verifying?.standard}
        icon={<CheckCircle2 size={20} />}
        busy={busy}
      >
        {verifying && (
          <form className="audit-plan-form" onSubmit={(e) => void verify(e, verifying)}>
            <fieldset disabled={busy}>
              <div className="field-pair">
                <label className="field-label">
                  Méthode
                  <select name="method" defaultValue="document_review">
                    {Object.entries(verificationMethods).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Résultat
                  <select name="result" defaultValue="inconclusive">
                    <option value="verified">Vérifiée</option>
                    <option value="inconclusive">À confirmer</option>
                    <option value="rejected">Non vérifiée</option>
                  </select>
                </label>
              </div>
              <label className="field-label">
                Source contrôlée
                <input name="sourceReference" required maxLength={1000} placeholder="Émetteur, registre, référence consultée" />
              </label>
              <label className="field-label">
                Constat
                <textarea name="note" required minLength={1} maxLength={3000} rows={3} />
              </label>
              <div className="bottom-drawer-actions">
                <button type="button" className="button button-outline" onClick={() => setVerifying(null)}>
                  Annuler
                </button>
                <button className="button button-primary" disabled={busy}>
                  Enregistrer le contrôle
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </BottomDrawer>
    </section>
  );
}
