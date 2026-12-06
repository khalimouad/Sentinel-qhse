const today=()=>new Date().toISOString().slice(0,10);
const now=()=>new Date().toISOString();
const future=()=>new Date(Date.now()+30*86400000).toISOString().slice(0,10);
const count=(rows,predicate)=>rows.filter(predicate).length;
const upcoming=date=>date>=today()&&date<=future();

function required(input,keys){
 if(keys.some(key=>typeof input[key]!=='string'||!input[key].trim()))throw new Error('Complétez les champs obligatoires.');
}
function member(state,id){
 const person=state.members.find(member=>member.id===id);
 if(!person)throw new Error('Sélectionnez une personne du site fictif.');
 return person;
}
function version(rows,input,siteId,key){
 const current=rows.find(row=>row.siteId===siteId&&row[key]===input[key]&&row.isCurrent);
 if((input.supersedesId||null)!==(current?.id||null))throw new Error('Sélectionnez la version courante avant de créer une révision.');
 if(current)current.isCurrent=false;
 return {supersedesId:current?.id||null,revision:(current?.revision||0)+1,isCurrent:true};
}

const environmental={
 'environmental-permits':{
  search:['permitNumber','title','jurisdiction','issuingAuthority'],
  summary:rows=>({current:count(rows,row=>row.isCurrent),expiring:count(rows,row=>row.isCurrent&&upcoming(row.validUntil)),expired:count(rows,row=>row.isCurrent&&row.isExpired)}),
  create(state,rows,input,base){
   required(input,['permitNumber','title','jurisdiction','issuingAuthority','issuedOn','validUntil','evidenceReference']);
   if(input.validUntil<input.issuedOn)throw new Error('Vérifiez les dates du permis.');
   return {...input,...base,...version(rows,input,base.siteId,'permitNumber'),ownerName:member(state,input.ownerId).name,isExpired:input.validUntil<today()};
  },
 },
 'environmental-aspects':{
  search:['code','activity','aspect','impact'],
  summary:rows=>({current:count(rows,row=>row.isCurrent),significant:count(rows,row=>row.isCurrent&&row.significant),overdue:count(rows,row=>row.isCurrent&&row.reviewOn<today())}),
  create(state,rows,input,base){
   required(input,['code','activity','aspect','impact','lifecycleStage','controls','reviewOn','evidenceReference']);
   const {severity,frequency,significanceThreshold}=input;
   if(![severity,frequency].every(value=>Number.isInteger(value)&&value>=1&&value<=5)||!Number.isInteger(significanceThreshold)||significanceThreshold<1||significanceThreshold>25)throw new Error('Vérifiez la cotation.');
   const score=severity*frequency;
   return {...input,...base,...version(rows,input,base.siteId,'code'),ownerName:member(state,input.ownerId).name,score,significant:Boolean(input.legalDuty)||score>=significanceThreshold};
  },
 },
 'environmental-monitoring':{
  search:['title','description','manifestReference'],
  summary:(rows,siteRows)=>({filteredTotal:rows.length,consumption:count(siteRows,row=>row.recordKind==='consumption'),emissions:count(siteRows,row=>row.recordKind==='emission'),waste:count(siteRows,row=>row.recordKind==='waste'),emergencies:count(siteRows,row=>row.recordKind==='emergency')}),
  create(state,rows,input,base){
   required(input,['title','periodStart','periodEnd','evidenceReference']);
   const {recordKind,quantity,emissionFactor,relatedAspectId}=input;
   if(!['consumption','emission','waste','emergency'].includes(recordKind)||input.periodEnd<input.periodStart||
     (recordKind!=='emergency'&&(!Number.isFinite(quantity)||quantity<0||!input.unit?.trim())))throw new Error('Vérifiez le type, la période et la quantité.');
   if(recordKind==='emergency')required(input,['description','response']);
   if(recordKind==='waste')required(input,['manifestReference']);
   if(emissionFactor!=null&&(!Number.isFinite(emissionFactor)||emissionFactor<0||!input.emissionFactorSource?.trim()))throw new Error('Indiquez un facteur valide et sa source.');
   const aspect=(state.registers?.['environmental-aspects']||[]).find(row=>row.id===relatedAspectId&&row.siteId===base.siteId);
   if(relatedAspectId&&!aspect)throw new Error('Sélectionnez un aspect du même site.');
   return {...input,...base,ownerName:member(state,input.ownerId).name,quantity:quantity==null?null:String(quantity),
    relatedAspectId:aspect?.id||null,relatedAspectCode:aspect?.code||null,
    emissionFactor:emissionFactor==null?null:String(emissionFactor),co2eKg:emissionFactor==null?null:String(quantity*emissionFactor)};
  },
 },
};

