import React from 'react';
import { renderToString } from 'react-dom/server';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import * as oauthNonce from '@/lib/oauthNonce';
import { AppleSignInButton } from '@/components/auth/AppleSignInButton';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';
import { LoginView } from '@/components/auth/LoginView';
import { RegisterView } from '@/components/auth/RegisterView';
import { AuthModal } from '@/components/app/modals/AuthModal';
import { Navbar } from '@/components/Navbar';
import { invokeReactHandler, member, renderWithApp } from './support/harness';
import { stubGuestBoundary, stubMemberBoundary } from './support/boundaries';

class InertObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

describe('Auth & Navbar component coverage', () => {
  const origAppleId = window.AppleID;
  const origGoogle = window.google;
  const origAppleEnv = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID;
  const origAppleRedirect = process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI;

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', InertObserver);
    vi.stubGlobal('IntersectionObserver', InertObserver);
    document.getElementById('tillsamanas-apple-signin')?.remove();
    document.getElementById('tillsamanas-google-gsi')?.remove();
    delete window.AppleID;
    delete window.google;
    delete process.env.NEXT_PUBLIC_APPLE_CLIENT_ID;
    delete process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI;
  });

  afterEach(() => {
    window.AppleID = origAppleId;
    window.google = origGoogle;
    if (origAppleEnv === undefined) delete process.env.NEXT_PUBLIC_APPLE_CLIENT_ID;
    else process.env.NEXT_PUBLIC_APPLE_CLIENT_ID = origAppleEnv;
    if (origAppleRedirect === undefined) delete process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI;
    else process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI = origAppleRedirect;
    document.getElementById('tillsamanas-apple-signin')?.remove();
    document.getElementById('tillsamanas-google-gsi')?.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('SocialAuthButtons', () => {
    it('uses the server snapshot during SSR rendering', () => {
      const html = renderToString(
        <SocialAuthButtons
          mode="login"
          lang="en"
          onSuccess={() => {}}
          onError={() => {}}
        />
      );
      expect(html).toContain('Continue with Apple');
      expect(html).toContain('Continue with Google');
    });
  });

  describe('AppleSignInButton', () => {
    it('loads the Apple script, handles script errors, reuses an existing script, and reports unavailable when auth is missing', async () => {
      const onSuccess = vi.fn();
      const onError = vi.fn();

      const { unmount } = render(
        <AppleSignInButton
          mode="login"
          lang="en"
          clientId="se.tillsamanas.web"
          onSuccess={onSuccess}
          onError={onError}
        />
      );

      // Effect injects the script tag once
      const script = document.getElementById('tillsamanas-apple-signin') as HTMLScriptElement;
      expect(script).toBeTruthy();

      // Clicking reuses the existing script element; dispatching error removes it and reports unavailable
      fireEvent.click(screen.getByRole('button', { name: /continue with apple/i }));
      await act(async () => {
        script.dispatchEvent(new Event('error'));
      });
      await waitFor(() =>
        expect(onError).toHaveBeenCalledWith('Sign in with Apple is currently unavailable.')
      );
      expect(document.getElementById('tillsamanas-apple-signin')).toBeNull();

      // Next click injects a fresh script; dispatching load without window.AppleID.auth resolves false
      onError.mockClear();
      fireEvent.click(screen.getByRole('button', { name: /continue with apple/i }));
      const retryScript = document.getElementById('tillsamanas-apple-signin') as HTMLScriptElement;
      expect(retryScript).toBeTruthy();
      await act(async () => {
        retryScript.dispatchEvent(new Event('load'));
      });
      await waitFor(() =>
        expect(onError).toHaveBeenCalledWith('Sign in with Apple is currently unavailable.')
      );

      unmount();
    });

    it('handles undefined window inside ensureAppleScript and guards disabled clicks', async () => {
      const onError = vi.fn();
      const { rerender } = render(
        <AppleSignInButton
          mode="login"
          lang="en"
          disabled
          clientId="se.tillsamanas.web"
          onSuccess={vi.fn()}
          onError={onError}
        />
      );

      const btn = screen.getByRole('button', { name: /continue with apple/i });
      // Invoke handler directly while disabled to cover the guard
      await act(async () => {
        invokeReactHandler(btn, 'onClick');
      });
      expect(onError).not.toHaveBeenCalled();

      // Enable and temporarily hide window during the synchronous call to ensureAppleScript
      rerender(
        <AppleSignInButton
          mode="login"
          lang="en"
          clientId="se.tillsamanas.web"
          onSuccess={vi.fn()}
          onError={onError}
        />
      );
      const savedWindow = globalThis.window;
      let reads = 0;
      await act(async () => {
        Object.defineProperty(globalThis, 'window', {
          get() {
            reads += 1;
            // React's getCurrentEventPriority reads window.event on setBusy(true);
            // the very next access is `typeof window === 'undefined'` in ensureAppleScript.
            return reads === 1 ? savedWindow : undefined;
          },
          configurable: true,
        });
        try {
          invokeReactHandler(btn, 'onClick');
        } finally {
          Object.defineProperty(globalThis, 'window', {
            value: savedWindow,
            configurable: true,
            writable: true,
          });
        }
      });
      await waitFor(() =>
        expect(onError).toHaveBeenCalledWith('Sign in with Apple is currently unavailable.')
      );
    });

    it('handles signIn cancellations, errors, missing idToken, short name, acceptGuidelines, unmount mid-flight, and API error codes', async () => {
      const onSuccess = vi.fn();
      const onError = vi.fn();
      const signIn = vi.fn();
      const init = vi.fn();
      window.AppleID = { auth: { init, signIn } };

      const { unmount } = render(
        <AppleSignInButton
          mode="register"
          lang="en"
          acceptGuidelines
          clientId="se.tillsamanas.web"
          onSuccess={onSuccess}
          onError={onError}
        />
      );

      const btn = screen.getByRole('button', { name: /sign up with apple/i });

      // 1. popup_closed_by_user -> silent
      signIn.mockRejectedValueOnce({ error: 'popup_closed_by_user' });
      fireEvent.click(btn);
      await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
      expect(onError).not.toHaveBeenCalled();

      // 2. user_cancelled_authorize -> silent
      signIn.mockRejectedValueOnce({ error: 'user_cancelled_authorize' });
      fireEvent.click(btn);
      await waitFor(() => expect(signIn).toHaveBeenCalledTimes(2));
      expect(onError).not.toHaveBeenCalled();

      // 3. object error with undefined error field -> failed
      signIn.mockRejectedValueOnce({ error: undefined });
      fireEvent.click(btn);
      await waitFor(() =>
        expect(onError).toHaveBeenCalledWith('Sign in with Apple failed. Please try again.')
      );

      // 4. non-object error -> failed
      onError.mockClear();
      signIn.mockRejectedValueOnce('boom');
      fireEvent.click(btn);
      await waitFor(() =>
        expect(onError).toHaveBeenCalledWith('Sign in with Apple failed. Please try again.')
      );

      // 5. missing id_token -> failed
      onError.mockClear();
      signIn.mockResolvedValueOnce({ authorization: {} });
      fireEvent.click(btn);
      await waitFor(() =>
        expect(onError).toHaveBeenCalledWith('Sign in with Apple failed. Please try again.')
      );

      // 6. All backend auth error codes + transport error + generic fallback
      const loginSpy = vi.spyOn(api, 'loginWithProvider').mockResolvedValue(null);
      const authErrSpy = vi.spyOn(api, 'getAuthError');
      const transportErrSpy = vi.spyOn(api, 'getAuthTransportError').mockReturnValue(null);

      const errorCases: Array<[string | null, string | null, string]> = [
        ['APPLE_ACCOUNT_MISMATCH', null, 'This email is already linked to a different Apple account.'],
        ['OAUTH_EMAIL_IN_USE', null, 'An account with this email already exists. Sign in the way you did before.'],
        ['ACCOUNT_SUSPENDED', null, 'This account is suspended. Check your email for details.'],
        ['APPLE_AUTH_UNAVAILABLE', null, 'Sign in with Apple is currently unavailable.'],
        ['UNKNOWN', 'Backend unreachable', 'Backend unreachable'],
        ['UNKNOWN', null, 'Sign in with Apple failed. Please try again.'],
      ];

      for (const [code, transport, expected] of errorCases) {
        onError.mockClear();
        signIn.mockResolvedValueOnce({ authorization: { id_token: 'apple-tok' } });
        authErrSpy.mockReturnValue(code ? { status: 400, code } : null);
        transportErrSpy.mockReturnValue(transport);
        fireEvent.click(btn);
        await waitFor(() => expect(onError).toHaveBeenCalledWith(expected));
      }

      // Confirm acceptGuidelines was sent and short/empty name was omitted
      expect(loginSpy).toHaveBeenCalledWith(
        'apple',
        expect.objectContaining({
          idToken: 'apple-tok',
          acceptGuidelines: true,
          lang: 'en',
        }),
        expect.any(Object)
      );
      expect(loginSpy.mock.calls[0][1]).not.toHaveProperty('name');

      // 7. Unmount while loginWithProvider is pending -> isCurrent() false and skips callbacks
      let resolveLogin!: (v: { user: typeof member; token: string; isNewUser: boolean } | null) => void;
      const pending = new Promise<{ user: typeof member; token: string; isNewUser: boolean } | null>((r) => {
        resolveLogin = r;
      });
      signIn.mockResolvedValueOnce({ authorization: { id_token: 'apple-tok-2' } });
      loginSpy.mockReturnValueOnce(pending);
      onSuccess.mockClear();
      onError.mockClear();
      fireEvent.click(btn);
      await waitFor(() => expect(loginSpy).toHaveBeenCalledTimes(errorCases.length + 1));
      const guard = loginSpy.mock.calls[errorCases.length][2];
      expect(guard?.isCurrent?.()).toBe(true);
      unmount();
      expect(guard?.isCurrent?.()).toBe(false);
      await act(async () => {
        resolveLogin({ user: member, token: 'tok', isNewUser: false });
      });
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
    });
  });

  describe('GoogleSignInButton', () => {
    it('injects the GSI script, removes on error, reuses existing script, and mounts on load', async () => {
      const initialize = vi.fn();
      const renderButton = vi.fn();

      const { unmount } = render(
        <GoogleSignInButton
          mode="login"
          lang="en"
          disabled
          clientId="google-client-id"
          onSuccess={vi.fn()}
          onError={vi.fn()}
        />
      );

      const script = document.getElementById('tillsamanas-google-gsi') as HTMLScriptElement;
      expect(script).toBeTruthy();

      // Error removes the failed script tag
      await act(async () => {
        script.dispatchEvent(new Event('error'));
      });
      expect(document.getElementById('tillsamanas-google-gsi')).toBeNull();
      unmount();

      // Existing script in DOM is reused and load triggers mountButton
      const existing = document.createElement('script');
      existing.id = 'tillsamanas-google-gsi';
      document.head.appendChild(existing);

      const view2 = render(
        <GoogleSignInButton
          mode="login"
          lang="en"
          clientId="google-client-id"
          onSuccess={vi.fn()}
          onError={vi.fn()}
        />
      );

      // Fire load before window.google exists -> covers early exit in mountButton
      await act(async () => {
        existing.dispatchEvent(new Event('load'));
      });
      expect(initialize).not.toHaveBeenCalled();

      // Now attach window.google and fire load -> mounts login button
      window.google = { accounts: { id: { initialize, renderButton } } };
      await act(async () => {
        existing.dispatchEvent(new Event('load'));
      });
      await waitFor(() => expect(renderButton).toHaveBeenCalled());
      expect(renderButton).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining({ text: 'continue_with' })
      );

      view2.unmount();
    });

    it('handles missing credential, success, all error codes, and unmount during login', async () => {
      let capturedCallback: ((resp: { credential?: string }) => Promise<void> | void) | null = null;
      const initialize = vi.fn((cfg: { callback: (resp: { credential?: string }) => void }) => {
        capturedCallback = cfg.callback;
      });
      window.google = { accounts: { id: { initialize, renderButton: vi.fn() } } };

      const onSuccess = vi.fn();
      const onError = vi.fn();
      const loginSpy = vi.spyOn(api, 'loginWithProvider');
      const authErrSpy = vi.spyOn(api, 'getAuthError');
      const transportErrSpy = vi.spyOn(api, 'getAuthTransportError').mockReturnValue(null);

      const { unmount } = render(
        <GoogleSignInButton
          mode="login"
          lang="en"
          clientId="google-client-id"
          onSuccess={onSuccess}
          onError={onError}
        />
      );

      await waitFor(() => expect(capturedCallback).not.toBeNull());

      // Missing credential -> returns early
      await act(async () => {
        await capturedCallback!({});
      });
      expect(loginSpy).not.toHaveBeenCalled();

      // Success path without acceptGuidelines
      loginSpy.mockResolvedValueOnce({ user: member, token: 'g-tok', isNewUser: false });
      await act(async () => {
        await capturedCallback!({ credential: 'cred-1' });
      });
      expect(onSuccess).toHaveBeenCalledWith(member, 'g-tok', false);
      expect(loginSpy).toHaveBeenLastCalledWith(
        'google',
        expect.objectContaining({ idToken: 'cred-1', lang: 'en' }),
        expect.any(Object)
      );

      // Error branches
      const cases: Array<[string, string | null, string]> = [
        ['GOOGLE_ACCOUNT_MISMATCH', null, 'This email is already linked to a different Google account.'],
        ['ACCOUNT_SUSPENDED', null, 'This account is suspended. Check your email for details.'],
        ['UNKNOWN', 'Gateway offline', 'Gateway offline'],
        ['UNKNOWN', null, 'Google sign-in failed. Please try again.'],
      ];
      for (const [code, transport, expected] of cases) {
        onError.mockClear();
        loginSpy.mockResolvedValueOnce(null);
        authErrSpy.mockReturnValue({ status: 400, code });
        transportErrSpy.mockReturnValue(transport);
        await act(async () => {
          await capturedCallback!({ credential: 'cred-err' });
        });
        expect(onError).toHaveBeenCalledWith(expected);
      }

      // Unmount while loginWithProvider is in flight
      let resolvePending!: (v: { user: typeof member; token: string; isNewUser: boolean } | null) => void;
      loginSpy.mockReturnValueOnce(
        new Promise((r) => {
          resolvePending = r;
        })
      );
      onSuccess.mockClear();
      onError.mockClear();
      let cbPromise!: Promise<void> | void;
      await act(async () => {
        cbPromise = capturedCallback!({ credential: 'cred-pending' });
      });
      const guard = loginSpy.mock.calls[loginSpy.mock.calls.length - 1][2];
      expect(guard?.isCurrent?.()).toBe(true);
      unmount();
      expect(guard?.isCurrent?.()).toBe(false);
      await act(async () => {
        resolvePending({ user: member, token: 'tok-late', isNewUser: false });
        await cbPromise;
      });
      expect(onSuccess).not.toHaveBeenCalled();

      // Also cover aborting mountButton if unmounted while createOAuthNonce is pending
      let resolveNonce!: (v: { raw: string; hashed: string }) => void;
      vi.spyOn(oauthNonce, 'createOAuthNonce').mockReturnValueOnce(
        new Promise((r) => {
          resolveNonce = r;
        })
      );
      initialize.mockClear();
      const view3 = render(
        <GoogleSignInButton
          mode="login"
          lang="en"
          clientId="google-client-id"
          onSuccess={vi.fn()}
          onError={vi.fn()}
        />
      );
      view3.unmount();
      await act(async () => {
        resolveNonce({ raw: 'raw', hashed: 'hashed' });
      });
      expect(initialize).not.toHaveBeenCalled();
    });
  });

  describe('AuthModal, LoginView, RegisterView social auth success & Navbar profile link', () => {
    it('completes social auth in AuthModal, LoginView (including fa terms), and RegisterView', async () => {
      process.env.NEXT_PUBLIC_APPLE_CLIENT_ID = 'se.tillsamanas.web';
      window.AppleID = {
        auth: {
          init: vi.fn(),
          signIn: vi.fn().mockResolvedValue({
            authorization: { id_token: 'apple-id-tok' },
          }),
        },
      };
      vi.spyOn(api, 'loginWithProvider').mockResolvedValue({
        user: member,
        token: 'social-tok',
        isNewUser: false,
      });

      // 1. AuthModal social onSuccess closes modal and notifies parent
      const onSuccess = vi.fn();
      const onClose = vi.fn();
      const modalView = render(
        <AuthModal isOpen initialMode="login" lang="en" onClose={onClose} onSuccess={onSuccess} />
      );
      fireEvent.click(screen.getByRole('button', { name: /continue with apple/i }));
      await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(member, 'social-tok', false));
      expect(onClose).toHaveBeenCalled();
      modalView.unmount();

      // 2. LoginView in Persian & Swedish (covers fa/sv Terms link + social onSuccess)
      stubGuestBoundary();
      const loginViewSv = await renderWithApp(<LoginView />, { pathname: '/sv/auth/login' });
      expect(screen.getByRole('link', { name: 'Användarvillkor' })).toBeInTheDocument();
      loginViewSv.unmount();

      stubGuestBoundary();
      const loginView = await renderWithApp(<LoginView />, { pathname: '/auth/login' });
      expect(screen.getByRole('link', { name: 'شرایط استفاده' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /ادامه با Apple/i }));
      await waitFor(() => expect(api.loginWithProvider).toHaveBeenCalledTimes(2));
      loginView.unmount();

      // 3. RegisterView social onSuccess
      stubGuestBoundary();
      const registerView = await renderWithApp(<RegisterView />, { pathname: '/en/auth/register' });
      fireEvent.click(screen.getByRole('button', { name: /sign up with apple/i }));
      await waitFor(() => expect(api.loginWithProvider).toHaveBeenCalledTimes(3));
      registerView.unmount();
    });

    it('closes the Navbar profile dropdown when clicking My Events', async () => {
      stubMemberBoundary();
      await renderWithApp(<Navbar />, { pathname: '/en/events' });

      const trigger = await screen.findByRole('button', { name: /Sara/i });
      fireEvent.click(trigger);
      const myEventsLink = screen.getByRole('link', { name: 'My events' });
      expect(myEventsLink).toBeInTheDocument();
      fireEvent.click(myEventsLink);
      await waitFor(() =>
        expect(screen.queryByRole('link', { name: 'My events' })).not.toBeInTheDocument()
      );
    });
  });
});
