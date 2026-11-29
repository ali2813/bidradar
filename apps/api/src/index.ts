import { createDb, createSamClient, createSmtpMailer, loadConfig } from '@bidradar/core';
import { buildApp } from './app.ts';

const config = loadConfig();
const { db, pool } = createDb(config.DATABASE_URL);

const sam = createSamClient({
  baseUrl: config.SAM_API_BASE_URL,
  apiKey: config.SAM_API_KEY,
  timeoutMs: config.SAM_TIMEOUT_MS,
  maxRetries: config.SAM_MAX_RETRIES,
  retryBaseMs: config.SAM_RETRY_BASE_MS,
});
const mailer = createSmtpMailer({
  host: config.SMTP_HOST,
  port: config.SMTP_PORT,
  from: config.MAIL_FROM,
});

const app = await buildApp({
  db,
  config,
  ingest: { db, sam, mailer, config, appUrl: config.APP_URL },
});

await app.listen({ port: config.API_PORT, host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app.log.info({ signal }, 'shutting down');
    void app
      .close()
      .then(() => pool.end())
      .then(() => process.exit(0));
  });
}
