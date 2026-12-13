'use strict';
/* Câu Cá Chill — tự nhận bản mới, chống cache/tab cũ.
   GitHub Pages giữ index tới 10 phút (max-age=600) và tab mở lâu không
   bao giờ tự tải lại, nên mỗi lần mở (và khi quay lại tab, tiết chế)
   ta hỏi version.json KHÔNG cache. Khác bản nhúng dưới đây thì tải lại
   đúng MỘT lần bằng ?v=<bản server>; sessionStorage guard theo đích
   (đường dẫn + bản) chặn vòng lặp kể cả khi CDN còn trả index cũ.
   Không đụng localStorage nên save nguyên vẹn. Lỗi mạng/offline: im
   lặng chơi tiếp. Đang ?shot= (chụp kiểm thử) thì không tự kiểm tra.
   Đang câu/có hộp thoại thì hoãn, chờ về rảnh mới tải lại. */
(function () {
var VERSION = 'v13';
var MIN_CHECK_GAP_MS = 60000;    /* quay lại tab: tối đa 1 lần/phút */
var PENDING_POLL_MS = 5000;      /* hoãn vì đang câu: chỉ nhìn trạng thái máy, không fetch */
var state = { version: VERSION, serverVersion: null, lastCheckAt: null,
              lastAction: 'init', pendingVersion: null, checks: 0, lastError: null,
              pwa: 'off' };
var swRegistration = null;
var inflight = null, pendingTimer = null, pendingReplace = null, memoryGuard = {};

function isShot() {
  try { return new URLSearchParams(window.location.search).has('shot'); }
  catch (e) { return /[?&]shot=/.test(window.location.search); }
}
function guardKey(v) { return 'ccUpdateTried:' + window.location.pathname + ':' + v; }
function guardSeen(v) {
  if (memoryGuard[guardKey(v)]) return true;
  try { return !!window.sessionStorage.getItem(guardKey(v)); } catch (e) { return false; }
}
function guardMark(v) {
  memoryGuard[guardKey(v)] = 1;
  try { window.sessionStorage.setItem(guardKey(v), '1'); } catch (e) { /* bộ nhớ tạm ở trên vẫn chặn trong phiên này */ }
}
function validVersion(v) {
  if (typeof v === 'number' && isFinite(v)) v = String(v);
  return typeof v === 'string' && /^[A-Za-z0-9._-]{1,32}$/.test(v) ? v : null;
}
/* Rảnh = không đang quăng/chờ/cắn/kéo cá và không có hộp thoại đang mở.
   __game chưa có (trang vừa mở, app chưa chạy) thì coi là rảnh. */
function safeToReload() {
  try {
    var g = window.__game;
    if (!g) return true;
    var f = g.fishing && g.fishing();
    if (f && f.phase && f.phase !== 'idle') return false;
    if (g.modal && g.modal()) return false;
    return true;
  } catch (e) { return true; }
}
function targetUrl(v) {
  var u = new URL(window.location.href);
  u.searchParams.set('v', v);        /* giữ mọi query khác (kể cả shot) + hash */
  return u.toString();
}
function currentUrlVersion() {
  try { return new URL(window.location.href).searchParams.get('v'); } catch (e) { return null; }
}
function clearPending() {
  state.pendingVersion = null; pendingReplace = null;
  if (pendingTimer) { clearInterval(pendingTimer); pendingTimer = null; }
}
/* Trả kết quả; chỉ điều hướng cùng trang với query v=, không đi đâu khác. */
function applyVersion(serverVersion, opts) {
  opts = opts || {};
  state.serverVersion = serverVersion;
  if (serverVersion === VERSION) { clearPending(); state.lastAction = 'none';
    return { version: VERSION, serverVersion: serverVersion, action: 'none' }; }
  if (guardSeen(serverVersion) || currentUrlVersion() === serverVersion) {
    guardMark(serverVersion); clearPending(); state.lastAction = 'guarded';
    return { version: VERSION, serverVersion: serverVersion, action: 'guarded' };
  }
  if (!opts.force && !safeToReload()) {
    state.pendingVersion = serverVersion;
    pendingReplace = opts.replace || pendingReplace;
    state.lastAction = 'deferred';
    if (!pendingTimer) pendingTimer = setInterval(function () {
      if (state.pendingVersion && safeToReload())
        applyVersion(state.pendingVersion, { replace: pendingReplace });
    }, PENDING_POLL_MS);
    return { version: VERSION, serverVersion: serverVersion, action: 'deferred' };
  }
  var url = targetUrl(serverVersion);
  guardMark(serverVersion);          /* đánh dấu TRƯỚC khi đi: CDN cũ cũng không lặp */
  clearPending(); state.lastAction = 'reload';
  (opts.replace || function (u) { window.location.replace(u); })(url);
  return { version: VERSION, serverVersion: serverVersion, action: 'reload', url: url };
}
/* check() / check(true) / check({force, serverVersion, fetch, replace})
   - mặc định: fetch version.json no-store; ?shot= thì bỏ qua.
   - force: bỏ qua shot + hoãn đang-câu (dành kiểm thử), guard vẫn giữ.
   - serverVersion / fetch / replace: móc tiêm cho kiểm thử tự động.
   Promise không bao giờ reject; kết quả {version, serverVersion, action, url?}
   action: none | reload | guarded | deferred | skipped-shot | error. */
function check(opts) {
  if (opts === true) opts = { force: true };
  opts = opts || {};
  if (!opts.force && isShot()) { state.lastAction = 'skipped-shot';
    return Promise.resolve({ version: VERSION, serverVersion: state.serverVersion, action: 'skipped-shot' }); }
  if (opts.serverVersion !== undefined) {
    var injected = validVersion(opts.serverVersion);
    if (!injected) { state.lastAction = 'error'; state.lastError = 'bad-version';
      return Promise.resolve({ version: VERSION, serverVersion: null, action: 'error' }); }
    return Promise.resolve(applyVersion(injected, opts));
  }
  if (inflight) return inflight;
  var doFetch = opts.fetch || (window.fetch && window.fetch.bind(window));
  if (!doFetch) { state.lastAction = 'error'; state.lastError = 'no-fetch';
    return Promise.resolve({ version: VERSION, serverVersion: null, action: 'error' }); }
  state.checks++; state.lastCheckAt = Date.now();
  inflight = doFetch('version.json?t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { if (!r || !r.ok) throw new Error('http-' + (r && r.status)); return r.json(); })
    .then(function (j) {
      var v = validVersion(j && j.version);
      if (!v) throw new Error('bad-version');
      state.lastError = null;
      return applyVersion(v, opts);
    })
    .catch(function (e) {
      state.lastAction = 'error'; state.lastError = String(e && e.message || e);
      return { version: VERSION, serverVersion: state.serverVersion, action: 'error' };
    })
    .then(function (res) { inflight = null; return res; });
  return inflight;
}

window.__ccUpdate = { version: VERSION, check: check, state: state,
  getState: function () { return { version: state.version, serverVersion: state.serverVersion,
    lastCheckAt: state.lastCheckAt, lastAction: state.lastAction,
    pendingVersion: state.pendingVersion, checks: state.checks, lastError: state.lastError,
    pwa: state.pwa }; } };

/* PWA (sw.js): cài được lên màn hình chính + chơi offline sau lần tải
   đầu. Chỉ đăng ký sau khi trang tải xong để không tranh mạng với
   hình màn đầu; ?shot= kiểm thử thì không đăng ký. updateViaCache
   'none' để trình duyệt luôn hỏi sw.js mới từ máy chủ, không kẹt
   service worker cũ trong HTTP cache. Hỏng ở đây không được chặn
   game: mọi lỗi chỉ ghi vào state rồi chơi tiếp như trang web thường. */
function registerPWA() {
  try {
    if (isShot() || !('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' &&
        !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return;
    state.pwa = 'registering';
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' })
      .then(function (reg) {
        swRegistration = reg;
        state.pwa = reg.active ? 'active' : 'installing';
        navigator.serviceWorker.ready.then(function () { state.pwa = 'active'; });
        return reg.update();
      })
      .catch(function (e) {
        if (state.pwa !== 'active') state.pwa = 'error';
        state.lastError = 'pwa: ' + String(e && e.message || e);
      });
  } catch (e) { state.pwa = 'error'; }
}
if (document.readyState === 'complete') setTimeout(registerPWA, 1000);
else window.addEventListener('load', function () { setTimeout(registerPWA, 1000); });

check();                              /* lúc mở */
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState !== 'visible') return;
  if (swRegistration) swRegistration.update().catch(function () { /* offline */ });
  if (state.lastCheckAt && Date.now() - state.lastCheckAt < MIN_CHECK_GAP_MS) return;
  check();                            /* tab cũ mở lâu quay lại là nhận bản mới */
});
})();
