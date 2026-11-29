import {
  consoleLogger as log,
  createDb,
  createSamClient,
  createSmtpMailer,
  loadConfig,
  runIngestCycle,
} from '@bidradar/core';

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

let running = false;
async function tick() {
  if (running) {
    log.warn({}, 'previous ingest still running; skipping this tick');
    return;
  }
  running = true;
  try {
    await runIngestCycle({ db, sam, mailer, config, appUrl: config.APP_URL, log });
  } catch (err) {
    log.error({ err: err instanceof Error ? err.message : String(err) }, 'ingest cycle crashed');
  } finally {
    running = false;
  }
}

const intervalMs = config.INGEST_INTERVAL_MINUTES * 60_000;
log.info(
  { intervalMinutes: config.INGEST_INTERVAL_MINUTES, sam: config.SAM_API_BASE_URL },
  'worker started',
);

if (process.env.INGEST_ON_START !== 'false') await tick();
const timer = setInterval(() => void tick(), intervalMs);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    log.info({ signal }, 'worker shutting down');
    clearInterval(timer);
    void pool.end().then(() => process.exit(0));
  });
}
