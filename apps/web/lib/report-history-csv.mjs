const states={reported:'Déclaré',in_analysis:'En analyse',action_plan:'Plan d’actions',effectiveness_review:'Vérification d’efficacité',closed:'Clôturé'};
const operations={INSERT:'Déclaration',UPDATE:'Mise à jour',SUGGESTION_IGNORED:'Suggestion ignorée',SUGGESTION_ACCEPTED:'Suggestion acceptée',SUGGESTION_ACTION_STATUS:'État d’action corrective'};
function cell(value){let text=String(value??'');if(/^[\s\u0000-\u001f]*[=+@-]/u.test(text))text=`'${text}`;return `"${text.replaceAll('"','""')}"`;}
function name(id,members){if(!id)return 'Non attribué';return members.find(member=>member.id===id)?.name||'Membre non disponible';}
function eventOperation(event){
 if(operations[event.operation])return operations[event.operation];
 const note=event.after?.last_change_note;
 if(typeof note==='string'&&note.startsWith('Statut de l’action corrective modifié : '))return 'État d’action corrective';
 return String(note||event.operation||'Événement');
}
export function reportHistoryCsv(report,events,members,actions){
 const columns=['Signalement','ID signalement','ID événement','Horodatage UTC','Événement','Auteur','Étape précédente','Nouvelle étape','Responsable précédent','Nouveau responsable','Vérificateur précédent','Nouveau vérificateur','Cause racine avant','Cause racine après','Correction avant','Correction après','Résultat efficacité','Motif / preuve','Action liée'];
 const rows=events.map(event=>{
  const before=event.before||{},after=event.after||{};
  const note=String(after.last_change_note||'');
  const actionId=event.operation==='SUGGESTION_ACTION_STATUS'?after.id:typeof after.action_id==='string'?after.action_id:note.startsWith('Statut de l’action corrective modifié : ')?note.slice('Statut de l’action corrective modifié : '.length).trim():null;
  const action=actions.find(item=>item.id===actionId);
  const status=value=>states[value]||value||'';
  return [report.title,report.id,event.id,event.occurredAt,eventOperation(event),event.actorName||name(event.actorId,members),status(before.status),status(after.status),before.owner_id===undefined?'':name(before.owner_id,members),after.owner_id===undefined?'':name(after.owner_id,members),before.verifier_id===undefined?'':name(before.verifier_id,members),after.verifier_id===undefined?'':name(after.verifier_id,members),before.root_cause,after.root_cause,before.correction,after.correction,after.effectiveness==='effective'?'Efficace':after.effectiveness==='ineffective'?'Non efficace':'',after.effectiveness_note||after.reason||'',action?.title||''];
 });
 return '\ufeff'+[columns,...rows].map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
}
export function downloadReportHistoryCsv(report,events,members,actions){
 const csv=reportHistoryCsv(report,events,members,actions),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
 link.href=url;link.download=`sentinelle-historique-signalement-${report.id}-${new Date().toISOString().slice(0,10)}.csv`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
