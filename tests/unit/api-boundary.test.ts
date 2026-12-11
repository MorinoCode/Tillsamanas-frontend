import { describe, expect, it } from 'vitest';
import type { EventAttendee } from '@/lib/types';
import type { WireEvent, WireUser } from '@/lib/api-client/wire';
import { toEventCard, toEventDetail } from '@/lib/api-client/map';
import { normalizeUser } from '@/lib/api-client/normalize';
import {
  ApiShapeError,
  asArray,
  asBlockRow,
  asChatMessage,
  asConversation,
  asEnvelope,
  asEvent,
  asInvite,
  asNotification,
  asRecord,
  asRecordOrNull,
  asRsvpStatus,
  asString,
  asUser,
} from '@/lib/api-client/parse';

const member: WireUser = {
  id: 'u1',
  name: 'Sara',
  age: null,
  city: 'Stockholm',
  avatarUrl: '',
  bio: '',
  isVerified: true,
  photos: [],
  languages: [],
  interests: [],
};

const event: WireEvent = {
  id: 'e1',
  title: 'Fika',
  startsAt: '2026-12-12T14:00:00.000Z',
  category: 'FIKA',
  city: 'Stockholm',
  venue: 'Cafe',
  priceSEK: 0,
  isFree: true,
  imageUrl: '',
  description: '',
  isDemo: false,
};

const attendee: EventAttendee = {
  id: 'a1',
  name: 'Ali',
  age: 30,
  avatarUrl: '',
  isVerified: false,
  deleted: false,
};

