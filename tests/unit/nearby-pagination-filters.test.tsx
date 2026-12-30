import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { PeopleClient } from '@/lib/api-client/people';
import { loadMemberSnapshot } from '@/context/app/sessionData';
import { DEFAULT_NEARBY_FILTERS, NEARBY_FRESH_MS, useNearby } from '@/context/app/useNearby';
import { NearbyTab } from '@/components/app/NearbyTab';
import { NearbyPageView } from '@/components/app/pages/NearbyPageView';
import { member, renderWithApp } from './support/harness';
import { stubAppBoundary } from './support/boundaries';

const other = { ...member, id: 'u2', name: 'Dara' };

describe('Nearby lazy loading, SWR cache, filters, and cursor pagination', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds full query parameters and parses hasMore/nextCursor in PeopleClient.getNearbyUsers', async () => {
    const request = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          locationUnknown: false,
          hasMore: true,
          nextCursor: 'cursor-1',
          data: [other],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const client = new PeopleClient({
      getToken: () => 'tok',
      clearSession: vi.fn(),
      request,
    } as any);

    const res = await client.getNearbyUsers({
      limit: 12,
      radius: 100,
      city: 'Göteborg',
      goingOnly: true,
      cursor: 'prev-cur',
    });

    expect(request).toHaveBeenCalledWith(
      '/users/nearby?limit=12&radius=100&city=G%C3%B6teborg&going_only=true&cursor=prev-cur'
    );
    expect(res).toMatchObject({
      locationUnknown: false,
      hasMore: true,
      nextCursor: 'cursor-1',
    });
    expect(res?.users).toHaveLength(1);
  });

  it('skips api.getNearbyUsers in loadMemberSnapshot when includeNearby is false', async () => {
    vi.spyOn(api, 'getEvents').mockResolvedValue([]);
    const nearbySpy = vi.spyOn(api, 'getNearbyUsers');
    vi.spyOn(api, 'getInvites').mockResolvedValue({ received: [], sent: [] });
    vi.spyOn(api, 'getConversations').mockResolvedValue([]);
    vi.spyOn(api, 'getNotifications').mockResolvedValue({ items: [], unreadCount: 0 });

    const applyNearby = vi.fn();
    await loadMemberSnapshot({
      includeNearby: false,
      isCurrent: () => true,
      isFeedCurrent: () => true,
      setEvents: vi.fn(),
      applyNearby,
      setNearbyError: vi.fn(),
      setInvites: vi.fn(),
      setInvitesError: vi.fn(),
      setConversationsError: vi.fn(),
      setNotifications: vi.fn(),
      setUnreadNotifications: vi.fn(),
      openConversations: vi.fn().mockResolvedValue(undefined),
    });

    expect(nearbySpy).not.toHaveBeenCalled();
    expect(applyNearby).not.toHaveBeenCalled();
  });

  it('handles SWR cache hits, cursor pagination dedupe, error paths, filter changes, and race guards in useNearby', async () => {
    const epochRef = { current: 1 };
    const { result } = renderHook(() => useNearby(epochRef));
    const spy = vi.spyOn(api, 'getNearbyUsers');

    // Page 1 load via ensureNearbyLoaded
    spy.mockResolvedValueOnce({
      users: [other],
      locationUnknown: false,
      hasMore: true,
      nextCursor: 'cur-1',
    });
    await act(async () => {
      await result.current.ensureNearbyLoaded();
    });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(result.current.nearbyUsers.map((u) => u.id)).toEqual([other.id]);
    expect(result.current.nearbyHasMore).toBe(true);

    // Fresh (<60s) ensureNearbyLoaded skips network
    await act(async () => {
      await result.current.ensureNearbyLoaded();
    });
    expect(spy).toHaveBeenCalledTimes(1);

    // Load page 2 with duplicate + new user; also verify concurrent guard while in flight
    let resolvePage2!: (v: any) => void;
    spy.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePage2 = resolve;
      })
    );
    const u3 = { ...other, id: 'u3', name: 'Nima' };
    await act(async () => {
      const p1 = result.current.loadMoreNearby();
      const p2 = result.current.loadMoreNearby(); // ignored while loadingMoreRef is true
      resolvePage2({
        users: [other, u3],
        locationUnknown: false,
        hasMore: true,
        nextCursor: 'cur-2',
      });
      await Promise.all([p1, p2]);
    });
    expect(result.current.nearbyUsers.map((u) => u.id)).toEqual([other.id, 'u3']);

    // Load page 3 failure marks nearbyError=true
    spy.mockResolvedValueOnce(null);
    await act(async () => {
      await result.current.loadMoreNearby();
    });
    expect(result.current.nearbyError).toBe(true);

    // Load page 3 with omitted nextCursor falls back to null cleanly
    spy.mockResolvedValueOnce({
      users: [{ ...other, id: 'u4', name: 'Tara' }],
      locationUnknown: false,
      hasMore: false,
    });
    await act(async () => {
      await result.current.loadMoreNearby();
    });
    expect(result.current.nearbyUsers.map((u) => u.id)).toEqual([other.id, 'u3', 'u4']);
    expect(result.current.nearbyHasMore).toBe(false);

    // Restore cursor for stale-epoch test
    spy.mockResolvedValueOnce({
      users: [other],
      locationUnknown: false,
      hasMore: true,
      nextCursor: 'cur-3',
    });
    await act(async () => {
      await result.current.refreshNearby();
    });

    // Load page 3 dropped when session epoch changes mid-flight
    let resolveStaleMore!: (v: any) => void;
    spy.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveStaleMore = resolve;
      })
    );
    await act(async () => {
      const p = result.current.loadMoreNearby();
      epochRef.current = 2;
      resolveStaleMore({ users: [{ ...other, id: 'u-stale' }], locationUnknown: false, hasMore: false, nextCursor: null });
      await p;
    });
    expect(result.current.nearbyUsers.some((u) => u.id === 'u-stale')).toBe(false);

    // Refresh dropped when a newer filter request supersedes it
    let resolveFirstFilter!: (v: any) => void;
    spy.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirstFilter = resolve;
      })
    );
    spy.mockResolvedValueOnce({
      users: [{ ...other, id: 'u-goteborg', city: 'Göteborg' }],
      locationUnknown: false,
      hasMore: false,
      nextCursor: null,
    });
    await act(async () => {
      result.current.setNearbyFilters({ radius: 100 });
      result.current.setNearbyFilters({ city: 'Göteborg', goingOnly: true });
      resolveFirstFilter({ users: [{ ...other, id: 'u-old' }], locationUnknown: false, hasMore: false, nextCursor: null });
    });
    await waitFor(() =>
      expect(result.current.nearbyUsers.map((u) => u.id)).toEqual(['u-goteborg'])
    );

    // loadMoreNearby is a no-op when hasMore is false
    const callsBeforeNoop = spy.mock.calls.length;
    await act(async () => {
      await result.current.loadMoreNearby();
    });
    expect(spy.mock.calls.length).toBe(callsBeforeNoop);

    // Stale (>60s) ensureNearbyLoaded triggers a fresh reload
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + NEARBY_FRESH_MS + 1000);
    spy.mockResolvedValueOnce({
      users: [other],
      locationUnknown: false,
      hasMore: false,
      nextCursor: null,
    });
    await act(async () => {
      await result.current.ensureNearbyLoaded();
    });
    expect(spy.mock.calls.length).toBe(callsBeforeNoop + 1);
    nowSpy.mockRestore();

    // Reset clears filters & state
    act(() => {
      result.current.resetNearby();
    });
    expect(result.current.nearbyFilters).toEqual(DEFAULT_NEARBY_FILTERS);
    expect(result.current.nearbyUsers).toEqual([]);
  });

  it('renders filter controls, loading notice, and load-more button across fa/sv/en in NearbyTab and NearbyPageView', async () => {
    const onFiltersChange = vi.fn();
    const onLoadMore = vi.fn();

    // Loading state with filter bar
    const loadingView = render(
      <NearbyTab
        users={[]}
        loading
        filters={DEFAULT_NEARBY_FILTERS}
        onFiltersChange={onFiltersChange}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        lang="en"
      />
    );
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '100 km' }));
    expect(onFiltersChange).toHaveBeenCalledWith({ radius: 100 });
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Malmö' } });
    expect(onFiltersChange).toHaveBeenCalledWith({ city: 'Malmö' });
    fireEvent.click(screen.getByRole('button', { name: 'Going to events' }));
    expect(onFiltersChange).toHaveBeenCalledWith({ goingOnly: true });
    loadingView.unmount();

    // Load more button (idle and loadingMore states)
    const { rerender, unmount } = render(
      <NearbyTab
        users={[other]}
        hasMore
        loadingMore={false}
        filters={{ radius: 100, city: 'Stockholm', goingOnly: true }}
        onFiltersChange={onFiltersChange}
        onLoadMore={onLoadMore}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        lang="fa"
      />
    );
    const loadMoreBtn = screen.getByRole('button', { name: 'مشاهده افراد بیشتر' });
    fireEvent.click(loadMoreBtn);
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    rerender(
      <NearbyTab
        users={[other]}
        hasMore
        loadingMore
        filters={{ radius: 100, city: 'Stockholm', goingOnly: true }}
        onFiltersChange={onFiltersChange}
        onLoadMore={onLoadMore}
        onOpenUser={vi.fn()}
        onInviteToEvent={vi.fn()}
        lang="sv"
      />
    );
    expect(screen.getByRole('button', { name: 'Laddar fler…' })).toBeDisabled();
    unmount();

    // NearbyPageView lazy-loads when rendered on /en/nearby for an authenticated member
    stubAppBoundary({ auth: 'member', user: member, nearbyUsers: [other] });
    await renderWithApp(<NearbyPageView />, { pathname: '/en/nearby' });
    expect(await screen.findByText(other.name)).toBeInTheDocument();
  });
});
