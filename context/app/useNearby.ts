'use client';

import { useCallback, useState, type MutableRefObject } from 'react';
import type { User } from '@/lib/types';
import { api } from '@/lib/api';

export interface NearbyResult {
  users: User[];
  locationUnknown: boolean;
}

export function useNearby(sessionEpochRef: MutableRefObject<number>) {
  const [nearbyUsers, setNearbyUsers] = useState<User[]>([]);
  const [locationUnknown, setLocationUnknown] = useState(false);
  const [nearbyError, setNearbyError] = useState(false);

  const applyNearby = useCallback((nearby: NearbyResult | null) => {
    // `null` is a failed request, not an empty neighborhood. Keep the flag
    // separate so the page never tells a member that nobody is nearby when
    // the lookup itself failed.
    setNearbyError(!nearby);
    if (!nearby) return;
    setNearbyUsers(nearby.users);
    setLocationUnknown(nearby.locationUnknown);
  }, []);

  // City is the only persisted onboarding signal. Refreshing after it changes
  // keeps the radar honest instead of showing the pre-onboarding state.
  const refreshNearby = useCallback(async () => {
    const epoch = sessionEpochRef.current;
    const result = await api.getNearbyUsers();
    // A sign-out or account switch owns the radar now; a late answer from the
    // previous member's session must not write into the guest state.
    if (epoch !== sessionEpochRef.current) return;
    applyNearby(result);
  }, [applyNearby, sessionEpochRef]);

  const resetNearby = useCallback(() => {
    setNearbyUsers([]);
    setLocationUnknown(false);
    setNearbyError(false);
  }, []);

  return {
    nearbyUsers,
    locationUnknown,
    nearbyError,
    setNearbyError,
    setNearbyUsers,
    applyNearby,
    refreshNearby,
    resetNearby,
  };
}
