'use client';

import React, { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarX, Plus, Search, WifiOff } from '@/components/icons';
import { EventItem } from '@/lib/types';
import { DemoDataBanner } from './DemoData';
import { EventCard } from './EventCard';
import { EventsMapView } from './EventsMapView';
import { useCopyFeedback } from './useCopyFeedback';
import { categoryLabel, DICTIONARY, EVENT_CATEGORIES, Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { RefreshButton } from '@/components/app/RefreshButton';
import { SWEDISH_CITIES } from '@/lib/cities';
import { replaceEventFilterParams, parseEventFilters } from '@/lib/eventFilters';
import { eventPageHref, isPublicEventPage } from '@/lib/eventPages';

interface EventsTabProps {
  events: EventItem[];
  onToggleRsvp: (eventId: string) => Promise<void>;
  onOpenDetails: (event: EventItem) => void;
  onOpenCreate: () => void;
  lang: Language;
}

const PAGE_SIZE = 50;

/**
 * Reads Next's search params inside a Suspense boundary so EventsTab can keep
 * its default server render while still reacting when a same-route <Link>
 * navigation changes `/events?city=...` without firing popstate.
 */
function SearchParamsSync({ onSearch }: { onSearch: (search: string) => void }) {
  const search = useSearchParams().toString();
  useEffect(() => {
    onSearch(search);
  }, [onSearch, search]);
  return null;
}

// Fields owned by the viewer or the RSVP flow. AppContext overlays them on
// every card, so they must not make the shared feed look like new content.
const PERSONAL_EVENT_FIELDS = new Set([
  'isGoing',
  'attendeeCount',
  'rsvpStatus',
  'attendeeAvatars',
  'attendees',
  'isHost',
  'isBlocked',
]);

/**
 * Fingerprint of the shared feed's content. Every field not listed above takes
 * part, so a new card field is covered without editing this helper; a tap on
 * Join must not restart the loaded pages or drop the cursor of the query.
 */
function sharedContentKey(items: EventItem[]): string {
  return JSON.stringify(items, (key, value) =>
    PERSONAL_EVENT_FIELDS.has(key) ? undefined : value
  );
}

export const EventsTab: React.FC<EventsTabProps> = ({
  events,
  onToggleRsvp,
  onOpenDetails,
  onOpenCreate,
  lang,
}) => {
  const t = DICTIONARY[lang];
  const { isOnline, isAuthenticated } = useApp();

  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('all');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [urlSearch, setUrlSearch] = useState<string | null>(null);
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const { copyText: copyFeedUrl, statusText: feedCopyStatus } = useCopyFeedback({
    copied:
      lang === 'fa'
        ? 'لینک تقویم کپی شد ✓'
        : lang === 'sv'
          ? 'Kalenderlänk kopierad ✓'
          : 'Calendar feed copied ✓',
    failed:
      lang === 'fa'
        ? 'کپی لینک ناموفق بود'
        : lang === 'sv'
          ? 'Kunde inte kopiera länken'
          : 'Could not copy link',
  });
  // The shared feed is the first paint; the paginated API response replaces it
  // with page one and the cursor that unlocks every later page.
  const [results, setResults] = useState<EventItem[]>(() => events.slice(0, PAGE_SIZE));
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [feedFailed, setFeedFailed] = useState(false);
  // Every query change starts a new generation. A slow response from the old
  // filter must not replace or append to the new list.
  const requestIdRef = useRef(0);
  // Blocks a queued double click before React re-renders the disabled button.
  const loadMoreInFlightRef = useRef(false);
  // Lets an explicit retry replace a debounced first-page fetch still waiting.
  const firstPageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentKey = useMemo(() => sharedContentKey(events), [events]);

  // Linkable filters: a shared URL such as /events?city=Stockholm or
  // /events?category=FIKA seeds the selects; changing a select writes the
  // controlled params back with replaceState so the list never navigates
  // away and any ?event= share param stays in place. The search-param effect
  // also resets the selects when a Next <Link> changes the query on this same
  // /events route, which does not fire popstate.
  useEffect(() => {
    if (urlSearch === null) return;
    const filters = parseEventFilters(urlSearch);
    setSelectedCity(filters.city ?? 'all');
    setSelectedCat(filters.category ?? 'ALL');
  }, [urlSearch]);

  useEffect(() => {
    const applyFiltersFromUrl = () => {
      const filters = parseEventFilters(window.location.search);
      setSelectedCity(filters.city ?? 'all');
      setSelectedCat(filters.category ?? 'ALL');
    };
    applyFiltersFromUrl();
    window.addEventListener('popstate', applyFiltersFromUrl);
    return () => window.removeEventListener('popstate', applyFiltersFromUrl);
  }, []);

  const updateFilters = (city: string, category: string) => {
    setSelectedCity(city);
    setSelectedCat(category);
    const next = replaceEventFilterParams(window.location.href, city, category);
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) window.history.replaceState(window.history.state, '', next);
  };

  // One ordering and one label source for every category. EXCLUSIVE leads so
  // the dropdown lists the platform's own events first.
  const categories = [
    { id: 'ALL', label: t.allCats },
    ...EVENT_CATEGORIES.map((id) => ({ id, label: categoryLabel(id, lang) })),
  ];

  // Search, filters and scope run against the API for every view, including
  // the default feed: AppContext only holds an unpaginated snapshot, so it
  // cannot say whether a next page exists or where it starts.
  const query = {
    q: search.trim() || undefined,
    city: selectedCity !== 'all' ? selectedCity : undefined,
    category: selectedCat !== 'ALL' ? selectedCat : undefined,
    scope,
    limit: PAGE_SIZE,
  };

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    // A cursor belongs to the query that produced it. A new query invalidates
    // any load-more request still in flight, its cursor and its failure state.
    loadMoreInFlightRef.current = false;
    setIsLoadingMore(false);
    setLoadMoreFailed(false);
    setNextCursor(null);
    let cancelled = false;
    const timer = setTimeout(async () => {
      firstPageTimerRef.current = null;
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
    firstPageTimerRef.current = timer;

    return () => {
      cancelled = true;
      clearTimeout(timer);
      firstPageTimerRef.current = null;
    };
    // `query` is rebuilt from these primitives. `contentKey` changes only when
    // shared feed content changes, not when RSVP state does; a sign-in or
    // sign-out changes RSVP state across every loaded page, so it refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, selectedCity, selectedCat, scope, contentKey, isAuthenticated]);

  const loadMore = async () => {
    if (!nextCursor || loadMoreInFlightRef.current) return;
    const cursor = nextCursor;
    const requestId = requestIdRef.current;
    loadMoreInFlightRef.current = true;
    setIsLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const page = await api.getEventsPage({ ...query, cursor });
      if (requestId !== requestIdRef.current) return;
      // A failed page keeps the cursor and the rows so the same button retries.
      if (!page) {
        setLoadMoreFailed(true);
        return;
      }
      setResults((prev) => {
        const seen = new Set(prev.map((event) => event.id));
        return [...prev, ...page.data.filter((event) => !seen.has(event.id))];
      });
      setNextCursor(page.nextCursor);
    } finally {
      if (requestId === requestIdRef.current) {
        loadMoreInFlightRef.current = false;
        setIsLoadingMore(false);
      }
    }
  };

  const retryFeed = async () => {
    // Retry the current query, not the unfiltered feed: a search or city filter
    // must not be replaced by unrelated rows after a recovery. A retry is page
    // one again, so it drops any cursor and invalidates in-flight load-more.
    // A debounced fetch for the same query may still be waiting; the retry
    // replaces it instead of letting a second, ignored request fire later.
    const pendingTimer = firstPageTimerRef.current;
    if (pendingTimer !== null) clearTimeout(pendingTimer);
    firstPageTimerRef.current = null;
    const requestId = ++requestIdRef.current;
    loadMoreInFlightRef.current = false;
    setIsLoadingMore(false);
    setLoadMoreFailed(false);
    setNextCursor(null);
    const page = await api.getEventsPage(query);
    if (requestId !== requestIdRef.current) return;
    setFeedFailed(!page);
    if (page) {
      setResults(page.data);
      setNextCursor(page.nextCursor);
    }
  };

  const handleRsvp = async (eventId: string) => {
    await onToggleRsvp(eventId);
    // The shared feed overlays RSVP state for events it holds. A filtered or
    // later page can hold an event outside that snapshot; refresh just that
    // card so already-loaded pages and the cursor stay in place.
    if (events.some((event) => event.id === eventId)) return;
    const requestId = requestIdRef.current;
    const fresh = await api.getEventById(eventId);
    if (fresh && requestId === requestIdRef.current) {
      setResults((prev) =>
        prev.map((event) => (event.id === eventId ? { ...event, ...fresh } : event))
      );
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
      <Suspense fallback={null}>
        <SearchParamsSync onSearch={setUrlSearch} />
      </Suspense>
      {/* Search, city and category: search takes the first phone line and the
          two selects share the second; from sm up all three sit in one row. */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:flex sm:flex-row">
        <div className="relative col-span-2 min-w-0 sm:flex-1">
          <label htmlFor="event-search" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <Search
            className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 sm:start-3.5"
            aria-hidden="true"
          />
          <input
            id="event-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="field h-12 !rounded-[10px] !bg-surface ps-8 text-xs text-ellipsis placeholder:text-ink/65 sm:h-[42px] sm:ps-10"
          />
        </div>

        <label htmlFor="event-city" className="sr-only">
          {t.cityFilter}
        </label>
        <select
          id="event-city"
          value={selectedCity}
          onChange={(e) => updateFilters(e.target.value, selectedCat)}
          className="field h-12 min-w-0 cursor-pointer !rounded-[10px] !bg-surface px-3.5 text-xs sm:h-[42px] sm:!w-auto"
        >
          <option value="all">{t.allCities}</option>
          {SWEDISH_CITIES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <label htmlFor="event-category-filter" className="sr-only">
          {t.categoryFilter}
        </label>
        <select
          id="event-category-filter"
          value={selectedCat}
          onChange={(e) => updateFilters(selectedCity, e.target.value)}
          className="field h-12 min-w-0 cursor-pointer truncate !rounded-[10px] !bg-surface px-3.5 text-xs sm:h-[42px] sm:!w-auto"
        >
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-[10px] border border-line bg-surface p-0.5 text-[11px] font-bold">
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

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[10px] border border-line bg-surface p-0.5 text-[11px] font-bold">
            {(
              [
                { id: 'list' as const, label: lang === 'fa' ? 'لیست' : lang === 'sv' ? 'Lista' : 'List' },
                { id: 'map' as const, label: lang === 'fa' ? 'نقشه' : lang === 'sv' ? 'Karta' : 'Map' },
              ]
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                aria-pressed={viewMode === mode.id}
                onClick={() => setViewMode(mode.id)}
                className={`min-h-11 rounded-[8px] px-3 py-1.5 transition ${
                  viewMode === mode.id ? 'bg-ink text-paper' : 'text-ink/65 hover:text-ink'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const apiOrigin = (
                process.env.NEXT_PUBLIC_API_ORIGIN ||
                process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, '') ||
                'http://localhost:4000'
              ).replace(/\/$/, '');
              const params = new URLSearchParams({ lang });
              if (selectedCity !== 'all') params.set('city', selectedCity);
              const feedUrl = `${apiOrigin}/api/v1/events/calendar.ics?${params.toString()}`.replace(
                /^https?:/,
                'webcal:'
              );
              void copyFeedUrl('webcal', feedUrl);
            }}
            className="btn-ghost min-h-11 px-3 py-1.5 text-[11px]"
          >
            {feedCopyStatus('webcal') ||
              (lang === 'fa'
                ? 'اشتراک تقویم (WebCal)'
                : lang === 'sv'
                  ? 'Prenumerera (WebCal)'
                  : 'Subscribe (WebCal)')}
          </button>
        </div>
      </div>

      {/* The page header hides its create action on phones; keep one inline
          entry point under the filters instead of a floating button that
          covers the feed. */}
      <button
        onClick={onOpenCreate}
        className="btn-primary mb-4 inline-flex min-h-11 w-full items-center justify-center gap-2 px-4 py-3 text-xs sm:hidden"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>{t.hostEvent}</span>
      </button>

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
              <CalendarX className="h-8 w-8 opacity-60" aria-hidden="true" />
            ) : (
              <WifiOff className="h-8 w-8 opacity-60" aria-hidden="true" />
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
        ) : viewMode === 'map' ? (
          <EventsMapView events={displayResults} onOpenDetails={onOpenDetails} lang={lang} />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {displayResults.map((ev, index) => (
              <EventCard
                key={ev.id}
                event={ev}
                lang={lang}
                variant="list"
                imagePriority={index === 0}
                href={isPublicEventPage(ev) ? eventPageHref(lang, ev.id) : undefined}
                onToggleRsvp={handleRsvp}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        )}
      </div>

      {/* The API returns a cursor, not a total, so the count states what is
          already on screen. role="status" announces each appended page. */}
      {displayResults.length > 0 && (
        <p role="status" className="mt-4 text-center text-[11px] font-semibold text-ink/65">
          {lang === 'fa'
            ? `نمایش ${displayResults.length} رویداد`
            : lang === 'sv'
              ? `Visar ${displayResults.length} evenemang`
              : `Showing ${displayResults.length} ${displayResults.length === 1 ? 'event' : 'events'}`}
        </p>
      )}

      {nextCursor && (
        <div className="mt-3 flex flex-col items-center gap-2">
          {loadMoreFailed && (
            <p role="alert" className="text-xs font-semibold text-berry">
              {lang === 'fa'
                ? 'بارگذاری رویدادهای بیشتر ناموفق بود.'
                : lang === 'sv'
                  ? 'Det gick inte att ladda fler evenemang.'
                  : 'Could not load more events.'}
            </p>
          )}
          <button
            type="button"
            onClick={loadMore}
            disabled={isLoadingMore}
            aria-busy={isLoadingMore}
            className="rounded-[8px] border border-line bg-surface px-4 py-2.5 text-xs font-bold text-ink/75 transition hover:border-ink/30 disabled:opacity-50"
          >
            {isLoadingMore
              ? lang === 'fa'
                ? 'در حال بارگذاری…'
                : lang === 'sv'
                  ? 'Laddar…'
                  : 'Loading…'
              : loadMoreFailed
                ? lang === 'fa'
                  ? 'تلاش دوباره'
                  : lang === 'sv'
                    ? 'Försök igen'
                    : 'Try again'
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
