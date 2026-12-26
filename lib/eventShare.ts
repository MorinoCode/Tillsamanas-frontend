import { eventLocalizedTitle, eventPriceLabel, eventWhenLabel } from './eventFacts';
import { eventPageUrl } from './eventPages';
import type { Language } from './i18n';
import { formatLocation } from './location';
import { truncateAtWord } from './text';
import type { EventItem } from './types';

/**
 * Sharing for public events, guides and city hubs: the canonical page URL,
 * prewritten captions in fa, sv and en, and one-click Telegram, WhatsApp and
 * phone share links for any visitor (guests, attendees and hosts).
 *
 * Captions and prefilled share text use only facts that are public on the
 * page. Private addresses, private details and guest data never enter a
 * caption or a share link. Channel links add a `utm_source` marker so future
 * traffic reports can show which channel works; the canonical link and copy
 * captions stay clean.
 */

export interface EventShareLabels {
  title: string;
  hint: string;
  linkLabel: string;
  copyLink: string;
  copyCaption: string;
  copied: string;
  copyFailed: string;
  rowCopyFailed: string;
  share: string;
  shareFailed: string;
  captionLangs: Record<Language, string>;
  channels: {
    telegram: string;
    whatsapp: string;
    phone: string;
  };
}

const SHARE_UI: Record<
  Language,
  Pick<
    EventShareLabels,
    'copyLink' | 'copyCaption' | 'copied' | 'copyFailed' | 'rowCopyFailed' | 'shareFailed' | 'captionLangs' | 'channels'
  >
> = {
  fa: {
    copyLink: 'کپی لینک',
    copyCaption: 'کپی متن',
    copied: 'کپی شد',
    copyFailed: 'کپی نشد؛ متن را دستی انتخاب کن.',
    rowCopyFailed: 'کپی نشد؛ از یکی از دکمه‌های اشتراک‌گذاری استفاده کن.',
    shareFailed: 'اشتراک‌گذاری نشد؛ لینک را دستی کپی کن.',
    captionLangs: { fa: 'فارسی', sv: 'سوئدی', en: 'انگلیسی' },
    channels: { telegram: 'تلگرام', whatsapp: 'واتس‌اپ', phone: 'پیامک' },
  },
  sv: {
    copyLink: 'Kopiera länk',
    copyCaption: 'Kopiera text',
    copied: 'Kopierad',
    copyFailed: 'Kunde inte kopiera. Markera texten manuellt.',
    rowCopyFailed: 'Kunde inte kopiera. Använd en av delningsknapparna.',
    shareFailed: 'Kunde inte dela. Kopiera länken manuellt.',
    captionLangs: { fa: 'Persiska', sv: 'Svenska', en: 'Engelska' },
    channels: { telegram: 'Telegram', whatsapp: 'WhatsApp', phone: 'Telefon' },
  },
  en: {
    copyLink: 'Copy link',
    copyCaption: 'Copy caption',
    copied: 'Copied',
    copyFailed: 'Could not copy. Select the text manually.',
    rowCopyFailed: 'Could not copy. Use one of the share buttons.',
    shareFailed: 'Could not share. Copy the link manually.',
    captionLangs: { fa: 'Persian', sv: 'Swedish', en: 'English' },
    channels: { telegram: 'Telegram', whatsapp: 'WhatsApp', phone: 'Phone' },
  },
};

export const EVENT_SHARE_LABELS: Record<Language, EventShareLabels> = {
  fa: {
    title: 'اشتراک‌گذاری این ایونت',
    hint: 'لینک ایونت را با دوستان یا در یک گروه به اشتراک بگذار.',
    linkLabel: 'لینک صفحهٔ ایونت',
    share: 'اشتراک‌گذاری…',
    ...SHARE_UI.fa,
  },
  sv: {
    title: 'Dela evenemanget',
    hint: 'Dela länken till evenemanget med vänner eller i en gruppchatt.',
    linkLabel: 'Länk till evenemanget',
    share: 'Dela…',
    ...SHARE_UI.sv,
  },
  en: {
    title: 'Share this event',
    hint: 'Share the event link with friends or in a group chat.',
    linkLabel: 'Event link',
    share: 'Share…',
    ...SHARE_UI.en,
  },
};

export const GUIDE_SHARE_LABELS: Record<Language, EventShareLabels> = {
  fa: {
    title: 'اشتراک‌گذاری این راهنما',
    hint: 'این راهنما را با دوستان یا در یک گروه به اشتراک بگذار.',
    linkLabel: 'لینک راهنما',
    share: 'اشتراک‌گذاری…',
    ...SHARE_UI.fa,
  },
  sv: {
    title: 'Dela guiden',
    hint: 'Dela guiden med vänner eller i en gruppchatt.',
    linkLabel: 'Länk till guiden',
    share: 'Dela…',
    ...SHARE_UI.sv,
  },
  en: {
    title: 'Share this guide',
    hint: 'Share the guide with friends or in a group chat.',
    linkLabel: 'Guide link',
    share: 'Share…',
    ...SHARE_UI.en,
  },
};

