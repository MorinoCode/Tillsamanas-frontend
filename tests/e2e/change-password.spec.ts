import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';

const NEW_PASSWORD = 'A-rotated-password-2!';

/**
 * The settings dialog is the only password-change entry point. This journey
 * proves the refusal keeps the member signed in, then rotates the real
 * credential, leaves this browser usable, revokes the second session and makes
 * the old password stop working.
 */
test('a member changes the password from settings and other sessions end', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 900 });
  const member = await register(request, 'Password change journey', {
    city: 'Stockholm',
  });
  const secondSession = await request.post(`${API}/auth/login`, {
    data: { email: member.user.email, password: PASSWORD },
  });
  expect(secondSession.status()).toBe(200);
  const secondToken = (await secondSession.json()).data.token as string;

  try {
    await useSession(page, member);
    await page.goto('/en/profile');
    await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Tillsamanas settings' });
    await expect(settings).toBeVisible();
    await settings.getByRole('button', { name: 'Change password' }).click();

    const dialog = page.getByRole('dialog', { name: 'Change password' });
    await expect(dialog).toBeVisible();

    // A wrong current password is a refusal, not a sign-out. The API returns a
    // stable code, so the form can focus the field that needs correcting.
    await dialog.getByLabel('Current password').fill('Wrong-password-1!');
    await dialog.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await dialog.getByLabel('Repeat new password').fill(NEW_PASSWORD);
    await dialog.getByRole('button', { name: 'Save new password' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'That current password is not correct.'
    );
    await expect(dialog.getByLabel('Current password')).toBeFocused();
    await expect(dialog.getByLabel('New password', { exact: true })).toHaveValue(NEW_PASSWORD);
    expect(
      (await request.get(`${API}/users/me`, { headers: bearer(member) })).status(),
      'the refusal keeps this session'
    ).toBe(200);

    // The success state is announced once and keeps this browser signed in.
    await page.setViewportSize({ width: 1280, height: 900 });
    await dialog.getByLabel('Current password').fill(PASSWORD);
    await dialog.getByRole('button', { name: 'Save new password' }).click();
    const status = dialog.getByRole('status');
    await expect(status).toContainText('Password changed');
    await expect(status).toContainText('Other devices were signed out.');
    await dialog.getByRole('button', { name: 'Done' }).click();

    await expect(page.getByRole('dialog', { name: 'Change password' })).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Tillsamanas settings' })).toHaveCount(0);
    const settingsTrigger = page.getByRole('button', { name: 'Tillsamanas settings' });
    await expect(settingsTrigger).toBeVisible();
    await expect(settingsTrigger).toBeFocused();

    // Reloading proves the current browser still has a live session, not just
    // an in-memory user object left over from before the rotation.
    await page.reload();
    await expect(page).toHaveURL(/\/en\/profile$/);
    await expect(
      page.getByRole('button', { name: 'Tillsamanas settings' })
    ).toBeVisible();

    const oldLogin = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: PASSWORD },
    });
    expect(oldLogin.status(), 'the old password is refused').toBe(401);

    const newLogin = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: NEW_PASSWORD },
    });
    expect(newLogin.status(), 'the new password signs in').toBe(200);

    expect(
      (
        await request.get(`${API}/users/me`, {
          headers: { authorization: `Bearer ${secondToken}` },
        })
      ).status(),
      'the second session was revoked'
    ).toBe(401);
  } finally {
    // The delete endpoint asks for the current password. Try the rotated one
    // first so cleanup also works after a mid-test assertion failure.
    let deleted = false;
    for (const password of [NEW_PASSWORD, PASSWORD]) {
      const response = await request.delete(`${API}/users/me`, {
        headers: bearer(member),
        data: { password, lang: 'en' },
      });
      if (response.ok()) {
        deleted = true;
        break;
      }
    }
    expect(deleted, 'delete the throwaway member').toBe(true);
  }
});

const LOCALE_COPY = {
  en: {
    settings: 'Tillsamanas settings',
    action: 'Change password',
    title: 'Change password',
    submit: 'Save new password',
    cancel: 'Cancel',
  },
  fa: {
    settings: 'تنظیمات تیل‌ساماناس',
    action: 'تغییر رمز',
    title: 'تغییر رمز عبور',
    submit: 'ذخیرهٔ رمز جدید',
    cancel: 'انصراف',
  },
  sv: {
    settings: 'Inställningar',
    action: 'Byt lösenord',
    title: 'Byt lösenord',
    submit: 'Spara nytt lösenord',
    cancel: 'Avbryt',
  },
} as const;

test('the change-password dialog fits every locale at 375, 768, 1280 and 1440', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const member = await register(request, 'Password layout journey', {
    city: 'Stockholm',
  });

  try {
    await useSession(page, member);
    for (const lang of ['en', 'fa', 'sv'] as const) {
      const copy = LOCALE_COPY[lang];
      await page.goto(`/${lang}/profile`);
      await page
        .getByRole('button', { name: copy.settings, exact: true })
        .click();
      await page
        .getByRole('button', { name: copy.action, exact: true })
        .click();

      const dialog = page.getByRole('dialog', { name: copy.title });
      await expect(dialog).toBeVisible();
      for (const width of [375, 768, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(dialog).toBeVisible();

        const box = await dialog.boundingBox();
        expect(box, `the ${lang} dialog has a box at ${width}`).not.toBeNull();
        expect(
          box!.x,
          `the ${lang} dialog starts inside ${width}`
        ).toBeGreaterThanOrEqual(0);
        expect(
          box!.x + box!.width,
          `the ${lang} dialog ends inside ${width}`
        ).toBeLessThanOrEqual(width + 0.5);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
          ),
          `no horizontal page overflow at ${lang} ${width}`
        ).toBeLessThanOrEqual(0);

        const inputs = dialog.locator('input');
        await expect(inputs).toHaveCount(3);
        for (let index = 0; index < 3; index += 1) {
          const input = inputs.nth(index);
          const inputBox = await input.boundingBox();
          expect(
            inputBox,
            `the ${lang} field ${index + 1} has a box at ${width}`
          ).not.toBeNull();
          expect(
            inputBox!.height,
            `the ${lang} field ${index + 1} is a touch target at ${width}`
          ).toBeGreaterThanOrEqual(44);
        }

        const submit = dialog.getByRole('button', { name: copy.submit });
        await submit.scrollIntoViewIfNeeded();
        const submitBox = await submit.boundingBox();
        expect(
          submitBox,
          `the ${lang} submit control has a box at ${width}`
        ).not.toBeNull();
        expect(
          submitBox!.height,
          `the ${lang} submit control is a touch target at ${width}`
        ).toBeGreaterThanOrEqual(44);
        await expect(submit).toBeVisible();
      }
      await dialog.getByRole('button', { name: copy.cancel }).click();
      await expect(dialog).toHaveCount(0);
    }
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});
