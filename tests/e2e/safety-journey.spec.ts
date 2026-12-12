import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type APIRequestContext, type BrowserContext } from '@playwright/test';
import {
  API,
  PASSWORD,
  bearer,
  deleteAccounts,
  register,
  useSession,
  type Account,
} from './support/accounts';
import { createEventFixture, searchEventCard } from './support/events';
import { waitForAppealToken } from './support/mail';
import {
  moderatorSession,
  reauthenticate,
  type ModeratorFixture,
} from './support/moderator';
import { verifyHost } from './verify-host';

const API_ORIGIN = new URL(API).origin;
const MODERATOR_PASSWORD = 'Playwright-mod-1!';

/**
 * The shared moderator slots are owned by the console suite. This journey needs
 * its own fixed enrollment so a parallel worker cannot rotate the same TOTP
 * secret, so it keeps the small enrollment helper private to this spec.
 */
function enrollJourneyModerator(): ModeratorFixture {
  const worker = process.env.TEST_PARALLEL_INDEX ?? process.env.TEST_WORKER_INDEX ?? '0';
  const email = `playwright.moderator.safety-journey.w${worker}@example.test`;
  const backendDir = path.resolve(process.cwd(), '..', 'backend');
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const output = execFileSync(npx, ['tsx', 'scripts/create-moderator.ts'], {
    cwd: backendDir,
    env: {
      ...process.env,
      MODERATOR_EMAIL: email,
      MODERATOR_PASSWORD,
      MODERATOR_NAME: 'Safety journey moderator',
      MODERATOR_ROTATE_MFA: '1',
    },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 60_000,
    shell: process.platform === 'win32',
  });
  const uri = /Authenticator URI:\s*(\S+)/.exec(output)?.[1];
  const secret = uri ? new URL(uri).searchParams.get('secret') : null;
  if (!secret) throw new Error(`create-moderator did not return a TOTP secret for ${email}`);
  return { email, password: MODERATOR_PASSWORD, secret };
}

async function deleteHostWithFreshSession(
  request: APIRequestContext,
  host: Account
): Promise<void> {
  const login = await request.post(`${API}/auth/login`, {
    data: { email: host.user.email, password: PASSWORD },
  });
  if (login.status() !== 200) return;
  const token = (await login.json()).data.token as string;
  await request
    .delete(`${API}/users/me`, {
      headers: { authorization: `Bearer ${token}` },
      data: { password: PASSWORD, lang: 'en' },
    })
    .catch(() => undefined);
}

/**
 * One member reports a private event. A moderator reads the redacted evidence,
 * hides the event and suspends the host. The reporter sees the outcome in the
 * bell; the host uses the signed suspension mail to appeal, the moderator
 * accepts it, the event is restored, and the host can sign in again.
 */
