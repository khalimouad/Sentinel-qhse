import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { demoApi } from '../lib/demo.mjs';
import { handleComplianceAiPost } from '../lib/compliance-ai-handler.mjs';
import {
  LEGACY_QUEUE_KEY,
  enqueueOfflineItemCore,
  readOfflineQueueCore,
  replayOfflineQueueCore,
} from '../lib/offline-queue-core.mjs';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

globalThis.localStorage = makeMemoryStorage();

test('Phase A: management review aggregates inputs, creates unified actions, and finalizes with e-signature', async () => {
  const ctx = await demoApi('context');
  const tenant = ctx.tenant.id;
  const list = await demoApi('management-reviews', tenant);
  assert.ok(Array.isArray(list.items) && list.items.length >= 1);
  assert.ok(list.liveInputs && typeof list.liveInputs.openActions === 'number');

  const created = await demoApi('management-reviews', tenant, {
    method: 'POST',
    body: JSON.stringify({
      title: 'Revue de direction T4 — Test',
      periodLabel: '2026-Q4',
      reviewDate: '2026-12-15',
      siteId: ctx.sites[0].id,
      chairperson: ctx.actor.name,
      summary: 'Synthèse trimestrielle complète.',
    }),
  });
  assert.equal(created.status, 'draft');

  const withDecision = await demoApi(`management-reviews/${created.id}/decisions`, tenant, {
    method: 'POST',
    body: JSON.stringify({
      title: 'Renforcer la métrologie ligne 2',
      ownerId: ctx.actor.id,
      dueDate: '2027-01-31',
    }),
  });
  assert.equal(withDecision.decisions.length, 1);
  const decId = withDecision.decisions[0].id;

  const promoted = await demoApi(`management-reviews/${created.id}/decisions/${decId}/action`, tenant, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  assert.ok(promoted.decisions[0].actionId, 'Decision should link to a unified action');

  const actions = await demoApi('actions?search=m%C3%A9trologie', tenant);
  assert.ok(actions.items.some((a) => a.id === promoted.decisions[0].actionId));

  const finalized = await demoApi(`management-reviews/${created.id}/finalize`, tenant, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  assert.equal(finalized.status, 'approved');
  assert.ok(finalized.signedAt && finalized.signatureHash);
});

test('Phase B: compliance AI watch validates into obligations and demo Q&A is explicitly marked unverified', async () => {
  const ctx = await demoApi('context');
  const tenant = ctx.tenant.id;
  const beforeObligations = await demoApi('obligations', tenant);

  const scanned = await demoApi('ai-compliance/scan', tenant, {
    method: 'POST',
    body: JSON.stringify({ jurisdiction: 'CI', domain: 'Environnement' }),
  });
  assert.equal(scanned.status, 'pending_validation');

  const validated = await demoApi(`ai-compliance/proposals/${scanned.id}`, tenant, {
    method: 'POST',
    body: JSON.stringify({ decision: 'validate', siteId: ctx.sites[0].id }),
  });
  assert.equal(validated.status, 'validated');
  assert.ok(validated.obligationId);

  const afterObligations = await demoApi('obligations', tenant);
  assert.equal(afterObligations.total, beforeObligations.total + 1);

  const qa = await demoApi('ai-compliance/ask', tenant, {
    method: 'POST',
    body: JSON.stringify({ question: 'Règles HACCP ?', jurisdiction: 'CI' }),
  });
  assert.match(qa.answer, /démonstration/i);
  assert.match(qa.answer, /sans valeur juridique/i);

  const dd = await demoApi('ai-compliance/due-diligence', tenant, {
    method: 'POST',
    body: JSON.stringify({ thirdPartyName: 'Transit Test SA', country: 'CI', category: 'Intermédiaire douanier' }),
  });
  assert.equal(dd.riskLevel, 'high');
});

test('Phase C: ISO 26000, ISO 37000, ISO 13485 and ISO 22716 workflows persist and link actions', async () => {
  const ctx = await demoApi('context');
  const tenant = ctx.tenant.id;

  const rse = await demoApi('rse', tenant);
  assert.equal(rse.subjects.length, 7);
  const updatedSubj = await demoApi(`rse/subjects/${rse.subjects[0].id}`, tenant, {
    method: 'PATCH',
    body: JSON.stringify({ score: 88, evidence: 'Audit RSE vérifié' }),
  });
  assert.equal(updatedSubj.score, 88);
  const rseAction = await demoApi('rse/actions', tenant, {
    method: 'POST',
    body: JSON.stringify({ title: 'Charte achats responsables', siteId: ctx.sites[0].id, ownerId: ctx.actor.id }),
  });
  assert.match(rseAction.title, /ISO 26000/);

  const govDel = await demoApi('governance/delegations', tenant, {
    method: 'POST',
    body: JSON.stringify({ role: 'DAF', holder: 'Camille Exemple', scope: 'Trésorerie', threshold: '20 M XOF' }),
  });
  assert.equal(govDel.role, 'DAF');

  const lot = await demoApi('medical-devices/udi-lots', tenant, {
    method: 'POST',
    body: JSON.stringify({ udiPi: 'LOT-TEST-99', deviceName: 'Kit IV-200', quantity: 500, traceDrillMinutes: 42 }),
  });
  assert.equal(lot.udiPi, 'LOT-TEST-99');

  const batch = await demoApi('cosmetics/batches', tenant, {
    method: 'POST',
    body: JSON.stringify({ batchNumber: 'LOT-COS-999', productName: 'Crème Test', dipRef: 'DIP-999', quantity: 1200 }),
  });
  assert.equal(batch.status, 'quarantine');
  const released = await demoApi(`cosmetics/batches/${batch.id}`, tenant, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'released' }),
  });
  assert.equal(released.status, 'released');
  assert.ok(released.releasedBy);
});

