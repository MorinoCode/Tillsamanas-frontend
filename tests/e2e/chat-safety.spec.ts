import { expect, test } from '@playwright/test';
import { API, bearer, register, useSession } from './support/accounts';
import { postMessage, unlockConversation } from './support/chat';
import { readStoredReport } from './support/report';

/**
 * Safety from inside a chat, through the app's own controls.
 *
 * A member opens a thread, reports the other person's message, blocks that
 * member, sees the thread close, then unblocks and uses it again. The report row
 * is read back from the API's database and the block from the member's own
 * server-side block list, so optimistic client state cannot make this pass.
 */
test('a member reports a chat message, blocks the sender and unblocks them', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const reporter = await register(request, 'Safety reporter', { city: 'Stockholm' });
  const peer = await register(request, 'Safety peer', { city: 'Stockholm' });

  // Fixture only: an accepted plan unlocks the gated thread (chat.spec covers
  // the gate itself) and the other member writes first. Everything after this
  // point is driven through the UI.
  const conversationId = await unlockConversation(request, reporter, peer);
  const text = `Unkind message ${Date.now()}`;
  const messageId = await postMessage(request, conversationId, peer, text);

  await useSession(page, reporter);
  await page.goto('/en/chat');
  await page.getByRole('button', { name: new RegExp(peer.user.name) }).first().click();
  // The conversation list preview repeats the text, so scope to the bubble.
  const bubble = page.locator('div.rounded-2xl', { hasText: text }).last();
  await expect(bubble).toBeVisible({ timeout: 15_000 });

  // 1. Report the message from the bubble's own action.
  await bubble.getByRole('button', { name: 'Report', exact: true }).click();

  const dialog = page.getByRole('dialog', { name: 'Report a violation' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(text, { exact: true })).toBeVisible();
  await dialog.getByRole('radio', { name: 'Spam or advertising' }).check();
  await dialog
    .getByPlaceholder('What happened? Include time and details if you can.')
    .fill('Repeated advertising in a private chat.');

  const reportRequest = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /\/api\/v1\/reports$/.test(new URL(response.url()).pathname)
  );
  await dialog.getByRole('button', { name: 'Send report' }).click();
  const reportResponse = await reportRequest;
  expect(reportResponse.status(), 'the browser sends the report').toBe(201);
  const reportId = (await reportResponse.json()).data.id as string;
  await expect(dialog).toBeHidden();
  // The toast text also feeds an sr-only live region; the card is the visible copy.
  await expect(
    page.getByText('Report received. The safety team will review it.').last()
  ).toBeVisible();

  // The durable row is read back from the API's own database, not the toast.
  expect(readStoredReport(reportId), 'the report is stored on the server').toMatchObject({
    id: reportId,
    targetType: 'MESSAGE',
    targetId: messageId,
    reason: 'SPAM',
    status: 'PENDING',
    reporterId: reporter.user.id,
    details: 'Repeated advertising in a private chat.',
  });

  // 2. Block the member from the thread header (native confirmation accepted).
  page.once('dialog', (confirmation) => {
    expect(confirmation.message()).toContain('Block this member?');
    void confirmation.accept();
  });
  const blockRequest = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname.endsWith(`/users/${peer.user.id}/block`)
  );
  await page.getByRole('button', { name: 'Block member' }).click();
  expect((await blockRequest).status(), 'the browser blocks the member').toBe(201);
  await expect(
    page.getByText('You blocked this member. Unblock them to continue.')
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unblock member' })).toBeVisible();
  await expect(page.getByPlaceholder('Type a message...')).toBeHidden();
  await expect(page.getByText('Member blocked.').last()).toBeVisible();

  const blocked = await request.get(`${API}/users/me/blocks`, { headers: bearer(reporter) });
  expect(blocked.status()).toBe(200);
  const blockRows = (await blocked.json()).data as Array<{ user: { id: string } }>;
  expect(
    blockRows.some((row) => row.user.id === peer.user.id),
    'the block is stored on the server'
  ).toBe(true);

  // A reload must show the closed thread from the server, not from memory.
  await page.reload();
  await page.getByRole('button', { name: new RegExp(peer.user.name) }).first().click();
  await expect(
    page.getByText('You blocked this member. Unblock them to continue.')
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByPlaceholder('Type a message...')).toBeHidden();

  // 3. Unblock and prove the thread is usable again.
  const unblockRequest = page.waitForResponse(
    (response) =>
      response.request().method() === 'DELETE' &&
      new URL(response.url()).pathname.endsWith(`/users/${peer.user.id}/block`)
  );
  await page.getByRole('button', { name: 'Unblock member' }).click();
  expect((await unblockRequest).status(), 'the browser unblocks the member').toBe(200);
  await expect(
    page.getByText('You blocked this member. Unblock them to continue.')
  ).toHaveCount(0);
  await expect(page.getByText('Member unblocked.').last()).toBeVisible();

  const afterUnblock = await request.get(`${API}/users/me/blocks`, {
    headers: bearer(reporter),
  });
  const remaining = (await afterUnblock.json()).data as Array<{ user: { id: string } }>;
  expect(
    remaining.some((row) => row.user.id === peer.user.id),
    'the block is gone on the server'
  ).toBe(false);

  const reply = `Thanks, let's keep it friendly ${Date.now()}`;
  const input = page.getByPlaceholder('Type a message...');
  await expect(input).toBeVisible();
  await input.fill(reply);
  const sendRequest = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /\/chat\/conversations\/[^/]+\/messages$/.test(new URL(response.url()).pathname)
  );
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  expect((await sendRequest).status(), 'the reopened thread accepts a message').toBe(201);
  await expect(page.getByText(reply, { exact: true }).last()).toBeVisible();

  const messages = await request.get(
    `${API}/chat/conversations/${conversationId}/messages`,
    { headers: bearer(reporter) }
  );
  const payload = (await messages.json()).data as {
    messages: Array<{ text: string; isFromCurrentUser: boolean }>;
  };
  expect(
    payload.messages.some((row) => row.text === reply && row.isFromCurrentUser),
    'the message is stored on the server'
  ).toBe(true);
});
