import { expect, test } from '@playwright/test';
import { API, PASSWORD, bearer, register, useSession } from './support/accounts';
import { postMessage, unlockConversation } from './support/chat';

test('a failed chat send restores the draft and shows the connection error', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const reporter = await register(request, 'Chat failure reporter', { city: 'Stockholm' });
  const peer = await register(request, 'Chat failure peer', { city: 'Stockholm' });

  try {
    await unlockConversation(request, reporter, peer);
    await useSession(page, reporter);
    await page.goto('/en/chat');
    await page.getByRole('button', { name: new RegExp(peer.user.name) }).first().click();
    const input = page.getByPlaceholder('Type a message...');
    await expect(input).toBeVisible();

    const draft = `Draft kept after failure ${Date.now()}`;
    await input.fill(draft);
    await page.route(
      '**/api/v1/chat/conversations/*/messages',
      (route) => route.abort('failed'),
      { times: 1 }
    );
    await page.getByRole('button', { name: 'Send message', exact: true }).click();

    await expect(page.getByText('Message not sent. Check your connection.').last()).toBeVisible();
    await expect(input).toHaveValue(draft);
    await expect(page.getByText(draft, { exact: true })).toHaveCount(0);
  } finally {
    for (const account of [reporter, peer]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});

test('two unread threads show separate badges and an own message sits at the logical end', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const viewer = await register(request, 'Chat edge viewer', { city: 'Stockholm' });
  const first = await register(request, 'Chat edge first', { city: 'Stockholm' });
  const second = await register(request, 'Chat edge second', { city: 'Stockholm' });
  const firstConversation = await unlockConversation(request, first, viewer);
  const secondConversation = await unlockConversation(request, second, viewer);
  await postMessage(request, firstConversation, first, 'First thread unread');
  await postMessage(request, secondConversation, second, 'Second thread unread');

  try {
    await useSession(page, viewer);
    await page.goto('/en/chat');
    const firstButton = page.getByRole('button', { name: new RegExp(first.user.name) }).first();
    const secondButton = page.getByRole('button', { name: new RegExp(second.user.name) }).first();
    await expect(firstButton).toBeVisible({ timeout: 15_000 });
    await expect(firstButton).toContainText('1');
    await expect(secondButton).toContainText('1');

    await firstButton.click();
    const reply = 'سلام از مرورگر';
    await page.getByPlaceholder('Type a message...').fill(reply);
    await page.getByRole('button', { name: 'Send message', exact: true }).click();
    const bubble = page.locator('div.rounded-2xl', { hasText: reply }).last();
    await expect(bubble).toHaveClass(/self-end/);
  } finally {
    for (const account of [viewer, first, second]) {
      await request.delete(`${API}/users/me`, {
        headers: bearer(account),
        data: { password: PASSWORD, lang: 'en' },
      });
    }
  }
});
