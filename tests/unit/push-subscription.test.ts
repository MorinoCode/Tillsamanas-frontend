import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { forgetWebPushSubscription, syncWebPushSubscription } from '@/lib/pushNotifications';

const subscription = {
  unsubscribe: vi.fn(async () => true),
  toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'k', auth: 'a' } }),
};
const getSubscription = vi.fn();

beforeEach(() => {
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', { permission: 'granted' });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn(async () => ({ pushManager: { getSubscription } })) },
  });
  vi.spyOn(api, 'subscribePush').mockResolvedValue(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('browser push subscription', () => {
  it('registers an existing subscription again and never creates one', async () => {
    getSubscription.mockResolvedValue(null);
    await syncWebPushSubscription();
    expect(api.subscribePush).not.toHaveBeenCalled();

    getSubscription.mockResolvedValue(subscription);
    await syncWebPushSubscription();
    expect(api.subscribePush).toHaveBeenCalledWith({
      platform: 'web',
      endpoint: 'https://fcm.googleapis.com/x',
      p256dh: 'k',
      auth: 'a',
    });
  });

  it('is dropped on sign-out, and a browser failure stays quiet', async () => {
    getSubscription.mockResolvedValue(subscription);
    await forgetWebPushSubscription();
    expect(subscription.unsubscribe).toHaveBeenCalled();

    getSubscription.mockRejectedValue(new Error('gone'));
    await expect(forgetWebPushSubscription()).resolves.toBeUndefined();
    await expect(syncWebPushSubscription()).resolves.toBeUndefined();
  });
});
