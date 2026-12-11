import {
  expect,
  test,
  type APIRequestContext,
  type Locator,
  type Page,
} from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession, type Account } from './support/accounts';

interface Settings {
  isPrivateMode: boolean;
  emailNotifications: boolean;
  eventReminders: boolean;
}

interface SettingsControls {
  privateMode: Locator;
  emailNotifications: Locator;
  eventReminders: Locator;
}

const DEFAULTS: Settings = {
  isPrivateMode: false,
  emailNotifications: true,
  eventReminders: true,
};

function pickSettings(data: Settings): Settings {
  return {
    isPrivateMode: data.isPrivateMode,
    emailNotifications: data.emailNotifications,
    eventReminders: data.eventReminders,
  };
}

async function readSettings(
  request: APIRequestContext,
  account: Account
): Promise<Settings> {
  const response = await request.get(`${API}/users/me`, { headers: bearer(account) });
  expect(response.status(), 'read the saved settings from the API').toBe(200);
  return pickSettings((await response.json()).data as Settings);
}

async function openSettings(page: Page): Promise<SettingsControls> {
  await page.getByRole('button', { name: 'Tillsamanas settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tillsamanas settings' });
  await expect(dialog).toBeVisible();
  return {
    privateMode: dialog.getByRole('checkbox', { name: 'Private mode' }),
    emailNotifications: dialog.getByRole('checkbox', { name: 'Email notifications' }),
    eventReminders: dialog.getByRole('checkbox', { name: 'Event reminders' }),
  };
}

async function expectToggles(
  controls: SettingsControls,
  settings: Settings
): Promise<void> {
  await expect(controls.privateMode).toBeChecked({ checked: settings.isPrivateMode });
  await expect(controls.emailNotifications).toBeChecked({
    checked: settings.emailNotifications,
  });
  await expect(controls.eventReminders).toBeChecked({
    checked: settings.eventReminders,
  });
}

/** Returns the member the rebuilt page read from its boot request. */
async function reloadSettings(page: Page): Promise<Settings> {
  const boot = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === '/api/v1/users/me'
  );
  await page.reload();
  const response = await boot;
  expect(response.status(), 'the reload reads the member from the API').toBe(200);
  return pickSettings((await response.json()).data as Settings);
}

/**
 * The settings toggles were unit-covered but never driven in a browser. This
 * journey flips all three, leaves the two mail preferences in different states,
 * reloads the built app twice and proves each checkbox still shows its own API
 * value. There is no sleep: every wait is a response or a UI assertion.
 */
test('a member changes all three settings and they survive a reload', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const member = await register(request, 'Settings owner', { city: 'Stockholm' });

  try {
    await useSession(page, member);
    await page.goto('/en/profile');

    const initial = await readSettings(request, member);
    expect(initial).toEqual(DEFAULTS);

    let controls = await openSettings(page);
    await expectToggles(controls, initial);

    const flip = async (toggle: Locator, checked: boolean, label: string) => {
      const saved = page.waitForResponse(
        (response) =>
          response.request().method() === 'PUT' &&
          new URL(response.url()).pathname === '/api/v1/users/me'
      );
      await toggle.click();
      expect((await saved).status(), `${label} is saved`).toBe(200);
      if (checked) await expect(toggle).toBeChecked();
      else await expect(toggle).not.toBeChecked();
    };

    await flip(controls.privateMode, true, 'private mode');
    await flip(controls.emailNotifications, false, 'email notifications');
    await flip(controls.eventReminders, false, 'event reminders');

    const bothOff: Settings = {
      isPrivateMode: true,
      emailNotifications: false,
      eventReminders: false,
    };
    expect(await readSettings(request, member)).toEqual(bothOff);

    expect(await reloadSettings(page)).toEqual(bothOff);
    controls = await openSettings(page);
    await expectToggles(controls, bothOff);

    // Different final values prove each notification checkbox reads its own
    // field after a reload, not the field next to it.
    await flip(controls.eventReminders, true, 'event reminders on');
    const distinct: Settings = { ...bothOff, eventReminders: true };
    expect(await readSettings(request, member)).toEqual(distinct);

    expect(await reloadSettings(page)).toEqual(distinct);
    controls = await openSettings(page);
    await expectToggles(controls, distinct);
  } finally {
    await request.delete(`${API}/users/me`, {
      headers: bearer(member),
      data: { password: PASSWORD, lang: 'en' },
    });
  }
});
