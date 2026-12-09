'use client';

import {
  QUEUE_EVENT,
  enqueueOfflineItemCore,
  readOfflineQueueCore,
  replayOfflineQueueCore,
  writeOfflineQueueCore,
} from './offline-queue-core.mjs';

export type OfflineQueueScope = {
  tenantId: string;
  actorId: string;
};

export type OfflineQueueItem = {
  id: string;
  kind: 'report' | 'action';
  path: 'reports' | 'actions';
  tenantId: string;
  actorId: string;
  title: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

function browserStorage(): Storage | undefined {
  return typeof window !== 'undefined' ? window.localStorage : undefined;
}

function dispatchCount(count: number) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(QUEUE_EVENT, { detail: count }));
  }
}

export function readOfflineQueue(scope: OfflineQueueScope): OfflineQueueItem[] {
  return readOfflineQueueCore(scope, browserStorage()) as OfflineQueueItem[];
}

export function writeOfflineQueue(scope: OfflineQueueScope, items: OfflineQueueItem[]) {
  writeOfflineQueueCore(scope, items, browserStorage(), dispatchCount);
}

export function enqueueOfflineItem(
  scope: OfflineQueueScope,
  item: Omit<OfflineQueueItem, 'id' | 'createdAt' | 'tenantId' | 'actorId'>,
): OfflineQueueItem {
  return enqueueOfflineItemCore(scope, item, browserStorage(), dispatchCount) as OfflineQueueItem;
}

export function replayOfflineQueue(
  scope: OfflineQueueScope,
  options: { canWrite: boolean; sendItem: (item: OfflineQueueItem) => Promise<unknown> },
) {
  return replayOfflineQueueCore(scope, {
    storage: browserStorage(),
    canWrite: options.canWrite,
    sendItem: options.sendItem,
    onDispatch: dispatchCount,
  });
}

export function clearOfflineQueue(scope: OfflineQueueScope) {
  writeOfflineQueue(scope, []);
}

export function subscribeOfflineQueue(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(QUEUE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(QUEUE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
