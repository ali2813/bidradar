import { ADMIN_STATE, CONTRACTOR_STATE } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Feed health (admin)', () => {
  test.describe('as admin', () => {
    test.use({ storageState: ADMIN_STATE });

    test('shows ingest runs and can trigger a new one', async ({ pages }) => {
      await pages.admin.goto();
      await expect(pages.admin.heading).toBeVisible();
      await expect(pages.admin.rows.filter({ hasText: 'Success' }).first()).toBeVisible();

      const newest = pages.admin.rows.nth(1); // row 0 is the header
      const before = await newest.getAttribute('data-run-id');
      await pages.admin.runNow.click();
      // The list is paged (20 per page), so compare the newest run instead of counting rows.
      await expect.poll(() => newest.getAttribute('data-run-id')).not.toBe(before);
      await expect(pages.admin.runNow).toHaveText('Run ingest now');
      await expect(newest).toContainText('Success');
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
