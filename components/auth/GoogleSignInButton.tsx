'use client';

import React, { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { createOAuthNonce } from '@/lib/oauthNonce';
import type { Language } from '@/lib/i18n';
import type { User } from '@/lib/types';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            nonce: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              locale?: string;
            }
          ) => void;
        };
      };
    };
  }
}

const GIS_SCRIPT_ID = 'tillsamanas-google-gsi';

interface GoogleSignInButtonProps {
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
    failed: string;
    mismatch: string;
    emailInUse: string;
    suspended: string;
    unavailable: string;
    loginLabel: string;
    registerLabel: string;
  }
> = {
  fa: {
    failed: 'ورود با گوگل ناموفق بود. دوباره تلاش کنید.',
    mismatch: 'این ایمیل قبلاً به حساب گوگل دیگری متصل شده است.',
    emailInUse: 'با این ایمیل قبلاً حساب ساخته شده است. با همان روش قبلی وارد شوید.',
    suspended: 'این حساب تعلیق شده است. ایمیل خود را بررسی کنید.',
    unavailable: 'ورود با گوگل هم‌اکنون در دسترس نیست.',
    loginLabel: 'ادامه با Google',
    registerLabel: 'ثبت‌نام با Google',
  },
  sv: {
    failed: 'Google-inloggningen misslyckades. Försök igen.',
    mismatch: 'Den här e-postadressen är kopplad till ett annat Google-konto.',
    emailInUse: 'Det finns redan ett konto med den här e-postadressen. Logga in på samma sätt som tidigare.',
    suspended: 'Kontot är avstängt. Kontrollera din e-post.',
    unavailable: 'Logga in med Google är inte tillgängligt just nu.',
    loginLabel: 'Fortsätt med Google',
    registerLabel: 'Registrera dig med Google',
  },
  en: {
    failed: 'Google sign-in failed. Please try again.',
    mismatch: 'This email is already linked to a different Google account.',
    emailInUse: 'An account with this email already exists. Sign in the way you did before.',
    suspended: 'This account is suspended. Check your email for details.',
    unavailable: 'Sign in with Google is currently unavailable.',
    loginLabel: 'Continue with Google',
    registerLabel: 'Sign up with Google',
  },
};

/**
 * Renders the Google Identity Services button. Google only draws it for a real
 * client id, so without `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (or `clientId`) a plain
 * stand-in is shown whose click reports that sign-in is unavailable.
 * New accounts created via Google proceed straight into onboarding to supply
 * any missing required fields (name, age, city, interests, guidelines).
 */
export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  mode,
  lang,
  acceptGuidelines = false,
  disabled = false,
  clientId,
  onSuccess,
  onError,
}) => {
  const resolvedClientId = (clientId ?? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '').trim();
  const containerRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const propsRef = useRef({ mode, lang, acceptGuidelines, onSuccess, onError });
  propsRef.current = { mode, lang, acceptGuidelines, onSuccess, onError };

  useEffect(() => {
    if (!resolvedClientId) return;
    let active = true;

    const mountButton = async () => {
      const nonce = await createOAuthNonce();
      if (!active || !containerRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: resolvedClientId,
        nonce: nonce.hashed,
        callback: async ({ credential }) => {
          if (!active || !credential) return;
          const current = propsRef.current;
          const copy = COPY[current.lang];
          setBusy(true);
          try {
            const res = await api.loginWithProvider(
              'google',
              {
                idToken: credential,
                nonce: nonce.raw,
                ...(current.acceptGuidelines ? { acceptGuidelines: true } : {}),
                lang: current.lang,
              },
              { isCurrent: () => active }
            );
            if (!active) return;
            if (res) {
              current.onSuccess(res.user, res.token, res.isNewUser);
              return;
            }
            const err = api.getAuthError();
            if (err?.code === 'GOOGLE_ACCOUNT_MISMATCH') {
              current.onError(copy.mismatch);
            } else if (err?.code === 'OAUTH_EMAIL_IN_USE') {
              current.onError(copy.emailInUse);
            } else if (err?.code === 'ACCOUNT_SUSPENDED') {
              current.onError(copy.suspended);
            } else {
              current.onError(api.getAuthTransportError() || copy.failed);
            }
          } finally {
            if (active) setBusy(false);
          }
        },
      });
      containerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: mode === 'register' ? 'signup_with' : 'continue_with',
        locale: lang,
        width: Math.min(340, containerRef.current.clientWidth || 320),
      });
    };

    const onLoad = () => void mountButton();
    if (window.google?.accounts?.id) {
      onLoad();
    } else {
      let script = document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = GIS_SCRIPT_ID;
        // `locale` on the button only applies when the library is loaded with hl.
        script.src = `https://accounts.google.com/gsi/client?hl=${lang}`;
        script.async = true;
        script.defer = true;
        // A failed tag never fires again; drop it so the next mount can retry.
        script.addEventListener('error', () => script?.remove(), { once: true });
        document.head.appendChild(script);
      }
      script.addEventListener('load', onLoad);
      return () => {
        active = false;
        script?.removeEventListener('load', onLoad);
      };
    }

    return () => {
      active = false;
    };
  }, [lang, mode, resolvedClientId]);

  if (!resolvedClientId) {
    const copy = COPY[lang];
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => onError(copy.unavailable)}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-[15px] font-semibold text-[#1f1f1f] transition hover:bg-[#f7f7f7] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <svg viewBox="0 0 48 48" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        <span>{mode === 'register' ? copy.registerLabel : copy.loginLabel}</span>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`flex min-h-11 items-center justify-center ${
        disabled || busy ? 'pointer-events-none opacity-60' : ''
      }`}
    />
  );
};
