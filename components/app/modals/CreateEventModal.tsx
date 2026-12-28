'use client';

import React, { useLayoutEffect, useState } from 'react';
import { X, Sparkles } from '@/components/icons';
import { EventItem } from '@/lib/types';
import {
  categoryLabel,
  DICTIONARY,
  EXCLUSIVE_EVENT_CATEGORY,
  HOST_EVENT_CATEGORIES,
  Language,
} from '@/lib/i18n';
import { Modal } from '@/components/ui/Modal';
import { nextWeeklyDate, stockholmPickerValues } from '@/lib/time';
import { SWEDISH_CITIES } from '@/lib/cities';
import { hasCustomEventImage } from '@/lib/images';
import { CREATE_EVENT_COPY, validateAndBuildEventPayload } from './create-event/createEventCopy';
import { EventAccessFields } from './create-event/EventAccessFields';

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (eventData: Partial<EventItem>) => Promise<boolean> | boolean;
  /** When set, the dialog edits this event instead of creating a new one. */
  event?: EventItem | null;
  /** When set, a new event starts from this one's details, on a later date. */
  template?: EventItem | null;
  onUpdate?: (eventId: string, eventData: Partial<EventItem>) => Promise<boolean> | boolean;
  /** Host's own city: the form must not silently place a new event elsewhere. */
  defaultCity?: string;
  /** Official Tillsamanas host: may choose the exclusive category. */
  canHostExclusive?: boolean;
  lang: Language;
}

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  event = null,
  template = null,
  onUpdate,
  defaultCity = '',
  canHostExclusive = false,
  lang,
}) => {
  const t = DICTIONARY[lang];
  const copy = CREATE_EVENT_COPY[lang];
  const initial = stockholmPickerValues(null);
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
  const [swishNumber, setSwishNumber] = useState('');
  const [swishRecipient, setSwishRecipient] = useState('');
  const [joinPolicy, setJoinPolicy] = useState<'OPEN' | 'APPROVAL' | 'INVITE_ONLY'>('OPEN');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Initialise the controlled fields before the first paint so a reopened edit
  // dialog never overwrites fast user input after paint.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const source = event ?? template;
    const picker = stockholmPickerValues(source?.startsAt ?? null);
    const endPicker = source?.endsAt ? stockholmPickerValues(source.endsAt) : null;
    setTitle(source?.title ?? '');
    // A copy is a new event: the exclusive category needs the right again.
    const keepsCategory =
      event || canHostExclusive || source?.category !== EXCLUSIVE_EVENT_CATEGORY;
    setCategory((keepsCategory && source?.category) || 'CULTURE');
    setCity(source ? source.city : defaultCity);
    setDate(!event && template ? nextWeeklyDate(template.startsAt) : picker.date);
    setTime(picker.time);
    setEndTime(endPicker ? endPicker.time : '');
    setPriceSEK(source?.priceSEK ?? 0);
    setCapacity(source?.spotsLeft == null ? '' : String(source.spotsLeft));
    setVenue(source?.venue ?? '');
    setPrivateVenue(source?.privateVenue ?? '');
    setPrivateDetails(source?.privateDetails ?? '');
    setSwishNumber(source?.swishNumber ?? '');
    setSwishRecipient(source?.swishRecipient ?? '');
    setJoinPolicy(source?.joinPolicy ?? 'OPEN');
    setDescription(source?.description ?? '');
    const existingImage = source?.imageUrl.trim() ?? '';
    setImageUrl(hasCustomEventImage(existingImage) ? existingImage : '');
    setErrorMessage(null);
  }, [isOpen, event, template, defaultCity, canHostExclusive]);

  const endsNextDay = Boolean(endTime) && endTime <= time;

  if (!isOpen) return null;

  const categoryOptions: string[] = [...HOST_EVENT_CATEGORIES];
  if (canHostExclusive) categoryOptions.unshift(EXCLUSIVE_EVENT_CATEGORY);
  if (event?.category && !categoryOptions.includes(event.category)) {
    categoryOptions.push(event.category);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const result = validateAndBuildEventPayload(
      {
        title,
        category,
        city,
        date,
        time,
        endTime,
        priceSEK,
        capacity,
        venue,
        privateVenue,
        privateDetails,
        swishNumber,
        swishRecipient,
        joinPolicy,
        description,
        imageUrl,
      },
      copy,
      event
    );

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    setIsSaving(true);
    try {
      const saved =
        event && onUpdate
          ? await onUpdate(event.id, result.payload)
          : await onCreate(result.payload);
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
          <Sparkles className="w-5 h-5" />
          <h3 className="text-lg font-bold text-ink">
            {event
              ? lang === 'fa'
                ? 'ویرایش رویداد'
                : lang === 'sv'
                  ? 'Redigera evenemang'
                  : 'Edit event'
              : template
                ? copy.copyTitle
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
              {categoryOptions.map((option) => (
                <option key={option} value={option}>
                  {categoryLabel(option, lang) || option}
                </option>
              ))}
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
        {!event && template && (
          <p className="-mt-2 text-xs text-ink/75">{copy.copyDateHint}</p>
        )}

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

        <EventAccessFields
          lang={lang}
          copy={copy}
          venue={venue}
          capacity={capacity}
          privateVenue={privateVenue}
          privateDetails={privateDetails}
          imageUrl={imageUrl}
          onVenueChange={setVenue}
          onCapacityChange={setCapacity}
          onPrivateVenueChange={setPrivateVenue}
          onPrivateDetailsChange={setPrivateDetails}
          onImageUrlChange={setImageUrl}
        />

        {Number(priceSEK) > 0 && (
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-forest/20 bg-forest/[0.04] p-3">
            <div>
              <label htmlFor="event-swish-number" className="mb-1 block text-xs font-semibold text-ink/75">
                {lang === 'fa' ? 'شماره Swish (اختیاری)' : lang === 'sv' ? 'Swish-nummer (valfritt)' : 'Swish number (optional)'}
              </label>
              <input
                id="event-swish-number"
                type="text"
                maxLength={20}
                value={swishNumber}
                onChange={(e) => setSwishNumber(e.target.value)}
                placeholder="0701234567"
                dir="ltr"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-forest focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="event-swish-recipient" className="mb-1 block text-xs font-semibold text-ink/75">
                {lang === 'fa' ? 'نام گیرنده Swish' : lang === 'sv' ? 'Mottagare' : 'Recipient name'}
              </label>
              <input
                id="event-swish-recipient"
                type="text"
                maxLength={100}
                value={swishRecipient}
                onChange={(e) => setSwishRecipient(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink focus:border-forest focus:outline-none"
              />
            </div>
          </div>
        )}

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
