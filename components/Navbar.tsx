'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Calendar,
  Menu,
  X,
  User as UserIcon,
  LogOut,
  CheckCircle,
} from '@/components/icons';
import { useApp } from '@/context/AppContext';
import { BrandMark } from '@/components/ui/BrandMark';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { LiquidNavbar } from '@/components/ui/liquid-glass-navbar';
import { localizedHref } from '@/lib/routes';
import { avatarImage } from '@/lib/images';
import { COUNTRY_LABEL } from '@/lib/i18n';
import { MobileMenu } from './MobileMenu';
import { guestNavLinks, memberNavLinks, useActiveNavIndex } from './navLinks';
import { LanguageSwitcher } from './LanguageSwitcher';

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
    handleLogout,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const [search, setSearch] = useState('');

  const navLinks = isAuthenticated
    ? memberNavLinks(t, { invites: pendingInvitesCount, chat: unreadMessagesCount })
    : guestNavLinks(t);
  const activeIndex = useActiveNavIndex(pathname, navLinks);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  return (
    // The header has no surface of its own: each control floats on the page, and
    // the gaps between them let clicks through to what is underneath.
    <header className="pointer-events-none sticky top-0 z-40 w-full pt-[env(safe-area-inset-top)] [&>*]:pointer-events-auto">
      <div className="!pointer-events-none mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 [&>*]:pointer-events-auto">
        {/* Brand */}
        <Link
          href={localizedHref(lang, isAuthenticated ? '/events' : '/')}
          className="group flex min-h-11 shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-[#c8101a]"
        >
          <BrandMark className="h-10 w-10 shrink-0 transition-transform duration-300 group-hover:scale-105" />
          <span className="sr-only sm:hidden">{t.appName}</span>
          {/* The bare wordmark would collide with the page scrolling under it. */}
          <span
            className={`hidden flex-col leading-none transition-opacity duration-300 sm:flex ${
              isScrolled ? 'opacity-0' : ''
            }`}
          >
            <span className="text-[16px] font-extrabold tracking-tight text-[#152420] transition-colors group-hover:text-[#c8101a]">
              {t.appName}
            </span>
            <span
              dir="ltr"
              className="mt-1 text-[8px] font-bold uppercase tracking-[0.26em] text-[#152420]/70"
            >
              Tillsammans
            </span>
          </span>
        </Link>

        {/* Desktop nav */}
        <LiquidNavbar
          ariaLabel={t.mainNavigation}
          className="hidden lg:inline-flex"
          active={activeIndex}
          items={navLinks.map(({ href, label, badge }) => ({
            href: localizedHref(lang, href),
            label,
            badge: badge ? (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#c8101a] px-1 text-[9px] font-bold text-white">
                <span className="sr-only">{t.unreadBadge}</span>
                {badge}
              </span>
            ) : null,
          }))}
        />

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <LanguageSwitcher lang={lang} t={t} pathname={pathname} search={search} />

          <NotificationBell onOpen={() => setProfileDropdownOpen(false)} />

          {isAuthenticated ? (
            // On phones the avatar lives in the bottom tab bar, so the header
            // keeps only the brand, language switcher, bell and hamburger.
            <div className="relative hidden sm:block">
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
                className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[#152420]/12 bg-white/80 py-1 pe-3 ps-1 text-xs font-bold text-[#152420] backdrop-blur-sm transition hover:border-[#c8101a]/30 hover:bg-white/90"
              >
                <Image
                  {...avatarImage(currentUser.avatarUrl)}
                  alt=""
                  width={28}
                  height={28}
                  sizes="28px"
                  className="h-7 w-7 rounded-full border border-[#c8101a]/35 object-cover"
                />
                <span className="hidden max-w-[90px] truncate sm:inline">{currentUser.name}</span>
              </button>

              {profileDropdownOpen && (
                <div
                  id="profile-disclosure"
                  ref={profileMenuRef}
                  className="absolute end-0 z-50 mt-2 w-52 animate-scale-up rounded-2xl border border-[#152420]/10 bg-[#f6efe9]/95 p-1.5 text-xs shadow-2xl backdrop-blur-xl"
                >
                  <div className="mb-1 border-b border-[#152420]/10 p-2.5">
                    <div className="flex items-center gap-1 font-bold text-[#152420]">
                      <span>{currentUser.name}</span>
                      {currentUser.isVerified && (
                        <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#152420]/65">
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
                    href={localizedHref(lang, '/my-events')}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#152420]/80 transition hover:bg-[#152420]/5 hover:text-[#152420]"
                  >
                    <Calendar className="h-4 w-4 text-[#c8101a]" aria-hidden="true" />
                    <span>{t.myEvents}</span>
                  </Link>

                  <Link
                    href={localizedHref(lang, '/profile')}
                    onClick={() => setProfileDropdownOpen(false)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 font-semibold text-[#152420]/80 transition hover:bg-[#152420]/5 hover:text-[#152420]"
                  >
                    <UserIcon className="h-4 w-4 text-[#c8101a]" aria-hidden="true" />
                    <span>{t.profileTitle}</span>
                  </Link>

                  <button
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      if (await handleLogout()) router.push(localizedHref(lang, '/'));
                    }}
                    className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-xl border-t border-[#152420]/10 px-3 py-2 pt-2 font-semibold text-[#c8101a] transition hover:bg-[#c8101a]/10"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{t.logout}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => openAuthModal('login')}
                className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border border-[#152420]/15 bg-white/80 px-3.5 py-2 text-[12px] font-bold text-[#152420] backdrop-blur-sm transition duration-200 hover:border-[#c8101a]/35 hover:bg-white/90 hover:text-[#c8101a] sm:min-h-[42px] sm:px-4"
              >
                {t.login}
              </button>
              <button
                onClick={() => openAuthModal('register')}
                className="hidden min-h-[42px] items-center whitespace-nowrap rounded-full bg-[#c8101a] px-5 py-2 text-[12px] font-bold text-white shadow-[0_8px_20px_-10px_rgba(200,16,26,0.7)] transition duration-300 hover:scale-[1.03] hover:bg-[#a90c15] sm:inline-flex"
              >
                {t.register}
              </button>
            </div>
          )}

          <button
            ref={mobileMenuButtonRef}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#152420]/15 bg-white/80 text-[#152420]/80 backdrop-blur-sm transition hover:border-[#c8101a]/35 hover:bg-white/90 hover:text-[#c8101a] sm:h-11 sm:w-11 lg:hidden"
            aria-label={mobileMenuOpen ? t.closeMenu : t.openMenu}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? 'mobile-menu' : undefined}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <MobileMenu
        lang={lang}
        t={t}
        isAuthenticated={isAuthenticated}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        mobileMenuButtonRef={mobileMenuButtonRef}
        openAuthModal={openAuthModal}
        pendingInvitesCount={pendingInvitesCount}
        unreadMessagesCount={unreadMessagesCount}
        handleLogout={handleLogout}
        router={router}
        pathname={pathname}
      />
    </header>
  );
};
