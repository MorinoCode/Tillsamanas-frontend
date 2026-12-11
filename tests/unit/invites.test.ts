import { describe, expect, it } from 'vitest';
import { isInvitableEvent, selectInvitableEvents } from '@/lib/invites';
import { makeEvent } from './support/harness';

const NOW = new Date('2026-12-09T12:00:00.000Z').getTime();

describe('invitable events', () => {
  it('offers a future event the member hosts', () => {
    const event = makeEvent({ id: 'hosted', hostId: 'u1', startsAt: '2026-12-10T18:00:00.000Z' });
    expect(isInvitableEvent(event, 'u1', NOW)).toBe(true);
  });

  it('offers a future event the member joined', () => {
    const event = makeEvent({ id: 'joined', isGoing: true, startsAt: '2026-12-10T18:00:00.000Z' });
    expect(isInvitableEvent(event, 'u1', NOW)).toBe(true);
  });

  it('rejects another host event, cancelled events and started events', () => {
    const otherHost = makeEvent({
      id: 'other',
      hostId: 'u2',
      startsAt: '2026-12-10T18:00:00.000Z',
    });
    const cancelled = makeEvent({
      id: 'cancelled',
      hostId: 'u1',
      startsAt: '2026-12-10T18:00:00.000Z',
      cancelledAt: '2026-12-09T09:00:00.000Z',
    });
    const started = makeEvent({
      id: 'started',
      hostId: 'u1',
      startsAt: '2026-12-09T11:00:00.000Z',
    });
    expect(isInvitableEvent(otherHost, 'u1', NOW)).toBe(false);
    expect(isInvitableEvent(cancelled, 'u1', NOW)).toBe(false);
    expect(isInvitableEvent(started, 'u1', NOW)).toBe(false);
  });

  it('keeps feed order and drops every invalid candidate', () => {
    const events = [
      makeEvent({ id: 'e1', hostId: 'u1', startsAt: '2026-12-11T18:00:00.000Z' }),
      makeEvent({ id: 'e2', hostId: 'u2', startsAt: '2026-12-10T18:00:00.000Z' }),
      makeEvent({ id: 'e3', isGoing: true, startsAt: '2026-12-12T18:00:00.000Z' }),
    ];
    expect(selectInvitableEvents(events, 'u1', NOW).map((event) => event.id)).toEqual([
      'e1',
      'e3',
    ]);
  });
});
