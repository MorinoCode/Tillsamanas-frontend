import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PersianAboutPage, { metadata as persianAboutMetadata } from '@/app/(fa)/about/page';
import PersianContactPage, { metadata as persianContactMetadata } from '@/app/(fa)/contact/page';
import LocalizedRoutePage, {
  generateMetadata as localizedRouteMetadata,
} from '@/app/[locale]/[...slug]/page';
import { Footer } from '@/components/Footer';
import { AboutPage } from '@/components/info/AboutPage';
import { ContactPage } from '@/components/info/ContactPage';
import { CITY_HUBS, cityHubPath } from '@/lib/cities';
import { CITY_HUB_COPY } from '@/lib/cityPages';
import {
  ABOUT_PAGE_COPY,
  CONTACT_PAGE_COPY,
  INFO_PAGE_LABELS,
  infoPageGraph,
  type InfoPageSlug,
} from '@/lib/infoPages';
import { DICTIONARY, type Language } from '@/lib/i18n';
import { LANGUAGES, ROUTE_PATH, appRouteMetadata } from '@/lib/routes';
import { LEGAL_NAME, SAFETY_EMAIL } from '@/lib/siteConfig';
import { shareImage, alternateOgLocales } from '@/lib/siteMetadata';
import { SCHEMA_LANGUAGE } from '@/lib/structuredData';

const SITE = 'https://tillsamanas.test';
const PERSIAN = /[\u0600-\u06FF]/;
const PAGE_TYPE: Record<InfoPageSlug, string> = { about: 'AboutPage', contact: 'ContactPage' };
const CASES: Array<[InfoPageSlug, Language, string]> = [
  ['about', 'fa', '/about'],
  ['about', 'sv', '/sv/about'],
  ['about', 'en', '/en/about'],
  ['contact', 'fa', '/contact'],
  ['contact', 'sv', '/sv/contact'],
  ['contact', 'en', '/en/contact'],
];

function prefixOf(lang: Language): string {
  return lang === 'fa' ? '' : `/${lang}`;
}

function graphOf(container: HTMLElement): { '@graph': Array<Record<string, unknown>> } {
  const script = container.querySelector('script[type="application/ld+json"]');
  expect(script).not.toBeNull();
  return JSON.parse(script?.textContent ?? '{}') as { '@graph': Array<Record<string, unknown>> };
}

