import { KNOWN } from '../support/data.ts';
import { CONTRACTOR_STATE } from '../support/env.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Browsing opportunities (shared contractor persona)', () => {
  // Read-only tests reuse the persona signed in once by the setup project.
  test.use({ storageState: CONTRACTOR_STATE });

  test('shows scored construction bids, best fit first', async ({ pages }) => {
    await pages.opportunities.goto();
    const hvac = pages.opportunities.card(KNOWN.hvacControls.title);
    await expect(hvac.score).toHaveAccessibleName(`Fit score ${KNOWN.hvacControls.expectedScore}`);
    await expect(pages.opportunities.cards.first().locator('.badge')).toHaveText('100');
    await expect(pages.opportunities.page.getByText(KNOWN.janitorial.title)).toHaveCount(0);
  });

  test('ineligible set-asides are labelled', async ({ pages }) => {
    // Filter instead of relying on page 1: other tests add notices, and 0-score bids sort last.
    await pages.opportunities.goto('setAside=8A');
    await expect(pages.opportunities.card(KNOWN.hangar8a.title).score).toHaveText('Not eligible');
  });

  test('filters update the URL and the results', async ({ page, pages }) => {
    await pages.opportunities.goto();
    await pages.opportunities.openFilters();
    await pages.opportunities.state.selectOption({ label: 'Pennsylvania' });

    await expect(page).toHaveURL(/state=PA/);
    await expect(pages.opportunities.chip('State: Pennsylvania')).toBeVisible();
    await expect(pages.opportunities.resultCount).toHaveText('2 opportunities');
    for (const card of await pages.opportunities.cards.all()) {
      await expect(card.getByRole('list', { name: 'Details' })).toContainText('PA');
    }
  });

  test('a filtered view can be opened straight from a link', async ({ pages }) => {
    await pages.opportunities.goto('setAside=open&sort=deadline');
    await expect(pages.opportunities.chip('Set-aside: Full and open')).toBeVisible();
    await expect(pages.opportunities.sort).toHaveValue('deadline');
    for (const card of await pages.opportunities.cards.all()) {
      await expect(card.getByRole('list', { name: 'Details' })).toContainText('Full and open');
    }
  });

  test('search narrows by title', async ({ pages }) => {
    await pages.opportunities.goto();
    await pages.opportunities.search.fill('boiler');
    await pages.opportunities.search.press('Enter');
    await expect(pages.opportunities.resultCount).toHaveText('1 opportunity');
    await expect(pages.opportunities.cards).toHaveCount(1);
  });

  test('closed bids appear only when asked', async ({ pages }) => {
    await pages.opportunities.goto();
    await expect(pages.opportunities.page.getByText(KNOWN.elevatorClosed.title)).toHaveCount(0);
    await pages.opportunities.openFilters();
    await pages.opportunities.includeClosed.check();
    const closed = pages.opportunities.card(KNOWN.elevatorClosed.title);
    await expect(closed.countdown).toHaveText('Closed');
  });

  test('empty state when nothing matches', async ({ pages }) => {
    await pages.opportunities.goto('q=zzzz-no-such-bid');
    await expect(pages.opportunities.resultCount).toHaveText('0 opportunities');
    await expect(
      pages.opportunities.page.getByRole('heading', { name: 'No matching bids' }),
    ).toBeVisible();

    // The empty state's way out resets the search.
    await pages.opportunities.page.getByRole('button', { name: 'Clear all filters' }).click();
    await expect(pages.opportunities.page).toHaveURL(/\/opportunities$/);
    await expect(pages.opportunities.search).toHaveValue('');
    await expect(pages.opportunities.cards.first()).toBeVisible();
  });

  test('a filter chip removes its filter', async ({ page, pages }) => {
    await pages.opportunities.goto('state=PA&matchesOnly=true');
    await expect(pages.opportunities.chips).toHaveText([
      'State: Pennsylvania×',
      'Only my matches×',
      'Clear all',
    ]);
    await pages.opportunities.chip('State: Pennsylvania').click();
    await expect(page).not.toHaveURL(/state=/);
    await expect(page).toHaveURL(/matchesOnly=true/);
  });

  test('"/" jumps to search', async ({ page, pages }) => {
    await pages.opportunities.goto();
    await page.keyboard.press('/');
    await expect(pages.opportunities.search).toBeFocused();
  });

  test('Escape closes the Filters panel and returns focus to its button', async ({
    page,
    pages,
  }) => {
    await pages.opportunities.goto();
    await pages.opportunities.openFilters();
    await expect(pages.opportunities.state).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(pages.opportunities.state).toBeHidden();
    await expect(pages.opportunities.filtersButton).toBeFocused();
  });

  test('detail page explains the score', async ({ pages }) => {
    await pages.opportunities.goto();
    await pages.opportunities.card(KNOWN.hvacControls.title).titleLink.click();

    await expect(pages.detail.title).toHaveText(KNOWN.hvacControls.title);
    await expect(pages.detail.reasons).toHaveText([
      /NAICS 238220 exact match\s*\+50/,
      /Work location in NY\s*\+25/,
      /You qualify for the Small business set-aside\s*\+25/,
    ]);
    await expect(pages.detail.samLink).toHaveAttribute(
      'href',
      new RegExp(`/opp/${KNOWN.hvacControls.noticeId}/view$`),
    );
  });
});

test.describe('Saving bids (fresh user per test)', () => {
  test('save from the list, find it on Saved, remove it', async ({ page, pages, signedInUser }) => {
    expect(signedInUser.email).toBeTruthy();
    await pages.opportunities.goto();
    const card = pages.opportunities.card(KNOWN.roofSdvosb.title);
    await card.saveButton.click();
    await expect(card.saveButton).toHaveAttribute('aria-pressed', 'true');

    await pages.nav.link('Saved').click();
    await expect(page.getByRole('heading', { name: 'Saved bids' })).toBeVisible();
    const saved = pages.opportunities.card(KNOWN.roofSdvosb.title);
    await expect(saved.root).toBeVisible();

    await saved.saveButton.click();
    await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
  });

  test('saved state survives a reload', async ({ page, pages, signedInUser }) => {
    expect(signedInUser.id).toBeTruthy();
    await pages.opportunities.goto();
    await pages.opportunities.card(KNOWN.hvacControls.title).titleLink.click();
    await pages.detail.saveButton.click();
    await expect(pages.detail.saveButton).toHaveAttribute('aria-pressed', 'true');

    await page.reload();
    await expect(pages.detail.saveButton).toHaveAttribute('aria-pressed', 'true');
  });
});
