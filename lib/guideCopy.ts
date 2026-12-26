import { EXTRA_GUIDE_COPY } from './extraGuideCopy';
import type { GuideSlug } from './guides';
import type { Language } from './i18n';
import type {
  GuideCopy,
  GuideDates,
  GuideLabels,
  GuideRelatedLink,
  GuideSection,
  GuidesIndexCopy,
} from './guide-copy/types';
import { guideCopy as fikaPlanning } from './guide-copy/fika-planning';
import { guideCopy as iranianEventsStockholm } from './guide-copy/iranian-events-stockholm';
import { guideCopy as iranianEventsGoteborg } from './guide-copy/iranian-events-goteborg';
import { guideCopy as iranianEventsMalmo } from './guide-copy/iranian-events-malmo';
import { guideCopy as iranianEventsUppsala } from './guide-copy/iranian-events-uppsala';
import { guideCopy as nowruzEventsSweden } from './guide-copy/nowruz-events-sweden';
import { guideCopy as yaldaEventsSweden } from './guide-copy/yalda-events-sweden';
import { guideCopy as studentLifeSweden } from './guide-copy/student-life-sweden';
import { guideCopy as hostASafeMeetup } from './guide-copy/host-a-safe-meetup';

export type {
  GuideCopy,
  GuideDates,
  GuideLabels,
  GuideRelatedLink,
  GuideSection,
  GuidesIndexCopy,
};

/**
 * One explicit date pair per guide. Publication dates stay fixed; updatedAt
 * moves only when that article really changes. The guides index uses the
 * latest update across the set.
 */
export const GUIDE_DATES: Record<GuideSlug, GuideDates> = {
  'fika-planning': { publishedAt: '2026-12-22', updatedAt: '2026-12-24' },
  'iranian-events-stockholm': { publishedAt: '2026-12-22', updatedAt: '2026-12-24' },
  'iranian-events-goteborg': { publishedAt: '2026-12-22', updatedAt: '2026-12-24' },
  'iranian-events-malmo': { publishedAt: '2026-12-22', updatedAt: '2026-12-24' },
  'iranian-events-uppsala': { publishedAt: '2026-12-23', updatedAt: '2026-12-24' },
  'nowruz-events-sweden': { publishedAt: '2026-12-23', updatedAt: '2026-12-24' },
  'yalda-events-sweden': { publishedAt: '2026-12-23', updatedAt: '2026-12-24' },
  'ramadan-eid-events-sweden': { publishedAt: '2026-12-24', updatedAt: '2026-12-24' },
  'iranian-concerts-culture-nights-sweden': { publishedAt: '2026-12-24', updatedAt: '2026-12-24' },
  'student-life-sweden': { publishedAt: '2026-12-22', updatedAt: '2026-12-24' },
  'host-a-safe-meetup': { publishedAt: '2026-12-22', updatedAt: '2026-12-24' },
  'iranian-events-sweden': { publishedAt: '2026-12-25', updatedAt: '2026-12-25' },
  'meet-iranians-sweden': { publishedAt: '2026-12-25', updatedAt: '2026-12-25' },
};

export function guideDates(slug: GuideSlug): GuideDates {
  return GUIDE_DATES[slug];
}

/** Latest real update across all guides, used by the guides index sitemap row. */
export const GUIDES_INDEX_UPDATED_AT = Object.values(GUIDE_DATES)
  .map((dates) => dates.updatedAt)
  .sort()
  .at(-1) as string;

const GUIDE_DATE_LOCALE: Record<Language, string> = {
  fa: 'fa-IR',
  sv: 'sv-SE',
  en: 'en-GB',
};

