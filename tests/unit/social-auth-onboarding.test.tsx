import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { COMMUNITY_GUIDELINES_VERSION } from '@/lib/guidelines';
import {
  getMissingProfileFields,
  needsProfileCompletion,
} from '@/lib/profileCompleteness';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { OnboardingSteps } from '@/components/app/onboarding/OnboardingSteps';
import type { User } from '@/lib/types';
import { member } from './support/harness';
import { stubMemberBoundary } from './support/boundaries';
import { app, renderApp, resetAppContextTest } from './support/app-context';

describe('Profile completeness & Apple/Google OAuth onboarding', () => {
  const origAppleId = window.AppleID;

  beforeEach(() => {
    resetAppContextTest();
  });

  afterEach(() => {
    window.AppleID = origAppleId;
  });

  it('identifies every missing required field so incomplete profiles cannot bypass onboarding', () => {
    expect(
      getMissingProfileFields({ name: '', age: null, city: '', interests: [] })
    ).toEqual(['name', 'age', 'city', 'interests']);
    expect(
      needsProfileCompletion({ name: 'S', age: 28, city: 'Stockholm', interests: ['Poetry'] })
    ).toBe(true);
    expect(
      needsProfileCompletion({ name: 'Sara', age: null, city: 'Stockholm', interests: ['Poetry'] })
    ).toBe(true);
    expect(
      needsProfileCompletion({ name: 'Sara', age: 28, city: 'Stockholm', interests: [] })
    ).toBe(true);
    expect(needsProfileCompletion(member)).toBe(false);
  });

  it('renders Apple sign-in when configured, sends idToken + first-time name, and hides when unconfigured', async () => {
    const { container: empty } = render(
      <SocialAuthButtons mode="login" lang="en" onSuccess={vi.fn()} onError={vi.fn()} />
    );
    expect(empty.firstChild).toBeNull();

    const signInMock = vi.fn().mockResolvedValue({
      authorization: { id_token: 'apple-id-token-1234567890' },
      user: { name: { firstName: 'Niloofar', lastName: 'Rezaei' } },
    });
    window.AppleID = {
      auth: {
        init: vi.fn(),
        signIn: signInMock,
      },
    };

    const oauthUser: User = {
      ...member,
      id: 'apple-u1',
      name: 'Niloofar Rezaei',
      age: null,
      city: '',
      interests: [],
      guidelinesVersion: null,
    };
    const loginSpy = vi.spyOn(api, 'loginWithApple').mockResolvedValueOnce({
      token: 'tok-apple',
      user: oauthUser,
      isNewUser: true,
    });
    const onSuccess = vi.fn();
    const onError = vi.fn();

    render(
      <SocialAuthButtons
        mode="login"
        lang="en"
        appleClientId="se.tillsamanas.web"
        onSuccess={onSuccess}
        onError={onError}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /continue with apple/i }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(oauthUser, 'tok-apple', true));
    expect(loginSpy).toHaveBeenCalledWith({
      idToken: 'apple-id-token-1234567890',
      name: 'Niloofar Rezaei',
      lang: 'en',
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it('collects missing name, age, city, interests, and guidelines for OAuth accounts in OnboardingSteps', async () => {
    const oauthUser: User = {
      ...member,
      id: 'oauth-1',
      name: '',
      age: null,
      city: '',
      interests: [],
      guidelinesVersion: null,
    };
    const completed = vi.fn().mockResolvedValue(undefined);
    render(<OnboardingSteps lang="en" user={oauthUser} onComplete={completed} />);

    const next = screen.getByRole('button', { name: /next/i });
    expect(next).toBeDisabled();

    // Filling only city & interest is NOT enough while name, age, and guidelines are missing.
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Stockholm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Poetry' }));
    expect(next).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Niloofar' } });
    expect(next).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/age/i), { target: { value: '27' } });
    expect(next).toBeDisabled();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(next).toBeEnabled();

    fireEvent.click(next);
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /done/i }));

    await waitFor(() =>
      expect(completed).toHaveBeenCalledWith({
        name: 'Niloofar',
        age: 27,
        city: 'Stockholm',
        interests: ['Poetry'],
        bio: oauthUser.bio,
        avatarUrl: '',
        acceptGuidelines: true,
      })
    );
  });

  it('forces returning OAuth users back into onboarding after closing the tab without name or age', async () => {
    const abandonedAppleUser: User = {
      ...member,
      id: 'apple-abandoned',
      name: '',
      age: null,
      city: 'Stockholm',
      interests: ['Poetry'],
      guidelinesVersion: null,
    };
    stubMemberBoundary({ user: abandonedAppleUser });
    await renderApp();

    expect(app.isAuthenticated).toBe(true);
    expect(app.isOnboarding).toBe(true);

    // Completing onboarding persists guidelines + missing name/age and unlocks the app.
    const acceptSpy = vi.spyOn(api, 'acceptGuidelines').mockResolvedValueOnce({
      success: true,
      user: { ...abandonedAppleUser, guidelinesVersion: COMMUNITY_GUIDELINES_VERSION },
    });
    const updateSpy = vi.spyOn(api, 'updateProfile').mockResolvedValueOnce({
      success: true,
      user: {
        ...abandonedAppleUser,
        name: 'Niloofar',
        age: 28,
        guidelinesVersion: COMMUNITY_GUIDELINES_VERSION,
      },
    });

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Niloofar' } });
    fireEvent.change(screen.getByLabelText(/age/i), { target: { value: '28' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    fireEvent.click(screen.getByRole('button', { name: /done/i }));

    await waitFor(() => expect(app.isOnboarding).toBe(false));
    expect(acceptSpy).toHaveBeenCalledWith(COMMUNITY_GUIDELINES_VERSION);
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Niloofar',
        age: 28,
        city: 'Stockholm',
        interests: ['Poetry'],
        onboardingCompleted: true,
      })
    );

    // Re-logging in with another incomplete account triggers onboarding again.
    await act(async () => {
      await app.handleAuthSuccess(
        { ...member, id: 'google-incomplete', age: null, city: 'Göteborg' },
        'tok-2',
        false
      );
    });
    expect(app.isOnboarding).toBe(true);
  });
});
