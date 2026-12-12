import React from 'react';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventsTab } from '@/components/app/EventsTab';
import { api } from '@/lib/api';
import { invokeReactHandler, makeEvent, renderWithApp } from './support/harness';
import { stubGuestBoundary } from './support/boundaries';

async function renderTab(
  events = [makeEvent()],
  overrides: Partial<React.ComponentProps<typeof EventsTab>> = {}
) {
  stubGuestBoundary({ events });
  const onToggleRsvp = vi.fn();
  const onOpenDetails = vi.fn();
  const onOpenCreate = vi.fn();
  await renderWithApp(
    <EventsTab
      events={events}
      onToggleRsvp={onToggleRsvp}
      onOpenDetails={onOpenDetails}
      onOpenCreate={onOpenCreate}
      lang="en"
      {...overrides}
    />,
    { initialEvents: events }
  );
  return {
    onToggleRsvp,
    onOpenDetails,
    onOpenCreate,
    getEventsPage: vi.mocked(api.getEventsPage),
  };
}

describe('EventsTab', () => {
  it('shows online and offline empty states', async () => {
    api.isOnline = true;
    await renderTab([]);
    expect(
      await screen.findByText('No events match this search.', undefined, { timeout: 2000 })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(screen.getByText('The archive is empty yet.')).toBeInTheDocument();

    api.isOnline = false;
  });

  it('offers a working retry when the offline feed has no rows', async () => {
    api.isOnline = false;
    const { getEventsPage: page } = await renderTab([]);
    expect(screen.getByText(/Events cannot be loaded/)).toBeInTheDocument();

    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'recovered', title: 'Recovered event' })],
      nextCursor: null,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Recovered event')).toBeInTheDocument();
    expect(page).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: 'upcoming', limit: 50 })
    );

    api.isOnline = true;
  });

  it('keeps the offline retry usable when the retry itself fails', async () => {
    api.isOnline = false;
    const { getEventsPage: page } = await renderTab([]);
    page.mockResolvedValueOnce(null);

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
    );
    expect(screen.getByText(/Events cannot be loaded/)).toBeInTheDocument();

    api.isOnline = true;
  });

  it.each([
    ['fa', 'به‌روزرسانی رویدادها ناموفق بود.'],
    ['sv', 'Det gick inte att uppdatera evenemangen.'],
    ['en', 'Could not refresh events.'],
  ] as const)('keeps stale rows and says the refresh failed in %s', async (lang, alertText) => {
    api.isOnline = true;
    const event = makeEvent({ title: 'Still visible' });
    const { getEventsPage: page } = await renderTab([event], { lang });
    page.mockResolvedValue(null);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'offline-search' },
    });

    expect(await screen.findByText(new RegExp(alertText), undefined, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.getByText('Still visible')).toBeInTheDocument();
  });

  it('does not call an empty failed feed a successful no-match search', async () => {
    api.isOnline = true;
    const { getEventsPage: page } = await renderTab([]);
    page.mockResolvedValue(null);

    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'offline-search' },
    });

    expect(await screen.findByText(/Events cannot be loaded/, undefined, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.getByText(/Events cannot be loaded/).closest('[role="alert"]')).not.toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByText('No events match this search.')).not.toBeInTheDocument();
  });

  it('ignores a filter response whose effect was cancelled', async () => {
    api.isOnline = true;
    const { getEventsPage: page } = await renderTab([makeEvent({ title: 'Current' })]);
    let resolveFirst: ((value: { data: ReturnType<typeof makeEvent>[]; nextCursor: null }) => void) | undefined;
    page.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve;
      }) as ReturnType<typeof api.getEventsPage>
    );

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'first' } });
    await waitFor(() => expect(page).toHaveBeenCalledTimes(1), { timeout: 1500 });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'second' } });
    resolveFirst?.({ data: [makeEvent({ id: 'stale', title: 'Stale response' })], nextCursor: null });

    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByText('Stale response')).not.toBeInTheDocument();
    expect(page).toHaveBeenCalledTimes(2);
  });

  it('queries by search, city, category and archive scope', async () => {
    const { getEventsPage: page } = await renderTab([makeEvent({ title: 'Initial event' })]);
    page.mockResolvedValue({
      data: [makeEvent({ id: 'e2', title: 'Filtered result' })],
      nextCursor: null,
    });

    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: 'poetry' },
    });
    await waitFor(() =>
      expect(page).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'poetry', scope: 'upcoming', limit: 50 })
      )
    );
    expect(await screen.findByText('Filtered result')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/city/i), { target: { value: 'Göteborg' } });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ city: 'Göteborg', q: 'poetry' })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: 'Party & Music' }));
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: 'PARTY', city: 'Göteborg' })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ scope: 'past', category: 'PARTY' })
      )
    );

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/city/i), { target: { value: 'all' } });
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ scope: 'past', q: undefined })
      )
    );
  });

  it('loads the next page and keeps the current results on failure', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const second = makeEvent({ id: 'e2', title: 'Second page' });
    const { getEventsPage: page } = await renderTab([first]);
    page
      .mockResolvedValueOnce({ data: [second], nextCursor: 'cursor-2' })
      .mockResolvedValueOnce({ data: [makeEvent({ id: 'e3', title: 'Third page' })], nextCursor: null });

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'fika' } });
    await waitFor(() => expect(page).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Third page')).toBeInTheDocument();
    expect(page).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: 'cursor-2', limit: 50 })
    );

    page.mockResolvedValueOnce(null);
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'new' } });
    await waitFor(() => expect(page).toHaveBeenCalledTimes(3));
    expect(screen.getByText('Second page')).toBeInTheDocument();
  });

  it.each(['fa', 'sv'] as const)('renders and applies localized filters in %s', async (lang) => {
    stubGuestBoundary({ events: [] });
    const page = vi.mocked(api.getEventsPage);
    await renderWithApp(
      <EventsTab
        events={[]}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
        onOpenCreate={vi.fn()}
        lang={lang}
      />,
      { pathname: `/${lang}/events`, initialEvents: [] }
    );
    const search = screen.getByPlaceholderText(
      lang === 'fa' ? 'جستجوی ایونت یا مکان...' : 'Sök evenemang eller plats...'
    );
    fireEvent.change(search, { target: { value: 'poetry' } });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'poetry' }))
    );
    fireEvent.click(screen.getByRole('button', { name: lang === 'fa' ? 'آرشیو' : 'Arkiv' }));
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ scope: 'past', q: 'poetry' })
      )
    );
  });

  it('ignores another load-more request while one is in flight', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const { getEventsPage: page } = await renderTab([first]);
    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'e2', title: 'Second page' })],
      nextCursor: 'cursor-2',
    });

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'fika' } });
    await waitFor(() => expect(page).toHaveBeenCalledTimes(1));
    const more = await screen.findByRole('button', { name: 'Load more' });

    let release!: (value: unknown) => void;
    page.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }) as never
    );
    fireEvent.click(more);
    await waitFor(() => expect(more).toBeDisabled());

    // React's disabled attribute blocks user clicks; call the same handler to
    // prove a queued second click is ignored rather than starting page three.
    invokeReactHandler(more, 'onClick');
    expect(page).toHaveBeenCalledTimes(2);

    release({ data: [], nextCursor: null });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull());
  });

  it('keeps the current page when loading more fails', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const { getEventsPage: page } = await renderTab([first]);
    page
      .mockResolvedValueOnce({ data: [makeEvent({ id: 'e2', title: 'Second page' })], nextCursor: 'cursor-2' })
      .mockResolvedValueOnce(null);

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'fika' } });
    await waitFor(() => expect(page).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(page).toHaveBeenCalledTimes(2));
    expect(screen.getByText('Second page')).toBeInTheDocument();
    expect(screen.queryByText('Third page')).not.toBeInTheDocument();
  });

  it('forwards active city and category filters when loading more', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const { getEventsPage: page } = await renderTab([first]);

    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'city-page', title: 'City page' })],
      nextCursor: 'city-cursor',
    });
    fireEvent.change(screen.getByLabelText(/city/i), { target: { value: 'Göteborg' } });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(expect.objectContaining({ city: 'Göteborg' }))
    );

    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'party-page', title: 'Party page' })],
      nextCursor: 'party-cursor',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Party & Music' }));
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ city: 'Göteborg', category: 'PARTY' })
      )
    );

    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'more', title: 'More filtered' })],
      nextCursor: null,
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({
          q: undefined,
          city: 'Göteborg',
          category: 'PARTY',
          cursor: 'party-cursor',
        })
      )
    );
    expect(await screen.findByText('More filtered')).toBeInTheDocument();
  });

  it('forwards card and mobile-create interactions', async () => {
    const { onToggleRsvp, onOpenDetails, onOpenCreate } = await renderTab([
      makeEvent({ title: 'Open me' }),
    ]);
    fireEvent.click(screen.getByRole('button', { name: /join — open me/i }));
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');
    fireEvent.click(screen.getByRole('article'));
    expect(onOpenDetails).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /host event/i }));
    expect(onOpenCreate).toHaveBeenCalled();
  });

  it('refetches a filtered result after RSVP when it is outside the shared feed', async () => {
    const shared = makeEvent({ id: 'e1', title: 'Shared event' });
    const filtered = makeEvent({ id: 'e9', title: 'Filtered only', attendeeCount: 2 });
    const { getEventsPage: page } = await renderTab([shared]);
    page.mockResolvedValue({ data: [filtered], nextCursor: null });

    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: 'filtered' },
    });
    expect(await screen.findByText('Filtered only')).toBeInTheDocument();

    page.mockClear();
    page.mockResolvedValue({
      data: [{ ...filtered, attendeeCount: 5, isGoing: true }],
      nextCursor: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /join — filtered only/i }));
    await waitFor(() => expect(page).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('5 attending')).toBeInTheDocument();

    page.mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: /going.*filtered only/i }));
    await waitFor(() => expect(page).toHaveBeenCalledTimes(2));
    expect(screen.getByText('5 attending')).toBeInTheDocument();
  });

  it('mirrors the shared RSVP state over stale filtered rows', async () => {
    const shared = makeEvent({
      id: 'e1',
      title: 'Shared event',
      isGoing: false,
      attendeeCount: 2,
    });
    const second = makeEvent({
      id: 'e2',
      title: 'Second shared',
      isGoing: false,
      attendeeCount: 2,
    });
    const { getEventsPage: page } = await renderTab([shared, second]);
    page.mockResolvedValueOnce({
      data: [
        { ...shared, title: 'Stale shared', isGoing: false, attendeeCount: 9 },
        { ...second, title: 'Second stale', isGoing: true, attendeeCount: 9 },
      ],
      nextCursor: null,
    });

    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: 'shared' },
    });
    expect(await screen.findByText('Stale shared')).toBeInTheDocument();
    expect(screen.getByText('Second stale')).toBeInTheDocument();
    expect(screen.getAllByText('2 attending')).toHaveLength(2);
  });

  it('loads a next page with an empty search and default filters', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const second = makeEvent({ id: 'e2', title: 'Second page' });
    stubGuestBoundary({ events: [first] });
    const page = vi.mocked(api.getEventsPage);
    await renderWithApp(
      <EventsTab
        events={[first]}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
        onOpenCreate={vi.fn()}
        lang="en"
      />,
      { initialEvents: [first] }
    );

    page.mockResolvedValueOnce({ data: [first], nextCursor: 'cursor-1' });
    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: 'seed' },
    });
    await screen.findByRole('button', { name: 'Load more' });

    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: '' },
    });
    page.mockResolvedValueOnce({ data: [first], nextCursor: 'cursor-1' });
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    await waitFor(() =>
      expect(page).toHaveBeenCalledWith(
        expect.objectContaining({ q: undefined, city: undefined, category: undefined })
      )
    );

    page.mockResolvedValueOnce({ data: [second], nextCursor: null });
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    await waitFor(() =>
      expect(page).toHaveBeenCalledWith({
        q: undefined,
        city: undefined,
        category: undefined,
        scope: 'past',
        limit: 50,
        cursor: 'cursor-1',
      })
    );
    expect(await screen.findByText('Second page')).toBeInTheDocument();
  });

  it.each([
    ['en', 'Load more', 'Loading…'],
    ['fa', 'رویدادهای بیشتر', 'در حال بارگذاری…'],
    ['sv', 'Visa fler', 'Laddar…'],
  ] as const)('shows the loading label while loading more in %s', async (lang, idle, busy) => {
    stubGuestBoundary({ events: [makeEvent()] });
    const page = vi.mocked(api.getEventsPage);
    await renderWithApp(
      <EventsTab
        events={[makeEvent()]}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
        onOpenCreate={vi.fn()}
        lang={lang}
      />,
      { pathname: `/${lang}/events`, initialEvents: [makeEvent()] }
    );

    page.mockResolvedValueOnce({ data: [makeEvent()], nextCursor: 'cursor-1' });
    fireEvent.change(
      screen.getByPlaceholderText(
        lang === 'fa'
          ? 'جستجوی ایونت یا مکان...'
          : lang === 'sv'
            ? 'Sök evenemang eller plats...'
            : /search/i
      ),
      { target: { value: 'seed' } }
    );
    await screen.findByRole('button', { name: idle });

    let resolvePage: ((value: null) => void) | undefined;
    page.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePage = resolve;
      }) as ReturnType<typeof api.getEventsPage>
    );
    fireEvent.click(await screen.findByRole('button', { name: idle }));
    expect(await screen.findByRole('button', { name: busy })).toBeDisabled();
    resolvePage?.(null);
    await waitFor(() => expect(screen.getByRole('button', { name: idle })).toBeEnabled());
  });

  it.each([
    ['fa', 'رویدادی با این مشخصات یافت نشد.', 'هنوز رویداد گذشته‌ای در آرشیو نیست.', 'فهرست رویدادها در دسترس نیست. دوباره تلاش کنید.'],
    ['sv', 'Inga evenemang matchade.', 'Arkivet är tomt ännu.', 'Evenemangen kan inte laddas just nu. Försök igen.'],
  ] as const)('renders every empty feed message in %s', async (lang, upcoming, past, offline) => {
    api.isOnline = true;
    const online = await renderTab([], { lang });
    expect(await screen.findByText(upcoming)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: lang === 'fa' ? 'آرشیو' : 'Arkiv' })
    );
    expect(screen.getByText(past)).toBeInTheDocument();
    cleanup();

    api.isOnline = false;
    await renderTab([], { lang });
    expect(await screen.findByText(offline)).toBeInTheDocument();
    api.isOnline = true;
  });
});
