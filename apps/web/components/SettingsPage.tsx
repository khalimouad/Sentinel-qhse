'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileText,
  FlaskConical,
  Globe2,
  Lock,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Webhook,
  Wrench,
} from 'lucide-react';
import type { TenantSummary, WorkspaceContext } from '@sentinelle/contracts';
import { resetDemo } from '../lib/demo.mjs';
import { useLocale } from '../lib/i18n';
import ModuleFieldsSetup from './ModuleFieldsSetup';
import IntegrationsPanel from './IntegrationsPanel';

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

type SettingsTab = 'general' | 'fields' | 'qhse' | 'integrations' | 'appearance' | 'admin';

interface WorkspacePrefs {
  organizationDisplayName: string;
  defaultCurrency: string;
  timezone: string;
  documentPrefix: string;
  highPrioritySlaDays: number;
  riskReviewMonths: number;
  expiryAlertDays: number;
  requireEffectivenessReview: boolean;
  autoAssignSiteLead: boolean;
  standards: {
    iso9001: boolean;
    iso45001: boolean;
    iso14001: boolean;
    iso22000: boolean;
    iso37001: boolean;
    iso26000: boolean;
    iso37000: boolean;
    iso13485: boolean;
    iso22716: boolean;
  };
}

const PREFS_KEY = 'sentinelle-workspace-prefs-v1';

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

const STANDARD_ITEMS = [
  { key: 'iso9001' as const, code: 'ISO 9001', label: 'Qualité & amélioration continue', desc: 'Processus, audits internes, documents et non-conformités.' },
  { key: 'iso45001' as const, code: 'ISO 45001', label: 'Santé & sécurité au travail (SST)', desc: 'DUERP, EPI, permis de travail, visites et santé au travail.' },
  { key: 'iso14001' as const, code: 'ISO 14001', label: 'Management environnemental', desc: 'Aspects & impacts, permis, déchets et situations d’urgence.' },
  { key: 'iso22000' as const, code: 'ISO 22000', label: 'Sécurité alimentaire & HACCP', desc: 'Produits, équipe HACCP, dangers CCP/PRPo, lots et rappels.' },
  { key: 'iso37001' as const, code: 'ISO 37001', label: 'Éthique & anticorruption', desc: 'Évaluation tiers, cadeaux, conflits d’intérêts et cartographie.' },
  { key: 'iso26000' as const, code: 'ISO 26000', label: 'RSE — Responsabilité sociétale', desc: 'Auto-évaluation des 7 questions centrales, indicateurs RSE et rapport PDF.' },
  { key: 'iso37000' as const, code: 'ISO 37000', label: 'Gouvernance & continuité (PCA)', desc: 'Délégations de pouvoirs, comités et plans de continuité d’activité.' },
  { key: 'iso13485' as const, code: 'ISO 13485', label: 'Dispositifs médicaux & ISO 14971', desc: 'Dossiers techniques, risques produit, traçabilité UDI < 2 h et matériovigilance.' },
  { key: 'iso22716' as const, code: 'ISO 22716', label: 'Cosmétiques — BPF & DIP', desc: 'Quarantaine matières premières, dossiers de lot, DIP et cosmétovigilance.' },
];

