import { buildServer } from './server.ts';

const port = Number(process.env.MOCK_SAM_PORT ?? 4010);
const limitEnv = process.env.MOCK_SAM_DAILY_LIMIT;

const app = buildServer({
  apiKeys: (process.env.MOCK_SAM_API_KEYS ?? 'DEMO-KEY').split(',').map((k) => k.trim()),
  dailyLimit: limitEnv === undefined ? 1000 : limitEnv === 'none' ? null : Number(limitEnv),
  publicUrl: process.env.MOCK_SAM_PUBLIC_URL ?? `http://localhost:${port}`,
  logger: true,
});

await app.listen({ port, host: '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}
