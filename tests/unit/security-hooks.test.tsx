import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { DICTIONARY } from '@/lib/i18n';
import { useNotifications } from '@/context/app/useNotifications';
import { useProfileActions } from '@/context/app/useProfileActions';
import { member } from './support/harness';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => vi.restoreAllMocks());

describe('session-epoch guards in direct hooks', () => {
  it('drops a notification refresh that finishes after a session change', async () => {
    const epochRef = { current: 3 };
    const { result } = renderHook(() => useNotifications(epochRef));
    const pending = deferred<Awaited<ReturnType<typeof api.getNotifications>>>();
    vi.spyOn(api, 'getNotifications').mockReturnValueOnce(pending.promise);

    let refresh!: Promise<void>;
    await act(async () => {
      refresh = result.current.refreshNotifications();
      await Promise.resolve();
    });
    epochRef.current += 1;
    await act(async () => {
      pending.resolve({
        items: [
          {
            id: 'late',
            type: 'INVITE_RECEIVED',
            data: {},
            readAt: null,
            createdAt: new Date().toISOString(),
          },
        ],
        unreadCount: 1,
      });
      await refresh;
    });

    expect(result.current.notifications).toEqual([]);
    expect(result.current.unreadCount).toBe(0);
  });

  it('drops late private/hosting toggles and onboarding after a session change', async () => {
    const epochRef = { current: 0 };
    const setCurrentUser = vi.fn();
    const completeOnboarding = vi.fn();
    const refreshNearby = vi.fn(async () => {});
    const { result } = renderHook(() =>
      useProfileActions({
        currentUser: member,
        setCurrentUser,
        lang: 'en',
        t: DICTIONARY.en,
        addToast: vi.fn(),
        toastText: (_fa, _sv, en) => en,
        refreshNearby,
        completeOnboarding,
        startOnboarding: vi.fn(),
        loadMemberData: vi.fn(async () => {}),
        sessionEpochRef: epochRef,
      })
    );
    const update = vi.spyOn(api, 'updateProfile');

    const privateMode = deferred<Awaited<ReturnType<typeof api.updateProfile>>>();
    update.mockReturnValueOnce(privateMode.promise);
    let pending!: Promise<void>;
    await act(async () => {
      pending = result.current.handleTogglePrivateMode(true);
      await Promise.resolve();
    });
    epochRef.current += 1;
    await act(async () => {
      privateMode.resolve({ success: true, user: { ...member, isPrivateMode: true } });
      await pending;
    });
    expect(setCurrentUser).toHaveBeenCalledTimes(1);

    setCurrentUser.mockClear();
    const hosting = deferred<Awaited<ReturnType<typeof api.updateProfile>>>();
    update.mockReturnValueOnce(hosting.promise);
    await act(async () => {
      pending = result.current.handleToggleHosting(true);
      await Promise.resolve();
    });
    epochRef.current += 1;
    await act(async () => {
      hosting.resolve({ success: true, user: { ...member, isHosting: true } });
      await pending;
    });
    expect(setCurrentUser).toHaveBeenCalledTimes(1);

    setCurrentUser.mockClear();
    const onboarding = deferred<Awaited<ReturnType<typeof api.updateProfile>>>();
    update.mockReturnValueOnce(onboarding.promise);
    await act(async () => {
      pending = result.current.handleOnboardingComplete({
        city: 'Stockholm',
        interests: ['Hiking'],
        bio: 'Hello',
        avatarUrl: '',
      });
      await Promise.resolve();
    });
    epochRef.current += 1;
    await act(async () => {
      onboarding.resolve({ success: true, user: { ...member, city: 'Stockholm' } });
      await pending;
    });
    expect(setCurrentUser).not.toHaveBeenCalled();
    expect(completeOnboarding).not.toHaveBeenCalled();
    expect(refreshNearby).not.toHaveBeenCalled();
  });
});
