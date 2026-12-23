// Service worker of the CRM: push notifications and opening the right screen when one is tapped.
// It does not cache client data (financial information must not be stored on the device).
// The only cached file is the "no connection" page (no client data).
const OFFLINE = 'offline-v1';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(OFFLINE).then((c) => c.add('/offline.html')).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(Promise.all([self.clients.claim(),
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== OFFLINE).map((k) => caches.delete(k))))])));
self.addEventListener('fetch', (e) => {
  // Pages: network first; without connection, show the offline page. Everything else goes to the network as usual.
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html').then((r) => r || new Response('Sin conexión', { status: 503 }))));
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Tony Valdes Loans', {
    body: d.body || '', icon: '/brand/icon-192.png', badge: '/brand/favicon-64.png', data: { url: d.url || '/' }, tag: d.url || undefined, renotify: true,
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.location.origin) && 'focus' in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
