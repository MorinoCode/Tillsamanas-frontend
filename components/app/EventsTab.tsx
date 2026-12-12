'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { CalendarX, Plus, Search, WifiOff } from 'lucide-react';
import { EventItem } from '@/lib/types';
import { DemoDataBanner } from './DemoData';
import { EventCard } from './EventCard';
import { DICTIONARY, Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { RefreshButton } from '@/components/app/RefreshButton';
import { SWEDISH_CITIES } from '@/lib/cities';

interface EventsTabProps {
  events: EventItem[];
  onToggleRsvp: (eventId: string) => Promise<void>;
  onOpenDetails: (event: EventItem) => void;
  onOpenCreate: () => void;
  lang: Language;
}

export const EventsTab: React.FC<EventsTabProps> = ({
  events,
  onToggleRsvp,
  onOpenDetails,
  onOpenCreate,
  lang,
}) => {
  const t = DICTIONARY[lang];
  const { isOnline } = useApp();

  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('all');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [results, setResults] = useState<EventItem[]>(events);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [feedFailed, setFeedFailed] = useState(false);
  // Every filter change starts a new generation. A slow response from the old
  // filter must not replace or append to the new list.
  const requestIdRef = useRef(0);

  const categories = [
    { id: 'ALL', label: t.allCats },
    { id: 'PARTY', label: t.party },
    { id: 'CULTURE', label: t.culture },
    { id: 'NIGHTLIFE', label: t.nightlife },
    { id: 'FIKA', label: t.fika },
    { id: 'SPORTS', label: t.sports },
    { id: 'GAMES', label: t.games },
  ];

  // Search/filters run against the API: the client only holds the first page,
  // so local filtering silently lost every match beyond it.
  const query = {
    q: search.trim() || undefined,
    city: selectedCity !== 'all' ? selectedCity : undefined,
    category: selectedCat !== 'ALL' ? selectedCat : undefined,
    scope,
    limit: 50,
  };

  useEffect(() => {
    const q = search.trim();
    const hasFilters = q.length > 0 || selectedCity !== 'all' || selectedCat !== 'ALL';

    if (!hasFilters && scope === 'upcoming') {
      requestIdRef.current += 1;
      setResults(events);
      setNextCursor(null);
      setFeedFailed(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    // A cursor belongs to the filter that produced it. Keeping it while a new
    // filter loads made Load more send the new filter with the old cursor.
    setNextCursor(null);
    let cancelled = false;
    const timer = setTimeout(async () => {
      const fresh = await api.getEventsPage(query);
      // `null` = request failed; keep the current results rather than blanking
      // the feed on a transient error, but say that the refresh failed instead
      // of presenting stale or empty rows as a successful answer.
      if (!cancelled && requestId === requestIdRef.current) {
        setFeedFailed(!fresh);
        if (fresh) {
          setResults(fresh.data);
          setNextCursor(fresh.nextCursor);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // `query` is rebuilt from these primitives; listing them keeps the effect
    // from re-running on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, selectedCity, selectedCat, scope, events]);

  const loadMore = async () => {
    if (!nextCursor || isLoadingMore) return;
    const requestId = requestIdRef.current;
    setIsLoadingMore(true);
    try {
      const page = await api.getEventsPage({ ...query, cursor: nextCursor });
      if (page && requestId === requestIdRef.current) {
        setResults((prev) => {
          const seen = new Set(prev.map((event) => event.id));
          return [...prev, ...page.data.filter((event) => !seen.has(event.id))];
        });
        setNextCursor(page.nextCursor);
      }
    } finally {
      setIsLoadingMore(false);
    }
  };

  const retryFeed = async () => {
    // Retry the current query, not the unfiltered feed: a search or city filter
    // must not be replaced by unrelated rows after a recovery.
    const page = await api.getEventsPage(query);
    setFeedFailed(!page);
    if (page) {
      setResults(page.data);
      setNextCursor(page.nextCursor);
    }
  };

  const handleRsvp = async (eventId: string) => {
    await onToggleRsvp(eventId);
    // A filtered result can live outside the shared feed. Re-read the current
    // page so its card shows the server's outcome instead of a stale Join.
    if (events.some((event) => event.id === eventId)) return;
    const requestId = requestIdRef.current;
    const fresh = await api.getEventsPage(query);
    if (fresh && requestId === requestIdRef.current) {
      setResults(fresh.data);
      setNextCursor(fresh.nextCursor);
    }
  };

  // RSVP state has one owner: AppContext applies the optimistic change (and
  // rolls it back if the API fails). A filtered list can hold events from
  // outside the cached first page, so it only mirrors the shared state where
  // the id is known — it never keeps a second copy that could drift.
  const displayResults = useMemo(() => {
    if (results.length === 0) return results;
    const shared = new Map(events.map((event) => [event.id, event]));
    return results.map((event) => {
      const current = shared.get(event.id);
      if (!current) return event;
      return current.isGoing === event.isGoing &&
        current.attendeeCount === event.attendeeCount &&
        current.rsvpStatus === event.rsvpStatus
        ? event
        : {
            ...event,
            isGoing: current.isGoing,
            attendeeCount: current.attendeeCount,
            rsvpStatus: current.rsvpStatus,
          };
    });
  }, [results, events]);

  return (
    <div className="relative pb-4">
      {/* The page header hides its create action on phones; keep one inline
          entry point instead of a floating button that covers the feed. */}
      <button
        onClick={onOpenCreate}
        className="btn-primary mb-4 inline-flex min-h-11 w-full items-center justify-center gap-2 px-4 py-3 text-xs sm:hidden"
      >
        <Plus className="h-4 w-4 stroke-[3]" aria-hidden="true" />
        <span>{t.hostEvent}</span>
      </button>

      {/* Search & city */}
      <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="event-search" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <Search
            className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/65"
            aria-hidden="true"
          />
          <input
            id="event-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="field !rounded-[10px] !bg-surface ps-10 text-xs placeholder:text-ink/65"
          />
        </div>

        <label htmlFor="event-city" className="sr-only">
          {t.cityFilter}
        </label>
        <select
          id="event-city"
          value={selectedCity}
          onChange={(e) => setSelectedCity(e.target.value)}
          className="field !w-auto cursor-pointer !rounded-[10px] !bg-surface px-3.5 text-xs"
        >
          <option value="all">{t.allCities}</option>
          {SWEDISH_CITIES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      {/* Categories */}
      <div className="mb-4 inline-flex rounded-[10px] border border-line bg-surface p-0.5 text-[11px] font-bold">
        {(
          [
            { id: 'upcoming' as const, label: lang === 'fa' ? 'پیش‌رو' : lang === 'sv' ? 'Kommande' : 'Upcoming' },
            { id: 'past' as const, label: lang === 'fa' ? 'آرشیو' : lang === 'sv' ? 'Arkiv' : 'Archive' },
          ]
        ).map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={scope === option.id}
            onClick={() => setScope(option.id)}
            className={`min-h-11 rounded-[8px] px-3.5 py-1.5 transition ${
              scope === option.id ? 'bg-ink text-paper' : 'text-ink/65 hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* Categories */}
      <div className="scrollbar-none mb-5 flex gap-2 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCat(cat.id)}
            className={`min-h-11 whitespace-nowrap rounded-[8px] border px-3.5 py-1.5 text-[11px] font-bold transition ${
              selectedCat === cat.id
                ? 'border-ink bg-ink text-paper'
                : 'border-line bg-surface text-ink/70 hover:border-ink/30 hover:text-ink'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <DemoDataBanner lang={lang} events={displayResults} />

      {/* Feed: the page h1 is followed by this section heading so every card
          title is an h3, never a skipped level. */}
      <h2 className="sr-only">
        {lang === 'fa' ? 'نتایج رویدادها' : lang === 'sv' ? 'Evenemangsresultat' : 'Event results'}
      </h2>
      <div className="flex flex-col gap-3">
        {feedFailed && results.length > 0 && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-berry/30 bg-berry/5 px-4 py-3 text-xs text-ink/75"
          >
            <span>
              {lang === 'fa'
                ? 'به‌روزرسانی رویدادها ناموفق بود. فهرست فعلی ممکن است قدیمی باشد.'
                : lang === 'sv'
                  ? 'Det gick inte att uppdatera evenemangen. Listan kan vara inaktuell.'
                  : 'Could not refresh events. This list may be out of date.'}
            </span>
            <RefreshButton onRefresh={retryFeed} lang={lang} kind="retry" />
          </div>
        )}
        {results.length === 0 ? (
          <div
            role={feedFailed || !isOnline ? 'alert' : undefined}
            className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-surface/60 px-6 py-14 text-center"
          >
            {!feedFailed && isOnline ? (
              <CalendarX className="h-8 w-8 text-ink/30" aria-hidden="true" />
            ) : (
              <WifiOff className="h-8 w-8 text-ink/30" aria-hidden="true" />
            )}
            <p className="text-xs font-semibold text-ink/70">
              {!feedFailed && isOnline
                ? scope === 'past'
                  ? lang === 'fa'
                    ? 'هنوز رویداد گذشته‌ای در آرشیو نیست.'
                    : lang === 'sv'
                      ? 'Arkivet är tomt ännu.'
                      : 'The archive is empty yet.'
                  : lang === 'fa'
                    ? 'رویدادی با این مشخصات یافت نشد.'
                    : lang === 'sv'
                      ? 'Inga evenemang matchade.'
                      : 'No events match this search.'
                : lang === 'fa'
                  ? 'فهرست رویدادها در دسترس نیست. دوباره تلاش کنید.'
                  : lang === 'sv'
                    ? 'Evenemangen kan inte laddas just nu. Försök igen.'
                    : 'Events cannot be loaded right now. Please try again.'}
            </p>
            {(feedFailed || !isOnline) && (
              <RefreshButton onRefresh={retryFeed} lang={lang} kind="retry" />
            )}
          </div>
        ) : (
          displayResults.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              lang={lang}
              variant="list"
              onToggleRsvp={handleRsvp}
              onOpenDetails={onOpenDetails}
            />
          ))
        )}
      </div>

      {nextCursor && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={isLoadingMore}
            className="rounded-[8px] border border-line bg-surface px-4 py-2.5 text-xs font-bold text-ink/75 transition hover:border-ink/30 disabled:opacity-50"
          >
            {isLoadingMore
              ? lang === 'fa'
                ? 'در حال بارگذاری…'
                : lang === 'sv'
                  ? 'Laddar…'
                  : 'Loading…'
              : lang === 'fa'
                ? 'رویدادهای بیشتر'
                : lang === 'sv'
                  ? 'Visa fler'
                  : 'Load more'}
          </button>
        </div>
      )}

    </div>
  );
};
