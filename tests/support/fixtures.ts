import { test as base, expect, request as playwrightRequest } from '@playwright/test';
import {
  AdminIngestPage,
  LoginPage,
  NavBar,
  OpportunitiesPage,
  OpportunityDetailPage,
  ProfilePage,
  RegisterPage,
} from '../pages/index.ts';
import { BidRadarApi, type ProfileInput } from './clients/bidradar-api.ts';
import { Mailpit } from './clients/mailpit.ts';
import { MockSam } from './clients/mock-sam.ts';
import { TestHooks, type CreatedUser } from './clients/test-hooks.ts';
import { buildProfile, uniqueEmail } from './data.ts';
import { API_URL } from './env.ts';

interface Pages {
  login: LoginPage;
  register: RegisterPage;
  nav: NavBar;
  opportunities: OpportunitiesPage;
  detail: OpportunityDetailPage;
  profile: ProfilePage;
  admin: AdminIngestPage;
}

export interface Fixtures {
  /** Profile for the fresh user fixtures. Override per file: test.use({ contractorProfile: {...} }) */
  contractorProfile: ProfileInput;
  hooks: TestHooks;
  mockSam: MockSam;
  mailpit: Mailpit;
  /** Unauthenticated API client. */
  api: BidRadarApi;
  /** A brand-new user with `contractorProfile`, plus an API client signed in as them. */
  contractor: { user: CreatedUser; api: BidRadarApi };
  /** A brand-new user, already signed in inside the browser `page`. */
  signedInUser: CreatedUser;
  pages: Pages;
}

export const test = base.extend<Fixtures>({
  contractorProfile: [buildProfile(), { option: true }],

  hooks: async ({ request }, use) => use(new TestHooks(request)),
  mockSam: async ({ request }, use) => use(new MockSam(request)),
  mailpit: async ({ request }, use) => use(new Mailpit(request)),
  api: async ({ request }, use) => use(new BidRadarApi(request)),

  contractor: async ({ hooks, contractorProfile }, use) => {
    const user = await hooks.createUser({
      email: uniqueEmail('contractor'),
      profile: contractorProfile,
    });
    // A separate request context = a separate cookie jar for this user.
    const ctx = await playwrightRequest.newContext({ baseURL: API_URL });
    const api = new BidRadarApi(ctx);
    expect((await api.login(user.email, user.password)).ok()).toBe(true);
    await use({ user, api });
    await ctx.dispose();
  },

  signedInUser: async ({ hooks, contractorProfile, page }, use) => {
    const user = await hooks.createUser({ email: uniqueEmail('ui'), profile: contractorProfile });
    // page.context().request shares cookies with the browser, so an API login signs the page in.
    // Cookies are scoped by host, not port, so the API's cookie also applies to the web app.
    const res = await page.context().request.post(`${API_URL}/api/auth/login`, {
      data: { email: user.email, password: user.password },
    });
    expect(res.ok()).toBe(true);
    await use(user);
  },

  pages: async ({ page }, use) =>
    use({
      login: new LoginPage(page),
      register: new RegisterPage(page),
      nav: new NavBar(page),
      opportunities: new OpportunitiesPage(page),
      detail: new OpportunityDetailPage(page),
      profile: new ProfilePage(page),
      admin: new AdminIngestPage(page),
    }),
});

export { expect };
