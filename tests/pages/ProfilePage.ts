import type { Locator, Page } from '@playwright/test';

export class ProfilePage {
  readonly page: Page;
  readonly heading: Locator;
  readonly welcome: Locator;
  readonly companyName: Locator;
  readonly trades: Locator;
  readonly states: Locator;
  readonly certifications: Locator;
  readonly alertsEnabled: Locator;
  readonly alertMinScore: Locator;
  readonly save: Locator;
  readonly saved: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Company profile' });
    this.welcome = page.getByText(/Welcome!/);
    this.companyName = page.getByLabel('Company name');
    this.trades = page.getByRole('group', { name: 'Trades (NAICS)' });
    this.states = page.getByLabel('States you work in');
    this.certifications = page.getByRole('group', { name: 'Certifications' });
    this.alertsEnabled = page.getByLabel('Email me new matching bids');
    this.alertMinScore = page.getByLabel('Minimum fit score for alerts');
    this.save = page.getByRole('button', { name: 'Save profile' });
    this.saved = page.getByRole('status').filter({ hasText: 'Profile saved' });
  }

  async goto() {
    await this.page.goto('/profile');
    await this.companyName.waitFor();
  }

  trade(code: string) {
    return this.trades.getByRole('checkbox', { name: new RegExp(`^${code} ·`) });
  }

  certification(label: string | RegExp) {
    return this.certifications.getByRole('checkbox', { name: label });
  }
}
