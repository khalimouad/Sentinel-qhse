'use client';
import { useEffect,useState } from 'react';
import type { AuditReportDistribution as Distribution,WorkspaceContext } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';

export default function AuditReportDistribution({context,auditId}:{context:WorkspaceContext;auditId:string}) {
  const [data,setData]=useState<Distribution>({items:[],candidates:[]});
  const [selected,setSelected]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [refresh,setRefresh]=useState(0);
  const tenant=context.tenant.id;
  useEffect(()=>{const controller=new AbortController();void api<Distribution>(`audits/${auditId}/report-distribution`,tenant,{signal:controller.signal}).then(setData).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Chargement impossible.');});return()=>controller.abort();},[auditId,tenant,refresh]);
  async function distribute(){
    if(!selected.length||busy)return;setBusy(true);setError('');setNotice('');
    try{const result=await api<Distribution>(`audits/${auditId}/report-distribution`,tenant,{method:'POST',body:JSON.stringify({recipientIds:selected})});setData(result);setSelected([]);setNotice('Rapport transmis dans les notifications internes.');}
    catch(e){setError(e instanceof Error?e.message:'Diffusion impossible.');}finally{setBusy(false);}
  }
  async function cancel(recipientId:string,name:string){
    const reason=window.prompt(`Motif de l’annulation pour ${name} :`);if(reason===null)return;if(!reason.trim()){setError('Un motif est obligatoire.');return;}setBusy(true);setError('');setNotice('');
    try{const result=await api<Distribution>(`audits/${auditId}/report-distribution/${recipientId}/cancel`,tenant,{method:'POST',body:JSON.stringify({reason:reason.trim(),requestKey:crypto.randomUUID()})});setData(result);setNotice('Annulation enregistrée.');}
    catch(e){setError(e instanceof Error?e.message:'Annulation impossible.');}finally{setBusy(false);}
  }
  return <section className="panel audit-report-distribution"><div className="section-kicker">RAPPORT FINALISÉ</div><h3>Diffusion interne du rapport</h3><p className="attachments-hint">Les destinataires sont des responsables déjà habilités sur ce site. Ils recevront une notification interne ; aucun courriel n’est envoyé.</p>
    {error&&<p role="alert" className="document-error">{error}</p>}{notice&&<p role="status" className="report-privacy">{notice}</p>}
    <label className="field-label">Ajouter des destinataires habilités<select className="field-input" aria-describedby="audit-distribution-help" multiple size={Math.min(5,Math.max(2,data.candidates.length))} disabled={busy||!data.candidates.length} value={selected} onChange={event=>setSelected(Array.from(event.currentTarget.selectedOptions,option=>option.value))}>{data.candidates.map(person=><option key={person.id} value={person.id}>{person.name}</option>)}</select><small id="audit-distribution-help">Sélection multiple : utilisez Ctrl ou Cmd avec la souris ou le clavier.</small></label>
    <div className="document-commands"><button type="button" className="button" disabled={busy||!selected.length} onClick={()=>void distribute()}>Diffuser le rapport</button><button type="button" className="button button-outline" disabled={busy} onClick={()=>setRefresh(value=>value+1)}>Actualiser</button></div>
    <h4>Historique des destinataires</h4>{!data.items.length?<p className="attachments-hint">Aucune diffusion interne enregistrée.</p>:<ul className="document-distribution-list">{data.items.map(item=><li key={item.id}><div><b>{item.recipientName}</b><p>Transmis par {item.assignedByName} · {new Date(item.assignedAt).toLocaleString('fr-FR')}</p>{item.readAt?<small>Notification lue le {new Date(item.readAt).toLocaleString('fr-FR')}</small>:<small>Notification non lue</small>}{item.cancelledAt&&<p>Annulé par {item.cancelledByName||'un responsable'} · {new Date(item.cancelledAt).toLocaleString('fr-FR')}<br/>Motif : {item.cancellationReason}</p>}</div>{!item.cancelledAt&&<button type="button" className="button button-outline" disabled={busy} onClick={()=>void cancel(item.recipientId,item.recipientName)}>Annuler la diffusion</button>}</li>)}</ul>}
  </section>;
}
