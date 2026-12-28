import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsClient } from '@/lib/api-client/events';
import type { ApiTransport } from '@/lib/api-client/core';

const request = vi.fn();
const getToken = vi.fn();
const client = new EventsClient({ request, getToken } as unknown as ApiTransport);
const reply = (status: number, body: unknown) => ({
  ok: status < 300,
  status,
  json: async () => body,
  headers: { get: () => null },
});
const card = {
  id: 'e1',
  title: 'Fika',
  startsAt: '2027-01-01T18:00:00.000Z',
  isDemo: false,
  isGoing: true,
  attendeeCount: 2,
};

describe('event management client', () => {
  beforeEach(() => {
    request.mockReset();
    getToken.mockReset().mockReturnValue('token');
  });

  it('sends each action to its own route', async () => {
    request.mockResolvedValue(reply(200, { success: true, data: { id: 'm1' } }));
    await client.sendEventChatMessage('e 1', 'Hi', 'c1', { channel: 'PUBLIC', replyToId: 'm0' });
    await client.sendEventChatMessage('e1', 'Hi');
    await client.editEventMessage('e1', 'm/1', 'Hello');
    await client.deleteEventMessage('e1', 'm1');
    await client.setEventMuted('e1', true);
    await client.setEventMuted('e1', false);
    await client.removeAttendee('e1', 'u2', 'Full');
    await client.removeAttendee('e1', 'u2');
    await client.deleteEventPermanently('e1');
    expect(request.mock.calls.map(([path, init]) => [init.method, path, init.body])).toEqual([
      ['POST', '/events/e%201/comments', '{"text":"Hi","clientMessageId":"c1","replyToId":"m0"}'],
      ['POST', '/events/e1/chat', '{"text":"Hi"}'],
      ['PATCH', '/events/e1/messages/m%2F1', '{"text":"Hello"}'],
      ['DELETE', '/events/e1/messages/m1', undefined],
      ['PUT', '/events/e1/mute', undefined],
      ['DELETE', '/events/e1/mute', undefined],
      ['POST', '/events/e1/attendees/u2/remove', '{"reason":"Full"}'],
      ['POST', '/events/e1/attendees/u2/remove', '{}'],
      ['DELETE', '/events/e1/permanent', undefined],
    ]);
  });

  it('keeps the reason a request was refused', async () => {
    request.mockResolvedValueOnce(
      reply(409, { success: false, code: 'EVENT_HAS_GUESTS', message: 'x' })
    );
    expect(await client.deleteEventPermanently('e1')).toEqual({
      success: false,
      code: 'EVENT_HAS_GUESTS',
    });
    request.mockResolvedValueOnce(
      reply(409, { success: false, code: 'EVENT_CHAT_ARCHIVED', message: 'x' })
    );
    expect(await client.editEventMessage('e1', 'm1', 'x')).toMatchObject({
      success: false,
      archived: true,
    });
  });

  it('reads one page of the member’s events and rejects a broken one', async () => {
    request.mockResolvedValueOnce(
      reply(200, { success: true, data: [card], pagination: { nextCursor: 'c2' } })
    );
    expect(await client.listMyEvents('going', 'c1')).toMatchObject({
      data: [{ id: 'e1', isGoing: true }],
      nextCursor: 'c2',
    });
    expect(request).toHaveBeenLastCalledWith('/events/mine?tab=going&cursor=c1');
    request.mockResolvedValueOnce(reply(200, { success: true, data: [card] }));
    expect((await client.listMyEvents('past'))?.nextCursor).toBeNull();
    request.mockResolvedValueOnce(reply(500, { success: false }));
    expect(await client.listMyEvents('past')).toBeNull();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    request.mockResolvedValueOnce(reply(200, { success: true, data: [{ id: 1 }] }));
    expect(await client.listMyEvents('past')).toBeNull();
  });

  it.each([
    ['signed out', () => getToken.mockReturnValue(null)],
    ['offline', () => request.mockRejectedValue(new Error('offline'))],
  ])('fails quietly when %s', async (_name, arrange) => {
    arrange();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await client.listMyEvents('going')).toBeNull();
    expect(await client.setEventMuted('e1', true)).toBe(false);
    for (const result of [
      await client.sendEventChatMessage('e1', 'x'),
      await client.editEventMessage('e1', 'm1', 'x'),
      await client.deleteEventMessage('e1', 'm1'),
      await client.removeAttendee('e1', 'u2'),
      await client.deleteEventPermanently('e1'),
    ]) {
      expect(result.success).toBe(false);
    }
  });
});
