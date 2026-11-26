import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestApi} from './support/api-server.mjs';

let api;
before(async()=>{api=await startTestApi();});
after(async()=>{if(api)await api.close();});

const day=(offset)=>new Date(Date.now()+offset*86_400_000).toISOString().slice(0,10);

test('supplier review reminder uses UTC boundaries and only the latest evaluation',async()=>{
  const admin=await api.token(),manager=await api.token('fatima-k'),reader=await api.token('aicha-meite');
  const siteId='30000000-0000-4000-8000-000000000001',ownerId='20000000-0000-4000-8000-000000000001';
  const partyResponse=await api.request('ethics',admin,{method:'POST',body:JSON.stringify({kind:'third_party',siteId,ownerId,title:`Fournisseur recette ${randomUUID()}`,description:'Dossier isolé de recette',country:'CI',risk:'unassessed',partyType:'supplier'})});
  assert.equal(partyResponse.status,201);const party=await partyResponse.json();
  const path=`ethics/${party.id}/supplier-evaluations`;
  let response=await api.request(path,admin);assert.equal(response.status,200);
  assert.equal((await response.json()).reviewReminder,null);
  assert.equal((await api.request(path,reader)).status,403);

  async function evaluate(nextReviewOn){
    const result=await api.request(path,manager,{method:'POST',body:JSON.stringify({evaluatedOn:day(-10),qualityScore:4,deliveryScore:4,serviceScore:4,complianceScore:4,sustainabilityScore:4,complaintsCount:0,evidenceReference:'Référence temporaire de recette',conclusion:'Évaluation temporaire',recommendation:'approved',nextReviewOn})});
    assert.equal(result.status,201);return result.json();
  }
  async function reminder(expectedStatus,expectedDays,expectedDate){
    const snapshot=await (await api.request(path,admin)).json();
    assert.ok(snapshot.total>=1);assert.equal(snapshot.reviewReminder.status,expectedStatus);
    assert.equal(snapshot.reviewReminder.daysRemaining,expectedDays);assert.equal(snapshot.reviewReminder.nextReviewOn,expectedDate);
    return snapshot.reviewReminder.evaluationId;
  }

  const future=await evaluate(day(45));
  assert.equal(await reminder('current',45,day(45)),future.id);
  const overdue=await evaluate(day(-1));
  assert.equal(await reminder('overdue',-1,day(-1)),overdue.id);
  const today=await evaluate(day(0));
  assert.equal(await reminder('due_soon',0,day(0)),today.id);
  const boundary=await evaluate(day(30));
  assert.equal(await reminder('due_soon',30,day(30)),boundary.id);
  const outside=await evaluate(day(31));
  assert.equal(await reminder('current',31,day(31)),outside.id);
  const history=await api.request(`${path}?limit=25&offset=0`,admin);
  assert.equal((await history.json()).total,5);
});
