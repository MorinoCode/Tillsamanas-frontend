'use client';

import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import type { User } from '@/lib/types';
import { api } from '@/lib/api';

export const NEARBY_PAGE_SIZE = 24;
export const NEARBY_FRESH_MS = 60_000;
export const NEARBY_RADIUS_OPTIONS = [25, 50, 100, 250] as const;

export interface NearbyFilters {
  radius: number;
  city: string;
  goingOnly: boolean;
}

export const DEFAULT_NEARBY_FILTERS: NearbyFilters = {
  radius: 50,
  city: '',
  goingOnly: false,
};

export interface NearbyResult {
  users: User[];
  locationUnknown: boolean;
  hasMore?: boolean;
  nextCursor?: string | null;
}

export function useNearby(sessionEpochRef: MutableRefObject<number>) {
  const [nearbyUsers, setNearbyUsers] = useState<User[]>([]);
  const [locationUnknown, setLocationUnknown] = useState(false);
  const [nearbyError, setNearbyError] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyLoadingMore, setNearbyLoadingMore] = useState(false);
  const [nearbyHasMore, setNearbyHasMore] = useState(false);
  const [nearbyNextCursor, setNearbyNextCursor] = useState<string | null>(null);
  const [nearbyFilters, setNearbyFiltersState] = useState<NearbyFilters>(DEFAULT_NEARBY_FILTERS);

  const filtersRef = useRef<NearbyFilters>(DEFAULT_NEARBY_FILTERS);
  const loadedAtRef = useRef<number>(0);
  const requestIdRef = useRef<number>(0);
  const loadingMoreRef = useRef<boolean>(false);

  const applyNearby = useCallback((nearby: NearbyResult | null) => {
    // `null` is a failed request, not an empty neighborhood. Keep the flag
    // separate so the page never tells a member that nobody is nearby when
    // the lookup itself failed.
    setNearbyError(!nearby);
    if (!nearby) return;
    setNearbyUsers(nearby.users);
    setLocationUnknown(nearby.locationUnknown);
    setNearbyHasMore(nearby.hasMore === true);
    setNearbyNextCursor(nearby.nextCursor ?? null);
    loadedAtRef.current = Date.now();
  }, []);

  const refreshNearby = useCallback(
    async (overrideFilters?: NearbyFilters) => {
      const activeFilters = overrideFilters ?? filtersRef.current;
      const epoch = sessionEpochRef.current;
      const reqId = ++requestIdRef.current;
      setNearbyLoading(true);
      try {
        const result = await api.getNearbyUsers({
          limit: NEARBY_PAGE_SIZE,
          radius: activeFilters.radius,
          city: activeFilters.city || undefined,
          goingOnly: activeFilters.goingOnly,
        });
        // A sign-out, account switch, or newer filter change owns the radar now.
        if (epoch !== sessionEpochRef.current || reqId !== requestIdRef.current) return;
        applyNearby(result);
      } finally {
        if (reqId === requestIdRef.current) setNearbyLoading(false);
      }
    },
    [applyNearby, sessionEpochRef]
  );

  // Lazy-loads the radar on /nearby entry and serves fresh (<60s) results from
  // state so tab switching never spams PostgreSQL/Redis.
  const ensureNearbyLoaded = useCallback(async () => {
    const isFresh =
      loadedAtRef.current > 0 &&
      Date.now() - loadedAtRef.current < NEARBY_FRESH_MS &&
      !nearbyError;
    if (isFresh) return;
    await refreshNearby();
  }, [nearbyError, refreshNearby]);

  const loadMoreNearby = useCallback(async () => {
    if (!nearbyHasMore || !nearbyNextCursor || loadingMoreRef.current) return;
    const epoch = sessionEpochRef.current;
    const reqId = requestIdRef.current;
    const activeFilters = filtersRef.current;
    loadingMoreRef.current = true;
    setNearbyLoadingMore(true);
    try {
      const result = await api.getNearbyUsers({
        limit: NEARBY_PAGE_SIZE,
        cursor: nearbyNextCursor,
        radius: activeFilters.radius,
        city: activeFilters.city || undefined,
        goingOnly: activeFilters.goingOnly,
      });
      if (epoch !== sessionEpochRef.current || reqId !== requestIdRef.current) return;
      if (!result) {
        setNearbyError(true);
        return;
      }
      setNearbyUsers((prev) => {
        const seen = new Set(prev.map((u) => u.id));
        const next = result.users.filter((u) => !seen.has(u.id));
        return [...prev, ...next];
      });
      setNearbyHasMore(result.hasMore === true);
      setNearbyNextCursor(result.nextCursor ?? null);
      loadedAtRef.current = Date.now();
    } finally {
      loadingMoreRef.current = false;
      setNearbyLoadingMore(false);
    }
  }, [nearbyHasMore, nearbyNextCursor, sessionEpochRef]);

  const setNearbyFilters = useCallback(
    (patch: Partial<NearbyFilters>) => {
      const next: NearbyFilters = { ...filtersRef.current, ...patch };
      filtersRef.current = next;
      setNearbyFiltersState(next);
      setNearbyNextCursor(null);
      setNearbyHasMore(false);
      void refreshNearby(next);
    },
    [refreshNearby]
  );

  const resetNearby = useCallback(() => {
    requestIdRef.current += 1;
    loadedAtRef.current = 0;
    loadingMoreRef.current = false;
    filtersRef.current = DEFAULT_NEARBY_FILTERS;
    setNearbyUsers([]);
    setLocationUnknown(false);
    setNearbyError(false);
    setNearbyLoading(false);
    setNearbyLoadingMore(false);
    setNearbyHasMore(false);
    setNearbyNextCursor(null);
    setNearbyFiltersState(DEFAULT_NEARBY_FILTERS);
  }, []);

  return {
    nearbyUsers,
    locationUnknown,
    nearbyError,
    nearbyLoading,
    nearbyLoadingMore,
    nearbyHasMore,
    nearbyFilters,
    setNearbyError,
    setNearbyUsers,
    applyNearby,
    refreshNearby,
    ensureNearbyLoaded,
    loadMoreNearby,
    setNearbyFilters,
    resetNearby,
  };
}
