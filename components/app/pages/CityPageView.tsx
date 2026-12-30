import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Calendar, CalendarX, MapPin } from '@/components/icons';
import { EventShareKit } from '@/components/app/EventShareKit';
import { CityHubLinks, PILL_CLASS } from '@/components/info/InfoChrome';
import { type CityHub } from '@/lib/cities';
import { CITY_HUB_COPY, CITY_PAGE_LABELS } from '@/lib/cityPages';
import { cityShareCaptions, cityShareTargets, cityShareUrl } from '@/lib/contentShare';
import { CITY_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { eventsFilterHref } from '@/lib/eventFilters';
import { CITY_SHARE_LABELS } from '@/lib/eventShare';
import { GUIDE_COPY, GUIDE_PAGE_LABELS } from '@/lib/guideCopy';
import { GUIDE_SLUGS, guidePath } from '@/lib/guides';
import { CITY_GUIDE } from '@/lib/eventBrowse';
import { EVENT_CRUMB_LABELS, eventPageHref } from '@/lib/eventPages';
import { eventLocalizedTitle } from '@/lib/eventFacts';
import { authHref, localizedHref } from '@/lib/routes';
import { categoryLabel, DICTIONARY, type Language } from '@/lib/i18n';
import { canOptimizeImage } from '@/lib/images';
import { formatLocation } from '@/lib/location';
import { formatEventDate } from '@/lib/time';
import type { EventItem } from '@/lib/types';

interface CityEventCardProps {
  event: EventItem;
  lang: Language;
  priority: boolean;
}

/**
 * One server-rendered event row on a city hub. Unlike the interactive list
 * card, this is plain HTML with a real link to the event page: crawlers and a
 * visitor without JavaScript see the same title, date, place and price.
 */
function CityEventCard({ event, lang, priority }: CityEventCardProps) {
  const t = DICTIONARY[lang];
  const labels = CITY_PAGE_LABELS[lang];
  const title = eventLocalizedTitle(event, lang);
  const category = categoryLabel(event.category, lang);
  const location = formatLocation(event.venue, event.city, lang);
  const priceLabel = event.priceSEK === 0 ? t.free : `${event.priceSEK} kr`;
  const imageSrc = event.imageUrl.trim();
  const description = event.description.replace(/\s+/g, ' ').trim();
  const href = eventPageHref(lang, event.id);

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      {imageSrc ? (
        <div className="relative aspect-[16/9] w-full bg-ink/10">
          <Image
            src={imageSrc}
            alt={`${title} — ${location}`}
            unoptimized={!canOptimizeImage(imageSrc)}
            fill
            sizes="(max-width: 1024px) 100vw, 480px"
            priority={priority}
            className="object-cover"
          />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink/70">
          {category ? <span className="stamp border-line text-ink/70">{category}</span> : null}
          <span>{formatEventDate(event.startsAt, lang)}</span>
        </div>
        <h3 className="display mt-2.5 text-lg leading-snug text-ink">
          <Link href={href} className="transition hover:text-brand">
            {title}
          </Link>
        </h3>
        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-ink/65">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span>{location}</span>
        </p>
        {description ? (
          <p className="mt-2 line-clamp-2 text-xs leading-6 text-ink/70">{description}</p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4 text-xs font-bold">
          <span className="text-ink/75">{priceLabel}</span>
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 border-b-2 border-brand pb-0.5 text-brand transition hover:border-saffron hover:text-saffron-ink"
          >
            <span>{labels.viewEvent}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * Server-rendered body of a city hub: localized intro, real upcoming public
 * events in that city, a unique practical guide and links to the other hubs,
 * the full events list and hosting.
 */
export function CityPageView({
  hub,
  events,
  lang,
}: {
  hub: CityHub;
  events: EventItem[];
  lang: Language;
}) {
  const copy = CITY_HUB_COPY[hub.slug][lang];
  const labels = CITY_PAGE_LABELS[lang];
  const crumbs = EVENT_CRUMB_LABELS[lang];
  const homeHref = localizedHref(lang, '/');
  const eventsHref = localizedHref(lang, '/events');
  const filterHref = eventsFilterHref(lang, { city: hub.city });
  const feedHref = eventFeedPath(lang, hub.slug);
  const registerHref = authHref(lang, 'register');
  const cityGuide = CITY_GUIDE[hub.slug];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <nav aria-label={labels.breadcrumb} className="mb-6 text-xs text-ink/65">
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
          <li aria-current="page" className="text-ink/80">
            {copy.cityLabel}
          </li>
        </ol>
      </nav>

      <header>
        <span className="eyebrow">
          <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{copy.eyebrow}</span>
        </span>
        <h1 className="display mt-3 text-3xl leading-tight text-ink sm:text-4xl">
          {copy.heading}
        </h1>
        {copy.intro.map((paragraph) => (
          <p key={paragraph} className="mt-4 max-w-3xl text-sm leading-8 text-ink/70">
            {paragraph}
          </p>
        ))}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href={filterHref} className="btn-ghost min-h-11 px-4 py-2 text-xs">
            <span>{labels.filterCta}</span>
          </Link>
          <Link href={eventsHref} className="btn-ghost min-h-11 px-4 py-2 text-xs">
            <span>{copy.allEventsCta}</span>
          </Link>
          <Link href={registerHref} className="btn-primary min-h-11 px-4 py-2 text-xs">
            <span>{copy.hostCta}</span>
          </Link>
        </div>
        <a
          href={feedHref}
          type="application/atom+xml"
          className="mt-4 inline-flex text-xs font-semibold text-brand hover:underline"
        >
          {CITY_FEED_LINK_LABEL[lang]}
        </a>
      </header>

      <section aria-labelledby="city-events-title" className="mt-12">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-line pb-4">
          <h2 id="city-events-title" className="display text-2xl text-ink">
            {copy.eventsTitle}
          </h2>
          <span className="hidden text-[10px] font-bold uppercase tracking-stamp text-ink/65 sm:inline">
            {labels.eventsAside}
          </span>
        </div>

        {events.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {events.map((event, index) => (
              <CityEventCard key={event.id} event={event} lang={lang} priority={index === 0} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-ink/20 bg-surface px-6 py-10">
            <CalendarX className="h-8 w-8 text-ink/30" aria-hidden="true" />
            <p className="text-sm font-bold text-ink">{copy.eventsEmpty}</p>
            <p className="max-w-xl text-xs leading-6 text-ink/70">{copy.eventsEmptyNote}</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <Link href={registerHref} className="btn-primary min-h-11 px-4 py-2 text-xs">
                <span>{copy.hostCta}</span>
              </Link>
              <Link
                href={eventsHref}
                className="inline-flex items-center gap-1.5 border-b-2 border-brand pb-0.5 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink"
              >
                <span>{copy.allEventsCta}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </section>

      <section
        aria-labelledby="city-guide-title"
        className="mt-14 rounded-3xl border border-line bg-surface p-6 sm:p-8"
      >
        <span className="eyebrow">
          <Calendar className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
          <span>{labels.guideAside}</span>
        </span>
        <h2 id="city-guide-title" className="display mt-2 text-2xl text-ink">
          {copy.guideTitle}
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {copy.guide.map((section) => (
            <div key={section.title} className="rounded-2xl border border-line bg-paper p-5">
              <h3 className="text-sm font-bold text-ink">{section.title}</h3>
              <p className="mt-2 text-xs leading-6 text-ink/70">{section.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-6">
          <Link
            href={localizedHref(lang, guidePath(cityGuide))}
            className="inline-flex items-center gap-1.5 border-b-2 border-brand pb-0.5 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink"
          >
            <span>{GUIDE_COPY[cityGuide][lang].metaTitle}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <EventShareKit
        lang={lang}
        url={cityShareUrl(hub.slug, lang)}
        captions={cityShareCaptions(hub.slug)}
        targets={cityShareTargets(hub.slug, lang)}
        labels={CITY_SHARE_LABELS[lang]}
        title={copy.metaTitle}
      />

      <CityHubLinks lang={lang} title={copy.otherCitiesTitle} excludeSlug={hub.slug} />

      <nav aria-label={GUIDE_PAGE_LABELS[lang].guides} className="mt-10 border-t border-line pt-8">
        <h2 className="display text-xl text-ink">{GUIDE_PAGE_LABELS[lang].guides}</h2>
        <ul className="mt-4 flex flex-wrap gap-2.5">
          {GUIDE_SLUGS.map((slug) => (
            <li key={slug}>
              <Link href={localizedHref(lang, guidePath(slug))} className={`inline-flex ${PILL_CLASS}`}>
                {GUIDE_COPY[slug][lang].metaTitle}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
