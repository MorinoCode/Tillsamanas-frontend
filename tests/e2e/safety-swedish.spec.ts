import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession, type Account } from './support/accounts';
import { assertSwedishSurface } from './support/swedish-surface';
import { verifyHost } from './verify-host';

/**
 * Every safety surface a Swedish member can reach must speak Swedish.
 *
 * The English journeys prove the report/block behaviour, but they cannot catch
 * a label that falls through to English on `/sv`. This renders the message
 * report, member block confirmation, profile report, event report/block-host
 * and the blocked/unblock/toast states, then cancels its event; the global
 * teardown removes it and the accounts so no fixture title reaches the feed.
 *
 * Each panel also receives one plain English sentence that is not in any
 * allowlist, and the spec asserts that the language guard rejects it. This is
 * the proof that the guard reads prose, not only a list of known labels.
 */

interface AccountUser {
  id: string;
  name: string;
  email: string;
  city?: string;
  bio?: string;
  interests?: string[];
  languages?: string[];
}

async function cancelSeededEvent(
  request: APIRequestContext,
  account: Account,
  id: string
): Promise<void> {
  await request
    .delete(`${API}/events/${id}`, { headers: bearer(account) })
    .catch(() => undefined);
}

async function removeAccount(request: APIRequestContext, account: Account): Promise<void> {
  await request
    .delete(`${API}/users/me`, {
      headers: bearer(account),
      data: { password: PASSWORD, lang: 'sv' },
    })
    .catch(() => undefined);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function captureDialog(page: Page, click: () => Promise<void>): Promise<string> {
  const messages: string[] = [];
  page.once('dialog', (dialog) => {
    messages.push(dialog.message());
    void dialog.dismiss();
  });
  await click();
  await expect.poll(() => messages.length).toBe(1);
  return messages[0];
}

/** Add one plain English sentence, prove the guard rejects it, then remove it. */
async function proveEnglishIsRejected(
  scope: Locator,
  dynamicValues: readonly string[],
  label: string,
  sentence: string
): Promise<void> {
  await scope.evaluate((root, injected) => {
    const probe = document.createElement('p');
    probe.dataset.englishProbe = 'true';
    probe.textContent = injected;
    root.appendChild(probe);
  }, sentence);
  const failure = await assertSwedishSurface(scope, dynamicValues, label)
    .then(() => null)
    .catch((error: Error) => error);
  await scope.evaluate((root) => root.querySelector('[data-english-probe]')?.remove());
  expect(failure?.message, `${label} must reject injected English`).toContain(sentence);
}

test('a Swedish member sees every safety surface in Swedish', async ({ page, request }) => {
  test.setTimeout(180_000);
  const stamp = `${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  const eventTitle = `Säkerhetsfixture ${stamp}`;
  const venue = 'Drop Coffee, Stockholm';
  const description = '[PW] Svensk säkerhetsfixture.';
  const host = await register(request, 'Värd Säkerhet', { city: 'Stockholm', lang: 'sv' });
  const verified = await verifyHost(request, host.token);
  if (!verified) {
    await removeAccount(request, host);
    const message =
      'hosting requires a confirmed email; run the API with MAIL_TRANSPORT=file and set MAIL_DIR';
    if (process.env.CI) throw new Error(message);
    test.skip(true, message);
    return;
  }

  const guest = await register(request, 'Gäst Säkerhet', { city: 'Stockholm', lang: 'sv' });
  const hostUser = host.user as unknown as AccountUser;
  const guestUser = guest.user as unknown as AccountUser;
  let eventId: string | null = null;

  try {
    const startsAt = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
    const created = await request.post(`${API}/events`, {
      headers: bearer(host),
      data: {
        title: eventTitle,
        category: 'GAMES',
        startsAt,
        city: 'Stockholm',
        venue,
        imageUrl: '/assets/images/event-placeholder.png',
        description,
        joinPolicy: 'OPEN',
      },
    });
    expect(created.status(), 'create the Swedish event fixture').toBe(201);
    eventId = (await created.json()).data.id as string;

    const invite = await request.post(`${API}/invites`, {
      headers: bearer(host),
      data: { recipientId: guest.user.id, type: 'EVENT', eventId },
    });
    expect(invite.status(), 'invite the guest to the event').toBe(201);
    const inviteId = (await invite.json()).data.id as string;

    // Loading and empty chat states, rendered before the invite creates a thread.
    // A gate holds the capability response open; no fixed sleep is used.
    await useSession(page, guest);
    let releaseCapabilities!: () => void;
    const capabilitiesGate = new Promise<void>((resolve) => {
      releaseCapabilities = resolve;
    });
    await page.route(
      '**/api/v1/auth/capabilities**',
      async (route) => {
        await capabilitiesGate;
        await route.continue();
      },
      { times: 1 }
    );
    const loading = page.goto('/sv/chat');
    await expect(page.getByText('Kontrollerar inloggning...')).toBeVisible();
    await assertSwedishSurface(page.locator('main'), [], 'the chat loading state');
    await proveEnglishIsRejected(
      page.locator('main'),
      [],
      'the chat loading state',
      'Checking your account, please wait.'
    );
    releaseCapabilities();
    await loading;
    await expect(
      page.getByText('Inga samtal än. Skicka en inbjudan eller acceptera en för att chatta.')
    ).toBeVisible({ timeout: 15_000 });
    await assertSwedishSurface(page.locator('main'), [], 'the empty chat');
    await proveEnglishIsRejected(
      page.locator('main'),
      [],
      'the empty chat',
      'Your account has no conversations yet.'
    );

    const accepted = await request.patch(`${API}/invites/${inviteId}/accept`, {
      headers: bearer(guest),
    });
    expect(accepted.status(), 'accepting the event invite unlocks the chat').toBe(200);
    const conversationId = (await accepted.json()).data.conversationId as string;

    const text = `Hej! Välkommen ${stamp}`;
    const posted = await request.post(`${API}/chat/conversations/${conversationId}/messages`, {
      headers: bearer(host),
      data: { text },
    });
    expect(posted.status(), 'host writes the first message').toBe(201);

    const dynamicValues = [
      eventTitle,
      hostUser.name,
      guestUser.name,
      hostUser.city ?? '',
      guestUser.city ?? '',
      hostUser.bio ?? '',
      ...(hostUser.interests ?? []),
      ...(hostUser.languages ?? []),
      'Stockholm',
      venue,
      description,
      text,
    ];

    await page.goto('/sv/chat');
    await page.getByRole('button', { name: new RegExp(escapeRegExp(host.user.name)) }).first().click();
    const bubble = page.locator('div.rounded-2xl', { hasText: text }).last();
    await expect(bubble).toBeVisible({ timeout: 15_000 });
    const chat = page.locator('main');
    await assertSwedishSurface(chat, dynamicValues, 'the Swedish chat page');

    // The event control must stay reachable on a phone, not only on desktop.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId('chat-event-context')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Message report: Swedish title, intro, reasons, fields and actions.
    await bubble.getByRole('button', { name: 'Anmäl', exact: true }).click();
    const messageReport = page.getByRole('dialog', { name: 'Anmäl ett regelbrott' });
    await expect(messageReport).toBeVisible();
    await assertSwedishSurface(messageReport, dynamicValues, 'the message report');
    await proveEnglishIsRejected(
      messageReport,
      dynamicValues,
      'the message report',
      'Your report was sent to the safety team.'
    );
    await expect(
      messageReport.getByText(
        'Anmälan går till säkerhetsteamet. Personen får inte veta vem som anmälde.'
      )
    ).toBeVisible();
    for (const reason of [
      'Trakasserier eller hot',
      'Spam eller reklam',
      'Falsk profil',
      'Olämpat innehåll',
      'Säkerhetsrisk',
      'Annat',
    ]) {
      await expect(messageReport.getByRole('radio', { name: reason })).toBeVisible();
    }
    await expect(
      messageReport.getByPlaceholder('Vad hände? Ange gärna tid och detaljer.')
    ).toBeVisible();
    await expect(messageReport.getByRole('button', { name: 'Avbryt' })).toBeVisible();
    await expect(messageReport.getByRole('button', { name: 'Skicka anmälan' })).toBeVisible();
    await expect(messageReport.getByRole('button', { name: 'Send report' })).toHaveCount(0);

    await messageReport.getByRole('radio', { name: 'Spam eller reklam' }).check();
    await messageReport.getByRole('button', { name: 'Skicka anmälan' }).click();
    await expect(messageReport).toBeHidden();
    await expect(
      page.getByText('Anmälan mottagen. Säkerhetsteamet granskar den.').last()
    ).toBeVisible();
    const toastStack = page.getByTestId('toast-stack');
    await assertSwedishSurface(toastStack, dynamicValues, 'the report toast');
    await proveEnglishIsRejected(
      toastStack,
      dynamicValues,
      'the report toast',
      'Your report has been received.'
    );

    // 2. Member block: the native confirmation, banner, unblock and toasts.
    const blockMessage = await captureDialog(page, () =>
      page.getByRole('button', { name: 'Blockera medlem' }).click()
    );
    expect(blockMessage).toBe(
      'Blockera den här medlemmen? Meddelanden stängs av åt båda hållen.'
    );

    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Blockera medlem' }).click();
    await expect(
      page.getByText('Du har blockerat den här medlemmen. Häv blockeringen för att fortsätta.')
    ).toBeVisible();
    await assertSwedishSurface(chat, dynamicValues, 'the blocked chat');
    await proveEnglishIsRejected(
      chat,
      dynamicValues,
      'the blocked chat',
      "We couldn't load this conversation."
    );
    await expect(page.getByRole('button', { name: 'Häv blockeringen' })).toBeVisible();
    await expect(page.getByPlaceholder('Skriv ett meddelande...')).toBeHidden();
    await expect(page.getByText('Användaren blockerades.').last()).toBeVisible();
    await assertSwedishSurface(toastStack, dynamicValues, 'the block toast');

    await page.getByRole('button', { name: 'Häv blockeringen' }).click();
    await expect(
      page.getByText('Du har blockerat den här medlemmen. Häv blockeringen för att fortsätta.')
    ).toHaveCount(0);
    await expect(page.getByPlaceholder('Skriv ett meddelande...')).toBeVisible();
    await expect(page.getByText('Blockeringen togs bort.').last()).toBeVisible();
    await assertSwedishSurface(chat, dynamicValues, 'the unblocked chat');
    await assertSwedishSurface(toastStack, dynamicValues, 'the unblock toast');
    await proveEnglishIsRejected(
      toastStack,
      dynamicValues,
      'the unblock toast',
      'Something went wrong while sending the message.'
    );

    // 3. Event safety modal, reached from the conversation's event context.
    const contextEvent = page.getByTestId('chat-event-context');
    await expect(contextEvent).toContainText(eventTitle);
    await contextEvent.click();
    const eventDialog = page.getByRole('dialog').last();
    await assertSwedishSurface(eventDialog, dynamicValues, 'the event safety modal');
    await proveEnglishIsRejected(
      eventDialog,
      dynamicValues,
      'the event safety modal',
      'This event is not available right now.'
    );
    await expect(eventDialog.getByRole('button', { name: 'Blockera värd' })).toBeVisible();
    await expect(eventDialog.getByRole('button', { name: 'Anmäl evenemang' })).toBeVisible();
    await expect(eventDialog.getByRole('button', { name: 'Block host' })).toHaveCount(0);
    await expect(eventDialog.getByText('Deltagare', { exact: true })).toBeVisible();
    await expect(eventDialog.getByText('Spel & Maffia', { exact: true })).toBeVisible();
    await expect(eventDialog.getByText('GAMES', { exact: true })).toHaveCount(0);
    await expect(eventDialog.getByText('Event', { exact: true })).toHaveCount(0);

    const hostBlockMessage = await captureDialog(page, () =>
      eventDialog.getByRole('button', { name: 'Blockera värd' }).click()
    );
    expect(hostBlockMessage).toBe(
      'Blockera den här värden? Du ser inte längre profilen eller evenemangen.'
    );

    await eventDialog.getByRole('button', { name: 'Anmäl evenemang' }).click();
    const eventReport = page.getByRole('dialog', { name: 'Anmäl ett regelbrott' });
    await expect(eventReport).toBeVisible();
    await assertSwedishSurface(eventReport, dynamicValues, 'the event report');
    await proveEnglishIsRejected(
      eventReport,
      dynamicValues,
      'the event report',
      'The safety team will review your report.'
    );
    await expect(eventReport.getByText(eventTitle)).toBeVisible();
    await expect(eventReport.getByRole('button', { name: 'Skicka anmälan' })).toBeVisible();
    await expect(eventReport.getByRole('button', { name: 'Send report' })).toHaveCount(0);

    // The event-report failure must speak Swedish too.
    await page.route('**/api/v1/reports**', (route) => route.abort('failed'), { times: 1 });
    await eventReport.getByRole('button', { name: 'Skicka anmälan' }).click();
    await expect(eventReport.getByRole('alert')).toHaveText(
      'Anmälan kunde inte skickas. Försök igen.'
    );
    await assertSwedishSurface(eventReport, dynamicValues, 'the event report error');
    await proveEnglishIsRejected(
      eventReport,
      dynamicValues,
      'the event report error',
      'We could not send your report.'
    );
    await expect(page.getByTestId('toast-stack')).toContainText(
      'Anmälan kunde inte skickas.'
    );
    await assertSwedishSurface(toastStack, dynamicValues, 'the event report error toast');
    await page.unroute('**/api/v1/reports**');
    await eventReport.getByRole('button', { name: 'Stäng' }).click();

    // The Swedish event page that hosts the same event is Swedish too.
    await page.goto('/sv/events');
    await expect(page.getByText('Iranska gemenskapens evenemang i Sverige')).toBeVisible();
    await expect(page.getByText('Events in Sweden')).toHaveCount(0);
    await expect(page.getByText('Discover concerts', { exact: false })).toHaveCount(0);
    // The inline CTA is hidden at desktop; the header CTA carries the action there.
    await expect(
      page.getByRole('button', { name: /Skapa (ett nytt )?evenemang/ })
    ).toBeVisible();

    // 4. Profile safety modal, opened from the nearby member card.
    const nearby = page.waitForResponse(
      (response) =>
        response.url().includes('/api/v1/users/nearby') &&
        response.request().method() === 'GET'
    );
    await page.goto('/sv/nearby');
    await nearby.catch(() => undefined);
    await expect(page.getByText('Närhetsradar 50 km')).toBeVisible();
    await expect(page.getByText('50 km proximity radar')).toHaveCount(0);
    await expect(page.getByText('Find Iranian community members', { exact: false })).toHaveCount(0);
    const card = page.getByTestId('nearby-card').filter({ hasText: host.user.name }).first();
    await expect(card).toBeVisible({ timeout: 15_000 });
    await card.getByRole('button').first().click();

    const profile = page.getByRole('dialog', { name: host.user.name });
    await assertSwedishSurface(profile, dynamicValues, 'the profile safety modal');
    await proveEnglishIsRejected(
      profile,
      dynamicValues,
      'the profile safety modal',
      'This member has hidden their profile.'
    );
    await expect(profile.getByRole('button', { name: 'Anmäl profil' })).toBeVisible();
    await expect(profile.getByRole('button', { name: 'Blockera', exact: true })).toBeVisible();
    await expect(profile.getByRole('button', { name: 'Report profile' })).toHaveCount(0);

    const profileBlockMessage = await captureDialog(page, () =>
      profile.getByRole('button', { name: 'Blockera', exact: true }).click()
    );
    expect(profileBlockMessage).toBe(
      'Blockera den här medlemmen? Du ser inte längre profilen eller meddelandena.'
    );

    await profile.getByRole('button', { name: 'Anmäl profil' }).click();
    const profileReport = page.getByRole('dialog', { name: 'Anmäl ett regelbrott' });
    await expect(profileReport).toBeVisible();
    await assertSwedishSurface(profileReport, dynamicValues, 'the profile report');
    await proveEnglishIsRejected(
      profileReport,
      dynamicValues,
      'the profile report',
      'We could not send your report to the safety team.'
    );
    await expect(profileReport.getByRole('button', { name: 'Skicka anmälan' })).toBeVisible();
    await expect(profileReport.getByRole('button', { name: 'Avbryt' })).toBeVisible();

    // The failure path must speak Swedish too: cut the report request once and
    // read the inline error the panel renders.
    await page.route('**/api/v1/reports**', (route) => route.abort('failed'), { times: 1 });
    await profileReport.getByRole('button', { name: 'Skicka anmälan' }).click();
    await expect(profileReport.getByRole('alert')).toHaveText(
      'Anmälan kunde inte skickas. Försök igen.'
    );
    await assertSwedishSurface(profileReport, dynamicValues, 'the profile report error');
    await proveEnglishIsRejected(
      profileReport,
      dynamicValues,
      'the profile report error',
      'Something went wrong with your report.'
    );
    await page.unroute('**/api/v1/reports**');
    await profileReport.getByRole('button', { name: 'Stäng' }).click();

    // A chat event that no longer exists must explain itself in Swedish, not
    // leave a dead button or open an empty modal.
    await page.route('**/api/v1/chat/conversations**', async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { data?: Array<{ eventId?: string | null }> };
      if (body.data?.[0]) {
        body.data[0].eventId = '00000000-0000-4000-8000-000000000000';
      }
      await route.fulfill({ response, json: body });
    });
    await page.goto('/sv/chat');
    const deadContext = page.getByTestId('chat-event-context');
    await expect(deadContext).toBeVisible({ timeout: 15_000 });
    await deadContext.click();
    await expect(
      page.getByText('Evenemanget kunde inte öppnas. Försök igen.').last()
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const deadToast = page.getByTestId('toast-stack');
    await assertSwedishSurface(deadToast, dynamicValues, 'the missing-event toast');
    await proveEnglishIsRejected(
      deadToast,
      dynamicValues,
      'the missing-event toast',
      'This event could not be found.'
    );
    await page.unroute('**/api/v1/chat/conversations**');

    // Cancel the fixture only after every assertion passed. Global teardown
    // hard-deletes it when DATABASE_URL is set (the documented suite setup);
    // without that access it stays a cancelled fixture card, so run teardown
    // to keep the public feed clean.
    await cancelSeededEvent(request, host, eventId);
    eventId = null;
  } finally {
    if (eventId) await cancelSeededEvent(request, host, eventId);
    await removeAccount(request, guest);
    // Keep the host until global teardown. Its reserved email is how teardown
    // finds and hard-deletes the event; a soft-deleted host hides the event
    // behind a null email and leaves an English fixture in the public feed.
  }
});
