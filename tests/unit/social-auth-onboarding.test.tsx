import { createHash } from 'node:crypto';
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
    delete window.google;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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

  it('renders Apple sign-in when configured, sends idToken + first-time name', async () => {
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
    const loginSpy = vi.spyOn(api, 'loginWithProvider').mockResolvedValueOnce({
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
    expect(loginSpy).toHaveBeenCalledWith(
      'apple',
      {
        idToken: 'apple-id-token-1234567890',
        nonce: expect.stringMatching(/^[0-9a-f]{64}$/),
        name: 'Niloofar Rezaei',
        lang: 'en',
      },
      expect.anything()
    );
    // The provider signs the hash; only the API receives the raw value.
    const { nonce } = loginSpy.mock.calls[0][1];
    expect(window.AppleID.auth!.init).toHaveBeenCalledWith(
      expect.objectContaining({
        nonce: createHash('sha256').update(nonce).digest('hex'),
        usePopup: true,
      })
    );
    expect(onError).not.toHaveBeenCalled();
  });

  it('sends the Google credential with its nonce and explains an email that is already in use', async () => {
    const initialize = vi.fn();
    window.google = { accounts: { id: { initialize, renderButton: vi.fn() } } };
    const loginSpy = vi.spyOn(api, 'loginWithProvider').mockResolvedValue(null);
    vi.spyOn(api, 'getAuthError').mockReturnValue({ status: 409, code: 'OAUTH_EMAIL_IN_USE' });
    const onError = vi.fn();
    const { unmount } = render(
      <SocialAuthButtons
        mode="register"
        lang="en"
        acceptGuidelines
        googleClientId="web-1"
        onSuccess={vi.fn()}
        onError={onError}
      />
    );
    await waitFor(() => expect(initialize).toHaveBeenCalled());
    const config = initialize.mock.calls[0][0];
    await act(() => config.callback({ credential: 'google-credential' }));

    const [provider, params, options] = loginSpy.mock.calls[0];
    expect(provider).toBe('google');
    expect(params).toMatchObject({ idToken: 'google-credential', acceptGuidelines: true });
    expect(config.nonce).toBe(createHash('sha256').update(params.nonce).digest('hex'));
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/already exists/i));

    // A response that lands after the dialog closed must not sign anyone in.
    expect(options!.isCurrent!()).toBe(true);
    unmount();
    expect(options!.isCurrent!()).toBe(false);
  });

  it.each([
    ['en', /with apple/i, /with google/i, /unavailable/i],
    ['sv', /med apple/i, /med google/i, /inte tillgängligt/],
    ['fa', /با Apple/, /با Google/, /در دسترس نیست/],
  ] as const)('shows both %s buttons without client ids and explains a click', (lang, apple, google, message) => {
    const onError = vi.fn();
    render(<SocialAuthButtons mode="register" lang={lang} onSuccess={vi.fn()} onError={onError} />);
    fireEvent.click(screen.getByRole('button', { name: apple }));
    fireEvent.click(screen.getByRole('button', { name: google }));
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenNthCalledWith(1, expect.stringMatching(message));
    expect(onError).toHaveBeenNthCalledWith(2, expect.stringMatching(message));
    expect(document.querySelector('script[src*="accounts.google"], script[src*="appleid"]')).toBeNull();
  });

  it('hides both buttons inside the native app, where Google blocks embedded sign-in', () => {
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true });
    const { container } = render(
      <SocialAuthButtons
        mode="login"
        lang="en"
        googleClientId="web-1"
        appleClientId="se.tillsamanas.web"
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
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

    const age = screen.getByLabelText(/age/i);
    fireEvent.change(age, { target: { value: '15' } });
    fireEvent.blur(age);
    expect(screen.getByRole('alert')).toHaveTextContent('Age must be between 16 and 99.');
    fireEvent.change(age, { target: { value: '27' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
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
        weeklyDigest: false,
        acceptGuidelines: true,
      })
    );
  });

  it('prefills the name a provider shared and still asks for the age', () => {
    render(<OnboardingSteps lang="en" user={{ ...member, name: 'Sara Ahmadi', age: null }} onComplete={vi.fn()} />);
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Sara Ahmadi');
    expect(screen.getByLabelText(/age/i)).toHaveValue(null);
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();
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
    // The API refuses member data until onboarding is done, so none is asked for.
    expect(api.getInvites).not.toHaveBeenCalled();
    expect(api.getNearbyUsers).not.toHaveBeenCalled();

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
    await waitFor(() => expect(api.getInvites).toHaveBeenCalled());
    // Nearby is lazy-loaded only when entering /nearby
    expect(api.getNearbyUsers).not.toHaveBeenCalled();
    await act(async () => {
      await app.ensureNearbyLoaded();
    });
    expect(api.getNearbyUsers).toHaveBeenCalled();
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
