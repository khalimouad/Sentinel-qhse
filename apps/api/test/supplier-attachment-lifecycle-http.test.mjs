import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {startTestApi,tenant} from './support/api-server.mjs';

let api,db;
before(async()=>{
  if(!process.env.S3_BUCKET||!process.env.S3_ENDPOINT)throw new Error('Initialize private object storage before running storage tests.');
  if(!process.env.DATABASE_ADMIN_URL)throw new Error('Set DATABASE_ADMIN_URL to the disposable test database owner for the expiry fixture.');
  api=await startTestApi({stdio:process.env.DEBUG_TEST_API==='true'?'inherit':'ignore'});db=new Client({connectionString:process.env.DATABASE_ADMIN_URL});await db.connect();
});
after(async()=>{if(db)await db.end();if(api)await api.close();});

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function send(upload,bytes){const form=new FormData();for(const [key,value] of Object.entries(upload.fields))form.append(key,value);form.append('file',new Blob([bytes]),'preuve-fournisseur.txt');return fetch(upload.url,{method:'POST',body:form});}

test('supplier evidence is private while pending and its one-hour upload window is enforced',async()=>{
  const admin=await api.token(),evaluator=await api.token('fatima-k'),siteManager=await api.token('clara-martin');
  const created=await api.request('ethics',admin,{method:'POST',body:JSON.stringify({kind:'third_party',siteId:'30000000-0000-4000-8000-000000000001',ownerId:'20000000-0000-4000-8000-000000000001',title:`Fournisseur pièce ${randomUUID()}`,description:'Données temporaires de recette',country:'CI',risk:'unassessed',partyType:'supplier'})});
  assert.equal(created.status,201);const party=await created.json();
  const evaluationResponse=await api.request(`ethics/${party.id}/supplier-evaluations`,evaluator,{method:'POST',body:JSON.stringify({evaluatedOn:new Date().toISOString().slice(0,10),qualityScore:4,deliveryScore:4,serviceScore:4,complianceScore:4,sustainabilityScore:4,complaintsCount:0,evidenceReference:'recette temporaire',conclusion:'Évaluation temporaire',recommendation:'approved',nextReviewOn:new Date(Date.now()+45*86400000).toISOString().slice(0,10)})});
  assert.equal(evaluationResponse.status,201);const evaluation=await evaluationResponse.json();
  const bytes=Buffer.from('Preuve fournisseur temporaire');
  const requestTicket=async auth=>api.request('attachments/uploads',auth,{method:'POST',body:JSON.stringify({parentType:'supplier_evaluation',parentId:evaluation.id,filename:'preuve-fournisseur.txt',mimeType:'text/plain',size:bytes.length,sha256:sha(bytes)})});

  let response=await requestTicket(evaluator);assert.equal(response.status,201);let ticket=await response.json();
  assert.ok((await send(ticket.upload,bytes)).ok);
  const secondTicketResponse=await requestTicket(evaluator);assert.equal(secondTicketResponse.status,201);const cancelTicket=await secondTicketResponse.json();
  response=await api.request(`attachments?parentType=supplier_evaluation&parentId=${evaluation.id}`,siteManager);assert.equal(response.status,200);assert.equal((await response.json()).items.length,0);
  response=await api.request(`attachments?parentType=supplier_evaluation&parentId=${evaluation.id}`,evaluator);assert.equal(response.status,200);assert.equal((await response.json()).items.length,2);
  response=await api.request(`attachments/${ticket.attachment.id}/confirm`,siteManager,{method:'POST',body:'{}'});assert.equal(response.status,404);

  // Age the evaluation on this disposable test database to exercise the real SQL policy.
  await db.query('ALTER TABLE app.supplier_evaluations DISABLE TRIGGER supplier_evaluations_immutable');
  await db.query(`UPDATE app.supplier_evaluations SET created_at=clock_timestamp()-interval '61 minutes' WHERE tenant_id=$1 AND id=$2`,[tenant,evaluation.id]);
  await db.query('ALTER TABLE app.supplier_evaluations ENABLE TRIGGER supplier_evaluations_immutable');
  response=await requestTicket(evaluator);assert.equal(response.status,403);
  response=await api.request(`attachments/${ticket.attachment.id}/confirm`,evaluator,{method:'POST',body:'{}'});assert.equal(response.status,201);assert.equal((await response.json()).status,'ready');
  response=await api.request(`attachments/${cancelTicket.attachment.id}/remove`,evaluator,{method:'POST',body:JSON.stringify({revision:cancelTicket.attachment.revision})});assert.equal(response.status,201);
  response=await api.request(`attachments?parentType=supplier_evaluation&parentId=${evaluation.id}`,siteManager);assert.equal(response.status,200);assert.equal((await response.json()).items.length,1);

  // A second evaluation covers the evaluator finishing/removing a pending upload after expiry.
  const thirdResponse=await api.request(`ethics/${party.id}/supplier-evaluations`,await api.token('clara-martin'),{method:'POST',body:JSON.stringify({evaluatedOn:new Date().toISOString().slice(0,10),qualityScore:4,deliveryScore:4,serviceScore:4,complianceScore:4,sustainabilityScore:4,complaintsCount:0,evidenceReference:'deuxième pièce temporaire',conclusion:'Évaluation temporaire',recommendation:'approved',nextReviewOn:new Date(Date.now()+45*86400000).toISOString().slice(0,10)})});
  assert.equal(thirdResponse.status,201);const second=await thirdResponse.json();
  response=await api.request('attachments/uploads',await api.token('clara-martin'),{method:'POST',body:JSON.stringify({parentType:'supplier_evaluation',parentId:second.id,filename:'preuve-fournisseur.txt',mimeType:'text/plain',size:bytes.length,sha256:sha(bytes)})});assert.equal(response.status,201);ticket=await response.json();
  assert.ok((await send(ticket.upload,bytes)).ok);
  await db.query('ALTER TABLE app.supplier_evaluations DISABLE TRIGGER supplier_evaluations_immutable');
  await db.query(`UPDATE app.supplier_evaluations SET created_at=clock_timestamp()-interval '61 minutes' WHERE tenant_id=$1 AND id=$2`,[tenant,second.id]);
  await db.query('ALTER TABLE app.supplier_evaluations ENABLE TRIGGER supplier_evaluations_immutable');
  response=await api.request(`attachments/${ticket.attachment.id}/confirm`,await api.token('clara-martin'),{method:'POST',body:'{}'});assert.equal(response.status,201);assert.equal((await response.json()).status,'ready');
  response=await api.request(`attachments/${ticket.attachment.id}/download`,siteManager);assert.equal(response.status,200);
  const link=await response.json();assert.equal((await fetch(link.url)).status,200);
});
