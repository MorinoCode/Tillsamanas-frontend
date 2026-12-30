import Image from 'next/image';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, ArrowRight, Calendar, MapPin, Ticket, User, Users } from '@/components/icons';
import { EventPageActions } from '@/components/app/EventPageActions';
import { EventShareKit } from '@/components/app/EventShareKit';
import { cityHubForCity, cityHubPath } from '@/lib/cities';
import { CITY_HUB_COPY } from '@/lib/cityPages';
import {
  EVENT_BROWSE_LABELS,
  EVENT_GUIDE_LABELS,
  eventRelatedGuideSlugs,
} from '@/lib/eventBrowse';
import { eventLocalizedTitle, eventPriceLabel, eventWhenLabel } from '@/lib/eventFacts';
import { EVENT_CRUMB_LABELS, eventPageHref, eventPageUrl } from '@/lib/eventPages';
import { eventShareCaptions, eventShareTargets } from '@/lib/eventShare';
import { guidePath } from '@/lib/guides';
import { categoryLabel, DICTIONARY, type Language } from '@/lib/i18n';
import { canOptimizeImage } from '@/lib/images';
import { formatLocation } from '@/lib/location';
import { localizedHref } from '@/lib/routes';
import { formatEventDate, hasEventEnded, isEventLive } from '@/lib/time';
import type { EventItem } from '@/lib/types';

interface EventPageCopy {
  breadcrumb: string;
  live: string;
  when: string;
  where: string;
  host: string;
  price: string;
  attending: string;
  attendeeWord: string;
  about: string;
  noDescription: string;
  back: string;
  cancelled: string;
  ended: string;
  communityHost: string;
  relatedTitle: string;
}

const COPY: Record<Language, EventPageCopy> = {
  fa: {
    breadcrumb: 'مسیر صفحه',
    live: 'در حال برگزاری',
    when: 'زمان',
    where: 'مکان',
    host: 'میزبان',
    price: 'هزینه ورودی',
    attending: 'شرکت‌کنندگان',
    attendeeWord: 'نفر',
    about: 'درباره این ایونت',
    noDescription: 'هنوز توضیحی برای این رویداد ثبت نشده است.',
    back: 'بازگشت به فهرست ایونت‌ها',
    cancelled: 'میزبان این رویداد را لغو کرده است. این دورهمی برگزار نمی‌شود.',
    ended: 'این رویداد به پایان رسیده است.',
    communityHost: 'تیل‌ساماناس',
    relatedTitle: 'رویدادهای پیش‌روی مرتبط',
  },
  sv: {
    breadcrumb: 'Brödsmulor',
    live: 'Pågår',
    when: 'När',
    where: 'Var',
    host: 'Värd',
    price: 'Pris',
    attending: 'Deltagare',
    attendeeWord: 'deltagare',
    about: 'Om evenemanget',
    noDescription: 'Ingen beskrivning har lagts till för det här evenemanget än.',
    back: 'Tillbaka till evenemangen',
    cancelled: 'Värden har ställt in det här evenemanget. Det blir inget evenemang.',
    ended: 'Det här evenemanget är avslutat.',
    communityHost: 'Tillsamanas',
    relatedTitle: 'Relaterade kommande evenemang',
  },
  en: {
    breadcrumb: 'Breadcrumb',
    live: 'Happening now',
    when: 'When',
    where: 'Where',
    host: 'Host',
    price: 'Price',
    attending: 'Attending',
    attendeeWord: 'attending',
    about: 'About this event',
    noDescription: 'No description has been added for this event yet.',
    back: 'Back to events',
    cancelled: 'The host cancelled this event. It will not take place.',
    ended: 'This event has ended.',
    communityHost: 'Tillsamanas',
    relatedTitle: 'Related upcoming events',
  },
};

function secondaryEventTitle(
  lang: Language,
  rawTitle: string,
  displayTitle: string,
  persianTitle: string | undefined
): { text: string; lang?: string; dir: 'ltr' | 'rtl' } | null {
  if (lang === 'fa') {
    return rawTitle !== displayTitle ? { text: rawTitle, dir: 'ltr' } : null;
  }
  return persianTitle && persianTitle !== displayTitle
    ? { text: persianTitle, lang: 'fa', dir: 'rtl' }
    : null;
}

/**
 * Server-rendered body of a public event page. It is plain HTML on purpose:
 * title, date, venue, host, price and description are in the first response,
 * so crawlers and link previews see the same facts a visitor does. The join
 * and calendar actions (`EventPageActions`), share kit and native share button
 * are the client parts.
 */
