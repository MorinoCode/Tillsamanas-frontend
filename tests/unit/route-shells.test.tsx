import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import HomePage from '@/app/(fa)/page';
import PersianRootLayout from '@/app/(fa)/layout';
import LocaleRootLayout from '@/app/[locale]/layout';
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
import ChatPage from '@/app/(fa)/chat/page';
import EventsPage from '@/app/(fa)/events/page';
import GuidelinesPage from '@/app/(fa)/guidelines/page';
import InvitesPage from '@/app/(fa)/invites/page';
import NearbyPage from '@/app/(fa)/nearby/page';
import PrivacyPage from '@/app/(fa)/privacy/page';
import ProfilePage from '@/app/(fa)/profile/page';
import { AppShell, fontPreloads } from '@/components/AppShell';
import { NotFoundScreen } from '@/components/NotFoundScreen';
import { Telemetry } from '@/components/Telemetry';
import { DemoBadge, DemoDataBanner } from '@/components/app/DemoData';
import { BrandMark } from '@/components/ui/BrandMark';
import { Footer } from '@/components/Footer';
import { screenFor } from '@/components/app/screens';
import { EventsPageView } from '@/components/app/pages/EventsPageView';
import { NearbyPageView } from '@/components/app/pages/NearbyPageView';
import { CommunityGuidelines } from '@/components/legal/CommunityGuidelines';
import { PrivacyPolicy } from '@/components/legal/PrivacyPolicy';
import { api } from '@/lib/api';
import { makeEvent, member, renderWithApp } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

describe('static metadata routes', () => {
  it('builds robots rules and the sitemap from the site config', () => {
    const bots = robots();
    expect(bots.sitemap).toContain('/sitemap.xml');
    const rule = (bots.rules as Array<{ disallow?: string[] }>)[0];
    expect(rule.disallow).toContain('/auth/');
    expect(rule.disallow).toContain('/en/profile');

    const entries = sitemap();
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[0]).toEqual(
      expect.objectContaining({ url: expect.stringContaining('tillsamanas.test') })
    );
    expect(entries.some((entry) => entry.changeFrequency === 'daily')).toBe(true);
  });
});

describe('root layouts and shell', () => {
  it('renders the Persian root layout', () => {
    const tree = PersianRootLayout({ children: <div>page</div> });
    expect(tree.props.lang).toBe('fa');
    expect(tree.props.dir).toBe('rtl');
    render(fontPreloads());
    expect(document.querySelectorAll('link[rel="preload"]')).toHaveLength(2);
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
    ['chat', ChatPage],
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
  });

  it('maps every route to a real screen', () => {
    const routes = ['events', 'nearby', 'invites', 'chat', 'profile', 'privacy', 'guidelines'] as const;
    for (const route of routes) {
      expect(screenFor(route, 'en')).toBeTruthy();
    }
  });
});

describe('app page views and demo/legal content', () => {
  it('renders the events page for guests and members', async () => {
    stubGuestBoundary({ events: [makeEvent()] });
    const guest = await renderWithApp(<EventsPageView />, { pathname: '/en/events' });
    expect(await screen.findByText(/Browsing public events/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Create Account' })[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    guest.unmount();

    stubMemberBoundary({ events: [makeEvent()] });
    vi.spyOn(api, 'getEvents').mockResolvedValue([makeEvent()]);
    const signedIn = await renderWithApp(<EventsPageView />, { pathname: '/en/events' });
    fireEvent.click(await screen.findByRole('button', { name: /Host a new event/ }));
    expect((await screen.findAllByText('Host Event')).length).toBeGreaterThan(0);
    signedIn.unmount();

    stubGuestBoundary({ events: [makeEvent()] });
    const swedish = await renderWithApp(<EventsPageView />, { pathname: '/sv/events' });
    expect(await screen.findByText(/Du ser det publika evenemangslistan/)).toBeInTheDocument();
    expect(
      screen.getByText(/Logga in eller skapa ett konto för att anmäla dig/)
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

  it('renders the nearby page for a member', async () => {
    stubMemberBoundary({ nearbyUsers: [member] });
    const view = await renderWithApp(<NearbyPageView />, { pathname: '/en/nearby' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Nearby' })).toBeInTheDocument();
    view.unmount();

    const sv = await renderWithApp(<NearbyPageView />, { pathname: '/sv/nearby' });
    expect(await screen.findByText('Närhetsradar 50 km')).toBeInTheDocument();
    expect(
      screen.getByText(/Hitta iranska medlemmar nära dig/)
    ).toBeInTheDocument();
    expect(screen.queryByText('50 km proximity radar')).not.toBeInTheDocument();
    sv.unmount();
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

  it('renders the inverted brand mark', () => {
    render(<BrandMark inverted />);
    expect(document.querySelector('.bg-saffron')).toBeInTheDocument();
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
    render(<PrivacyPolicy lang={lang} />);
    expect(screen.getAllByRole('heading').length).toBeGreaterThan(1);
  });
});
