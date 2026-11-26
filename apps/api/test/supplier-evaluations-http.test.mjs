import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestApi} from './support/api-server.mjs';

let api;
before(async()=>{api=await startTestApi();});
after(async()=>{if(api)await api.close();});
const day=(offset)=>new Date(Date.now()+offset*86_400_000).toISOString().slice(0,10);

test('supplier evaluation history paginates consistently and its export contains every row',async()=>{
  const admin=await api.token(),evaluator=await api.token('fatima-k'),reader=await api.token('aicha-meite');
  const created=await api.request('ethics',admin,{method:'POST',body:JSON.stringify({kind:'third_party',siteId:'30000000-0000-4000-8000-000000000001',ownerId:'20000000-0000-4000-8000-000000000001',title:`Historique SOC-11 ${randomUUID()}`,description:'Données temporaires de recette',country:'CI',risk:'unassessed',partyType:'supplier'})});
  assert.equal(created.status,201);const party=await created.json();const path=`ethics/${party.id}/supplier-evaluations`;
  const ids=[];
  for(let i=0;i<26;i++){
    const evaluatedOn=day(-i),response=await api.request(path,evaluator,{method:'POST',body:JSON.stringify({evaluatedOn,qualityScore:i%5+1,deliveryScore:4,serviceScore:3,complianceScore:5,sustainabilityScore:4,complaintsCount:i,auditReference:i===0?'AUDIT-EXT-26':'',evidenceReference:i===0?'=HYPERLINK("https://invalid")':`preuve ${i}`,conclusion:`Conclusion ${i}`,recommendation:'approved',nextReviewOn:day(45-i)})});
    assert.equal(response.status,201);ids.push((await response.json()).id);
  }
  let response=await api.request(`${path}?limit=25&offset=0`,admin);assert.equal(response.status,200);const first=await response.json();
  assert.equal(first.total,26);assert.equal(first.items.length,25);assert.equal(first.items[0].id,ids[0]);assert.equal(first.items[0].evidenceReference,'=HYPERLINK("https://invalid")');
  response=await api.request(`${path}?limit=25&offset=25`,admin);assert.equal(response.status,200);const last=await response.json();
  assert.equal(last.total,26);assert.equal(last.items.length,1);assert.equal(last.items[0].id,ids[25]);
  assert.equal(new Set([...first.items,...last.items].map(item=>item.id)).size,26);
  response=await api.request(`${path}?limit=25&offset=25`,reader);assert.equal(response.status,403);
  response=await api.request(`${path}?limit=25&offset=0`,admin,{headers:{'X-Tenant-Id':'10000000-0000-4000-8000-000000000002'}});assert.equal(response.status,403);
  response=await api.request(`${path}/export`,admin);assert.equal(response.status,200);const exported=await response.json();
  assert.equal(exported.total,26);assert.equal(exported.items.length,26);assert.deepEqual(new Set(exported.items.map(item=>item.id)),new Set(ids));
  assert.equal(exported.items[0].auditReference,'AUDIT-EXT-26');assert.equal(exported.items[0].evidenceReference,'=HYPERLINK("https://invalid")');
  assert.ok(exported.items.every(item=>!Object.hasOwn(item,'fileBytes')&&!Object.hasOwn(item,'objectKey')));
  assert.equal((await api.request(`${path}/export`,reader)).status,403);
});
