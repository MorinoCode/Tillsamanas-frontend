import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { ArrowRight, Info } from '@/components/icons';
import { CityHubLinks, InfoBreadcrumb } from '@/components/info/InfoChrome';
import { ABOUT_PAGE_COPY, INFO_PAGE_LABELS, infoPageGraph } from '@/lib/infoPages';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';

/**
 * Server-rendered About page: who runs Tillsamanas, how moderation and safety
 * work, how events are reviewed and how to get in touch. Plain HTML with a
 * real heading hierarchy and the shared Organization + AboutPage JSON-LD.
 */
export function AboutPage({ lang }: { lang: Language }) {
  const copy = ABOUT_PAGE_COPY[lang];
  const labels = INFO_PAGE_LABELS[lang];
  const homeHref = localizedHref(lang, '/');
  const contactHref = localizedHref(lang, '/contact');
  const eventsHref = localizedHref(lang, '/events');
  const guidelinesHref = localizedHref(lang, '/guidelines');
  const privacyHref = localizedHref(lang, '/privacy');

  return (
    <>
      <JsonLd data={infoPageGraph('about', lang)} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <InfoBreadcrumb
          ariaLabel={labels.breadcrumb}
          homeHref={homeHref}
          homeLabel={labels.home}
          currentLabel={labels.about}
        />

        <header>
          <span className="eyebrow">
            <Info className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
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
              <span>{copy.eventsCta}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href={contactHref} className="btn-ghost min-h-11 px-4 py-2 text-xs">
              <span>{copy.contactCta}</span>
            </Link>
          </div>
        </header>

        <section aria-labelledby="about-who-title" className="mt-12">
          <h2 id="about-who-title" className="display text-2xl text-ink">
            {copy.whoTitle}
          </h2>
          {copy.whoParagraphs.map((paragraph) => (
            <p key={paragraph} className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">
              {paragraph}
            </p>
          ))}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {copy.whoFacts.map((fact) => (
              <article key={fact.title} className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-bold text-ink">{fact.title}</h3>
                <p className="mt-2 text-xs leading-6 text-ink/70">{fact.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="about-safety-title"
          className="mt-14 rounded-3xl border border-line bg-surface p-6 sm:p-8"
        >
          <h2 id="about-safety-title" className="display text-2xl text-ink">
            {copy.safetyTitle}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">{copy.safetyIntro}</p>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {copy.safetyCards.map((card) => (
              <article key={card.title} className="rounded-2xl border border-line bg-paper p-5">
                <h3 className="text-sm font-bold text-ink">{card.title}</h3>
                <p className="mt-2 text-xs leading-6 text-ink/70">{card.body}</p>
              </article>
            ))}
          </div>
          <p className="mt-5 max-w-3xl text-xs leading-6 text-ink/65">{copy.safetyNote}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold">
            <Link
              href={guidelinesHref}
              className="border-b-2 border-brand pb-0.5 text-brand transition hover:border-saffron hover:text-saffron-ink"
            >
              {copy.guidelinesCta}
            </Link>
            <Link href={privacyHref} className="text-ink/70 transition hover:text-ink">
              {copy.privacyCta}
            </Link>
          </div>
        </section>

        <section aria-labelledby="about-review-title" className="mt-14">
          <h2 id="about-review-title" className="display text-2xl text-ink">
            {copy.reviewTitle}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">{copy.reviewIntro}</p>
          <ol className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {copy.reviewSteps.map((step) => (
              <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-xs leading-6 text-ink/70">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 max-w-3xl text-xs leading-6 text-ink/65">{copy.reviewNote}</p>
        </section>

        <section
          aria-labelledby="about-contact-title"
          className="mt-14 rounded-3xl border border-line bg-surface p-6 sm:p-8"
        >
          <h2 id="about-contact-title" className="display text-2xl text-ink">
            {copy.contactTitle}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">{copy.contactBody}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link href={contactHref} className="btn-primary min-h-11 px-4 py-2 text-xs">
              <span>{copy.contactCta}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link href={guidelinesHref} className="btn-ghost min-h-11 px-4 py-2 text-xs">
              <span>{copy.guidelinesCta}</span>
            </Link>
          </div>
        </section>

        <CityHubLinks lang={lang} title={copy.citiesTitle} />
      </div>
    </>
  );
}
