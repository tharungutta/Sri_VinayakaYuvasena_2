const CACHE_NAME = 'svys-cache-v35';
const MEDIA_CACHE_NAME = 'svys-gallery-media-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/404.html',
  '/styles.css',
  '/auth.css',
  '/premium-ui.css',
  '/dashboard.js',
  '/auth.js',
  '/premium-ui.js',
  '/config.js',
  '/live-data.js',
  '/manifest.json',
  '/assets/favicon.svg',
  '/assets/logo.png',
  '/assets/upi-qr.png',
  '/assets/qrcode.min.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(STATIC_ASSETS).catch(err => {
        console.warn('SVYS ServiceWorker precache partial note:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.map(k => {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  // Cache Drive thumbnails & direct media for smooth zero-buffer playback
  if (req.method === 'GET' && !req.headers.get('range') && (
    (url.hostname === 'drive.google.com' && (url.pathname.startsWith('/thumbnail') || url.pathname.startsWith('/uc'))) ||
    url.hostname === 'lh3.googleusercontent.com'
  )) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then(cache =>
        cache.match(req).then(cached => {
          if (cached) return cached;
          return fetch(req).then(netRes => {
            if (netRes && (netRes.status === 200 || netRes.type === 'opaque')) {
              cache.put(req, netRes.clone());
            }
            return netRes;
          });
        })
      )
    );
    return;
  }

  // Network-only for live Apps Script and Firebase APIs
  if (url.origin.includes('google') || url.origin.includes('firebase') || req.method !== 'GET') {
    return;
  }

  // Handle navigation requests (when user opens the PWA from home screen or browser navigation)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(networkRes => {
          // If server returns a valid page (status 200-299), cache and return it
          if (networkRes && networkRes.ok) {
            const resClone = networkRes.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, resClone));
            return networkRes;
          }
          // If server returns 404, 500 or redirect issue, fall back to cached index.html immediately!
          return caches.match('/').then(cached => cached || caches.match('/index.html') || networkRes);
        })
        .catch(() => {
          // Offline fallback
          return caches.match('/').then(cached => cached || caches.match('/index.html'));
        })
    );
    return;
  }

  // Network-first for local assets with fallback to cache
  event.respondWith(
    fetch(req)
      .then(networkRes => {
        if (networkRes && networkRes.status === 200) {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, resClone));
        }
        return networkRes;
      })
      .catch(() => caches.match(req))
  );
});

// Background Web Push Notification Listener (Triggers when app/browser is completely closed)
self.addEventListener('push', event => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch(e) {
      data = {
        title: 'Sri Vinayaka Yuvasena',
        body: event.data.text()
      };
    }
  }

  const title = data.title || '💬 Sri Vinayaka Yuvasena';
  const options = {
    body: data.body || data.text || 'New message in Sri Vinayaka Yuvasena group chat',
    icon: '/assets/logo.png',
    badge: '/assets/logo.png',
    vibrate: [250, 100, 250, 100, 250],
    tag: data.tag || 'svys-chat',
    renotify: true,
    requireInteraction: true,
    data: {
      action: data.action || 'openChat',
      url: data.url || '/?action=openChat'
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Periodic Background Sync (Wakes up service worker periodically on Android Chrome/PWA)
self.addEventListener('periodicsync', event => {
  if (event.tag === 'svys-chat-check') {
    event.waitUntil(checkBackgroundChatUpdates());
  }
});

async function checkBackgroundChatUpdates() {
  try {
    const res = await fetch('https://script.google.com/macros/s/AKfycbwL_hQ67d-w2L3YO0RLwY9cOB_GNGZXlXdpWoflj-vilEo3ujhr8Ft9pR1ZNIDbkGC6/exec?t=' + Date.now());
    const data = await res.json();
    if (data && Array.isArray(data.chatMessages) && data.chatMessages.length) {
      const latest = data.chatMessages[data.chatMessages.length - 1];
      const cache = await caches.open(CACHE_NAME);
      const lastSeenRes = await cache.match('/last-seen-msg-id');
      const lastSeen = lastSeenRes ? await lastSeenRes.text() : '';
      if (latest && String(latest.id) !== lastSeen) {
        await cache.put('/last-seen-msg-id', new Response(String(latest.id)));
        const title = latest.isAnnouncement ? '📢 Official SVYS Announcement' : `💬 ${latest.sender} (SVYS Group)`;
        const snippet = latest.text.length > 90 ? (latest.text.substring(0, 87) + '...') : latest.text;
        await self.registration.showNotification(title, {
          body: snippet,
          icon: '/assets/logo.png',
          badge: '/assets/logo.png',
          vibrate: [250, 100, 250, 100, 250],
          tag: 'svys-chat',
          renotify: true,
          requireInteraction: true,
          data: { action: 'openChat', url: '/?action=openChat' }
        });
      }
    }
  } catch(e){}
}

// Push & Notification Click Listener (WhatsApp-style notification handling)
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) ? event.notification.data.url : '/?action=openChat';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          client.postMessage({ action: 'openChat' });
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
