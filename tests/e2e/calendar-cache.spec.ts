import { expect, test } from '@playwright/test';
import { type Account, deleteAccounts, register, useSession } from './support/accounts';
import { createEventFixture, searchEventCard } from './support/events';
import { verifyHost } from './verify-host';

test('a private calendar downloads in the browser with private cache headers', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const accounts: Account[] = [];
  try {
    const host = await register(request, 'Calendar cache host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const title = `Private calendar ${Date.now()}`;
    const privateVenue = `Private venue ${Date.now()}`;
    const privateDetails = `Door code ${Date.now()}`;

    const event = await createEventFixture(request, host, title, {
      venue: 'Public square, Stockholm',
      publicArea: 'Södermalm, Stockholm',
      privateVenue,
      privateDetails,
    });
    const eventId = event.id;

    await useSession(page, host);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await card.getByRole('button', { name: title, exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toBeVisible();
    // The private fields arriving proves the authenticated detail response was
    // applied, without coupling the test to a request that may already be in
    // flight (or served from the open dialog) under parallel workers.
    await expect(detail.getByText(privateVenue)).toBeVisible({ timeout: 15_000 });
    await expect(detail.getByText(privateDetails)).toBeVisible();

    const calendar = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/v1/events/${eventId}/calendar.ics`
    );
    await detail.getByRole('button', { name: 'Add to calendar (ICS)' }).click();
    const answer = await calendar;
    expect(answer.status(), 'the browser downloads the calendar').toBe(200);
    expect(answer.headers()['content-type']).toContain('text/calendar');
    expect(answer.headers()['cache-control']).toBe('private, no-store');
    const body = await answer.body();
    expect(body.toString('utf8')).toContain(privateVenue);
  } finally {
    await deleteAccounts(request, accounts);
  }
});
