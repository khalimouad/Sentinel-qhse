'use client';

import RecordWorkspace from './ui/RecordWorkspace';
import { RegisterExport, RegisterPagination } from './ui/RegisterControls';
import { useCallback,useEffect,useId,useRef,useState } from 'react';
import { Check,Clock3,Plus,Search,ShieldCheck,X } from 'lucide-react';
import type { Action,CauseTreeNode,Ishikawa,Report,ReportCommand,ReportDetail,ReportEvent,ReportKind,ReportStatus,WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import AttachmentsPanel from './AttachmentsPanel';
import ActionDiscussion from './ActionDiscussion';
import ActionEffectiveness from './ActionEffectiveness';
import GuidedForm, { WizardPage } from './ui/GuidedForm';
import ChoiceCards from './ui/ChoiceCards';
import { downloadRegisterCsv } from '../lib/register-csv.mjs';
import { downloadReportHistoryCsv } from '../lib/report-history-csv.mjs';
import {formatUtcDateTime,formatUtcDateTimePrecise} from '../lib/date-format';

const kinds:Record<ReportKind,string>={ incident:'Incident',near_miss:'Presque-accident',nonconformity:'Non-conformité',complaint:'Réclamation' };
const causeFamilies=[['people','Main-d’œuvre'],['methods','Méthodes'],['machines','Machines'],['materials','Matières'],['environment','Milieu'],['measurement','Mesures']] as const;
const states:Record<ReportStatus,string>={ reported:'Déclaré',in_analysis:'En analyse',action_plan:'Plan d’actions',effectiveness_review:'Vérification d’efficacité',closed:'Clôturé' };
const severities={ low:'Faible',medium:'Modérée',high:'Élevée',critical:'Critique' };
const errorMessage=(e:unknown)=>e instanceof Error ? e.message : 'L’opération a échoué.';
export default function ReportsPage({ context,siteName,onActionsChanged,initialReportId,openNewReport,onNewReportOpened,onOpenAudit,onOpenRisk,demo=false }: { context:WorkspaceContext;siteName:string;onActionsChanged:()=>Promise<void>;initialReportId?:string;openNewReport?:boolean;onNewReportOpened?:()=>void;onOpenAudit?:(id:string)=>void;onOpenRisk?:(id:string)=>void;demo?:boolean }) {
  const tenant=context.tenant.id;
  const [reports,setReports]=useState<Report[]>([]);
  const [page,setPage]=useState(0);
  const [total,setTotal]=useState(0);
  const [detail,setDetail]=useState<ReportDetail|null>(null);
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('');
  const [loading,setLoading]=useState(true);
  const [pending,setPending]=useState(false);
  const [fileBusy,setFileBusy]=useState(false);
  const [analysisDirty,setAnalysisDirty]=useState(false);
  const [error,setError]=useState('');
  const [form,setForm]=useState<'report'|'action'|null>(null);
  const [ignoreSuggestionOpen,setIgnoreSuggestionOpen]=useState(false);
  const [ignoreSuggestionReason,setIgnoreSuggestionReason]=useState('');
  const defaultReportSite=context.sites.find(site=>site.name===siteName)?.id||context.sites[0]?.id||'';
  useEffect(()=>{if(!openNewReport)return;setReportKind('nonconformity');setSafetyRelated(false);setReportSiteId(defaultReportSite);setSupplierSearch('');setForm('report');setError('');onNewReportOpened?.();},[openNewReport,defaultReportSite,onNewReportOpened]);
  const [reportKind,setReportKind]=useState<ReportKind>('nonconformity');
  const [safetyRelated,setSafetyRelated]=useState(false);
  const [reportSiteId,setReportSiteId]=useState(defaultReportSite);
  const [suppliers,setSuppliers]=useState<{id:string;title:string}[]>([]);
  const [supplierSearch,setSupplierSearch]=useState('');
  const [history,setHistory]=useState<{items:ReportEvent[];nextCursor:string|null}|null>(null);
  const [historyLoading,setHistoryLoading]=useState(false);
  const [historyExportBusy,setHistoryExportBusy]=useState(false);
  const [decisionCommand,setDecisionCommand]=useState<ReportCommand|null>(null);
  const [decisionNote,setDecisionNote]=useState('');
  const decisionReturnFocus=useRef<HTMLElement|null>(null);
  const [causeTreeDraft,setCauseTreeDraft]=useState<CauseTreeNode[]>([]);
  const [ishikawaDraft,setIshikawaDraft]=useState<Ishikawa>({});
  const [discussion,setDiscussion]=useState<{id:string;title:string;targetType?:'report'}|null>(null);
  const [verificationAction,setVerificationAction]=useState<Action|null>(null);
  const selection=useRef(0);
  const listScope=useRef('');
  listScope.current=`${tenant}|${siteName}|${search}|${status}|${page}`;
  const report=detail?.report;
  const reportStageIndex=report?Object.keys(states).indexOf(report.status):-1;
  const reportGuidance=report&&detail?(()=>{
    if(analysisDirty) return {title:'Analyse modifiée · enregistrement requis',text:'Des changements ne sont pas encore enregistrés. Enregistrez l’analyse avant de poursuivre le traitement.'};
    const assignmentsReady=!!report.ownerId&&!!report.verifierId&&report.ownerId!==report.verifierId;
    const analysisReady=!!report.rootCause.trim()&&!!report.correction.trim()&&(!report.safetyRelated||report.causeTree.length>0);
    const openActions=detail.actions.filter(action=>action.status!=='closed').length;
    if(report.status==='reported') return {title:'Prochaine étape · démarrer l’analyse',text:assignmentsReady?'Les rôles sont attribués. Un responsable habilité peut démarrer l’analyse.':'Désignez un responsable et un vérificateur différents pour activer le démarrage de l’analyse.'};
    if(report.status==='in_analysis') return {title:'Prochaine étape · préparer le plan d’actions',text:analysisReady?'La cause et la correction sont renseignées. Un responsable habilité peut ouvrir le plan d’actions.':`Complétez ${!report.rootCause.trim()?'la cause racine':''}${!report.rootCause.trim()&&!report.correction.trim()?' et ':''}${!report.correction.trim()?'la correction immédiate':''}${report.safetyRelated&&!report.causeTree.length?`${!report.rootCause.trim()||!report.correction.trim()?' et ':''}l’arbre des causes SST`:''} pour poursuivre.`};
    if(report.status==='action_plan') return {title:'Prochaine étape · demander la vérification d’efficacité',text:!analysisReady?'La cause racine et la correction immédiate doivent rester renseignées avant la vérification.':!detail.actions.length?'Créez au moins une action corrective liée avant de demander la vérification.':openActions?`${openActions} action${openActions>1?'s restent':' reste'} ouverte${openActions>1?'s':''}. Clôturez toutes les actions liées avant de demander la vérification.`:'Toutes les actions liées sont clôturées. Le responsable habilité peut demander la vérification.'};
    if(report.status==='effectiveness_review') return report.verifierId===context.actor.id?{title:'Vérification · confirmer ou renvoyer',text:'Vérifiez les éléments et les pièces jointes. La clôture ou le renvoi au plan d’actions exige une justification.'}:{title:'En attente du vérificateur désigné',text:`La vérification et la décision sont réservées à ${context.members.find(member=>member.id===report.verifierId)?.name||'la personne désignée'}.`};
    return {title:'Signalement clôturé',text:'Le traitement est terminé. Une réouverture par un responsable habilité demande une justification.'};
  })():null;
  const acceptedSuggestionAction=detail?.auditActionSuggestionDetail?.decision==='accepted'?detail.actions.find(action=>action.id===detail.auditActionSuggestionDetail?.actionId):undefined;
  useEffect(()=>{setCauseTreeDraft(report?.causeTree||[]);setIshikawaDraft(report?.ishikawa||{});},[report?.id,report?.revision]);
  useEffect(()=>{setIgnoreSuggestionOpen(false);setIgnoreSuggestionReason('');},[report?.id]);
  const name=(id:string|null)=>context.members.find(member=>member.id===id)?.name || 'À désigner';
  const eligible=report ? context.documentReviewers[report.siteId] || [] : [];
  const loadList=useCallback(async(signal?:AbortSignal)=>{
    const scope=`${tenant}|${siteName}|${search}|${status}|${page}`;
    const params=new URLSearchParams({ search,limit:'25',offset:String(page*25) });
    const site=context.sites.find(item=>item.name===siteName);
    if(site) params.set('siteId',site.id);
    if(status) params.set('status',status);
    const result=await api<{ items:Report[];total:number }>(`reports?${params}`,tenant,{ signal });
    if(!signal?.aborted&&listScope.current===scope) {setReports(result.items);setTotal(result.total);if(page>0&&page*25>=result.total)setPage(Math.max(0,Math.ceil(result.total/25)-1));}
  },[tenant,context.sites,siteName,search,status,page]);
  useEffect(()=>{
    const controller=new AbortController(); setLoading(true); setError('');
    const timer=setTimeout(()=>{ void loadList(controller.signal).catch(e=>{if(!controller.signal.aborted) setError(errorMessage(e));}).finally(()=>{if(!controller.signal.aborted) setLoading(false);}); },200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[loadList]);
  useEffect(()=>{selection.current++;setDetail(null);setHistory(null);setHistoryLoading(false);setForm(null);setAnalysisDirty(false);setDiscussion(null);setVerificationAction(null);setPage(0);},[siteName]);
  useEffect(()=>()=>{selection.current++;},[]);
  useEffect(()=>{
    if(form!=='report'||reportKind!=='complaint'||!context.canWrite||!reportSiteId){setSuppliers([]);return;}
    const controller=new AbortController();setSuppliers([]);
    void api<{items:{id:string;title:string}[]}>(`ethics?kind=third_party&partyType=supplier&siteId=${encodeURIComponent(reportSiteId)}&search=${encodeURIComponent(supplierSearch)}&limit=100`,tenant,{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setSuppliers(result.items);})
      .catch(()=>{if(!controller.signal.aborted)setError('La liste des fournisseurs de ce site est indisponible.');});
    return()=>controller.abort();
  },[context.canWrite,form,reportKind,reportSiteId,tenant,supplierSearch]);
  const openReport=useCallback(async(id:string)=>{
    const request=++selection.current;setError('');setHistory(null);setHistoryLoading(false);setDetail(null);setAnalysisDirty(false);
    try{const saved=await api<ReportDetail>(`reports/${id}`,tenant);if(request===selection.current) setDetail(saved);}
    catch(e){if(request===selection.current) setError(errorMessage(e));}
  },[tenant]);
  async function loadHistory(reset=false){
    if(!report||historyLoading)return;
    const request=selection.current;const cursor=reset?null:history?.nextCursor||null;setHistoryLoading(true);
    try{const query=cursor?`?cursor=${encodeURIComponent(cursor)}`:'';const page=await api<{items:ReportEvent[];nextCursor:string|null}>(`reports/${report.id}/history${query}`,tenant);if(request===selection.current)setHistory(current=>reset?page:current?{items:[...current.items,...page.items.filter(event=>!current.items.some(existing=>existing.id===event.id))],nextCursor:page.nextCursor}:page);}
    catch(e){if(request===selection.current)setError(errorMessage(e));}
    finally{if(request===selection.current)setHistoryLoading(false);}
  }
  async function exportFullHistory(){
    if(!report||pending||fileBusy||historyLoading||historyExportBusy)return;
    const request=selection.current;let cursor:string|null=null;const events:ReportEvent[]=[];setHistoryExportBusy(true);setPending(true);setError('');
    try{
      do{
        const query:string=cursor?`?cursor=${encodeURIComponent(cursor)}`:'';
        const page:{items:ReportEvent[];nextCursor:string|null}=await api<{items:ReportEvent[];nextCursor:string|null}>(`reports/${report.id}/history${query}`,tenant);
        if(request!==selection.current)return;
        events.push(...page.items);
        if(events.length>100000)throw new Error('L’historique dépasse 100 000 événements. Aucun fichier partiel n’a été créé.');
        cursor=page.nextCursor;
      }while(cursor);
      if(request===selection.current)downloadReportHistoryCsv(report,events,context.members,detail?.actions||[]);
    }catch(e){if(request===selection.current)setError(errorMessage(e));}
    finally{setHistoryExportBusy(false);setPending(false);}
  }
  useEffect(()=>{if(initialReportId)void openReport(initialReportId);},[initialReportId,openReport]);
  async function mutate(path:string,input:unknown,method='POST',changesActions=false):Promise<boolean>{
    if(pending||fileBusy)return false;const request=++selection.current;setHistory(null);setHistoryLoading(false);setPending(true);setError('');
    try{
      const saved=await api<ReportDetail>(path,tenant,{method,body:JSON.stringify(input)});
      if(request===selection.current){
        setDetail(saved);setForm(null);setHistory(null);setAnalysisDirty(false);
        await loadList().catch(()=>setError('Enregistrement effectué. Actualisez la liste pour la recharger.'));
      }
      if(changesActions)await onActionsChanged().catch(()=>{if(request===selection.current)setError('Action enregistrée. Actualisez le plan d’actions pour le recharger.');});
      return true;
    }catch(e){
      if(request!==selection.current)return false;
      setHistory(null);setHistoryLoading(false);
      if(report){try{const refreshed=await api<ReportDetail>(`reports/${report.id}`,tenant);if(request===selection.current)setDetail(refreshed);}catch{}}
      if(request===selection.current)setError(errorMessage(e));
      return false;
    }finally{setPending(false);}
  }
  async function decide(command:ReportCommand){
    if(!report||pending||fileBusy)return;
    if(analysisDirty){setError('Enregistrez l’analyse avant de poursuivre.');return;}
    if(['close','return_for_action','reopen'].includes(command)){
      decisionReturnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;setDecisionNote('');setDecisionCommand(command);return;
    }
    if(!window.confirm('Confirmer le passage à l’étape suivante ?'))return;
    await mutate(`reports/${report.id}/decisions`,{revision:report.revision,command});
  }
  async function submitDecisionNote(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(!report||!decisionCommand||!decisionNote.trim())return;
    const saved=await mutate(`reports/${report.id}/decisions`,{revision:report.revision,command:decisionCommand,note:decisionNote.trim()});
    if(saved)closeDecisionNote();
  }
  function closeDecisionNote(){setDecisionCommand(null);setDecisionNote('');requestAnimationFrame(()=>decisionReturnFocus.current?.focus());}
  async function toggleAction(action:Action){
    if(!report||pending||fileBusy||analysisDirty)return;
    if(action.status==='closed'&&!window.confirm('Rouvrir cette action ? Cela réouvrira aussi le signalement s’il est clôturé ou en vérification.'))return;
    const request=++selection.current;let changed=false;setHistory(null);setHistoryLoading(false);setPending(true);setError('');
    try{
      await api<Action>(`actions/${action.id}`,tenant,{method:'PATCH',body:JSON.stringify({version:action.version,status:action.status==='open'?'closed':'open'})});
      changed=true;const refreshed=await api<ReportDetail>(`reports/${report.id}`,tenant);
      if(request===selection.current){setDetail(refreshed);setHistory(null);await loadList();}await onActionsChanged();
    }catch(e){if(request===selection.current){setHistory(null);setHistoryLoading(false);try{const refreshed=await api<ReportDetail>(`reports/${report.id}`,tenant);if(request===selection.current)setDetail(refreshed);}catch{}if(request===selection.current)setError(changed?'Action enregistrée. Actualisez les données pour vérifier son statut.':errorMessage(e));}}
    finally{setPending(false);}
  }
  async function refreshFiles(){
    if(!report)return;const request=++selection.current;setHistory(null);setHistoryLoading(false);
    const saved=await api<ReportDetail>(`reports/${report.id}`,tenant);
    if(request===selection.current){setDetail(saved);setHistory(null);await loadList();}
  }
  async function exportFiltered(){
    setPending(true);setError('');
    try{const params=new URLSearchParams({search});const site=context.sites.find(item=>item.name===siteName);if(site)params.set('siteId',site.id);if(status)params.set('status',status);
      const result=await api<{items:Report[];total:number}>(`reports/export?${params}`,tenant);downloadRegisterCsv('reports',result.items);
    }catch(e){setError(errorMessage(e));}finally{setPending(false);}
  }
  return <div className="module-page reports-page">
    <div className="module-header"><div><div className="eyebrow"><span className="live-dot"/> SOCLE COMMUN · AMÉLIORATION CONTINUE</div><h1>Incidents & non-conformités</h1><p className="welcome-sub">Déclarer, comprendre les causes, agir et vérifier l’efficacité.</p></div><button className="button button-primary" disabled={pending||fileBusy||!context.sites.length} onClick={()=>{setReportKind('nonconformity');setSafetyRelated(false);setReportSiteId(defaultReportSite);setSupplierSearch('');setForm('report');setError('');}}><Plus size={15}/> Déclarer</button></div>
    {!context.canWrite&&<p className="report-privacy">Vous pouvez déclarer un événement et suivre vos propres signalements. Les responsables habilités traitent leur analyse et leur clôture.</p>}
    {fileBusy&&<p className="attachments-progress" role="status">Une opération sur les pièces jointes est en cours.</p>}
    {error&&<p className="document-error" role="alert">{error}</p>}
    <RecordWorkspace recordId={report?.id}>
      <section className="triage-register" aria-label="Liste des signalements">
        <div className="register-filter-bar">
          <label className="register-search">Rechercher<input type="search" value={search} onChange={event => {setSearch(event.target.value);setPage(0);}} placeholder="Titre du signalement" /></label>
          <label className="register-filter">Statut<select value={status} onChange={event => {setStatus(event.target.value);setPage(0);}}><option value="">Tous</option>{Object.entries(states).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <RegisterExport disabled={loading || pending || fileBusy || !total} onExport={() => void exportFiltered()} />
        </div>
        {loading ? <p className="register-message" role="status">Chargement des signalements…</p> : reports.length ? <ul className="triage-records">
          {reports.map(item => <li key={item.id}>
            <button type="button" data-record-id={item.id} aria-current={report?.id === item.id ? 'true' : undefined} disabled={pending || fileBusy} className="triage-record" onClick={() => {if (report?.id !== item.id) void openReport(item.id);}}>
              <span><strong>{item.title}</strong><small>{kinds[item.kind]} · {item.siteName}</small></span>
              <span className="triage-record-tags"><span className="record-status">{severities[item.severity]}</span><span className="record-status">{states[item.status]}</span></span>
            </button>
          </li>)}
        </ul> : <p className="register-message">Aucun signalement accessible dans ce périmètre.</p>}
        <RegisterPagination total={total} page={page} size={25} busy={loading || pending || fileBusy} onChange={setPage} />
      </section>
      <section className="panel document-detail" aria-label="Détail du signalement">
        {!report||!detail?<div className="document-start"><ShieldCheck size={32}/><h2>De la déclaration à la prévention</h2><p>Déclarez un événement ou sélectionnez un signalement pour suivre son traitement.</p><div className="document-flow">Déclaration → Analyse → Actions → Efficacité → Clôture</div></div>:<>
          <div className="document-title"><div><span className="section-kicker">{kinds[report.kind]} · {report.siteName}</span><h2>{report.title}</h2></div><span className={`document-status ${report.status==='closed'?'status-published':''}`}>{states[report.status]}</span></div>
          <nav className="report-stepper-wrap" aria-label="Progression du signalement"><ol className="report-stepper">{Object.entries(states).map(([value,label],index)=><li key={value} className={index<reportStageIndex?'step-complete':index===reportStageIndex?'step-current':'step-upcoming'} aria-current={index===reportStageIndex?'step':undefined}><span className="report-step-marker">{index<reportStageIndex?<Check size={13}/>:index+1}</span><span>{label}</span></li>)}</ol></nav>
          {!context.canWrite&&<p className="report-stepper-note">Consultation seule · l’étape est mise à jour par les responsables habilités.</p>}
          {reportGuidance&&<aside className="report-next-step report-decision-panel" aria-label="Guide de traitement">
            <h3>{reportGuidance.title}</h3><p>{reportGuidance.text}</p>
            <div className="document-commands">
            {context.canWrite&&report.status==='reported' &&<button className="button button-primary" disabled={pending||fileBusy||analysisDirty||!report.ownerId||!report.verifierId} onClick={()=>void decide('start_analysis')}>Démarrer l’analyse</button>}
            {context.canWrite&&report.status==='in_analysis'&&<button className="button button-primary" disabled={pending||fileBusy||analysisDirty||!report.rootCause.trim()||!report.correction.trim()||(report.safetyRelated&&!report.causeTree.length)} onClick={()=>void decide('plan_actions')}>Ouvrir le plan d’actions</button>}
            {context.canWrite&&report.status==='action_plan'&&<>{(!detail.auditSource||detail.auditActionSuggestionDecision==='ignored')&&<button className="button" disabled={pending||fileBusy||analysisDirty} onClick={()=>{setForm('action');setError('');}}><Plus size={14}/> {detail.auditActionSuggestionDecision==='ignored'?'Reprendre et créer l’action':'Action corrective'}</button>}<button className="button button-primary" disabled={pending||fileBusy||analysisDirty||!detail.actions.length||detail.actions.some(action=>action.status!=='closed')} onClick={()=>void decide('request_review')}>Demander la vérification d’efficacité</button></>}
            {context.canWrite&&report.status==='effectiveness_review'&&report.verifierId===context.actor.id&&<><button className="button" disabled={pending||fileBusy} onClick={()=>void decide('return_for_action')}>Actions non efficaces</button><button className="button button-primary" disabled={pending||fileBusy} onClick={()=>void decide('close')}><ShieldCheck size={14}/> Confirmer l’efficacité et clôturer</button></>}
            {context.canWrite&&report.status==='closed'&&<button className="button" disabled={pending||fileBusy} onClick={()=>void decide('reopen')}>Rouvrir le signalement</button>}
            </div>
          </aside>}
          <div className="report-facts"><span>Survenu le <b>{new Date(report.occurredAt).toLocaleString('fr-FR')}</b></span><span>Déclaré par <b>{name(report.reportedBy)}</b></span><span>Gravité <b>{severities[report.severity]}</b></span>{report.safetyRelated&&<span>SST <b>{report.safetyOutcome==='near_miss'?'Presque-accident':report.safetyOutcome==='lost_time'?'Arrêt de travail':report.safetyOutcome==='fatal'?'Décès':report.safetyOutcome==='medical_treatment'?'Soins médicaux':'Premiers soins'} · {report.safetyWorkUnit} · {report.affectedPersons} personne(s) touchée(s) · {report.lostWorkDays} jour(s) perdu(s)</b></span>}{report.supplierName&&<span>Fournisseur <b>{report.supplierName}</b></span>}</div><p className="document-content">{report.description}</p>
          {detail.auditSource&&<section className="report-linked-actions" aria-label="Origine du constat"><h3>Origine du constat</h3><div><span><b>{detail.auditSource.title}</b><small>{detail.auditSource.standard} · Clause {detail.auditSource.clause}</small></span><button type="button" className="button button-outline" disabled={pending||fileBusy} onClick={()=>onOpenAudit?.(detail.auditSource!.auditId)}>Ouvrir l’audit source</button></div></section>}
          {context.canWrite&&['reported','in_analysis','action_plan'].includes(report.status)?<form key={`${report.id}-${report.revision}`} className="report-analysis" onChange={()=>setAnalysisDirty(true)} onSubmit={e=>{
            e.preventDefault();const values=new FormData(e.currentTarget);
            void mutate(`reports/${report.id}/analysis`,{revision:report.revision,ownerId:String(values.get('ownerId')),verifierId:String(values.get('verifierId')),correction:String(values.get('correction')),rootCause:String(values.get('rootCause')),fiveWhys:values.getAll('why').map(String).map(value=>value.trim()).filter(Boolean),ishikawa:Object.fromEntries(causeFamilies.map(([key])=>[key,(ishikawaDraft[key]||'').trim()])),costAmount:String(values.get('costAmount')),currency:String(values.get('currency')),...(report.safetyRelated?{causeTree:causeTreeDraft}:{})},'PATCH');
          }}><fieldset disabled={pending||fileBusy}><h3>Analyse & traitement</h3>{demo&&<p className="attachments-hint">Pour jouer la vérification avec ce compte, choisissez {context.actor.name} comme vérificateur et une autre personne comme responsable.</p>}<div className="field-pair"><label className="field-label">Responsable<select name="ownerId" defaultValue={report.ownerId||''} required><option value="" disabled>Choisir</option>{eligible.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label><label className="field-label">Vérificateur d’efficacité<select name="verifierId" defaultValue={report.verifierId||''} required><option value="" disabled>Choisir une autre personne</option>{eligible.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label></div>
            <label className="field-label">Correction immédiate<textarea name="correction" maxLength={4000} rows={3} defaultValue={report.correction}/></label><details className="report-whys"><summary>Analyse des causes : les 5 pourquoi</summary>{Array.from({length:5},(_,i)=><label key={i} className="field-label">Pourquoi {i+1} ?<input name="why" maxLength={1000} defaultValue={report.fiveWhys[i]||''}/></label>)}</details><details className="report-whys"><summary>Diagramme d’Ishikawa · explorer les 6 familles</summary><p className="attachments-hint">Décrivez les causes potentielles par famille. Le schéma se met à jour pendant la saisie; seule la sauvegarde de l’analyse enregistre ces éléments.</p><div className="ishikawa-editor">{causeFamilies.map(([key,label])=><label key={key} className="field-label">{label}<textarea name={`cause-${key}`} maxLength={1000} rows={2} value={ishikawaDraft[key]||''} onChange={event=>setIshikawaDraft(current=>({...current,[key]:event.target.value}))}/></label>)}</div><IshikawaDiagram title={report.title} causes={ishikawaDraft}/></details>{report.safetyRelated&&<details className="report-whys" open><summary>Arbre des causes · SST</summary><p className="attachments-hint">Créez une cause racine puis reliez chaque cause contributive à sa cause directe. L’arbre est obligatoire avant le plan d’actions.</p><CauseTreeEditor nodes={causeTreeDraft} onChange={setCauseTreeDraft} disabled={pending||fileBusy}/></details>}<label className="field-label">Cause racine retenue<textarea name="rootCause" maxLength={4000} rows={3} defaultValue={report.rootCause}/></label>
            <div className="field-pair"><label className="field-label">Coût de non-qualité<input name="costAmount" inputMode="decimal" required pattern="[0-9]{1,12}([.][0-9]{1,2})?" defaultValue={report.costAmount}/></label><label className="field-label">Devise<select name="currency" defaultValue={report.currency}>{['XOF','XAF','MAD','EUR','USD','GBP'].map(currency=><option key={currency}>{currency}</option>)}</select></label></div><button className="button" disabled={pending||fileBusy}>Enregistrer l’analyse</button></fieldset>
          </form>:<div className="report-read-analysis"><h3>Analyse & traitement</h3><p><b>Responsable :</b> {name(report.ownerId)} · <b>Vérificateur :</b> {name(report.verifierId)}</p><h4>Correction immédiate</h4><p>{report.correction||'À renseigner'}</p><h4>Cause racine</h4><p>{report.rootCause||'Analyse en cours'}</p>{report.fiveWhys.length>0&&<ol>{report.fiveWhys.map((why,i)=><li key={i}>{why}</li>)}</ol>}{report.safetyRelated&&<><h4>Arbre des causes SST</h4>{report.causeTree.length?<ol className="safety-cause-tree">{report.causeTree.map(node=><li key={node.id} style={{marginLeft:`${causeDepth(report.causeTree,node.id)*18}px`}}>{node.cause}</li>)}</ol>:<p>Arbre des causes à compléter avant le plan d’actions.</p>}</>}<h4>Analyse Ishikawa</h4>{causeFamilies.some(([key])=>report.ishikawa?.[key]?.trim())?<IshikawaDiagram title={report.title} causes={report.ishikawa||{}}/>:<p>Aucune cause Ishikawa renseignée.</p>}<p><b>Coût de non-qualité :</b> {report.costAmount} {report.currency}</p></div>}
          <div id="report-evidence"><AttachmentsPanel key={report.id} tenantId={tenant} parentType="report" parentId={report.id} disabled={pending||analysisDirty} onChanged={refreshFiles} onBusyChange={setFileBusy}/></div>
          {analysisDirty&&<p className="attachments-hint">Enregistrez l’analyse avant de gérer les pièces jointes ou de poursuivre le traitement.</p>}
          {detail.auditSource&&(
            detail.auditActionSuggestionDecision==='ignored'?<section className="workflow-suggestion" aria-label="Suggestion traitée"><div><span className="section-kicker">DÉCISION ENREGISTRÉE</span><h3>Suggestion d’action corrective ignorée</h3><p>{detail.auditActionSuggestionDetail?.reason}</p><small>{detail.auditActionSuggestionDetail?.actorName} · {detail.auditActionSuggestionDetail&&formatUtcDateTime(detail.auditActionSuggestionDetail.occurredAt)}</small><p>Un responsable peut reprendre cette suite en créant une action. Le refus initial restera dans l’historique.</p></div></section>
            :detail.auditActionSuggestionDecision==='accepted'?<section className="workflow-suggestion" aria-label="Suggestion acceptée"><div><span className="section-kicker">DÉCISION ENREGISTRÉE</span><h3>Suggestion acceptée</h3><p><b>Signalement :</b> {states[report.status]}.</p>{acceptedSuggestionAction?<p><b>Action :</b> {acceptedSuggestionAction.title} · {acceptedSuggestionAction.status==='closed'?'Clôturée':'En cours'} · échéance {acceptedSuggestionAction.dueDate||'non définie'}.</p>:<p>L’action acceptée n’est pas présente dans la liste actuelle des actions.</p>}<small>{detail.auditActionSuggestionDetail?.actorName} · {detail.auditActionSuggestionDetail&&formatUtcDateTime(detail.auditActionSuggestionDetail.occurredAt)}</small></div>{acceptedSuggestionAction&&<div className="report-event-actions"><button type="button" className="button button-outline" onClick={()=>{const row=document.getElementById(`report-action-${acceptedSuggestionAction.id}`);row?.scrollIntoView({behavior:'smooth',block:'center'});row?.focus();}}>Voir l’action</button><button type="button" className="button button-outline" onClick={()=>setVerificationAction(acceptedSuggestionAction)}>Historique d’efficacité</button><button type="button" className="button button-outline" onClick={()=>setDiscussion({id:acceptedSuggestionAction.id,title:acceptedSuggestionAction.title})}>Commentaires</button></div>}</section>
            :report.status==='action_plan'&&(detail.actions.length>0?<section className="workflow-suggestion" aria-label="Suite déjà engagée"><div><span className="section-kicker">SUITE DÉJÀ ENGAGÉE</span><h3>{detail.actions.length} action{detail.actions.length>1?'s':''} corrective{detail.actions.length>1?'s':''} déjà liée{detail.actions.length>1?'s':''}</h3><p>Consultez les actions et leur état dans la liste du plan ci-dessous avant de décider d’une autre suite.</p></div></section>:<section className="workflow-suggestion" aria-label="Suite proposée"><div><span className="section-kicker">SUITE PROPOSÉE</span><h3>Créer une action corrective</h3><p>Le constat de l’audit est maintenant une non-conformité. L’action pourra traiter la cause relevée et sera reliée à ce dossier.</p><small>Source : {detail.auditSource.standard} · clause {detail.auditSource.clause} · {detail.auditSource.title}</small></div><div className="workflow-suggestion-controls"><div className="report-event-actions"><button type="button" className="button button-primary" disabled={pending||fileBusy||analysisDirty||!context.canWrite} onClick={()=>{setForm('action');setError('');}}>Préparer l’action</button>{context.canWrite&&<button type="button" className="button button-outline" disabled={pending||fileBusy||analysisDirty} onClick={()=>{setIgnoreSuggestionOpen(value=>!value);setIgnoreSuggestionReason('');setError('');}}>{ignoreSuggestionOpen?'Annuler':'Ignorer avec un motif'}</button>}</div>{ignoreSuggestionOpen&&<form className="suggestion-ignore-form" onSubmit={event=>{event.preventDefault();const reason=ignoreSuggestionReason.trim();if(!reason)return;void mutate(`reports/${report.id}/suggestions/audit-corrective-action/ignore`,{reason}).then(saved=>{if(saved){setIgnoreSuggestionOpen(false);setIgnoreSuggestionReason('');}});}}><label className="field-label">Motif de la décision<textarea value={ignoreSuggestionReason} onChange={event=>setIgnoreSuggestionReason(event.target.value)} minLength={1} maxLength={2000} required rows={3} aria-describedby="suggestion-reason-help"/></label><div className="suggestion-ignore-footer"><small id="suggestion-reason-help">{ignoreSuggestionReason.trim().length}/2 000 caractères. Le motif sera conservé dans l’historique.</small><button className="button button-primary" disabled={pending||fileBusy||analysisDirty||!ignoreSuggestionReason.trim()}>{pending?'Enregistrement…':'Confirmer la décision'}</button></div></form>}</div></section>)
          )}
          <div className="document-commands">
            <button className="button button-outline" disabled={pending||fileBusy} onClick={()=>setDiscussion({id:report.id,title:report.title,targetType:'report'})}>Commentaires du signalement</button>
            <button className="button" aria-expanded={history!==null} aria-controls="report-history" disabled={pending||fileBusy||historyLoading} onClick={()=>{if(history!==null){setHistory(null);return;}void loadHistory(true);}}><Clock3 size={14}/> {historyLoading?'Chargement de l’historique…':history!==null?'Masquer l’historique':'Historique'}</button>
          </div>
          <section className="report-linked-actions"><h3>Actions liées au plan unique <span>{detail.actions.length}</span></h3>{detail.actions.length?detail.actions.map(action=><div id={`report-action-${action.id}`} tabIndex={-1} key={action.id}><button className={`check-action ${action.status==='closed'?'checked':''}`} disabled={!context.canWrite||pending||fileBusy||analysisDirty} aria-label={action.status==='open'?'Clôturer l’action':'Rouvrir l’action'} onClick={()=>void toggleAction(action)}>{action.status==='closed'&&<Check size={13}/>}</button><span><b>{action.title}</b><small>{action.ownerName} · {action.dueDate||'Échéance non définie'}</small></span><em>{action.status==='closed'?'Clôturée':'En cours'}</em><button type="button" className="button button-outline" disabled={pending||fileBusy} onClick={()=>setDiscussion({id:action.id,title:action.title})}>Commentaires</button></div>):<p>Aucune action corrective liée pour le moment.</p>}</section>
          {report.effectivenessNote&&<div className="document-decision-note"><b>{report.effectiveness==='effective'?'Efficacité confirmée':'Efficacité non démontrée'}</b><p>{report.effectivenessNote}</p><small>Vérificateur : {name(report.reviewedBy)} · vérifié le {report.reviewedAt&&formatUtcDateTimePrecise(report.reviewedAt)} (UTC)</small></div>}
          <div className="document-evidence"><span>Empreinte des pièces jointes</span><code>{report.attachmentsSha256}</code></div>
          {history!==null&&<div id="report-history" className="document-history" role="log" aria-label="Historique du signalement"><h3>Historique du signalement</h3><button type="button" className="button button-outline" disabled={pending||fileBusy||historyLoading||historyExportBusy} onClick={()=>void exportFullHistory()}>{historyExportBusy?'Préparation de l’export complet…':'Exporter tout l’historique en CSV'}</button>{historyExportBusy&&<p role="status">Récupération de toutes les pages. Aucun fichier ne sera téléchargé si l’export est incomplet.</p>}{history.items.length?history.items.map(event=>{const previousStatus=event.before?.status;const nextStatus=event.after.status;const previousOwner=event.before?.owner_id;const nextOwner=event.after.owner_id;const previousVerifier=event.before?.verifier_id;const nextVerifier=event.after.verifier_id;const personName=(id:unknown)=>id===null||id===undefined?'Non attribué':context.members.find(member=>member.id===id)?.name||'Membre non disponible';const fieldValue=(value:unknown)=>typeof value==='string'?value||'Non renseigné':value===null||value===undefined?'Non renseigné':JSON.stringify(value,null,2);const analysisFields:[string,string][]=[['Cause racine','root_cause'],['Correction immédiate','correction'],['5 pourquoi','five_whys'],['Analyse Ishikawa','ishikawa'],['Arbre des causes SST','cause_tree'],['Montant du coût de non-qualité','cost_amount'],['Devise du coût','currency']];const analysisChanges=event.before?analysisFields.filter(([,key])=>JSON.stringify(event.before?.[key])!==JSON.stringify(event.after[key])).map(([label,key])=>({label,before:fieldValue(event.before?.[key]),after:fieldValue(event.after[key])})):[];const changeNote=String(event.after.last_change_note||'');const actionChangeId=changeNote.startsWith('Statut de l’action corrective modifié : ')?changeNote.slice('Statut de l’action corrective modifié : '.length).trim():null;const changedAction=actionChangeId?detail.actions.find(action=>action.id===actionChangeId):undefined;return <article className="report-event-entry" key={event.id}><b>{event.operation==='SUGGESTION_IGNORED'?'Suggestion d’action corrective ignorée':event.operation==='SUGGESTION_ACCEPTED'?'Suggestion acceptée · action corrective créée':event.operation==='SUGGESTION_ACTION_STATUS'?`Action corrective ${event.after.status==='closed'?'clôturée':'rouverte'}`:actionChangeId?`État d’une action liée modifié${changedAction?` · ${changedAction.title}`:''}`:event.operation==='INSERT'?'Signalement déclaré':changeNote||'Traitement mis à jour'}</b><span>{event.actorName||name(event.actorId)} · {formatUtcDateTimePrecise(event.occurredAt)}</span>{previousOwner!==nextOwner&&<p><b>Responsable :</b> {personName(previousOwner)} → {personName(nextOwner)}</p>}{previousVerifier!==nextVerifier&&<p><b>Vérificateur :</b> {personName(previousVerifier)} → {personName(nextVerifier)}</p>}{analysisChanges.length>0&&<details className="report-analysis-history"><summary>Modifications d’analyse · {analysisChanges.length}</summary>{analysisChanges.map(change=><div className="report-analysis-diff" key={change.label}><b>{change.label}</b><div><span><small>Avant</small><pre>{change.before}</pre></span><span><small>Après</small><pre>{change.after}</pre></span></div></div>)}</details>}{actionChangeId&&<div><p><b>Action à l’origine du changement :</b> {changedAction?.title||'Action corrective liée au dossier'}</p>{changedAction&&<button type="button" className="button button-outline" onClick={()=>{const row=document.getElementById(`report-action-${changedAction.id}`);row?.scrollIntoView({behavior:'smooth',block:'center'});row?.focus();}}>Voir l’action liée</button>}</div>}{event.operation==='SUGGESTION_IGNORED'&&<p><b>Motif :</b> {String(event.after.reason||'')}</p>}{event.operation==='SUGGESTION_ACCEPTED'&&<><p><b>Action liée :</b> {detail.actions.find(action=>action.id===event.after.action_id)?.title||'Action corrective enregistrée sur le dossier'}</p>{typeof event.after.action_id==='string'&&detail.actions.some(action=>action.id===event.after.action_id)&&<button type="button" className="button button-outline" onClick={()=>{const row=document.getElementById(`report-action-${event.after.action_id}`);row?.scrollIntoView({behavior:'smooth',block:'center'});row?.focus();}}>Voir l’action liée</button>}</>}{event.operation==='SUGGESTION_ACTION_STATUS'&&<p><b>Action :</b> {detail.actions.find(action=>action.id===event.after.id)?.title||'Action corrective'} · <b>État :</b> {event.after.status==='closed'?'Clôturée':'Rouverte'}</p>}{typeof nextStatus==='string'&&event.operation!=='SUGGESTION_ACTION_STATUS'&&<p><b>Étape :</b> {typeof previousStatus==='string'&&previousStatus!==nextStatus?`${states[previousStatus as ReportStatus]||previousStatus} → `:''}{states[String(nextStatus) as ReportStatus]||String(nextStatus)}</p>}{typeof event.after.effectiveness==='string'&&event.after.effectiveness!=='not_evaluated'&&<p><b>Décision d’efficacité :</b> {event.after.effectiveness==='effective'?'Efficace':'Non efficace'}</p>}{typeof event.after.effectiveness_note==='string'&&event.after.effectiveness_note.trim()&&<><p><b>Vérificateur :</b> {name(typeof event.after.reviewed_by==='string'?event.after.reviewed_by:null)} · décision enregistrée le {formatUtcDateTimePrecise(event.occurredAt)}</p><p><b>Motif et preuve :</b> {event.after.effectiveness_note}</p><div className="report-event-actions"><button type="button" className="button button-outline" onClick={()=>document.getElementById('report-evidence')?.scrollIntoView({behavior:'smooth',block:'start'})}>Voir les pièces du dossier</button><button type="button" className="button button-outline" onClick={()=>setDiscussion({id:report.id,title:`${report.title} · décision d’efficacité`,targetType:'report'})}>Ouvrir le fil du dossier</button></div><small>Les pièces et commentaires sont rattachés au signalement; le motif de décision demeure dans son historique.</small></>}</article>;}):<p>Aucun événement d’historique disponible.</p>}{history.nextCursor&&<button type="button" className="button button-outline" disabled={historyLoading||pending||fileBusy} onClick={()=>void loadHistory()}>{historyLoading?'Chargement…':'Charger les événements précédents'}</button>}</div>}
        </>}
      </section>
    </RecordWorkspace>
    {discussion&&<ActionDiscussion key={`${discussion.targetType||'action'}-${discussion.id}`} context={context} actionId={discussion.id} targetType={discussion.targetType} title={discussion.title} onClose={()=>setDiscussion(null)}/>}
    {verificationAction&&<ActionEffectiveness key={verificationAction.id} context={context} action={verificationAction} onClose={()=>setVerificationAction(null)} onOpenRisk={onOpenRisk}/>}
    {form&&<div className="modal-backdrop"><GuidedForm className="modal document-form" title={form==='report'?'Déclarer un événement':'Créer une action corrective'} description="Un parcours guidé pour enregistrer les informations utiles et vérifier votre saisie." busy={pending||fileBusy} error={error} onCancel={()=>setForm(null)} submitLabel={form==='report'?'Déclarer le signalement':'Créer l’action'} submittingLabel="Enregistrement…" onSubmit={e=>{
      e.preventDefault();const values=new FormData(e.currentTarget);
      if(form==='report')void mutate('reports',{title:String(values.get('title')),description:String(values.get('description')),siteId:String(values.get('siteId')),kind:String(values.get('kind')),severity:String(values.get('severity')),occurredAt:new Date(String(values.get('occurredAt'))).toISOString(),correction:String(values.get('correction')),currency:String(values.get('currency')),...(values.get('supplierPartyId')?{supplierPartyId:String(values.get('supplierPartyId'))}:{}),...(values.get('safetyRelated')?{safetyRelated:true,safetyWorkUnit:String(values.get('safetyWorkUnit')),safetyOutcome:reportKind==='near_miss'?'near_miss':String(values.get('safetyOutcome')),lostWorkDays:Number(values.get('lostWorkDays')||0),affectedPersons:reportKind==='near_miss'?0:Number(values.get('affectedPersons')||0)}:{})});
      else if(report)void mutate(`reports/${report.id}/actions`,{revision:report.revision,title:String(values.get('title')),ownerId:String(values.get('ownerId')),priority:String(values.get('priority')),...(values.get('dueDate')?{dueDate:String(values.get('dueDate'))}:{})},'POST',true);
    }}>
      {form==='report'?<>
        <WizardPage title="Identification" description="Classez l’événement et indiquez où et quand il s’est produit.">
          <div className="section-kicker">AMÉLIORATION CONTINUE</div>
          <label className="field-label">Intitulé<input name="title" required maxLength={300} placeholder="Résumez l’événement en quelques mots" autoFocus/></label>
          <ChoiceCards
            name="kind"
            label="Nature de l’événement"
            value={reportKind}
            onChange={(next) => {
              const kind = next as ReportKind;
              setReportKind(kind);
              if (!['incident', 'near_miss'].includes(kind)) setSafetyRelated(false);
            }}
            options={[
              { value: 'incident', label: 'Incident', description: 'Fuite, casse, accident ou anomalie terrain.' },
              { value: 'near_miss', label: 'Presque-accident', description: 'Situation dangereuse évitée sans blessé.' },
              { value: 'nonconformity', label: 'Non-conformité', description: 'Écart produit, lot ou procédure.' },
              { value: 'complaint', label: 'Réclamation', description: 'Insatisfaction client ou fournisseur.' },
            ]}
          />
          <ChoiceCards
            name="severity"
            label="Gravité constatée"
            defaultValue="medium"
            columns={4}
            options={[
              { value: 'low', label: 'Faible', description: 'Impact mineur' },
              { value: 'medium', label: 'Moyenne', description: 'À corriger' },
              { value: 'high', label: 'Élevée', description: 'Impact fort' },
              { value: 'critical', label: 'Critique', description: 'Urgence' },
            ]}
          />
          <label className="field-label">Site<select name="siteId" required value={reportSiteId} onChange={event=>{setReportSiteId(event.target.value);setSupplierSearch('');}}>{context.sites.map(site=><option key={site.id} value={site.id}>{site.name}</option>)}</select></label>
          {reportKind==='complaint'&&context.canWrite&&<><label className="field-label">Rechercher un fournisseur par nom<input value={supplierSearch} maxLength={200} onChange={event=>setSupplierSearch(event.target.value)}/></label><label className="field-label">Fournisseur lié (facultatif)<select name="supplierPartyId" defaultValue=""><option value="">Aucun fournisseur associé</option>{suppliers.map(supplier=><option key={supplier.id} value={supplier.id}>{supplier.title}</option>)}</select><small>Le fournisseur doit être enregistré sur le site choisi.</small></label></>}
          <label className="field-label">Date et heure de survenue<input type="datetime-local" name="occurredAt" required/></label>
        </WizardPage>
        <WizardPage title="Description et sécurité" description="Décrivez les faits, les conséquences et les personnes concernées.">
          <label className="field-label">Description factuelle<textarea name="description" required maxLength={10000} rows={5}/></label>
          {(reportKind==='incident'||reportKind==='near_miss')&&<><label className="field-label safety-checkbox"><span><input name="safetyRelated" type="checkbox" checked={safetyRelated} onChange={event=>setSafetyRelated(event.target.checked)}/> Événement lié à la santé et sécurité au travail</span></label>{safetyRelated&&<><label className="field-label">Unité de travail<input name="safetyWorkUnit" required maxLength={200}/></label>{reportKind==='near_miss'?<p className="attachments-hint">Le presque-accident est comptabilisé séparément, sans blessé ni jour d’absence.</p>:<><div className="field-pair"><label className="field-label">Conséquence<select name="safetyOutcome" required defaultValue="first_aid"><option value="first_aid">Premiers soins</option><option value="medical_treatment">Soins médicaux</option><option value="lost_time">Arrêt de travail</option><option value="fatal">Décès</option></select></label><label className="field-label">Personnes touchées<input name="affectedPersons" type="number" min="1" max="100000" required defaultValue="1"/></label></div><label className="field-label">Jours de travail perdus<input name="lostWorkDays" type="number" min="0" max="36500" defaultValue="0"/><small>À renseigner uniquement pour un accident avec arrêt.</small></label></>}</>}</>}
        </WizardPage>
        <WizardPage title="Premières mesures" description="Consignez les mesures immédiates et la devise utilisée pour le suivi.">
          <label className="field-label">Premières mesures prises<textarea name="correction" maxLength={4000} rows={3}/></label>
          <label className="field-label">Devise du suivi de coût<select name="currency" defaultValue="XOF">{['XOF','XAF','MAD','EUR','USD','GBP'].map(currency=><option key={currency}>{currency}</option>)}</select></label>
        </WizardPage>
      </>:<WizardPage title="Action corrective" description="Attribuez l’action et son échéance.">
        <label className="field-label">Intitulé<input name="title" required maxLength={500} defaultValue={report?`Action corrective · ${report.title.slice(0,460)}`:undefined}/></label>
        <label className="field-label">Responsable<select name="ownerId" required defaultValue={report?.ownerId||''}>{eligible.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
        <ChoiceCards
          name="priority"
          label="Priorité"
          defaultValue="normal"
          options={[
            { value: 'normal', label: 'Normale', description: 'Suivi courant du plan d’actions.' },
            { value: 'high', label: 'Haute', description: 'Traitement prioritaire.' },
          ]}
        />
        <label className="field-label">Échéance<input name="dueDate" type="date"/></label>
      </WizardPage>}
    </GuidedForm></div>}
    {decisionCommand&&<div className="modal-backdrop"><form className="modal document-form" role="dialog" aria-modal="true" aria-labelledby="decision-note-title" onKeyDown={event=>{if(event.key==='Escape'&&!pending&&!fileBusy){event.preventDefault();closeDecisionNote();}}} onSubmit={submitDecisionNote}><button type="button" className="modal-close" disabled={pending||fileBusy} aria-label="Fermer" onClick={closeDecisionNote}><X size={18}/></button><div className="section-kicker">DÉCISION DE TRAITEMENT</div><h2 id="decision-note-title">{decisionCommand==='close'?'Confirmer l’efficacité':decisionCommand==='return_for_action'?'Renvoyer au plan d’actions':'Rouvrir le signalement'}</h2><p>{decisionCommand==='close'?'Consignez les preuves et résultats qui démontrent l’efficacité des actions.':decisionCommand==='return_for_action'?'Expliquez pourquoi les actions ne sont pas efficaces.':'Indiquez le motif de réouverture.'}</p>{error&&<p className="document-error" role="alert">{error}</p>}<label className="field-label">{decisionCommand==='close'?'Preuves et résultats':decisionCommand==='return_for_action'?'Motif du renvoi':'Motif de réouverture'}<textarea autoFocus value={decisionNote} onChange={event=>setDecisionNote(event.target.value)} maxLength={4000} required rows={5} aria-describedby="decision-note-help"/></label><div className="suggestion-ignore-footer"><small id="decision-note-help">{decisionNote.trim().length}/4 000 caractères · Ce motif sera conservé dans l’historique.</small><div className="modal-actions"><button className="button" type="button" disabled={pending||fileBusy} onClick={closeDecisionNote}>Annuler</button><button className="button button-primary" disabled={pending||fileBusy||!decisionNote.trim()}>{pending?'Enregistrement…':'Enregistrer la décision'}</button></div></div></form></div>}
  </div>;
}

function IshikawaDiagram({title,causes}:{title:string;causes:Ishikawa}){
 const id=useId();
 return <figure className="ishikawa-figure">
  <div className="ishikawa-diagram-scroll"><svg className="ishikawa-diagram" viewBox="0 0 1120 470" role="img" aria-labelledby={`${id}-title ${id}-description`}>
   <title id={`${id}-title`}>Diagramme d’Ishikawa · {title}</title><desc id={`${id}-description`}>Six familles de causes convergent vers l’effet étudié : {title}.</desc>
   <defs><marker id={`${id}-arrow`} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 z"/></marker></defs>
   <line className="ishikawa-spine" x1="55" y1="245" x2="855" y2="245" markerEnd={`url(#${id}-arrow)`}/>
   <g className="ishikawa-bone"><line x1="245" y1="245" x2="165" y2="120"/><line x1="445" y1="245" x2="405" y2="120"/><line x1="650" y1="245" x2="700" y2="120"/><line x1="345" y1="245" x2="165" y2="365"/><line x1="555" y1="245" x2="500" y2="365"/><line x1="755" y1="245" x2="700" y2="365"/></g>
   <g className="ishikawa-joints"><circle cx="245" cy="245" r="5"/><circle cx="445" cy="245" r="5"/><circle cx="650" cy="245" r="5"/><circle cx="345" cy="245" r="5"/><circle cx="555" cy="245" r="5"/><circle cx="755" cy="245" r="5"/></g>
   <text x="55" y="88">Main-d’œuvre</text><text x="335" y="88">Méthodes</text><text x="665" y="88">Machines</text>
   <text x="55" y="410">Matières</text><text x="385" y="410">Milieu</text><text x="665" y="410">Mesures</text>
   <rect className="ishikawa-effect" x="865" y="185" width="235" height="120" rx="10"/><text className="ishikawa-effect-label" x="982" y="225" textAnchor="middle">EFFET ÉTUDIÉ</text><text className="ishikawa-effect-title" x="982" y="257" textAnchor="middle">Signalement</text>
  </svg></div>
  <figcaption><b>Effet étudié :</b> {title}. Les causes sont classées par famille; les champs se trouvent sous le schéma.</figcaption>
  <div className="ishikawa-cause-list">{causeFamilies.map(([key,label])=><article key={key}><h4>{label}</h4><p>{causes[key]?.trim()||'Aucune cause renseignée'}</p></article>)}</div>
 </figure>;
}

function causeDepth(nodes:CauseTreeNode[],id:string){let depth=0;let node=nodes.find(item=>item.id===id);const visited=new Set<string>();while(node?.parentId&&!visited.has(node.id)){visited.add(node.id);depth++;node=nodes.find(item=>item.id===node?.parentId);}return depth;}
function CauseTreeEditor({nodes,onChange,disabled}:{nodes:CauseTreeNode[];onChange:(nodes:CauseTreeNode[])=>void;disabled:boolean}){
 const add=()=>onChange([...nodes,{id:crypto.randomUUID(),parentId:nodes[0]?.id||null,cause:''}]);
 const update=(id:string,patch:Partial<CauseTreeNode>)=>onChange(nodes.map(node=>node.id===id?{...node,...patch}:node));
 const remove=(id:string)=>{const removed=new Set([id]);let changed=true;while(changed){changed=false;for(const node of nodes)if(node.parentId&&removed.has(node.parentId)&&!removed.has(node.id)){removed.add(node.id);changed=true;}}onChange(nodes.filter(node=>!removed.has(node.id)));};
 return <div>{nodes.map(node=><div className="field-pair" key={node.id}><label className="field-label">Cause / facteur<input value={node.cause} maxLength={500} required onChange={event=>update(node.id,{cause:event.target.value})}/></label><label className="field-label">Cause directe parente<select value={node.parentId||''} onChange={event=>update(node.id,{parentId:event.target.value||null})}><option value="">Cause racine</option>{nodes.filter(parent=>parent.id!==node.id).map(parent=><option key={parent.id} value={parent.id}>{parent.cause||'Cause en cours de saisie'}</option>)}</select></label><button className="button button-outline" type="button" disabled={disabled} onClick={()=>remove(node.id)}>Retirer</button></div>)}<button className="button button-outline" type="button" disabled={disabled||nodes.length>=40} onClick={add}>{nodes.length?'Ajouter une cause contributive':'Ajouter la cause racine'}</button></div>;
}
