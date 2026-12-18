'use strict';
/* Câu Cá Chill — service worker PWA: chơi offline sau lần tải đầu,
   nhưng KHÔNG BAO GIỜ kẹt bản cũ. Nguyên tắc, theo thứ tự ưu tiên:

   1. version.json: không đụng vào. update.js hỏi nó với no-store để
      tự nhận bản mới; cache nó một lần là hỏng cả cơ chế cập nhật.
   2. Trang (navigation) + code (.js/.html/.webmanifest): NETWORK-FIRST
      với cache:'no-cache' (hỏi lại máy chủ, ETag 304 nếu chưa đổi) —
      có mạng là luôn bản mới nhất, kể cả deploy cùng số version.
      Mất mạng, máy chủ lỗi, hay mạng treo quá 4 giây mà đã có bản
      trong máy thì dùng bản trong máy (mạng về sau vẫn cập nhật ngầm).
   3. Ảnh: cache-first + làm mới ngầm (stale-while-revalidate). Đổi
      version thì art.js đổi ?v= nên trúng mạng ngay; đổi ảnh cùng
      version thì lần mở sau là ảnh mới. Tham số thử-lại &r= của art.js
      bị gọt trước khi tra cache, và hụt mạng thì tra cả bản khác ?v=
      của cùng file — chuyển version giữa chừng không mất hình.

   Lần cài đầu tải sẵn vỏ game + TOÀN BỘ ảnh code gọi được (danh sách
   sinh tự động ở cuối file, khoảng 6 MB) nên offline mở màn nào cũng đủ
   hình, không chỉ màn đã ghé. Cache đặt tên theo version; bản mới
   kích hoạt là xóa cache bản cũ. Save nằm ở localStorage, file này
   không đọc/ghi localStorage nên save không bao giờ bị đụng.

   Khi lên version mới: đổi VERSION + ASSET_Q ở đây cùng lúc với
   update.js/index.html/version.json, chạy pwa-precache.js --write
   (thư mục cau-ca-chill-tests) để làm mới danh sách ảnh. */
var VERSION = 'v23';
var ASSET_Q = '?v=23';                 /* đúng query art.js/index.html đang dùng */
var CACHE = 'cau-ca-chill-' + VERSION;
var NET_TIMEOUT_MS = 4000;            /* mạng treo lâu hơn thì chơi bản trong máy */
var SHELL = ['index.html', 'manifest.webmanifest',
  'update.js' + ASSET_Q, 'logic.js' + ASSET_Q, 'pixel-font.js' + ASSET_Q,
  'art.js' + ASSET_Q, 'audio.js' + ASSET_Q, 'app.js' + ASSET_Q,
  'pwa/icon-192.png', 'pwa/icon-512.png',
  'pwa/icon-maskable-512.png', 'pwa/apple-touch-icon.png'];

function abs(p) { return new URL(p, self.registration.scope).href; }
/* Gọt &r=<lần>-<mốc> (thử lại của art.js): cùng một file, cùng một ô cache. */
function keyOf(url) {
  var u = new URL(url.href);
  u.searchParams.delete('r');
  return u.href;
}
function matchKey(cache, key) {
  return cache.match(key).then(function (m) {
    return m || cache.match(key, { ignoreSearch: true });
  });
}
function putIfOk(cache, key, res) {
  if (!res || !res.ok) return Promise.resolve(res);
  return cache.put(key, res.clone()).then(function () { return res; },
                                            function () { return res; });
}

/* ---------------- Cài: vỏ bắt buộc, ảnh đủ gần hết mới kích hoạt ---------------- */
function fetchInto(cache, url) {
  return fetch(url, { cache: 'no-cache', credentials: 'same-origin' })
    .then(function (res) {
      if (!res.ok) throw new Error('http-' + res.status + ' ' + url);
      return cache.put(url, res);
    });
}
function pool(items, n, fn) {
  var i = 0, done = 0, failed = [];
  function worker() {
    if (i >= items.length) return Promise.resolve();
    var item = items[i++];
    return fn(item).then(function () { done++; },
                         function () { failed.push(item); }).then(worker);
  }
  var workers = [];
  for (var k = 0; k < n; k++) workers.push(worker());
  return Promise.all(workers).then(function () { return { done: done, failed: failed }; });
}
self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    /* Vỏ hỏng thì hủy cài hẳn: lần mở sau trình duyệt thử lại, còn hơn
       kích hoạt một bản offline không mở nổi game. */
    return Promise.all(SHELL.map(function (p) { return fetchInto(cache, abs(p)); }))
      .then(function () {
        return pool(ASSETS, 8, function (p) { return fetchInto(cache, abs(p + ASSET_Q)); });
      })
      .then(function (r) {
        if (r.failed.length) console.warn('cc pwa: ' + r.failed.length +
          ' ảnh chưa tải được, sẽ tự bổ sung khi chơi có mạng', r.failed.slice(0, 5));
        /* Thiếu quá nhiều = mạng đứt giữa chừng/deploy dở: hủy để thử lại
           lần mở sau, không chốt một bản offline thủng lỗ. */
        if (r.done < ASSETS.length * 0.9)
          throw new Error('cc pwa: precache chỉ được ' + r.done + '/' + ASSETS.length);
      });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) {
      return n.indexOf('cau-ca-chill-') === 0 && n !== CACHE;
    }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

