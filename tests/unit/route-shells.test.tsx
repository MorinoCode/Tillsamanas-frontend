import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap, { eventFeedLastModified, guideLastModified } from '@/app/sitemap';
import { GUIDES_INDEX_UPDATED_AT, guideDates } from '@/lib/guideCopy';
import { GUIDE_SLUGS, guidePath } from '@/lib/guides';
import manifest from '@/app/manifest';
import HomePage from '@/app/(fa)/page';
import PersianRootLayout, { viewport as persianViewport } from '@/app/(fa)/layout';
import LocaleRootLayout, { viewport as localeViewport } from '@/app/[locale]/layout';
import PersianNotFound from '@/app/(fa)/not-found/page';
import LocalizedNotFound from '@/app/[locale]/not-found/page';
import LocaleError from '@/app/[locale]/error';
import PersianError from '@/app/(fa)/error';
import LoginPage from '@/app/(fa)/auth/login/page';
import RegisterPage from '@/app/(fa)/auth/register/page';
import ForgotPage from '@/app/(fa)/auth/forgot/page';
import ResetPage from '@/app/(fa)/auth/reset/page';
import VerifyPage from '@/app/(fa)/auth/verify/page';
import EmailChangePage from '@/app/(fa)/auth/email-change/page';
import AccountDeletionPage from '@/app/(fa)/account-deletion/page';
import AboutPage from '@/app/(fa)/about/page';
import ChatPage from '@/app/(fa)/chat/page';
import ContactPage from '@/app/(fa)/contact/page';
import EventsPage from '@/app/(fa)/events/page';
import GuidelinesPage from '@/app/(fa)/guidelines/page';
import InvitesPage from '@/app/(fa)/invites/page';
import NearbyPage from '@/app/(fa)/nearby/page';
import PrivacyPage from '@/app/(fa)/privacy/page';
import ProfilePage from '@/app/(fa)/profile/page';
import { AppShell, fontPreloads } from '@/components/AppShell';
import { NotFoundScreen } from '@/components/NotFoundScreen';
import { Telemetry } from '@/components/Telemetry';
import { NativeAppBridge } from '@/components/NativeAppBridge';
import { IconDefs } from '@/components/icons';
import { ReadingMorphCardStyles } from '@/components/ui/ReadingMorphCardStyles';
import { DemoBadge, DemoDataBanner } from '@/components/app/DemoData';
import { BrandMark } from '@/components/ui/BrandMark';
import { Footer } from '@/components/Footer';
import { screenFor } from '@/components/app/screens';
import { EventsPageView } from '@/components/app/pages/EventsPageView';
import { NearbyPageView } from '@/components/app/pages/NearbyPageView';
import { AccountDeletion } from '@/components/legal/AccountDeletion';
import { CommunityGuidelines } from '@/components/legal/CommunityGuidelines';
import { PrivacyPolicy } from '@/components/legal/PrivacyPolicy';
import { api } from '@/lib/api';
import { makeEvent, member, renderWithApp } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

