'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpenCheck,
  Bot,
  Building2,
  CalendarCheck2,
  Check,
  CheckCheck,
  ChevronDown,
  CircleAlert,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileText,
  FlaskConical,
  Globe2,
  HeartHandshake,
  Home,
  Landmark,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  Menu,
  Moon,
  Plus,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../lib/use-workspace';
import {
  DEFAULT_PAGE,
  findHubForPage,
  getPageAvailability,
  getRestrictedNote,
  getVisibleHubs,
  hashToPage,
  pageToHash,
} from '../lib/navigation';
import { getModuleMeta } from '../lib/plain-french';
import DocumentsPage from './DocumentsPage';
import ReportsPage from './ReportsPage';
import AuditsPage from './AuditsPage';
import ActionDiscussion from './ActionDiscussion';
import NotificationCenter from './NotificationCenter';
import RisksPage from './RisksPage';
import OverviewPage from './OverviewPage';
import ObligationsPage from './ObligationsPage';
import HlsDiagnosticsPage from './HlsDiagnosticsPage';
import CompetenciesPage from './CompetenciesPage';
import EquipmentPage from './EquipmentPage';
import SatisfactionPage from './SatisfactionPage';
import ActionsPage from './ActionsPage';
import EthicsPage from './EthicsPage';
import ProcessesPage from './ProcessesPage';
import ContextAnalysisPage from './ContextAnalysisPage';
import EnvironmentalPermitsPage from './EnvironmentalPermitsPage';
import SafetyMetricsPage from './SafetyMetricsPage';
import SafetyWorkPermitsPage from './SafetyWorkPermitsPage';
import SafetyVisitorsPage from './SafetyVisitorsPage';
import SafetyPpePage from './SafetyPpePage';
import SafetySdsPage from './SafetySdsPage';
import LoginPortal from './LoginPortal';
import SafetyExercisesPage from './SafetyExercisesPage';
import SafetyParticipationPage from './SafetyParticipationPage';
import SafetyContractorsPage from './SafetyContractorsPage';
import SafetyHealthPage from './SafetyHealthPage';
import FoodSafetyProductsPage from './FoodSafetyProductsPage';
import ManagementReviewPage from './ManagementReviewPage';
import ComplianceAiAgentPage from './ComplianceAiAgentPage';
import RseIso26000Page from './RseIso26000Page';
import GovernancePage from './GovernancePage';
import MedicalDevicesPage from './MedicalDevicesPage';
import CosmeticsGmpPage from './CosmeticsGmpPage';
import SettingsPage from './SettingsPage';
import GlobalSearch from './GlobalSearch';
import OfflineSyncBar from './ui/OfflineSyncBar';
import GuidedForm, { WizardPage } from './ui/GuidedForm';
import ChoiceCards from './ui/ChoiceCards';

const ICON_MAP = {
  dashboard: LayoutDashboard,
  actions: ListChecks,
  incidents: CircleAlert,
  audits: ClipboardCheck,
  documents: FileText,
  compliance: BookOpenCheck,
  aiCompliance: Bot,
  managementReview: CalendarCheck2,
  processes: Activity,
  context: Users,
  hls: ClipboardCheck,
  satisfaction: Users,
  equipment: SlidersHorizontal,
  competencies: BookOpenCheck,
  risks: Shield,
  safetyMetrics: Activity,
  safetyRisks: ShieldAlert,
  safetyHealth: ShieldCheck,
  contractors: Users,
  ppe: ShieldCheck,
  sds: FileCheck2,
  participation: Users,
  exercises: Activity,
  visitors: Users,
  permits: ShieldAlert,
  environment: Globe2,
  foodSafety: ShieldCheck,
  rse: HeartHandshake,
  governance: Landmark,
  medicalDevices: Stethoscope,
  cosmetics: FlaskConical,
  ethics: LockKeyhole,
  ethicsMap: ShieldAlert,
  settings: Settings2,
};

const ROLE_LABELS = {
  admin: 'Administrateur',
  manager: 'Responsable QHSE',
  reader: 'Lecteur',
};

function Brand() {
  return (
    <div className="sidebar-brand" aria-label="Sentinel QHSE">
      <div className="sidebar-brand-mark">
        <ShieldCheck size={18} strokeWidth={2.1} />
      </div>
      <div className="sidebar-brand-copy">
        <b>Sentinel QHSE</b>
        <small>Pilotage intégré</small>
      </div>
    </div>
  );
}

