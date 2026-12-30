import React from 'react';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsTab } from '@/components/app/EventsTab';
import { AppProvider } from '@/context/app/AppProvider';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { EVENT_CATEGORIES } from '@/lib/i18n';
import { invokeReactHandler, makeEvent, renderWithApp } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

async function renderTab(
  events = [makeEvent()],
  overrides: Partial<React.ComponentProps<typeof EventsTab>> = {}
) {
  stubGuestBoundary({ events });
  const onToggleRsvp = vi.fn();
  const onOpenDetails = vi.fn();
  await renderWithApp(
    <EventsTab
      events={events}
      onToggleRsvp={onToggleRsvp}
      onOpenDetails={onOpenDetails}
      lang="en"
      {...overrides}
    />,
    { initialEvents: events }
  );
  return {
    onToggleRsvp,
    onOpenDetails,
    getEventsPage: vi.mocked(api.getEventsPage),
  };
}

function SignOutProbe() {
  const { handleLogout } = useApp();
  return (
    <button type="button" onClick={() => void handleLogout()}>
      probe-sign-out
    </button>
  );
}

beforeEach(() => {
  window.history.replaceState({}, '', '/events');
});

describe('EventsTab', () => {
  it('eager-loads the first card cover and keeps later covers lazy', async () => {
    const events = [
      makeEvent({ id: 'e1', title: 'First fika' }),
      makeEvent({ id: 'e2', title: 'Second fika' }),
    ];
    stubGuestBoundary({ events });
    await renderWithApp(
      <EventsTab
        events={events}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
        lang="en"
      />,
      { initialEvents: events }
    );
    await waitFor(() => expect(document.querySelectorAll('.rmc-slide')).toHaveLength(2));
    const slides = document.querySelectorAll('.rmc-slide');
    expect(slides[0]).toHaveAttribute('loading', 'eager');
    expect(slides[0]).toHaveAttribute('fetchpriority', 'high');
    expect(slides[1]).toHaveAttribute('loading', 'lazy');
    expect(slides[1]).not.toHaveAttribute('fetchpriority');
  });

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
      expect.objectContaining({ scope: 'upcoming', limit: 24 })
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
        expect.objectContaining({ q: 'poetry', scope: 'upcoming', limit: 24 })
      )
    );
    expect(await screen.findByText('Filtered result')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/city/i), { target: { value: 'Göteborg' } });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ city: 'Göteborg', q: 'poetry' })
      )
    );

    fireEvent.change(screen.getByLabelText('Filter by category'), {
      target: { value: 'PARTY' },
    });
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
    fireEvent.change(screen.getByLabelText('Filter by category'), {
      target: { value: 'ALL' },
    });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ scope: 'past', q: undefined, category: undefined })
      )
    );
  });

  it('seeds city and category filters from the URL and writes controlled filters back', async () => {
    window.history.replaceState({}, '', '/en/events?city=Stockholm&category=FIKA&event=evt-1');
    const { getEventsPage: page } = await renderTab([]);
    const city = screen.getByLabelText(/city/i) as HTMLSelectElement;
    const category = screen.getByLabelText('Filter by category') as HTMLSelectElement;
    expect(city.value).toBe('Stockholm');
    expect(category.value).toBe('FIKA');
    page.mockResolvedValue({ data: [], nextCursor: null });
    await waitFor(() =>
      expect(page).toHaveBeenCalledWith(
        expect.objectContaining({ city: 'Stockholm', category: 'FIKA' })
      )
    );

    fireEvent.change(city, { target: { value: 'Malmö' } });
    expect(window.location.pathname).toBe('/en/events');
    expect(new URLSearchParams(window.location.search).get('city')).toBe('Malmö');
    expect(new URLSearchParams(window.location.search).get('category')).toBe('FIKA');
    expect(new URLSearchParams(window.location.search).get('event')).toBe('evt-1');

    fireEvent.change(category, { target: { value: 'ALL' } });
    fireEvent.change(city, { target: { value: 'all' } });
    expect(window.location.search).toBe('?event=evt-1');
  });

  it('does not rewrite history when the filters already match the URL', async () => {
    const { getEventsPage: page } = await renderTab([]);
    page.mockResolvedValue({ data: [], nextCursor: null });
    const replace = vi.spyOn(window.history, 'replaceState');
    const city = screen.getByLabelText(/city/i) as HTMLSelectElement;
    fireEvent.change(city, { target: { value: 'all' } });
    await waitFor(() => expect(page).toHaveBeenCalledWith(expect.objectContaining({ scope: 'upcoming' })));
    expect(window.location.pathname).toBe('/events');
    expect(window.location.search).toBe('');
    expect(replace).not.toHaveBeenCalled();
    replace.mockRestore();
  });

  it('resets filters when a same-route navigation removes the query string', async () => {
    window.history.replaceState({}, '', '/en/events?city=Stockholm&category=FIKA');
    const { getEventsPage: page } = await renderTab([]);
    const city = screen.getByLabelText(/city/i) as HTMLSelectElement;
    const category = screen.getByLabelText('Filter by category') as HTMLSelectElement;
    expect(city.value).toBe('Stockholm');
    expect(category.value).toBe('FIKA');
    page.mockResolvedValue({ data: [], nextCursor: null });

    window.history.replaceState({}, '', '/en/events');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'after-link' } });
    await waitFor(() => expect(city.value).toBe('all'));
    expect(category.value).toBe('ALL');
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ city: undefined, category: undefined, q: 'after-link' })
      )
    );
  });

  it('follows history navigation, ignores unsupported params and removes cleared filters', async () => {
    window.history.replaceState({}, '', '/events?city=Paris&category=NOPE');
    const { getEventsPage: page } = await renderTab([]);
    const city = screen.getByLabelText(/city/i) as HTMLSelectElement;
    const category = screen.getByLabelText('Filter by category') as HTMLSelectElement;
    expect(city.value).toBe('all');
    expect(category.value).toBe('ALL');
    page.mockResolvedValue({ data: [], nextCursor: null });

    window.history.replaceState({}, '', '/events?city=Uppsala&category=GAMES');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(city.value).toBe('Uppsala'));
    expect(category.value).toBe('GAMES');
    await waitFor(() =>
      expect(page).toHaveBeenCalledWith(
        expect.objectContaining({ city: 'Uppsala', category: 'GAMES' })
      )
    );

    fireEvent.change(city, { target: { value: 'all' } });
    expect(window.location.pathname).toBe('/events');
    expect(new URLSearchParams(window.location.search).get('category')).toBe('GAMES');
    expect(new URLSearchParams(window.location.search).has('city')).toBe(false);
  });

  it('lists every category in the dropdown with the exclusive one right after All', async () => {
    const { getEventsPage: page } = await renderTab([makeEvent({ title: 'Initial event' })]);
    page.mockResolvedValue({
      data: [makeEvent({ id: 'x1', title: 'Tillsamanas night', category: 'EXCLUSIVE' })],
      nextCursor: null,
    });

    const category = screen.getByLabelText('Filter by category') as HTMLSelectElement;
    expect(Array.from(category.options).map((option) => option.value)).toEqual([
      'ALL',
      ...EVENT_CATEGORIES,
    ]);
    expect(category.options[0].textContent).toBe('All');
    expect(category.options[1].textContent).toBe('Tillsamanas Exclusive');

    fireEvent.change(category, { target: { value: 'EXCLUSIVE' } });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: 'EXCLUSIVE', scope: 'upcoming', limit: 24 })
      )
    );
    expect(await screen.findByText('Tillsamanas night')).toBeInTheDocument();
    expect(category.value).toBe('EXCLUSIVE');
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
      expect.objectContaining({ cursor: 'cursor-2', limit: 24 })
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

    const allLabel = lang === 'fa' ? 'همه' : 'Alla';
    const exclusiveLabel = lang === 'fa' ? 'ویژهٔ تیل‌ساماناس' : 'Tillsamanas exclusive';
    const category = screen.getByLabelText(
      lang === 'fa' ? 'فیلتر بر اساس دسته‌بندی' : 'Filtrera efter kategori'
    ) as HTMLSelectElement;
    expect(category.options[0].textContent).toBe(allLabel);
    expect(category.options[1].textContent).toBe(exclusiveLabel);
    expect(screen.queryByRole('button', { name: exclusiveLabel })).toBeNull();
    fireEvent.change(category, { target: { value: 'EXCLUSIVE' } });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: 'EXCLUSIVE', scope: 'past', q: 'poetry' })
      )
    );
    expect(category.value).toBe('EXCLUSIVE');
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

  it('keeps the current page when loading more fails and retries the same cursor', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const { getEventsPage: page } = await renderTab([first]);
    page
      .mockResolvedValueOnce({ data: [makeEvent({ id: 'e2', title: 'Second page' })], nextCursor: 'cursor-2' })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ data: [makeEvent({ id: 'e3', title: 'Third page' })], nextCursor: null });

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'fika' } });
    await waitFor(() => expect(page).toHaveBeenCalledTimes(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(page).toHaveBeenCalledTimes(2));
    expect(screen.getByText('Second page')).toBeInTheDocument();
    expect(screen.queryByText('Third page')).not.toBeInTheDocument();

    // A failed page is announced instead of being swallowed silently. The
    // button keeps the same cursor, so retrying fetches the page that failed.
    expect(await screen.findByText('Could not load more events.')).toHaveAttribute('role', 'alert');
    const retry = screen.getByRole('button', { name: 'Try again' });
    expect(retry).toBeEnabled();
    fireEvent.click(retry);
    expect(await screen.findByText('Third page')).toBeInTheDocument();
    expect(page).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: 'cursor-2' }));
    expect(screen.queryByText('Could not load more events.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(screen.getByText('Showing 2 events')).toBeInTheDocument();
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
    fireEvent.change(screen.getByLabelText('Filter by category'), {
      target: { value: 'PARTY' },
    });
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

  it('forwards card interactions', async () => {
    const { onToggleRsvp, onOpenDetails } = await renderTab([
      makeEvent({ title: 'Open me' }),
    ]);
    fireEvent.click(screen.getByRole('button', { name: /join — open me/i }));
    expect(onToggleRsvp).toHaveBeenCalledWith('e1');
    fireEvent.click(screen.getByRole('article'));
    expect(onOpenDetails).toHaveBeenCalled();
  });

  it('refreshes only the RSVP card when a loaded result is outside the shared feed', async () => {
    const shared = makeEvent({ id: 'e1', title: 'Shared event' });
    const filtered = makeEvent({ id: 'e9', title: 'Filtered only', attendeeCount: 2 });
    const { getEventsPage: page, onToggleRsvp } = await renderTab([shared]);
    page.mockResolvedValueOnce({ data: [filtered], nextCursor: 'cursor-2' });

    fireEvent.change(screen.getByPlaceholderText(/search/i), {
      target: { value: 'filtered' },
    });
    expect(await screen.findByText('Filtered only')).toBeInTheDocument();
    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'e10', title: 'Second filtered page' })],
      nextCursor: null,
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Second filtered page')).toBeInTheDocument();

    // RSVP on a later page must not restart the feed and throw the second page
    // away: the single card is refreshed and the cursor stays consumed.
    page.mockClear();
    const eventById = vi.mocked(api.getEventById);
    eventById.mockResolvedValueOnce({ ...filtered, attendeeCount: 5, isGoing: true });
    fireEvent.click(screen.getByRole('button', { name: /join — filtered only/i }));
    await waitFor(() => expect(eventById).toHaveBeenCalledWith('e9'));
    expect(onToggleRsvp).toHaveBeenCalledWith('e9');
    expect(
      await within((await screen.findByText('Filtered only')).closest('article') as HTMLElement).findByText('5')
    ).toBeInTheDocument();
    expect(screen.getByText('Second filtered page')).toBeInTheDocument();
    expect(screen.getByText('Showing 2 events')).toBeInTheDocument();
    expect(page).not.toHaveBeenCalled();

    eventById.mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: /going.*filtered only/i }));
    await waitFor(() => expect(eventById).toHaveBeenCalledTimes(2));
    expect(
      within(screen.getByText('Filtered only').closest('article') as HTMLElement).getByText('5')
    ).toBeInTheDocument();
    expect(screen.getByText('Second filtered page')).toBeInTheDocument();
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
    for (const title of ['Stale shared', 'Second stale']) {
      const card = screen.getByText(title).closest('article') as HTMLElement;
      expect(within(card).getByText('2')).toBeInTheDocument();
    }
  });

  it('loads a next page in the archive with an empty search and default filters', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const second = makeEvent({ id: 'e2', title: 'Second page' });
    stubGuestBoundary({ events: [first] });
    const page = vi.mocked(api.getEventsPage);
    await renderWithApp(
      <EventsTab
        events={[first]}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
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
        limit: 24,
        cursor: 'cursor-1',
      })
    );
    expect(await screen.findByText('Second page')).toBeInTheDocument();
  });

  it.each([
    ['en', 'Load more', 'Loading…', 'Try again', 'Could not load more events.', 'Showing 1 event'],
    ['fa', 'رویدادهای بیشتر', 'در حال بارگذاری…', 'تلاش دوباره', 'بارگذاری رویدادهای بیشتر ناموفق بود.', 'نمایش 1 رویداد'],
    ['sv', 'Visa fler', 'Laddar…', 'Försök igen', 'Det gick inte att ladda fler evenemang.', 'Visar 1 evenemang'],
  ] as const)(
    'shows loading, failure, retry and count labels while loading more in %s',
    async (lang, idle, busy, retry, failed, count) => {
      stubGuestBoundary({ events: [makeEvent()] });
      const page = vi.mocked(api.getEventsPage);
      await renderWithApp(
        <EventsTab
          events={[makeEvent()]}
          onToggleRsvp={vi.fn()}
          onOpenDetails={vi.fn()}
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
      expect(screen.getByText(count)).toHaveAttribute('role', 'status');

      let resolvePage: ((value: null) => void) | undefined;
      page.mockReturnValueOnce(
        new Promise((resolve) => {
          resolvePage = resolve;
        }) as ReturnType<typeof api.getEventsPage>
      );
      fireEvent.click(await screen.findByRole('button', { name: idle }));
      const busyButton = await screen.findByRole('button', { name: busy });
      expect(busyButton).toBeDisabled();
      expect(busyButton).toHaveAttribute('aria-busy', 'true');
      resolvePage?.(null);
      expect(await screen.findByText(failed)).toHaveAttribute('role', 'alert');
      const retryButton = await screen.findByRole('button', { name: retry });
      expect(retryButton).toBeEnabled();
      expect(retryButton).toHaveAttribute('aria-busy', 'false');
      expect(screen.getByText(count)).toHaveAttribute('role', 'status');
    }
  );

  it('ignores a retry response that arrives after the query changed', async () => {
    const first = makeEvent({ id: 'e1', title: 'Still visible' });
    const { getEventsPage: page } = await renderTab([first]);
    page.mockResolvedValueOnce(null);
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'first' } });
    await screen.findByText(/Could not refresh events/, undefined, { timeout: 2000 });

    let releaseRetry!: (value: unknown) => void;
    page.mockReturnValueOnce(
      new Promise((resolve) => {
        releaseRetry = resolve;
      }) as never
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'fresh', title: 'Fresh filter' })],
      nextCursor: null,
    });
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'second' } });
    expect(await screen.findByText('Fresh filter', undefined, { timeout: 1500 })).toBeInTheDocument();

    // The abandoned retry must not replace the rows or cursor of the new query.
    releaseRetry({ data: [makeEvent({ id: 'stale', title: 'Stale retry' })], nextCursor: 'stale-cursor' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText('Stale retry')).not.toBeInTheDocument();
    expect(screen.getByText('Fresh filter')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('replaces a pending debounced fetch when the user retries', async () => {
    const first = makeEvent({ id: 'e1', title: 'Still visible' });
    const { getEventsPage: page } = await renderTab([first]);
    page.mockResolvedValueOnce(null);
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'first' } });
    await screen.findByText(/Could not refresh events/, undefined, { timeout: 2000 });

    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'retried', title: 'Retried result' })],
      nextCursor: null,
    });
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'second' } });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Retried result')).toBeInTheDocument();
    expect(page).toHaveBeenCalledTimes(2);

    // The cancelled 300ms debounce must not fire a third request that could
    // race or overwrite the retry.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(page).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Retried result')).toBeInTheDocument();
  });

  it('reloads page one when the viewer signs out', async () => {
    const shared = makeEvent({ id: 'e1', title: 'Member event' });
    stubMemberBoundary({ events: [shared] });
    const page = vi.mocked(api.getEventsPage);
    page
      .mockResolvedValueOnce({ data: [shared], nextCursor: 'cursor-1' })
      .mockResolvedValueOnce({ data: [shared], nextCursor: null });
    await renderWithApp(
      <>
        <EventsTab
          events={[shared]}
          onToggleRsvp={vi.fn()}
          onOpenDetails={vi.fn()}
          lang="en"
        />
        <SignOutProbe />
      </>,
      { initialEvents: [shared] }
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }, { timeout: 1500 }));
    await waitFor(() => expect(page).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();

    page.mockClear();
    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'public', title: 'Public feed' })],
      nextCursor: null,
    });
    fireEvent.click(screen.getByRole('button', { name: 'probe-sign-out' }));
    // A sign-out changes RSVP state on every page, so the list is rebuilt from
    // page one instead of keeping the signed-in rows.
    expect(
      await screen.findByText('Public feed', undefined, { timeout: 2000 })
    ).toBeInTheDocument();
    expect(page).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'upcoming', q: undefined, limit: 24 })
    );
  });

  it('paginates the default upcoming feed with cursors and deduplicates rows', async () => {
    const first = makeEvent({ id: 'e1', title: 'First upcoming' });
    const second = makeEvent({ id: 'e2', title: 'Second upcoming' });
    const { getEventsPage: page } = await renderTab([first]);
    page
      .mockResolvedValueOnce({ data: [first], nextCursor: 'cursor-1' })
      .mockResolvedValueOnce({ data: [first, second], nextCursor: null });

    // The shared snapshot is the first paint; page one from the API supplies
    // the cursor, even when no filter or archive switch is involved.
    expect(screen.getByText('Showing 1 event')).toBeInTheDocument();
    await waitFor(
      () =>
        expect(page).toHaveBeenCalledWith({
          q: undefined,
          city: undefined,
          category: undefined,
          scope: 'upcoming',
          limit: 24,
        }),
      { timeout: 1500 }
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Second upcoming')).toBeInTheDocument();
    expect(page).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: 'upcoming', cursor: 'cursor-1', limit: 24 })
    );
    // A row repeated on the next page is not rendered twice.
    expect(screen.getAllByText('First upcoming')).toHaveLength(1);
    expect(screen.getByText('Showing 2 events')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('keeps loaded pages and the cursor when only RSVP state of the shared feed changes', async () => {
    const shared = makeEvent({
      id: 'e1',
      title: 'Shared event',
      isGoing: false,
      attendeeCount: 2,
    });
    const second = makeEvent({ id: 'e2', title: 'Second page event' });
    stubGuestBoundary({ events: [shared] });
    const page = vi.mocked(api.getEventsPage);
    page
      .mockResolvedValueOnce({ data: [shared], nextCursor: 'cursor-1' })
      .mockResolvedValueOnce({ data: [second], nextCursor: 'cursor-2' });
    const tab = (events: typeof shared[]) => (
      <EventsTab
        events={events}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
        lang="en"
      />
    );
    const view = await renderWithApp(tab([shared]), { initialEvents: [shared] });

    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }, { timeout: 1500 }));
    expect(await screen.findByText('Second page event')).toBeInTheDocument();

    const updated = { ...shared, isGoing: true, attendeeCount: 5, rsvpStatus: 'APPROVED' as const };
    view.rerender(<AppProvider initialEvents={[shared]}>{tab([updated])}</AppProvider>);
    expect(
      await within((await screen.findByText('Shared event')).closest('article') as HTMLElement).findByText('5')
    ).toBeInTheDocument();
    expect(screen.getByText('Second page event')).toBeInTheDocument();
    expect(screen.getByText('Showing 2 events')).toBeInTheDocument();

    // An RSVP tap must not schedule a first-page refetch that drops the rows
    // and the cursor already loaded.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(page).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled();
  });

  it('reloads page one when shared feed content changes', async () => {
    const first = makeEvent({ id: 'e1', title: 'First event' });
    const added = makeEvent({ id: 'e2', title: 'Newly created', startsAt: new Date(Date.now() + 86_400_000).toISOString() });
    stubGuestBoundary({ events: [first] });
    const page = vi.mocked(api.getEventsPage);
    page
      .mockResolvedValueOnce({ data: [first], nextCursor: 'cursor-1' })
      .mockResolvedValueOnce({ data: [added, first], nextCursor: null });
    const tab = (events: typeof first[]) => (
      <EventsTab
        events={events}
        onToggleRsvp={vi.fn()}
        onOpenDetails={vi.fn()}
        lang="en"
      />
    );
    const view = await renderWithApp(tab([first]), { initialEvents: [first] });
    await screen.findByRole('button', { name: 'Load more' }, { timeout: 1500 });

    view.rerender(<AppProvider initialEvents={[first]}>{tab([first, added])}</AppProvider>);
    expect(await screen.findByText('Newly created', undefined, { timeout: 1500 })).toBeInTheDocument();
    expect(page).toHaveBeenLastCalledWith(
      expect.objectContaining({ scope: 'upcoming', q: undefined, limit: 24 })
    );
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(screen.getByText('Showing 2 events')).toBeInTheDocument();
  });

  it('drops an in-flight load-more response after the query changes', async () => {
    const first = makeEvent({ id: 'e1', title: 'First page' });
    const { getEventsPage: page } = await renderTab([first]);
    page.mockResolvedValueOnce({ data: [first], nextCursor: 'cursor-1' });

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'poetry' } });
    await waitFor(() => expect(page).toHaveBeenCalledTimes(1));
    let release!: (value: unknown) => void;
    page.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }) as never
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(page).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();

    page.mockResolvedValueOnce({
      data: [makeEvent({ id: 'fika', title: 'Fika page' })],
      nextCursor: 'fika-cursor',
    });
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'fika' } });
    expect(await screen.findByText('Fika page', undefined, { timeout: 1500 })).toBeInTheDocument();
    // A new query unlocks Load more even while the abandoned request hangs.
    expect(await screen.findByRole('button', { name: 'Load more' })).toBeEnabled();

    release({ data: [makeEvent({ id: 'stale', title: 'Stale page two' })], nextCursor: 'stale-cursor' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText('Stale page two')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 1 event')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled();

    page.mockResolvedValueOnce({ data: [makeEvent({ id: 'more', title: 'More fika' })], nextCursor: null });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('More fika')).toBeInTheDocument();
    expect(page).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'fika', cursor: 'fika-cursor' }));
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

  it('lays out all event cards in one list', async () => {
    await renderTab([
      makeEvent({ id: 'grid-1', title: 'Grid event one' }),
      makeEvent({ id: 'grid-2', title: 'Grid event two' }),
    ]);
    const card = (await screen.findByText('Grid event one')).closest('article');
    const grid = card?.parentElement;
    expect(grid?.querySelectorAll('article')).toHaveLength(2);
  });

  it('shows one category dropdown beside the city filter in the same row', async () => {
    const { getEventsPage: page } = await renderTab([makeEvent({ title: 'Initial event' })]);
    page.mockResolvedValue({
      data: [makeEvent({ id: 'p1', title: 'Party night', category: 'PARTY' })],
      nextCursor: null,
    });

    // Categories are a dropdown at every screen size; the chip row is gone.
    expect(screen.queryByRole('button', { name: 'Party & Music' })).toBeNull();
    const city = screen.getByLabelText('Filter by city');
    const category = screen.getByLabelText('Filter by category') as HTMLSelectElement;
    // Search, city and category live in one filter row.
    const row = city.parentElement?.parentElement as HTMLElement;
    expect(row).toBe(category.parentElement?.parentElement);
    expect(row).toHaveClass('grid', 'grid-cols-2', 'sm:flex', 'sm:flex-row');
    expect(row).toContainElement(screen.getByRole('searchbox'));
    expect(row.querySelectorAll('select')).toHaveLength(2);

    fireEvent.change(category, { target: { value: 'PARTY' } });
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: 'PARTY', scope: 'upcoming', limit: 24 })
      )
    );
    expect(await screen.findByText('Party night')).toBeInTheDocument();
    expect(category.value).toBe('PARTY');

    fireEvent.change(category, { target: { value: 'ALL' } });
    expect(category.value).toBe('ALL');
  });

  it('links public event titles to their localized page and leaves demo/invite titles as buttons', async () => {
    const { onOpenDetails } = await renderTab(
      [
        makeEvent({ id: 'evt-1', title: 'Public Fika' }),
        makeEvent({ id: 'evt-demo', title: 'Demo Fika', isDemo: true }),
        makeEvent({ id: 'evt-invite', title: 'Invite Fika', joinPolicy: 'INVITE_ONLY' }),
      ],
      { lang: 'sv' }
    );
    const publicLink = await screen.findByRole('link', { name: 'Public Fika' });
    expect(publicLink).toHaveAttribute('href', '/sv/events/evt-1');
    expect(screen.queryByRole('link', { name: 'Demo Fika' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Demo Fika' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Invite Fika' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Invite Fika' })).toBeInTheDocument();

    fireEvent.click(publicLink);
    expect(onOpenDetails).toHaveBeenCalledWith(expect.objectContaining({ id: 'evt-1' }));
  });

  it('filters by today, weekend and free, and leaves the day out of the archive', async () => {
    const { getEventsPage: page } = await renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'This weekend' }));
    fireEvent.click(screen.getByRole('button', { name: 'Free' }));
    expect(window.location.search).toBe('?when=weekend&free=1');
    expect(screen.getByRole('button', { name: 'Free' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ when: 'weekend', free: true, scope: 'upcoming' })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull();
    await waitFor(() =>
      expect(page).toHaveBeenLastCalledWith(
        expect.objectContaining({ when: undefined, free: true, scope: 'past' })
      )
    );
  });
});