function defaultPrefs(orgName: string): WorkspacePrefs {
  return {
    organizationDisplayName: orgName,
    defaultCurrency: 'XOF',
    timezone: 'Africa/Abidjan',
    documentPrefix: 'PROC-',
    highPrioritySlaDays: 7,
    riskReviewMonths: 12,
    expiryAlertDays: 30,
    requireEffectivenessReview: true,
    autoAssignSiteLead: true,
    standards: {
      iso9001: true,
      iso45001: true,
      iso14001: true,
      iso22000: true,
      iso37001: true,
      iso26000: true,
      iso37000: true,
      iso13485: true,
      iso22716: true,
    },
  };
}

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
  const [tab, setTab] = useState<SettingsTab>('general');
  const [savedPrefs, setSavedPrefs] = useState<WorkspacePrefs>(() =>
    defaultPrefs(context.tenant.name),
  );
  const [draft, setDraft] = useState<WorkspacePrefs>(() => defaultPrefs(context.tenant.name));
  const [saveNotice, setSaveNotice] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`${PREFS_KEY}:${context.tenant.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WorkspacePrefs>;
        const merged: WorkspacePrefs = {
          ...defaultPrefs(context.tenant.name),
          ...parsed,
          standards: {
            ...defaultPrefs(context.tenant.name).standards,
            ...(parsed.standards || {}),
          },
        };
        setSavedPrefs(merged);
        setDraft(merged);
        return;
      }
    } catch {
      // ignore storage errors
    }
    const base = defaultPrefs(context.tenant.name);
    setSavedPrefs(base);
    setDraft(base);
  }, [context.tenant.id, context.tenant.name]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(savedPrefs);

  const handleSavePrefs = () => {
    try {
      localStorage.setItem(`${PREFS_KEY}:${context.tenant.id}`, JSON.stringify(draft));
      setSavedPrefs(draft);
      setSaveNotice('Préférences enregistrées uniquement dans ce navigateur. Elles ne modifient pas la configuration de l’organisation.');
      window.setTimeout(() => setSaveNotice(''), 3500);
    } catch {
      setSaveNotice('Impossible de sauvegarder dans le navigateur.');
    }
  };

  const handleDiscardPrefs = () => {
    setDraft(savedPrefs);
    setSaveNotice('');
  };

  const initials =
    context.actor.name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '—';

  const { locale, setLocale } = useLocale();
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
          <span className="section-kicker">CONFIGURATION · PARAMÈTRES SYSTÈME</span>
          <h1>Paramètres de l’espace</h1>
          <p>
            Personnalisez cet affichage dans votre navigateur. Les informations de société et les règles QHSE ci-dessous ne modifient pas la configuration de votre organisation.
          </p>
        </div>
        <div className="document-commands">
          {isDirty && (
            <>
              <button type="button" className="button button-primary" onClick={handleSavePrefs}>
                <Save size={15} />
                Enregistrer
              </button>
              <button type="button" className="button button-outline" onClick={handleDiscardPrefs}>
                Ignorer
              </button>
            </>
          )}
          <button
            type="button"
            className="button button-outline"
            onClick={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
            aria-label="Changer la langue de l’interface"
          >
            <Globe2 size={15} aria-hidden="true" />
            <span>Langue : {locale.toUpperCase()}</span>
          </button>
          <span className={`availability-badge availability-${envBadge.kind}`}>
            <span className="availability-dot" aria-hidden="true" />
            {envBadge.label}
          </span>
        </div>
      </header>

      {saveNotice && (
        <p role="status" className="workspace-banner">
          {saveNotice}
        </p>
      )}

      {/* Odoo-style category bar */}
      <nav className="odoo-settings-tabs" role="tablist" aria-label="Sections des paramètres">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'general'}
          className={`odoo-tab-btn ${tab === 'general' ? 'is-active' : ''}`}
          onClick={() => setTab('general')}
        >
          <Building2 size={16} aria-hidden="true" />
          <span>Général & Société</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'fields'}
          className={`odoo-tab-btn ${tab === 'fields' ? 'is-active' : ''}`}
          onClick={() => setTab('fields')}
        >
          <Database size={16} aria-hidden="true" />
          <span>Modules & Champs</span>
          <small className="odoo-tab-count">12</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'qhse'}
          className={`odoo-tab-btn ${tab === 'qhse' ? 'is-active' : ''}`}
          onClick={() => setTab('qhse')}
        >
          <Sliders size={16} aria-hidden="true" />
          <span>Règles QHSE & ISO</span>
          <small className="odoo-tab-count">
            {Object.values(draft.standards).filter(Boolean).length}
          </small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'integrations'}
          className={`odoo-tab-btn ${tab === 'integrations' ? 'is-active' : ''}`}
          onClick={() => setTab('integrations')}
        >
          <Webhook size={16} aria-hidden="true" />
          <span>Intégrations & API</span>
          <small className="odoo-tab-count">6</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'appearance'}
          className={`odoo-tab-btn ${tab === 'appearance' ? 'is-active' : ''}`}
          onClick={() => setTab('appearance')}
        >
          <Palette size={16} aria-hidden="true" />
          <span>Apparence & Accès</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'admin'}
          className={`odoo-tab-btn ${tab === 'admin' ? 'is-active' : ''}`}
          onClick={() => setTab('admin')}
        >
          <Wrench size={16} aria-hidden="true" />
          <span>Administration</span>
        </button>
      </nav>

      {/* TAB: MODULES & CHAMPS (Odoo Many2one / Many2many / One2many) */}
      {tab === 'fields' && <ModuleFieldsSetup tenantId={context.tenant.id} />}

      {/* TAB: INTÉGRATIONS & API (SIRH, ERP, LIMS, IoT, Webhooks) */}
      {tab === 'integrations' && <IntegrationsPanel />}

      {/* TAB 1: GÉNÉRAL & SOCIÉTÉ */}
      {tab === 'general' && (
        <div className="settings-grid">
          <section className="panel settings-card settings-card-wide" aria-labelledby="odoo-company-title">
            <div className="settings-card-header">
              <span className="settings-card-icon">
                <Building2 size={18} />
              </span>
              <div>
                <h2 id="odoo-company-title">Identité & paramètres de l’entreprise</h2>
                <p>Champs préconfigurés utilisés dans vos rapports, exports et formulaires.</p>
              </div>
            </div>

            <div className="odoo-fields-grid">
              <div className="odoo-field-box">
                <label className="field-label">
                  Nom d’affichage de l’organisation
                  <input
                    value={draft.organizationDisplayName}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, organizationDisplayName: e.target.value }))
                    }
                    placeholder="Ex. Atlas Industrie QHSE"
                  />
                </label>
                <small>Affiché dans les en-têtes de rapports et synthèses d’audit.</small>
              </div>

              <div className="odoo-field-box">
                <label className="field-label">
                  Organisation connectée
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
                <small>Périmètre serveur actif ({context.tenant.jurisdictions?.join(' · ') || 'Standard'}).</small>
              </div>

              <div className="odoo-field-box">
                <label className="field-label">
                  Devise par défaut (coûts de non-qualité)
                  <select
                    value={draft.defaultCurrency}
                    onChange={(e) => setDraft((d) => ({ ...d, defaultCurrency: e.target.value }))}
                  >
                    <option value="XOF">XOF — Franc CFA (UEMOA)</option>
                    <option value="XAF">XAF — Franc CFA (CEMAC)</option>
                    <option value="MAD">MAD — Dirham marocain</option>
                    <option value="EUR">EUR — Euro</option>
                    <option value="USD">USD — Dollar américain</option>
                  </select>
                </label>
                <small>Pré-sélectionnée lors de la déclaration d’un incident ou d’une NC.</small>
              </div>

              <div className="odoo-field-box">
                <label className="field-label">
                  Fuseau horaire principal
                  <select
                    value={draft.timezone}
                    onChange={(e) => setDraft((d) => ({ ...d, timezone: e.target.value }))}
                  >
                    <option value="Africa/Abidjan">Africa/Abidjan (GMT+0)</option>
                    <option value="Africa/Casablanca">Africa/Casablanca (GMT+1)</option>
                    <option value="Africa/Douala">Africa/Douala (GMT+1)</option>
                    <option value="Europe/Paris">Europe/Paris (CET/CEST)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </label>
                <small>Utilisé pour horodater les contrôles CCP, visites et exercices.</small>
              </div>
            </div>
          </section>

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
                <span className="settings-profile-org">{draft.organizationDisplayName}</span>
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
                {context.canExportTenant ? 'Export intégral' : 'Export restreint'}
              </span>
              <span className="settings-cap-pill is-neutral">
                <Users size={13} />
                {context.members.length} membre{context.members.length > 1 ? 's' : ''}
              </span>
            </div>

            <dl className="settings-facts">
              <div>
                <dt>Authentification</dt>
                <dd>{AUTH_LABELS[authentication] || authentication || 'Session active'}</dd>
              </div>
            </dl>
          </section>

          <section className="panel settings-card" aria-labelledby="settings-scope-title">
            <div className="settings-card-header">
              <span className="settings-card-icon">
                <Globe2 size={18} />
              </span>
              <div>
                <h2 id="settings-scope-title">Périmètre multi-sites</h2>
                <p>Filtrez immédiatement l’ensemble des registres par site.</p>
              </div>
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
        </div>
      )}

      {/* TAB 2: RÈGLES QHSE & NORMES ISO (Odoo-style toggles + numeric defaults) */}
      {tab === 'qhse' && (
        <div className="settings-grid">
          <section className="panel settings-card settings-card-wide" aria-labelledby="odoo-rules-title">
            <div className="settings-card-header">
              <span className="settings-card-icon">
                <Sliders size={18} />
              </span>
              <div>
                <h2 id="odoo-rules-title">Délais, codification & règles de traitement</h2>
                <p>Valeurs préremplies appliquées à vos nouveaux dossiers et alertes.</p>
              </div>
            </div>

            <div className="odoo-fields-grid">
              <div className="odoo-field-box">
                <label className="field-label">
                  Préfixe de codification documentaire
                  <input
                    value={draft.documentPrefix}
                    maxLength={20}
                    onChange={(e) => setDraft((d) => ({ ...d, documentPrefix: e.target.value }))}
                    placeholder="PROC-"
                  />
                </label>
                <small>Ex. {draft.documentPrefix || 'PROC-'}001 lors de la création d’une procédure.</small>
              </div>

              <div className="odoo-field-box">
                <label className="field-label">
                  Délai cible action haute priorité (jours)
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={draft.highPrioritySlaDays}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, highPrioritySlaDays: Number(e.target.value) || 7 }))
                    }
                  />
                </label>
                <small>Échéance par défaut suggérée pour les actions correctives urgentes.</small>
              </div>

              <div className="odoo-field-box">
                <label className="field-label">
                  Périodicité de revue des risques (mois)
                  <input
                    type="number"
                    min={1}
                    max={36}
                    value={draft.riskReviewMonths}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, riskReviewMonths: Number(e.target.value) || 12 }))
                    }
                  />
                </label>
                <small>Intervalle standard avant rappel de réévaluation DUERP / risques.</small>
              </div>

              <div className="odoo-field-box">
                <label className="field-label">
                  Alerte avant expiration permis & habilitations (jours)
                  <input
                    type="number"
                    min={7}
                    max={180}
                    value={draft.expiryAlertDays}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, expiryAlertDays: Number(e.target.value) || 30 }))
                    }
                  />
                </label>
                <small>Déclenche les badges « À renouveler » dans Environnement et SST.</small>
              </div>
            </div>

            <div className="odoo-toggle-list">
              <label className="odoo-toggle-row">
                <input
                  type="checkbox"
                  checked={draft.requireEffectivenessReview}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, requireEffectivenessReview: e.target.checked }))
                  }
                />
                <span>
                  <strong>Exiger une vérification d’efficacité indépendante</strong>
                  <small>Empêche la clôture d’un incident/NC sans preuve vérifiée par une autre personne.</small>
                </span>
              </label>

              <label className="odoo-toggle-row">
                <input
                  type="checkbox"
                  checked={draft.autoAssignSiteLead}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, autoAssignSiteLead: e.target.checked }))
                  }
                />
                <span>
                  <strong>Pré-sélectionner le responsable du site actif</strong>
                  <small>Préremplit automatiquement le champ Responsable lors de la création d’une fiche.</small>
                </span>
              </label>
            </div>
          </section>

          <section className="panel settings-card settings-card-wide" aria-labelledby="odoo-iso-title">
            <div className="settings-card-header">
              <span className="settings-card-icon">
                <ShieldCheck size={18} />
              </span>
              <div>
                <h2 id="odoo-iso-title">Référentiels ISO activés dans l’organisation</h2>
                <p>Activez ou désactivez les normes suivies sur votre espace de travail.</p>
              </div>
            </div>

            <div className="odoo-toggle-list">
              {STANDARD_ITEMS.map((item) => (
                <label key={item.key} className="odoo-toggle-row">
                  <input
                    type="checkbox"
                    checked={draft.standards[item.key]}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        standards: { ...d.standards, [item.key]: e.target.checked },
                      }))
                    }
                  />
                  <span>
                    <strong>
                      <span className="odoo-iso-badge">{item.code}</span> {item.label}
                    </strong>
                    <small>{item.desc}</small>
                  </span>
                </label>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: APPARENCE & ACCÈS RAPIDES */}
      {tab === 'appearance' && (
        <div className="settings-grid">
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
        </div>
      )}

      {/* TAB 4: ADMINISTRATION, EXPORTS & SESSION */}
      {tab === 'admin' && (
        <div className="settings-grid">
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
      )}
    </div>
  );
}
