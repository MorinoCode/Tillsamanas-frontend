'use client';

import { useCallback, useState, type MutableRefObject } from 'react';
import type { NotificationItem } from '@/lib/types';
import { api } from '@/lib/api';

export function useNotifications(sessionEpochRef: MutableRefObject<number>) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  // The server counts every unread row; the list is capped at 50. Keeping the
  // server number stops the bell from showing "50" when 60 are unread.
  const [unreadCount, setUnreadCount] = useState(0);
  // The panel and its failure are shared because the global connection notice
  // must not announce the same failure behind it.
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsError, setNotificationsError] = useState(false);

  const refreshNotifications = useCallback(async () => {
    const epoch = sessionEpochRef.current;
    const result = await api.getNotifications();
    // A sign-out or account switch owns the bell now; drop the stale snapshot.
    if (epoch !== sessionEpochRef.current) return;
    if (result) {
      setNotifications(result.items);
      setUnreadCount(result.unreadCount);
    }
  }, [sessionEpochRef]);

  /**
   * Mark one row read immediately, then keep that state only if the server
   * confirms it. A failure restores the row and the count so the bell never
   * claims a durable change that did not happen.
   */
  const markNotificationRead = useCallback(
    async (id: string): Promise<boolean> => {
      const target = notifications.find((item) => item.id === id);
      if (!target || target.readAt) return true;

      const epoch = sessionEpochRef.current;
      const optimisticReadAt = new Date().toISOString();
      setNotifications((previous) =>
        previous.map((item) =>
          item.id === id && !item.readAt
            ? { ...item, readAt: optimisticReadAt }
            : item
        )
      );
      setUnreadCount((previous) => Math.max(0, previous - 1));

      const saved = await api.markNotificationRead(id);
      if (epoch !== sessionEpochRef.current) return false;
      if (saved) return true;

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === id && item.readAt === optimisticReadAt
            ? { ...item, readAt: null }
            : item
        )
      );
      setUnreadCount((previous) => previous + 1);
      return false;
    },
    [notifications, sessionEpochRef]
  );

  const markAllNotificationsRead = useCallback(async (): Promise<boolean> => {
    const epoch = sessionEpochRef.current;
    const ok = await api.markAllNotificationsRead();
    if (epoch !== sessionEpochRef.current) return false;
    if (!ok) return false;
    const now = new Date().toISOString();
    setNotifications((previous) =>
      previous.map((item) => ({ ...item, readAt: item.readAt ?? now }))
    );
    setUnreadCount(0);
    return true;
  }, [sessionEpochRef]);

  const resetNotifications = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
    setNotificationsOpen(false);
    setNotificationsError(false);
  }, []);

  return {
    notifications,
    unreadCount,
    notificationsOpen,
    notificationsError,
    setNotifications,
    setUnreadCount,
    setNotificationsOpen,
    setNotificationsError,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    resetNotifications,
  };
}
