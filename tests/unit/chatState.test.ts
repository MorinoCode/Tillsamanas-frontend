import { describe, expect, it } from 'vitest';
import {
  MessageDeduper,
  activeThreadToReopen,
  applyIncomingConversation,
  applyOptimisticSend,
  mergeMessages,
  messageDedupeKey,
  restoreConversation,
  rsvpOptimisticUpdate,
  snapshotConversation,
} from '../../lib/chatState';
import type { ChatConversation, ChatMessage } from '../../lib/types';

const conversation = {
  id: 'c1',
  lastMessage: 'old',
  lastMessageTime: '10:00',
  unreadCount: 2,
} as ChatConversation;

describe('rsvpOptimisticUpdate', () => {
  it('joins and increments, keeping an exact rollback', () => {
    const snapshot = { isGoing: false, attendeeCount: 3 };
    const { next, rollback } = rsvpOptimisticUpdate(snapshot);
    expect(next).toEqual({ isGoing: true, attendeeCount: 4 });
    expect(rollback).toEqual(snapshot);
    expect(rollback).not.toBe(snapshot);
  });

  it('leaves and decrements without going below zero', () => {
    expect(rsvpOptimisticUpdate({ isGoing: true, attendeeCount: 3 }).next).toEqual({
      isGoing: false,
      attendeeCount: 2,
    });
    expect(rsvpOptimisticUpdate({ isGoing: true, attendeeCount: 0 }).next).toEqual({
      isGoing: false,
      attendeeCount: 0,
    });
  });
});

describe('optimistic send', () => {
  it('snapshots only the fields a failed send restores', () => {
    expect(snapshotConversation(conversation)).toEqual({
      id: 'c1',
      lastMessage: 'old',
      lastMessageTime: '10:00',
      unreadCount: 2,
    });
  });

  it('updates only the target conversation and restores it', () => {
    const rows = [conversation, { ...conversation, id: 'c2', lastMessage: 'other' }];
    const optimistic = applyOptimisticSend(rows, 'c1', 'hello');
    expect(optimistic[0].lastMessage).toBe('hello');
    expect(optimistic[0].lastMessageTime).toMatch(/^\d{2}:\d{2}$/);
    expect(optimistic[1]).toBe(rows[1]);

    const snapshot = snapshotConversation(conversation);
    expect(restoreConversation(optimistic, snapshot, 'hello')[0]).toMatchObject({
      lastMessage: 'old',
      lastMessageTime: '10:00',
      unreadCount: 2,
    });
  });

  it('does not overwrite newer activity or a missing snapshot', () => {
    const rows = [conversation];
    expect(restoreConversation(rows, null, 'old')).toBe(rows);
    const newer = [{ ...conversation, lastMessage: 'reply' }];
    expect(restoreConversation(newer, snapshotConversation(conversation), 'hello')[0]).toBe(
      newer[0]
    );
  });
});

describe('deduplication', () => {
  it('prefers the durable id, then the client id scoped to its sender', () => {
    expect(messageDedupeKey({ id: 'm1', clientMessageId: 'x', senderId: 'u1' })).toBe('id:m1');
    expect(messageDedupeKey({ clientMessageId: 'x', senderId: 'u1' })).toBe('client:u1:x');
    expect(messageDedupeKey({})).toBeNull();
  });

  it('accepts once, rejects duplicates and rejects keys that cannot dedupe', () => {
    const deduper = new MessageDeduper();
    expect(deduper.accept({ id: 'm1' })).toBe(true);
    expect(deduper.accept({ id: 'm1' })).toBe(false);
    expect(deduper.accept({})).toBe(false);
    expect(deduper.size).toBe(1);
    expect(deduper.accept({ clientMessageId: 'c', senderId: 'u1' })).toBe(true);
  });

  it('bounds memory by clearing at the configured limit', () => {
    const deduper = new MessageDeduper(2);
    expect(deduper.accept({ id: '1' })).toBe(true);
    expect(deduper.accept({ id: '2' })).toBe(true);
    expect(deduper.accept({ id: '3' })).toBe(true);
    expect(deduper.size).toBe(3);
    expect(deduper.accept({ id: '4' })).toBe(true);
    expect(deduper.size).toBe(1);
    expect(deduper.accept({ id: '4' })).toBe(false);
  });
});

