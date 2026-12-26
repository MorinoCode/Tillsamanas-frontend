import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  formatEventDate,
  formatEventDay,
  formatEventTime,
  formatInviteTime,
  formatMessageTime,
  hasEventEnded,
  isEventLive,
  stockholmEventEnd,
  stockholmPickerValues,
  stockholmWallTimeToIso,
} from '../../lib/time';

describe('formatEventDate', () => {
  it('returns an empty string for a missing or invalid instant', () => {
    expect(formatEventDate(null)).toBe('');
    expect(formatEventDate('')).toBe('');
    expect(formatEventDate('not-a-date')).toBe('');
  });

  it('renders the venue timezone for each language', () => {
    const iso = '2026-12-12T14:00:00Z';
    const en = formatEventDate(iso, 'en');
    expect(en).toContain('12');
    expect(en).toMatch(/15:00/);
    expect(formatEventDate(iso, 'sv')).not.toBe('');
    expect(formatEventDate(iso, 'fa')).not.toBe('');
  });
});

describe('formatEventDay and formatEventTime', () => {
  it('returns empty strings for missing or invalid instants', () => {
    expect(formatEventDay(null)).toBe('');
    expect(formatEventDay('bad')).toBe('');
    expect(formatEventTime(undefined)).toBe('');
    expect(formatEventTime('bad')).toBe('');
  });

  it('renders the compact venue-local day and clock in each language', () => {
    const iso = '2026-12-12T14:00:00Z';
    expect(formatEventDay(iso, 'en')).toBe('12 Dec');
    expect(formatEventDay(iso, 'sv')).toBe('12 dec.');
    expect(formatEventDay(iso, 'fa')).toBe('۲۱ آذر');
    expect(formatEventTime(iso, 'en')).toBe('15:00');
    expect(formatEventTime(iso, 'sv')).toBe('15:00');
    expect(formatEventTime(iso, 'fa')).toBe('۱۵:۰۰');
  });
});

describe('stockholmWallTimeToIso', () => {
  it('converts winter and summer wall time with the right offset', () => {
    expect(stockholmWallTimeToIso('2026-12-12', '15:00')).toBe('2026-12-12T14:00:00.000Z');
    expect(stockholmWallTimeToIso('2026-07-12', '15:00')).toBe('2026-07-12T13:00:00.000Z');
  });

  it('rejects malformed input', () => {
    expect(stockholmWallTimeToIso('not-a-date', '15:00')).toBeNull();
    expect(stockholmWallTimeToIso('2026-12-12', 'nope')).toBeNull();
  });

  it('keeps real wall times around the spring-forward switch and rejects the gap', () => {
    // Stockholm jumps from 02:00 CET to 03:00 CEST on 2026-03-29, so the hour
    // before the jump uses UTC+1 and the hour after uses UTC+2.
    expect(stockholmWallTimeToIso('2026-03-29', '01:00')).toBe('2026-03-29T00:00:00.000Z');
    expect(stockholmWallTimeToIso('2026-03-29', '01:30')).toBe('2026-03-29T00:30:00.000Z');
    expect(stockholmWallTimeToIso('2026-03-29', '03:00')).toBe('2026-03-29T01:00:00.000Z');
    // 02:30 never happens: the clocks read 01:59:59 and then 03:00:00.
    expect(stockholmWallTimeToIso('2026-03-29', '02:30')).toBeNull();
  });

  it('resolves the repeated autumn hour to its first occurrence', () => {
    // Stockholm falls back from 03:00 CEST to 02:00 CET on 2026-10-25, so
    // 02:30 happens once at UTC+2 and once at UTC+1.
    expect(stockholmWallTimeToIso('2026-10-25', '02:30')).toBe('2026-10-25T00:30:00.000Z');
  });

  it('round-trips midnight and the last minute of the day', () => {
    expect(stockholmWallTimeToIso('2026-12-12', '00:00')).toBe('2026-12-11T23:00:00.000Z');
    expect(stockholmWallTimeToIso('2026-12-12', '23:59')).toBe('2026-12-12T22:59:00.000Z');
  });
});

