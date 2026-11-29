import { z } from 'zod';

/**
 * One typed config for every service. Each value can be overridden with an
 * environment variable; the defaults match `docker compose` / local dev.
 * Parsing fails fast at startup if a value is malformed.
 */
const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().default('postgres://bidradar:bidradar@localhost:5432/bidradar'),

  // SAM.gov (real: https://api.sam.gov, local: the mock-sam service)
  SAM_API_BASE_URL: z.string().url().default('http://localhost:4010'),
  SAM_API_KEY: z.string().min(1).default('DEMO-KEY'),
  SAM_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  SAM_RETRY_BASE_MS: z.coerce.number().int().nonnegative().default(500),
  SAM_MAX_RETRIES: z.coerce.number().int().nonnegative().default(3),

  // Ingest
  INGEST_INTERVAL_MINUTES: z.coerce.number().positive().default(60),
  INGEST_LOOKBACK_DAYS: z.coerce.number().int().positive().default(14),
  INGEST_PAGE_SIZE: z.coerce.number().int().positive().max(1000).default(100),
  INGEST_MAX_PAGES: z.coerce.number().int().positive().default(10),

  // Email (Mailpit locally)
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  MAIL_FROM: z.string().default('BidRadar <alerts@bidradar.local>'),

  // API
  API_PORT: z.coerce.number().int().positive().default(3000),
  APP_URL: z.string().url().default('http://localhost:5173'),
  SESSION_TTL_HOURS: z.coerce
    .number()
    .positive()
    .default(24 * 7),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** Enables /api/test/* endpoints used by the test suite. Never on in production. */
  TEST_HOOKS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid configuration:\n${issues}`);
  }
  const config = parsed.data;
  if (config.NODE_ENV === 'production' && config.TEST_HOOKS) {
    throw new Error('TEST_HOOKS must not be enabled when NODE_ENV=production');
  }
  return config;
}
