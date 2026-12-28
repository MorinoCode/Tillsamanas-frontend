import type { Language } from './i18n';

/**
 * One place for the API's refusal codes that a member can act on.
 *
 * The API owns the reason and the English message. The client only translates
 * the code; an unknown code falls back to the API message, then to the action's
 * own fallback. This keeps invite and RSVP failures specific without copying
 * backend prose into every component.
 */
const COPY: Record<string, Record<Language, string>> = {
  INVITE_ALREADY_PENDING: {
    fa: 'بین شما و این عضو یک دعوت‌نامه در انتظار پاسخ است.',
    sv: 'Det finns redan en inbjudan som väntar på svar mellan er.',
    en: 'There is already a pending invitation between you two.',
  },
  RECIPIENT_PRIVATE: {
    fa: 'این عضو در حال حاضر دعوت‌نامه نمی‌پذیرد.',
    sv: 'Den här medlemmen tar inte emot inbjudningar just nu.',
    en: 'This member is not accepting invitations right now.',
  },
  RECIPIENT_BLOCKED: {
    fa: 'امکان دعوت این عضو وجود ندارد.',
    sv: 'Det går inte att bjuda in den här medlemmen.',
    en: 'You cannot invite this member.',
  },
  RECIPIENT_DEMO: {
    fa: 'پروفایل‌های نمونه دعوت‌نامه نمی‌پذیرند.',
    sv: 'Provprofiler kan inte ta emot inbjudningar.',
    en: 'Sample profiles cannot receive invitations.',
  },
  RECIPIENT_NOT_FOUND: {
    fa: 'این عضو در دسترس نیست.',
    sv: 'Den här medlemmen är inte tillgänglig.',
    en: 'This member is not available.',
  },
  INVITE_SELF: {
    fa: 'نمی‌توانید خودتان را دعوت کنید.',
    sv: 'Du kan inte bjuda in dig själv.',
    en: 'You cannot invite yourself.',
  },
  INVITE_RATE_LIMITED: {
    fa: 'تعداد دعوت‌نامه‌های امروز زیاد است. کمی بعد دوباره تلاش کنید.',
    sv: 'För många inbjudningar i dag. Försök igen senare.',
    en: 'Too many invitations today. Try again later.',
  },
  INVITE_NOT_ATTENDEE: {
    fa: 'فقط میزبان یا مهمان این رویداد می‌تواند دعوت بفرستد.',
    sv: 'Bara värden eller en gäst kan bjuda in till evenemanget.',
    en: 'Only the host or an attendee can invite people to this event.',
  },
  EVENT_NOT_FOUND: {
    fa: 'این رویداد در دسترس نیست.',
    sv: 'Det här evenemanget är inte tillgängligt.',
    en: 'This event is not available.',
  },
  EVENT_CANCELLED: {
    fa: 'این رویداد لغو شده است.',
    sv: 'Det här evenemanget har ställts in.',
    en: 'This event was cancelled.',
  },
  EVENT_STARTED: {
    fa: 'این رویداد شروع شده است.',
    sv: 'Det här evenemanget har redan börjat.',
    en: 'This event has already started.',
  },
  EVENT_ENDED: {
    fa: 'این رویداد به پایان رسیده است.',
    sv: 'Det här evenemanget har redan slutat.',
    en: 'This event has already ended.',
  },
  EVENT_INVITE_ONLY: {
    fa: 'شرکت در این رویداد فقط با دعوت‌نامه ممکن است.',
    sv: 'Det här evenemanget är endast för inbjudna.',
    en: 'This event is invitation only.',
  },
  EVENT_FULL: {
    fa: 'ظرفیت این رویداد تکمیل شده است.',
    sv: 'Evenemanget är fullt.',
    en: 'This event is full.',
  },
  EVENT_UNAVAILABLE: {
    fa: 'این رویداد در دسترس نیست.',
    sv: 'Det här evenemanget är inte tillgängligt.',
    en: 'This event is not available.',
  },
  EVENT_BLOCKED_ATTENDEE: {
    fa: 'این رویداد در دسترس نیست، چون یکی از مهمانان بلاک شده است.',
    sv: 'Evenemanget är inte tillgängligt eftersom en gäst är blockerad.',
    en: 'This event is not available because someone attending is blocked.',
  },
  RSVP_HOST_DECLINED: {
    fa: 'میزبان درخواست شما را رد کرده است.',
    sv: 'Värden har avslagit din förfrågan.',
    en: 'The host declined your request.',
  },
  EVENT_HAS_GUESTS: {
    fa: 'کسی به این رویداد پیوسته یا درخواست داده است؛ فقط می‌توانید آن را لغو کنید.',
    sv: 'Någon har gått med eller bett om plats. Du kan bara ställa in evenemanget.',
    en: 'Someone joined or asked to join this event. You can only cancel it.',
  },
  EVENT_UNDER_MODERATION: {
    fa: 'این رویداد در حال بررسی تیم ایمنی است و فعلاً حذف نمی‌شود.',
    sv: 'Evenemanget granskas av säkerhetsteamet och kan inte raderas just nu.',
    en: 'The safety team is reviewing this event, so it cannot be deleted now.',
  },
  COMMENT_PRIVATE_LOCATION: {
    fa: 'آدرس دقیق را در نظر عمومی ننویسید؛ آن را فقط در چت مهمان‌ها بفرستید.',
    sv: 'Skriv inte den exakta adressen i en offentlig kommentar. Använd gästchatten.',
    en: 'Do not write the exact address in a public comment. Use the guest chat.',
  },
  REPLY_UNAVAILABLE: {
    fa: 'پیامی که به آن پاسخ می‌دهید دیگر در دسترس نیست.',
    sv: 'Meddelandet du svarar på finns inte längre.',
    en: 'The message you are replying to is no longer available.',
  },
  MESSAGE_EDIT_EXPIRED: {
    fa: 'پیام فقط تا ۱۵ دقیقه پس از ارسال قابل ویرایش است.',
    sv: 'Ett meddelande kan bara redigeras inom 15 minuter.',
    en: 'A message can only be edited within 15 minutes.',
  },
  MESSAGE_NOT_FOUND: {
    fa: 'این پیام دیگر در دسترس نیست.',
    sv: 'Meddelandet finns inte längre.',
    en: 'This message is no longer available.',
  },
  EXCLUSIVE_CATEGORY_RESERVED: {
    fa: 'دستهٔ «ویژهٔ تیل‌ساماناس» فقط برای رویدادهای خود پلتفرم است.',
    sv: 'Kategorin "Tillsamanas exclusive" är bara för Tillsamanas egna evenemang.',
    en: 'The Tillsamanas Exclusive category is only for Tillsamanas events.',
  },
};

export function flowErrorMessage(
  code: string | undefined,
  lang: Language,
  apiMessage: string | undefined,
  fallback: string
): string {
  const copy = code ? COPY[code] : undefined;
  if (copy) return copy[lang];
  return apiMessage || fallback;
}
