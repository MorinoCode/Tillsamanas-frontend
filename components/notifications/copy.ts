import type { Language } from '@/lib/i18n';
import type { NotificationItem } from '@/lib/types';

/**
 * Every notice the product can send, in every language it ships.
 *
 * A `Record` of the notification union is deliberate: adding a new notice type
 * is a type error until Persian, Swedish and English copy exist for it. The
 * previous nested ternaries fell back to English for Swedish members on most
 * types, which is exactly the bug a complete table cannot express.
 */
export type NotificationType = NotificationItem['type'];
export type NotificationData = NotificationItem['data'];

type Copy = (data: NotificationData) => string;

export const NOTIFICATIONS_LABEL: Record<Language, string> = {
  fa: 'اعلان‌ها',
  sv: 'Aviseringar',
  en: 'Notifications',
};

export const MARK_ALL_READ: Record<Language, string> = {
  fa: 'همه خوانده شد',
  sv: 'Markera alla som lästa',
  en: 'Mark all read',
};

export const NOTIFICATIONS_EMPTY: Record<Language, string> = {
  fa: 'اعلانی ندارید.',
  sv: 'Inga aviseringar än.',
  en: 'No notifications yet.',
};

export const NOTIFICATION_UPDATE_FAILED: Record<Language, string> = {
  fa: 'وضعیت اعلان ذخیره نشد. اتصال را بررسی کنید و دوباره تلاش کنید.',
  sv: 'Det gick inte att uppdatera aviseringen. Kontrollera anslutningen och försök igen.',
  en: 'Could not update the notification. Check your connection and try again.',
};

export const NOTIFICATION_OPENING: Record<Language, string> = {
  fa: 'در حال باز کردن اعلان…',
  sv: 'Öppnar aviseringen…',
  en: 'Opening notification…',
};

export const NOTIFICATION_UNREAD: Record<Language, string> = {
  fa: 'خوانده‌نشده',
  sv: 'Oläst',
  en: 'Unread',
};

/** The bell name stays stable; the count is its accessible description. */
export function notificationsUnreadDescription(
  lang: Language,
  count: number
): string {
  if (lang === 'fa') return `${count} اعلان خوانده‌نشده`;
  if (lang === 'sv') return `${count} olästa aviseringar`;
  return `${count} unread notification${count === 1 ? '' : 's'}`;
}

export const NOTIFICATION_TEXT: Record<NotificationType, Record<Language, Copy>> = {
  EVENT_CANCELLED: {
    fa: (data) => `«${data.title || 'رویداد'}» لغو شد`,
    sv: (data) => `“${data.title || 'Evenemanget'}” ställdes in`,
    en: (data) => `“${data.title || 'Event'}” was cancelled`,
  },
  EVENT_UPDATED: {
    fa: (data) => `«${data.title || 'رویداد'}» تغییر کرد`,
    sv: (data) => `“${data.title || 'Evenemanget'}” ändrades`,
    en: (data) => `“${data.title || 'Event'}” changed`,
  },
  INVITE_RECEIVED: {
    fa: (data) => `${data.senderName || 'یک عضو'} تو را دعوت کرد`,
    sv: (data) => `${data.senderName || 'En medlem'} bjöd in dig`,
    en: (data) => `${data.senderName || 'A member'} invited you`,
  },
  INVITE_ACCEPTED: {
    fa: (data) => `${data.acceptedByName || 'طرف مقابل'} دعوتت را پذیرفت`,
    sv: (data) => `${data.acceptedByName || 'Någon'} accepterade din inbjudan`,
    en: (data) => `${data.acceptedByName || 'They'} accepted your invitation`,
  },
  EVENT_RSVP_REQUESTED: {
    fa: (data) =>
      `${data.requesterName || 'یک عضو'} درخواست شرکت در «${data.eventTitle || 'رویداد'}» را داد`,
    sv: (data) =>
      `${data.requesterName || 'En medlem'} vill delta i “${data.eventTitle || 'evenemanget'}”`,
    en: (data) =>
      `${data.requesterName || 'A member'} asked to join “${data.eventTitle || 'the event'}”`,
  },
  EVENT_RSVP_APPROVED: {
    fa: (data) => `درخواستت برای «${data.eventTitle || 'رویداد'}» تأیید شد`,
    sv: (data) => `Din begäran till “${data.eventTitle || 'evenemanget'}” godkändes`,
    en: (data) => `Your request for “${data.eventTitle || 'the event'}” was approved`,
  },
  EVENT_RSVP_REJECTED: {
    fa: (data) => `درخواستت برای «${data.eventTitle || 'رویداد'}» رد شد`,
    sv: (data) => `Din begäran till “${data.eventTitle || 'evenemanget'}” avslogs`,
    en: (data) => `Your request for “${data.eventTitle || 'the event'}” was declined`,
  },
  EVENT_WAITLIST_PROMOTED: {
    fa: (data) => `ظرفیت «${data.eventTitle || 'رویداد'}» باز شد و حضور شما تأیید شد!`,
    sv: (data) => `En plats öppnades på “${data.eventTitle || 'evenemanget'}” — du är med!`,
    en: (data) => `A spot opened for “${data.eventTitle || 'the event'}” — you are confirmed!`,
  },
  HOST_NEW_EVENT: {
    fa: (data) => `میزبان دنبال‌شده رویداد جدیدی منتشر کرد: «${data.eventTitle || 'رویداد'}»`,
    sv: (data) => `En värd du följer skapade “${data.eventTitle || 'ett nytt evenemang'}”`,
    en: (data) => `A host you follow posted “${data.eventTitle || 'a new event'}”`,
  },
  EVENT_MESSAGE_REPLY: {
    fa: (data) => `${data.senderName || 'یک عضو'} در «${data.eventTitle || 'رویداد'}» به پیام شما پاسخ داد`,
    sv: (data) =>
      `${data.senderName || 'En medlem'} svarade dig i “${data.eventTitle || 'evenemanget'}”`,
    en: (data) => `${data.senderName || 'A member'} replied to you in “${data.eventTitle || 'the event'}”`,
  },
  EVENT_HOST_MESSAGE: {
    fa: (data) => `میزبان در چت «${data.eventTitle || 'رویداد'}» پیام داد`,
    sv: (data) => `Värden skrev i chatten för “${data.eventTitle || 'evenemanget'}”`,
    en: (data) => `The host wrote in the “${data.eventTitle || 'event'}” chat`,
  },
  EVENT_COMMENT: {
    fa: (data) => `نظر تازه‌ای زیر «${data.eventTitle || 'رویداد'}» نوشته شد`,
    sv: (data) => `Ny kommentar på “${data.eventTitle || 'evenemanget'}”`,
    en: (data) => `New comment on “${data.eventTitle || 'your event'}”`,
  },
  EVENT_GUEST_REMOVED: {
    fa: (data) => `میزبان حضور شما در «${data.eventTitle || 'رویداد'}» را لغو کرد`,
    sv: (data) => `Värden tog bort dig från “${data.eventTitle || 'evenemanget'}”`,
    en: (data) => `The host removed you from “${data.eventTitle || 'the event'}”`,
  },
  REPORT_RESOLVED: {
    fa: () => 'گزارش شما بررسی شد و اقدام لازم انجام گرفت',
    sv: () => 'Din anmälan granskades och åtgärder vidtogs',
    en: () => 'Your report was reviewed and action was taken',
  },
  REPORT_DISMISSED: {
    fa: () => 'گزارش شما بررسی شد؛ در این مرحله اقدامی لازم نبود',
    sv: () => 'Din anmälan granskades; inga åtgärder behövdes',
    en: () => 'Your report was reviewed; no action was needed',
  },
  HOST_REVIEW_APPROVED: {
    fa: () => 'درخواست میزبانی شما تأیید شد',
    sv: () => 'Din värdansökan godkändes',
    en: () => 'Your hosting request was approved',
  },
  HOST_REVIEW_REJECTED: {
    fa: () => 'درخواست میزبانی شما تأیید نشد',
    sv: () => 'Din värdansökan godkändes inte',
    en: () => 'Your hosting request was not approved',
  },
};

