import { expect, test, type APIRequestContext } from '@playwright/test';
import {
  API,
  type Account,
  bearer,
  deleteAccounts,
  register,
  useSession,
} from './support/accounts';

async function duplicateInvite(
  request: APIRequestContext,
  accounts: Account[],
  lang: 'fa' | 'sv'
): Promise<{ sender: Account; recipient: Account }> {
  const sender = await register(request, `${lang} refusal sender`, {
    city: 'Stockholm',
    lang,
  });
  accounts.push(sender);
  const recipient = await register(request, `${lang} refusal recipient`, {
    city: 'Stockholm',
  });
  accounts.push(recipient);
  const pending = await request.post(`${API}/invites`, {
    headers: bearer(sender),
    data: {
      recipientId: recipient.user.id,
      type: 'PLAN',
      planType: 'Coffee / Fika',
      planWhen: 'This weekend',
      planLocation: 'Cafe',
      planNote: 'First localized plan',
    },
  });
  expect(pending.status()).toBe(201);
  return { sender, recipient };
}

test('a Persian refusal shows the translated copy in an RTL page', async ({ page, request }) => {
  test.setTimeout(90_000);
  const accounts: Account[] = [];
  try {
    const { sender, recipient } = await duplicateInvite(request, accounts, 'fa');
    await useSession(page, sender);
    await page.goto('/fa/nearby');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    const card = page.getByTestId('nearby-card').filter({ hasText: recipient.user.name });
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByRole('button').first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'پیشنهاد فیکا / قرار' }).click();
    await page.getByPlaceholder('مثلاً کافه یا محله').fill('کافه');
    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/invites'
    );
    await page.getByRole('button', { name: 'ارسال پیشنهاد قرار' }).click();

    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'INVITE_ALREADY_PENDING' });
    await expect(
      page.getByText('بین شما و این عضو یک دعوت‌نامه در انتظار پاسخ است.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});

test('a Swedish refusal shows the translated copy', async ({ page, request }) => {
  test.setTimeout(90_000);
  const accounts: Account[] = [];
  try {
    const { sender, recipient } = await duplicateInvite(request, accounts, 'sv');
    await useSession(page, sender);
    await page.goto('/sv/nearby');
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    const card = page.getByTestId('nearby-card').filter({ hasText: recipient.user.name });
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByRole('button').first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Föreslå en fika' }).click();
    await page.getByPlaceholder('t.ex. kafé eller stadsdel').fill('Kafé');
    const refused = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/invites'
    );
    await page.getByRole('button', { name: 'Skicka planförslaget' }).click();

    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toMatchObject({ code: 'INVITE_ALREADY_PENDING' });
    await expect(
      page.getByText('Det finns redan en inbjudan som väntar på svar mellan er.').first()
    ).toBeVisible({ timeout: 10_000 });
  } finally {
    await deleteAccounts(request, accounts);
  }
});