describe('static metadata routes', () => {
  it('builds robots rules and the sitemap from the site config', async () => {
    const bots = robots();
    expect(bots.sitemap).toContain('/sitemap.xml');
    expect(bots.host).toBe('tillsamanas.test');
    const rule = (bots.rules as Array<{ allow?: string; disallow?: string[] }>)[0];
    // noindex screens must stay crawlable so Google can read their noindex
    // directive; the sitemap is what keeps them out of search.
    expect(rule.allow).toBe('/');
    expect(rule.disallow).toBeUndefined();

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ success: true, data: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );
    const entries = await sitemap();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.tillsamanas.test/api/v1/events?limit=100',
      expect.objectContaining({ next: { revalidate: 60 } })
    );
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[0]).toEqual(
      expect.objectContaining({ url: expect.stringContaining('tillsamanas.test') })
    );
    expect(entries.some((entry) => entry.changeFrequency === 'daily')).toBe(true);
    // Every URL carries its full hreflang cluster. Only guide articles and the
    // guides index carry the real publication date; other static pages have no
    // lastmod instead of a fake one.
    expect(entries).toHaveLength(81);
    expect(entries[0].alternates?.languages).toEqual({
      fa: 'https://tillsamanas.test',
      sv: 'https://tillsamanas.test/sv',
      en: 'https://tillsamanas.test/en',
      'x-default': 'https://tillsamanas.test',
    });
    const latestGuideUpdate = new Date(GUIDES_INDEX_UPDATED_AT);
    expect(latestGuideUpdate.toISOString().slice(0, 10)).toBe('2026-12-25');
    const fikaLastModified = new Date(guideDates('fika-planning').updatedAt);
    expect(fikaLastModified.toISOString().slice(0, 10)).toBe('2026-12-24');
    expect(entries[0].lastModified).toBeUndefined();
    expect(
      entries.find((entry) => entry.url === 'https://tillsamanas.test/cities/stockholm')
        ?.lastModified
    ).toBeUndefined();
    const datedEntries = entries.filter((entry) => entry.lastModified !== undefined);
    expect(datedEntries).toHaveLength(3 + GUIDE_SLUGS.length * 3);
    for (const slug of GUIDE_SLUGS) {
      const expected = new Date(guideDates(slug).updatedAt);
      for (const [prefix, pathPrefix] of [
        ['', ''],
        ['/sv', '/sv'],
        ['/en', '/en'],
      ] as const) {
        const entry = entries.find(
          (item) => item.url === `https://tillsamanas.test${pathPrefix}${guidePath(slug)}`
        );
        expect(entry?.lastModified, `${prefix}${guidePath(slug)}`).toEqual(expected);
      }
    }
    for (const pathPrefix of ['', '/sv', '/en']) {
      expect(
        entries.find((entry) => entry.url === `https://tillsamanas.test${pathPrefix}/guides`)
          ?.lastModified
      ).toEqual(latestGuideUpdate);
    }
    expect(guideLastModified('/en/guides')).toEqual(latestGuideUpdate);
    expect(guideLastModified('/sv/guides/fika-planning')).toEqual(fikaLastModified);
    expect(guideLastModified('/cities/stockholm')).toBeNull();
    const sampleEvents = [
      makeEvent({
        id: 'e-sthlm',
        city: 'Stockholm',
        startsAt: '2999-01-01T18:00:00.000Z',
        updatedAt: '2026-12-28T10:00:00.000Z',
      }),
      makeEvent({
        id: 'e-gbg',
        city: 'Göteborg',
        startsAt: '2999-01-02T18:00:00.000Z',
        updatedAt: '2026-12-29T12:00:00.000Z',
      }),
      makeEvent({
        id: 'e-demo',
        city: 'Stockholm',
        isDemo: true,
        startsAt: '2999-01-03T18:00:00.000Z',
        updatedAt: '2026-12-30T12:00:00.000Z',
      }),
      makeEvent({
        id: 'e-no-date',
        city: 'Malmö',
        startsAt: '2999-01-04T18:00:00.000Z',
        updatedAt: undefined,
      }),
    ];
    expect(eventFeedLastModified('/events', sampleEvents)).toEqual(
      new Date('2026-12-29T12:00:00.000Z')
    );
    expect(eventFeedLastModified('/cities/stockholm', sampleEvents)).toEqual(
      new Date('2026-12-28T10:00:00.000Z')
    );
    expect(eventFeedLastModified('/cities/malmo', sampleEvents)).toBeNull();
    expect(eventFeedLastModified('/cities/unknown', sampleEvents)).toBeNull();
    expect(eventFeedLastModified('/about', sampleEvents)).toBeNull();
    // Guide pages ship with their own hreflang cluster, monthly cadence and date.
    const guideEntry = entries.find(
      (entry) => entry.url === 'https://tillsamanas.test/guides/fika-planning'
    );
    expect(guideEntry).toEqual(
      expect.objectContaining({
        changeFrequency: 'monthly',
        priority: 0.5,
        lastModified: fikaLastModified,
        alternates: {
          languages: {
            fa: 'https://tillsamanas.test/guides/fika-planning',
            sv: 'https://tillsamanas.test/sv/guides/fika-planning',
            en: 'https://tillsamanas.test/en/guides/fika-planning',
            'x-default': 'https://tillsamanas.test/guides/fika-planning',
          },
        },
      })
    );
    expect(
      entries.find((entry) => entry.url === 'https://tillsamanas.test/sv/guides')?.alternates
        ?.languages
    ).toEqual({
      fa: 'https://tillsamanas.test/guides',
      sv: 'https://tillsamanas.test/sv/guides',
      en: 'https://tillsamanas.test/en/guides',
      'x-default': 'https://tillsamanas.test/guides',
    });
  });

  it('publishes a web app manifest with raster icons', () => {
    const app = manifest();
    expect(app.name).toContain('Tillsamanas');
    expect(app.start_url).toBe('/');
    expect(app.icons?.map((icon) => icon.sizes)).toEqual(['192x192', '512x512']);
  });
});

