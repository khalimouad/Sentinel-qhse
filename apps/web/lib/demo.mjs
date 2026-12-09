// Browser-only fixtures. Never imported by API, authentication or database code.
import { demoAiCompliance } from './demo-ai-compliance.mjs';
import { demoCosmetics } from './demo-cosmetics.mjs';
import { demoFoodSafety } from './demo-food-safety.mjs';
import { demoEthics } from './demo-ethics.mjs';
import { demoGovernance } from './demo-governance.mjs';
import { demoManagementReview } from './demo-management-review.mjs';
import { demoMedical } from './demo-medical.mjs';
import { demoContextAnalysis, demoHlsDiagnostics, demoSafetyHealth, demoSatisfaction } from './demo-missing-modules.mjs';
import { demoPlatform } from './demo-platform.mjs';
import { demoProcesses } from './demo-processes.mjs';
import { demoRegister, isDemoRegister } from './demo-registers.mjs';
import { demoRse } from './demo-rse.mjs';
import { demoPpe, demoSafetyMetrics } from './demo-safety.mjs';
import { decideDocument, validateParticipants } from '../../api/src/documents/workflow.mjs';
import { decideReport, validateCost } from '../../api/src/reports/workflow.mjs';
const KEY='sentinelle-demo-v1';
const uid=(n)=>`d0000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
export const demoPath=()=>typeof window!=='undefined'&&(window.location.pathname==='/demo'||window.location.pathname.startsWith('/demo/'));
const now=()=>new Date().toISOString();
const day=(offset=0)=>{const date=new Date();date.setUTCDate(date.getUTCDate()+offset);return date.toISOString().slice(0,10);};
const tenant={id:uid(1),name:'Atlas Démonstration — entreprise fictive',region:'Afrique + Europe · démo',jurisdictions:['CI','FR'],role:'admin',revision:1};
const members=[{id:uid(2),name:'Alex Démo'},{id:uid(3),name:'Aïcha Exemple'},{id:uid(4),name:'Camille Exemple'}];
const sites=[{id:uid(5),name:'Abidjan · Site fictif',countryCode:'CI',revision:1},{id:uid(6),name:'Lyon · Site fictif',countryCode:'FR',revision:1}];
function seed(){
 const base={createdAt:now(),updatedAt:now(),revision:1,siteId:sites[0].id,siteName:sites[0].name,ownerId:members[0].id,createdBy:members[1].id};
 return {schema:1,tenant:{...tenant},members:structuredClone(members),sites:structuredClone(sites),
 actions:[['Vérifier les extincteurs — exercice fictif',-3,'high'],['Réviser la procédure d’accueil — exemple',7,'normal'],['Former l’équipe au tri — exemple',20,'normal']].map(([title,offset,priority],i)=>({id:uid(10+i),title,origin:'Démonstration',siteId:sites[i%2].id,siteName:sites[i%2].name,ownerId:members[0].id,ownerName:members[0].name,priority,status:'open',dueDate:day(offset),version:1,createdAt:now(),updatedAt:now(),reportId:null,riskId:null,obligationId:null})),
 reports:[{...base,id:uid(20),title:'Sol glissant dans l’atelier — exemple fictif',description:'Scénario de démonstration : une fuite d’eau a été signalée et la zone a été balisée.',kind:'near_miss',severity:'medium',occurredAt:now(),reportedBy:members[0].id,status:'reported',ownerId:members[1].id,verifierId:members[0].id,correction:'Zone balisée — simulation',rootCause:'',fiveWhys:[],ishikawa:{},costAmount:'0',currency:'XOF',effectiveness:'not_evaluated',effectivenessNote:null,reviewedBy:null,reviewedAt:null,closedAt:null,attachmentsSha256:'démo — aucun fichier'}],
 risks:[{...base,id:uid(30),title:'Chute de plain-pied — exemple fictif',description:'Exemple de cotation pour explorer la matrice.',category:'safety',inherentLikelihood:4,inherentSeverity:3,residualLikelihood:2,residualSeverity:3,inherentScore:12,residualScore:6,controls:'Balisage et inspection quotidienne — simulation',nextReviewOn:day(30),reviewOverdue:false,status:'active',acceptanceNote:null,acceptedBy:null,acceptedAt:null,lastChangeNote:'Exemple initial'}],
 obligations:[{...base,id:uid(40),title:'Contrôle périodique — obligation fictive',jurisdiction:'FR',sourceTitle:'Texte fictif de démonstration (sans valeur réglementaire)',sourceVersion:'Exemple 1',article:'Article fictif 1',sourceUrl:'https://example.com',excerpt:'Ce contenu est inventé pour la démonstration. Il ne constitue pas une référence réglementaire.',sourceSha256:'démo — référence fictive',nextReviewOn:day(45),reviewOverdue:false,lifecycle:'active',sourceStatus:'verified',verificationNote:'Vérification simulée, aucune portée juridique.',verifiedBy:members[2].id,verifiedAt:now(),assessmentStatus:'not_assessed',assessmentNote:null,evidenceReference:null,assessedBy:null,assessedAt:null,lastChangeNote:'Exemple fictif'}],
 documents:[{document:{id:uid(50),code:'DEMO-001',title:'Accueil sécurité — procédure fictive',siteId:sites[0].id,siteName:sites[0].name,lastVersion:1,status:'published',updatedAt:now()},versions:[{id:uid(51),number:1,content:'DOCUMENT DE DÉMONSTRATION\n\n1. Se présenter à l’accueil.\n2. Lire les consignes du site.\n3. Signaler tout danger au responsable.\n\nExemple fictif, à ne pas utiliser comme procédure réelle.',contentSha256:'démo — contenu fictif',attachmentsSha256:'démo — aucun fichier',status:'published',authorId:members[1].id,reviewerId:members[2].id,approverId:members[0].id,revision:1,reviewedAt:now(),approvedAt:now(),decisionNote:'Approbation simulée',acknowledged:false,createdAt:now()}]}],
 audits:[{...base,id:uid(60),title:'Audit accueil sécurité — exercice fictif',standard:'ISO 45001',scope:'Exemple de visite d’accueil',startsOn:day(3),endsOn:day(4),leadId:members[0].id,auditeeId:members[1].id,status:'planned',leadQualificationId:null,leadQualificationSnapshot:null,checklist:[{id:uid(61),clause:'7.3',question:'Les consignes sont-elles présentées ? — exemple',result:'pending',evidence:''}],conclusion:'',replanReason:'',completedAt:null,reportSnapshot:null}],
 comments:[],history:{},platformEvents:[],accounts:[{...members[0],issuer:'urn:sentinelle:demo',subject:'alex-demo',role:'admin',enabled:true,revision:1,allSites:true,siteIds:[]}],notifications:[]};
}
let memory;
function read(){if(memory)return memory;try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved?.schema===1&&Array.isArray(saved.actions)&&saved.tenant?.id===tenant.id)memory=saved;}catch{}return memory||=seed();}
function persist(state){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{throw new Error('Le navigateur ne permet pas de conserver la démonstration. Libérez du stockage ou autorisez le stockage local.');}}
export function resetDemo(){localStorage.removeItem(KEY);memory=seed();window.location.reload();}
function page(items,q){const offset=Math.max(0,Number(q.get('offset')||0)),limit=Math.min(100,Math.max(1,Number(q.get('limit')||25)));return {items:items.slice(offset,offset+limit),total:items.length};}
function filter(items,q){const search=(q.get('search')||'').toLowerCase();return items.filter(x=>(!q.get('siteId')||x.siteId===q.get('siteId'))&&(!search||`${x.title||x.name||''} ${x.description||''} ${x.sourceTitle||''} ${x.jurisdiction||''}`.toLowerCase().includes(search)));}
function history(s,id,before,after,operation,actor=s.members[0]){const event={id:crypto.randomUUID(),actionId:id,actorId:actor.id,actorName:actor.name,occurredAt:now(),operation,before:structuredClone(before),after:structuredClone(after)};(s.history[id]||=[]).unshift(event);return event;}
function unsupported(){throw new Error('Cette opération n’est pas simulée dans cette démonstration. Aucun appel au service réel n’a été effectué.');}
function checkReportRevision(report,revision){
 if(report.revision!==revision)throw new Error('Le signalement a changé. Actualisez la fiche.');
}
function reportSnapshot(report){
 return Object.fromEntries(Object.entries(report).map(([key,value])=>[key.replace(/[A-Z]/g,letter=>'_'+letter.toLowerCase()),value]));
}
function updateReport(state,report,changes,note){
 const before=reportSnapshot(report);
 Object.assign(report,changes,{revision:report.revision+1,updatedAt:now(),lastChangeNote:note});
 history(state,report.id,before,reportSnapshot(report),'UPDATE');
}
function safetyFields(input){
 if(!input.safetyRelated)return {safetyRelated:false,safetyWorkUnit:'',safetyOutcome:'not_applicable',lostWorkDays:0,affectedPersons:0};
 const {kind,safetyOutcome,lostWorkDays=0,affectedPersons=0}=input;
 const safetyWorkUnit=input.safetyWorkUnit?.trim();
 const validNearMiss=kind==='near_miss'&&safetyOutcome==='near_miss'&&lostWorkDays===0&&affectedPersons===0;
 const validIncident=kind==='incident'&&['first_aid','medical_treatment','lost_time','fatal'].includes(safetyOutcome)&&affectedPersons>=1&&
  (safetyOutcome==='lost_time'?lostWorkDays>=1:safetyOutcome==='fatal'||lostWorkDays===0);
 if(!safetyWorkUnit||(!validNearMiss&&!validIncident))throw new Error('Vérifiez l’unité de travail, la classification SST et les personnes touchées.');
 return {safetyRelated:true,safetyWorkUnit,safetyOutcome,lostWorkDays,affectedPersons};
}
function createDemoReport(s,input){
   const site=s.sites.find(value=>value.id===input.siteId);
   if(!site)throw new Error('Sélectionnez un site de démonstration.');
   if(!input.title?.trim()||!input.description?.trim()||!['incident','near_miss','nonconformity','complaint'].includes(input.kind)||!['low','medium','high','critical'].includes(input.severity))throw new Error('Complétez le titre, la description, le type et la gravité.');
   const occurred=Date.parse(input.occurredAt);
   if(!Number.isFinite(occurred)||occurred>Date.now()+60000)throw new Error('La date de survenue est invalide.');
   validateCost('0',input.currency);
   if(input.supplierPartyId)unsupported();
   const safety=safetyFields(input);
   const report={
    id:crypto.randomUUID(),siteId:site.id,siteName:site.name,title:input.title.trim(),description:input.description.trim(),
    kind:input.kind,severity:input.severity,occurredAt:new Date(occurred).toISOString(),reportedBy:s.members[0].id,
    status:'reported',revision:1,ownerId:null,verifierId:null,correction:input.correction?.trim()||'',rootCause:'',
    fiveWhys:[],ishikawa:{},causeTree:[],costAmount:'0',currency:input.currency,supplierPartyId:null,supplierName:null,
    effectiveness:'not_evaluated',effectivenessNote:null,reviewedBy:null,reviewedAt:null,closedAt:null,
    createdAt:now(),updatedAt:now(),attachmentsSha256:'démo — aucun fichier',...safety,
   };
   s.reports.unshift(report);
   history(s,report.id,null,reportSnapshot(report),'INSERT');
 return report;
}
function demoAuditPlan(state,input){
 const site=state.sites.find(site=>site.id===input.siteId);
 const {leadId,auditeeId,startsOn,endsOn}=input;
 if(!site||!input.title?.trim()||!input.standard?.trim()||!input.scope?.trim()||!startsOn||!endsOn||startsOn>endsOn||leadId===auditeeId||
  ![leadId,auditeeId].every(id=>state.members.some(member=>member.id===id)))throw new Error('Vérifiez le site, le référentiel, la période et les deux responsables.');
 return {siteId:site.id,siteName:site.name,leadId,auditeeId,startsOn,endsOn,title:input.title.trim(),standard:input.standard.trim(),scope:input.scope.trim()};
}
export async function demoApi(path,tenantId,options={}){
 options.signal?.throwIfAborted();
 const stored=read(),s=options.method&&options.method!=='GET'?structuredClone(stored):stored,url=new URL(path,'https://demo.invalid/'),q=url.searchParams,[kind,id,command]=url.pathname.slice(1).split('/'),method=options.method||'GET',input=options.body?JSON.parse(String(options.body)):{};
 if(tenantId&&tenantId!==s.tenant.id)throw new Error('Cette entreprise ne fait pas partie de la démonstration.');
 let result;
 const detail=(collection,item)=>{
  if(kind==='reports'){
   const audit=s.audits.find(audit=>audit.findings?.some(finding=>finding.reportId===item.id));
   const finding=audit?.findings.find(finding=>finding.reportId===item.id);
   const actions=s.actions.filter(action=>action.reportId===item.id);
   const ignored=item.demoAuditSuggestion;
   const accepted=audit&&actions[0]?{decision:'accepted',actorName:s.members[0].name,occurredAt:actions[0].createdAt,reason:null,actionId:actions[0].id}:null;
   return {report:item,actions,
    auditSource:audit?{auditId:audit.id,title:audit.title,standard:audit.standard,clause:audit.checklist.find(row=>row.id===finding.itemId)?.clause||''}:null,
    auditActionSuggestionDecision:ignored?'ignored':audit&&actions.length?'accepted':null,
    auditActionSuggestionDetail:ignored||accepted,
   };
  }
  if(kind==='risks')return {risk:item,actions:s.actions.filter(action=>action.riskId===item.id)};
  if(kind==='audits')return {audit:item,findings:(item.findings||[]).map(finding=>({...finding,
   reportStatus:s.reports.find(report=>report.id===finding.reportId)?.status,
   actions:s.actions.filter(action=>action.reportId===finding.reportId),
  })),templateUses:[],leadQualificationReady:true,teamMembers:[],teamSnapshot:[]};
  return item;
 };
 const action=(data,links={})=>{const site=s.sites.find(x=>x.id===data.siteId);const owner=s.members.find(x=>x.id===data.ownerId);if(!site||!owner)throw new Error('Sélectionnez un site et un responsable de démonstration.');const item={id:crypto.randomUUID(),title:data.title,origin:'Démonstration',siteId:site.id,siteName:site.name,ownerId:owner.id,ownerName:owner.name,priority:data.priority||'normal',status:'open',dueDate:data.dueDate||null,version:1,createdAt:now(),updatedAt:now(),reportId:null,riskId:null,obligationId:null,...links};s.actions.unshift(item);history(s,item.id,null,item,'INSERT');return item;};
 if(kind==='me')result={actor:s.members[0],tenants:[s.tenant],authentication:'demo'};
 else if(kind==='context')result={actor:s.members[0],tenant:s.tenant,sites:s.sites,members:s.members,canWrite:true,documentReviewers:Object.fromEntries(s.sites.map(site=>[site.id,s.members]))};
 else if(kind==='overview'){
  const a=filter(s.actions,q),r=filter(s.risks,q),o=filter(s.obligations,q),reports=filter(s.reports,q),audits=filter(s.audits,q),docs=filter(s.documents.map(d=>d.document),q);const open=a.filter(x=>x.status==='open');
  const activityDays=Array.from({length:30},(_,i)=>{const date=day(i-29);return {date,created:a.filter(item=>item.createdAt?.slice(0,10)===date).length,closed:a.filter(item=>item.status==='closed'&&item.updatedAt?.slice(0,10)===date).length};});
  const matrix=new Map();for(const risk of r){const key=`${risk.residualLikelihood}:${risk.residualSeverity}`;matrix.set(key,(matrix.get(key)||0)+1);}
  const documentItems=s.documents.filter(item=>docs.some(document=>document.id===item.document.id));
  const openForMe=open.filter(item=>item.ownerId===s.members[0].id);
  const dueSoon=openForMe.filter(item=>item.dueDate&&item.dueDate>=day()&&item.dueDate<=day(30));
  result={asOf:now(),asOfDate:day(),siteCount:q.get('siteId')?1:s.sites.length,actions:{total:a.length,open:open.length,closed:a.length-open.length,overdue:open.filter(x=>x.dueDate&&x.dueDate<day()).length,dueSoon:open.filter(x=>x.dueDate&&x.dueDate>=day()&&x.dueDate<=day(30)).length,owners:new Set(a.map(x=>x.ownerId)).size},documents:{published:docs.filter(x=>x.status==='published').length,unread:documentItems.filter(x=>!x.versions[0].acknowledged).length,toReview:docs.filter(x=>x.status==='in_review').length,toApprove:docs.filter(x=>x.status==='pending_approval').length},reports:{open:reports.filter(x=>x.status!=='closed').length,criticalOpen:reports.filter(x=>x.status!=='closed'&&x.severity==='critical').length,effectivenessReviews:reports.filter(x=>x.status==='effectiveness_review').length},audits:{planned:audits.filter(x=>x.status==='planned').length,inProgress:audits.filter(x=>x.status==='in_progress').length,completed:audits.filter(x=>x.status==='completed').length,overdue:0},risks:{tracked:r.length,critical:r.filter(x=>x.residualScore>=17).length,high:r.filter(x=>x.residualScore>=10&&x.residualScore<17).length,moderate:r.filter(x=>x.residualScore>=5&&x.residualScore<10).length,low:r.filter(x=>x.residualScore<5).length,reviewOverdue:r.filter(x=>x.reviewOverdue).length,matrix:[...matrix].map(([key,count])=>{const [likelihood,severity]=key.split(':').map(Number);return {likelihood,severity,count};})},compliance:{total:o.length,unverified:o.filter(x=>x.sourceStatus==='unverified').length,notAssessed:o.filter(x=>x.assessmentStatus==='not_assessed').length,compliant:o.filter(x=>x.assessmentStatus==='compliant').length,partial:o.filter(x=>x.assessmentStatus==='partial').length,noncompliant:o.filter(x=>x.assessmentStatus==='noncompliant').length,notApplicable:o.filter(x=>x.assessmentStatus==='not_applicable').length,overdue:o.filter(x=>x.reviewOverdue).length},activity:{days:activityDays},latestReports:reports.slice(0,6).map(item=>({id:item.id,title:item.title,kind:item.kind,severity:item.severity,status:item.status,occurredAt:item.occurredAt,siteName:item.siteName})),notificationUnread:0,myActions:{open:openForMe.length,overdue:openForMe.filter(item=>item.dueDate&&item.dueDate<day()).length,dueSoon:dueSoon.length,items:openForMe.slice(0,6)},nextActions:open.slice(0,6)};
 }
 else if(kind==='actions'){
  const item=s.actions.find(x=>x.id===id);
  if(id==='export'&&method==='GET'){const items=filter(s.actions,q).filter(item=>!q.get('status')||item.status===q.get('status'));if(items.length>10000)throw new Error('L’export dépasse 10 000 actions. Affinez les filtres.');result={items,total:items.length};}
  else if(!id)result=method==='POST'?action(input):page(filter(s.actions,q).filter(item=>!q.get('status')||item.status===q.get('status')),q);
  else if(!item)throw new Error('Action de démonstration introuvable.');
  else if(command==='history')result=s.history[id]||[];
  else if(command==='effectiveness'){if(method==='POST')unsupported();result={items:[],total:0};}
  else if(command==='comments'){
   if(method==='POST'){let comment=s.comments.find(x=>x.actionId===id&&x.key===input.idempotencyKey);if(!comment){comment={id:crypto.randomUUID(),actionId:id,authorId:members[0].id,authorName:members[0].name,body:input.body,createdAt:now(),key:input.idempotencyKey};s.comments.push(comment);}result=comment;}else result=page(s.comments.filter(x=>x.actionId===id).slice().reverse(),q);
  }else if(method==='PATCH'){if(item.version!==input.version)throw new Error('Cette action a changé. Actualisez.');const before=structuredClone(item);if(!['open','closed'].includes(input.status)) throw new Error('Statut de l’action invalide.');
   item.status=input.status;item.version++;item.updatedAt=now();history(s,id,before,item,'UPDATE');
   const report=s.reports.find(candidate=>candidate.id===item.reportId);
   if(report&&before.status!==item.status){
    const reopensReport=item.status==='open'&&['effectiveness_review','closed'].includes(report.status);
    const changes=reopensReport?{status:'action_plan',effectiveness:'not_evaluated',effectivenessNote:null,reviewedBy:null,reviewedAt:null,closedAt:null}:{};
    updateReport(s,report,changes,`Statut de l’action corrective modifié : ${item.id}`);
   }
   result=item;}else result=item;
 }
 else if(kind==='processes')result=demoProcesses(s,{parts:url.pathname.slice(1).split('/'),query:q,method,input,page,filter});
 else if(kind==='ethics')result=demoEthics(s,url.pathname.slice(1),method,input,q);
 else if(isDemoRegister(kind))result=demoRegister(s,{kind,id,operation:command,method,query:q,input,page,action});
 else if(kind==='safety-ppe')result=demoPpe(s,{query:q,id,operation:command,method,input,page});
 else if(kind==='safety-metrics')result=demoSafetyMetrics(s,{query:q,id,method,input,page});
 else if(kind==='attachments'){if(method!=='GET')unsupported();result={items:[],canUpload:false,uploadEnabled:false,maxBytes:0,maxFiles:0};}
 else if(kind==='notifications')result=id==='unread-count'?{unread:0}:{items:[],total:0,unread:0};
 else if(kind==='audit-templates'){
  const templates=s.auditTemplates||=[];const template=templates.find(t=>t.id===id);
  if(!id&&method==='GET'){const items=templates.filter(t=>(!q.get('siteId')||t.siteId===q.get('siteId')||t.shares.some(share=>share.targetSiteId===q.get('siteId')&&share.status==='active'))&&(!q.get('standard')||t.standard===q.get('standard'))&&(!q.get('search')||`${t.code} ${t.title}`.toLowerCase().includes(q.get('search').toLowerCase())));result=page(items,q);}
  else if(!id&&method==='POST'){const site=s.sites.find(x=>x.id===input.siteId);if(!site||!input.code?.trim()||!input.title?.trim()||!input.standard?.trim()||!Array.isArray(input.questions)||!input.questions.length||input.questions.some(x=>!x.clause?.trim()||!x.question?.trim()))throw new Error('Renseignez le site, le modèle et au moins une question.');const previous=templates.filter(t=>t.siteId===site.id&&t.code===input.code).sort((a,b)=>b.number-a.number)[0];if((previous?.number||0)!==Number(input.expectedVersion||0))throw new Error('La version du modèle a changé. Actualisez.');result={id:crypto.randomUUID(),siteId:site.id,code:input.code,title:input.title,standard:input.standard,number:(previous?.number||0)+1,changeNote:input.changeNote||'',checklist:input.questions.map(q=>({id:crypto.randomUUID(),clause:q.clause,question:q.question,result:'pending',evidence:''})),contentSha256:'démo — contenu fictif',createdBy:s.members[0].id,createdAt:now(),lifecycleStatus:'active',controlRevision:0,shares:[]};templates.unshift(result);}
  else if(template&&command==='versions'&&method==='GET')result=templates.filter(t=>t.siteId===template.siteId&&t.code===template.code);
  else if(template&&command==='lifecycle'&&method==='GET')result=template.lifecycleEvents||[];
  else if(template&&command==='lifecycle'&&method==='PATCH'){if(input.expectedRevision!==template.controlRevision||!input.reason?.trim())throw new Error('Actualisez le modèle et indiquez un motif.');const before=structuredClone(template);template.lifecycleStatus=input.operation==='retire'?'retired':'active';template.controlRevision++;template.lifecycleReason=input.reason;(template.lifecycleEvents||=[]).unshift({id:crypto.randomUUID(),code:template.code,actorId:s.members[0].id,operation:input.operation==='retire'?'RETIRE':'RESTORE',occurredAt:now(),reason:input.reason,before,after:{status:template.lifecycleStatus}});result=template;}
  else if(template&&command==='shares'&&method==='POST'){const site=s.sites.find(x=>x.id===input.targetSiteId);if(!site||!input.reason?.trim())throw new Error('Sélectionnez un site et un motif.');result={id:crypto.randomUUID(),templateId:template.id,targetSiteId:site.id,targetSiteName:site.name,status:'active',revision:1,reason:input.reason,changedBy:s.members[0].id,updatedAt:now()};template.shares.push(result);}
  else if(id==='shares'&&method==='PATCH'){const share=templates.flatMap(t=>t.shares).find(x=>x.id===command);if(!share||share.revision!==input.expectedRevision)throw new Error('Partage introuvable ou modifié.');share.status=input.operation==='revoke'?'revoked':'active';share.revision++;share.reason=input.reason;share.updatedAt=now();result=share;}
  else unsupported();
 }
 else if(kind==='auditor-qualifications'){
  const rows=s.auditorQualifications||=[];const item=rows.find(row=>row.id===id);
  if(!id&&method==='GET'){const today=day();const items=rows.map(row=>({...row,status:row.revokedAt?'revoked':row.validFrom>today?'future':row.validUntil<today?'expired':'valid'})).filter(row=>(!q.get('siteId')||row.siteId===q.get('siteId'))&&(!q.get('userId')||row.userId===q.get('userId'))&&(!q.get('standard')||row.standard.toLowerCase().includes(q.get('standard').toLowerCase())));result=page(items,q);}
  else if(!id&&method==='POST'){if(!s.sites.some(x=>x.id===input.siteId)||!s.members.some(x=>x.id===input.userId)||input.userId===s.members[0].id||!input.standard?.trim()||!input.validFrom||!input.validUntil||input.validUntil<input.validFrom||!input.evidenceReference?.trim()||!input.assessment?.trim())throw new Error('Vérifiez l’auditeur, le référentiel, les dates et les preuves.');result={id:crypto.randomUUID(),siteId:input.siteId,userId:input.userId,standard:input.standard,validFrom:input.validFrom,validUntil:input.validUntil,evidenceReference:input.evidenceReference,assessment:input.assessment,assessedBy:s.members[0].id,createdAt:now(),status:input.validFrom>day()?'future':input.validUntil<day()?'expired':'valid',revocationReason:null,revokedBy:null,revokedAt:null,verificationStatus:null,verificationMethod:null,verificationSource:null,verificationNote:null,verifiedBy:null,verifiedAt:null,verifications:[]};rows.unshift(result);}
  else if(item&&command==='verifications'&&method==='GET')result=item.verifications;
  else if(item&&command==='verifications'&&method==='POST'){if(!input.sourceReference?.trim()||!['verified','inconclusive','rejected'].includes(input.result))throw new Error('Indiquez une source et un résultat.');const event={id:crypto.randomUUID(),method:input.method,result:input.result,sourceReference:input.sourceReference,note:input.note||'',verifiedBy:s.members[0].id,verifierName:s.members[0].name,checkedAt:now()};item.verifications.unshift(event);Object.assign(item,{verificationStatus:event.result,verificationMethod:event.method,verificationSource:event.sourceReference,verificationNote:event.note,verifiedBy:event.verifiedBy,verifiedAt:event.checkedAt});result=item;}
  else if(item&&command==='revocations'&&method==='POST'){if(!input.reason?.trim())throw new Error('Indiquez un motif.');Object.assign(item,{status:'revoked',revocationReason:input.reason,revokedBy:s.members[0].id,revokedAt:now()});result=item;}
  else unsupported();
 }
 else if(kind==='audits'&&id==='programmes'&&method==='GET'&&!command)result=[];
 else if(kind==='audits'&&id==='programme'){
  const year=Number(q.get('year')||new Date().getUTCFullYear()),audits=filter(s.audits,q).filter(a=>Number(a.startsOn.slice(0,4))<=year&&Number(a.endsOn.slice(0,4))>=year&&(!q.get('status')||a.status===q.get('status')));
  const counts=items=>({total:items.length,planned:items.filter(x=>x.status==='planned').length,inProgress:items.filter(x=>x.status==='in_progress').length,completed:items.filter(x=>x.status==='completed').length,cancelled:items.filter(x=>x.status==='cancelled').length,overdue:items.filter(x=>x.status==='planned'&&x.startsOn<day()).length});result={year,asOf:now(),counts:counts(audits),months:Array.from({length:12},(_,i)=>({month:i+1,...counts(audits.filter(a=>a.startsOn.slice(0,7)<=`${year}-${String(i+1).padStart(2,'0')}`&&a.endsOn.slice(0,7)>=`${year}-${String(i+1).padStart(2,'0')}`))}))};
 }
 else if(kind==='documents'){
  const item=s.documents.find(entry=>entry.document.id===id);
  const [, , ,versionId,operation]=url.pathname.slice(1).split('/');
  const version=item?.versions.find(candidate=>candidate.id===versionId);
  function draft(document,number){
   const authorId=s.members[0].id;
   validateParticipants(authorId,input.reviewerId,input.approverId);
   if(!input.content?.trim()||![input.reviewerId,input.approverId].every(id=>s.members.some(member=>member.id===id)))throw new Error('Renseignez le contenu et les participants.');
   const next={id:crypto.randomUUID(),number,content:input.content.trim(),status:'draft',authorId,reviewerId:input.reviewerId,approverId:input.approverId,
    contentSha256:'démo — contenu fictif',attachmentsSha256:'démo — aucun fichier',revision:1,reviewedAt:null,approvedAt:null,decisionNote:null,acknowledged:false,createdAt:now()};
   document.versions.unshift(next);
   Object.assign(document.document,{lastVersion:number,status:'draft',updatedAt:now()});
   history(s,document.document.id,null,next,'INSERT');
   return document;
  }
  if(id==='evidence'&&method==='GET'){
   result=s.documents.filter(entry=>entry.document.siteId===q.get('siteId')).flatMap(entry=>entry.versions
    .filter(version=>version.status==='published').map(version=>({
     id:version.id,label:`${entry.document.code} · v${version.number} · ${entry.document.title}`,
    })));
  }else if(!id&&method==='POST'){
   const site=s.sites.find(site=>site.id===input.siteId);
   if(!site||!input.code?.trim()||!input.title?.trim())throw new Error('Renseignez le site, le code et le titre.');
   if(s.documents.some(entry=>entry.document.code===input.code.trim()))throw new Error('Ce code documentaire existe déjà.');
   result=draft({document:{id:crypto.randomUUID(),code:input.code.trim(),title:input.title.trim(),siteId:site.id,siteName:site.name},versions:[]},1);
   s.documents.unshift(result);
  }else if(!id&&method==='GET')result=page(filter(s.documents.map(entry=>entry.document),q),q);
  else if(!item)throw new Error('Document fictif introuvable.');
  else if(command==='history'&&method==='GET')result=s.history[id]||[];
  else if(command==='versions'&&!versionId&&method==='POST'){
   if(input.expectedLastVersion!==item.document.lastVersion||!['published','rejected'].includes(item.versions[0].status))throw new Error('Actualisez la version précédente.');
   result=draft(item,item.document.lastVersion+1);
  }
  else if(command==='versions'&&operation==='distribution-candidates'&&method==='GET')result=page(filter(s.members,q),q);
  else if(command==='versions'&&url.pathname.endsWith('/reminders')&&method==='GET')result={items:[],total:0};
  else if(command==='versions'&&operation==='distribution'&&method==='GET')result={items:[],total:0,active:0,acknowledged:0};
  else if(command==='versions'&&!version)throw new Error('Version fictive introuvable.');
  else if(operation==='acknowledgements'&&method==='GET'){
   result=page(version.acknowledged?[{userId:members[0].id,userName:members[0].name,acknowledgedAt:version.acknowledgedAt||version.createdAt}]:[],q);
  }else if(operation==='acknowledgements'&&method==='POST'){
   if(version.status!=='published')throw new Error('La lecture exige une version publiée.');
   if(!version.acknowledged){
    version.acknowledged=true;version.acknowledgedAt=now();
   }
   result=item;
  }else if(command==='versions'&&method!=='GET'){
   if(input.revision!==version.revision)throw new Error('La version a changé. Actualisez.');
   const before=structuredClone(version);
   let actor=s.members[0];
   if(operation==='decisions'&&method==='POST'){
    if(input.command==='reject'&&!input.note?.trim())throw new Error('Indiquez le motif du retour.');
    actor=s.members.find(member=>member.id===(input.demoActorId||s.members[0].id));
    if(!actor)throw new Error('Sélectionnez une personne fictive.');
    version.status=decideDocument(version,input.command,actor.id,true);
    if(input.command==='verify')version.reviewedAt=now();
    if(input.command==='approve'){
     version.approvedAt=now();
     for(const other of item.versions)if(other!==version&&other.status==='published'){other.status='archived';other.revision++;}
    }
    version.decisionNote=input.note?.trim()||null;
   }else if(operation==='withdrawals'&&method==='POST'&&version.status==='published'&&input.reason?.trim()){
    version.status='withdrawn';version.decisionNote=input.reason.trim();
   }else if(!operation&&method==='PATCH'&&version.status==='draft'&&version.authorId===s.members[0].id&&input.content?.trim()){
    version.content=input.content.trim();
   }else unsupported();
   version.revision++;
   Object.assign(item.document,{status:item.versions[0].status,updatedAt:now()});
   history(s,id,before,version,'UPDATE',actor);
   result=item;
  }else if(method==='GET')result=item;else unsupported();
 }
 else if(['reports','risks','obligations','audits'].includes(kind)){
  const collection=s[kind],item=collection.find(x=>x.id===id);
  if(kind==='audits'&&!id&&method==='POST'){
   const plan=demoAuditPlan(s,input);
   const audit={...plan,id:crypto.randomUUID(),createdBy:s.members[0].id,status:'planned',revision:1,
    checklist:[],findings:[],conclusion:'',replanReason:'',leadQualificationId:null,leadQualificationSnapshot:null,
    completedAt:null,reportSnapshot:null,createdAt:now(),updatedAt:now()};
   collection.unshift(audit);history(s,audit.id,null,audit,'INSERT');result=detail(collection,audit);
  }else if(kind==='audits'&&item&&command==='report-distribution'&&method==='GET'){
   result={items:[],candidates:[]};
  }else if(kind==='audits'&&item&&method!=='GET'){
   if(item.revision!==input.revision)throw new Error('L’audit a changé. Actualisez la fiche.');
   const before=structuredClone(item);
   const findings=item.findings||[];
   if(command==='template'&&method==='POST'&&item.status==='planned'){
    if(item.leadId!==s.members[0].id)throw new Error('Cette opération est réservée au responsable d’audit.');const template=(s.auditTemplates||[]).find(t=>t.id===input.templateId&&t.lifecycleStatus==='active'&&(t.siteId===item.siteId||t.shares.some(share=>share.targetSiteId===item.siteId&&share.status==='active')));if(!template||template.standard!==item.standard)throw new Error('Modèle indisponible pour cet audit.');if(item.checklist.length&&!input.replace)throw new Error('Confirmez le remplacement de la checklist existante.');item.checklist=template.checklist.map(row=>({...row,id:crypto.randomUUID(),result:'pending',evidence:''}));
   }else if(command==='plan'&&method==='PATCH'&&item.status==='planned'){
    Object.assign(item,demoAuditPlan(s,{...input,siteId:item.siteId}),{replanReason:input.reason?.trim()||''});
   }else if(command==='checklist'&&method==='PATCH'&&['planned','in_progress'].includes(item.status)){
    const rows=input.checklist;
    if(!Array.isArray(rows)||rows.length>30||new Set(rows.map(row=>row.id)).size!==rows.length||rows.some(row=>!row.id||!row.clause?.trim()||!row.question?.trim()||!['pending','conform','nonconform','not_applicable'].includes(row.result)))throw new Error('Vérifiez les questions, clauses et résultats.');
    if(item.status==='planned'&&rows.some(row=>row.result!=='pending'||row.evidence))throw new Error('Démarrez l’audit avant la saisie des résultats.');
    if(item.status==='in_progress'&&(rows.length!==item.checklist.length||item.checklist.some(old=>!rows.some(row=>row.id===old.id&&row.question===old.question&&row.clause===old.clause))||findings.some(finding=>!rows.some(row=>row.id===finding.itemId&&row.result==='nonconform'))))throw new Error('La structure et les constats de la checklist sont figés.');
    if(item.leadId!==s.members[0].id)throw new Error('La checklist est réservée au responsable d’audit.');
    item.checklist=rows;
   }else if(command==='findings'&&method==='POST'&&item.status==='in_progress'){
    if(item.leadId!==s.members[0].id)throw new Error('Le constat est réservé au responsable d’audit.');
    const row=item.checklist.find(row=>row.id===input.itemId);
    if(row?.result!=='nonconform'||!row.evidence?.trim()||findings.some(finding=>finding.itemId===row.id))throw new Error('Enregistrez un écart avec preuve, sans constat existant.');
    const report=createDemoReport(s,{siteId:item.siteId,kind:'nonconformity',severity:input.severity,currency:input.currency,occurredAt:now(),
     title:`${item.standard} · ${row.clause} · ${row.question}`.slice(0,300),description:`Audit : ${item.title}
