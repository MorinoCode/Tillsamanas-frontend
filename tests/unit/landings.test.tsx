import React from 'react';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HomeClient } from '@/components/app/HomeClient';
import { LandingClient } from '@/components/app/LandingClient';
import { makeEvent, makeHomeCard, makeHomeMember, renderWithApp, routerMock } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

const cards = [makeHomeCard()];
// The carousel shows admin cards only, never the event feed.
const events = [makeEvent({ title: 'Feed event' })];

describe('HomeClient', () => {
  it('renders the guest hero, the home cards and the members-only empty state', async () => {
    stubGuestBoundary({ events });
    await renderWithApp(<HomeClient cards={cards} members={[]} />, { pathname: '/' });

    expect(await screen.findByRole('link', { name: 'Card fa' })).toHaveAttribute('href', '/events');
    expect(screen.queryByText('Feed event')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /مشاهده تمام رویدادها/ })).toHaveAttribute(
      'href',
      '/events'
    );
    expect(
      screen.getByText(/پروفایل اعضا فقط برای اعضای واردشده نمایش داده می‌شود/)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ساخت حساب' })).toHaveAttribute(
      'href',
      '/auth/register'
    );
  });

  it('renders the empty calendar state and opens event details from a card', async () => {
    stubGuestBoundary({ events: [] });
    await renderWithApp(<HomeClient cards={[]} members={[]} />, { pathname: '/' });
    expect(
      screen.getByText(/هنوز رویدادی منتشر نشده. اولین دورهمی را تو بساز./)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /دیدن صفحه رویدادها/ })).toHaveAttribute(
      'href',
      '/events'
    );

    fireEvent.click(screen.getByRole('link', { name: /دیدن صفحه رویدادها/ }));
    expect(screen.getByRole('link', { name: /دیدن صفحه رویدادها/ })).toHaveAttribute(
      'href',
      '/events'
    );
  });

  it('renders the Swedish empty calendar copy', async () => {
    stubGuestBoundary({ events: [] });
    await renderWithApp(<HomeClient cards={[]} members={[]} />, { pathname: '/sv' });
    expect(
      screen.getByText(/Inga evenemang publicerade än. Skapa den första träffen./)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Till evenemangen' })).toHaveAttribute(
      'href',
      '/sv/events'
    );
  });

  it('renders the English empty calendar copy', async () => {
    stubGuestBoundary({ events: [] });
    await renderWithApp(<HomeClient cards={[]} members={[]} />, { pathname: '/en' });
    expect(
      screen.getByText(/No events published yet. Host the first gathering./)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to events' })).toHaveAttribute(
      'href',
      '/en/events'
    );
  });

  it('shows the Tillsamanas DJ photo in the about section', async () => {
    stubGuestBoundary({ events: [] });
    await renderWithApp(<HomeClient cards={cards} members={[]} />, { pathname: '/' });
    const photo = screen.getByAltText('دی‌جی در دورهمی تیل‌ساماناس');
    expect(photo.getAttribute('src')).toContain('dj-tillsamanas.jpg');
    expect(photo.closest('section')).toHaveAttribute('id', 'about');
    expect(photo.closest('section')?.querySelectorAll('svg, .stamp')).toHaveLength(0);
  });

  it('sends a signed-in visitor to the localized events screen', async () => {
    stubMemberBoundary({ events });
    routerMock.replace.mockClear();
    await renderWithApp(<HomeClient cards={cards} members={[]} />, { pathname: '/sv' });
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/sv/events'));
    expect(screen.queryByText('Card sv')).not.toBeInTheDocument();
  });
});

describe('home member cards', () => {
  it('replace the empty state and lead a guest to registration, in every language', async () => {
    stubGuestBoundary({ events: [] });
    const members = [makeHomeMember()];
    const bare = makeHomeMember({ id: 'p2', age: null });
    bare.content.sv = bare.content.en = { name: 'Kim', city: 'Malmö', bio: '', interests: [] };
    const home = await renderWithApp(<HomeClient cards={[]} members={members} />, { pathname: '/' });
    expect(screen.getByRole('group', { name: 'Member fa' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Member fa/ })).toHaveAttribute('href', '/auth/register');
    expect(screen.queryByText(/پروفایل اعضا فقط/)).not.toBeInTheDocument();
    // The carousel track runs left to right; Persian text inside it must not.
    expect(screen.getByRole('link', { name: /Member fa/ }).closest('[dir]')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('link', { name: 'مشاهده اعضای نزدیک' })).toHaveAttribute('href', '/nearby');
    // A guest cannot act on a card, so it offers no invite or plan button.
    expect(screen.queryByRole('button', { name: /Invite to Event|Suggest Plan/ })).toBeNull();
    home.unmount();

    for (const lang of ['sv', 'en'] as const) {
      const landing = await renderWithApp(
        <LandingClient lang={lang} cards={[]} members={[...members, bare]} />,
        { pathname: `/${lang}` }
      );
      expect(screen.getByRole('link', { name: new RegExp(`Member ${lang}`) })).toHaveAttribute(
        'href',
        `/${lang}/auth/register`
      );
      expect(screen.getByRole('link', { name: 'Kim' })).toBeInTheDocument();
      landing.unmount();
    }
  });
});

describe('LandingClient', () => {
  it('renders prefixed event content and the members-only invitation', async () => {
    stubGuestBoundary({ events });
    await renderWithApp(<LandingClient lang="en" cards={cards} members={[]} />, { pathname: '/en' });

    expect(screen.getByRole('heading', { name: 'Featured gatherings in Sweden' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Card en' })).toHaveAttribute('href', '/en/events');
    expect(screen.queryByText('Feed event')).not.toBeInTheDocument();
    const eventsSection = screen
      .getByRole('heading', { name: 'Featured gatherings in Sweden' })
      .closest('section') as HTMLElement;
    expect(within(eventsSection).getByRole('link', { name: 'View all events' })).toHaveAttribute(
      'href',
      '/en/events'
    );
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      '/en/auth/register'
    );
  });

  it('renders the Swedish copy when there are no events', async () => {
    stubGuestBoundary({ events: [] });
    await renderWithApp(<LandingClient lang="sv" cards={[]} members={[]} />, { pathname: '/sv' });
    expect(
      screen.getByRole('heading', { name: 'Populära sammankomster i Sverige' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Medlemsprofiler visas bara för inloggade medlemmar/)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skapa konto' })).toHaveAttribute(
      'href',
      '/sv/auth/register'
    );
  });

  it('redirects an authenticated visitor to events', async () => {
    stubMemberBoundary();
    routerMock.replace.mockClear();
    await renderWithApp(<LandingClient lang="en" cards={cards} members={[]} />, { pathname: '/en' });
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/en/events'));
  });
});
