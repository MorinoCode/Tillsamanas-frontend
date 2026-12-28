import { expect, test } from '@playwright/test';
import { API, bearer, register, useSession } from './support/accounts';

/**
 * The sending half of the invite loop: a member finds someone on the nearby
 * screen, suggests a fika from their profile, and the recipient really receives it.
 * The modal's POST path used to exist only in unit tests, so a broken payload
 * (or an untranslated field) could reach members unnoticed.
 */
test('a member suggests a plan from the nearby screen and the recipient receives it', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const sender = await register(request, 'Nearby sender', { city: 'Stockholm' });
  const recipient = await register(request, 'Nearby recipient', { city: 'Stockholm' });

  await useSession(page, sender);
  const nearby = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/users/nearby') &&
      response.request().method() === 'GET'
  );
  await page.goto('/en/nearby');
  await nearby.catch(() => undefined);

  const card = page.getByTestId('nearby-card').filter({ hasText: recipient.user.name }).first();
  await expect(card).toBeVisible({ timeout: 15_000 });
  // The card opens the profile, which holds the plan button.
  await card.getByRole('button').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Suggest Plan', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Suggest a plan' });
  await expect(dialog).toBeVisible();
  // English members must not be shown the Persian option labels.
  await expect(dialog.getByRole('button', { name: 'This weekend' })).toBeVisible();
  await expect(dialog.getByText('همین آخر هفته')).toHaveCount(0);

  await dialog.getByPlaceholder('e.g. a café or neighbourhood').fill('Drop Coffee, Stockholm');
  const note = `Browser plan ${Date.now()}`;
  await dialog
    .getByPlaceholder('Hi! I saw you like fika too — want to grab a coffee?')
    .fill(note);

  const sent = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /\/api\/v1\/invites$/.test(new URL(response.url()).pathname)
  );
  await dialog.getByRole('button', { name: 'Send Plan' }).click();
  expect((await sent).status(), 'the browser sends the plan invitation').toBe(201);
  await expect(dialog).toBeHidden();

  // The recipient's own read model has the invitation, with the note typed here.
  const inbox = await request.get(`${API}/invites?type=received`, {
    headers: bearer(recipient),
  });
  expect(inbox.status()).toBe(200);
  const received = (await inbox.json()).data as Array<{
    status: string;
    type: string;
    plan: { location: string | null; note: string | null } | null;
    sender: { id: string } | null;
  }>;
  const invitation = received.find((row) => row.plan?.note === note);
  expect(invitation, 'the recipient sees the plan the sender typed').toBeTruthy();
  expect(invitation?.status).toBe('PENDING');
  expect(invitation?.type).toBe('PLAN');
  expect(invitation?.plan?.location).toBe('Drop Coffee, Stockholm');
  expect(invitation?.sender?.id).toBe(sender.user.id);
});