describe('API JSON boundary', () => {
  it('rejects a body that is not an object, and names the path', () => {
    expect(asRecord(member, 'data')).toEqual(member);
    for (const value of [null, [], 'text']) {
      expect(() => asRecord(value, 'data.id')).toThrow(ApiShapeError);
      expect(() => asRecord(value, 'data.id')).toThrow('data.id');
    }

    expect(asRecordOrNull(member)).toEqual(member);
    expect(asRecordOrNull(null)).toBeNull();
    expect(asRecordOrNull([])).toBeNull();
    expect(asRecordOrNull('text')).toBeNull();
  });

  it('rejects a non-array and a missing string', () => {
    expect(asArray([1], 'data')).toEqual([1]);
    expect(() => asArray({}, 'data')).toThrow(ApiShapeError);

    expect(asString('ok', 'data')).toBe('ok');
    expect(() => asString(3, 'data')).toThrow(ApiShapeError);
    expect(() => asString('', 'data')).toThrow(ApiShapeError);
  });

  it('reads the envelope without trusting optional fields', () => {
    expect(
      asEnvelope({ success: true, message: 'ok', code: 'C', data: { id: 'e1' } })
    ).toMatchObject({ success: true, message: 'ok', code: 'C', data: { id: 'e1' } });

    expect(asEnvelope({})).toMatchObject({
      success: false,
      message: undefined,
      code: undefined,
      data: undefined,
    });
  });

  it('requires a member id and name', () => {
    expect(asUser(member, 'data')).toEqual(member);
    expect(() => asUser({ name: 'Sara' }, 'data')).toThrow('data.id');
    expect(() => asUser({ id: 'u1' }, 'data')).toThrow('data.name');
    expect(() => asUser({ id: 'u1', name: 'Sara' }, 'data')).toThrow('data.isVerified');
    expect(() => asUser(null, 'data')).toThrow(ApiShapeError);
  });

  it('requires an event id, title and start', () => {
    expect(asEvent(event, 'data')).toEqual(event);
    expect(() => asEvent({ ...event, id: undefined }, 'data')).toThrow('data.id');
    expect(() => asEvent({ ...event, title: undefined }, 'data')).toThrow('data.title');
    expect(() => asEvent({ ...event, startsAt: undefined }, 'data')).toThrow('data.startsAt');
    expect(() => asEvent({ ...event, isDemo: undefined }, 'data')).toThrow('data.isDemo');
  });

  it('requires a chat message id, sender and text', () => {
    const message = { id: 'm1', senderId: 'u1', text: 'Hej' };
    expect(asChatMessage(message, 'data')).toEqual(message);
    expect(() => asChatMessage({ ...message, id: undefined }, 'data')).toThrow('data.id');
    expect(() => asChatMessage({ ...message, senderId: undefined }, 'data')).toThrow(
      'data.senderId'
    );
    expect(() => asChatMessage({ ...message, text: undefined }, 'data')).toThrow('data.text');
  });

  it('requires a conversation id and participant', () => {
    const conversation = { id: 'c1', participant: member };
    expect(asConversation(conversation, 'data')).toEqual(conversation);
    expect(() => asConversation({ id: 'c1' }, 'data')).toThrow('data.participant');
    expect(() => asConversation({ participant: member }, 'data')).toThrow('data.id');
  });

  it('requires an invite id, type and status, but allows a missing party', () => {
    const invite = {
      id: 'i1',
      type: 'EVENT',
      status: 'PENDING',
      sender: member,
      recipient: null,
    };
    expect(asInvite(invite, 'data')).toEqual(invite);
    expect(asInvite({ ...invite, sender: undefined, recipient: undefined }, 'data')).toEqual({
      ...invite,
      sender: undefined,
      recipient: undefined,
    });
    expect(() => asInvite({ ...invite, id: undefined }, 'data')).toThrow('data.id');
    expect(() => asInvite({ ...invite, type: undefined }, 'data')).toThrow('data.type');
    expect(() => asInvite({ ...invite, status: undefined }, 'data')).toThrow('data.status');
    expect(() => asInvite({ ...invite, sender: { name: 'Sara' } }, 'data')).toThrow(
      'data.sender.id'
    );
    expect(() => asInvite({ ...invite, recipient: { name: 'Ali' } }, 'data')).toThrow(
      'data.recipient.id'
    );
  });

  it('builds a notification from checked fields and safe defaults', () => {
    const full = {
      id: 'n1',
      type: 'INVITE_RECEIVED',
      data: {
        eventId: 'e1',
        changes: ['title', 4],
        cancelled: true,
        approved: false,
        reason: null,
        requesterName: 'Sara',
      },
      readAt: '2026-12-01T10:00:00Z',
      createdAt: '2026-12-01T09:00:00Z',
    };
    expect(asNotification(full)).toMatchObject({
      id: 'n1',
      type: 'INVITE_RECEIVED',
      data: {
        eventId: 'e1',
        changes: ['title'],
        cancelled: true,
        approved: false,
        reason: null,
        requesterName: 'Sara',
      },
      readAt: '2026-12-01T10:00:00Z',
      createdAt: '2026-12-01T09:00:00Z',
    });

    expect(asNotification({ id: 'n1', type: 'INVITE_ACCEPTED', data: { reason: 'late' } })).toMatchObject(
      {
        data: { reason: 'late' },
        readAt: null,
        createdAt: '',
      }
    );

    expect(asNotification({ id: 'n1', type: 'INVITE_ACCEPTED' })).toMatchObject({
      data: {},
      readAt: null,
      createdAt: '',
    });

    expect(() => asNotification({ type: 'INVITE_RECEIVED' })).toThrow('notification.id');
    expect(() => asNotification({ id: 'n1' })).toThrow('notification.type');
  });

  it('drops a block row whose member is gone', () => {
    expect(asBlockRow({ user: member })).toEqual({ user: member });
    expect(asBlockRow({})).toEqual({ user: undefined });
    expect(asBlockRow({ user: null })).toEqual({ user: undefined });
  });

  it('maps only known RSVP statuses', () => {
    expect(asRsvpStatus('PENDING')).toBe('PENDING');
    expect(asRsvpStatus('APPROVED')).toBe('APPROVED');
    expect(asRsvpStatus('REJECTED')).toBe('REJECTED');
    expect(asRsvpStatus('WAITING')).toBeNull();
    expect(asRsvpStatus(undefined)).toBeNull();
  });

  it('never turns a missing member into a User', () => {
    expect(() => normalizeUser(null as never)).toThrow(ApiShapeError);
    expect(() => normalizeUser({ name: 'Sara' } as never)).toThrow(ApiShapeError);
    expect(normalizeUser({ ...member, photos: '["a.jpg"]', languages: 'fa, sv' })).toMatchObject({
      id: 'u1',
      photos: ['a.jpg'],
      languages: ['fa', 'sv'],
      interests: [],
      age: null,
    });
  });

  it('maps a checked event without inventing a guest flag or count', () => {
    expect(toEventCard({ ...event, attendees: [attendee, attendee] }, false)).toMatchObject({
      id: 'e1',
      isGoing: false,
      attendeeCount: 2,
    });
    expect(toEventCard({ ...event, isGoing: true, attendeeCount: 3 }, true)).toMatchObject({
      isGoing: true,
      attendeeCount: 3,
    });
    expect(toEventCard({ ...event }, true)).toMatchObject({
      isGoing: false,
      attendeeCount: 0,
    });
    expect(toEventDetail({ ...event, isGoing: true, attendees: [attendee] })).toMatchObject({
      isGoing: true,
      attendeeCount: 1,
    });
    expect(toEventDetail({ ...event, attendeeCount: 0 })).toMatchObject({
      isGoing: false,
      attendeeCount: 0,
    });
  });
});
