'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { EventsTab } from '@/components/app/EventsTab';
import { JsonLd } from '@/components/JsonLd';
import { EVENT_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { eventsItemList } from '@/lib/structuredData';
import { Plus, Sparkles, UserPlus } from '@/components/icons';
import { EventsBrowseStrip } from '@/components/app/EventsBrowseStrip';
import { useEventShareParam } from './useEventShareParam';

export function EventsPageView() {
  const {
    events,
    selectedEvent,
    isAuthenticated,
    handleToggleRsvp,
    openEventDetail,
    openCreateEvent,
    openAuthModal,
    lang,
    t,
    getSessionEpoch,
  } = useApp();
  // The modal keeps the detail page's URL shareable: opening a public event
  // from the list writes `?event=<id>` to the address, closing clears it, and
  // a shared link opens that event.
  const openFromList = useEventShareParam(
    events,
    selectedEvent,
    openEventDetail,
    getSessionEpoch
  );

  // Server-rendered with the events the page already holds: the ItemList only
  // names public events that are really on this list.
  const structuredEvents = eventsItemList(events, lang);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {structuredEvents ? <JsonLd data={structuredEvents} /> : null}
      {!isAuthenticated && (
        <div className="mb-7 flex flex-col justify-between gap-4 rounded-2xl border border-saffron/35 bg-saffron-wash/70 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-saffron text-ink">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">
                {lang === 'fa'
                  ? 'در حال مشاهده عمومی فهرست رویدادهای سوئد هستید'
                  : lang === 'sv'
                    ? 'Du ser den publika evenemangslistan'
                    : 'Browsing public events in Sweden'}
              </p>
              <p className="mt-1 text-xs leading-6 text-ink/70">
                {lang === 'fa'
                  ? 'برای ثبت حضور در ایونت‌ها، مشاهده افراد نزدیک، ارسال دعوت‌نامه یا میزبانی ایونت جدید وارد حساب خود شوید.'
                  : lang === 'sv'
                    ? 'Logga in eller skapa ett konto för att anmäla dig, se personer i närheten, skicka inbjudningar eller arrangera ett eget evenemang.'
                    : 'Sign in or create an account to RSVP, see nearby members, send invites, or host your own event.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => openAuthModal('login')}
              className="btn-ghost min-h-11 bg-surface px-4 py-2 text-xs"
            >
              {t.login}
            </button>
            <button
              onClick={() => openAuthModal('register')}
              className="btn-primary min-h-11 px-4 py-2 text-xs"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.register}</span>
            </button>
          </div>
        </div>
      )}

      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-end">
        <div>
          <span className="eyebrow">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {lang === 'fa'
                ? 'رویدادهای جامعه ایرانیان سوئد'
                : lang === 'sv'
                  ? 'Iranska gemenskapens evenemang i Sverige'
                  : 'Events in Sweden'}
            </span>
          </span>
          <h1 className="display mt-2 text-2xl text-ink sm:text-3xl">{t.eventsList}</h1>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-ink/70 sm:text-sm">
            {lang === 'fa'
              ? 'در کنسرت‌ها، شب‌های شعر، دورهمی‌های کافه، تورهای طبیعت‌گردی و ایونت‌های استکهلم و سراسر سوئد شرکت کنید.'
              : lang === 'sv'
                ? 'Upptäck konserter, kulturaftnar, kaffeträffar, naturutflykter och evenemang i Stockholm och hela Sverige.'
                : 'Discover concerts, cultural gatherings, weekend fikas, and outdoor events across Sweden.'}
          </p>
          <a
            href={eventFeedPath(lang)}
            type="application/atom+xml"
            className="mt-2 inline-flex text-xs font-semibold text-brand hover:underline"
          >
            {EVENT_FEED_LINK_LABEL[lang]}
          </a>
        </div>

        {isAuthenticated && (
          <button
            onClick={openCreateEvent}
            className="btn-primary hidden self-start px-5 py-2.5 text-xs sm:inline-flex sm:self-end"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>
              {lang === 'fa'
                ? 'ثبت و میزبانی رویداد جدید'
                : lang === 'sv'
                  ? 'Skapa ett nytt evenemang'
                  : 'Host a new event'}
            </span>
          </button>
        )}
      </div>

      <EventsBrowseStrip lang={lang} />

      <EventsTab
        events={events}
        onToggleRsvp={handleToggleRsvp}
        onOpenDetails={openFromList}
        onOpenCreate={openCreateEvent}
        lang={lang}
      />
    </div>
  );
}
