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
