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
  } catch {
    console.error('API startup failed. Verify database access, runtime role and authentication configuration.');
    response.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify({ message: 'Le service est temporairement indisponible.' }));
  }
}