export default function App() {
  const workspace = useWorkspace();
  const context = workspace.context;
  const visibleHubs = useMemo(
    () => getVisibleHubs(Boolean(context?.canWrite)),
    [context?.canWrite],
  );
  const actorInitials =
    context?.actor.name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '—';

  const [page, setPage] = useState(DEFAULT_PAGE);
  const [expandedHubs, setExpandedHubs] = useState({
    today: true,
    quality: true,
    risks: true,
    safety: false,
    environment: false,
    ethics: false,
  });
  const [reportToOpen, setReportToOpen] = useState(undefined);
  const [openReportForm, setOpenReportForm] = useState(false);
  const [riskToOpen, setRiskToOpen] = useState(undefined);
  const [obligationToOpen, setObligationToOpen] = useState(undefined);
  const [documentToOpen, setDocumentToOpen] = useState(undefined);
  const [auditToOpen, setAuditToOpen] = useState(undefined);
  const [auditDiagnosticSeed, setAuditDiagnosticSeed] = useState(null);
  const [hlsSourceToOpen, setHlsSourceToOpen] = useState(null);
  const [permitToOpen, setPermitToOpen] = useState(undefined);
  const [foodSafetyProductToOpen, setFoodSafetyProductToOpen] = useState(undefined);
  const [foodSafetyHazardToOpen, setFoodSafetyHazardToOpen] = useState(undefined);
  const [foodSafetyPlanToOpen, setFoodSafetyPlanToOpen] = useState(undefined);
  const [foodSafetyLabResultToOpen, setFoodSafetyLabResultToOpen] = useState(undefined);
  const [foodSafetyPrerequisiteRecordToOpen, setFoodSafetyPrerequisiteRecordToOpen] =
    useState(undefined);
  const [processToOpen, setProcessToOpen] = useState(undefined);
  const [activeSite, setActiveSite] = useState('Tous les sites');
  const [siteOpen, setSiteOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const [showAction, setShowAction] = useState(false);
  const [actionDraft, setActionDraft] = useState(null);
  const [overviewRevision, setOverviewRevision] = useState(0);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [globalActionSearch, setGlobalActionSearch] = useState('');
  const [toast, setToast] = useState('');
  const [discussion, setDiscussion] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const drawerTriggerRef = useRef(null);
  const hashReady = useRef(false);

  useEffect(() => {
    setDemoMode(
      window.location.pathname === '/demo' || window.location.pathname.startsWith('/demo/'),
    );
    try {
      const savedTheme = window.localStorage.getItem('sentinel-qhse-theme');
      if (savedTheme === 'dark') {
        setDarkMode(true);
        document.documentElement.classList.add('dark');
      }
    } catch {
      // Ignore storage access errors
    }
    const fromHash = hashToPage(window.location.hash);
    if (fromHash) {
      setPage(fromHash);
    }
    hashReady.current = true;

    const onHashChange = () => {
      const next = hashToPage(window.location.hash);
      if (next) setPage(next);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        window.localStorage.setItem('sentinel-qhse-theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!hashReady.current) return;
    const targetHash = pageToHash(page);
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [page]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const hub = findHubForPage(page);
    if (hub) {
      setExpandedHubs((current) => (current[hub.id] ? current : { ...current, [hub.id]: true }));
    }
  }, [page]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const previous = drawerTriggerRef.current;
    const drawer = document.getElementById('mobile-nav-drawer');
    const focusable = () =>
      [
        ...(drawer?.querySelectorAll(
          'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled)',
        ) || []),
      ].filter((node) => node.getClientRects().length);
    const frame = requestAnimationFrame(() => focusable()[0]?.focus());
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileDrawerOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault();
        items[0].focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [mobileDrawerOpen]);

  useEffect(() => {
    if (!quickCreateOpen) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setQuickCreateOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [quickCreateOpen]);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  };

  const addAction = async (values) => {
    try {
      await workspace.createAction({
        title: values.title.trim(),
        siteId: values.siteId,
        ownerId: values.ownerId,
        priority: values.priority,
        ...(values.dueDate ? { dueDate: values.dueDate } : {}),
        ...(values.origin ? { origin: values.origin } : {}),
        ...(values.sourceKind && values.sourceId
          ? { foodSafetySourceKind: values.sourceKind, foodSafetySourceId: values.sourceId }
          : {}),
      });
      setShowAction(false);
      setActionDraft(null);
      setOverviewRevision((value) => value + 1);
      notify('Action enregistrée');
    } catch (error) {
      notify(error.message);
    }
  };

  const handleNav = (label) => {
    const target =
      label === 'Signaler'
        ? 'Incidents & NC'
        : label === 'Ma journée'
          ? DEFAULT_PAGE
          : label;
    setOpenReportForm(label === 'Signaler');
    setDocumentToOpen(undefined);
    setObligationToOpen(undefined);
    setRiskToOpen(undefined);
    setReportToOpen(undefined);
    setGlobalActionSearch('');
    setPage(target);
    setMobileDrawerOpen(false);
    setQuickCreateOpen(false);
  };

  const openSearchResult = (item) => {
    setActiveSite(item.siteName);
    if (item.kind === 'report') {
      setReportToOpen(item.id);
      setPage('Incidents & NC');
    } else if (item.kind === 'audit') {
      setAuditToOpen(item.id);
      setPage('Audits');
    } else if (item.kind === 'document') {
      setDocumentToOpen(item.id);
      setPage('Documents');
    } else {
      setGlobalActionSearch(item.title);
      setPage('Mes actions');
    }
    setOpenReportForm(false);
    setMobileDrawerOpen(false);
  };

  const toggleHub = (hubId) => {
    setExpandedHubs((current) => ({ ...current, [hubId]: !current[hubId] }));
  };

  const activeHub = findHubForPage(page, visibleHubs);
  const availability = getPageAvailability(page, demoMode);
  const restrictedNote = getRestrictedNote(page);

  const renderSidebarNav = (idPrefix) => (
    <>
      <div className="sidebar-cta-wrap">
        <button
          type="button"
          className="sidebar-report-cta"
          onClick={() => handleNav('Signaler')}
        >
          <CircleAlert size={16} />
          <span>Signaler un événement</span>
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Navigation principale">
        {visibleHubs.map((hub) => {
          const isOpen = Boolean(expandedHubs[hub.id]);
          const hasActiveItem = hub.items.some((item) => item.label === page);
          return (
            <section className="sidebar-hub" key={hub.id} aria-label={hub.label}>
              <button
                type="button"
                className={`sidebar-hub-toggle ${hasActiveItem ? 'has-active' : ''}`}
                aria-expanded={isOpen}
                aria-controls={`${idPrefix}-hub-${hub.id}`}
                onClick={() => toggleHub(hub.id)}
              >
                <span>{hub.label}</span>
                <ChevronDown
                  size={14}
                  className={`sidebar-hub-chevron ${isOpen ? 'is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <div className="sidebar-hub-items" id={`${idPrefix}-hub-${hub.id}`}>
                  {hub.items.map((item) => {
                    const Icon = ICON_MAP[item.icon] || FileText;
                    const isActive = page === item.label;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        className={`sidebar-nav-item ${isActive ? 'is-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => handleNav(item.label)}
                      >
                        <Icon size={16} strokeWidth={1.85} aria-hidden="true" />
                        <span className="sidebar-nav-label">{item.label}</span>
                        {item.restricted && (
                          <LockKeyhole
                            size={12}
                            className="sidebar-lock-icon"
                            aria-label="Accès restreint"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-site-wrap">
          <span className="sidebar-site-label">Périmètre site</span>
          <button
            type="button"
            className="sidebar-site-selector"
            onClick={() => setSiteOpen((value) => !value)}
            aria-expanded={siteOpen}
          >
            <Building2 size={15} aria-hidden="true" />
            <span>{activeSite}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          {siteOpen && (
            <div className="dropdown sidebar-site-dropdown">
              {['Tous les sites', ...(context?.sites.map((site) => site.name) || [])].map(
                (site) => (
                  <button
                    key={site}
                    type="button"
                    onClick={() => {
                      setActiveSite(site);
                      setSiteOpen(false);
                    }}
                  >
                    <span>{site}</span>
                    {activeSite === site && <Check size={14} />}
                  </button>
                ),
              )}
            </div>
          )}
        </div>

        <a
          className="sidebar-admin-link"
          href={workspace.authentication === 'demo' || demoMode ? '/demo/admin' : '/admin'}
        >
          <Building2 size={15} aria-hidden="true" />
          <span>Administration plateforme</span>
        </a>

        <div className="sidebar-profile">
          <div className="sidebar-profile-avatar">{actorInitials}</div>
          <div className="sidebar-profile-text">
            <b>{context?.actor.name || 'Votre compte'}</b>
            <small>
              {context ? ROLE_LABELS[context.tenant.role] || context.tenant.role : 'Non connecté'}
            </small>
          </div>
          {workspace.authentication === 'demo' || demoMode ? (
            <a className="sidebar-exit-link" href="/" title="Quitter la démonstration">
              Quitter
            </a>
          ) : (
            <form action="/auth/logout" method="post">
              <button type="submit" className="sidebar-exit-link">
                Sortir
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );

  if (!demoMode && !workspace.loading && !context) {
    return (
      <LoginPortal
        statusHint={workspace.error || undefined}
        onRetry={workspace.refresh}
      />
    );
  }

  return (
    <div className="operations-shell">
      <aside className="workspace-sidebar" aria-label="Menu latéral Sentinel QHSE">
        <Brand />
        {renderSidebarNav('desktop')}
      </aside>

      {mobileDrawerOpen && (
        <div className="drawer-overlay" onClick={() => setMobileDrawerOpen(false)}>
          <aside
            id="mobile-nav-drawer"
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation des modules"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mobile-drawer-head">
              <Brand />
              <button
                type="button"
                className="drawer-close-btn"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Fermer le menu"
              >
                <X size={18} />
              </button>
            </div>
            {renderSidebarNav('mobile')}
          </aside>
        </div>
      )}

      {quickCreateOpen && (
        <div className="sheet-overlay" onClick={() => setQuickCreateOpen(false)}>
          <section
            className="quick-create-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-create-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="quick-create-header">
              <h2 id="quick-create-title">Création rapide</h2>
              <button
                type="button"
                className="icon-button icon-button-subtle"
                onClick={() => setQuickCreateOpen(false)}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="quick-create-options">
              <button
                type="button"
                className="quick-create-option"
                onClick={() => handleNav('Signaler')}
              >
                <span className="quick-create-icon tone-danger">
                  <CircleAlert size={18} />
                </span>
                <span>
                  <b>Signaler un incident ou une NC</b>
                  <small>Déclarer un événement qualité, sécurité ou environnement</small>
                </span>
              </button>
              <button
                type="button"
                className="quick-create-option"
                disabled={!context?.canWrite}
                onClick={() => {
                  setQuickCreateOpen(false);
                  setShowAction(true);
                }}
              >
                <span className="quick-create-icon tone-emerald">
                  <Plus size={18} />
                </span>
                <span>
                  <b>Créer une action</b>
                  <small>
                    {context?.canWrite
                      ? 'Ajouter une action au plan unique avec échéance'
                      : 'Réservé aux comptes disposant de droits d’écriture'}
                  </small>
                </span>
              </button>
            </div>
          </section>
        </div>
      )}

      <div
        className="workspace-frame"
        inert={mobileDrawerOpen || quickCreateOpen || undefined}
      >
        <header className="workspace-topbar">
          <div className="topbar-left">
            <button
              ref={drawerTriggerRef}
              type="button"
              className="mobile-menu-trigger"
              aria-expanded={mobileDrawerOpen}
              aria-haspopup="dialog"
              aria-controls={mobileDrawerOpen ? 'mobile-nav-drawer' : undefined}
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Ouvrir le menu de navigation"
            >
              <Menu size={20} />
            </button>
            <div className="topbar-context">
              <span className="topbar-page-title">{page}</span>
              <span className={`availability-badge availability-${availability.kind}`}>
                <span className="availability-dot" aria-hidden="true" />
                {availability.label}
              </span>
            </div>
          </div>

          <GlobalSearch context={context} siteName={activeSite} onSelect={openSearchResult} />

          <div className="topbar-right">
            {context && !demoMode && context.canExportTenant && (
              <a
                className="button button-outline topbar-export-btn"
                href={`/api/v1/exports/tenant?tenant=${encodeURIComponent(context.tenant.id)}`}
              >
                <Download size={15} />
                <span>Export intégral</span>
              </a>
            )}
            {context && (
              <NotificationCenter
                key={context.tenant.id}
                context={context}
                onCreateSafetyAction={(notification) => {
                  if (
                    !notification.foodSafetySiteId ||
                    !notification.foodSafetyObjectId ||
                    !notification.foodSafetyAlertKind
                  ) {
                    return;
                  }
                  const site = context.sites.find(
                    (item) => item.id === notification.foodSafetySiteId,
                  );
                  setActiveSite(site?.name || 'Tous les sites');
                  setActionDraft({
                    title: `Traiter : ${notification.reminderTitle || 'écart de sécurité alimentaire'}`,
                    siteId: notification.foodSafetySiteId,
                    sourceKind: notification.foodSafetyAlertKind,
                    sourceId: notification.foodSafetyObjectId,
                    origin: 'Sécurité alimentaire',
                  });
                  setShowAction(true);
                }}
                onOpen={(notification) => {
                  if (
                    notification.kind === 'food_safety_alert' ||
                    notification.kind === 'food_safety_lab_reminder' ||
                    notification.kind === 'food_safety_prerequisite_reminder'
                  ) {
                    const site = context.sites.find(
                      (item) => item.id === notification.foodSafetySiteId,
                    );
                    setActiveSite(site?.name || 'Tous les sites');
                    setFoodSafetyProductToOpen(notification.foodSafetyProductId || undefined);
                    setFoodSafetyHazardToOpen(notification.foodSafetyHazardId || undefined);
                    const labTarget =
                      notification.kind === 'food_safety_lab_reminder' ||
                      notification.foodSafetyAlertKind === 'lab_nonconformity';
                    const prerequisiteTarget =
                      notification.kind === 'food_safety_prerequisite_reminder' ||
                      notification.foodSafetyAlertKind === 'prerequisite_deviation';
                    setFoodSafetyPlanToOpen(
                      labTarget ? notification.foodSafetyPlanId || undefined : undefined,
                    );
                    setFoodSafetyLabResultToOpen(
                      labTarget ? notification.foodSafetyObjectId || undefined : undefined,
                    );
                    setFoodSafetyPrerequisiteRecordToOpen(
                      prerequisiteTarget
                        ? notification.foodSafetyObjectId || undefined
                        : undefined,
                    );
                    setPage('Sécurité alimentaire');
                    return;
                  }
                  setActiveSite('Tous les sites');
                  if (notification.kind === 'action_due_reminder') {
                    setPage('Mes actions');
                    return;
                  }
                  if (
                    notification.kind === 'record_comment_mention' &&
                    notification.commentTargetType &&
                    notification.commentTargetId
                  ) {
                    setDiscussion({
                      tenantId: context.tenant.id,
                      actionId: notification.commentTargetId,
                      targetType: notification.commentTargetType,
                      title: 'Discussion du dossier',
                    });
                    return;
                  }
                  if (notification.kind === 'permit_expiry_reminder') {
                    setPermitToOpen(notification.id);
                    setPage('Environnement');
                    return;
                  }
                  if (notification.kind === 'competency_reminder') {
                    setPage('Compétences & formations');
                    return;
                  }
                  if (notification.kind === 'equipment_reminder') {
                    setPage('Équipements & étalonnages');
                    return;
                  }
                  if (notification.kind === 'safety_sds_reminder') {
                    setPage('Fiches de sécurité SST');
                    return;
                  }
                  if (notification.kind === 'safety_contractor_insurance_reminder') {
                    setPage('Entreprises extérieures SST');
                    return;
                  }
                  if (notification.kind === 'safety_ppe_inspection_reminder') {
                    setPage('Équipements de protection SST');
                    return;
                  }
                  if (
                    notification.kind === 'safety_participation_urgent' ||
                    notification.kind === 'safety_participation_response'
                  ) {
                    setPage('Participation SST');
                    return;
                  }
                  if (notification.kind === 'auditor_qualification_reminder') {
                    setPage('Audits');
                    return;
                  }
                  if (notification.kind === 'audit_report_assigned') {
                    setAuditToOpen(notification.auditId);
                    setPage('Audits');
                    return;
                  }
                  if (
                    notification.kind === 'document_assigned' ||
                    notification.kind === 'document_reminder'
                  ) {
                    setDocumentToOpen(notification.documentId);
                    setPage('Documents');
                    return;
                  }
                  if (notification.kind === 'process_indicator_reminder') {
                    setProcessToOpen(notification.processId);
                    setPage('Processus');
                    return;
                  }
                  if (notification.kind === 'risk_review_reminder') {
                    setRiskToOpen(notification.riskId);
                    setPage('Risques');
                    return;
                  }
                  if (notification.kind === 'obligation_review_reminder') {
                    setObligationToOpen(notification.obligationId);
                    setPage('Conformité');
                    return;
                  }
                  if (notification.obligationId) {
                    setObligationToOpen(notification.obligationId);
                    setPage('Conformité');
                  } else if (notification.riskId) {
                    setRiskToOpen(notification.riskId);
                    setPage('Risques');
                  } else if (notification.reportId) {
                    setReportToOpen(notification.reportId);
                    setPage('Incidents & NC');
                  } else {
                    setPage('Mes actions');
                  }
                  setDiscussion({
                    tenantId: context.tenant.id,
                    actionId: notification.actionId,
                    title: notification.actionTitle,
                  });
                }}
              />
            )}
            <button
              type="button"
              className="icon-button theme-toggle-btn"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
              title={darkMode ? 'Passer en mode clair' : 'Passer en mode sombre'}
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="org-selector-wrap">
              <button
                type="button"
                className="org-selector"
                disabled={workspace.loading || workspace.pending}
                aria-expanded={orgOpen}
                aria-label="Changer d’organisation"
                onClick={() => setOrgOpen((value) => !value)}
              >
                <span className="top-avatar">{actorInitials}</span>
                <span className="org-selector-copy">
                  <b>{context?.tenant.name || 'Votre organisation'}</b>
                  <small>{activeSite}</small>
                </span>
                <ChevronDown size={15} />
              </button>
              {orgOpen && (
                <div className="dropdown org-dropdown">
                  {workspace.tenants.map((tenant) => (
                    <button
                      key={tenant.id}
                      type="button"
                      onClick={() => {
                        workspace.switchTenant(tenant.id);
                        setOrgOpen(false);
                        setActiveSite('Tous les sites');
                        setPage(DEFAULT_PAGE);
                      }}
                    >
                      <span>{tenant.name}</span>
                      {tenant.id === context?.tenant.id && <Check size={14} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {workspace.loading && (
          <div className="workspace-banner" role="status">
            Chargement de votre espace…
          </div>
        )}
        {workspace.error && (
          <div className="workspace-banner workspace-error" role="alert">
            <span>{workspace.error}</span>
            <a href="/admin">Administration de la plateforme</a>
            {workspace.needsLogin ? (
              <a href="/auth/login">Se connecter</a>
            ) : (
              <button type="button" onClick={workspace.refresh}>
                Réessayer
              </button>
            )}
          </div>
        )}
        {context &&
          workspace.authentication !== 'development' &&
          workspace.authentication !== 'demo' &&
          !demoMode && (
            <div className="workspace-banner">
              Vos données sont limitées à votre organisation et à vos sites autorisés. Les
              obligations de conformité sont référencées et évaluées par vos responsables.
            </div>
          )}

        {context && activeHub && activeHub.items.length > 1 && (
          <nav
            className="hub-subnav"
            aria-label={`Sous-navigation : ${activeHub.label}`}
          >
            <div className="hub-subnav-track">
              {activeHub.items.map((item) => {
                const isActive = page === item.label;
                return (
                  <button
                    key={item.label}
                    type="button"
                    className={`hub-subnav-pill ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNav(item.label)}
                  >
                    {item.restricted && <LockKeyhole size={12} aria-hidden="true" />}
                    <span>{item.shortLabel || item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {context && restrictedNote && (
          <div className="restricted-banner" role="note" aria-label="Accès confidentiel">
            <LockKeyhole size={16} aria-hidden="true" />
            <span>{restrictedNote}</span>
          </div>
        )}

        {context && page !== 'Vue d’ensemble' && (() => {
          const meta = getModuleMeta(page);
          return (
            <div className="module-context-strip">
              {meta.isoBadge && <span className="module-iso-badge">{meta.isoBadge}</span>}
              <strong>{meta.plainTitle}</strong>
              <span>{meta.subtitle}</span>
            </div>
          );
        })()}

        {context && <OfflineSyncBar context={context} siteName={activeSite} />}

        <main id="workspace-content" className="workspace-body">
          {!context ? (
            <section className="module-page workspace-unavailable" aria-live="polite">
              <div className="panel">
                <h1>
                  {workspace.loading
                    ? 'Ouverture de votre espace…'
                    : workspace.needsLogin
                      ? 'Connexion requise'
                      : 'Votre espace est indisponible'}
                </h1>
                <p>
                  {workspace.loading
                    ? 'Vérification de la connexion et de vos accès.'
                    : workspace.error ||
                      'Aucune organisation accessible. Contactez l’administrateur de la plateforme.'}
                </p>
                {!workspace.loading && (
                  <div className="document-commands">
                    {workspace.needsLogin ? (
                      <a className="button button-primary" href="/auth/login">
                        Se connecter
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={workspace.refresh}
                      >
                        Réessayer
                      </button>
                    )}
                    <a className="button button-outline" href="/demo">
                      Essayer la démonstration
                    </a>
                    <a className="button button-outline" href="/admin">
                      Administration de la plateforme
                    </a>
                  </div>
                )}
              </div>
            </section>
          ) : page === 'Vue d’ensemble' ? (
            <OverviewPage
              key={`${context.tenant.id}.${activeSite}`}
              reload={overviewRevision}
              context={context}
              siteName={activeSite}
              onNavigate={handleNav}
              onCreateAction={() => setShowAction(true)}
              onOpenReport={(id) => {
                setReportToOpen(id);
                setPage('Incidents & NC');
              }}
              onOpenAction={(title) => {
                setGlobalActionSearch(title);
                setPage('Mes actions');
              }}
              onActionChanged={workspace.refreshActions}
              onOpenHlsDiagnostic={(diagnosticId, clauseId, siteId) => {
                setHlsSourceToOpen({ diagnosticId, clauseId });
                setActiveSite(
                  context.sites.find((site) => site.id === siteId)?.name || activeSite,
                );
                setPage('Diagnostic HLS');
              }}
            />
          ) : page === 'Sécurité alimentaire' ? (
            <FoodSafetyProductsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              initialProductId={foodSafetyProductToOpen}
              initialHazardId={foodSafetyHazardToOpen}
              onInitialProductOpened={() => setFoodSafetyProductToOpen(undefined)}
              onInitialHazardOpened={() => setFoodSafetyHazardToOpen(undefined)}
              initialLabPlanId={foodSafetyPlanToOpen}
              initialLabResultId={foodSafetyLabResultToOpen}
              initialPrerequisiteRecordId={foodSafetyPrerequisiteRecordToOpen}
              onInitialLabOpened={() => {
                setFoodSafetyPlanToOpen(undefined);
                setFoodSafetyLabResultToOpen(undefined);
              }}
              onInitialPrerequisiteOpened={() =>
                setFoodSafetyPrerequisiteRecordToOpen(undefined)
              }
            />
          ) : page === 'Environnement' ? (
            <EnvironmentalPermitsPage
              key={`${context.tenant.id}.${activeSite}.${permitToOpen || 'list'}`}
              initialPermitId={permitToOpen}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Contexte' ? (
            <ContextAnalysisPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Diagnostic HLS' ? (
            <HlsDiagnosticsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
              initialAuditSeed={auditDiagnosticSeed}
              onAuditSeedConsumed={() => setAuditDiagnosticSeed(null)}
              initialDiagnosticId={hlsSourceToOpen?.diagnosticId}
              initialClauseId={hlsSourceToOpen?.clauseId}
              onInitialClauseOpened={() => setHlsSourceToOpen(null)}
            />
          ) : page === 'Compétences & formations' ? (
            <CompetenciesPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Équipements & étalonnages' ? (
            <EquipmentPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
            />
          ) : page === 'Satisfaction' ? (
            <SatisfactionPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Santé au travail SST' ? (
            <SafetyHealthPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Entreprises extérieures SST' ? (
            <SafetyContractorsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onDocuments={() => setPage('Documents')}
            />
          ) : page === 'Participation SST' ? (
            <SafetyParticipationPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
            />
          ) : page === 'Exercices d’urgence SST' ? (
            <SafetyExercisesPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
            />
          ) : page === 'Fiches de sécurité SST' ? (
            <SafetySdsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onDocuments={() => setPage('Documents')}
            />
          ) : page === 'Équipements de protection SST' ? (
            <SafetyPpePage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Visiteurs & entreprises SST' ? (
            <SafetyVisitorsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onContractors={() => setPage('Entreprises extérieures SST')}
            />
          ) : page === 'Permis de travail SST' ? (
            <SafetyWorkPermitsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Indicateurs SST' ? (
            <SafetyMetricsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onOpenReports={() => setPage('Incidents & NC')}
            />
          ) : page === 'Conformité' ? (
            <ObligationsPage
              demo={demoMode}
              key={`${context.tenant.id}.${activeSite}.${obligationToOpen || 'list'}`}
              initialObligationId={obligationToOpen}
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
            />
          ) : page === 'Risques' ||
            page === 'Risques SST' ||
            page === 'Cartographie anticorruption' ? (
            <RisksPage
              key={`${context.tenant.id}.${activeSite}.${riskToOpen || 'list'}.${page}`}
              initialRiskId={riskToOpen}
              initialCategory={
                page === 'Cartographie anticorruption'
                  ? 'corruption'
                  : page === 'Risques SST'
                    ? 'safety'
                    : undefined
              }
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
              onSafetyMetrics={
                page === 'Risques SST' ? () => setPage('Indicateurs SST') : undefined
              }
            />
          ) : page === 'Audits' ? (
            <AuditsPage
              key={`${context.tenant.id}.${activeSite}`}
              initialAuditId={auditToOpen}
              onInitialAuditOpened={() => setAuditToOpen(undefined)}
              context={context}
              siteName={activeSite}
              onOpenReport={(id) => {
                setReportToOpen(id);
                setPage('Incidents & NC');
              }}
              onOpenDiagnostic={(seed) => {
                setAuditDiagnosticSeed(seed);
                const site = context.sites.find((item) => item.id === seed.siteId);
                setActiveSite(site?.name || 'Tous les sites');
                setPage('Diagnostic HLS');
              }}
            />
          ) : page === 'Incidents & NC' ? (
            <ReportsPage
              demo={demoMode}
              key={`${context.tenant.id}.${reportToOpen || 'list'}`}
              initialReportId={reportToOpen}
              openNewReport={openReportForm}
              onNewReportOpened={() => setOpenReportForm(false)}
              onOpenAudit={(id) => {
                setAuditToOpen(id);
                setPage('Audits');
              }}
              onOpenRisk={(id) => {
                setRiskToOpen(id);
                setPage('Risques');
              }}
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
            />
          ) : page === 'Documents' ? (
            <DocumentsPage
              demo={demoMode}
              key={`${context.tenant.id}.${activeSite}.${documentToOpen || 'list'}`}
              context={context}
              siteName={activeSite}
              initialDocumentId={documentToOpen}
            />
          ) : page === 'Processus' ? (
            <ProcessesPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              initialProcessId={processToOpen}
              onInitialProcessOpened={() => setProcessToOpen(undefined)}
              onRisk={(id) => {
                setRiskToOpen(id);
                setPage('Risques');
              }}
              onDocuments={(id) => {
                setDocumentToOpen(id);
                setPage('Documents');
              }}
            />
          ) : page === 'Anticorruption' ? (
            <EthicsPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onRisks={() => setPage('Cartographie anticorruption')}
              onActionsChanged={workspace.refreshActions}
              onOpenComplaintReport={(id) => {
                setReportToOpen(id);
                setPage('Incidents & NC');
              }}
            />
          ) : page === 'Mes actions' ? (
            <ActionsPage
              key={`${context.tenant.id}.${activeSite}.${globalActionSearch}`}
              context={context}
              siteName={activeSite}
              revision={overviewRevision}
              initialSearch={globalActionSearch}
              onCreate={() => setShowAction(true)}
              onChanged={workspace.refreshActions}
              onOpenReport={(id) => {
                setReportToOpen(id);
                setPage('Incidents & NC');
              }}
              onOpenRisk={(id) => {
                setRiskToOpen(id);
                setPage('Risques');
              }}
              onOpenObligation={(id) => {
                setObligationToOpen(id);
                setPage('Conformité');
              }}
              onOpenHlsDiagnostic={(diagnosticId, clauseId, siteId) => {
                setHlsSourceToOpen({ diagnosticId, clauseId });
                setActiveSite(
                  context.sites.find((site) => site.id === siteId)?.name || activeSite,
                );
                setPage('Diagnostic HLS');
              }}
            />
          ) : page === 'Revue de direction' ? (
            <ManagementReviewPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
              onActionsChanged={workspace.refreshActions}
            />
          ) : page === 'Agent IA Conformité' ? (
            <ComplianceAiAgentPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'RSE (ISO 26000)' ? (
            <RseIso26000Page
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Gouvernance (ISO 37000)' ? (
            <GovernancePage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Dispositifs médicaux (ISO 13485)' ? (
            <MedicalDevicesPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Cosmétiques BPF (ISO 22716)' ? (
            <CosmeticsGmpPage
              key={`${context.tenant.id}.${activeSite}`}
              context={context}
              siteName={activeSite}
            />
          ) : page === 'Paramètres' ? (
            <SettingsPage
              context={context}
              tenants={workspace.tenants}
              activeSite={activeSite}
              authentication={workspace.authentication}
              demoMode={demoMode}
              pending={workspace.pending}
              darkMode={darkMode}
              onToggleDarkMode={toggleDarkMode}
              onNavigate={handleNav}
              onSelectSite={setActiveSite}
              onSwitchTenant={(tenantId) => {
                workspace.switchTenant(tenantId);
                setActiveSite('Tous les sites');
                setPage(DEFAULT_PAGE);
              }}
            />
          ) : (
            <div className="module-page">
              <div className="panel planned-module">
                <h1>{page}</h1>
                <p>Ce module n’est pas disponible dans votre périmètre actuel.</p>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => handleNav(DEFAULT_PAGE)}
                >
                  Retour à la vue d’ensemble
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {context && (
        <nav className="mobile-bottom-bar" aria-label="Navigation rapide mobile">
          <button
            type="button"
            className={`mobile-tab ${page === 'Vue d’ensemble' ? 'is-active' : ''}`}
            aria-current={page === 'Vue d’ensemble' ? 'page' : undefined}
            onClick={() => handleNav('Vue d’ensemble')}
          >
            <Home size={19} aria-hidden="true" />
            <span>Accueil</span>
          </button>
          <button
            type="button"
            className={`mobile-tab ${page === 'Mes actions' ? 'is-active' : ''}`}
            aria-current={page === 'Mes actions' ? 'page' : undefined}
            onClick={() => handleNav('Mes actions')}
          >
            <ListChecks size={19} aria-hidden="true" />
            <span>Actions</span>
          </button>
          <button
            type="button"
            className="mobile-tab-create"
            aria-label="Création rapide"
            aria-expanded={quickCreateOpen}
            onClick={() => setQuickCreateOpen((value) => !value)}
          >
            <Plus size={22} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`mobile-tab ${page === 'Incidents & NC' ? 'is-active' : ''}`}
            aria-current={page === 'Incidents & NC' ? 'page' : undefined}
            onClick={() => handleNav('Incidents & NC')}
          >
            <CircleAlert size={19} aria-hidden="true" />
            <span>Incidents</span>
          </button>
          <button
            type="button"
            className={`mobile-tab ${mobileDrawerOpen ? 'is-active' : ''}`}
            aria-expanded={mobileDrawerOpen}
            onClick={() => setMobileDrawerOpen(true)}
          >
            <Menu size={19} aria-hidden="true" />
            <span>Menu</span>
          </button>
        </nav>
      )}

      {showAction && (
        <div className="modal-backdrop" onClick={() => setShowAction(false)}>
          <div onClick={(event) => event.stopPropagation()}>
            <GuidedForm
              className="modal action-modal"
              title="Créer une action"
              description={
                actionDraft
                  ? 'L’action sera reliée à l’écart alimentaire sélectionné.'
                  : 'Reliez chaque action à son origine pour garder une traçabilité complète.'
              }
              busy={workspace.pending}
              onCancel={() => {
                setShowAction(false);
                setActionDraft(null);
              }}
              submitLabel="Créer l’action"
              submittingLabel="Enregistrement…"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void addAction({
                  title: form.get('title'),
                  ownerId: form.get('ownerId'),
                  priority: form.get('priority'),
                  siteId: form.get('siteId'),
                  dueDate: form.get('dueDate'),
                  origin: form.get('origin'),
                  sourceKind: form.get('sourceKind'),
                  sourceId: form.get('sourceId'),
                });
              }}
            >
              <WizardPage
                title="Informations de l’action"
                description="Définissez le résultat attendu, son responsable et son site."
              >
                <input
                  type="hidden"
                  name="origin"
                  value={actionDraft?.origin || 'Saisie manuelle'}
                />
                <input type="hidden" name="sourceKind" value={actionDraft?.sourceKind || ''} />
                <input type="hidden" name="sourceId" value={actionDraft?.sourceId || ''} />
                <label className="field-label">
                  Intitulé de l’action
                  <input
                    name="title"
                    required
                    defaultValue={actionDraft?.title || ''}
                    placeholder="Ex. Mettre à jour la procédure de contrôle"
                  />
                </label>
                <label className="field-label">
                  Responsable
                  <select name="ownerId" required defaultValue={context?.actor.id}>
                    {context?.members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </label>
                <ChoiceCards
                  name="priority"
                  label="Priorité"
                  defaultValue="normal"
                  options={[
                    { value: 'normal', label: 'Priorité normale', description: 'Suivi planifié dans le plan d’actions.' },
                    { value: 'high', label: 'Haute priorité', description: 'À traiter en tête de liste sur le site.' },
                  ]}
                />
                <label className="field-label">
                  Site
                  <select
                    name="siteId"
                    required
                    defaultValue={
                      actionDraft?.siteId ||
                      context?.sites.find((site) => site.name === activeSite)?.id ||
                      context?.sites[0]?.id
                    }
                  >
                    {context?.sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Échéance
                  <input name="dueDate" type="date" />
                </label>
              </WizardPage>
            </GuidedForm>
          </div>
        </div>
      )}

      {context && discussion?.tenantId === context.tenant.id && (
        <ActionDiscussion
          key={`${context.tenant.id}.${discussion.actionId}`}
          context={context}
          actionId={discussion.actionId}
          targetType={discussion.targetType}
          title={discussion.title}
          onClose={() => setDiscussion(null)}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <CheckCheck size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