/* ---------------- Chạy: mạng trước cho trang/code, cache trước cho ảnh ---------------- */
function networkFirst(event, url, key) {
  return caches.open(CACHE).then(function (cache) {
    return matchKey(cache, key).then(function (cached) {
      var net = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' })
        .then(function (res) { return putIfOk(cache, key, res); });
      event.waitUntil(net.catch(function () { /* offline: bản trong máy lo */ }));
      if (!cached) return net;
      var slow = new Promise(function (res) {
        setTimeout(function () { res(cached); }, NET_TIMEOUT_MS);
      });
      return Promise.race([
        net.then(function (res) { return res.ok ? res : cached; },
                 function () { return cached; }),
        slow
      ]);
    });
  });
}
function imageFirst(event, url) {
  var key = keyOf(url);
  return caches.open(CACHE).then(function (cache) {
    return cache.match(key).then(function (cached) {
      /* no-cache: hỏi lại máy chủ thật (ETag 304 nếu chưa đổi), không
         làm mới bằng chính bản HTTP cache cũ. */
      var net = fetch(key, { cache: 'no-cache', credentials: 'same-origin' })
        .then(function (res) { return putIfOk(cache, key, res); });
      if (cached) {
        event.waitUntil(net.catch(function () { /* offline: giữ ảnh trong máy */ }));
        return cached;
      }
      return net.then(function (res) {
        if (res.ok) return res;
        return cache.match(key, { ignoreSearch: true })
          .then(function (old) { return old || res; });
      }, function (err) {
        return cache.match(key, { ignoreSearch: true }).then(function (old) {
          if (old) return old;
          throw err;
        });
      });
    });
  });
}
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin) return;
  if (url.pathname.indexOf(scope.pathname) !== 0) return;
  if (/(^|\/)version\.json$/.test(url.pathname)) return;   /* update.js tự lo, no-store */
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(event, url, abs('index.html')));
  } else if (/\.(js|html|webmanifest|json)$/.test(url.pathname)) {
    event.respondWith(networkFirst(event, url, keyOf(url)));
  } else if (/\.png$/.test(url.pathname)) {
    event.respondWith(imageFirst(event, url));
  }
  /* còn lại: để trình duyệt tự tải như chưa có service worker */
});