export function EventPageView({
  event,
  lang,
  relatedEvents = [],
}: {
  event: EventItem;
  lang: Language;
  relatedEvents?: EventItem[];
}) {
  const t = DICTIONARY[lang];
  const copy = COPY[lang];
  const crumbs = EVENT_CRUMB_LABELS[lang];
  const rawTitle = event.title.trim();
  const title = eventLocalizedTitle(event, lang);
  const isCancelled = Boolean(event.cancelledAt);
  const ended = hasEventEnded(event);
  const live = !isCancelled && !ended && isEventLive(event);

  const category = categoryLabel(event.category, lang);
  const location = formatLocation(event.venue, event.city, lang);
  const hostName = event.hostName?.trim() || copy.communityHost;
  const priceLabel = eventPriceLabel(event, lang);
  const whenLabel = eventWhenLabel(event, lang);
  const description = event.description.trim();
  const persianTitle = event.persianTitle?.trim();
  const secondaryTitle = secondaryEventTitle(lang, rawTitle, title, persianTitle);
  const imageSrc = event.imageUrl.trim();
  const homeHref = localizedHref(lang, '/');
  const eventsHref = localizedHref(lang, '/events');
  const cancelledReason = event.cancelledReason?.trim();
  const browse = EVENT_BROWSE_LABELS[lang];
  const cityHub = cityHubForCity(event.city);
  const relatedGuides = eventRelatedGuideSlugs(event);

  const facts = [
    { key: 'when', label: copy.when, value: whenLabel, Icon: Calendar },
    { key: 'where', label: copy.where, value: location, Icon: MapPin },
    { key: 'host', label: t.host, value: hostName, Icon: User },
    { key: 'price', label: t.price, value: priceLabel, Icon: Ticket },
    {
      key: 'attending',
      label: copy.attending,
      value: `${event.attendeeCount} ${copy.attendeeWord}`,
      Icon: Users,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <nav aria-label={copy.breadcrumb} className="mb-5 text-xs text-ink/65">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href={homeHref} className="font-semibold hover:text-brand">
              {crumbs.home}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={eventsHref} className="font-semibold hover:text-brand">
              {crumbs.events}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="max-w-[16rem] truncate text-ink/80">
            {title}
          </li>
        </ol>
      </nav>

      <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        {imageSrc ? (
          <div className="relative aspect-[16/9] w-full bg-ink/10">
            <Image
              src={imageSrc}
              alt={`${title} — ${location}`}
              unoptimized={!canOptimizeImage(imageSrc)}
              fill
              sizes="(max-width: 896px) 100vw, 896px"
              priority
              className="object-cover"
            />
            {category ? (
              <span className="stamp absolute bottom-4 start-4 border-ink/15 bg-paper/95 text-ink">
                {category}
              </span>
            ) : null}
            {live ? (
              <span className="stamp absolute top-4 start-4 border-brand/30 bg-surface text-brand-deep">
                {copy.live}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="p-6 sm:p-8">
          {isCancelled ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-berry/25 bg-berry/10 p-3 text-xs leading-6 text-berry"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {copy.cancelled}
                {cancelledReason ? ` — ${cancelledReason}` : ''}
              </span>
            </div>
          ) : ended ? (
            <p
              role="status"
              className="mb-5 rounded-xl border border-line bg-paper/70 p-3 text-xs leading-6 text-ink/70"
            >
              {copy.ended}
            </p>
          ) : null}

          <h1 className="display text-2xl leading-tight text-ink sm:text-4xl">{title}</h1>
          {secondaryTitle ? (
            <p
              className="mt-2 text-base text-ink/65"
              lang={secondaryTitle.lang}
              dir={secondaryTitle.dir}
            >
              {secondaryTitle.text}
            </p>
          ) : null}

          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            {facts.map(({ key, label, value, Icon }) => (
              <div
                key={key}
                className="flex items-start gap-2.5 rounded-xl border border-line bg-paper/60 p-3"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] font-semibold text-ink/55">{label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-ink">{value}</dd>
                </div>
              </div>
            ))}
          </dl>

          <section className="mt-8">
            <h2 className="text-sm font-bold text-ink">{copy.about}</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-8 text-ink/80">
              {description || copy.noDescription}
            </p>
          </section>

          {!isCancelled && !ended ? (
            <>
              <EventPageActions event={event} lang={lang} />
              <EventShareKit
                lang={lang}
                url={eventPageUrl(lang, event.id)}
                captions={eventShareCaptions(event)}
                targets={eventShareTargets(event, lang)}
                title={eventLocalizedTitle(event, lang)}
              />
            </>
          ) : null}

          <section
            aria-labelledby="event-explore-title"
            className="mt-8 rounded-2xl border border-line bg-paper/60 p-5"
          >
            <h2 id="event-explore-title" className="text-sm font-bold text-ink">
              {browse.exploreTitle}
            </h2>
            {cityHub ? (
              <Link
                href={localizedHref(lang, cityHubPath(cityHub.slug))}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-surface px-3.5 py-2 text-xs font-bold text-brand transition hover:border-brand"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{CITY_HUB_COPY[cityHub.slug][lang].eventsTitle}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
            <h3 className="mt-4 text-xs font-bold text-ink/70">
              {browse.relatedGuidesTitle}
            </h3>
            <ul className="mt-2 flex flex-wrap items-center gap-2">
              {relatedGuides.map((slug) => (
                <li key={slug}>
                  <Link
                    href={localizedHref(lang, guidePath(slug))}
                    className="inline-flex rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink/75 transition hover:border-brand hover:text-brand"
                  >
                    {EVENT_GUIDE_LABELS[lang][slug]}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={localizedHref(lang, '/guides')}
                  className="inline-flex px-1 text-[11px] font-bold text-brand hover:underline"
                >
                  {browse.allGuides}
                </Link>
              </li>
            </ul>
          </section>

          <div className="mt-8 border-t border-line pt-5">
            <Link href={eventsHref} className="btn-ghost min-h-11 px-4 py-2 text-xs">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{copy.back}</span>
            </Link>
          </div>
        </div>
      </article>

      {relatedEvents.length > 0 ? (
        <section aria-labelledby="event-related-title" className="mt-8">
          <h2 id="event-related-title" className="display text-xl text-ink">
            {copy.relatedTitle}
          </h2>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {relatedEvents.map((related) => (
              <li key={related.id}>
                <Link
                  href={eventPageHref(lang, related.id)}
                  className="flex h-full flex-col rounded-2xl border border-line bg-surface p-4 transition hover:border-brand"
                >
                  <span className="text-[11px] font-semibold text-ink/65">
                    {formatEventDate(related.startsAt, lang)} · {categoryLabel(related.category, lang)}
                  </span>
                  <span className="display mt-1.5 text-base leading-snug text-ink">
                    {eventLocalizedTitle(related, lang)}
                  </span>
                  <span className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-ink/65">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                    <span>{formatLocation(related.venue, related.city, lang)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
