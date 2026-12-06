'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpenCheck, Building2, CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft, CircleAlert, ClipboardCheck, Clock3, Download, FileCheck2, FileText, Filter, Globe2, LayoutDashboard, ListChecks, LockKeyhole, Menu, MoreHorizontal, Plus, Search, Settings2, Shield, ShieldAlert, ShieldCheck, SlidersHorizontal, Sparkles, Users, X, Zap } from 'lucide-react';
import { useWorkspace } from '../lib/use-workspace';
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
import SafetyExercisesPage from './SafetyExercisesPage';
import SafetyParticipationPage from './SafetyParticipationPage';
import SafetyContractorsPage from './SafetyContractorsPage';
import SafetyHealthPage from './SafetyHealthPage';
import FoodSafetyProductsPage from './FoodSafetyProductsPage';
import GlobalSearch from './GlobalSearch';
import GuidedForm, { WizardPage } from './ui/GuidedForm';

const navGroups = [
  { label: 'ESPACE DE TRAVAIL', items: [{ label: 'Vue d’ensemble', icon: LayoutDashboard }, { label: 'Incidents & NC', icon: CircleAlert }, { label: 'Risques', icon: Shield }, { label: 'Audits', icon: ClipboardCheck }, { label: 'Mes actions', icon: ListChecks }, { label: 'Conformité', icon: BookOpenCheck }, { label: 'Documents', icon: FileText }, { label: 'Indicateurs SST', icon: Activity }] },
];
const readerNavGroups = [{label:'ESPACE DE TRAVAIL',items:[{label:'Ma journée',icon:LayoutDashboard},{label:'Documents',icon:FileText}]}];
const managementGroups=[
  {label:'DIAGNOSTIC & PROCESSUS',items:[{label:'Contexte',icon:Users},{label:'Diagnostic HLS',icon:ClipboardCheck},{label:'Processus',icon:Activity}]},
  {label:'QUALITÉ & ENVIRONNEMENT',items:[{label:'Sécurité alimentaire',icon:ShieldCheck},{label:'Environnement',icon:Globe2},{label:'Satisfaction',icon:Users},{label:'Équipements & étalonnages',icon:SlidersHorizontal},{label:'Compétences & formations',icon:BookOpenCheck}]},
  {label:'SANTÉ & SÉCURITÉ',items:[{label:'Risques SST',icon:ShieldAlert},{label:'Santé au travail SST',icon:ShieldCheck},{label:'Entreprises extérieures SST',icon:Users},{label:'Équipements de protection SST',icon:ShieldCheck},{label:'Fiches de sécurité SST',icon:FileCheck2},{label:'Participation SST',icon:Users},{label:'Exercices d’urgence SST',icon:Activity},{label:'Visiteurs & entreprises SST',icon:Users},{label:'Permis de travail SST',icon:ShieldAlert}]},
  {label:'ANTICORRUPTION',items:[{label:'Anticorruption',icon:LockKeyhole},{label:'Cartographie anticorruption',icon:ShieldAlert}]},
];

function Brand() { return <div className="operations-brand" aria-label="Sentinel QHSE"><div className="operations-mark"><ShieldCheck size={19} strokeWidth={1.9} /></div><span className="brand-copy"><b>Sentinel QHSE</b></span></div>; }