describe('root layouts and shell', () => {
  it('renders the Persian root layout', () => {
    const tree = PersianRootLayout({ children: <div>page</div> });
    expect(tree.props.lang).toBe('fa');
    expect(tree.props.dir).toBe('rtl');
    render(fontPreloads());
    const hrefs = Array.from(document.querySelectorAll('link[rel="preload"]')).map((link) =>
      link.getAttribute('href')
    );
    expect(hrefs).toEqual([
      '/assets/fonts/Vazirmatn-Regular.woff2',
      '/assets/fonts/Vazirmatn-Bold.woff2',
    ]);
  });

  it.each([
    ['en', 'en', 'ltr'],
    ['sv', 'sv', 'ltr'],
    ['de', 'fa', 'rtl'],
  ])('localizes the document for %s', async (locale, lang, dir) => {
    const tree = await LocaleRootLayout({
      children: <div>page</div>,
      params: Promise.resolve({ locale }),
    });
    expect(tree.props.lang).toBe(lang);
    expect(tree.props.dir).toBe(dir);
  });

  it('lets both root layouts paint under the phone home indicator', () => {
    const expected = {
      width: 'device-width',
      initialScale: 1,
      viewportFit: 'cover',
      themeColor: '#f2f1e7',
    };
    expect(persianViewport).toEqual(expected);
    expect(localeViewport).toEqual(expected);
  });

  it('fetches the seed and renders the shell around children', async () => {
    stubGuestBoundary();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ data: [makeEvent({ attendeeCount: 2 })] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );
    const tree = await AppShell({ children: <div>inside</div>, lang: 'sv' });
    expect(fetchMock).toHaveBeenCalled();
    expect(tree.type).toBe('body');
    expect(tree.props.children).toBeTruthy();
  });

  it('mounts the shared icon gradient sheet once in the shell both root layouts use', async () => {
    stubGuestBoundary();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    const tree = await AppShell({ children: <div>inside</div>, lang: 'sv' });
    const children = React.Children.toArray(tree.props.children);
    expect(
      children.filter((child) => React.isValidElement(child) && child.type === IconDefs)
    ).toHaveLength(1);
    // The card stylesheet is mounted once per document, not once per card.
    expect(
      children.filter(
        (child) => React.isValidElement(child) && child.type === ReadingMorphCardStyles
      )
    ).toHaveLength(1);
    // The native bridge mounts once per document; it is inert in a browser.
    expect(
      children.filter((child) => React.isValidElement(child) && child.type === NativeAppBridge)
    ).toHaveLength(1);

    // Both root layouts render this shell, so both documents carry the sheet.
    const usesShell = (layoutTree: React.ReactElement<{ children?: React.ReactNode }>) =>
      React.Children.toArray(layoutTree.props.children).some(
        (child) => React.isValidElement(child) && child.type === AppShell
      );
    expect(usesShell(PersianRootLayout({ children: <div>page</div> }))).toBe(true);
    expect(
      usesShell(
        await LocaleRootLayout({
          children: <div>page</div>,
          params: Promise.resolve({ locale: 'en' }),
        })
      )
    ).toBe(true);
  });

  it('renders the telemetry mount', () => {
    const telemetry = render(<Telemetry />);
    expect(telemetry.container).toBeEmptyDOMElement();
  });

  it('exports one error boundary per root layout', () => {
    expect(LocaleError).toBeTruthy();
    expect(PersianError).toBeTruthy();
  });
});