describe('trust page copy', () => {
  it('gives About and Contact complete, substantive copy in every language', () => {
    for (const lang of LANGUAGES) {
      const labels = INFO_PAGE_LABELS[lang];
      for (const value of Object.values(labels)) {
        expect(value.length).toBeGreaterThan(2);
      }

      const about = ABOUT_PAGE_COPY[lang];
      expect(about.eyebrow.length).toBeGreaterThan(5);
      expect(about.heading.length).toBeGreaterThan(8);
      expect(about.intro).toHaveLength(2);
      for (const paragraph of about.intro) expect(paragraph.length).toBeGreaterThan(100);
      expect(about.whoTitle.length).toBeGreaterThan(8);
      expect(about.whoParagraphs).toHaveLength(2);
      for (const paragraph of about.whoParagraphs) expect(paragraph.length).toBeGreaterThan(100);
      expect(about.whoFacts).toHaveLength(3);
      for (const fact of about.whoFacts) {
        expect(fact.title.length).toBeGreaterThan(5);
        expect(fact.body.length).toBeGreaterThan(60);
      }
      expect(about.safetyTitle.length).toBeGreaterThan(5);
      expect(about.safetyIntro.length).toBeGreaterThan(80);
      expect(about.safetyCards).toHaveLength(4);
      for (const card of about.safetyCards) {
        expect(card.title.length).toBeGreaterThan(5);
        expect(card.body.length).toBeGreaterThan(80);
      }
      expect(about.safetyNote.length).toBeGreaterThan(60);
      expect(about.reviewTitle.length).toBeGreaterThan(5);
      expect(about.reviewIntro.length).toBeGreaterThan(80);
      expect(about.reviewSteps).toHaveLength(4);
      for (const step of about.reviewSteps) {
        expect(step.title.length).toBeGreaterThan(5);
        expect(step.body.length).toBeGreaterThan(80);
      }
      expect(about.reviewNote.length).toBeGreaterThan(60);
      expect(about.contactTitle.length).toBeGreaterThan(5);
      expect(about.contactBody.length).toBeGreaterThan(80);
      expect(about.citiesTitle.length).toBeGreaterThan(5);
      for (const cta of [about.contactCta, about.eventsCta, about.guidelinesCta, about.privacyCta]) {
        expect(cta.length).toBeGreaterThan(5);
      }

      const contact = CONTACT_PAGE_COPY[lang];
      expect(contact.eyebrow.length).toBeGreaterThan(3);
      expect(contact.heading.length).toBeGreaterThan(5);
      expect(contact.intro).toHaveLength(2);
      for (const paragraph of contact.intro) expect(paragraph.length).toBeGreaterThan(80);
      expect(contact.emailTitle.length).toBeGreaterThan(8);
      expect(contact.emailLabel.length).toBeGreaterThan(5);
      expect(contact.emailBody.length).toBeGreaterThan(60);
      expect(contact.emailNote.length).toBeGreaterThan(60);
      expect(contact.waysTitle.length).toBeGreaterThan(5);
      expect(contact.waysIntro.length).toBeGreaterThan(60);
      expect(contact.ways).toHaveLength(4);
      for (const way of contact.ways) {
        expect(way.title.length).toBeGreaterThan(5);
        expect(way.body.length).toBeGreaterThan(80);
      }
      expect(contact.beforeTitle.length).toBeGreaterThan(5);
      expect(contact.beforeBody).toHaveLength(2);
      for (const paragraph of contact.beforeBody) expect(paragraph.length).toBeGreaterThan(60);
      expect(contact.relatedTitle.length).toBeGreaterThan(5);
      for (const cta of [
        contact.aboutCta,
        contact.eventsCta,
        contact.guidelinesCta,
        contact.privacyCta,
        contact.accountDeletionCta,
      ]) {
        expect(cta.length).toBeGreaterThan(5);
      }

      // Claims are tied to facts that exist in the project.
      const aboutText = JSON.stringify(about);
      expect(aboutText).toContain(LEGAL_NAME);
      const contactText = JSON.stringify(contact);
      expect(contactText).toContain(LEGAL_NAME);
      expect(contactText).toContain(SAFETY_EMAIL);
    }
  });

  it('keeps the three languages distinct and never mixes Persian into sv/en', () => {
    for (const copy of [ABOUT_PAGE_COPY, CONTACT_PAGE_COPY]) {
      const serialized = LANGUAGES.map((lang) => JSON.stringify(copy[lang]));
      expect(new Set(serialized).size).toBe(3);
    }
    for (const lang of ['sv', 'en'] as const) {
      expect(JSON.stringify(ABOUT_PAGE_COPY[lang])).not.toMatch(PERSIAN);
      expect(JSON.stringify(CONTACT_PAGE_COPY[lang])).not.toMatch(PERSIAN);
    }
  });
});

