import test from 'node:test';
import assert from 'node:assert/strict';
import { demoApi, resetDemo } from '../lib/demo.mjs';

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
};
globalThis.window = { location: { reload() {} } };

test('demo incident completes the workflow, records history, and resets', async () => {
  const context = await demoApi('context');
  const request = (path, method = 'GET', data) => demoApi(path, context.tenant.id, {
    method, body: data && JSON.stringify(data),
  });
  const baseline = await request('overview');
  let detail = await request('reports', 'POST', {
    title: 'Fuite dans la zone de stockage', description: 'Eau au sol après une fuite.',
    siteId: context.sites[0].id, kind: 'near_miss', severity: 'medium',
    occurredAt: new Date().toISOString(), currency: 'XOF',
  });
  const path = `reports/${detail.report.id}`;
  const decide = (command, note) => request(`${path}/decisions`, 'POST', {
    revision: detail.report.revision, command, note,
  });
  assert.equal(detail.report.status, 'reported');
  await assert.rejects(decide('start_analysis'), /vérificateur/);
  detail = await request(`${path}/analysis`, 'PATCH', {
    revision: detail.report.revision, ownerId: context.members[1].id, verifierId: context.actor.id,
    correction: 'Zone balisée', rootCause: 'Joint de raccord usé', fiveWhys: [], ishikawa: {},
    costAmount: '0', currency: 'XOF',
  });
  detail = await decide('start_analysis');
  assert.equal(detail.report.status, 'in_analysis');
  await assert.rejects(request(`${path}/decisions`, 'POST', {revision: 1, command: 'plan_actions'}), /changé/);
  detail = await decide('plan_actions');
  detail = await request(`${path}/actions`, 'POST', {
    revision: detail.report.revision, title: 'Remplacer le joint', ownerId: context.members[1].id,
  });
  await assert.rejects(decide('request_review'), /clôturées/);
  const action = await request(`actions/${detail.actions[0].id}`, 'PATCH', {version: detail.actions[0].version, status: 'closed'});
  detail = await request(path);
  detail = await decide('request_review');
  assert.equal((await request('overview')).reports.effectivenessReviews, baseline.reports.effectivenessReviews + 1);
  await assert.rejects(decide('close'), /justification/);
  detail = await decide('close', 'Contrôle de la zone après réparation, aucune fuite constatée.');
  assert.equal(detail.report.status, 'closed');
  assert.equal(detail.report.effectiveness, 'effective');
  assert.equal((await request('overview')).reports.open, baseline.reports.open);
  const journal = await request(`${path}/history`);
  assert.equal(journal.items.length, 8);
  assert.equal(journal.items[0].after.status, 'closed');
  assert.equal(journal.nextCursor, null);
  assert.ok(journal.items.some(event => event.after.root_cause === 'Joint de raccord usé'));
  assert.equal(JSON.parse(storage.get('sentinelle-demo-v1')).reports[0].status, 'closed');
  await request(`actions/${action.id}`, 'PATCH', {version: action.version, status: 'open'});
  detail = await request(path);
  assert.equal(detail.report.status, 'action_plan');
  assert.equal(detail.report.closedAt, null);
  resetDemo();
  assert.equal(storage.size, 0);
  await assert.rejects(request(path), /introuvable/);
});

test('a demo audit creates a linked nonconformity and freezes the finding in its report', async () => {
  const context = await demoApi('context');
  const request = (path, method = 'GET', data) => demoApi(path, context.tenant.id, {
    method, body: data && JSON.stringify(data),
  });
  let detail = await request('audits', 'POST', {
    siteId: context.sites[0].id, title: 'Audit du stockage', standard: 'ISO 45001',
    scope: 'Déplacement et stockage', startsOn: '2026-12-06', endsOn: '2026-12-07',
    leadId: context.actor.id, auditeeId: context.members[1].id,
  });
  const path = `audits/${detail.audit.id}`;
  const send = (route, method, fields) => request(`${path}/${route}`, method, {revision: detail.audit.revision, ...fields});
  const row = {id: crypto.randomUUID(), clause: '8.1', question: 'Le passage est-il dégagé ?', result: 'pending', evidence: ''};
  await assert.rejects(send('decisions', 'POST', {command:'start'}), /question/);
  detail = await send('checklist', 'PATCH', {checklist:[row]});
  detail = await send('decisions', 'POST', {command:'start'});
  detail = await send('checklist', 'PATCH', {checklist:[{...row,result:'nonconform',evidence:'Passage obstrué.'}]});
  await assert.rejects(send('decisions', 'POST', {command:'complete', conclusion:'Écart à traiter.'}), /constats/);
  detail = await send('findings', 'POST', {itemId:row.id,severity:'medium',currency:'XOF'});
  const reportId = detail.findings[0].reportId;
  await assert.rejects(send('findings', 'POST', {itemId:row.id,severity:'medium',currency:'XOF'}), /existant/);
  detail = await send('decisions', 'POST', {command:'complete',conclusion:'Écart transmis au registre.'});
  assert.equal(detail.audit.reportSnapshot.findings[0].reportId,reportId);

  const reportPath = `reports/${reportId}`;
  let report = await request(reportPath);
  assert.equal(report.auditSource.auditId,detail.audit.id);
  report = await request(`${reportPath}/analysis`, 'PATCH', {
    revision:report.report.revision,ownerId:context.members[1].id,verifierId:context.actor.id,
    correction:'Passage dégagé',rootCause:'Zone de stockage non marquée',fiveWhys:[],costAmount:'0',currency:'XOF',
  });
  const decide = (command,note) => request(`${reportPath}/decisions`,'POST',{revision:report.report.revision,command,note});
  report = await decide('start_analysis');
  report = await decide('plan_actions');
  report = await request(`${reportPath}/actions`,'POST',{
    revision:report.report.revision,title:'Délimiter le stockage',ownerId:context.members[1].id,
  });
  assert.equal(report.auditActionSuggestionDetail.actionId,report.actions[0].id);
  await request(`actions/${report.actions[0].id}`,'PATCH',{version:report.actions[0].version,status:'closed'});
  report = await request(reportPath);
  report = await decide('request_review');
  report = await decide('close','Le passage est dégagé après inspection.');
  detail = await request(path);
  assert.equal(detail.findings[0].reportStatus,'closed');
  assert.equal(detail.findings[0].actions[0].status,'closed');
  assert.equal(detail.audit.reportSnapshot.findings[0].reportId,reportId);
});
