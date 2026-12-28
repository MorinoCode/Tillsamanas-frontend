import { describe, expect, it } from 'vitest';
import {
  MARK_ALL_READ,
  NOTIFICATIONS_EMPTY,
  NOTIFICATIONS_LABEL,
  NOTIFICATION_HREF,
  NOTIFICATION_TEXT,
  notificationHref,
  notificationReasonLabel,
  notificationText,
  type NotificationType,
} from '@/components/notifications/copy';
import type { Language } from '@/lib/i18n';

const TYPES = Object.keys(NOTIFICATION_TEXT) as NotificationType[];
const LANGS: Language[] = ['fa', 'sv', 'en'];

const FILLED = {
  title: 'Fika',
  eventTitle: 'Fika',
  senderName: 'Ali',
  requesterName: 'Ali',
  acceptedByName: 'Ali',
};

describe('notification copy table', () => {
  it('covers every notification type in every language', () => {
    expect(TYPES.length).toBeGreaterThanOrEqual(11);
    for (const type of TYPES) {
      for (const lang of LANGS) {
        expect(NOTIFICATION_TEXT[type][lang](FILLED), `${type}/${lang}`).toBeTruthy();
      }
    }
  });

  it('never falls back to English for a Swedish member', () => {
    // The bug this table replaces: seven types silently rendered English copy.
    const englishOnlyFallbacks = ['was cancelled', 'changed', 'invited you', 'reviewed'];
    for (const type of TYPES) {
      const swedish = NOTIFICATION_TEXT[type].sv(FILLED);
      const english = NOTIFICATION_TEXT[type].en(FILLED);
      expect(swedish, `${type} duplicates English`).not.toBe(english);
      for (const phrase of englishOnlyFallbacks) {
        expect(swedish.toLowerCase(), `${type} leaked “${phrase}”`).not.toContain(phrase);
      }
    }
    for (const lang of LANGS) {
      expect(MARK_ALL_READ[lang]).toBeTruthy();
      expect(NOTIFICATIONS_EMPTY[lang]).toBeTruthy();
      expect(NOTIFICATIONS_LABEL[lang]).toBeTruthy();
    }
    expect(MARK_ALL_READ.sv).toBe('Markera alla som lästa');
    // One person accepting reads as "Någon", not the plural "De".
    expect(NOTIFICATION_TEXT.INVITE_ACCEPTED.sv({})).toBe('Någon accepterade din inbjudan');
  });

  it('interpolates the names and titles it is given', () => {
    expect(notificationText({ type: 'EVENT_RSVP_REQUESTED', data: { requesterName: 'Nima', eventTitle: 'Poesi' } }, 'sv')).toBe(
      'Nima vill delta i “Poesi”'
    );
    expect(notificationText({ type: 'INVITE_ACCEPTED', data: { acceptedByName: 'Sara' } }, 'fa')).toBe(
      'Sara دعوتت را پذیرفت'
    );
    expect(notificationText({ type: 'EVENT_CANCELLED', data: {} }, 'en')).toBe(
      '“Event” was cancelled'
    );
  });

  it('routes every notice to the screen that can act on it', () => {
    for (const type of TYPES) {
      expect(['/events', '/invites', '/profile', '/chat']).toContain(notificationHref(type));
    }
    expect(notificationHref('INVITE_RECEIVED')).toBe('/invites');
    expect(notificationHref('EVENT_RSVP_REQUESTED')).toBe('/events');
    expect(notificationHref('HOST_REVIEW_REJECTED')).toBe('/profile');
    expect(notificationHref('INVITE_ACCEPTED')).toBe('/chat');
    // Event notices open the event itself, wherever the member reads them.
    expect(notificationHref('EVENT_MESSAGE_REPLY', { eventId: 'e 1' })).toBe(
      '/my-events?event=e%201'
    );
    expect(notificationHref('INVITE_RECEIVED', { eventId: 'e1' })).toBe('/invites');
    expect(Object.keys(NOTIFICATION_HREF).sort()).toEqual([...TYPES].sort());
  });

  it('survives a notice type this bundle does not know yet', () => {
    // A newer API can send a type older cached bundles have never seen; the bell
    // must render a line, not throw while the table lookup returns undefined.
    const unknown = { type: 'FUTURE_NOTICE' as NotificationType, data: {} };
    expect(notificationText(unknown, 'fa')).toBe('اعلان تازه‌ای دارید');
    expect(notificationText(unknown, 'sv')).toBe('Du har en ny avisering');
    expect(notificationText(unknown, 'en')).toBe('You have a new notification');
    expect(notificationHref('FUTURE_NOTICE')).toBe('/events');
  });

  it('labels the host reason in the reader’s language', () => {
    expect(notificationReasonLabel('fa', 'Full')).toBe('دلیل میزبان: Full');
    expect(notificationReasonLabel('sv', 'Full')).toBe('Värdens anledning: Full');
    expect(notificationReasonLabel('en', 'Full')).toBe('Host’s reason: Full');
  });
});
