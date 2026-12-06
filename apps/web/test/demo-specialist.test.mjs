import test from 'node:test';
import assert from 'node:assert/strict';
import { demoApi } from '../lib/demo.mjs';

globalThis.localStorage = {getItem:()=>null,setItem:()=>{}};
const context = await demoApi('context');
const site = context.sites[0].id;
const today = new Date().toISOString().slice(0,10);
const request = (path, method='GET', body) => demoApi(path,context.tenant.id,{method,body:body&&JSON.stringify(body)});

test('PPE demo records an assignment, control and return without rewriting history',async()=>{
  const payload={siteId:site,ppeTag:'PPE-TEST',ppeType:'Casque',standardReference:'Fiche fictive',holderId:context.actor.id,
    issuedOn:today,evidenceReference:'Fiche test',reason:'Remise'};
  const issued=await request('safety-ppe','POST',payload);
  await assert.rejects(request('safety-ppe','POST',payload),/déjà attribué/);
  const event={eventOn:today,evidenceReference:'Contrôle fictif',reason:'Contrôle visuel'};
  const checked=await request(`safety-ppe/${issued.id}/inspections`,'POST',{...event,result:'conform'});
  await assert.rejects(request(`safety-ppe/${issued.id}/return`,'POST',event),/Actualisez/);
  const returned=await request(`safety-ppe/${checked.id}/return`,'POST',event);
  const rows=await request(`safety-ppe?siteId=${site}&search=PPE-TEST`);
  assert.equal(rows.total,3);
  assert.equal(rows.current,1);
  assert.equal(returned.status,'returned');
  assert.equal(rows.items.find(row=>row.id===issued.id).isCurrent,false);
});

test('SST rates require all months and use only the current revision of hours',async()=>{
  const month=today.slice(0,7)+'-01';
  const query=`siteId=${site}&from=${month}&to=${today}`;
  assert.equal((await request(`safety-metrics?${query}`)).frequencyRate,null);
  const hours={siteId:site,monthOn:month,hoursWorked:'1200',methodReference:'Périmètre fictif',evidenceReference:'Relevé fictif'};
  const first=await request('safety-metrics/hours','POST',hours);
  await assert.rejects(request('safety-metrics/hours','POST',hours),/relevé courant/);
  await request('safety-metrics/hours','POST',{...hours,hoursWorked:'1300',supersedesId:first.id});
  const summary=await request(`safety-metrics?${query}`);
  assert.equal(summary.hoursWorked,'1300.00');
  assert.equal(summary.monthsRecorded,1);
  assert.equal(summary.frequencyRate,'0.00');
});

test('a published document version can be used as evidence for an obligation',async()=>{
  let detail=await request('documents','POST',{siteId:site,code:'DOC-TEST',title:'Procédure fictive',content:'Texte de démonstration',
    reviewerId:context.members[1].id,approverId:context.members[2].id});
  const path=`documents/${detail.document.id}/versions/${detail.versions[0].id}`;
  const decide=(command,demoActorId)=>request(`${path}/decisions`,'POST',{revision:detail.versions[0].revision,command,demoActorId});
  detail=await decide('submit',context.actor.id);
  await assert.rejects(decide('verify',context.actor.id),/personne désignée/);
  detail=await decide('verify',context.members[1].id);
  detail=await decide('approve',context.members[2].id);
  detail=await request(`${path}/acknowledgements`,'POST',{});
  assert.equal(detail.versions[0].acknowledged,true);
  const evidence=(await request(`documents/evidence?siteId=${site}`)).find(item=>item.id===detail.versions[0].id);
  assert.match(evidence.label,/DOC-TEST · v1/);
  const obligation=(await request(`obligations?siteId=${site}`)).items[0];
  const updated=await request(`obligations/${obligation.id}/assessments`,'POST',{
    revision:obligation.revision,status:'compliant',note:'Preuve examinée',evidenceReference:`${evidence.label} [${evidence.id}]`,
    ownerId:context.actor.id,nextReviewOn:today,
  });
  assert.equal(updated.assessmentStatus,'compliant');
  assert.ok(updated.evidenceReference.includes(evidence.id));
});

