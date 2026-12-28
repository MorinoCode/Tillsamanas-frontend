'use client';

import { api } from './api';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getWebPushStatus(): Promise<
  'unsupported' | 'denied' | 'subscribed' | 'unsubscribed'
> {
  if (!isWebPushSupported()) return 'unsupported';
  try {
    if (Notification.permission === 'denied') return 'denied';
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await registration?.pushManager.getSubscription();
    return sub ? 'subscribed' : 'unsubscribed';
  } catch {
    return 'unsubscribed';
  }
}

async function saveSubscription(sub: PushSubscription): Promise<boolean> {
  const json = sub.toJSON();
  if (!json.endpoint) return false;
  return api.subscribePush({
    platform: 'web',
    endpoint: json.endpoint,
    p256dh: json.keys?.p256dh,
    auth: json.keys?.auth,
  });
}

/**
 * Registers this browser again if it is still subscribed: the server drops
 * every subscription of a member whose password changed or a session ended.
 */
export async function syncWebPushSubscription(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await registration?.pushManager.getSubscription();
    if (sub) await saveSubscription(sub);
  } catch {
    // The next load tries again.
  }
}

export async function enableWebPushNotifications(): Promise<{
  ok: boolean;
  reason?: 'unsupported' | 'denied' | 'unconfigured' | 'failed';
}> {
  if (!isWebPushSupported()) return { ok: false, reason: 'unsupported' };

  let permission: NotificationPermission;
  try {
    permission = await Notification.requestPermission();
  } catch {
    return { ok: false, reason: 'failed' };
  }
  if (permission !== 'granted') return { ok: false, reason: 'denied' };

  const keyInfo = await api.getPushVapidKey();
  if (!keyInfo?.publicKey) return { ok: false, reason: 'unconfigured' };

  try {
    await navigator.serviceWorker.register('/sw.js');
    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    const sub =
      existing ||
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyInfo.publicKey) as unknown as ArrayBuffer,
      }));
    return (await saveSubscription(sub)) ? { ok: true } : { ok: false, reason: 'failed' };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

/**
 * Drops this browser's subscription when its member signs out, so the next
 * person on the device never sees their notifications. The session is already
 * gone, so the server removes its row when the push service answers 410.
 */
export async function forgetWebPushSubscription(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    await (await registration?.pushManager.getSubscription())?.unsubscribe();
  } catch {
    // Signing out already succeeded; there is nothing for the member to do.
  }
}

export async function disableWebPushNotifications(): Promise<boolean> {
  if (!isWebPushSupported()) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = await registration?.pushManager.getSubscription();
    if (!sub) return true;
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    return api.unsubscribePush(endpoint);
  } catch {
    return false;
  }
}
