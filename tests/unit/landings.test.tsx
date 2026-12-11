import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HomeClient } from '@/components/app/HomeClient';
import { LandingClient } from '@/components/app/LandingClient';
import { makeEvent, renderWithApp, routerMock } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

const featured = [
  makeEvent({ id: 'e1', title: 'Featured one' }),
  makeEvent({ id: 'e2', title: 'Featured two' }),
  makeEvent({ id: 'e3', title: 'Featured three' }),
  makeEvent({ id: 'e4', title: 'Hidden fourth' }),
];

describe('HomeClient', () => {
  it('renders the guest hero, three featured events and the members-only empty state', async () => {
    stubGuestBoundary({ events: featured });
    await renderWithApp(<HomeClient />, { pathname: '/' });

    expect(await screen.findByText('Featured one')).toBeInTheDocument();
    expect(screen.getByText('Featured two')).toBeInTheDocument();
    expect(screen.getByText('Featured three')).toBeInTheDocument();
    expect(screen.queryByText('Hidden fourth')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /مشاهده تمام رویدادها/ })).toHaveAttribute(
      'href',
      '/events'
    );
    expect(
      screen.getByText(/پروفایل اعضا فقط برای اعضای واردشده نمایش داده می‌شود/)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ساخت حساب/ })).toHaveAttribute(
      'href',
      '/auth/register'
    );
  });

  it('renders the empty calendar state and opens event details from a card', async () => {
    stubGuestBoundary({ events: [] });
    await renderWithApp(<HomeClient />, { pathname: '/' });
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
    await renderWithApp(<HomeClient />, { pathname: '/sv' });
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
    await renderWithApp(<HomeClient />, { pathname: '/en' });
    expect(
      screen.getByText(/No events published yet. Host the first gathering./)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to events' })).toHaveAttribute(
      'href',
      '/en/events'
    );
  });

  it('sends a signed-in visitor to the localized events screen', async () => {
    stubMemberBoundary({ events: featured });
    routerMock.replace.mockClear();
    await renderWithApp(<HomeClient />, { pathname: '/sv' });
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/sv/events'));
    expect(screen.queryByText('Featured one')).not.toBeInTheDocument();
  });
});

describe('LandingClient', () => {
  it('renders prefixed event content and the members-only invitation', async () => {
    stubGuestBoundary({ events: featured });
    await renderWithApp(<LandingClient lang="en" />, { pathname: '/en' });

    expect(screen.getByRole('heading', { name: 'Featured gatherings in Sweden' })).toBeInTheDocument();
    expect(await screen.findByText('Featured one')).toBeInTheDocument();
    expect(screen.queryByText('Hidden fourth')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View all events' })).toHaveAttribute(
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
    await renderWithApp(<LandingClient lang="sv" />, { pathname: '/sv' });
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
    await renderWithApp(<LandingClient lang="en" />, { pathname: '/en' });
    await waitFor(() => expect(routerMock.replace).toHaveBeenCalledWith('/en/events'));
  });
});
