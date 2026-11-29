import type { Locator, Page } from '@playwright/test';

export class OpportunityDetailPage {
  readonly page: Page;
  readonly title: Locator;
  readonly score: Locator;
  readonly deadlineEastern: Locator;
  readonly deadlineLocal: Locator;
  readonly countdown: Locator;
  readonly reasons: Locator;
  readonly saveButton: Locator;
  readonly samLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
    this.score = page.locator('.detail-head .badge');
    this.deadlineEastern = page.getByTestId('deadline-et');
    this.deadlineLocal = page.getByTestId('deadline-local');
    this.countdown = page.getByTestId('countdown');
    this.reasons = page.getByRole('region', { name: 'Why this score' }).getByRole('listitem');
    this.saveButton = page.getByRole('button', { name: 'Save', exact: true });
    this.samLink = page.getByRole('link', { name: 'View on SAM.gov' });
  }

  async goto(id: string) {
    await this.page.goto(`/opportunities/${id}`);
    await this.title.waitFor();
  }
}
