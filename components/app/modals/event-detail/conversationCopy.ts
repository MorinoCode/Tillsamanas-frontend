import type { Language } from '@/lib/i18n';
import type { EventMessageChannel } from '@/lib/types';

interface ChannelCopy {
  title: string;
  subtitle: string;
  toggleShow: string;
  toggleHide: string;
  loadFailed: string;
  empty: string;
  archived: string;
  placeholder: string;
}

interface SharedCopy {
  loading: string;
  retry: string;
  older: string;
  olderFailed: string;
  send: string;
  save: string;
  cancel: string;
  sendFailed: string;
  deleteFailed: string;
  muteFailed: string;
  reply: string;
  edit: string;
  remove: string;
  reportMessage: string;
  confirmDelete: string;
  replyingTo: (name: string) => string;
  editing: string;
  edited: string;
  deleted: string;
  unavailable: string;
  formerMember: string;
  mute: string;
  unmute: string;
  joined: (name: string) => string;
  changed: { time: string; place: string; both: string; other: string };
  cancelled: string;
}

export const CHANNEL_COPY: Record<EventMessageChannel, Record<Language, ChannelCopy>> = {
  CHAT: {
    fa: {
      title: 'چت گروهی ایونت',
      subtitle: 'فقط برای میزبان و مهمان‌های تأییدشده',
      toggleShow: 'باز کردن چت',
      toggleHide: 'بستن چت',
      loadFailed: 'بارگذاری پیام‌های چت گروهی ناموفق بود.',
      empty: 'هنوز پیامی ارسال نشده؛ اولین پیام هماهنگی را بنویسید!',
      archived: 'این چت گروهی پس از پایان یا لغو رویداد آرشیو شده و فقط قابل مشاهده است.',
      placeholder: 'پیامی برای گروه بنویسید…',
    },
    sv: {
      title: 'Evenemangets gruppchatt',
      subtitle: 'Endast för värden och godkända gäster',
      toggleShow: 'Öppna chatten',
      toggleHide: 'Stäng chatten',
      loadFailed: 'Kunde inte hämta gruppchatten.',
      empty: 'Inga meddelanden än — börja koordinera med gruppen!',
      archived:
        'Gruppchatten är arkiverad och skrivskyddad efter att evenemanget avslutats eller ställts in.',
      placeholder: 'Skriv ett meddelande till gruppen…',
    },
    en: {
      title: 'Event group chat',
      subtitle: 'Only for the host and approved guests',
      toggleShow: 'Open chat',
      toggleHide: 'Close chat',
      loadFailed: 'Could not load group messages.',
      empty: 'No messages yet — start coordinating with the group!',
      archived: 'This group chat is archived and read-only after the event ended or was cancelled.',
      placeholder: 'Message the group…',
    },
  },
  PUBLIC: {
    fa: {
      title: 'پرسش‌ها و نظرها',
      subtitle: 'همهٔ عضوها می‌بینند؛ آدرس یا شمارهٔ تلفن ننویسید',
      toggleShow: 'دیدن نظرها',
      toggleHide: 'بستن نظرها',
      loadFailed: 'بارگذاری نظرها ناموفق بود.',
      empty: 'هنوز نظری نوشته نشده؛ اگر سؤالی دارید از میزبان بپرسید.',
      archived: 'رویداد تمام یا لغو شده است؛ نظرها فقط قابل مشاهده‌اند.',
      placeholder: 'سؤال یا نظر خود را بنویسید…',
    },
    sv: {
      title: 'Frågor och kommentarer',
      subtitle: 'Alla medlemmar ser detta. Skriv inte adress eller telefonnummer',
      toggleShow: 'Visa kommentarer',
      toggleHide: 'Dölj kommentarer',
      loadFailed: 'Kunde inte hämta kommentarerna.',
      empty: 'Inga kommentarer än. Fråga värden om du undrar något.',
      archived: 'Evenemanget är avslutat eller inställt. Kommentarerna kan bara läsas.',
      placeholder: 'Skriv en fråga eller kommentar…',
    },
    en: {
      title: 'Questions and comments',
      subtitle: 'Every member can see this. Do not write an address or phone number',
      toggleShow: 'Show comments',
      toggleHide: 'Hide comments',
      loadFailed: 'Could not load the comments.',
      empty: 'No comments yet. Ask the host if you have a question.',
      archived: 'The event ended or was cancelled. Comments are read-only.',
      placeholder: 'Write a question or comment…',
    },
  },
};

