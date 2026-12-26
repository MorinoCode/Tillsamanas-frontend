import Link from 'next/link';
import { JsonLd } from '@/components/JsonLd';
import { Mail } from '@/components/icons';
import { InfoBreadcrumb, PILL_CLASS } from '@/components/info/InfoChrome';
import { CONTACT_PAGE_COPY, INFO_PAGE_LABELS, infoPageGraph } from '@/lib/infoPages';
import type { Language } from '@/lib/i18n';
import { localizedHref } from '@/lib/routes';
import { SAFETY_EMAIL } from '@/lib/siteConfig';

/**
 * Server-rendered Contact page. The published safety inbox is the only email
 * address the project exposes, so the page sends general readers to the
 * in-app routes (report, host review, appeal, data export) and urgent safety
 * matters to `safety@tillsamanas.se`.
 */
export function ContactPage({ lang }: { lang: Language }) {
  const copy = CONTACT_PAGE_COPY[lang];
  const labels = INFO_PAGE_LABELS[lang];
  const homeHref = localizedHref(lang, '/');
  const aboutHref = localizedHref(lang, '/about');
  const eventsHref = localizedHref(lang, '/events');
  const guidelinesHref = localizedHref(lang, '/guidelines');
  const privacyHref = localizedHref(lang, '/privacy');
  const accountDeletionHref = localizedHref(lang, '/account-deletion');

  return (
    <>
      <JsonLd data={infoPageGraph('contact', lang)} />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <InfoBreadcrumb
          ariaLabel={labels.breadcrumb}
          homeHref={homeHref}
          homeLabel={labels.home}
          currentLabel={labels.contact}
        />

        <header>
          <span className="eyebrow">
            <Mail className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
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
        </header>

        <section
          aria-labelledby="contact-email-title"
          className="mt-10 rounded-3xl border border-line bg-surface p-6 sm:p-8"
        >
          <span className="eyebrow">
            <Mail className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>{copy.emailLabel}</span>
          </span>
          <h2 id="contact-email-title" className="display mt-2 text-2xl text-ink">
            {copy.emailTitle}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">{copy.emailBody}</p>
          <a
            href={`mailto:${SAFETY_EMAIL}`}
            dir="ltr"
            className="btn-primary mt-5 inline-flex min-h-11 items-center gap-2 px-4 py-2 text-xs"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>{SAFETY_EMAIL}</span>
          </a>
          <p className="mt-4 max-w-3xl text-xs leading-6 text-ink/65">{copy.emailNote}</p>
        </section>

        <section aria-labelledby="contact-ways-title" className="mt-14">
          <h2 id="contact-ways-title" className="display text-2xl text-ink">
            {copy.waysTitle}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">{copy.waysIntro}</p>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {copy.ways.map((way) => (
              <article key={way.title} className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-bold text-ink">{way.title}</h3>
                <p className="mt-2 text-xs leading-6 text-ink/70">{way.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="contact-before-title"
          className="mt-14 rounded-3xl border border-line bg-surface p-6 sm:p-8"
        >
          <h2 id="contact-before-title" className="display text-2xl text-ink">
            {copy.beforeTitle}
          </h2>
          {copy.beforeBody.map((paragraph) => (
            <p key={paragraph} className="mt-3 max-w-3xl text-sm leading-8 text-ink/70">
              {paragraph}
            </p>
          ))}
        </section>

        <nav aria-label={copy.relatedTitle} className="mt-12 border-t border-line pt-8">
          <h2 className="display text-xl text-ink">{copy.relatedTitle}</h2>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {[
              [aboutHref, copy.aboutCta],
              [guidelinesHref, copy.guidelinesCta],
              [privacyHref, copy.privacyCta],
              [accountDeletionHref, copy.accountDeletionCta],
              [eventsHref, copy.eventsCta],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={`inline-flex ${PILL_CLASS}`}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
