'use client';
import { useEffect,useRef,useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell } from 'lucide-react';
import type { NotificationList,NotificationPreferences,NotificationReceipt,WorkspaceContext,WorkspaceNotification } from '@sentinelle/contracts';
import { api } from '../lib/use-workspace';
export default function NotificationCenter({context,onOpen,onCreateSafetyAction}:{context:WorkspaceContext;onOpen:(notification:WorkspaceNotification)=>void;onCreateSafetyAction?:(notification:WorkspaceNotification)=>void}) {
  const [unread,setUnread]=useState<number|null>(null);
  const [open,setOpen]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const tenant=context.tenant.id;
  useEffect(()=>{
    const controller=new AbortController();let generation=0;
    async function load(){
      if(document.visibilityState!=='visible')return;
      const request=++generation;
      try{const result=await api<{unread:number}>('notifications/unread-count',tenant,{signal:controller.signal});if(!controller.signal.aborted&&request===generation)setUnread(result.unread);}
      catch{if(!controller.signal.aborted&&request===generation)setUnread(null);}
    }
    void load();const timer=setInterval(()=>void load(),60000);
    const onFocus=()=>void load();window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);
    return()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);};
  },[tenant,refresh]);
  return <><button type="button" className="icon-button notification-trigger" aria-label={unread===null?'Notifications':`Notifications : ${unread} non lues`} aria-haspopup="dialog" onClick={()=>setOpen(true)}><Bell size={18}/>{unread!==null&&unread>0&&<span className="notification-count">{unread>99?'99+':unread}</span>}</button>
    {open&&<NotificationInbox tenant={tenant} onClose={()=>{setOpen(false);setRefresh(value=>value+1);}} onRead={()=>setRefresh(value=>value+1)} onOpen={notification=>{setOpen(false);onOpen(notification);}} onCreateSafetyAction={notification=>{setOpen(false);onCreateSafetyAction?.(notification);}}/>}
  </>;
}
function NotificationInbox({tenant,onClose,onRead,onOpen,onCreateSafetyAction}:{tenant:string;onClose:()=>void;onRead:()=>void;onOpen:(notification:WorkspaceNotification)=>void;onCreateSafetyAction?:(notification:WorkspaceNotification)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const alive=useRef(true);
  const pending=useRef(false);
  const [filter,setFilter]=useState<'all'|'unread'>('all');
  const [page,setPage]=useState(0);
  const [refresh,setRefresh]=useState(0);
  const [data,setData]=useState<NotificationList>({items:[],total:0,unread:0});
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [loadError,setLoadError]=useState('');
  const [notice,setNotice]=useState('');
  const [preferences,setPreferences]=useState<NotificationPreferences|null>(null);
  const [savingPreferences,setSavingPreferences]=useState(false);
  const [preferencesMessage,setPreferencesMessage]=useState('');
  const [preferencesError,setPreferencesError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void api<NotificationPreferences>('notifications/preferences',tenant,{signal:controller.signal}).then(value=>{if(!controller.signal.aborted)setPreferences(value);}).catch(e=>{if(!controller.signal.aborted)setPreferencesError(e instanceof Error?e.message:'Chargement des préférences impossible.');});
    return()=>controller.abort();
  },[tenant]);
  useEffect(()=>{
    alive.current=true;const element=dialog.current;element?.showModal();
    return()=>{alive.current=false;element?.close();};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setLoadError('');
    void api<NotificationList>(`notifications?filter=${filter}&limit=20&offset=${page*20}`,tenant,{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted){setData(result);if(page>0&&page*20>=result.total)setPage(Math.max(0,Math.ceil(result.total/20)-1));}})
      .catch(e=>{if(!controller.signal.aborted){setData({items:[],total:0,unread:0});setLoadError(e instanceof Error?e.message:'Chargement impossible.');}})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[tenant,filter,page,refresh]);
  function close(){if(!pending.current)onClose();}
  async function read(notification:WorkspaceNotification,navigate=false){
    if(pending.current)return;pending.current=true;setBusy(true);setError('');setNotice('');
    try{
      await api<NotificationReceipt>(`notifications/${notification.id}/read`,tenant,{method:'POST',body:JSON.stringify({status:'read'})});
      if(alive.current){onRead();if(navigate){onOpen(notification);}else{setNotice('Notification marquée comme lue.');setRefresh(value=>value+1);}}
    }catch(e){if(alive.current)setError(e instanceof Error?e.message:'Mise à jour impossible.');}
    finally{pending.current=false;if(alive.current)setBusy(false);}
  }
  async function savePreferences(){
    if(!preferences||savingPreferences)return;setSavingPreferences(true);setPreferencesError('');setPreferencesMessage('');
    try{const saved=await api<NotificationPreferences>('notifications/preferences',tenant,{method:'PATCH',body:JSON.stringify({actionAssigned:preferences.actionAssigned,actionComment:preferences.actionComment,documentAssigned:preferences.documentAssigned,auditReportAssigned:preferences.auditReportAssigned})});if(alive.current){setPreferences(saved);setPreferencesMessage('Préférences enregistrées.');setRefresh(value=>value+1);onRead();}}
    catch(e){if(alive.current)setPreferencesError(e instanceof Error?e.message:'Enregistrement impossible.');}
    finally{if(alive.current)setSavingPreferences(false);}
  }
  return createPortal(<dialog ref={dialog} className="action-discussion-dialog notification-inbox" aria-labelledby="notification-inbox-title" onCancel={event=>{event.preventDefault();close();}}>
    <header className="action-discussion-header"><div><p className="section-kicker">VOTRE ESPACE</p><h2 id="notification-inbox-title">Notifications</h2><p>Attributions, commentaires, suivi et sécurité alimentaire.</p></div><button className="button button-outline" type="button" disabled={busy} onClick={close}>Fermer</button></header>
    <div className="action-discussion-tools"><label className="field-label">Afficher<select className="field-input" value={filter} disabled={busy} onChange={event=>{setFilter(event.target.value as 'all'|'unread');setPage(0);}}><option value="all">Toutes</option><option value="unread">Non lues</option></select></label><span>{loading?'Chargement…':loadError?'Décompte indisponible':`${data.unread} non lue${data.unread===1?'':'s'}`}</span><button className="button button-outline" type="button" disabled={busy||loading} onClick={()=>{setRefresh(value=>value+1);onRead();}}>Actualiser</button></div>
    <details className="notification-preferences"><summary>Préférences de notifications</summary><p>Choisissez les événements à afficher. Les rappels d’échéance restent toujours visibles.</p>{preferencesError&&<p role="alert" className="document-error">{preferencesError}</p>}{preferencesMessage&&<p role="status" className="report-privacy">{preferencesMessage}</p>}{preferences?<><div className="notification-preference-options">{([['actionAssigned','Attributions d’actions'],['actionComment','Commentaires sur vos actions'],['documentAssigned','Nouveaux documents à lire'],['auditReportAssigned','Rapports d’audit transmis']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={preferences[key]} disabled={savingPreferences} onChange={event=>setPreferences(value=>value?{...value,[key]:event.target.checked}:value)}/>{label}</label>)}</div><button className="button button-outline" type="button" disabled={savingPreferences} onClick={()=>void savePreferences()}>{savingPreferences?'Enregistrement…':'Enregistrer les préférences'}</button></>:!preferencesError&&<p role="status">Chargement des préférences…</p>}</details>
    {notice&&<p role="status" className="report-privacy">{notice}</p>}{error&&<p role="alert" className="document-error">{error}</p>}{loadError&&<p role="alert" className="document-error">{loadError}</p>}
    {loading?<p role="status">Chargement des notifications…</p>:loadError?<p className="attachments-hint">Les notifications ne sont pas disponibles. Réessayez avec Actualiser.</p>:<ul className="notification-inbox-list">{data.items.map(notification=><li key={`${notification.kind}-${notification.id}`} className={notification.readAt?'is-read':'is-unread'}><div><b>{notification.kind==='audit_report_assigned'?'Un rapport d’audit vous a été transmis':notification.kind==='document_reminder'?'Rappel : document à lire':notification.kind==='document_assigned'?'Un document vous a été attribué':notification.kind==='process_indicator_reminder'?'Rappel : mesure d’indicateur à actualiser':notification.kind==='risk_review_reminder'?'Rappel : revoir votre risque':notification.kind==='obligation_review_reminder'?'Rappel : revoir votre obligation':notification.kind==='permit_expiry_reminder'?'Rappel : échéance de permis environnemental':notification.kind==='auditor_qualification_reminder'?'Rappel : qualification d’auditeur à renouveler':notification.kind==='competency_reminder'?'Rappel : compétence ou habilitation à renouveler':notification.kind==='equipment_reminder'?'Rappel : échéance équipement':notification.kind==='safety_sds_reminder'?'Rappel : révision FDS':notification.kind==='safety_contractor_insurance_reminder'?'Rappel : assurance sous-traitant':notification.kind==='safety_ppe_inspection_reminder'?'Rappel : contrôle EPI':notification.kind==='food_safety_lab_reminder'?'Rappel : analyse laboratoire':notification.kind==='food_safety_prerequisite_reminder'?'Rappel : exécution prérequis':notification.kind==='safety_participation_urgent'?'Urgence SST à prendre en charge':notification.kind==='safety_participation_response'?'Réponse à votre signalement SST':notification.kind==='record_comment_mention'?'Vous avez été mentionné dans une discussion':notification.kind==='food_safety_alert'?'Alerte de sécurité alimentaire':notification.kind==='action_due_reminder'?'Rappel : échéance de votre action':notification.kind==='action_assigned'?'Une action vous a été attribuée':'Nouveau commentaire sur votre action'}</b>{!notification.readAt&&<span className="document-status">Non lue</span>}</div><h3>{notification.kind==='audit_report_assigned'?notification.auditTitle:(notification.kind==='document_assigned'||notification.kind==='document_reminder')?notification.documentTitle:notification.kind==='process_indicator_reminder'?notification.indicatorTitle:(notification.kind==='risk_review_reminder'||notification.kind==='obligation_review_reminder'||notification.kind==='auditor_qualification_reminder'||notification.kind==='competency_reminder'||notification.kind==='equipment_reminder'||notification.kind==='permit_expiry_reminder'||notification.kind==='safety_sds_reminder'||notification.kind==='safety_contractor_insurance_reminder'||notification.kind==='safety_ppe_inspection_reminder'||notification.kind==='safety_participation_urgent'||notification.kind==='safety_participation_response'||notification.kind==='record_comment_mention'||notification.kind==='food_safety_alert'||notification.kind==='food_safety_lab_reminder'||notification.kind==='food_safety_prerequisite_reminder')?notification.reminderTitle:notification.actionTitle}</h3>{notification.dueOn&&<p>{notification.kind==='process_indicator_reminder'?'Échéance de mesure':(notification.kind==='auditor_qualification_reminder'||notification.kind==='competency_reminder')?'Date de fin de validité':notification.kind==='equipment_reminder'||notification.kind==='safety_ppe_inspection_reminder'?'Échéance équipement':notification.kind==='permit_expiry_reminder'||notification.kind==='safety_contractor_insurance_reminder'?'Fin de validité':notification.kind==='safety_sds_reminder'?'Révision FDS':notification.kind==='action_due_reminder'?'Échéance de l’action':(notification.kind==='food_safety_lab_reminder'||notification.kind==='food_safety_prerequisite_reminder')?'Prochaine échéance':'Date de revue'} : {notification.dueOn}</p>}<p>{notification.actorName} · <time dateTime={notification.createdAt}>{new Date(notification.createdAt).toLocaleString('fr-FR')}</time></p><div className="document-commands">{notification.kind==='food_safety_alert'&&onCreateSafetyAction&&<button className="button button-outline" type="button" disabled={busy||!notification.foodSafetySiteId||!notification.foodSafetyObjectId||!notification.foodSafetyAlertKind} onClick={()=>onCreateSafetyAction(notification)}>Créer une action corrective</button>}<button className="button" type="button" disabled={busy} onClick={()=>void read(notification,true)}>{notification.kind==='audit_report_assigned'?'Consulter le rapport':notification.kind==='action_due_reminder'?'Consulter mes actions':notification.kind==='process_indicator_reminder'?'Consulter le processus':notification.kind==='risk_review_reminder'?'Consulter le risque':notification.kind==='obligation_review_reminder'?'Consulter l’obligation':notification.kind==='competency_reminder'?'Consulter les compétences':notification.kind==='equipment_reminder'?'Consulter les équipements':notification.kind==='safety_sds_reminder'?'Consulter les FDS':notification.kind==='safety_contractor_insurance_reminder'?'Consulter les sous-traitants':notification.kind==='safety_ppe_inspection_reminder'?'Consulter les EPI':notification.kind==='food_safety_alert'||notification.kind==='food_safety_lab_reminder'||notification.kind==='food_safety_prerequisite_reminder'?'Consulter la sécurité alimentaire':notification.kind==='record_comment_mention'?'Ouvrir la discussion':notification.kind==='safety_participation_urgent'||notification.kind==='safety_participation_response'?'Ouvrir les remontées SST':notification.kind==='permit_expiry_reminder'?'Consulter les permis':'Consulter le suivi'}</button>{!notification.readAt&&<button className="button button-outline" type="button" disabled={busy} onClick={()=>void read(notification)}>{notification.kind==='auditor_qualification_reminder'||notification.kind==='competency_reminder'||notification.kind==='equipment_reminder'||notification.kind==='permit_expiry_reminder'||notification.kind==='safety_sds_reminder'||notification.kind==='safety_contractor_insurance_reminder'||notification.kind==='safety_ppe_inspection_reminder'||notification.kind==='safety_participation_urgent'||notification.kind==='safety_participation_response'||notification.kind==='record_comment_mention'||notification.kind==='food_safety_lab_reminder'||notification.kind==='food_safety_prerequisite_reminder'?'Marquer comme vue':'Marquer comme lue'}</button>}</div>{notification.readAt&&<small>Lue le {new Date(notification.readAt).toLocaleString('fr-FR')}</small>}</li>)}{!data.items.length&&<li>Aucune notification dans cette vue.</li>}</ul>}
    <div className="action-discussion-tools"><button className="button button-outline" type="button" disabled={busy||loading||page===0} onClick={()=>setPage(value=>value-1)}>Plus récentes</button><span className="attachments-hint">{data.total} notifications · Page {page+1}</span><button className="button button-outline" type="button" disabled={busy||loading||(page+1)*20>=data.total} onClick={()=>setPage(value=>value+1)}>Plus anciennes</button></div>
    <p className="attachments-hint">Seules les notifications dans votre périmètre sont affichées. Les échéances de mesure sont calculées à la consultation et leur accusé de lecture est conservé par période de mesure. Le compteur se rafraîchit à l’ouverture de l’espace, au retour dans la fenêtre et chaque minute lorsqu’elle est visible.</p>
  </dialog>,document.body);
}
