import { expect, test } from '@playwright/test';
import { API, bearer, register, useSession } from './support/accounts';
import { unlockConversation } from './support/chat';

/**
 * Chat is gated by an accepted invitation. The API authorization is covered,
 * but the member's real journey - accept an invite, open the thread, send a
 * message - had no browser test. This uses the real invite and chat endpoints.
 */
test('an accepted plan unlocks the chat and a sent message reaches the thread', async ({
  page,
  request,
}) => {
  const sender = await register(request, 'Chat sender', { city: 'Stockholm' });
  const recipient = await register(request, 'Chat recipient', { city: 'Stockholm' });

  const conversationId = await unlockConversation(request, sender, recipient);

  await useSession(page, recipient);
  const conversations = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/chat/conversations') &&
      response.request().method() === 'GET'
  );
  await page.goto('/en/chat');
  await conversations.catch(() => undefined);

  const threadButton = page.getByRole('button', { name: new RegExp(sender.user.name) }).first();
  await expect(threadButton).toBeVisible();
  await threadButton.click();

  const input = page.getByPlaceholder('Type a message...');
  await expect(input).toBeVisible();
  const text = `Hello from the browser ${Date.now()}`;
  await input.fill(text);
  const sent = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /\/chat\/conversations\/[^/]+\/messages$/.test(new URL(response.url()).pathname)
  );
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  expect((await sent).status(), 'the browser posts the message to the API').toBe(201);
  // The conversation list also shows the latest message as a preview; the
  // bubble is the last match and the one this journey is about.
  await expect(page.getByText(text, { exact: true }).last()).toBeVisible();

  // The rendered bubble must match the durable row, not just local state.
  const messages = await request.get(
    `${API}/chat/conversations/${conversationId}/messages`,
    { headers: bearer(recipient) }
  );
  expect(messages.status()).toBe(200);
  const payload = (await messages.json()).data as {
    messages: Array<{ text: string; isFromCurrentUser: boolean }>;
  };
  expect(
    payload.messages.some((row) => row.text === text && row.isFromCurrentUser)
  ).toBe(true);
});
