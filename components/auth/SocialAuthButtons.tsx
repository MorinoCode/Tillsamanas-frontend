'use client';

import React, { useSyncExternalStore } from 'react';
import { isNativeRuntime } from '@/lib/nativeRuntime';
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

const subscribeNoop = () => () => undefined;
const notNativeOnServer = () => false;

/**
 * Optional Apple and Google social sign-in / sign-up buttons.
 * A provider without a client id still shows its button; a click then explains
 * that it is not available yet. Renders nothing inside the native app: Google
 * blocks OAuth in embedded WebViews.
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
  const isNative = useSyncExternalStore(subscribeNoop, isNativeRuntime, notNativeOnServer);

  if (isNative) return null;

  return (
    <div className="mt-4 space-y-2.5">
      <div className="relative flex items-center justify-center">
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
        <span className="px-3 text-[11px] font-semibold text-ink/60">{DIVIDER_COPY[lang]}</span>
        <span className="h-px flex-1 bg-line" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2">
        <AppleSignInButton
          mode={mode}
          lang={lang}
          acceptGuidelines={acceptGuidelines}
          disabled={disabled}
          clientId={appleClientId}
          onSuccess={onSuccess}
          onError={onError}
        />
        <GoogleSignInButton
          mode={mode}
          lang={lang}
          acceptGuidelines={acceptGuidelines}
          disabled={disabled}
          clientId={googleClientId}
          onSuccess={onSuccess}
          onError={onError}
        />
      </div>
    </div>
  );
};
