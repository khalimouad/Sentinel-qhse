'use client';
import { useState } from 'react';
import { Plus, UserMinus, UserPlus, Users } from 'lucide-react';
import type { QualityAuditDetail, WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge } from './ui/StatusBadge';

const roles = {
  co_auditor: 'Co-auditeur',
  technical_expert: 'Expert technique',
  observer: 'Observateur',
  translator: 'Traducteur',
};

export default function AuditTeamPanel({
  context,
  detail,
  disabled,
  onChanged,
}: {
  context: WorkspaceContext;
  detail: QualityAuditDetail;
  disabled: boolean;
  onChanged: (value: QualityAuditDetail) => void;
}) {
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<keyof typeof roles>('co_auditor');
  const [openAdd, setOpenAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const { audit, teamMembers } = detail;
  const tenant = context.tenant.id;
  const eligible = (context.documentReviewers[audit.siteId] || []).filter(
    (m) => m.id !== audit.leadId && m.id !== audit.auditeeId && !teamMembers.some((t) => t.userId === m.id),
  );

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const reason =
      audit.status === 'in_progress' ? window.prompt('Motif documenté du remplacement du membre d’équipe :')?.trim() : undefined;
    if (audit.status === 'in_progress' && !reason) return;
    setBusy(true);
    setError('');
    try {
      const value = await api<QualityAuditDetail>(`audits/${audit.id}/team`, tenant, {
        method: 'POST',
        body: JSON.stringify({
          userId,
          role: audit.status === 'in_progress' ? 'co_auditor' : role,
          ...(reason ? { reason } : {}),
        }),
      });
      onChanged(value);
      setUserId('');
      setOpenAdd(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ajout impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function change(memberId: string, version: number, currentRole: keyof typeof roles, status: 'active' | 'inactive') {
    const reason = window
      .prompt(
        status === 'active'
          ? 'Motif de réactivation :'
          : audit.status === 'in_progress'
            ? 'Motif de suspension pendant la mission :'
            : 'Motif du retrait de l’équipe :',
      )
      ?.trim();
    if (!reason) return;
    setBusy(true);
    setError('');
    try {
      const value = await api<QualityAuditDetail>(`audits/${audit.id}/team/${memberId}`, tenant, {
        method: 'PATCH',
        body: JSON.stringify({
          expectedVersion: version,
          role: currentRole,
          status: status === 'active' ? 'inactive' : 'active',
          reason,
        }),
      });
      onChanged(value);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Modification impossible.');
    } finally {
      setBusy(false);
    }
  }

  const editable = ['planned', 'in_progress'].includes(audit.status);

  return (
    <section className="audit-template-provenance">
      <div className="section-title-row">
        <h3>
          <Users size={16} aria-hidden="true" /> Équipe d’audit ({teamMembers.length})
        </h3>
        {editable && (
          <button
            type="button"
            className="button button-primary"
            disabled={disabled || busy || !eligible.length}
            onClick={() => setOpenAdd(true)}
          >
            <Plus size={14} aria-hidden="true" /> Ajouter un membre
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}

      {teamMembers.length ? (
        <ul>
          {teamMembers.map((m) => (
            <li key={m.id} className="platform-site-row">
              <span>
                <strong>{context.members.find((x) => x.id === m.userId)?.name || m.name}</strong> · {roles[m.role]}{' '}
                <StatusBadge tone={m.status === 'active' ? 'success' : 'neutral'} compact label={m.status === 'active' ? 'Actif' : 'Retiré'} />
                {m.role === 'co_auditor' && m.status === 'active' && (
                  <>
                    {' '}
                    <StatusBadge
                      tone={m.qualificationReady ? 'success' : 'warning'}
                      compact
                      label={m.qualificationReady ? 'Qualification valide' : 'Qualification manquante'}
                    />
                  </>
                )}
              </span>
              {audit.status === 'planned' && (
                <button
                  type="button"
                  className="button button-outline"
                  disabled={disabled || busy}
                  onClick={() => void change(m.id, m.version, m.role, m.status)}
                >
                  <UserMinus size={13} aria-hidden="true" /> {m.status === 'active' ? 'Retirer' : 'Réactiver'}
                </button>
              )}
              {audit.status === 'in_progress' && m.status === 'active' && (
                <button
                  type="button"
                  className="button button-outline"
                  disabled={disabled || busy}
                  onClick={() => void change(m.id, m.version, m.role, m.status)}
                >
                  Suspendre avec motif
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="attachments-hint">Aucun membre d’équipe ajouté.</p>
      )}

      <BottomDrawer
        open={openAdd}
        onClose={() => setOpenAdd(false)}
        title="Ajouter un membre à l’équipe d’audit"
        subtitle={
          audit.status === 'in_progress'
            ? 'En cours de mission, seul un co-auditeur qualifié peut être ajouté.'
            : 'Le responsable d’audit et la personne auditée figurent séparément.'
        }
        icon={<UserPlus size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void add(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Membre habilité
              <select value={userId} required onChange={(e) => setUserId(e.target.value)}>
                <option value="">Choisir</option>
                {eligible.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            {audit.status === 'planned' ? (
              <label className="field-label">
                Rôle
                <select value={role} onChange={(e) => setRole(e.target.value as keyof typeof roles)}>
                  {Object.entries(roles).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="attachments-hint">Rôle attribué : co-auditeur qualifié.</p>
            )}
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenAdd(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={disabled || busy || !eligible.length}>
                Ajouter à l’équipe
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </section>
  );
}