test('the environmental registers calculate significance and emissions, and keep permit renewals',async()=>{
  const base={siteId:site,ownerId:context.actor.id,evidenceReference:'Référence fictive'};
  const permit={...base,permitNumber:'PERMIS-1',title:'Permis fictif',jurisdiction:'CI',issuingAuthority:'Autorité fictive',
    issuedOn:today,validUntil:'2099-01-01'};
  const first=await request('environmental-permits','POST',permit);
  await assert.rejects(request('environmental-permits','POST',permit),/version courante/);
  const renewed=await request('environmental-permits','POST',{...permit,supersedesId:first.id,validUntil:'2099-12-31'});
  assert.equal(renewed.isCurrent,true);
  assert.equal((await request(`environmental-permits/${first.id}`)).isCurrent,false);
  const aspect=await request('environmental-aspects','POST',{...base,code:'ASPECT-1',activity:'Stockage',aspect:'Énergie',impact:'Climat',
    lifecycleStage:'Exploitation',condition:'normal',severity:4,frequency:3,significanceThreshold:10,controls:'Relevé',reviewOn:today});
  assert.equal(aspect.significant,true);
  const emission=await request('environmental-monitoring','POST',{...base,recordKind:'emission',title:'Consommation convertie',
    periodStart:today,periodEnd:today,quantity:25,unit:'kWh',emissionFactor:0.4,emissionFactorSource:'Facteur fictif'});
  assert.equal(emission.co2eKg,'10');
  const event=await request('environmental-monitoring','POST',{...base,recordKind:'emergency',title:'Événement fictif',
    periodStart:today,periodEnd:today,description:'Déversement fictif',response:'Zone sécurisée',relatedAspectId:aspect.id});
  assert.equal(event.relatedAspectCode,aspect.code);
});

test('exercise and participation decisions create linked actions and keep previous revisions',async()=>{
  const exercise=await request('safety-exercises','POST',{siteId:site,exerciseCode:'EX-1',title:'Exercice fictif',scenario:'Évacuation',
    objectives:'Tester le parcours',plannedOn:today,reason:'Planification'});
  const actionFields={actionTitle:'Actualiser les consignes',actionOwnerId:context.actor.id};
  const completed=await request(`safety-exercises/${exercise.id}/complete`,'POST',{performedOn:today,participants:'Équipe fictive',
    findings:'Point de rassemblement à préciser',reason:'Bilan',...actionFields});
  assert.equal(completed.status,'completed');
  assert.ok(completed.actionId);
  assert.equal((await request(`safety-exercises/${exercise.id}`)).isCurrent,false);
  const signal=await request('safety-participation','POST',{siteId:site,signalType:'hazard',title:'Passage encombré',
    description:'Obstacle fictif',workUnit:'Atelier',urgency:'soon'});
  const treated=await request(`safety-participation/${signal.id}/responses`,'POST',{status:'actioned',response:'Traitement ouvert',
    reason:'Risque à réduire',...actionFields});
  assert.equal(treated.status,'actioned');
  assert.ok(treated.actionId);
});

test('the equipment register tracks the latest control and the SDS references a published document',async()=>{
  const base={siteId:site,ownerId:context.actor.id,evidenceReference:'Référence fictive'};
  const equipment=await request('equipment','POST',{...base,name:'Balance fictive',assetTag:'BAL-TEST',location:'Atelier',criticality:'medium'});
  await request(`equipment/${equipment.id}/events`,'POST',{eventType:'calibration',performedOn:today,nextDueOn:today,
    result:'conform',evidenceReference:'Certificat fictif',conclusion:'Contrôle terminé'});
  assert.equal((await request(`equipment/${equipment.id}`)).latestResult,'conform');
  const [document]=(await request(`documents?siteId=${site}`)).items;
  const detail=await request(`documents/${document.id}`);
  const sds=await request('safety-sds','POST',{...base,productCode:'SDS-1',productName:'Produit fictif',supplier:'Fournisseur fictif',
    storageLocation:'Zone dédiée',hazardSummary:'Exemple de fiche',sdsRevision:'1',issuedOn:today,reviewDueOn:today,
    documentId:document.id,documentVersionId:detail.versions[0].id});
  assert.equal(sds.documentCode,document.code);
});

