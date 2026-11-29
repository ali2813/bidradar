import { ADMIN_STATE, CONTRACTOR_STATE } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Feed health (admin)', () => {
  test.describe('as admin', () => {
    test.use({ storageState: ADMIN_STATE });

    test('shows ingest runs and can trigger a new one', async ({ pages }) => {
      await pages.admin.goto();
      await expect(pages.admin.heading).toBeVisible();
      await expect(pages.admin.rows.filter({ hasText: 'Success' }).first()).toBeVisible();

      const before = await pages.admin.rows.count();
      await pages.admin.runNow.click();
      // Other tests may ingest at the same time, so "at least one more row", not exactly one.
      await expect.poll(() => pages.admin.rows.count()).toBeGreaterThan(before);
      await expect(pages.admin.runNow).toHaveText('Run ingest now');
      await expect(pages.admin.rows.nth(1)).toContainText('Success');
    });

    test('admins see the Feed health link', async ({ page, pages }) => {
      await page.goto('/opportunities');
      await expect(pages.nav.link('Feed health')).toBeVisible();
    });
  });

  test.describe('as contractor', () => {
    test.use({ storageState: CONTRACTOR_STATE });

    test('no link, and the page itself is blocked', async ({ page, pages }) => {
      await page.goto('/opportunities');
      await expect(pages.nav.link('Feed health')).toHaveCount(0);
      await pages.admin.goto();
      await expect(pages.admin.adminsOnly).toBeVisible();
    });
  });
});
