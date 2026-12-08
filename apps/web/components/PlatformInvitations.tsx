'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mail, Plus, Send, UserCheck, XCircle } from 'lucide-react';
import BottomDrawer from './ui/BottomDrawer';
import { StatusBadge, statusTone } from './ui/StatusBadge';
import { api } from '../lib/use-workspace';
import type { PlatformSite } from '../lib/platform-types';

type Invitation = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  createdAt: string;
  providerSubject: string | null;
  linked: boolean;
};
type List = { items: Invitation[]; total: number };

const statusLabels: Record<string, string> = {
  pending: 'En attente — aucun e-mail envoyé',
  sending: 'Envoi en cours — résultat non confirmé',
  uncertain: 'Résultat incertain — vérification nécessaire',
  sent: 'Invitation acceptée par le fournisseur',
  identity_verified: 'Identité vérifiée — livraison de l’e-mail non confirmée',
  cancelled: 'Annulée',
};

export default function PlatformInvitations({ companyId, sites }: { companyId: string; sites: PlatformSite[] }) {
  const [list, setList] = useState<List>({ items: [], total: 0 });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [allSites, setAllSites] = useState(true);
  const attempt = useRef<{ key: string; body: string } | null>(null);
  const request = useRef(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const data = await api<List>(`platform/companies/${companyId}/invitations?limit=25&offset=${page * 25}`, undefined, {
        signal,
      });
      if (!signal?.aborted) {
        setList(data);
        if (page > 0 && page * 25 >= data.total) setPage(Math.max(0, Math.ceil(data.total / 25) - 1));
      }
    },
    [companyId, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void load(controller.signal)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Chargement impossible.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [load]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    request.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    const form = event.currentTarget;
    try {
      const fields = new FormData(form);
      const payload = {
        name: String(fields.get('name') || '').trim(),
        email: String(fields.get('email') || '').trim(),
        role: String(fields.get('role') || ''),
        allSites,
        siteIds: allSites ? [] : fields.getAll('siteIds').map(String).sort(),
        note: String(fields.get('note') || '').trim(),
      };
      const body = JSON.stringify(payload);
      if (!attempt.current || attempt.current.body !== body) attempt.current = { key: crypto.randomUUID(), body };
      await api(`platform/companies/${companyId}/invitations`, undefined, {
        method: 'POST',
        body: JSON.stringify({ ...payload, idempotencyKey: attempt.current.key }),
      });
      attempt.current = null;
      form.reset();
      setAllSites(true);
      setOpenDrawer(false);
      setNotice('Demande enregistrée. Aucun e-mail n’a encore été envoyé.');
      setPage(0);
      if (page === 0) await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  async function cancel(item: Invitation) {
    if (request.current) return;
    const note = window.prompt('Motif d’annulation de la demande :')?.trim();
    if (!note) return;
    request.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(`platform/companies/${companyId}/invitations/${item.id}/cancel`, undefined, {
        method: 'POST',
        body: JSON.stringify({ note }),
      });
      setNotice('Demande annulée.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Annulation impossible.');
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  async function send(item: Invitation) {
    if (request.current || !window.confirm(`Envoyer une invitation à ${item.email} ?`)) return;
    request.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<{ status: string }>(`platform/companies/${companyId}/invitations/${item.id}/send`, undefined, {
        method: 'POST',
        body: '{}',
      });
      setNotice(
        result.status === 'linked'
          ? 'Invitation acceptée et accès rattaché.'
          : result.status === 'uncertain'
            ? 'Résultat incertain : vérifiez l’identité avant toute reprise.'
            : 'Invitation acceptée ; le rattachement nécessite une vérification.',
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Envoi non confirmé.');
      await load().catch(() => {});
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  async function reconcile(item: Invitation) {
    if (request.current) return;
    const subject = item.providerSubject || window.prompt('Identifiant UUID du compte dans Supabase, obtenu après vérification :')?.trim();
    if (!subject) return;
    const note = window.prompt('Motif de la vérification et source de cet identifiant :')?.trim();
    if (!note) return;
    request.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api<{ status: string }>(`platform/companies/${companyId}/invitations/${item.id}/reconcile`, undefined, {
        method: 'POST',
        body: JSON.stringify({ subject, note }),
      });
      setNotice(
        result.status === 'linked'
          ? 'Accès rattaché après vérification.'
          : 'Identité vérifiée ; le rattachement nécessite une intervention.',
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Vérification impossible.');
      await load().catch(() => {});
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="platform-account-list" aria-label="Demandes d’invitation">
      <div className="section-title-row">
        <h3>
          <Mail size={16} aria-hidden="true" /> Demandes d’invitation ({list.total})
        </h3>
        <button type="button" className="button button-primary" disabled={busy} onClick={() => setOpenDrawer(true)}>
          <Plus size={14} aria-hidden="true" /> Nouvelle invitation
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p className="document-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Chargement des demandes…</p>
      ) : list.items.length ? (
        list.items.map((item) => (
          <div className="document-decision-note" key={item.id}>
            <b>
              {item.name} · {item.email}
            </b>
            <p>
              <StatusBadge tone={statusTone(item.status)} compact label={statusLabels[item.status] || item.status} /> ·{' '}
              <StatusBadge tone="neutral" compact label={item.role} />
              {item.linked && (
                <>
                  {' '}
                  <StatusBadge tone="success" compact label="Accès rattaché" />
                </>
              )}
            </p>
            <small>{new Date(item.createdAt).toLocaleString('fr-FR')}</small>
            <div className="document-commands" style={{ marginTop: 8 }}>
              {item.status === 'pending' && (
                <>
                  <button type="button" className="button button-primary" disabled={busy} onClick={() => void send(item)}>
                    <Send size={13} aria-hidden="true" /> Envoyer
                  </button>
                  <button type="button" className="button button-outline" disabled={busy} onClick={() => void cancel(item)}>
                    <XCircle size={13} aria-hidden="true" /> Annuler
                  </button>
                </>
              )}
              {!item.linked && ['sending', 'uncertain', 'sent', 'identity_verified'].includes(item.status) && (
                <button type="button" className="button button-outline" disabled={busy} onClick={() => void reconcile(item)}>
                  <UserCheck size={13} aria-hidden="true" /> Vérifier et rattacher
                </button>
              )}
            </div>
          </div>
        ))
      ) : (
        <p>Aucune demande enregistrée.</p>
      )}
      <div className="document-commands">
        <button type="button" className="button button-outline" disabled={busy || loading || page === 0} onClick={() => setPage((v) => v - 1)}>
          Précédent
        </button>
        <span>
          Page {page + 1} · {list.total} demandes
        </span>
        <button
          type="button"
          className="button button-outline"
          disabled={busy || loading || (page + 1) * 25 >= list.total}
          onClick={() => setPage((v) => v + 1)}
        >
          Suivant
        </button>
      </div>

      <BottomDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Nouvelle demande d’invitation"
        subtitle="Enregistrez les accès souhaités avant l’envoi de l’e-mail."
        icon={<Mail size={20} />}
        busy={busy}
      >
        <form className="audit-plan-form" onSubmit={submit}>
          <fieldset disabled={busy}>
            <label className="field-label">
              Nom
              <input className="field-input" name="name" required maxLength={200} />
            </label>
            <label className="field-label">
              Adresse e-mail
              <input className="field-input" name="email" type="email" required maxLength={254} />
            </label>
            <label className="field-label">
              Rôle
              <select className="field-input" name="role" defaultValue="reader">
                <option value="reader">Lecteur</option>
                <option value="manager">Responsable</option>
                <option value="admin">Administrateur d’entreprise</option>
              </select>
            </label>
            <label className="field-label">
              <span>
                <input type="checkbox" checked={allSites} onChange={(event) => setAllSites(event.target.checked)} /> Tous les
                sites actuels et futurs
              </span>
            </label>
            {!allSites && (
              <fieldset>
                <legend>Sites autorisés</legend>
                {sites.map((site) => (
                  <label key={site.id} style={{ display: 'block' }}>
                    <input type="checkbox" name="siteIds" value={site.id} /> {site.name}
                  </label>
                ))}
              </fieldset>
            )}
            <label className="field-label">
              Motif
              <textarea name="note" required maxLength={2000} rows={3} />
            </label>
            <div className="bottom-drawer-actions">
              <button type="button" className="button button-outline" onClick={() => setOpenDrawer(false)}>
                Annuler
              </button>
              <button className="button button-primary" type="submit">
                Enregistrer la demande
              </button>
            </div>
          </fieldset>
        </form>
      </BottomDrawer>
    </section>
  );
}