describe('info page metadata', () => {
  it.each(CASES)(
    'builds indexable %s metadata for %s with canonical, hreflang and share cards',
    (page, lang, canonical) => {
      const meta = appRouteMetadata(page, lang);
      const title = meta.title as string;
      const description = meta.description as string;

      expect(title).toContain('| Tillsamanas');
      expect(title.length).toBeLessThanOrEqual(70);
      expect(description.length).toBeGreaterThan(80);
      expect(description.length).toBeLessThanOrEqual(170);
      expect(meta.robots).toBeUndefined();
      expect(meta.alternates).toEqual({
        canonical,
        languages: {
          fa: ROUTE_PATH[page],
          sv: `/sv${ROUTE_PATH[page]}`,
          en: `/en${ROUTE_PATH[page]}`,
          'x-default': ROUTE_PATH[page],
        },
      });
      expect(meta.openGraph).toEqual({
        type: 'website',
        siteName: 'Tillsamanas',
        locale: { fa: 'fa_IR', sv: 'sv_SE', en: 'en_US' }[lang],
        alternateLocale: alternateOgLocales(lang),
        url: canonical,
        title,
        description,
        images: [shareImage(lang)],
      });
      expect(meta.twitter).toEqual({
        card: 'summary_large_image',
        title,
        description,
        images: [shareImage(lang)],
      });
    }
  );

  it('gives About and Contact distinct titles and descriptions in each language', () => {
    for (const lang of LANGUAGES) {
      const about = appRouteMetadata('about', lang);
      const contact = appRouteMetadata('contact', lang);
      expect(about.title).not.toBe(contact.title);
      expect(about.description).not.toBe(contact.description);
    }
    expect(appRouteMetadata('about', 'sv').description).toContain('Tillsamanas');
    expect(appRouteMetadata('about', 'fa').description).toContain('تیل‌ساماناس');
    expect(appRouteMetadata('contact', 'en').description).toContain(SAFETY_EMAIL);
    expect(appRouteMetadata('contact', 'fa').description).toContain(SAFETY_EMAIL);
    expect(appRouteMetadata('contact', 'sv').description).toContain('safety@tillsamanas.se');
  });
});

describe('infoPageGraph', () => {
  it.each(CASES)(
    'emits Organization, %s page and breadcrumb markup for %s',
    (page, lang, path) => {
      const graph = infoPageGraph(page, lang) as {
        '@context': string;
        '@graph': Array<Record<string, unknown>>;
      };
      const labels = INFO_PAGE_LABELS[lang];
      const url = `${SITE}${path}`;

      expect(graph['@context']).toBe('https://schema.org');
      expect(graph['@graph'].map((node) => node['@type'])).toEqual([
        'Organization',
        PAGE_TYPE[page],
        'BreadcrumbList',
      ]);

      const [organization, pageNode, breadcrumbs] = graph['@graph'];
      expect(organization).toMatchObject({
        '@type': 'Organization',
        '@id': `${SITE}/#organization`,
        name: 'Tillsamanas',
        legalName: 'Tillsamanas AB',
        email: 'safety@tillsamanas.se',
        url: SITE,
      });
      expect(typeof organization.description).toBe('string');
      expect(organization).not.toHaveProperty('founder');
      expect(organization).not.toHaveProperty('foundingDate');
      expect(organization).not.toHaveProperty('sameAs');

      expect(pageNode).toEqual({
        '@type': PAGE_TYPE[page],
        '@id': `${url}#webpage`,
        url,
        name: labels[page],
        inLanguage: SCHEMA_LANGUAGE[lang],
        about: { '@id': `${SITE}/#organization` },
        publisher: { '@id': `${SITE}/#organization` },
      });

      expect(breadcrumbs).toEqual({
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: labels.home,
            item: lang === 'fa' ? SITE : `${SITE}/${lang}`,
          },
          { '@type': 'ListItem', position: 2, name: labels[page], item: url },
        ],
      });

      const json = JSON.stringify(graph);
      expect(json).not.toContain('FAQPage');
      expect(json).not.toContain('LocalBusiness');
      expect(json).not.toContain('SearchAction');
    }
  );
});

