'use client';

import React, { Suspense, useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { EventItem } from '@/lib/types';
import { EventCard } from './EventCard';
import styles from './EventsTab.module.css';
import { categoryLabel, DICTIONARY, EVENT_CATEGORIES, Language } from '@/lib/i18n';
import { api } from '@/lib/api';
import { useApp } from '@/context/AppContext';
import { RefreshButton } from '@/components/app/RefreshButton';
import { LANDING_BUTTON } from '@/components/app/landingStyles';
import { SWEDISH_CITIES } from '@/lib/cities';
import { replaceEventFilterParams, parseEventFilters, type EventWhen } from '@/lib/eventFilters';
import { eventPageHref, isPublicEventPage } from '@/lib/eventPages';
import { EVENTS_LIST_PAGE_SIZE } from '@/lib/structuredData';

interface EventsTabProps {
  events: EventItem[];
  onToggleRsvp: (eventId: string) => Promise<void>;
  onOpenDetails: (event: EventItem) => void;
  lang: Language;
}

const PAGE_SIZE = EVENTS_LIST_PAGE_SIZE;
const QUERY_CACHE_TTL_MS = 30_000;
const QUERY_CACHE_MAX = 40;

interface QueryCacheEntry {
  data: EventItem[];
  nextCursor: string | null;
  expiresAt: number;
}

const FIELD = 'field h-12 !rounded-full !bg-surface px-5 text-sm';
/** Around a select: replaces the browser's own arrow, on the end side in both directions. */
const SELECT_ARROW =
  "relative min-w-0 after:pointer-events-none after:absolute after:end-5 after:top-1/2 after:h-2 after:w-2 after:-translate-y-[70%] after:rotate-45 after:border-b-2 after:border-r-2 after:border-ink/60 after:content-['']";
const SELECT = `${FIELD} cursor-pointer appearance-none truncate pe-10`;
// The shared retry button, in the page's button style and without its icon.
const RETRY_BUTTON = `${LANDING_BUTTON} disabled:opacity-60 [&>svg]:hidden`;

/** Two choices in one pill; the chosen one is filled. */
function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="inline-flex rounded-full border border-line bg-surface p-0.5 text-xs font-bold sm:text-sm">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`min-h-11 rounded-full px-3 transition sm:px-6 ${
            value === option.id ? 'bg-[#12363a] text-surface' : 'text-ink/70 hover:text-ink'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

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
  lang,
}) => {
  const t = DICTIONARY[lang];
  const { isOnline, isAuthenticated } = useApp();

  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('all');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [when, setWhen] = useState<EventWhen | 'any'>('any');
  const [freeOnly, setFreeOnly] = useState(false);
  const [urlSearch, setUrlSearch] = useState<string | null>(null);
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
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
  // Short-TTL per-instance filter cache so switching back to a recently viewed
  // city, category or tab responds immediately without re-hitting the API.
  const queryCacheRef = useRef<Map<string, QueryCacheEntry>>(new Map());
  const contentKey = useMemo(() => sharedContentKey(events), [events]);

  // Linkable filters: a shared URL such as /events?city=Stockholm or
  // /events?category=FIKA seeds the selects; changing a select writes the
  // controlled params back with replaceState so the list never navigates
  // away and any ?event= share param stays in place. The search-param effect
  // also resets the selects when a Next <Link> changes the query on this same
  // /events route, which does not fire popstate.
  const applyFilters = useCallback((search: string) => {
    const filters = parseEventFilters(search);
    setSelectedCity(filters.city ?? 'all');
    setSelectedCat(filters.category ?? 'ALL');
    setWhen(filters.when ?? 'any');
    setFreeOnly(filters.free ?? false);
  }, []);

  useEffect(() => {
    if (urlSearch !== null) applyFilters(urlSearch);
  }, [applyFilters, urlSearch]);

  useEffect(() => {
    const applyFiltersFromUrl = () => applyFilters(window.location.search);
    applyFiltersFromUrl();
    window.addEventListener('popstate', applyFiltersFromUrl);
    return () => window.removeEventListener('popstate', applyFiltersFromUrl);
  }, [applyFilters]);

  const updateFilters = (
    change: Partial<{ city: string; category: string; when: EventWhen | 'any'; free: boolean }>
  ) => {
    const filters = { city: selectedCity, category: selectedCat, when, free: freeOnly, ...change };
    setSelectedCity(filters.city);
    setSelectedCat(filters.category);
    setWhen(filters.when);
    setFreeOnly(filters.free);
    const next = replaceEventFilterParams(window.location.href, filters.city, filters.category, {
      when: filters.when === 'any' ? undefined : filters.when,
      free: filters.free || undefined,
    });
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
    // The archive has no "today"; the choice waits for the upcoming list.
    when: scope === 'upcoming' && when !== 'any' ? when : undefined,
    free: freeOnly || undefined,
    scope,
    limit: PAGE_SIZE,
  };
  const queryKey = JSON.stringify([
    isAuthenticated,
    contentKey,
    scope,
    selectedCity,
    selectedCat,
    scope === 'upcoming' ? when : 'any',
    freeOnly,
    search.trim(),
  ]);

  const writeQueryCache = (key: string, page: { data: EventItem[]; nextCursor: string | null }) => {
    const cache = queryCacheRef.current;
    if (cache.size >= QUERY_CACHE_MAX) cache.clear();
    cache.set(key, {
      data: page.data,
      nextCursor: page.nextCursor,
      expiresAt: Date.now() + QUERY_CACHE_TTL_MS,
    });
  };

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    // A cursor belongs to the query that produced it. A new query invalidates
    // any load-more request still in flight, its cursor and its failure state.
    loadMoreInFlightRef.current = false;
    setIsLoadingMore(false);
    setLoadMoreFailed(false);

    const cached = queryCacheRef.current.get(queryKey);
    if (cached && cached.expiresAt > Date.now()) {
      setFeedFailed(false);
      setResults(cached.data);
      setNextCursor(cached.nextCursor);
    } else {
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
            writeQueryCache(queryKey, fresh);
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
    }
    // `query` is rebuilt from these primitives. `contentKey` changes only when
    // shared feed content changes, not when RSVP state does; a sign-in or
    // sign-out changes RSVP state across every loaded page, so it refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, selectedCity, selectedCat, when, freeOnly, scope, contentKey, isAuthenticated]);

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
    queryCacheRef.current.delete(queryKey);
    loadMoreInFlightRef.current = false;
    setIsLoadingMore(false);
    setLoadMoreFailed(false);
    setNextCursor(null);
    const page = await api.getEventsPage(query);
    if (requestId !== requestIdRef.current) return;
    setFeedFailed(!page);
    if (page) {
      writeQueryCache(queryKey, page);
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
      queryCacheRef.current.delete(queryKey);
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
      {/* Search, city, category and scope: on a phone the two selects share a line;
          from sm up they follow the search field, wrapping when there is no room. */}
      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:mb-9 sm:flex sm:flex-row sm:flex-wrap">
        <div className="col-span-2 min-w-0 sm:min-w-64 sm:flex-1">
          <label htmlFor="event-search" className="sr-only">
            {t.searchPlaceholder}
          </label>
          <input
            id="event-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className={`${FIELD} text-ellipsis placeholder:text-ink/65`}
          />
        </div>

        <div className={`${SELECT_ARROW} sm:w-48`}>
          <label htmlFor="event-city" className="sr-only">
            {t.cityFilter}
          </label>
          <select
            id="event-city"
            value={selectedCity}
            onChange={(e) => updateFilters({ city: e.target.value })}
            className={SELECT}
          >
            <option value="all">{t.allCities}</option>
            {SWEDISH_CITIES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className={`${SELECT_ARROW} sm:w-48`}>
          <label htmlFor="event-category-filter" className="sr-only">
            {t.categoryFilter}
          </label>
          <select
            id="event-category-filter"
            value={selectedCat}
            onChange={(e) => updateFilters({ category: e.target.value })}
            className={SELECT}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-2 flex flex-wrap gap-2.5">
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { id: 'upcoming', label: lang === 'fa' ? 'پیش‌رو' : lang === 'sv' ? 'Kommande' : 'Upcoming' },
              { id: 'past', label: lang === 'fa' ? 'آرشیو' : lang === 'sv' ? 'Arkiv' : 'Archive' },
            ]}
          />
          {scope === 'upcoming' && (
            <Segmented
              value={when}
              onChange={(next) => updateFilters({ when: next })}
              options={[
                { id: 'any', label: lang === 'fa' ? 'هر زمان' : lang === 'sv' ? 'När som helst' : 'Any time' },
                { id: 'today', label: lang === 'fa' ? 'امروز' : lang === 'sv' ? 'Idag' : 'Today' },
                { id: 'weekend', label: lang === 'fa' ? 'آخر هفته' : lang === 'sv' ? 'I helgen' : 'This weekend' },
              ]}
            />
          )}
          <button
            type="button"
            aria-pressed={freeOnly}
            onClick={() => updateFilters({ free: !freeOnly })}
            className={`min-h-12 rounded-full border px-4 text-xs font-bold transition sm:px-6 sm:text-sm ${
              freeOnly
                ? 'border-[#12363a] bg-[#12363a] text-surface'
                : 'border-line bg-surface text-ink/70 hover:text-ink'
            }`}
          >
            {lang === 'fa' ? 'رایگان' : lang === 'sv' ? 'Gratis' : 'Free'}
          </button>
        </div>
      </div>

      {/* Feed: the page h1 is followed by this section heading so every card
          title is an h3, never a skipped level. */}
      <h2 className="sr-only">
        {lang === 'fa' ? 'نتایج رویدادها' : lang === 'sv' ? 'Evenemangsresultat' : 'Event results'}
      </h2>
      <div className="flex flex-col gap-3">
        {feedFailed && results.length > 0 && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-berry/30 bg-berry/5 px-5 py-3 text-sm text-ink/80"
          >
            <span>
              {lang === 'fa'
                ? 'به‌روزرسانی رویدادها ناموفق بود. فهرست فعلی ممکن است قدیمی باشد.'
                : lang === 'sv'
                  ? 'Det gick inte att uppdatera evenemangen. Listan kan vara inaktuell.'
                  : 'Could not refresh events. This list may be out of date.'}
            </span>
            <RefreshButton onRefresh={retryFeed} lang={lang} kind="retry" className={RETRY_BUTTON} />
          </div>
        )}
        {results.length === 0 ? (
          <div
            role={feedFailed || !isOnline ? 'alert' : undefined}
            className="flex flex-col items-center gap-4 rounded-[22px] bg-surface px-6 py-14 text-center"
          >
            <p className="text-base font-semibold text-ink/80 sm:text-lg">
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
              <RefreshButton onRefresh={retryFeed} lang={lang} kind="retry" className={RETRY_BUTTON} />
            )}
          </div>
        ) : (
          <div className={styles.cards}>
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
        <p role="status" className="mt-6 text-center text-sm font-semibold text-ink/70">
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
            <p role="alert" className="text-sm font-semibold text-berry">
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
            className={`${LANDING_BUTTON} disabled:opacity-60`}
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
