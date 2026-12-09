export const LEGACY_QUEUE_KEY = 'sentinelle-offline-queue-v1';
export const QUEUE_KEY_PREFIX = 'sentinelle-offline-queue-v2';
export const QUEUE_EVENT = 'sentinelle:offline-queue-updated';
export const ALLOWED_PATHS = new Set(['reports', 'actions']);

export function queueStorageKey(scope) {
  return `${QUEUE_KEY_PREFIX}:${scope.tenantId}:${scope.actorId}`;
}

export function purgeLegacyUnscopedQueue(storage) {
  if (!storage) return;
  try {
    storage.removeItem(LEGACY_QUEUE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function readOfflineQueueCore(scope, storage) {
  if (!storage || !scope?.tenantId || !scope?.actorId) return [];
  purgeLegacyUnscopedQueue(storage);
  try {
    const raw = JSON.parse(storage.getItem(queueStorageKey(scope)) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (item) =>
        Boolean(item) &&
        item.tenantId === scope.tenantId &&
        item.actorId === scope.actorId &&
        ALLOWED_PATHS.has(item.path),
    );
  } catch {
    return [];
  }
}

export function writeOfflineQueueCore(scope, items, storage, onDispatch) {
  if (!storage || !scope?.tenantId || !scope?.actorId) return;
  const scoped = items.filter(
    (item) =>
      item.tenantId === scope.tenantId &&
      item.actorId === scope.actorId &&
      ALLOWED_PATHS.has(item.path),
  );
  try {
    if (scoped.length === 0) {
      storage.removeItem(queueStorageKey(scope));
    } else {
      storage.setItem(queueStorageKey(scope), JSON.stringify(scoped));
    }
    onDispatch?.(scoped.length);
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueOfflineItemCore(scope, item, storage, onDispatch) {
  if (!scope?.tenantId || !scope?.actorId) {
    throw new Error('Contexte utilisateur requis pour la file hors ligne.');
  }
  if (!ALLOWED_PATHS.has(item.path)) {
    throw new Error('Chemin hors ligne non autorisé.');
  }
  const entry = {
    ...item,
    id: crypto.randomUUID(),
    tenantId: scope.tenantId,
    actorId: scope.actorId,
    createdAt: new Date().toISOString(),
  };
  const next = [entry, ...readOfflineQueueCore(scope, storage)];
  writeOfflineQueueCore(scope, next, storage, onDispatch);
  return entry;
}

export async function replayOfflineQueueCore(scope, { storage, canWrite, sendItem, onDispatch }) {
  if (!canWrite) return { synced: 0, remaining: readOfflineQueueCore(scope, storage) };
  const items = readOfflineQueueCore(scope, storage);
  const remaining = [];
  let synced = 0;

  for (const item of items) {
    if (item.tenantId !== scope.tenantId || item.actorId !== scope.actorId || !ALLOWED_PATHS.has(item.path)) {
      continue;
    }
    try {
      await sendItem(item);
      synced++;
    } catch {
      remaining.push(item);
    }
  }

  writeOfflineQueueCore(scope, remaining, storage, onDispatch);
  return { synced, remaining };
}