Clause : ${row.clause}
Preuve : ${row.evidence}`});
    item.findings=[...findings,{id:crypto.randomUUID(),itemId:row.id,reportId:report.id,createdBy:s.members[0].id,createdAt:now()}];
   }else if(command==='decisions'&&method==='POST'){
    const {command:decision}=input;
    const conclusion=input.conclusion?.trim()||'';
    if(!['start','complete','cancel'].includes(decision)||item.status!==(decision==='complete'?'in_progress':'planned'))throw new Error('Cette décision ne correspond pas à l’étape de l’audit.');
    if(decision!=='cancel'&&item.leadId!==s.members[0].id)throw new Error('Cette décision est réservée au responsable d’audit.');
    if(decision==='start'&&!item.checklist.length)throw new Error('Ajoutez au moins une question.');
    if(decision!=='start'&&!conclusion)throw new Error('Une conclusion ou un motif est requis.');
    if(decision==='complete'&&item.checklist.some(row=>row.result==='pending'||!row.evidence?.trim()||(row.result==='nonconform'&&!findings.some(finding=>finding.itemId===row.id))))throw new Error('Complétez la checklist, les preuves et les constats.');
    item.status={start:'in_progress',complete:'completed',cancel:'cancelled'}[decision];
    item.conclusion=conclusion;
    if(decision==='complete'){
     item.completedAt=now();
     const name=id=>s.members.find(member=>member.id===id)?.name;
     const {id:auditId,title,standard,scope,siteId,siteName,startsOn,endsOn,leadId,auditeeId,completedAt,checklist}=item;
     item.reportSnapshot={schemaVersion:1,auditId,title,standard,scope,siteId,siteName,startsOn,endsOn,leadId,auditeeId,completedAt,conclusion,
      tenantName:s.tenant.name,leadName:name(leadId),auditeeName:name(auditeeId),completedBy:s.members[0].id,completedByName:s.members[0].name,
      checklist:structuredClone(checklist),findings:findings.map(({itemId,reportId})=>({itemId,reportId}))};
    }
   }else unsupported();
   item.revision++;item.updatedAt=now();
   history(s,id,before,item,'UPDATE');result=detail(collection,item);
  }else if(kind==='reports'&&!id&&method==='POST'){
   result=detail(collection,createDemoReport(s,input));
  }else if(!id||id==='export'){
   if(method==='POST')unsupported();let scoped=filter(collection,q);
   for(const key of ['status','category','lifecycle','assessmentStatus']){const value=q.get(key==='assessmentStatus'?'assessment':key);if(value&&value!=='all')scoped=scoped.filter(x=>x[kind==='obligations'&&key==='status'?'assessmentStatus':key]===value);}
   if(kind==='audits'&&q.get('year')){
    const year=q.get('year'),month=q.get('month');
    const start=month?`${year}-${month.padStart(2,'0')}`:`${year}-01`;
    const end=month?start:`${year}-12`;
    scoped=scoped.filter(audit=>audit.startsOn.slice(0,7)<=end&&audit.endsOn.slice(0,7)>=start);
   }
   if(kind==='risks'&&q.get('likelihood'))scoped=scoped.filter(x=>x.residualLikelihood===Number(q.get('likelihood'))&&x.residualSeverity===Number(q.get('severity')));
   if(id==='export'&&scoped.length>10000)throw new Error('L’export dépasse 10 000 résultats. Affinez les filtres.');
   result=id==='export'?{items:scoped,total:scoped.length}:page(scoped,q);
   if(kind==='risks'){const base=filter(collection,q).filter(x=>!q.get('status')||x.status===q.get('status'));result={...result,scopeTotal:base.length,overdue:base.filter(x=>x.reviewOverdue).length,matrix:base.map(x=>({likelihood:x.residualLikelihood,severity:x.residualSeverity,count:1}))};}
   if(kind==='obligations')result={...result,unverified:scoped.filter(x=>x.sourceStatus==='unverified').length,overdue:scoped.filter(x=>x.reviewOverdue).length};
  }else if(!item)throw new Error('Exemple de démonstration introuvable.');
  else if(kind==='obligations'&&command==='assessments'&&method==='POST'){
   if(item.revision!==input.revision||item.lifecycle!=='active'||item.sourceStatus!=='verified')throw new Error('Actualisez la fiche et vérifiez la référence.');
   const {ownerId,status,note,evidenceReference,nextReviewOn}=input;
   if(!s.members.some(member=>member.id===ownerId)||!['compliant','partial','noncompliant','not_applicable'].includes(status)||!note?.trim()||!evidenceReference?.trim()||!nextReviewOn||nextReviewOn<day())throw new Error('Complétez la conclusion, la preuve et la prochaine revue.');
   if(['compliant','not_applicable'].includes(status)&&s.actions.some(action=>action.obligationId===item.id&&action.status==='open'))throw new Error('Terminez les actions liées avant de conclure.');
   const before=structuredClone(item);
   Object.assign(item,{ownerId,assessmentStatus:status,assessmentNote:note.trim(),evidenceReference:evidenceReference.trim(),nextReviewOn,assessedAt:now(),assessedBy:s.members[0].id,lastChangeNote:note.trim(),reviewOverdue:false,revision:item.revision+1,updatedAt:now()});
   history(s,id,reportSnapshot(before),reportSnapshot(item),'ASSESS');result=item;
  }
  else if(kind==='reports'&&command==='history'&&method==='GET'){
   const events=s.history[id]||[];
   const cursor=q.get('cursor');
   const start=cursor?events.findIndex(event=>event.id===cursor)+1:0;
   if(cursor&&!start)throw new Error('Actualisez l’historique du signalement.');
   const items=events.slice(start,start+25);
   result={items,nextCursor:start+items.length<events.length?items.at(-1).id:null};
  }
  else if(kind==='reports'&&url.pathname.endsWith('/suggestions/audit-corrective-action/ignore')&&method==='POST'){
   const reason=input.reason?.trim();
   if(!reason||item.status!=='action_plan'||!detail(collection,item).auditSource||detail(collection,item).actions.length||item.demoAuditSuggestion)throw new Error('Cette décision n’est plus disponible ou nécessite un motif.');
   updateReport(s,item,{demoAuditSuggestion:{decision:'ignored',reason,actorName:s.members[0].name,occurredAt:now(),actionId:null}},reason);
   result=detail(collection,item);
  }
  else if(kind==='reports'&&command==='analysis'&&method==='PATCH'){
   checkReportRevision(item,input.revision);
   if(!['reported','in_analysis','action_plan'].includes(item.status))throw new Error('Retournez ou rouvrez le signalement avant de modifier son analyse.');
   if(input.ownerId===input.verifierId||![input.ownerId,input.verifierId].every(id=>s.members.some(member=>member.id===id)))throw new Error('Désignez un responsable et un vérificateur différents.');
   validateCost(input.costAmount,input.currency);
   const causeTree=input.causeTree??item.causeTree??[];
   if(item.safetyRelated&&item.status==='action_plan'&&!causeTree.length)throw new Error('Complétez l’arbre des causes SST.');
   const {ownerId,verifierId,correction,rootCause,fiveWhys,ishikawa,costAmount,currency}=input;
   updateReport(s,item,{ownerId,verifierId,correction,rootCause,fiveWhys,ishikawa,costAmount,currency,causeTree},'Analyse mise à jour');
   result=detail(collection,item);
  }
  else if(kind==='reports'&&command==='decisions'&&method==='POST'){
   checkReportRevision(item,input.revision);
   if(item.safetyRelated&&input.command==='plan_actions'&&!item.causeTree?.length)throw new Error('Documentez l’arbre des causes SST avant le plan d’actions.');
   const note=input.note?.trim()||'';
   const status=decideReport(item,input.command,s.members[0].id,true,detail(collection,item).actions,note);
   const reviewed=['close','return_for_action'].includes(input.command);
   updateReport(s,item,{
    status,effectiveness:input.command==='close'?'effective':reviewed?'ineffective':'not_evaluated',
    effectivenessNote:reviewed?note:null,reviewedBy:reviewed?s.members[0].id:null,reviewedAt:reviewed?now():null,
    closedAt:status==='closed'?now():null,
   },note||input.command);
   result=detail(collection,item);
  }
  else if(command==='history'&&method==='GET')result=s.history[id]||[];
  else if(command==='actions'){
   const link={reports:'reportId',risks:'riskId',obligations:'obligationId'}[kind];if(!link)unsupported();
   if(method==='POST'){if(input.revision!==item.revision)throw new Error('Actualisez la fiche.');if(kind==='reports'&&item.status!=='action_plan')throw new Error('Le signalement doit être au stade du plan d’actions.');
    action({...input,siteId:item.siteId},{[link]:id});
    if(kind==='reports')updateReport(s,item,{},'Action corrective ajoutée');
    else item.revision++;
    result=detail(collection,item);}else{const items=s.actions.filter(x=>x[link]===id);result={...page(items,q),open:items.filter(x=>x.status==='open').length};}
  }else if(method==='GET')result=detail(collection,item);else unsupported();
 }
 else if(kind==='platform')result=demoPlatform(s,url.pathname.slice(1),method,input,q);
 else if(kind==='management-reviews')result=demoManagementReview(s,url.pathname.slice(1),method,input,q);
 else if(kind==='ai-compliance')result=demoAiCompliance(s,{id,operation:command,method,input});
 else if(kind==='rse')result=demoRse(s,{id,operation:command,method,input,action});
 else if(kind==='governance')result=demoGovernance(s,{id,method,input});
 else if(kind==='medical-devices')result=demoMedical(s,{id,method,input});
 else if(kind==='cosmetics')result=demoCosmetics(s,{id,operation:command,method,input});
 else if(kind==='food-safety')result=demoFoodSafety(s,url.pathname.slice(1),method,input,q);
 else if(kind==='safety-health')result=demoSafetyHealth(s,url.pathname.slice(1),method,input,q);
 else if(kind==='context-analysis')result=demoContextAnalysis(s,url.pathname.slice(1),method,input,q);
 else if(kind==='hls-diagnostics')result=demoHlsDiagnostics(s,url.pathname.slice(1),method,input,q);
 else if(kind==='satisfaction')result=demoSatisfaction(s,url.pathname.slice(1),method,input,q);
 else unsupported();
 if(method!=='GET'){persist(s);memory=s;}
 options.signal?.throwIfAborted();return structuredClone(result);
}
