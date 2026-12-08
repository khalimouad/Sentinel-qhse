'use client';
import { useCallback, useEffect, useState } from 'react';
import { Copy, Link2, Plus, ShieldAlert } from 'lucide-react';
import type { WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge } from './ui/StatusBadge';

type LinkItem = {
  id: string;
  siteId: string;
  investigatorId: string;
  investigatorName: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
};
type IssuedLink = { id: string; token: string; expiresAt: string };

export default function ConfidentialIntakeLinks({ context, siteId }: { context: WorkspaceContext; siteId: string }) {
  const [items, setItems] = useState<LinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState('');
  const [openCreate, setOpenCreate] = useState(false);
  const [revokeId, setRevokeId] = useState('');
  const reviewers = context.documentReviewers[siteId] || [];
  const eligibleReviewers = reviewers.filter((m) => m.id !== context.actor.id);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const result = await api<{ items: LinkItem[] }>(
          `ethics/confidential-alerts/intake-links?siteId=${encodeURIComponent(siteId)}`,
          context.tenant.id,
          { signal },
        );
        if (!signal?.aborted) setItems(result.items);
      } catch (e) {
        if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Chargement des liens impossible.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [siteId, context.tenant.id],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setError('');
    setIssued('');
    try {
      const result = await api<IssuedLink>('ethics/confidential-alerts/intake-links', context.tenant.id, {
        method: 'POST',
        body: JSON.stringify({ siteId, investigatorId: f.get('investigatorId'), expiresInDays: Number(f.get('expiresInDays')) }),
      });
      setIssued(`${window.location.origin}/ethics/confidential#${result.token}`);
      form.reset();
      setOpenCreate(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Création du lien impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function revoke(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api(`ethics/confidential-alerts/intake-links/${revokeId}/revoke`, context.tenant.id, {
        method: 'POST',
        body: JSON.stringify({ reason: f.get('reason') }),
      });
      setRevokeId('');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Révocation impossible.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="panel">
      <summary>
        <Link2 size={15} aria-hidden="true" /> Canal anonyme pour le personnel et les tiers
      </summary>
      <div className="section-title-row" style={{ marginTop: 10 }}>
        <p className="attachments-hint" style={{ margin: 0 }}>
          Lien public sans compte (jusqu’à 30 dépôts/jour), dirigé vers un enquêteur habilité du site.
        </p>
        <button
          type="button"
          className="button button-primary"
          disabled={busy || !eligibleReviewers.length}
          onClick={() => setOpenCreate(true)}
        >
          <Plus size={14} aria-hidden="true" /> Créer un lien
        </button>
      </div>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}
      {issued && (
        <div className="document-decision-note">
          <b>Lien créé — copiez-le maintenant</b>
          <p>Le secret complet ne sera plus affiché après fermeture.</p>
          <input aria-label="Lien de signalement anonyme" readOnly value={issued} />
          <div className="document-commands" style={{ marginTop: 8 }}>
            <button type="button" className="button button-primary" onClick={() => void navigator.clipboard.writeText(issued)}>
              <Copy size={13} aria-hidden="true" /> Copier le lien
            </button>
            <button type="button" className="button button-outline" onClick={() => setIssued('')}>
              Masquer
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p role="status">Chargement des liens…</p>
      ) : items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.id} className="platform-site-row">
              <span>
                <b>{item.investigatorName}</b> · expire le {new Date(item.expiresAt).toLocaleDateString('fr-FR')}{' '}
                <StatusBadge tone={item.revokedAt ? 'danger' : 'success'} compact label={item.revokedAt ? 'Révoqué' : 'Actif'} />
                {item.revokeReason && <small> · {item.revokeReason}</small>}
              </span>
              {!item.revokedAt && new Date(item.expiresAt) > new Date() && (
                <button className="button button-outline" type="button" disabled={busy} onClick={() => setRevokeId(item.id)}>
                  <ShieldAlert size={13} aria-hidden="true" /> Révoquer
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="attachments-hint">Aucun lien configuré pour ce site.</p>
      )}

      <BottomDrawer
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Créer un lien de signalement anonyme"
        icon={<Link2 size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void create(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Enquêteur affecté
              <select name="investigatorId" required defaultValue="">
                <option value="" disabled>Choisir</option>
                {eligibleReviewers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Expiration
              <select name="expiresInDays" defaultValue="30">
                <option value="7">7 jours</option>
                <option value="30">30 jours</option>
                <option value="90">90 jours</option>
              </select>
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenCreate(false)}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy || !eligibleReviewers.length}>
                Générer le lien
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>

      <BottomDrawer
        open={Boolean(revokeId)}
        onClose={() => setRevokeId('')}
        title="Révoquer le lien anonyme"
        icon={<ShieldAlert size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={(e) => void revoke(e)}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Motif obligatoire
              <textarea name="reason" required minLength={1} maxLength={4000} rows={3} />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setRevokeId('')}>
                Annuler
              </button>
              <button className="button button-primary" disabled={busy}>
                Confirmer la révocation
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </details>
  );
}
