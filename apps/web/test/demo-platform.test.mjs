import test from 'node:test';
import assert from 'node:assert/strict';
import { demoApi } from '../lib/demo.mjs';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const context = await demoApi('context');
const request = (path, method = 'GET', body) => demoApi(path, context.tenant.id, { method, body: body && JSON.stringify(body) });

test('platform demo creates a company, a site and an account with an audit history', async () => {
  const company = await request('platform/companies', 'POST', { name: 'Entreprise fictive test', region: 'France', jurisdictions: ['FR'] });
  const site = await request(`platform/companies/${company.id}/sites`, 'POST', { name: 'Site test', countryCode: 'FR' });
  const account = await request(`platform/companies/${company.id}/accounts`, 'POST', { name: 'Membre test', subject: 'test@example.org', role: 'reader' });
  const detail = await request(`platform/companies/${company.id}`);
  const accounts = await request(`platform/companies/${company.id}/accounts`);
  const history = await request(`platform/companies/${company.id}/history`);
  assert.ok(detail.sites.some(item => item.id === site.id));
  assert.ok(accounts.items.some(item => item.id === account.id));
  assert.equal(history.total, 3);
  await assert.rejects(request('platform/companies/inconnu'), /introuvable/);
});
