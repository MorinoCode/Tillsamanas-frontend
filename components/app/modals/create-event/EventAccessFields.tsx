'use client';

import React from 'react';
import { Language } from '@/lib/i18n';
import { ImageUploadField } from '@/components/app/ImageUploadField';
import { CreateEventCopy } from './createEventCopy';

interface EventAccessFieldsProps {
  lang: Language;
  copy: CreateEventCopy;
  venue: string;
  capacity: string;
  privateVenue: string;
  privateDetails: string;
  imageUrl: string;
  onVenueChange: (value: string) => void;
  onCapacityChange: (value: string) => void;
  onPrivateVenueChange: (value: string) => void;
  onPrivateDetailsChange: (value: string) => void;
  onImageUrlChange: (value: string) => void;
}

export const EventAccessFields: React.FC<EventAccessFieldsProps> = ({
  lang,
  copy,
  venue,
  capacity,
  privateVenue,
  privateDetails,
  imageUrl,
  onVenueChange,
  onCapacityChange,
  onPrivateVenueChange,
  onPrivateDetailsChange,
  onImageUrlChange,
}) => (
  <>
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
          onChange={(e) => onVenueChange(e.target.value)}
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
          onChange={(e) => onCapacityChange(e.target.value)}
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
        onChange={(e) => onPrivateVenueChange(e.target.value)}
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
        onChange={(e) => onPrivateDetailsChange(e.target.value)}
        className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition resize-none"
      />
    </div>

    <div>
      <label htmlFor="event-image" className="text-xs font-semibold text-ink/75 block mb-1.5">
        {copy.image}
      </label>
      <div className="mb-2">
        <ImageUploadField
          kind="event"
          lang={lang}
          currentUrl={imageUrl}
          onUploaded={onImageUrlChange}
        />
      </div>
      <input
        id="event-image"
        type="url"
        inputMode="url"
        maxLength={2000}
        value={imageUrl}
        onChange={(e) => onImageUrlChange(e.target.value)}
        placeholder="https://…"
        aria-describedby="event-image-hint"
        className="w-full bg-raised border border-line rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-saffron transition"
      />
      <p id="event-image-hint" className="mt-1 text-[10px] text-ink/65">
        {copy.imageHint}
      </p>
    </div>
  </>
);
