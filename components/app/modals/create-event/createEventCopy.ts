import { EventItem } from '@/lib/types';
import { Language } from '@/lib/i18n';
import { EVENT_PLACEHOLDER } from '@/lib/images';
import { stockholmEventEnd, stockholmWallTimeToIso } from '@/lib/time';

export interface CreateEventCopy {
  date: string;
  startTime: string;
  endTime: string;
  endsNextDay: string;
  timezoneHint: string;
  copyTitle: string;
  copyDateHint: string;
  image: string;
  imageHint: string;
  chooseCity: string;
  invalidDate: string;
  pastDate: string;
  titlePlaceholder: string;
  venuePlaceholder: string;
  descriptionPlaceholder: string;
  capacity: string;
  capacityHint: string;
  invalidCapacity: string;
  requiredFields: string;
  titleShort: string;
  priceInvalid: string;
  publicArea: string;
  privateVenue: string;
  privateVenueHint: string;
  privateDetails: string;
  joinPolicy: string;
}

export const CREATE_EVENT_COPY: Record<Language, CreateEventCopy> = {
  fa: {
    date: 'تاریخ برگزاری',
    startTime: 'ساعت شروع',
    endTime: 'ساعت پایان (اختیاری)',
    endsNextDay: 'پایان در روز بعد است.',
    timezoneHint: 'زمان‌ها به وقت استکهلم (Europe/Stockholm) است.',
    copyTitle: 'رویداد تازه از روی قبلی',
    copyDateHint: 'همه‌چیز از رویداد قبلی آمده و تاریخ به همان روز هفته در آینده رفته است. پیش از ثبت بررسی‌اش کنید.',
    image: 'لینک تصویر (اختیاری)',
    imageHint: 'خالی بگذارید تا تصویر پیش‌فرض استفاده شود.',
    chooseCity: 'شهر رویداد را انتخاب کنید.',
    invalidDate: 'تاریخ و ساعت معتبر وارد کنید.',
    pastDate: 'زمان رویداد باید در آینده باشد.',
    titlePlaceholder: 'مثال: شب شعر و فیکا در سودرمالم',
    venuePlaceholder: 'مثال: Södermalm, Drop Coffee',
    descriptionPlaceholder: 'درباره رویداد بنویسید...',
    capacity: 'ظرفیت (اختیاری)',
    capacityHint: 'خالی بگذارید تا محدودیتی نباشد.',
    invalidCapacity: 'ظرفیت باید عددی بین ۱ و ۱۰۰۰۰ باشد.',
    requiredFields: 'عنوان، مکان عمومی و توضیحات را کامل کنید.',
    titleShort: 'عنوان باید حداقل ۳ کاراکتر باشد.',
    priceInvalid: 'قیمت باید عددی بین ۰ و ۱۰۰۰۰۰ باشد.',
    publicArea: 'محله / مکان عمومی',
    privateVenue: 'آدرس دقیق (فقط مهمانان تأییدشده)',
    privateVenueHint: 'این آدرس در فید، جزئیات عمومی و ICS ناشناس نمایش داده نمی‌شود.',
    privateDetails: 'جزئیات خصوصی (فقط مهمانان تأییدشده)',
    joinPolicy: 'نحوهٔ پیوستن',
  },
  sv: {
    date: 'Datum',
    startTime: 'Starttid',
    endTime: 'Sluttid (valfritt)',
    endsNextDay: 'Slutar nästa dag.',
    timezoneHint: 'Tiderna gäller Stockholms tid (Europe/Stockholm).',
    copyTitle: 'Nytt evenemang från ett tidigare',
    copyDateHint: 'Allt är hämtat från det tidigare evenemanget och datumet är flyttat till samma veckodag framöver. Kontrollera innan du sparar.',
    image: 'Bildlänk (valfritt)',
    imageHint: 'Lämna tomt för standardbilden.',
    chooseCity: 'Välj evenemangets stad.',
    invalidDate: 'Ange ett giltigt datum och en giltig tid.',
    pastDate: 'Evenemanget måste ligga i framtiden.',
    titlePlaceholder: 't.ex. Poesikväll och fika på Södermalm',
    venuePlaceholder: 't.ex. Södermalm, Drop Coffee',
    descriptionPlaceholder: 'Berätta om evenemanget...',
    capacity: 'Antal platser (valfritt)',
    capacityHint: 'Lämna tomt för ingen gräns.',
    invalidCapacity: 'Antalet platser måste vara ett heltal mellan 1 och 10 000.',
    requiredFields: 'Fyll i titel, offentlig plats och beskrivning.',
    titleShort: 'Titeln måste vara minst 3 tecken.',
    priceInvalid: 'Priset måste vara mellan 0 och 100 000.',
    publicArea: 'Område / offentlig plats',
    privateVenue: 'Exakt adress (endast godkända gäster)',
    privateVenueHint: 'Adressen visas inte i flödet, offentliga detaljer eller anonym ICS.',
    privateDetails: 'Privata detaljer (endast godkända gäster)',
    joinPolicy: 'Deltagande',
  },
  en: {
    date: 'Date',
    startTime: 'Start time',
    endTime: 'End time (optional)',
    endsNextDay: 'Ends the next day.',
    timezoneHint: 'Times are in Stockholm time (Europe/Stockholm).',
    copyTitle: 'New event from an earlier one',
    copyDateHint: 'Everything comes from the earlier event and the date moved to the same weekday ahead. Check it before you save.',
    image: 'Image URL (optional)',
    imageHint: 'Leave empty to use the default image.',
    chooseCity: 'Choose the event city.',
    invalidDate: 'Enter a valid date and time.',
    pastDate: 'The event must be in the future.',
    titlePlaceholder: 'e.g. Poetry night and fika in Södermalm',
    venuePlaceholder: 'e.g. Södermalm, Drop Coffee',
    descriptionPlaceholder: 'Tell people about the event...',
    capacity: 'Capacity (optional)',
    capacityHint: 'Leave empty for no limit.',
    invalidCapacity: 'Capacity must be a whole number between 1 and 10,000.',
    requiredFields: 'Fill in the title, public place and description.',
    titleShort: 'The title must be at least 3 characters.',
    priceInvalid: 'The price must be between 0 and 100,000.',
    publicArea: 'Area / public place',
    privateVenue: 'Exact address (approved guests only)',
    privateVenueHint: 'This address is not shown in the feed, public details or anonymous ICS.',
    privateDetails: 'Private details (approved guests only)',
    joinPolicy: 'Who can join',
  },
};