test('approved contractors can enter and leave the visit register, and permits close after authorization',async()=>{
  const [doc]=(await request(`documents?siteId=${site}`)).items;
  const detail=await request(`documents/${doc.id}`);
  const contractor=await request('safety-contractors','POST',{siteId:site,contractorCode:'EXT-1',companyName:'Entreprise fictive',
    registrationReference:'Démo',serviceScope:'Visite technique',riskLevel:'low',insuranceProvider:'Exemple',
    insuranceReference:'Police fictive',insuranceValidUntil:'2099-01-01',safetyQualification:'Exemple',reviewOn:'2099-01-01',
    evidenceDocumentId:doc.id,evidenceVersionId:detail.versions[0].id,ownerId:context.actor.id});
  const scheduled={siteId:site,visitNumber:'VIS-1',contractorId:contractor.id,visitorName:'Visiteur fictif',hostId:context.actor.id,
    purpose:'Visite technique',emergencyInstructions:'Consignes fictives',plannedFrom:`${today}T00:00:00Z`,plannedUntil:`${today}T23:59:59Z`};
  await assert.rejects(request('safety-visits','POST',scheduled),/autorisé/);
  const approved=await request(`safety-contractors/${contractor.id}/evaluate`,'POST',{status:'approved',decisionReason:'Vérification fictive'});
  const visit=await request('safety-visits','POST',{...scheduled,contractorId:approved.id});
  const checked=await request(`safety-visits/${visit.id}/check-in`,'POST',{reason:'Consignes reçues'});
  assert.equal(checked.instructionsAcknowledged,true);
  const exit=await request(`safety-visits/${checked.id}/check-out`,'POST',{reason:'Visite terminée'});
  assert.equal(exit.status,'completed');
  const permit=await request('safety-work-permits','POST',{siteId:site,permitNumber:'PT-1',workType:'other',
    workDescription:'Exercice fictif',location:'Atelier',workerNames:'Équipe fictive',hazards:'Simulation',controls:'Consignes fictives',
    emergencyPlan:'Plan fictif',supervisorId:context.actor.id,validFrom:scheduled.plannedFrom,validUntil:scheduled.plannedUntil});
  const authorized=await request(`safety-work-permits/${permit.id}/decisions`,'POST',{status:'authorized',reason:'Simulation'});
  const closed=await request(`safety-work-permits/${authorized.id}/decisions`,'POST',{status:'closed',reason:'Exercice terminé'});
  assert.equal(closed.status,'closed');
});

test('an assessment links to an eligible training record',async()=>{
  const fields={siteId:site,memberId:context.actor.id,competency:'Consignes fictives',completedOn:today,evidenceReference:'Exemple',outcome:'Acquis'};
  const training=await request('competencies','POST',{...fields,recordType:'training',provider:'Organisme fictif'});
  const assessment=await request('competencies','POST',{...fields,recordType:'assessment',trainingRecordId:training.id,trainingEffectiveness:'effective'});
  assert.equal(assessment.trainingProvider,training.provider);
  const trainingOptions=await request(`competencies?siteId=${site}&memberId=${context.actor.id}&recordType=training`);
  assert.deepEqual(trainingOptions.items.map(row=>row.id),[training.id]);
});

test('process links, map and indicator revisions remain connected',async()=>{
  const data={siteId:site,ownerId:context.actor.id,title:'Processus fictif',category:'operational'};
  const source=await request('processes','POST',{...data,code:'P-1'});
  const target=await request('processes','POST',{...data,code:'P-2'});
  await request(`processes/${source.id}/interactions`,'POST',{targetProcessId:target.id,relation:'feeds'});
  const map=await request(`processes/map?siteId=${site}&status=active`);
  assert.equal(map.edges[0].targetProcessId,target.id);
  const [document]=(await request(`documents?siteId=${site}`)).items;
  const link=await request(`processes/${source.id}/links`,'POST',{kind:'document',targetId:document.id});
  assert.equal(link.title,document.title);
  const path=`processes/${source.id}/indicators`;
  const fields={title:'Quantité',unit:'unités',target:'9',direction:'at_least',frequency:'monthly',ownerId:context.actor.id};
  const first=await request(path,'POST',fields);
  await request(`${path}/${first.id}/measurements`,'POST',{measuredOn:today,value:'10'});
  assert.equal((await request(path)).items[0].targetMet,true);
  const revised=await request(`${path}/${first.id}/revisions`,'POST',{...fields,target:'12',expectedRevision:1});
  const revisions=await request(`${path}/${revised.id}/revisions`);
  assert.deepEqual(revisions.map(row=>row.revisionNo),[2,1]);
  assert.equal((await request(`${path}/${first.id}/measurements`)).total,1);
});
