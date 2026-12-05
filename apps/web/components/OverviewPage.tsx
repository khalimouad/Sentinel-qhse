'use client';
import { useEffect,useRef,useState } from 'react';
import type { ReactNode } from 'react';
import { Activity, ArrowRight, CalendarDays, Check, ClipboardCheck, ListChecks, RefreshCw, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { Action,OverviewSummary,WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
import ActionDiscussion from './ActionDiscussion';

type Props={context:WorkspaceContext|null;siteName:string;reload:number;onNavigate:(page:string)=>void;onActionChanged:()=>Promise<void>;onOpenReport:(id:string)=>void;onOpenAction:(title:string)=>void;onOpenHlsDiagnostic?:(diagnosticId:string,clauseId:string,siteId:string)=>void};
export default function OverviewPage({context,siteName,onNavigate,onActionChanged,onOpenReport,onOpenAction,onOpenHlsDiagnostic,reload}:Props){
  const [data,setData]=useState<OverviewSummary|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [revision,setRevision]=useState(0);
  const [busy,setBusy]=useState(false);
  const [discussion,setDiscussion]=useState<Action|null>(null);
  const alive=useRef(true);const pending=useRef(false);
  const tenant=context?.tenant.id;
  const siteId=context?.sites.find(site=>site.name===siteName)?.id;
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    const controller=new AbortController();setData(null);setError('');setLoading(true);
    if(!tenant){setLoading(false);setError('Votre espace doit être connecté avant de charger les indicateurs.');return()=>controller.abort();}
    if(siteName!=='Tous les sites'&&!siteId){setLoading(false);setError('Ce site n’est plus accessible. Sélectionnez un site autorisé.');return()=>controller.abort();}
    const params=new URLSearchParams();if(siteId)params.set('siteId',siteId);
    void api<OverviewSummary>(`overview?${params}`,tenant,{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setData(result);})
      .catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Impossible de charger les indicateurs.');})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[tenant,siteId,siteName,revision,reload]);
  async function complete(action:Action){
    if(!context?.canWrite||pending.current)return;pending.current=true;setBusy(true);setError('');setNotice('');
    try{await api<Action>(`actions/${action.id}`,context.tenant.id,{method:'PATCH',body:JSON.stringify({version:action.version,status:'closed'})});await onActionChanged().catch(()=>{if(alive.current)setNotice('Action clôturée. Actualisez le plan d’actions pour le recharger.');});if(alive.current)setRevision(value=>value+1);}
    catch(e){if(alive.current)setError(e instanceof Error?e.message:'Mise à jour impossible.');}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  async function openHlsSource(action:Action){if(!action.hlsDiagnosticClauseId||!context)return;setBusy(true);setError('');try{const source=await api<{diagnosticId:string;siteId:string;clauseId:string}>(`hls-diagnostics/clauses/${action.hlsDiagnosticClauseId}/source`,context.tenant.id);onOpenHlsDiagnostic?.(source.diagnosticId,source.clauseId,source.siteId);}catch(e){setError(e instanceof Error?e.message:'Source du diagnostic indisponible.');}finally{setBusy(false);}}
  const [view, setView] = useState<'work' | 'analysis'>('work');
  const tasks = data?.myActions.items ?? [];
  return <div className="page-content overview-live">
    <header className="work-heading">
      <div><p>{siteName}</p><h1>Pilotage QHSE</h1></div>
      <button type="button" className="button button-outline" disabled={busy || loading} onClick={() => setRevision(value => value + 1)}><RefreshCw size={16} /> Actualiser</button>
    </header>
    <nav className="work-views" aria-label="Vue du tableau de bord">
      <button type="button" aria-pressed={view === 'work'} onClick={() => setView('work')}><ListChecks size={17} /> À traiter</button>
      <button type="button" aria-pressed={view === 'analysis'} onClick={() => setView('analysis')}><Activity size={17} /> Indicateurs</button>
    </nav>
    {notice&&<p className="report-privacy" role="status">{notice}</p>}{error&&<p className="document-error" role="alert">{error} <button type="button" disabled={busy} onClick={()=>setRevision(value=>value+1)}>Réessayer</button></p>}
    {loading?<section className="panel overview-loading" role="status">Chargement des indicateurs…</section>:!data?<section className="panel overview-loading">Les indicateurs ne sont pas disponibles. Actualisez la page ou réessayez.</section>:<>
      {view === 'work' ? <section className="work-queue" aria-labelledby="work-queue-title">
        <header>
          <div><h2 id="work-queue-title">Mes échéances</h2><p>{data.asOfDate} · UTC</p></div>
          <button type="button" className="work-link" onClick={() => onNavigate('Mes actions')}>Toutes mes actions <ArrowRight size={16} /></button>
        </header>
        {tasks.length ? <ul>
          {tasks.slice(0, 4).map(action => {
            const overdue = Boolean(action.dueDate && action.dueDate < data.asOfDate);
            return <li key={action.id}>
              <CalendarDays size={18} aria-hidden="true" />
              <button type="button" className="work-task" onClick={() => onOpenAction(action.title)}>
                <strong>{action.title}</strong><span>{action.siteName}</span>
              </button>
              <span className="work-due" data-overdue={overdue}>{overdue && 'En retard · '}{action.dueDate ? formatDate(action.dueDate) : 'Sans échéance'}</span>
              {context?.canWrite && <button type="button" className="work-complete" aria-label={`Clôturer : ${action.title}`} disabled={busy} onClick={() => void complete(action)}><Check size={17} /></button>}
            </li>;
          })}
        </ul> : <p className="work-empty">Aucune action personnelle à échéance dans ce périmètre.</p>}
      </section> : <>
      <section className="dashboard-kpis" aria-label="Indicateurs QHSE">
        <Metric label="Incidents ouverts" value={data.reports.open} detail={`${data.reports.criticalOpen} critique(s)`} icon={<TriangleAlert size={18}/>} tone="metric-red"/>
        <Metric label="Audits planifiés" value={data.audits?.planned??null} detail={data.audits?`${data.audits.overdue} en retard`:'Réservé aux responsables habilités'} icon={<ClipboardCheck size={18}/>} tone="metric-green"/>
        <Metric label="Actions ouvertes" value={data.actions.open} detail={`${data.actions.overdue} en retard · ${data.actions.total} au total`} icon={<ListChecks size={18}/>} tone="metric-blue"/>
        <Metric label="Risques critiques" value={data.risks?.critical??null} detail={data.risks?`${data.risks.tracked} risques suivis`:'Réservé aux responsables habilités'} icon={<ShieldAlert size={18}/>} tone="metric-mint"/>
      </section>
      <section className="dashboard-layout">
        <div className="dashboard-main-panels">
          <section className="panel dashboard-panel trend-panel"><PanelHeading kicker="ACTIVITÉ DES ACTIONS · 30 JOURS" title="Actions créées et clôturées" action="Voir les actions" onAction={()=>onNavigate('Mes actions')}/><ActionActivity days={data.activity.days}/></section>
          <section className="panel dashboard-panel risk-matrix-panel"><PanelHeading kicker="EXPOSITION RÉSIDUELLE" title="Matrice des risques" action={data.risks?'Ouvrir le registre':undefined} onAction={()=>onNavigate('Risques')}/>{data.risks?<RiskMatrix matrix={data.risks.matrix}/>:<RestrictedMessage/>}</section>
          <section className="panel dashboard-panel recent-reports-panel"><PanelHeading kicker="DERNIERS SIGNALEMENTS" title="Incidents & non-conformités" action="Tout afficher" onAction={()=>onNavigate('Incidents & NC')}/>{data.latestReports.length?<div className="recent-reports-table" role="table" aria-label="Derniers signalements"><div className="recent-report-row table-head" role="row"><span>Référence</span><span>Signalement</span><span>Gravité</span><span>Date</span></div>{data.latestReports.map(report=><button type="button" role="row" className="recent-report-row" key={report.id} onClick={()=>onOpenReport(report.id)}><span className="report-reference">{report.id.slice(0,8).toUpperCase()}</span><span className="recent-report-title"><b>{report.title}</b><small>{report.siteName} · {kindLabel(report.kind)}</small></span><span><em className={`severity-pill severity-${report.severity}`}>{severityLabel(report.severity)}</em></span><span className="recent-report-date">{formatDate(report.occurredAt)}</span></button>)}</div>:<EmptyMessage>Aucun signalement ouvert dans ce périmètre.</EmptyMessage>}</section>
          <section className="panel dashboard-panel actions-status-panel"><PanelHeading kicker="PLAN D’ACTIONS" title="Statut des actions" action="Voir le plan" onAction={()=>onNavigate('Mes actions')}/><ActionStatus open={data.actions.open} closed={data.actions.closed}/></section>
          <section className="panel dashboard-panel audit-status-panel"><PanelHeading kicker="PROGRAMME D’AUDIT" title="Audits & inspections" action={data.audits?'Voir le planning':undefined} onAction={()=>onNavigate('Audits')}/>{data.audits?<AuditStatus audits={data.audits}/>:<RestrictedMessage/>}</section>
          <section className="panel dashboard-panel compliance-status-panel"><PanelHeading kicker="OBLIGATIONS ENREGISTRÉES" title="Évaluation de conformité" action={data.compliance?'Voir les obligations':undefined} onAction={()=>onNavigate('Conformité')}/>{data.compliance?<ComplianceStatus compliance={data.compliance}/>:<RestrictedMessage/>}</section>
        </div>

      </section>
      </>}
    </>}
    {context&&discussion&&<ActionDiscussion key={`${context.tenant.id}.${discussion.id}`} context={context} actionId={discussion.id} title={discussion.title} onClose={()=>setDiscussion(null)}/>}
  </div>;
}

function Metric({label,value,detail,icon,tone}:{label:string;value:number|null;detail:string;icon:ReactNode;tone:string}){return <article className="dashboard-metric"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}>{icon}</span></div><strong>{value??'—'}</strong><small>{detail}</small></article>;}
function PanelHeading({kicker,title,action,onAction}:{kicker:string;title:string;action?:string;onAction?:()=>void}){return <div className="dashboard-panel-heading"><div><span>{kicker}</span><h2>{title}</h2></div>{action&&onAction&&<button type="button" className="panel-text-link" onClick={onAction}>{action}<ArrowRight size={14}/></button>}</div>;}
function ActionActivity({days}:{days:OverviewSummary['activity']['days']}){
  const max=Math.max(1,...days.flatMap(day=>[day.created,day.closed]));const width=560,height=168,left=34,right=12,top=12,bottom=25;const plotWidth=width-left-right,plotHeight=height-top-bottom;
  const point=(value:number,index:number)=>`${left+(days.length<=1?plotWidth/2:(index/(days.length-1))*plotWidth)},${top+plotHeight-(value/max)*plotHeight}`;
  const created=days.map((day,index)=>point(day.created,index)).join(' ');const closed=days.map((day,index)=>point(day.closed,index)).join(' ');
  return <div className="activity-chart-wrap"><div className="chart-legend"><span><i className="legend-created"/>Créées</span><span><i className="legend-closed"/>Clôturées</span></div>{days.some(day=>day.created||day.closed)?<svg className="activity-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Évolution quotidienne des actions créées et clôturées sur les trente derniers jours"><title>Évolution quotidienne des actions créées et clôturées</title>{[0,.5,1].map((fraction,index)=><g key={index}><line x1={left} x2={width-right} y1={top+plotHeight*fraction} y2={top+plotHeight*fraction} className="chart-grid-line"/><text x={left-8} y={top+plotHeight*fraction+4} textAnchor="end" className="chart-axis-label">{Math.round(max*(1-fraction))}</text></g>)}<polyline points={created} className="chart-line chart-created"/><polyline points={closed} className="chart-line chart-closed"/>{days.map((day,index)=>(day.created||day.closed)?<g key={day.date}><circle cx={left+(days.length<=1?plotWidth/2:(index/(days.length-1))*plotWidth)} cy={top+plotHeight-(day.created/max)*plotHeight} r="2.7" className="chart-point-created"/><circle cx={left+(days.length<=1?plotWidth/2:(index/(days.length-1))*plotWidth)} cy={top+plotHeight-(day.closed/max)*plotHeight} r="2.7" className="chart-point-closed"/></g>:null)}<text x={left} y={height-5} className="chart-axis-label">{formatShortDate(days[0]?.date)}</text><text x={left+plotWidth/2} y={height-5} textAnchor="middle" className="chart-axis-label">{formatShortDate(days[Math.floor((days.length-1)/2)]?.date)}</text><text x={left+plotWidth} y={height-5} textAnchor="end" className="chart-axis-label">{formatShortDate(days.at(-1)?.date)}</text></svg>:<EmptyMessage>Aucun événement de création ou de clôture enregistré sur les 30 derniers jours.</EmptyMessage>}</div>;
}
function RiskMatrix({matrix}:{matrix:NonNullable<OverviewSummary['risks']>['matrix']}){const count=(likelihood:number,severity:number)=>matrix.find(cell=>cell.likelihood===likelihood&&cell.severity===severity)?.count||0;return <div className="risk-matrix-wrap"><div className="matrix-y-label">Vraisemblance</div><div className="risk-matrix-content"><div className="risk-matrix"><span className="matrix-empty"/>{[5,4,3,2,1].map(n=><span className="matrix-axis" key={`top-${n}`}>{n}</span>)}{[5,4,3,2,1].flatMap(likelihood=>[<span className="matrix-axis" key={`left-${likelihood}`}>{likelihood}</span>,...[1,2,3,4,5].map(severity=>{const value=count(likelihood,severity);return <span key={`${likelihood}-${severity}`} className={`matrix-cell ${riskTone(likelihood*severity)}`} aria-label={`${value} risque(s), vraisemblance ${likelihood}, gravité ${severity}`} title={`${value} risque(s) · V${likelihood} × G${severity}`}>{value||''}</span>;})])}<span className="matrix-empty"/>{[1,2,3,4,5].map(n=><span className="matrix-axis" key={`bottom-${n}`}>{n}</span>)}</div><div className="matrix-x-label">Gravité</div><div className="matrix-legend"><span><i className="matrix-critical"/>Critique</span><span><i className="matrix-high"/>Élevé</span><span><i className="matrix-moderate"/>Modéré</span><span><i className="matrix-low"/>Faible</span></div></div></div>;}
function ActionStatus({open,closed}:{open:number;closed:number}){const total=open+closed;const openRatio=total?open/total*100:0;return <div className="action-status-content"><div className="action-donut" style={{'--open-ratio':`${openRatio}%`} as React.CSSProperties} role="img" aria-label={`${open} actions ouvertes et ${closed} clôturées`}><span><b>{total}</b><small>Actions</small></span></div><div className="action-status-legend"><div><i className="status-open-dot"/><span>Ouvertes</span><b>{open} <small>({total?Math.round(open/total*100):0} %)</small></b></div><div><i className="status-closed-dot"/><span>Clôturées</span><b>{closed} <small>({total?Math.round(closed/total*100):0} %)</small></b></div></div></div>;}
function AuditStatus({audits}:{audits:NonNullable<OverviewSummary['audits']>}){return <div className="audit-status-grid">{[['Planifiés',audits.planned,'audit-planned'],['En cours',audits.inProgress,'audit-progress'],['Terminés',audits.completed,'audit-completed'],['En retard',audits.overdue,'audit-overdue']].map(([label,value,tone])=><div className="audit-status-item" key={label as string}><span className={`audit-status-icon ${tone as string}`}><ClipboardCheck size={17}/></span><b>{value}</b><small>{label}</small></div>)}</div>;}
function ComplianceStatus({compliance}:{compliance:NonNullable<OverviewSummary['compliance']>}){const rows=[['Conformes',compliance.compliant,'compliance-ok'],['Partielles',compliance.partial,'compliance-partial'],['Non conformes',compliance.noncompliant,'compliance-bad'],['À évaluer',compliance.notAssessed,'compliance-pending']];return <div className="compliance-status-list">{rows.map(([label,value,tone])=><div className="compliance-status-row" key={label as string}><span>{label}</span><div className="compliance-track"><i className={tone as string} style={{width:`${compliance.total?Math.min(100,Number(value)/compliance.total*100):0}%`}}/></div><b>{value}</b></div>)}<small>{compliance.total} obligations actives · {compliance.unverified} source(s) à vérifier · {compliance.overdue} revue(s) dépassée(s)</small></div>;}
function RestrictedMessage(){return <EmptyMessage>Ces indicateurs sont réservés aux responsables habilités sur ce site.</EmptyMessage>;}
function EmptyMessage({children}:{children:ReactNode}){return <p className="dashboard-empty">{children}</p>;}
function riskTone(score:number){return score>=17?'risk-critical':score>=10?'risk-high':score>=5?'risk-moderate':'risk-low';}
function kindLabel(kind:string){return ({incident:'Incident',near_miss:'Presque-accident',nonconformity:'Non-conformité',complaint:'Réclamation'} as Record<string,string>)[kind]||kind;}
function severityLabel(severity:string){return ({low:'Faible',medium:'Moyenne',high:'Élevée',critical:'Critique'} as Record<string,string>)[severity]||severity;}
function formatDate(value:string){const parsed=new Date(value.length===10?`${value}T00:00:00Z`:value);return Number.isNaN(parsed.getTime())?'—':parsed.toLocaleDateString('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'});}
function formatShortDate(value?:string){return value?new Date(`${value}T00:00:00Z`).toLocaleDateString('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'}):'';}
