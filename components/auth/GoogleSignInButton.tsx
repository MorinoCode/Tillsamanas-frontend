'use client';

import React, { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { Language } from '@/lib/i18n';
import type { User } from '@/lib/types';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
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
    suspended: string;
  }
> = {
  fa: {
    failed: 'ورود با گوگل ناموفق بود. دوباره تلاش کنید.',
    mismatch: 'این ایمیل قبلاً به حساب گوگل دیگری متصل شده است.',
    suspended: 'این حساب تعلیق شده است. ایمیل خود را بررسی کنید.',
  },
  sv: {
    failed: 'Google-inloggningen misslyckades. Försök igen.',
    mismatch: 'Den här e-postadressen är kopplad till ett annat Google-konto.',
    suspended: 'Kontot är avstängt. Kontrollera din e-post.',
  },
  en: {
    failed: 'Google sign-in failed. Please try again.',
    mismatch: 'This email is already linked to a different Google account.',
    suspended: 'This account is suspended. Check your email for details.',
  },
};

/**
 * Renders Google Identity Services sign-in button only when
 * `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (or `clientId` prop) is configured.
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

    const mountButton = () => {
      if (!active || !containerRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: resolvedClientId,
        callback: async ({ credential }) => {
          if (!active || !credential) return;
          const current = propsRef.current;
          const copy = COPY[current.lang];
          setBusy(true);
          try {
            const res = await api.loginWithGoogle(
              credential,
              current.acceptGuidelines ? true : undefined,
              current.lang
            );
            if (!active) return;
            if (res) {
              current.onSuccess(res.user, res.token, res.isNewUser);
              return;
            }
            const err = api.getAuthError();
            if (err?.code === 'GOOGLE_ACCOUNT_MISMATCH') {
              current.onError(copy.mismatch);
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
        locale: lang === 'sv' ? 'sv' : lang === 'fa' ? 'fa' : 'en',
        width: Math.min(340, containerRef.current.clientWidth || 320),
      });
    };

    if (window.google?.accounts?.id) {
      mountButton();
    } else {
      let script = document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = GIS_SCRIPT_ID;
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', mountButton);
      return () => {
        active = false;
        script?.removeEventListener('load', mountButton);
      };
    }

    return () => {
      active = false;
    };
  }, [lang, mode, resolvedClientId]);

  if (!resolvedClientId) return null;

  return (
    <div
      ref={containerRef}
      className={`flex min-h-11 items-center justify-center ${
        disabled || busy ? 'pointer-events-none opacity-60' : ''
      }`}
    />
  );
};
