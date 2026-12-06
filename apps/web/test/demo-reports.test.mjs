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
