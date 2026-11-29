import { randomUUID } from 'node:crypto';
import type { OpportunityDto, OpportunityList } from '../support/clients/bidradar-api.ts';
import { KNOWN } from '../support/data.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Opportunities API', () => {
  test('lists construction notices only', async ({ contractor }) => {
    const titles = (await contractor.api.allOpportunities()).map((o) => o.title);
    expect(titles).toContain(KNOWN.hvacControls.title);
    expect(titles).not.toContain(KNOWN.janitorial.title);
    expect(titles).not.toContain(KNOWN.aeDesign.title);
    for (const o of await contractor.api.allOpportunities())
      expect(o.naicsCode).toMatch(/^23\d{4}$/);
  });

  test('hides closed bids unless asked', async ({ contractor }) => {
    const open = await (await contractor.api.listOpportunities({ pageSize: 50 })).json();
    expect(open.items.map((o: { title: string }) => o.title)).not.toContain(
      KNOWN.elevatorClosed.title,
    );

    const closed = await contractor.api.byNoticeId(KNOWN.elevatorClosed.noticeId);
    expect(closed.fit.closed).toBe(true);
  });

  test('fit score is exact and explains itself', async ({ contractor }) => {
    const hvac = await contractor.api.byNoticeId(KNOWN.hvacControls.noticeId);
    expect(hvac.fit).toEqual({
      score: KNOWN.hvacControls.expectedScore,
      eligible: true,
      closed: false,
      reasons: [
        { factor: 'naics', label: 'NAICS 238220 exact match', points: 50 },
        { factor: 'location', label: 'Work location in NY', points: 25 },
        { factor: 'setAside', label: 'You qualify for the Small business set-aside', points: 25 },
      ],
    });

    expect((await contractor.api.byNoticeId(KNOWN.roofSdvosb.noticeId)).fit.score).toBe(
      KNOWN.roofSdvosb.expectedScore,
    );
    expect((await contractor.api.byNoticeId(KNOWN.electricalPortOfEntry.noticeId)).fit.score).toBe(
      KNOWN.electricalPortOfEntry.expectedScore,
    );
  });

  test('a set-aside you do not hold makes you ineligible', async ({ contractor }) => {
    const hangar = await contractor.api.byNoticeId(KNOWN.hangar8a.noticeId);
    expect(hangar.fit).toMatchObject({ score: 0, eligible: false });
    expect(hangar.fit.reasons[0]?.label).toBe('Set-aside requires 8(a)');
  });

  test('default sort is best fit first', async ({ contractor }) => {
    const { items } = (await (
      await contractor.api.listOpportunities({ pageSize: 50 })
    ).json()) as OpportunityList;
    const scores = items.map((o) => o.fit.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  test('sort by deadline puts the soonest first', async ({ contractor }) => {
    const { items } = (await (
      await contractor.api.listOpportunities({ sort: 'deadline', pageSize: 50 })
    ).json()) as OpportunityList;
    const deadlines = items
      .filter((o) => o.responseDeadline)
      .map((o) => Date.parse(o.responseDeadline!));
    expect(deadlines).toEqual([...deadlines].sort((a, b) => a - b));
  });

  const filters: {
    name: string;
    params: Record<string, string>;
    check: (o: OpportunityDto) => boolean;
  }[] = [
    { name: 'state', params: { state: 'PA' }, check: (o) => o.placeState === 'PA' },
    {
      name: 'NAICS prefix',
      params: { naics: '2382' },
      check: (o) => !!o.naicsCode?.startsWith('2382'),
    },
    { name: 'full and open', params: { setAside: 'open' }, check: (o) => o.setAsideCode === null },
    {
      name: 'set-aside code',
      params: { setAside: 'SDVOSBC' },
      check: (o) => o.setAsideCode === 'SDVOSBC',
    },
  ];
  for (const f of filters) {
    test(`filters by ${f.name}`, async ({ contractor }) => {
      const items = await contractor.api.allOpportunities(f.params);
      expect(items.length).toBeGreaterThan(0);
      for (const o of items) expect(f.check(o), `${o.title} matches ${f.name}`).toBe(true);
    });
  }

  test('"only my matches" drops bids you cannot win', async ({ contractor }) => {
    const items = await contractor.api.allOpportunities({ matchesOnly: true });
    expect(items.length).toBeGreaterThan(0);
    for (const o of items) {
      expect(o.fit.eligible).toBe(true);
      expect(o.fit.score).toBeGreaterThan(0);
    }
  });

  test('paginates', async ({ contractor }) => {
    const page1 = (await (
      await contractor.api.listOpportunities({ pageSize: 5, page: 1 })
    ).json()) as OpportunityList;
    const page2 = (await (
      await contractor.api.listOpportunities({ pageSize: 5, page: 2 })
    ).json()) as OpportunityList;
    expect(page1.items).toHaveLength(5);
    expect(page2.total).toBe(page1.total);
    const ids1 = new Set(page1.items.map((o) => o.id));
    for (const o of page2.items) expect(ids1.has(o.id)).toBe(false);
  });

  test('rejects bad query parameters', async ({ contractor }) => {
    expect((await contractor.api.listOpportunities({ pageSize: 500 })).status()).toBe(400);
    expect((await contractor.api.listOpportunities({ sort: 'random' })).status()).toBe(400);
  });

  test('detail: 404 for unknown id, 400 for a malformed one', async ({ contractor }) => {
    expect((await contractor.api.getOpportunity(randomUUID())).status()).toBe(404);
    expect((await contractor.api.getOpportunity('not-a-uuid')).status()).toBe(400);
  });

  test('save and unsave are idempotent', async ({ contractor }) => {
    const hvac = await contractor.api.byNoticeId(KNOWN.hvacControls.noticeId);

    expect((await contractor.api.save(hvac.id)).status()).toBe(204);
    expect((await contractor.api.save(hvac.id)).status()).toBe(204);
    let saved = (await (await contractor.api.saved()).json()).items;
    expect(saved.map((o: { id: string }) => o.id)).toEqual([hvac.id]);
    expect((await contractor.api.getOpportunity(hvac.id)).ok()).toBe(true);
    expect((await (await contractor.api.getOpportunity(hvac.id)).json()).saved).toBe(true);

    expect((await contractor.api.unsave(hvac.id)).status()).toBe(204);
    expect((await contractor.api.unsave(hvac.id)).status()).toBe(204);
    saved = (await (await contractor.api.saved()).json()).items;
    expect(saved).toEqual([]);
  });

  test('saved lists are private to each user', async ({ contractor, hooks, api }) => {
    const hvac = await contractor.api.byNoticeId(KNOWN.hvacControls.noticeId);
    await contractor.api.save(hvac.id);

    const other = await hooks.createUser();
    await api.login(other.email, other.password);
    expect((await (await api.saved()).json()).items).toEqual([]);
  });
});
