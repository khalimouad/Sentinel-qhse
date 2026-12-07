'use client';

import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  FlaskConical,
  Globe2,
  Lock,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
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
  onNavigate?: (page: string) => void;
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

const QUICK_SHORTCUTS = [
  { page: 'Mes actions', label: 'Mes actions', desc: 'Suivre les priorités et échéances', icon: CheckCircle2 },
  { page: 'Incidents & NC', label: 'Incidents & NC', desc: 'Déclarer ou analyser un écart', icon: AlertTriangle },
  { page: 'Documents', label: 'Documents', desc: 'Procédures, versions et lectures', icon: FileText },
  { page: 'Audits', label: 'Audits', desc: 'Missions, checklists et constats', icon: ClipboardCheck },
];

export default function SettingsPage({
  context,
  tenants,
  activeSite,
  authentication,
  demoMode,
  pending,
  darkMode = false,
  onToggleDarkMode,
  onNavigate,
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

  const setTheme = (wantDark: boolean) => {
    if (onToggleDarkMode && wantDark !== darkMode) {
      onToggleDarkMode();
    }
  };

  return (
    <div className="module-page settings-page">
      <header className="module-header">
        <div>
          <span className="section-kicker">ESPACE DE TRAVAIL · PRÉFÉRENCES</span>
          <h1>Paramètres de l’espace</h1>
          <p>
            Apparence, identité active, périmètre multi-sites, raccourcis et administration.
          </p>
        </div>
        <div className="document-commands">
          <span className={`availability-badge availability-${envBadge.kind}`}>
            <span className="availability-dot" aria-hidden="true" />
            {envBadge.label}
          </span>
        </div>
      </header>

      <div className="settings-grid">
        {/* 1. Profil & habilitations */}
        <section className="panel settings-card" aria-labelledby="settings-profile-title">
          <div className="settings-card-header">
            <span className="settings-card-icon">
              <UserCheck size={18} />
            </span>
            <div>
              <h2 id="settings-profile-title">Profil & habilitations</h2>
              <p>Identité active et droits vérifiés côté serveur.</p>
            </div>
          </div>

          <div className="settings-profile-banner">
            <div className="profile-avatar profile-avatar-lg">{initials}</div>
            <div className="settings-profile-meta">
              <strong>{context.actor.name}</strong>
              <span className="settings-profile-org">{context.tenant.name}</span>
              <span className="record-status">{roleLabel}</span>
            </div>
          </div>

          <div className="settings-cap-pills" aria-label="Capacités du compte">
            <span className={`settings-cap-pill ${context.canWrite ? 'is-ok' : ''}`}>
              {context.canWrite ? <Check size={13} /> : <Lock size={13} />}
              {context.canWrite ? 'Écriture & validation' : 'Lecture seule'}
            </span>
            <span className={`settings-cap-pill ${context.canExportTenant ? 'is-ok' : ''}`}>
              {context.canExportTenant ? <Download size={13} /> : <Lock size={13} />}
              {context.canExportTenant ? 'Export intégral autorisé' : 'Export restreint'}
            </span>
            <span className="settings-cap-pill is-neutral">
              <Users size={13} />
              {context.members.length} membre{context.members.length > 1 ? 's' : ''}
            </span>
            <span className="settings-cap-pill is-neutral">
              <Globe2 size={13} />
              {context.sites.length} site{context.sites.length > 1 ? 's' : ''}
            </span>
          </div>

          <dl className="settings-facts">
            <div>
              <dt>Authentification</dt>
              <dd>{AUTH_LABELS[authentication] || authentication || 'Session active'}</dd>
            </div>
            <div>
              <dt>Juridictions</dt>
              <dd>
                {context.tenant.jurisdictions?.length
                  ? context.tenant.jurisdictions.join(' · ')
                  : 'Standard'}
              </dd>
            </div>
          </dl>
        </section>

        {/* 2. Apparence & confort */}
        <section className="panel settings-card" aria-labelledby="settings-theme-title">
          <div className="settings-card-header">
            <span className="settings-card-icon">
              <Palette size={18} />
            </span>
            <div>
              <h2 id="settings-theme-title">Apparence & confort visuel</h2>
              <p>Choisissez le thème adapté à votre environnement de travail.</p>
            </div>
          </div>

          <div className="settings-theme-grid" role="radiogroup" aria-label="Thème de l’interface">
            <button
              type="button"
              role="radio"
              aria-checked={!darkMode}
              className={`settings-theme-card ${!darkMode ? 'is-selected' : ''}`}
              onClick={() => setTheme(false)}
            >
              <div className="settings-theme-preview preview-light" aria-hidden="true">
                <span className="preview-bar" />
                <span className="preview-card" />
                <span className="preview-card short" />
              </div>
              <div className="settings-theme-label">
                <Sun size={15} />
                <span>Mode clair</span>
                {!darkMode && <Check size={14} className="settings-theme-check" />}
              </div>
              <small>Contraste élevé pour le bureau et l’extérieur</small>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={darkMode}
              className={`settings-theme-card ${darkMode ? 'is-selected' : ''}`}
              onClick={() => setTheme(true)}
            >
              <div className="settings-theme-preview preview-dark" aria-hidden="true">
                <span className="preview-bar" />
                <span className="preview-card" />
                <span className="preview-card short" />
              </div>
              <div className="settings-theme-label">
                <Moon size={15} />
                <span>Mode sombre</span>
                {darkMode && <Check size={14} className="settings-theme-check" />}
              </div>
              <small>Confort oculaire en environnement peu éclairé</small>
            </button>
          </div>
        </section>

        {/* 3. Organisation & périmètre site */}
        <section className="panel settings-card" aria-labelledby="settings-scope-title">
          <div className="settings-card-header">
            <span className="settings-card-icon">
              <Building2 size={18} />
            </span>
            <div>
              <h2 id="settings-scope-title">Organisation & périmètre site</h2>
              <p>Changez d’organisation ou filtrez tous les registres sur un site précis.</p>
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
          </div>

          <div className="settings-site-list" aria-label="Sites autorisés">
            <button
              type="button"
              className={`settings-site-pill ${activeSite === 'Tous les sites' ? 'is-active' : ''}`}
              onClick={() => onSelectSite('Tous les sites')}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Tous les sites</span>
              <small>{context.sites.length}</small>
              {activeSite === 'Tous les sites' && <Check size={14} aria-hidden="true" />}
            </button>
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

        {/* 4. Raccourcis rapides */}
        {onNavigate && (
          <section className="panel settings-card" aria-labelledby="settings-shortcuts-title">
            <div className="settings-card-header">
              <span className="settings-card-icon">
                <Sparkles size={18} />
              </span>
              <div>
                <h2 id="settings-shortcuts-title">Accès rapides</h2>
                <p>Revenez directement aux registres les plus utilisés.</p>
              </div>
            </div>

            <div className="settings-shortcuts-grid">
              {QUICK_SHORTCUTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.page}
                    type="button"
                    className="settings-shortcut-card"
                    onClick={() => onNavigate(item.page)}
                  >
                    <span className="settings-shortcut-icon">
                      <Icon size={16} />
                    </span>
                    <span className="settings-shortcut-copy">
                      <strong>{item.label}</strong>
                      <small>{item.desc}</small>
                    </span>
                    <ArrowUpRight size={15} className="settings-shortcut-arrow" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 5. Administration, exports & session */}
        <section className="panel settings-card settings-card-wide" aria-labelledby="settings-tools-title">
          <div className="settings-card-header">
            <span className="settings-card-icon">
              <Wrench size={18} />
            </span>
            <div>
              <h2 id="settings-tools-title">Administration, exports & session</h2>
              <p>
                {demoMode
                  ? 'Mode démonstration actif : toutes vos actions restent enregistrées localement dans votre navigateur.'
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
