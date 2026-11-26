import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {startTestApi} from './support/api-server.mjs';

let api;
before(async()=>{api=await startTestApi({stdio:process.env.DEBUG_TEST_API==='true'?'inherit':'ignore'});});
after(async()=>{if(api)await api.close();});

test('HLS treatment decisions are traceable, de-duplicated and limited to the current diagnostic',async()=>{
  const admin=await api.token(),reader=await api.token('aicha-meite');
  const siteId='30000000-0000-4000-8000-000000000001',ownerId='20000000-0000-4000-8000-000000000001';
  const payload={siteId,standardTitle:'ISO 9001',standardEdition:'2015',scope:'Système de management de la qualité',reviewOn:new Date().toISOString().slice(0,10),clauses:[
    {clauseRef:'9.1',title:'Surveillance et mesure',assessmentStatus:'partial',justification:'Le suivi est incomplet.',evidenceReference:'Revue interne',ownerId},
    {clauseRef:'10.2',title:'Non-conformité',assessmentStatus:'not_assessed',justification:'À examiner.',evidenceReference:'Référence interne',ownerId},
  ]};
  const created=await api.request('hls-diagnostics',admin,{method:'POST',body:JSON.stringify(payload)});
  assert.equal(created.status,201);const diagnostic=await created.json();
  const clause=diagnostic.clauses.find(item=>item.clauseRef==='9.1');
  assert.ok(clause?.id);
  assert.equal((await api.request(`hls-diagnostics/${diagnostic.id}`,reader)).status,403);

  let response=await api.request(`hls-diagnostics/${diagnostic.id}/suggestions`,admin);
  let suggestions=await response.json();assert.equal(suggestions.length,1);assert.equal(suggestions[0].clauseId,clause.id);
  assert.equal((await api.request(`hls-diagnostics/${diagnostic.id}/clauses/${clause.id}/suggestion/ignore`,reader,{method:'POST',body:JSON.stringify({reason:'Périmètre exclu de la revue.'})})).status,403);
  response=await api.request(`hls-diagnostics/${diagnostic.id}/clauses/${clause.id}/suggestion/ignore`,admin,{method:'POST',body:JSON.stringify({reason:'Périmètre exclu de la revue.'})});
  assert.equal(response.status,201);
  suggestions=await (await api.request(`hls-diagnostics/${diagnostic.id}/suggestions`,admin)).json();
  assert.equal(suggestions[0].decision,'ignored');assert.equal(suggestions[0].history.length,1);
  assert.equal(suggestions[0].history[0].reason,'Périmètre exclu de la revue.');

  const actionBody={title:'Compléter les indicateurs de suivi',ownerId,priority:'high',dueDate:'2030-12-31'};
  const createActionPath=`hls-diagnostics/${diagnostic.id}/clauses/${clause.id}/actions`;
  const actionAttempts=await Promise.all([api.request(createActionPath,admin,{method:'POST',body:JSON.stringify(actionBody)}),api.request(createActionPath,admin,{method:'POST',body:JSON.stringify(actionBody)})]);
  assert.deepEqual(actionAttempts.map(item=>item.status).sort(),[201,409]);
  const action=await actionAttempts.find(item=>item.status===201).json();
  const linked=await api.request(`hls-diagnostics/${diagnostic.id}/actions`,admin);
  assert.equal(linked.status,200);const linkedActions=await linked.json();assert.equal(linkedActions.length,1);
  assert.equal(linkedActions[0].id,action.id);assert.equal(linkedActions[0].hlsDiagnosticClauseId,clause.id);
  const source=await api.request(`hls-diagnostics/clauses/${clause.id}/source`,admin);
  assert.deepEqual(await source.json(),{diagnosticId:diagnostic.id,siteId,clauseRef:'9.1',title:'Surveillance et mesure',clauseId:clause.id});
  suggestions=await (await api.request(`hls-diagnostics/${diagnostic.id}/suggestions`,admin)).json();
  assert.equal(suggestions[0].decision,'accepted');assert.equal(suggestions[0].actionId,action.id);assert.equal(suggestions[0].history.length,2);

  const revisePath=`hls-diagnostics/${diagnostic.id}/revisions`,reviseBody=JSON.stringify({...payload,expectedRevision:1,scope:'Périmètre révisé'});
  const revisions=await Promise.all([api.request(revisePath,admin,{method:'POST',body:reviseBody}),api.request(revisePath,admin,{method:'POST',body:reviseBody})]);
  assert.deepEqual(revisions.map(item=>item.status).sort(),[201,409]);
  const next=await revisions.find(item=>item.status===201).json();assert.equal(next.revision,2);assert.equal(next.supersedesId,diagnostic.id);
  assert.equal((await api.request(`hls-diagnostics/${diagnostic.id}/clauses/${clause.id}/actions`,admin,{method:'POST',body:JSON.stringify(actionBody)})).status,409);
  assert.equal((await api.request(`hls-diagnostics/${diagnostic.id}/clauses/${clause.id}/suggestion/ignore`,admin,{method:'POST',body:JSON.stringify({reason:'Ne doit plus être modifiable.'})})).status,409);
  assert.equal((await api.request(revisePath,admin,{method:'POST',body:JSON.stringify({...payload,expectedRevision:1})})).status,409);
});
