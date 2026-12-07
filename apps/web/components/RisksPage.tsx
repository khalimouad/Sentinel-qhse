'use client';

import RecordWorkspace from './ui/RecordWorkspace';
import { RegisterExport } from './ui/RegisterControls';
import { useCallback,useEffect,useRef,useState } from 'react';
import { Check,Plus,Search } from 'lucide-react';
import type { Action,Risk,RiskCategory,RiskDetail,RiskList,RiskStatus,ReportEvent,WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import { downloadRegisterCsv } from '../lib/register-csv.mjs';
import ActionDiscussion from './ActionDiscussion';
import GuidedForm, { WizardPage } from './ui/GuidedForm';
import ChoiceCards from './ui/ChoiceCards';
const categories:Record<RiskCategory,string>={quality:'Qualité',safety:'Santé et sécurité',environment:'Environnement',compliance:'Conformité',governance:'Gouvernance',corruption:'Corruption',other:'Autre'};
const states:Record<RiskStatus,string>={active:'En traitement',accepted:'Accepté',archived:'Archivé'};
const empty:RiskList={items:[],total:0,scopeTotal:0,overdue:0,matrix:[]};
const level=(score:number):'low'|'moderate'|'high'|'critical'=>score<=4?'low':score<=9?'moderate':score<=16?'high':'critical';
const levels={low:'Faible',moderate:'Modéré',high:'Élevé',critical:'Critique'};
const message=(error:unknown)=>error instanceof Error?error.message:'L’opération a échoué.';
const dateAfterDays=(days:number)=>{const date=new Date();date.setDate(date.getDate()+days);return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;};
export default function RisksPage({context,siteName,initialRiskId,onActionsChanged,initialCategory,onSafetyMetrics}:{context:WorkspaceContext;siteName:string;initialRiskId?:string;onActionsChanged:()=>Promise<void>;initialCategory?:string;onSafetyMetrics?:()=>void}) {
  const tenant=context.tenant.id;
  const [list,setList]=useState<RiskList>(empty);
  const [detail,setDetail]=useState<RiskDetail|null>(null);
  const [search,setSearch]=useState('');
  const [status,setStatus]=useState('');
  const [category,setCategory]=useState(initialCategory||'');
  const [cell,setCell]=useState<{likelihood:number;severity:number}|null>(null);
  const [page,setPage]=useState(0);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [editing,setEditing]=useState<'create'|'assessment'|null>(null);
  const [actionForm,setActionForm]=useState(false);
  const [criticalActionSuggestion,setCriticalActionSuggestion]=useState(false);
  const [discussion,setDiscussion]=useState<{id:string;title:string}|null>(null);
  const [recordDiscussion,setRecordDiscussion]=useState(false);
  const [history,setHistory]=useState<ReportEvent[]|null>(null);
  const generation=useRef(0);
  const listGeneration=useRef(0);
  const pending=useRef(false);
  const alive=useRef(true);
  const risk=detail?.risk;
  const actions=detail?.actions||[];
  const dirty=!!editing||actionForm;
  const name=(id:string|null)=>context.members.find(member=>member.id===id)?.name||id||'—';
  const load=useCallback(async(signal?:AbortSignal)=>{
    const request=++listGeneration.current;
    const params=new URLSearchParams({search,limit:'25',offset:String(page*25)});
    const site=context.sites.find(site=>site.name===siteName);
    if(site)params.set('siteId',site.id);if(status)params.set('status',status);if(category)params.set('category',category);
    if(cell){params.set('likelihood',String(cell.likelihood));params.set('severity',String(cell.severity));}
    const result=await api<RiskList>(`risks?${params}`,tenant,{signal});
    if(alive.current&&!signal?.aborted&&request===listGeneration.current){setList(result);if(page>0&&page*25>=result.total)setPage(Math.max(0,Math.ceil(result.total/25)-1));}
  },[tenant,context.sites,siteName,search,status,category,cell,page]);
  async function exportDuerp(){
    const target=window.open('about:blank','_blank');if(!target){setError('Autorisez l’ouverture de la fenêtre pour produire le document unique.');return;}
    setBusy(true);setError('');
    try{
      const params=new URLSearchParams({category:'safety'});const site=context.sites.find(value=>value.name===siteName);if(site)params.set('siteId',site.id);
      const result=await api<{items:Risk[];total:number}>(`risks/export?${params}`,tenant);const rows=result.items.filter(item=>item.status!=='archived');
      const esc=(value:unknown)=>String(value??'—').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
      target.document.open();target.document.write(`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Document unique d’évaluation des risques professionnels</title><style>body{font:12px/1.5 Arial,sans-serif;color:#202520;margin:28px}h1{font-size:22px}h2{font-size:15px;margin:24px 0 6px}small{color:#555}table{width:100%;border-collapse:collapse;margin:8px 0 18px}th,td{border:1px solid #777;padding:6px;text-align:left;vertical-align:top}th{background:#e9eee8}section{break-inside:avoid}@media print{body{margin:12mm}h2{break-after:avoid}section{break-inside:avoid}}</style><h1>Document unique d’évaluation des risques professionnels</h1><p>Site : ${esc(site?.name||'Tous les sites')} · Édité le ${esc(new Date().toLocaleDateString('fr-FR'))} · ${rows.length} risque(s) en traitement ou accepté(s)</p><p>Évaluation issue des risques enregistrés. Les cotations résiduelles sont celles justifiées dans chaque fiche; les actions restent suivies dans le plan commun.</p>${rows.map((item,index)=>`<section><h2>${index+1}. ${esc(item.title)} · ${esc(item.status==='accepted'?'Accepté':'En traitement')}</h2><table><tbody><tr><th>Unité / poste / situation</th><td>${esc(item.workUnit)} / ${esc(item.jobPosition)} / ${esc(item.workSituation)}</td></tr><tr><th>Personnes exposées</th><td>${esc(item.exposedPersons)}</td></tr><tr><th>Danger / risque</th><td>${esc(item.description)}</td></tr><tr><th>Cotation initiale</th><td>${item.inherentLikelihood} × ${item.inherentSeverity} = ${item.inherentScore}/25</td></tr><tr><th>Cotation résiduelle</th><td>${item.residualLikelihood} × ${item.residualSeverity} = ${item.residualScore}/25</td></tr><tr><th>Prévention et maîtrise</th><td>${esc(item.controls)}</td></tr><tr><th>Responsable / prochaine revue</th><td>${esc(context.members.find(member=>member.id===item.ownerId)?.name||item.ownerId)} / ${esc(item.nextReviewOn)}</td></tr></tbody></table></section>`).join('')||'<p>Aucun risque SST enregistré.</p>'}<script>window.onload=()=>window.print()</script></html>`);target.document.close();
    }catch(e){target.close();setError(message(e));}finally{setBusy(false);}
  }
  async function exportFiltered(){
    setBusy(true);setError('');
    try{const params=new URLSearchParams({search});const site=context.sites.find(site=>site.name===siteName);if(site)params.set('siteId',site.id);if(status)params.set('status',status);if(category)params.set('category',category);if(cell){params.set('likelihood',String(cell.likelihood));params.set('severity',String(cell.severity));}const result=await api<{items:Risk[];total:number}>(`risks/export?${params}`,tenant);downloadRegisterCsv('risks',result.items);}
    catch(e){setError(message(e));}finally{setBusy(false);}
  }
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;};},[]);
  useEffect(()=>{
    if(!context.canWrite){setLoading(false);return;}
    const controller=new AbortController();setLoading(true);
    const timer=setTimeout(()=>{void load(controller.signal).catch(e=>{if(!controller.signal.aborted){setList(empty);setError(message(e));}}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});},200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[load,context.canWrite]);
  const fetchDetail=useCallback(async(id:string)=>{
    const request=++generation.current;setDetail(null);setHistory(null);setError('');
    try{const result=await api<RiskDetail>(`risks/${id}`,tenant);if(alive.current&&request===generation.current)setDetail(result);}
    catch(e){if(alive.current&&request===generation.current)setError(message(e));}
  },[tenant]);
  useEffect(()=>{if(initialRiskId&&context.canWrite)void fetchDetail(initialRiskId);},[initialRiskId,fetchDetail,context.canWrite]);
  function open(id:string){if(pending.current||(dirty&&!window.confirm('Abandonner la saisie non enregistrée ?')))return;setEditing(null);setActionForm(false);setRecordDiscussion(false);void fetchDetail(id);}
  async function mutate(path:string,input:unknown,method='POST',changesActions=false){
    if(pending.current)return;pending.current=true;setBusy(true);setError('');const request=++generation.current;
    try{
      const saved=await api<RiskDetail>(path,tenant,{method,body:JSON.stringify(input)});
      if(alive.current&&request===generation.current){setDetail(saved);setEditing(null);setActionForm(false);setHistory(null);await load().catch(()=>{if(alive.current)setError('Enregistrement effectué. Actualisez la liste pour la recharger.');});}
      if(changesActions)await onActionsChanged().catch(()=>{if(alive.current)setError('Action enregistrée. Actualisez le plan d’actions.');});
    }catch(e){if(alive.current&&request===generation.current)setError(message(e));}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  async function decide(command:'accept'|'reopen'|'archive'){
    if(!risk||busy||dirty)return;
    const note=window.prompt(command==='accept'?'Pourquoi le risque résiduel est-il acceptable ? Décrivez les preuves et conditions de cette décision.':command==='archive'?'Motif d’archivage du risque :':'Motif de retour en traitement :')?.trim();
    if(note)await mutate(`risks/${risk.id}/decisions`,{revision:risk.revision,command,note});
  }
  async function toggle(action:Action){
    if(!risk||pending.current||dirty)return;
    if(action.status==='closed'&&!window.confirm('Rouvrir cette action ? Le risque reviendra en traitement et son acceptation éventuelle sera invalidée.'))return;
    pending.current=true;setBusy(true);setError('');const request=++generation.current;let changed=false;
    try{
      await api<Action>(`actions/${action.id}`,tenant,{method:'PATCH',body:JSON.stringify({version:action.version,status:action.status==='open'?'closed':'open'})});changed=true;
      const saved=await api<RiskDetail>(`risks/${risk.id}`,tenant);
      if(alive.current&&request===generation.current){setDetail(saved);setHistory(null);await load();}await onActionsChanged();
    }catch(e){if(alive.current&&request===generation.current)setError(changed?'Action enregistrée. Actualisez le risque pour vérifier son état.':message(e));}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  async function showHistory(){
    if(!risk||pending.current)return;const request=generation.current;
    try{const events=await api<ReportEvent[]>(`risks/${risk.id}/history`,tenant);if(alive.current&&request===generation.current)setHistory(events);}
    catch(e){if(alive.current&&request===generation.current)setError(message(e));}
  }
  if(!context.canWrite)return <div className="module-page"><h1>Risques</h1><p className="report-privacy">Le registre opérationnel des risques est réservé aux responsables habilités du site.</p></div>;
  return <div className="module-page documents-page risks-page">
    <div className="module-header"><div><div className="eyebrow">MAÎTRISE DES RISQUES</div><h1>{initialCategory==='safety'?'Évaluation des risques professionnels':'Registre des risques'}</h1><p>{initialCategory==='safety'?'Document unique par unité de travail, poste et situation dangereuse.':'Évaluer, traiter et revoir les risques de vos sites.'}</p></div>{initialCategory==='safety'&&<><button type="button" className="button button-outline" disabled={busy} onClick={()=>void exportDuerp()}>Imprimer le document unique</button>{onSafetyMetrics&&<button type="button" className="button button-outline" disabled={busy} onClick={onSafetyMetrics}>Indicateurs SST</button>}</>}<button className="button" disabled={busy} onClick={()=>{if(!dirty||window.confirm('Abandonner la saisie non enregistrée ?')){generation.current++;setEditing('create');setActionForm(false);setDetail(null);setHistory(null);setError('');}}}><Plus size={14}/>Nouveau risque</button></div>
    {error&&<p role="alert" className="document-error">{error} <button type="button" disabled={busy} onClick={()=>{if(risk)open(risk.id);else void load().catch(e=>setError(message(e)));}}>Actualiser</button></p>}
    <section className="panel risk-matrix-panel" aria-label="Matrice des risques résiduels" aria-busy={loading}><div className="audit-template-heading"><h2>Cartographie résiduelle</h2><span>{loading?'Chargement…':`${list.scopeTotal} risques · ${list.overdue} revues en retard`}</span></div><p className="attachments-hint">Probabilité × gravité, échelles de 1 (minimum) à 5 (maximum). La matrice porte sur tous les risques autorisés correspondant au site, à la catégorie, au statut et à la recherche. Cliquez une case pour filtrer la liste.</p><div className="risk-matrix-wrap"><div className="risk-matrix-axis">Probabilité ↑</div><div className="risk-matrix">{[5,4,3,2,1].flatMap(likelihood=>[1,2,3,4,5].map(severity=>{
      const count=list.matrix.find(item=>item.likelihood===likelihood&&item.severity===severity)?.count||0;
      const selected=cell?.likelihood===likelihood&&cell.severity===severity;
      return <button type="button" key={`${likelihood}.${severity}`} className={`risk-cell risk-${level(likelihood*severity)} ${selected?'selected':''}`} disabled={busy||loading} aria-pressed={selected} aria-label={`Probabilité ${likelihood}, gravité ${severity}, score ${likelihood*severity} : ${count} risques`} onClick={()=>{setCell(selected?null:{likelihood,severity});setPage(0);}}><small>P{likelihood} × G{severity}</small><b>{count}</b><span>Score {likelihood*severity}</span></button>;
    }))}</div></div><p className="attachments-hint">Gravité → · Seuils initiaux : 1–4 faible, 5–9 modéré, 10–16 élevé, 17–25 critique. Ces niveaux ne constituent pas une décision d’acceptation automatique.</p>{cell&&<button type="button" className="button button-outline" disabled={busy} onClick={()=>{setCell(null);setPage(0);}}>Effacer la case sélectionnée</button>}</section>
    {editing&&<RiskForm key={editing==='create'?'create':`${risk?.id}.${risk?.revision}`} context={context} siteName={siteName} defaultCategory={category} risk={editing==='assessment'?risk:undefined} busy={busy} error={error} onCancel={()=>setEditing(null)} onSave={input=>mutate(editing==='assessment'&&risk?`risks/${risk.id}/assessment`:'risks',{...input,...(editing==='assessment'&&risk?{revision:risk.revision}:{})},editing==='assessment'?'PATCH':'POST')}/>}
    <RecordWorkspace recordId={risk?.id}><section className="panel documents-list" aria-label="Liste des risques"><RegisterExport disabled={busy || loading || !context.canWrite} onExport={() => void exportFiltered()} /><div className="pill-filter-bar" role="group" aria-label="Filtrer par catégorie">{[['', 'Toutes'], ...Object.entries(categories)].map(([value, label]) => <button key={value || 'all'} type="button" className={`pill-filter-chip ${category === value ? 'is-active' : ''}`} aria-pressed={category === value} disabled={busy} onClick={() => { setCategory(value); setCell(null); setPage(0); }}>{label}</button>)}</div><label className="documents-toolbar"><Search size={14}/><input aria-label="Rechercher un risque" placeholder="Titre ou description…" value={search} disabled={busy} onChange={event=>{setSearch(event.target.value);setCell(null);setPage(0);}}/></label><label className="report-filter">Statut<select value={status} disabled={busy} onChange={event=>{setStatus(event.target.value);setCell(null);setPage(0);}}><option value="">Tous</option>{Object.entries(states).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label><label className="report-filter">Catégorie<select value={category} disabled={busy} onChange={event=>{setCategory(event.target.value);setCell(null);setPage(0);}}><option value="">Toutes</option>{Object.entries(categories).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
      {loading?<p className="documents-empty" role="status">Chargement…</p>:list.items.length?list.items.map(item=><button data-record-id={item.id} type="button" key={item.id} disabled={busy} className={`document-list-item ${risk?.id===item.id?'selected':''}`} onClick={()=>open(item.id)}><b>{item.title}</b><span className="document-list-meta">{item.siteName} · {states[item.status]}<span className={`risk-score risk-${level(item.residualScore)}`}>{levels[level(item.residualScore)]} · {item.residualScore}/25</span><span>Revue : {item.nextReviewOn}{item.reviewOverdue?' · En retard':''}</span></span></button>):<p className="documents-empty">Aucun risque dans cette vue.</p>}
      <p className="document-list-foot">{list.total} risques dans la liste · Page {page+1}</p><div className="audit-list-pagination"><button className="button button-outline" type="button" disabled={busy||loading||page===0} onClick={()=>setPage(value=>value-1)}>Précédent</button><button className="button button-outline" type="button" disabled={busy||loading||(page+1)*25>=list.total} onClick={()=>setPage(value=>value+1)}>Suivant</button></div>
    </section><section className="panel document-detail" aria-label="Détail du risque">{!risk?<div className="document-start"><h2>Du risque aux mesures de traitement</h2><p>Sélectionnez un risque ou créez sa première évaluation. Les mesures de traitement utilisent le plan d’actions partagé.</p></div>:<>
      <div className="document-title"><div><span className="document-code">{categories[risk.category]} · {risk.siteName}</span><h2>{risk.title}</h2></div><span className="document-status">{states[risk.status]}</span></div><div className="report-facts"><span>Responsable<b>{name(risk.ownerId)}</b></span><span>Prochaine revue<b>{risk.nextReviewOn}{risk.reviewOverdue?' · En retard':''}</b></span><span>Risque initial<b>{risk.inherentLikelihood} × {risk.inherentSeverity} = {risk.inherentScore}/25</b></span><span>Risque résiduel<b>{risk.residualLikelihood} × {risk.residualSeverity} = {risk.residualScore}/25</b></span></div><h3>Description du risque</h3><p className="audit-scope">{risk.description}</p>{risk.category==='safety'&&<><h3>Contexte professionnel</h3><p>Unité de travail : {risk.workUnit||'À compléter'} · Poste : {risk.jobPosition||'À compléter'}</p><p>Situation dangereuse : {risk.workSituation||'À compléter'}</p><p>Personnes exposées : {risk.exposedPersons||'À compléter'}</p></>}{risk.category==='corruption'&&<p>Processus : {risk.processName||'—'} · Fonction : {risk.functionName||'—'} · Pays : {risk.country||'—'}</p>}<h3>Mesures de maîtrise et justification de la cotation</h3><p className="audit-scope">{risk.controls}</p>
      {risk.acceptanceNote&&<div className="document-decision-note"><b>Acceptation du risque résiduel</b><p>{risk.acceptanceNote}</p><small>{name(risk.acceptedBy)} · {risk.acceptedAt&&new Date(risk.acceptedAt).toLocaleString('fr-FR')}</small></div>}
      {risk.status==='active'&&risk.residualScore>=17&&!actions.some(action=>action.status==='open')&&<section className="workflow-suggestion" aria-label="Suite proposée pour un risque critique"><div><span className="section-kicker">SUITE PROPOSÉE · RISQUE CRITIQUE {risk.residualScore}/25</span><h3>Préparer une action de traitement</h3><p>Le score résiduel atteint le seuil critique configuré (17/25). Une action liée à ce risque est recommandée; cette proposition ne modifie pas son statut et ne vaut pas acceptation.</p><small>Source : cotation résiduelle {risk.residualLikelihood} × {risk.residualSeverity} · {risk.title}</small></div><button type="button" className="button button-primary" disabled={busy||dirty||actions.some(action=>action.status==='open')} onClick={()=>{setCriticalActionSuggestion(true);setActionForm(true);}}>Préparer l’action</button></section>}
      <div className="document-commands">{risk.status==='active'&&<><button type="button" className="button" disabled={busy||dirty} onClick={()=>setEditing('assessment')}>Réévaluer</button><button type="button" className="button button-outline" disabled={busy||dirty} onClick={()=>{setCriticalActionSuggestion(false);setActionForm(true);}}>Ajouter une action</button>{risk.ownerId!==context.actor.id&&<button type="button" className="button" disabled={busy||dirty||risk.reviewOverdue||actions.some(action=>action.status!=='closed')} onClick={()=>void decide('accept')}>Accepter le risque résiduel</button>}</>}{risk.status!=='active'&&<button type="button" className="button" disabled={busy||dirty} onClick={()=>void decide('reopen')}>Remettre en traitement</button>}{risk.status!=='archived'&&<button type="button" className="button button-outline" disabled={busy||dirty||actions.some(action=>action.status!=='closed')} onClick={()=>void decide('archive')}>Archiver avec motif</button>}<button type="button" className="button button-outline" disabled={busy} onClick={()=>setRecordDiscussion(true)}>Commentaires du risque</button><button type="button" className="button button-outline" disabled={busy} onClick={()=>void showHistory()}>Historique</button></div>
      <p className="attachments-hint">L’acceptation est réservée à une personne distincte du responsable, après clôture des actions et mise à jour de la date de revue. Une action rouverte remet automatiquement le risque en traitement. Révision {risk.revision}.</p>
      <section className="report-linked-actions"><h3>Actions de traitement · {actions.length}</h3>{actions.map(action=><div key={action.id}><button type="button" className={`check-action ${action.status==='closed'?'checked':''}`} disabled={busy||dirty} aria-label={action.status==='closed'?'Rouvrir l’action':'Clôturer l’action'} onClick={()=>void toggle(action)}>{action.status==='closed'&&<Check size={13}/>}</button><span><b>{action.title}</b><small>{action.ownerName} · {action.dueDate||'Sans échéance'}</small></span><em>{action.status==='closed'?'Clôturée':'En cours'}</em><button className="button button-outline" type="button" disabled={busy} onClick={()=>setDiscussion({id:action.id,title:action.title})}>Commentaires</button></div>)}{!actions.length&&<p>Aucune action liée.</p>}</section>
      {actionForm&&<form className="risk-action-form" onSubmit={event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget).entries());if(!values.dueDate)delete values.dueDate;void mutate(`risks/${risk.id}/actions`,{...values,revision:risk.revision},'POST',true);}}><fieldset disabled={busy}><legend>Nouvelle action de traitement</legend><label className="field-label">Intitulé<input name="title" className="field-input" required maxLength={500} defaultValue={criticalActionSuggestion?`Traiter le risque : ${risk.title}`:''}/></label><label className="field-label">Responsable<select name="ownerId" className="field-input" required defaultValue={(context.documentReviewers[risk.siteId]||[]).some(person=>person.id===risk.ownerId)?risk.ownerId:''}><option value="" disabled>Choisir</option>{(context.documentReviewers[risk.siteId]||[]).map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label><label className="field-label">Priorité<select name="priority" className="field-input" defaultValue={criticalActionSuggestion?'high':'normal'}><option value="normal">Normale</option><option value="high">Haute</option></select></label><label className="field-label">Échéance<input name="dueDate" className="field-input" type="date" defaultValue={criticalActionSuggestion?dateAfterDays(30):''}/></label><div className="document-commands"><button className="button" type="submit">Créer l’action</button><button className="button button-outline" type="button" onClick={()=>{setActionForm(false);setCriticalActionSuggestion(false);}}>Fermer</button></div></fieldset></form>}
      {history&&<div className="document-history"><h3>Historique attribué (100 derniers événements)</h3>{history.map(event=><div key={event.id}><b>{String(event.after.last_change_note||event.operation)}</b><span>{name(event.actorId)} · {new Date(event.occurredAt).toLocaleString('fr-FR')}</span><span>Initial : {String(event.after.inherent_score)} · Résiduel : {String(event.after.residual_score)} · {states[event.after.status as RiskStatus]} · Révision {String(event.after.revision)}</span>{typeof event.after.acceptance_note==='string'&&<p>{event.after.acceptance_note}</p>}</div>)}</div>}
    </>}</section></RecordWorkspace>
    {discussion&&<ActionDiscussion key={discussion.id} context={context} actionId={discussion.id} title={discussion.title} onClose={()=>setDiscussion(null)}/>}
    {recordDiscussion&&risk&&<ActionDiscussion key={`risk-${risk.id}`} context={context} actionId={risk.id} targetType="risk" title={risk.title} onClose={()=>setRecordDiscussion(false)}/>}
  </div>;
}
function RiskForm({context,siteName,defaultCategory,risk,busy,error,onSave,onCancel}:{context:WorkspaceContext;siteName:string;defaultCategory:string;risk?:Risk;busy:boolean;error?:string;onSave:(input:Record<string,unknown>)=>Promise<void>;onCancel:()=>void}) {
  const [siteId,setSiteId]=useState(risk?.siteId||context.sites.find(site=>site.name===siteName)?.id||context.sites[0]?.id||'');
  const people=context.documentReviewers[siteId]||[];
  const [selectedCategory,setSelectedCategory]=useState(risk?.category||defaultCategory||'quality');
  const scores=[['inherentLikelihood','Probabilité initiale',risk?.inherentLikelihood],['inherentSeverity','Gravité initiale',risk?.inherentSeverity],['residualLikelihood','Probabilité résiduelle',risk?.residualLikelihood],['residualSeverity','Gravité résiduelle',risk?.residualSeverity]] as const;
  return <div className="modal-backdrop" onClick={()=>{if(!busy)onCancel();}}><div onClick={e=>e.stopPropagation()}><GuidedForm className="modal document-form" title={risk?'Réévaluer le risque':'Première évaluation du risque'} description="Décrivez le risque, documentez les cotations et confirmez les mesures de maîtrise." busy={busy} error={error} onCancel={onCancel} submitLabel={risk?'Enregistrer la réévaluation':'Enregistrer le risque'} onSubmit={event=>{
    event.preventDefault();const values:Record<string,unknown>=Object.fromEntries(new FormData(event.currentTarget).entries());for(const [key] of scores)values[key]=Number(values[key]);void onSave(values);
  }}>
    <WizardPage title="Description et contexte" description="Identifiez la situation, sa catégorie et son périmètre.">
      <fieldset disabled={busy}>
        <label className="field-label">Titre<input className="field-input" name="title" required maxLength={300} defaultValue={risk?.title}/></label>
        <label className="field-label">Description du risque<textarea name="description" required maxLength={6000} rows={3} defaultValue={risk?.description}/></label>
        <ChoiceCards
          name="category"
          label="Catégorie du risque"
          value={selectedCategory}
          onChange={setSelectedCategory}
          columns={3}
          options={Object.entries(categories).map(([value, label]) => ({ value, label }))}
        />
        <div className="field-pair"><label className="field-label">Processus<input name="processName" maxLength={200} defaultValue={risk?.processName||''}/></label><label className="field-label">Fonction concernée<input name="functionName" maxLength={200} defaultValue={risk?.functionName||''}/></label></div>
        <label className="field-label">Pays<input name="country" maxLength={80} defaultValue={risk?.country||''}/></label>
        {selectedCategory==='safety'&&<><div className="field-pair"><label className="field-label">Unité de travail<input name="workUnit" required maxLength={200} defaultValue={risk?.workUnit||''}/></label><label className="field-label">Poste concerné<input name="jobPosition" required maxLength={200} defaultValue={risk?.jobPosition||''}/></label></div><label className="field-label">Situation de travail dangereuse<textarea name="workSituation" required maxLength={1000} defaultValue={risk?.workSituation||''}/></label><label className="field-label">Personnes exposées<textarea name="exposedPersons" required maxLength={1000} defaultValue={risk?.exposedPersons||''} placeholder="Catégories de travailleurs, visiteurs ou sous-traitants concernés"/></label></>}
        {!risk&&<label className="field-label">Site<select name="siteId" className="field-input" required value={siteId} onChange={event=>setSiteId(event.target.value)}>{context.sites.map(site=><option key={site.id} value={site.id}>{site.name}</option>)}</select></label>}
      </fieldset>
    </WizardPage>
    <WizardPage title="Évaluation et maîtrise" description="Justifiez les niveaux, les mesures de contrôle et la prochaine revue.">
      <fieldset disabled={busy}>
        <label className="field-label" key={siteId}>Responsable<select name="ownerId" className="field-input" required defaultValue={people.some(person=>person.id===(risk?.ownerId||context.actor.id))?(risk?.ownerId||context.actor.id):''}><option value="" disabled>Choisir</option>{risk&&!people.some(person=>person.id===risk.ownerId)&&<option value={risk.ownerId} disabled>Ancien responsable — choisir un remplaçant</option>}{people.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
        <div className="risk-score-fields">{scores.map(([key,label,value])=><label key={key} className="field-label">{label}<select className="field-input" name={key} defaultValue={value||3}>{[1,2,3,4,5].map(number=><option key={number} value={number}>{number}{number===1?' · Minimum':number===5?' · Maximum':''}</option>)}</select></label>)}</div>
        <label className="field-label">Mesures de maîtrise et justification des cotations<textarea name="controls" required rows={3} maxLength={4000} defaultValue={risk?.controls}/></label>
        <label className="field-label">Prochaine revue<input className="field-input" type="date" name="nextReviewOn" required defaultValue={risk?.nextReviewOn}/></label>
        {risk&&<label className="field-label">Motif de réévaluation<textarea name="reason" rows={2} required maxLength={4000}/></label>}
        <p className="attachments-hint">Échelles initiales fixes de 1 à 5. La cotation résiduelle est une évaluation humaine justifiée, pas une réduction calculée automatiquement.</p>
      </fieldset>
    </WizardPage>
  </GuidedForm></div></div>;
}
