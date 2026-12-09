import test from 'node:test';
import assert from 'node:assert/strict';
import {demoApi} from '../lib/demo.mjs';
const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
const context=await demoApi('context');const siteId=context.sites[0].id;
const req=(path,method='GET',value)=>demoApi(path,context.tenant.id,{method,body:value&&JSON.stringify(value)});
test('demo ethics can create, revise, decide and audit a fictitious assessment',async()=>{
 const parties=await req(`ethics?kind=third_party&siteId=${siteId}`);assert.ok(parties.total>0);
 const value={kind:'assessment',title:'Évaluation fictive',siteId,ownerId:context.actor.id,partyId:parties.items[0].id};
 const item=await req('ethics','POST',value);assert.equal(item.partyName,parties.items[0].title);
 const updated=await req(`ethics/${item.id}`,'PATCH',{revision:item.revision,description:'Analyse fictive',status:'reviewed'});
 await assert.rejects(req(`ethics/${item.id}`,'PATCH',{revision:item.revision}),/changé/);
 const decided=await req(`ethics/${item.id}/decision`,'POST',{revision:updated.revision,decision:'approve',note:'Décision de démonstration'});assert.equal(decided.decision,'approve');
 const history=await req(`ethics/${item.id}/history`);assert.equal(history.total,3);
 const summary=await req(`ethics/summary?siteId=${siteId}`);assert.equal(summary.assessments.total,1);
});

test('demo ethics links an action and records a control test',async()=>{
 const party=(await req(`ethics?kind=third_party&siteId=${siteId}`)).items[0];
 const action=await req(`ethics/${party.id}/actions`,'POST',{title:'Revoir le dossier fictif',ownerId:context.actor.id,priority:'high'});
 assert.ok((await req(`ethics/${party.id}/actions`)).some(item=>item.id===action.id));
 const control=await req('ethics','POST',{kind:'control',title:'Contrôle fictif',siteId,ownerId:context.actor.id});
 const planned=await req(`ethics/${control.id}/tests`,'POST',{title:'Essai fictif',plannedOn:'2027-01-01',testerId:context.members[1].id});
 const completed=await req(`ethics/${control.id}/tests/${planned.id}/complete`,'POST',{revision:planned.revision,result:'effective',testedOn:'2027-01-01',evidenceReference:'Référence fictive',conclusion:'Exercice simulé'});
 assert.equal(completed.status,'completed');assert.equal((await req(`ethics/${control.id}/tests`)).total,1);
});

test('process demo exposes a sample and indicator alerts without an error',async()=>{
 assert.ok((await req('processes')).total>0);
 const alerts=await req('processes/indicator-alerts');assert.equal(typeof alerts.total,'number');assert.ok(Array.isArray(alerts.items));
});

test('confidential-alert demonstration stores only a fictitious local case and does not issue public links',async()=>{
 const created=await req('ethics/confidential-alerts','POST',{siteId,investigatorId:context.members[1].id,title:'Alerte fictive',category:'other',description:'Données fictives uniquement'});
 assert.equal(created.status,'received');
 assert.ok((await req('ethics/confidential-alerts')).items.some(item=>item.id===created.id));
 const updated=await req(`ethics/confidential-alerts/${created.id}/notes`,'POST',{note:'Complément fictif',visibility:'reporter'});
 assert.equal(updated.events[0].note,'Complément fictif');
 await assert.rejects(req('ethics/confidential-alerts/intake-links','POST',{siteId}),/pas disponibles/);
});

test('audit demo publishes a template and applies its checklist to a planned audit',async()=>{
 const audit=(await req('audits')).items[0];
 const template=await req('audit-templates','POST',{siteId:audit.siteId,code:'DEMO-AUDIT',title:'Checklist fictive',standard:audit.standard,expectedVersion:0,questions:[{clause:'7.3',question:'Les consignes sont-elles disponibles ?'}]});
 assert.equal((await req(`audit-templates?siteId=${audit.siteId}`)).total,1);
 const updated=await req(`audits/${audit.id}/template`,'POST',{revision:audit.revision,templateId:template.id,replace:true});
 assert.equal(updated.audit.checklist[0].question,'Les consignes sont-elles disponibles ?');
});

test('audit qualification demo records and verifies a colleague’s qualification',async()=>{
 const qualification=await req('auditor-qualifications','POST',{siteId,userId:context.members[1].id,standard:'ISO 45001',validFrom:'2026-01-01',validUntil:'2030-12-31',evidenceReference:'Certificat fictif',assessment:'Formation simulée'});
 const verified=await req(`auditor-qualifications/${qualification.id}/verifications`,'POST',{method:'document_review',result:'verified',sourceReference:'Document fictif'});
 assert.equal(verified.verificationStatus,'verified');assert.equal((await req(`auditor-qualifications/${qualification.id}/verifications`)).length,1);
 await assert.rejects(req('auditor-qualifications','POST',{siteId,userId:context.actor.id}),/Vérifiez/);
});
