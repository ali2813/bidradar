import { mkdirSync } from 'node:fs';
import { expect, test } from '../support/fixtures.ts';
import { PERSONAS } from '../support/data.ts';
import { ADMIN_STATE, API_URL, AUTH_DIR, CONTRACTOR_STATE } from '../support/env.ts';

/**
 * Runs once before the api/ui projects:
 *  1. reset the database and the mock SAM.gov
 *  2. ingest the fixture notices
 *  3. create shared personas and save their signed-in browser state
 */
test.describe.configure({ mode: 'serial' });

test('reset data and ingest fixtures', async ({ hooks, mockSam }) => {
  await mockSam.reset();
  await hooks.reset();
  const run = await hooks.ingest();
  expect(run.status).toBe('success');
  expect(run.created).toBeGreaterThan(0);
});

test('create personas and save signed-in state', async ({ hooks, browser, request }) => {
  mkdirSync(AUTH_DIR, { recursive: true });
  await hooks.createUser({ ...PERSONAS.contractor, role: 'user' });
  await hooks.createUser({ ...PERSONAS.admin, role: 'admin' });

  // Contractor: sign in through the real UI once, then reuse the cookie everywhere.
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByLabel('Email').fill(PERSONAS.contractor.email);
  await page.getByLabel('Password').fill(PERSONAS.contractor.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Opportunities' })).toBeVisible();
  await context.storageState({ path: CONTRACTOR_STATE });
  await context.close();

  // Admin: signing in over the API is faster and just as valid for saving state.
  const res = await request.post(`${API_URL}/api/auth/login`, {
    data: { email: PERSONAS.admin.email, password: PERSONAS.admin.password },
  });
  expect(res.ok()).toBe(true);
  await request.storageState({ path: ADMIN_STATE });
});
