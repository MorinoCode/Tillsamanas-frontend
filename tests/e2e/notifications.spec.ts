import { expect, test, type APIRequestContext } from '@playwright/test';
import { API, bearer, register, useSession, type Account } from './support/accounts';
import { deleteMember } from './support/session';

const READ_FAILED =
  'Could not update the notification. Check your connection and try again.';

const BELL = {
  en: 'Notifications',
  fa: 'اعلان‌ها',
  sv: 'Aviseringar',
} as const;

async function sendPlan(
  request: APIRequestContext,
  sender: Account,
  recipientId: string,
  note: string
): Promise<void> {
  const response = await request.post(`${API}/invites`, {
    headers: bearer(sender),
    data: {
      recipientId,
      type: 'PLAN',
      planType: 'FIKA',
      planWhen: 'Tomorrow afternoon',
      planLocation: 'Drop Coffee, Stockholm',
      planNote: note,
    },
  });
  expect(response.status(), 'create a real plan invitation').toBe(201);
}

function readPath(url: string): string {
  return new URL(url).pathname;
}

test('a member reads one notification at a time and the server keeps the result', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const sender = await register(request, 'Notice one', { city: 'Stockholm' });
  const secondSender = await register(request, 'Notice two', { city: 'Stockholm' });
  const member = await register(request, 'Notice member', { city: 'Stockholm' });

  try {
    await sendPlan(request, sender, member.user.id, 'First real notice');
    await sendPlan(request, secondSender, member.user.id, 'Second real notice');

    await useSession(page, member);
    await page.goto('/en/invites');
    const bell = page.getByRole('button', { name: BELL.en });
    await expect(bell).toContainText('2');

    let readAllRequests = 0;
    let readRequests = 0;
    page.on('request', (candidate) => {
      const path = readPath(candidate.url());
      if (
        candidate.method() === 'POST' &&
        path === '/api/v1/notifications/read-all'
      ) {
        readAllRequests += 1;
      }
      if (
        candidate.method() === 'PATCH' &&
        /^\/api\/v1\/notifications\/[^/]+\/read$/.test(path)
      ) {
        readRequests += 1;
      }
    });

    // Opening the inbox is a read of the list, not of every unseen row.
    await page.setViewportSize({ width: 375, height: 900 });
    await bell.click();
    const panel = page.locator('#notifications-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('role', 'region');
    await expect(bell).toContainText('2');
    expect(readAllRequests, 'opening the bell must not mark everything read').toBe(0);

    // A real 500 leaves the row unread, keeps the panel open and announces the
    // failure once, inside the panel. No toast or global connection banner.
    await page.route('**/api/v1/notifications/*/read', async (route) => {
      if (route.request().method() !== 'PATCH') return route.continue();
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Temporary failure' }),
      });
    });
    const failed = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        /^\/api\/v1\/notifications\/[^/]+\/read$/.test(readPath(response.url()))
    );
    const firstUnread = panel
      .getByRole('link', { name: /Unread: .*invited you/ })
      .first();
    await firstUnread.focus();
    await page.keyboard.press('Enter');
    expect((await failed).status(), 'the failed read is surfaced').toBe(500);

    const alert = panel.getByRole('alert');
    await expect(alert).toHaveText(READ_FAILED);
    await expect(alert).toBeFocused();
    await expect(panel).toBeVisible();
    await expect(page).toHaveURL(/\/en\/invites$/);
    await expect(bell).toContainText('2');
    await expect(panel.getByRole('link', { name: /Unread: .*invited you/ })).toHaveCount(
      2
    );
    await expect(page.getByTestId('connection-notice')).toHaveCount(0);
    expect(readRequests, 'one attempt for one keyboard activation').toBe(1);

    await page.unroute('**/api/v1/notifications/*/read');
    await page.setViewportSize({ width: 1280, height: 900 });

    // Retrying the same row commits it, closes the inbox and decrements the bell.
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        /^\/api\/v1\/notifications\/[^/]+\/read$/.test(readPath(response.url()))
    );
    await panel
      .getByRole('link', { name: /Unread: .*invited you/ })
      .first()
      .click();
    expect((await saved).status(), 'the durable read returns 200').toBe(200);
    await expect(panel).toBeHidden();
    await expect(bell).toContainText('1');
    await expect(page.locator('main h1')).toBeFocused();

    const afterOne = await request.get(`${API}/notifications`, {
      headers: bearer(member),
    });
    const onePage = await afterOne.json();
    expect(onePage.unreadCount).toBe(1);
    expect(onePage.data.filter((item: { readAt: string | null }) => !item.readAt)).toHaveLength(
      1
    );

    // The second unread row commits independently and clears the bell. It also
    // crosses pages, so the destination heading must take focus after routing.
    await page.goto('/en/events');
    await expect(bell).toContainText('1');
    await bell.click();
    await expect(panel).toBeVisible();
    const lastUnread = panel.getByRole('link', { name: /Unread:/ }).first();
    const secondSaved = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        /^\/api\/v1\/notifications\/[^/]+\/read$/.test(readPath(response.url()))
    );
    await lastUnread.click();
    expect((await secondSaved).status(), 'the second read is durable').toBe(200);
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/en\/invites$/);
    await expect(page.locator('main h1')).toBeFocused();
    await expect(bell).not.toContainText('1');
    await expect(bell).not.toHaveAttribute('aria-describedby');
    await expect(bell.locator('span[aria-hidden="true"]')).toHaveCount(0);

    const afterAll = await request.get(`${API}/notifications`, {
      headers: bearer(member),
    });
    const allPage = await afterAll.json();
    expect(allPage.unreadCount).toBe(0);
    expect(
      allPage.data.every((item: { readAt: string | null }) => Boolean(item.readAt))
    ).toBe(true);

    // The list is not just an in-memory flag: a reload starts from the server.
    await page.reload();
    await expect(bell).toBeVisible();
    await expect(bell).not.toContainText('1');
    await expect(bell).not.toHaveAttribute('aria-describedby');
    await expect(bell.locator('span[aria-hidden="true"]')).toHaveCount(0);
    await bell.click();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('link', { name: /Unread:/ })).toHaveCount(0);

    // Opening an already-read row is navigation only, not another write.
    const beforeReadClick = readRequests;
    await panel.getByRole('link', { name: /invited you/ }).first().click();
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/en\/invites$/);
    await expect(page.locator('main h1')).toBeFocused();
    expect(readRequests).toBe(beforeReadClick);
  } finally {
    await deleteMember(request, sender.user.email);
    await deleteMember(request, secondSender.user.email);
    await deleteMember(request, member.user.email);
  }
});

