import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApplication } from './main.js';

type Handler = (request: IncomingMessage, response: ServerResponse) => void;
let initialization: Promise<Handler> | undefined;

async function initialize(): Promise<Handler> {
  const { app } = await createApplication();
  try {
    await app.init();
  } catch (error) {
    await app.close().catch(() => undefined);
    throw error;
  }
  return app.getHttpAdapter().getInstance() as Handler;
}

export default async function handler(request: IncomingMessage, response: ServerResponse) {
  // Share initialization across concurrent requests in a warm instance. A failed
  // start must be retried on the next request, for example after a transient DB failure.
  initialization ??= initialize().catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  try {
    const app = await initialization;
    app(request, response);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    const message = error instanceof Error ? error.message : '';
    const reason =
      typeof code === 'string' && /^[A-Z0-9_]{2,48}$/.test(code) ? code :
      message.startsWith('The API requires the restricted') ? 'RUNTIME_ROLE_CHECK' :
      message.startsWith('Report-history migrations') ? 'REQUIRED_SCHEMA_CHECK' :
      message.includes('timeout') ? 'CONNECTION_TIMEOUT' : 'UNKNOWN';
    console.error('API startup failed', { reason });
    response.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify({ message: 'Le service est temporairement indisponible.' }));
  }
}
