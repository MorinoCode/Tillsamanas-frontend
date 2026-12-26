/* Tillsamanas Web Push Service Worker */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function resolveSafeTargetUrl(rawUrl) {
  try {
    const resolved = new URL(typeof rawUrl === 'string' && rawUrl ? rawUrl : '/events', self.location.origin);
    if (resolved.origin !== self.location.origin) {
      return `${self.location.origin}/events`;
    }
    return resolved.href;
  } catch {
    return `${self.location.origin}/events`;
  }
}

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = { title: 'Tillsamanas', body: '', url: '/events' };
  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Tillsamanas', {
      body: payload.body || '',
      icon: '/assets/images/icons/icon-192.png',
      badge: '/assets/images/icons/icon-96.png',
      data: { url: resolveSafeTargetUrl(payload.url) },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const safeUrl = resolveSafeTargetUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client) {
            try {
              await client.navigate(safeUrl);
            } catch {
              // Some browsers disallow navigating an already focused client across scopes.
            }
          }
          return client;
        }
      }
      return self.clients.openWindow(safeUrl);
    })
  );
});