const specialist={
 'safety-contractors':{
  search:['contractorCode','companyName','registrationReference','serviceScope'],
  summary:rows=>({current:count(rows,row=>row.isCurrent),pending:count(rows,row=>row.isCurrent&&row.status==='pending'),
   expiring:count(rows,row=>row.isCurrent&&upcoming(row.insuranceValidUntil)),expired:count(rows,row=>row.isCurrent&&row.insuranceValidUntil<today())}),
  create(state,rows,input,base){
   required(input,['contractorCode','companyName','registrationReference','serviceScope','insuranceProvider','insuranceReference','insuranceValidUntil','safetyQualification','reviewOn']);
   const doc=state.documents.find(entry=>entry.document.id===input.evidenceDocumentId&&entry.document.siteId===base.siteId);
   const evidence=doc?.versions.find(entry=>entry.id===input.evidenceVersionId&&entry.status==='published');
   if(!evidence||!['low','medium','high'].includes(input.riskLevel))throw new Error('Vérifiez le risque et la version documentaire publiée.');
   return {...input,...base,...version(rows,input,base.siteId,'contractorCode'),ownerName:member(state,input.ownerId).name,status:'pending',decisionReason:'',
    evidenceDocumentCode:doc.document.code,evidenceDocumentTitle:doc.document.title,evidenceVersion:evidence.number};
  },
 },
 'safety-visits':{
  search:['visitNumber','companyName','visitorName','purpose'],
  create(state,rows,input,base){
   required(input,['visitNumber','visitorName','purpose','emergencyInstructions','plannedFrom','plannedUntil']);
   const contractor=(state.registers?.['safety-contractors']||[]).find(row=>row.id===input.contractorId&&row.siteId===base.siteId&&row.isCurrent&&['approved','conditional'].includes(row.status)&&row.insuranceValidUntil>=today());
   if(!contractor||!(Date.parse(input.plannedFrom)<Date.parse(input.plannedUntil)))throw new Error('Sélectionnez un prestataire autorisé et une période valide.');
   if(rows.some(row=>row.siteId===base.siteId&&row.visitNumber===input.visitNumber))throw new Error('Ce numéro de visite existe déjà.');
   return {...input,...base,companyName:contractor.companyName,hostName:member(state,input.hostId).name,
    instructionsAcknowledged:false,checkedInAt:null,checkedOutAt:null,status:'scheduled',revision:1,supersedesId:null,isCurrent:true,
    eventBy:base.createdBy,eventName:state.members[0].name,eventReason:'Visite planifiée'};
  },
 },
 'safety-work-permits':{
  search:['permitNumber','workDescription','location','contractor'],
  create(state,rows,input,base){
   required(input,['permitNumber','workType','workDescription','location','workerNames','hazards','controls','emergencyPlan','validFrom','validUntil']);
   if(!(Date.parse(input.validFrom)<Date.parse(input.validUntil)))throw new Error('Vérifiez la période du permis.');
   if(rows.some(row=>row.siteId===base.siteId&&row.permitNumber===input.permitNumber))throw new Error('Ce numéro de permis existe déjà.');
   return {...input,...base,supervisorName:member(state,input.supervisorId).name,status:'draft',revision:1,supersedesId:null,isCurrent:true,
    decisionBy:base.createdBy,decisionName:state.members[0].name,decisionReason:''};
  },
 },
 competencies:{
  search:['memberName','competency','outcome','provider','evidenceReference'],
  create(state,rows,input,base){
   required(input,['competency','outcome','completedOn','evidenceReference']);
   if(!['training','assessment','authorization'].includes(input.recordType)||input.completedOn>today()||
    (input.validUntil&&input.validUntil<input.completedOn))throw new Error('Vérifiez le type et les dates du dossier.');
   if(input.recordType==='training')required(input,['provider']);
   const training=rows.find(row=>row.id===input.trainingRecordId&&row.siteId===base.siteId&&row.memberId===input.memberId&&row.recordType==='training');
   if(input.trainingRecordId&&(!training||input.recordType!=='assessment'||training.completedOn>input.completedOn||
    !['effective','partial','ineffective'].includes(input.trainingEffectiveness)))throw new Error('Vérifiez la formation et son évaluation.');
   const actor=state.members[0];
   return {...input,...base,memberName:member(state,input.memberId).name,assessedBy:actor.id,assessorName:actor.name,
    trainingRecordId:training?.id||null,trainingCompetency:training?.competency||null,trainingCompletedOn:training?.completedOn||null,
    trainingProvider:training?.provider||null,trainingEffectiveness:input.trainingEffectiveness||null,
    provider:input.provider||null,level:input.level??null,validUntil:input.validUntil||null};
  },
 },
 equipment:{
  search:['name','assetTag','serialNumber','location'],
  create(state,rows,input,base){
   required(input,['name','assetTag','location']);
   if(rows.some(row=>row.siteId===base.siteId&&row.assetTag===input.assetTag))throw new Error('Cette étiquette existe déjà.');
   return {...input,...base,ownerName:member(state,input.ownerId).name,events:[],calibrationIntervalMonths:input.calibrationIntervalMonths?Number(input.calibrationIntervalMonths):null,status:'no_schedule'};
  },
 },
 'safety-sds':{
  search:['productCode','productName','supplier','hazardSummary'],
  summary:rows=>({current:count(rows,row=>row.isCurrent),dueSoon:count(rows,row=>row.isCurrent&&upcoming(row.reviewDueOn)),overdue:count(rows,row=>row.isCurrent&&row.reviewDueOn<today())}),
  create(state,rows,input,base){
   required(input,['productCode','productName','supplier','storageLocation','hazardSummary','sdsRevision','issuedOn','reviewDueOn','evidenceReference']);
   const doc=state.documents.find(entry=>entry.document.id===input.documentId&&entry.document.siteId===base.siteId);
   const evidence=doc?.versions.find(entry=>entry.id===input.documentVersionId&&entry.status==='published');
   if(!evidence||input.reviewDueOn<input.issuedOn)throw new Error('Sélectionnez une version publiée du même site et vérifiez les dates.');
   return {...input,...base,...version(rows,input,base.siteId,'productCode'),ownerName:member(state,input.ownerId).name,
    documentCode:doc.document.code,documentTitle:doc.document.title,documentVersion:evidence.number,
    reviewStatus:input.reviewDueOn<today()?'overdue':upcoming(input.reviewDueOn)?'due_soon':'current'};
  },
 },
 'safety-exercises':{
  search:['exerciseCode','title','scenario'],
  summary:rows=>Object.fromEntries(['planned','completed','cancelled'].map(status=>[status,count(rows,row=>row.isCurrent&&row.status===status)])),
  create(state,rows,input,base){
   required(input,['exerciseCode','title','scenario','objectives','plannedOn','reason']);
   if(rows.some(row=>row.siteId===base.siteId&&row.exerciseCode===input.exerciseCode))throw new Error('Ce code d’exercice existe déjà.');
   return {...input,...base,status:'planned',performedOn:null,participants:'',objectivesMet:null,evacuationSeconds:null,findings:'',actionId:null,
    revision:1,isCurrent:true,supersedesId:null,eventBy:base.createdBy,eventName:state.members[0].name,eventReason:input.reason};
  },
 },
 'safety-participation':{
  search:['signalCode','title','description','workUnit'],
  summary:rows=>({current:count(rows,row=>row.isCurrent)}),
  create(state,rows,input,base){
   required(input,['title','description','workUnit']);
   if(!['hazard','improvement'].includes(input.signalType)||!['routine','soon','immediate'].includes(input.urgency))throw new Error('Sélectionnez le type et l’urgence.');
   return {...input,...base,signalCode:`DÉMO-${base.id.slice(0,8)}`,status:'submitted',response:'',actionId:null,revision:1,isCurrent:true,
    supersedesId:null,reporterId:base.createdBy,reporterName:state.members[0].name,eventBy:base.createdBy,eventName:state.members[0].name,eventReason:'Signalement reçu'};
  },
 },
};

