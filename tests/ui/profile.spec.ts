import { BidRadarApi } from '../support/clients/bidradar-api.ts';
import { buildProfile, KNOWN } from '../support/data.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Company profile drives scoring', () => {
  // A roofer in New York with no certifications yet.
  test.use({
    contractorProfile: buildProfile({ naicsCodes: ['238160'], states: ['NY'], certifications: [] }),
  });

  test('adding a certification unlocks a set-aside bid', async ({ page, pages, signedInUser }) => {
    expect(signedInUser).toBeTruthy();
    // The page's request context shares the browser's cookies: same user as the UI.
    const roof = await new BidRadarApi(page.context().request).byNoticeId(
      KNOWN.roofSdvosb.noticeId,
    );

    await pages.detail.goto(roof.id);
    await expect(pages.detail.score).toHaveText('Not eligible');
    await expect(pages.detail.reasons).toHaveText([
      /Set-aside requires Service-disabled veteran-owned/,
    ]);

    await pages.profile.goto();
    await pages.profile.certification(/SDVOSB/).check();
    await pages.profile.save.click();
    await expect(pages.profile.saved).toBeVisible();

    await pages.detail.goto(roof.id);
    // 50 exact NAICS + 25 NY + 25 SDVOSB set-aside
    await expect(pages.detail.score).toHaveAccessibleName('Fit score 100');
    await expect(
      page.getByText('You qualify for the Service-disabled veteran-owned (SDVOSB) set-aside'),
    ).toBeVisible();
  });

  test('profile edits persist after reload', async ({ page, pages, signedInUser }) => {
    expect(signedInUser).toBeTruthy();
    await pages.profile.goto();
    await pages.profile.companyName.fill('Queen City Roofing');
    await pages.profile.trade('238220').check();
    await pages.profile.states.selectOption(['NY', 'PA']);
    await pages.profile.alertsEnabled.check();
    await pages.profile.alertMinScore.fill('70');
    await pages.profile.save.click();
    await expect(pages.profile.saved).toBeVisible();

    await page.reload();
    await expect(pages.profile.companyName).toHaveValue('Queen City Roofing');
    await expect(pages.profile.trade('238160')).toBeChecked();
    await expect(pages.profile.trade('238220')).toBeChecked();
    await expect(pages.profile.states).toHaveValues(['NY', 'PA']);
    await expect(pages.profile.alertsEnabled).toBeChecked();
    await expect(pages.profile.alertMinScore).toHaveValue('70');
  });

  test('unsaved changes ask before leaving, and come back as a draft', async ({
    page,
    pages,
    signedInUser,
  }) => {
    expect(signedInUser).toBeTruthy();
    await pages.profile.goto();
    const original = await pages.profile.companyName.inputValue();
    await pages.profile.companyName.fill('Draft Roofing Co');

    const opportunities = pages.nav.link('Opportunities');
    await opportunities.click();
    const dialog = page.getByRole('dialog', { name: 'Leave with unsaved changes?' });
    await expect(dialog).toBeVisible();

    // Escape keeps you on the page and puts focus back on the link you clicked.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/profile/);
    await expect(opportunities).toBeFocused();

    await opportunities.click();
    await dialog.getByRole('button', { name: 'Leave page' }).click();
    await expect(page).toHaveURL(/\/opportunities/);

    // Back on the profile, the draft is restored and can be thrown away.
    await pages.profile.goto();
    await expect(pages.profile.companyName).toHaveValue('Draft Roofing Co');
    await page.getByRole('button', { name: 'Discard changes' }).first().click();
    await expect(pages.profile.companyName).toHaveValue(original);
  });
});
