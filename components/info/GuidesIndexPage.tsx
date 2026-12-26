import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { ArrowRight, Compass } from '@/components/icons';
import { CityHubLinks, InfoBreadcrumb } from '@/components/info/InfoChrome';
import { EVENT_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { GUIDE_COPY, GUIDE_PAGE_LABELS, GUIDES_INDEX_COPY } from '@/lib/guideCopy';
import { guidesIndexGraph } from '@/lib/guidePages';
import { GUIDE_SLUGS, guidePath } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import { authHref, localizedHref } from '@/lib/routes';

/**
 * Server-rendered guides index: a short intro, one card per guide article and
 * links to the events page, sign-up and the four city hubs. The copy and the
 * card text live in `lib/guideCopy.ts` so the index and the articles share one
 * source of truth.
 */
export function GuidesIndexPage({ lang }: { lang: Language }) {
  const copy = GUIDES_INDEX_COPY[lang];
  const labels = GUIDE_PAGE_LABELS[lang];
  const homeHref = localizedHref(lang, '/');
  const eventsHref = localizedHref(lang, '/events');
  const registerHref = authHref(lang, 'register');

  return (
    <>
      <JsonLd data={guidesIndexGraph(lang)} />
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <InfoBreadcrumb
          ariaLabel={labels.breadcrumb}
          homeHref={homeHref}
          homeLabel={labels.home}
          currentLabel={labels.guides}
        />

        <header>
          <span className="eyebrow">
            <Compass className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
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
            <Link href={eventsHref} className="btn-primary min-h-11 px-4 py-2 text-xs">
              <span>{labels.eventsCta}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href={registerHref} className="btn-ghost min-h-11 px-4 py-2 text-xs">
              <span>{labels.hostCta}</span>
            </Link>
          </div>
          <a
            href={eventFeedPath(lang)}
            type="application/atom+xml"
            className="mt-4 inline-flex text-xs font-semibold text-brand hover:underline"
          >
            {EVENT_FEED_LINK_LABEL[lang]}
          </a>
        </header>

        <section aria-labelledby="guides-list-title" className="mt-12">
          <h2
            id="guides-list-title"
            className="display mb-6 border-b border-line pb-4 text-2xl text-ink"
          >
            {labels.allGuidesCta}
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {GUIDE_SLUGS.map((slug) => {
              const guide = GUIDE_COPY[slug][lang];
              const href = localizedHref(lang, guidePath(slug));
              return (
                <article
                  key={slug}
                  className="flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm"
                >
                  <span className="eyebrow">{guide.eyebrow}</span>
                  <h3 className="display mt-3 text-xl leading-snug text-ink">
                    <Link href={href} className="transition hover:text-brand">
                      {guide.heading}
                    </Link>
                  </h3>
                  <p className="mt-2 flex-1 text-xs leading-6 text-ink/70">{guide.excerpt}</p>
                  <Link
                    href={href}
                    className="mt-4 inline-flex items-center gap-1.5 self-start border-b-2 border-brand pb-0.5 text-xs font-bold text-brand transition hover:border-saffron hover:text-saffron-ink"
                  >
                    <span>{labels.readGuide}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        <CityHubLinks lang={lang} title={labels.citiesTitle} />
      </div>
    </>
  );
}