describe('AboutPage', () => {
  it.each(LANGUAGES)('renders the full %s About page with links and JSON-LD', (lang) => {
    const copy = ABOUT_PAGE_COPY[lang];
    const labels = INFO_PAGE_LABELS[lang];
    const prefix = prefixOf(lang);
    const view = render(<AboutPage lang={lang} />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: copy.heading })).toBeInTheDocument();
    expect(screen.getByText(copy.eyebrow)).toBeInTheDocument();
    for (const paragraph of copy.intro) {
      expect(screen.getByText(paragraph)).toBeInTheDocument();
    }

    const breadcrumb = screen.getByRole('navigation', { name: labels.breadcrumb });
    expect(within(breadcrumb).getByRole('link', { name: labels.home })).toHaveAttribute(
      'href',
      prefix || '/'
    );
    expect(within(breadcrumb).getByText(labels.about)).toHaveAttribute('aria-current', 'page');

    // Both CTAs point to the same-language events and contact pages.
    const eventLinks = screen.getAllByRole('link', { name: copy.eventsCta });
    expect(eventLinks).toHaveLength(1);
    for (const link of eventLinks) {
      expect(link).toHaveAttribute('href', `${prefix}/events`);
    }
    const contactLinks = screen.getAllByRole('link', { name: copy.contactCta });
    expect(contactLinks.length).toBeGreaterThan(1);
    for (const link of contactLinks) {
      expect(link).toHaveAttribute('href', `${prefix}/contact`);
    }

    // Who runs Tillsamanas.
    const who = screen.getByRole('region', { name: copy.whoTitle });
    expect(within(who).getByRole('heading', { level: 2, name: copy.whoTitle })).toBeInTheDocument();
    for (const paragraph of copy.whoParagraphs) {
      expect(within(who).getByText(paragraph)).toBeInTheDocument();
    }
    expect(within(who).getAllByRole('article')).toHaveLength(copy.whoFacts.length);
    for (const fact of copy.whoFacts) {
      expect(within(who).getByRole('heading', { level: 3, name: fact.title })).toBeInTheDocument();
      expect(within(who).getByText(fact.body)).toBeInTheDocument();
    }

    // Moderation and safety, with the guidelines and privacy links.
    const safety = screen.getByRole('region', { name: copy.safetyTitle });
    expect(within(safety).getByText(copy.safetyIntro)).toBeInTheDocument();
    expect(within(safety).getAllByRole('article')).toHaveLength(copy.safetyCards.length);
    for (const card of copy.safetyCards) {
      expect(within(safety).getByRole('heading', { level: 3, name: card.title })).toBeInTheDocument();
      expect(within(safety).getByText(card.body)).toBeInTheDocument();
    }
    expect(within(safety).getByText(copy.safetyNote)).toBeInTheDocument();
    expect(within(safety).getByRole('link', { name: copy.guidelinesCta })).toHaveAttribute(
      'href',
      `${prefix}/guidelines`
    );
    expect(within(safety).getByRole('link', { name: copy.privacyCta })).toHaveAttribute(
      'href',
      `${prefix}/privacy`
    );

    // How events are reviewed: an ordered list of four steps.
    const review = screen.getByRole('region', { name: copy.reviewTitle });
    expect(within(review).getByText(copy.reviewIntro)).toBeInTheDocument();
    const steps = within(review).getAllByRole('listitem');
    expect(steps).toHaveLength(copy.reviewSteps.length);
    for (const [index, step] of copy.reviewSteps.entries()) {
      expect(within(steps[index]).getByRole('heading', { level: 3, name: step.title })).toBeInTheDocument();
      expect(within(steps[index]).getByText(step.body)).toBeInTheDocument();
    }
    expect(within(review).getByText(copy.reviewNote)).toBeInTheDocument();

    // Contact section.
    const contact = screen.getByRole('region', { name: copy.contactTitle });
    expect(within(contact).getByText(copy.contactBody)).toBeInTheDocument();
    expect(within(contact).getByRole('link', { name: copy.contactCta })).toHaveAttribute(
      'href',
      `${prefix}/contact`
    );
    expect(within(contact).getByRole('link', { name: copy.guidelinesCta })).toHaveAttribute(
      'href',
      `${prefix}/guidelines`
    );

    // City guide hubs in the same language.
    const cities = screen.getByRole('navigation', { name: copy.citiesTitle });
    expect(within(cities).getAllByRole('link')).toHaveLength(CITY_HUBS.length);
    for (const hub of CITY_HUBS) {
      expect(
        within(cities).getByRole('link', { name: CITY_HUB_COPY[hub.slug][lang].cityLabel })
      ).toHaveAttribute('href', `${prefix}${cityHubPath(hub.slug)}`);
    }

    const graph = graphOf(view.container);
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'AboutPage',
      'BreadcrumbList',
    ]);
    expect(JSON.stringify(graph)).toContain(`${SITE}${prefix}/about`);
    expect(JSON.stringify(graph)).toContain(SAFETY_EMAIL);
    view.unmount();
  });

  it('serves the Persian route and the localized catch-all with the same page', async () => {
    const persian = render(PersianAboutPage());
    expect(
      screen.getByRole('heading', { level: 1, name: ABOUT_PAGE_COPY.fa.heading })
    ).toBeInTheDocument();
    expect(graphOf(persian.container)['@graph'][1]['@type']).toBe('AboutPage');
    persian.unmount();
    expect(persianAboutMetadata).toEqual(appRouteMetadata('about', 'fa'));

    const route = (await LocalizedRoutePage({
      params: Promise.resolve({ locale: 'en', slug: ['about'] }),
    })) as React.ReactElement;
    expect(route.type).toBe(AboutPage);
    expect(route.props).toEqual({ lang: 'en' });
    expect(
      await localizedRouteMetadata({ params: Promise.resolve({ locale: 'sv', slug: ['about'] }) })
    ).toEqual(appRouteMetadata('about', 'sv'));
  });
});

