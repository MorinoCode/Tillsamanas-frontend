import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PersianAccountDeletionPage, {
  metadata as persianAccountDeletionMetadata,
} from '@/app/(fa)/account-deletion/page';
import LocalizedRoutePage, {
  generateMetadata as localizedRouteMetadata,
} from '@/app/[locale]/[...slug]/page';
import { PrivacyPolicy } from '@/components/legal/PrivacyPolicy';
import {
  ACCOUNT_DELETION_COPY,
  AccountDeletion,
} from '@/components/legal/AccountDeletion';
import {
  LANGUAGES,
  ROUTE_PATH,
  appRouteMetadata,
  sitemapEntries,
} from '@/lib/routes';
import { SAFETY_EMAIL } from '@/lib/siteConfig';
import { shareImage } from '@/lib/siteMetadata';

const PERSIAN = /[\u0600-\u06FF]/;

function prefixOf(lang: (typeof LANGUAGES)[number]): string {
  return lang === 'fa' ? '' : `/${lang}`;
}

describe('account deletion copy', () => {
  it('gives every language complete, distinct instructions with the safety inbox', () => {
    for (const lang of LANGUAGES) {
      const copy = ACCOUNT_DELETION_COPY[lang];
      for (const value of Object.values(copy.labels)) {
        expect(value.length).toBeGreaterThan(2);
      }
      expect(copy.title.length).toBeGreaterThan(10);
      expect(copy.intro).toHaveLength(2);
      for (const paragraph of copy.intro) expect(paragraph.length).toBeGreaterThan(50);
      expect(copy.inAppSteps).toHaveLength(4);
      expect(copy.webSteps).toHaveLength(4);
      for (const step of [...copy.inAppSteps, ...copy.webSteps]) {
        expect(step.length).toBeGreaterThan(30);
      }
      expect(copy.deletedItems).toHaveLength(4);
      expect(copy.keptItems).toHaveLength(4);
      expect(copy.beforeItems).toHaveLength(3);
      for (const item of [...copy.deletedItems, ...copy.keptItems, ...copy.beforeItems]) {
        expect(item.length).toBeGreaterThan(30);
      }
      for (const cta of [copy.mailButton, copy.mailSubject, copy.privacyCta, copy.contactCta, copy.back]) {
        expect(cta.length).toBeGreaterThan(5);
      }

      const serialized = JSON.stringify(copy);
      expect(serialized).toContain(SAFETY_EMAIL);
      expect(serialized).toContain('JSON');
      // The retained moderation evidence is disclosed in every language.
      expect(copy.keptItems[2]).toContain(
        { fa: 'گزارش‌هایی که اعضای دیگر', sv: 'Anmälningar som andra medlemmar', en: 'Reports other members' }[lang]
      );
      if (lang === 'fa') expect(serialized).toMatch(PERSIAN);
      else expect(serialized).not.toMatch(PERSIAN);
    }
    const serialized = LANGUAGES.map((lang) => JSON.stringify(ACCOUNT_DELETION_COPY[lang]));
    expect(new Set(serialized).size).toBe(3);
  });
});

describe('account deletion metadata and sitemap', () => {
  it('publishes indexable localized metadata with canonical, hreflang and share cards', () => {
    for (const lang of LANGUAGES) {
      const prefix = prefixOf(lang);
      const meta = appRouteMetadata('account-deletion', lang);
      const title = meta.title as string;
      const description = meta.description as string;

      expect(title).toContain('| Tillsamanas');
      expect(title.length).toBeLessThanOrEqual(70);
      expect(description.length).toBeGreaterThanOrEqual(80);
      expect(description.length).toBeLessThanOrEqual(170);
      expect(description).toContain(SAFETY_EMAIL);
      expect(meta.robots).toBeUndefined();
      expect(meta.alternates).toEqual({
        canonical: `${prefix}${ROUTE_PATH['account-deletion']}`,
        languages: {
          fa: '/account-deletion',
          sv: '/sv/account-deletion',
          en: '/en/account-deletion',
          'x-default': '/account-deletion',
        },
      });
      expect(meta.openGraph).toEqual(
        expect.objectContaining({
          url: `${prefix}/account-deletion`,
          title,
          description,
          images: [shareImage(lang)],
        })
      );
      expect(meta.twitter).toEqual(
        expect.objectContaining({ card: 'summary_large_image', title, description })
      );
    }
  });

  it('lists the page in the sitemap for all three languages', () => {
    const entries = sitemapEntries();
    for (const lang of LANGUAGES) {
      expect(entries).toContainEqual({
        path: `${prefixOf(lang)}/account-deletion`,
        priority: 0.3,
      });
    }
  });
});

