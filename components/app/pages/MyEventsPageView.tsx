'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { EventCard } from '@/components/app/EventCard';
import cards from '@/components/app/EventsTab.module.css';
import {
  LANDING_BODY,
  LANDING_BUTTON,
  LANDING_TITLE,
  LANDING_TITLE_BUTTON,
} from '@/components/app/landingStyles';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { DOCUMENT_LANG, type Language } from '@/lib/i18n';
import { isSafeEventId, localizedHref } from '@/lib/routes';
import type { EventItem, MyEventsTab } from '@/lib/types';

const TABS: readonly MyEventsTab[] = ['going', 'hosting', 'waiting', 'saved', 'past'];

interface MyEventsCopy {
  intro: string;
  create: string;
  tabList: string;
  tabs: Record<MyEventsTab, string>;
  empty: Record<MyEventsTab, string>;
  browse: string;
  loading: string;
  failed: string;
  retry: string;
  more: string;
  moreFailed: string;
  requests: (count: number) => string;
  copyEvent: string;
}

const COPY: Record<Language, MyEventsCopy> = {
  fa: {
    intro: 'هر رویدادی که می‌روید، میزبانش هستید یا برای بعد نگه داشته‌اید، اینجاست.',
    create: 'ساخت رویداد',
    tabList: 'فهرست‌های ایونت‌های من',
    tabs: {
      going: 'می‌روم',
      hosting: 'میزبانم',
      waiting: 'در انتظار',
      saved: 'ذخیره‌شده',
      past: 'گذشته',
    },
    empty: {
      going: 'هنوز در رویدادی ثبت‌نام نکرده‌اید.',
      hosting: 'هنوز رویدادی نساخته‌اید.',
      waiting: 'درخواستی در انتظار پاسخ ندارید.',
      saved: 'هنوز رویدادی ذخیره نکرده‌اید.',
      past: 'هنوز رویداد گذشته‌ای ندارید.',
    },
    browse: 'دیدن رویدادها',
    loading: 'در حال بارگذاری…',
    failed: 'رویدادهای شما بارگذاری نشدند.',
    retry: 'تلاش دوباره',
    more: 'نمایش بیشتر',
    moreFailed: 'بارگذاری رویدادهای بیشتر ناموفق بود.',
    requests: (count) => `${count.toLocaleString('fa-IR')} درخواست در انتظار پاسخ شما`,
    copyEvent: 'ساخت رویداد تازه از روی این',
  },
  sv: {
    intro: 'Allt du går på, är värd för eller har sparat till senare finns här.',
    create: 'Skapa evenemang',
    tabList: 'Mina evenemangslistor',
    tabs: {
      going: 'Jag går',
      hosting: 'Jag är värd',
      waiting: 'Väntar',
      saved: 'Sparade',
      past: 'Tidigare',
    },
    empty: {
      going: 'Du har inte anmält dig till något evenemang än.',
      hosting: 'Du har inte skapat något evenemang än.',
      waiting: 'Du har inga förfrågningar som väntar på svar.',
      saved: 'Du har inte sparat något evenemang än.',
      past: 'Du har inga tidigare evenemang än.',
    },
    browse: 'Se evenemang',
    loading: 'Laddar…',
    failed: 'Dina evenemang kunde inte laddas.',
    retry: 'Försök igen',
    more: 'Visa fler',
    moreFailed: 'Det gick inte att ladda fler evenemang.',
    requests: (count) =>
      count === 1 ? '1 förfrågan väntar på ditt svar' : `${count} förfrågningar väntar på ditt svar`,
    copyEvent: 'Skapa ett nytt utifrån det här',
  },
  en: {
    intro: 'Everything you are going to, hosting or saved for later is here.',
    create: 'Create event',
    tabList: 'My event lists',
    tabs: {
      going: 'Going',
      hosting: 'Hosting',
      waiting: 'Waiting',
      saved: 'Saved',
      past: 'Past',
    },
    empty: {
      going: 'You have not joined an event yet.',
      hosting: 'You have not created an event yet.',
      waiting: 'You have no requests waiting for an answer.',
      saved: 'You have not saved an event yet.',
      past: 'You have no past events yet.',
    },
    browse: 'Browse events',
    loading: 'Loading…',
    failed: 'Your events could not be loaded.',
    retry: 'Try again',
    more: 'Show more',
    moreFailed: 'Could not load more events.',
    requests: (count) =>
      count === 1 ? '1 request is waiting for you' : `${count} requests are waiting for you`,
    copyEvent: 'Create a new event from this one',
  },
};

