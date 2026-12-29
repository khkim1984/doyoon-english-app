/* 도윤 영어앱 v7.1 서비스 워커 (/v7/ 전용) — 한 번 열어 두면 인터넷 없이도 앱과 발음이 열린다.
   이 파일은 저장소 루트가 아니라 v7/ 폴더에 있으므로, 등록 범위(scope)는 /doyoon-english-app/v7/ 이다.
   오디오 파일 이름은 단어가 늘 때 v7 → v8처럼 올라가므로, 아래 CORE 목록과
   CACHE_VERSION을 함께 올린다. (tools/build_sprites.py의 NAME_PREFIX와 맞출 것) */
var CACHE_VERSION = 'doyoon-v7.1.0';
/* 같은 출처(깃허브 페이지)에서 루트 v6.0 서비스 워커는 캐시 이름이 'doyoon-v6.0.1' 이다.
   Cache Storage는 출처 전체가 함께 쓰므로, 이 워커는 자기 버전('doyoon-v7') 캐시만 지워
   루트 v6.0의 오프라인 캐시를 건드리지 않는다. */
var CACHE_PREFIX = 'doyoon-v7';

var CORE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './images/blue.png',
  './images/green.png',
  './images/orange.png',
  './images/purple.png',
  './audio/boss-intro.mp3',
  './audio/v7-words-01.mp3',
  './audio/v7-words-02.mp3',
  './audio/v7-words-03.mp3',
  './audio/v7-words-04.mp3',
  './audio/v7-words-05.mp3',
  './audio/v7-words-06.mp3',
  './audio/v7-words-07.mp3',
  './audio/v7-words-08.mp3',
  './audio/v7-words-09.mp3',
  './audio/v7-words-10.mp3',
  './audio/v7-words-11.mp3',
  './audio/v7-words-12.mp3',
  './audio/v7-words-13.mp3',
  './audio/v8-words-01.mp3',
  './audio/v8-words-02.mp3',
  './audio/v8-words-03.mp3',
  './audio/v8-words-04.mp3',
  './audio/v8-words-05.mp3'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      /* 한 파일이 없어도 설치가 통째로 실패하지 않게 하나씩 담는다 */
      return Promise.all(CORE.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' }))['catch'](function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE_VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  /* 구글 폰트는 한 번 받아 두고 오프라인에서도 같은 글꼴을 쓴다 */
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE_VERSION).then(function (cache) {
      return cache.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res) cache.put(req, res.clone())['catch'](function () {});
          return res;
        })['catch'](function () { return hit; });
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  /* 화면(HTML)은 새 버전을 먼저 확인하고, 인터넷이 없으면 저장한 화면을 보여 준다 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE_VERSION).then(function (c) { c.put('./index.html', copy)['catch'](function () {}); });
        return res;
      })['catch'](function () {
        return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
      })
    );
    return;
  }

  /* 오디오·아이콘 등은 저장된 것을 먼저 쓴다 */
  e.respondWith(caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE_VERSION).then(function (c) { c.put(req, copy)['catch'](function () {}); });
      }
      return res;
    })['catch'](function () { return hit; });
  }));
});