/* PRECACHE:BEGIN — sinh tự động, đừng sửa tay (pwa-precache.js --write) */
var ASSETS = [
  'assets-v6/env/bg-ao.png', 'assets-v6/env/bg-bien.png', 'assets-v6/env/bg-hosen.png',
  'assets-v6/env/bg-song.png', 'assets-v6/env/bg-suoi.png', 'assets-v6/env/bg-tank.png',
  'assets-v6/env/bg-trang.png', 'assets-v6/env/corner-cay.png', 'assets-v6/env/corner-den.png',
  'assets-v6/env/corner-leu.png', 'assets-v6/env/corner-o.png', 'assets-v6/env/corner-tham.png',
  'assets-v6/env/dock.png', 'assets-v6/env/prop-basket.png', 'assets-v6/env/prop-bucket.png',
  'assets-v6/env/tank-da.png', 'assets-v6/env/tank-den.png', 'assets-v6/env/tank-lau.png',
  'assets-v6/env/tank-rong.png', 'assets-v6/env/tank-ruong.png', 'assets-v6/env/tank-sanh.png',
  'assets-v6/env/tank-sen.png', 'assets-v6/env/tank-sui.png', 'assets-v6/actors/cat-happy-1.png',
  'assets-v6/actors/cat-happy-2.png', 'assets-v6/actors/cat-happy-3.png', 'assets-v6/actors/cat-happy-4.png',
  'assets-v6/actors/cat-idle-1.png', 'assets-v6/actors/cat-idle-2.png', 'assets-v6/actors/cat-idle-3.png',
  'assets-v6/actors/cat-idle-4.png', 'assets-v6/actors/cat-startled-1.png', 'assets-v6/actors/cat-startled-2.png',
  'assets-v6/actors/cat-startled-3.png', 'assets-v6/actors/cat-watch-1.png', 'assets-v6/actors/cat-watch-2.png',
  'assets-v6/actors/cat-watch-3.png', 'assets-v6/actors/cat-watch-4.png', 'assets-v6/fish/ao0-golden.png',
  'assets-v6/fish/ao0-rainbow.png', 'assets-v6/fish/ao0.png', 'assets-v6/fish/ao1-golden.png',
  'assets-v6/fish/ao1-rainbow.png', 'assets-v6/fish/ao1.png', 'assets-v6/fish/ao10-golden.png',
  'assets-v6/fish/ao10-rainbow.png', 'assets-v6/fish/ao10.png', 'assets-v6/fish/ao11-golden.png',
  'assets-v6/fish/ao11-rainbow.png', 'assets-v6/fish/ao11.png', 'assets-v6/fish/ao2-golden.png',
  'assets-v6/fish/ao2-rainbow.png', 'assets-v6/fish/ao2.png', 'assets-v6/fish/ao3-golden.png',
  'assets-v6/fish/ao3-rainbow.png', 'assets-v6/fish/ao3.png', 'assets-v6/fish/ao4-golden.png',
  'assets-v6/fish/ao4-rainbow.png', 'assets-v6/fish/ao4.png', 'assets-v6/fish/ao5-golden.png',
  'assets-v6/fish/ao5-rainbow.png', 'assets-v6/fish/ao5.png', 'assets-v6/fish/ao6-golden.png',
  'assets-v6/fish/ao6-rainbow.png', 'assets-v6/fish/ao6.png', 'assets-v6/fish/ao7-golden.png',
  'assets-v6/fish/ao7-rainbow.png', 'assets-v6/fish/ao7.png', 'assets-v6/fish/ao8-golden.png',
  'assets-v6/fish/ao8-rainbow.png', 'assets-v6/fish/ao8.png', 'assets-v6/fish/ao9-golden.png',
  'assets-v6/fish/ao9-rainbow.png', 'assets-v6/fish/ao9.png', 'assets-v6/fish/bien0-golden.png',
  'assets-v6/fish/bien0-rainbow.png', 'assets-v6/fish/bien0.png', 'assets-v6/fish/bien1-golden.png',
  'assets-v6/fish/bien1-rainbow.png', 'assets-v6/fish/bien1.png', 'assets-v6/fish/bien10-golden.png',
  'assets-v6/fish/bien10-rainbow.png', 'assets-v6/fish/bien10.png', 'assets-v6/fish/bien11-golden.png',
  'assets-v6/fish/bien11-rainbow.png', 'assets-v6/fish/bien11.png', 'assets-v6/fish/bien2-golden.png',
  'assets-v6/fish/bien2-rainbow.png', 'assets-v6/fish/bien2.png', 'assets-v6/fish/bien3-golden.png',
  'assets-v6/fish/bien3-rainbow.png', 'assets-v6/fish/bien3.png', 'assets-v6/fish/bien4-golden.png',
  'assets-v6/fish/bien4-rainbow.png', 'assets-v6/fish/bien4.png', 'assets-v6/fish/bien5-golden.png',
  'assets-v6/fish/bien5-rainbow.png', 'assets-v6/fish/bien5.png', 'assets-v6/fish/bien6-golden.png',
  'assets-v6/fish/bien6-rainbow.png', 'assets-v6/fish/bien6.png', 'assets-v6/fish/bien7-golden.png',
  'assets-v6/fish/bien7-rainbow.png', 'assets-v6/fish/bien7.png', 'assets-v6/fish/bien8-golden.png',
  'assets-v6/fish/bien8-rainbow.png', 'assets-v6/fish/bien8.png', 'assets-v6/fish/bien9-golden.png',
  'assets-v6/fish/bien9-rainbow.png', 'assets-v6/fish/bien9.png', 'assets-v6/fish/hosen0-golden.png',
  'assets-v6/fish/hosen0-rainbow.png', 'assets-v6/fish/hosen0.png', 'assets-v6/fish/hosen1-golden.png',
  'assets-v6/fish/hosen1-rainbow.png', 'assets-v6/fish/hosen1.png', 'assets-v6/fish/hosen10-golden.png',
  'assets-v6/fish/hosen10-rainbow.png', 'assets-v6/fish/hosen10.png', 'assets-v6/fish/hosen11-golden.png',
  'assets-v6/fish/hosen11-rainbow.png', 'assets-v6/fish/hosen11.png', 'assets-v6/fish/hosen2-golden.png',
  'assets-v6/fish/hosen2-rainbow.png', 'assets-v6/fish/hosen2.png', 'assets-v6/fish/hosen3-golden.png',
  'assets-v6/fish/hosen3-rainbow.png', 'assets-v6/fish/hosen3.png', 'assets-v6/fish/hosen4-golden.png',
  'assets-v6/fish/hosen4-rainbow.png', 'assets-v6/fish/hosen4.png', 'assets-v6/fish/hosen5-golden.png',
  'assets-v6/fish/hosen5-rainbow.png', 'assets-v6/fish/hosen5.png', 'assets-v6/fish/hosen6-golden.png',
  'assets-v6/fish/hosen6-rainbow.png', 'assets-v6/fish/hosen6.png', 'assets-v6/fish/hosen7-golden.png',
  'assets-v6/fish/hosen7-rainbow.png', 'assets-v6/fish/hosen7.png', 'assets-v6/fish/hosen8-golden.png',
  'assets-v6/fish/hosen8-rainbow.png', 'assets-v6/fish/hosen8.png', 'assets-v6/fish/hosen9-golden.png',
  'assets-v6/fish/hosen9-rainbow.png', 'assets-v6/fish/hosen9.png', 'assets-v6/fish/song0-golden.png',
  'assets-v6/fish/song0-rainbow.png', 'assets-v6/fish/song0.png', 'assets-v6/fish/song1-golden.png',
  'assets-v6/fish/song1-rainbow.png', 'assets-v6/fish/song1.png', 'assets-v6/fish/song10-golden.png',
  'assets-v6/fish/song10-rainbow.png', 'assets-v6/fish/song10.png', 'assets-v6/fish/song11-golden.png',
  'assets-v6/fish/song11-rainbow.png', 'assets-v6/fish/song11.png', 'assets-v6/fish/song2-golden.png',
  'assets-v6/fish/song2-rainbow.png', 'assets-v6/fish/song2.png', 'assets-v6/fish/song3-golden.png',
  'assets-v6/fish/song3-rainbow.png', 'assets-v6/fish/song3.png', 'assets-v6/fish/song4-golden.png',
  'assets-v6/fish/song4-rainbow.png', 'assets-v6/fish/song4.png', 'assets-v6/fish/song5-golden.png',
  'assets-v6/fish/song5-rainbow.png', 'assets-v6/fish/song5.png', 'assets-v6/fish/song6-golden.png',
  'assets-v6/fish/song6-rainbow.png', 'assets-v6/fish/song6.png', 'assets-v6/fish/song7-golden.png',
  'assets-v6/fish/song7-rainbow.png', 'assets-v6/fish/song7.png', 'assets-v6/fish/song8-golden.png',
  'assets-v6/fish/song8-rainbow.png', 'assets-v6/fish/song8.png', 'assets-v6/fish/song9-golden.png',
  'assets-v6/fish/song9-rainbow.png', 'assets-v6/fish/song9.png', 'assets-v6/fish/suoi0-golden.png',
  'assets-v6/fish/suoi0-rainbow.png', 'assets-v6/fish/suoi0.png', 'assets-v6/fish/suoi1-golden.png',
  'assets-v6/fish/suoi1-rainbow.png', 'assets-v6/fish/suoi1.png', 'assets-v6/fish/suoi10-golden.png',
  'assets-v6/fish/suoi10-rainbow.png', 'assets-v6/fish/suoi10.png', 'assets-v6/fish/suoi11-golden.png',
  'assets-v6/fish/suoi11-rainbow.png', 'assets-v6/fish/suoi11.png', 'assets-v6/fish/suoi2-golden.png',
  'assets-v6/fish/suoi2-rainbow.png', 'assets-v6/fish/suoi2.png', 'assets-v6/fish/suoi3-golden.png',
  'assets-v6/fish/suoi3-rainbow.png', 'assets-v6/fish/suoi3.png', 'assets-v6/fish/suoi4-golden.png',
  'assets-v6/fish/suoi4-rainbow.png', 'assets-v6/fish/suoi4.png', 'assets-v6/fish/suoi5-golden.png',
  'assets-v6/fish/suoi5-rainbow.png', 'assets-v6/fish/suoi5.png', 'assets-v6/fish/suoi6-golden.png',
  'assets-v6/fish/suoi6-rainbow.png', 'assets-v6/fish/suoi6.png', 'assets-v6/fish/suoi7-golden.png',
  'assets-v6/fish/suoi7-rainbow.png', 'assets-v6/fish/suoi7.png', 'assets-v6/fish/suoi8-golden.png',
  'assets-v6/fish/suoi8-rainbow.png', 'assets-v6/fish/suoi8.png', 'assets-v6/fish/suoi9-golden.png',
  'assets-v6/fish/suoi9-rainbow.png', 'assets-v6/fish/suoi9.png', 'assets-v6/fish/trang0-golden.png',
  'assets-v6/fish/trang0-rainbow.png', 'assets-v6/fish/trang0.png', 'assets-v6/fish/trang1-golden.png',
  'assets-v6/fish/trang1-rainbow.png', 'assets-v6/fish/trang1.png', 'assets-v6/fish/trang10-golden.png',
  'assets-v6/fish/trang10-rainbow.png', 'assets-v6/fish/trang10.png', 'assets-v6/fish/trang11-golden.png',
  'assets-v6/fish/trang11-rainbow.png', 'assets-v6/fish/trang11.png', 'assets-v6/fish/trang2-golden.png',
  'assets-v6/fish/trang2-rainbow.png', 'assets-v6/fish/trang2.png', 'assets-v6/fish/trang3-golden.png',
  'assets-v6/fish/trang3-rainbow.png', 'assets-v6/fish/trang3.png', 'assets-v6/fish/trang4-golden.png',
  'assets-v6/fish/trang4-rainbow.png', 'assets-v6/fish/trang4.png', 'assets-v6/fish/trang5-golden.png',
  'assets-v6/fish/trang5-rainbow.png', 'assets-v6/fish/trang5.png', 'assets-v6/fish/trang6-golden.png',
  'assets-v6/fish/trang6-rainbow.png', 'assets-v6/fish/trang6.png', 'assets-v6/fish/trang7-golden.png',
  'assets-v6/fish/trang7-rainbow.png', 'assets-v6/fish/trang7.png', 'assets-v6/fish/trang8-golden.png',
  'assets-v6/fish/trang8-rainbow.png', 'assets-v6/fish/trang8.png', 'assets-v6/fish/trang9-golden.png',
  'assets-v6/fish/trang9-rainbow.png', 'assets-v6/fish/trang9.png', 'assets-v6/fish/trash-banhxe.png',
  'assets-v6/fish/trash-canh.png', 'assets-v6/fish/trash-chai.png', 'assets-v6/fish/trash-lon.png',
  'assets-v6/fish/trash-mu.png', 'assets-v6/fish/trash-ung.png', 'assets-v6/fish/treasure-coins.png',
  'assets-v6/fish/treasure.png', 'assets-v6/ui/icons/arrow-right.png', 'assets-v6/ui/icons/arrow-up.png',
  'assets-v6/ui/icons/bite-exclaim.png', 'assets-v6/ui/icons/calendar.png', 'assets-v6/ui/icons/cat.png',
  'assets-v6/ui/icons/check.png', 'assets-v6/ui/icons/clock.png', 'assets-v6/ui/icons/close.png',
  'assets-v6/ui/icons/cloud.png', 'assets-v6/ui/icons/coin-pouch.png', 'assets-v6/ui/icons/coin.png',
  'assets-v6/ui/icons/crown.png', 'assets-v6/ui/icons/egg.png', 'assets-v6/ui/icons/fish-rain.png',
  'assets-v6/ui/icons/fish.png', 'assets-v6/ui/icons/food-bowl.png', 'assets-v6/ui/icons/full-moon.png',
  'assets-v6/ui/icons/gift.png', 'assets-v6/ui/icons/golden-fish.png', 'assets-v6/ui/icons/heart.png',
  'assets-v6/ui/icons/help.png', 'assets-v6/ui/icons/location.png', 'assets-v6/ui/icons/lock.png',
  'assets-v6/ui/icons/moon.png', 'assets-v6/ui/icons/music.png', 'assets-v6/ui/icons/nav-basket.png',
  'assets-v6/ui/icons/nav-collection.png', 'assets-v6/ui/icons/nav-fish.png', 'assets-v6/ui/icons/nav-quests.png',
  'assets-v6/ui/icons/nav-settings.png', 'assets-v6/ui/icons/nav-shop.png', 'assets-v6/ui/icons/nav-tank.png',
  'assets-v6/ui/icons/net.png', 'assets-v6/ui/icons/palette.png', 'assets-v6/ui/icons/pencil.png',
  'assets-v6/ui/icons/rain.png', 'assets-v6/ui/icons/rainbow-fish.png', 'assets-v6/ui/icons/ruler.png',
  'assets-v6/ui/icons/scale.png', 'assets-v6/ui/icons/sound.png', 'assets-v6/ui/icons/sparkles.png',
  'assets-v6/ui/icons/splash.png', 'assets-v6/ui/icons/sprout.png', 'assets-v6/ui/icons/star-exp.png',
  'assets-v6/ui/icons/stats.png', 'assets-v6/ui/icons/sun.png', 'assets-v6/ui/icons/sunrise.png',
  'assets-v6/ui/icons/sunset.png', 'assets-v6/ui/icons/title-medal.png', 'assets-v6/ui/icons/trash.png',
  'assets-v6/ui/icons/trophy.png', 'assets-v6/ui/icons/warning.png', 'assets-v6/ui/icons/water-drop.png',
  'assets-v6/ui/textures/fabric-teal.png', 'assets-v6/ui/textures/paper-cream.png', 'assets-v6/ui/textures/wood-dark-teal.png',
  'assets-v6/ui/textures/wood-light.png', 'assets-v6/ui/items/bait-com.png', 'assets-v6/ui/items/bait-gia.png',
  'assets-v6/ui/items/bait-giun.png', 'assets-v6/ui/items/bait-sao.png', 'assets-v6/ui/items/bait-sau.png',
  'assets-v6/ui/items/bait-tom.png', 'assets-v6/ui/items/bobber.png', 'assets-v6/ui/items/corner-cay.png',
  'assets-v6/ui/items/corner-den.png', 'assets-v6/ui/items/corner-ghe.png', 'assets-v6/ui/items/corner-leu.png',
  'assets-v6/ui/items/corner-o.png', 'assets-v6/ui/items/corner-tham.png', 'assets-v6/ui/items/decor-da.png',
  'assets-v6/ui/items/decor-den.png', 'assets-v6/ui/items/decor-lau.png', 'assets-v6/ui/items/decor-rong.png',
  'assets-v6/ui/items/decor-ruong.png', 'assets-v6/ui/items/decor-sanh.png', 'assets-v6/ui/items/decor-sen.png',
  'assets-v6/ui/items/decor-sui.png', 'assets-v6/ui/items/fish-food.png', 'assets-v6/ui/items/pond-sign.png',
  'assets-v6/ui/items/rod-carbon.png', 'assets-v6/ui/items/rod-go.png', 'assets-v6/ui/items/rod-sen.png',
  'assets-v6/ui/items/rod-soi.png', 'assets-v6/ui/items/rod-song.png', 'assets-v6/ui/items/rod-trang.png',
  'assets-v6/ui/items/rod-tre.png', 'assets-v6/ui/items/rod-vang.png', 'assets-v6/ui/items/tank-upgrade.png',
  'assets-v6/ui/items/upgrade-basket.png', 'assets-v6/ui/items/upgrade-charm.png', 'assets-v6/ui/items/upgrade-hook.png',
  'assets-v6/ui/items/upgrade-line.png', 'assets-v6/ui/items/upgrade-net.png', 'assets-v8/badges/set-ao.png',
  'assets-v8/badges/set-bien.png', 'assets-v8/badges/set-hosen.png', 'assets-v8/badges/set-song.png',
  'assets-v8/badges/set-suoi.png', 'assets-v8/badges/set-trang.png', 'assets-v8/frames/fish-epic.png',
  'assets-v8/frames/fish-legendary.png', 'assets-v8/frames/fish-rare.png', 'assets-v8/frames/profile-avatar.png',
  'assets-v8/frames/record-medal.png', 'assets-v8/icons/cat-toy.png', 'assets-v8/icons/clue.png',
  'assets-v8/icons/exhibition.png', 'assets-v8/icons/fish-gen.png', 'assets-v8/icons/legendary-fish.png',
  'assets-v8/icons/mochi-gift.png', 'assets-v8/icons/morning-market.png', 'assets-v8/icons/net-big.png',
  'assets-v8/icons/net-night.png', 'assets-v8/icons/net-normal.png', 'assets-v8/icons/order-crate.png',
  'assets-v8/icons/order-scroll.png', 'assets-v8/icons/price-board.png', 'assets-v8/icons/reputation.png',
  'assets-v8/icons/season-autumn.png', 'assets-v8/icons/season-blossom.png', 'assets-v8/icons/season-spring.png',
  'assets-v8/icons/season-summer.png', 'assets-v8/icons/season-winter.png', 'assets-v8/icons/set-album.png',
  'assets-v8/icons/shell.png', 'assets-v8/icons/streak-flame.png', 'assets-v8/icons/tank-theme.png',
  'assets-v8/icons/weekly.png', 'assets-v8/icons/workshop.png', 'assets-v8/items/banhmeo.png',
  'assets-v8/items/bua.png', 'assets-v8/items/cala.png', 'assets-v8/items/moiluoi.png',
  'assets-v8/items/phao.png', 'assets-v8/items/thinh.png', 'assets-v8/items/thucan.png',
  'assets-v8/map/compass.png', 'assets-v8/map/flag-featured.png', 'assets-v8/map/pin-current.png',
  'assets-v8/map/pin-locked.png', 'assets-v8/map/pin-open.png', 'assets-v8/map/village-map.png',
  'assets-v8/portraits/anh-tu.png', 'assets-v8/portraits/ba-ngoai.png', 'assets-v8/portraits/be-sen.png',
  'assets-v8/portraits/chi-may.png', 'assets-v8/portraits/chu-ut.png', 'assets-v8/portraits/co-hai.png',
  'assets-v8/portraits/ong-ba.png', 'assets-v8/portraits/ong-hai.png', 'assets-v8/props/cat-cushion.png',
  'assets-v8/props/cat-feather-wand.png', 'assets-v8/props/corner-radio.png', 'assets-v8/props/corner-tea-stove.png',
  'assets-v8/props/delivery-basket.png', 'assets-v8/props/lotus-lantern.png', 'assets-v8/props/moon-pearl.png',
  'assets-v8/props/order-board.png', 'assets-v8/props/tank-anchor.png', 'assets-v8/props/tank-basket-boat.png',
  'assets-v8/props/tank-lighthouse.png', 'assets-v8/props/tank-stilt-house.png', 'assets-v8/props/tank-village-gate.png',
  'assets-v8/props/tank-waterwheel.png', 'assets-v8/season/autumn-branch.png', 'assets-v8/season/blossom-branch.png',
  'assets-v8/season/fireflies.png', 'assets-v8/season/lantern-garland.png', 'assets-v8/season/leaves.png',
  'assets-v8/season/mist-b.png', 'assets-v8/season/petals.png', 'assets-v8/season/pine-snow.png',
  'assets-v8/season/snow.png', 'assets-v8/traits/hien.png', 'assets-v8/traits/khoe.png',
  'assets-v8/traits/laplanh.png', 'assets-v8/traits/lonnhanh.png', 'assets-v8/tank/bg-moon.png',
  'assets-v8/tank/bg-reef.png', 'assets-v8/tank/bg-village.png', 'assets-v11/actors/char-balance-1.png',
  'assets-v11/actors/char-balance-2.png', 'assets-v11/actors/char-cast-back.png', 'assets-v11/actors/char-cast-release.png',
  'assets-v11/actors/char-cast-swing.png', 'assets-v11/actors/char-danger-1.png', 'assets-v11/actors/char-danger-2.png',
  'assets-v11/actors/char-hook.png', 'assets-v11/actors/char-pull-hard-1.png', 'assets-v11/actors/char-pull-hard-2.png',
  'assets-v11/actors/char-pull-light-1.png', 'assets-v11/actors/char-pull-light-2.png', 'assets-v11/actors/char-ready.png',
  'assets-v11/actors/char-rise.png', 'assets-v11/actors/char-sad.png', 'assets-v11/actors/char-sit-breathe-1.png',
  'assets-v11/actors/char-sit-breathe-2.png', 'assets-v11/actors/char-sit-breathe-3.png', 'assets-v11/actors/char-snapped.png',
  'assets-v11/actors/char-win-1.png', 'assets-v11/actors/char-win-2.png', 'assets-v11/actors/char-yanked-1.png',
  'assets-v11/actors/char-yanked-2.png', 'assets-v11/actors/stool.png', 'assets-v13/monsters/cu-tre-con.png',
  'assets-v13/monsters/cu-tre.png', 'assets-v13/monsters/nguyet-long-con.png', 'assets-v13/monsters/nguyet-long.png',
  'assets-v13/monsters/ong-kinh-con.png', 'assets-v13/monsters/ong-kinh.png', 'assets-v13/monsters/sen-ma-con.png',
  'assets-v13/monsters/sen-ma.png', 'assets-v13/monsters/thuong-luong-con.png', 'assets-v13/monsters/thuong-luong.png',
  'assets-v13/monsters/thuy-quai-song-con.png', 'assets-v13/monsters/thuy-quai-song.png', 'assets-v13/npcs/anh-tu.png',
  'assets-v13/npcs/ba-ngoai.png', 'assets-v13/npcs/be-sen.png', 'assets-v13/npcs/chi-may.png',
  'assets-v13/npcs/chu-ut.png', 'assets-v13/npcs/co-hai.png', 'assets-v13/npcs/ong-ba.png',
  'assets-v13/npcs/ong-hai.png', 'assets-v13/cups/cu-tre-cup.png', 'assets-v13/cups/nguyet-long-cup.png',
  'assets-v13/cups/ong-kinh-cup.png', 'assets-v13/cups/sen-ma-cup.png', 'assets-v13/cups/thuong-luong-cup.png',
  'assets-v13/cups/thuy-quai-song-cup.png', 'assets-v13/floats/phao-do.png', 'assets-v13/floats/phao-go.png',
  'assets-v13/floats/phao-sen.png', 'assets-v13/floats/phao-trang.png', 'assets-v13/icons/khan-do.png',
  'assets-v13/icons/khan-xanh.png', 'assets-v13/icons/moc-chuan.png', 'assets-v13/icons/ngoai-hinh.png',
  'assets-v13/icons/o-ca.png', 'assets-v13/icons/thuy-quai.png', 'assets-v13/icons/vong-chuong.png',
  'assets-v13/cosmetics/preview-ao-do.png', 'assets-v13/cosmetics/preview-ao-hong.png', 'assets-v13/cosmetics/preview-ao-teal.png',
  'assets-v13/cosmetics/preview-ao-tim.png', 'assets-v13/cosmetics/preview-ao-vang.png', 'assets-v13/cosmetics/preview-mu-do.png',
  'assets-v13/cosmetics/preview-mu-rom.png', 'assets-v13/cosmetics/preview-mu-tim.png', 'assets-v13/cosmetics/preview-mu-xanh.png',
  'assets-v13/cosmetics/masks/char-balance-1.png', 'assets-v13/cosmetics/masks/char-balance-2.png', 'assets-v13/cosmetics/masks/char-cast-back.png',
  'assets-v13/cosmetics/masks/char-cast-release.png', 'assets-v13/cosmetics/masks/char-cast-swing.png', 'assets-v13/cosmetics/masks/char-danger-1.png',
  'assets-v13/cosmetics/masks/char-danger-2.png', 'assets-v13/cosmetics/masks/char-hook.png', 'assets-v13/cosmetics/masks/char-pull-hard-1.png',
  'assets-v13/cosmetics/masks/char-pull-hard-2.png', 'assets-v13/cosmetics/masks/char-pull-light-1.png', 'assets-v13/cosmetics/masks/char-pull-light-2.png',
  'assets-v13/cosmetics/masks/char-ready.png', 'assets-v13/cosmetics/masks/char-rise.png', 'assets-v13/cosmetics/masks/char-sad.png',
  'assets-v13/cosmetics/masks/char-sit-breathe-1.png', 'assets-v13/cosmetics/masks/char-sit-breathe-2.png', 'assets-v13/cosmetics/masks/char-sit-breathe-3.png',
  'assets-v13/cosmetics/masks/char-snapped.png', 'assets-v13/cosmetics/masks/char-win-1.png', 'assets-v13/cosmetics/masks/char-win-2.png',
  'assets-v13/cosmetics/masks/char-yanked-1.png', 'assets-v13/cosmetics/masks/char-yanked-2.png', 'assets-v13/cat/khan-do-happy.png',
  'assets-v13/cat/khan-do-idle.png', 'assets-v13/cat/khan-do-startled.png', 'assets-v13/cat/khan-do-watch.png',
  'assets-v13/cat/khan-xanh-happy.png', 'assets-v13/cat/khan-xanh-idle.png', 'assets-v13/cat/khan-xanh-startled.png',
  'assets-v13/cat/khan-xanh-watch.png', 'assets-v13/cat/vong-chuong-happy.png', 'assets-v13/cat/vong-chuong-idle.png',
  'assets-v13/cat/vong-chuong-startled.png', 'assets-v13/cat/vong-chuong-watch.png', 'assets-v16/cups/mach-long-cup.png',
  'assets-v16/env/bg-hang.png', 'assets-v16/env/map-hang.png', 'assets-v16/fish/hang0-golden.png',
  'assets-v16/fish/hang0-rainbow.png', 'assets-v16/fish/hang0.png', 'assets-v16/fish/hang1-golden.png',
  'assets-v16/fish/hang1-rainbow.png', 'assets-v16/fish/hang1.png', 'assets-v16/fish/hang10-golden.png',
  'assets-v16/fish/hang10-rainbow.png', 'assets-v16/fish/hang10.png', 'assets-v16/fish/hang11-golden.png',
  'assets-v16/fish/hang11-rainbow.png', 'assets-v16/fish/hang11.png', 'assets-v16/fish/hang2-golden.png',
  'assets-v16/fish/hang2-rainbow.png', 'assets-v16/fish/hang2.png', 'assets-v16/fish/hang3-golden.png',
  'assets-v16/fish/hang3-rainbow.png', 'assets-v16/fish/hang3.png', 'assets-v16/fish/hang4-golden.png',
  'assets-v16/fish/hang4-rainbow.png', 'assets-v16/fish/hang4.png', 'assets-v16/fish/hang5-golden.png',
  'assets-v16/fish/hang5-rainbow.png', 'assets-v16/fish/hang5.png', 'assets-v16/fish/hang6-golden.png',
  'assets-v16/fish/hang6-rainbow.png', 'assets-v16/fish/hang6.png', 'assets-v16/fish/hang7-golden.png',
  'assets-v16/fish/hang7-rainbow.png', 'assets-v16/fish/hang7.png', 'assets-v16/fish/hang8-golden.png',
  'assets-v16/fish/hang8-rainbow.png', 'assets-v16/fish/hang8.png', 'assets-v16/fish/hang9-golden.png',
  'assets-v16/fish/hang9-rainbow.png', 'assets-v16/fish/hang9.png', 'assets-v16/icons/hang.png',
  'assets-v16/items/bait-dom.png', 'assets-v16/items/rod-mach.png', 'assets-v16/monsters/mach-long-con.png',
  'assets-v16/monsters/mach-long.png', 'assets-v16/tank/bg-hang.png', 'assets-v16/tank/nam-den.png',
  'assets-v16/tank/thach-nhu.png', 'assets-v16/tank/tinh-the-mach.png', 'assets-v22/logo-main.png'
];
/* PRECACHE:END */