function replaceParam(name: string, value: string | null): void {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

function MyEventsList() {
  const {
    lang,
    t,
    selectedEvent,
    isCreateEventOpen,
    openEventDetail,
    openEventById,
    openCreateEvent,
    openCopyEvent,
    handleToggleRsvp,
  } = useApp();
  const copy = COPY[lang];
  const params = useSearchParams();
  const requested = params.get('tab');
  const linkedEvent = params.get('event');
  const [tab, setTab] = useState<MyEventsTab>(
    () => TABS.find((candidate) => candidate === requested) ?? 'going'
  );
  const [items, setItems] = useState<EventItem[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const requestRef = useRef(0);
  const tabRefs = useRef(new Map<MyEventsTab, HTMLButtonElement>());

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setFailed(false);
    setMoreFailed(false);
    setLoadingMore(false);
    const page = await api.listMyEvents(tab);
    if (request !== requestRef.current) return;
    if (!page) {
      setFailed(true);
      return;
    }
    setItems(page.data);
    setCursor(page.nextCursor);
  }, [tab]);

  // Leaving, cancelling, deleting, editing or creating happens in dialogs that
  // sit above this page, so the list is read again when one closes.
  const dialogOpen = Boolean(selectedEvent) || isCreateEventOpen;
  useEffect(() => {
    if (!dialogOpen) void load();
    return () => {
      requestRef.current += 1;
    };
  }, [dialogOpen, load]);

  // A notification links to `/my-events?event=<id>`. Dropping the parameter
  // lets the same notification open the event again later.
  useEffect(() => {
    if (!linkedEvent) return;
    replaceParam('event', null);
    if (isSafeEventId(linkedEvent)) openEventById(linkedEvent);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the opener is a new function each render; only the link matters
  }, [linkedEvent]);

  const selectTab = (next: MyEventsTab) => {
    if (next === tab) return;
    setTab(next);
    setItems(null);
    setCursor(null);
    replaceParam('tab', next === 'going' ? null : next);
  };

  const onTabKeyDown = (event: React.KeyboardEvent) => {
    const last = TABS.length - 1;
    const index = TABS.indexOf(tab);
    const rtl = DOCUMENT_LANG[lang].dir === 'rtl';
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    const target =
      event.key === forward
        ? index === last ? 0 : index + 1
        : event.key === back
          ? index === 0 ? last : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (target === null) return;
    event.preventDefault();
    selectTab(TABS[target]);
    tabRefs.current.get(TABS[target])?.focus();
  };

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    const request = requestRef.current;
    setLoadingMore(true);
    setMoreFailed(false);
    const page = await api.listMyEvents(tab, cursor);
    if (request !== requestRef.current) return;
    setLoadingMore(false);
    if (!page) {
      setMoreFailed(true);
      return;
    }
    setItems((current) => {
      const known = new Set(current?.map((event) => event.id));
      return [...(current ?? []), ...page.data.filter((event) => !known.has(event.id))];
    });
    setCursor(page.nextCursor);
  };

  const toggleRsvp = async (eventId: string) => {
    await handleToggleRsvp(eventId);
    await load();
  };

  return (
    <div className="mx-auto max-w-7xl px-5 pb-10 pt-6 sm:px-6 sm:pb-16 sm:pt-12">
      <header className="mb-5 sm:mb-9">
        <div className="flex items-center justify-between gap-2.5 sm:gap-5">
          <h1 className={`min-w-0 text-ink ${LANDING_TITLE}`}>{t.myEvents}</h1>
          <button type="button" onClick={openCreateEvent} className={LANDING_TITLE_BUTTON}>
            {copy.create}
          </button>
        </div>
        <p className={`mt-3 max-w-4xl text-pretty text-ink/80 sm:mt-5 ${LANDING_BODY}`}>
          {copy.intro}
        </p>
      </header>

      <div
        role="tablist"
        aria-label={copy.tabList}
        onKeyDown={onTabKeyDown}
        className="mb-6 flex flex-wrap gap-1.5 sm:mb-9"
      >
        {TABS.map((id) => (
          <button
            key={id}
            ref={(node) => {
              if (node) tabRefs.current.set(id, node);
              else tabRefs.current.delete(id);
            }}
            type="button"
            role="tab"
            id={`my-events-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="my-events-panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => selectTab(id)}
            className={`min-h-11 rounded-full border px-4 text-xs font-bold transition sm:px-6 sm:text-sm ${
              tab === id
                ? 'border-[#12363a] bg-[#12363a] text-surface'
                : 'border-line bg-surface text-ink/70 hover:text-ink'
            }`}
          >
            {copy.tabs[id]}
          </button>
        ))}
      </div>

      <div id="my-events-panel" role="tabpanel" aria-labelledby={`my-events-tab-${tab}`}>
        <h2 className="sr-only">{copy.tabs[tab]}</h2>
        {failed ? (
          <div
            role="alert"
            className="mb-5 flex flex-col items-center gap-4 rounded-[22px] bg-surface px-6 py-10 text-center"
          >
            <p className="text-base font-semibold text-ink/80">{copy.failed}</p>
            <button type="button" onClick={() => void load()} className={LANDING_BUTTON}>
              {copy.retry}
            </button>
          </div>
        ) : null}
        {items === null ? (
          failed ? null : (
            <p role="status" className="py-14 text-center text-sm font-semibold text-ink/70">
              {copy.loading}
            </p>
          )
        ) : items.length === 0 ? (
          failed ? null : (
            <div className="flex flex-col items-center gap-4 rounded-[22px] bg-surface px-6 py-14 text-center">
              <p className="text-base font-semibold text-ink/80 sm:text-lg">{copy.empty[tab]}</p>
              {tab === 'hosting' ? (
                <button type="button" onClick={openCreateEvent} className={LANDING_BUTTON}>
                  {copy.create}
                </button>
              ) : (
                <Link href={localizedHref(lang, '/events')} className={LANDING_BUTTON}>
                  {copy.browse}
                </Link>
              )}
            </div>
          )
        ) : (
          <div className={cards.cards}>
            {items.map((event, index) => (
              <div key={event.id}>
                <EventCard
                  event={event}
                  lang={lang}
                  variant="list"
                  imagePriority={index === 0}
                  onToggleRsvp={(id) => void toggleRsvp(id)}
                  onOpenDetails={openEventDetail}
                />
                {event.pendingRequests ? (
                  <button
                    type="button"
                    onClick={() => openEventDetail(event)}
                    className="mt-2 min-h-11 w-full rounded-full border border-saffron/30 bg-saffron/10 px-4 text-xs font-bold text-saffron-ink"
                  >
                    {copy.requests(event.pendingRequests)}
                  </button>
                ) : null}
                {event.isHost && (tab === 'hosting' || tab === 'past') ? (
                  <button
                    type="button"
                    onClick={() => openCopyEvent(event)}
                    className="mt-2 min-h-11 w-full rounded-full border border-line bg-surface px-4 text-xs font-bold text-ink/70 transition hover:text-ink"
                  >
                    {copy.copyEvent}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
        {cursor ? (
          <div className="mt-6 flex flex-col items-center gap-2">
            {moreFailed ? (
              <p role="alert" className="text-sm font-semibold text-berry">
                {copy.moreFailed}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className={`${LANDING_BUTTON} disabled:opacity-60`}
            >
              {loadingMore ? copy.loading : copy.more}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Every event the member goes to, hosts, waits for or saved, in one place. */
export function MyEventsPageView() {
  return (
    <ProtectedRoute>
      <Suspense fallback={null}>
        <MyEventsList />
      </Suspense>
    </ProtectedRoute>
  );
}
