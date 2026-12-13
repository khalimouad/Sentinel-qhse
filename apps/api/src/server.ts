import { createApplication } from './main.js';

async function main() {
  const { app, config } = await createApplication();
  app.enableShutdownHooks();
  await app.listen(config.port, config.host);
}

main().catch(() => {
  console.error('API startup failed. Verify database access, runtime role and authentication configuration.');
  process.exit(1);
});
