import { request as playwrightRequest } from '@playwright/test';
import { BidRadarApi } from '../support/clients/bidradar-api.ts';
import { KNOWN, uniqueNoticeId } from '../support/data.ts';
import { ADMIN_STATE } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

/**
 * What happens when SAM.gov misbehaves. These tests break the shared mock on
 * purpose, so they run serially in their own project after api + ui finish.
 */
test.describe.configure({ mode: 'serial' });

test.describe('Ingest resilience', () => {
  test.beforeEach(async ({ mockSam }) => {
    await mockSam.clearFaults();
    await mockSam.setDailyQuota(null);
  });

  test.afterAll(async ({ mockSam }) => {
    await mockSam.reset();
  });

  test('re-running an ingest is idempotent', async ({ hooks, contractor }) => {
    const before = (await contractor.api.allOpportunities()).length;
    const run = await hooks.ingest();
    expect(run.status).toBe('success');
    expect(run.created).toBe(0);
    expect(run.updated).toBeGreaterThan(0);
    expect(await contractor.api.allOpportunities()).toHaveLength(before);
  });

  test('ingests every page, not just the first', async ({ hooks, mockSam, contractor }) => {
    // The API ingests 100 notices per request. 150 extra notices force a second page.
    // SAM.gov's `offset` is a page index; treating it as a record index once meant
    // page 2 came back empty and everything after the first page was silently missed.
    const tag = `Paging check ${Date.now()}`;
    await mockSam.addNotices(
      Array.from({ length: 150 }, (_, i) => ({
        noticeId: uniqueNoticeId(),
        title: `${tag} #${i + 1}`,
        naicsCode: '237990',
        state: 'AK',
      })),
    );
    const startCount = (await mockSam.requests()).length;

    const run = await hooks.ingest();
    expect(run.status).toBe('success');
    expect(run.created).toBe(150);
    const pages = (await mockSam.requests()).slice(startCount).map((r) => r.query.offset);
    expect(pages).toEqual(['0', '1']);

    const res = await contractor.api.listOpportunities({ q: tag, pageSize: 1 });
    expect((await res.json()).total).toBe(150);
  });

  test('an amended notice updates the existing record', async ({ hooks, mockSam, contractor }) => {
    const before = await contractor.api.byNoticeId(KNOWN.hvacControls.noticeId);
    await mockSam.updateNotice(KNOWN.hvacControls.noticeId, {
      deadlineInDays: 45,
      title: `${KNOWN.hvacControls.title} (Amended)`,
    });

    await hooks.ingest();
    const after = await contractor.api.byNoticeId(KNOWN.hvacControls.noticeId);
    expect(after.id, 'same row, not a duplicate').toBe(before.id);
    expect(after.title).toBe(`${KNOWN.hvacControls.title} (Amended)`);
    expect(Date.parse(after.responseDeadline!)).toBeGreaterThan(
      Date.parse(before.responseDeadline!),
    );
  });

  test('a 429 from SAM.gov stops the run but keeps the app working', async ({
    hooks,
    mockSam,
    contractor,
  }) => {
    await mockSam.addNotice({ noticeId: uniqueNoticeId(), title: 'Arrives during the outage' });
    await mockSam.setDailyQuota(0);

    const run = await hooks.ingest();
    expect(run.status).toBe('rate_limited');
    expect(run.error).toContain('quota');

    // Users still see everything ingested before the quota ran out.
    const titles = (await contractor.api.allOpportunities()).map((o) => o.title);
    expect(titles.length).toBeGreaterThan(0);
    expect(titles).not.toContain('Arrives during the outage');

    // And the admin feed-health log records it.
    const admin = await playwrightRequest.newContext({ storageState: ADMIN_STATE });
    const { items } = await (await new BidRadarApi(admin).ingestRuns()).json();
    expect(items[0]).toMatchObject({ id: run.runId, status: 'rate_limited' });
    await admin.dispose();

    // Quota resets → the next run picks up what was missed.
    await mockSam.setDailyQuota(null);
    const recovery = await hooks.ingest();
    expect(recovery.status).toBe('success');
    expect(recovery.created).toBe(1);
  });

  test('transient 500s are retried with backoff', async ({ hooks, mockSam }) => {
    await mockSam.injectFault('http500', 2);
    const startCount = (await mockSam.requests()).length;

    const run = await hooks.ingest();
    expect(run.status).toBe('success');
    const calls = (await mockSam.requests()).slice(startCount);
    expect(calls.map((c) => c.status).slice(0, 3)).toEqual([500, 500, 200]);
  });

  test('a slow response times out and is retried', async ({ hooks, mockSam }) => {
    // The API under test runs with SAM_TIMEOUT_MS=3000; this response takes 4s.
    await mockSam.injectFault('timeout', 1, 4_000);
    const run = await hooks.ingest();
    expect(run.status).toBe('success');
  });

  test('a response that breaks the contract fails loudly, not silently', async ({
    hooks,
    mockSam,
    contractor,
  }) => {
    const before = (await contractor.api.allOpportunities()).length;
    await mockSam.injectFault('malformed', 1);

    const run = await hooks.ingest();
    expect(run.status).toBe('failed');
    expect(run.error).toMatch(/did not match the expected shape at totalRecords/);
    expect(await contractor.api.allOpportunities(), 'no partial garbage saved').toHaveLength(
      before,
    );
  });

  test('a non-JSON response (e.g. a maintenance page) fails the run', async ({
    hooks,
    mockSam,
  }) => {
    await mockSam.injectFault('not-json', 1);
    const run = await hooks.ingest();
    expect(run.status).toBe('failed');
    expect(run.error).toBe('SAM.gov response was not valid JSON');
  });
});
