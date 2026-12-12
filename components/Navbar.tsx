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
  Bell,
  Loader2,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { focusMainHeading } from '@/context/app/helpers';
import { BrandMark } from '@/components/ui/BrandMark';
import { LANGUAGES, languageSwitchHref, localizedHref } from '@/lib/routes';
import { COUNTRY_LABEL } from '@/lib/i18n';
import {
  MARK_ALL_READ,
  NOTIFICATIONS_EMPTY,
  NOTIFICATIONS_LABEL,
  NOTIFICATION_OPENING,
  NOTIFICATION_UNREAD,
  NOTIFICATION_UPDATE_FAILED,
  notificationHref,
  notificationReasonLabel,
  notificationText,
  notificationsUnreadDescription,
} from '@/components/notifications/copy';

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
    notifications,
    unreadNotificationsCount,
    notificationsPanelOpen,
    notificationsError,
    setNotificationsPanelOpen,
    setNotificationsError,
    markNotificationRead,
    markAllNotificationsRead,
    openAuthModal,
    openCreateEvent,
    handleLogout,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [pendingNotificationId, setPendingNotificationId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationsButtonRef = useRef<HTMLButtonElement>(null);
  const notificationsPanelRef = useRef<HTMLDivElement>(null);
  const notificationsAlertRef = useRef<HTMLParagraphElement>(null);
  // The click guard must be synchronous: a second click can arrive before the
  // disabled attribute or pending state has rendered.
  const notificationActionRef = useRef(false);
  const focusAfterNavigationRef = useRef(false);
  const notificationsPanelOpenRef = useRef(notificationsPanelOpen);
  notificationsPanelOpenRef.current = notificationsPanelOpen;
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
    setNotificationsPanelOpen(false);
    setMobileMenuOpen(false);
    setSearch(window.location.search);
  }, [pathname, setNotificationsPanelOpen]);

  // The bell is a disclosure too: Escape closes it and returns focus, and a
  // click outside dismisses it. It previously stayed open until another click.
  useEffect(() => {
    if (!notificationsPanelOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setNotificationsPanelOpen(false);
      notificationsButtonRef.current?.focus();
    };
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (notificationsPanelRef.current?.contains(target)) return;
      if (notificationsButtonRef.current?.contains(target)) return;
      setNotificationsPanelOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [notificationsPanelOpen, setNotificationsPanelOpen]);

  // One alert owns every failed notification update; focus it so a keyboard
  // member is not left on a control that did not change anything. A failure
  // that lands after the panel closed stays visible on the next open.
  useEffect(() => {
    if (notificationsPanelOpen && notificationsError) {
      notificationsAlertRef.current?.focus();
    }
  }, [notificationsError, notificationsPanelOpen]);

  // A cross-page notification commits the route first; focus the destination
  // heading only after the new pathname is rendered. Same-page rows use a
  // zero-delay callback because that heading is already present.
  useEffect(() => {
    if (!focusAfterNavigationRef.current) return;
    focusAfterNavigationRef.current = false;
    focusMainHeading();
  }, [pathname]);

  const navigateToNotification = (notification: (typeof notifications)[number]) => {
    const destination = localizedHref(lang, notificationHref(notification.type));
    setNotificationsPanelOpen(false);
    if (destination === pathname) {
      window.setTimeout(focusMainHeading, 0);
    } else {
      focusAfterNavigationRef.current = true;
    }
    router.push(destination);
  };

  const toggleNotifications = () => {
    setProfileDropdownOpen(false);
    setNotificationsPanelOpen(!notificationsPanelOpen);
  };

  const openNotification = async (
    event: React.MouseEvent<HTMLAnchorElement>,
    notification: (typeof notifications)[number]
  ) => {
    if (notificationActionRef.current) {
      event.preventDefault();
      return;
    }
    if (notification.readAt) {
      event.preventDefault();
      navigateToNotification(notification);
      return;
    }

    // An unread row is a server change first: keep the panel open until the
    // durable write succeeds, then navigate to the destination once.
    event.preventDefault();
    notificationActionRef.current = true;
    setNotificationsError(false);
    setPendingNotificationId(notification.id);
    let saved = false;
    try {
      saved = await markNotificationRead(notification.id);
    } finally {
      notificationActionRef.current = false;
      setPendingNotificationId(null);
    }
    if (!saved) {
      setNotificationsError(true);
      return;
    }
    if (!notificationsPanelOpenRef.current) return;
    navigateToNotification(notification);
  };

  const markAll = async () => {
    if (notificationActionRef.current) return;
    notificationActionRef.current = true;
    setNotificationsError(false);
    setMarkingAll(true);
    try {
      const saved = await markAllNotificationsRead();
      if (!saved) setNotificationsError(true);
    } finally {
      notificationActionRef.current = false;
      setMarkingAll(false);
    }
  };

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

          {isAuthenticated && (
            <div className="relative">
              <button
                ref={notificationsButtonRef}
                type="button"
                onClick={toggleNotifications}
                aria-label={NOTIFICATIONS_LABEL[lang]}
                aria-expanded={notificationsPanelOpen}
                aria-haspopup="true"
                aria-controls={notificationsPanelOpen ? 'notifications-panel' : undefined}
                aria-describedby={
                  unreadNotificationsCount > 0
                    ? 'notifications-unread-description'
                    : undefined
                }
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink/70 transition hover:border-ink/25 hover:text-ink"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadNotificationsCount > 0 && (
                  <>
                    <span
                      id="notifications-unread-description"
                      className="sr-only"
                    >
                      {notificationsUnreadDescription(lang, unreadNotificationsCount)}
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute -end-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-berry px-1 text-[9px] font-bold text-white"
                    >
                      {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                    </span>
                  </>
                )}
              </button>

              {notificationsPanelOpen && (
                <div
                  id="notifications-panel"
                  ref={notificationsPanelRef}
                  role="region"
                  aria-label={NOTIFICATIONS_LABEL[lang]}
                  className="fixed inset-x-2 top-16 z-50 animate-scale-up rounded-2xl border border-line bg-surface p-1.5 text-xs shadow-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-[min(20rem,calc(100vw-1rem))]"
                >
                  <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line p-1.5 ps-2.5">
                    <span className="font-bold text-ink">{NOTIFICATIONS_LABEL[lang]}</span>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAll()}
                        disabled={markingAll || pendingNotificationId !== null}
                        aria-busy={markingAll || undefined}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[10px] font-semibold text-brand hover:bg-brand-wash/50 disabled:opacity-50"
                      >
                        {markingAll ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : null}
                        {MARK_ALL_READ[lang]}
                      </button>
                    )}
                  </div>

                  {notificationsError && (
                    <p
                      id="notifications-error"
                      ref={notificationsAlertRef}
                      role="alert"
                      tabIndex={-1}
                      className="mx-1.5 mt-1.5 rounded-xl border border-berry/20 bg-berry/10 p-3 text-[11px] leading-5 text-berry outline-none focus:ring-2 focus:ring-berry/40"
                    >
                      {NOTIFICATION_UPDATE_FAILED[lang]}
                    </p>
                  )}

                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-[11px] text-ink/65">
                        {NOTIFICATIONS_EMPTY[lang]}
                      </p>
                    ) : (
                      <ul className="space-y-1 p-1">
                        {notifications.slice(0, 8).map((notification) => {
                          const data = notification.data || {};
                          const text = notificationText(notification, lang);
                          const href = notificationHref(notification.type);
                          const unread = !notification.readAt;
                          const pending = pendingNotificationId === notification.id;
                          const busy =
                            markingAll || pendingNotificationId !== null;
                          return (
                            <li key={notification.id}>
                              <Link
                                href={localizedHref(lang, href)}
                                onClick={(event) =>
                                  void openNotification(event, notification)
                                }
                                aria-busy={pending || undefined}
                                aria-disabled={busy ? true : undefined}
                                className={`flex min-h-11 items-start gap-2.5 rounded-xl px-3 py-2.5 transition hover:bg-raised aria-disabled:opacity-60 ${
                                  unread ? 'bg-brand-wash/40' : 'opacity-70'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                    unread ? 'bg-brand' : 'bg-transparent'
                                  }`}
                                />
                                <span className="min-w-0 flex-1">
                                  {unread ? (
                                    <span className="sr-only">
                                      {NOTIFICATION_UNREAD[lang]}:{' '}
                                    </span>
                                  ) : null}
                                  <p className="font-semibold leading-5 text-ink">{text}</p>
                                  {(notification.type === 'EVENT_RSVP_APPROVED' ||
                                    notification.type === 'EVENT_RSVP_REJECTED') &&
                                  data.reason ? (
                                    <p className="mt-0.5 text-[10px] leading-5 text-ink/65">
                                      {notificationReasonLabel(lang, data.reason)}
                                    </p>
                                  ) : null}
                                  <p className="mt-0.5 text-[10px] text-ink/55">
                                    {new Date(notification.createdAt).toLocaleString(lang === 'fa' ? 'fa-IR' : lang === 'sv' ? 'sv-SE' : 'en-GB', {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                      timeZone: 'Europe/Stockholm',
                                    })}
                                  </p>
                                </span>
                                {pending ? (
                                  <span className="mt-1 flex shrink-0 items-center text-brand">
                                    <Loader2
                                      className="h-4 w-4 animate-spin"
                                      aria-hidden="true"
                                    />
                                    <span className="sr-only">
                                      {NOTIFICATION_OPENING[lang]}
                                    </span>
                                  </span>
                                ) : null}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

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