describe('stockholmEventEnd', () => {
  it('uses the same day when the end is after the start', () => {
    expect(stockholmEventEnd('2026-12-12', '15:00', '17:00')).toBe(
      '2026-12-12T16:00:00.000Z'
    );
  });

  it('rolls an end at or before the start to the next day', () => {
    expect(stockholmEventEnd('2026-12-12', '21:00', '01:00')).toBe(
      '2026-12-13T00:00:00.000Z'
    );
    expect(stockholmEventEnd('2026-12-12', '15:00', '15:00')).toBe(
      '2026-12-13T14:00:00.000Z'
    );
  });

  it('rolls over a month and a year boundary', () => {
    expect(stockholmEventEnd('2026-12-31', '22:00', '01:00')).toBe(
      '2027-01-01T00:00:00.000Z'
    );
  });

  it('spans the spring-forward switch without shifting the end', () => {
    expect(stockholmEventEnd('2026-03-29', '01:00', '03:00')).toBe(
      '2026-03-29T01:00:00.000Z'
    );
  });

  it('rejects unparsable or non-positive ranges', () => {
    expect(stockholmEventEnd('nope', '15:00', '16:00')).toBeNull();
    expect(stockholmEventEnd('2026-12-12', '15:00', 'nope')).toBeNull();
  });

  it('rejects a parseable non-padded end that resolves at or before the start', () => {
    // These compare after the start as strings but name the same or an earlier
    // instant; the range guard has to reject them.
    expect(stockholmEventEnd('2026-12-12', '01:00', '1:00')).toBeNull();
    expect(stockholmEventEnd('2026-12-12', '02:00', '1:00')).toBeNull();
  });
});

describe('stockholmPickerValues', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the Stockholm date and time for an instant', () => {
    expect(stockholmPickerValues('2026-12-12T14:00:00Z')).toEqual({
      date: '2026-12-12',
      time: '15:00',
    });
  });

  it('defaults one week from now when there is no usable instant', () => {
    expect(stockholmPickerValues(null)).toEqual({ date: '2026-12-13', time: '13:00' });
    expect(stockholmPickerValues('garbage')).toEqual({ date: '2026-12-13', time: '13:00' });
  });
});

describe('ended and live state', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses endsAt when present and startsAt otherwise', () => {
    expect(
      hasEventEnded({ startsAt: '2026-12-06T11:00:00Z', endsAt: '2026-12-06T13:00:00Z' })
    ).toBe(false);
    expect(
      hasEventEnded({ startsAt: '2026-12-06T10:00:00Z', endsAt: '2026-12-06T11:00:00Z' })
    ).toBe(true);
    expect(hasEventEnded({ startsAt: '2026-12-06T11:00:00Z' })).toBe(true);
    expect(hasEventEnded({ startsAt: null })).toBe(false);
    expect(hasEventEnded({})).toBe(false);
  });

  it('treats an event between its start and end as live', () => {
    expect(
      isEventLive({ startsAt: '2026-12-06T11:00:00Z', endsAt: '2026-12-06T13:00:00Z' })
    ).toBe(true);
    expect(isEventLive({ startsAt: '2026-12-06T13:00:00Z' })).toBe(false);
    expect(isEventLive({ startsAt: '2026-12-06T10:00:00Z' })).toBe(false);
    expect(isEventLive({ startsAt: null })).toBe(false);
  });
});

describe('message and invite time', () => {
  it('formats a valid instant and falls back otherwise', () => {
    expect(formatMessageTime('2026-12-06T12:34:00Z')).toMatch(/^\d{2}:\d{2}$/);
    expect(formatMessageTime('2026-12-06T12:34:00Z')).not.toMatch(/AM|PM/);
    expect(formatMessageTime('bad', '12:00')).toBe('12:00');
    expect(formatMessageTime(null)).toMatch(/^\d{2}:\d{2}$/);
    expect(formatMessageTime(null, '')).toMatch(/^\d{2}:\d{2}$/);
  });

  it('formats a short invite date and falls back otherwise', () => {
    expect(formatInviteTime('2026-11-30T12:00:00Z')).toMatch(/Nov|30/);
    expect(formatInviteTime('bad', '30 Nov')).toBe('30 Nov');
    expect(formatInviteTime(undefined)).toBe('');
  });
});