test('a report survives moderation, appeal and restoration', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(240_000);
  const stamp = Date.now();
  const title = `Safety journey event ${stamp}`;
  const privateVenue = `Private safety venue ${stamp}`;
  const privateDetails = `Private safety door ${stamp}`;
  const accounts: Account[] = [];
  let targetContext: BrowserContext | undefined;
  let host: Account | undefined;

  try {
    host = await register(request, 'Safety journey host', { city: 'Stockholm' });
    accounts.push(host);
    expect(await verifyHost(request, host.token), 'the host is verified').toBe(true);
    const reporter = await register(request, 'Safety journey reporter', {
      city: 'Stockholm',
    });
    accounts.push(reporter);
    const event = await createEventFixture(request, host, title, {
      joinPolicy: 'APPROVAL',
      privateVenue,
      privateDetails,
    });

    await useSession(page, reporter);
    await page.goto('/en/events');
    const card = await searchEventCard(page, title);
    await card.getByRole('button', { name: title, exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toBeVisible();
    await detail.getByRole('button', { name: 'Report event', exact: true }).click();

    const reportDialog = page.getByRole('dialog', { name: 'Report a violation' });
    await expect(reportDialog).toBeVisible();
    await reportDialog
      .getByPlaceholder('What happened? Include time and details if you can.')
      .fill('This private event looks unsafe.');
    const reportResponse = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/reports'
    );
    await reportDialog.getByRole('button', { name: 'Send report' }).click();
    const reportAnswer = await reportResponse;
    expect(reportAnswer.status(), 'the member report is stored').toBe(201);
    const reportId = (await reportAnswer.json()).data.id as string;
    await expect(reportDialog).toBeHidden();
    await expect(
      page.getByText('Report received. The safety team will review it.').last()
    ).toBeVisible();

    const moderator = enrollJourneyModerator();
    const moderatorToken = await moderatorSession(request, moderator);
    await reauthenticate(request, moderatorToken, moderator);
    const moderationHeaders = { authorization: `Bearer ${moderatorToken}` };

    // Evidence is available only through the audited moderation endpoint, and
    // a reporter who is not an approved guest never receives the private fields.
    const evidence = await request.get(
      `${API}/moderation/reports/${reportId}/evidence`,
      { headers: moderationHeaders }
    );
    expect(evidence.status(), 'the moderator reads the evidence').toBe(200);
    const evidenceData = (await evidence.json()).data.evidence as {
      event?: { privateVenue?: string | null; privateDetails?: string | null };
    };
    expect(evidenceData.event, 'the snapshot contains the reported event').toBeTruthy();
    expect(evidenceData.event?.privateVenue).toBeNull();
    expect(evidenceData.event?.privateDetails).toBeNull();
    expect(JSON.stringify(evidenceData)).not.toContain(privateVenue);
    expect(JSON.stringify(evidenceData)).not.toContain(privateDetails);

    // One real moderation decision hides the event and suspends its host. The
    // reporter's outcome notice is a side effect of this same decision.
    const resolved = await request.post(
      `${API}/moderation/reports/${reportId}/resolve`,
      {
        headers: moderationHeaders,
        data: {
          note: 'Confirmed safety issue.',
          hideTarget: true,
          suspendUserId: host.user.id,
          suspensionDays: 3,
          suspensionReason: 'Safety journey fixture',
        },
      }
    );
    expect(resolved.status(), 'the moderator resolves the report').toBe(200);

    const hidden = await request.get(`${API}/events/${event.id}`, {
      headers: bearer(reporter),
    });
    expect(hidden.status(), 'the hidden event is no longer readable').toBe(404);

    await page.goto('/en/events');
    const bell = page.getByRole('button', { name: 'Notifications' });
    await bell.click();
    await expect(
      page.getByText('Your report was reviewed and action was taken').first()
    ).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press('Escape');

    const appealToken = await waitForAppealToken(host.user.email);
    if (!appealToken) {
      const message =
        'the suspension email is only readable when the API runs with MAIL_TRANSPORT=file and MAIL_DIR';
      if (process.env.CI) throw new Error(message);
      test.skip(true, message);
    }

    targetContext = await browser.newContext();
    const targetPage = await targetContext.newPage();
    await targetPage.goto(
      `${API_ORIGIN}/api/v1/appeals?token=${encodeURIComponent(appealToken!)}`
    );
    await expect(
      targetPage.getByRole('heading', {
        name: 'Request a review of an account restriction',
      })
    ).toBeVisible();
    await targetPage.locator('#message').fill('I believe this restriction is wrong.');
    const appealResponse = targetPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/appeals'
    );
    await targetPage.getByRole('button', { name: 'Submit request' }).click();
    expect((await appealResponse).status(), 'the member submits the appeal').toBe(303);
    await expect(
      targetPage
        .locator('[role="status"]')
        .filter({ hasText: 'Your request is waiting for review' })
    ).toContainText('I believe this restriction is wrong.');

    const pendingAppeals = await request.get(`${API}/moderation/appeals?status=PENDING`, {
      headers: moderationHeaders,
    });
    expect(pendingAppeals.status()).toBe(200);
    const appealRows = (await pendingAppeals.json()).data as Array<{
      id: string;
      userId: string;
    }>;
    const appeal = appealRows.find((row) => row.userId === host!.user.id);
    expect(appeal, 'the appeal is in the moderator queue').toBeTruthy();

    const accepted = await request.post(
      `${API}/moderation/appeals/${appeal!.id}/accept`,
      {
        headers: moderationHeaders,
        data: { note: 'Appeal accepted after review.' },
      }
    );
    expect(accepted.status(), 'the moderator accepts the appeal').toBe(200);

    const restored = await request.post(`${API}/moderation/events/${event.id}/restore`, {
      headers: moderationHeaders,
    });
    expect(restored.status(), 'the moderator restores the event').toBe(200);

    // The restored member can sign in with the password again, from a clean
    // browser context that does not share the reporter's local storage.
    await targetPage.goto('/en/auth/login');
    await targetPage.locator('#login-email').fill(host.user.email);
    await targetPage.locator('#login-password').fill(PASSWORD);
    await targetPage
      .locator('#main-content')
      .getByRole('button', { name: 'Sign In', exact: true })
      .click();
    await expect(targetPage).toHaveURL(/\/en\/events/, { timeout: 20_000 });
    await expect(
      targetPage.getByRole('button', { name: new RegExp(host.user.name) })
    ).toBeVisible({ timeout: 20_000 });

    await page.goto('/en/events');
    const restoredCard = await searchEventCard(page, title);
    await expect(restoredCard).toBeVisible();
  } finally {
    await targetContext?.close();
    if (host) await deleteHostWithFreshSession(request, host);
    await deleteAccounts(
      request,
      accounts.filter((account) => account.user.id !== host?.user.id)
    );
  }
});