describe('not-found screens', () => {
  it.each(['fa', 'en', 'sv'] as const)('renders localized 404 copy in %s', (lang) => {
    const stamp = {
      fa: 'تیل‌ساماناس · صفحه پیدا نشد',
      sv: 'Tillsamanas · Sidan hittades inte',
      en: 'Tillsamanas · Page not found',
    }[lang];
    const view = render(<NotFoundScreen lang={lang} />);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByText(stamp)).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(2);
    view.unmount();
  });

  it('renders both 404 documents the middleware serves', async () => {
    const fa = render(<PersianNotFound />);
    expect(screen.getByText('این صفحه در تقویم ما نیست')).toBeInTheDocument();
    fa.unmount();

    const en = await LocalizedNotFound({ params: Promise.resolve({ locale: 'en' }) });
    const english = render(en);
    expect(screen.getByText('This page is not on our calendar')).toBeInTheDocument();
    english.unmount();

    // An unsupported prefix is not a locale; it gets the default language.
    const invalid = await LocalizedNotFound({ params: Promise.resolve({ locale: 'de' }) });
    const fallback = render(invalid);
    expect(screen.getByText('این صفحه در تقویم ما نیست')).toBeInTheDocument();
    fallback.unmount();
  });
});

describe('localized page wrappers', () => {
  it.each([
    ['login', LoginPage],
    ['register', RegisterPage],
    ['forgot', ForgotPage],
    ['reset', ResetPage],
    ['verify', VerifyPage],
    ['email-change', EmailChangePage],
  ])('renders the %s auth route', async (_name, Page) => {
    stubGuestBoundary();
    const view = await renderWithApp(<Page />, { pathname: '/auth/login' });
    expect((await screen.findAllByRole('heading')).length).toBeGreaterThan(0);
    view.unmount();
  });

  it.each([
    ['about', AboutPage],
    ['account-deletion', AccountDeletionPage],
    ['chat', ChatPage],
    ['contact', ContactPage],
    ['events', EventsPage],
    ['guidelines', GuidelinesPage],
    ['invites', InvitesPage],
    ['nearby', NearbyPage],
    ['privacy', PrivacyPage],
    ['profile', ProfilePage],
  ])('renders the %s app route', async (name, Page) => {
    stubMemberBoundary({ nearbyUsers: [member] });
    const view = await renderWithApp(<Page />, { pathname: `/fa/${name}` });
    expect((await screen.findAllByRole('heading')).length).toBeGreaterThan(0);
    view.unmount();
  });

  it('renders the Persian home route', async () => {
    stubGuestBoundary();
    const page = await HomePage();
    const view = await renderWithApp(page, { pathname: '/' });
    expect(view.container.firstChild).not.toBeNull();
    const graph = view.container.querySelector('script[type="application/ld+json"]');
    expect(graph?.textContent).toContain('"@type":"Organization"');
    expect(graph?.textContent).toContain('"@type":"WebSite"');
  });

  it('maps every route to a real screen', () => {
    const routes = [
      'events',
      'nearby',
      'invites',
      'chat',
      'profile',
      'privacy',
      'account-deletion',
      'guidelines',
      'about',
      'contact',
    ] as const;
    for (const route of routes) {
      expect(screenFor(route, 'en')).toBeTruthy();
    }
  });
});

