'use client';

import React from 'react';
import type { Language } from '@/lib/i18n';
import type { User } from '@/lib/types';
import { AppleSignInButton } from './AppleSignInButton';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SocialAuthButtonsProps {
  mode: 'login' | 'register';
  lang: Language;
  acceptGuidelines?: boolean;
  disabled?: boolean;
  googleClientId?: string;
  appleClientId?: string;
  onSuccess: (user: User, token: string, isNewUser?: boolean) => void;
  onError: (message: string) => void;
}

const DIVIDER_COPY: Record<Language, string> = {
  fa: 'یا ادامه با',
  sv: 'eller fortsätt med',
  en: 'or continue with',
};

/**
 * Optional Apple and Google social sign-in / sign-up buttons.
 * Renders nothing when neither provider is configured in environment variables.
 */
export const SocialAuthButtons: React.FC<SocialAuthButtonsProps> = ({
  mode,
  lang,
  acceptGuidelines = false,
  disabled = false,
  googleClientId,
  appleClientId,
  onSuccess,
  onError,
}) => {
  const hasGoogle = Boolean((googleClientId ?? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '').trim());
  const hasApple = Boolean((appleClientId ?? process.env.NEXT_PUBLIC_APPLE_CLIENT_ID ?? '').trim());

  if (!hasGoogle && !hasApple) return null;

  return (
    <div className="mt-4 space-y-2.5">
      <div className="relative flex items-center justify-center">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <span className="px-3 text-[11px] font-semibold text-ink/60">{DIVIDER_COPY[lang]}</span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2">
        {hasApple && (
          <AppleSignInButton
            mode={mode}
            lang={lang}
            acceptGuidelines={acceptGuidelines}
            disabled={disabled}
            clientId={appleClientId}
            onSuccess={onSuccess}
            onError={onError}
          />
        )}
        {hasGoogle && (
          <GoogleSignInButton
            mode={mode}
            lang={lang}
            acceptGuidelines={acceptGuidelines}
            disabled={disabled}
            clientId={googleClientId}
            onSuccess={onSuccess}
            onError={onError}
          />
        )}
      </div>
    </div>
  );
};