describe('AccountDeletion page', () => {
  it.each(LANGUAGES)(
    'renders the %s page with both deletion methods, data lists and links',
    (lang) => {
      const copy = ACCOUNT_DELETION_COPY[lang];
      const prefix = prefixOf(lang);
      const view = render(<AccountDeletion lang={lang} />);

      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(screen.getByRole('heading', { level: 1, name: copy.title })).toBeInTheDocument();
      for (const paragraph of copy.intro) {
        expect(screen.getByText(paragraph)).toBeInTheDocument();
      }

      const breadcrumb = screen.getByRole('navigation', { name: copy.labels.breadcrumb });
      expect(within(breadcrumb).getByRole('link', { name: copy.labels.home })).toHaveAttribute(
        'href',
        prefix || '/'
      );
      expect(within(breadcrumb).getByText(copy.labels.current)).toHaveAttribute(
        'aria-current',
        'page'
      );

      const inApp = screen.getByRole('region', { name: copy.inAppTitle });
      expect(within(inApp).getByRole('heading', { level: 2, name: copy.inAppTitle })).toBeInTheDocument();
      expect(within(inApp).getByText(copy.inAppLead)).toBeInTheDocument();
      const inAppSteps = within(inApp).getAllByRole('listitem');
      expect(inAppSteps).toHaveLength(copy.inAppSteps.length);
      for (const [index, step] of copy.inAppSteps.entries()) {
        expect(inAppSteps[index]).toHaveTextContent(step);
      }
      expect(within(inApp).getByText(copy.inAppNote)).toBeInTheDocument();

      const web = screen.getByRole('region', { name: copy.webTitle });
      expect(within(web).getByRole('heading', { level: 2, name: copy.webTitle })).toBeInTheDocument();
      expect(within(web).getByText(copy.eyebrow)).toBeInTheDocument();
      expect(within(web).getByText(copy.webLead)).toBeInTheDocument();
      const webSteps = within(web).getAllByRole('listitem');
      expect(webSteps).toHaveLength(copy.webSteps.length);
      for (const [index, step] of copy.webSteps.entries()) {
        expect(webSteps[index]).toHaveTextContent(step);
      }
      expect(within(web).getByText(copy.webNotice)).toBeInTheDocument();
      const mailto = within(web).getByRole('link', { name: copy.mailButton });
      const href = mailto.getAttribute('href') ?? '';
      expect(href.startsWith(`mailto:${SAFETY_EMAIL}?subject=`)).toBe(true);
      expect(decodeURIComponent(href.slice(href.indexOf('subject=') + 'subject='.length))).toBe(
        copy.mailSubject
      );
      expect(within(web).getByRole('link', { name: SAFETY_EMAIL })).toHaveAttribute(
        'href',
        `mailto:${SAFETY_EMAIL}`
      );
      expect(within(web).getByText(copy.mailNote)).toBeInTheDocument();

      const deleted = screen.getByRole('region', { name: copy.deletedTitle });
      expect(within(deleted).getByText(copy.deletedLead)).toBeInTheDocument();
      const deletedItems = within(deleted).getAllByRole('listitem');
      expect(deletedItems).toHaveLength(copy.deletedItems.length);
      for (const [index, item] of copy.deletedItems.entries()) {
        expect(deletedItems[index]).toHaveTextContent(item);
      }

      const kept = screen.getByRole('region', { name: copy.keptTitle });
      expect(within(kept).getByText(copy.keptLead)).toBeInTheDocument();
      const keptItems = within(kept).getAllByRole('listitem');
      expect(keptItems).toHaveLength(copy.keptItems.length);
      for (const [index, item] of copy.keptItems.entries()) {
        expect(keptItems[index]).toHaveTextContent(item);
      }

      const before = screen.getByRole('region', { name: copy.beforeTitle });
      const beforeItems = within(before).getAllByRole('listitem');
      expect(beforeItems).toHaveLength(copy.beforeItems.length);
      for (const [index, item] of copy.beforeItems.entries()) {
        expect(beforeItems[index]).toHaveTextContent(item);
      }

      const related = screen.getByRole('navigation', { name: copy.relatedTitle });
      expect(within(related).getByRole('link', { name: copy.privacyCta })).toHaveAttribute(
        'href',
        `${prefix}/privacy`
      );
      expect(within(related).getByRole('link', { name: copy.contactCta })).toHaveAttribute(
        'href',
        `${prefix}/contact`
      );
      expect(within(related).getByRole('link', { name: copy.back })).toHaveAttribute(
        'href',
        prefix || '/'
      );
      view.unmount();
    }
  );

  it('serves the Persian route and the localized catch-all with the same page', async () => {
    const persian = render(<PersianAccountDeletionPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: ACCOUNT_DELETION_COPY.fa.title })
    ).toBeInTheDocument();
    persian.unmount();
    expect(persianAccountDeletionMetadata).toEqual(appRouteMetadata('account-deletion', 'fa'));

    const route = (await LocalizedRoutePage({
      params: Promise.resolve({ locale: 'en', slug: ['account-deletion'] }),
    })) as React.ReactElement;
    expect(route.type).toBe(AccountDeletion);
    expect(route.props).toEqual({ lang: 'en' });
    expect(
      await localizedRouteMetadata({
        params: Promise.resolve({ locale: 'sv', slug: ['account-deletion'] }),
      })
    ).toEqual(appRouteMetadata('account-deletion', 'sv'));
  });

  it.each(LANGUAGES)('links the privacy policy to the %s account deletion page', (lang) => {
    const prefix = prefixOf(lang);
    const view = render(<PrivacyPolicy lang={lang} />);
    expect(view.container.querySelector(`a[href="${prefix}/account-deletion"]`)).not.toBeNull();
    // The retention paragraph also names the reports that remain as evidence.
    expect(view.container.textContent).toContain(
      { fa: 'گزارش‌هایی که اعضای دیگر دربارهٔ شما', sv: 'Anmälningar som andra medlemmar har gjort om ditt konto', en: 'Reports other members filed about your account' }[lang]
    );
    view.unmount();
  });
});
