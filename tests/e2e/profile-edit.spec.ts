import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';

/**
 * Profile editing is a core member flow. It is unit-covered, but this journey
 * proves the browser sends the edit, the API accepts it, and the saved bio is
 * what the profile renders afterwards.
 */
test('a member edits their profile and sees the saved bio', async ({ page, request }) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Profile editor', { city: 'Stockholm' });

  try {
    await useSession(page, member);
    await page.goto('/en/profile');

    await page.getByRole('button', { name: 'Edit profile', exact: true }).click();
    const bio = page.getByPlaceholder('Tell people about yourself and the events you enjoy...');
    await expect(bio).toBeVisible();
    await bio.fill('I like small fika meetups and poetry.');

    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        /\/api\/v1\/users\/me$/.test(new URL(response.url()).pathname)
    );
    await page.getByRole('button', { name: 'Save Changes' }).click();
    expect((await saved).status(), 'the profile update is accepted').toBe(200);

    await expect(page.getByText('I like small fika meetups and poetry.')).toBeVisible({
      timeout: 10_000,
    });
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});