export default function App() {
  const workspace = useWorkspace();
  const context = workspace.context;
  const visibleNavGroups = context?.canWrite ? navGroups : readerNavGroups;
  const shortcuts = context?.canWrite
    ? ['Vue d’ensemble', 'Mes actions', 'Incidents & NC', 'Audits', 'Documents']
    : ['Vue d’ensemble', 'Documents'];
  const actorInitials = context?.actor.name.split(' ').map(part=>part[0]).join('').slice(0,2) || '—';
  const [page, setPage] = useState('Vue d’ensemble');
  const [reportToOpen,setReportToOpen] = useState(undefined);
  const [openReportForm,setOpenReportForm] = useState(false);
  const [riskToOpen,setRiskToOpen] = useState(undefined);
  const [obligationToOpen,setObligationToOpen] = useState(undefined);
  const [documentToOpen,setDocumentToOpen] = useState(undefined);
  const [auditToOpen,setAuditToOpen] = useState(undefined);
  const [auditDiagnosticSeed,setAuditDiagnosticSeed] = useState(null);
  const [hlsSourceToOpen,setHlsSourceToOpen] = useState(null);
  const [permitToOpen,setPermitToOpen] = useState(undefined);
  const [foodSafetyProductToOpen,setFoodSafetyProductToOpen] = useState(undefined);
  const [foodSafetyHazardToOpen,setFoodSafetyHazardToOpen] = useState(undefined);
  const [foodSafetyPlanToOpen,setFoodSafetyPlanToOpen] = useState(undefined);
  const [foodSafetyLabResultToOpen,setFoodSafetyLabResultToOpen] = useState(undefined);
  const [foodSafetyPrerequisiteRecordToOpen,setFoodSafetyPrerequisiteRecordToOpen] = useState(undefined);
  const [processToOpen,setProcessToOpen] = useState(undefined);
  const [activeSite, setActiveSite] = useState('Tous les sites');
  const [siteOpen, setSiteOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const [showAction, setShowAction] = useState(false);
  const [actionDraft,setActionDraft] = useState(null);
  const [overviewRevision,setOverviewRevision] = useState(0);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [managementOpen,setManagementOpen]=useState(false);
  const [globalActionSearch,setGlobalActionSearch]=useState('');
  const directoryOpenTrigger = useRef(null);
  useEffect(() => {
    if (!directoryOpen) return;
    const previous = directoryOpenTrigger.current;
    const directory = document.getElementById('module-directory');
    const focusable = () => [...(directory?.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled)') || [])].filter(node=>node.getClientRects().length);
    const frame = requestAnimationFrame(()=>focusable()[0]?.focus());
    const onKeyDown = event => {
      if (event.key === 'Escape') { event.preventDefault(); setDirectoryOpen(false); return; }
      if (event.key !== 'Tab') return;
      const items = focusable(); if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0].focus(); }
    };
    document.addEventListener('keydown',onKeyDown);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('keydown',onKeyDown); if (previous instanceof HTMLElement) previous.focus(); };
  },[directoryOpen]);
  const [toast, setToast] = useState('');
  const [discussion,setDiscussion] = useState(null);
  const [demoMode,setDemoMode] = useState(false);
  useEffect(()=>{setDemoMode(window.location.pathname==='/demo'||window.location.pathname.startsWith('/demo/'));},[]);


  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2600); };
  const addAction = async values => {
    try {
      await workspace.createAction({ title: values.title.trim(), siteId: values.siteId, ownerId: values.ownerId, priority: values.priority, ...(values.dueDate ? { dueDate: values.dueDate } : {}), ...(values.origin ? {origin:values.origin}:{}), ...(values.sourceKind&&values.sourceId?{foodSafetySourceKind:values.sourceKind,foodSafetySourceId:values.sourceId}:{}) });
      setShowAction(false);setActionDraft(null);setOverviewRevision(value=>value+1); notify('Action enregistrée');
    } catch (error) { notify(error.message); }
  };

  const handleNav = label => { const target=label==='Signaler'?'Incidents & NC':label==='Ma journée'?'Vue d’ensemble':label;setOpenReportForm(label==='Signaler');setDocumentToOpen(undefined); setObligationToOpen(undefined); setRiskToOpen(undefined); setReportToOpen(undefined);setGlobalActionSearch(''); setPage(target); setDirectoryOpen(false); };
  const openSearchResult=item=>{setActiveSite(item.siteName);if(item.kind==='report'){setReportToOpen(item.id);setPage('Incidents & NC');}else if(item.kind==='audit'){setAuditToOpen(item.id);setPage('Audits');}else if(item.kind==='document'){setDocumentToOpen(item.id);setPage('Documents');}else{setGlobalActionSearch(item.title);setPage('Mes actions');}setOpenReportForm(false);setDirectoryOpen(false);};

  return <div className="operations-shell">
    {directoryOpen && <div className="directory-overlay" onClick={() => setDirectoryOpen(false)}>
      <section className="module-directory" id="module-directory" role="dialog" aria-modal="true" aria-labelledby="directory-title" onClick={event => event.stopPropagation()}>
      <div className="directory-heading"><h2 id="directory-title">Tous les modules</h2><button className="icon-button directory-close" onClick={() => setDirectoryOpen(false)} aria-label="Fermer le menu"><X size={18} /></button></div>
      <button type="button" className="nav-report-button" onClick={()=>handleNav('Signaler')}><CircleAlert size={17}/><span>Signaler un événement</span></button>
      <nav className="directory-grid" id="primary-navigation">{visibleNavGroups.map(group=><section className="nav-group" key={group.label} aria-label={group.label}><h2 className="nav-group-label">{group.label}</h2>{group.items.map(item=><button key={item.label} aria-current={(page===item.label||(item.label==='Ma journée'&&page==='Vue d’ensemble'))?'page':undefined} className={`nav-item ${(page===item.label||(item.label==='Ma journée'&&page==='Vue d’ensemble'))?'nav-active':''}`} onClick={()=>handleNav(item.label)}><item.icon size={18} strokeWidth={1.8}/><span>{item.label}</span></button>)}</section>)}
      {context?.canWrite&&<section className="nav-group management-nav-group"><button className={`nav-item management-toggle ${managementOpen||managementGroups.some(group=>group.items.some(item=>item.label===page))?'nav-active':''}`} aria-expanded={managementOpen} aria-controls="management-navigation" onClick={()=>setManagementOpen(value=>!value)}><Users size={18}/><span>Management</span><ChevronDown size={15} className={managementOpen?'management-chevron is-open':'management-chevron'}/></button>{managementOpen&&<div id="management-navigation" className="management-subnav">{managementGroups.map(group=><section key={group.label} aria-label={group.label}><h3>{group.label}</h3>{group.items.map(item=><button key={item.label} className={`nav-item nav-subitem ${page===item.label?'nav-active':''}`} aria-current={page===item.label?'page':undefined} onClick={()=>handleNav(item.label)}><item.icon size={16}/><span>{item.label}</span></button>)}</section>)}</div>}</section>}
      </nav>
      <div className="directory-footer">
        <div className="directory-site"><span className="directory-site-label">Site</span><button className="site-selector" onClick={() => setSiteOpen(!siteOpen)} aria-expanded={siteOpen}><Building2 size={15}/><span>{activeSite}</span><ChevronDown size={14}/></button>{siteOpen&&<div className="dropdown site-dropdown">{['Tous les sites', ...(context?.sites.map(site=>site.name)||[])].map(site=><button key={site} onClick={()=>{setActiveSite(site);setSiteOpen(false);}}>{site}{activeSite===site&&<Check size={14}/>}</button>)}</div>}</div>
        <button className="nav-item settings-item" onClick={() => handleNav('Paramètres')}><Settings2 size={17} /><span>Paramètres</span></button>
        {workspace.authentication==='demo'?<a className="logout-button" href="/">Quitter la démonstration</a>:<form action="/auth/logout" method="post"><button className="logout-button">Se déconnecter</button></form>}<div className="profile"><div className="profile-avatar">{actorInitials}</div><span className="profile-text"><b>{context?.actor.name || 'Votre compte'}</b><small>{context?.tenant.role || 'Non connecté'}</small></span><MoreHorizontal size={18} /></div>
      </div>
      </section>
    </div>}

    <div className="workspace-frame" inert={directoryOpen || undefined}>
      {workspace.loading && <div className="workspace-banner" role="status">Chargement de votre espace…</div>}
      {workspace.error && <div className="workspace-banner workspace-error" role="alert"><span>{workspace.error}</span><a href="/admin">Administration de la plateforme</a>{workspace.needsLogin ? <a href="/auth/login">Se connecter</a> : <button onClick={workspace.refresh}>Réessayer</button>}</div>}
      {context && workspace.authentication !== 'development' && workspace.authentication !== 'demo' && <div className="workspace-banner">Vos données sont limitées à votre organisation et à vos sites autorisés. Les obligations de conformité sont référencées et évaluées par vos responsables.</div>}

      <header className="workspace-masthead">
        <Brand />
        <button ref={directoryOpenTrigger} className="directory-trigger" aria-expanded={directoryOpen} aria-haspopup="dialog" aria-controls={directoryOpen ? "module-directory" : undefined} onClick={() => setDirectoryOpen(true)} aria-label="Ouvrir le menu"><Menu size={19} /><span>Modules</span></button>
        <GlobalSearch context={context} siteName={activeSite} onSelect={openSearchResult}/>
        <div className="topbar-right">
          {context&&!demoMode&&context.canExportTenant&&<a className="button button-outline" href={`/api/v1/exports/tenant?tenant=${encodeURIComponent(context.tenant.id)}`}><Download size={15}/> Export intégral</a>}
          {context&&<NotificationCenter key={context.tenant.id} context={context} onCreateSafetyAction={notification=>{if(!notification.foodSafetySiteId||!notification.foodSafetyObjectId||!notification.foodSafetyAlertKind)return;const site=context.sites.find(item=>item.id===notification.foodSafetySiteId);setActiveSite(site?.name||'Tous les sites');setActionDraft({title:`Traiter : ${notification.reminderTitle||'écart de sécurité alimentaire'}`,siteId:notification.foodSafetySiteId,sourceKind:notification.foodSafetyAlertKind,sourceId:notification.foodSafetyObjectId,origin:'Sécurité alimentaire'});setShowAction(true);}} onOpen={notification=>{if(notification.kind==='food_safety_alert'||notification.kind==='food_safety_lab_reminder'||notification.kind==='food_safety_prerequisite_reminder'){const site=context.sites.find(item=>item.id===notification.foodSafetySiteId);setActiveSite(site?.name||'Tous les sites');setFoodSafetyProductToOpen(notification.foodSafetyProductId||undefined);setFoodSafetyHazardToOpen(notification.foodSafetyHazardId||undefined);const labTarget=notification.kind==='food_safety_lab_reminder'||notification.foodSafetyAlertKind==='lab_nonconformity';const prerequisiteTarget=notification.kind==='food_safety_prerequisite_reminder'||notification.foodSafetyAlertKind==='prerequisite_deviation';setFoodSafetyPlanToOpen(labTarget?notification.foodSafetyPlanId||undefined:undefined);setFoodSafetyLabResultToOpen(labTarget?notification.foodSafetyObjectId||undefined:undefined);setFoodSafetyPrerequisiteRecordToOpen(prerequisiteTarget?notification.foodSafetyObjectId||undefined:undefined);setPage('Sécurité alimentaire');return;}setActiveSite('Tous les sites');if(notification.kind==='action_due_reminder'){setPage('Mes actions');return;}if(notification.kind==='record_comment_mention'&&notification.commentTargetType&&notification.commentTargetId){setDiscussion({tenantId:context.tenant.id,actionId:notification.commentTargetId,targetType:notification.commentTargetType,title:'Discussion du dossier'});return;}if(notification.kind==='permit_expiry_reminder'){setPermitToOpen(notification.id);setPage('Environnement');return;}if(notification.kind==='competency_reminder'){setPage('Compétences & formations');return;}if(notification.kind==='equipment_reminder'){setPage('Équipements & étalonnages');return;}if(notification.kind==='safety_sds_reminder'){setPage('Fiches de sécurité SST');return;}if(notification.kind==='safety_contractor_insurance_reminder'){setPage('Entreprises extérieures SST');return;}if(notification.kind==='safety_ppe_inspection_reminder'){setPage('Équipements de protection SST');return;}if(notification.kind==='safety_participation_urgent'||notification.kind==='safety_participation_response'){setPage('Participation SST');return;}if(notification.kind==='auditor_qualification_reminder'){setPage('Audits');return;}if(notification.kind==='audit_report_assigned'){setAuditToOpen(notification.auditId);setPage('Audits');return;}if(notification.kind==='document_assigned'||notification.kind==='document_reminder'){setDocumentToOpen(notification.documentId);setPage('Documents');return;}if(notification.kind==='process_indicator_reminder'){setProcessToOpen(notification.processId);setPage('Processus');return;}if(notification.kind==='risk_review_reminder'){setRiskToOpen(notification.riskId);setPage('Risques');return;}if(notification.kind==='obligation_review_reminder'){setObligationToOpen(notification.obligationId);setPage('Conformité');return;}if(notification.obligationId){setObligationToOpen(notification.obligationId);setPage('Conformité');}else if(notification.riskId){setRiskToOpen(notification.riskId);setPage('Risques');}else if(notification.reportId){setReportToOpen(notification.reportId);setPage('Incidents & NC');}else{setPage('Mes actions');}setDiscussion({tenantId:context.tenant.id,actionId:notification.actionId,title:notification.actionTitle});}}/>}
          <div className="org-selector-wrap"><button className="org-selector" disabled={workspace.loading||workspace.pending} aria-expanded={orgOpen} aria-label="Changer d’organisation" onClick={()=>setOrgOpen(!orgOpen)}><span className="top-avatar">{actorInitials}</span><span className="org-selector-copy"><b>{context?.tenant.name||'Votre organisation'}</b><small>{context?.actor.name||'Votre compte'}</small></span><ChevronDown size={15}/></button>{orgOpen&&<div className="dropdown org-dropdown">{workspace.tenants.map(tenant=><button key={tenant.id} onClick={()=>{workspace.switchTenant(tenant.id);setOrgOpen(false);setActiveSite('Tous les sites');setPage('Vue d’ensemble');}}>{tenant.name}{tenant.id===context?.tenant.id&&<Check size={14}/>}</button>)}</div>}</div>
        </div>
      </header>
      {context && <aside className="workspace-rail">
        <nav aria-label="Accès rapides">
          {shortcuts.map(label => {
            const icons = {'Vue d’ensemble': LayoutDashboard, 'Mes actions': ListChecks, 'Incidents & NC': CircleAlert, Audits: ClipboardCheck, Documents: FileText};
            const Icon = icons[label];
            return <button key={label} type="button" aria-current={page === label ? 'page' : undefined} onClick={() => handleNav(label)}>
              <Icon size={19} aria-hidden="true" /><span>{label}</span>
            </button>;
          })}
        </nav>
        <div className="workspace-rail-actions">
          {context.canWrite && page !== 'Mes actions' && <button type="button" className="button button-outline" onClick={() => setShowAction(true)}><Plus size={17}/> Action</button>}
          {page !== 'Incidents & NC' && <button type="button" className="button button-primary" onClick={() => handleNav('Signaler')}><CircleAlert size={17}/> Signaler</button>}
        </div>
      </aside>}
      <main id="workspace-content" className="workspace-body">

      {!context ? <section className="module-page workspace-unavailable" aria-live="polite"><div className="panel"><h1>{workspace.loading?'Ouverture de votre espace…':workspace.needsLogin?'Connexion requise':'Votre espace est indisponible'}</h1><p>{workspace.loading?'Vérification de la connexion et de vos accès.':workspace.error||'Aucune organisation accessible. Contactez l’administrateur de la plateforme.'}</p>{!workspace.loading&&<div className="document-commands">{workspace.needsLogin?<a className="button button-primary" href="/auth/login">Se connecter</a>:<button type="button" className="button button-primary" onClick={workspace.refresh}>Réessayer</button>}<a className="button button-outline" href="/demo">Essayer la démonstration</a><a className="button button-outline" href="/admin">Administration de la plateforme</a></div>}</div></section> : page === 'Vue d’ensemble' ? <OverviewPage key={`${context?.tenant.id||'loading'}.${activeSite}`} reload={overviewRevision} context={context} siteName={activeSite} onNavigate={handleNav} onOpenReport={id=>{setReportToOpen(id);setPage('Incidents & NC');}} onOpenAction={title=>{setGlobalActionSearch(title);setPage('Mes actions');}} onActionChanged={workspace.refreshActions} onOpenHlsDiagnostic={(diagnosticId,clauseId,siteId)=>{setHlsSourceToOpen({diagnosticId,clauseId});setActiveSite(context.sites.find(site=>site.id===siteId)?.name||activeSite);setPage('Diagnostic HLS');}} /> : page==='Sécurité alimentaire' ? demoMode ? <div className="module-page planned-module"><h1>Produits alimentaires · ISO 22000</h1><p>Ce registre ne contient pas de données fictives. Connectez-vous à un espace de développement réel pour le configurer.</p></div> : context ? <FoodSafetyProductsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} initialProductId={foodSafetyProductToOpen} initialHazardId={foodSafetyHazardToOpen} onInitialProductOpened={()=>setFoodSafetyProductToOpen(undefined)} onInitialHazardOpened={()=>setFoodSafetyHazardToOpen(undefined)} initialLabPlanId={foodSafetyPlanToOpen} initialLabResultId={foodSafetyLabResultToOpen} initialPrerequisiteRecordId={foodSafetyPrerequisiteRecordToOpen} onInitialLabOpened={()=>{setFoodSafetyPlanToOpen(undefined);setFoodSafetyLabResultToOpen(undefined);}} onInitialPrerequisiteOpened={()=>setFoodSafetyPrerequisiteRecordToOpen(undefined)} /> : <div className="module-page"><p>Chargement du registre des produits alimentaires…</p></div> : page==='Environnement' ? <EnvironmentalPermitsPage key={`${context.tenant.id}.${activeSite}.${permitToOpen||'list'}`} initialPermitId={permitToOpen} context={context} siteName={activeSite} /> : page==='Contexte' ? context ? <ContextAnalysisPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} /> : <div className="module-page"><p>Chargement du registre du contexte…</p></div> : page==='Diagnostic HLS' ? context ? <HlsDiagnosticsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onActionsChanged={workspace.refreshActions} initialAuditSeed={auditDiagnosticSeed} onAuditSeedConsumed={()=>setAuditDiagnosticSeed(null)} initialDiagnosticId={hlsSourceToOpen?.diagnosticId} initialClauseId={hlsSourceToOpen?.clauseId} onInitialClauseOpened={()=>setHlsSourceToOpen(null)} /> : <div className="module-page"><p>Chargement du diagnostic…</p></div> : page==='Compétences & formations' ? context ? <CompetenciesPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} /> : <div className="module-page"><p>Chargement du registre des compétences…</p></div> : page==='Équipements & étalonnages' ? context ? <EquipmentPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onActionsChanged={workspace.refreshActions} /> : <div className="module-page"><p>Chargement du registre des équipements…</p></div> : page==='Satisfaction' ? context ? <SatisfactionPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} /> : <div className="module-page"><p>Chargement des enquêtes…</p></div> : page==='Santé au travail SST' ? context ? <SafetyHealthPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} /> : <div className="module-page"><p>Chargement du suivi de santé au travail…</p></div> : page==='Entreprises extérieures SST' ? context ? <SafetyContractorsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onDocuments={()=>setPage('Documents')} /> : <div className="module-page"><p>Chargement des entreprises extérieures…</p></div> : page==='Participation SST' ? context ? <SafetyParticipationPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onActionsChanged={workspace.refreshActions} /> : <div className="module-page"><p>Chargement du registre de participation SST…</p></div> : page==='Exercices d’urgence SST' ? context ? <SafetyExercisesPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onActionsChanged={workspace.refreshActions} /> : <div className="module-page"><p>Chargement des exercices SST…</p></div> : page==='Fiches de sécurité SST' ? context ? <SafetySdsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onDocuments={()=>setPage('Documents')} /> : <div className="module-page"><p>Chargement du registre des FDS…</p></div> : page==='Équipements de protection SST' ? context ? <SafetyPpePage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} /> : <div className="module-page"><p>Chargement du registre EPI…</p></div> : page==='Visiteurs & entreprises SST' ? context ? <SafetyVisitorsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onContractors={()=>setPage('Entreprises extérieures SST')} /> : <div className="module-page"><p>Chargement du registre des visites SST…</p></div> : page==='Permis de travail SST' ? context ? <SafetyWorkPermitsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} /> : <div className="module-page"><p>Chargement des permis SST…</p></div> : page==='Indicateurs SST' ? context ? <SafetyMetricsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onOpenReports={()=>setPage('Incidents & NC')} /> : <div className="module-page"><p>Chargement des indicateurs SST…</p></div> : page==='Conformité' ? context ? <ObligationsPage demo={demoMode} key={`${context.tenant.id}.${activeSite}.${obligationToOpen||'list'}`} initialObligationId={obligationToOpen} context={context} siteName={activeSite} onActionsChanged={workspace.refreshActions} /> : <div className="module-page"><p>Chargement du registre des obligations…</p></div> : (page==='Risques'||page==='Risques SST'||page==='Cartographie anticorruption') ? context ? <RisksPage key={`${context.tenant.id}.${activeSite}.${riskToOpen||'list'}`} initialRiskId={riskToOpen} initialCategory={page==='Cartographie anticorruption'?'corruption':page==='Risques SST'?'safety':undefined} context={context} siteName={activeSite} onActionsChanged={workspace.refreshActions} onSafetyMetrics={page==='Risques SST'?()=>setPage('Indicateurs SST'):undefined} /> : <div className="module-page"><p>Chargement du registre des risques…</p></div> : page==='Audits' ? context ? <AuditsPage key={`${context.tenant.id}.${activeSite}`} initialAuditId={auditToOpen} onInitialAuditOpened={()=>setAuditToOpen(undefined)} context={context} siteName={activeSite} onOpenReport={id=>{setReportToOpen(id);setPage('Incidents & NC');}} onOpenDiagnostic={seed=>{setAuditDiagnosticSeed(seed);const site=context.sites.find(item=>item.id===seed.siteId);setActiveSite(site?.name||'Tous les sites');setPage('Diagnostic HLS');}} /> : <div className="module-page"><p>Chargement des audits…</p></div> : page==='Incidents & NC' ? context ? <ReportsPage demo={demoMode} key={`${context.tenant.id}.${reportToOpen || "list"}`} initialReportId={reportToOpen} openNewReport={openReportForm} onNewReportOpened={()=>setOpenReportForm(false)} onOpenAudit={id=>{setAuditToOpen(id);setPage('Audits');}} onOpenRisk={id=>{setRiskToOpen(id);setPage('Risques');}} context={context} siteName={activeSite} onActionsChanged={workspace.refreshActions} /> : <div className="module-page"><p>Chargement de vos signalements…</p></div> : page==='Documents' ? context ? <DocumentsPage demo={demoMode} key={`${context.tenant.id}.${activeSite}.${documentToOpen||'list'}`} context={context} siteName={activeSite} initialDocumentId={documentToOpen} /> : <div className="module-page"><p>Chargement de votre espace documentaire…</p></div> : page==='Processus' ? <ProcessesPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} initialProcessId={processToOpen} onInitialProcessOpened={()=>setProcessToOpen(undefined)} onRisk={id=>{setRiskToOpen(id);setPage('Risques');}} onDocuments={id=>{setDocumentToOpen(id);setPage('Documents');}} /> : page==='Anticorruption' ? <EthicsPage key={`${context.tenant.id}.${activeSite}`} context={context} siteName={activeSite} onRisks={()=>setPage('Cartographie anticorruption')} onActionsChanged={workspace.refreshActions} onOpenComplaintReport={id=>{setReportToOpen(id);setPage('Incidents & NC');}} /> : page==='Mes actions' ? <ActionsPage key={`${context.tenant.id}.${activeSite}.${globalActionSearch}`} context={context} siteName={activeSite} revision={overviewRevision} initialSearch={globalActionSearch} onCreate={()=>setShowAction(true)} onChanged={workspace.refreshActions} onOpenReport={id=>{setReportToOpen(id);setPage('Incidents & NC');}} onOpenHlsDiagnostic={(diagnosticId,clauseId,siteId)=>{setHlsSourceToOpen({diagnosticId,clauseId});setActiveSite(context.sites.find(site=>site.id===siteId)?.name||activeSite);setPage('Diagnostic HLS');}} /> : <div className="module-page"><div className="panel planned-module"><h1>{page}</h1><p>Ce module fait partie de la prochaine étape du déploiement.</p><button className="button" onClick={()=>setPage('Vue d’ensemble')}>Retour à la vue d’ensemble</button></div></div>}
      </main>
    </div>

    {showAction && <div className="modal-backdrop" onClick={()=>setShowAction(false)}><div onClick={event=>event.stopPropagation()}><GuidedForm className="modal action-modal" title="Créer une action" description={actionDraft?'L’action sera reliée à l’écart alimentaire sélectionné.':'Reliez chaque action à son origine pour garder une traçabilité complète.'} busy={workspace.pending} onCancel={()=>{setShowAction(false);setActionDraft(null);}} submitLabel="Créer l’action" submittingLabel="Enregistrement…" onSubmit={event=>{event.preventDefault();const form=new FormData(event.currentTarget);void addAction({title:form.get('title'),ownerId:form.get('ownerId'),priority:form.get('priority'),siteId:form.get('siteId'),dueDate:form.get('dueDate'),origin:form.get('origin'),sourceKind:form.get('sourceKind'),sourceId:form.get('sourceId')});}}><WizardPage title="Informations de l’action" description="Définissez le résultat attendu, son responsable et son site."><input type="hidden" name="origin" value={actionDraft?.origin||'Saisie manuelle'}/><input type="hidden" name="sourceKind" value={actionDraft?.sourceKind||''}/><input type="hidden" name="sourceId" value={actionDraft?.sourceId||''}/><label className="field-label">Intitulé de l’action<input name="title" required defaultValue={actionDraft?.title||''} placeholder="Ex. Mettre à jour la procédure de contrôle" autoFocus /></label><div className="field-pair"><label className="field-label">Responsable<select name="ownerId" required defaultValue={context?.actor.id}>{context?.members.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label className="field-label">Priorité<select name="priority" defaultValue="normal"><option value="normal">Normale</option><option value="high">Haute</option></select></label></div><label className="field-label">Site<select name="siteId" required defaultValue={actionDraft?.siteId||context?.sites.find(site=>site.name===activeSite)?.id || context?.sites[0]?.id}>{context?.sites.map(site=><option key={site.id} value={site.id}>{site.name}</option>)}</select></label><label className="field-label">Échéance<input name="dueDate" type="date" /></label></WizardPage></GuidedForm></div></div>}
    {context&&discussion?.tenantId===context.tenant.id&&<ActionDiscussion key={`${context.tenant.id}.${discussion.actionId}`} context={context} actionId={discussion.actionId} targetType={discussion.targetType} title={discussion.title} onClose={()=>setDiscussion(null)}/>}
    {toast && <div className="toast"><CheckCheck size={16}/>{toast}</div>}
  </div>;
}

