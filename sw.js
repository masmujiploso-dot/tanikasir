/* sw.js — Service worker TaniKasir: aset statis cache-dulu + segarkan di latar,
 * navigasi jaringan-dulu dengan cadangan offline. API Google Apps Script TIDAK PERNAH di-cache.
 * Naikkan VERSI setiap rilis agar perangkat kasir memuat aset terbaru. */
var VERSI = 'tanikasir-1.1.0';
var ASET = ['./', './index.html', './manifest.json', './css/style.css?v=1.1.0', './css/plus.css?v=1.1.0', './js/config.js?v=1.1.0', './js/ikon.js?v=1.1.0', './js/qr.js?v=1.1.0', './js/hitung.js?v=1.1.0',
  './js/inti.js?v=1.1.0', './js/gambar.js?v=1.1.0', './js/struk.js?v=1.1.0', './js/ekspor.js?v=1.1.0', './js/grafik.js?v=1.1.0', './js/hal-publik.js?v=1.1.0', './js/hal-kasir.js?v=1.1.0',
  './js/hal-operasi.js?v=1.1.0', './js/hal-admin.js?v=1.1.0', './js/app.js?v=1.1.0', './js/pelanggan.js?v=1.1.0', './js/staf-plus.js?v=1.1.0', './js/ai-setup.js?v=1.1.0', './js/submenu.js?v=1.1.0', './img/icon-192.png', './img/icon-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                              // POST ke GAS lewat langsung
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;           // API tidak pernah di-cache
  if (req.mode === 'navigate') { e.respondWith(fetch(req).catch(function () { return caches.match('./index.html'); })); return; }
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(VERSI).then(function (c) {
      return c.match(req).then(function (hit) {
        var jaringan = fetch(req).then(function (res) { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || jaringan;
      });
    }));
  }
});
