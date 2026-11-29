import { PASSWORD, uniqueEmail } from '../support/data.ts';
import { expect, test } from '../support/fixtures.ts';

test.describe('Sign up and sign in', () => {
  test('new contractor registers and lands on their profile', async ({ page, pages }) => {
    const email = uniqueEmail('signup');
    await pages.register.goto();
    await pages.register.register(email, PASSWORD);

    await expect(page).toHaveURL(/\/profile\?welcome=1$/);
    await expect(pages.profile.welcome).toBeVisible();
    await expect(pages.nav.currentUser).toHaveText(email);
  });

  test('mismatched passwords are caught before submitting', async ({ page, pages }) => {
    const requests: string[] = [];
    page.on('request', (r) => r.url().includes('/api/auth/register') && requests.push(r.url()));

    await pages.register.goto();
    await pages.register.register(uniqueEmail('mismatch'), PASSWORD, `${PASSWORD}x`);

    await expect(pages.register.confirm).toHaveAttribute('aria-invalid', 'true');
    await expect(pages.register.confirm).toHaveAccessibleDescription(
      'Passwords don’t match. Enter the same password in both fields.',
    );
    expect(requests, 'no request was sent').toHaveLength(0);
  });

  test('fields are checked when you leave them, not while you type', async ({ pages }) => {
    await pages.register.goto();
    await pages.register.email.fill('not-an-email');
    await expect(pages.register.email).not.toHaveAttribute('aria-invalid', 'true');

    await pages.register.password.focus(); // leaving the email field checks it
    await expect(pages.register.email).toHaveAttribute('aria-invalid', 'true');
    await expect(pages.register.email).toHaveAccessibleDescription(
      'Enter an email address like name@company.com.',
    );

    await pages.register.email.focus(); // going back to fix it clears the error
    await expect(pages.register.email).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('server-side validation errors land on the field', async ({ pages }) => {
    await pages.register.goto();
    await pages.register.register(uniqueEmail('short'), 'short');
    await expect(pages.register.password).toHaveAccessibleDescription(
      /Password must be at least 8 characters/,
    );
  });

  test('an email that already has an account points to sign in', async ({ pages, hooks }) => {
    const user = await hooks.createUser({ email: uniqueEmail('taken') });
    await pages.register.goto();
    await pages.register.register(user.email, PASSWORD);
    await expect(pages.register.error).toContainText('An account already uses this email');
    await expect(pages.register.error.getByRole('link', { name: 'Sign in' })).toBeVisible();
  });

  test('wrong password shows a generic error', async ({ pages, hooks }) => {
    const user = await hooks.createUser({ email: uniqueEmail('wrongpw') });
    await pages.login.goto();
    await pages.login.signIn(user.email, 'not-the-password');
    await expect(pages.login.error).toHaveText(
      'That email and password don’t match an account. Check both and try again.',
    );
  });

  test('a signed-out visitor is sent to sign in, then back where they were going', async ({
    page,
    pages,
    hooks,
  }) => {
    const user = await hooks.createUser({ email: uniqueEmail('deeplink') });
    await page.goto('/saved');
    await expect(page).toHaveURL(/\/login\?next=%2Fsaved$/);

    await pages.login.signIn(user.email, user.password);
    await expect(page).toHaveURL(/\/saved$/);
    await expect(page.getByRole('heading', { name: 'Saved bids' })).toBeVisible();
  });

  test('signing out ends the session', async ({ page, pages, signedInUser }) => {
    await page.goto('/opportunities');
    await expect(pages.nav.currentUser).toHaveText(signedInUser.email);

    await pages.nav.signOut.click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login\?next=/);
  });
});
