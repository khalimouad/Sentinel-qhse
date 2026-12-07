'use client';

import RecordWorkspace from './ui/RecordWorkspace';
import { RegisterPagination } from './ui/RegisterControls';
import { useCallback,useEffect,useRef,useState } from 'react';
import { ClipboardCheck,Plus,Search } from 'lucide-react';
import type { AuditChecklistItem,QualityAudit,QualityAuditDetail,QualityAuditList,ReportCurrency,ReportEvent,ReportSeverity,WorkspaceContext } from '@sentinelle/contracts';
import AuditReport from './AuditReport';
import AuditTemplatesPanel from './AuditTemplatesPanel';
import AuditProgrammePanel from './AuditProgrammePanel';
import AuditorQualificationsPanel from './AuditorQualificationsPanel';
import AuditTeamPanel from './AuditTeamPanel';
import AttachmentsPanel from './AttachmentsPanel';
import AuditReportDistribution from './AuditReportDistribution';
import ActionDiscussion from './ActionDiscussion';
import GuidedForm, { WizardPage } from './ui/GuidedForm';
import ChoiceCards from './ui/ChoiceCards';
import { api } from '../lib/use-workspace';
const states={planned:'Planifié',in_progress:'En cours',completed:'Rapport finalisé',cancelled:'Annulé'};
const reportStates={reported:'Déclarée',in_analysis:'En analyse',action_plan:'Plan d’actions',effectiveness_review:'Vérification d’efficacité',closed:'Clôturée'};
const message=(error:unknown)=>error instanceof Error?error.message:'L’opération a échoué.';
export default function AuditsPage({context,siteName,onOpenReport,initialAuditId,onInitialAuditOpened,onOpenDiagnostic}:{context:WorkspaceContext;siteName:string;onOpenReport:(id:string)=>void;initialAuditId?:string;onInitialAuditOpened?:()=>void;onOpenDiagnostic?:(seed:{auditId:string;siteId:string;standard:string;title:string;conclusion:string;checklist:AuditChecklistItem[]})=>void}) {
  const tenant=context.tenant.id;
  const [list,setList]=useState<QualityAuditList>({items:[],total:0});
  const [detail,setDetail]=useState<QualityAuditDetail|null>(null);
  const [checklist,setChecklist]=useState<AuditChecklistItem[]>([]);
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('');
  const [year,setYear]=useState<number|null>(new Date().getUTCFullYear());
  const [month,setMonth]=useState<number|null>(null);
  const [page,setPage]=useState(0);
  const [programmeReload,setProgrammeReload]=useState(0);
  const [loading,setLoading]=useState(true);
  const [requestBusy,setBusy]=useState(false);
  const [templateBusy,setTemplateBusy]=useState(false);
  const [templateDraft,setTemplateDraft]=useState(false);
  const [templatesOpen,setTemplatesOpen]=useState(false);
  const [qualificationBusy,setQualificationBusy]=useState(false);
  const [qualificationDraft,setQualificationDraft]=useState(false);
  const [qualificationsOpen,setQualificationsOpen]=useState(false);
  const busy=requestBusy||templateBusy||qualificationBusy;
  const [error,setError]=useState('');
  const [creating,setCreating]=useState(false);
  const [editingPlan,setEditingPlan]=useState(false);
  const [showReport,setShowReport]=useState(false);
  const [recordDiscussion,setRecordDiscussion]=useState(false);
  const [history,setHistory]=useState<ReportEvent[]|null>(null);
  const [severity,setSeverity]=useState<ReportSeverity>('medium');
  const [currency,setCurrency]=useState<ReportCurrency>('EUR');
  const generation=useRef(0);
  const pending=useRef(false);
  const alive=useRef(true);
  const listGeneration=useRef(0);
  const openedNotification=useRef<string|undefined>(undefined);
  const audit=detail?.audit;
  const findings=detail?.findings||[];
  const templateUses=detail?.templateUses||[];
  const dirty=editingPlan||templateDraft||qualificationDraft||(!!audit&&JSON.stringify(checklist)!==JSON.stringify(audit.checklist));
  const lead=!!audit&&audit.leadId===context.actor.id;
  const editable=!editingPlan&&!templateDraft&&!qualificationDraft&&lead&&['planned','in_progress'].includes(audit?.status||'');
  const name=(id:string)=>context.members.find(person=>person.id===id)?.name||'Ancien membre';
  const load=useCallback(async(signal?:AbortSignal)=>{
    const request=++listGeneration.current;
    const params=new URLSearchParams({search,limit:'25',offset:String(page*25)});
    const site=context.sites.find(site=>site.name===siteName);
    if(site)params.set('siteId',site.id);
    if(status)params.set('status',status);
    if(year)params.set('year',String(year));
    if(year&&month)params.set('month',String(month));
    const result=await api<QualityAuditList>(`audits?${params}`,tenant,{signal});
    if(alive.current&&!signal?.aborted&&request===listGeneration.current){setList(result);if(page>0&&page*25>=result.total)setPage(Math.max(0,Math.ceil(result.total/25)-1));}
  },[tenant,siteName,context.sites,search,status,year,month,page]);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
  useEffect(()=>{
    if(!context.canWrite){setLoading(false);return;}
    const controller=new AbortController();setLoading(true);
    const timer=setTimeout(()=>{void load(controller.signal).catch(e=>{if(!controller.signal.aborted)setError(message(e));}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});},200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[load,context.canWrite]);
  function accept(saved:QualityAuditDetail){setDetail(saved);setChecklist(saved.audit.checklist);setHistory(null);setEditingPlan(false);setShowReport(false);}
  async function open(id:string){
    if(pending.current||(dirty&&!window.confirm('Abandonner les modifications non enregistrées ?')))return;
    const request=++generation.current;setError('');setDetail(null);setHistory(null);setRecordDiscussion(false);setEditingPlan(false);setCreating(false);setTemplateDraft(false);
    try{const result=await api<QualityAuditDetail>(`audits/${id}`,tenant);if(alive.current&&request===generation.current){accept(result);if(initialAuditId===id&&result.audit.status==='completed'&&result.audit.reportSnapshot)setShowReport(true);}}
    catch(e){if(alive.current&&request===generation.current)setError(message(e));}
  }
  useEffect(()=>{if(!initialAuditId||openedNotification.current===initialAuditId)return;openedNotification.current=initialAuditId;void open(initialAuditId);onInitialAuditOpened?.();},[initialAuditId,onInitialAuditOpened]);
  async function mutate(path:string,input:unknown,method='POST'){
    if(pending.current)return;pending.current=true;setBusy(true);setError('');const request=++generation.current;
    try{
      const result=await api<QualityAuditDetail>(path,tenant,{method,body:JSON.stringify(input)});
      if(alive.current&&request===generation.current){
        accept(result);setCreating(false);setProgrammeReload(value=>value+1);
        await load().catch(()=>{if(alive.current)setError('Enregistrement effectué. Rechargez la liste pour l’actualiser.');});
      }
    }catch(e){if(alive.current&&request===generation.current)setError(message(e));}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  async function decide(command:'start'|'complete'|'cancel'){
    if(!audit||busy)return;
    if(dirty){setError('Enregistrez la checklist avant de poursuivre.');return;}
    let conclusion:string|undefined;
    if(command!=='start'){
      conclusion=window.prompt(command==='complete'?'Conclusion de l’audit (le rapport sera figé, les non-conformités restent suivies séparément) :':'Motif d’annulation :')?.trim();
      if(!conclusion)return;
    }
    await mutate(`audits/${audit.id}/decisions`,{revision:audit.revision,command,...(conclusion?{conclusion}:{})});
  }
  function updateItem(id:string,patch:Partial<AuditChecklistItem>){setChecklist(items=>items.map(item=>item.id===id?{...item,...patch}:item));}
  async function showHistory(){
    if(!audit||pending.current)return;const request=generation.current;
    try{const result=await api<ReportEvent[]>(`audits/${audit.id}/history`,tenant);if(alive.current&&request===generation.current)setHistory(result);}
    catch(e){if(alive.current&&request===generation.current)setError(message(e));}
  }
  async function refreshQualification(){
    if(!audit)return;
    const request=generation.current;
    const saved=await api<QualityAuditDetail>(`audits/${audit.id}`,tenant);
    if(!alive.current||request!==generation.current)return;
    if(saved.audit.revision!==audit.revision){setError('L’audit a changé. Actualisez son détail avant de poursuivre.');return;}
    setDetail(current=>current?.audit.id===saved.audit.id?{...current,leadQualificationReady:saved.leadQualificationReady}:current);
  }
  function download(){
    if(!audit?.reportSnapshot)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(audit.reportSnapshot,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=`audit-${audit.id}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  if(!context.canWrite)return <div className="module-page"><h1>Audits</h1><p className="report-privacy">La préparation et la réalisation des audits sont réservées aux responsables habilités sur les sites concernés.</p></div>;
  return <div className="module-page documents-page audits-page">
    <div className="module-header"><div><div className="eyebrow">AMÉLIORATION CONTINUE</div><h1>Audits</h1><p>Planifier, documenter les preuves et suivre les écarts.</p></div><button className="button" disabled={busy} onClick={()=>{if(!dirty||window.confirm('Abandonner les modifications non enregistrées ?')){generation.current++;setCreating(true);setDetail(null);setHistory(null);setEditingPlan(false);setTemplatesOpen(false);setTemplateDraft(false);setQualificationsOpen(false);setQualificationDraft(false);setError('');}}}><Plus size={14}/>Planifier un audit</button><button type="button" className="button button-outline" disabled={busy||qualificationDraft} onClick={()=>setTemplatesOpen(true)}>Modèles de checklist</button><button type="button" className="button button-outline" disabled={busy||templateDraft||editingPlan} onClick={()=>setQualificationsOpen(true)}>Qualification des auditeurs</button></div>
    <div className="audit-period-controls"><label className="field-label">Année<select className="field-input" value={year??''} disabled={busy} onChange={e=>{setYear(e.target.value?Number(e.target.value):null);setMonth(null);setPage(0);}}><option value="">Toute période</option>{Array.from({length:101},(_,index)=>2000+index).map(value=><option key={value} value={value}>{value}</option>)}</select></label>{month&&<p className="attachments-hint">Liste filtrée sur le mois {month}. <button type="button" disabled={busy} onClick={()=>{setMonth(null);setPage(0);}}>Effacer le mois</button></p>}<button type="button" className="button button-outline" disabled={busy} onClick={()=>{setProgrammeReload(value=>value+1);void load().catch(e=>setError(message(e)));}}>Actualiser le planning</button></div>
    {year&&<AuditProgrammePanel context={context} year={year} siteId={context.sites.find(site=>site.name===siteName)?.id} status={status} search={search} selectedMonth={month} disabled={busy} reload={programmeReload} onMonth={value=>{setMonth(value);setPage(0);}}/>}
    {error&&<div className="document-error" role="alert">{error} <button type="button" onClick={()=>{if(audit)void open(audit.id);else void load().catch(e=>setError(message(e)));}}>Actualiser</button></div>}
    {creating&&<AuditForm context={context} siteName={siteName} busy={busy} error={error} onCancel={()=>setCreating(false)} onSave={values=>mutate('audits',values)}/>}
    {templatesOpen&&<AuditTemplatesPanel key={`${audit?.id||'library'}.${audit?.standard||''}`} context={context} siteName={siteName} audit={audit} disabled={busy||editingPlan||qualificationDraft} allowApply={!dirty} onBusyChange={setTemplateBusy} onDraftChange={setTemplateDraft} onClose={()=>setTemplatesOpen(false)} onApply={(templateId,replace)=>audit?mutate(`audits/${audit.id}/template`,{revision:audit.revision,templateId,replace}):Promise.resolve()}/>}
    {qualificationsOpen&&<AuditorQualificationsPanel key={`${audit?.id||'registry'}.${audit?.standard||''}`} context={context} siteName={siteName} audit={audit} disabled={busy||editingPlan||templateDraft} onBusyChange={setQualificationBusy} onDraftChange={setQualificationDraft} onClose={()=>setQualificationsOpen(false)} onChanged={refreshQualification}/>}
    <RecordWorkspace recordId={audit?.id}>
      <section className="triage-register" aria-label="Liste des audits">
        <div className="register-filter-bar">
          <label className="register-search">Rechercher<input type="search" placeholder="Titre ou référentiel…" value={search} disabled={busy} onChange={event => {setSearch(event.target.value);setPage(0);}} /></label>
          <label className="register-filter">Étape<select value={status} disabled={busy} onChange={event => {setStatus(event.target.value);setPage(0);}}><option value="">Toutes</option>{Object.entries(states).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        {loading ? <p className="register-message" role="status">Chargement des audits…</p> : list.items.length ? <ul className="triage-records">
          {list.items.map(item => <li key={item.id}><button type="button" data-record-id={item.id} className="triage-record" aria-current={audit?.id === item.id ? 'true' : undefined} disabled={busy} onClick={() => {if (audit?.id !== item.id) void open(item.id);}}>
            <span><strong>{item.title}</strong><small>{item.standard} · {item.siteName}</small></span>
            <span className="triage-record-tags"><time dateTime={item.startsOn}>{item.startsOn}</time><span className="record-status">{states[item.status]}</span></span>
          </button></li>)}
        </ul> : <p className="register-message">Aucun audit dans ce périmètre.</p>}
        <RegisterPagination total={list.total} page={page} size={25} busy={busy || loading} onChange={setPage} />
      </section>
      <section className="panel document-detail" aria-label="Détail de l’audit">
        {!audit?<div className="document-start"><ClipboardCheck size={30}/><h2>Du programme au constat</h2><p>Choisissez un audit ou planifiez une mission. Les écarts alimentent le registre des non-conformités et son plan d’actions.</p></div>:<>
          <div className="document-title"><div><span className="document-code">{audit.standard}</span><h2>{audit.title}</h2></div><span className={`document-status status-${audit.status}`}>{states[audit.status]}</span></div>
          <div className="report-facts"><span>Site<b>{audit.siteName}</b></span><span>Période<b>{audit.startsOn} → {audit.endsOn}</b></span><span>Responsable d’audit<b>{name(audit.leadId)}</b></span><span>Responsable audité<b>{name(audit.auditeeId)}</b></span></div>
          <AuditTeamPanel context={context} detail={detail!} disabled={busy||dirty} onChanged={accept}/>
          {editingPlan&&<AuditForm key={`${audit.id}.${audit.revision}`} context={context} siteName={siteName} initialAudit={audit} busy={busy} error={error} onCancel={()=>setEditingPlan(false)} onSave={values=>mutate(`audits/${audit.id}/plan`,{...values,revision:audit.revision},'PATCH')}/>}
          {audit.status==='planned'&&<p className={detail?.leadQualificationReady?'report-privacy':'document-error'}>{detail?.leadQualificationReady?'Qualification du responsable valide aujourd’hui et couvrant la période planifiée.':'Le démarrage exige une qualification du responsable, non révoquée, valide aujourd’hui et couvrant toute la période planifiée, pour ce site et ce référentiel exacts.'} <button type="button" disabled={busy||templateDraft||editingPlan} onClick={()=>setQualificationsOpen(true)}>Consulter le registre</button></p>}
          {audit.status!=='planned'&&audit.leadQualificationSnapshot&&<p className="attachments-hint">Qualification contrôlée au démarrage : {audit.leadQualificationSnapshot.evidenceReference} · Validité enregistrée jusqu’au {audit.leadQualificationSnapshot.validUntil}.</p>}
          <p className="audit-scope">{audit.scope}</p>
          <AttachmentsPanel tenantId={tenant} parentType="audit" parentId={audit.id} disabled={busy||dirty||editingPlan||templateDraft||qualificationDraft} onBusyChange={setBusy} onChanged={async()=>{const saved=await api<QualityAuditDetail>(`audits/${audit.id}`,tenant);if(detail?.audit.id===saved.audit.id)accept(saved);}}/>
          <p className="attachments-hint">Les questions et clauses sont figées au démarrage. Chaque résultat nécessite une preuve ou une justification. La finalisation du rapport ne clôture pas les actions correctives.</p>
          {!lead&&['planned','in_progress'].includes(audit.status)&&<p className="report-privacy">La checklist et les décisions de réalisation sont réservées à {name(audit.leadId)}.</p>}
          {!!templateUses.length&&<div className="audit-template-provenance"><h3>Modèles copiés dans cet audit</h3><p className="attachments-hint">Traçabilité des copies initiales. La checklist peut ensuite être adaptée avant démarrage.</p>{templateUses.map(use=><p key={use.id}><b>{use.code} · V{use.number}</b> · {use.sourceSiteId!==audit.siteId?`Partagé depuis ${context.sites.find(site=>site.id===use.sourceSiteId)?.name||use.sourceSiteId}`:'Modèle du site'} · Révision {use.appliedRevision} · {name(use.appliedBy)} · {new Date(use.appliedAt).toLocaleString('fr-FR')}</p>)}</div>}
          <form onSubmit={e=>{e.preventDefault();void mutate(`audits/${audit.id}/checklist`,{revision:audit.revision,checklist},'PATCH');}}>
            <fieldset className="audit-checklist" disabled={!editable||busy}>
              <legend>Checklist · {checklist.filter(item=>item.result!=='pending').length}/{checklist.length} évalués</legend>
              {checklist.map((item,index)=>{
                const finding=findings.find(f=>f.itemId===item.id);
                return <div className="audit-question" key={item.id}>
                  <div className="audit-question-heading"><b>Point {index+1}</b>{audit.status==='planned'&&<button className="button button-outline" type="button" onClick={()=>setChecklist(items=>items.filter(row=>row.id!==item.id))}>Retirer</button>}</div>
                  <label className="field-label">Clause<input className="field-input" required maxLength={100} value={item.clause} readOnly={audit.status!=='planned'} onChange={e=>updateItem(item.id,{clause:e.target.value})}/></label>
                  <label className="field-label">Question<textarea rows={2} required maxLength={500} value={item.question} readOnly={audit.status!=='planned'} onChange={e=>updateItem(item.id,{question:e.target.value})}/></label>
                  {audit.status!=='planned'&&<><ChoiceCards
                    label="Résultat du contrôle"
                    value={item.result}
                    disabled={!!finding||!editable||busy}
                    columns={4}
                    onChange={(next)=>updateItem(item.id,{result:next as AuditChecklistItem['result']})}
                    options={[
                      {value:'pending',label:'À évaluer'},
                      {value:'conform',label:'Conforme'},
                      {value:'nonconform',label:'Non conforme'},
                      {value:'not_applicable',label:'N/A'},
                    ]}
                  /><label className="field-label">Preuve observée / justification<textarea rows={3} maxLength={1000} value={item.evidence} onChange={e=>updateItem(item.id,{evidence:e.target.value})}/></label></>}
                </div>;
              })}
              {audit.status==='planned'&&<button type="button" className="button button-outline" disabled={checklist.length>=30} onClick={()=>setChecklist(items=>[...items,{id:crypto.randomUUID(),clause:'',question:'',result:'pending',evidence:''}])}><Plus size={13}/>Question ({checklist.length}/30)</button>}
              {editable&&<button className="button" type="submit" disabled={!dirty||busy}>Enregistrer la checklist</button>}
            </fieldset>
          </form>
          {!!findings.length&&<div className="report-linked-actions"><h3>Non-conformités issues de l’audit</h3>{findings.map(f=><div key={f.id}><span><b>Clause {audit.checklist.find(item=>item.id===f.itemId)?.clause}</b><small>{reportStates[f.reportStatus]} · {f.reportId.slice(0,8)} · {f.actions.length} action(s) liée(s)</small>{f.actions.map(action=><small className="audit-finding-action" key={action.id}>{action.title} · {action.ownerName} · {action.status==='closed'?'clôturée':'en cours'}{action.dueDate?` · échéance ${action.dueDate}`:''}</small>)}</span><button type="button" className="button button-outline" disabled={busy||dirty} onClick={()=>onOpenReport(f.reportId)}>Ouvrir le suivi</button></div>)}</div>}
          {lead&&audit.status==='in_progress'&&audit.checklist.some(item=>item.result==='nonconform'&&!findings.some(f=>f.itemId===item.id))&&<div className="audit-findings">
            <h3>Enregistrer les écarts constatés</h3><p>Enregistrez la checklist avant de créer les non-conformités.</p>
            <label className="field-label">Gravité<select className="field-input" value={severity} disabled={busy} onChange={e=>setSeverity(e.target.value as ReportSeverity)}><option value="low">Faible</option><option value="medium">Modérée</option><option value="high">Élevée</option><option value="critical">Critique</option></select></label>
            <label className="field-label">Devise du suivi des coûts<select className="field-input" value={currency} disabled={busy} onChange={e=>setCurrency(e.target.value as ReportCurrency)}>{['XOF','XAF','MAD','EUR','USD','GBP'].map(value=><option key={value}>{value}</option>)}</select></label>
            {audit.checklist.filter(item=>item.result==='nonconform'&&!findings.some(f=>f.itemId===item.id)).map(item=><button type="button" className="button button-outline" key={item.id} disabled={dirty||busy||!item.evidence.trim()} onClick={()=>{if(window.confirm(`Créer une non-conformité pour la clause ${item.clause} ?`))void mutate(`audits/${audit.id}/findings`,{revision:audit.revision,itemId:item.id,severity,currency});}}>Créer la NC · {item.clause}</button>)}
          </div>}
          {audit.conclusion&&<div className="document-decision-note"><b>{audit.status==='cancelled'?'Motif d’annulation':'Conclusion'}</b><p>{audit.conclusion}</p></div>}
          {audit.status==='completed'&&onOpenDiagnostic&&<section className="workflow-suggestion" aria-label="Suite de l’audit"><div><span className="section-kicker">SUITE POSSIBLE</span><h3>Mettre à jour le diagnostic par clauses</h3><p>Prépare un nouveau diagnostic avec les références et résultats de la checklist. Les clauses, preuves et justifications restent modifiables avant enregistrement.</p><small>Source : {audit.standard} · {audit.title} · {audit.checklist.length} question(s) contrôlée(s)</small></div><button type="button" className="button button-primary" disabled={busy||dirty} onClick={()=>onOpenDiagnostic({auditId:audit.id,siteId:audit.siteId,standard:audit.standard,title:audit.title,conclusion:audit.conclusion,checklist:audit.checklist})}>Préparer le diagnostic</button></section>}
          <div className="document-commands">
            {lead&&audit.status==='planned'&&<button type="button" className="button" disabled={busy||dirty||!audit.checklist.length||!detail?.leadQualificationReady} onClick={()=>void decide('start')}>Démarrer l’audit</button>}
            {lead&&audit.status==='in_progress'&&<button type="button" className="button" disabled={busy||dirty} onClick={()=>void decide('complete')}>Finaliser le rapport</button>}
            {audit.status==='planned'&&<button type="button" className="button button-outline" disabled={busy||dirty} onClick={()=>setEditingPlan(true)}>Modifier la planification</button>}
            {audit.status==='planned'&&<button type="button" className="button button-outline" disabled={busy||dirty} onClick={()=>void decide('cancel')}>Annuler l’audit</button>}
            {!!audit.reportSnapshot&&<button type="button" className="button button-outline" onClick={()=>setShowReport(true)}>Consulter / imprimer le rapport</button>}
            {!!audit.reportSnapshot&&<AuditReportDistribution key={audit.id} context={context} auditId={audit.id}/>}
            {!!audit.reportSnapshot&&<button type="button" className="button button-outline" onClick={download}>Exporter le rapport JSON</button>}
            <button type="button" className="button button-outline" disabled={busy} onClick={()=>setRecordDiscussion(true)}>Commentaires de l’audit</button>
            <button type="button" className="button button-outline" disabled={busy} onClick={()=>void showHistory()}>Historique</button>
          </div>
          <p className="attachments-hint">Révision {audit.revision}{dirty?' · Modifications non enregistrées':''}{audit.completedAt?` · Finalisé le ${new Date(audit.completedAt).toLocaleString('fr-FR')}`:''}</p>
          {history&&<div className="document-history"><h3>Historique attribué</h3>{history.map(event=><div key={event.id}><b>{event.operation==='INSERT'?'Planification':event.operation==='REPLAN'?'Replanification':'Mise à jour'} · {name(event.actorId)}</b><span>{new Date(event.occurredAt).toLocaleString('fr-FR')} · Révision {String(event.after.revision)}</span><span>Statut : {states[event.after.status as keyof typeof states]||String(event.after.status)}</span>{event.operation==='REPLAN'&&<><p className="audit-history-reason">Motif : {String(event.after.replan_reason)}</p><ul>{planChanges(event).map(change=><li key={change}>{change}</li>)}</ul></>}</div>)}</div>}
        </>}
      </section>
    </RecordWorkspace>
    {showReport&&audit?.reportSnapshot&&<AuditReport snapshot={audit.reportSnapshot} auditId={audit.id} onClose={()=>setShowReport(false)} onOpenFinding={onOpenReport ? id=>{setShowReport(false);onOpenReport(id);} : undefined}/>}
    {recordDiscussion&&audit&&<ActionDiscussion key={`audit-${audit.id}`} context={context} actionId={audit.id} targetType="audit" title={audit.title} onClose={()=>setRecordDiscussion(false)}/>}
  </div>;
}
function AuditForm({context,siteName,busy,error,onSave,onCancel,initialAudit}:{context:WorkspaceContext;siteName:string;busy:boolean;initialAudit?:QualityAudit;error?:string;onSave:(values:Record<string,string>)=>Promise<void>;onCancel:()=>void}) {
  const initial=context.sites.find(site=>site.name===siteName)||context.sites[0];
  const [siteId,setSiteId]=useState(initialAudit?.siteId||initial?.id||'');
  const eligible=context.documentReviewers[siteId]||[];
  return <div className="modal-backdrop" onClick={()=>{if(!busy)onCancel();}}><div onClick={e=>e.stopPropagation()}><GuidedForm className="modal document-form" title={initialAudit?'Modifier la planification':'Nouvelle mission d’audit'} description="Définissez le périmètre, le calendrier et les personnes responsables." busy={busy} error={error} onCancel={onCancel} submitLabel={initialAudit?'Enregistrer les modifications':'Enregistrer le programme'} onSubmit={event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string,string>;void onSave(data);}}>
    <WizardPage title="Périmètre et calendrier" description="Décrivez la mission d’audit et planifiez ses dates.">
      <fieldset disabled={busy}>
        <label className="field-label">Titre<input name="title" defaultValue={initialAudit?.title} className="field-input" required maxLength={300}/></label>
        <label className="field-label">Référentiel et édition<input name="standard" defaultValue={initialAudit?.standard} className="field-input" required maxLength={200} placeholder="Ex. ISO 9001:2015"/></label>
        <label className="field-label">Périmètre et objectifs<textarea name="scope" defaultValue={initialAudit?.scope} required maxLength={4000} rows={3}/></label>
        {initialAudit?<p className="attachments-hint">Site : {initialAudit.siteName} · Le site ne peut pas être modifié.</p>:<label className="field-label">Site<select name="siteId" className="field-input" value={siteId} required onChange={event=>setSiteId(event.target.value)}>{context.sites.map(site=><option value={site.id} key={site.id}>{site.name}</option>)}</select></label>}
        <div className="field-pair"><label className="field-label">Début<input name="startsOn" defaultValue={initialAudit?.startsOn} className="field-input" type="date" required/></label><label className="field-label">Fin<input name="endsOn" defaultValue={initialAudit?.endsOn} className="field-input" type="date" required/></label></div>
      </fieldset>
    </WizardPage>
    <WizardPage title="Équipe et vérification" description="Désignez les responsables et contrôlez les conflits de rôles.">
      <fieldset disabled={busy}>
        <div className="field-pair" key={siteId}><label className="field-label">Responsable d’audit<select name="leadId" className="field-input" defaultValue={initialAudit?.leadId||''} required><option value="" disabled>Choisir</option>{initialAudit&&!eligible.some(person=>person.id===initialAudit.leadId)&&<option value={initialAudit.leadId} disabled>Responsable non disponible — choisir un remplaçant</option>}{eligible.map(person=><option value={person.id} key={person.id}>{person.name}</option>)}</select></label><label className="field-label">Responsable audité<select name="auditeeId" className="field-input" defaultValue={initialAudit?.auditeeId||''} required><option value="" disabled>Choisir une autre personne</option>{initialAudit&&!eligible.some(person=>person.id===initialAudit.auditeeId)&&<option value={initialAudit.auditeeId} disabled>Responsable non disponible — choisir un remplaçant</option>}{eligible.map(person=><option value={person.id} key={person.id}>{person.name}</option>)}</select></label></div>
        {initialAudit&&<label className="field-label">Motif du changement<textarea name="reason" required maxLength={2000} rows={3} placeholder="Pourquoi modifier les dates, le périmètre ou les participants ?"/></label>}
        <p className="attachments-hint">Les deux responsables doivent être différents et habilités sur ce site. Les dates, participants et objectifs peuvent être modifiés avec un motif avant le démarrage. La checklist est conservée; vérifiez son adéquation au nouveau périmètre.</p>
      </fieldset>
    </WizardPage>
  </GuidedForm></div></div>;
}

function planChanges(event:ReportEvent):string[] {
  const labels:Record<string,string>={title:'Titre',standard:'Référentiel',scope:'Périmètre',starts_on:'Début',ends_on:'Fin',lead_id:'Responsable d’audit (ID)',auditee_id:'Responsable audité (ID)'};
  return Object.entries(labels).filter(([key])=>event.before?.[key]!==event.after[key]).map(([key,label])=>`${label} : ${String(event.before?.[key]??'—')} → ${String(event.after[key])}`);
}