export interface EventFormFields {
  title: string;
  category: string;
  city: string;
  date: string;
  time: string;
  endTime: string;
  priceSEK: number;
  capacity: string;
  venue: string;
  privateVenue: string;
  privateDetails: string;
  swishNumber?: string;
  swishRecipient?: string;
  joinPolicy: 'OPEN' | 'APPROVAL' | 'INVITE_ONLY';
  description: string;
  imageUrl: string;
}

export type ValidateEventPayloadResult =
  | { ok: true; payload: Partial<EventItem> }
  | { ok: false; error: string };

/**
 * Validate event form inputs and construct the API payload.
 * Preserves Stockholm timezone conversion, 60-second API slack, and
 * edit-mode rules (keeping an existing start time or clearing capacity).
 */
export function validateAndBuildEventPayload(
  fields: EventFormFields,
  copy: CreateEventCopy,
  existingEvent: EventItem | null,
  nowMs: number = Date.now()
): ValidateEventPayloadResult {
  if (!fields.title.trim() || !fields.venue.trim() || !fields.description.trim()) {
    return { ok: false, error: copy.requiredFields };
  }
  if (fields.title.trim().length < 3) {
    return { ok: false, error: copy.titleShort };
  }
  const price = Number(fields.priceSEK);
  if (!Number.isFinite(price) || price < 0 || price > 100_000) {
    return { ok: false, error: copy.priceInvalid };
  }
  if (!fields.city) {
    return { ok: false, error: copy.chooseCity };
  }

  const startsAt = stockholmWallTimeToIso(fields.date, fields.time);
  if (!startsAt) {
    return { ok: false, error: copy.invalidDate };
  }

  const keepsExistingStart =
    Boolean(existingEvent) &&
    Math.floor(new Date(existingEvent!.startsAt).getTime() / 60_000) ===
      Math.floor(new Date(startsAt).getTime() / 60_000);
  if (!keepsExistingStart && new Date(startsAt).getTime() <= nowMs + 60_000) {
    return { ok: false, error: copy.pastDate };
  }

  let endsAt: string | null = null;
  if (fields.endTime) {
    endsAt = stockholmEventEnd(fields.date, fields.time, fields.endTime);
    if (!endsAt) {
      return { ok: false, error: copy.invalidDate };
    }
  }

  const payload: Partial<EventItem> = {
    title: fields.title.trim(),
    category: fields.category,
    city: fields.city,
    startsAt,
    endsAt,
    priceSEK: price,
    isFree: price === 0,
    venue: fields.venue.trim(),
    publicArea: fields.venue.trim(),
    privateVenue: fields.privateVenue.trim() || null,
    privateDetails: fields.privateDetails.trim() || null,
    ...(price > 0 && fields.swishNumber?.trim()
      ? {
          swishNumber: fields.swishNumber.trim(),
          swishRecipient: fields.swishRecipient?.trim() || null,
        }
      : { swishNumber: null, swishRecipient: null }),
    joinPolicy: fields.joinPolicy,
    description: fields.description.trim(),
    imageUrl: fields.imageUrl.trim() || EVENT_PLACEHOLDER,
    isGoing: true,
    attendeeCount: 1,
  };

  if (fields.capacity.trim()) {
    const parsed = Number(fields.capacity);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
      return { ok: false, error: copy.invalidCapacity };
    }
    payload.spotsLeft = parsed;
  } else if (existingEvent) {
    payload.spotsLeft = null;
  }

  return { ok: true, payload };
}
