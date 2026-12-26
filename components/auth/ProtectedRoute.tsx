'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Lock, LogIn, UserPlus } from '@/components/icons';
import { useApp } from '@/context/AppContext';
import { authHref, localeFromPathname } from '@/lib/routes';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isAuthLoading, openAuthModal, lang, t } = useApp();

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      // Keep the language of the screen the guest was on: `/sv/nearby` must send
      // a Swedish visitor to `/sv/auth/login`, not to the Persian form. Preserve
      // query params and hash so deep links survive sign-in.
      const loginPath = authHref(localeFromPathname(pathname), 'login');
      const fullPath = `${pathname}${window.location.search}${window.location.hash}`;
      router.replace(`${loginPath}?redirect=${encodeURIComponent(fullPath)}`);
    }
  }, [isAuthLoading, isAuthenticated, pathname, router]);

  if (isAuthLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        <span className="text-xs text-ink/70">
          {{ fa: 'در حال بررسی وضعیت حساب...', sv: 'Kontrollerar inloggning...', en: 'Checking authentication...' }[lang]}
        </span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-surface border border-line rounded-2xl p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[14px] border border-brand/25 bg-brand-wash text-brand">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-extrabold text-ink mb-2">
            {{ fa: 'نیاز به ورود به حساب کاربری', sv: 'Inloggning krävs', en: 'Authentication required' }[lang]}
          </h2>
          <p className="text-xs text-ink/70 leading-relaxed mb-6">
            {{
              fa: 'برای دسترسی به این بخش (افراد نزدیک، دعوت‌نامه‌ها، پیام‌های خصوصی و پروفایل)، لطفاً وارد حساب کاربری خود شوید یا ثبت‌نام کنید.',
              sv: 'Logga in eller skapa ett konto för att se personer nära dig, inbjudningar, privata meddelanden och din profil.',
              en: 'Please sign in or create an account to access nearby members, invitations, private messages, and your profile.',
            }[lang]}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => openAuthModal('login')}
              className="btn-primary flex-1 px-4 py-2.5 text-xs"
            >
              <LogIn className="w-4 h-4" />
              <span>{t.login}</span>
            </button>
            <button
              onClick={() => openAuthModal('register')}
              className="btn-ghost flex-1 px-4 py-2.5 text-xs"
            >
              <UserPlus className="w-4 h-4 text-brand" />
              <span>{t.register}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
