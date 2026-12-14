'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Menu,
  X,
  Plus,
  Mail,
  MessageCircle,
  User as UserIcon,
  LogOut,
  Calendar,
  Compass,
  CheckCircle,
  Info,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BrandMark } from '@/components/ui/BrandMark';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { LANGUAGES, languageSwitchHref, localizedHref } from '@/lib/routes';
import { COUNTRY_LABEL } from '@/lib/i18n';

const LANGUAGE_LABEL: Record<string, string> = {
  fa: 'فارسی',
  sv: 'Svenska',
  en: 'English',
};

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const {
    lang,
    t,
    currentUser,
    isAuthenticated,
    pendingInvitesCount,
    unreadMessagesCount,
    setNotificationsPanelOpen,
    openAuthModal,
    openCreateEvent,
    handleLogout,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  // The query string is read after mount so the server and client render the
  // same href; a reset token or login redirect then survives a language switch.
  const [search, setSearch] = useState('');

  const authenticatedNavLinks = [
    { href: '/events', label: t.events, icon: Calendar, badge: 0 },
    { href: '/nearby', label: t.nearby, icon: Compass, badge: 0 },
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
    { href: '/#about', label: t.aboutUs, icon: Info, badge: 0 },
    { href: '/#how', label: t.howItWorks, icon: Sparkles, badge: 0 },
    { href: '/#faq', label: t.faq, icon: HelpCircle, badge: 0 },
  ];

  const navLinks = isAuthenticated ? authenticatedNavLinks : guestNavLinks;

  // The profile disclosure closes on Escape and on any click outside it, and
  // Escape returns focus to the trigger so keyboard users are not stranded.
  useEffect(() => {
    if (!profileDropdownOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setProfileDropdownOpen(false);
      profileButtonRef.current?.focus();
    };
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (profileMenuRef.current?.contains(target)) return;
      if (profileButtonRef.current?.contains(target)) return;
      setProfileDropdownOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [profileDropdownOpen]);

  // A route change always closes the menus.
  useEffect(() => {
    setProfileDropdownOpen(false);
    setMobileMenuOpen(false);
    setSearch(window.location.search);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileMenuOpen(false);
      mobileMenuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const isActiveHref = (href: string) => {
    const target = href.split('#')[0];
    if (target === '/') return false;
    return pathname === target || pathname.endsWith(target) || pathname.startsWith(`${target}/`);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Brand */}
        <Link
          href={localizedHref(lang, isAuthenticated ? '/events' : '/')}
          className="flex min-h-11 items-center gap-2.5"
        >
          <BrandMark className="h-9 w-9 shrink-0" />
          <span className="sr-only sm:hidden">{t.appName}</span>
          <span className="hidden flex-col leading-none sm:flex">
            <span className="text-[15px] font-extrabold tracking-tight text-ink">{t.appName}</span>
            <span className="mt-1.5 text-[8px] font-bold uppercase tracking-[0.26em] text-ink/70">
              Tillsammans · SE
            </span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav aria-label={t.mainNavigation} className="hidden items-center gap-6 lg:flex">
          {navLinks.map((item) => {
            const active = isActiveHref(item.href);
            return (
              <Link
                key={item.href}
                href={localizedHref(lang, item.href)}
                aria-current={active ? 'page' : undefined}
                className={`group relative inline-flex items-center gap-1.5 border-b-2 py-1.5 text-[12px] font-bold transition ${
                  active
                    ? 'border-brand text-brand'
                    : 'border-transparent text-ink/70 hover:border-ink/20 hover:text-ink'
                }`}
              >
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-[4px] bg-brand px-1 text-[9px] font-bold text-paper">
                    <span className="sr-only">{t.unreadBadge}</span>
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {isAuthenticated && (
            <button
              onClick={openCreateEvent}
              className="hidden items-center gap-1.5 rounded-[8px] border border-saffron/45 bg-saffron/10 px-3 py-1.5 text-[11px] font-bold text-saffron-ink transition hover:bg-saffron/20 lg:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'fa' ? 'ایجاد ایونت' : t.hostEvent}</span>
            </button>
          )}

          {/* Language switcher: real URLs, so the choice survives reload and is
              shareable/indexable instead of living in React state. */}
          <nav aria-label={t.languageSwitcher} className="flex shrink-0 items-center gap-0.5 rounded-[8px] border border-line bg-surface p-0.5 text-[10px]">
            {LANGUAGES.map((l) => (
              <Link
                key={l}
                href={languageSwitchHref(pathname, l, search)}
                hrefLang={l}
                lang={l}
                aria-current={lang === l ? 'true' : undefined}
                className={`inline-flex min-h-11 min-w-10 items-center justify-center rounded-[6px] px-2 py-1 font-bold uppercase tracking-wide transition ${
                  lang === l ? 'bg-ink text-paper' : 'text-ink/65 hover:text-ink'
                }`}
              >
                {l}
                {/* The visible code stays in the accessible name (WCAG 2.5.3). */}
                <span className="sr-only">{` — ${LANGUAGE_LABEL[l]}`}</span>
              </Link>
            ))}
          </nav>

          <NotificationBell onOpen={() => setProfileDropdownOpen(false)} />

          {isAuthenticated ? (
            <div className="relative">
              <button
                ref={profileButtonRef}
                type="button"
                onClick={() => {
                  setNotificationsPanelOpen(false);
                  setProfileDropdownOpen((open) => !open);
                }}
                aria-haspopup="true"
                aria-expanded={profileDropdownOpen}
                aria-controls={profileDropdownOpen ? 'profile-disclosure' : undefined}
                aria-label={`${t.profileMenu} — ${currentUser.name}`}
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface py-1 pe-2.5 ps-1 text-xs font-semibold text-ink transition hover:bg-raised"
              >
                {/* 28 CSS px: ask the optimizer for 56w so a retina screen is
                    sharp and a 1x screen never downloads the 600px original. */}
                <Image
                  src={currentUser.avatarUrl || '/assets/images/avatar-placeholder.png'}
                  alt=""
                  width={28}
                  height={28}
                  sizes="28px"
                  className="h-7 w-7 rounded-full border border-brand/40 object-cover"
                />
                <span className="hidden max-w-[90px] truncate sm:inline">{currentUser.name}</span>
              </button>

              {profileDropdownOpen && (
                <div
                  id="profile-disclosure"
                  ref={profileMenuRef}
                  className="absolute end-0 z-50 mt-2 w-52 animate-scale-up rounded-2xl border border-line bg-surface p-1.5 text-xs shadow-xl"
                >
                  <div className="mb-1 border-b border-line p-2.5">
                    <div className="flex items-center gap-1 font-bold text-ink">
                      <span>{currentUser.name}</span>
                      {currentUser.isVerified && (
                        <CheckCircle className="h-3.5 w-3.5 fill-lapis text-lapis" aria-hidden="true" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-ink/70">
                      {currentUser.city
                        ? `${currentUser.city}, ${COUNTRY_LABEL[lang]}`
                        : lang === 'fa'
                          ? 'شهر نامعلوم'
                          : lang === 'sv'
                            ? 'Okänd stad'
                            : 'City not set'}
                    </div>
                  </div>

                  <Link
                    href={localizedHref(lang, '/profile')}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-ink/75 transition hover:bg-raised hover:text-ink"
                  >
                    <UserIcon className="h-4 w-4 text-brand" aria-hidden="true" />
                    <span>{t.profileTitle}</span>
                  </Link>

                  <button
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      if (await handleLogout()) router.push(localizedHref(lang, '/'));
                    }}
                    className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-xl border-t border-line px-3 py-2 pt-2 text-berry transition hover:bg-berry/10"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{t.logout}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => openAuthModal('login')}
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[8px] border border-line bg-surface px-3.5 py-2 text-[11px] font-bold text-ink/80 transition hover:bg-raised hover:text-ink"
              >
                {t.login}
              </button>
              <button
                onClick={() => openAuthModal('register')}
                className="btn-primary hidden whitespace-nowrap px-4 py-2 text-[11px] sm:inline-flex"
              >
                {t.register}
              </button>
            </div>
          )}

          <button
            ref={mobileMenuButtonRef}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] border border-line bg-surface text-ink/70 transition hover:text-ink lg:hidden"
            aria-label={mobileMenuOpen ? t.closeMenu : t.openMenu}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? 'mobile-menu' : undefined}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-menu"
          className="flex animate-fade-in flex-col gap-1 border-b border-line bg-surface p-4 text-sm text-ink/80 lg:hidden"
        >
          {navLinks.map((item) => {
            const active = isActiveHref(item.href);
            return (
              <Link
                key={item.href}
                href={localizedHref(lang, item.href)}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 items-center justify-between rounded-[10px] p-2.5 font-bold ${
                  active ? 'bg-brand-wash text-brand-deep' : 'hover:bg-raised'
                }`}
              >
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-[4px] bg-brand px-1.5 text-[10px] font-bold text-paper">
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
                className="flex min-h-11 items-center gap-2 rounded-[10px] p-2.5 font-bold text-ink hover:bg-raised"
              >
                <UserIcon className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>{t.profileTitle}</span>
              </Link>

              <button
                onClick={async () => {
                  setMobileMenuOpen(false);
                  if (await handleLogout()) router.push(localizedHref(lang, '/'));
                }}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-berry/25 bg-berry/10 py-2.5 text-xs font-bold text-berry"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t.logout}</span>
              </button>
            </>
          ) : (
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal('login');
                }}
                className="min-h-11 flex-1 rounded-[10px] border border-line bg-raised py-2.5 text-xs font-bold text-ink"
              >
                {t.login}
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal('register');
                }}
                className="btn-primary min-h-11 flex-1 py-2.5 text-xs"
              >
                {t.register}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
