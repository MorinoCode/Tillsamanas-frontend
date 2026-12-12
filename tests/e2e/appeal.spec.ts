import { expect, test } from '@playwright/test';
import { API, PASSWORD, register } from './support/accounts';
import { waitForAppealToken } from './support/mail';
import {
  API_ORIGIN,
  enrollModerator,
  moderatorSession,
  reauthenticate,
} from './support/moderator';

/**
 * A suspension revokes every session, so the signed mail link is the member's
 * capability. This journey proves the server-rendered form rejects bad input
 * with the text preserved, stores one request, shows it after reload and in a
 * second browser, refuses a stale second tab without replacing it, and finally
 * reflects the moderator's decision.
 */
test('a suspended member files one durable appeal with the mail capability', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const moderator = enrollModerator('appeal-journey');
  const member = await register(request, 'Appeal journey member', {
    city: 'Stockholm',
  });
  const moderatorToken = await moderatorSession(request, moderator);
  const moderatorHeaders = { authorization: `Bearer ${moderatorToken}` };
  await reauthenticate(request, moderatorToken, moderator);

  const suspended = await request.post(`${API}/moderation/users/${member.user.id}/suspend`, {
    headers: moderatorHeaders,
    data: { days: 3, reason: 'Appeal journey fixture' },
  });
  expect(suspended.status(), 'suspend the journey member').toBe(200);

  const appealToken = await waitForAppealToken(member.user.email);
  if (!appealToken) {
    const message =
      'the suspension email is only readable when the API runs with MAIL_TRANSPORT=file and MAIL_DIR';
    if (process.env.CI) throw new Error(message);
    test.skip(true, message);
  }

  const appealUrl = `${API_ORIGIN}/api/v1/appeals?token=${encodeURIComponent(
    appealToken!
  )}&lang=en`;
  const originalMessage =
    'I believe this restriction is wrong. ' +
    'This account follows the community rules. '.repeat(12);
  const staleMessage = 'This second tab must not replace the first request.';

  const formContext = await browser.newContext();
  const secondContext = await browser.newContext();
  const validationPage = await formContext.newPage();
  const pendingPage = await formContext.newPage();
  const stalePage = await formContext.newPage();

  try {
    await validationPage.setViewportSize({ width: 375, height: 900 });
    await validationPage.goto(appealUrl);
    await expect(
      validationPage.getByRole('heading', {
        name: 'Request a review of an account restriction',
      })
    ).toBeVisible();
    await expect(validationPage.getByText('Appeal journey fixture')).toBeVisible();
    await expect(validationPage.getByLabel('Your explanation')).toBeVisible();
    expect(
      await validationPage
        .getByRole('button', { name: 'Submit request' })
        .evaluate((button) => button.getBoundingClientRect().height),
      'the primary action is a touch target at 375'
    ).toBeGreaterThanOrEqual(44);

    // Bypass only the browser's own minlength check to prove the server repeats
    // validation, preserves the text and focuses the one failed field.
    await validationPage
      .locator('form')
      .evaluate((form) => form.setAttribute('novalidate', ''));
    await validationPage.getByLabel('Your explanation').fill('short');
    const refused = validationPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/appeals'
    );
    await validationPage.getByRole('button', { name: 'Submit request' }).click();
    expect((await refused).status()).toBe(400);
    await expect(validationPage.getByRole('alert')).toContainText(
      'between 10 and 2000 characters'
    );
    const explanation = validationPage.getByLabel('Your explanation');
    await expect(explanation).toHaveValue('short');
    await expect(explanation).toHaveAttribute('aria-invalid', 'true');
    await expect(explanation).toHaveAttribute('aria-describedby', 'message-error');
    await expect(explanation).toBeFocused();

    // Three pages hold the same capability. The stale tab was loaded before the
    // successful submit, exactly like a second tab left open.
    await stalePage.goto(appealUrl);
    await pendingPage.goto(appealUrl);
    await pendingPage.getByLabel('Your explanation').fill(originalMessage);
    const created = pendingPage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/appeals'
    );
    await pendingPage.getByRole('button', { name: 'Submit request' }).click();
    expect((await created).status(), 'the first appeal is stored').toBe(303);

    const status = pendingPage.locator('[role="status"]');
    await expect(status).toBeVisible();
    await expect(status).toContainText('Your request is waiting for review');
    await expect(status).toContainText(originalMessage);
    await expect(status).toContainText('Appeal journey fixture');
    await expect(status).toBeFocused();
    const submitted = status.locator('p.meta').filter({ hasText: 'Submitted' }).locator('time');
    const firstTimestamp = await submitted.getAttribute('datetime');
    expect(firstTimestamp, 'the pending row exposes its timestamp').toBeTruthy();
    expect(Number.isNaN(Date.parse(firstTimestamp!))).toBe(false);

    // The stale form is a duplicate. It must show the first stored request, not
    // a silent no-op and not the second text.
    await stalePage.getByLabel('Your explanation').fill(staleMessage);
    const duplicate = stalePage.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/v1/appeals'
    );
    await stalePage.getByRole('button', { name: 'Submit request' }).click();
    expect((await duplicate).status(), 'the duplicate is refused').toBe(303);
    const duplicateNotice = stalePage.locator('[role="alert"]');
    await expect(duplicateNotice).toContainText(
      'You already have a request waiting for review'
    );
    await expect(duplicateNotice).toContainText(originalMessage);
    await expect(duplicateNotice).not.toContainText(staleMessage);
    await expect(stalePage.locator('form')).toHaveCount(0);

    // The 303 landed on a GET URL, so reload reads the same DB row instead of
    // repeating the POST. A separate browser context reads it too.
    await pendingPage.reload();
    const reloadedStatus = pendingPage.locator('[role="status"]');
    await expect(reloadedStatus).toContainText(originalMessage);
    await expect(
      reloadedStatus.locator('p.meta').filter({ hasText: 'Submitted' }).locator('time')
    ).toHaveAttribute('datetime', firstTimestamp!);

    const otherSession = await secondContext.newPage();
    await otherSession.goto(appealUrl);
    await expect(otherSession.locator('[role="status"]')).toContainText(originalMessage);

    // The pending page stays inside every supported width and in RTL Swedish and
    // Persian, whose copy is the longest.
    for (const width of [375, 768, 1280, 1440]) {
      await pendingPage.setViewportSize({ width, height: 900 });
      await expect(pendingPage.locator('[role="status"]')).toBeVisible();
      expect(
        await pendingPage.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        ),
        `the pending page has no horizontal overflow at ${width}`
      ).toBeLessThanOrEqual(0);
    }
    const localizedHeading = {
      fa: 'درخواست بازبینی محدودیت حساب',
      sv: 'Begär omprövning av kontobegränsning',
    } as const;
    for (const lang of ['fa', 'sv'] as const) {
      const localizedUrl = new URL(appealUrl);
      localizedUrl.searchParams.set('lang', lang);
      for (const width of [375, 768, 1280, 1440]) {
        await otherSession.setViewportSize({ width, height: 900 });
        await otherSession.goto(localizedUrl.toString());
        await expect(otherSession.locator('[role="status"]')).toBeVisible();
        await expect(otherSession.locator('html')).toHaveAttribute('lang', lang);
        await expect(otherSession.locator('html')).toHaveAttribute(
          'dir',
          lang === 'fa' ? 'rtl' : 'ltr'
        );
        await expect(
          otherSession.getByRole('heading', { name: localizedHeading[lang] })
        ).toBeVisible();
        expect(
          await otherSession.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
          ),
          `the ${lang} pending page has no horizontal overflow at ${width}`
        ).toBeLessThanOrEqual(0);
      }
    }

    // An unrelated or damaged link is a clear terminal page, not a form.
    const invalid = await secondContext.newPage();
    const invalidResponse = await invalid.goto(
      `${API_ORIGIN}/api/v1/appeals?token=invalid&lang=en`
    );
    expect(invalidResponse?.status()).toBe(404);
    await expect(invalid.getByText('This link is not valid or has expired.')).toBeVisible();

    // Reviewer handling is durable too: accept removes the suspension and the
    // old capability stops showing a form.
    const queue = await request.get(`${API}/moderation/appeals?status=PENDING`, {
      headers: moderatorHeaders,
    });
    expect(queue.status()).toBe(200);
    const appeal = (
      (await queue.json()).data as Array<{ id: string; userId: string }>
    ).find((row) => row.userId === member.user.id);
    expect(appeal, 'the request is in the moderator queue').toBeTruthy();
    const accepted = await request.post(
      `${API}/moderation/appeals/${appeal!.id}/accept`,
      { headers: moderatorHeaders, data: { note: 'Appeal journey accepted.' } }
    );
    expect(accepted.status(), 'the moderator accepts the appeal').toBe(200);

    const lifted = await otherSession.goto(appealUrl);
    expect(lifted?.status()).toBe(409);
    await expect(
      otherSession.getByText(
        'This link only applies to an account that is currently restricted.'
      )
    ).toBeVisible();

    const login = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: PASSWORD },
    });
    expect(login.status(), 'the lifted member can sign in').toBe(200);
  } finally {
    await formContext.close();
    await secondContext.close();
    // The account must be deleted even when an assertion failed before the
    // moderator accepted the appeal. Lift first if the old session cannot sign in.
    let login = await request.post(`${API}/auth/login`, {
      data: { email: member.user.email, password: PASSWORD },
    });
    if (!login.ok()) {
      await request
        .post(`${API}/moderation/users/${member.user.id}/unsuspend`, {
          headers: moderatorHeaders,
        })
        .catch(() => undefined);
      login = await request.post(`${API}/auth/login`, {
        data: { email: member.user.email, password: PASSWORD },
      });
    }
    if (login.ok()) {
      const token = (await login.json()).data.token as string;
      await request.delete(`${API}/users/me`, {
        headers: { authorization: `Bearer ${token}` },
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