describe('ContactPage', () => {
  it.each(LANGUAGES)('renders the full %s Contact page with the safety inbox and JSON-LD', (lang) => {
    const copy = CONTACT_PAGE_COPY[lang];
    const labels = INFO_PAGE_LABELS[lang];
    const prefix = prefixOf(lang);
    const view = render(<ContactPage lang={lang} />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: copy.heading })).toBeInTheDocument();
    // The eyebrow shares its wording with the breadcrumb's current page label.
    expect(screen.getAllByText(copy.eyebrow).length).toBeGreaterThan(0);
    for (const paragraph of copy.intro) {
      expect(screen.getByText(paragraph)).toBeInTheDocument();
    }

    const breadcrumb = screen.getByRole('navigation', { name: labels.breadcrumb });
    expect(within(breadcrumb).getByRole('link', { name: labels.home })).toHaveAttribute(
      'href',
      prefix || '/'
    );
    expect(within(breadcrumb).getByText(labels.contact)).toHaveAttribute('aria-current', 'page');

    const email = screen.getByRole('region', { name: copy.emailTitle });
    expect(within(email).getByText(copy.emailLabel)).toBeInTheDocument();
    expect(within(email).getByRole('heading', { level: 2, name: copy.emailTitle })).toBeInTheDocument();
    expect(within(email).getByText(copy.emailBody)).toBeInTheDocument();
    expect(within(email).getByText(copy.emailNote)).toBeInTheDocument();
    const mailLink = within(email).getByRole('link', { name: SAFETY_EMAIL });
    expect(mailLink).toHaveAttribute('href', `mailto:${SAFETY_EMAIL}`);
    expect(mailLink).toHaveAttribute('dir', 'ltr');
    expect(mailLink).toHaveTextContent(SAFETY_EMAIL);

    const ways = screen.getByRole('region', { name: copy.waysTitle });
    expect(within(ways).getByText(copy.waysIntro)).toBeInTheDocument();
    expect(within(ways).getAllByRole('article')).toHaveLength(copy.ways.length);
    for (const way of copy.ways) {
      expect(within(ways).getByRole('heading', { level: 3, name: way.title })).toBeInTheDocument();
      expect(within(ways).getByText(way.body)).toBeInTheDocument();
    }

    const before = screen.getByRole('region', { name: copy.beforeTitle });
    for (const paragraph of copy.beforeBody) {
      expect(within(before).getByText(paragraph)).toBeInTheDocument();
    }

    const related = screen.getByRole('navigation', { name: copy.relatedTitle });
    expect(within(related).getByRole('link', { name: copy.aboutCta })).toHaveAttribute(
      'href',
      `${prefix}/about`
    );
    expect(within(related).getByRole('link', { name: copy.guidelinesCta })).toHaveAttribute(
      'href',
      `${prefix}/guidelines`
    );
    expect(within(related).getByRole('link', { name: copy.privacyCta })).toHaveAttribute(
      'href',
      `${prefix}/privacy`
    );
    expect(within(related).getByRole('link', { name: copy.accountDeletionCta })).toHaveAttribute(
      'href',
      `${prefix}/account-deletion`
    );
    expect(within(related).getByRole('link', { name: copy.eventsCta })).toHaveAttribute(
      'href',
      `${prefix}/events`
    );

    const graph = graphOf(view.container);
    expect(graph['@graph'].map((node) => node['@type'])).toEqual([
      'Organization',
      'ContactPage',
      'BreadcrumbList',
    ]);
    expect(JSON.stringify(graph)).toContain(`${SITE}${prefix}/contact`);
    expect(JSON.stringify(graph)).toContain(SAFETY_EMAIL);
    view.unmount();
  });

  it('serves the Persian route and the localized catch-all with the same page', async () => {
    const persian = render(PersianContactPage());
    expect(
      screen.getByRole('heading', { level: 1, name: CONTACT_PAGE_COPY.fa.heading })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: SAFETY_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${SAFETY_EMAIL}`
    );
    expect(graphOf(persian.container)['@graph'][1]['@type']).toBe('ContactPage');
    persian.unmount();
    expect(persianContactMetadata).toEqual(appRouteMetadata('contact', 'fa'));

    const route = (await LocalizedRoutePage({
      params: Promise.resolve({ locale: 'sv', slug: ['contact'] }),
    })) as React.ReactElement;
    expect(route.type).toBe(ContactPage);
    expect(route.props).toEqual({ lang: 'sv' });
    expect(
      await localizedRouteMetadata({ params: Promise.resolve({ locale: 'en', slug: ['contact'] }) })
    ).toEqual(appRouteMetadata('contact', 'en'));
  });
});

describe('footer trust links', () => {
  it.each(LANGUAGES)('links About and Contact in the %s footer', (lang) => {
    const t = DICTIONARY[lang];
    const prefix = prefixOf(lang);
    const view = render(<Footer lang={lang} />);
    const nav = screen.getByRole('navigation', { name: t.footerNavigation });

    expect(within(nav).getByRole('link', { name: t.aboutUs })).toHaveAttribute(
      'href',
      `${prefix}/about`
    );
    expect(within(nav).getByRole('link', { name: t.contact })).toHaveAttribute(
      'href',
      `${prefix}/contact`
    );
    expect(
      within(nav).getByRole('link', {
        name: { fa: 'حذف حساب', sv: 'Radera konto', en: 'Delete account' }[lang],
      })
    ).toHaveAttribute('href', `${prefix}/account-deletion`);
    expect(within(nav).getByRole('link', { name: t.howItWorks })).toHaveAttribute(
      'href',
      lang === 'fa' ? '/#how' : `/${lang}#how`
    );
    expect(within(nav).getByRole('link', { name: t.faq })).toHaveAttribute(
      'href',
      lang === 'fa' ? '/#faq' : `/${lang}#faq`
    );
    expect(nav.querySelector(`a[href="${prefix}/#about"]`)).toBeNull();
    view.unmount();
  });
});
