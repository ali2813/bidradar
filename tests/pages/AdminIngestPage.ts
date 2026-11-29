import type { Locator, Page } from '@playwright/test';

export class AdminIngestPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly runNow: Locator;
  readonly rows: Locator;
  readonly adminsOnly: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Feed health' });
    this.runNow = page.getByRole('button', { name: /Run ingest now|Running…/ });
    this.rows = page.getByRole('table', { name: 'Ingest runs' }).getByRole('row');
    this.adminsOnly = page.getByRole('alert').filter({ hasText: 'Admins only' });
  }

  async goto() {
    await this.page.goto('/admin/ingest');
  }
}
