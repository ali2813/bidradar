import { buildProfile, uniqueEmail, uniqueNoticeId } from '../support/data.ts';
import { expect, test } from '../support/fixtures.ts';

/**
 * End-to-end alert flow: a new notice appears in "SAM.gov" → ingest → the matching
 * contractor gets one email digest. Needs Mailpit (part of docker compose).
 *
 * Tests run in parallel and share one database, so each test isolates itself:
 * its own trade + a state no fixture uses, and a threshold that only an exact
 * trade + state match can reach. (An earlier version shared the trade and a user
 * got a second email for the other test's notice — state alone is only 25 points.)
 */
test.describe('Alert emails', () => {
  test.beforeEach(async ({ mailpit }) => {
    test.skip(
      !(await mailpit.isAvailable()),
      'Mailpit is not running (start the docker compose stack)',
    );
  });

  test('a new matching bid is emailed once', async ({ hooks, mockSam, mailpit }) => {
    const user = await hooks.createUser({
      email: uniqueEmail('alert'),
      profile: buildProfile({
        naicsCodes: ['238160'],
        states: ['MT'],
        certifications: [],
        alertsEnabled: true,
        alertMinScore: 80,
      }),
    });
    const notice = await mockSam.addNotice({
      noticeId: uniqueNoticeId(),
      title: `Roof Replacement, Ranger Station ${Date.now()}`,
      naicsCode: '238160',
      state: 'MT',
      city: 'Glacier',
      deadlineInDays: 20,
    });

    const run = await hooks.ingest();
    expect(run.newOpportunityIds.length + run.updated).toBeGreaterThan(0);

    await expect
      .poll(async () => (await mailpit.messagesTo(user.email)).length, {
        message: 'alert email arrives',
      })
      .toBe(1);
    const [summary] = await mailpit.messagesTo(user.email);
    expect(summary!.Subject).toBe('BidRadar: 1 new bid matches your profile');
    const message = await mailpit.message(summary!.ID);
    expect(message.Text).toContain(notice.title);
    expect(message.Text).toMatch(/\[85\]/); // 50 NAICS + 25 MT + 10 full and open
    expect(message.HTML).toContain('/opportunities/');

    // Re-running the ingest must not email the same bid again.
    await hooks.ingest();
    await new Promise((r) => setTimeout(r, 1_000));
    expect(await mailpit.messagesTo(user.email)).toHaveLength(1);
  });

  test('no email when alerts are off or the score is below the threshold', async ({
    hooks,
    mockSam,
    mailpit,
  }) => {
    // Painting in Wyoming: can't reach the roofer-in-Montana user's threshold above.
    const profile = buildProfile({ naicsCodes: ['238320'], states: ['WY'], certifications: [] });
    const off = await hooks.createUser({
      email: uniqueEmail('alerts-off'),
      profile: { ...profile, alertsEnabled: false },
    });
    const picky = await hooks.createUser({
      email: uniqueEmail('picky'),
      profile: { ...profile, alertsEnabled: true, alertMinScore: 95 },
    });
    await mockSam.addNotice({
      noticeId: uniqueNoticeId(),
      title: `Exterior Painting ${Date.now()}`,
      naicsCode: '238320',
      state: 'WY',
    });

    await hooks.ingest();
    await new Promise((r) => setTimeout(r, 1_500));
    expect(await mailpit.messagesTo(off.email)).toHaveLength(0);
    expect(await mailpit.messagesTo(picky.email)).toHaveLength(0);
  });
});
