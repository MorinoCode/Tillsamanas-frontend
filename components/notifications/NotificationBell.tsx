'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, Loader2 } from '@/components/icons';
import { useApp } from '@/context/AppContext';
import { focusMainHeading } from '@/context/app/helpers';
import { localizedHref } from '@/lib/routes';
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

interface NotificationBellProps {
  /** Close sibling disclosures when the member opens the bell. */
  onOpen?: () => void;
}

/**
 * The member inbox disclosure. It owns its panel state, read actions, focus
 * lifecycle and locale copy; the shared notification list and its error flag
 * stay in the app context because the connection notice reads the same state.
 */
export const NotificationBell: React.FC<NotificationBellProps> = ({ onOpen }) => {
  const pathname = usePathname();
  const router = useRouter();
  const {
    lang,
    isAuthenticated,
    notifications,
    unreadNotificationsCount,
    notificationsPanelOpen,
    notificationsError,
    setNotificationsPanelOpen,
    setNotificationsError,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  const [pendingNotificationId, setPendingNotificationId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const notificationsButtonRef = useRef<HTMLButtonElement>(null);
  const notificationsPanelRef = useRef<HTMLDivElement>(null);
  const notificationsAlertRef = useRef<HTMLParagraphElement>(null);
  // The click guard must be synchronous: a second click can arrive before the
  // disabled attribute or pending state has rendered.
  const notificationActionRef = useRef(false);
  const focusAfterNavigationRef = useRef(false);
  const notificationsPanelOpenRef = useRef(notificationsPanelOpen);
  notificationsPanelOpenRef.current = notificationsPanelOpen;

  // Resolve each locale string once; the markup below never looks up a table.
  const label = NOTIFICATIONS_LABEL[lang];
  const emptyLabel = NOTIFICATIONS_EMPTY[lang];
  const markAllLabel = MARK_ALL_READ[lang];
  const updateFailedLabel = NOTIFICATION_UPDATE_FAILED[lang];
  const openingLabel = NOTIFICATION_OPENING[lang];
  const unreadLabel = NOTIFICATION_UNREAD[lang];
  const unreadDescription =
    unreadNotificationsCount > 0
      ? notificationsUnreadDescription(lang, unreadNotificationsCount)
      : undefined;

  // A route change always closes the inbox.
  useEffect(() => {
    setNotificationsPanelOpen(false);
  }, [pathname, setNotificationsPanelOpen]);

  // A disclosure closes on Escape and on any click outside it. Escape returns
  // focus to the trigger so keyboard members are not stranded.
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

  // One alert owns every failed update; focus it so a keyboard member is not
  // left on a control that did not change anything. A failure that lands after
  // the panel closed stays visible on the next open.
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

  if (!isAuthenticated) return null;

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
    if (!notificationsPanelOpen) onOpen?.();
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

  return (
    <div className="relative">
      <button
        ref={notificationsButtonRef}
        type="button"
        onClick={toggleNotifications}
        aria-label={label}
        aria-expanded={notificationsPanelOpen}
        aria-haspopup="true"
        aria-controls={notificationsPanelOpen ? 'notifications-panel' : undefined}
        aria-describedby={unreadDescription ? 'notifications-unread-description' : undefined}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink/70 transition hover:border-ink/25 hover:text-ink"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadNotificationsCount > 0 && (
          <>
            <span id="notifications-unread-description" className="sr-only">
              {unreadDescription}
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
          aria-label={label}
          className="fixed inset-x-2 top-[calc(4rem+env(safe-area-inset-top))] z-50 animate-scale-up rounded-2xl border border-line bg-surface p-1.5 text-xs shadow-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-[min(20rem,calc(100vw-1rem))]"
        >
          <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line p-1.5 ps-2.5">
            <span className="font-bold text-ink">{label}</span>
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
                {markAllLabel}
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
              {updateFailedLabel}
            </p>
          )}

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-4 text-center text-[11px] text-ink/65">{emptyLabel}</p>
            ) : (
              <ul className="space-y-1 p-1">
                {notifications.slice(0, 8).map((notification) => {
                  const data = notification.data || {};
                  const text = notificationText(notification, lang);
                  const href = notificationHref(notification.type);
                  const unread = !notification.readAt;
                  const pending = pendingNotificationId === notification.id;
                  const busy = markingAll || pendingNotificationId !== null;
                  return (
                    <li key={notification.id}>
                      <Link
                        href={localizedHref(lang, href)}
                        onClick={(event) => void openNotification(event, notification)}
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
                          {unread ? <span className="sr-only">{unreadLabel}: </span> : null}
                          <p className="font-semibold leading-5 text-ink">{text}</p>
                          {(notification.type === 'EVENT_RSVP_APPROVED' ||
                            notification.type === 'EVENT_RSVP_REJECTED') &&
                          data.reason ? (
                            <p className="mt-0.5 text-[10px] leading-5 text-ink/65">
                              {notificationReasonLabel(lang, data.reason)}
                            </p>
                          ) : null}
                          <p className="mt-0.5 text-[10px] text-ink/55">
                            {new Date(notification.createdAt).toLocaleString(
                              lang === 'fa' ? 'fa-IR' : lang === 'sv' ? 'sv-SE' : 'en-GB',
                              {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                                timeZone: 'Europe/Stockholm',
                              }
                            )}
                          </p>
                        </span>
                        {pending ? (
                          <span className="mt-1 flex shrink-0 items-center text-brand">
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span className="sr-only">{openingLabel}</span>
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
  );
};
