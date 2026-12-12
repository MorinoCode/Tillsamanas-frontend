'use client';

import React, { useLayoutEffect, useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { EventItem } from '@/lib/types';
import { DICTIONARY, Language } from '@/lib/i18n';
import { Modal } from '@/components/ui/Modal';
import { stockholmEventEnd, stockholmPickerValues, stockholmWallTimeToIso } from '@/lib/time';
import { SWEDISH_CITIES } from '@/lib/cities';

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (eventData: Partial<EventItem>) => Promise<boolean> | boolean;
  /** When set, the dialog edits this event instead of creating a new one. */
  event?: EventItem | null;
  onUpdate?: (eventId: string, eventData: Partial<EventItem>) => Promise<boolean> | boolean;
  /** Host's own city: the form must not silently place a new event elsewhere. */
  defaultCity?: string;
  lang: Language;
}

const COPY: Record<Language, {
  date: string;
  startTime: string;
  endTime: string;
  endsNextDay: string;
  timezoneHint: string;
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
}> = {
  fa: {
    date: 'تاریخ برگزاری',
    startTime: 'ساعت شروع',
    endTime: 'ساعت پایان (اختیاری)',
    endsNextDay: 'پایان در روز بعد است.',
    timezoneHint: 'زمان‌ها به وقت استکهلم (Europe/Stockholm) است.',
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

const DEFAULT_IMAGE = '/assets/images/event-placeholder.png';

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  event = null,
  onUpdate,
  defaultCity = '',
  lang,
}) => {
  const t = DICTIONARY[lang];
  const copy = COPY[lang];
  const initial = stockholmPickerValues(null);
  // Today's calendar date in Stockholm, so the picker cannot offer yesterday.
  const earliestDate = stockholmPickerValues(new Date().toISOString()).date;

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('CULTURE');
  const [city, setCity] = useState(defaultCity);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState('19:00');
  const [endTime, setEndTime] = useState('');
  const [priceSEK, setPriceSEK] = useState(0);
  const [capacity, setCapacity] = useState('');
  const [venue, setVenue] = useState('');
  const [privateVenue, setPrivateVenue] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [joinPolicy, setJoinPolicy] = useState<'OPEN' | 'APPROVAL' | 'INVITE_ONLY'>('OPEN');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Initialise the controlled fields before the first paint. A plain effect can
  // run after a fast user starts typing on a reopened edit dialog and overwrite
  // the cleared address with the previous value.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const picker = stockholmPickerValues(event?.startsAt ?? null);
    const endPicker = event?.endsAt ? stockholmPickerValues(event.endsAt) : null;
    setTitle(event?.title ?? '');
    setCategory(event?.category ?? 'CULTURE');
    setCity(event ? event.city : defaultCity);
    setDate(picker.date);
    setTime(picker.time);
    setEndTime(endPicker ? endPicker.time : '');
    setPriceSEK(event?.priceSEK ?? 0);
    setCapacity(event?.spotsLeft == null ? '' : String(event.spotsLeft));
    setVenue(event?.venue ?? '');
    setPrivateVenue(event?.privateVenue ?? '');
    setPrivateDetails(event?.privateDetails ?? '');
    setJoinPolicy(event?.joinPolicy ?? 'OPEN');
    setDescription(event?.description ?? '');
    setImageUrl(
      event?.imageUrl && event.imageUrl !== '/assets/images/event-placeholder.png'
        ? event.imageUrl
        : ''
    );
    setErrorMessage(null);
  }, [isOpen, event, defaultCity]);

  // Make the cross-midnight assumption visible instead of silently moving the
  // end to the next day.
  const endsNextDay = Boolean(endTime) && endTime <= time;

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    if (!title.trim() || !venue.trim() || !description.trim()) {
      setErrorMessage(copy.requiredFields);
      return;
    }
    if (title.trim().length < 3) {
      setErrorMessage(copy.titleShort);
      return;
    }
    const price = Number(priceSEK);
    if (!Number.isFinite(price) || price < 0 || price > 100_000) {
      setErrorMessage(copy.priceInvalid);
      return;
    }
    if (!city) {
      setErrorMessage(copy.chooseCity);
      return;
    }

    const startsAt = stockholmWallTimeToIso(date, time);
    if (!startsAt) {
      setErrorMessage(copy.invalidDate);
      return;
    }
    // The API requires a minute of slack, so validating against exactly `now`
    // let a start 30 seconds ahead pass here and fail after the modal closed.
    // An existing start may be resent unchanged: editing the venue or capacity
    // of a gathering that has already begun is legitimate.
    // The picker has minute precision, so compare minutes rather than exact
    // milliseconds; the stored seconds must not count as a changed start.
    const keepsExistingStart =
      Boolean(event) &&
      Math.floor(new Date(event!.startsAt).getTime() / 60_000) ===
        Math.floor(new Date(startsAt).getTime() / 60_000);
    if (!keepsExistingStart && new Date(startsAt).getTime() <= Date.now() + 60_000) {
      setErrorMessage(copy.pastDate);
      return;
    }

    let endsAt: string | null = null;
    if (endTime) {
      endsAt = stockholmEventEnd(date, time, endTime);
      if (!endsAt) {
        setErrorMessage(copy.invalidDate);
        return;
      }
    }

    const payload: Partial<EventItem> = {
      title: title.trim(),
      category,
      city,
      startsAt,
      endsAt,
      priceSEK: price,
      isFree: price === 0,
      venue: venue.trim(),
      publicArea: venue.trim(),
      privateVenue: privateVenue.trim() || null,
      privateDetails: privateDetails.trim() || null,
      joinPolicy,
      description: description.trim(),
      imageUrl: imageUrl.trim() || DEFAULT_IMAGE,
      isGoing: true,
      attendeeCount: 1,
    };
    if (capacity.trim()) {
      const parsed = Number(capacity);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10000) {
        setErrorMessage(copy.invalidCapacity);
        return;
      }
      payload.spotsLeft = parsed;
    } else if (event) {
      // Clearing the field removes an existing limit instead of silently
      // keeping the old number.
      payload.spotsLeft = null;
    }

    // Keep the dialog and the host's edits until the API has accepted them.
    setIsSaving(true);
    try {
      const saved = event && onUpdate ? await onUpdate(event.id, payload) : await onCreate(payload);
      if (saved === false) return;
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      label={t.hostEvent}
      panelClassName="max-w-lg max-h-[90vh] overflow-y-auto animate-scale-up"
    >
      <div className="flex items-center justify-between p-5 border-b border-line">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-brand" />
          <h3 className="text-lg font-bold text-ink">
            {event
              ? lang === 'fa'
                ? 'ویرایش رویداد'
                : lang === 'sv'
                  ? 'Redigera evenemang'
                  : 'Edit event'
              : t.hostEvent}
          </h3>
        </div>
        <button
          onClick={onClose}
          aria-label={lang === 'fa' ? 'بستن' : lang === 'sv' ? 'Stäng' : 'Close'}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/5 text-ink/75 transition hover:bg-ink/10 hover:text-ink"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4" noValidate>
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-berry/20 bg-berry/10 p-3 text-xs leading-relaxed text-berry"
          >
            {errorMessage}
          </div>
        )}

        <div>
          <label htmlFor="event-title" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {lang === 'fa' ? 'عنوان رویداد' : lang === 'sv' ? 'Evenemangets titel' : 'Event title'}
          </label>
          <input
            id="event-title"
            type="text"
            required
            maxLength={180}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={copy.titlePlaceholder}
            className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="event-category" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {lang === 'fa' ? 'دسته‌بندی' : lang === 'sv' ? 'Kategori' : 'Category'}
            </label>
            <select
              id="event-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            >
              <option value="CULTURE">{t.culture}</option>
              <option value="PARTY">{t.party}</option>
              <option value="NIGHTLIFE">{t.nightlife}</option>
              <option value="FIKA">{t.fika}</option>
              <option value="SPORTS">{t.sports}</option>
              <option value="GAMES">{t.games}</option>
            </select>
          </div>
          <div>
            <label htmlFor="event-create-city" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {lang === 'fa' ? 'شهر' : lang === 'sv' ? 'Stad' : 'City'}
            </label>
            <select
              id="event-create-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            >
              <option value="">{copy.chooseCity}</option>
              {SWEDISH_CITIES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="event-join-policy" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {copy.joinPolicy}
          </label>
          <select
            id="event-join-policy"
            value={joinPolicy}
            onChange={(e) => setJoinPolicy(e.target.value as 'OPEN' | 'APPROVAL' | 'INVITE_ONLY')}
            className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
          >
            <option value="OPEN">
              {lang === 'fa' ? 'باز — هر عضو می‌تواند بپیوندد' : lang === 'sv' ? 'Öppen — alla kan gå med' : 'Open — anyone can join'}
            </option>
            <option value="APPROVAL">
              {lang === 'fa' ? 'با تأیید میزبان' : lang === 'sv' ? 'Kräver värdens godkännande' : 'Approval required'}
            </option>
            <option value="INVITE_ONLY">
              {lang === 'fa' ? 'فقط با دعوت' : lang === 'sv' ? 'Endast inbjudan' : 'Invite only'}
            </option>
          </select>
        </div>

        {/* A real date and time, not a string the server cannot reason about. */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="event-date" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.date}
            </label>
            <input
              id="event-date"
              type="date"
              required
              min={earliestDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            />
          </div>
          <div>
            <label htmlFor="event-time" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.startTime}
            </label>
            <input
              id="event-time"
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            />
          </div>
        </div>
        <p className="-mt-2 text-[10px] text-ink/65">{copy.timezoneHint}</p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="event-end-time" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.endTime}
            </label>
            <input
              id="event-end-time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              aria-describedby={endsNextDay ? 'event-end-hint' : undefined}
              className="w-full bg-raised border border-line rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            />
            {endsNextDay && (
              <p id="event-end-hint" className="mt-1 text-[10px] text-ink/65">
                {copy.endsNextDay}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="event-price" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {lang === 'fa' ? 'ورودی (کرون SEK)' : lang === 'sv' ? 'Pris (SEK)' : 'Price (SEK)'}
            </label>
            <input
              id="event-price"
              type="number"
              min="0"
              max={100000}
              value={priceSEK}
              onChange={(e) => setPriceSEK(Number(e.target.value))}
              className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="event-venue" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.publicArea}
            </label>
            <input
              id="event-venue"
              type="text"
              required
              maxLength={180}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder={copy.venuePlaceholder}
              className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            />
          </div>
          <div>
            <label htmlFor="event-capacity" className="text-xs font-semibold text-ink/75 block mb-1.5">
              {copy.capacity}
            </label>
            <input
              id="event-capacity"
              type="number"
              min="1"
              max={10000}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              aria-describedby="event-capacity-hint"
              className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
            />
            <p id="event-capacity-hint" className="mt-1 text-[10px] text-ink/65">
              {copy.capacityHint}
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="event-private-venue" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {copy.privateVenue}
          </label>
          <input
            id="event-private-venue"
            type="text"
            maxLength={180}
            value={privateVenue}
            onChange={(e) => setPrivateVenue(e.target.value)}
            className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
          />
          <p className="mt-1 text-[10px] text-ink/65">{copy.privateVenueHint}</p>
        </div>

        <div>
          <label htmlFor="event-private-details" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {copy.privateDetails}
          </label>
          <textarea
            id="event-private-details"
            rows={2}
            maxLength={2000}
            value={privateDetails}
            onChange={(e) => setPrivateDetails(e.target.value)}
            className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition resize-none"
          />
        </div>

        <div>
          <label htmlFor="event-image" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {copy.image}
          </label>
          <input
            id="event-image"
            type="url"
            inputMode="url"
            maxLength={2000}
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://…"
            aria-describedby="event-image-hint"
            className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
          />
          <p id="event-image-hint" className="mt-1 text-[10px] text-ink/65">
            {copy.imageHint}
          </p>
        </div>

        <div>
          <label htmlFor="event-description" className="text-xs font-semibold text-ink/75 block mb-1.5">
            {lang === 'fa' ? 'توضیحات رویداد' : lang === 'sv' ? 'Beskrivning' : 'Description'}
          </label>
          <textarea
            id="event-description"
            required
            rows={3}
            maxLength={5000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={copy.descriptionPlaceholder}
            className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full mt-2 py-3.5 btn-primary text-ink font-bold text-sm rounded-xl shadow-lg shadow-ink/10 transition disabled:opacity-60"
        >
          {event
            ? lang === 'fa'
              ? 'ذخیره تغییرات'
              : lang === 'sv'
                ? 'Spara ändringar'
                : 'Save changes'
            : lang === 'fa'
              ? 'انتشار ایونت'
              : lang === 'sv'
                ? 'Publicera evenemang'
                : 'Publish event'}
        </button>
      </form>
    </Modal>
  );
};