export const MESSAGE_COPY: Record<Language, SharedCopy> = {
  fa: {
    loading: 'در حال بارگذاری پیام‌ها…',
    retry: 'تلاش دوباره',
    older: 'پیام‌های قدیمی‌تر',
    olderFailed: 'پیام‌های قدیمی‌تر بارگذاری نشدند.',
    send: 'ارسال',
    save: 'ذخیره',
    cancel: 'انصراف',
    sendFailed: 'ارسال پیام ناموفق بود. دوباره تلاش کنید.',
    deleteFailed: 'پیام حذف نشد. دوباره تلاش کنید.',
    muteFailed: 'تنظیم اعلان ذخیره نشد. دوباره تلاش کنید.',
    reply: 'پاسخ',
    edit: 'ویرایش',
    remove: 'حذف',
    reportMessage: 'گزارش پیام',
    confirmDelete: 'این پیام برای همه حذف شود؟',
    replyingTo: (name) => `پاسخ به ${name}`,
    editing: 'ویرایش پیام',
    edited: 'ویرایش‌شده',
    deleted: 'پیام حذف شد',
    unavailable: 'این پیام در دسترس نیست',
    formerMember: 'عضو حذف‌شده',
    mute: 'بی‌صدا کردن اعلان‌ها',
    unmute: 'روشن کردن اعلان‌ها',
    joined: (name) => `${name} به رویداد پیوست`,
    changed: {
      time: 'میزبان زمان رویداد را تغییر داد',
      place: 'میزبان مکان رویداد را تغییر داد',
      both: 'میزبان زمان و مکان رویداد را تغییر داد',
      other: 'میزبان رویداد را تغییر داد',
    },
    cancelled: 'میزبان رویداد را لغو کرد',
  },
  sv: {
    loading: 'Laddar meddelanden…',
    retry: 'Försök igen',
    older: 'Äldre meddelanden',
    olderFailed: 'Kunde inte hämta äldre meddelanden.',
    send: 'Skicka',
    save: 'Spara',
    cancel: 'Avbryt',
    sendFailed: 'Kunde inte skicka meddelandet. Försök igen.',
    deleteFailed: 'Meddelandet kunde inte raderas. Försök igen.',
    muteFailed: 'Inställningen kunde inte sparas. Försök igen.',
    reply: 'Svara',
    edit: 'Redigera',
    remove: 'Radera',
    reportMessage: 'Anmäl meddelande',
    confirmDelete: 'Radera meddelandet för alla?',
    replyingTo: (name) => `Svarar ${name}`,
    editing: 'Redigerar meddelande',
    edited: 'redigerat',
    deleted: 'Meddelandet raderades',
    unavailable: 'Meddelandet är inte tillgängligt',
    formerMember: 'Tidigare medlem',
    mute: 'Stäng av aviseringar',
    unmute: 'Slå på aviseringar',
    joined: (name) => `${name} gick med`,
    changed: {
      time: 'Värden ändrade tiden',
      place: 'Värden ändrade platsen',
      both: 'Värden ändrade tid och plats',
      other: 'Värden ändrade evenemanget',
    },
    cancelled: 'Värden ställde in evenemanget',
  },
  en: {
    loading: 'Loading messages…',
    retry: 'Try again',
    older: 'Older messages',
    olderFailed: 'Could not load older messages.',
    send: 'Send',
    save: 'Save',
    cancel: 'Cancel',
    sendFailed: 'Could not send message. Please try again.',
    deleteFailed: 'Could not delete the message. Please try again.',
    muteFailed: 'Could not save the notification setting. Please try again.',
    reply: 'Reply',
    edit: 'Edit',
    remove: 'Delete',
    reportMessage: 'Report message',
    confirmDelete: 'Delete this message for everyone?',
    replyingTo: (name) => `Replying to ${name}`,
    editing: 'Editing message',
    edited: 'edited',
    deleted: 'Message deleted',
    unavailable: 'This message is not available',
    formerMember: 'Former member',
    mute: 'Mute notifications',
    unmute: 'Unmute notifications',
    joined: (name) => `${name} joined the event`,
    changed: {
      time: 'The host changed the time',
      place: 'The host changed the place',
      both: 'The host changed the time and place',
      other: 'The host changed the event',
    },
    cancelled: 'The host cancelled the event',
  },
};
