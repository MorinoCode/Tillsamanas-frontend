import { describe, expect, it } from 'vitest';
import {
  CREATE_EVENT_COPY,
  EventFormFields,
  validateAndBuildEventPayload,
} from '@/components/app/modals/create-event/createEventCopy';
import { EVENT_PLACEHOLDER } from '@/lib/images';
import { EventItem } from '@/lib/types';

const copy = CREATE_EVENT_COPY.en;
const NOW_MS = Date.UTC(2026, 5, 1, 10, 0, 0);

function baseFields(overrides: Partial<EventFormFields> = {}): EventFormFields {
  return {
    title: 'Stockholm Fika Night',
    category: 'CULTURE',
    city: 'Stockholm',
    date: '2026-06-02',
    time: '19:00',
    endTime: '21:30',
    priceSEK: 0,
    capacity: '25',
    venue: 'Södermalm',
    privateVenue: 'Götgatan 10',
    privateDetails: 'Ring the bell',
    joinPolicy: 'OPEN',
    description: 'Warm Persian tea and fika.',
    imageUrl: '',
    ...overrides,
  };
}

describe('validateAndBuildEventPayload', () => {
  it('builds a valid payload with default placeholder image and parsed capacity', () => {
    const res = validateAndBuildEventPayload(baseFields(), copy, null, NOW_MS);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.payload.title).toBe('Stockholm Fika Night');
    expect(res.payload.isFree).toBe(true);
    expect(res.payload.spotsLeft).toBe(25);
    expect(res.payload.imageUrl).toBe(EVENT_PLACEHOLDER);
    expect(res.payload.privateVenue).toBe('Götgatan 10');
    expect(res.payload.endsAt).toBeTruthy();
  });

  it('rejects missing required fields, short title, invalid price, missing city, and past dates', () => {
    expect(validateAndBuildEventPayload(baseFields({ title: '  ' }), copy, null, NOW_MS)).toEqual({
      ok: false,
      error: copy.requiredFields,
    });
    expect(validateAndBuildEventPayload(baseFields({ title: 'Hi' }), copy, null, NOW_MS)).toEqual({
      ok: false,
      error: copy.titleShort,
    });
    expect(validateAndBuildEventPayload(baseFields({ priceSEK: -1 }), copy, null, NOW_MS)).toEqual({
      ok: false,
      error: copy.priceInvalid,
    });
    expect(validateAndBuildEventPayload(baseFields({ city: '' }), copy, null, NOW_MS)).toEqual({
      ok: false,
      error: copy.chooseCity,
    });
    expect(
      validateAndBuildEventPayload(baseFields({ date: '2026-06-01', time: '09:00' }), copy, null, NOW_MS)
    ).toEqual({
      ok: false,
      error: copy.pastDate,
    });
  });

  it('rejects invalid capacity and clears capacity when editing with an empty field', () => {
    expect(validateAndBuildEventPayload(baseFields({ capacity: '0' }), copy, null, NOW_MS)).toEqual({
      ok: false,
      error: copy.invalidCapacity,
    });

    const existing = {
      id: 'ev-1',
      title: 'Existing',
      category: 'CULTURE',
      city: 'Stockholm',
      startsAt: '2026-06-01T08:00:00.000Z', // 10:00 Stockholm time (same as NOW_MS)
      venue: 'Södermalm',
      priceSEK: 0,
      isFree: true,
      description: 'Desc',
      imageUrl: EVENT_PLACEHOLDER,
      attendeeCount: 2,
      spotsLeft: 10,
      isGoing: true,
    } as EventItem;

    // Keeping the existing start time on an in-progress event is permitted,
    // and clearing capacity explicitly sets spotsLeft to null.
    const editRes = validateAndBuildEventPayload(
      baseFields({ date: '2026-06-01', time: '10:00', endTime: '', capacity: '' }),
      copy,
      existing,
      NOW_MS
    );
    expect(editRes.ok).toBe(true);
    if (!editRes.ok) return;
    expect(editRes.payload.spotsLeft).toBeNull();
  });
});
