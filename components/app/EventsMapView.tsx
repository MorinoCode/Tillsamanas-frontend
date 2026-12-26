'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, MapPin } from '@/components/icons';
import { EventItem } from '@/lib/types';
import { categoryLabel, Language } from '@/lib/i18n';
import { formatEventDate } from '@/lib/time';
import type { SwedishCity } from '@/lib/cities';

interface EventsMapViewProps {
  events: EventItem[];
  onOpenDetails: (event: EventItem) => void;
  lang: Language;
}

// Approximate city-centre fallback coordinates for all 30 Swedish cities
// (privacy-safe: never exact private address).
const CITY_COORDS: Record<SwedishCity, { lat: number; lng: number }> = {
  Stockholm: { lat: 59.3293, lng: 18.0686 },
  Göteborg: { lat: 57.7089, lng: 11.9746 },
  Malmö: { lat: 55.605, lng: 13.0038 },
  Uppsala: { lat: 59.8586, lng: 17.6389 },
  Västerås: { lat: 59.6099, lng: 16.5448 },
  Örebro: { lat: 59.2753, lng: 15.2134 },
  Linköping: { lat: 58.4108, lng: 15.6214 },
  Helsingborg: { lat: 56.0465, lng: 12.6945 },
  Jönköping: { lat: 57.7826, lng: 14.1618 },
  Norrköping: { lat: 58.5877, lng: 16.1924 },
  Lund: { lat: 55.7047, lng: 13.191 },
  Umeå: { lat: 63.8258, lng: 20.263 },
  Gävle: { lat: 60.6749, lng: 17.1413 },
  Borås: { lat: 57.721, lng: 12.9401 },
  Södertälje: { lat: 59.1955, lng: 17.6252 },
  Eskilstuna: { lat: 59.3666, lng: 16.5077 },
  Halmstad: { lat: 56.6745, lng: 12.8578 },
  Växjö: { lat: 56.879, lng: 14.8059 },
  Karlstad: { lat: 59.3793, lng: 13.5036 },
  Sundsvall: { lat: 62.3908, lng: 17.3069 },
  Luleå: { lat: 65.5848, lng: 22.1567 },
  Trollhättan: { lat: 58.2837, lng: 12.2886 },
  Östersund: { lat: 63.1792, lng: 14.6357 },
  Borlänge: { lat: 60.4858, lng: 15.4371 },
  Falun: { lat: 60.6065, lng: 15.6355 },
  Kalmar: { lat: 56.6634, lng: 16.3568 },
  Kristianstad: { lat: 56.0294, lng: 14.1567 },
  Skellefteå: { lat: 64.7507, lng: 20.9528 },
  Karlskrona: { lat: 56.1612, lng: 15.5869 },
  Visby: { lat: 57.6348, lng: 18.2948 },
};

// Bounding box covering Sweden (lat 55.2..66.5, lng 10.5..24.2)
const MIN_LAT = 55.2;
const MAX_LAT = 66.5;
const MIN_LNG = 10.5;
const MAX_LNG = 24.2;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 100;
  const y = (1 - (lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 100;
  return {
    x: Math.min(94, Math.max(6, x)),
    y: Math.min(94, Math.max(6, y)),
  };
}

export const EventsMapView: React.FC<EventsMapViewProps> = ({
  events,
  onOpenDetails,
  lang,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(events[0]?.id ?? null);

  const pins = useMemo(() => {
    const cityOffsets = new Map<string, number>();
    return events.map((ev) => {
      const fallback = (CITY_COORDS as Record<string, { lat: number; lng: number }>)[ev.city] || CITY_COORDS.Stockholm;
      const base =
        ev.latitude != null && ev.longitude != null
          ? { lat: ev.latitude, lng: ev.longitude }
          : fallback;
      const count = cityOffsets.get(ev.city) ?? 0;
      cityOffsets.set(ev.city, count + 1);
      // Slight radial spread so events in the same city remain individually clickable.
      const angle = count * 1.4;
      const radius = Math.min(0.18, count * 0.04);
      const pos = project(base.lat + Math.sin(angle) * radius, base.lng + Math.cos(angle) * radius);
      return { event: ev, x: pos.x, y: pos.y };
    });
  }, [events]);

  const selected = pins.find((p) => p.event.id === selectedId)?.event ?? pins[0]?.event ?? null;

  return (
    <div className="space-y-4">
      <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-line bg-[#e7efe9]">
        {/* Stylized Nordic coastal silhouette + latitude grid */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full opacity-55"
        >
          <defs>
            <pattern id="sweden-map-grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#9db2a5" strokeWidth="0.25" />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#sweden-map-grid)" />
          <path
            d="M 22 96 L 14 82 L 18 65 L 25 48 L 36 30 L 58 10 L 82 6 L 86 22 L 72 40 L 66 56 L 62 72 L 46 88 L 30 96 Z"
            fill="#f7f4ee"
            stroke="#c5d2c9"
            strokeWidth="0.6"
          />
        </svg>

        <div className="absolute start-3 top-3 z-10 rounded-full border border-line bg-surface/95 px-3 py-1 text-[11px] font-semibold text-ink/75 shadow-sm">
          {lang === 'fa'
            ? 'نمایش تقریبی محله‌ها (آدرس دقیق محرمانه می‌ماند)'
            : lang === 'sv'
              ? 'Ungefärliga områden (exakt adress förblir privat)'
              : 'Approximate areas only (exact addresses stay private)'}
        </div>

        {pins.map(({ event, x, y }) => {
          const active = selected?.id === event.id;
          return (
            <button
              key={event.id}
              type="button"
              aria-pressed={active}
              title={event.title}
              onClick={() => setSelectedId(event.id)}
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-label={`${event.title} — ${event.city}`}
              className={`absolute z-10 flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center rounded-full border px-3 py-1.5 text-[11px] font-bold shadow-md transition ${
                active
                  ? 'z-20 scale-110 border-brand bg-brand text-white'
                  : 'border-line bg-surface text-ink hover:border-brand hover:text-brand'
              }`}
            >
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span>{event.city}</span>
              </span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <span className="stamp border-line bg-raised text-ink">
              {categoryLabel(selected.category, lang)}
            </span>
            <h3 className="mt-1.5 truncate text-base font-bold text-ink">{selected.title}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink/70">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {selected.publicArea || selected.venue}, {selected.city}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {formatEventDate(selected.startsAt, lang)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenDetails(selected)}
            className="btn-primary min-h-11 shrink-0 px-4 py-2.5 text-xs"
          >
            {lang === 'fa' ? 'مشاهده جزئیات' : lang === 'sv' ? 'Visa detaljer' : 'View details'}
          </button>
        </div>
      )}
    </div>
  );
};