/** Gregorian date label in the page language, matching the ISO date in markup. */
export function formatGuideDate(isoDate: string, lang: Language): string {
  return new Intl.DateTimeFormat(GUIDE_DATE_LOCALE[lang], {
    calendar: 'gregory',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00.000Z`));
}

export const GUIDE_PAGE_LABELS: Record<Language, GuideLabels> = {
  fa: {
    breadcrumb: 'مسیر صفحه',
    home: 'خانه',
    guides: 'راهنماها',
    readGuide: 'خواندن راهنما',
    allGuidesCta: 'همهٔ راهنماها',
    eventsCta: 'دیدن ایونت‌ها',
    citiesTitle: 'راهنمای شهرها',
    hostCta: 'ساخت حساب و میزبانی',
    relatedTitle: 'صفحه‌های مرتبط',
    author: 'تیم تیل‌ساماناس',
    published: 'انتشار',
    updated: 'به‌روزرسانی',
  },
  sv: {
    breadcrumb: 'Brödsmulor',
    home: 'Hem',
    guides: 'Guider',
    readGuide: 'Läs guiden',
    allGuidesCta: 'Alla guider',
    eventsCta: 'Se evenemang',
    citiesTitle: 'Stadsguider',
    hostCta: 'Skapa konto och arrangera',
    relatedTitle: 'Relaterade sidor',
    author: 'Tillsamanas-teamet',
    published: 'Publicerad',
    updated: 'Uppdaterad',
  },
  en: {
    breadcrumb: 'Breadcrumb',
    home: 'Home',
    guides: 'Guides',
    readGuide: 'Read the guide',
    allGuidesCta: 'All guides',
    eventsCta: 'Browse events',
    citiesTitle: 'City guides',
    hostCta: 'Create an account and host',
    relatedTitle: 'Related pages',
    author: 'Tillsamanas team',
    published: 'Published',
    updated: 'Updated',
  },
};

export const GUIDES_INDEX_COPY: Record<Language, GuidesIndexCopy> = {
  fa: {
    metaTitle: 'راهنماهای ایرانیان سوئد',
    metaDescription:
      'ایونت‌های ایرانیان در سوئد و دیدن ایرانیان در سوئد: راهنماهای استکهلم، یوتبوری، مالمو و اوپسالا، نوروز، یلدا، رمضان، کنسرت، فیکا، زندگی دانشجویی و میزبانی امن.',
    eyebrow: 'راهنماها',
    heading: 'راهنماهای دورهمی و زندگی در سوئد',
    intro: [
      'زندگی در سوئد وقتی قواعد و روال‌ها را بشناسی راحت‌تر می‌شود. این راهنماها به پرسش‌های رایج ایرانیان مقیم سوئد جواب می‌دهند: پیدا کردن ایونت‌های ایرانیان در سوئد و در استکهلم، یوتبوری، مالمو و اوپسالا، دیدن ایرانیان در سوئد، تاریخ نوروز، یلدا و رمضان، کنسرت‌ها و شب‌های فرهنگی، برنامه‌ریزی فیکا، زندگی دانشجویی و میزبانی یک دورهمی امن.',
      'هر راهنما به فارسی، سوئدی و انگلیسی نوشته شده و هر کدام به فهرست زندهٔ ایونت‌ها، صفحه‌های شهرها و راهنماهای مرتبط لینک می‌دهد تا از خواندن به دیدار آدم‌ها برسی.',
    ],
  },
  sv: {
    metaTitle: 'Guider för iranier i Sverige',
    metaDescription:
      'Iranska evenemang i Sverige och träffa iranier i Sverige: Stockholm, Göteborg, Malmö, Uppsala, Nowruz, Yalda, Ramadan, konserter, fika, studentliv och tryggt värdskap.',
    eyebrow: 'Guider',
    heading: 'Guider för träffar och livet i Sverige',
    intro: [
      'Livet i Sverige blir enklare när du vet hur saker fungerar. Här är guider som svarar på vanliga frågor från iranier som bor här: hur du hittar iranska evenemang i Sverige och i Stockholm, Göteborg, Malmö och Uppsala, hur du kan träffa iranier i Sverige, när Nowruz, Yalda och Ramadan infaller, var du hittar persiska konserter, hur du planerar en fika, hur studentlivet fungerar och hur du ordnar en trygg träff.',
      'Alla guider finns på persiska, svenska och engelska, med verkliga datum där datum spelar roll. Varje guide länkar till den aktuella evenemangslistan, stadssidorna och relaterade guider så att du kan gå från läsning till att träffa människor med några klick.',
    ],
  },
  en: {
    metaTitle: 'Guides for Iranians in Sweden',
    metaDescription:
      'Iranian events in Sweden and how to meet Iranians in Sweden: Stockholm, Göteborg, Malmö, Uppsala, Nowruz, Yalda, Ramadan, concerts, fika, student life and hosting.',
    eyebrow: 'Guides',
    heading: 'Guides for meetups and life in Sweden',
    intro: [
      'Real life in Sweden is easier when you know how things work. These guides answer common questions from Iranians living here: how to find Iranian events in Sweden and in Stockholm, Göteborg, Malmö and Uppsala, how to meet Iranians in Sweden, when Nowruz, Yalda and Ramadan fall, where to hear Persian concerts, how to plan a fika, what student life is like and how to host a safe meetup.',
      'Every guide is written in Persian, Swedish and English, with real dates where dates matter. Each one links to the live events list, the city hubs and related guides so you can go from reading to meeting people in a few clicks.',
    ],
  },
};

export const GUIDE_COPY: Record<GuideSlug, Record<Language, GuideCopy>> = {
  'fika-planning': fikaPlanning,
  'iranian-events-stockholm': iranianEventsStockholm,
  'iranian-events-goteborg': iranianEventsGoteborg,
  'iranian-events-malmo': iranianEventsMalmo,
  'iranian-events-uppsala': iranianEventsUppsala,
  'nowruz-events-sweden': nowruzEventsSweden,
  'yalda-events-sweden': yaldaEventsSweden,
  'student-life-sweden': studentLifeSweden,
  'host-a-safe-meetup': hostASafeMeetup,
  ...EXTRA_GUIDE_COPY,
};
