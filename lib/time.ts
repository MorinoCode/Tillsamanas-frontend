import type { Language } from './i18n';

/**
 * All event times are the venue's local time (Sweden). Formatting them in the
 * viewer's device timezone would show a Stockholm event at 16:00 to someone
 * checking from Tehran, which is a different fact, not a different rendering.
 */
const TIME_ZONE = 'Europe/Stockholm';

const LOCALE: Record<Language, string> = {
  fa: 'fa-IR',
  sv: 'sv-SE',
  en: 'en-GB',
};

function parse(iso?: string | null): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Sat 12 Dec, 15:00" / "شنبه ۲۱ آذر، ۱۵:۰۰" / "lör 12 dec. 15:00" */
export function formatEventDate(iso?: string | null, lang: Language = 'en'): string {
  const date = parse(iso);
  if (!date) return '';
  return new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(date);
}

/** Compact venue-local day for card stats: "12 Dec" / "۲۱ آذر" / "12 dec." */
export function formatEventDay(iso?: string | null, lang: Language = 'en'): string {
  const date = parse(iso);
  if (!date) return '';
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: 'numeric',
    month: 'short',
    timeZone: TIME_ZONE,
  }).format(date);
}

/** Venue-local 24-hour clock for card stats: "15:00" / "۱۵:۰۰". */
export function formatEventTime(iso?: string | null, lang: Language = 'en'): string {
  const date = parse(iso);
  if (!date) return '';
  return new Intl.DateTimeFormat(LOCALE[lang], {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: TIME_ZONE,
  }).format(date);
}

const DAY_MS = 24 * 60 * 60 * 1000;

function wallClockParts(formatter: Intl.DateTimeFormat, instant: number): Record<string, string> {
  return Object.fromEntries(
    formatter.formatToParts(new Date(instant)).map((part) => [part.type, part.value])
  );
}

/** The zone's offset at an instant, derived from how that instant is displayed. */
function zoneOffset(formatter: Intl.DateTimeFormat, instant: number): number {
  const parts = wallClockParts(formatter, instant);
  const wallClockAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second)
  );
  return wallClockAsUtc - instant;
}

/**
 * Turns a date/time typed into the form (wall clock in Stockholm) into the UTC
 * instant the API stores. `new Date('2027-01-10T19:00')` would use the device's
 * timezone instead, shifting the event by one or two hours for a traveller.
 */
export function stockholmWallTimeToIso(date: string, time: string): string | null {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return null;

  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // The offset at the guessed instant is only one candidate. In the hour before
  // a spring-forward the guess already sees the new offset, so using it alone
  // shifts the result and the round-trip check below would reject a real time
  // like 01:00 on the switch day. The offsets a day either side are the only
  // two in play, so try a candidate per offset and keep the one that really
  // renders as the requested wall clock. Sorting also makes an ambiguous
  // autumn hour resolve to its first occurrence.
  const candidates = new Set<number>([
    utcGuess - zoneOffset(formatter, utcGuess - DAY_MS),
    utcGuess - zoneOffset(formatter, utcGuess + DAY_MS),
  ]);

  for (const candidate of [...candidates].sort((a, b) => a - b)) {
    const roundTrip = wallClockParts(formatter, candidate);
    const matches =
      Number(roundTrip.year) === year &&
      Number(roundTrip.month) === month &&
      Number(roundTrip.day) === day &&
      Number(roundTrip.hour) % 24 === hour &&
      Number(roundTrip.minute) === minute;

    // A spring-forward gap (02:30 on the DST switch) names no real instant; no
    // candidate round-trips, so reject it instead of storing a time the user
    // never picked.
    if (matches) return new Date(candidate).toISOString();
  }

  return null;
}

/**
 * End instant for a start date and two wall-clock times. An end at or before
 * the start belongs to the next day: a 21:00–01:00 night ends tomorrow. The
 * form used to silently drop that end time instead.
 */
export function stockholmEventEnd(
  date: string,
  startTime: string,
  endTime: string
): string | null {
  const startsAt = stockholmWallTimeToIso(date, startTime);
  if (!startsAt) return null;

  let endDate = date;
  if (endTime <= startTime) {
    const [year, month, day] = date.split('-').map(Number);
    const tomorrow = new Date(Date.UTC(year, month - 1, day + 1));
    endDate = [
      tomorrow.getUTCFullYear(),
      String(tomorrow.getUTCMonth() + 1).padStart(2, '0'),
      String(tomorrow.getUTCDate()).padStart(2, '0'),
    ].join('-');
  }

  const endsAt = stockholmWallTimeToIso(endDate, endTime);
  if (!endsAt) return null;

  // The rollover above covers canonical HH:MM values. This also rejects
  // parseable non-zero-padded times (e.g. "1:00") whose string order disagrees
  // with their instant order.
  return new Date(endsAt).getTime() > new Date(startsAt).getTime() ? endsAt : null;
}

/** ISO instant -> the date/time values a native picker expects, in Stockholm. */
export function stockholmPickerValues(iso?: string | null): { date: string; time: string } {
  const parsed = parse(iso);
  const base = parsed ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(base).map((part) => [part.type, part.value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${String(Number(parts.hour) % 24).padStart(2, '0')}:${parts.minute}`,
  };
}

/**
 * Date for a copy of an event: the same weekday, moved on by whole weeks until
 * it is at least a couple of hours away.
 */
export function nextWeeklyDate(startsAt: string, now: number = Date.now()): string {
  const { date } = stockholmPickerValues(startsAt);
  const [year, month, day] = date.split('-').map(Number);
  const soonest = now + 2 * 60 * 60 * 1000;
  const start = parse(startsAt)?.getTime() ?? now;
  const weeks = Math.max(1, Math.floor((soonest - start) / (7 * DAY_MS)) + 1);
  return new Date(Date.UTC(year, month - 1, day + weeks * 7)).toISOString().slice(0, 10);
}

/**
 * One owner for the "ended" rule the UI uses to hide a join control: an event
 * is over once its end (or, without one, its start) has passed. The API applies
 * the same rule and refuses the RSVP with 409.
 */
export function hasEventEnded(event: {
  startsAt?: string | null;
  endsAt?: string | null;
}): boolean {
  const endsAt = parse(event.endsAt ?? null);
  if (endsAt) return endsAt.getTime() <= Date.now();
  const startsAt = parse(event.startsAt ?? null);
  return startsAt ? startsAt.getTime() <= Date.now() : false;
}

/** Started but not finished: the card must say so instead of looking future. */
export function isEventLive(event: {
  startsAt?: string | null;
  endsAt?: string | null;
}): boolean {
  const startsAt = parse(event.startsAt ?? null);
  if (!startsAt || startsAt.getTime() > Date.now()) return false;
  return !hasEventEnded(event);
}

/**
 * Message times are formatted in the viewer's timezone. The API also returns a
 * preformatted `timestamp`, but it is rendered in the server's timezone, which
 * is wrong by one or two hours for Swedish users.
 */
export function formatMessageTime(iso?: string | null, fallback?: string): string {
  const clock = (date: Date) =>
    date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (iso) {
    const date = new Date(iso);
    if (!Number.isNaN(date.getTime())) return clock(date);
  }
  // A chat clock is a time, never the English word "Now": the same string is
  // rendered on every locale, including `/sv`.
  return fallback || clock(new Date());
}

/** Short date for invitation cards ("30 Nov"). */
export function formatInviteTime(iso?: string | null, fallback?: string): string {
  if (iso) {
    const date = new Date(iso);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    }
  }
  return fallback || '';
}
