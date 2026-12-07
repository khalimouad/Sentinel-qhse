'use client';

import {
  Building2,
  Check,
  Download,
  FlaskConical,
  Globe2,
  LogOut,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type { TenantSummary, WorkspaceContext } from '@sentinelle/contracts';
import { resetDemo } from '../lib/demo.mjs';

interface Props {
  context: WorkspaceContext;
  tenants: TenantSummary[];
  activeSite: string;
  authentication: string;
  demoMode: boolean;
  pending: boolean;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  onSelectSite: (siteName: string) => void;
  onSwitchTenant: (tenantId: string) => void;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrateur',
  manager: 'Responsable QHSE',
  reader: 'Lecteur',
};

const AUTH_LABELS: Record<string, string> = {
  oidc: 'Connexion SSO / OIDC vérifiée',
  development: 'Mode développement local',
  demo: 'Bac à sable démonstration (navigateur)',
};

export default function SettingsPage({
  context,
  tenants,
  activeSite,
  authentication,
  demoMode,
  pending,
  darkMode = false,
  onToggleDarkMode,
  onSelectSite,
  onSwitchTenant,
}: Props) {
  const initials =
    context.actor.name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '—';

  const roleLabel = ROLE_LABELS[context.tenant.role] || context.tenant.role;
  const envBadge = demoMode
    ? { kind: 'demo', label: 'Mode démo' }
    : authentication === 'development'
      ? { kind: 'demo', label: 'Développement' }
      : { kind: 'live', label: 'Espace connecté' };

  return (
    <div className="module-page settings-page">
      <header className="module-header">
        <div>
          <h1>Paramètres de l’espace</h1>
          <p>
            Profil utilisateur, périmètre d’organisation, sites autorisés, thème et outils d’administration.
          </p>
        </div>
        <div className="document-commands">
          {onToggleDarkMode && (
            <button
              type="button"
              className="button button-outline"
              onClick={onToggleDarkMode}
            >
              {darkMode ? <Sun size={15} /> : <Moon size={15} />}
              {darkMode ? 'Mode clair' : 'Mode sombre'}
            </button>
          )}
          <span className={`availability-badge availability-${envBadge.kind}`}>
            <span className="availability-dot" aria-hidden="true" />
            {envBadge.label}
          </span>
        </div>
      </header>

      <div className="settings-grid">
        <section className="panel settings-card" aria-labelledby="settings-profile-title">
          <div className="settings-card-header">
            <span className="settings-card-icon">
              <UserCheck size={18} />
            </span>
            <div>
              <h2 id="settings-profile-title">Profil & habilitations</h2>
              <p>Identité active et droits sur l’organisation sélectionnée.</p>
            </div>
          </div>

          <div className="settings-profile-banner">
            <div className="profile-avatar profile-avatar-lg">{initials}</div>
            <div>
              <strong>{context.actor.name}</strong>
              <span className="record-status">{roleLabel}</span>
            </div>
          </div>

          <dl className="settings-facts">
            <div>
              <dt>Écriture & validation</dt>
              <dd>{context.canWrite ? 'Autorisée' : 'Lecture seule'}</dd>
            </div>
            <div>
              <dt>Export intégral</dt>
              <dd>{context.canExportTenant ? 'Autorisé' : 'Non habilité'}</dd>
            </div>
            <div>
              <dt>Authentification</dt>
              <dd>{AUTH_LABELS[authentication] || authentication || 'Session active'}</dd>
            </div>
            <div>
              <dt>Membres de l’organisation</dt>
              <dd>{context.members.length} compte(s)</dd>
            </div>
          </dl>
        </section>

        <section className="panel settings-card" aria-labelledby="settings-scope-title">
          <div className="settings-card-header">
            <span className="settings-card-icon">
              <Building2 size={18} />
            </span>
            <div>
              <h2 id="settings-scope-title">Organisation & périmètre site</h2>
              <p>Changez d’organisation ou filtrez l’ensemble des registres par site.</p>
            </div>
          </div>

          <div className="settings-form-stack">
            <label className="field-label">
              Organisation active
              <select
                value={context.tenant.id}
                disabled={pending || tenants.length <= 1}
                onChange={(event) => onSwitchTenant(event.target.value)}
              >
                {(tenants.length ? tenants : [context.tenant]).map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name} ({ROLE_LABELS[tenant.role] || tenant.role})
                  </option>
                ))}
              </select>
            </label>

            <label className="field-label">
              Site affiché dans l’espace
              <select
                value={activeSite}
                onChange={(event) => onSelectSite(event.target.value)}
              >
                <option value="Tous les sites">
                  Tous les sites ({context.sites.length})
                </option>
                {context.sites.map((site) => (
                  <option key={site.id} value={site.name}>
                    {site.name} ({site.countryCode})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="settings-site-list" aria-label="Sites autorisés">
            {context.sites.map((site) => {
              const isSelected = activeSite === site.name;
              return (
                <button
                  key={site.id}
                  type="button"
                  className={`settings-site-pill ${isSelected ? 'is-active' : ''}`}
                  onClick={() => onSelectSite(isSelected ? 'Tous les sites' : site.name)}
                >
                  <Globe2 size={14} aria-hidden="true" />
                  <span>{site.name}</span>
                  <small>{site.countryCode}</small>
                  {isSelected && <Check size={14} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </section>

        <section className="panel settings-card settings-card-wide" aria-labelledby="settings-tools-title">
          <div className="settings-card-header">
            <span className="settings-card-icon">
              <Wrench size={18} />
            </span>
            <div>
              <h2 id="settings-tools-title">Administration, exports & session</h2>
              <p>
                {demoMode
                  ? 'Les données de démonstration restent stockées localement dans votre navigateur.'
                  : 'Accès aux outils d’administration plateforme et à l’export de votre organisation.'}
              </p>
            </div>
          </div>

          <div className="settings-actions-row">
            <a
              className="button button-outline"
              href={demoMode ? '/demo/admin' : '/admin'}
            >
              <ShieldCheck size={16} />
              {demoMode ? 'Administration fictive' : 'Administration plateforme'}
            </a>

            {!demoMode && context.canExportTenant && (
              <a
                className="button button-outline"
                href={`/api/v1/exports/tenant?tenant=${encodeURIComponent(context.tenant.id)}`}
              >
                <Download size={16} />
                Export intégral de l’organisation
              </a>
            )}

            {demoMode && (
              <button
                type="button"
                className="button button-outline"
                onClick={() => {
                  if (
                    window.confirm(
                      'Effacer vos modifications de démonstration et restaurer les exemples initiaux ?',
                    )
                  ) {
                    resetDemo();
                  }
                }}
              >
                <RotateCcw size={16} />
                Réinitialiser la démonstration
              </button>
            )}

            {demoMode ? (
              <a className="button button-danger-outline" href="/">
                <FlaskConical size={16} />
                Quitter la démonstration
              </a>
            ) : (
              <form action="/auth/logout" method="post">
                <button type="submit" className="button button-danger-outline">
                  <LogOut size={16} />
                  Se déconnecter
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
