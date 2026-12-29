// Background Notification & Push Handler for LCJ DRINKS Service Worker
const SW_REVISION = '2026-12-29-lcj-2';
const ACTIVE_IMAGE_CACHE = 'lcj-drinks-images-v2';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cacheNames = await caches.keys();
        await Promise.all(
          cacheNames
            .filter((name) => {
              if (name === ACTIVE_IMAGE_CACHE || name.includes('lcj-drinks-menu-v2')) return false;
              return (
                name.includes('freshly') ||
                name.includes('celiano') ||
                name.includes('lcj-drinks-images') ||
                name.includes('lcj-drinks-menu') ||
                name.includes('workbox-precache')
              );
            })
            .map((name) => caches.delete(name))
        );
      } catch {
        // Ignore cache cleanup errors
      }
      if (self.clients && self.clients.claim) {
        await self.clients.claim();
      }
    })()
  );
});

self.addEventListener('push', (event) => {
  const defaultScope = (self.registration && self.registration.scope) || './';
  let payload = {
    title: 'LCJ DRINKS',
    body: 'New cafe order or exclusive offer arrived.',
    tag: 'lcj-alert',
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
      self.registration.showNotification(title || 'LCJ DRINKS', {
        body: body || '',
        icon: './pwa-192x192.png',
        badge: './pwa-192x192.png',
        tag: tag || 'lcj-order',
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
