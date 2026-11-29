import { API_URL } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

test('API is up and can reach the database', async ({ api }) => {
  const res = await api.health();
  await expect(res).toBeOK();
  expect(await res.json()).toEqual({ ok: true, db: 'up' });
});

test('unknown routes return a JSON 404', async ({ request }) => {
  const res = await request.get(`${API_URL}/api/does-not-exist`);
  expect(res.status()).toBe(404);
  expect(await res.json()).toMatchObject({ error: 'not_found' });
});

test('reference data for forms is public', async ({ request }) => {
  const res = await request.get(`${API_URL}/api/meta`);
  await expect(res).toBeOK();
  const meta = await res.json();
  expect(meta.naics.every((n: { code: string }) => n.code.startsWith('23'))).toBe(true);
  expect(meta.states).toContainEqual({ code: 'NY', name: 'New York' });
  expect(meta.certifications.map((c: { code: string }) => c.code)).toContain('SDVOSB');
});
