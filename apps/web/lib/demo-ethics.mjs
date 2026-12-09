// Fictitious, browser-local records for the ethics demonstration.
const id=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const paginate=(items,q)=>{const offset=Math.max(0,Number(q.get('offset')||0));const limit=Math.min(100,Math.max(1,Number(q.get('limit')||25)));return {items:items.slice(offset,offset+limit),total:items.length};};
function initial(s){
 if(s.ethicsDemo)return s.ethicsDemo;
 const site=s.sites[0],actor=s.members[0];
 const party={id:id(),kind:'third_party',title:'Fournisseur Atlas — exemple fictif',description:'Tiers de démonstration : évaluation annuelle à compléter.',country:'CI',siteId:site.id,siteName:site.name,ownerId:actor.id,createdBy:actor.id,risk:'medium',status:'open',partyType:'supplier',revision:1,partyId:null,partyName:null,partyRisk:null,riskId:null,linkedRiskTitle:null,registrationNumber:'',contactName:'',contactEmail:'',businessActivity:'',ownershipNotes:'',latestAssessmentId:null,latestAssessmentDecision:null,latestAssessmentReviewOn:null,latestAssessmentCreatedAt:null,questionnaire:{},questionnaireVersion:1,decision:null,decisionNote:null,decidedBy:null,decidedAt:null,decisionThresholdId:null,decisionThresholdAmount:null,decisionEscalated:false,amount:null,currency:null,occurredOn:null,reviewOn:null,testFrequencyMonths:null};
 return s.ethicsDemo={records:[party],history:{},thresholds:[]};
}
export function demoEthics(s,path,method,input,q){
 const store=initial(s), parts=path.split('/'), key=parts[1],command=parts[2],siteId=q.get('siteId');
 const actor=s.members[0],list=store.records.filter(x=>(!siteId||x.siteId===siteId)&&(!q.get('kind')||q.get('kind')===x.kind)&&(!q.get('search')||`${x.title} ${x.description}`.toLowerCase().includes(q.get('search').toLowerCase())));
 if(key==='confidential-alerts'){
  const cases=store.confidentialCases||=[];const caseId=parts[2],sub=parts[3];
  if(caseId==='intake-links'){if(method==='GET')return {items:[],total:0};throw Error('Les liens de signalement externes ne sont pas disponibles dans la démonstration.');}
  if(!caseId&&method==='GET')return paginate(cases,q);
  if(!caseId&&method==='POST'){const site=s.sites.find(x=>x.id===input.siteId),investigator=s.members.find(x=>x.id===input.investigatorId);if(!site||!investigator||!input.title||!input.description)throw Error('Complétez les champs requis.');const item={id:id(),siteId:site.id,siteName:site.name,title:input.title,category:input.category,description:input.description,status:'received',reporterAccessActive:true,isAnonymous:false,isReporter:true,revision:1,investigators:[{userId:investigator.id,name:investigator.name}],events:[{operation:'submitted',actorName:actor.name,occurredAt:now(),note:'Dossier fictif de démonstration.'}]};cases.unshift(item);return item;}
  const item=cases.find(x=>x.id===caseId);if(!item)throw Error('Dossier fictif introuvable.');
  if(!sub&&method==='GET')return item;
  if(sub==='notes'&&method==='POST'){item.events.unshift({operation:'note_added',actorName:actor.name,occurredAt:now(),note:input.note,reporterVisible:input.visibility==='reporter'});item.revision++;return item;}
  if(sub==='investigators'&&method==='POST'){const person=s.members.find(x=>x.id===input.investigatorId);if(!person)throw Error('Enquêteur introuvable.');item.investigators.push({userId:person.id,name:person.name});item.revision++;return item;}
  if(sub==='reporter-access'&&parts[4]==='revoke'&&method==='POST'){if(input.revision!==item.revision)throw Error('Actualisez le dossier.');item.reporterAccessActive=false;item.revision++;return item;}
  if(!sub&&method==='PATCH'){if(input.revision!==item.revision)throw Error('Actualisez le dossier.');item.status=input.status;item.closureConclusion=input.closureConclusion||null;item.events.unshift({operation:input.status==='closed'?'case_closed':'status_changed',actorName:actor.name,occurredAt:now(),note:input.note});item.revision++;return item;}
  throw Error('Cette opération n’est pas encore simulée dans la démonstration.');
 }
 if(key==='summary'&&method==='GET'){const all=store.records.filter(x=>!siteId||x.siteId===siteId),count=k=>all.filter(x=>x.kind===k).length,assessed=new Set(all.filter(x=>x.kind==='assessment'&&x.partyId).map(x=>x.partyId)),withAssessment=all.filter(x=>x.kind==='third_party'&&assessed.has(x.id)).length;return {asOf:now(),asOfDate:now().slice(0,10),thirdParties:{total:count('third_party'),withAssessment,withoutAssessment:count('third_party')-withAssessment,highRisk:all.filter(x=>x.kind==='third_party'&&x.risk==='high').length},assessments:{total:count('assessment'),awaitingDecision:all.filter(x=>x.kind==='assessment'&&!x.decision).length,overdueReview:0},declarations:{gifts:count('gift'),conflicts:count('conflict'),donations:count('donation'),awaitingDecision:0},controls:{total:count('control'),plannedTests:0,overdueTests:0,completedTests:0,nonEffectiveTests:0,openActions:0,overdueItems:[]}};}
 if(key==='thresholds'){if(method==='GET')return paginate(store.thresholds.filter(x=>!siteId||x.siteId===siteId),q);if(method==='POST'&&!command){const row={id:id(),...input,createdAt:now(),createdBy:actor.id};store.thresholds.unshift(row);return row;}}
 if(!key||key==='export'){
  if(method==='GET')return key==='export'?{items:list,total:list.length}:paginate(list,q);
  if(method==='POST'&&!key){const site=s.sites.find(x=>x.id===input.siteId);if(!site||!input.title||!input.ownerId)throw Error('Site, intitulé et responsable requis.');const party=store.records.find(x=>x.id===input.partyId&&x.kind==='third_party'&&x.siteId===site.id);if(input.kind==='assessment'&&!party)throw Error('Choisissez un tiers du site.');const row={id:id(),kind:input.kind,title:input.title,description:'',country:'',risk:'unassessed',status:'open',partyType:'unspecified',registrationNumber:'',contactName:'',contactEmail:'',businessActivity:'',ownershipNotes:'',questionnaire:{},questionnaireVersion:1,partyId:null,partyName:null,partyRisk:null,riskId:null,linkedRiskTitle:null,amount:null,currency:null,occurredOn:null,reviewOn:null,testFrequencyMonths:null,latestAssessmentId:null,latestAssessmentDecision:null,latestAssessmentReviewOn:null,latestAssessmentCreatedAt:null,decision:null,decisionNote:null,decidedBy:null,decidedAt:null,decisionThresholdId:null,decisionThresholdAmount:null,decisionEscalated:false,...input,siteId:site.id,siteName:site.name,createdBy:actor.id,revision:1};if(party){row.partyName=party.title;row.partyRisk=party.risk;}store.records.unshift(row);store.history[row.id]=[{id:id(),actorId:actor.id,operation:'INSERT',occurredAt:now(),before:null,after:{...row}}];return row;}
 }
 const row=store.records.find(x=>x.id===key);if(!row)throw Error('Fiche fictive introuvable.');
 if(command==='relations'&&method==='GET')return {items:[],total:0,assessments:0,gifts:0,conflicts:0,donations:0};
 const makeAction=(source)=>{const owner=s.members.find(member=>member.id===input.ownerId);if(!owner||!input.title?.trim())throw Error('Un titre et un responsable sont requis.');const action={id:id(),title:input.title,origin:'Éthique · démonstration',siteId:row.siteId,siteName:row.siteName,ownerId:owner.id,ownerName:owner.name,priority:input.priority||'high',status:'open',dueDate:input.dueDate||null,version:1,createdAt:now(),updatedAt:now(),ethicsRecordId:row.id,ethicsSource:source};s.actions.unshift(action);return action;};
 if(command==='actions'&&method==='GET')return s.actions.filter(action=>action.ethicsRecordId===row.id);
 if(command==='actions'&&method==='POST')return makeAction('third_party');
 if(command==='risk-reviews'&&method==='GET'){const items=row.riskReviews||[];return parts[3]==='export'?{items,total:items.length}:paginate(items,q);}
 if(command==='risk-reviews'&&method==='POST'){if(input.revision!==row.revision)throw Error('La fiche a changé. Actualisez avant de continuer.');const previousRisk=row.risk;row.risk=input.risk;row.revision++;(row.riskReviews||=[]).unshift({id:id(),revision:row.revision,previousRisk,newRisk:row.risk,rationale:input.rationale,reviewerName:actor.name,reviewedAt:now()});return {risk:row.risk,revision:row.revision};}
 if(command==='tests'){
  const items=row.tests||=[];const entry=items.find(x=>x.id===parts[3]);
  if(!parts[3]&&method==='GET')return paginate(items,q);
  if(!parts[3]&&method==='POST'){const tester=s.members.find(x=>x.id===input.testerId);if(!tester||!input.title||!input.plannedOn)throw Error('Renseignez le titre, la date et le vérificateur.');const entry={id:id(),title:input.title,plannedOn:input.plannedOn,testerId:tester.id,testerName:tester.name,status:'planned',result:null,evidenceReference:null,conclusion:null,testedOn:null,attachmentsSha256:'démo — aucun fichier',attachmentSnapshot:[],autoGenerated:false,sourceTestId:null,revision:1};items.unshift(entry);return entry;}
  if(!entry)throw Error('Essai fictif introuvable.');
  if(parts[4]==='complete'&&method==='POST'){if(input.revision!==entry.revision)throw Error('Actualisez l’essai avant de continuer.');Object.assign(entry,{status:'completed',result:input.result,testedOn:input.testedOn,evidenceReference:input.evidenceReference,conclusion:input.conclusion,revision:entry.revision+1});return entry;}
  if(parts[4]==='actions'&&method==='GET')return paginate(s.actions.filter(action=>action.ethicsTestId===entry.id),q);
  if(parts[4]==='actions'&&method==='POST'){const action=makeAction('control_test');action.ethicsTestId=entry.id;return action;}
 }
 if(command==='due-diligence'){
  const items=row.dueDiligence||=[];
  if(!parts[3]&&method==='GET')return paginate(items,q);
  if(!parts[3]&&method==='POST'){const entry={id:id(),...input,performedBy:actor.id,performedByName:actor.name,checkedAt:now(),hasOpenTreatment:false};items.unshift(entry);return entry;}
  const entry=items.find(x=>x.id===parts[3]);if(!entry)throw Error('Constat fictif introuvable.');
  if(parts[4]==='actions'&&method==='POST'){const action=makeAction('due_diligence');action.ethicsDueDiligenceId=entry.id;entry.hasOpenTreatment=true;return action;}
 }

 if(command==='history'&&method==='GET'){const items=store.history[row.id]||[];return parts[3]==='export'?{items,total:items.length}:paginate(items,q);}
 if(!command&&method==='GET')return row;
 if((!command&&method==='PATCH')||(command==='decision'&&method==='POST')){if(input.revision!==row.revision)throw Error('La fiche a changé. Actualisez avant de continuer.');const before=structuredClone(row);if(command==='decision')Object.assign(row,{decision:input.decision,decisionNote:input.note,decidedBy:actor.id,decidedAt:now(),status:'reviewed'});else{const {revision,...changes}=input;Object.assign(row,changes);}row.revision++;(store.history[row.id]||=[]).unshift({id:id(),actorId:actor.id,operation:'UPDATE',occurredAt:now(),before,after:structuredClone(row)});return row;}
 throw Error('Cette opération n’est pas encore simulée dans la démonstration.');
}
