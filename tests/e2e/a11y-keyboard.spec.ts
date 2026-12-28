import { expect, test, type Page } from '@playwright/test';
import {
  type Account,
  deleteAccounts,
  register,
  useSession,
} from './support/accounts';
import { createEventFixture, searchEventCard } from './support/events';
import { verifyHost } from './verify-host';

async function expectFocusInsideDialog(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))
    )
    .toBe(true);
}

test('the account and notification disclosures work with the keyboard', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const accounts: Account[] = [];
  try {
    const member = await register(request, 'Keyboard disclosure', { city: 'Stockholm' });
    accounts.push(member);
    await useSession(page, member);
    await page.goto('/en/events');

    const account = page.getByRole('button', { name: /Account menu/ });
    await expect(account).toHaveAttribute('aria-expanded', 'false');
    await account.focus();
    await page.keyboard.press('Enter');
    await expect(account).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#profile-disclosure')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#profile-disclosure')).toHaveCount(0);
    await expect(account).toBeFocused();
    await expect(account).toHaveAttribute('aria-expanded', 'false');

    const bell = page.getByRole('button', { name: 'Notifications' });
    await expect(bell).toHaveAttribute('aria-expanded', 'false');
    await bell.focus();
    await page.keyboard.press('Enter');
    await expect(bell).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#notifications-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#notifications-panel')).toHaveCount(0);
    await expect(bell).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('#notifications-panel')).toBeVisible();
    await page.getByRole('heading', { name: 'Iranian events in Sweden' }).click();
    await expect(page.locator('#notifications-panel')).toHaveCount(0);
    await expect(bell).toHaveAttribute('aria-expanded', 'false');
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('the auth dialog traps focus and returns it to the opener', async ({ page }) => {
  await page.goto('/en');
  const trigger = page.getByRole('button', { name: 'Sign In', exact: true }).first();
  await trigger.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expectFocusInsideDialog(page);

  const focusables = dialog.locator(
    'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
  );
  const first = focusables.first();
  const last = focusables.last();
  await expect(first).toBeVisible();
  await expect(last).toBeVisible();

  await last.focus();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await first.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('an event detail closes with Escape and the RSVP success is announced once', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const accounts: Account[] = [];
  try {
    const host = await register(request, 'Keyboard event host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const title = `Open journey ${Date.now()}`;
    await createEventFixture(request, host, title);
    const guest = await register(request, 'Keyboard event guest', { city: 'Stockholm' });
    accounts.push(guest);

    await useSession(page, guest);
    const initialFeed = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === 'GET' &&
        url.pathname.replace(/\/$/, '') === '/api/v1/events' &&
        !url.searchParams.has('q')
      );
    });
    await page.goto('/en/events');
    // A late member snapshot can replace the server-rendered list while the
    // keyboard focus is being applied. Let it land before searching, or Enter
    // lands on a detached Join button and no request is ever sent.
    await initialFeed;
    await expect(page.getByRole('button', { name: /Account menu/ })).toBeVisible({
      timeout: 15_000,
    });
    const searched = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        response.request().method() === 'GET' &&
        url.pathname.replace(/\/$/, '') === '/api/v1/events' &&
        url.searchParams.get('q') === title
      );
    });
    const card = await searchEventCard(page, title);
    // The filtered response replaces the first feed's rows. Interacting before
    // it lands can detach the focused button between focus() and Enter.
    await searched;
    const open = card.getByRole('button', { name: title, exact: true });
    await open.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();

    const join = card.getByRole('button', { name: `Join — ${title}`, exact: true });
    await expect(join).toBeEnabled();
    await join.focus();
    const joined = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        /\/api\/v1\/events\/[^/]+\/rsvp$/.test(new URL(response.url()).pathname)
    );
    await page.keyboard.press('Enter');
    expect((await joined).status(), 'the real RSVP succeeds').toBe(200);

    const liveSuccess = page.locator('[role="status"]').filter({ hasText: 'You joined' });
    await expect(liveSuccess).toHaveCount(1);
    await expect(liveSuccess).toContainText(title);
    // The shell keeps two empty global live regions mounted; only a non-empty
    // alert would be a second, competing announcement.
    await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);
    await expect(page.getByTestId('toast-stack')).toHaveAttribute('aria-hidden', 'true');
  } finally {
    await deleteAccounts(request, accounts);
  }
});