test('Runtime Security: /api/ai/compliance rejects wrong origin (403), unauthenticated callers (401), bad content-type (415), oversized payload (413), and unconfigured provider (503)', async () => {
  let upstreamCalls = 0;
  const mockFetch = async () => {
    upstreamCalls++;
    return new Response(
      JSON.stringify({ choices: [{ message: { content: 'Réponse de test IA.' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  // 1. Cross-origin request -> 403
  const crossOriginReq = new Request('https://sentinel.example/api/ai/compliance', {
    method: 'POST',
    headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'Test ?' }),
  });
  const res403 = await handleComplianceAiPost(crossOriginReq, {
    getAccessToken: async () => 'valid-jwt',
    env: { NODE_ENV: 'production', AI_GATEWAY_API_KEY: 'secret-key' },
    fetchImpl: mockFetch,
  });
  assert.equal(res403.status, 403);
  assert.equal(upstreamCalls, 0);

  // 2. Unauthenticated caller -> 401 and zero upstream provider calls
  const unauthReq = new Request('https://sentinel.example/api/ai/compliance', {
    method: 'POST',
    headers: { origin: 'https://sentinel.example', 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'Test ?' }),
  });
  const res401 = await handleComplianceAiPost(unauthReq, {
    getAccessToken: async () => null,
    env: { NODE_ENV: 'production', AI_GATEWAY_API_KEY: 'secret-key' },
    fetchImpl: mockFetch,
  });
  assert.equal(res401.status, 401);
  assert.equal(upstreamCalls, 0);

  // 3. Invalid Content-Type -> 415
  const badCtReq = new Request('https://sentinel.example/api/ai/compliance', {
    method: 'POST',
    headers: { origin: 'https://sentinel.example', 'content-type': 'text/plain' },
    body: 'hello',
  });
  const res415 = await handleComplianceAiPost(badCtReq, {
    getAccessToken: async () => 'valid-jwt',
    env: { NODE_ENV: 'production', AI_GATEWAY_API_KEY: 'secret-key' },
    fetchImpl: mockFetch,
  });
  assert.equal(res415.status, 415);

  // 4. Oversized body -> 413
  const bigReq = new Request('https://sentinel.example/api/ai/compliance', {
    method: 'POST',
    headers: { origin: 'https://sentinel.example', 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'A'.repeat(20000) }),
  });
  const res413 = await handleComplianceAiPost(bigReq, {
    getAccessToken: async () => 'valid-jwt',
    env: { NODE_ENV: 'production', AI_GATEWAY_API_KEY: 'secret-key' },
    fetchImpl: mockFetch,
  });
  assert.equal(res413.status, 413);

  // 5. Authenticated caller with no AI key -> 503 (never hardcoded legal claims)
  const noKeyReq = new Request('https://sentinel.example/api/ai/compliance', {
    method: 'POST',
    headers: { origin: 'https://sentinel.example', 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'Quelle est la fréquence du CSST ?' }),
  });
  const res503 = await handleComplianceAiPost(noKeyReq, {
    getAccessToken: async () => 'valid-jwt',
    env: { NODE_ENV: 'production' },
    fetchImpl: mockFetch,
  });
  assert.equal(res503.status, 503);
  assert.equal(res503.body.answer, undefined);
  assert.equal(upstreamCalls, 0);

  // 6. Authenticated caller with configured provider -> 200 with verified: false + disclaimer
  const okReq = new Request('https://sentinel.example/api/ai/compliance', {
    method: 'POST',
    headers: { origin: 'https://sentinel.example', 'content-type': 'application/json' },
    body: JSON.stringify({ question: 'Obligations ICPE ?', jurisdiction: 'CI' }),
  });
  const res200 = await handleComplianceAiPost(okReq, {
    getAccessToken: async () => 'valid-jwt',
    env: { NODE_ENV: 'production', AI_GATEWAY_API_KEY: 'secret-key' },
    fetchImpl: mockFetch,
  });
  assert.equal(res200.status, 200);
  assert.equal(res200.body.verified, false);
  assert.ok(res200.body.disclaimer);
  assert.equal(upstreamCalls, 1);
});

test('Runtime Security: offline queue isolates by tenantId + actorId, purges legacy unscoped queue, blocks disallowed paths, and restricts replay', async () => {
  const storage = makeMemoryStorage();
  const scopeA = { tenantId: 'tenant-1', actorId: 'actor-A' };
  const scopeB = { tenantId: 'tenant-1', actorId: 'actor-B' };
  const scopeOtherTenant = { tenantId: 'tenant-2', actorId: 'actor-A' };

  // Legacy unscoped data must be purged automatically
  storage.setItem(LEGACY_QUEUE_KEY, JSON.stringify([{ path: 'reports', title: 'stale' }]));

  enqueueOfflineItemCore(
    scopeA,
    { kind: 'report', path: 'reports', title: 'Fuite atelier', payload: { title: 'Fuite atelier' } },
    storage,
  );
  assert.equal(storage.getItem(LEGACY_QUEUE_KEY), null, 'Legacy unscoped queue must be purged');

  // Cross-user and cross-tenant isolation
  assert.equal(readOfflineQueueCore(scopeA, storage).length, 1);
  assert.equal(readOfflineQueueCore(scopeB, storage).length, 0, 'Different user must not see actorA queue');
  assert.equal(readOfflineQueueCore(scopeOtherTenant, storage).length, 0, 'Different tenant must not see tenant1 queue');

  // Disallowed endpoint path must throw
  assert.throws(
    () =>
      enqueueOfflineItemCore(
        scopeA,
        { kind: 'report', path: 'platform/tenants', title: 'Forbidden', payload: {} },
        storage,
      ),
    /non autorisé/i,
  );

  // Replay by actorB or read-only actorA must send 0 items
  const replayed = [];
  const resB = await replayOfflineQueueCore(scopeB, {
    storage,
    canWrite: true,
    sendItem: async (item) => replayed.push(item),
  });
  assert.equal(resB.synced, 0);
  assert.equal(replayed.length, 0);

  const resReadOnly = await replayOfflineQueueCore(scopeA, {
    storage,
    canWrite: false,
    sendItem: async (item) => replayed.push(item),
  });
  assert.equal(resReadOnly.synced, 0);
  assert.equal(replayed.length, 0);

  // Replay by authorized actorA sends and clears the queue
  const resA = await replayOfflineQueueCore(scopeA, {
    storage,
    canWrite: true,
    sendItem: async (item) => replayed.push(item),
  });
  assert.equal(resA.synced, 1);
  assert.equal(replayed.length, 1);
  assert.equal(replayed[0].actorId, 'actor-A');
  assert.equal(readOfflineQueueCore(scopeA, storage).length, 0);
});

test('Runtime Security: sw.js intercepts only /_next/static/* and /manifest.json, never HTML navigations, /api/, or /auth/', async () => {
  const swCode = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  const listeners = new Map();
  const sandbox = {
    self: {
      location: { origin: 'https://sentinel.example' },
      addEventListener: (type, fn) => listeners.set(type, fn),
      skipWaiting: () => {},
      clients: { claim: () => {} },
    },
    caches: {
      open: async () => ({ addAll: async () => {}, put: async () => {} }),
      keys: async () => [],
      match: async () => undefined,
    },
    fetch: async () => ({ ok: true, clone: () => ({}) }),
    URL,
  };
  vm.runInNewContext(swCode, sandbox);
  const onFetch = listeners.get('fetch');
  assert.equal(typeof onFetch, 'function');

  const dispatchFetch = (url, mode = 'cors', method = 'GET') => {
    let intercepted = false;
    onFetch({
      request: { url, mode, method },
      respondWith: () => {
        intercepted = true;
      },
    });
    return intercepted;
  };

  assert.equal(dispatchFetch('https://sentinel.example/', 'navigate'), false, 'Must not cache root HTML navigation');
  assert.equal(dispatchFetch('https://sentinel.example/admin', 'navigate'), false, 'Must not cache /admin HTML');
  assert.equal(dispatchFetch('https://sentinel.example/demo', 'navigate'), false, 'Must not cache /demo HTML');
  assert.equal(dispatchFetch('https://sentinel.example/api/v1/actions', 'cors'), false, 'Must not cache /api/ responses');
  assert.equal(dispatchFetch('https://sentinel.example/auth/session', 'cors'), false, 'Must not cache /auth/ responses');
  assert.equal(dispatchFetch('https://sentinel.example/_next/static/chunks/app.js', 'no-cors'), true, 'Should cache immutable static chunks');
  assert.equal(dispatchFetch('https://sentinel.example/manifest.json', 'cors'), true, 'Should cache manifest.json');
});
