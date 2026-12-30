import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiService, api } from '@/lib/api';
import { ApiTransport } from '@/lib/api-client/core';
import { RateLimitTracker } from '@/lib/api-client/rateLimit';
import {
  disableWebPushNotifications,
  enableWebPushNotifications,
  forgetWebPushSubscription,
  getWebPushStatus,
  syncWebPushSubscription,
} from '@/lib/pushNotifications';
import type { EventChatMessageItem } from '@/lib/types';

const ioMock = vi.hoisted(() => vi.fn());
vi.mock('socket.io-client', () => ({ io: ioMock }));

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    blob: async () => new Blob(['ok']),
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
  } as unknown as Response;
}

function badJsonResponse(status: number) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => {
      throw new SyntaxError('Unexpected token');
    },
    headers: { get: () => null },
  } as unknown as Response;
}

const wireEvent = {
  id: 'ev-1',
  title: 'Stockholm Fika',
  startsAt: '2027-06-01T18:00:00.000Z',
  isDemo: false,
  isGoing: true,
  attendeeCount: 3,
};

const wireUser = {
  id: 'u1',
  name: 'Sara',
  isVerified: true,
  city: 'Stockholm',
  interests: ['Fika'],
};

const BODY_CAPABILITY = {
  success: true,
  data: {
    refreshTransport: 'body',
    cookie: null,
    cors: { credentials: false, requestOriginAllowed: false, allowedOrigins: [] },
  },
};

