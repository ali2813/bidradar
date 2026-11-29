import type { Locator, Page } from '@playwright/test';

export class NavBar {
  readonly page: Page;
  readonly nav: Locator;
  readonly currentUser: Locator;
  readonly signOut: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nav = page.getByRole('navigation', { name: 'Main' });
    this.currentUser = page.getByTestId('current-user');
    this.signOut = page.getByRole('button', { name: 'Sign out' });
  }

  link(name: 'Opportunities' | 'Saved' | 'Profile' | 'Feed health') {
    return this.nav.getByRole('link', { name });
  }
}