describe('app page views and demo/legal content', () => {
  it('renders the events page for guests and members', async () => {
    stubGuestBoundary({ events: [makeEvent()] });
    const guest = await renderWithApp(<EventsPageView />, { pathname: '/en/events' });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Iranian events in Sweden' })
    ).toBeInTheDocument();
    // Signing up lives in the navbar; only members get the host button here.
    expect(screen.queryByRole('button', { name: 'Create Account' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Host a new event/ })).not.toBeInTheDocument();
    guest.unmount();

    stubMemberBoundary({ events: [makeEvent()] });
    vi.spyOn(api, 'getEvents').mockResolvedValue([makeEvent()]);
    const signedIn = await renderWithApp(<EventsPageView />, { pathname: '/en/events' });
    fireEvent.click(await screen.findByRole('button', { name: /Host a new event/ }));
    expect((await screen.findAllByText('Host Event')).length).toBeGreaterThan(0);
    signedIn.unmount();

    stubGuestBoundary({ events: [makeEvent()] });
    const swedish = await renderWithApp(<EventsPageView />, { pathname: '/sv/events' });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Iranska evenemang i Sverige' })
    ).toBeInTheDocument();
    swedish.unmount();

    // The signed-in Swedish page must not fall back to the English host CTA.
    stubMemberBoundary({ events: [makeEvent()] });
    vi.spyOn(api, 'getEvents').mockResolvedValue([makeEvent()]);
    const svSignedIn = await renderWithApp(<EventsPageView />, { pathname: '/sv/events' });
    expect(
      await screen.findByRole('button', { name: 'Skapa ett nytt evenemang' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Host a new event' })).not.toBeInTheDocument();
    svSignedIn.unmount();
  });

  it('embeds the public event list as JSON-LD on the events page', async () => {
    stubGuestBoundary({ events: [makeEvent({ id: 'evt-1', title: 'Nowruz Fika' })] });
    const view = await renderWithApp(<EventsPageView />, { pathname: '/en/events' });
    await waitFor(() => {
      expect(view.container.querySelector('script[type="application/ld+json"]')).not.toBeNull();
      expect(view.container.querySelector('article#event-evt-1')).not.toBeNull();
    });
    const script = view.container.querySelector('script[type="application/ld+json"]');
    expect(script?.textContent).toContain('"@type":"ItemList"');
    expect(script?.textContent).toContain('/en/events/evt-1');
    expect(script?.textContent).not.toContain('#event-evt-1');
    view.unmount();
  });

  it('renders the nearby page for a member', async () => {
    stubMemberBoundary({ nearbyUsers: [member] });
    const view = await renderWithApp(<NearbyPageView />, { pathname: '/en/nearby' });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Iranians near you' })
    ).toBeInTheDocument();
    expect(await screen.findByTestId('nearby-card')).toHaveTextContent(member.name);
    expect(api.getMemberPreviews).not.toHaveBeenCalled();
    view.unmount();

    const sv = await renderWithApp(<NearbyPageView />, { pathname: '/sv/nearby' });
    expect(await screen.findByText(/Hitta iranier i Sverige inom 50 km/)).toBeInTheDocument();
    sv.unmount();
  });

  it('shows a guest reduced member cards whose every control asks for an account', async () => {
    const sara = { name: 'Sara', avatarUrl: '/s.png', city: 'Uppsala', interests: ['Poetry'] };
    for (const control of ['Sara', 'Get to know — Sara']) {
      stubGuestBoundary({ memberPreviews: [sara] });
      const view = await renderWithApp(<NearbyPageView />, { pathname: '/en/nearby' });
      const card = await screen.findByTestId('nearby-card');
      expect(card).toHaveTextContent('Uppsala');
      expect(api.getNearbyUsers).not.toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      fireEvent.click(within(card).getByRole('button', { name: control }));
      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      view.unmount();
      vi.restoreAllMocks();
    }
  });

  it('tells a guest when the member cards are missing or failed, and retries', async () => {
    stubGuestBoundary();
    const empty = await renderWithApp(<NearbyPageView />, { pathname: '/en/nearby' });
    expect(await screen.findByText('There are no members to show yet.')).toBeInTheDocument();
    empty.unmount();

    stubGuestBoundary({ memberPreviews: null });
    await renderWithApp(<NearbyPageView />, { pathname: '/en/nearby' });
    expect(await screen.findByText(/^Could not load people nearby/)).toBeInTheDocument();
    vi.mocked(api.getMemberPreviews).mockResolvedValue([
      { name: 'Sara', avatarUrl: '', city: 'Lund', interests: [] },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('nearby-card')).toHaveTextContent('Sara');
  });

  it('links the footer to the community guidelines in every language', () => {
    const en = render(<Footer lang="en" />);
    expect(screen.getByRole('link', { name: 'Community guidelines' })).toHaveAttribute(
      'href',
      '/en/guidelines'
    );
    en.unmount();

    render(<Footer lang="fa" />);
    expect(screen.getByRole('link', { name: 'قواعد جامعه' })).toHaveAttribute(
      'href',
      '/guidelines'
    );
  });

  it('links footer language switchers to the localized equivalent of the current page', () => {
    const g = globalThis as typeof globalThis & { __nextPathname?: string };
    const prev = g.__nextPathname;
    try {
      g.__nextPathname = '/guides/fika-planning';
      const subpage = render(<Footer lang="fa" />);
      expect(screen.getByRole('link', { name: 'Svenska' })).toHaveAttribute(
        'href',
        '/sv/guides/fika-planning'
      );
      expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute(
        'href',
        '/en/guides/fika-planning'
      );
      subpage.unmount();

      g.__nextPathname = '';
      const fallback = render(<Footer lang="en" />);
      expect(screen.getByRole('link', { name: 'فارسی' })).toHaveAttribute('href', '/');
      expect(screen.getByRole('link', { name: 'Svenska' })).toHaveAttribute('href', '/sv');
      fallback.unmount();
    } finally {
      g.__nextPathname = prev;
    }
  });

  it('links the localized Atom feeds from the footer', () => {
    const cases = [
      ['fa', 'فید Atom ایونت‌ها', 'application/atom+xml', '/feed.xml'],
      ['sv', 'Atom-flöde för evenemang', 'application/atom+xml', '/sv/feed.xml'],
      ['en', 'Events Atom feed', 'application/atom+xml', '/en/feed.xml'],
    ] as const;
    for (const [lang, label, type, href] of cases) {
      const view = render(<Footer lang={lang} />);
      const link = screen.getByRole('link', { name: label });
      expect(link).toHaveAttribute('href', href);
      expect(link).toHaveAttribute('type', type);
      view.unmount();
    }
  });

  it('renders the brand mark without a tile behind it', () => {
    const { container } = render(<BrandMark />);
    expect(container.firstElementChild).toHaveClass('w-8', 'h-8');
    expect(container.innerHTML).not.toMatch(/\bbg-|#152420/);
  });

  it('labels demo content only when a demo row is present', () => {
    const real = render(<DemoDataBanner lang="en" events={[makeEvent()]} />);
    expect(real.container).toBeEmptyDOMElement();
    real.unmount();

    render(
      <>
        <DemoBadge lang="sv" />
        <DemoDataBanner lang="sv" events={[makeEvent({ isDemo: true })]} />
      </>
    );
    expect(screen.getByRole('note')).toBeInTheDocument();
    expect(screen.getByText('Demo')).toBeInTheDocument();
  });

  it.each(['fa', 'en', 'sv'] as const)('renders legal pages in %s', (lang) => {
    const guidelines = render(<CommunityGuidelines lang={lang} />);
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(1);
    guidelines.unmount();
    const deletion = render(<AccountDeletion lang={lang} />);
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(1);
    deletion.unmount();
    render(<PrivacyPolicy lang={lang} />);
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(1);
  });
});