describe('API client and facade coverage', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  describe('EventsClient & ApiService event methods', () => {
    it('passes when and free query params in getEventsPage', async () => {
      const svc = new ApiService(false);
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: [wireEvent], pagination: { nextCursor: null } })
      );
      const page = await svc.getEventsPage({ when: 'weekend', free: true });
      expect(page?.data).toHaveLength(1);
      expect(String(fetchMock.mock.calls[0][0])).toContain('when=weekend');
      expect(String(fetchMock.mock.calls[0][0])).toContain('free=1');
    });

    it('handles non-JSON body in readMessageResult and deleteEventPermanently', async () => {
      const svc = new ApiService(false);
      svc.setTokens('tok-1', 'ref-1');

      fetchMock.mockResolvedValueOnce(badJsonResponse(502));
      expect(await svc.sendEventChatMessage('ev-1', 'hello')).toEqual({
        success: false,
        archived: false,
        code: undefined,
        error: undefined,
      });

      fetchMock.mockResolvedValueOnce(badJsonResponse(502));
      expect(await svc.deleteEventPermanently('ev-1')).toEqual({
        success: false,
        code: undefined,
      });
    });

    it('covers getEventChat across auth, options, channels, responses, and failures', async () => {
      const svc = new ApiService(false);
      // Unauthenticated
      expect(await svc.getEventChat('ev-1')).toBeNull();

      svc.setTokens('tok-1', 'ref-1');

      // Default options (chat channel, no qs) + fallback eventId & null nextCursor
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: {
            archived: true,
            muted: true,
            hasMore: true,
            messages: [{ id: 'm1', text: 'hi' }],
          },
        })
      );
      const chat1 = await svc.getEventChat('ev-1');
      expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/events\/ev-1\/chat$/);
      expect(chat1).toEqual({
        eventId: 'ev-1',
        archived: true,
        muted: true,
        hasMore: true,
        nextCursor: null,
        messages: [{ id: 'm1', text: 'hi' }],
      });

      // Explicit options (PUBLIC channel, limit, before) + explicit eventId & nextCursor
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: {
            eventId: 'ev-custom',
            archived: false,
            muted: false,
            hasMore: false,
            nextCursor: 'cur-2',
            messages: [],
          },
        })
      );
      const chat2 = await svc.getEventChat('ev-1', {
        limit: 20,
        before: 'cur-1',
        channel: 'PUBLIC',
      });
      expect(String(fetchMock.mock.calls[1][0])).toContain(
        '/events/ev-1/comments?limit=20&before=cur-1'
      );
      expect(chat2).toEqual({
        eventId: 'ev-custom',
        archived: false,
        muted: false,
        hasMore: false,
        nextCursor: 'cur-2',
        messages: [],
      });

      // Invalid envelopes: !success, missing data, non-array messages
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false, data: { messages: [] } }));
      expect(await svc.getEventChat('ev-1')).toBeNull();

      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: null }));
      expect(await svc.getEventChat('ev-1')).toBeNull();

      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { messages: 'not-array' } })
      );
      expect(await svc.getEventChat('ev-1')).toBeNull();

      // Network error
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      expect(await svc.getEventChat('ev-1')).toBeNull();
    });

    it('covers joinWaitlist and leaveWaitlist', async () => {
      const svc = new ApiService(false);
      expect(await svc.joinWaitlist('ev-1')).toEqual({ success: false });
      expect(await svc.leaveWaitlist('ev-1')).toBe(false);

      svc.setTokens('tok-1', 'ref-1');

      // joinWaitlist success with waitlistCount
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { waitlistCount: 4 } })
      );
      expect(await svc.joinWaitlist('ev-1')).toEqual({ success: true, waitlistCount: 4 });

      // joinWaitlist ok=true but success=false and no waitlistCount
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false, data: {} }));
      expect(await svc.joinWaitlist('ev-1')).toEqual({ success: false, waitlistCount: undefined });

      // joinWaitlist non-ok + bad JSON
      fetchMock.mockResolvedValueOnce(badJsonResponse(500));
      expect(await svc.joinWaitlist('ev-1')).toEqual({ success: false, waitlistCount: undefined });

      // joinWaitlist network error
      fetchMock.mockRejectedValueOnce(new Error('down'));
      expect(await svc.joinWaitlist('ev-1')).toEqual({ success: false });

      // leaveWaitlist ok, non-ok, error
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(await svc.leaveWaitlist('ev-1')).toBe(true);
      fetchMock.mockResolvedValueOnce(jsonResponse(404, { success: false }));
      expect(await svc.leaveWaitlist('ev-1')).toBe(false);
      fetchMock.mockRejectedValueOnce(new Error('down'));
      expect(await svc.leaveWaitlist('ev-1')).toBe(false);
    });

    it('covers listBookmarks and setBookmark', async () => {
      const svc = new ApiService(false);
      expect(await svc.listBookmarks()).toBeNull();
      expect(await svc.setBookmark('ev-1', true)).toBe(false);

      svc.setTokens('tok-1', 'ref-1');

      // listBookmarks with eventIds array (filtering non-strings) and events
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          eventIds: ['ev-1', 42, 'ev-2'],
          data: [wireEvent],
        })
      );
      const b1 = await svc.listBookmarks();
      expect(b1?.eventIds).toEqual(['ev-1', 'ev-2']);
      expect(b1?.events).toHaveLength(1);

      // listBookmarks without eventIds array
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: [] }));
      expect(await svc.listBookmarks()).toEqual({ eventIds: [], events: [] });

      // listBookmarks !success and non-array data
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false, data: [] }));
      expect(await svc.listBookmarks()).toBeNull();
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: null }));
      expect(await svc.listBookmarks()).toBeNull();

      // listBookmarks network error
      fetchMock.mockRejectedValueOnce(new Error('down'));
      expect(await svc.listBookmarks()).toBeNull();

      // setBookmark POST, DELETE, error
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(await svc.setBookmark('ev-1', true)).toBe(true);
      expect(fetchMock.mock.calls.at(-1)?.[1]?.method).toBe('POST');

      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(await svc.setBookmark('ev-1', false)).toBe(true);
      expect(fetchMock.mock.calls.at(-1)?.[1]?.method).toBe('DELETE');

      fetchMock.mockRejectedValueOnce(new Error('down'));
      expect(await svc.setBookmark('ev-1', true)).toBe(false);
    });

    it('covers checkInAttendee and remaining ApiService event facade methods', async () => {
      const svc = new ApiService(false);
      expect(await svc.checkInAttendee('ev-1', 'u2')).toEqual({ success: false });

      svc.setTokens('tok-1', 'ref-1');

      // checkInAttendee with explicit boolean and checkedInAt string
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: { checkedIn: true, checkedInAt: '2027-06-01T18:05:00.000Z' },
        })
      );
      expect(await svc.checkInAttendee('ev-1', 'u2', true)).toEqual({
        success: true,
        checkedIn: true,
        checkedInAt: '2027-06-01T18:05:00.000Z',
      });
      expect(fetchMock.mock.calls.at(-1)?.[1]?.body).toBe('{"checkedIn":true}');

      // checkInAttendee with omitted checkedIn, success=false, missing checkedInAt
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false, data: {} }));
      expect(await svc.checkInAttendee('ev-1', 'u2')).toEqual({
        success: false,
        checkedIn: false,
        checkedInAt: null,
      });
      expect(fetchMock.mock.calls.at(-1)?.[1]?.body).toBe('{}');

      // checkInAttendee non-ok + bad JSON
      fetchMock.mockResolvedValueOnce(badJsonResponse(500));
      expect(await svc.checkInAttendee('ev-1', 'u2', false)).toEqual({
        success: false,
        checkedIn: false,
        checkedInAt: null,
      });

      // checkInAttendee network error
      fetchMock.mockRejectedValueOnce(new Error('down'));
      expect(await svc.checkInAttendee('ev-1', 'u2')).toEqual({ success: false });

      // Exercise remaining facade pass-throughs on ApiService
      fetchMock.mockResolvedValue(jsonResponse(200, { success: true, data: { id: 'm1' } }));
      await svc.sendEventChatMessage('ev-1', 'hi', 'c1', { channel: 'PUBLIC' });
      await svc.editEventMessage('ev-1', 'm1', 'edited');
      await svc.deleteEventMessage('ev-1', 'm1');
      await svc.setEventMuted('ev-1', true);
      await svc.removeAttendee('ev-1', 'u2', 'reason');
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: [wireEvent] }));
      await svc.listMyEvents('going', 'c1');
    });
  });

  describe('AuthClient.loginWithProvider (cookie & body modes)', () => {
    it('signs in with provider in body mode, cookie mode, and handles all failure/stale paths', async () => {
      const bodySvc = new ApiService(false);

      // Success in body mode with refreshToken & isNewUser: true
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: { token: 'acc-1', refreshToken: 'ref-1', user: wireUser, isNewUser: true },
        })
      );
      const res1 = await bodySvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n1' });
      expect(res1).toMatchObject({ token: 'acc-1', isNewUser: true, user: { id: 'u1' } });
      expect(bodySvc.getToken()).toBe('acc-1');

      // Success in body mode without refreshToken
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: { token: 'acc-2', user: wireUser, isNewUser: false },
        })
      );
      const res2 = await bodySvc.loginWithProvider('apple', { idToken: 'id-tok', nonce: 'n2' });
      expect(res2).toMatchObject({ token: 'acc-2', isNewUser: false });

      // Stale attempt after response returns -> cancelAttempt()
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: { token: 'acc-stale', user: wireUser },
        })
      );
      expect(
        await bodySvc.loginWithProvider(
          'google',
          { idToken: 'id-tok', nonce: 'n' },
          { isCurrent: () => false }
        )
      ).toBeNull();
      expect(bodySvc.getAuthError()?.code).toBe('cancelled');

      // Cookie mode success (sets credentials: include and X-Requested-With header)
      const cookieSvc = new ApiService(true);
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: { token: 'acc-cookie', refreshToken: 'ignored', user: wireUser },
        })
      );
      const cookieRes = await cookieSvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n' });
      expect(cookieRes?.token).toBe('acc-cookie');
      expect(fetchMock.mock.calls.at(-1)?.[1]).toMatchObject({
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      });

      // Non-ok with valid JSON envelope
      fetchMock.mockResolvedValueOnce(
        jsonResponse(409, { success: false, code: 'OAUTH_EMAIL_IN_USE', message: 'Email exists' })
      );
      expect(await bodySvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n' })).toBeNull();
      expect(bodySvc.getAuthError()).toEqual({
        status: 409,
        code: 'OAUTH_EMAIL_IN_USE',
        message: 'Email exists',
      });

      // Non-ok with invalid JSON (.catch(() => null))
      fetchMock.mockResolvedValueOnce(badJsonResponse(503));
      expect(await bodySvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n' })).toBeNull();
      expect(bodySvc.getAuthError()).toEqual({
        status: 503,
        code: undefined,
        message: undefined,
      });

      // Invalid envelopes: !success, missing data, non-string token, missing user
      for (const badBody of [
        { success: false, message: 'nope' },
        { success: true, data: null },
        { success: true, data: { token: 123, user: wireUser } },
        { success: true, data: { token: 't', user: null } },
      ]) {
        fetchMock.mockResolvedValueOnce(jsonResponse(200, badBody));
        expect(await bodySvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n' })).toBeNull();
        expect(bodySvc.getAuthError()?.code).toBe('invalid-response');
      }

      // Network error (ApiNetworkError) -> code: 'network'
      fetchMock.mockRejectedValueOnce(new Error('network down'));
      expect(await bodySvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n' })).toBeNull();
      expect(bodySvc.getAuthError()?.code).toBe('network');

      // Shape error (non-ApiNetworkError) -> code: 'invalid-response'
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { token: 't', user: { id: 999 } } })
      );
      expect(await bodySvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n' })).toBeNull();
      expect(bodySvc.getAuthError()?.code).toBe('invalid-response');

      // Error on stale attempt -> cancelAttempt()
      fetchMock.mockRejectedValueOnce(new Error('aborted'));
      expect(
        await bodySvc.loginWithProvider(
          'google',
          { idToken: 'id-tok', nonce: 'n' },
          { isCurrent: () => false }
        )
      ).toBeNull();
      expect(bodySvc.getAuthError()?.code).toBe('cancelled');

      // AuthTransportError during ensureTransport -> does not set lastAuthError
      const runtimeSvc = new ApiService();
      fetchMock.mockResolvedValueOnce(jsonResponse(500, { success: false }));
      expect(await runtimeSvc.loginWithProvider('google', { idToken: 'id-tok', nonce: 'n' })).toBeNull();
      expect(runtimeSvc.getAuthError()).toBeNull();
      expect(runtimeSvc.getAuthTransportError()).toContain('HTTP 500');
    });
  });

  describe('PeopleClient & ApiService people methods', () => {
    it('covers getMemberPreviews, deleteAccount object payload, listFollowing, and setFollowHost', async () => {
      const svc = new ApiService(false);
      vi.spyOn(console, 'error').mockImplementation(() => undefined);

      // getMemberPreviews success
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, {
          success: true,
          data: [
            {
              name: 'Sara',
              avatarUrl: '/a.png',
              city: 'Stockholm',
              interests: ['Fika', 'Music'],
            },
          ],
        })
      );
      expect(await svc.getMemberPreviews()).toEqual([
        { name: 'Sara', avatarUrl: '/a.png', city: 'Stockholm', interests: ['Fika', 'Music'] },
      ]);

      // getMemberPreviews !success, non-array data, malformed row (catch)
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false, data: [] }));
      expect(await svc.getMemberPreviews()).toBeNull();
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: null }));
      expect(await svc.getMemberPreviews()).toBeNull();
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: [{ name: 123 }] }));
      expect(await svc.getMemberPreviews()).toBeNull();

      // Unauthenticated setFollowHost and listFollowing
      expect(await svc.setFollowHost('h1', true)).toBe(false);
      expect(await svc.listFollowing()).toBeNull();

      svc.setTokens('tok-1', 'ref-1');

      // deleteAccount with options object (non-string branch)
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(await svc.deleteAccount({ confirmPhrase: 'DELETE' }, 'sv')).toEqual({ success: true });
      expect(fetchMock.mock.calls.at(-1)?.[1]?.body).toBe(
        JSON.stringify({ confirmPhrase: 'DELETE', lang: 'sv' })
      );

      svc.setTokens('tok-1', 'ref-1');

      // listFollowing success, !success, non-array hostIds, network error
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, hostIds: ['h1', 99, 'h2'] })
      );
      expect(await svc.listFollowing()).toEqual(['h1', 'h2']);
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false, hostIds: [] }));
      expect(await svc.listFollowing()).toBeNull();
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, hostIds: 'bad' }));
      expect(await svc.listFollowing()).toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      expect(await svc.listFollowing()).toBeNull();

      // setFollowHost POST, DELETE, error
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(await svc.setFollowHost('h1', true)).toBe(true);
      expect(fetchMock.mock.calls.at(-1)?.[1]?.method).toBe('POST');

      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(await svc.setFollowHost('h1', false)).toBe(true);
      expect(fetchMock.mock.calls.at(-1)?.[1]?.method).toBe('DELETE');

      fetchMock.mockRejectedValueOnce(new Error('offline'));
      expect(await svc.setFollowHost('h1', true)).toBe(false);
    });
  });

  describe('NotificationsClient push methods', () => {
    it('covers getPushVapidKey, subscribePush, and unsubscribePush', async () => {
      const svc = new ApiService(false);
      // Unauthenticated
      expect(await svc.getPushVapidKey()).toBeNull();
      expect(await svc.subscribePush({ platform: 'web', endpoint: 'https://push.test/1' })).toBe(
        false
      );
      expect(await svc.unsubscribePush('https://push.test/1')).toBe(false);

      svc.setTokens('tok-1', 'ref-1');

      // getPushVapidKey enabled with publicKey
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { enabled: true, publicKey: 'VAPID-KEY' } })
      );
      expect(await svc.getPushVapidKey()).toEqual({ enabled: true, publicKey: 'VAPID-KEY' });

      // getPushVapidKey disabled with non-string publicKey
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { enabled: false, publicKey: null } })
      );
      expect(await svc.getPushVapidKey()).toEqual({ enabled: false, publicKey: null });

      // getPushVapidKey !success, null data, network error
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false, data: {} }));
      expect(await svc.getPushVapidKey()).toBeNull();
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: null }));
      expect(await svc.getPushVapidKey()).toBeNull();
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      expect(await svc.getPushVapidKey()).toBeNull();

      // subscribePush ok, non-ok, error
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(
        await svc.subscribePush({
          platform: 'web',
          endpoint: 'https://push.test/1',
          p256dh: 'k',
          auth: 'a',
        })
      ).toBe(true);
      fetchMock.mockResolvedValueOnce(jsonResponse(400, { success: false }));
      expect(await svc.subscribePush({ platform: 'web', endpoint: 'https://push.test/1' })).toBe(
        false
      );
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      expect(await svc.subscribePush({ platform: 'web', endpoint: 'https://push.test/1' })).toBe(
        false
      );

      // unsubscribePush ok, non-ok, error
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true }));
      expect(await svc.unsubscribePush('https://push.test/1')).toBe(true);
      fetchMock.mockResolvedValueOnce(jsonResponse(500, { success: false }));
      expect(await svc.unsubscribePush('https://push.test/1')).toBe(false);
      fetchMock.mockRejectedValueOnce(new Error('offline'));
      expect(await svc.unsubscribePush('https://push.test/1')).toBe(false);
    });
  });

  describe('UploadsClient.uploadImage', () => {
    it('covers auth, content types, valid response, error envelopes, bad JSON, and network error', async () => {
      const svc = new ApiService(false);
      const jpeg = new File(['img'], 'a.jpg', { type: 'image/jpeg' });
      const png = new File(['img'], 'a.png', { type: 'image/png' });
      const webp = new File(['img'], 'a.webp', { type: 'image/webp' });
      const gif = new File(['img'], 'a.gif', { type: 'image/gif' });

      expect(await svc.uploadImage(jpeg, 'avatar')).toEqual({
        success: false,
        error: 'Authentication required',
      });

      svc.setTokens('tok-1', 'ref-1');

      // jpeg -> image/jpeg
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { url: 'https://cdn.test/1.jpg' } })
      );
      expect(await svc.uploadImage(jpeg, 'avatar')).toEqual({
        success: true,
        url: 'https://cdn.test/1.jpg',
      });
      expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toMatchObject({
        'Content-Type': 'image/jpeg',
      });

      // png -> image/png
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { url: 'https://cdn.test/2.png' } })
      );
      expect(await svc.uploadImage(png, 'event')).toEqual({
        success: true,
        url: 'https://cdn.test/2.png',
      });
      expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toMatchObject({
        'Content-Type': 'image/png',
      });

      // webp -> image/webp
      fetchMock.mockResolvedValueOnce(
        jsonResponse(200, { success: true, data: { url: 'https://cdn.test/3.webp' } })
      );
      expect(await svc.uploadImage(webp, 'event')).toEqual({
        success: true,
        url: 'https://cdn.test/3.webp',
      });
      expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toMatchObject({
        'Content-Type': 'image/webp',
      });

      // unknown type -> application/octet-stream + non-ok with custom error message
      fetchMock.mockResolvedValueOnce(
        jsonResponse(413, { success: false, message: 'File too large' })
      );
      expect(await svc.uploadImage(gif, 'avatar')).toEqual({
        success: false,
        error: 'File too large',
      });
      expect(fetchMock.mock.calls.at(-1)?.[1]?.headers).toMatchObject({
        'Content-Type': 'application/octet-stream',
      });

      // ok=true but success=false without message
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: false }));
      expect(await svc.uploadImage(jpeg, 'avatar')).toEqual({
        success: false,
        error: 'Upload failed',
      });

      // ok=true, success=true, non-string url and empty url
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: { url: 123 } }));
      expect(await svc.uploadImage(jpeg, 'avatar')).toEqual({
        success: false,
        error: 'Upload failed',
      });
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { success: true, data: { url: '' } }));
      expect(await svc.uploadImage(jpeg, 'avatar')).toEqual({
        success: false,
        error: 'Upload failed',
      });

      // bad JSON body (.catch(() => null))
      fetchMock.mockResolvedValueOnce(badJsonResponse(500));
      expect(await svc.uploadImage(jpeg, 'avatar')).toEqual({
        success: false,
        error: 'Upload failed',
      });

      // network rejection
      fetchMock.mockRejectedValueOnce(new Error('network down'));
      expect(await svc.uploadImage(jpeg, 'avatar')).toEqual({
        success: false,
        error: 'Upload failed',
      });
    });
  });

  describe('ApiTransport non-AuthTransportError & RateLimitTracker falsy expiry', () => {
    it('rethrows a non-AuthTransportError from applyTransportSetup without setting transportError', async () => {
      const transport = new ApiTransport();
      fetchMock.mockResolvedValueOnce(jsonResponse(200, BODY_CAPABILITY));
      const storageErr = new DOMException('Blocked storage', 'SecurityError');
      vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => {
        throw storageErr;
      });

      await expect(transport.request('/events', {}, { auth: false })).rejects.toThrow(
        'Blocked storage'
      );
      expect(transport.getAuthTransportError()).toBeNull();
    });

    it('clears a rate limit safely even if setTimeout returned a falsy handle', () => {
      const tracker = new RateLimitTracker();
      vi.spyOn(globalThis, 'setTimeout').mockReturnValueOnce(
        0 as unknown as ReturnType<typeof setTimeout>
      );
      const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
      tracker.report('/events', '10');
      expect(tracker.isLimited('/events')).toBe(true);
      tracker.clear('/events');
      expect(tracker.isLimited('/events')).toBe(false);
      expect(clearSpy).not.toHaveBeenCalled();
    });
  });

  describe('pushNotifications full lifecycle', () => {
    const mockSub = (overrides: Partial<PushSubscription> = {}) =>
      ({
        endpoint: 'https://push.test/sub-1',
        unsubscribe: vi.fn(async () => true),
        toJSON: () => ({
          endpoint: 'https://push.test/sub-1',
          keys: { p256dh: 'p256-key', auth: 'auth-key' },
        }),
        ...overrides,
      }) as unknown as PushSubscription;

    function installPushEnv(options: {
      permission?: NotificationPermission;
      requestPermission?: () => Promise<NotificationPermission>;
      getRegistration?: () => Promise<ServiceWorkerRegistration | undefined>;
      register?: () => Promise<ServiceWorkerRegistration>;
      ready?: Promise<ServiceWorkerRegistration>;
    }) {
      vi.stubGlobal('PushManager', class {});
      vi.stubGlobal('Notification', {
        permission: options.permission ?? 'default',
        requestPermission:
          options.requestPermission ?? (async () => 'granted' as NotificationPermission),
      });
      Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: {
          getRegistration: options.getRegistration ?? vi.fn(async () => undefined),
          register: options.register ?? vi.fn(async () => ({})),
          ready: options.ready ?? Promise.resolve({ pushManager: { getSubscription: vi.fn() } }),
        },
      });
    }

    afterEach(() => {
      Reflect.deleteProperty(navigator, 'serviceWorker');
    });

    it('reports unsupported, denied, subscribed, unsubscribed, and error states', async () => {
      // Unsupported
      Reflect.deleteProperty(navigator, 'serviceWorker');
      expect(await getWebPushStatus()).toBe('unsupported');
      expect(await enableWebPushNotifications()).toEqual({ ok: false, reason: 'unsupported' });
      expect(await disableWebPushNotifications()).toBe(false);
      await expect(syncWebPushSubscription()).resolves.toBeUndefined();
      await expect(forgetWebPushSubscription()).resolves.toBeUndefined();

      // Denied
      installPushEnv({ permission: 'denied' });
      expect(await getWebPushStatus()).toBe('denied');

      // Subscribed
      const sub = mockSub();
      installPushEnv({
        permission: 'granted',
        getRegistration: async () =>
          ({ pushManager: { getSubscription: async () => sub } }) as unknown as ServiceWorkerRegistration,
      });
      expect(await getWebPushStatus()).toBe('subscribed');

      // Unsubscribed (no subscription)
      installPushEnv({
        permission: 'granted',
        getRegistration: async () =>
          ({ pushManager: { getSubscription: async () => null } }) as unknown as ServiceWorkerRegistration,
      });
      expect(await getWebPushStatus()).toBe('unsubscribed');

      // Error reading registration -> unsubscribed
      installPushEnv({
        permission: 'granted',
        getRegistration: async () => {
          throw new Error('sw broken');
        },
      });
      expect(await getWebPushStatus()).toBe('unsubscribed');
    });

    it('handles missing endpoint in saveSubscription', async () => {
      const noEndpointSub = mockSub({ toJSON: () => ({}) });
      installPushEnv({
        permission: 'granted',
        getRegistration: async () =>
          ({
            pushManager: { getSubscription: async () => noEndpointSub },
          }) as unknown as ServiceWorkerRegistration,
      });
      const subSpy = vi.spyOn(api, 'subscribePush').mockResolvedValue(true);
      await syncWebPushSubscription();
      expect(subSpy).not.toHaveBeenCalled();
    });

    it('covers enableWebPushNotifications across permission, vapid, existing, new subscribe, and errors', async () => {
      // requestPermission throws
      installPushEnv({
        requestPermission: async () => {
          throw new Error('blocked');
        },
      });
      expect(await enableWebPushNotifications()).toEqual({ ok: false, reason: 'failed' });

      // Permission denied
      installPushEnv({ requestPermission: async () => 'denied' });
      expect(await enableWebPushNotifications()).toEqual({ ok: false, reason: 'denied' });

      // Unconfigured VAPID key
      installPushEnv({ requestPermission: async () => 'granted' });
      vi.spyOn(api, 'getPushVapidKey').mockResolvedValueOnce(null);
      expect(await enableWebPushNotifications()).toEqual({ ok: false, reason: 'unconfigured' });

      // Existing subscription + saveSubscription succeeds
      const existingSub = mockSub();
      installPushEnv({
        requestPermission: async () => 'granted',
        ready: Promise.resolve({
          pushManager: { getSubscription: async () => existingSub, subscribe: vi.fn() },
        } as unknown as ServiceWorkerRegistration),
      });
      vi.spyOn(api, 'getPushVapidKey').mockResolvedValueOnce({
        enabled: true,
        publicKey: 'SGVsbG8td29ybGRfMQ',
      });
      vi.spyOn(api, 'subscribePush').mockResolvedValueOnce(true);
      expect(await enableWebPushNotifications()).toEqual({ ok: true });

      // New subscription (exercises urlBase64ToUint8Array with - and _ and padding) + save returns false
      const createdSub = mockSub({ toJSON: () => ({}) });
      const subscribeMock = vi.fn(async () => createdSub);
      installPushEnv({
        requestPermission: async () => 'granted',
        ready: Promise.resolve({
          pushManager: { getSubscription: async () => null, subscribe: subscribeMock },
        } as unknown as ServiceWorkerRegistration),
      });
      vi.spyOn(api, 'getPushVapidKey').mockResolvedValueOnce({
        enabled: true,
        publicKey: 'SGVsbG8td29ybGRfMQ',
      });
      expect(await enableWebPushNotifications()).toEqual({ ok: false, reason: 'failed' });
      expect(subscribeMock).toHaveBeenCalledWith(
        expect.objectContaining({
          userVisibleOnly: true,
          applicationServerKey: expect.any(Uint8Array),
        })
      );

      // register throws -> failed
      installPushEnv({
        requestPermission: async () => 'granted',
        register: async () => {
          throw new Error('register failed');
        },
      });
      vi.spyOn(api, 'getPushVapidKey').mockResolvedValueOnce({
        enabled: true,
        publicKey: 'SGVsbG8',
      });
      expect(await enableWebPushNotifications()).toEqual({ ok: false, reason: 'failed' });
    });

    it('covers disableWebPushNotifications for no sub, active sub, and error', async () => {
      // No active subscription -> returns true
      installPushEnv({
        getRegistration: async () =>
          ({ pushManager: { getSubscription: async () => null } }) as unknown as ServiceWorkerRegistration,
      });
      expect(await disableWebPushNotifications()).toBe(true);

      // Active subscription -> unsubscribes and informs API
      const sub = mockSub();
      installPushEnv({
        getRegistration: async () =>
          ({ pushManager: { getSubscription: async () => sub } }) as unknown as ServiceWorkerRegistration,
      });
      const unsubApi = vi.spyOn(api, 'unsubscribePush').mockResolvedValueOnce(true);
      expect(await disableWebPushNotifications()).toBe(true);
      expect(sub.unsubscribe).toHaveBeenCalled();
      expect(unsubApi).toHaveBeenCalledWith('https://push.test/sub-1');

      // Error -> returns false
      installPushEnv({
        getRegistration: async () => {
          throw new Error('boom');
        },
      });
      expect(await disableWebPushNotifications()).toBe(false);
    });
  });

  describe('SocketService event chat rooms and messages', () => {
    function createFakeSocket() {
      const handlers = new Map<string, Array<(...args: unknown[]) => void>>();
      const socket = {
        id: 'sock-1',
        auth: {},
        connected: false,
        active: true,
        on: vi.fn((event: string, cb: (...args: unknown[]) => void) => {
          handlers.set(event, [...(handlers.get(event) ?? []), cb]);
        }),
        emit: vi.fn(),
        connect: vi.fn(() => {
          socket.connected = true;
        }),
        disconnect: vi.fn(() => {
          socket.connected = false;
          socket.active = false;
        }),
        trigger(event: string, payload?: unknown) {
          for (const cb of handlers.get(event) ?? []) cb(payload);
        },
      };
      return socket;
    }

    it('joins, rejoins on connect, deduplicates, leaves, and delivers event chat messages', async () => {
      vi.resetModules();
      ioMock.mockReset();
      const socket = createFakeSocket();
      ioMock.mockReturnValue(socket);
      vi.spyOn(console, 'log').mockImplementation(() => undefined);

      const { socketService } = await import('@/lib/socket');

      // Empty eventId guards
      socketService.joinEventChat('');
      socketService.leaveEventChat('');

      // Join before connected: queued, not emitted yet
      socketService.connect('tok-1');
      socketService.joinEventChat('ev-queued');
      expect(socket.emit).not.toHaveBeenCalledWith('join_event_chat', 'ev-queued');

      // Connecting triggers rejoinConversations -> emits join_event_chat
      socket.connected = true;
      socket.trigger('connect');
      expect(socket.emit).toHaveBeenCalledWith('join_event_chat', 'ev-queued');

      // Joining an already-emitted room does not re-emit
      socket.emit.mockClear();
      socketService.joinEventChat('ev-queued');
      expect(socket.emit).not.toHaveBeenCalled();

      // Joining a new room while connected emits immediately
      socketService.joinEventChat('ev-live');
      expect(socket.emit).toHaveBeenCalledWith('join_event_chat', 'ev-live');

      // Leaving while connected emits leave_event_chat
      socketService.leaveEventChat('ev-live');
      expect(socket.emit).toHaveBeenCalledWith('leave_event_chat', 'ev-live');

      // Leaving while disconnected does not emit
      socket.connected = false;
      socket.emit.mockClear();
      socketService.leaveEventChat('ev-queued');
      expect(socket.emit).not.toHaveBeenCalled();

      // onEventChatMessage registers, receives, and unsubscribes
      const received: EventChatMessageItem[] = [];
      const unsub = socketService.onEventChatMessage((msg) => received.push(msg));
      const frame = { id: 'm1', text: 'hello' } as EventChatMessageItem;
      socket.trigger('event_chat_message', frame);
      expect(received).toEqual([frame]);

      unsub();
      socket.trigger('event_chat_message', frame);
      expect(received).toHaveLength(1);
    });
  });
});
