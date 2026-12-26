import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { EventShareKit } from '@/components/app/EventShareKit';
import { Compass } from '@/components/icons';
import { CityHubLinks, InfoBreadcrumb, PILL_CLASS } from '@/components/info/InfoChrome';
import { CITY_HUBS } from '@/lib/cities';
import { CITY_HUB_COPY } from '@/lib/cityPages';
import { guideShareCaptions, guideShareTargets, guideShareUrl } from '@/lib/contentShare';
import { CITY_GUIDE } from '@/lib/eventBrowse';
import { CITY_FEED_LINK_LABEL, EVENT_FEED_LINK_LABEL, eventFeedPath } from '@/lib/eventFeed';
import { GUIDE_INLINE_LINKS, splitGuideParagraph } from '@/lib/guideLinks';
import { GUIDE_SHARE_LABELS } from '@/lib/eventShare';
import {
  GUIDE_COPY,
  GUIDE_PAGE_LABELS,
  formatGuideDate,
  guideDates,
} from '@/lib/guideCopy';
import { guidePageGraph } from '@/lib/guidePages';
import type { GuideSlug } from '@/lib/guides';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';

/**
 * Server-rendered guide article: Home → Guides → article breadcrumb, heading,
 * byline, lead paragraphs, article sections (with optional bullet lists),
 * related pages and the shared city-hub links. Plain HTML with a real heading
 * order and the visible byline matching the Article dates.
 */
export function GuidePageView({ slug, lang }: { slug: GuideSlug; lang: Language }) {
  const copy = GUIDE_COPY[slug][lang];
  const labels = GUIDE_PAGE_LABELS[lang];
  const homeHref = localizedHref(lang, '/');
  const guidesHref = localizedHref(lang, '/guides');
  const dates = guideDates(slug);
  const inlineLinks = GUIDE_INLINE_LINKS[slug][lang];
  const usedLinks = new Set<number>();
  const cityHub = CITY_HUBS.find((hub) => CITY_GUIDE[hub.slug] === slug);
  const paragraphs = (text: string, keyPrefix: string) =>
    splitGuideParagraph(text, inlineLinks, usedLinks).map((segment, index) =>
      typeof segment === 'string' ? (
        segment
      ) : (
        <Link
          key={`${keyPrefix}-link-${index}`}
          href={localizedHref(lang, segment.href)}
          className="font-semibold text-brand underline decoration-brand/30 underline-offset-2 transition hover:decoration-brand"
        >
          {segment.label}
        </Link>
      )
    );

  return (
    <>
      <JsonLd data={guidePageGraph(slug, lang)} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <InfoBreadcrumb
          ariaLabel={labels.breadcrumb}
          homeHref={homeHref}
          homeLabel={labels.home}
          currentLabel={copy.heading}
          parent={{ href: guidesHref, label: labels.guides }}
        />

        <article>
          <header>
            <span className="eyebrow">
              <Compass className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>{copy.eyebrow}</span>
            </span>
            <h1 className="display mt-3 text-3xl leading-tight text-ink sm:text-4xl">
              {copy.heading}
            </h1>
            {copy.intro.map((paragraph, index) => (
              <p key={`intro-${index}`} className="mt-4 max-w-3xl text-sm leading-8 text-ink/70">
                {paragraphs(paragraph, `intro-${index}`)}
              </p>
            ))}
            <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink/65">
              <span>{labels.author}</span>
              <span aria-hidden="true">·</span>
              <span>
                {labels.published}{' '}
                <time dateTime={dates.publishedAt}>
                  {formatGuideDate(dates.publishedAt, lang)}
                </time>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {labels.updated}{' '}
                <time dateTime={dates.updatedAt}>{formatGuideDate(dates.updatedAt, lang)}</time>
              </span>
            </p>
          </header>

          {copy.sections.map((section) => (
            <section key={section.id} aria-labelledby={section.id} className="mt-10">
              <h2 id={section.id} className="display text-2xl text-ink">
                {section.title}
              </h2>
              {section.paragraphs.map((paragraph, index) => (
                <p
                  key={`${section.id}-${index}`}
                  className="mt-3 max-w-3xl text-sm leading-8 text-ink/70"
                >
                  {paragraphs(paragraph, `${section.id}-${index}`)}
                </p>
              ))}
              {section.bullets ? (
                <ul className="mt-4 max-w-3xl list-disc space-y-2 ps-5 text-sm leading-7 text-ink/70">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </article>

        <nav aria-label={labels.relatedTitle} className="mt-12 border-t border-line pt-8">
          <h2 className="display text-xl text-ink">{labels.relatedTitle}</h2>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {copy.related.map((link) => (
              <li key={link.href}>
                <Link href={localizedHref(lang, link.href)} className={`inline-flex ${PILL_CLASS}`}>
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href={guidesHref} className={`inline-flex ${PILL_CLASS}`}>
                {labels.allGuidesCta}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="mt-8 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-6 text-xs">
          <a
            href={eventFeedPath(lang)}
            type="application/atom+xml"
            className="font-semibold text-brand hover:underline"
          >
            {EVENT_FEED_LINK_LABEL[lang]}
          </a>
          {cityHub ? (
            <a
              href={eventFeedPath(lang, cityHub.slug)}
              type="application/atom+xml"
              className="font-semibold text-brand hover:underline"
            >
              {CITY_FEED_LINK_LABEL[lang]} — {CITY_HUB_COPY[cityHub.slug][lang].cityLabel}
            </a>
          ) : null}
        </div>

        <EventShareKit
          lang={lang}
          url={guideShareUrl(slug, lang)}
          captions={guideShareCaptions(slug)}
          targets={guideShareTargets(slug, lang)}
          labels={GUIDE_SHARE_LABELS[lang]}
          title={copy.metaTitle}
        />

        <CityHubLinks lang={lang} title={labels.citiesTitle} />
      </div>
    </>
  );
}
