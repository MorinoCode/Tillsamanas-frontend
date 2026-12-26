import type { NotificationItem } from '../types';
import type { ApiTransportPort } from './core';
import { asNotification, asRecordOrNull, readApiEnvelope, reportShapeError } from './parse';

export interface PushSubscriptionInput {
  platform: 'web' | 'android' | 'ios';
  endpoint: string;
  p256dh?: string;
  auth?: string;
  fcmToken?: string;
}

export class NotificationsClient {
  constructor(private readonly core: ApiTransportPort) {}

  async getNotifications(): Promise<{ items: NotificationItem[]; unreadCount: number } | null> {
    if (!this.core.getToken()) return { items: [], unreadCount: 0 };
    try {
      const res = await this.core.request('/notifications');
      const json = await readApiEnvelope(res);
      if (json.success && Array.isArray(json.data)) {
        return {
          items: json.data.map((row, index) => asNotification(row, `data[${index}]`)),
          unreadCount:
            typeof json.body.unreadCount === 'number' ? json.body.unreadCount : 0,
        };
      }
    } catch (err) {
      reportShapeError(err, 'loading notifications');
    }
    return null;
  }

  async markNotificationRead(id: string): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request(`/notifications/${id}/read`, { method: 'PATCH' });
      const json = await readApiEnvelope(res);
      return json.success;
    } catch {
      return false;
    }
  }

  async markAllNotificationsRead(): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request('/notifications/read-all', { method: 'POST' });
      const json = await readApiEnvelope(res);
      return json.success;
    } catch {
      return false;
    }
  }

  async getPushVapidKey(): Promise<{ enabled: boolean; publicKey: string | null } | null> {
    if (!this.core.getToken()) return null;
    try {
      const res = await this.core.request('/notifications/push/vapid-key');
      const json = await readApiEnvelope(res);
      const data = asRecordOrNull(json.data);
      if (json.success && data) {
        return {
          enabled: data.enabled === true,
          publicKey: typeof data.publicKey === 'string' ? data.publicKey : null,
        };
      }
    } catch {
      // ignore
    }
    return null;
  }

  async subscribePush(input: PushSubscriptionInput): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request('/notifications/push/subscribe', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async unsubscribePush(endpoint: string): Promise<boolean> {
    if (!this.core.getToken()) return false;
    try {
      const res = await this.core.request('/notifications/push/subscribe', {
        method: 'DELETE',
        body: JSON.stringify({ endpoint }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
