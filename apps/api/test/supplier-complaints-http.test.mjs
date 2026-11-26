import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startTestApi} from './support/api-server.mjs';

let api;
before(async()=>{api=await startTestApi();});
after(async()=>{if(api)await api.close();});

test('supplier complaint pages and exports include only linked complaints in the authorized scope',async()=>{
  const admin=await api.token(),reader=await api.token('aicha-meite'),prefix=`SOC11-${randomUUID()}`;
  async function supplier(siteId,title){
    const response=await api.request('ethics',admin,{method:'POST',body:JSON.stringify({kind:'third_party',siteId,ownerId:'20000000-0000-4000-8000-000000000001',title,description:'Fournisseur temporaire de recette',country:'CI',risk:'unassessed',partyType:'supplier'})});
    assert.equal(response.status,201);return response.json();
  }
  const party=await supplier('30000000-0000-4000-8000-000000000001',`${prefix}-fournisseur`);
  const otherParty=await supplier('30000000-0000-4000-8000-000000000002',`${prefix}-autre-site`);
  const createReport=async(auth,title,siteId='30000000-0000-4000-8000-000000000001',supplierPartyId)=>api.request('reports',auth,{method:'POST',body:JSON.stringify({title,description:'Réclamation temporaire',kind:'complaint',severity:'low',siteId,occurredAt:new Date(Date.now()-1000).toISOString(),currency:'XOF',...(supplierPartyId?{supplierPartyId}:{})})});
  for(let index=0;index<26;index++)assert.equal((await createReport(admin,`${prefix}-lié-${index}`,undefined,party.id)).status,201);
  assert.equal((await createReport(reader,`${prefix}-lecteur`)).status,201);
  assert.equal((await createReport(admin,`${prefix}-autre-fournisseur`,'30000000-0000-4000-8000-000000000002',otherParty.id)).status,201);
  assert.equal((await createReport(admin,`${prefix}-sans-lien`)).status,201);
  assert.equal((await api.request('reports',admin,{method:'POST',body:JSON.stringify({title:`${prefix}-mauvais-type`,description:'Lien invalide',kind:'incident',severity:'low',siteId:'30000000-0000-4000-8000-000000000001',occurredAt:new Date(Date.now()-1000).toISOString(),currency:'XOF',supplierPartyId:party.id})})).status,400);
  assert.equal((await createReport(admin,`${prefix}-mauvais-site`,'30000000-0000-4000-8000-000000000001',otherParty.id)).status,400);

  const params=new URLSearchParams({siteId:'30000000-0000-4000-8000-000000000001',supplierPartyId:party.id,search:prefix,limit:'25',offset:'0'});
  let response=await api.request(`reports?${params}`,admin);assert.equal(response.status,200);const first=await response.json();
  assert.equal(first.total,26);assert.equal(first.items.length,25);assert.ok(first.items.every(item=>item.supplierPartyId===party.id&&item.kind==='complaint'));
  params.set('offset','25');response=await api.request(`reports?${params}`,admin);assert.equal(response.status,200);const last=await response.json();
  assert.equal(last.total,26);assert.equal(last.items.length,1);assert.equal(new Set([...first.items,...last.items].map(item=>item.id)).size,26);
  params.set('offset','0');response=await api.request(`reports?${params}`,reader);assert.equal(response.status,200);const readerPage=await response.json();assert.equal(readerPage.total,0);
  response=await api.request(`reports/export?${new URLSearchParams({siteId:'30000000-0000-4000-8000-000000000001',supplierPartyId:party.id,search:prefix})}`,admin);assert.equal(response.status,200);const exported=await response.json();assert.equal(exported.total,26);assert.ok(exported.items.every(item=>item.supplierPartyId===party.id));
  response=await api.request(`reports/export?${new URLSearchParams({siteId:'30000000-0000-4000-8000-000000000001',supplierPartyId:party.id,search:prefix})}`,reader);assert.equal(response.status,200);const readerExport=await response.json();assert.equal(readerExport.total,0);
  assert.equal((await api.request(`reports?siteId=30000000-0000-4000-8000-000000000001&supplierPartyId=${party.id}`,admin,{headers:{'X-Tenant-Id':'10000000-0000-4000-8000-000000000002'}})).status,403);
});
