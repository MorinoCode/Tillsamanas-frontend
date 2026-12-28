'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { EventsTab } from '@/components/app/EventsTab';
import { Footer } from '@/components/Footer';
import { JsonLd } from '@/components/JsonLd';
import { eventsItemList } from '@/lib/structuredData';
import { EventsBrowseStrip } from '@/components/app/EventsBrowseStrip';
import { LANDING_BODY, LANDING_TITLE, LANDING_TITLE_BUTTON } from '@/components/app/landingStyles';
import type { Language } from '@/lib/i18n';
import { useEventShareParam } from './useEventShareParam';

interface EventsPageCopy {
  titleLead: string;
  titleAccent: string;
  intro: string;
  host: string;
  /** On a phone the rest of the label is only read aloud, so the button fits beside the title. */
  hostTail: string;
}

const COPY: Record<Language, EventsPageCopy> = {
  fa: {
    titleLead: 'ایونت‌های ',
    titleAccent: 'ایرانیان سوئد',
    intro:
      'در کنسرت‌ها، شب‌های شعر، دورهمی‌های کافه، تورهای طبیعت‌گردی و ایونت‌های استکهلم و سراسر سوئد شرکت کنید.',
    host: 'میزبانی',
    hostTail: 'رویداد جدید',
  },
  sv: {
    titleLead: 'Iranska evenemang ',
    titleAccent: 'i Sverige',
    intro:
      'Upptäck konserter, kulturaftnar, kaffeträffar, naturutflykter och evenemang i Stockholm och hela Sverige.',
    host: 'Skapa',
    hostTail: 'ett nytt evenemang',
  },
  en: {
    titleLead: 'Iranian events ',
    titleAccent: 'in Sweden',
    intro: 'Discover concerts, cultural gatherings, weekend fikas, and outdoor events across Sweden.',
    host: 'Host',
    hostTail: 'a new event',
  },
};

export function EventsPageView() {
  const {
    events,
    selectedEvent,
    isAuthenticated,
    handleToggleRsvp,
    openEventDetail,
    openCreateEvent,
    lang,
    getSessionEpoch,
  } = useApp();
  const copy = COPY[lang];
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
    <>
      {structuredEvents ? <JsonLd data={structuredEvents} /> : null}
      <div className="mx-auto max-w-7xl px-5 pb-10 pt-6 sm:px-6 sm:pb-16 sm:pt-12">
        <header className="mb-5 sm:mb-9">
          <div className="flex items-center justify-between gap-2.5 sm:gap-5">
            <h1 className={`min-w-0 text-ink ${LANDING_TITLE}`}>
              {copy.titleLead}
              <span className="text-brand">{copy.titleAccent}</span>
            </h1>
            {isAuthenticated && (
              <button type="button" onClick={openCreateEvent} className={LANDING_TITLE_BUTTON}>
                <span>
                  {copy.host} <span className="sr-only sm:not-sr-only">{copy.hostTail}</span>
                </span>
              </button>
            )}
          </div>
          <p className={`mt-3 max-w-4xl text-pretty text-ink/80 sm:mt-5 lg:text-lg lg:leading-9 ${LANDING_BODY}`}>
            {copy.intro}
          </p>
        </header>

        <EventsTab
          events={events}
          onToggleRsvp={handleToggleRsvp}
          onOpenDetails={openFromList}
          lang={lang}
        />
      </div>

      <EventsBrowseStrip lang={lang} />
      <Footer lang={lang} />
    </>
  );
}
