import { request as playwrightRequest } from '@playwright/test';
import { BidRadarApi } from '../support/clients/bidradar-api.ts';
import { KNOWN } from '../support/data.ts';
import { CONTRACTOR_STATE } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

const DAY = 86_400_000;
const HOUR = 3_600_000;

const fmt = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso));

/**
 * Deadlines are where bid tools hurt people: a contractor in California reading
 * "2:00 PM" without a time zone misses the bid. We pin the browser to Pacific
 * time and control the clock so countdowns are deterministic.
 */
test.describe('Deadlines and time zones', () => {
  test.use({ storageState: CONTRACTOR_STATE, timezoneId: 'America/Los_Angeles' });

  let deadline: string;
  let opportunityId: string;

  test.beforeAll(async () => {
    const ctx = await playwrightRequest.newContext({ storageState: CONTRACTOR_STATE });
    const hvac = await new BidRadarApi(ctx).byNoticeId(KNOWN.hvacControls.noticeId);
    deadline = hvac.responseDeadline!;
    opportunityId = hvac.id;
    await ctx.dispose();
  });

  test('shows the deadline in Eastern time and in the viewer’s time zone', async ({ pages }) => {
    await pages.detail.goto(opportunityId);
    await expect(pages.detail.deadlineEastern).toHaveText(fmt(deadline, 'America/New_York'));
    await expect(pages.detail.deadlineLocal).toHaveText(
      `Your time: ${fmt(deadline, 'America/Los_Angeles')}`,
    );
    await expect(pages.detail.deadlineEastern).toContainText(/2:00 PM E[SD]T/);
    await expect(pages.detail.deadlineLocal).toContainText(/11:00 AM P[SD]T/);
  });

  for (const { before, expected } of [
    { before: 3 * DAY + 2 * HOUR, expected: 'Closes in 3 days' },
    { before: 1 * DAY + 1 * HOUR, expected: 'Closes in 1 day' },
    { before: 5 * HOUR, expected: 'Closes in 5 hours' },
    { before: 20 * 60_000, expected: 'Closes in under an hour' },
    { before: -60_000, expected: 'Closed' },
  ]) {
    test(`countdown reads "${expected}"`, async ({ page, pages }) => {
      await page.clock.setFixedTime(new Date(Date.parse(deadline) - before));
      await pages.detail.goto(opportunityId);
      await expect(pages.detail.countdown).toHaveText(expected);
    });
  }

  test('countdown ticks over while the page is open', async ({ page, pages }) => {
    await page.clock.install({ time: new Date(Date.parse(deadline) - 2 * HOUR - 30_000) });
    await pages.detail.goto(opportunityId);
    await expect(pages.detail.countdown).toHaveText('Closes in 2 hours');

    await page.clock.fastForward('02:00'); // two minutes later: under 2 hours left
    await expect(pages.detail.countdown).toHaveText('Closes in 1 hour');
  });
});
