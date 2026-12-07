import test from 'node:test';
import assert from 'node:assert/strict';
import { demoApi } from '../lib/demo.mjs';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const context = await demoApi('context');
const siteId = context.sites[0].id;
const request = (path, method = 'GET', body) => demoApi(path, context.tenant.id, { method, body: body && JSON.stringify(body) });

test('food safety demo lists and creates products under the demo actor', async () => {
  const before = await request(`food-safety/products?siteId=${siteId}`);
  assert.ok(before.items.length > 0);
  const created = await request('food-safety/products', 'POST', { siteId, name: 'Produit fictif', code: 'TEST-ALIM' });
  assert.equal(created.createdBy, context.actor.id);
  assert.equal((await request(`food-safety/products/${created.id}`)).name, 'Produit fictif');
  await assert.rejects(request('food-safety/products/inconnu'), /introuvable/);
});

test('food safety demo saves a laboratory plan and rejects unknown writes', async () => {
  const plan = await request('food-safety/assurance/lab-plans', 'POST', { siteId, testName: 'Analyse fictive' });
  assert.equal(plan.testName, 'Analyse fictive');
  const plans = await request(`food-safety/assurance/lab-plans?siteId=${siteId}`);
  assert.ok(plans.items.some(item => item.id === plan.id));
  await assert.rejects(request('food-safety/assurance/unknown', 'POST', { siteId }), /pas simulée/);
});
