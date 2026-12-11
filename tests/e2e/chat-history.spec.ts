import { expect, test } from '@playwright/test';
import { register, useSession } from './support/accounts';
import { postMessage, unlockConversation } from './support/chat';

/**
 * The API returns the newest 50 messages and a cursor for the page before it.
 * A thread with more history must load that page from the visible control, not
 * only from the API. The 30/minute per-user send limit is why the fixture
 * alternates senders: 26 + 26 rows fill two pages without hitting it.
 */
test('the thread loads the page before the newest 50', async ({ page, request }) => {
  const sender = await register(request, 'History sender', { city: 'Stockholm' });
  const recipient = await register(request, 'History recipient', { city: 'Stockholm' });
  const conversationId = await unlockConversation(request, sender, recipient);

  const oldestText = `Oldest message ${Date.now()}`;
  for (let index = 0; index < 26; index += 1) {
    await postMessage(
      request,
      conversationId,
      sender,
      index === 0 ? oldestText : `older history ${index}`
    );
    await postMessage(request, conversationId, recipient, `reply history ${index}`);
  }

  await useSession(page, recipient);
  await page.goto('/en/chat');

  const threadButton = page.getByRole('button', { name: new RegExp(sender.user.name) }).first();
  await expect(threadButton).toBeVisible();
  await threadButton.click();

  // The newest row is on the first page; the oldest row is not.
  await expect(page.getByText('reply history 25', { exact: true }).last()).toBeVisible();
  await expect(page.getByText(oldestText, { exact: true })).toHaveCount(0);

  const olderPage = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      response.url().includes(`/chat/conversations/${conversationId}/messages?`) &&
      response.url().includes('limit=50') &&
      response.url().includes('before=')
  );
  await page.getByRole('button', { name: 'Load older messages' }).click();
  expect((await olderPage).status(), 'the control fetches the cursor page').toBe(200);

  await expect(page.getByText(oldestText, { exact: true })).toBeVisible();
  // No cursor remains after the first page, so the control disappears.
  await expect(page.getByRole('button', { name: 'Load older messages' })).toHaveCount(0);
});
