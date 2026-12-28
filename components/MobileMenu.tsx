'use client';

import React from 'react';
import Link from 'next/link';
import {
  User as UserIcon,
  LogOut,
  Calendar,
  Compass,
  Mail,
  MessageCircle,
  HelpCircle,
  Sparkles,
} from '@/components/icons';
import { localizedHref, pathWithoutLocale } from '@/lib/routes';

interface MobileMenuProps {
  lang: 'fa' | 'sv' | 'en';
  t: (typeof import('@/lib/i18n').DICTIONARY)['fa'];
  isAuthenticated: boolean;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobileMenuButtonRef: React.RefObject<HTMLButtonElement>;
  openAuthModal: (mode: 'login' | 'register') => void;
  pendingInvitesCount: number;
  unreadMessagesCount: number;
  handleLogout: () => Promise<boolean>;
  router: ReturnType<typeof import('next/navigation').useRouter>;
  pathname: string;
}

const isActiveHref = (pathname: string, href: string) => {
  const target = href.split('#')[0];
  if (target === '/') return false;
  const normalized = pathWithoutLocale(pathname);
  return normalized === target || normalized.startsWith(`${target}/`);
};

export const MobileMenu: React.FC<MobileMenuProps> = ({
  lang,
  t,
  isAuthenticated,
  mobileMenuOpen,
  setMobileMenuOpen,
  openAuthModal,
  pendingInvitesCount,
  unreadMessagesCount,
  handleLogout,
  router,
  pathname,
}) => {
  const authenticatedNavLinks = [
    { href: '/events', label: t.events, icon: Calendar, badge: 0 },
    { href: '/nearby', label: t.nearby, icon: Compass, badge: 0 },
    { href: '/my-events', label: t.myEvents, icon: Calendar, badge: 0 },
    {
      href: '/invites',
      label: t.invites,
      icon: Mail,
      badge: pendingInvitesCount,
    },
    {
      href: '/chat',
      label: t.chat,
      icon: MessageCircle,
      badge: unreadMessagesCount,
    },
  ];

  const guestNavLinks = [
    { href: '/events', label: t.events, icon: Calendar, badge: 0 },
    { href: '/nearby', label: t.nearby, icon: Compass, badge: 0 },
    { href: '/#how', label: t.howItWorks, icon: Sparkles, badge: 0 },
    { href: '/#faq', label: t.faq, icon: HelpCircle, badge: 0 },
  ];

  const navLinks = isAuthenticated ? authenticatedNavLinks : guestNavLinks;

  if (!mobileMenuOpen) return null;

  return (
    <div
      id="mobile-menu"
      className="flex animate-fade-in flex-col gap-1 border-b border-[#152420]/10 bg-[#f4ece5]/95 p-4 text-sm text-[#152420]/85 shadow-xl backdrop-blur-xl lg:hidden"
    >
      {navLinks.map((item) => {
        const active = isActiveHref(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={localizedHref(lang, item.href)}
            onClick={() => setMobileMenuOpen(false)}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 items-center justify-between rounded-2xl px-3.5 py-2.5 font-bold transition-colors ${
              active
                ? 'bg-[#c8101a]/10 text-[#c8101a]'
                : 'text-[#152420]/80 hover:bg-[#152420]/5 hover:text-[#c8101a]'
            }`}
          >
            <span>{item.label}</span>
            {item.badge && item.badge > 0 ? (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#c8101a] px-1.5 text-[10px] font-bold text-white">
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}

      {isAuthenticated ? (
        <>
          <Link
            href={localizedHref(lang, '/profile')}
            onClick={() => setMobileMenuOpen(false)}
            className="flex min-h-11 items-center gap-2 rounded-2xl px-3.5 py-2.5 font-bold text-[#152420] hover:bg-[#152420]/5"
          >
            <UserIcon className="h-4 w-4 text-[#c8101a]" aria-hidden="true" />
            <span>{t.profileTitle}</span>
          </Link>

          <button
            onClick={async () => {
              setMobileMenuOpen(false);
              if (await handleLogout()) router.push(localizedHref(lang, '/'));
            }}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#c8101a]/25 bg-[#c8101a]/10 py-2.5 text-xs font-bold text-[#c8101a] transition hover:bg-[#c8101a]/15"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.logout}</span>
          </button>
        </>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              openAuthModal('login');
            }}
            className="min-h-11 flex-1 rounded-full border border-[#152420]/15 bg-white/70 py-2.5 text-xs font-bold text-[#152420] transition hover:border-[#c8101a]/35 hover:text-[#c8101a]"
          >
            {t.login}
          </button>
          <button
            onClick={() => {
              setMobileMenuOpen(false);
              openAuthModal('register');
            }}
            className="min-h-11 flex-1 rounded-full bg-[#c8101a] py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_-10px_rgba(200,16,26,0.7)] transition hover:bg-[#a90c15]"
          >
            {t.register}
          </button>
        </div>
      )}
    </div>
  );
};
