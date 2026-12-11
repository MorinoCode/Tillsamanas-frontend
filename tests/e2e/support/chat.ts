import { expect, type APIRequestContext } from '@playwright/test';
import { API, bearer, type Account } from './accounts';

/**
 * The fixture both chat specs need: an accepted PLAN invitation, which is the
 * gate that unlocks a conversation. `chat.spec.ts` covers the gate itself and
 * the safety spec spends its assertions on report/block, so they share this
 * instead of each spelling out the invite payload.
 */
export async function unlockConversation(
  request: APIRequestContext,
  sender: Account,
  recipient: Account
): Promise<string> {
  const invite = await request.post(`${API}/invites`, {
    headers: bearer(sender),
    data: {
      recipientId: recipient.user.id,
      type: 'PLAN',
      planType: 'FIKA',
      planWhen: 'Tomorrow afternoon',
      planLocation: 'Drop Coffee, Stockholm',
    },
  });
  expect(invite.status(), 'create the plan invitation').toBe(201);
  const inviteId = (await invite.json()).data.id as string;

  const accepted = await request.patch(`${API}/invites/${inviteId}/accept`, {
    headers: bearer(recipient),
  });
  expect(accepted.status(), 'accepting unlocks the conversation').toBe(200);
  return (await accepted.json()).data.conversationId as string;
}

/** Posts a message as `author` and returns the stored row's id. */
export async function postMessage(
  request: APIRequestContext,
  conversationId: string,
  author: Account,
  text: string
): Promise<string> {
  const posted = await request.post(`${API}/chat/conversations/${conversationId}/messages`, {
    headers: bearer(author),
    data: { text },
  });
  expect(posted.status(), 'post the fixture message').toBe(201);
  return (await posted.json()).data.id as string;
}
