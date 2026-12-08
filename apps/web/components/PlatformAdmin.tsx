'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  Edit3,
  FlaskConical,
  KeyRound,
  LockKeyhole,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import RecordWorkspace from './ui/RecordWorkspace';
import BottomDrawer from './ui/BottomDrawer';
import { BulletList } from './ui/ReadableGuide';
import { StatusBadge } from './ui/StatusBadge';
import { api, ApiError } from '../lib/use-workspace';
import { demoPath } from '../lib/demo.mjs';
import PlatformCompanyLists from './PlatformCompanyLists';
import PlatformInvitations from './PlatformInvitations';
import type { PlatformAccount as Account, PlatformSite } from '../lib/platform-types';

type Company = { id: string; name: string; region: string; jurisdictions: string[] };
type Detail = Company & { revision: number; sites: PlatformSite[]; accountCount: number; eventCount: number };
type FormKind = 'company' | 'site' | 'account' | 'access' | 'company-edit' | 'site-edit';

const failure = (e: unknown) => (e instanceof Error ? e.message : 'L’opération a échoué.');

export default function PlatformAdmin() {
  const [allowed, setAllowed] = useState(false);
  const [issuer, setIssuer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<{ items: Company[]; total: number }>({ items: [], total: 0 });
  const [detail, setDetail] = useState<Detail | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [form, setForm] = useState<FormKind | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [demo, setDemo] = useState(false);
  const [accessState, setAccessState] = useState<'checking' | 'allowed' | 'login' | 'forbidden' | 'unavailable'>('checking');
  const [accessRetry, setAccessRetry] = useState(0);
  const [listsReload, setListsReload] = useState(0);
  const [selectedSite, setSelectedSite] = useState<PlatformSite | null>(null);
  const alive = useRef(true);
  const pending = useRef(false);
  const generation = useRef(0);

  useEffect(() => setDemo(demoPath()), []);

  useEffect(() => {
    alive.current = true;
    const c = new AbortController();
    setLoading(true);
    setAllowed(false);
    setError('');
    setAccessState('checking');
    void api<{ issuer: string }>('platform/context', undefined, { signal: c.signal })
      .then((value) => {
        if (!c.signal.aborted) {
          setIssuer(value.issuer);
          setAllowed(true);
          setAccessState('allowed');
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) {
          setError(failure(e));
          setAccessState(
            e instanceof ApiError && e.status === 401
              ? 'login'
              : e instanceof ApiError && e.status === 403
                ? 'forbidden'
                : 'unavailable',
          );
        }
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => {
      alive.current = false;
      generation.current++;
      c.abort();
    };
  }, [accessRetry]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const value = await api<{ items: Company[]; total: number }>(
        `platform/companies?search=${encodeURIComponent(search)}&limit=25&offset=${page * 25}`,
        undefined,
        { signal },
      );
      if (alive.current && !signal?.aborted) {
        setList(value);
        if (page > 0 && page * 25 >= value.total) setPage(Math.max(0, Math.ceil(value.total / 25) - 1));
      }
    },
    [search, page],
  );

  useEffect(() => {
    if (!allowed) return;
    const c = new AbortController();
    const timer = setTimeout(() => {
      void load(c.signal).catch((e) => {
        if (!c.signal.aborted) {
          setList({ items: [], total: 0 });
          setError(failure(e));
        }
      });
    }, 200);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [load, allowed]);

  async function open(id: string) {
    if (pending.current || (form && !window.confirm('Abandonner la saisie non enregistrée ?'))) return;
    const request = ++generation.current;
    setDetail(null);
    setForm(null);
    setError('');
    try {
      const saved = await api<Detail>(`platform/companies/${id}`);
      if (alive.current && generation.current === request) setDetail(saved);
    } catch (e) {
      if (alive.current && generation.current === request) setError(failure(e));
    }
  }

  async function save(input: Record<string, unknown>) {
    if (pending.current || !form) return;
    pending.current = true;
    setBusy(true);
    setError('');
    const request = ++generation.current;
    try {
      const suffix =
        form === 'company-edit'
          ? 'metadata'
          : form === 'site-edit'
            ? `sites/${selectedSite!.id}/metadata`
            : form === 'site'
              ? 'sites'
              : form === 'account'
                ? 'accounts'
                : 'access';
      const path = form === 'company' ? 'platform/companies' : `platform/companies/${detail!.id}/${suffix}`;
      const result = await api<{ id: string }>(path, undefined, { method: 'POST', body: JSON.stringify(input) });
      if (alive.current && request === generation.current) {
        setForm(null);
        setAccount(null);
        setListsReload((value) => value + 1);
        const saved = await api<Detail>(`platform/companies/${form === 'company' ? result.id : detail!.id}`);
        if (alive.current && request === generation.current) setDetail(saved);
        await load();
      }
    } catch (e) {
      if (alive.current && request === generation.current) setError(failure(e));
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  }

  const begin = (kind: FormKind, target: Account | null = null, site: PlatformSite | null = null) => {
    setForm(kind);
    setAccount(target);
    setSelectedSite(site);
    setError('');
  };

  const drawerTitle =
    form === 'company-edit'
      ? `Modifier l’entreprise — ${detail?.name}`
      : form === 'site-edit'
        ? `Modifier le site — ${selectedSite?.name}`
        : form === 'company'
          ? 'Nouvelle entreprise'
          : form === 'site'
            ? `Nouveau site — ${detail?.name}`
            : form === 'account'
              ? `Rattacher un compte — ${detail?.name}`
              : `Accès de ${account?.name} — ${detail?.name}`;

  return (
    <main className="module-page documents-page platform-admin">
      <header className="module-header">
        <div>
          <div className="eyebrow">
            ADMINISTRATION DE LA PLATEFORME {demo ? '· MODE DÉMO' : ''}
          </div>
          <h1>Entreprises, sites et comptes</h1>
          <p>Console centralisée pour gérer les organisations, les sites et les habilitations.</p>
        </div>
        <div className="document-commands">
          {allowed && (
            <button type="button" className="button button-primary" disabled={busy} onClick={() => begin('company')}>
              <Plus size={16} aria-hidden="true" /> Créer une entreprise
            </button>
          )}
          <a className="button button-outline" href={demo ? '/demo' : '/'}>
            <ShieldCheck size={15} aria-hidden="true" /> Espace QHSE
          </a>
          {demo ? (
            <a className="button button-outline" href="/">
              <LogOut size={15} aria-hidden="true" /> Quitter la démo
            </a>
          ) : (
            <form method="post" action="/auth/logout">
              <button type="submit" className="button button-outline">
                <LogOut size={15} aria-hidden="true" /> Déconnexion
              </button>
            </form>
          )}
        </div>
      </header>

      {error && (
        <p role="alert" className="document-error">
          {error}
        </p>
      )}
      {loading && <p role="status">Vérification de l’accès…</p>}

      {!loading && !allowed && (
        <section className="panel">
          <h2>
            {accessState === 'unavailable'
              ? 'Service d’administration indisponible'
              : accessState === 'login'
                ? 'Connexion administrateur requise'
                : 'Accès non autorisé'}
          </h2>
          <BulletList
            compact
            items={[
              {
                icon: <LockKeyhole size={15} />,
                text:
                  accessState === 'unavailable'
                    ? 'Le serveur d’administration n’est pas joignable pour vérifier vos droits.'
                    : accessState === 'login'
                      ? 'Connectez-vous avec votre compte administrateur de plateforme.'
                      : 'Espace réservé aux administrateurs plateforme (distinct du rôle administrateur d’entreprise).',
              },
              {
                icon: <FlaskConical size={15} />,
                text: 'Vous pouvez explorer immédiatement la console complète dans le bac à sable Démo Administration.',
              },
            ]}
          />
          <div className="document-commands" style={{ marginTop: 14 }}>
            <a className="button button-primary" href="/auth/password?returnTo=admin">
              <KeyRound size={15} aria-hidden="true" /> Connexion Admin
            </a>
            <a className="button button-outline" href="/demo/admin">
              <FlaskConical size={15} aria-hidden="true" /> Ouvrir la Démo Administration
            </a>
            <button type="button" className="button button-outline" onClick={() => setAccessRetry((value) => value + 1)}>
              <RefreshCw size={14} aria-hidden="true" /> Réessayer
            </button>
          </div>
        </section>
      )}

      {allowed && (
        <>
          <BulletList
            compact
            items={[
              {
                icon: <LockKeyhole size={15} />,
                title: 'Identité externe',
                text: 'Les comptes sont rattachés à votre fournisseur de connexion ; aucun mot de passe n’est stocké ici.',
              },
              {
                icon: <ShieldCheck size={15} />,
                title: 'Cloisonnement',
                text: 'Administrer une entreprise ne donne aucun accès à ses dossiers QHSE opérationnels.',
              },
            ]}
          />

          <RecordWorkspace recordId={detail?.id}>
            <section className="panel documents-list">
              <label className="field-label">
                Rechercher une entreprise
                <input
                  className="field-input"
                  value={search}
                  disabled={busy}
                  placeholder="Nom, région ou pays…"
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                />
              </label>
              {list.items.map((item) => (
                <button
                  type="button"
                  data-record-id={item.id}
                  key={item.id}
                  className={`document-list-item ${detail?.id === item.id ? 'selected' : ''}`}
                  disabled={busy}
                  onClick={() => void open(item.id)}
                >
                  <b>
                    <Building2 size={14} aria-hidden="true" /> {item.name}
                  </b>
                  <span>
                    {item.region} · {item.jurisdictions.join(', ')}
                  </span>
                </button>
              ))}
              <p className="attachments-hint">
                {list.total} entreprise(s) · Page {page + 1}
              </p>
              <div className="document-commands">
                <button type="button" className="button button-outline" disabled={busy || page === 0} onClick={() => setPage((p) => p - 1)}>
                  Précédent
                </button>
                <button
                  type="button"
                  className="button button-outline"
                  disabled={busy || (page + 1) * 25 >= list.total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Suivant
                </button>
              </div>
            </section>

            <section className="panel document-detail">
              {detail ? (
                <>
                  <div className="module-header">
                    <div>
                      <h2>{detail.name}</h2>
                      <p>
                        {detail.region} · {detail.jurisdictions.join(', ')} ·{' '}
                        <StatusBadge tone="info" compact label={`Révision ${detail.revision}`} />
                      </p>
                    </div>
                    <div className="document-commands">
                      <button type="button" className="button button-outline" disabled={busy} onClick={() => void open(detail.id)}>
                        <RefreshCw size={14} aria-hidden="true" /> Actualiser
                      </button>
                      <button type="button" className="button button-outline" disabled={busy} onClick={() => begin('company-edit')}>
                        <Edit3 size={14} aria-hidden="true" /> Modifier
                      </button>
                    </div>
                  </div>

                  <div className="section-title-row">
                    <h3>
                      <MapPin size={16} aria-hidden="true" /> Sites ({detail.sites.length})
                    </h3>
                    <button type="button" className="button button-outline" disabled={busy} onClick={() => begin('site')}>
                      <Plus size={14} aria-hidden="true" /> Ajouter un site
                    </button>
                  </div>

                  {detail.sites.map((site) => (
                    <div key={site.id} className="platform-site-row">
                      <span>
                        <strong>{site.name}</strong> · <StatusBadge tone="neutral" compact label={site.countryCode} />
                      </span>
                      <button type="button" className="button button-outline" disabled={busy} onClick={() => begin('site-edit', null, site)}>
                        <Edit3 size={13} aria-hidden="true" /> Modifier
                      </button>
                    </div>
                  ))}

                  {!demo && <PlatformInvitations key={`invitations.${detail.id}`} companyId={detail.id} sites={detail.sites} />}

                  <PlatformCompanyLists
                    key={detail.id}
                    companyId={detail.id}
                    sites={detail.sites}
                    reload={listsReload}
                    busy={busy}
                    onEdit={(user) => begin('access', user)}
                    onAdd={() => begin('account')}
                  />
                </>
              ) : (
                <p>Sélectionnez une entreprise dans la liste ou cliquez sur « Créer une entreprise ».</p>
              )}
            </section>
          </RecordWorkspace>

          <BottomDrawer
            open={Boolean(form)}
            onClose={() => setForm(null)}
            title={drawerTitle}
            kicker="ADMINISTRATION PLATEFORME"
            icon={form === 'account' || form === 'access' ? <UserPlus size={20} /> : form === 'site' || form === 'site-edit' ? <MapPin size={20} /> : <Building2 size={20} />}
            busy={busy}
          >
            {form && (
              <ProvisionForm
                key={`${form}.${detail?.id}.${detail?.revision}.${account?.id}.${account?.revision}.${selectedSite?.id}.${selectedSite?.revision}`}
                kind={form}
                detail={detail}
                site={selectedSite}
                account={account}
                issuer={issuer}
                busy={busy}
                onSave={save}
                onCancel={() => setForm(null)}
              />
            )}
          </BottomDrawer>
        </>
      )}
    </main>
  );
}

function ProvisionForm({
  kind,
  detail,
  site,
  account,
  issuer,
  busy,
  onSave,
  onCancel,
}: {
  kind: FormKind;
  detail: Detail | null;
  site: PlatformSite | null;
  account: Account | null;
  issuer: string;
  busy: boolean;
  onSave: (input: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  const [allSites, setAllSites] = useState(account?.allSites ?? true);
  const [selectedSiteIds, setSelectedSiteIds] = useState<string[]>(account?.siteIds || []);
  const [sitePage, setSitePage] = useState(0);
  const availableSites = detail?.sites || [];
  const sitePageCount = Math.max(1, Math.ceil(availableSites.length / 25));
  const visibleSites = availableSites.slice(sitePage * 25, (sitePage + 1) * 25);
  const companyForm = kind === 'company' || kind === 'company-edit';
  const siteForm = kind === 'site' || kind === 'site-edit';

  return (
    <form
      className="audit-plan-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const input: Record<string, unknown> = Object.fromEntries(data.entries());
        if (companyForm) {
          input.jurisdictions = String(input.jurisdictions || '')
            .split(',')
            .map((x) => x.trim().toUpperCase())
            .filter(Boolean);
        }
        if (kind === 'account' || kind === 'access') {
          input.allSites = allSites;
          input.siteIds = allSites ? [] : selectedSiteIds;
          if (kind === 'access') {
            input.userId = account!.id;
            input.revision = account!.revision;
            input.enabled = data.get('enabled') === 'on';
          }
        }
        if (kind === 'company-edit') input.revision = detail!.revision;
        if (kind === 'site-edit') input.revision = site!.revision;
        void onSave(input);
      }}
    >
      <fieldset disabled={busy}>
        {kind !== 'access' && (
          <label className="field-label">
            Nom
            <input
              name="name"
              className="field-input"
              required
              maxLength={200}
              defaultValue={kind === 'company-edit' ? detail?.name : kind === 'site-edit' ? site?.name : ''}
            />
          </label>
        )}
        {companyForm && (
          <>
            <label className="field-label">
              Région de référence
              <input
                name="region"
                className="field-input"
                defaultValue={kind === 'company-edit' ? detail?.region : ''}
                required
                maxLength={100}
                placeholder="Europe, Afrique de l’Ouest…"
              />
            </label>
            <label className="field-label">
              Juridictions (codes séparés par des virgules)
              <input
                name="jurisdictions"
                className="field-input"
                defaultValue={kind === 'company-edit' ? detail?.jurisdictions.join(', ') : ''}
                placeholder="FR, CI, MA"
              />
            </label>
          </>
        )}
        {siteForm && (
          <label className="field-label">
            Code pays (ISO 2 lettres)
            <input
              name="countryCode"
              className="field-input"
              defaultValue={kind === 'site-edit' ? site?.countryCode : ''}
              required
              pattern="[A-Z]{2}"
              maxLength={2}
              placeholder="FR"
            />
          </label>
        )}
        {(kind === 'account' || kind === 'access') && (
          <>
            <p className="attachments-hint">Fournisseur : {issuer}</p>
            {kind === 'account' && (
              <label className="field-label">
                Identifiant immuable (subject)
                <input name="subject" className="field-input" required maxLength={500} placeholder="ex. uuid-utilisateur" />
              </label>
            )}
            <label className="field-label">
              Rôle
              <select name="role" className="field-input" defaultValue={account?.role || 'reader'}>
                <option value="reader">Lecteur</option>
                <option value="manager">Responsable</option>
                <option value="admin">Administrateur de l’entreprise</option>
              </select>
            </label>
            <label className="field-label">
              <span>
                <input type="checkbox" checked={allSites} onChange={(e) => setAllSites(e.target.checked)} /> Tous les sites
                actuels et futurs de cette entreprise
              </span>
            </label>
            {!allSites && (
              <fieldset>
                <legend>Sites autorisés · {availableSites.length} site(s)</legend>
                {visibleSites.map((s) => (
                  <label key={s.id} style={{ display: 'block' }}>
                    <input
                      type="checkbox"
                      checked={selectedSiteIds.includes(s.id)}
                      disabled={!selectedSiteIds.includes(s.id) && selectedSiteIds.length >= 500}
                      onChange={(event) =>
                        setSelectedSiteIds((current) =>
                          event.target.checked ? [...current, s.id] : current.filter((id) => id !== s.id),
                        )
                      }
                    />{' '}
                    {s.name}
                  </label>
                ))}
                <div className="document-commands">
                  <button type="button" className="button button-outline" disabled={sitePage === 0} onClick={() => setSitePage((v) => v - 1)}>
                    Précédent
                  </button>
                  <span>
                    {sitePage + 1} / {sitePageCount} · {selectedSiteIds.length} sélectionné(s)
                  </span>
                  <button
                    type="button"
                    className="button button-outline"
                    disabled={(sitePage + 1) * 25 >= availableSites.length}
                    onClick={() => setSitePage((v) => v + 1)}
                  >
                    Suivant
                  </button>
                </div>
              </fieldset>
            )}
            {kind === 'access' && (
              <label className="field-label">
                <span>
                  <input name="enabled" type="checkbox" defaultChecked={account?.enabled} /> Accès actif à cette entreprise
                </span>
              </label>
            )}
          </>
        )}
        <label className="field-label">
          Motif de l’opération
          <textarea name="note" required maxLength={2000} rows={3} placeholder="Ex. Ouverture du site ou mise à jour du rôle" />
        </label>
        <div className="bottom-drawer-actions">
          <button type="button" className="button button-outline" onClick={onCancel}>
            Annuler
          </button>
          <button type="submit" className="button button-primary">
            Enregistrer
          </button>
        </div>
      </fieldset>
    </form>
  );
}