describe('incoming messages', () => {
  it('updates the preview and only bumps unread for a closed, foreign thread', () => {
    const rows = [conversation, { ...conversation, id: 'c2' }];
    expect(
      applyIncomingConversation(rows, { conversationId: 'c1', text: 'hi' }, {
        isOwnMessage: false,
        isOpenHere: false,
        time: '12:00',
      })[0]
    ).toMatchObject({ lastMessage: 'hi', lastMessageTime: '12:00', unreadCount: 3 });

    expect(
      applyIncomingConversation(rows, { conversationId: 'c1', text: 'hi' }, {
        isOwnMessage: true,
        isOpenHere: false,
        time: '12:00',
      })[0].unreadCount
    ).toBe(0);

    expect(
      applyIncomingConversation(rows, { conversationId: 'c1', text: 'hi' }, {
        isOwnMessage: false,
        isOpenHere: true,
        time: '12:00',
      })[0].unreadCount
    ).toBe(0);

    expect(
      applyIncomingConversation([{ ...conversation, unreadCount: 0 }], {
        conversationId: 'c1',
        text: 'hi',
      }, { isOwnMessage: false, isOpenHere: false, time: '12:00' })[0].unreadCount
    ).toBe(1);
  });

  it('merges fetched history ahead of on-screen messages without duplicates', () => {
    const fetched = [
      { id: 'm1', clientMessageId: null } as unknown as ChatMessage,
      { id: 'm2', clientMessageId: 'client-1', senderId: 'u1' } as unknown as ChatMessage,
    ];
    const existing = [
      { id: 'optimistic', clientMessageId: 'client-1', senderId: 'u1' } as unknown as ChatMessage,
      { id: 'm3', clientMessageId: null } as unknown as ChatMessage,
    ];
    const merged = mergeMessages(fetched, existing);
    expect(merged.map((message) => message.id)).toEqual(['m1', 'm2', 'm3']);
  });

  it('sorts merged messages chronologically and breaks timestamp ties by id', () => {
    const fetched = [
      { id: 'm3', createdAt: '2026-12-06T12:02:00Z' },
      { id: 'm2', createdAt: '2026-12-06T12:01:00Z' },
    ] as unknown as ChatMessage[];
    const existing = [
      { id: 'm0', createdAt: '2026-12-06T12:00:00Z' },
      { id: 'm1', createdAt: '2026-12-06T12:01:00Z' },
    ] as unknown as ChatMessage[];
    expect(mergeMessages(fetched, existing).map((message) => message.id)).toEqual([
      'm0',
      'm1',
      'm2',
      'm3',
    ]);
  });

  it('falls back to id order for equal or invalid timestamps', () => {
    const equal = [
      { id: 'b', createdAt: '2026-12-06T12:00:00Z' },
      { id: 'a', createdAt: '2026-12-06T12:00:00Z' },
    ] as unknown as ChatMessage[];
    expect(mergeMessages(equal, []).map((message) => message.id)).toEqual(['a', 'b']);

    const invalid = [
      { id: 'b', createdAt: 'not-a-date' },
      { id: 'a', createdAt: 'still-not-a-date' },
    ] as unknown as ChatMessage[];
    expect(mergeMessages([], invalid).map((message) => message.id)).toEqual(['a', 'b']);
  });
});

describe('activeThreadToReopen', () => {
  it('reopens only on an actual entry into /chat', () => {
    expect(activeThreadToReopen('/events', '/chat', 'c1')).toBe('c1');
    expect(activeThreadToReopen('/events', '/chat', null)).toBeNull();
    expect(activeThreadToReopen('/chat', '/chat', 'c1')).toBeNull();
    expect(activeThreadToReopen('/events', '/profile', 'c1')).toBeNull();
  });
});
