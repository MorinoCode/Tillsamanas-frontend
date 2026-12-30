import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('paginated notifications, invites, and conversations clients', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    api.setToken('tok-1');
  });

  afterEach(() => {
    api.setToken(null);
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('forwards cursor and limit params and reads pagination.nextCursor across clients', async () => {
    const requestedUrls: string[] = [];
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/capabilities')) {
        return jsonResponse({ success: true, data: { refreshTransport: 'body' } });
      }
      requestedUrls.push(url);
      if (url.includes('/notifications')) {
        return jsonResponse({
          success: true,
          unreadCount: 3,
          pagination: { limit: 10, hasMore: true, nextCursor: '2026-12-06T12:00:00.000Z|n1' },
          data: [
            {
              id: 'n1',
              type: 'MESSAGE',
              data: {},
              readAt: null,
              createdAt: '2026-12-06T12:00:00.000Z',
            },
          ],
        });
      }
      if (url.includes('/invites')) {
        return jsonResponse({
          success: true,
          pagination: { limit: 15, hasMore: true, nextCursor: '2026-12-06T12:00:00.000Z|i1' },
          data: [
            {
              id: 'i1',
              type: 'PLAN',
              status: 'PENDING',
              createdAt: '2026-12-06T12:00:00.000Z',
              timestamp: 'Dec 6',
              sender: { id: 'u2', name: 'Sara', city: 'Stockholm', isVerified: true, avatarUrl: '/s.png' },
              recipient: { id: 'u1', name: 'Aria', city: 'Stockholm', isVerified: true, avatarUrl: '/a.png' },
            },
          ],
        });
      }
      return jsonResponse({
        success: true,
        pagination: { limit: 20, hasMore: true, nextCursor: '2026-12-06T12:00:00.000Z|c1' },
        data: [
          {
            id: 'c1',
            participant: { id: 'u2', name: 'Sara', city: 'Stockholm', isVerified: true, avatarUrl: '/s.png' },
            contextType: 'PLAN',
            contextTitle: 'Fika',
            unreadCount: 1,
            lastMessage: 'Hi',
            lastMessageTime: '2026-12-06T12:00:00.000Z',
          },
        ],
      });
    });

    const notif = await api.getNotifications({ limit: 10, cursor: 'c0' });
    expect(requestedUrls[0]).toContain('/notifications?limit=10&cursor=c0');
    expect(notif?.nextCursor).toBe('2026-12-06T12:00:00.000Z|n1');
    expect(notif?.unreadCount).toBe(3);

    const invPage = await api.getInvitesPage('received', { limit: 15, cursor: 'ic0' });
    expect(requestedUrls[1]).toContain('/invites?type=received&limit=15&cursor=ic0');
    expect(invPage?.nextCursor).toBe('2026-12-06T12:00:00.000Z|i1');
    expect(invPage?.data).toHaveLength(1);

    // Guest guard on getInvitesPage and getConversationsPage.
    api.setToken(null);
    expect(await api.getInvitesPage('sent')).toEqual({ data: [], nextCursor: null });
    expect(await api.getConversationsPage()).toEqual({ data: [], nextCursor: null });
    api.setToken('tok-1');

    const convPage = await api.getConversationsPage({ limit: 20, cursor: 'cc0' });
    expect(requestedUrls[2]).toContain('/chat/conversations?limit=20&cursor=cc0');
    expect(convPage?.nextCursor).toBe('2026-12-06T12:00:00.000Z|c1');
    expect(convPage?.data).toHaveLength(1);
  });
});
