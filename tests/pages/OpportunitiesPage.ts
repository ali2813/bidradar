import type { Locator, Page } from '@playwright/test';

export class OpportunitiesPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly search: Locator;
  readonly state: Locator;
  readonly naics: Locator;
  readonly setAside: Locator;
  readonly sort: Locator;
  readonly onlyMatches: Locator;
  readonly includeClosed: Locator;
  readonly resultCount: Locator;
  readonly cards: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Opportunities', level: 1 });
    const filters = page.getByRole('search', { name: 'Filter opportunities' });
    this.search = filters.getByLabel('Search');
    this.state = filters.getByLabel('State');
    this.naics = filters.getByLabel('Trade (NAICS)');
    this.setAside = filters.getByLabel('Set-aside');
    this.sort = filters.getByLabel('Sort by');
    this.onlyMatches = filters.getByLabel('Only my matches');
    this.includeClosed = filters.getByLabel('Include closed');
    this.resultCount = page.locator('.result-count');
    this.cards = page.getByRole('article');
  }

  async goto(query = '') {
    await this.page.goto(`/opportunities${query ? `?${query}` : ''}`);
    await this.resultCount.waitFor();
  }

  /** One result card, found by its title. */
  card(title: string) {
    return new OpportunityCard(
      this.cards.filter({ has: this.page.getByRole('heading', { name: title }) }),
    );
  }
}

export class OpportunityCard {
  readonly root: Locator;
  readonly titleLink: Locator;
  readonly score: Locator;
  readonly countdown: Locator;
  readonly saveButton: Locator;

  constructor(root: Locator) {
    this.root = root;
    this.titleLink = root.getByRole('heading').getByRole('link');
    this.score = root.locator('.badge');
    this.countdown = root.getByTestId('countdown');
    this.saveButton = root.getByRole('button', { name: /^(Save|Saved)$/ });
  }
}
