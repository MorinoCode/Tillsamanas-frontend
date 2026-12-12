import { expect, test } from '@playwright/test';
import {
  API,
  PASSWORD,
  bearer,
  register,
  useSession,
} from './support/accounts';
import { setGuidelinesVersion } from './support/guidelines';
import { deleteMember } from './support/session';
import { COMMUNITY_GUIDELINES_VERSION } from '../../lib/guidelines';

const OLD_VERSION = '2026-01';

const COPY = {
  en: {
    title: 'Community guidelines have changed',
    body: 'We updated the rules for a respectful meetup. Read the new version and accept it to continue.',
    read: 'Read the community guidelines',
    accept: 'I have read and accept the updated community guidelines.',
    submit: 'Accept and continue',
    required: 'You must accept the community guidelines to continue.',
    failed: 'Could not save your acceptance. Check your connection and try again.',
  },
  fa: {
    title: 'قواعد جامعه به‌روز شده است',
    body: 'قواعد دیدار محترمانه را تازه کرده‌ایم. نسخهٔ تازه را بخوانید و برای ادامه آن را بپذیرید.',
    accept: 'قواعد جامعهٔ به‌روزشده را خوانده‌ام و می‌پذیرم.',
    submit: 'پذیرش و ادامه',
  },
  sv: {
    title: 'Gemenskapsreglerna har ändrats',
    body: 'Vi har uppdaterat reglerna för ett respektfullt möte. Läs den nya versionen och godkänn den för att fortsätta.',
    accept: 'Jag har läst och godkänner de uppdaterade gemenskapsreglerna.',
    submit: 'Godkänn och fortsätt',
  },
} as const;

test('a stale member accepts the new guidelines and the result survives reload and a second browser', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const member = await register(request, 'Guidelines stale', { city: 'Stockholm' });
  setGuidelinesVersion(member.user.email, OLD_VERSION);
  const secondContext = await browser.newContext();

  try {
    await useSession(page, member);
    await page.goto('/en/events');
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible();

    const dialog = page.getByRole('dialog', { name: COPY.en.title });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog).toHaveAccessibleDescription(COPY.en.body);
    await expect(dialog.getByRole('link', { name: COPY.en.read })).toHaveAttribute(
      'href',
      '/en/guidelines'
    );
    await expect(dialog.getByText(`(${COMMUNITY_GUIDELINES_VERSION})`)).toBeVisible();

    // A consent dialog must not disappear through Escape or a backdrop click.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(dialog).toBeVisible();

    const submit = dialog.getByRole('button', { name: COPY.en.submit });
    await submit.click();
    await expect(dialog.getByRole('alert')).toHaveText(COPY.en.required);
    await expect(dialog.getByRole('checkbox', { name: COPY.en.accept })).toBeFocused();

    // Real 500 branch: the dialog stays open and keeps the explicit choice.
    await page.route('**/api/v1/auth/accept-guidelines', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Temporary failure' }),
      });
    });
    await dialog.getByRole('checkbox', { name: COPY.en.accept }).check();
    const failed = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/accept-guidelines'
    );
    await submit.click();
    expect((await failed).status(), 'the failed save is surfaced').toBe(500);
    await expect(dialog.getByRole('alert')).toHaveText(COPY.en.failed);
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('status').getByText('Community guidelines accepted.')).toHaveCount(
      0
    );
    // The blocking dialog is the only surface allowed to announce this failure.
    await expect(page.getByTestId('connection-notice')).toHaveCount(0);
    const stillStale = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect((await stillStale.json()).data.guidelinesVersion).toBe(OLD_VERSION);

    await page.unroute('**/api/v1/auth/accept-guidelines');
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/auth/accept-guidelines'
    );
    await submit.click();
    const savedResponse = await saved;
    expect(savedResponse.status(), 'the acceptance is durable').toBe(200);
    expect((await savedResponse.json()).data.guidelinesVersion).toBe(
      COMMUNITY_GUIDELINES_VERSION
    );
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole('status').getByText('Community guidelines accepted.', { exact: true })
    ).toHaveCount(1);
    // The consent surface has no trigger to restore to; focus lands on the page.
    await expect(page.locator('main h1').first()).toBeFocused();

    const current = await request.get(`${API}/users/me`, { headers: bearer(member) });
    expect((await current.json()).data.guidelinesVersion).toBe(
      COMMUNITY_GUIDELINES_VERSION
    );

    // Reload independently proves the prompt is derived from the server row
    // and is not a one-time client flag.
    await page.reload();
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible();
    await expect(page.getByRole('dialog', { name: COPY.en.title })).toHaveCount(0);

    // A distinct browser with its own real session gets the same durable state.
    const login = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: PASSWORD },
    });
    expect(login.status(), 'sign in the second browser').toBe(200);
    const second = (await login.json()).data as {
      token: string;
      refreshToken: string;
    };
    const secondPage = await secondContext.newPage();
    await useSession(secondPage, { ...member, ...second });
    await secondPage.goto('/en/events');
    await expect(secondPage.getByRole('button', { name: /Account menu/ })).toBeVisible();
    await expect(secondPage.getByRole('dialog', { name: COPY.en.title })).toHaveCount(0);
  } finally {
    await secondContext.close();
    await deleteMember(request, member.user.email);
  }
});

test('the changed-guidelines dialog fits fa, sv and en at 375, 768, 1280 and 1440', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const member = await register(request, 'Guidelines layout', { city: 'Stockholm' });
  setGuidelinesVersion(member.user.email, OLD_VERSION);

  try {
    await useSession(page, member);
    for (const lang of ['en', 'fa', 'sv'] as const) {
      const copy = COPY[lang];
      await page.goto(`/${lang}/events`);
      const dialog = page.getByRole('dialog', { name: copy.title });
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleDescription(copy.body);
      await expect(dialog.getByRole('checkbox', { name: copy.accept })).not.toBeChecked();

      for (const width of [375, 768, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(dialog).toBeVisible();
        await dialog.getByText(copy.body).scrollIntoViewIfNeeded();

        const box = await dialog.boundingBox();
        expect(box, `the ${lang} dialog has a box at ${width}`).not.toBeNull();
        expect(box!.x, `the ${lang} dialog starts inside ${width}`).toBeGreaterThanOrEqual(0);
        expect(
          box!.x + box!.width,
          `the ${lang} dialog ends inside ${width}`
        ).toBeLessThanOrEqual(width + 0.5);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
          ),
          `no horizontal overflow at ${lang}/${width}`
        ).toBeLessThanOrEqual(0);

        const accept = dialog.getByRole('checkbox', { name: copy.accept });
        const submit = dialog.getByRole('button', { name: copy.submit });
        expect((await accept.boundingBox())!.height, `checkbox target at ${width}`).toBeGreaterThanOrEqual(
          16
        );
        expect((await submit.boundingBox())!.height, `submit target at ${width}`).toBeGreaterThanOrEqual(
          44
        );
      }
    }
  } finally {
    await deleteMember(request, member.user.email);
  }
});