export const CITY_SHARE_LABELS: Record<Language, EventShareLabels> = {
  fa: {
    title: 'اشتراک‌گذاری راهنمای شهر',
    hint: 'راهنمای شهر را با دوستان یا در یک گروه به اشتراک بگذار.',
    linkLabel: 'لینک راهنمای شهر',
    share: 'اشتراک‌گذاری…',
    ...SHARE_UI.fa,
  },
  sv: {
    title: 'Dela stadsguiden',
    hint: 'Dela stadsguiden med vänner eller i en gruppchatt.',
    linkLabel: 'Länk till stadsguiden',
    share: 'Dela…',
    ...SHARE_UI.sv,
  },
  en: {
    title: 'Share this city guide',
    hint: 'Share the city guide with friends or in a group chat.',
    linkLabel: 'City guide link',
    share: 'Share…',
    ...SHARE_UI.en,
  },
};

export interface EventShareTargets {
  telegram: string;
  whatsapp: string;
  phone: string;
}

export type ShareChannel = 'telegram' | 'whatsapp' | 'sms' | 'native';

/**
 * Canonical page URL with a channel marker for outbound shares. Existing query
 * parameters and hashes survive; canonical links and copy captions never use
 * this helper.
 */
export function shareChannelUrl(channel: ShareChannel, url: string): string {
  const marked = new URL(url);
  marked.searchParams.set('utm_source', channel);
  marked.searchParams.set('utm_medium', 'share');
  return marked.toString();
}

/**
 * One-click Telegram, WhatsApp and phone (SMS) share URLs for any page. The
 * prefilled text is the public caption body; the Telegram link passes the
 * channel-marked URL in its own parameter so the link is not posted twice,
 * while the WhatsApp and SMS links include the marked URL at the end.
 */
export function shareTargets(
  body: string,
  url: string
): EventShareTargets {
  const telegramUrl = shareChannelUrl('telegram', url);
  const whatsappUrl = shareChannelUrl('whatsapp', url);
  const smsUrl = shareChannelUrl('sms', url);
  return {
    telegram: `https://t.me/share/url?url=${encodeURIComponent(telegramUrl)}&text=${encodeURIComponent(body)}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${body}\n\n${whatsappUrl}`)}`,
    phone: `sms:?body=${encodeURIComponent(`${body}\n\n${smsUrl}`)}`,
  };
}

const CAPTION_FIELDS: Record<
  Language,
  { when: string; where: string; price: string; details: string }
> = {
  fa: { when: 'زمان', where: 'مکان', price: 'هزینه', details: 'جزئیات و پیوستن' },
  sv: { when: 'När', where: 'Var', price: 'Pris', details: 'Läs mer och gå med' },
  en: { when: 'When', where: 'Where', price: 'Price', details: 'Details and join' },
};

const MAX_SNIPPET = 140;

function descriptionSnippet(description: string): string {
  return truncateAtWord(description, MAX_SNIPPET);
}

function captionBody(
  event: EventItem,
  lang: Language,
  captionTitle: string,
  snippet: string
): string {
  const fields = CAPTION_FIELDS[lang];
  const lines = [
    captionTitle,
    `${fields.when}: ${eventWhenLabel(event, lang)}`,
    `${fields.where}: ${formatLocation(event.venue, event.city, lang)}`,
    `${fields.price}: ${eventPriceLabel(event, lang)}`,
  ];
  if (snippet) lines.push('', snippet);
  return lines.join('\n');
}

function captionWithUrl(
  event: EventItem,
  lang: Language,
  captionTitle: string,
  snippet: string
): string {
  const fields = CAPTION_FIELDS[lang];
  return `${captionBody(event, lang, captionTitle, snippet)}\n\n${fields.details}: ${eventPageUrl(lang, event.id)}`;
}

/** Ready-to-post captions for one public event, one per page language. */
export function eventShareCaptions(event: EventItem): Record<Language, string> {
  const snippet = descriptionSnippet(event.description);
  return {
    fa: captionWithUrl(event, 'fa', eventLocalizedTitle(event, 'fa'), snippet),
    sv: captionWithUrl(event, 'sv', eventLocalizedTitle(event, 'sv'), snippet),
    en: captionWithUrl(event, 'en', eventLocalizedTitle(event, 'en'), snippet),
  };
}

/**
 * One-click Telegram, WhatsApp and phone (SMS) share URLs for one event page.
 * Outbound URLs carry the channel marker; the captions keep the clean
 * canonical URL.
 */
export function eventShareTargets(event: EventItem, lang: Language): EventShareTargets {
  const url = eventPageUrl(lang, event.id);
  const snippet = descriptionSnippet(event.description);
  const body = captionBody(event, lang, eventLocalizedTitle(event, lang), snippet);
  return shareTargets(body, url);
}
