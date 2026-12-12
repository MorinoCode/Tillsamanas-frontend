import { describe, expect, it } from 'vitest';
import {
  countPendingInvites,
  countUnreadMessages,
  countUnreadNotifications,
  focusMainHeading,
  mergeSelectedEvent,
  sortEventsByStart,
} from '@/context/app/helpers';
import type { ChatConversation, InviteItem, NotificationItem } from '@/lib/types';
import { makeEvent } from './support/harness';

describe('app helpers', () => {
  it('merges a detail only into the same open event', () => {
    const open = makeEvent({ id: 'open', title: 'Open' });
    const fresh = makeEvent({ id: 'open', title: 'Fresh' });
    const other = makeEvent({ id: 'other', title: 'Other' });

    expect(mergeSelectedEvent(open, fresh)?.title).toBe('Fresh');
    expect(mergeSelectedEvent(open, other)?.title).toBe('Open');
    expect(mergeSelectedEvent(null, fresh)).toBeNull();
  });

  it('sorts events by start time without mutating the input', () => {
    const later = makeEvent({ id: 'later', startsAt: '2026-06-02T10:00:00.000Z' });
    const sooner = makeEvent({ id: 'sooner', startsAt: '2026-06-01T10:00:00.000Z' });
    const input = [later, sooner];

    expect(sortEventsByStart(input).map((event) => event.id)).toEqual([
      'sooner',
      'later',
    ]);
    expect(input.map((event) => event.id)).toEqual(['later', 'sooner']);
  });

  it('focuses the page heading and tolerates a page with none', () => {
    const main = document.createElement('main');
    const heading = document.createElement('h1');
    heading.textContent = 'Events';
    main.appendChild(heading);
    document.body.appendChild(main);

    focusMainHeading();
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(heading).toHaveFocus();

    main.remove();
    expect(() => focusMainHeading()).not.toThrow();
  });

  it('counts only pending invites and unread items', () => {
    const invites = {
      received: [
        { id: 'i1', status: 'PENDING' },
        { id: 'i2', status: 'ACCEPTED' },
        { id: 'i3', status: 'PENDING' },
      ] as InviteItem[],
    };
    const conversations = [
      { id: 'c1', unreadCount: 2 },
      { id: 'c2', unreadCount: 0 },
      { id: 'c3' },
    ] as ChatConversation[];
    const notifications = [
      { id: 'n1', readAt: null },
      { id: 'n2', readAt: '2026-01-01T00:00:00.000Z' },
      { id: 'n3', readAt: null },
    ] as NotificationItem[];

    expect(countPendingInvites(invites)).toBe(2);
    expect(countUnreadMessages(conversations)).toBe(2);
    expect(countUnreadNotifications(notifications)).toBe(2);
  });
});
