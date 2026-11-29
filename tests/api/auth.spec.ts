import { request as playwrightRequest } from '@playwright/test';
import { BidRadarApi } from '../support/clients/bidradar-api.ts';
import { PASSWORD, uniqueEmail } from '../support/data.ts';
import { API_URL } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Auth API', () => {
  test('registering signs you in and creates an empty profile', async () => {
    const ctx = await playwrightRequest.newContext();
    const api = new BidRadarApi(ctx);
    const email = uniqueEmail('register');

    const res = await api.register(email.toUpperCase(), PASSWORD);
    expect(res.status()).toBe(201);
    expect((await res.json()).user.email).toBe(email); // normalized to lower case

    const cookie = (await ctx.storageState()).cookies.find((c) => c.name === 'br_session');
    expect(cookie, 'session cookie is set').toBeTruthy();
    expect(cookie?.httpOnly, 'session cookie is not readable by JavaScript').toBe(true);

    await expect(await api.me()).toBeOK();
    const profile = await (await api.getProfile()).json();
    expect(profile).toMatchObject({
      naicsCodes: [],
      states: [],
      certifications: [],
      alertsEnabled: true,
    });
    await ctx.dispose();
  });

  test('cannot register the same email twice', async ({ api }) => {
    const email = uniqueEmail('dupe');
    await expect(await api.register(email, PASSWORD)).toBeOK();
    const second = await api.register(email, PASSWORD);
    expect(second.status()).toBe(409);
    expect((await second.json()).error).toBe('email_taken');
  });

  for (const [name, body, message] of [
    ['invalid email', { email: 'not-an-email', password: PASSWORD }, 'Enter a valid email address'],
    [
      'short password',
      { email: 'short@test.bidradar.local', password: 'short' },
      'Password must be at least 8 characters',
    ],
    ['missing fields', {}, undefined],
  ] as const) {
    test(`rejects registration with ${name}`, async ({ request }) => {
      const res = await request.post(`${API_URL}/api/auth/register`, { data: body });
      expect(res.status()).toBe(400);
      const json = await res.json();
      expect(json.error).toBe('validation_error');
      if (message) expect(json.message).toBe(message);
    });
  }

  test('wrong password and unknown email get the same answer', async ({ api, hooks }) => {
    const user = await hooks.createUser({ email: uniqueEmail('login') });
    const wrongPassword = await api.login(user.email, 'definitely-wrong');
    const unknownEmail = await api.login(uniqueEmail('nobody'), 'definitely-wrong');

    expect(wrongPassword.status()).toBe(401);
    expect(unknownEmail.status()).toBe(401);
    // Same body for both, so the endpoint can't be used to discover which emails have accounts.
    expect(await wrongPassword.json()).toEqual(await unknownEmail.json());
  });

  test('logging out kills the session server-side', async ({ contractor }) => {
    await expect(await contractor.api.me()).toBeOK();
    const stolen = await contractor.api.request.storageState(); // a copy of the cookie

    expect((await contractor.api.logout()).status()).toBe(204);
    expect((await contractor.api.me()).status()).toBe(401);

    // Even the old cookie is useless now: the session row is gone.
    const replay = await playwrightRequest.newContext({ storageState: stolen });
    expect((await new BidRadarApi(replay).me()).status()).toBe(401);
    await replay.dispose();
  });

  test('protected endpoints need a session', async ({ api }) => {
    for (const res of [await api.getProfile(), await api.listOpportunities(), await api.saved()]) {
      expect(res.status()).toBe(401);
      expect((await res.json()).error).toBe('unauthorized');
    }
  });
});
