'use client';

import { useCallback, useState } from 'react';
import type { User } from '@/lib/types';
import { api } from '@/lib/api';

export interface NearbyResult {
  users: User[];
  locationUnknown: boolean;
}

export function useNearby() {
  const [nearbyUsers, setNearbyUsers] = useState<User[]>([]);
  const [locationUnknown, setLocationUnknown] = useState(false);

  const applyNearby = useCallback((nearby: NearbyResult | null) => {
    if (!nearby) return;
    setNearbyUsers(nearby.users);
    setLocationUnknown(nearby.locationUnknown);
  }, []);

  // City is the only persisted onboarding signal. Refreshing after it changes
  // keeps the radar honest instead of showing the pre-onboarding state.
  const refreshNearby = useCallback(async () => {
    applyNearby(await api.getNearbyUsers());
  }, [applyNearby]);

  const resetNearby = useCallback(() => {
    setNearbyUsers([]);
    setLocationUnknown(false);
  }, []);

  return {
    nearbyUsers,
    locationUnknown,
    setNearbyUsers,
    applyNearby,
    refreshNearby,
    resetNearby,
  };
}
