/* PADI OWD 예습·복습 연습 — 오프라인 캐시 (network-first, v1.2.0)
 * 비공개 API(script.google.com / googleusercontent.com / ?action=) 요청은
 * 서비스워커가 절대 저장하지 않고 Network Only(cache: 'no-store')로 통과시킨다.
 * 문항 원문은 Cache Storage · localStorage · sessionStorage 어디에도 남지 않는다.
 * 수신호 22종 일러스트(assets/signals/*.webp)는 100% 자체 제작 공개 자료라 앱 껍데기와 함께 캐시한다.
 */
var CACHE_NAME = 'padi-exam-v1.2.0';
var ASSETS = [
  './',
  './index.html',
  './style.css',
  './config.js',
  './app.js',
  './manifest.json',
  './icons/favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './assets/signals/01-ok.webp',
  './assets/signals/02-up.webp',
  './assets/signals/03-down.webp',
  './assets/signals/04-stop.webp',
  './assets/signals/05-problem.webp',
  './assets/signals/06-slow.webp',
  './assets/signals/07-out-of-air.webp',
  './assets/signals/08-level.webp',
  './assets/signals/09-look.webp',
  './assets/signals/10-buddy-up.webp',
  './assets/signals/11-boat.webp',
  './assets/signals/12-breathe.webp',
  './assets/signals/13-come-here.webp',
  './assets/signals/14-danger.webp',
  './assets/signals/15-distress.webp',
  './assets/signals/16-ear.webp',
  './assets/signals/17-hold-hands.webp',
  './assets/signals/18-how-much-air.webp',
  './assets/signals/19-cold.webp',
  './assets/signals/20-low-on-air.webp',
  './assets/signals/21-surface-ok-one.webp',
  './assets/signals/22-surface-ok-two.webp'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  var host = url.hostname;
  var isLiveApi =
    host === 'script.google.com' ||
    host === 'script.googleusercontent.com' ||
    /(^|\.)googleusercontent\.com$/.test(host) ||
    url.searchParams.has('action');

  if (isLiveApi) {
    // 비공개 문항 API 응답은 오프라인 캐시에 저장하지 않는다 (Network Only)
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      })
      .catch(function () {
        return caches.match(event.request).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
  );
});
