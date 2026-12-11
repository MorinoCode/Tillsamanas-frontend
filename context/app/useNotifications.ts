'use client';

import { useCallback, useState } from 'react';
import type { NotificationItem } from '@/lib/types';
import { api } from '@/lib/api';

export function useNotifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  // The server counts every unread row; the list is capped at 50. Keeping the
  // server number stops the bell from showing "50" when 60 are unread.
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    const result = await api.getNotifications();
    if (result) {
      setNotifications(result.items);
      setUnreadCount(result.unreadCount);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const ok = await api.markAllNotificationsRead();
    if (!ok) return;
    const now = new Date().toISOString();
    setNotifications((previous) =>
      previous.map((item) => ({ ...item, readAt: item.readAt ?? now }))
    );
    setUnreadCount(0);
  }, []);

  const resetNotifications = useCallback(() => {
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  return {
    notifications,
    unreadCount,
    setNotifications,
    setUnreadCount,
    refreshNotifications,
    markAllNotificationsRead,
    resetNotifications,
  };
}