test('the notification inbox fits fa, sv and en at 375, 768, 1280 and 1440', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const sender = await register(request, 'Notice layout sender', {
    city: 'Stockholm',
  });
  const member = await register(request, 'Notice layout member', {
    city: 'Stockholm',
  });

  try {
    await sendPlan(request, sender, member.user.id, 'Layout notification');
    await useSession(page, member);

    for (const lang of ['en', 'fa', 'sv'] as const) {
      await page.goto(`/${lang}/invites`);
      const bell = page.getByRole('button', { name: BELL[lang] });
      await expect(bell).toBeVisible();
      await bell.click();
      const panel = page.locator('#notifications-panel');
      await expect(panel).toBeVisible();
      await expect(panel).toHaveAttribute('role', 'region');
      await expect(panel).toHaveAccessibleName(BELL[lang]);

      for (const width of [375, 768, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(panel).toBeVisible();

        const box = await panel.boundingBox();
        expect(box, `the ${lang} inbox has a box at ${width}`).not.toBeNull();
        expect(box!.x, `the ${lang} inbox starts inside ${width}`).toBeGreaterThanOrEqual(
          0
        );
        expect(
          box!.x + box!.width,
          `the ${lang} inbox ends inside ${width}`
        ).toBeLessThanOrEqual(width + 0.5);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth
          ),
          `no horizontal overflow at ${lang}/${width}`
        ).toBeLessThanOrEqual(0);

        const row = panel.getByRole('link').first();
        expect(
          (await row.boundingBox())!.height,
          `notification row target at ${lang}/${width}`
        ).toBeGreaterThanOrEqual(44);
        const markAll = panel.getByRole('button').first();
        await expect
          .poll(
            async () => (await markAll.boundingBox())?.height ?? 0,
            { message: `bulk-read target at ${lang}/${width}` }
          )
          .toBeGreaterThanOrEqual(44);
      }
    }
  } finally {
    await deleteMember(request, sender.user.email);
    await deleteMember(request, member.user.email);
  }
});
