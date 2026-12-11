import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';
import { searchEventCard } from './support/events';
import { verifyHost } from './verify-host';

test('blocking a host closes the dialog and removes the host from the feed', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const host = await register(request, 'Block host', { city: 'Stockholm' });
  expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
  const guest = await register(request, 'Block guest', { city: 'Stockholm' });
  const title = `Block host fixture ${Date.now()}`;

  try {
    const created = await request.post(`${API}/events`, {
      headers: bearer(host),
      data: {
        title,
        category: 'FIKA',
        startsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
        city: 'Stockholm',
        venue: 'Drop Coffee, Stockholm',
        imageUrl: '/assets/images/event-placeholder.png',
        description: '[PW] Block host fixture.',
        joinPolicy: 'OPEN',
      },
    });
    expect(created.status()).toBe(201);

    await useSession(page, guest);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await card.getByRole('button', { name: title, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    page.once('dialog', (confirmation) => void confirmation.accept());
    const blocked = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === `/api/v1/users/${host.user.id}/block`
    );
    await dialog.getByRole('button', { name: 'Block host' }).click();
    expect((await blocked).status(), 'the host block is stored').toBe(201);
    await expect(dialog).toHaveCount(0);
    await expect(card).toHaveCount(0, { timeout: 15_000 });

    const list = await request.get(`${API}/users/me/blocks`, { headers: bearer(guest) });
    expect(list.status()).toBe(200);
    expect(
      (await list.json()).data.some(
        (row: { user: { id: string } }) => row.user.id === host.user.id
      )
    ).toBe(true);
  } finally {
    for (const account of [guest, host]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