/** Where a notice takes the member when they open it. */
export const NOTIFICATION_HREF: Record<NotificationType, string> = {
  EVENT_CANCELLED: '/events',
  EVENT_UPDATED: '/events',
  EVENT_RSVP_REQUESTED: '/events',
  EVENT_RSVP_APPROVED: '/events',
  EVENT_RSVP_REJECTED: '/events',
  EVENT_WAITLIST_PROMOTED: '/events',
  HOST_NEW_EVENT: '/events',
  EVENT_MESSAGE_REPLY: '/events',
  EVENT_HOST_MESSAGE: '/events',
  EVENT_COMMENT: '/events',
  EVENT_GUEST_REMOVED: '/events',
  INVITE_RECEIVED: '/invites',
  INVITE_ACCEPTED: '/chat',
  REPORT_RESOLVED: '/profile',
  REPORT_DISMISSED: '/profile',
  HOST_REVIEW_APPROVED: '/profile',
  HOST_REVIEW_REJECTED: '/profile',
};

/**
 * The API ships new notice types before every client bundle is updated. An
 * unknown type must render a plain line, not throw while the bell is drawn (the
 * table lookup would be a TypeError on server data we do not control).
 */
const UNKNOWN_NOTIFICATION: Record<Language, Copy> = {
  fa: () => 'اعلان تازه‌ای دارید',
  sv: () => 'Du har en ny avisering',
  en: () => 'You have a new notification',
};

export function notificationText(
  notification: Pick<NotificationItem, 'type' | 'data'>,
  lang: Language
): string {
  const byLanguage = (NOTIFICATION_TEXT as Partial<Record<string, Record<Language, Copy>>>)[
    notification.type
  ];
  const copy = byLanguage?.[lang] ?? UNKNOWN_NOTIFICATION[lang];
  return copy(notification.data ?? {});
}

/**
 * Event notices open the event itself. They go through the member's own events
 * page because `/events?event=` only opens events that are publicly listed.
 */
export function notificationHref(type: string, data?: NotificationData): string {
  const screen = (NOTIFICATION_HREF as Record<string, string>)[type] ?? '/events';
  return screen === '/events' && data?.eventId
    ? `/my-events?event=${encodeURIComponent(data.eventId)}`
    : screen;
}

/** Notices that carry the host's own words to the guest. */
export const HAS_HOST_REASON: ReadonlySet<string> = new Set([
  'EVENT_RSVP_APPROVED',
  'EVENT_RSVP_REJECTED',
  'EVENT_GUEST_REMOVED',
]);

/** The host's decision reason, shown under RSVP outcomes. */
export function notificationReasonLabel(lang: Language, reason: string): string {
  if (lang === 'fa') return `دلیل میزبان: ${reason}`;
  if (lang === 'sv') return `Värdens anledning: ${reason}`;
  return `Host’s reason: ${reason}`;
}