function appendDecision(state,rows,row,input,operation,kind,action){
 if(!row?.isCurrent)throw new Error('Actualisez le dossier courant.');
 required(input,['reason']);
 let changes;
 if(kind==='safety-exercises'){
  if(row.status!=='planned'||!['complete','cancel'].includes(operation))throw new Error('Cet exercice ne peut plus changer d’état.');
  if(operation==='complete'){
   required(input,['performedOn','participants','findings']);
   if(input.performedOn>today())throw new Error('La date de réalisation ne peut pas être future.');
   changes={status:'completed',performedOn:input.performedOn,participants:input.participants,findings:input.findings,
    objectivesMet:Boolean(input.objectivesMet),evacuationSeconds:input.evacuationSeconds?Number(input.evacuationSeconds):null};
  }else changes={status:'cancelled'};
 }else{
  required(input,['response']);
  const allowed={submitted:['acknowledged','actioned','closed'],acknowledged:['actioned','closed'],actioned:['closed']};
  if(operation!=='responses'||!allowed[row.status]?.includes(input.status))throw new Error('Cette réponse ne correspond pas à l’étape du signalement.');
  if(input.status==='actioned'&&!input.actionTitle?.trim())throw new Error('Indiquez l’action de prévention.');
  changes={status:input.status,response:input.response};
 }
 const linked=operation!=='cancel'&&input.actionTitle?.trim()?action({title:input.actionTitle.trim(),ownerId:input.actionOwnerId,siteId:row.siteId,dueDate:input.actionDueDate}):null;
 if(linked)Object.assign(changes,{actionId:linked.id,actionTitle:linked.title,actionOwnerName:linked.ownerName,actionDueDate:linked.dueDate});
 row.isCurrent=false;
 const next={...row,...changes,id:crypto.randomUUID(),revision:row.revision+1,supersedesId:row.id,isCurrent:true,
  eventBy:state.members[0].id,eventName:state.members[0].name,eventReason:input.reason,createdAt:now()};
 rows.unshift(next);
 return next;
}

