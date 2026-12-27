// Background Notification & Push Handler for Celiano · Coffee & Drinks Service Worker
const SW_REVISION = '2026-12-27-celiano-1';

self.addEventListener('push', (event) => {
  const defaultScope = (self.registration && self.registration.scope) || './';
  let payload = {
    title: 'Celiano · Coffee & Drinks',
    body: 'New cafe order or exclusive offer arrived.',
    tag: 'celiano-alert',
    url: defaultScope,
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: './pwa-192x192.png',
      badge: './pwa-192x192.png',
      tag: payload.tag,
      renotify: true,
      requireInteraction: true,
      vibrate: [180, 90, 180],
      data: { url: payload.url || defaultScope },
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_CAFE_NOTIFICATION') {
    const defaultScope = (self.registration && self.registration.scope) || './';
    const { title, body, tag, url } = event.data.payload || {};
    event.waitUntil(
      self.registration.showNotification(title || 'Celiano · Coffee & Drinks', {
        body: body || '',
        icon: './pwa-192x192.png',
        badge: './pwa-192x192.png',
        tag: tag || 'celiano-order',
        renotify: true,
        requireInteraction: true,
        silent: false,
        vibrate: [240, 100, 240, 100, 300],
        data: { url: url || defaultScope },
      })
    );
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const defaultScope = (self.registration && self.registration.scope) || './';
  const targetUrl = (event.notification.data && event.notification.data.url) || defaultScope;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
