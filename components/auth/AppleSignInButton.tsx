'use client';

import React, { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { createOAuthNonce } from '@/lib/oauthNonce';
import type { Language } from '@/lib/i18n';
import type { User } from '@/lib/types';

declare global {
  interface Window {
    AppleID?: {
      auth?: {
        init: (config: {
          clientId: string;
          scope?: string;
          redirectURI: string;
          nonce: string;
          usePopup?: boolean;
        }) => void;
        signIn: () => Promise<{
          authorization?: { id_token?: string; code?: string };
          user?: {
            email?: string;
            name?: { firstName?: string; lastName?: string };
          };
        }>;
      };
    };
  }
}

const APPLE_JS_SCRIPT_ID = 'tillsamanas-apple-signin';
const APPLE_JS_SRC =
  'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';

interface AppleSignInButtonProps {
  mode: 'login' | 'register';
  lang: Language;
  acceptGuidelines?: boolean;
  disabled?: boolean;
  clientId?: string;
  onSuccess: (user: User, token: string, isNewUser?: boolean) => void;
  onError: (message: string) => void;
}

const COPY: Record<
  Language,
  {
    loginLabel: string;
    registerLabel: string;
    failed: string;
    mismatch: string;
    emailInUse: string;
    suspended: string;
    unavailable: string;
  }
> = {
  fa: {
    loginLabel: 'ادامه با Apple',
    registerLabel: 'ثبت‌نام با Apple',
    failed: 'ورود با Apple ناموفق بود. دوباره تلاش کنید.',
    mismatch: 'این ایمیل قبلاً به حساب Apple دیگری متصل شده است.',
    emailInUse: 'با این ایمیل قبلاً حساب ساخته شده است. با همان روش قبلی وارد شوید.',
    suspended: 'این حساب تعلیق شده است. ایمیل خود را بررسی کنید.',
    unavailable: 'ورود با Apple هم‌اکنون در دسترس نیست.',
  },
  sv: {
    loginLabel: 'Fortsätt med Apple',
    registerLabel: 'Registrera dig med Apple',
    failed: 'Inloggning med Apple misslyckades. Försök igen.',
    mismatch: 'Den här e-postadressen är kopplad till ett annat Apple-konto.',
    emailInUse: 'Det finns redan ett konto med den här e-postadressen. Logga in på samma sätt som tidigare.',
    suspended: 'Kontot är avstängt. Kontrollera din e-post.',
    unavailable: 'Logga in med Apple är inte tillgängligt just nu.',
  },
  en: {
    loginLabel: 'Continue with Apple',
    registerLabel: 'Sign up with Apple',
    failed: 'Sign in with Apple failed. Please try again.',
    mismatch: 'This email is already linked to a different Apple account.',
    emailInUse: 'An account with this email already exists. Sign in the way you did before.',
    suspended: 'This account is suspended. Check your email for details.',
    unavailable: 'Sign in with Apple is currently unavailable.',
  },
};

function ensureAppleScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.AppleID?.auth) return Promise.resolve(true);

  return new Promise((resolve) => {
    let script = document.getElementById(APPLE_JS_SCRIPT_ID) as HTMLScriptElement | null;
    const onLoad = () => resolve(Boolean(window.AppleID?.auth));
    const onError = () => {
      // A failed tag never fires again; drop it so the next click can retry.
      script?.remove();
      resolve(false);
    };

    if (!script) {
      script = document.createElement('script');
      script.id = APPLE_JS_SCRIPT_ID;
      script.src = APPLE_JS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
  });
}

/**
 * Optional Sign in with Apple button following Apple Human Interface Guidelines.
 * Without `NEXT_PUBLIC_APPLE_CLIENT_ID` (or `clientId`) a click reports that it is unavailable.
 */
export const AppleSignInButton: React.FC<AppleSignInButtonProps> = ({
  mode,
  lang,
  acceptGuidelines = false,
  disabled = false,
  clientId,
  onSuccess,
  onError,
}) => {
  const resolvedClientId = (clientId ?? process.env.NEXT_PUBLIC_APPLE_CLIENT_ID ?? '').trim();
  const [busy, setBusy] = useState(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!resolvedClientId) return;
    void ensureAppleScript();
  }, [resolvedClientId]);

  const copy = COPY[lang];

  const handleClick = async () => {
    if (busy || disabled) return;
    if (!resolvedClientId) {
      onError(copy.unavailable);
      return;
    }
    setBusy(true);
    try {
      const ready = await ensureAppleScript();
      if (!ready || !window.AppleID?.auth) {
        onError(copy.unavailable);
        return;
      }

      const redirectURI =
        (process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI || '').trim() || window.location.origin;

      const nonce = await createOAuthNonce();
      window.AppleID.auth.init({
        clientId: resolvedClientId,
        scope: 'name email',
        redirectURI,
        nonce: nonce.hashed,
        usePopup: true,
      });

      let response: Awaited<ReturnType<NonNullable<NonNullable<Window['AppleID']>['auth']>['signIn']>>;
      try {
        response = await window.AppleID.auth.signIn();
      } catch (err: unknown) {
        const errorCode =
          err && typeof err === 'object' && 'error' in err
            ? String((err as { error?: unknown }).error ?? '')
            : '';
        // User dismissed the Apple popup — do not display an error banner.
        if (errorCode === 'popup_closed_by_user' || errorCode === 'user_cancelled_authorize') {
          return;
        }
        onError(copy.failed);
        return;
      }

      const idToken = response?.authorization?.id_token;
      if (!idToken) {
        onError(copy.failed);
        return;
      }

      const first = response.user?.name?.firstName?.trim() || '';
      const last = response.user?.name?.lastName?.trim() || '';
      const combinedName = `${first} ${last}`.trim();

      const res = await api.loginWithProvider(
        'apple',
        {
          idToken,
          nonce: nonce.raw,
          ...(combinedName.length >= 2 ? { name: combinedName.slice(0, 80) } : {}),
          ...(acceptGuidelines ? { acceptGuidelines: true } : {}),
          lang,
        },
        { isCurrent: () => mountedRef.current }
      );
      if (!mountedRef.current) return;

      if (res) {
        onSuccess(res.user, res.token, res.isNewUser);
        return;
      }

      const err = api.getAuthError();
      if (err?.code === 'APPLE_ACCOUNT_MISMATCH') {
        onError(copy.mismatch);
      } else if (err?.code === 'OAUTH_EMAIL_IN_USE') {
        onError(copy.emailInUse);
      } else if (err?.code === 'ACCOUNT_SUSPENDED') {
        onError(copy.suspended);
      } else if (err?.code === 'APPLE_AUTH_UNAVAILABLE') {
        onError(copy.unavailable);
      } else {
        onError(api.getAuthTransportError() || copy.failed);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={disabled || busy}
      aria-busy={busy}
      onClick={() => void handleClick()}
      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#100d0c] px-4 py-2 text-[15px] font-semibold text-white transition hover:bg-[#231f1d] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 shrink-0 fill-current"
        aria-hidden="true"
      >
        <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
      </svg>
      <span>{mode === 'register' ? copy.registerLabel : copy.loginLabel}</span>
    </button>
  );
};
