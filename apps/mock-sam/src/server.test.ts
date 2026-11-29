import { describe, expect, it } from 'vitest';
import { deadlineAt2pmEastern, easternOffset } from './fixtures.ts';
import { buildServer } from './server.ts';

const now = new Date('2026-11-28T15:00:00Z');
const search =
  '/opportunities/v2/search?api_key=DEMO-KEY&postedFrom=11/01/2026&postedTo=11/28/2026&limit=100';

describe('fixture dates', () => {
  it('uses the right Eastern offset across daylight saving time', () => {
    expect(easternOffset(new Date('2027-01-15T12:00:00Z'))).toBe('-05:00');
    expect(easternOffset(new Date('2027-07-15T12:00:00Z'))).toBe('-04:00');
  });

  it('builds 2 PM Eastern deadlines', () => {
    expect(deadlineAt2pmEastern(now, 10)).toBe('2026-12-08T14:00:00-05:00');
  });
});

describe('mock SAM.gov server', () => {
  it('requires an API key', async () => {
    const app = buildServer({ now: () => now });
    const res = await app.inject(search.replace('api_key=DEMO-KEY', 'api_key=WRONG'));
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('API_KEY_INVALID');
  });

  it('requires postedFrom/postedTo in MM/dd/yyyy', async () => {
    const app = buildServer({ now: () => now });
    const res = await app.inject(
      '/opportunities/v2/search?api_key=DEMO-KEY&postedFrom=2026-11-01&postedTo=11/28/2026',
    );
    expect(res.statusCode).toBe(400);
  });

  it('returns fixtures in SAM v2 shape, newest first, paginated', async () => {
    const app = buildServer({ now: () => now });
    const res = await app.inject(search.replace('limit=100', 'limit=5'));
    const body = res.json();
    expect(body.totalRecords).toBe(22);
    expect(body.opportunitiesData).toHaveLength(5);
    const dates = body.opportunitiesData.map((o: { postedDate: string }) => o.postedDate);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('enforces the daily quota with a 429', async () => {
    const app = buildServer({ now: () => now, dailyLimit: 2 });
    expect((await app.inject(search)).statusCode).toBe(200);
    expect((await app.inject(search)).statusCode).toBe(200);
    const third = await app.inject(search);
    expect(third.statusCode).toBe(429);
    expect(third.json().error.code).toBe('OVER_RATE_LIMIT');
  });

  it('injects faults for the next N requests only', async () => {
    const app = buildServer({ now: () => now });
    await app.inject({
      method: 'POST',
      url: '/__admin/faults',
      payload: { mode: 'http500', count: 2 },
    });
    expect((await app.inject(search)).statusCode).toBe(500);
    expect((await app.inject(search)).statusCode).toBe(500);
    expect((await app.inject(search)).statusCode).toBe(200);
  });

  it('lets tests add and amend notices', async () => {
    const app = buildServer({ now: () => now });
    const created = await app.inject({
      method: 'POST',
      url: '/__admin/opportunities',
      payload: { noticeId: 'test1', title: 'Injected', state: 'MT', deadlineInDays: 3 },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json()).toMatchObject({
      noticeId: 'test1',
      placeOfPerformance: { state: { code: 'MT', name: 'MT' } },
      responseDeadLine: '2026-12-01T14:00:00-05:00',
    });

    const patched = await app.inject({
      method: 'PATCH',
      url: '/__admin/opportunities/test1',
      payload: { title: 'Amended' },
    });
    expect(patched.json().title).toBe('Amended');
  });
});
