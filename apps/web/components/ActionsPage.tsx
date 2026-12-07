'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, ActionList, AuditEvent, WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import ActionDiscussion from './ActionDiscussion';
import ActionEffectiveness from './ActionEffectiveness';
import { ArrowLeft, ArrowUpRight, Check } from 'lucide-react';
import { RegisterExport, RegisterPagination } from './ui/RegisterControls';
import { actionsCsv } from '../lib/actions-csv.mjs';

const PAGE_SIZE = 25;
const message = (error: unknown) => error instanceof Error ? error.message : 'L’opération a échoué.';
type DueDiligenceSource={checkCode:string;outcome:string;sourceReference:string;note:string;checkedAt:string;performedByName:string;assessmentTitle:string;partyTitle:string;siteId:string};
export default function ActionsPage({context, siteName, revision, onCreate, onChanged,onOpenReport,onOpenRisk,onOpenObligation,onOpenHlsDiagnostic,initialSearch=''}: {context: WorkspaceContext; siteName: string; revision: number; onCreate: () => void; onChanged: () => Promise<void>;onOpenReport?:(id:string)=>void;onOpenRisk?:(id:string)=>void;onOpenObligation?:(id:string)=>void;onOpenHlsDiagnostic?:(diagnosticId:string,clauseId:string,siteId:string)=>void;initialSearch?:string}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedTrigger = useRef<HTMLButtonElement | null>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const [list,setList]=useState<ActionList>({items:[],total:0});
  const [status,setStatus]=useState('');
  const [search,setSearch]=useState(initialSearch);
  const [page,setPage]=useState(0);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [history,setHistory]=useState<{action:Action; events:AuditEvent[]} | null>(null);
  const [dueDiligenceSource,setDueDiligenceSource]=useState<{action:Action;source:DueDiligenceSource}|null>(null);
  const [discussion,setDiscussion]=useState<Action | null>(null);
  const [verification,setVerification]=useState<Action | null>(null);
  const sequence=useRef(0);
  const siteId=context.sites.find(site=>site.name===siteName)?.id;
  const load=useCallback(async (signal?:AbortSignal)=>{
    const request=++sequence.current;
    setLoading(true); setError('');
    const params=new URLSearchParams({limit:String(PAGE_SIZE),offset:String(page*PAGE_SIZE)});
    if(siteId)params.set('siteId',siteId);
    if(status)params.set('status',status);
    if(search.trim())params.set('search',search.trim());
    try {
      const result=await api<ActionList>(`actions?${params}`,context.tenant.id,{signal});
      if(signal?.aborted || request!==sequence.current)return;
      if(page>0 && page*PAGE_SIZE>=result.total){setPage(Math.max(0,Math.ceil(result.total/PAGE_SIZE)-1));return;}
      setList(result);
    } catch(e) {if(!signal?.aborted && request===sequence.current)setError(message(e));}
    finally {if(!signal?.aborted && request===sequence.current)setLoading(false);}
  },[context.tenant.id,siteId,status,search,page,revision]);
  useEffect(()=>{const controller=new AbortController();void load(controller.signal);return ()=>controller.abort();},[load]);
  async function toggle(action:Action){
    if(action.status==='closed' && (action.reportId||action.riskId||action.obligationId) && !window.confirm('La réouverture peut remettre le dossier associé en traitement. Continuer ?'))return;
    setBusy(true);setError('');
    try {await api(`actions/${action.id}`,context.tenant.id,{method:'PATCH',body:JSON.stringify({version:action.version,status:action.status==='open'?'closed':'open'})});await load();await onChanged();}
    catch(e){setError(message(e));if((e as {status?:number}).status===409)await load();}
    finally{setBusy(false);}
  }
  async function showHistory(action:Action){setBusy(true);setError('');try{const events=await api<AuditEvent[]>(`actions/${action.id}/history`,context.tenant.id);setHistory({action,events});}catch(e){setError(message(e));}finally{setBusy(false);}}
  async function showDueDiligenceSource(action:Action){if(!action.ethicsDueDiligenceId)return;setBusy(true);setError('');try{const source=await api<DueDiligenceSource>(`ethics/due-diligence/${action.ethicsDueDiligenceId}`,context.tenant.id);setDueDiligenceSource({action,source});}catch(e){setError(message(e));}finally{setBusy(false);}}
  async function showHlsSource(action:Action){if(!action.hlsDiagnosticClauseId)return;setBusy(true);setError('');try{const source=await api<{diagnosticId:string;siteId:string;clauseId:string}>(`hls-diagnostics/clauses/${action.hlsDiagnosticClauseId}/source`,context.tenant.id);onOpenHlsDiagnostic?.(source.diagnosticId,source.clauseId,source.siteId);}catch(e){setError(message(e));}finally{setBusy(false);}}
  async function exportFiltered(){
    setBusy(true);setError('');
    try {
      const params=new URLSearchParams();if(siteId)params.set('siteId',siteId);if(status)params.set('status',status);if(search.trim())params.set('search',search.trim());
      const result=await api<ActionList>(`actions/export?${params}`,context.tenant.id);
      const url=URL.createObjectURL(new Blob([actionsCsv(result.items)],{type:'text/csv;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='sentinelle-actions.csv';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e){setError(message(e));}finally{setBusy(false);}
  }
  const selected = list.items.find(action => action.id === selectedId);
  useEffect(() => {
    if (selected) detailHeading.current?.focus();
  }, [selected?.id]);

  function statusLabel(action: Action) {
    return action.status === 'closed' ? 'Clôturée' : action.priority === 'high' ? 'Prioritaire' : 'En cours';
  }

  return <div className="module-page actions-register">
    <header className="module-header">
      <h1>Mes actions</h1>
      {context.canWrite && <button type="button" className="button button-primary" disabled={busy} onClick={onCreate}>Nouvelle action</button>}
    </header>
    {error && <p className="document-error" role="alert">{error} <button type="button" onClick={() => void load()}>Réessayer</button></p>}
    <section className="task-register" hidden={Boolean(selected)} aria-label="Plan d’actions">
      <div className="pill-filter-bar" role="group" aria-label="Filtrer par statut">
        {([['', 'Toutes'], ['open', 'En cours'], ['closed', 'Terminées']] as const).map(([val, label]) => (
          <button
            key={label}
            type="button"
            className={`pill-filter-chip ${status === val ? 'is-active' : ''}`}
            aria-pressed={status === val}
            onClick={() => { setStatus(val); setPage(0); }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="register-filter-bar">
        <label className="register-search">Rechercher<input type="search" maxLength={200} placeholder="Action, origine, clause…" value={search} onChange={event => {setSearch(event.target.value);setPage(0);}} /></label>
        <label className="register-filter">Statut<select value={status} onChange={event => {setStatus(event.target.value);setPage(0);}}>
          <option value="">Toutes</option><option value="open">En cours</option><option value="closed">Terminées</option>
        </select></label>
        <RegisterExport disabled={loading || busy || Boolean(error) || !list.total} onExport={() => void exportFiltered()} />
      </div>
      {loading ? <p className="register-message" role="status">Chargement des actions…</p> : !error && <>
        {list.items.length ? <ul className="task-records">
          {list.items.map(action => <li key={action.id}>
            <button type="button" className="task-record-title" onClick={event => {selectedTrigger.current=event.currentTarget;setSelectedId(action.id);}}>
              <strong>{action.title}</strong><span>{[action.siteName, action.ownerName].filter(Boolean).join(' · ')}</span>
            </button>
            <span className="record-status" data-priority={action.status==='open' && action.priority==='high'}>{statusLabel(action)}</span>
            <time dateTime={action.dueDate || undefined}>{action.dueDate || 'Sans échéance'}</time>
            {context.canWrite && <button type="button" className="button button-outline task-next" disabled={busy} onClick={() => void toggle(action)}><Check size={16}/>{action.status==='closed'?'Rouvrir':'Clôturer'}</button>}
          </li>)}
        </ul> : <p className="register-message">Aucune action ne correspond aux filtres.</p>}
        <RegisterPagination total={list.total} page={page} size={PAGE_SIZE} busy={busy} onChange={setPage} />
      </>}
    </section>
    {selected && <article className="task-detail">
      <button type="button" className="button button-outline" onClick={() => {setSelectedId(null);requestAnimationFrame(() => selectedTrigger.current?.focus());}}><ArrowLeft size={17}/> Retour aux actions</button>
      <header><div><span className="record-status" data-priority={selected.status==='open' && selected.priority==='high'}>{statusLabel(selected)}</span><h2 ref={detailHeading} tabIndex={-1}>{selected.title}</h2></div>
        {context.canWrite && <button type="button" className="button button-primary" disabled={busy} onClick={() => void toggle(selected)}>{selected.status==='closed'?'Rouvrir l’action':'Clôturer l’action'}</button>}
      </header>
      <dl>
        <div><dt>Site</dt><dd>{selected.siteName || '—'}</dd></div>
        <div><dt>Responsable</dt><dd>{selected.ownerName || '—'}</dd></div>
        <div><dt>Échéance</dt><dd>{selected.dueDate || 'Sans échéance'}</dd></div>
        <div><dt>Origine</dt><dd>{selected.origin || '—'}</dd></div>
      </dl>
      {(selected.reportId || selected.riskId || selected.obligationId || selected.hlsDiagnosticClauseRef || selected.ethicsDueDiligenceId) && <section>
        <h3>Origine de l’action</h3>
        <div className="task-detail-tools">
          {selected.reportId && <button type="button" className="button button-outline" onClick={() => onOpenReport?.(selected.reportId!)}>Signalement source <ArrowUpRight size={16}/></button>}
          {selected.riskId && <button type="button" className="button button-outline" onClick={() => onOpenRisk?.(selected.riskId!)}>Risque source <ArrowUpRight size={16}/></button>}
          {selected.obligationId && <button type="button" className="button button-outline" onClick={() => onOpenObligation?.(selected.obligationId!)}>Obligation source <ArrowUpRight size={16}/></button>}
          {selected.hlsDiagnosticClauseRef && <button type="button" className="button button-outline" disabled={busy} onClick={() => void showHlsSource(selected)}>Clause {selected.hlsDiagnosticClauseRef} <ArrowUpRight size={16}/></button>}
          {selected.ethicsDueDiligenceId && <button type="button" className="button button-outline" disabled={busy} onClick={() => void showDueDiligenceSource(selected)}>Constat de diligence <ArrowUpRight size={16}/></button>}
        </div>
      </section>}
      <section><h3>Suivi</h3><div className="task-detail-tools">
        <button type="button" className="button button-outline" disabled={busy} onClick={() => setDiscussion(selected)}>Commentaires</button>
        <button type="button" className="button button-outline" disabled={busy} onClick={() => setVerification(selected)}>{selected.status==='closed'?'Vérifier l’efficacité':'Historique efficacité'}</button>
        <button type="button" className="button button-outline" disabled={busy} onClick={() => void showHistory(selected)}>Historique</button>
      </div></section>
    </article>}
    {history&&<div className="modal-backdrop" onClick={()=>setHistory(null)}><section className="modal history-modal" role="dialog" aria-modal="true" aria-label="Historique de l’action" onClick={e=>e.stopPropagation()}><button className="modal-close" aria-label="Fermer" onClick={()=>setHistory(null)}>×</button><h2>Historique : {history.action.title}</h2><p>Les 100 derniers événements sont affichés.</p>{history.events.length?<ol className="history-list">{history.events.map(event=><li key={event.id}><b>{event.operation==='INSERT'?'Action créée':'Action mise à jour'}</b><span>{context.members.find(member=>member.id===event.actorId)?.name||'Membre autorisé'} · {new Date(event.occurredAt).toLocaleString('fr-FR')}</span></li>)}</ol>:<p>Aucun événement disponible.</p>}</section></div>}
    {dueDiligenceSource&&<div className="modal-backdrop" onClick={()=>setDueDiligenceSource(null)}><section className="modal history-modal" role="dialog" aria-modal="true" aria-label="Constat de diligence source" onClick={e=>e.stopPropagation()}><button className="modal-close" aria-label="Fermer" onClick={()=>setDueDiligenceSource(null)}>×</button><span className="eyebrow">SOURCE DE L’ACTION · DILIGENCE RENFORCÉE</span><h2>{dueDiligenceSource.action.title}</h2><p>Tiers : {dueDiligenceSource.source.partyTitle} · Évaluation : {dueDiligenceSource.source.assessmentTitle}</p><p>Contrôle : {dueDiligenceSource.source.checkCode} · Résultat : {dueDiligenceSource.source.outcome}</p><p>Source vérifiée : {dueDiligenceSource.source.sourceReference}</p>{dueDiligenceSource.source.note&&<p>Constat : {dueDiligenceSource.source.note}</p>}<small>{dueDiligenceSource.source.performedByName} · {new Date(dueDiligenceSource.source.checkedAt).toLocaleString('fr-FR')}</small></section></div>}
    {verification&&<ActionEffectiveness context={context} action={verification} onClose={()=>setVerification(null)} onOpenReport={onOpenReport} onOpenRisk={onOpenRisk} onOpenHlsDiagnostic={action=>void showHlsSource(action)}/>}
    {discussion&&<ActionDiscussion context={context} actionId={discussion.id} title={discussion.title} onClose={()=>setDiscussion(null)}/>}
  </div>;
}
