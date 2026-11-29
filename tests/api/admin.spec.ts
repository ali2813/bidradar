import { request as playwrightRequest } from '@playwright/test';
import { BidRadarApi } from '../support/clients/bidradar-api.ts';
import { ADMIN_STATE } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Admin API', () => {
  test('anonymous users get 401, contractors get 403', async ({ api, contractor }) => {
    expect((await api.ingestRuns()).status()).toBe(401);
    const res = await contractor.api.ingestRuns();
    expect(res.status()).toBe(403);
    expect((await res.json()).error).toBe('forbidden');
  });

  test('admins can read the ingest run log', async () => {
    // Reuses the signed-in admin state saved by the setup project.
    const ctx = await playwrightRequest.newContext({ storageState: ADMIN_STATE });
    const res = await new BidRadarApi(ctx).ingestRuns();
    await expect(res).toBeOK();
    const { items } = await res.json();
    expect(items.length).toBeGreaterThan(0);
    expect(
      items.some(
        (r: { status: string; created: number }) => r.status === 'success' && r.created > 0,
      ),
    ).toBe(true);
    await ctx.dispose();
  });
});
