declare module '../lib/compliance-ai-handler.mjs' {
  export function handleComplianceAiPost(
    request: Request,
    deps: {
      getAccessToken: () => Promise<string | null>;
      env?: Record<string, string | undefined>;
      fetchImpl?: typeof fetch;
      requestOrigin?: string;
    },
  ): Promise<{ status: number; body: Record<string, unknown> }>;
}

declare module './offline-queue-core.mjs' {
  export const LEGACY_QUEUE_KEY: string;
  export const QUEUE_KEY_PREFIX: string;
  export const QUEUE_EVENT: string;
  export const ALLOWED_PATHS: Set<string>;
  export function queueStorageKey(scope: { tenantId: string; actorId: string }): string;
  export function purgeLegacyUnscopedQueue(storage?: Storage): void;
  export function readOfflineQueueCore(scope: { tenantId: string; actorId: string }, storage?: Storage): unknown[];
  export function writeOfflineQueueCore(
    scope: { tenantId: string; actorId: string },
    items: unknown[],
    storage?: Storage,
    onDispatch?: (count: number) => void,
  ): void;
  export function enqueueOfflineItemCore(
    scope: { tenantId: string; actorId: string },
    item: Record<string, unknown>,
    storage?: Storage,
    onDispatch?: (count: number) => void,
  ): unknown;
  export function replayOfflineQueueCore(
    scope: { tenantId: string; actorId: string },
    options: {
      storage?: Storage;
      canWrite: boolean;
      sendItem: (item: unknown) => Promise<unknown>;
      onDispatch?: (count: number) => void;
    },
  ): Promise<{ synced: number; remaining: unknown[] }>;
}
