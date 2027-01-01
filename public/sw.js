/* Keeps the service app working when the church internet drops: the app and both Bibles are saved on the device. */
const CACHE = 'svc-v2';
const SHELL = ['/', '/index.html', '/app.js', '/refs.js', '/themes.css', '/manifest.webmanifest', '/icons/icon-192.png'];
const BIBLE = ['/bible/en-kjv.json', '/bible/kn-irv.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (BIBLE.includes(u.pathname)) {   // the Bibles never change: from the device first
    e.respondWith(caches.open(CACHE).then(c => c.match(u.pathname).then(r => r || fetch(e.request).then(res => { if (res.ok) c.put(u.pathname, res.clone()); return res; }))));
    return;
  }
  const page = e.request.mode === 'navigate';
  e.respondWith(fetch(e.request).then(res => { if (res.ok) caches.open(CACHE).then(c => c.put(page ? '/index.html' : e.request, res.clone())); return res; })
    .catch(() => caches.match(page ? '/index.html' : e.request).then(r => r || caches.match('/index.html'))));
});
