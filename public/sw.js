// Service worker: push notification, tombol Selesai / Tunda, dan cache offline.
const BASE = new URL('./', self.location).href;

// Offline: halaman ambil dari jaringan dulu, kalau gagal pakai cache.
// Aset pakai cache dulu lalu diperbarui diam-diam.
const CACHE = 'lembar-v2';
const SHELL = ['index.html', 'login.html', 'manifest.webmanifest', 'icons/icon-192.png'].map((p) => new URL(p, BASE).href);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('lembar-') && k !== CACHE).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !fonts) return; // Supabase, Google API, dll. selalu lewat jaringan
  if (url.pathname.endsWith('sw.js')) return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const c = await caches.open(CACHE);
        c.put(new URL(url.pathname.endsWith('login.html') ? 'login.html' : 'index.html', BASE).href, res.clone());
        return res;
      } catch (err) {
        const cached = await caches.match(new URL(url.pathname.endsWith('login.html') ? 'login.html' : 'index.html', BASE).href);
        return cached || new Response('<h1>Offline</h1><p>Buka Lembar sekali saat online agar bisa dipakai tanpa internet.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(req);
    const net = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    const res = await net;
    return res || new Response('', { status: 504 });
  })());
});

function show(d) {
  return self.registration.showNotification(d.title || 'Lembar', {
    body: d.body || '',
    icon: `${BASE}icons/icon-192.png`,
    badge: `${BASE}icons/badge-96.png`,
    tag: d.tag || undefined,
    renotify: Boolean(d.tag),
    requireInteraction: Boolean(d.eventId),
    data: { eventId: d.eventId || null },
    actions: d.eventId ? [{ action: 'done', title: 'Selesai' }, { action: 'snooze', title: 'Tunda 10 menit' }] : [],
  });
}

// Push dari server (aplikasi boleh tertutup)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Lembar', body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const visible = tabs.some((c) => c.visibilityState === 'visible');
    // Bila Lembar sedang dibuka dan terlihat, halaman sendiri yang menampilkan pengingat
    if (visible) tabs.forEach((c) => c.postMessage({ type: 'reminder', ...d }));
    else await show(d);
  })());
});

// Notifikasi lokal dari halaman yang sedang terbuka
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'show-notification') e.waitUntil(show(e.data.payload || {}));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const eventId = e.notification.data && e.notification.data.eventId;
  const action = e.action || 'open';
  e.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const tab = tabs.find((c) => c.url.startsWith(BASE));
    if (tab) {
      tab.postMessage({ type: 'reminder-action', action, eventId });
      return tab.focus();
    }
    const url = new URL('index.html', BASE);
    if (eventId) { url.searchParams.set('reminder', action); url.searchParams.set('event', eventId); }
    url.hash = eventId ? 'jadwal' : 'beranda';
    return self.clients.openWindow(url.href);
  })());
});