const definitions={...environmental,...specialist};
export const isDemoRegister=kind=>Object.hasOwn(definitions,kind);

export function demoRegister(state,{kind,id,operation,method,query,input,page,action}){
 const definition=definitions[kind];
 const rows=state.registers?.[kind]||[];
 const row=rows.find(row=>row.id===id);
 if(method==='GET'){
  if(id){
   if(!row)throw new Error('Dossier fictif introuvable.');
   return operation==='events'&&kind==='equipment'?row.events:row;
  }
  const siteRows=rows.filter(row=>row.siteId===query.get('siteId')&&(!['safety-visits','safety-work-permits'].includes(kind)||row.isCurrent));
  const search=(query.get('search')||'').trim().toLowerCase();
  const filtered=siteRows.filter(row=>(!query.get('status')||query.get('status')==='all'||row.status===query.get('status'))&&
   (!query.get('memberId')||row.memberId===query.get('memberId'))&&(!query.get('recordType')||row.recordType===query.get('recordType'))&&definition.search.map(key=>row[key]||'').join(' ').toLowerCase().includes(search));
  const sorted=[...filtered].sort((a,b)=>Number(Boolean(b.isCurrent))-Number(Boolean(a.isCurrent)));
  return {...page(sorted,query),...definition.summary?.(filtered,siteRows)};
 }
 if(method!=='POST')throw new Error('Opération non disponible pour ce registre fictif.');
 state.registers??={};
 state.registers[kind]=rows;
 if(!id){
  const site=state.sites.find(site=>site.id===input.siteId);
  if(!site)throw new Error('Sélectionnez un site de démonstration.');
  const created=definition.create(state,rows,input,{id:crypto.randomUUID(),siteId:site.id,siteName:site.name,createdBy:state.members[0].id,createdAt:now()});
  rows.unshift(created);
  return created;
 }
 if(kind==='equipment'&&operation==='events'&&row){
  required(input,['eventType','performedOn','result','evidenceReference','conclusion']);
  if(input.performedOn>today()||(input.nextDueOn&&input.nextDueOn<input.performedOn))throw new Error('Vérifiez les dates du contrôle.');
  const actor=state.members[0];
  const event={...input,id:crypto.randomUUID(),equipmentId:row.id,performedBy:actor.id,performerName:actor.name,createdAt:now(),nextDueOn:input.nextDueOn||null};
  row.events.unshift(event);
  const latest=[...row.events].sort((a,b)=>b.performedOn.localeCompare(a.performedOn)||b.createdAt.localeCompare(a.createdAt))[0];
  Object.assign(row,{latestEvent:latest,latestEventId:latest.id,latestEventType:latest.eventType,latestPerformedOn:latest.performedOn,
   latestNextDueOn:latest.nextDueOn,latestResult:latest.result,status:!latest.nextDueOn?'no_schedule':latest.nextDueOn<today()?'overdue':upcoming(latest.nextDueOn)?'upcoming':'current'});
  return event;
 }
 if(['safety-contractors','safety-visits','safety-work-permits'].includes(kind)){
  if(!row?.isCurrent)throw new Error('Actualisez le dossier courant.');
  let changes;
  if(kind==='safety-contractors'&&operation==='evaluate'){
   required(input,['decisionReason']);
   if(!['approved','conditional','suspended'].includes(input.status)||
    (['approved','conditional'].includes(input.status)&&row.insuranceValidUntil<today()))throw new Error('Vérifiez la décision et la validité de l’assurance.');
   changes={status:input.status,decisionReason:input.decisionReason};
  }else if(kind==='safety-visits'){
   required(input,['reason']);
   const transitions={'check-in':['scheduled','checked_in'],'check-out':['checked_in','completed'],cancel:['scheduled','cancelled']};
   const transition=transitions[operation];
   if(!transition||row.status!==transition[0])throw new Error('Cette décision ne correspond pas au statut de la visite.');
   changes={status:transition[1],eventBy:state.members[0].id,eventName:state.members[0].name,eventReason:input.reason,
    ...(operation==='check-in'?{checkedInAt:now(),instructionsAcknowledged:true}:{}),...(operation==='check-out'?{checkedOutAt:now()}:{})};
  }else if(kind==='safety-work-permits'&&operation==='decisions'){
   required(input,['reason']);
   const allowed={draft:['authorized','void'],authorized:['closed','void']};
   if(!allowed[row.status]?.includes(input.status)||(input.status==='authorized'&&Date.parse(row.validUntil)<=Date.now()))throw new Error('Vérifiez le statut et la période du permis.');
   changes={status:input.status,decisionReason:input.reason,decisionBy:state.members[0].id,decisionName:state.members[0].name};
  }else throw new Error('Cette décision ne correspond pas au dossier.');
  row.isCurrent=false;
  const next={...row,...changes,id:crypto.randomUUID(),supersedesId:row.id,revision:row.revision+1,isCurrent:true,createdAt:now()};
  rows.unshift(next);
  return next;
 }
 if(['safety-exercises','safety-participation'].includes(kind))return appendDecision(state,rows,row,input,operation,kind,action);
 throw new Error('Opération non disponible pour ce registre fictif.');
}
