'use strict';
/* Câu Cá Chill v8 — giao diện Canvas dọc 720x1280, PIXEL 100% kể cả chữ (một lưới 2px:
   backing cố định, font bitmap CCPixelFont, khung tô đặc pxFrame, không stroke/scale/rotate
   trên canvas game). Chạm một tay. Nhân vật/mèo chill: mỗi trạng thái một pose yên.
   Logic nằm ở logic.js, hình vẽ ở art.js, âm thanh ở audio.js. */
(function () {
var W = 720, H = 1280, NAV_Y = 1152, HUD_H = 104;
var canvas = document.getElementById('game'), c = canvas.getContext('2d');
var A = window.CCArt, L = window.CC, SND = window.CCAudio, PF = window.CCPixelFont;
/* Lưới pixel duy nhất: mọi hình chữ nhật của app khóa hai đầu vào lưới
   2px (1 pixel art = 2x2px logic). Khung bo dùng A.rr/A.pxFrame (tự
   khóa lưới trong art.js), chữ dùng PF (tự khóa), sprite qua pipeline
   buffer native của art.js — không đường vẽ nào sinh pixel 1px/nhoè. */
function snap2(v) { return Math.round(v / 2) * 2; }
function R(x, y, w, h) {
  var x0 = snap2(x), y0 = snap2(y), x1 = snap2(x + w), y1 = snap2(y + h);
  if (x1 !== x0 && y1 !== y0) c.fillRect(x0, y0, x1 - x0, y1 - y0);
}
/* Alpha hiệu ứng theo bậc 1/4 như art.js: nhấp nháy kiểu pixel, không mờ liên tục */
function aStep(a) { return Math.max(0, Math.min(1, Math.round(a * 4) / 4)); }
/* Đợt 8: đo chữ pixel là hàm thuần của (chuỗi, cỡ, đậm) nhưng fitTxt/
   wrap hỏi lại hàng trăm lần mỗi khung (chuẩn hoá + cộng glyph từng
   ký tự). Cache ở app, font bitmap giữ nguyên không sửa. */
var _pfMeasure = PF.measure, _measureCache = {}, _measureKeys = [];
PF.measure = function (str, size, weight) {
  var key = size + '|' + weight + '|' + str, hit = _measureCache[key];
  if (hit !== undefined) return hit;
  var v = _pfMeasure(str, size, weight);
  _measureCache[key] = v; _measureKeys.push(key);
  if (_measureKeys.length > 1600)
    _measureKeys.splice(0, 400).forEach(function (k) { delete _measureCache[k]; });
  return v;
};
/* Vẽ một lớp tĩnh vào cache của art.js: tạm tráo ctx toàn cục để mọi
   helper sẵn có (R/panel/texture...) vẽ y nguyên vào canvas ngoài màn
   hình, gốc chẵn nên pixel trùng đúng lưới khi blit lại. */
function layerAt(key, x, y, w, h, paint) {
  var ox = snap2(x), oy = snap2(y);
  A.blitLayer(c, A.cachedLayer(key, w, h, function (g) {
    var old = c; c = g; g.translate(-ox, -oy);
    try { paint(); } finally { c = old; }
  }), ox, oy);
}
var SAVE_KEY = 'cau-ca-chill-v1';
var params = new URLSearchParams(location.search);
var SHOT = params.get('shot');
var INK = '#173a4a', MUTED = '#4a6673', TEAL = '#0e8f7d', TEAL_D = '#0a6e61',
    GOLD = '#f2b52e', CORAL = '#ff7a59', CARD = '#ffffff';

/* Backing CỐ ĐỊNH 720x1280 ở mọi máy/DPR (transform 1): ảnh game luôn
   đúng một lưới 360x640 pixel art; CSS chỉ phóng nguyên khung cho vừa
   màn (image-rendering: pixelated trong index), không cắt UI — màn dài
   như HONOR X9c 1224x2700 hay màn ngang đều letterbox trọn 720:1280.
   Cảm ứng ánh xạ qua getBoundingClientRect nên không phụ thuộc cỡ CSS. */
function fit() {
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  var scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  var cssW = Math.max(1, Math.floor(W * scale));
  canvas.style.width = cssW + 'px';
  canvas.style.height = Math.round(cssW * H / W) + 'px';
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', function () { setTimeout(fit, 60); });
window.addEventListener('load', fit);
fit();
var _fitW = 0, _fitH = 0;

/* ---------------- Trạng thái + lưu ---------------- */
var S, offlineReport = null;
function load() {
  var now = Date.now(), text = null;
  try { text = localStorage.getItem(SAVE_KEY); } catch (e) { /* riêng tư */ }
  S = L.deserialize(text, now);
  sanitizeSave();
  L.ensureQuests(S, now);
  L.ensureV8(S, now, Math.random);
  var rep = L.tick(S, now);
  if (rep.gapMs > 15 * 60 * 1000 && (rep.coins > 0 || rep.netFish > 0 || rep.grew > 0))
    offlineReport = rep;
}
/* Save cũ/sửa tay/hỏng một phần không được làm sập game: bỏ đúng mục
   không còn tồn tại (loài/nơi/món lạ), kẹp số hỏng về giá trị an toàn.
   Save hợp lệ đi qua nguyên vẹn — không đổi khóa, không đổi version. */
/* Cài đặt đợt 10 nằm ngay trong S.settings của save cũ: thiếu trường
   thì bù đúng hành vi trước đây (âm lượng 80 = mức cũ, rung bật, hiệu
   ứng đủ, không tiết kiệm pin), không đổi khóa save hay version.
   Giá trị lạ/sửa tay bị kẹp về miền an toàn thay vì làm câm game. */
function normalizeSettings(st) {
  if (!st.settings || typeof st.settings !== 'object') st.settings = {};
  var q = st.settings;
  [['music', true], ['sfx', true], ['fx', true], ['reduceFx', false],
   ['vibrate', true], ['battery', false]].forEach(function (it) {
    if (typeof q[it[0]] !== 'boolean') q[it[0]] = it[1];
  });
  ['musicVol', 'sfxVol'].forEach(function (k) {
    var v = typeof q[k] === 'number' ? q[k] : NaN;
    q[k] = isFinite(v) ? Math.max(0, Math.min(100, Math.round(v / 5) * 5)) : 80;
  });
  return q;
}
function sanitizeSave(state) {
  var st = state || S;
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }
  st.coins = Math.max(0, num(st.coins, 80)); st.level = Math.max(1, Math.floor(num(st.level, 1)));
  st.exp = Math.max(0, num(st.exp, 0));
  st.loc = L.LOCATIONS[st.loc] ? st.loc : 0;
  if (!L.RODS.filter(function (r) { return r.id === st.rod; }).length) st.rod = st.rods[0] || 'tre';
  if (!L.BAITS.filter(function (b) { return b.id === st.bait; }).length) st.bait = 'giun';
  function okFish(f) { return f && L.SPECIES_BY_ID[f.sp] && isFinite(+f.size); }
  st.basket = (st.basket || []).filter(okFish);
  st.tank.fish = (st.tank.fish || []).filter(okFish);
  st.tank.decor = (st.tank.decor || []).filter(function (id) {
    return L.TANK_DECOR.filter(function (d) { return d.id === id; }).length; });
  st.corner = (st.corner || []).filter(function (id) {
    return L.CORNER.filter(function (d) { return d.id === id; }).length; });
  Object.keys(st.nets || {}).forEach(function (k) {
    if (!L.LOCATIONS[+k] || !st.nets[k]) { delete st.nets[k]; return; }
    st.nets[k].fish = (st.nets[k].fish || []).filter(okFish);
  });
  Object.keys(st.collection || {}).forEach(function (k) {
    if (!L.SPECIES_BY_ID[k]) delete st.collection[k];
  });
  normalizeSettings(st);
  return st;
}
var saveTimer = 0;
function save(now) {
  if (SHOT) return;
  var write = function () {
    try { localStorage.setItem(SAVE_KEY, L.serialize(S)); } catch (e) { /* đầy bộ nhớ */ }
  };
  if (now) { write(); return; }
  clearTimeout(saveTimer); saveTimer = setTimeout(write, 250);
}
load();
SND.setSettings(S.settings);
/* V6: tải + giải mã 56 frame nhân vật/mèo NGAY lúc khởi động, đúng một lần ở
   đây (art.js cũng tự preload; startPower() còn chặn quăng tới khi đủ frame
   nên nhân vật không bao giờ tụt về sprite ngồi giữa lúc kéo cá). */
if (typeof A.preloadFight === 'function') A.preloadFight();
/* Đợt 18 QA: đóng/ẩn game phải CHẠY tick chứ không chỉ dời lastTick.
   Khung hình bị dừng khi ẩn và dt bị kẹp 0,05s nên nhịp tick 20 giây
   chưa kịp chạy nếu mở lại rồi đóng nhanh — bản cũ dời lastTick là
   nuốt mất xu bể/lưới của cả khoảng ẩn. Hiện lại thì ensure+tick ngay
   để qua ngày cũng đúng luôn, không chờ nhịp 20 giây. */
window.addEventListener('pagehide', function () {
  if (!SHOT) L.tick(S, Date.now());
  save(true);
});
document.addEventListener('visibilitychange', function () {
  if (SHOT) return;
  if (document.hidden) { L.tick(S, Date.now()); save(true); }
  else { ensureAll(Date.now()); L.tick(S, Date.now()); }
});

var screen = 'fish', modal = null, toasts = [], particles = [];
var ui = { basketPage:0, basketSort:'moi', tankTab:'be', tankFishPage:0, decorPage:0,
           shopTab:'can', shopPage:0, colLoc:0, colTab:'loai', colFilter:'all', setPage:0,
           questTab:'ngay', achPage:0, helpPage:0, moreTab:'hoso', mapLoc:null,
           recordPage:0, titlePage:0, weekTab:'tuan', journalPage:0 };
var T = 0, catHappyUntil = 0, charHappyUntil = 0, hookUntil = 0, foodFx = 0;
var fishing = { phase:'idle', power:0, powerDir:1, quality:0, bobber:null, timer:0,
                biteAt:0, fight:null, castFrom:null, castTo:null, nibble:0, result:null,
                fightOriginX:0, outro:null };
var ambient = [], ambientLoc = -1;

function toast(msg, color) {
  /* Chạm liên tục vào nút bị chặn không xếp 3 toast giống hệt nhau */
  var same = toasts.filter(function (t) { return t.msg === msg; })[0];
  if (same) { same.t = T; return; }
  toasts.push({ msg: msg, color: color || INK, t: T });
  if (toasts.length > 3) toasts.shift();
}
/* Ba mức hiệu ứng ăn thật: Đủ như cũ; Giảm còn khoảng một phần ba hạt,
   bỏ chuyển cảnh và đèn flash ảnh; Tắt không sinh hạt nào. Số nổi và
   thông báo là thông tin chơi nên không bị tắt theo. */
function fxCount(n) {
  return S.settings.reduceFx ? Math.max(3, Math.round(n / 3)) : n;
}
function buzz(ms) {
  if (S.settings.vibrate && navigator.vibrate)
    try { navigator.vibrate(ms); } catch (e) { /* máy không cho rung */ }
}
function burst(x, y, kind, n) {
  if (!S.settings.fx) return;
  for (var i = 0; i < fxCount(n || 16); i++)
    particles.push({ x:x, y:y, vx:(Math.random()-0.5)*340, vy:-Math.random()*340-60,
      life:0, max:0.7+Math.random()*0.7, kind:kind, r:3+Math.random()*6,
      col:['#ffffff','#bfe6f2','#6ee7ff'][i%3] });
}
function hearts(x, y) {
  if (!S.settings.fx) return;
  for (var i = 0; i < fxCount(8); i++)
    particles.push({ x:x+(Math.random()-0.5)*70, y:y, vx:(Math.random()-0.5)*50,
      vy:-70-Math.random()*70, life:0, max:1.2+Math.random()*0.6, kind:'heart', r:9+Math.random()*8 });
}
/* ================================================================
   V8 GAME FEEL — hạ tầng dùng chung mọi màn
   pressed state thật, chuyển cảnh ô pixel, xu bay về HUD + số nổi,
   mục tiêu tiếp theo, popup lên cấp xếp hàng. Chỉ hiển thị/điều hướng:
   kinh tế + gameplay vẫn của logic.js. Màn mới đợt sau gắn bằng
   goScreen()/floater()/nextGoal() thay vì tự chế hiệu ứng riêng.
   ================================================================ */
var transition = null, floaters = [], denied = null, pendingLevel = null;
var pendingMap = null;   /* đợt 14: đủ mảnh/mở rương, xếp hàng sau popup cá */
var displayedCoins = null, seenCoins = null, lastTap = { x: W / 2, y: 700, t: -9 };
function goScreen(id) {
  if (screen === id) { syncScene(); return; }
  screen = id;
  if (!SHOT && S.settings.fx && !S.settings.reduceFx) transition = { t0: T };
  syncScene();
}
/* ---- V8 tích hợp: cửa chung cho mọi hệ logic mới ---- */
function V8() { return L.v8of(S); }
var sceneKey = '', sceneAt = -9;
function syncScene(force) {
  /* frame() gọi mỗi khung: chỉ gửi lại khi đổi màn/nơi hoặc mỗi 0,5s
     (giờ/thời tiết không đổi nhanh hơn) — đỡ envAt + setScene 60 lần/s. */
  var k = S.loc + '|' + screen;
  if (!force && k === sceneKey && T - sceneAt < 0.5) return;
  sceneKey = k; sceneAt = T;
  if (SND.setScene) SND.setScene({ loc: S.loc, screen: screen, env: env() });
}
function ensureAll(now) {
  now = now || Date.now();
  L.ensureQuests(S, now);
  var r = L.ensureV8(S, now, Math.random);
  if (r.seasonChanged && !SHOT) SND.play('seasonNew');
  return r;
}
/* Đợt 9 — Sổ Khách Quý: guestList chấm điểm bể (ô mốc Chị Mây) và quét
   giỏ/bể cho 33 ô nên TUYỆT ĐỐI không gọi mỗi khung. Một cache 1 giây
   dùng chung cho sổ, badge, mục tiêu và kỷ vật hồ sơ; mọi hành động
   thật (mở sổ/góp/khoe/nhận/đổi) xóa cache ngay để không bao giờ cũ. */
var guestCache = null, guestCacheAt = 0;
function cachedGuests() {
  var now = Date.now();
  if (!guestCache || now - guestCacheAt > 1000) {
    guestCache = L.guestList(S, now); guestCacheAt = now;
  }
  return guestCache;
}
function dropGuestCache() {
  guestCache = null; badgeCache = null; questBadgeCacheKey = null;
}
/* Suy badge/kỷ vật từ chính danh sách đã cache — gọi guestBadge() hay
   guestKeepsakes() của logic là chấm lại cả sổ sau lưng cache. */
function guestSummary() {
  var list = cachedGuests();
  var open = list.filter(function (x) { return !x.locked && !x.claimed; });
  return { list: list,
    claimable: open.filter(function (x) { return x.canClaim; }).length,
    readySlots: open.reduce(function (n, x) {
      return n + x.slots.filter(function (y) { return y.ready; }).length; }, 0),
    claimed: list.filter(function (x) { return !x.repeat && x.claimed; }).length,
    repeat: list.filter(function (x) { return x.repeat; })[0] || null,
    repeatNotBefore: V8().guests.repeatNotBefore || 0,
    keepsakes: list.filter(function (x) { return x.claimed && x.keepsake; })
      .map(function (x) { return { id:x.id, client:x.client,
        name:x.keepsake.name, art:x.keepsake.art }; }) };
}
function openGuests(id) {
  dropGuestCache();
  modal = { type:'guests', id: id || null, confirm: null, reward: null };
}
var badgeCache = null, badgeCacheT = -9, badgeCacheKey = '';
function v8Badges() {
  /* nextGoal + claimable + nav hỏi badge nhiều lần trong CÙNG một khung,
     mỗi lần chấm lại đơn/bộ/tuần/mùa/triển lãm. Khóa theo T (đổi mỗi
     khung) + vài số đổi khi nhận thưởng nên badge không bao giờ cũ. */
  var key = Math.floor(T * 2) + '|' + S.coins + '|' + S.basket.length + '|' + S.tank.fish.length;
  if (badgeCache && badgeCacheKey === key) return badgeCache;
  badgeCacheKey = key;
  var v = V8(), now = Date.now();
  var clue = L.clueInfo(S), ch = L.challengeInfo(S), gs = guestSummary();
  var _badges = {
    orders: v.orders.filter(function (o) { return L.orderProgress(S, o).ready; }).length,
    sets: L.collectionSets(S).filter(function (x) { return x.done && !x.claimed; }).length,
    weekly: L.weeklyList(S).filter(function (x) { return x.done && !x.claimed; }).length,
    season: L.seasonList(S).filter(function (x) { return x.done && !x.claimed; }).length,
    clue: clue.done ? 1 : 0,
    challenge: ch && ch.done && !ch.claimed ? 1 : 0,
    gift: L.catGiftInfo(S, now).ready ? 1 : 0,
    exhibition: L.exhibitionInfo(S, now).canClaim ? 1 : 0,
    guests: gs.claimable, guestReady: gs.readySlots
  };
  badgeCache = _badges; return _badges;
}
var questBadgeCacheKey = null, questBadgeCache = 0;
function questBadgeCount() {
  var b = v8Badges();
  if (questBadgeCacheKey === badgeCacheKey) return questBadgeCache;
  questBadgeCacheKey = badgeCacheKey;
  questBadgeCache = L.questList(S).filter(function (q) { return q.done && !q.claimed; }).length +
    L.ACHIEVEMENTS.filter(function (a) {
      return S.claimedAch.indexOf(a.id) < 0 && L.achValue(S, a.key) >= a.target; }).length +
    b.orders + b.weekly + b.season + b.clue + b.challenge + b.guests;
  return questBadgeCache;
}
function rewardText(coins, shells, exp) {
  var out = [];
  if (coins) out.push('+' + fmt(coins) + ' xu');
  if (shells) out.push('+' + shells + ' vỏ sò');
  if (exp) out.push('+' + exp + ' EXP');
  return out.join(' · ');
}
/* Một đường nhận thưởng duy nhất: tiếng đúng hệ, hạt, popup lên cấp
   xếp hàng sau, lưu ngay — mọi nút Nhận của v8 đi qua đây. */
function claimFeedback(r, sound, label) {
  SND.play(sound || 'claim');
  burst(W / 2, 560, 'spark', 24);
  toast((label ? label + ' · ' : '') + rewardText(r.coins, r.shells, r.exp));
  if (r.levelUps) levelUpToast();
  save(true);
}
var recordCache = null, recordCacheT = -9;
function cachedRecords() {   /* recordBook chấm cả bể: 1 lần/giây là đủ */
  if (!recordCache || T - recordCacheT > 1) { recordCache = L.recordBook(S); recordCacheT = T; }
  return recordCache;
}
function dropRecordCache() { recordCache = null; }
var SEASON_ICON = { xuan:'v8/icons/season-spring', ha:'v8/icons/season-summer',
                    thu:'v8/icons/season-autumn', dong:'v8/icons/season-winter' };
var NET_MODE_ICON = { thuong:'v8/icons/net-normal', to:'v8/icons/net-big', dem:'v8/icons/net-night' };
function floater(x, y, msg, color) {
  floaters.push({ x: x, y: y, msg: msg, color: color || '#ffe79a', t: T });
  if (floaters.length > 5) floaters.shift();
}
/* Xu đổi ở bất kỳ đâu (bán/nhận thưởng/mua) đều thấy được: số HUD đếm
   chạy, xu pixel bay từ chỗ vừa chạm về ví, số nổi ngay tại chỗ. */
function watchCoins(dt) {
  if (displayedCoins === null || SHOT) { displayedCoins = seenCoins = S.coins; return; }
  if (S.coins !== seenCoins) {
    var diff = S.coins - seenCoins; seenCoins = S.coins;
    if (!SHOT && Math.abs(diff) < 500000) {
      var ox = T - lastTap.t < 1.2 ? lastTap.x : W / 2;
      var oy = T - lastTap.t < 1.2 ? lastTap.y : 700;
      floater(ox, oy - 44, (diff > 0 ? '+' : '') + fmt(diff) + ' xu',
        diff > 0 ? '#ffe79a' : '#ffb59d');
      if (diff > 0 && S.settings.fx)
        for (var i = 0; i < fxCount(Math.min(12, 4 + Math.floor(diff / 120))); i++)
          particles.push({ kind:'coin', life:-i * 0.05, max:0.72,
            x0: ox + (Math.random() - 0.5) * 90, y0: oy + (Math.random() - 0.5) * 50,
            x: ox, y: oy, vx:0, vy:0, r: 15 + Math.random() * 7 });
    }
  }
  var gap = S.coins - displayedCoins;
  displayedCoins = Math.abs(gap) < 1 ? S.coins
    : displayedCoins + Math.sign(gap) * Math.min(Math.abs(gap), Math.max(90, Math.abs(gap) * 5) * dt);
}
function drawTransition() {
  if (!transition) return;
  var age = (T - transition.t0) / 0.34;
  if (age >= 1.25) { transition = null; return; }
  var cell = 40;
  for (var y = 0; y < H; y += cell) for (var x = 0; x < W; x += cell) {
    var d = (x + y) / (W + H);                 /* sóng chéo ô vuông cứng */
    if (d > age * 1.15) { c.fillStyle = '#0d3542'; R(x, y, cell, cell); }
    else if (d > age * 1.15 - 0.07) { c.fillStyle = '#c9973f'; R(x, y, cell, cell); }
  }
}
function drawFloaters() {
  floaters = floaters.filter(function (f) { return T - f.t < 1.25; });
  floaters.forEach(function (f) {
    var age = T - f.t, steps = Math.floor(age * 14);   /* nhích từng nấc pixel */
    c.globalAlpha = age > 0.9 ? aStep(Math.max(0, (1.25 - age) / 0.35)) : 1;
    var w = PF.measure(f.msg, 27, 900) + 34;
    var x = L.clamp(f.x, w / 2 + 8, W - w / 2 - 8), y = Math.max(130, f.y - steps * 4);
    c.fillStyle = 'rgba(10,38,50,.92)'; A.rr(c, x - w / 2, y - 23, w, 46, 10); c.fill();
    A.pxFrame(c, x - w / 2 + 1, y - 22, w - 2, 44, 9, '#c9973f', 2.4);
    txt(f.msg, x, y + 1, 27, f.color, 'center', 900);
    c.globalAlpha = 1;
  });
}
function notEnough(price) {
  SND.play('denied');
  toast('Còn thiếu ' + fmt(price - S.coins) + ' xu — bán cá trong giỏ hoặc làm nhiệm vụ nhé');
}
function claimableCount() {
  var b = v8Badges();
  return questBadgeCount() - b.orders + b.sets + b.exhibition;
}
function expToLevel(target) {
  var n = -S.exp;
  for (var lv = S.level; lv < target; lv++) n += L.expNeed(lv);
  return Math.max(0, n);
}
/* Một mục tiêu duy nhất, đúng việc đáng làm nhất lúc này — người mới
   không phải đoán, người cũ luôn thấy cái mốc kế tiếp. */
function nextGoal() {
  var cap = L.basketCap(S.upgrades.basket);
  if (S.basket.length >= cap) {
    /* Giỏ đầy mà có đơn đủ cá thì giao đơn là cách dọn giỏ lời nhất —
       đừng đẩy người chơi vào giỏ toàn cá GIỮ rồi bí. */
    var readyOrders = S.stats.casts ? v8Badges().orders : 0;
    if (readyOrders) return { icon:'v8/icons/order-crate',
      text:'Giỏ đầy — giao ' + readyOrders + ' đơn làng để lấy chỗ và vỏ sò',
      short:'Giỏ đầy — giao đơn làng', screen:'quests', questTab:'don' };
    return { icon:'nav-basket', text:'Giỏ đầy ' + cap + ' con — bán từng con, bán hết hoặc thả vào bể', short:'Giỏ đầy — dọn giỏ nào', screen:'basket' };
  }
  if (!S.stats.casts)
    return { icon:'nav-fish', text:'Giữ nút xanh, thả khi kim vào vùng vàng', short:'Quăng cần vào vùng vàng', screen:'fish' };
  if (!S.stats.caught)
    return { icon:'fish', text:'Câu con đầu tiên — chờ chấm than, giật cần', short:'Câu con cá đầu tiên', screen:'fish' };
  var badges = v8Badges();
  if (badges.orders) return { icon:'v8/icons/order-crate',
    text:badges.orders + ' đơn làng đã đủ cá trong giỏ — giao lấy vỏ sò',
    short:badges.orders + ' đơn làng sẵn sàng', screen:'quests', questTab:'don' };
  if (badges.guests) return { icon:'v8/icons/legendary-fish',
    text:badges.guests + ' đơn khách quý đủ ô — mở sổ nhận thưởng',
    short:badges.guests + ' đơn khách quý xong', screen:'quests', questTab:'don',
    modal:'guests' };
  var ready = claimableCount(), questReady = ready - badges.sets - badges.exhibition;
  /* Đếm đúng chỗ sắp mở: thưởng nhiệm vụ, bộ sưu tầm và triển lãm
     nằm ba màn khác nhau, gộp một số rồi mở Nhiệm Vụ là chỉ sai. */
  if (questReady > 0) return { icon:'gift', text:'Có ' + questReady + ' phần thưởng đang chờ nhận', short:questReady + ' thưởng đang chờ', screen:'quests' };
  if (badges.sets) return { icon:'v8/icons/set-album',
    text:'Có ' + badges.sets + ' bộ sưu tầm xong rồi — vào nhận huy hiệu',
    short:badges.sets + ' bộ sưu tầm xong', screen:'collection', colTab:'bo' };
  if (badges.exhibition) return { icon:'v8/icons/exhibition',
    text:'Bể cá lên bậc triển lãm mới — vào Bể Cá nhận thưởng',
    short:'Nhận thưởng triển lãm', screen:'tank', tankTab:'trienlam' };
  if (badges.gift && S.stats.caught >= 3) return { icon:'v8/icons/mochi-gift',
    text:'Mochi mang quà tới rồi — chạm hộp quà cạnh mèo', short:'Mochi có quà hôm nay', screen:'fish' };
  var clueNow = L.clueInfo(S, env());
  if (clueNow.clue && clueNow.conditionNow && S.stats.caught >= 5) return { icon:'v8/icons/clue',
    text:'Manh mối đang đúng lúc ở ' + L.LOCATIONS[clueNow.loc].name + ' — cá quý dễ ra gấp 3',
    short:'Manh mối đúng lúc: ' + clueNow.species.name, screen:'quests', questTab:'ngay' };
  /* Bản đồ kho báu (đợt 14) chỉ chen vào khi đã có dấu X thật; đang gom
     mảnh thì nó nằm yên trong Chuyện làng, không thành nhiệm vụ đếm cá.
     Chạm biển là mở bản đồ làng đúng ghim đích để đi câu. */
  var tmap = L.treasureMapInfo(S);
  if (tmap.target >= 0) return { icon:'items/treasure',
    text:'Bản đồ kho báu: dấu X ở ' + L.LOCATIONS[tmap.target].name +
      ' · đã câu ' + tmap.dig + '/' + tmap.digNeed + ' con ở đó',
    short:'Kho báu ở ' + L.LOCATIONS[tmap.target].name + ' · ' + tmap.dig + '/' + tmap.digNeed,
    modal:'locations', mapLoc:tmap.target };
  if (S.basket.length && !S.stats.sold && !S.tank.fish.length)
    return { icon:'coin-pouch', text:'Mở Giỏ: bán lấy xu hoặc thả vào bể', short:'Mở Giỏ: bán hoặc thả bể', screen:'basket' };
  var netKeys = Object.keys(S.nets).filter(function (k) { return S.nets[k].fish.length; });
  var netFish = netKeys.reduce(function (a, k) { return a + S.nets[k].fish.length; }, 0);
  if (netFish) return { icon:'net', text:'Lưới ở ' + L.LOCATIONS[+netKeys[0]].name + ' giữ ' + netFish + ' con cá — thu về nào',
    short:'Thu ' + netFish + ' cá trong lưới', modal:'locations', mapLoc:+netKeys[0] };
  if (Math.floor(S.tank.pending) >= 40)
    return { icon:'nav-tank', text:'Bể cá đã sinh ' + fmt(S.tank.pending) + ' xu — vào thu nhé', short:'Thu ' + fmt(S.tank.pending) + ' xu trong bể', screen:'tank' };
  if (badges.guestReady && S.level >= 3) return { icon:'v8/icons/legendary-fish',
    text:'Có cá hợp Sổ Khách Quý — góp cho an toàn',
    short:'Có cá góp vào Sổ Khách Quý', screen:'quests', questTab:'don', modal:'guests' };
  /* Chợ Sớm chỉ chen vào khi giỏ thật sự có cá thường đang được giá:
     không biến bảng giá mỗi ngày thành một nhiệm vụ, cũng không dụ
     bán cá biển GIỮ. Tính lại ngay lúc hỏi để qua nửa đêm là bảng mới. */
  var marketFish = L.marketSummary(S, S.basket, Date.now()).items
    .filter(function (x) { return x.info.delta > 0 && !fishProtection(x.fish); });
  if (marketFish.length) {
    var marketDelta = marketFish.reduce(function (a, x) { return a + x.info.delta; }, 0);
    return { icon:'v8/icons/price-board',
      text:'Chợ Sớm: ' + marketFish.length + ' cá thường được giá (+' + fmt(marketDelta) + ')',
      short:'Chợ Sớm: ' + marketFish.length + ' cá được giá',
      screen:'basket', modal:'market' };
  }
  /* Ghim sổ cá (đợt 15) đứng SAU mọi việc khẩn/có thưởng đang chờ ở
     trên (giỏ đầy, đơn đủ cá, thưởng, quà, manh mối đúng lúc, dấu X
     kho báu, lưới, bể, Khách Quý, chợ) nhưng trước gợi ý mua cần/mở
     nơi chung chung: đó là đích người chơi tự chọn. Tên loài chưa gặp
     vẫn giấu như trong sổ, chỉ nói độ hiếm, nơi và lúc này có hợp không. */
  var pin = L.pinnedSpeciesInfo(S, env());
  if (pin) {
    var pinWhat = pin.rarity.name + (pin.nightSpecies ? ' đêm' : '');
    /* Biển chỉ rộng 554px chữ pixel: dạng ngắn này vừa cả Sử Thi đêm
       ở Bờ Biển lẫn Huyền Thoại Hồ Trăng khóa cấp, hộp sổ nói đủ câu. */
    return { icon:'location',
      text:'Ghim sổ: ' + pinWhat + ' · ' + pin.location.name +
        (!pin.unlocked ? ' · cấp ' + pin.location.level
          : pin.status === 'hop' ? ' · đang hợp'
          : pin.status === 'chua' ? ' · chờ tối' : ''),
      short:'Ghim: ' + pinWhat + ' · ' + pin.location.name,
      screen:'collection', colTab:'loai', speciesId:pin.species.id };
  }
  /* Mua nhảy cóc được (Carbon trước Gỗ) nên chỉ gợi cần MẠNH HƠN
     cần tốt nhất đang có, không dụ mua lại cần yếu hơn. */
  var bestRod = Math.max.apply(null, S.rods.map(function (id) {
    return L.RODS.findIndex(function (r) { return r.id === id; }); }).concat([0]));
  var rod = L.RODS[bestRod + 1];
  if (rod && S.coins >= rod.price)
    return { icon:'arrow-up', text:'Đủ xu sắm ' + rod.name + ' rồi!', short:'Sắm ' + rod.name, screen:'shop', shopTab:'can' };
  var loc = L.LOCATIONS.filter(function (l, i) { return !L.locUnlocked(S, i); })[0];
  if (loc)
    return { icon:'location', text:'Cấp ' + loc.level + ' mở ' + loc.name +
      ' — còn ' + fmt(expToLevel(loc.level)) + ' EXP', short:'Cấp ' + loc.level + ' mở ' + loc.name, screen:'fish' };
  if (rod) return { icon:'coin', text:'Để dành ' + fmt(rod.price - S.coins) + ' xu nữa cho ' + rod.name, short:'Để dành xu sắm cần mới', screen:'shop', shopTab:'can' };
  var seen = L.achValue(S, 'species');
  if (seen < 72) return { icon:'nav-collection', text:'Sổ cá ' + seen + '/72 loài — cá đêm ra khi trời tối', short:'Sổ cá ' + seen + '/72 loài', screen:'collection' };
  return { icon:'crown', text:'Trọn bộ 72 loài — giờ săn cá Cầu Vồng thôi', short:'Săn cá Cầu Vồng', screen:'fish' };
}
function drawGoalSign(y) {
  var g = nextGoal(), x = 24, w = W - 48, h = 62;
  c.save(); c.shadowColor = 'rgba(5,22,32,.5)'; c.shadowBlur = 0; c.shadowOffsetY = 6;
  c.fillStyle = '#123f4c'; A.rr(c, x, y, w, h, 14); c.fill(); c.restore();
  A.texture(c, 'wood-dark-teal', x, y, w, h, 14, 'rgba(5,28,38,.28)');
  A.pxFrame(c, x + 1, y + 1, w - 2, h - 2, 13, '#c9973f', 2.6);
  A.circ(c, x + 16, y + 12, 4, '#e8c47a'); A.circ(c, x + w - 16, y + 12, 4, '#e8c47a');
  A.drawImg(c, g.icon.indexOf('/') >= 0 ? g.icon : 'icons/' + g.icon, x + 38, y + h / 2, 52, 52, { shadow: true });
  txt('MỤC TIÊU', x + 72, y + 15, 18, '#e8c47a', 'left', 900);
  /* Đợt 17 QA: mục tiêu dài (giỏ đầy 28 con…) bị cắt ba chấm ở cỡ sàn;
     mọi mục tiêu đều có sẵn bản short nên dùng bản đó khi bản dài không vừa. */
  fitTxt(PF.measure(g.text, 18, 800) > w - 118 && g.short ? g.short : g.text,
    x + 72, y + 42, 22, '#fff3d9', 'left', w - 118, 800);
  A.icon(c, 'arrow-right', x + w - 28, y + h / 2, 34);
  buttons.push({ x:x, y:y, w:w, h:h, label:'Mục tiêu: ' + g.text, o:{}, cb: function () {
    SND.play('tap');
    if (g.shopTab) { ui.shopTab = g.shopTab; ui.shopPage = 0; }
    if (g.questTab) ui.questTab = g.questTab;
    if (g.colTab) ui.colTab = g.colTab;
    if (g.tankTab) ui.tankTab = g.tankTab;
    if (g.mapLoc !== undefined) ui.mapLoc = g.mapLoc;
    if (g.speciesId) { ui.colLoc = L.SPECIES_BY_ID[g.speciesId].loc;
      ui.colFilter = 'missing'; goScreen('collection');
      modal = { type:'species', sp:L.SPECIES_BY_ID[g.speciesId] }; }
    else if (g.modal === 'guests') { goScreen('quests'); openGuests(); }
    else if (g.modal === 'market') { goScreen('basket'); modal = { type:'market' }; }
    else if (g.modal) modal = { type: g.modal };
    else if (g.screen && g.screen !== 'fish') goScreen(g.screen);
    else toast(g.text);
  } });
}
/* ================================================================
   V8 ĐỢT 2 — dữ liệu thật cho bản đồ / hồ sơ / giỏ / bể / lịch.
   Không thêm trường save nào: mọi thứ suy từ state v1 sẵn có và
   API logic cũ. Cá đã bán không còn giá trong save nên "đắt nhất"
   chỉ tính cá đang giữ; lịch hỏi thẳng L.envAt ở mốc tương lai
   (hàm xác định theo thời gian) chứ không đoán dự báo.
   ================================================================ */
function priceMulText(n) { return 'x' + String(n).replace('.', ','); }
function locSeen(i) {
  return L.SPECIES.filter(function (sp) {
    return sp.loc === i && S.collection[sp.id] && S.collection[sp.id].n; }).length;
}
function expProgressToLevel(target) {
  var have = S.exp, need = 0, lv;
  for (lv = 1; lv < S.level; lv++) have += L.expNeed(lv);
  for (lv = 1; lv < target; lv++) need += L.expNeed(lv);
  return need ? L.clamp(have / need, 0, 1) : 1;
}
function travelTo(i, note) {
  S.loc = i; ambientLoc = -1; resetFishing(); modal = null;
  goScreen('fish'); syncScene(); SND.play('travel');
  toast(L.LOCATIONS[i].name + (note || '')); save();
}
/* Một lý do giữ cá duy nhất để thẻ giỏ và hộp xác nhận nói cùng một
   tiếng: biến thể > Hiếm trở lên > loài mới gặp 1 lần > kỷ lục loài. */
function fishProtection(f) {
  var sp = L.SPECIES_BY_ID[f.sp], rec = S.collection[f.sp];
  if (!sp) return { code:'la', label:'GIỮ' };
  if (f.variant === 'cauvong') return { code:'bien-the', label:'CẦU VỒNG' };
  if (f.variant === 'vang') return { code:'bien-the', label:'CÁ VÀNG' };
  if (sp.rarity >= 2) return { code:'hiem', label:L.RARITIES[sp.rarity].name.toUpperCase() };
  if (!rec || !rec.n || rec.n <= 1) return { code:'moi', label:'LOÀI MỚI' };
  if ((rec.best && f.size >= rec.best - 0.001) ||
      (S.stats.biggest && f.size >= S.stats.biggest - 0.001))
    return { code:'ky-luc', label:'KỶ LỤC' };
  return null;
}
/* ---- Chợ Sớm đợt 11: UI không tự tính công thức ----
   Mọi đường vẽ truyền Date.now() của chính khung đó và mọi nút bán
   tính Date.now() lại trong callback, nên modal mở qua nửa đêm không
   bao giờ bán theo bảng hôm qua. Đơn/Khách Quý/kỷ lục không đi qua
   các helper này. */
function marketPercentText(percent) {
  return (percent > 0 ? '+' : '') + percent + '%';
}
function marketTagText(info) {
  if (!info) return '';
  if (info.protected) return 'GIỮ GIÁ';
  return info.percent ? 'CHỢ ' + marketPercentText(info.percent) : '';
}
function drawMarketTag(info, x, y, align) {
  var label = marketTagText(info);
  if (!label) return 0;
  var w = PF.measure(label, 18, 900) + 22;
  var px = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  var col = info.protected ? '#176276' : info.percent > 0 ? '#0a6e61' : '#c94a4a';
  c.fillStyle = col; A.rr(c, px, y - 15, w, 30, 9); c.fill();
  A.pxFrame(c, px + 1, y - 14, w - 2, 28, 8, '#e8c47a', 2);
  txt(label, px + w / 2, y + 1, 18, '#ffffff', 'center', 900);
  return w;
}
function marketCoinText(n) {
  /* Icon xu đã đứng cạnh số: giá năm chữ số bỏ chữ "xu" thay vì đè nút Bán */
  return fmt(n) + (Math.abs(n) < 10000 ? ' xu' : '');
}
function marketDeltaText(n) {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)) + ' xu';
}
function marketDateText(board) {
  var d = String(board.date).split('-');
  return d.length === 3 ? d[2] + '/' + d[1] + '/' + d[0] : board.date;
}
function basketEntries(sort, now) {
  var at = typeof now === 'number' ? now : Date.now();
  var out = S.basket.map(function (f, idx) {
    var info = L.marketPriceInfo(S, f, at);
    return { f:f, idx:idx, sp:L.SPECIES_BY_ID[f.sp],
             price:info ? info.price : L.baseSellPrice(S, f),
             basePrice:info ? info.basePrice : L.baseSellPrice(S, f),
             market:info, keep:fishProtection(f) };
  }).filter(function (e) { return !!e.sp; });
  var variantRank = function (f) { return f.variant === 'cauvong' ? 2 : f.variant === 'vang' ? 1 : 0; };
  out.sort(function (a, b) {
    if (sort === 'gia') return b.price - a.price || b.sp.rarity - a.sp.rarity || b.idx - a.idx;
    if (sort === 'hiem') return b.sp.rarity - a.sp.rarity ||
      variantRank(b.f) - variantRank(a.f) || b.price - a.price || b.idx - a.idx;
    return b.idx - a.idx;   /* mới nhất: cá vào giỏ sau nằm cuối mảng save */
  });
  return out;
}
function commonBasketEntries(now) {
  return basketEntries('moi', now).filter(function (e) { return !e.keep && e.sp.rarity <= 1; });
}
function kgFromSize(size) {   /* đúng công thức makeFish của logic.js */
  return Math.max(0.02, Math.round(Math.pow(size / 30, 3) * 0.45 * 100) / 100);
}
function profileRecords() {
  var biggest = null;
  L.SPECIES.forEach(function (sp) {
    var rec = S.collection[sp.id];
    if (rec && rec.n && rec.best && (!biggest || rec.best > biggest.size))
      biggest = { sp:sp, size:rec.best, kg:kgFromSize(rec.best), n:rec.n };
  });
  if (S.stats.biggest && (!biggest || S.stats.biggest > biggest.size)) {
    var byName = L.SPECIES.filter(function (sp) { return sp.name === S.stats.biggestName; })[0];
    if (byName) biggest = { sp:byName, size:S.stats.biggest, kg:kgFromSize(S.stats.biggest),
                            n:(S.collection[byName.id] || {}).n || 0 };
  }
  var held = [];
  S.basket.forEach(function (f) { held.push({ f:f, where:'trong giỏ' }); });
  S.tank.fish.forEach(function (f) { held.push({ f:f, where:'trong bể' }); });
  Object.keys(S.nets).forEach(function (k) {
    (S.nets[k].fish || []).forEach(function (f) {
      held.push({ f:f, where:'trong lưới ' + L.LOCATIONS[+k].name }); });
  });
  /* Hồ sơ không đổi con "đắt nhất đang giữ" theo bảng chợ từng ngày:
     xếp bằng giá gốc. Thẻ kỷ lục chính vẫn là recordBook().priciest
     (fish.price lúc câu), hai số này cố ý không trộn vào nhau. */
  var dearest = null;
  held.forEach(function (h) {
    var sp = L.SPECIES_BY_ID[h.f.sp]; if (!sp) return;
    var price = L.baseSellPrice(S, h.f);
    if (!dearest || price > dearest.price)
      dearest = { sp:sp, f:h.f, price:price, basePrice:price, where:h.where };
  });
  var rarest = null;
  if (S.stats.bestRarity >= 0 && S.stats.bestName) {
    var rsp = L.SPECIES.filter(function (sp) { return sp.name === S.stats.bestName; })[0];
    if (rsp) rarest = { sp:rsp, n:(S.collection[rsp.id] || {}).n || 0 };
  }
  if (!rarest) L.SPECIES.forEach(function (sp) {
    var rec = S.collection[sp.id];
    if (rec && rec.n && (!rarest || sp.rarity > rarest.sp.rarity)) rarest = { sp:sp, n:rec.n };
  });
  return { biggest:biggest, heaviest:biggest, dearest:dearest, rarest:rarest };
}
function phaseOf(e) {
  if (e.night) return { code:'dem', name:'Ban đêm', icon:'moon' };
  if (e.dusk) return e.hour < 12 ? { code:'binh-minh', name:'Bình minh', icon:'sunrise' }
                                  : { code:'chieu-ta', name:'Chiều tà', icon:'sunset' };
  return { code:'ngay', name:'Ban ngày', icon:'sun' };
}
function gameClock(hour) {
  var h = Math.floor(hour) % 24, m = Math.floor((hour - Math.floor(hour)) * 60);
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}
function countdownText(ms) {
  var s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return s + ' giây';
  return Math.floor(s / 60) + ' phút ' + (s % 60 < 10 ? '0' : '') + (s % 60) + ' giây';
}
var calendarCache = null;
function calendarInfo(now) {
  var live = now === undefined;
  now = live ? Date.now() : now;
  if (live && calendarCache && calendarCache.second === Math.floor(now / 1000))
    return calendarCache.info;
  var e = L.envAt(now), phase = phaseOf(e), nextPhase = null, dt, probe;
  for (dt = 1000; dt <= 9 * 60000; dt += 1000) {
    probe = L.envAt(now + dt);
    if (phaseOf(probe).code !== phase.code) {
      nextPhase = { at:now + dt, env:probe, phase:phaseOf(probe) }; break;
    }
  }
  var eventChange = null;
  for (dt = 5000; dt <= 45 * 60000; dt += 5000) {
    probe = L.envAt(now + dt);
    if (e.event ? probe.event !== e.event : !!probe.event) {
      eventChange = { at:now + dt, env:probe }; break;
    }
  }
  var nextEnds = L.envAt(e.weatherEnds + 1).weatherEnds;
  var slotMs = Math.max(60000, nextEnds - e.weatherEnds);
  var slots = [];
  for (var i = 0; i < 4; i++) {
    var start = e.weatherEnds - slotMs + i * slotMs, events = [];
    for (var t = start + 1000; t < start + slotMs; t += 15000) {
      var ev = L.envAt(t).event;
      if (ev && events.indexOf(ev) < 0) events.push(ev);
    }
    slots.push({ start:start, end:start + slotMs, env:L.envAt(start + 1000), events:events });
  }
  var info = { now:now, env:e, phase:phase, nextPhase:nextPhase,
    nextWeather:L.envAt(e.weatherEnds + 1), eventChange:eventChange, slots:slots,
    rareTotal:L.envRareBonus(e),
    rareWeather:L.envRareBonus({ weather:e.weather, night:false, event:null }),
    rareNight:e.night ? L.envRareBonus({ weather:'nang', night:true, event:null }) : 0,
    rareEvent:e.event ? L.envRareBonus({ weather:'nang', night:false, event:e.event }) : 0 };
  if (live) calendarCache = { second:Math.floor(now / 1000), info:info };
  return info;
}
function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
/* Số cực lớn trong ô hẹp: viết tắt có kiểm soát thay vì bị cắt "1.234…".
   Dưới 10 triệu giữ nguyên số chính xác. */
function fmtBox(n) {   /* ô thống kê hẹp */
  n = Math.round(n);
  if (Math.abs(n) < 100000) return fmt(n);
  if (Math.abs(n) < 1000000) return String(Math.round(n / 1000)) + 'k';
  return String(Math.round(n / 100000) / 10).replace('.', ',') + 'tr';
}
function fmtShort(n) {
  n = Math.round(n);
  if (Math.abs(n) < 10000000) return fmt(n);
  if (Math.abs(n) < 1000000000) return String(Math.round(n / 100000) / 10).replace('.', ',') + 'tr';
  return String(Math.round(n / 100000000) / 10).replace('.', ',') + 'tỷ';
}
function env() { return SHOT === 'rain' || SHOT === 'v6rain' ? { hour:14, night:false, dusk:false, weather:'mua', event:'muaca' }
  : SHOT === 'v5night' || SHOT === 'v6night' ? { hour:21, night:true, dusk:false, weather:'nang', event:null }
  : SHOT === 'night' ? { hour:21, night:true, dusk:false, weather:'nang', event:'trangtron' }
  : SHOT ? { hour:10, night:false, dusk:false, weather:'nang', event:null } : L.envAt(Date.now()); }

/* ---------------- Vẽ chữ / nút ---------------- */
var buttons = [];
/* MỌI chữ trong game là font pixel bitmap (CCPixelFont): y = tâm dọc,
   toạ độ khóa lưới 2px, bóng cứng của caller (shadowOffset chẵn) được
   tôn trọng. textLog ghi lại khung chữ của frame gần nhất cho QA tràn
   chữ/cắt chữ trong trình duyệt thật (__game.textLog()). */
var textLog = [];
function logText(str, x, y, size, align, w, truncated) {
  var left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  textLog.push({ str: str, x: snap2(left), y: snap2(y), w: w, size: size,
                 truncated: !!truncated });
}
/* Bóng canvas quanh chữ (nút/tiêu đề, lệch chẵn 2px, blur 0) làm font
   pixel BỎ cache và tô lại từng run glyph mỗi khung. Quy nó về bóng
   cứng của chính font (1 pixel art = 2px): hình như cũ, chữ vào cache. */
function pfDraw(str, x, y, size, color, align, weight) {
  var ox = c.shadowOffsetX || 0, oy = c.shadowOffsetY || 0;
  if ((ox || oy) && !c.shadowBlur && c.shadowColor &&
      c.shadowColor !== 'rgba(0, 0, 0, 0)' && c.shadowColor !== 'transparent') {
    var col = c.shadowColor; c.shadowColor = 'rgba(0,0,0,0)';
    var r = PF.draw(c, str, x, y, size, color, align, weight,
      { shadow: { color: col, x: Math.round(ox / 2), y: Math.round(oy / 2) } });
    c.shadowColor = col;
    return r;
  }
  return PF.draw(c, str, x, y, size, color, align, weight);
}
function txt(str, x, y, size, color, align, weight) {
  str = String(str);
  var r = pfDraw(str, x, y, size, color || INK, align || 'left', weight || 700);
  logText(str, x, y, size, align || 'left', r.width, false);
  return r;
}
var _fitCache = {}, _fitKeys = [];
function fitTxt(str, x, y, size, color, align, maxW, weight) {
  str = String(str); weight = weight || 700;
  /* Quyết định cỡ/cắt là thuần theo (chuỗi, cỡ, bề rộng, đậm): tính một
     lần. Font pixel có bậc rời rạc, tụt từng bậc tới khi vừa; sàn 18
     (bậc mini rộng bằng bậc nho) rồi mới cắt bằng ba chấm. */
  var key = size + '|' + maxW + '|' + weight + '|' + str, d = _fitCache[key];
  if (!d) {
    var s2 = size, truncated = false, out = str;
    while (s2 > 18 && PF.measure(out, s2, weight) > maxW) s2 -= 1;
    if (PF.measure(out, s2, weight) > maxW) {
      truncated = true;
      while (out.length && PF.measure(out + '…', s2, weight) > maxW) out = out.slice(0, -1);
      out = out.replace(/\s+$/, '') + '…';
    }
    d = _fitCache[key] = { str: out, size: s2, truncated: truncated };
    _fitKeys.push(key);
    if (_fitKeys.length > 1200)
      _fitKeys.splice(0, 300).forEach(function (k) { delete _fitCache[k]; });
  }
  var r = pfDraw(d.str, x, y, d.size, color || INK, align || 'left', weight);
  logText(d.str, x, y, d.size, align || 'left', r.width, d.truncated);
  return d.size;
}
var _wrapCache = {}, _wrapKeys = [];
function wrapLines(str, maxW, size, weight) {
  var key = maxW + '|' + size + '|' + (weight || 600) + '|' + str, hit = _wrapCache[key];
  if (hit) return hit.slice();
  var words = String(str).split(' '), lines = [], cur = '';
  words.forEach(function (w) {
    if (PF.measure(cur ? cur + ' ' + w : w, size, weight || 600) > maxW && cur) { lines.push(cur); cur = w; }
    else cur = cur ? cur + ' ' + w : w;
  });
  if (cur) lines.push(cur);
  _wrapCache[key] = lines; _wrapKeys.push(key);
  if (_wrapKeys.length > 600)
    _wrapKeys.splice(0, 150).forEach(function (k) { delete _wrapCache[k]; });
  return lines.slice();
}

function wrap(str, x, y, maxW, size, color, align, lineH, weight) {
  var lines = wrapLines(str, maxW, size, weight);
  /* Dấu chồng tiếng Việt của font pixel cao hơn chữ hệ thống: sàn giãn
     dòng theo bậc font (không dùng trọn PF.lineHeight vì hộp UI cố định,
     nhưng đủ để dấu trên không chạm đuôi dòng trước). */
  var lh = Math.max(lineH || 0, Math.round(PF.lineHeight(size) * 0.74 / 2) * 2);
  lines.forEach(function (ln, i) { txt(ln, x, y + i * lh, size, color, align, weight || 600); });
  return lines.length * lh;
}

function panelRaw(x, y, w, h, r, fill) {
  r = r || 22;
  c.save();
  c.shadowColor = 'rgba(8,38,52,.38)'; c.shadowBlur = 0; c.shadowOffsetY = 8;
  c.fillStyle = '#e9dcc0'; A.rr(c, x, y, w, h, r); c.fill();
  c.restore();
  A.texture(c, 'paper-cream', x, y, w, h, r);
  if (fill && fill !== '#ffffff') {
    c.save(); A.rr(c, x, y, w, h, r); c.clip();
    c.globalAlpha = fill.indexOf('rgba') === 0 ? 1 : 0.52;
    c.fillStyle = fill; R(x, y, w, h); c.restore();
  }
  c.save(); A.rr(c, x, y, w, h, r); c.clip();
  c.fillStyle = 'rgba(255,255,255,.30)'; R(x, y, w, 8);   /* mép sáng pixel */
  c.fillStyle = 'rgba(140,100,55,.18)'; R(x, y + h - 8, w, 8); c.restore();
  A.pxFrame(c, x + 1.5, y + 1.5, w - 3, h - 3, r, '#7a5a36', 3.5);
  A.pxFrame(c, x + 5, y + 5, w - 10, h - 10, Math.max(6, r - 4), 'rgba(255,248,225,.9)', 2);
  if (w > 170 && h > 84) [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]
    .forEach(function (n) { A.circ(c, n[0], n[1], 4, '#a87f4a'); A.circ(c, n[0] - 1, n[1] - 1, 1.6, '#e8cf9a'); });
}
function panel(x, y, w, h, r, fill) {
  r = r || 22;
  /* Panel đứng yên (bóng + giấy + mép sáng + 2 khung + đinh): một lớp
     cache thay ~10 lần clip/tô mỗi khung. Khóa gồm trạng thái texture
     để không kẹt bản chưa có giấy. */
  layerAt('panel|' + x + '|' + y + '|' + w + '|' + h + '|' + r + '|' + (fill || '') +
      '|' + (A.v6img('ui/paper-cream') ? 1 : 0),
    x - 4, y - 4, w + 12, h + 20, function () { panelRaw(x, y, w, h, r, fill); });
}

function btn(x, y, w, h, label, cb, o) {
  o = o || {};
  var b = { x:x, y:y, w:w, h:h, label:label, cb:cb, o:o };
  buttons.push(b);
  if (o.invisible) return b;
  var dis = o.disabled;
  /* v8 pressed thật: ngón đang đè đúng nút này (hoặc đang giữ kéo cá)
     thì mặt nút lún 4px + tối lại, bóng bẹp — vùng chạm không đổi */
  var pressed = !dis && typeof pointer !== 'undefined' && pointer &&
    ((pointer.downBtn && pointer.downBtn.x === x && pointer.downBtn.y === y &&
      pointer.downBtn.w === w && pointer.downBtn.h === h) ||
     (o.holdZone && pointer.held) || (o.fishButton && pointer.held));
  b.pressed = !!pressed;
  if (pressed) y += 4;
  var fill = dis ? '#b9c4c2' : o.color || TEAL;
  var r = o.r !== undefined ? o.r : Math.min(24, h / 2.4);
  var texName = dis ? null : fill === TEAL || fill === '#bfe6da' ? 'ui/fabric-teal'
    : fill === '#ffffff' || fill === '#e6f0f3' ? 'ui/paper-cream' : null;
  /* Mặt nút tĩnh theo (cỡ, màu, khóa, lún): bóng/vải/mép sáng/khung
     render một lần. Icon + chữ + viền từ chối vẫn vẽ sống bên trên. */
  layerAt('btn|' + x + '|' + y + '|' + w + '|' + h + '|' + r + '|' + fill + '|' +
      (dis ? 1 : 0) + (o.flat ? 1 : 0) + (pressed ? 1 : 0) + '|' + (o.stroke || '') +
      '|' + (texName && A.v6img(texName) ? 1 : 0),
    x - 4, y - 4, w + 12, h + 20, function () {
    c.save();
    if (!o.flat) { c.shadowColor = 'rgba(8,38,52,.36)'; c.shadowBlur = 0; c.shadowOffsetY = pressed ? 2 : 6; }
    c.fillStyle = dis ? '#aebbb8' : '#6e5233'; A.rr(c, x, y + 3, w, h, r); c.fill();
    c.restore();
    if (!dis && fill === TEAL) A.texture(c, 'fabric-teal', x, y, w, h, r, 'rgba(0,105,92,.20)');
    else if (!dis && (fill === '#ffffff' || fill === '#e6f0f3')) A.texture(c, 'paper-cream', x, y, w, h, r, 'rgba(255,250,235,.18)');
    else if (!dis && fill === '#bfe6da') A.texture(c, 'fabric-teal', x, y, w, h, r, 'rgba(190,240,220,.72)');
    else { c.fillStyle = fill; A.rr(c, x, y, w, h, r); c.fill(); }
    if (!dis && !o.flat) {
      c.save(); A.rr(c, x, y, w, h, r); c.clip();
      c.fillStyle = 'rgba(255,255,255,.34)'; R(x, y, w, 7);
      c.fillStyle = 'rgba(255,255,255,.14)'; R(x, y + 7, w, 6);
      c.fillStyle = 'rgba(40,25,10,.22)'; R(x, y + h - 8, w, 8); c.restore();
    }
    if (pressed) { c.fillStyle = 'rgba(24,16,6,.22)'; A.rr(c, x, y, w, h, r); c.fill(); }
    A.pxFrame(c, x, y, w, h, r,
      o.stroke || (dis ? 'rgba(100,115,110,.55)' : 'rgba(74,52,28,.82)'), 4);
    c.fillStyle = 'rgba(255,246,220,.65)'; R(x + r, y + 4, w - r * 2, 2);
  });
  if (denied && T - denied.t < 0.4 && denied.x === b.x && denied.y === b.y &&
      denied.w === b.w && denied.h === b.h) {
    A.pxFrame(c, x + 2, y + 2, w - 4, h - 4, r,
      Math.floor((T - denied.t) * 16) % 2 ? '#e83a3a' : '#ffb59d', 6);
  }
  var iconSize = o.icon || o.iconDraw ? (o.iconSize || Math.min(h - 8, 56)) : 0;
  if (iconSize && !o.iconOnly) {
    /* Chữ pixel rộng hơn chữ hệ thống và bậc nhỏ nhất vẫn nguyên độ rộng:
       icon tự nhỏ lại từng nấc, chật nữa thì nhường hẳn — nhãn nút không
       bao giờ bị cắt vì icon. */
    var need = Math.max(PF.measure(label, Math.min(o.size || 27, 22), 800),
                        o.sub ? PF.measure(o.sub, 20, 700) : 0);
    while (iconSize > 32 && need > w - iconSize - 20) iconSize -= 6;
    if (need > w - iconSize - 20 && need <= w - 10) iconSize = 0;
  }
  var tx0 = x + (iconSize && !o.iconOnly ? iconSize + 12 : 4), tx1 = x + w - 4;
  if ((o.icon || o.iconDraw) && iconSize) {
    c.save(); if (dis) c.globalAlpha = 0.45;
    if (o.iconDraw) o.iconDraw(o.iconOnly ? x + w / 2 : x + iconSize / 2 + 8, y + h / 2);
    else A.drawImg(c, o.icon, o.iconOnly ? x + w / 2 : x + iconSize / 2 + 8, y + h / 2,
      iconSize, iconSize, { flip: o.iconFlip, shadow: true });
    c.restore();
  }
  if (!o.iconOnly) {
    c.save();
    if (!dis && (o.textColor === undefined)) { c.shadowColor = 'rgba(30,35,20,.45)'; c.shadowBlur = 0; c.shadowOffsetY = 2; }
    fitTxt(label, (tx0 + tx1) / 2, y + h / 2 + (o.sub ? -15 : 1), o.size || 27,
      dis ? '#71827e' : o.textColor || '#ffffff', 'center', tx1 - tx0 - 2, 800);
    c.restore();
    if (o.sub) fitTxt(o.sub, (tx0 + tx1) / 2, y + h / 2 + 19, 20,
      dis ? '#84948f' : o.subColor || (o.textColor && o.textColor !== '#fff' && o.textColor !== '#ffffff' ? MUTED : 'rgba(255,255,255,.92)'), 'center', tx1 - tx0 - 2, 700);
  }
  return b;
}

function bar(x, y, w, h, u, col, bg) {
  c.fillStyle = 'rgba(52,38,22,.55)'; A.rr(c, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); c.fill();
  c.fillStyle = bg || 'rgba(90,75,55,.28)'; A.rr(c, x, y, w, h, h / 2); c.fill();
  if (u > 0.005) {
    c.save(); A.rr(c, x, y, w, h, h / 2); c.clip();
    var fw = Math.max(h, w * L.clamp(u, 0, 1));
    c.fillStyle = col; R(x, y, fw, h);
    c.fillStyle = 'rgba(40,25,10,.20)'; R(x, y + h - 5, fw, 5);
    c.fillStyle = 'rgba(255,255,255,.45)'; A.rr(c, x + 3, y + 2.5, Math.max(6, fw - 6), h * 0.36, h / 4); c.fill();
    c.restore();
  }
  A.pxFrame(c, x, y, w, h, h / 2, 'rgba(255,246,220,.55)', 1.5);
}

function tabs(items, current, y, cb) {
  var w = (W - 40 - (items.length - 1) * 10) / items.length;
  items.forEach(function (it, i) {
    var on = it[0] === current;
    btn(20 + i * (w + 10), y, w, 66, it[1], function () { cb(it[0]); },
      { color: on ? TEAL : '#ffffff', textColor: on ? '#fff' : '#5a6b63', size: 24,
        icon: it[2] ? (it[2].indexOf('/') >= 0 ? it[2] : 'icons/' + it[2]) : null, iconSize: items.length > 3 ? 38 : 46 });
  });
}

function pager(page, pages, y, cb) {
  if (pages <= 1) return;
  btn(140, y, 150, 64, 'Trước', function () { cb(Math.max(0, page - 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled: page <= 0, reason:'Đang ở trang đầu rồi', size:23, icon:'icons/arrow-right', iconSize:34, iconFlip:true });
  txt('Trang ' + (page + 1) + '/' + pages, W / 2, y + 32, 23, '#40544e', 'center', 900);
  btn(430, y, 150, 64, 'Sau', function () { cb(Math.min(pages - 1, page + 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled: page >= pages - 1, reason:'Đang ở trang cuối rồi', size:23, icon:'icons/arrow-right', iconSize:34 });
}
function pageSlice(list, page, per) {
  var pages = Math.max(1, Math.ceil(list.length / per));
  page = L.clamp(page, 0, pages - 1);
  return { items: list.slice(page * per, page * per + per), page: page, pages: pages, start: page * per };
}

function screenBg() {
  var img = A.asset(L.LOCATIONS[S.loc].id);
  if (img) {
    /* Nền phủ màn + 4 dải trong suốt phủ màn là overdraw lớn nhất của
       mọi màn phụ: một lớp tĩnh theo địa điểm, vệt sáng sống bên trên. */
    layerAt('screenbg|' + L.LOCATIONS[S.loc].id, 0, 0, W, H, function () {
      A.drawCover(c, img, 0, 0, W, H, 0.5);
      A.bands(c, 0, 0, W, H, ['rgba(226,244,238,.86)','rgba(190,226,224,.88)','rgba(140,198,202,.90)','rgba(105,170,182,.92)']);
    });
  } else {
    c.fillStyle = '#7fc4c9'; R(0, 0, W, H);
    A.bands(c, 0, 0, W, H, ['rgba(226,244,238,.86)','rgba(190,226,224,.88)','rgba(140,198,202,.90)','rgba(105,170,182,.92)']);
  }
  c.globalAlpha = 0.25;
  for (var ci = 0; ci < 16; ci++) {
    var cxx = A.hash(ci * 17) * W + Math.sin(T * 0.7 + ci) * 10, cyy = 180 + A.hash(ci * 7) * 940;
    c.fillStyle = '#ffffff'; R(A.snap(cxx), A.snap(cyy), 46, 4); R(A.snap(cxx + 14), A.snap(cyy) + 7, 24, 3);
  }
  c.globalAlpha = 1;
}

function heading(title, sub, iconName) {
  c.save(); c.shadowColor = 'rgba(8,38,52,.4)'; c.shadowBlur = 0; c.shadowOffsetY = 6;
  c.fillStyle = '#123f4c'; A.rr(c, 16, HUD_H + 10, W - 32, 88, 22); c.fill(); c.restore();
  A.texture(c, 'wood-dark-teal', 16, HUD_H + 10, W - 32, 88, 22, 'rgba(5,28,38,.18)');
  A.pxFrame(c, 17.5, HUD_H + 11.5, W - 35, 85, 21, '#7a5a36', 3.5);
  A.pxFrame(c, 22, HUD_H + 16, W - 44, 76, 18, 'rgba(240,215,170,.7)', 2);
  var tx = 40;
  if (iconName) { A.drawImg(c, iconName.indexOf('/') >= 0 ? iconName : 'icons/' + iconName,
    66, HUD_H + 54, 76, 76, { shadow: true }); tx = 116; }
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 0; c.shadowOffsetY = 2;
  fitTxt(title, tx, HUD_H + 40, 38, '#fff3d9', 'left', W - tx - 30, 900); c.restore();
  if (sub) fitTxt(sub, tx, HUD_H + 76, 21, 'rgba(225,244,238,.88)', 'left', W - tx - 30, 700);
}

function rarityPill(sp, variant, x, y, align) {
  var r = L.RARITIES[sp.rarity];
  var label = r.name + (variant === 'vang' ? ' · VÀNG' : variant === 'cauvong' ? ' · CẦU VỒNG' : '');
  var w = PF.measure(label, 20, 800) + (variant ? 58 : 30);
  var px = align === 'center' ? x - w / 2 : x;
  var col = variant === 'cauvong' ? '#9a5ae0' : variant === 'vang' ? '#d98f0a' : r.color;
  c.fillStyle = col; A.rr(c, px, y - 18, w, 36, 18); c.fill();
  A.pxFrame(c, px + 1, y - 17, w - 2, 34, 17, 'rgba(74,52,28,.7)', 2.2);
  if (variant) A.icon(c, variant === 'vang' ? 'golden-fish' : 'rainbow-fish', px + 22, y, 38);
  c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 0; c.shadowOffsetY = 2;
  txt(label, px + w / 2 + (variant ? 15 : 0), y + 1, 20, '#ffffff', 'center', 800); c.restore();
  return w;
}

function drawHUD() {
  A.texture(c, 'wood-dark-teal', 0, 0, W, HUD_H, 0, 'rgba(5,28,38,.22)');
  c.fillStyle = '#c9973f'; R(0, HUD_H - 5, W, 5);
  c.fillStyle = 'rgba(255,232,180,.8)'; R(0, HUD_H - 5, W, 2);
  A.icon(c, 'title-medal', 52, 52, 92, { shadow: true });
  txt('' + S.level, 52, 40, S.level > 9 ? 30 : 36, '#6b4305', 'center', 900);
  c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 0; c.shadowOffsetY = 2;
  txt('Câu Cá Chill', 104, 34, 27, '#fff3d9', 'left', 900); c.restore();
  var tw = PF.measure('Câu Cá Chill', 27, 900) - 4;
  c.fillStyle = '#e86a4a'; A.rr(c, 116 + tw, 18, 48, 32, 10); c.fill();
  A.pxFrame(c, 117 + tw, 19, 46, 30, 9, 'rgba(90,45,20,.8)', 2);
  txt('v8', 140 + tw, 35, 22, '#ffffff', 'center', 900);
  A.icon(c, 'star-exp', 116, 72, 34);
  bar(138, 58, 172, 16, S.exp / L.expNeed(S.level), '#4fe0c2', 'rgba(10,30,40,.65)');
  var expStr = S.exp + '/' + L.expNeed(S.level);
  fitTxt(PF.measure(expStr + ' EXP', 18, 700) <= 180 ? expStr + ' EXP' : expStr,
    138, 90, 18, 'rgba(230,248,242,.92)', 'left', 182, 700);
  /* Ví đủ rộng cho 9.999.999 xu / 9.999 vỏ sò nguyên số (đo font thật:
     128px và 72px ở bậc nho); lớn hơn nữa mới viết tắt 12,3tr. */
  c.fillStyle = 'rgba(6,28,38,.72)'; A.rr(c, 318, 22, 180, 60, 30); c.fill();
  A.pxFrame(c, 319, 23, 178, 58, 29, 'rgba(240,215,170,.65)', 2.2);
  A.icon(c, 'coin', 342, 52, 42, { shadow: true });
  fitTxt(fmtShort(displayedCoins === null ? S.coins : displayedCoins), 498, 53, 27, '#ffe79a', 'right', 132, 900);
  c.fillStyle = 'rgba(6,28,38,.72)'; A.rr(c, 504, 22, 108, 60, 30); c.fill();
  A.pxFrame(c, 505, 23, 106, 58, 29, 'rgba(240,215,170,.65)', 2.2);
  A.drawImg(c, 'v8/icons/shell', 522, 52, 30, 30, { shadow: true });
  fitTxt(fmtShort(V8().shells), 606, 53, 24, '#ffd9c9', 'right', 76, 900);
  buttons.push({ x:504, y:22, w:108, h:60, label:'Vỏ sò: ' + V8().shells, o:{}, cb: function () {
    if (!fishingFree()) return;
    ui.shopTab = 'xuong'; ui.shopPage = 0; goScreen('shop'); SND.play('shell');
  } });
  btn(618, 20, 84, 64, '?', function () { if (!fishingFree()) return; modal = { type:'help' }; ui.helpPage = 0; },
    { color:'rgba(255,255,255,.10)', size:34, flat:true, icon:'icons/help', iconSize:60, iconOnly:true });
}
/* Đang có cần dưới nước thì không rời màn/mở popup: cá cắn sau lưng
   ở Shop hay fight chạy dưới lịch là thua oan. Nói rõ phải làm gì. */
function fishingFree() {
  var ph = fishing.phase;
  if (ph === 'idle') return true;
  toast(ph === 'fight' || ph === 'outro' ? 'Đang kéo cá, khoan đã!'
    : ph === 'bite' ? 'Cá đang cắn — giật cần ngay!'
    : 'Thu cần đã rồi mình đi tiếp nhé');
  SND.play('denied');
  return false;
}
var NAV = [['fish','nav-fish','Câu'],['basket','nav-basket','Giỏ'],['tank','nav-tank','Bể Cá'],['shop','nav-shop','Shop'],
           ['collection','nav-collection','Sổ Cá'],['quests','nav-quests','Nhiệm Vụ'],['more','nav-settings','Thêm']];
function drawNav() {
  A.texture(c, 'wood-dark-teal', 0, NAV_Y, W, H - NAV_Y, 0, 'rgba(4,24,34,.28)');
  c.fillStyle = '#c9973f'; R(0, NAV_Y, W, 5);
  c.fillStyle = 'rgba(255,232,180,.8)'; R(0, NAV_Y + 3, W, 2);
  var w = W / NAV.length;
  NAV.forEach(function (n, i) {
    var x = i * w, on = screen === n[0];
    if (on) {
      A.texture(c, 'fabric-teal', x + 5, NAV_Y + 11, w - 10, H - NAV_Y - 21, 22, 'rgba(0,120,105,.12)');
      A.pxFrame(c, x + 6.5, NAV_Y + 12.5, w - 13, H - NAV_Y - 24, 21, '#e8c47a', 2.6);
    }
    A.icon(c, n[1], x + w / 2, NAV_Y + 52 + (on ? Math.sin(T * 4) * 3 : 0), on ? 76 : 68, { shadow: true });
    fitTxt(n[2], x + w / 2, NAV_Y + 100, 20, on ? '#7ff0d8' : 'rgba(255,255,255,.78)', 'center', w + 10, 700);
    if (n[0] === 'basket' && S.basket.length) {
      A.circ(c, x + w - 20, NAV_Y + 26, 17, CORAL);
      txt('' + S.basket.length, x + w - 20, NAV_Y + 27, 19, '#fff', 'center', 900);
    }
    if (n[0] === 'tank' && S.tank.fish.length &&
        (Math.floor(S.tank.pending) >= 40 || S.tank.food < 30 || S.tank.clean < 35 ||
         v8Badges().exhibition)) {
      A.circ(c, x + w - 20, NAV_Y + 26, 15, '#f2b52e');
      txt('!', x + w - 20, NAV_Y + 27, 20, '#6b4305', 'center', 900);
    }
    if (n[0] === 'quests' || n[0] === 'collection') {
      var ready = n[0] === 'quests' ? questBadgeCount() : v8Badges().sets;
      if (ready) { A.circ(c, x + w - 20, NAV_Y + 26, 17, '#e83a3a');
        txt('' + ready, x + w - 20, NAV_Y + 27, 19, '#fff', 'center', 900); }
      else if (n[0] === 'quests' && v8Badges().guestReady) {
        A.circ(c, x + w - 20, NAV_Y + 26, 11, '#f2b52e');   /* chấm nhỏ: có cá góp sổ */
        A.circ(c, x + w - 23, NAV_Y + 23, 4, '#ffe79a');
      }
    }
    buttons.push({ x:x, y:NAV_Y, w:w, h:H - NAV_Y, label:n[2], o:{},
      cb:(function (id) { return function () {
        if (id !== 'fish' && !fishingFree()) return;
        goScreen(id); SND.play('page');
      }; })(n[0]) });
  });
}

/* ---------------- Màn câu cá ---------------- */
function ensureAmbient() {
  if (ambientLoc === S.loc && ambient.length) return;
  ambientLoc = S.loc; ambient = [];
  var pool = L.SPECIES.filter(function (s) { return s.loc === S.loc && s.rarity <= 2; });
  for (var i = 0; i < 8; i++)
    ambient.push({ sp: pool[Math.floor(Math.random() * pool.length)],
      x: 80 + Math.random() * 560, y: 620 + Math.random() * 260,
      dir: Math.random() < 0.5 ? 1 : -1, speed: 22 + Math.random() * 38,
      size: 50 + Math.random() * 52, phase: Math.random() * 9, baseY: 0 });
  ambient.forEach(function (a) { a.baseY = a.y; });
}

/* ================================================================
   V4 — HOẠT ẢNH GIẰNG CO
   Một animator duy nhất đọc gameplay THẬT của logic.js
   (tension / progress / struggling / strength / safeLo / safeHi /
   over / held) rồi quyết: tư thế nhân vật, mèo, độ dịch/ngả người
   (lò xo), vị trí cá duy nhất, phao đi theo cá, miệng cá để nối dây.
   art.js chỉ VẼ theo snapshot này, không tự đoán vị trí.
   Không crossfade sprite (tránh bóng ma 2 nhân vật): đổi tư thế có
   thời lượng tối thiểu + hysteresis + lò xo offset nên vẫn mượt.
   ================================================================ */
var WATER_Y = HUD_H + 824 * 0.52;
/* V7 chill: giữ mỗi tư thế ít nhất 0,9s (hook 0,5s đúng nhịp giật cần);
   chuyện gấp (danger/cá giãy) được chen sau 0,45s để vẫn kịp mà tín hiệu
   dao động ngắn không làm nhấp nháy; outro luôn ngay. QA v7 đo fight thật
   thấy min-hold 0,9s làm pose trễ tay tới 0,65s (đã giữ KÉO mà vẫn balance)
   nên riêng lệch tay thật (giữ<->balance / nhả<->đang kéo) được đổi sớm
   khi ý định đã ổn định 0,18s và tư thế cũ đã đứng 0,3s — chạm chớp
   từng frame không ổn định nên vẫn không nhấp nháy. */
var FIGHT_MIN = { hook:0.5, pullLight:0.9, pullHard:0.9, yanked:0.9,
                  balance:0.9, danger:0.9, win:0, snapped:0, escaped:0 };
var FIGHT_URGENT_MIN = 0.45;
function makeFightAnim() {
  return { state:'balance', pose:'balance', cat:'watch', stateT:9, cycle:0, dirT:9,
           offsetX:0, offsetY:0, vx:0, rot:0, squash:1, surge:0, cranking:false,
           fish:null, bobber:null, shake:{ x:0, y:0 }, slack:0, amp:1, transitions:0,
           want:null, wantT:0 };
}
var FA = makeFightAnim();
function fightAmp(f, sp) {
  var sizeRatio = sp && sp.baseSize ? L.clamp(f.fish.size / sp.baseSize, 0.7, 1.6) : 1;
  return L.clamp(0.78 + (f.strength - 0.8) * 0.34 + (sp ? sp.rarity * 0.06 : 0) +
                 (sizeRatio - 1) * 0.28, 0.62, 1.5);
}
/* Tư thế mong muốn từ gameplay. cur để hysteresis (không nhấp nháy ở ngưỡng),
   cycle là nhịp "kéo -> quay máy thu dây" khi đang giữ trong vùng an toàn. */
function desiredFightState(f, held, cur, hookLeft, cycle) {
  if (hookLeft > 0) return 'hook';
  /* v7 hysteresis rộng: danger vào 88 / ra dưới 76, kéo mạnh vào 68 / ra dưới 50 */
  var dangerAt = cur === 'danger' ? 76 : 88;
  if (f.over > 0 || f.tension >= dangerAt || f.tension >= f.safeHi + 16) return 'danger';
  if (f.struggling) return 'yanked';                 /* cá giãy: chúi một lần rồi giữ yên */
  if (!held) return 'balance';                       /* nhả: giữ thăng bằng, dây chùng */
  /* v7: BỎ tự chuyển quay máy 0,82/0,40s — giữ là kéo yên một tư thế,
     chỉ đổi khi lực/trạng thái đổi thật (cycle giữ trong snapshot = 0) */
  var score = f.tension + (f.strength - 0.8) * 16;
  return score >= (cur === 'pullHard' ? 50 : 68) ? 'pullHard' : 'pullLight';
}
/* Vị trí cá duy nhất: xa -> gần cầu theo progress, bị surge khi giãy/nhả. */
function fightFishTarget(f, state, held, t, originX, surge, amp) {
  var u = L.clamp(f.progress / 100, 0, 1);
  var far = L.clamp(Math.max(566, originX || 606), 566, 628), near = 444;
  var strug = !!f.struggling;
  var x = far + (near - far) * Math.pow(u, 0.92) + surge +
          Math.sin(t * (strug ? 9.5 : 4.2) + (f.phase || 0)) * (strug ? 11 * amp : 4);
  /* càng gần bờ càng nổi lên mặt nước; giãy thì lao lên/xuống */
  var depth = 122 + (34 - 122) * u;
  var y = WATER_Y + depth + Math.sin(t * (strug ? 8.2 : 3.4) + 1.3) * (strug ? 20 * amp : 8);
  if (u > 0.76) y -= (u - 0.76) / 0.24 * (10 + Math.abs(Math.sin(t * 7.4)) * 16 * amp);
  var dir = (state === 'yanked' || state === 'danger' || state === 'hook') ? 1
    : state === 'balance' ? (held ? -1 : 1) : -1;   /* giãy: đầu ra xa; thua: đầu về bờ */
  var rot = strug ? Math.sin(t * 10.5 + (f.phase || 0)) * 0.26 * amp
    : dir < 0 ? 0.15 + Math.sin(t * 5) * 0.07 : -0.06 + Math.sin(t * 4) * 0.06;
  return { x: L.clamp(x, 416, 664), y: L.clamp(y, WATER_Y + 12, WATER_Y + 196),
           dir: dir, rot: rot, nearU: u };
}
function outroFishTarget(o, t, amp) {
  var u = L.clamp(o.t / o.dur, 0, 1), e = 1 - Math.pow(1 - u, o.kind === 'caught' ? 1.6 : 2.2), from = o.from;
  if (o.kind === 'caught')
    return { x: from.x + (398 - from.x) * e,
             y: from.y + (420 - from.y) * e - Math.sin(u * Math.PI) * 146,
             dir: -1, rot: -0.55 + u * 0.85 + Math.sin(u * 13 + t) * 0.10, nearU: 1, u: u, alpha: 1 };
  if (o.kind === 'snapped')
    return { x: from.x + 215 * e, y: from.y - Math.sin(Math.min(1, u * 1.6) * Math.PI) * 34 + u * u * 86,
             dir: 1, rot: Math.sin(t * 13) * 0.22 * amp - u * 0.18, nearU: 0, u: u, alpha: 1 - u * 0.25 };
  return { x: from.x + 168 * e, y: from.y + 104 * u * u, dir: 1,
           rot: -0.10 - u * 0.22 + Math.sin(t * 7) * 0.08, nearU: 0, u: u, alpha: 1 - u * 0.62 };
}
/* ctx: {fight, sp, held, t, hookUntil, originX, outro} — thuần theo ctx+dt,
   test gọi trực tiếp được qua __game.fightAnimTest. */
function stepFightAnimator(a, ctx, dt) {
  var f = ctx.fight, t = ctx.t, o = ctx.outro || null;
  a.amp = fightAmp(f, ctx.sp); a.stateT += dt; a.dirT += dt;
  var held = !!ctx.held && !o;
  a.cycle = 0;                                       /* v7: không còn nhịp quay máy tự động */
  var desired = o ? (o.kind === 'caught' ? 'win' : o.kind)
    : desiredFightState(f, held, a.state, (ctx.hookUntil || 0) - t, a.cycle);
  var urgent = desired === 'hook' || desired === 'danger' || desired === 'yanked';
  if (desired !== a.want) { a.want = desired; a.wantT = 0; } else a.wantT += dt;
  /* chỉ lệch tay thật mới đi sớm; giãy/danger/threshold vẫn min-hold cũ */
  var handLag = !o && a.wantT >= 0.18 && a.stateT >= 0.3 &&
    ((held && a.state === 'balance' && (desired === 'pullLight' || desired === 'pullHard')) ||
     (!held && desired === 'balance' && (a.state === 'pullLight' || a.state === 'pullHard')));
  if (desired !== a.state && (!!o || handLag || a.stateT >= (FIGHT_MIN[a.state] || 0.9) ||
      (urgent && a.stateT >= FIGHT_URGENT_MIN))) {
    a.state = desired; a.stateT = 0; a.transitions++;
    /* v7: không xung lò xo — offset trượt êm một lần tới đích nhỏ ở dưới */
  }
  /* pose vẽ sprite: outro có nhịp riêng (kéo vọt -> thắng; đứt: gồng -> bật sau) */
  var ou = o ? L.clamp(o.t / o.dur, 0, 1) : 0;
  a.pose = a.state === 'win' ? (ou < 0.30 ? 'pullHard' : 'win')
    : a.state === 'snapped' ? (ou < 0.16 ? 'danger' : 'snapped')
    : a.state === 'escaped' ? 'escaped' : a.state;
  a.cranking = false;
  /* v7 mèo: giật mình chỉ thoáng 0,35s lúc giật cần/đứt dây, còn lại
     ngồi rình yên một pose; thắng ngồi nhắm mắt, không nhảy múa */
  a.cat = a.state === 'win' ? 'happy'
    : (a.state === 'hook' || a.state === 'snapped') && a.stateT < 0.35 ? 'startled' : 'watch';
  a.slack = o ? (o.kind === 'caught' ? 0 : 1)
    : L.clamp((Math.max(f.safeLo, 12) - f.tension) / Math.max(10, f.safeLo), 0, 1);
  /* dịch/ngả người theo lực, lò xo có giảm chấn quanh hai chân */
  var pull = L.clamp(f.tension / 100, 0, 1.1);
  /* v7: đích dịch NHỎ cố định theo tư thế (chân vẫn bám cầu), trượt êm
     một lần rồi đứng yên; không nhún Y, không xoay/nén, không rung cảnh */
  var tx = ({ hook:-6, pullLight:-4, pullHard:-9, yanked:11, balance:0,
              danger:-10, win:0, snapped:-8, escaped:0 })[a.pose] || 0;
  a.offsetX += (tx - a.offsetX) * (1 - Math.exp(-dt * 5));
  a.vx = 0; a.offsetY = 0; a.rot = 0; a.squash = 1;
  a.shake = { x: 0, y: 0 };
  /* cá: surge ra xa khi giãy, giành khoảng cách khi nhả */
  var surgeTo = f.struggling ? 38 * a.amp : held ? -8 : 16;
  a.surge += (surgeTo - a.surge) * (1 - Math.exp(-dt * 3.4));
  var size = L.clamp(96 + (ctx.sp ? ctx.sp.rarity * 15 : 0) +
    (ctx.sp && ctx.sp.baseSize ? (f.fish.size / ctx.sp.baseSize - 1) * 26 : 0), 88, 178);
  var target = o ? outroFishTarget(o, t, a.amp)
    : fightFishTarget(f, a.state, held, t, ctx.originX, a.surge, a.amp);
  if (!a.fish || dt <= 0) a.fish = { x: target.x, y: target.y, dir: target.dir, rot: target.rot };
  else {
    var fk = 1 - Math.exp(-dt * (o ? 30 : 5.2));    /* outro bám cung bay, fight thì có quán tính */
    a.fish.x += (target.x - a.fish.x) * fk; a.fish.y += (target.y - a.fish.y) * fk;
    a.fish.rot += (target.rot - a.fish.rot) * (1 - Math.exp(-dt * 10));
    if (target.dir !== a.fish.dir && (o || a.dirT > 0.38)) { a.fish.dir = target.dir; a.dirT = 0; }
  }
  a.fish.size = size; a.fish.nearU = target.nearU; a.fish.alpha = target.alpha === undefined ? 1 : target.alpha;
  a.fish.outroU = target.u || 0;
  /* miệng cá theo hướng + góc xoay — đầu dây phải chạm đúng đây */
  var mx = a.fish.dir * size * 0.455, my = -size * 0.035, cr = Math.cos(a.fish.rot), sr = Math.sin(a.fish.rot);
  a.fish.mouthX = a.fish.x + mx * cr - my * sr;
  a.fish.mouthY = a.fish.y + mx * sr + my * cr;
  /* phao ĐI THEO cá: bị kéo chìm/lệch khi căng, nổi trả lại khi lỏng/thoát */
  if (o && o.kind === 'caught')
    a.bobber = { x: a.fish.mouthX + 34, y: a.fish.mouthY + 44 + Math.sin(t * 8) * 6, ripple: false };
  else if (o && o.kind === 'snapped')
    a.bobber = { x: a.fish.x - 26, y: WATER_Y + 6 + Math.sin(t * 12) * 5, ripple: true };
  else if (o)
    a.bobber = { x: (o.fromBobber ? o.fromBobber.x : a.fish.x) - 46 * ou,
                 y: WATER_Y + 2 + Math.sin(t * 5) * 4, ripple: true };
  else {
    var dip = 2 + pull * 17 + (f.struggling ? 9 + Math.sin(t * 15) * 5 : Math.sin(t * 3.2) * 3);
    a.bobber = { x: L.clamp(a.fish.mouthX - 24 - pull * 14, 352, 686),
                 y: WATER_Y + dip * (1 - a.slack * 0.75), ripple: true };
  }
  return a;
}
function fightAnimSnapshot(a, f) {
  return { state: a.state, pose: a.pose, cat: a.cat, cranking: a.cranking, stateT: a.stateT,
    offsetX: a.offsetX, offsetY: a.offsetY, rot: a.rot, squash: a.squash,
    shake: a.shake, slack: a.slack, amp: a.amp, surge: a.surge, cycle: a.cycle,
    transitions: a.transitions,
    fishPos: a.fish ? { x: a.fish.x, y: a.fish.y, dir: a.fish.dir, rot: a.fish.rot,
      size: a.fish.size, mouthX: a.fish.mouthX, mouthY: a.fish.mouthY,
      nearU: a.fish.nearU, alpha: a.fish.alpha, outroU: a.fish.outroU } : null,
    bobber: a.bobber,
    tension: f ? f.tension : null, progress: f ? f.progress : null,
    struggling: f ? !!f.struggling : null };
}
function fightCtx() {
  return { fight: fishing.fight, sp: L.SPECIES_BY_ID[fishing.fight.fish.sp],
           held: pointer.held, t: T, hookUntil: hookUntil,
           originX: fishing.fightOriginX, outro: fishing.outro || null };
}
function updateFightAnim(dt) {
  if ((fishing.phase === 'fight' || fishing.phase === 'outro') && fishing.fight)
    stepFightAnimator(FA, fightCtx(), dt);
}

/* V5 — KHÓA TƯ THẾ ĐỨNG SAU GIẰNG CO.
   Hết outro không tụt thẳng về sprite ngồi nữa: thắng thì đứng giơ cần
   (win) sau popup kết quả cho tới khi popup đóng hẳn (nút nào đóng cũng
   vậy — sceneView tự thấy modal == null); đứt/thoát thì đứng giữ thăng
   bằng một lúc ngắn rồi mới ngồi lại. anim tổng hợp cấp ĐỦ trường như
   snapshot fight thật, chỉ không có fishPos/bobber: art.js hiện tại đã
   an toàn với v.anim mà không v.fightFish/v.bobber (fightRodGeometry chỉ
   cần state/pose/slack + v.bend, cranking tắt, dây chỉ vẽ khi có cá/phao).
   Bite không cần anim giả ở đây — art.js tự vẽ đứng khi phase 'bite'. */
var postFight = null;
function postFightAnim() {
  if (!postFight) return null;
  if (fishing.phase !== 'idle' || (postFight.modal && !modal) || T >= postFight.until) {
    postFight = null; return null;
  }
  var pf = postFight, age = Math.max(0, T - pf.t0), k = 1 - Math.exp(-age * 6);
  function mix(a, b) { return a + (b - a) * k; }   /* tiếp nối lò xo của outro, không giật hình */
  return { state: pf.state, pose: pf.pose, cat: pf.cat, cranking: false, stateT: age + 0.4,
    offsetX: mix(pf.from.offsetX, pf.state === 'snapped' ? -8 : 0),
    offsetY: 0, rot: 0, squash: 1,   /* v7: đứng yên sau popup, không nhún thắng */
    shake: { x: 0, y: 0 }, slack: pf.pose === 'win' ? 0 : 1, amp: 1, surge: 0,
    cycle: 0, transitions: 0, fishPos: null, bobber: null,
    tension: null, progress: null, struggling: null, postFight: true };
}
function fightAssets() {
  return typeof A.fightAssetsState === 'function' ? A.fightAssetsState() : null;
}

/* V7 mèo ngoài giằng co: chờ thường ngồi yên (nibble chớp ngắn giữa chừng
   không đổi tư thế), 1,1s cuối trước cắn mới rình; cắn thì giật mình
   0,35s rồi rình. Thuần + expose __game.sceneCatState cho test/đo. */
function sceneCatState(phase, timer, biteAt, nibble) {
  if (phase === 'bite') return timer < 0.35 ? 'startled' : 'watch';
  if (phase === 'waiting' && biteAt && timer > biteAt - 1.1 && timer < biteAt) return 'watch';
  return null;
}
function sceneView() {
  var e = env(), loc = L.LOCATIONS[S.loc], ph = fishing.phase;
  var inFight = (ph === 'fight' || ph === 'outro') && fishing.fight;
  if (inFight && !FA.fish) stepFightAnimator(FA, fightCtx(), 0.001);
  var post = inFight ? null : postFightAnim();   /* đứng sau popup / sau đứt-thoát */
  var snap = inFight ? fightAnimSnapshot(FA, fishing.fight) : post;
  /* pose v3 chỉ là tên dự phòng truyền kèm; v5 art.js không vẽ ngồi khi có
     v.anim (fight/outro/sau giằng co) hay khi phase 'bite' */
  var fallback = { hook:'hook', pullLight:'reel', pullHard:'reel', yanked:'reel',
                   balance:'reel', danger:'reel', win:'happy' };
  var pose = snap ? (fallback[snap.pose] || 'reel')
    : ph === 'bite' ? 'hook'
    : ph === 'power' || ph === 'casting' ? 'cast'
    : ph === 'idle' && T < charHappyUntil ? 'happy' : 'idle';
  var bend = ph === 'fight' ? L.clamp(fishing.fight.tension / 100, 0, 1.08)
    : ph === 'outro' ? (fishing.outro.kind === 'caught'
        ? 0.72 - L.clamp(fishing.outro.t / fishing.outro.dur, 0, 1) * 0.5
        : fishing.outro.kind === 'snapped' ? 0.04 : 0.10)
    : post ? (post.pose === 'win' ? 0.22 : 0.05)
    : ph === 'power' ? fishing.power * 0.55 : ph === 'bite' ? 0.6 : 0.12;
  var v = { x:0, y:HUD_H, w:W, h:824, loc:loc, env:e, t:T, corner:S.corner,
    rodColor: L.rodOf(S).color, pose: pose, phase: ph, anim: snap,
    catState: snap ? snap.cat
      : sceneCatState(ph, fishing.timer, fishing.biteAt, fishing.nibble),
    castU: ph === 'casting' ? Math.min(1, fishing.timer) : 0, phaseT: Math.max(0, fishing.timer || 0),
    bend: bend, ambient: ambient, catHappy: T < catHappyUntil, bobber: null,
    fightFish: null };
  if (inFight) {
    var f = fishing.fight;
    v.fightFish = { sp: L.SPECIES_BY_ID[f.fish.sp], variant: f.fish.variant,
      x: snap.fishPos.x, y: snap.fishPos.y, dir: snap.fishPos.dir, rot: snap.fishPos.rot,
      size: snap.fishPos.size, mouthX: snap.fishPos.mouthX, mouthY: snap.fishPos.mouthY,
      nearU: snap.fishPos.nearU, alpha: snap.fishPos.alpha, state: snap.state,
      struggling: ph === 'fight' && !!f.struggling, tension: f.tension,
      slack: snap.slack, amp: snap.amp, outro: ph === 'outro' ? fishing.outro.kind : null,
      outroU: snap.fishPos.outroU, waterY: WATER_Y };
    v.bobber = { x: snap.bobber.x, y: snap.bobber.y, ripple: snap.bobber.ripple,
                 bite: ph === 'fight' };
  } else if (fishing.bobber) {
    var dip = ph === 'bite' ? 18
      : fishing.nibble > 0 ? Math.sin(T * 6) * 3 + 5 : Math.sin(T * 2.6 + fishing.bobber.x * 0.04) * 4;
    v.bobber = { x: fishing.bobber.x,
      y: ph === 'casting' ? fishing.bobber.y : WATER_Y + 4 + dip,
      ripple: ph !== 'casting', bite: ph === 'bite' };
  }
  return v;
}
/* Lớp mùa nhẹ trên cảnh câu: một cụm cánh/lá/tuyết phía phải + sương
   trên mặt nước mùa lạnh, đom đóm chỉ khi đêm. Dời từng nấc 4px, không
   che cần thủ/mèo bên trái, không thêm cử động cho nhân vật. */
function drawSeasonLayer(e, tt) {
  var se = L.seasonInfo(S); if (!se) return;
  var drift = Math.floor(Math.sin((tt === undefined ? T : tt) * 0.5) * 3) * 4;
  var cluster = { xuan:'v8/season/petals', ha:null,
                  thu:'v8/season/leaves', dong:'v8/season/snow' }[se.id];
  if (e.weather === 'mua') cluster = null;   /* mưa đã đủ bận */
  /* Đợt 6 (coordinator soi ảnh nắng Hồ Sen): hai cụm tuyết 210+150 và
     hai dải sương che cảnh, rối mắt. Giờ MỘT cụm nhỏ nép mép phải trên
     cao, một dải sương mỏng sát mặt nước — đủ biết mùa, cảnh vẫn chill,
     không chạm nhân vật/mèo/phao. */
  if (cluster) {
    c.save(); c.globalAlpha = 0.75;
    A.drawImg(c, cluster, 648 + drift, HUD_H + 196 - drift, 144, 144);
    c.restore();
  }
  if ((se.id === 'dong' || se.id === 'thu') && e.weather !== 'mua') {
    c.save(); c.globalAlpha = 0.5;
    A.drawImg(c, 'v8/season/mist-b', 520 + drift, WATER_Y + 2, 300, 72);
    c.restore();
  }
  if (e.night || e.dusk) {
    c.save(); c.globalAlpha = 0.75;
    A.drawImg(c, 'v8/season/fireflies', 600 - drift, WATER_Y - 80, 190, 160);
    c.restore();
  }
}
function drawBuffChips() {
  var buffs = L.activeBuffs(S);
  if (!buffs.length || fishing.phase === 'fight' || fishing.phase === 'outro') return;
  var w = 104, x0 = W - 16 - buffs.length * (w + 8) + 8, y = HUD_H + 824 - 62;
  buffs.forEach(function (b, i) {
    var x = x0 + i * (w + 8);
    c.fillStyle = 'rgba(10,38,50,.92)'; A.rr(c, x, y, w, 52, 14); c.fill();
    A.pxFrame(c, x + 1, y + 1, w - 2, 50, 13, '#c9973f', 2.4);
    A.drawImg(c, 'v8/items/' + b.item.id, x + 28, y + 26, 48, 48);
    txt('x' + b.charges, x + 76, y + 27, 24, '#ffe79a', 'center', 900);
    buttons.push({ x:x, y:y, w:w, h:52, label:'Buff ' + b.item.name + ' còn ' + b.charges, o:{},
      cb:(function (it, n) { return function () {
        SND.play('tap'); toast(it.name + ' còn ' + n + ' lượt — ' + it.desc);
      }; })(b.item, b.charges) });
  });
}
function drawFishScreen() {
  ensureAmbient();
  var e = env(), loc = L.LOCATIONS[S.loc];
  var v = sceneView();
  A.drawScene(c, v);
  drawSeasonLayer(e);
  /* cá giằng co + dây + phao vẽ trong art.js theo v.fightFish (một hệ nối dây) */
  /* chạm mèo */
  if (v._catPos) buttons.push({ x:v._catPos.x - 62, y:v._catPos.y - 80, w:130, h:170, label:'Vuốt mèo', o:{},
    cb: function () {
      if (fishing.phase !== 'idle' && fishing.phase !== 'waiting') return;
      var gained = L.petCat(S, Date.now());
      catHappyUntil = T + 1.6; hearts(v._catPos.x, v._catPos.y - 60); SND.play(gained ? 'purr' : 'meow');
      toast(gained ? 'Mochi thích lắm! Thân thiết ' + S.cat.bond + '/100'
                   : 'Mochi kêu meo meo (thân thiết ' + S.cat.bond + '/100)');
      save();
    } });
  /* Quà Mochi: hộp quà thật cạnh mèo khi tới ngày, chạm là nhận */
  if (v._catPos && fishing.phase === 'idle' && L.catGiftInfo(S, Date.now()).ready) {
    var gx = Math.max(62, v._catPos.x - 92), gy = v._catPos.y + 38;
    A.pxEllipse(c, gx, gy + 34, 52, 12, 'rgba(10,30,40,.35)');
    A.drawImg(c, 'v8/icons/mochi-gift', gx, gy, 84, 84, { shadow:true });
    c.fillStyle = '#e83a3a'; A.rr(c, gx - 44, gy - 76, 88, 34, 10); c.fill();
    A.pxFrame(c, gx - 44, gy - 76, 88, 34, 10, '#ffe79a', 2.4);
    txt('QUÀ!', gx, gy - 58, 21, '#ffffff', 'center', 900);
    buttons.push({ x:gx - 56, y:gy - 84, w:112, h:140, label:'Nhận quà của Mochi', o:{},
      cb: function () {
        var r = L.claimCatGift(S, Date.now(), Math.random);
        if (!r.ok) { SND.play('denied'); toast(r.why); return; }
        SND.play('catGift'); hearts(gx, gy - 40); catHappyUntil = T + 2.2;
        modal = { type:'catGift', gift:r, at:T };
        if (r.levelUps) levelUpToast();
        save(true);
      } });
  }
  /* thẻ địa điểm + thời tiết: biển gỗ */
  A.texture(c, 'wood-dark-teal', 16, HUD_H + 14, 308, 78, 22, 'rgba(5,28,38,.25)');
  A.pxFrame(c, 17.5, HUD_H + 15.5, 305, 75, 21, '#7a5a36', 3.2);
  A.pxFrame(c, 22, HUD_H + 20, 296, 66, 18, 'rgba(240,215,170,.65)', 1.8);
  A.item(c, 'pond-sign', 58, HUD_H + 53, 72, 72, { shadow: true });
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 0; c.shadowOffsetY = 2;
  fitTxt(loc.name, 100, HUD_H + 38, 29, '#fff3d9', 'left', 212, 900); c.restore();
  txt('Chạm để đổi nơi câu ›', 100, HUD_H + 74, 19, 'rgba(225,244,238,.85)', 'left', 700);
  buttons.push({ x:16, y:HUD_H + 14, w:308, h:78, label:'Đổi địa điểm', o:{},
    cb: function () { if (!fishingFree()) return; ui.mapLoc = S.loc; modal = { type:'locations' }; SND.play('mapOpen'); } });
  var wIcon = e.weather === 'mua' ? 'rain' : e.weather === 'may' ? 'cloud' : e.night ? 'moon' : 'sun';
  var wName = e.weather === 'mua' ? 'Mưa rào' : e.weather === 'may' ? 'Nhiều mây'
    : e.night ? 'Trời quang' : 'Nắng đẹp';
  var clock = e.night ? 'Đêm' : e.dusk ? 'Chiều tà' : 'Ban ngày';
  A.texture(c, 'wood-dark-teal', 452, HUD_H + 14, 252, 78, 22, 'rgba(5,28,38,.25)');
  A.pxFrame(c, 453.5, HUD_H + 15.5, 249, 75, 21, '#7a5a36', 3.2);
  A.pxFrame(c, 458, HUD_H + 20, 240, 66, 18, 'rgba(240,215,170,.65)', 1.8);
  A.icon(c, wIcon, 494, HUD_H + 53, 68, { shadow: true });
  if (e.dusk) A.icon(c, 'sunset', 530, HUD_H + 70, 36);
  fitTxt(wName, 536, HUD_H + 38, 26, '#fff3d9', 'left', 158, 900);
  fitTxt(clock + ' · lịch ›', 536, HUD_H + 74, 19, 'rgba(225,244,238,.85)', 'left', 160, 700);
  buttons.push({ x:452, y:HUD_H + 14, w:252, h:78, label:'Thời tiết', o:{}, cb: function () {
    if (!fishingFree()) return;
    SND.play('paper'); modal = { type:'calendar' };
  } });
  /* Khe giữa hai biển gỗ là nút máy ảnh, chỉ khi cần đang yên:
     đang chờ/kéo cá thì không ai bị lôi khỏi lượt câu. */
  if (fishing.phase === 'idle')
    photoEntryBtn(332, HUD_H + 14, 112, 'scene', 'Chế độ ảnh cảnh câu');
  if (e.event) {
    var info = L.EVENT_INFO[e.event];
    /* Nhịp sự kiện theo nấc pixel: khung nở 0/4/8px, chữ + icon đứng yên
       trên lưới (không thu phóng cả cụm như bản cũ) */
    var pulse = Math.floor((Math.sin(T * 5) * 0.5 + 0.5) * 3) * 4;
    var bx3 = W / 2 - 310, by3 = HUD_H + 98;
    A.texture(c, 'wood-dark-teal', bx3 - pulse, by3 - pulse / 2, 620 + pulse * 2, 66 + pulse, 33,
      e.event === 'muaca' ? 'rgba(10,90,150,.45)' : 'rgba(70,45,140,.5)');
    A.pxFrame(c, bx3 - pulse, by3 - pulse / 2, 620 + pulse * 2, 66 + pulse, 33, '#e8c47a', 4);
    A.icon(c, e.event === 'muaca' ? 'fish-rain' : 'full-moon', bx3 + 32, by3 + 33, 54, { shadow: true });
    fitTxt(info.name + ' ' + info.desc, W / 2 + 34, by3 + 34, 23, '#fff3d9', 'center', 536, 900);
  }
  if (fishing.phase === 'waiting' && fishing.bobber && fishing.biteAt < 900) {
    /* v8: một bóng cá bơi dần tới phao — chờ không còn là màn chết,
       nhưng không lộ loài/thưởng (cá thật chỉ tung lúc giật cần) */
    var wu = L.clamp(fishing.timer / Math.max(0.1, fishing.biteAt), 0, 1);
    if (wu > 0.18) {
      var pool = L.SPECIES.filter(function (sp) { return sp.loc === S.loc && sp.rarity === 0; });
      var shade = pool[Math.abs(Math.floor(fishing.bobber.x)) % pool.length];
      var sx = fishing.bobber.x + 190 * (1 - wu) + Math.sin(T * 2.2) * 10;
      c.save(); c.globalAlpha = aStep(0.34 + wu * 0.2);
      A.drawFish(c, shade, '', Math.min(W - 56, sx),
        WATER_Y + 64 + Math.sin(T * 1.8) * 10 - wu * 22, 92, -1, T,
        { silhouette: '#0b2c3d', maxH: 54 });
      c.restore();
      if (fishing.nibble) A.ripple(c, fishing.bobber.x, WATER_Y + 8,
        26 + Math.floor((T % 0.7) / 0.7 * 5) * 8, 0.75, '#ffffff');
    }
  }
  if (fishing.phase === 'bite') {
    var bx = fishing.bobber.x, by = HUD_H + 824 * 0.52 - 86;   /* v7: chấm than đứng yên */
    A.pxEllipse(c, bx, by, 66, 66, 'rgba(255,90,70,.24)');
    A.pxEllipse(c, bx, by, 44, 44, 'rgba(255,110,80,.30)');
    A.icon(c, 'bite-exclaim', bx, by, 96, { shadow: true });
    /* v8: thanh thời gian giật cần — thấy rõ còn bao lâu, không thua oan */
    var left = L.clamp(1 - Math.max(0, fishing.timer) / 1.6, 0, 1);
    c.fillStyle = '#3a1c14'; A.rr(c, bx - 66, by + 54, 132, 16, 6); c.fill();
    c.fillStyle = left > 0.35 ? '#f2b52e' : '#e83a3a';
    R(bx - 62, by + 58, Math.floor(124 * left / 4) * 4, 8);
    A.pxFrame(c, bx - 66, by + 54, 132, 16, 6, '#fff3d9', 2.2);
  }
  if (fishing.phase === 'idle') drawGoalSign(e.event ? HUD_H + 172 : HUD_H + 104);
  drawBuffChips();
  drawFishControls(e);
}

function chip(x, y, w, label, sub, iconPath) {
  panel(x, y, w, 70, 18);
  var tx = x + w / 2;
  if (iconPath) { A.drawImg(c, iconPath, x + 30, y + 35, 52, 52, { shadow: true }); tx = x + 58 + (w - 60) / 2; }
  fitTxt(label, tx, y + 22, 22, INK, 'center', w - (iconPath ? 62 : 14), 900);
  fitTxt(sub, tx, y + 50, 18, MUTED, 'center', w - (iconPath ? 62 : 14), 700);
}
/* ================================================================
   V5 — ĐỒNG HỒ KÉO CÁ PIXEL
   Một cụm duy nhất trong vùng y=928..1152: bảng gỗ sáng + mặt giấy kem,
   nẹp/đinh tán đồng thau, rãnh lõm sơn 4 vùng theo safeLo/safeHi/92 THẬT,
   kim là phao pixel + kim kim loại, đường nước "cá về bờ" có cá thật
   của lượt câu bơi tới giỏ, dưới là nút giữ to. Chỉ hiển thị: cân bằng
   giữ/nhả và mọi số liệu logic.js giữ nguyên.
   Số đo (tương đối y=928): bảng 10,5 700x136 · mặt giấy 20,13 680x120 ·
   rãnh lực 78,54 564x36, thang 0-100 là 108..612 (= rãnh thụt vào đúng
   bán kính kim 30 nên kim ở 0% chạm mép trái rãnh, 100% chạm mép phải,
   không bao giờ bị cắt mà vẫn thẳng hàng với biên vùng) · đường nước
   78,105 564x20, cá 78 rộng chạy tâm 117..603 · nút 56,148 608x70.
   ================================================================ */
var lastGaugeLayout = null;
function drawFightGauge(f, y) {
  var ten = L.clamp(f.tension, 0, 100), prog = L.clamp(f.progress, 0, 100);
  var state = (f.tension >= 92 || f.over > 0) ? 'danger'
    : f.struggling ? 'struggle'
    : f.tension < f.safeLo ? 'loose'
    : f.tension > f.safeHi ? 'high' : 'good';
  /* v8 nhịp kéo/nhả có trí nhớ. Mô phỏng 600 lượt/cấu hình: chữ v7
     "cá giãy là nhả" làm kim kẹt sát mép vàng (nhả lúc giãy lực gần như
     không giảm), cá thường cần tre trung vị 28,3s, Hiếm 68,5s/thoát.
     Nhịp này — kéo tới sát mép vàng rồi nhả HẲN về vạch trắng đầu vùng
     xanh mới kéo tiếp — cùng logic cũ còn 11,5s / 27,2s và bắt được
     600/600. Hằng số logic vẫn nên nới thêm (báo cáo v8). */
  if (!fishing.advice) fishing.advice = f.tension >= f.safeHi - 4 ? 'ease' : 'pull';
  if (f.tension >= f.safeHi - 4) fishing.advice = 'ease';
  else if (f.tension <= f.safeLo + 6) fishing.advice = 'pull';
  var ease = fishing.advice === 'ease' && state !== 'danger';
  var status = state === 'danger' ? 'SẮP ĐỨT — nhả ngay!'
    : ease ? (f.struggling ? 'Cá giãy — NHẢ tới vạch trắng' : 'NHẢ tới vạch trắng rồi kéo tiếp')
    : state === 'loose' ? 'Dây lỏng — giữ kéo ngay'
    : f.struggling ? 'Cá giãy — sát mép vàng thì NHẢ'
    : pointer.held ? 'Kéo tốt! Giữ tới sát mép vàng' : 'Giữ kéo tới sát mép vàng';
  var ink = { loose:'#2d5f7d', good:'#0a6e61', struggle:'#b45a08',
              high:'#a86a06', danger:'#b92c1e' }[state];
  var stateIcon = { loose:'items/upgrade-line', good:'icons/splash',
                    struggle:'icons/warning', high:'icons/warning',
                    danger:'icons/warning' }[state];
  /* nút luôn chứa 'KÉO' để người chơi tự động trong test cũ tìm thấy */
  var btnLabel = state === 'danger' ? 'NHẢ KÉO NGAY!'
    : ease ? 'NHẢ KÉO — CHỜ KIM VỀ VẠCH'
    : pointer.held ? 'ĐANG KÉO...' : 'GIỮ ĐỂ KÉO CÁ';
  var gx = 78, gw = 564, gy = y + 54, gh = 36, markerR = 30;
  var scaleX = gx + markerR, scaleW = gw - markerR * 2;
  var mx = scaleX + scaleW * ten / 100;
  var tx = 78, tw = 564, ty = y + 105, fishR = 39;
  var fishX = tx + fishR + (tw - fishR * 2) * prog / 100;
  var shakeX = 0, shakeY = 0;   /* v7: thanh sắp đứt báo bằng màu/chữ, không rung */
  /* tọa độ GỐC (rung sắp đứt dịch cả bảng+rãnh+kim cùng nhau nên kim vẫn
     trong rãnh); test chứng minh markerX±markerR nằm trong x..x+w */
  lastGaugeLayout = { x: gx, y: gy, w: gw, h: gh, scaleX: scaleX, scaleW: scaleW,
    markerX: mx, markerR: markerR, tension: f.tension, progress: f.progress,
    state: state, status: status, safeLo: f.safeLo, safeHi: f.safeHi, snapAt: 92,
    trackX: tx, trackY: ty, trackW: tw, fishX: fishX, fishR: fishR,
    shakeX: shakeX, shakeY: shakeY, buttonLabel: btnLabel, advice: fishing.advice, easeTo: f.safeLo + 6,
    panel: { x: 10, y: y + 5, w: 700, h: 136 },
    button: { x: 56, y: y + 148, w: 608, h: 70 } };

  c.save(); c.translate(snap2(shakeX), snap2(shakeY));
  /* bảng gỗ + mặt giấy + nẹp đồng thau + đinh tán */
  c.save(); c.shadowColor = 'rgba(5,22,32,.55)'; c.shadowBlur = 0; c.shadowOffsetY = 6;
  c.fillStyle = '#6e5233'; A.rr(c, 10, y + 5, 700, 136, 22); c.fill(); c.restore();
  A.texture(c, 'wood-light', 10, y + 5, 700, 136, 22, 'rgba(96,62,28,.22)');
  A.pxFrame(c, 11.5, y + 6.5, 697, 133, 21, '#5d4225', 3.5);
  A.texture(c, 'paper-cream', 20, y + 13, 680, 120, 16);
  c.save(); A.rr(c, 20, y + 13, 680, 120, 16); c.clip();
  c.fillStyle = 'rgba(255,255,255,.32)'; R(20, y + 13, 680, 8);
  c.fillStyle = 'rgba(140,100,55,.18)'; R(20, y + 125, 680, 8); c.restore();
  A.pxFrame(c, 21, y + 14, 678, 118, 15, 'rgba(122,90,54,.85)', 2.4);
  A.pxFrame(c, 14, y + 8, 692, 128, 18, state === 'danger'
      ? (Math.floor(T * 6) % 2 ? 'rgba(220,55,35,.95)' : 'rgba(220,55,35,.55)')
      : state === 'struggle' ? 'rgba(217,122,22,.85)' : 'rgba(201,151,63,.75)',
    state === 'danger' || state === 'struggle' ? 4 : 2);
  [[26, y + 21], [694, y + 21], [26, y + 125], [694, y + 125]].forEach(function (n) {
    A.circ(c, n[0], n[1], 5, '#8a6a35'); A.circ(c, n[0] - 1.4, n[1] - 1.4, 2.1, '#f0d79a');
  });

  /* hàng trạng thái: một dòng duy nhất, icon pixel + thẻ tiến độ bờ */
  A.circ(c, 58, y + 30, 23, '#6e5233'); A.circ(c, 58, y + 30, 20, '#c9973f');
  A.circ(c, 58, y + 30, 15, '#e8c47a');
  A.drawImg(c, stateIcon, 58, y + 30, 40, 40, { shadow: true });
  fitTxt(status, 90, y + 34, 29, ink, 'left', 432, 900);
  A.texture(c, 'wood-dark-teal', 536, y + 12, 152, 36, 18, 'rgba(5,28,38,.25)');
  A.pxFrame(c, 536, y + 12, 152, 36, 18, '#c9973f', 2);
  A.icon(c, 'fish', 558, y + 30, 32);
  fitTxt('Bờ ' + Math.round(prog) + '%', 586, y + 31, 24, '#ffe79a', 'left', 98, 900);

  /* rãnh lực căng lõm: vùng màu phẳng dither pixel, phần đã căng sáng lên tới kim */
  txt('LỎNG', 44, gy + gh / 2 + 1, 17, '#2d5f7d', 'center', 700);
  txt('ĐỨT', 676, gy + gh / 2 + 1, 17, '#b92c1e', 'center', 700);
  c.save(); A.rr(c, gx, gy, gw, gh, 16); c.clip();
  c.fillStyle = '#3a2c1e'; R(gx, gy, gw, gh);        /* hai đầu rãnh gỗ tối */
  [[0, f.safeLo, '#35719b'], [f.safeLo, f.safeHi, '#17976a'],
   [f.safeHi, 92, '#e0951c'], [92, 100, '#d13a28']].forEach(function (z) {
    if (z[1] <= z[0]) return;    /* safeHi có thể >= 92: bỏ vùng vàng, đỏ vẽ đè đúng 92-100 */
    var zw = scaleW * (z[1] - z[0]) / 100 + 1, zx = scaleX + scaleW * z[0] / 100;
    c.fillStyle = z[2]; R(zx, gy, zw, gh);
    c.fillStyle = 'rgba(255,255,255,.30)'; R(zx, gy, zw, 7);
    c.fillStyle = 'rgba(30,18,8,.28)'; R(zx, gy + gh - 7, zw, 7);
    c.fillStyle = 'rgba(255,255,255,.16)';
    for (var dz = 0; dz < zw; dz += 16) R(A.snap(zx + dz), gy + 12 + ((dz / 16) % 2) * 8, 6, 4);
  });
  c.globalAlpha = 0.09; A.texture(c, 'paper-cream', gx, gy, gw, gh, 16); c.globalAlpha = 1;
  for (var i = 0; i < 46; i++) {                                /* vệt sơn xác định, không nhấp nháy */
    c.globalAlpha = 0.04 + A.hash(i * 3) * 0.06;
    c.fillStyle = i % 2 ? '#ffffff' : '#2a1c0e';
    R(A.snap(gx + 12 + A.hash(i * 13) * (gw - 24)), A.snap(gy + 5 + A.hash(i * 7) * (gh - 10)), 8 + A.hash(i) * 16, 4);
  }
  c.globalAlpha = 1;
  if (ten > 0) {                                                /* dây đã căng: sáng + lõi phát sáng */
    c.fillStyle = state === 'danger' ? 'rgba(255,120,85,.18)' : 'rgba(255,238,180,.16)';
    R(scaleX, gy, mx - scaleX, gh);
    c.fillStyle = state === 'danger' ? '#ff4b3e' : state === 'struggle' ? '#f2a541' : '#ffe79a';
    R(scaleX, gy + gh / 2 + 2, mx - scaleX, 4);          /* bóng cứng của dây căng */
    c.fillStyle = '#fff3cf'; R(scaleX, gy + gh / 2 - 2, mx - scaleX, 4);
    c.fillStyle = 'rgba(255,255,255,.95)'; R(scaleX, gy + gh / 2 - 2, mx - scaleX, 2);
  }
  c.fillStyle = 'rgba(30,18,8,.38)'; R(gx, gy, gw, 6);
  c.fillStyle = 'rgba(255,245,215,.24)'; R(gx, gy + gh - 5, gw, 5);
  c.fillStyle = 'rgba(255,246,220,.60)';
  for (i = 1; i < 10; i++) {                                    /* vạch chia mỗi 10 */
    var vx = scaleX + scaleW * i / 10;
    R(vx - 1, gy + 2, 2, 8); R(vx - 1, gy + gh - 10, 2, 8);
  }
  [f.safeLo, f.safeHi, 92].forEach(function (b) {               /* nẹp đồng ở biên vùng thật */
    var bx2 = scaleX + scaleW * L.clamp(b, 0, 100) / 100;
    c.fillStyle = 'rgba(42,28,14,.85)'; R(bx2 - 2.6, gy, 5.2, gh);
    c.fillStyle = '#e8c47a'; R(bx2 - 1.2, gy, 2.4, gh);
  });
  c.restore();
  A.pxFrame(c, gx + 1, gy + 1, gw - 2, gh - 2, 15, '#4a3520', 3.5);
  A.pxFrame(c, gx + 4, gy + 4, gw - 8, gh - 8, 12, 'rgba(232,196,122,.8)', 1.8);
  [f.safeLo, f.safeHi, 92].forEach(function (b) {
    var bx2 = scaleX + scaleW * L.clamp(b, 0, 100) / 100;
    A.circ(c, bx2, gy, 4.2, '#8a6a35'); A.circ(c, bx2 - 1.2, gy - 1.2, 1.8, '#f0d79a');
  });
  /* kim: vạch kim loại xuyên rãnh + phao pixel to rõ, luôn trọn trong rãnh */
  if (state === 'danger' || state === 'struggle') {
    A.pxEllipse(c, mx, gy + gh / 2, 48, 40, state === 'danger' ? 'rgba(255,70,45,.26)' : 'rgba(242,165,65,.24)');
    A.pxEllipse(c, mx, gy + gh / 2, 34, 28, state === 'danger' ? 'rgba(255,90,60,.30)' : 'rgba(255,190,90,.28)');
  }
  c.save(); c.shadowColor = 'rgba(30,18,8,.5)'; c.shadowBlur = 0; c.shadowOffsetY = 4;
  c.fillStyle = '#3d2c18'; A.rr(c, mx - 4.5, gy - 8, 9, gh + 16, 4.5); c.fill(); c.restore();
  c.fillStyle = '#e8c47a'; A.rr(c, mx - 2.6, gy - 8, 5.2, gh + 16, 2.6); c.fill();
  A.item(c, 'bobber', mx, gy + gh / 2, markerR * 2, markerR * 2, { shadow: true });
  /* vạch trắng: đích nhả dây của nhịp v8, nổi rõ đúng lúc cần nhả */
  var easeX = scaleX + scaleW * L.clamp(f.safeLo + 6, 0, 100) / 100;
  c.fillStyle = '#3a2c1e'; R(A.snap(easeX) - 5, gy - 14, 10, gh + 18);
  c.fillStyle = ease ? '#ffffff' : 'rgba(255,255,255,.65)';
  R(A.snap(easeX) - 3, gy - 12, 6, gh + 14);
  R(A.snap(easeX) - 10, gy - 20, 20, 8);
  c.fillStyle = '#3a2c1e'; R(A.snap(easeX) - 2, gy - 18, 4, 4);

  /* đường nước cá về bờ: sóng + cá thật của lượt này bơi tới giỏ */
  A.icon(c, 'splash', 46, ty + 10, 40);
  c.save(); A.rr(c, tx, ty, tw, 20, 10); c.clip();
  c.fillStyle = '#176276'; R(tx, ty, tw, 20);
  c.fillStyle = '#123d4a'; R(tx, ty + 13, tw, 7);
  if (prog > 0) {
    c.fillStyle = '#35a7b8'; R(tx, ty, fishX - tx, 20);
    c.fillStyle = '#1d8191'; R(tx, ty + 13, fishX - tx, 7);
  }
  [0, 1].forEach(function (row) {
    c.fillStyle = row ? 'rgba(255,255,255,.30)' : 'rgba(255,255,255,.60)';
    for (var wx = 0; wx < tw; wx += 22)
      R(A.snap(tx + wx + ((T * 30 + row * 11) % 22)), A.snap(ty + 5 + row * 8 + Math.sin(wx * 0.055 + T * 3.2 + row * 2.1) * 2.4), 13, 3);
  });
  for (i = 0; i < 14; i++) {
    var bubX = tx + 16 + A.hash(i * 11) * Math.max(20, fishX - tx - 20);
    if (bubX < fishX) A.bubble(c, bubX, ty + 4 + A.hash(i * 7) * 10, 3 + A.hash(i) * 3);
  }
  c.fillStyle = 'rgba(8,30,44,.45)'; R(tx, ty, tw, 5);
  c.restore();
  A.pxFrame(c, tx + 1, ty + 1, tw - 2, 18, 9, '#4a3520', 3);
  A.pxFrame(c, tx + 3.5, ty + 3.5, tw - 7, 13, 7, 'rgba(232,196,122,.75)', 1.6);
  A.drawFish(c, L.SPECIES_BY_ID[f.fish.sp], f.fish.variant, fishX, ty + 10, fishR * 2, 1, T,
    { maxH: 40, phase: 1.2 });
  A.drawImg(c, 'prop-basket', 674, ty + 9, 50, 50, { shadow: true });
  c.restore();                                                  /* hết rung: nút đứng yên để bấm */

  var hold = btn(56, y + 148, 608, 70, btnLabel, null,
    { color: state === 'danger' ? '#c73325'
           : ease ? '#d97a16'
           : pointer.held ? '#e08a12' : CORAL,
      size: 33,
      icon: state === 'danger' || ease ? 'icons/warning' : 'icons/nav-fish',
      iconSize: 64, holdZone: true });
  hold.o.holdZone = true;
}
function drawFishControls(e) {
  var y = HUD_H + 824;
  A.texture(c, 'wood-dark-teal', 0, y, W, NAV_Y - y, 0, 'rgba(5,28,38,.30)');
  c.fillStyle = '#c9973f'; R(0, y, W, 4);
  var rod = L.rodOf(S), bait = L.baitOf(S);
  if (fishing.phase === 'outro' && fishing.outro) {
    var okind = fishing.outro.kind;
    A.icon(c, okind === 'caught' ? 'splash' : 'warning', 64, y + 112, 76, { shadow: true });
    txt(okind === 'caught' ? 'Kéo lên nào...!' : okind === 'snapped' ? 'Đứt dây rồi!' : 'Cá thoát mất...',
      W / 2 + 30, y + 112, 38, okind === 'caught' ? '#7ff0d8' : '#ffb59d', 'center', 900);
    return;   /* khóa input trong outro ngắn, không nút giữ/đổi mồi */
  }
  if (fishing.phase === 'fight' && fishing.fight) { drawFightGauge(fishing.fight, y); return; }
  chip(20, y + 12, 272, rod.name, 'x' + L.gear(S).power.toFixed(2) + ' · hiếm +' + Math.round(L.gear(S).rare * 100) + '%', 'items/rod-' + rod.id);
  buttons.push({ x:20, y:y + 14, w:272, h:66, label:'Đổi cần', o:{}, cb: function () {
    if (fishing.phase !== 'idle') { toast('Thu cần đã rồi đổi nhé'); return; }
    ui.shopTab = 'can'; goScreen('shop'); SND.play('page');
  } });
  chip(300, y + 12, 210, bait.name.replace(/^Mồi /, ''),
    bait.pack ? 'Còn ' + (S.baits[bait.id] || 0) + ' mồi' : 'Mồi miễn phí', 'items/bait-' + bait.id);
  buttons.push({ x:300, y:y + 14, w:210, h:66, label:'Đổi mồi', o:{}, cb: cycleBait });
  chip(514, y + 12, 186, 'Giỏ ' + S.basket.length + '/' + L.basketCap(S.upgrades.basket),
    S.nets[S.loc] ? 'Lưới: ' + S.nets[S.loc].fish.length + ' cá' : 'Chưa có lưới',
    S.nets[S.loc] ? 'icons/net' : 'icons/nav-basket');
  buttons.push({ x:514, y:y + 14, w:186, h:66, label:'Lưới', o:{}, cb: netQuickAction });

  if (fishing.phase === 'power') {
    txt('Thả tay khi kim vào vùng vàng!', W / 2, y + 106, 24, '#ffe79a', 'center', 900);
    var px = 40, pw = W - 80, py = y + 126;
    c.fillStyle = 'rgba(255,255,255,.18)'; A.rr(c, px - 5, py - 5, pw + 10, 46, 12); c.fill();
    c.save(); A.rr(c, px, py, pw, 36, 10); c.clip();
    [[0,'#35719b'],[0.34,'#17976a'],[0.62,'#62a15f'],[0.72,'#e8b73e'],[0.92,'#c94f43']].forEach(function (z, zi, za) {
      c.fillStyle = z[1]; R(px + pw * z[0], py, pw * ((za[zi + 1] ? za[zi + 1][0] : 1) - z[0]) + 2, 36);
    });
    c.fillStyle = 'rgba(255,255,255,.30)'; R(px, py, pw, 7);
    c.fillStyle = 'rgba(30,18,8,.26)'; R(px, py + 29, pw, 7); c.restore();
    A.pxFrame(c, px + pw * 0.72, py - 4, pw * 0.20, 44, 12, '#ffffff', 4);
    A.icon(c, 'star-exp', px + pw * 0.82, py + 18, 44, { shadow: true });
    var mx2 = px + pw * fishing.power;
    c.fillStyle = '#ffffff'; A.rr(c, mx2 - 8, py - 12, 16, 60, 8); c.fill();
    A.pxFrame(c, mx2 - 8, py - 12, 16, 60, 8, '#173a4a', 3);
  }
  var labels = {
    idle: ['GIỮ RỒI THẢ ĐỂ QUĂNG CẦN', TEAL, 'icons/nav-fish'],
    power: ['THẢ TAY ĐỂ QUĂNG!', '#e08a12', 'icons/star-exp'],
    casting: ['Đang quăng...', '#33566e', 'icons/splash'],
    waiting: ['Chờ cá cắn... chạm để thu cần', '#33566e', 'icons/clock'],
    bite: ['CÁ CẮN RỒI — GIẬT CẦN!', '#e83a3a', 'icons/bite-exclaim']
  };
  var cur = labels[fishing.phase] || labels.idle;
  if (fishing.phase === 'idle' && L.basketFull(S))
    cur = ['GIỎ ĐẦY — CHẠM ĐỂ DỌN GIỎ', '#c94a4a', 'icons/nav-basket'];
  var bigY = fishing.phase === 'power' ? y + 184 : y + 102;
  var big = btn(60, bigY, W - 120, fishing.phase === 'power' ? 40 : 92, cur[0], fishButtonTap,
    { color: cur[1], size: fishing.phase === 'bite' ? 35 : 30, icon: cur[2], iconSize: fishing.phase === 'power' ? 38 : 76, fishButton: true });
  big.o.fishButton = true;
  if (fishing.phase === 'idle')
    txt(S.cat.bond >= 10 ? 'Mochi ngồi cạnh, may mắn +' + Math.round(S.cat.bond / 10) + '% · chạm vào mèo để vuốt'
                         : 'Mẹo: quăng trúng vùng vàng thì cá cắn nhanh và hiếm hơn',
      W / 2, y + 208, 20, 'rgba(255,255,255,.72)', 'center', 700);
  else if (fishing.phase === 'waiting')
    txt('Phao nhấp là cá đang rỉa mồi, chờ dấu chấm than rồi giật ngay', W / 2, y + 208, 20,
      'rgba(255,255,255,.72)', 'center', 700);
}
function cycleBait() {
  /* Mồi đã trừ lúc quăng: đổi giữa chừng là cá ăn mồi khác mồi đã trả */
  if (fishing.phase !== 'idle') { toast('Thu cần đã rồi đổi mồi nhé'); return; }
  var owned = L.BAITS.filter(function (b) { return !b.pack || (S.baits[b.id] || 0) > 0; });
  var i = owned.findIndex(function (b) { return b.id === S.bait; });
  S.bait = owned[(i + 1) % owned.length].id;
  toast('Đã đổi mồi: ' + L.baitOf(S).name); SND.play('tap'); save();
}
function netQuickAction() {
  if (!fishingFree()) return;
  var net = S.nets[S.loc];
  if (!net) {
    if (L.placeNet(S, S.loc, Date.now())) { toast('Đã đặt lưới ở ' + L.LOCATIONS[S.loc].name + ' — đổi kiểu lưới trên bản đồ'); SND.play('netPlace'); }
    else toast('Hết lưới (' + L.netsPlaced(S) + '/' + L.netsOwned(S) + ') — mua thêm ở Shop › Nâng cấp');
  } else if (net.fish.length) {
    var r = L.collectNet(S, S.loc, Date.now());
    toast('Thu lưới: ' + r.n + ' cá vào giỏ' + (r.coins ? ', giỏ đầy nên bán bớt +' + fmt(r.coins) + ' xu' : ''));
    SND.play('netCollect', { n:r.n }); dropRecordCache();
  } else { SND.play('netEmpty');
    toast(L.NET_MODES[L.netModeOf(net)].name + ' đang chờ — ' + L.NET_MODES[L.netModeOf(net)].desc); }
  save();
}
function fishButtonTap() {
  if (fishing.phase === 'bite') hookFish();
  else if (fishing.phase === 'waiting') { resetFishing(); toast('Đã thu cần'); }
}
function resetFishing() {
  fishing = { phase:'idle', power:0, powerDir:1, quality:0, bobber:null, timer:0,
              biteAt:0, fight:null, castFrom:null, castTo:null, nibble:0, result:null,
              fightOriginX:0, outro:null };
  FA = makeFightAnim(); postFight = null;
}
var lastGateToast = -9;
function startPower() {
  if (L.basketFull(S)) { goScreen('basket'); SND.play('denied');
    toast('Giỏ đầy rồi — bán cá, thả vào bể hoặc nâng giỏ nhé'); return false; }
  /* V5 gate tải: chưa đủ frame nhân vật/mèo thì chưa cho quăng, để lúc cá
     cắn/kéo không bao giờ phải mượn sprite ngồi. Chỉ chặn đúng lượt quăng
     này (màn khác chơi bình thường, SHOT đặt fight trực tiếp nên không bị
     chặn); tải xong người chơi chạm lại là quăng được ngay. */
  if (!SHOT) {
    var st = fightAssets();
    /* Một frame 404 hẳn (không còn đang tải, frame khác đã sẵn) thì
       art.js mượn tư thế kề được — đừng khóa quăng vĩnh viễn vì nó. */
    if (st && !st.allReady && !(st.ready > 0 && !(st.loading || []).length && st.failed && st.failed.length)) {
      if (typeof A.preloadFight === 'function') A.preloadFight();
      if (T - lastGateToast > 1.6) {          /* không spam toast mỗi chạm */
        lastGateToast = T;
        toast('Đang tải nhân vật... ' + (st.ready || 0) + '/' + (st.total || 56));
      }
      return false;
    }
  }
  postFight = null;
  fishing.phase = 'power'; fishing.power = 0; fishing.powerDir = 1;
  return true;
}
function releaseCast() {
  var p = fishing.power;
  fishing.quality = p >= 0.72 && p <= 0.92 ? 1 : p >= 0.5 ? 0.45 : 0;
  fishing.phase = 'casting'; fishing.timer = 0;
  fishing.castFrom = { x: 470, y: HUD_H + 180 };
  fishing.castTo = { x: 420 + p * 245, y: HUD_H + 824 * 0.52 + 4 };
  fishing.bobber = { x: fishing.castFrom.x, y: fishing.castFrom.y };
  S.stats.casts++; L.bump(S, 'cast'); L.useBait(S);
  SND.play('cast'); save();
}
function hookFish() {
  var res = L.rollCatch(S, S.loc, env(), Math.random, fishing.quality);
  fishing.result = res;
  if (res.type !== 'fish') { finishCatch(res); return; }
  fishing.fight = L.createFight(S, res.fish, Math.random);
  fishing.phase = 'fight'; hookUntil = T + 0.5;
  fishing.fightOriginX = fishing.bobber.x; fishing.outro = null;
  FA = makeFightAnim();
  stepFightAnimator(FA, fightCtx(), 0.001);
  burst(fishing.bobber.x, HUD_H + 824 * 0.52, 'drop', 22);
  SND.play('splash');
}
/* Ghi kết quả ĐÚNG MỘT LẦN (stats/giỏ/sổ/EXP), trả modal để hiện sau outro. */
function applyCatch(res) {
  var ups = 0, m = null;
  if (res.type === 'fish') {
    var prev = S.collection[res.fish.sp], prevBest = prev ? prev.best : 0;
    var prevBiggest = S.stats.biggest;
    var clueBefore = L.clueInfo(S).done;
    var pinnedBefore = V8().pinnedSpecies;
    var isNew = L.recordCatch(S, res.fish, env(), { now: Date.now() });
    dropRecordCache();
    L.addToBasket(S, res.fish);
    ups = L.addExp(S, res.fish.exp);
    /* Bản đồ kho báu (đợt 14): chỉ cá câu tay đã lên bờ, sau EXP của
       chính con cá này. Đủ mảnh/mở rương xếp hàng sau popup cá như
       lên cấp, không đè lên khoảnh khắc câu được. */
    var mapEv = L.noteTreasureMap(S, 'fish',
      L.SPECIES_BY_ID[res.fish.sp].loc, Math.random);
    ups += mapEv.levelUps;
    if (mapEv.mapReady || mapEv.opened) pendingMap = mapEv;
    m = { type:'catch', fish: res.fish, isNew: isNew, at: T, map: mapEv,
          isRecord: !isNew && res.fish.size > prevBest,
          isBiggest: res.fish.size > prevBiggest && prevBiggest > 0,
          pinnedDone: pinnedBefore === res.fish.sp && !V8().pinnedSpecies,
          clueDone: !clueBefore && L.clueInfo(S).done };
  } else if (res.type === 'treasure') {
    S.stats.treasure++; L.addCoins(S, res.coins); ups = L.addExp(S, res.exp);
    var mapEv2 = L.noteTreasureMap(S, 'treasure', S.loc, Math.random);
    if (mapEv2.mapReady || mapEv2.opened) pendingMap = mapEv2;
    m = { type:'treasure', coins: res.coins, at: T, map: mapEv2 };
  } else {
    S.stats.trash++; L.addCoins(S, res.coins); ups = L.addExp(S, res.exp);
    m = { type:'trash', name: res.name, coins: res.coins, at: T };
  }
  return { modal: m, ups: ups };
}
function catchSound(res, m) {
  if (res.type !== 'fish') {
    SND.play(res.type === 'treasure' ? 'treasure' : 'splash');
    if (m && m.map && m.map.piece && !m.map.mapReady) SND.play('paper');
    return;
  }
  var sp = L.SPECIES_BY_ID[res.fish.sp];
  if (m && m.clueDone) SND.play('clueDone');
  else if (res.fish.variant === 'cauvong') SND.play('rainbow');
  else if (res.fish.variant === 'vang') SND.play('golden');
  else if (sp.rarity >= 4) SND.play('legendary');
  else if (m && m.isNew) SND.play('newSpecies');
  else if (m && (m.isRecord || m.isBiggest)) SND.play('record');
  else SND.play(sp.rarity >= 2 ? 'rare' : 'catch');
  /* Mảnh giấy/đào thêm một con là tiếng giấy nhỏ sau tiếng cá; đủ
     mảnh và mở rương để dành tiếng lớn cho hộp xếp hàng sau popup. */
  if (m && m.map && (m.map.piece || m.map.digged) &&
      !m.map.mapReady && !m.map.opened) SND.play('paper');
  if (sp.rarity >= 3 || res.fish.variant) burst(W / 2, 430, 'spark', 34);
}
function finishCatch(res) {           /* kho báu/rác: không có giằng co, hiện ngay */
  var a = applyCatch(res);
  resetFishing(); modal = a.modal; modal.at = T; catchSound(res, modal);
  charHappyUntil = T + 2.5; catHappyUntil = T + 1.8;   /* v7: vui ngắn, yên */
  if (a.ups) levelUpToast();
  save(true);
}
/* Outro ngắn sau giằng co: cá bay lên / đứt dây / thoát. Kết quả ghi ngay
   lúc bắt đầu (đóng app giữa outro không mất cá), popup/toast chờ hết cảnh. */
function startOutro(kind) {
  if (fishing.phase !== 'fight' || fishing.outro) return;
  if (!FA.fish) stepFightAnimator(FA, fightCtx(), 0.001);
  var o = { kind: kind, t: 0, dur: kind === 'caught' ? 0.86 : 0.72, applied: true,
            from: { x: FA.fish.x, y: FA.fish.y },
            fromBobber: FA.bobber ? { x: FA.bobber.x, y: FA.bobber.y } : null,
            pending: null };
  fishing.outro = o; fishing.phase = 'outro'; pointer.held = false;
  if (kind === 'caught') {
    o.pending = applyCatch(fishing.result);
    burst(FA.fish.x, WATER_Y, 'drop', 30); SND.play('splash');
  } else if (kind === 'snapped') {
    S.stats.snapped++; L.noteMiss(S, 'snapped'); SND.play('snap'); burst(FA.fish.x, WATER_Y, 'drop', 20);
    buzz(70);
  } else { S.stats.escaped++; L.noteMiss(S, 'escaped'); SND.play('escape'); }
  save(true);
  stepFightAnimator(FA, fightCtx(), 0.001);
}
function finishOutro() {
  var o = fishing.outro, res = fishing.result;
  var carry = { offsetX: FA.offsetX, offsetY: FA.offsetY, rot: FA.rot, squash: FA.squash };
  resetFishing();                              /* xóa postFight cũ, đặt mới ở dưới */
  if (!o) return;
  if (o.kind === 'caught' && o.pending) {
    modal = o.pending.modal; modal.at = T; catchSound(res, modal);
    charHappyUntil = T + 2.5; catHappyUntil = T + 1.8;   /* v7: vui ngắn, yên */
    /* đứng giơ cần sau popup cho tới khi popup đóng (mọi nút đóng đều được) */
    postFight = { pose:'win', state:'win', cat:'happy', modal:true,
                  t0:T, until:T + 86400, from:carry };
    if (o.pending.ups) levelUpToast();
  } else if (o.kind === 'snapped') {
    postFight = { pose:'snapped', state:'snapped', cat:'watch', modal:false,   /* giật mình đã qua ở outro */
                  t0:T, until:T + 1.2, from:carry };
    toast('Đứt dây! Cá to quá — nhả tay khi cá giãy, hoặc nâng dây/cần');
  } else if (o.kind === 'escaped') {
    postFight = { pose:'escaped', state:'escaped', cat:'watch', modal:false,
                  t0:T, until:T + 1.0, from:carry };
    toast('Dây lỏng quá lâu, cá thoát mất rồi');
  }
  save(true);
}
function levelUpToast() {
  /* v8: lên cấp là một khoảnh khắc riêng, xếp hàng sau popup cá thay vì
     một dòng toast bị popup che. frame() mở khi màn trống. */
  /* Tiếng lên cấp chờ popup mở thật (frame) — phát ngay là chồng
     tiếng cá/thưởng vừa nhận rồi popup hiện sau lại im lặng. */
  pendingLevel = { level: S.level };
  burst(W / 2, 300, 'spark', 30);
}
function checkLevel(before) { if (S.level > before) levelUpToast(); }
var reelTimer = 0;
function updateFishing(dt) {
  var f = fishing;
  if (f.phase === 'power') {
    f.power += f.powerDir * dt * 1.15;
    if (f.power >= 1) { f.power = 1; f.powerDir = -1; }
    if (f.power <= 0) { f.power = 0; f.powerDir = 1; }
    var inGold = f.power >= 0.72 && f.power <= 0.92;
    if (inGold && !f._inGold) SND.play('tick');
    f._inGold = inGold;
  } else if (f.phase === 'casting') {
    f.timer += dt / 0.72;
    var u = Math.min(1, f.timer);
    f.bobber.x = f.castFrom.x + (f.castTo.x - f.castFrom.x) * u;
    f.bobber.y = f.castFrom.y + (f.castTo.y - f.castFrom.y) * u - Math.sin(u * Math.PI) * 190;
    if (u >= 1) {
      f.phase = 'waiting'; f.timer = 0;
      f.biteAt = L.biteDelay(S, env(), Math.random, f.quality);
      burst(f.bobber.x, f.castTo.y, 'drop', 14); SND.play('splash');
      if (f.quality === 1) { SND.play('perfect'); burst(f.bobber.x, f.castTo.y - 20, 'spark', 12);
        floater(f.bobber.x, f.castTo.y - 56, 'VÙNG VÀNG!', '#ffe79a'); }
    }
  } else if (f.phase === 'waiting') {
    f.timer += dt;
    var wasNibble = f.nibble;
    f.nibble = (f.timer > f.biteAt - 1.1 && f.timer < f.biteAt) || Math.sin(f.timer * 2.1) > 0.93 ? 1 : 0;
    if (f.nibble && !wasNibble) { SND.play('plip');
      if (f.bobber) burst(f.bobber.x, WATER_Y, 'drop', 5); }
    if (f.timer >= f.biteAt) { f.phase = 'bite'; f.timer = 0; SND.play('bite');
      burst(f.bobber.x, HUD_H + 824 * 0.52, 'drop', 18); buzz(60); }
  } else if (f.phase === 'bite') {
    f.timer += dt;
    if (f.timer > 1.6) { resetFishing(); S.stats.escaped++; L.noteMiss(S, 'escaped'); toast('Cá cắn rồi chạy mất... giật nhanh hơn nhé'); SND.play('escape'); save(); }
  } else if (f.phase === 'fight' && f.fight) {
    var wasStruggling = !!f.fight.struggling, prevProg = f.fight.progress;
    L.stepFight(f.fight, dt, pointer.held);
    reelTimer -= dt;
    if (pointer.held && reelTimer <= 0) { SND.play('reel'); reelTimer = 0.16; }
    if (f.fight.struggling && !wasStruggling) SND.play('splash');
    f._warnT = (f._warnT || 0) - dt;
    if (f.fight.tension >= 92 && f._warnT <= 0) { SND.play('warning'); f._warnT = 0.55;
      buzz(24); }
    [25, 50, 75, 90].forEach(function (m) {
      if (prevProg < m && f.fight.progress >= m) {
        SND.play('milestone');
        floater(FA.fish ? FA.fish.x : W / 2, WATER_Y - 40,
          m === 90 ? 'Sắp tới bờ!' : 'Bờ ' + m + '%', '#7ff0d8');
      }
    });
    if (f.fight.done) startOutro(f.fight.done);
    else if (f.fight.struggling && Math.random() < dt * 7 && FA.fish)
      burst(FA.fish.x, WATER_Y, 'drop', 5);
  } else if (f.phase === 'outro' && f.outro) {
    f.outro.t += dt;
    if (f.outro.t >= f.outro.dur) finishOutro();
  }
}

/* ---------------- Giỏ cá ---------------- */

function waterInset(x, y, w, h, locId, dark) {
  var img = locId ? A.asset(locId) : null;
  function base() {
    c.save(); A.rr(c, x, y, w, h, 18); c.clip();
    if (img) { A.drawCover(c, img, x, y - h * 0.35, w, h * 1.9, 0.72); }
    else A.bands(c, x, y, w, h, ['#35a7b8', '#1d8191', '#176276']);
    if (img) { c.fillStyle = dark ? 'rgba(18,45,70,.52)' : 'rgba(10,95,125,.34)'; R(x, y, w, h); }
    c.restore();
  }
  /* Sổ cá có 12 ô nước: cover crop + lớp tối tĩnh vào cache từng ô,
     tia sáng và bọt vẫn chuyển động mỗi khung. */
  if (img) layerAt('inset|' + locId + '|' + x + '|' + y + '|' + w + '|' + h + '|' + (dark ? 1 : 0),
    x, y, w + 4, h + 4, base);
  else base();
  c.save(); A.rr(c, x, y, w, h, 18); c.clip();
  c.globalAlpha = 0.16; c.fillStyle = '#fff';
  for (var i = 0; i < 5; i++) {
    var rx = x + 14 + i * w / 4.4 + Math.sin(T * 0.6 + i) * 8;
    for (var st = 0; st < 8; st++) R(A.snap(rx + st * 4), A.snap(y + st * h / 8), 18, Math.ceil(h / 8));
  }
  c.globalAlpha = 1;
  for (i = 0; i < 9; i++) {
    A.bubble(c, x + 16 + A.hash(i * 13) * (w - 32), y + h - ((T * 26 + A.hash(i * 7) * h) % h), 3 + A.hash(i) * 5);
  }
  c.restore();
  A.pxFrame(c, x + 1, y + 1, w - 2, h - 2, 18, 'rgba(74,52,28,.75)', 3);
  A.pxFrame(c, x + 5, y + 5, w - 10, h - 10, 15, 'rgba(220,245,250,.8)', 1.8);
}

function fishCard(f, x, y, w, h, extra) {
  var sp = L.SPECIES_BY_ID[f.sp];
  panel(x, y, w, h, 24);
  waterInset(x + 14, y + 14, 200, h - 28, L.LOCATIONS[sp.loc].id);
  c.save(); A.rr(c, x + 14, y + 14, 200, h - 28, 18); c.clip();
  A.drawAnchored(c, 'tank-rong', x + 36, y + h - 12, 86, 0.5, 1.0, { alpha: 0.9 });
  A.drawFish(c, sp, f.variant, x + 116, y + h / 2 + Math.sin(T * 2 + sp.index) * 5,
    Math.min(182, 96 + f.size * 0.7), 1, T, { phase: sp.index, maxH: h - 44 });
  c.restore();
  var compact = h < 176, titleY = compact ? 26 : 34, pillY = compact ? 58 : 73,
      metaY = compact ? 92 : 104;
  fitTxt((f.name ? f.name + ' · ' : '') + sp.name, x + 232, y + titleY, 29, INK, 'left', w - 252, 900);
  rarityPill(sp, f.variant, x + 232, y + pillY);
  /* Cá 263,5 cm / 304,92 kg dài hơn cột cố định cũ, icon cân đè chữ
     cm — xếp nối tiếp theo bề rộng thật. */
  var mx = x + 232;
  A.icon(c, 'ruler', mx + 16, y + metaY, 36);
  mx += 40 + txt(f.size + ' cm', mx + 40, y + metaY, 22, MUTED, 'left', 800).width + 18;
  A.icon(c, 'scale', mx + 16, y + metaY - 2, 36);
  mx += 40 + txt(f.kg + ' kg', mx + 40, y + metaY, 22, MUTED, 'left', 800).width + 18;
  if (extra) { A.icon(c, 'sprout', mx + 16, y + metaY - 2, 36);
    txt(extra, mx + 40, y + metaY, 22, TEAL_D, 'left', 900); }
  return sp;
}
function drawBasket() {
  screenBg();
  heading('Giỏ Cá', 'Cá quý có biển GIỮ', 'nav-basket');
  var marketBtn = btn(462, HUD_H + 24, 226, 60, 'Chợ Sớm', function () {
    SND.play('paper'); modal = { type:'market' };
  }, { color:'#e09a12', size:25, sub:'+20% hôm nay',
       icon:'v8/icons/morning-market', iconSize:58 });
  marketBtn.label = 'Chợ Sớm hôm nay';
  var cap = L.basketCap(S.upgrades.basket);
  if (!S.basket.length) {
    panel(20, HUD_H + 104, W - 40, 84, 22);
    txt('0/' + cap + ' con', 46, HUD_H + 136, 28, INK, 'left', 900);
    bar(46, HUD_H + 158, 250, 16, 0, TEAL);
    txt('Giỏ sẵn sàng cho mẻ cá mới', W - 46, HUD_H + 146, 22, MUTED, 'right', 800);
    panel(60, 430, W - 120, 300, 30);
    A.drawAnchored(c, 'prop-basket', W / 2 - 60, 566, 128, 0.5, 1.0); A.drawCat(c, W / 2 + 92, 566, 0.95, T, false);
    txt('Giỏ đang trống', W / 2, 606, 34, INK, 'center', 900);
    txt('Ra bờ nước câu vài con nào!', W / 2, 644, 24, MUTED, 'center', 700);
    btn(200, 672, 320, 72, 'Ra câu ngay', function () { goScreen('fish'); SND.play('page'); },
      { size: 28, icon:'icons/nav-fish', iconSize:64 });
    return;
  }
  var now = Date.now();
  var common = commonBasketEntries(now);
  panel(20, HUD_H + 104, W - 40, 146, 22);
  fitTxt(S.basket.length + '/' + cap + ' con', 42, HUD_H + 134, 27, INK, 'left', 126, 900);
  bar(42, HUD_H + 154, 124, 14, S.basket.length / cap, S.basket.length >= cap ? '#e83a3a' : TEAL);
  var commonBtn = btn(176, HUD_H + 116, 292, 58,
    common.length ? 'Bán thường · ' + common.length + ' con' : 'Chưa có cá thường',
    function () {
      if (!common.length) {
        SND.play('denied');
        toast('Cả giỏ là cá quý — giao đơn làng, bán từng con hoặc bán hết giỏ nhé');
        return;
      }
      SND.play('paper'); modal = { type:'sellBasket', mode:'common' };
    }, { color: common.length ? '#e09a12' : '#8d7a63', size: 23,
         icon:'icons/coin-pouch', iconSize:50 });
  if (common.length) commonBtn.label = 'Bán cá thường · ' + common.length + ' con';
  btn(476, HUD_H + 116, 208, 58, 'Bán hết giỏ', function () {
    SND.play('paper'); modal = { type:'sellBasket', mode:'all' };
  }, { color:'#ffffff', textColor:'#8a5f08', size: 22, stroke:'rgba(168,114,10,.55)' });
  txt('Xếp', 42, HUD_H + 212, 21, MUTED, 'left', 900);
  [['moi','Mới nhất','clock'],['gia','Giá cao','coin'],['hiem','Hiếm nhất','crown']]
    .forEach(function (it, i) {
      var on = ui.basketSort === it[0];
      btn(92 + i * 198, HUD_H + 186, 190, 52, it[1], function () {
        ui.basketSort = it[0]; ui.basketPage = 0; SND.play('tap');
      }, { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#5a6b63', size:22,
           icon:'icons/' + it[2], iconSize:40 });
    });
  var pg = pageSlice(basketEntries(ui.basketSort, now), ui.basketPage, 4); ui.basketPage = pg.page;
  pg.items.forEach(function (e, i) {
    var f = e.f, idx = e.idx, y = HUD_H + 262 + i * 172;
    fishCard(f, 20, y, W - 40, 164);
    if (e.keep) {
      A.pxRect(c, 28, y + 18, 218, 34, '#123f4c');
      A.pxFrame(c, 28, y + 18, 218, 34, 8, '#e8c47a', 2);
      A.icon(c, e.keep.code === 'ky-luc' ? 'crown' : e.keep.code === 'moi' ? 'star-exp' : 'check',
        46, y + 35, 30);
      fitTxt('GIỮ · ' + (e.keep.code === 'hiem' ? 'CÁ QUÝ' : e.keep.label),
        66, y + 36, 18, '#ffe79a', 'left', 176, 700);
    }
    if (V8().orders.some(function (o) { return L.matchesOrder(o, f); })) {
      A.pxRect(c, 590, y + 14, 96, 36, '#0a6e61');
      A.pxFrame(c, 590, y + 14, 96, 36, 8, '#e8c47a', 2);
      A.drawImg(c, 'v8/icons/order-scroll', 612, y + 32, 36, 36);
      txt('ĐƠN', 652, y + 33, 19, '#ffffff', 'center', 900);
    }
    var priceY = y + 131;
    A.icon(c, 'coin', 268, priceY, 38);
    fitTxt(marketCoinText(e.price), 290, priceY, 22, '#8a5f08', 'left', 106, 900);
    /* Nhãn chợ là biển trên tranh, không chen vào hàng giá/nút nữa. */
    if (marketTagText(e.market)) drawMarketTag(e.market, 42, y + 132);
    btn(400, y + 104, 92, 54, 'Bán', function () {
      var j = S.basket.indexOf(f); if (j < 0) return;
      var p = L.sellBasketAt(S, j, Date.now());
      SND.play('coins'); toast('+' + fmt(p) + ' xu'); save();
    }, { color: '#e09a12', size: 24 });
    btn(502, y + 104, 92, 54, 'Vào bể', function () {
      if (L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể'); }
      else toast('Bể đầy rồi (' + L.tankCap(S.tank.level) + ' con) — nâng cấp bể nhé');
      save();
    }, { size: 23 });
    btn(604, y + 104, 92, 54, 'Thả', function () {
      var lv = S.level; L.releaseAt(S, idx); checkLevel(lv);
      SND.play('splash'); toast('Thả cá về nước, +3 EXP'); save();
    }, { color: '#ffffff', textColor: MUTED, size: 24, stroke: 'rgba(20,80,100,.18)' });
  });
  pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.basketPage = p; });
}

/* ---------------- Bể cá ---------------- */
function statBar(x, y, w, icon, label, v, col) {
  A.icon(c, icon, x + 16, y + 18, 36);
  txt(label, x + 42, y + 4, 20, MUTED, 'left', 800);
  txt(Math.round(v) + '', x + w, y + 4, 20, INK, 'right', 900);
  bar(x + 42, y + 18, w - 42, 15, v / 100, v < 30 ? '#e83a3a' : col);
}
var lastTankPositions = [];
function drawExhibition() {
  var info = L.exhibitionInfo(S, Date.now()), y = HUD_H + 188;
  panel(20, y, W - 40, 216, 26, '#fff6df');
  A.drawImg(c, 'v8/icons/exhibition', 116, y + 96, 168, 168, { shadow:true });
  txt('TRIỂN LÃM BỂ TUẦN NÀY', 220, y + 34, 19, '#8a5a12', 'left', 900);
  txt(fmt(info.score) + ' điểm', 220, y + 82, 46, INK, 'left', 900);
  fitTxt(info.tierInfo ? info.tierInfo.name : 'Chưa vào bậc nào — nuôi thêm cá nhé',
    220, y + 128, 26, TEAL_D, 'left', 460, 900);
  fitTxt(info.next ? 'Còn ' + fmt(info.next.score - info.score) + ' điểm tới ' + info.next.name +
        ' (' + fmt(info.next.score) + ')'
      : 'Bậc cao nhất rồi — bể cả bờ nước nhớ tên',
    220, y + 166, 20, MUTED, 'left', 460, 700);
  bar(220, y + 186, 430, 17,
    info.next ? info.score / info.next.score : 1, '#f2b52e');
  var parts = [['Cá quý + cá to', info.parts.fish, 'fish'],
    ['Cá Vàng / Cầu Vồng', info.parts.variants, 'golden-fish'],
    ['Đời cá + tính cách', info.parts.traits, 'v8/icons/fish-gen'],
    ['Đa dạng loài + nơi', info.parts.diversity, 'nav-collection'],
    ['Trang trí + nền', info.parts.decor, 'palette'],
    ['Cá vui vẻ', info.parts.happy, 'heart']];
  var max = Math.max.apply(null, parts.map(function (x) { return x[1]; }).concat([1]));
  panel(20, y + 230, W - 40, 292, 24);
  txt('ĐIỂM TỪ ĐÂU RA', 44, y + 262, 18, '#8a5a12', 'left', 900);
  parts.forEach(function (it, i) {
    var ry = y + 300 + i * 40;
    A.drawImg(c, it[2].indexOf('/') >= 0 ? it[2] : 'icons/' + it[2], 66, ry, 44, 44);
    fitTxt(it[0], 98, ry, 21, INK, 'left', 250, 700);
    bar(360, ry - 9, 230, 16, it[1] / max, '#3fa9f5');
    txt(fmt(it[1]), 684, ry, 23, INK, 'right', 900);
  });
  var ty = y + 536;
  L.EXHIBITION_TIERS.forEach(function (t, i) {
    var x = 20 + i * 116, got = info.score >= t.score;
    panel(x, ty, 108, 118, 18, got ? '#fff6df' : 'rgba(226,238,242,.92)');
    c.save(); if (!got) c.globalAlpha = 0.5;
    A.drawImg(c, 'v8/frames/record-medal', x + 54, ty + 36, 58, 70);
    c.restore();
    txt(fmt(t.score), x + 54, ty + 78, 20, got ? '#8a5f08' : MUTED, 'center', 900);
    fitTxt(['Xinh','Đẹp','Ấn Tượng','H.Thoại','Ánh Trăng','Nhớ Tên'][i], x + 54, ty + 104, 18, MUTED, 'center', 106, 700);
  });
  var by = ty + 136;
  if (info.canClaim && info.reward) {
    var b = btn(90, by, 540, 82, 'Nhận thưởng triển lãm', function () {
      var r = L.claimExhibition(S, Date.now());
      if (r.ok) { dropRecordCache();
        SND.play('exhibition', { tier: Math.min(3, r.tier) });
        burst(W / 2, by, 'spark', 30);
        toast(r.tierInfo.name + ' · ' + rewardText(r.coins, r.shells, r.exp));
        if (r.levelUps) levelUpToast(); save(true);
      } else toast(r.why);
    }, { color:'#f2b52e', textColor:'#6b4a05', size:27, icon:'v8/icons/exhibition', iconSize:66,
         sub: rewardText(info.reward.coins, info.reward.shells, info.reward.exp) +
           (info.claimedTier ? ' (phần chênh bậc mới)' : '') });
    b.label = 'Nhận triển lãm';
  } else {
    panel(90, by, 540, 82, 22);
    fitTxt(info.tier ? 'Nhận rồi — lên bậc nhận phần chênh'
                     : 'Đạt 50 điểm là có thưởng tuần đầu tiên',
      W / 2, by + 42, 21, MUTED, 'center', 510, 800);
  }
  fitTxt('Cá quý, biến thể, đời cá, đa dạng hơn số lượng',
    W / 2, by + 112, 19, '#40544e', 'center', 680, 700);
}
function drawTankScreen() {
  screenBg();
  heading('Bể Cá Của Bạn', 'Chạm cá đang bơi để xem gần · bể tự sinh xu', 'nav-tank');
  tabs([['be','Bể cá','nav-tank'],['ca','Cá nuôi (' + S.tank.fish.length + ')','fish'],['trienlam','Triển lãm','v8/icons/exhibition'],['trangtri','Trang trí','palette']],
    ui.tankTab, HUD_H + 104, function (t) { ui.tankTab = t; SND.play('tap'); });
  if (ui.tankTab === 'ca') return drawTankFish();
  if (ui.tankTab === 'trienlam') return drawExhibition();
  if (ui.tankTab === 'trangtri') return drawTankDecor();
  var bg = L.TANK_BGS.filter(function (b) { return b.id === S.tank.bg; })[0];
  lastTankPositions = A.drawTank(c, { x:22, y:HUD_H + 188, w:W - 44, h:452, bg:bg,
    decor:L.displayedDecor ? L.displayedDecor(S) : S.tank.decor, t:T, clean:S.tank.clean, foodFx:foodFx,
    fish:S.tank.fish.map(function (f) {
      return { sp:L.SPECIES_BY_ID[f.sp], variant:f.variant, sizeCm:f.size, name:f.name, growth:f.growth };
    }) }) || [];
  /* Vùng chạm đi theo đúng vị trí art.js vừa vẽ; con vẽ sau nằm trên
     cùng nên cũng thắng chạm khi hai con bơi chồng nhau. */
  lastTankPositions.forEach(function (pos, i) {
    var f = S.tank.fish[i]; if (!f) return;
    var bw2 = Math.max(104, pos.size * 0.94), bh2 = Math.max(80, pos.size * 0.56);
    buttons.push({ x:pos.x - bw2 / 2, y:pos.y - bh2 / 2, w:bw2, h:bh2,
      label:'Xem cá bể ' + (i + 1) + ': ' + (f.name || L.SPECIES_BY_ID[f.sp].name), o:{},
      cb:(function (fish) { return function () {
        SND.play('plip'); modal = { type:'tankFish', fish:fish };
      }; })(f) });
  });
  if (!S.tank.fish.length) {
    c.fillStyle = 'rgba(8,42,58,.72)'; A.rr(c, 110, HUD_H + 372, 500, 86, 24); c.fill();
    txt('Bể chưa có cá', W / 2, HUD_H + 402, 30, '#fff', 'center', 900);
    txt('Câu cá rồi bấm "Vào bể" trong Giỏ nhé', W / 2, HUD_H + 436, 22, 'rgba(255,255,255,.85)', 'center', 700);
    btn(230, HUD_H + 478, 260, 66, S.basket.length ? 'Mở giỏ cá' : 'Đi câu cá', function () {
      goScreen(S.basket.length ? 'basket' : 'fish'); SND.play('page');
    }, { size: 26, icon: S.basket.length ? 'icons/nav-basket' : 'icons/nav-fish', iconSize:58 });
  }
  /* Sau vùng chạm cá nên nút ảnh thắng chạm ở đúng góc bể của nó */
  photoEntryBtn(600, HUD_H + 198, 90, 'tank', 'Chế độ ảnh bể cá');
  var y = HUD_H + 664;
  panel(20, y, W - 40, 108, 22);
  statBar(40, y + 16, 196, 'food-bowl', 'No bụng', S.tank.food, '#f2a541');
  statBar(262, y + 16, 196, 'water-drop', 'Sạch', S.tank.clean, '#3fa9f5');
  statBar(484, y + 16, 196, 'heart', 'Vui vẻ', L.tankHappy(S), '#ff7fa5');
  txt(S.tank.fish.length + '/' + L.tankCap(S.tank.level) + ' con · bể cấp ' + (S.tank.level + 1) +
      ' · thu nhập ~' + fmt(L.tankIncomePerHour(S)) + ' xu/giờ',
    W / 2, y + 82, 22, MUTED, 'center', 800);
  var by = y + 122, bw = (W - 40 - 14) / 2;
  btn(20, by, bw, 78, 'Cho ăn', function () {
    if (!S.tank.fish.length) { toast('Bể chưa có cá để cho ăn'); return; }
    if (L.feedTank(S)) { foodFx = 1; SND.play('feed'); toast('Cá ăn ngon lành'); }
    else toast(S.coins < 20 ? 'Không đủ 20 xu' : 'Cá đang no rồi');
    save();
  }, { sub: '20 xu · lớn nhanh hơn', size: 28, icon:'items/fish-food', iconSize:66 });
  btn(34 + bw, by, bw, 78, 'Vệ sinh bể', function () {
    if (L.cleanTank(S)) { SND.play('splash'); burst(W / 2, HUD_H + 400, 'drop', 24); toast('Bể trong veo rồi'); }
    else toast('Bể đang sạch mà');
    save();
  }, { color: '#1d86c9', sub: 'Miễn phí · cá vui hơn', size: 28, icon:'icons/water-drop', iconSize:62 });
  var pending = Math.floor(S.tank.pending);
  btn(20, by + 92, bw, 78, 'Thu ' + fmt(pending) + ' xu', function () {
    var n = L.collectTank(S);
    if (n) { SND.play('coins'); burst(180, by + 120, 'spark', 18); toast('Bể cá tặng bạn ' + fmt(n) + ' xu'); }
    else toast('Chưa có xu — nuôi thêm cá và chờ một lúc nhé');
    save();
  }, { color: '#e09a12', sub: 'Xu bể sinh theo giờ', size: 28, disabled: pending <= 0, reason:'Chưa có xu — nuôi thêm cá và chờ một lúc nhé', icon:'icons/coin-pouch', iconSize:66 });
  var cd = S.tank.breedReady - Date.now();
  btn(34 + bw, by + 92, bw, 78, 'Nhân giống', function () {
    SND.play('paper'); modal = { type:'breed', at:T };
  }, { color: '#b06df0', size: 28, icon:'v8/icons/fish-gen', iconSize:64,
       sub: cd > 0 ? 'Nghỉ thêm ' + Math.ceil(cd / 60000) + ' phút'
         : L.breedPreview(S) ? 'Xem cặp bố mẹ + đời cá con' : 'Cần 2 cá cùng loài' });
  /* Đợt 16: hàng dưới chia cho Kế hoạch bể (việc tiếp theo hiện ngay
     dưới nút) và nâng bể; tranh bể 676x452 và bốn nút chăm bể giữ
     nguyên cỡ. Bể lớn nhất thì kế hoạch lấy trọn hàng. */
  var plan16 = L.tankPlan(S, Date.now());
  var planBtn = btn(20, by + 184, S.tank.level < L.TANK_PRICES.length ? 252 : W - 40, 62,
    'Kế hoạch bể', function () {
      SND.play('paper'); modal = { type:'tankPlan', at:T };
    }, { color:'#123f4c', size:24, sub:plan16.next.short,
         icon:'icons/calendar', iconSize:52 });
  planBtn.label = 'Kế hoạch bể';
  if (S.tank.level < L.TANK_PRICES.length)
    btn(286, by + 184, 414, 62,
      'Nâng bể ' + L.tankCap(S.tank.level) + ' → ' + L.tankCap(S.tank.level + 1) +
      ' · ' + fmt(L.TANK_PRICES[S.tank.level]) + ' xu', function () {
        if (L.upgradeTank(S)) { SND.play('claim'); toast('Bể rộng hơn rồi'); }
        else notEnough(L.TANK_PRICES[S.tank.level]);
        save();
      }, { color: '#ffffff', textColor: TEAL_D, size: 24, icon:'items/tank-upgrade', iconSize:54 });
}
function drawTankFish() {
  if (!S.tank.fish.length) {
    panel(60, 440, W - 120, 340, 30);
    A.item(c, 'tank-upgrade', W / 2, 540, 150, 150, { shadow: true });
    txt('Chưa nuôi con nào', W / 2, 622, 32, INK, 'center', 900);
    txt('Cá trong bể lớn dần và tăng giá trị mỗi ngày', W / 2, 656, 22, MUTED, 'center', 700);
    btn(210, 686, 300, 68, S.basket.length ? 'Mở giỏ cá' : 'Đi câu cá', function () {
      goScreen(S.basket.length ? 'basket' : 'fish'); SND.play('page');
    }, { size: 27, icon: S.basket.length ? 'icons/nav-basket' : 'icons/nav-fish', iconSize:60 });
    return;
  }
  var now = Date.now();
  var pg = pageSlice(S.tank.fish, ui.tankFishPage, 3); ui.tankFishPage = pg.page;
  pg.items.forEach(function (f, i) {
    var idx = pg.start + i, y = HUD_H + 192 + i * 248;
    fishCard(f, 20, y, W - 40, 232, '+' + Math.round((f.growth || 0) * 100) + '%');
    if (f.trait || f.gen) {
      if (f.trait) A.drawImg(c, 'v8/traits/' + f.trait, 272, y + 140, 48, 48, { shadow:true });
      fitTxt((f.trait ? L.FISH_TRAITS[f.trait].name : 'Cá con') + (f.gen ? ' · đời ' + f.gen : ''),
        304, y + 140, 21, '#7a4a9e', 'left', 380, 800);
    }
    var info = L.marketPriceInfo(S, f, now), priceY = y + 192;
    A.icon(c, 'coin', 268, priceY, 38);
    fitTxt(marketCoinText(info ? info.price : L.baseSellPrice(S, f)),
      290, priceY, 22, '#8a5f08', 'left', 142, 900);
    if (marketTagText(info)) drawMarketTag(info, 42, y + 198);
    btn(440, y + 162, 126, 58, 'Đặt tên', function () {
      var n = L.renameFish(S, idx, Math.random); SND.play('tap');
      toast('Từ nay bé tên là "' + n + '"'); save();
    }, { size: 23, icon:'icons/pencil', iconSize:42 });
    btn(574, y + 162, 122, 58, 'Bán cá', function () {
      var j = S.tank.fish.indexOf(f); if (j < 0) return;
      var p = L.sellTankAt(S, j, Date.now());
      SND.play('coins'); toast('+' + fmt(p) + ' xu'); save();
    }, { color: '#e09a12', size: 23 });
  });
  pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.tankFishPage = p; });
}
function drawTankDecor() {
  /* 14 decor (8 thẻ/trang) rồi 8 nền (5 thẻ/trang): năm nền màu cũ
     một trang, ba tranh đợt 11 trang kế, không thẻ nào tràn qua pager. */
  var decorPages = Math.max(1, Math.ceil(L.TANK_DECOR.length / 8));
  var bgPages = Math.max(1, Math.ceil(L.TANK_BGS.length / 5));
  var pages = decorPages + bgPages;
  ui.decorPage = L.clamp(ui.decorPage, 0, pages - 1);
  if (ui.decorPage < decorPages) {
    var info = L.decorInfo ? L.decorInfo(S) : null;
    fitTxt(info && ui.decorPage
        ? 'Món lớn đang bày ' + info.largeShown + '/' + info.largeMax +
          (info.themeName ? ' · đủ bộ ' + info.themeName + ' +' + info.themeBonus + ' điểm' : ' · đủ 3 món một bộ được cộng điểm')
        : 'Trang trí trong bể — càng nhiều cá càng vui',
      W / 2, HUD_H + 206, 21, MUTED, 'center', 680, 800);
    var shown = L.displayedDecor ? L.displayedDecor(S) : S.tank.decor;
    L.TANK_DECOR.slice(ui.decorPage * 8, ui.decorPage * 8 + 8).forEach(function (d, i) {
      var x = 20 + (i % 2) * 352, y = HUD_H + 236 + Math.floor(i / 2) * 186;
      var owned = S.tank.decor.indexOf(d.id) >= 0;
      var locked = S.level < (d.level || 1), on = shown.indexOf(d.id) >= 0;
      panel(x, y, 338, 172, 24, owned ? '#e2f6ef' : '#ffffff');
      waterInset(x + 74, y + 10, 190, 74, 'ao');
      c.save(); if (locked) c.globalAlpha = 0.55;
      A.drawImg(c, d.art || 'items/decor-' + d.id, x + 169, y + 47, 92, 80, { shadow: true });
      c.restore();
      if (locked) A.icon(c, 'lock', x + 306, y + 30, 44, { shadow:true });
      fitTxt(d.name, x + 169, y + 99, 25, INK, 'center', 310, 900);
      btn(x + 54, y + 112, 230, 54,
        owned ? (on ? 'Đang bày' : 'Đang cất kho')
              : locked ? 'Cấp ' + d.level : fmt(d.price) + ' xu', function () {
        if (owned && L.toggleDecor) {
          var r = L.toggleDecor(S, d.id);
          if (r.ok) { SND.play('tap'); toast(r.shown ? 'Đã bày ' + d.name + ' trong bể' : 'Đã cất ' + d.name + ' vào kho'); }
          else { SND.play('denied'); toast(r.why); }
        } else if (locked) { SND.play('denied'); toast(d.name + ' mở ở cấp ' + d.level); }
        else if (L.buyDecor(S, d.id)) { SND.play('coins'); toast('Đã đặt ' + d.name + ' vào bể'); }
        else notEnough(d.price);
        save();
      }, { color: owned ? '#bfe6da' : locked || S.coins < d.price ? '#8d7a63' : '#e09a12',
           textColor: owned ? TEAL_D : '#fff', size: 22,
           icon: owned ? 'icons/check' : locked ? 'icons/lock' : 'icons/coin', iconSize:42 });
    });
  } else {
    var bgPage = ui.decorPage - decorPages;
    A.icon(c, 'palette', W / 2 - 118, HUD_H + 206, 44);
    txt('Nền bể cá · ' + (bgPage + 1) + '/' + bgPages,
      W / 2 + 18, HUD_H + 206, 23, '#40544e', 'center', 900);
    L.TANK_BGS.slice(bgPage * 5, bgPage * 5 + 5).forEach(function (b, i) {
      var y = HUD_H + 236 + i * 148, owned = S.tank.bgs.indexOf(b.id) >= 0, on = S.tank.bg === b.id;
      panel(20, y, W - 40, 134, 24, on ? '#e2f6ef' : '#ffffff');
      c.save(); A.rr(c, 36, y + 16, 230, 102, 18); c.clip();
      var bgImg = b.art ? A.v6img(b.art) : null;
      if (bgImg) {
        /* Focal thấp theo QA art: cắt giữa mất cát, Hồ Trăng chỉ còn
           mảng tím. Đây là chính tranh sẽ vào bể, không dựng cảnh giả. */
        A.drawCover(c, bgImg, 36, y + 16, 230, 102, 0.78);
      } else {
        A.bands(c, 36, y + 16, 230, 102, [b.top, b.bot]);
        c.fillStyle = b.sand;
        for (var sd = 0; sd < 15; sd++) { var sh2 = 10 + Math.round(Math.sin(sd / 14 * Math.PI) * 10 / 2) * 2;
          R(36 + sd * 16, y + 118 - sh2, 16, sh2); }
        if (!b.art) {
          A.drawAnchored(c, 'tank-rong', 78, y + 120, 82, 0.5, 1.0);
          A.drawAnchored(c, 'tank-sanh', 226, y + 120, 58, 0.5, 1.0);
        }
      }
      c.restore();
      A.pxFrame(c, 36, y + 16, 230, 102, 18, 'rgba(74,52,28,.75)', 3);
      fitTxt(b.name, 292, y + 42, 29, INK, 'left', 218, 900);
      fitTxt(b.desc || 'Đổi màu nước cả bể', 292, y + 76, 19, MUTED, 'left', 218, 700);
      fitTxt(owned ? (on ? 'Đang dùng trong bể' : 'Đã sở hữu')
                   : b.art ? 'Tranh nền vẽ riêng' : 'Nền màu nước',
        292, y + 104, 18, on ? TEAL_D : MUTED, 'left', 218, 700);
      var bgBtn = btn(520, y + 36, 164, 62, on ? 'Đang dùng' : owned ? 'Dùng nền' : fmt(b.price) + ' xu', function () {
        if (L.buyOrSetBg(S, b.id)) { SND.play('coins'); toast('Nền bể: ' + b.name); }
        else notEnough(b.price);
        save();
      }, { color: on ? '#bfe6da' : owned ? TEAL : S.coins < b.price ? '#8d7a63' : '#e09a12', textColor: on ? TEAL_D : '#fff', size: 22, icon: on ? 'icons/check' : owned ? 'icons/palette' : 'icons/coin', iconSize:42 });
      bgBtn.label = (on ? 'Đang dùng nền ' : owned ? 'Dùng nền ' : 'Mua nền ') + b.name;
    });
  }
  pager(ui.decorPage, pages, NAV_Y - 76, function (p) { ui.decorPage = p; });
}

/* ---------------- Cửa hàng ---------------- */

function shopCard(y, h, title, desc, stats, buttonLabel, cb, o) {
  o = o || {};
  panel(20, y, W - 40, h, 24, o.highlight ? '#bfe8d8' : '#ffffff');
  var imgW = o.imgW || 130;
  if (o.img) {
    A.texture(c, 'wood-light', 36, y + 14, imgW, h - 28, 20, 'rgba(255,246,225,.42)');
    A.pxFrame(c, 37, y + 15, imgW - 2, h - 30, 19, 'rgba(74,52,28,.8)', 3);
    c.save(); A.rr(c, 36, y + 14, imgW, h - 28, 20); c.clip();
    A.drawImg(c, o.img, 36 + imgW / 2, y + h / 2, o.imgDraw || imgW + 16, o.imgDraw || h - 6, { shadow: true });
    c.restore();
    if (o.highlight) A.icon(c, 'check', 36 + imgW - 8, y + 24, 46, { shadow: true });
  }
  var tx = o.img ? 54 + imgW : 44;
  fitTxt(title, tx, y + 30, 28, INK, 'left', 502 - tx, 900);
  /* Mô tả + tác dụng xếp theo số dòng thật (Bếp Trà Ấm 2+3 dòng từng
     đè nhau khi tác dụng neo đáy thẻ) */
  var dLines = wrapLines(desc, 500 - tx, 20, 600);
  var stLines = stats ? wrapLines(stats, 500 - tx, 20, 900) : [];
  var tight = dLines.length + stLines.length > 4;
  var lh2 = tight ? 24 : 28, cy2 = y + (tight ? 60 : 66);
  dLines.forEach(function (ln, li) { txt(ln, tx, cy2 + li * lh2, 20, MUTED, 'left', 600); });
  stLines.forEach(function (ln, li) {
    txt(ln, tx, cy2 + dLines.length * lh2 + 6 + li * lh2, 20, TEAL_D, 'left', 900);
  });
  /* v8: thiếu xu thấy ngay trên nút (màu trầm + thiếu bao nhiêu),
     vẫn chạm được để nghe lý do — không nút chết im lặng */
  var cant = o.price && S.coins < o.price && !o.disabled;
  btn(512, y + h / 2 - 42 + (o.btnDy || 0), 180, 84, buttonLabel, cant ? function () {
      SND.play('denied');
      toast('Còn thiếu ' + fmt(o.price - S.coins) + ' xu — bán cá trong giỏ hoặc làm nhiệm vụ nhé');
    } : cb,
    { color: cant ? '#8d7a63' : o.btnColor || '#e09a12', textColor: o.btnText, size: 23,
      disabled: o.disabled, reason: o.reason, sub: cant ? 'thiếu ' + fmt(o.price - S.coins) : o.sub,
      icon: o.btnIcon, iconSize: 42 });
}
function drawWorkshop(y0) {
  var v = V8();
  panel(20, y0 - 6, W - 40, 82, 22, '#fff6df');
  A.drawImg(c, 'v8/icons/workshop', 74, y0 + 35, 92, 92, { shadow:true });
  txt('Xưởng vỏ sò', 132, y0 + 22, 29, INK, 'left', 900);
  fitTxt('Vỏ sò từ đơn, bộ sưu tầm và tuần lễ',
    132, y0 + 56, 19, MUTED, 'left', 390, 700);
  A.drawImg(c, 'v8/icons/shell', 528, y0 + 35, 60, 60);
  fitTxt(fmtShort(v.shells), 686, y0 + 36, 34, '#8a5f08', 'right', 118, 900);
  var pg = pageSlice(L.CRAFTS, ui.shopPage, 4); ui.shopPage = pg.page;
  pg.items.forEach(function (it, i) {
    var y = y0 + 88 + i * 176, have = v.items[it.id] || 0;
    var charges = it.buff ? v.buffs[it.buff] : 0;
    panel(20, y, W - 40, 166, 24, charges ? '#dff6e8' : '#ffffff');
    A.texture(c, 'wood-light', 36, y + 16, 138, 134, 20, 'rgba(255,246,225,.42)');
    A.pxFrame(c, 37, y + 17, 136, 132, 19, 'rgba(74,52,28,.8)', 3);
    A.drawImg(c, 'v8/items/' + it.id, 105, y + 83, 128, 128, { shadow:true });
    if (have) {
      A.circ(c, 162, y + 28, 21, '#0e8f7d');
      txt('x' + have, 162, y + 29, 19, '#ffffff', 'center', 900);
    }
    fitTxt(it.name, 192, y + 32, 28, INK, 'left', 318, 900);
    wrap(it.desc, 192, y + 72, 318, 21, MUTED, 'left', 28, 700);
    fitTxt(charges ? 'Đang chạy: còn ' + charges + ' lượt'
        : have ? 'Đang có ' + have + ' món trong túi' : 'Chưa có món nào',
      192, y + 142, 20, charges ? '#0a6e61' : TEAL_D, 'left', 318, 800);
    var craft = btn(528, y + 16, 172, 66, 'Chế · ' + it.shells + ' sò', function () {
      var r = L.craftItem(S, it.id);
      if (r.ok) { SND.play('craft'); burst(610, y + 50, 'spark', 16);
        toast('Chế xong ' + it.name + ' (có ' + r.have + ')'); }
      else { SND.play('denied'); toast('Chưa đủ vỏ sò — giao đơn làng để kiếm thêm'); }
      save(true);
    }, { color: v.shells >= it.shells ? '#e09a12' : '#8d7a63', size:22,
         icon:'v8/icons/shell', iconSize:48 });
    craft.label = 'Chế ' + it.name;
    var use = btn(528, y + 92, 172, 58, 'Dùng ngay', function () {
      var r = L.useItem(S, it.id, Date.now(), Math.random);
      if (!r.ok) { SND.play('denied'); toast(r.why); return; }
      SND.play(it.buff ? 'buff' : it.id === 'banhmeo' ? 'purr' : it.id === 'moiluoi' ? 'netCollect' : 'feed',
        { n:r.fish || 1 });
      toast(it.buff ? it.name + ' đang chạy: ' + r.charges + ' lượt'
        : it.id === 'moiluoi' ? 'Lưới có thêm ' + r.fish + ' cá'
        : it.id === 'banhmeo' ? 'Mochi vui lắm · thân ' + r.bond + '/100'
        : 'Bể cá no và sạch hơn rồi');
      if (it.id === 'thucan') foodFx = 1;
      save(true);
    }, { color: have ? TEAL : '#ffffff', textColor: have ? '#fff' : MUTED, size:23,
         disabled: !have, reason: 'Chế ' + it.name + ' trước đã' });
    use.label = 'Dùng ' + it.name;
  });
  pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
}
function drawShop() {
  screenBg();
  heading('Cửa Hàng Bờ Hồ', 'Chỉ xu trong game — không nạp tiền, không quảng cáo', 'nav-shop');
  tabs([['can','Cần','nav-fish'],['moi','Mồi','items/bait-giun'],['nang','Nâng cấp','arrow-up'],['goc','Góc chill','items/pond-sign'],['xuong','Xưởng','v8/icons/workshop']],
    ui.shopTab, HUD_H + 104, function (t) { ui.shopTab = t; ui.shopPage = 0; SND.play('tap'); });
  var y0 = HUD_H + 192;
  if (ui.shopTab === 'xuong') return drawWorkshop(y0);
  if (ui.shopTab === 'can') {
    var pg = pageSlice(L.RODS, ui.shopPage, 4); ui.shopPage = pg.page;
    pg.items.forEach(function (r, i) {
      var owned = S.rods.indexOf(r.id) >= 0, on = S.rod === r.id;
      shopCard(y0 + i * 196, 182, r.name, r.desc,
        'Lực x' + r.power.toFixed(2) + ' · xanh +' + r.safe + ' · hiếm +' + Math.round(r.rare * 100) + '%',
        on ? 'Đang dùng' : owned ? 'Dùng cần' : fmt(r.price), function () {
          if (owned) { S.rod = r.id; SND.play('tap'); toast('Đã cầm ' + r.name); }
          else if (L.buyRod(S, r.id)) { SND.play('claim'); toast('Sắm ' + r.name + ' rồi!'); }
          else toast('Chưa đủ xu — câu và bán cá thêm nhé');
          save();
        }, { img:'items/rod-' + r.id, imgW:198, imgDraw:184, highlight:on,
             btnColor: on ? '#bfe6da' : owned ? TEAL : '#e09a12', btnText: on ? TEAL_D : '#fff',
             btnIcon: on ? 'icons/check' : owned ? 'icons/nav-fish' : 'icons/coin',
             sub: owned ? null : 'xu', price: owned ? 0 : r.price });
    });
    pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
  } else if (ui.shopTab === 'moi') {
    var pg2 = pageSlice(L.BAITS, ui.shopPage, 4); ui.shopPage = pg2.page;
    pg2.items.forEach(function (b, i) {
      var n = b.pack ? (S.baits[b.id] || 0) : 0, on = S.bait === b.id;
      shopCard(y0 + i * 196, 182, b.name, b.desc,
        (b.pack ? 'Còn ' + n + ' · gói ' + b.pack + ' mồi' : 'Dùng mãi không hết') +
        (b.rare ? ' · hiếm +' + Math.round(b.rare * 100) + '%' : '') +
        (b.bite ? ' · cắn nhanh' : ''),
        b.pack ? fmt(b.price) : on ? 'Đang dùng' : 'Dùng mồi', function () {
          if (!b.pack) { S.bait = b.id; SND.play('tap'); }
          else if (L.buyBait(S, b.id)) { SND.play('coins'); toast('Mua ' + b.pack + ' ' + b.name); }
          else toast('Chưa đủ xu');
          save();
        }, { img:'items/bait-' + b.id, highlight:on, btnColor: b.pack ? '#e09a12' : on ? '#bfe6da' : TEAL,
             btnText: !b.pack && on ? TEAL_D : '#fff', btnIcon: b.pack ? 'icons/coin' : on ? 'icons/check' : null,
             sub: b.pack ? 'xu / gói' : null, price: b.pack ? b.price : 0,
             btnDy: b.pack && n > 0 && !on ? -22 : 0 });
      if (b.pack && n > 0 && !on)
        btn(512, y0 + i * 196 + 122, 180, 54, 'Dùng mồi này', function () {
          S.bait = b.id; SND.play('tap'); save();
        }, { color: TEAL, size: 21 });
    });
    pager(pg2.page, pg2.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
  } else if (ui.shopTab === 'nang') {
    Object.keys(L.UPGRADES).forEach(function (key, i) {
      var u = L.UPGRADES[key], lv = S.upgrades[key], maxed = lv >= u.max;
      shopCard(y0 + i * 160, 148, u.name + '  · cấp ' + lv + '/' + u.max,
        maxed ? 'Đã tối đa rồi, xịn nhất bờ hồ!' : u.desc(lv),
        lv ? 'Đã nâng ' + lv + '/' + u.max + ' cấp' : 'Chưa nâng cấp nào',
        maxed ? 'TỐI ĐA' : fmt(u.prices[lv]), function () {
          if (L.buyUpgrade(S, key)) { SND.play('claim'); toast(u.name + ' lên cấp ' + S.upgrades[key]); }
          else toast(maxed ? 'Đã tối đa' : 'Chưa đủ xu');
          save();
        }, { img:'items/upgrade-' + key, disabled:maxed, reason: u.name + ' đã tối đa rồi', btnIcon: maxed ? 'icons/crown' : 'icons/coin', sub: maxed ? null : 'xu', price: maxed ? 0 : u.prices[lv] });
    });
  } else {
    txt('Trang trí góc câu của bạn — hiện ngay trong cảnh câu', W / 2, y0 + 4, 22, '#40544e', 'center', 900);
    var pg3 = pageSlice(L.CORNER, ui.shopPage, 4); ui.shopPage = pg3.page;
    pg3.items.forEach(function (d, i) {
      var owned = S.corner.indexOf(d.id) >= 0, locked = S.level < d.level;
      shopCard(y0 + 30 + i * 188, 174, d.name,
        d.desc || 'Bày ra góc câu, Mochi sẽ thích lắm.',
        (d.effect ? d.effect + ' · ' : '') + 'cấp ' + d.level,
        owned ? 'Đã có' : locked ? 'Cấp ' + d.level : fmt(d.price), function () {
          if (L.buyCorner(S, d.id)) { SND.play('claim'); toast('Đã bày ' + d.name + ' ở góc câu!'); }
          else toast(locked ? 'Cần cấp ' + d.level : owned ? 'Đã có rồi' : 'Chưa đủ xu');
          save();
        }, { img:d.art || 'items/corner-' + d.id, highlight:owned, disabled:locked,
             reason: d.name + ' mở ở cấp ' + d.level + ' — câu thêm chút nữa nhé',
             btnColor: owned ? '#bfe6da' : '#e09a12', btnText: owned ? TEAL_D : '#fff',
             btnIcon: owned ? 'icons/check' : locked ? 'icons/lock' : 'icons/coin',
             sub: owned || locked ? null : 'xu', price: owned || locked ? 0 : d.price });
    });
    pager(pg3.page, pg3.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
  }
}

/* ---------------- Sổ sưu tầm ---------------- */
function setIcon(set) {
  if (set.loc !== undefined) return 'v8/badges/set-' + L.LOCATIONS[set.loc].id;
  return { dem:'icons/moon', suthi:'v8/icons/legendary-fish', huyenthoai:'v8/frames/record-medal',
    tron72:'v8/icons/set-album', vang6:'icons/golden-fish', vang18:'icons/golden-fish',
    cauvong3:'icons/rainbow-fish', khung12:'v8/frames/record-medal',
    khung36:'v8/frames/record-medal', than12:'v8/icons/cat-toy' }[set.id] || 'v8/icons/set-album';
}
function drawCollectionSets() {
  var sets = L.collectionSets(S);
  var done = sets.filter(function (x) { return x.claimed; }).length;
  fitTxt('16 bộ dài hạn · đã nhận ' + done + '/16 · Vàng/Cầu Vồng tính theo loài',
    W / 2, HUD_H + 178, 20, '#40544e', 'center', 680, 700);
  var pg = pageSlice(sets, ui.setPage, 4); ui.setPage = pg.page;
  pg.items.forEach(function (it, i) {
    var y = HUD_H + 200 + i * 196, set = it.set;
    panel(20, y, W - 40, 186, 24, it.claimed ? '#fff6df' : it.done ? '#dff6e8' : '#ffffff');
    if (it.done && !it.claimed) A.pxFrame(c, 22, y + 2, W - 44, 182, 22,
      Math.floor(T * 2.4) % 2 ? '#2ecc8f' : '#f2b52e', 6);
    c.save(); if (!it.done) c.globalAlpha = 0.625;
    A.drawImg(c, setIcon(set), 102, y + 84, 140, 140, { shadow:true });
    c.restore();
    if (it.claimed) A.icon(c, 'check', 154, y + 136, 50);
    fitTxt(set.name, 188, y + 32, 29, INK, 'left', 330, 900);
    wrap(set.desc, 188, y + 70, 330, 20, MUTED, 'left', 27, 700);
    bar(188, y + 118, 240, 17, it.target ? it.have / it.target : 0,
      it.done ? '#f2b52e' : '#3fa9f5');
    txt(it.have + '/' + it.target, 440, y + 127, 22, INK, 'left', 900);
    fitTxt(fmt(set.coins) + ' xu · ' + set.shells + ' vỏ sò · ' + set.exp + ' EXP', 188, y + 160, 19, '#8a5f08', 'left', 336, 700);
    /* loài còn thiếu: bóng cá thật, chạm để biết đi đâu */
    if (it.missing && it.missing.length) {
      it.missing.slice(0, 4).forEach(function (id, k) {
        var sp = L.SPECIES_BY_ID[id], x = 548 + (k % 2) * 76, yy = y + 38 + Math.floor(k / 2) * 52;
        A.pxRect(c, x - 36, yy - 24, 72, 48, '#2d7d94');
        A.pxFrame(c, x - 36, yy - 24, 72, 48, 8, 'rgba(74,52,28,.8)', 2);
        A.drawFish(c, sp, '', x, yy, 64, 1, T, { silhouette:'#0c1f2c', maxH:42, noShadow:true });
        buttons.push({ x:x - 36, y:yy - 24, w:72, h:48,
          label:'Loài thiếu ' + sp.id, o:{},
          cb:(function (s2) { return function () { modal = { type:'species', sp:s2 }; SND.play('paper'); }; })(sp) });
      });
      if (it.missing.length > 4)
        txt('+' + (it.missing.length - 4) + ' loài nữa', 586, y + 114, 18, MUTED, 'center', 700);
    }
    var b = btn(530, y + 126, 166, 54, it.claimed ? 'Đã nhận' : it.done ? 'Nhận bộ' : 'Chưa đủ',
      function () {
        var r = L.claimSet(S, set.id);
        if (r.ok) claimFeedback(r, 'setDone', set.name);
      }, { color: it.done && !it.claimed ? '#f2b52e' : '#ffffff',
           textColor: it.done && !it.claimed ? '#6b4a05' : MUTED, size:21,
           disabled: !it.done || it.claimed,
           reason: it.claimed ? 'Bộ này nhận rồi' : 'Còn thiếu: ' + set.desc });
    b.label = 'Nhận bộ ' + set.id;
  });
  pager(pg.page, pg.pages, NAV_Y - 70, function (p) { ui.setPage = p; });
}
function drawCollection() {
  screenBg();
  var seen = L.achValue(S, 'species');
  heading('Sổ Sưu Tầm', 'Đã gặp ' + seen + '/72 loài · ' + Math.round(seen / 72 * 100) + '% trọn bộ', 'nav-collection');
  tabs([['loai','Loài cá','nav-collection'],['bo','Bộ sưu tầm','v8/icons/set-album']],
    ui.colTab, HUD_H + 104, function (t) { ui.colTab = t; SND.play('paper'); });
  if (ui.colTab === 'bo') return drawCollectionSets();
  var loc = L.LOCATIONS[ui.colLoc];
  btn(20, HUD_H + 178, 78, 66, '‹', function () { ui.colLoc = (ui.colLoc + 5) % 6; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38, icon:'icons/arrow-right', iconSize:52, iconFlip:true, iconOnly:true });
  panel(108, HUD_H + 178, 504, 66, 20);
  var locSeen = L.SPECIES.filter(function (s) {
    return s.loc === ui.colLoc && S.collection[s.id] && S.collection[s.id].n; }).length;
  A.icon(c, 'location', 150, HUD_H + 211, 56);
  fitTxt(loc.name + '  ·  ' + locSeen + '/12' + (L.locUnlocked(S, ui.colLoc) ? '' : '  · cấp ' + loc.level),
    W / 2 + 18, HUD_H + 212, 28, INK, 'center', 420, 900);
  if (!L.locUnlocked(S, ui.colLoc)) A.icon(c, 'lock', 578, HUD_H + 211, 52);
  btn(622, HUD_H + 178, 78, 66, '›', function () { ui.colLoc = (ui.colLoc + 1) % 6; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38, icon:'icons/arrow-right', iconSize:52, iconOnly:true });
  /* Lọc tại nơi (đợt 15): số thật của chính nơi này, thứ tự ô giữ
     nguyên bảng loài (Thường trước, Huyền Thoại cuối). Hàng lọc lấy
     46px nên thẻ thấp hơn 10px, lưới 4 hàng vẫn trên thanh điều hướng. */
  var col = L.collectionList(S, ui.colLoc, ui.colFilter);
  ui.colFilter = col.filter;
  [['all', 'Tất cả ' + col.total], ['missing', 'Còn thiếu ' + col.missing],
   ['seen', 'Đã gặp ' + col.seen]].forEach(function (it, i) {
    var on = ui.colFilter === it[0];
    var fb = btn(20 + i * 232, HUD_H + 250, 218, 46, it[1], function () {
      ui.colFilter = it[0]; SND.play('paper');
    }, { color: on ? TEAL : '#ffffff', textColor: on ? '#fff' : '#5a6b63', size:22 });
    fb.label = 'Lọc sổ cá: ' + it[0];
  });
  if (!col.items.length) {
    panel(70, HUD_H + 380, W - 140, 210, 26, '#ffffff');
    A.drawImg(c, 'v8/icons/set-album', W / 2, HUD_H + 444, 92, 92, { shadow:true });
    fitTxt(ui.colFilter === 'missing' ? 'Trọn 12 loài ở ' + loc.name + ' rồi!'
        : 'Chưa gặp loài nào ở ' + loc.name,
      W / 2, HUD_H + 518, 27, INK, 'center', W - 190, 900);
    fitTxt(ui.colFilter === 'missing' ? 'Đổi nơi ở hàng trên để săn tiếp nhé'
        : L.locUnlocked(S, ui.colLoc) ? 'Ra câu ở đây là sổ có dòng đầu tiên'
        : loc.name + ' mở ở cấp ' + loc.level,
      W / 2, HUD_H + 556, 20, MUTED, 'center', W - 190, 700);
    return;
  }
  var pinnedId = V8().pinnedSpecies;
  col.items.forEach(function (sp, i) {
    var x = 20 + (i % 3) * 232, y = HUD_H + 302 + Math.floor(i / 3) * 182;
    var rec = S.collection[sp.id], got = rec && rec.n > 0, isPin = pinnedId === sp.id;
    panel(x, y, 218, 174, 22, got ? '#ffffff' : 'rgba(226,238,242,.92)');
    A.pxFrame(c, x + 2, y + 2, 214, 170, 20,
      isPin ? '#e09a12' : L.RARITIES[sp.rarity].color,
      isPin || sp.rarity >= 2 ? 6 : 2);
    waterInset(x + 12, y + 10, 194, 92, loc.id, !got);
    c.save(); A.rr(c, x + 12, y + 10, 194, 92, 16); c.clip();
    A.drawFish(c, sp, '', x + 109, y + 56 + Math.sin(T * 2 + i * 1.7) * 4, 168, 1, T,
      got ? { phase:i, maxH:82 } : { silhouette:'#0c1f2c', phase:i, maxH:82 });
    c.restore();
    if (sp.night) A.icon(c, 'moon', x + 190, y + 26, 38, { shadow: true });
    if (isPin) {   /* biển ghim pixel cứng, đọc được cả khi bóng cá tối */
      c.fillStyle = '#e09a12'; A.rr(c, x + 8, y + 6, 88, 34, 8); c.fill();
      A.pxFrame(c, x + 9, y + 7, 86, 32, 7, 'rgba(90,55,10,.85)', 2);
      A.icon(c, 'location', x + 26, y + 23, 30);
      txt('GHIM', x + 64, y + 24, 19, '#ffffff', 'center', 900);
    }
    if (got) {
      /* Tên dài xuống 2 dòng thay vì cắt; dòng dưới bỏ cỡ nếu độ hiếm
         đã chiếm hết ô (popup vẫn đủ số) */
      var nameLines = wrapLines(sp.name, 206, 22, 900);
      nameLines.forEach(function (ln, li) {
        txt(ln, x + 109, y + (nameLines.length > 1 ? 108 + li * 24 : 118), 22, INK, 'center', 900);
      });
      var meta = L.RARITIES[sp.rarity].name + ' x' + rec.n + ' · ' + rec.best + 'cm';
      if (PF.measure(meta, 18, 700) > 204) meta = L.RARITIES[sp.rarity].name + ' x' + rec.n;
      txt(meta, x + 109, y + 155, 18, MUTED, 'center', 700);
    } else {
      txt('? ? ?', x + 109, y + 118, 26, MUTED, 'center', 900);
      fitTxt(L.RARITIES[sp.rarity].name + (sp.night ? ' · đêm' : ''), x + 109, y + 154, 18, MUTED, 'center', 204, 700);
    }
    buttons.push({ x:x, y:y, w:218, h:174,
      label: got ? sp.name : 'Loài chưa gặp ' + sp.id, o:{},
      cb:(function (s2) { return function () { modal = { type:'species', sp:s2 }; }; })(sp) });
  });
}

/* ================================================================
   V8 — ĐƠN LÀNG / MANH MỐI / THỬ THÁCH / TUẦN LỄ + MÙA
   Mọi số đọc thẳng logic.js; app chỉ vẽ + gọi API rồi lưu.
   ================================================================ */
/* Đợt 7: đủ 8 khách 8 mặt đúng nghề (assets-v8/MANIFEST.md đợt 5);
   chi-bep/anh-thuyen giữ làm mặt dự phòng, không còn khách nào mượn mặt. */
var CLIENT_PORTRAIT = {
  'Bác Ba quán nước':'v8/portraits/ong-ba', 'Cô Sáu chợ sớm':'v8/portraits/co-hai',
  'Anh Tư tiệm cá cảnh':'v8/portraits/anh-tu', 'Bà Lan nấu canh chua':'v8/portraits/ba-ngoai',
  'Chú Út cắm trại':'v8/portraits/chu-ut', 'Chị Mây chụp ảnh hồ':'v8/portraits/chi-may',
  'Ông Hai sửa lưới':'v8/portraits/ong-hai', 'Bé Na sổ tay thiên nhiên':'v8/portraits/be-sen'
};
function goalRow(y, h, iconPath, text, progress, target, progressText, reward, done, claimed, cb, label) {
  panel(20, y, W - 40, h, 22, claimed ? 'rgba(226,238,242,.9)' : done ? '#dff6e8' : '#ffffff');
  if (done && !claimed) A.pxFrame(c, 22, y + 2, W - 44, h - 4, 20,
    Math.floor(T * 2.4) % 2 ? '#2ecc8f' : '#f2b52e', 6);
  A.drawImg(c, iconPath.indexOf('/') >= 0 ? iconPath : 'icons/' + iconPath,
    68, y + h / 2, Math.min(76, h - 14), Math.min(76, h - 14), { shadow:true });
  if (claimed) A.icon(c, 'check', 98, y + h - 20, 40);
  var lines = wrapLines(text, 402, 22, 900);
  if (lines.length > 2) lines = wrapLines(text, 402, 20, 900).slice(0, 2);
  lines.forEach(function (ln, i) {
    txt(ln, 118, y + (lines.length > 1 ? (h > 108 ? 24 : 18) + i * 24 : (h > 108 ? 34 : 28)),
      22, INK, 'left', 900);
  });
  bar(118, y + h - 46, 188, 16, target ? progress / target : 0, done ? '#2ecc8f' : '#3fa9f5');
  fitTxt(progressText, 316, y + h - 38, 20, INK, 'left', 204, 800);
  fitTxt(reward, 118, y + h - 16, 18, '#8a5f08', 'left', 402, 700);
  var b = btn(530, y + h / 2 - 34, 166, 68, claimed ? 'Đã nhận' : done ? 'Nhận' : 'Chưa xong', cb,
    { color: done && !claimed ? '#2ecc8f' : '#ffffff',
      textColor: done && !claimed ? '#fff' : MUTED, size: 23,
      disabled: !done || claimed,
      reason: claimed ? 'Thưởng này nhận rồi' : 'Chưa xong: ' + text,
      icon: done && !claimed ? 'icons/gift' : claimed ? 'icons/check' : 'icons/clock', iconSize:44 });
  if (label) b.label = label;
  return b;
}
function drawToday(y0) {
  /* Manh mối cá quý */
  var ci = L.clueInfo(S, env());
  panel(20, y0, W - 40, 140, 24, ci.done ? '#dff6e8' : '#ffffff');
  if (ci.done) A.pxFrame(c, 22, y0 + 2, W - 44, 136, 22, '#2ecc8f', 6);
  A.drawImg(c, 'v8/icons/clue', 66, y0 + 34, 72, 72, { shadow:true });
  txt('MANH MỐI CÁ QUÝ', 112, y0 + 26, 19, '#8a5a12', 'left', 900);
  if (!ci.clue) {
    wrap(ci.text, 112, y0 + 58, 560, 23, INK, 'left', 28, 800);
    fitTxt('Mỗi ngày một tin — đúng nơi đúng lúc dễ ra gấp 3',
      112, y0 + 114, 19, MUTED, 'left', 560, 700);
  } else {
    waterInset(36, y0 + 62, 128, 66, L.LOCATIONS[ci.loc].id, ci.species.rarity >= 3);
    c.save(); A.rr(c, 36, y0 + 62, 128, 66, 14); c.clip();
    A.drawFish(c, ci.species, '', 100, y0 + 96, 116, 1, T,
      ci.missing ? { silhouette:'#0c1f2c', maxH:58 } : { phase:ci.species.index, maxH:58 });
    c.restore();
    fitTxt(ci.species.name, 180, y0 + 54, 29, INK, 'left', 340, 900);
    fitTxt(L.LOCATIONS[ci.loc].name + ' · ' + ci.conditionName,
      180, y0 + 82, 21, TEAL_D, 'left', 340, 800);
    fitTxt(ci.done ? 'Bắt được rồi! Nhận thưởng nào'
        : ci.conditionNow ? 'Đúng lúc rồi — dễ ra gấp 3!'
        : 'Câu tay đúng lúc dễ ra gấp 3',
      180, y0 + 106, 19, ci.done || ci.conditionNow ? '#0a6e61' : MUTED, 'left', 340, 700);
    fitTxt(rewardText(ci.clue.coins, ci.clue.shells, ci.clue.exp),
      180, y0 + 126, 18, '#8a5f08', 'left', 340, 700);
    if (ci.done) {
      var cb1 = btn(532, y0 + 34, 164, 72, 'Nhận', function () {
        var r = L.claimClue(S, Date.now(), Math.random);
        if (r.ok) claimFeedback(r, 'clueDone', 'Manh mối xong'); else toast(r.why);
      }, { color:'#2ecc8f', size:26, icon:'icons/gift', iconSize:52 });
      cb1.label = 'Nhận thưởng manh mối';
    } else {
      var go = btn(532, y0 + 16, 164, 56, S.loc === ci.loc ? 'Ra câu' : 'Đến đó', function () {
        travelTo(ci.loc, ci.conditionNow ? ' — manh mối đang đúng lúc!' : ' — chờ ' + ci.conditionName);
      }, { size:23, icon:'icons/location', iconSize:46 });
      go.label = 'Đi theo manh mối';
      var rr = btn(532, y0 + 80, 164, 50, 'Tin khác (' + ci.rerollsLeft + ')', function () {
        var r = L.rerollClue(S, Date.now(), Math.random);
        if (r.ok) { SND.play('clue'); toast('Bờ nước có tin mới'); }
        else { SND.play('denied'); toast(r.why); }
        save();
      }, { color:'#ffffff', textColor:TEAL_D, size:20 });
      rr.label = 'Đổi manh mối';
    }
  }
  /* Thử thách cá nhân */
  var ch = L.challengeInfo(S), cy = y0 + 150;
  if (ch) {
    var pText = ch.kind === 'big'
      ? (ch.progress ? '+' + Math.round((ch.progress - 1) * 100) + '%' : 'chưa có') +
        ' / +' + Math.round((ch.target - 1) * 100) + '%'
      : ch.progress + '/' + ch.target;
    var prog = ch.kind === 'big' ? Math.max(0, (ch.progress - 1) / (ch.target - 1)) : ch.progress / ch.target;
    txt('THỬ THÁCH CỦA BẠN', 24, cy + 6, 18, '#8a5a12', 'left', 900);
    goalRow(cy + 20, 104, 'v8/icons/streak-flame', ch.text,
      L.clamp(prog, 0, 1), 1, pText,
      rewardText(ch.reward.coins, ch.reward.shells, ch.reward.exp), ch.done, ch.claimed, function () {
        var r = L.claimChallenge(S, Date.now());
        if (r.ok) claimFeedback(r, 'claim', 'Thử thách xong'); else toast(r.why);
      }, 'Nhận thử thách ngày');
  }
  /* Nhiệm vụ ngày cũ, gọn lại */
  var dy = y0 + 276;
  var readyQ = L.questList(S).filter(function (q) { return q.done && !q.claimed; });
  txt('Việc hôm nay', 24, dy + 18, 24, '#123f4c', 'left', 900);
  if (readyQ.length > 1)
    btn(416, dy - 6, 284, 50, 'Nhận hết ' + readyQ.length + ' thưởng', function () {
      var lv = S.level, coins = 0;
      readyQ.forEach(function (q) { if (L.claimQuest(S, q.q.id)) coins += q.q.coins; });
      checkLevel(lv); SND.play('claim'); burst(W / 2, dy + 160, 'spark', 26);
      toast('Nhận hết: +' + fmt(coins) + ' xu'); save(true);
    }, { color:'#2ecc8f', size: 22, icon:'icons/gift', iconSize:44 });
  else txt('làm mới mỗi ngày thật', W - 24, dy + 18, 19, MUTED, 'right', 700);
  L.questList(S).forEach(function (it, i) {
    goalRow(dy + 50 + i * 106, 98,
      { catch:'fish', rare:'golden-fish', sell:'coin-pouch', cast:'nav-fish', pet:'cat',
        feed:'food-bowl', coins:'coin', tank:'nav-tank' }[it.q.id] || 'nav-quests',
      it.q.text, it.progress, it.q.target, fmt(it.progress) + '/' + fmt(it.q.target),
      rewardText(it.q.coins, 0, it.q.exp), it.done, it.claimed, function () {
        var lv = S.level;
        if (L.claimQuest(S, it.q.id)) { checkLevel(lv); SND.play('claim');
          burst(600, dy + 100 + i * 108, 'spark', 16);
          toast('+' + fmt(it.q.coins) + ' xu, +' + it.q.exp + ' EXP'); }
        save();
      });
  });
}
function drawOrders(y0) {
  var v = V8(), rep = L.reputationInfo(S);
  var rerolls = Math.max(0, rep.rerollsPerDay - v.rerolls);
  panel(20, y0, W - 40, 96, 24, '#fff6df');
  A.drawImg(c, 'v8/props/order-board', 84, y0 + 48, 104, 96, { shadow:true });
  A.drawImg(c, 'v8/icons/reputation', 168, y0 + 34, 56, 56);
  fitTxt(rep.name, 202, y0 + 30, 26, INK, 'left', 292, 900);
  fitTxt('Cấp ' + rep.level + ' · ' + rep.points +
      (rep.nextAt ? '/' + rep.nextAt + ' điểm' : ' điểm · tối đa'),
    202, y0 + 58, 19, MUTED, 'left', 292, 700);
  bar(202, y0 + 74, 158, 14,
    rep.nextAt ? rep.points / rep.nextAt : 1, '#f2b52e');
  fitTxt(rerolls + ' lượt đổi', 370, y0 + 82, 18, MUTED, 'left', 128, 700);
  /* Cửa vào Sổ Khách Quý ngay cạnh bảng đơn (vỏ sò đã có trên HUD):
     số trang đã xong + chấm đỏ khi có thưởng, chấm vàng khi có cá góp. */
  var gs9 = guestSummary();
  var gb9 = btn(506, y0 + 10, 182, 76, 'Khách Quý', function () {
    SND.play('paper'); openGuests();
  }, { color:'#e09a12', size:24, icon:'v8/icons/legendary-fish', iconSize:56,
       sub: gs9.claimable ? 'Có thưởng!'
         : gs9.repeat ? 'Khách đang ghé'
         : 'Sổ ' + gs9.claimed + '/8 · đơn lớn' });
  gb9.label = 'Sổ Khách Quý';
  if (gs9.claimable) {
    A.circ(c, 682, y0 + 14, 17, '#e83a3a');
    txt('' + gs9.claimable, 682, y0 + 15, 19, '#fff', 'center', 900);
  } else if (gs9.readySlots) A.circ(c, 682, y0 + 14, 11, '#f2b52e');
  var orders = v.orders;
  orders.forEach(function (o, i) {
    var y = y0 + 106 + i * 188, pr = L.orderProgress(S, o);
    var cand = L.orderCandidates(S, o).slice(0, o.qty);
    var precious = !o.variant && cand.some(function (idx) { return !!S.basket[idx].variant; });
    panel(20, y, W - 40, 180, 24, pr.ready ? '#dff6e8' : '#ffffff');
    if (pr.ready) A.pxFrame(c, 22, y + 2, W - 44, 176, 22,
      Math.floor(T * 2.4) % 2 ? '#2ecc8f' : '#f2b52e', 6);
    A.texture(c, 'wood-light', 36, y + 16, 132, 148, 18, 'rgba(255,246,225,.42)');
    A.pxFrame(c, 37, y + 17, 130, 146, 17, 'rgba(74,52,28,.8)', 3);
    A.drawImg(c, CLIENT_PORTRAIT[o.client] || 'v8/portraits/ong-ba', 102, y + 92, 140, 140);
    fitTxt(o.client, 184, y + 24, 23, '#8a5a12', 'left', 336, 900);
    /* Đơn khó xuống 2 dòng: tiến độ đi theo số dòng thật, không đè chữ */
    var oLines = wrapLines(L.orderText(o), 340, 22, 900);
    oLines.forEach(function (ln, li) { txt(ln, 184, y + 50 + li * 26, 22, INK, 'left', 900); });
    var progY = y + 50 + (oLines.length - 1) * 26 + 34;
    for (var k = 0; k < o.qty; k++) {
      var sx = 206 + k * 56;
      A.circ(c, sx, progY, 21, k < pr.have ? '#0e8f7d' : 'rgba(122,90,54,.25)');
      A.icon(c, k < pr.have ? 'check' : 'fish', sx, progY, 34);
    }
    txt(pr.have + '/' + pr.need + ' trong giỏ', 206 + o.qty * 56, progY, 20,
      pr.ready ? '#0a6e61' : MUTED, 'left', 800);
    if (precious && pr.ready)
      fitTxt('Chú ý: có cá Vàng/Cầu Vồng!', 184, y + 138, 19, '#c94a4a', 'left', 340, 700);
    else
      fitTxt('Khoảng ' + fmt(o.estimate) + ' xu · +' + (o.shells + rep.shellBonus) +
        ' vỏ sò', 184, y + 138, 19, '#8a5f08', 'left', 340, 700);
    fitTxt('+' + o.rep + ' uy tín · +' + o.exp + ' EXP', 184, y + 164, 18, MUTED, 'left', 340, 700);
    var db = btn(536, y + 10, 164, 56, pr.ready ? 'Giao đơn' : 'Chưa đủ cá', function () {
      var r = L.deliverOrder(S, o.id, Date.now(), Math.random);
      if (!r.ok) { SND.play('denied'); toast(r.why); return; }
      dropRecordCache();
      if (r.repLevelUp) {
        SND.play('reputation');
        modal = { type:'reputation', rep:r.reputation, order:r, at:T };
        if (r.levelUps) levelUpToast();
        save(true);
      } else claimFeedback(r, 'orderDone', 'Giao đơn xong');
    }, { color: pr.ready ? '#2ecc8f' : '#ffffff', textColor: pr.ready ? '#fff' : MUTED,
         size:23, disabled: !pr.ready, reason: 'Cá cho đơn phải nằm trong giỏ: ' + L.orderText(o),
         icon:'v8/icons/order-crate', iconSize:50 });
    db.label = 'Giao đơn ' + (i + 1) + ': ' + L.orderText(o);
    var gb = btn(536, y + 72, 164, 50, S.loc === o.loc ? 'Đang ở đây' : 'Đi câu',
      function () { travelTo(o.loc, ' — ' + L.orderText(o)); },
      { color:'#1d86c9', size:19 });
    gb.label = 'Đến câu cho đơn ' + (i + 1);
    var rb = btn(536, y + 128, 164, 50, 'Đổi đơn', function () {
      var r = L.rerollOrder(S, o.id, Date.now(), Math.random);
      if (r.ok) { SND.play('orderNew'); toast('Có đơn mới trên bảng'); }
      else { SND.play('denied'); toast(r.why); }
      save();
    }, { color:'#ffffff', textColor:TEAL_D, size:19 });
    rb.label = 'Đổi đơn ' + (i + 1);
  });
  if (orders.length < 4)
    fitTxt('Đơn không hết hạn · cấp 4 mở ô thứ tư · chỉ tính cá trong giỏ',
      W / 2, y0 + 106 + orders.length * 188 + 24, 19, '#40544e', 'center', 680, 700);
}
function drawWeeklySeason(y0) {
  var v = V8(), w = v.weekly;
  [['tuan','Tuần lễ','v8/icons/weekly'],['mua','Mùa bờ nước','v8/icons/season-blossom']]
    .forEach(function (it, i) {
      var on = ui.weekTab === it[0];
      btn(20 + i * 346, y0, 334, 58, it[1], function () { ui.weekTab = it[0]; SND.play('tap'); },
        { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#5a6b63', size:24,
          icon:it[2], iconSize:50 });
    });
  var metricIcon = { featuredFish:'v8/icons/weekly', catch:'fish', cast:'nav-fish', rare:'golden-fish',
    clue:'v8/icons/clue', orders:'v8/icons/order-scroll', sell:'coin-pouch', coins:'coin',
    craft:'v8/icons/workshop', pet:'cat', feed:'food-bowl', tank:'nav-tank', net:'net',
    catGift:'v8/icons/mochi-gift', exhibition:'v8/icons/exhibition', seasonFish:'fish',
    nightFish:'moon', challenge:'v8/icons/streak-flame', guest:'v8/icons/legendary-fish' };
  var y = y0 + 68;
  if (ui.weekTab === 'mua') {
    var se = L.seasonInfo(S); if (!se) return;
    panel(20, y, W - 40, 210, 26, '#ffffff');
    var branch = { xuan:'v8/season/blossom-branch', ha:'v8/season/lantern-garland',
                   thu:'v8/season/autumn-branch', dong:'v8/season/pine-snow' }[se.id];
    A.drawImg(c, branch, 590, y + 76, 240, 180);
    A.drawImg(c, SEASON_ICON[se.id], 82, y + 70, 104, 104, { shadow:true });
    txt(se.name, 148, y + 48, 38, INK, 'left', 900);
    fitTxt(se.locations.map(function (l) { return l.name; }).join(' + ') + ' đẹp nhất',
      148, y + 90, 20, TEAL_D, 'left', 360, 700);
    wrap(se.desc + '. Loài của mùa dễ gặp gấp đôi ở mọi nơi đã mở, không loài nào bị khóa theo mùa.',
      44, y + 142, 632, 21, MUTED, 'left', 28, 700);
    var mine = se.species.filter(function (x) { return x.unlocked; });
    var cur = mine.filter(function (x) { return x.loc === S.loc; })[0] || mine[mine.length - 1];
    if (cur) {
      panel(20, y + 222, W - 40, 132, 24, '#fff6df');
      waterInset(36, y + 238, 210, 100, L.LOCATIONS[cur.loc].id);
      c.save(); A.rr(c, 36, y + 238, 210, 100, 16); c.clip();
      A.drawFish(c, cur.species, '', 141, y + 290, 190, 1, T, { phase:cur.species.index, maxH:92 });
      c.restore();
      txt('LOÀI CỦA MÙA Ở ' + L.LOCATIONS[cur.loc].name.toUpperCase(), 270, y + 252, 18, '#8a5a12', 'left', 900);
      fitTxt(cur.species.name, 270, y + 290, 32, INK, 'left', 260, 900);
      txt(L.RARITIES[cur.species.rarity].name + (cur.species.night ? ' · cá đêm' : ''),
        270, y + 326, 20, MUTED, 'left', 700);
      btn(548, y + 254, 152, 68, 'Đi câu', function () {
        travelTo(cur.loc, ' — ' + se.name.toLowerCase());
      }, { size:24, icon:'icons/nav-fish', iconSize:54 });
    }
    L.seasonList(S).forEach(function (it, i) {
      goalRow(y + 366 + i * 122, 114, metricIcon[it.goal.metric] || SEASON_ICON[se.id],
        it.goal.text, it.progress, it.goal.target,
        fmt(it.progress) + '/' + fmt(it.goal.target),
        rewardText(it.reward.coins, it.reward.shells, it.reward.exp), it.done, it.claimed, function () {
          var r = L.claimSeason(S, it.goal.id);
          if (r.ok) claimFeedback(r, 'seasonDone', se.name);
        }, 'Nhận mùa ' + it.goal.id);
    });
    txt('Bỏ lỡ mùa không bị phạt — mùa sau lại có mục tiêu mới',
      W / 2, y + 756, 20, '#40544e', 'center', 700);
    return;
  }
  panel(20, y, W - 40, 196, 26, '#fff6df');
  A.drawImg(c, 'v8/icons/weekly', 82, y + 64, 100, 100, { shadow:true });
  txt('TUẦN LỄ BỜ NƯỚC', 148, y + 36, 19, '#8a5a12', 'left', 900);
  if (w.featured >= 0 && w.species) {
    var sp = L.SPECIES_BY_ID[w.species];
    fitTxt(L.LOCATIONS[w.featured].name + ' là nơi của tuần', 148, y + 74, 30, INK, 'left', 360, 900);
    wrap('Ở đó cá hiếm hơn, cắn nhanh hơn và đơn làng thêm 1 vỏ sò. Loài của tuần: ' + sp.name + '.',
      44, y + 132, 420, 21, MUTED, 'left', 28, 700);
    waterInset(500, y + 20, 184, 116, L.LOCATIONS[w.featured].id);
    c.save(); A.rr(c, 500, y + 20, 184, 116, 16); c.clip();
    A.drawFish(c, sp, '', 592, y + 80, 168, 1, T, { phase:sp.index, maxH:104 });
    c.restore();
    A.drawImg(c, 'v8/map/flag-featured', 514, y + 30, 56, 60);
    var gb = btn(500, y + 140, 184, 52, 'Đi câu ngay', function () {
      travelTo(w.featured, ' — nơi của tuần này');
    }, { size:20 });
    gb.label = 'Đến nơi của tuần';
  }
  L.weeklyList(S).forEach(function (it, i) {
    goalRow(y + 208 + i * 122, 114, metricIcon[it.goal.metric] || 'nav-quests',
      it.goal.text, it.progress, it.goal.target,
      fmt(it.progress) + '/' + fmt(it.goal.target),
      rewardText(it.goal.coins, it.goal.shells, it.goal.exp), it.done, it.claimed, function () {
        var r = L.claimWeekly(S, it.goal.id);
        if (r.ok) claimFeedback(r, 'weeklyDone', 'Tuần lễ');
      }, 'Nhận tuần ' + it.goal.id);
  });
  txt('Tuần mới bắt đầu mỗi thứ Hai · bỏ lỡ không bị phạt',
    W / 2, y + 716, 20, '#40544e', 'center', 700);
}

/* ---------------- Nhiệm vụ / thành tựu / thống kê ---------------- */
function drawQuests() {
  screenBg();
  heading('Nhiệm Vụ', L.titleOf(S) + ' · cấp ' + S.level, 'nav-quests');
  /* Cửa vào đời sống làng ngay trên đầu màn: năm tab cũ giữ nguyên
     từng pixel (tab thứ sáu là cắt chữ font pixel), thư mới chỉ là
     một chấm đếm ở đây, không bao giờ tự nhảy popup. */
  var villageBtn = btn(478, HUD_H + 22, 212, 64, 'Chuyện làng', function () {
    SND.play('paper'); openVillage('ngay');
  }, { color:'#e09a12', size:23, icon:'v8/icons/morning-market', iconSize:54 });
  villageBtn.label = 'Chuyện làng hôm nay';
  if (L.unreadLetters(S)) {
    A.circ(c, 684, HUD_H + 24, 17, '#e83a3a');
    txt('' + L.unreadLetters(S), 684, HUD_H + 25, 19, '#fff', 'center', 900);
  }
  tabs([['ngay','Hôm nay','calendar'],['don','Đơn làng','v8/icons/order-scroll'],
        ['tuan','Tuần','v8/icons/weekly'],['thanhtuu','Thành tựu','trophy'],['thongke','Thống kê','stats']],
    ui.questTab, HUD_H + 104, function (t) { ui.questTab = t; SND.play('tap'); });
  var y0 = HUD_H + 192;
  if (ui.questTab === 'ngay') drawToday(y0 - 8);
  else if (ui.questTab === 'don') drawOrders(y0 - 8);
  else if (ui.questTab === 'tuan') drawWeeklySeason(y0 - 8);
  else if (ui.questTab === 'thanhtuu') {
    var pg = pageSlice(L.ACHIEVEMENTS, ui.achPage, 5); ui.achPage = pg.page;
    var readyA = L.ACHIEVEMENTS.filter(function (a) {
      return S.claimedAch.indexOf(a.id) < 0 && L.achValue(S, a.key) >= a.target; });
    if (readyA.length > 1)
      btn(430, y0 - 24, 270, 52, 'Nhận hết ' + readyA.length + ' thưởng', function () {
        var coins = 0, shells = 0;
        readyA.forEach(function (a) { if (L.claimAch(S, a.id)) { coins += a.coins; shells += a.shells || 0; } });
        SND.play('claim'); burst(W / 2, y0 + 120, 'spark', 26);
        toast('Nhận hết: ' + rewardText(coins, shells, 0)); save(true);
      }, { color:'#f2b52e', textColor:'#6b4a05', size: 22, icon:'icons/gift', iconSize:44 });
    txt('Đã nhận ' + S.claimedAch.length + '/' + L.ACHIEVEMENTS.length + ' thành tựu',
      readyA.length > 1 ? 24 : W / 2, y0 + 2, 21, MUTED, readyA.length > 1 ? 'left' : 'center', 800);
    pg.items.forEach(function (a, i) {
      var y = y0 + 30 + i * 152, v = L.achValue(S, a.key);
      var done = v >= a.target, claimed = S.claimedAch.indexOf(a.id) >= 0;
      panel(20, y, W - 40, 140, 24, claimed ? '#fff6df' : '#ffffff');
      var aIcon = { gold:'golden-fish', rain:'rainbow-fish', leg:'v8/icons/legendary-fish', tank5:'nav-tank',
        breed:'v8/icons/fish-gen', cat:'cat', rich:'coin-pouch', o10:'v8/icons/order-scroll',
        o60:'v8/icons/order-crate', rep55:'v8/icons/reputation', set4:'v8/icons/set-album',
        set12:'v8/icons/set-album', craft15:'v8/icons/workshop', clue5:'v8/icons/clue',
        clue25:'v8/icons/clue', gift10:'v8/icons/mochi-gift', tank350:'v8/icons/exhibition',
        exh8:'v8/icons/exhibition', week12:'v8/icons/weekly', gen3:'v8/icons/fish-gen',
        season3:'v8/icons/season-blossom', guest4:'v8/icons/legendary-fish',
        guest8:'v8/props/moon-pearl' }[a.id] ||
        (a.key === 'species' ? 'nav-collection' : a.key === 'level' ? 'title-medal' : 'trophy');
      A.drawImg(c, aIcon.indexOf('/') >= 0 ? aIcon : 'icons/' + aIcon, 74, y + 70, 86, 86, { shadow: true });
      if (!done) A.icon(c, 'lock', 106, y + 104, 42);
      else if (!claimed) A.icon(c, 'gift', 106, y + 102, 48);
      fitTxt(a.name, 132, y + 28, 27, INK, 'left', 388, 900);
      fitTxt(a.text, 132, y + 58, 21, MUTED, 'left', 388, 700);
      fitTxt(rewardText(a.coins, a.shells || 0, 0), 132, y + 84, 19, '#8a5f08', 'left', 388, 800);
      bar(132, y + 106, 196, 16, v / a.target, done ? '#f2b52e' : '#3fa9f5');
      fitTxt(fmt(Math.min(v, a.target)) + '/' + fmt(a.target), 340, y + 115, 20, MUTED, 'left', 188, 800);
      btn(536, y + 30, 160, 80, claimed ? 'Đã nhận' : done ? 'Nhận' : 'Đang làm', function () {
        if (L.claimAch(S, a.id)) { SND.play('claim'); burst(600, y + 70, 'spark', 18); toast(a.name + ' · ' + rewardText(a.coins, a.shells || 0, 0)); }
        save();
      }, { color: done && !claimed ? '#f2b52e' : '#ffffff',
           textColor: done && !claimed ? '#6b4a05' : MUTED, size: 23, disabled: !done || claimed, reason: claimed ? 'Thành tựu này nhận rồi' : 'Chưa xong: ' + a.text, icon: done && !claimed ? 'icons/gift' : claimed ? 'icons/check' : null, iconSize:46 });
    });
    pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.achPage = p; });
  } else {
    var st = S.stats, mins = Math.floor(S.playSeconds / 60);
    var rows = [
      ['nav-fish','Tổng cá đã câu', fmt(st.caught)], ['net','Cá từ lưới', fmt(st.netFish)],
      ['nav-collection','Loài đã gặp', L.achValue(S, 'species') + '/72'],
      ['crown','Cá hiếm nhất', st.bestName ? st.bestName + ' (' + L.RARITIES[st.bestRarity].name + ')' : 'Chưa có'],
      ['ruler','Con to nhất', st.biggest ? st.biggestName + ' · ' + st.biggest + ' cm' : 'Chưa có'],
      ['golden-fish','Cá Vàng / Cầu Vồng', st.golden + ' / ' + st.rainbow],
      ['coin-pouch','Tổng xu đã kiếm', fmt(st.coinsEarned)], ['nav-basket','Cá đã bán', fmt(st.sold)],
      ['nav-quests','Lần quăng cần', fmt(st.casts)], ['splash','Đứt dây / cá thoát', st.snapped + ' / ' + st.escaped],
      ['egg','Cá con chào đời', fmt(st.bred)], ['cat','Thân thiết với Mochi', S.cat.bond + '/100'],
      ['clock','Thời gian chơi', mins >= 60 ? Math.floor(mins / 60) + ' giờ ' + (mins % 60) + ' phút' : mins + ' phút'],
      ['nav-quests','Đơn làng / khách quý', (st.ordersDone || 0) + ' đơn · sổ ' + guestSummary().claimed + '/8'],
      ['sparkles','Manh mối / bộ sưu tầm', (st.cluesDone || 0) + ' · ' + (st.setsDone || 0) + '/16 bộ']
    ];
    panel(20, y0, W - 40, rows.length * 47 + 24, 26);
    rows.forEach(function (r, i) {
      var y = y0 + 36 + i * 47;
      if (i % 2) { c.fillStyle = 'rgba(20,100,120,.06)'; A.rr(c, 34, y - 23, W - 68, 46, 14); c.fill(); }
      A.icon(c, r[0], 66, y, 46);
      txt(r[1], 100, y, 24, MUTED, 'left', 700);
      fitTxt(r[2], W - 52, y, 24, INK, 'right', W - 52 - 116 - PF.measure(r[1], 24, 700), 900);
    });
    var titlesY = y0 + rows.length * 47 + 58;
    A.icon(c, 'title-medal', 48, titlesY + 42, 54);
    wrap('Danh hiệu: ' + L.TITLES.map(function (t) { return t.name + ' (cấp ' + t.level + ')'; }).join(' → '),
      W / 2 + 24, titlesY, W - 128, 18, '#40544e', 'center', 28, 700);
  }
}

/* ---------------- Thêm / cài đặt ---------------- */
function drawProfile() {
  var rec = profileRecords(), book = cachedRecords(), st = S.stats, y = HUD_H + 182;
  panel(20, y, W - 40, 164, 26);
  A.drawSceneThumb(c, { x:0, y:0, w:720, h:440, loc:L.LOCATIONS[S.loc], env:env(), t:T,
    corner:[], ambient:[], hideActors:true, pose:'idle' }, 36, y + 14, 252, 136);
  var profDock = A.v3img('dock');
  if (profDock) A.drawSpriteAt(c, profDock, 30, y + 116, 262, 42);
  A.drawCat(c, 92, y + 126, 0.58, T, T < catHappyUntil);
  A.drawCharacter(c, 192, y + 126, 0.42, T, T < charHappyUntil ? 'happy' : 'idle');
  A.pxFrame(c, 36, y + 14, 252, 136, 12, 'rgba(74,52,28,.85)', 4);
  A.icon(c, 'title-medal', 334, y + 50, 86, { shadow:true });
  txt('' + S.level, 334, y + 40, S.level > 9 ? 28 : 34, '#6b4305', 'center', 900);
  fitTxt(L.titleOf(S), 388, y + 36, 30, INK, 'left', 292, 900);
  fitTxt('Cấp ' + S.level + ' · đang ở ' + L.LOCATIONS[S.loc].name,
    388, y + 70, 21, MUTED, 'left', 292, 800);
  A.drawPxBar(c, 312, y + 92, 368, 18, S.exp / L.expNeed(S.level), '#18b99a', '#173a46');
  fitTxt(S.exp + '/' + L.expNeed(S.level) + ' EXP tới cấp ' + (S.level + 1),
    312, y + 124, 19, MUTED, 'left', 372, 800);
  var goal = nextGoal();
  A.drawImg(c, goal.icon.indexOf('/') >= 0 ? goal.icon : 'icons/' + goal.icon, 324, y + 148, 32, 32);
  fitTxt(goal.short || goal.text, 344, y + 148, 19, TEAL_D, 'left', 336, 800);

  function recordCard(x, title, icon, sp, variant, name, line, empty) {
    var ry = y + 174;
    panel(x, ry, 334, 218, 24);
    A.icon(c, icon, x + 38, ry + 26, 44);
    fitTxt(title, x + 66, ry + 27, 20, '#8a5a12', 'left', 252, 900);
    if (!sp) {
      A.pxRect(c, x + 14, ry + 48, 306, 102, '#173a46');
      A.dither(c, x + 14, ry + 48, 306, 102, 'rgba(110,190,205,.35)', 1);
      A.pxFrame(c, x + 14, ry + 48, 306, 102, 12, 'rgba(74,52,28,.85)', 4);
      A.icon(c, 'fish', x + 167, ry + 99, 82);
      txt('Chưa có kỷ lục', x + 167, ry + 176, 25, INK, 'center', 900);
      fitTxt(empty, x + 167, ry + 202, 19, MUTED, 'center', 300, 700);
      return;
    }
    waterInset(x + 14, ry + 48, 306, 102, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
    c.save(); A.rr(c, x + 14, ry + 48, 306, 102, 18); c.clip();
    A.drawFish(c, sp, variant || '', x + 167, ry + 99, 238, 1, T,
      { phase:sp.index, maxH:92, glow:sp.rarity >= 2 });
    c.restore();
    fitTxt(name, x + 167, ry + 174, 26, INK, 'center', 306, 900);
    fitTxt(line, x + 167, ry + 202, 20, MUTED, 'center', 314, 700);
  }
  /* Cá 248,4 cm / 255,45 kg ở Sông Lớn dài hơn thẻ: chật thì bỏ kg
     (sổ kỷ lục vẫn giữ đủ), không cắt tên nơi bằng dấu ba chấm. */
  var longestLine = book.longest && (book.longest.size + ' cm · ' +
    book.longest.kg + ' kg · ' + book.longest.location.name);
  if (longestLine && PF.measure(longestLine, 18, 700) > 314)
    longestLine = book.longest.size + ' cm · ' + book.longest.location.name;
  recordCard(20, 'DÀI NHẤT TỪ TRƯỚC', 'crown', book.longest && book.longest.species,
    book.longest && !book.longest.derived ? book.longest.variant : '',
    book.longest && book.longest.species.name, longestLine,
    'Câu cá đầu tiên nhé');
  recordCard(366, 'ĐẮT NHẤT LÚC CÂU', 'coin-pouch', book.priciest && book.priciest.species,
    book.priciest && !book.priciest.derived ? book.priciest.variant : '',
    book.priciest && book.priciest.species.name,
    book.priciest && (fmt(book.priciest.price) + ' xu · ' + book.priciest.location.name),
    'Câu cá để mở kỷ lục này');

  var sy = y + 402;
  panel(20, sy, W - 40, 52, 18);
  A.drawBadge(c, 'crown', 52, sy + 26, 48, '#c9973f', '#123d4a');
  fitTxt('Chuỗi ' + book.streak.bestCatch + ' · uy tín ' +
      L.reputationInfo(S).points + ' · ' + book.setsClaimed + '/16 bộ' +
      (book.maxGen ? ' · đời ' + book.maxGen : ''),
    88, sy + 27, 21, INK, 'left', rec.rarest ? 468 : 592, 700);
  if (rec.rarest) A.drawFish(c, rec.rarest.sp, '', 622, sy + 26, 116, 1, T,
    { phase:rec.rarest.sp.index, maxH:44, noShadow:true });

  var mins = Math.floor(S.playSeconds / 60);
  var stats = [
    ['nav-fish', fmtBox(st.casts), 'Lượt quăng'], ['fish', fmtBox(st.caught), 'Cá đã câu'],
    ['nav-collection', L.achValue(S, 'species') + '/72', 'Loài đã gặp'],
    ['coin-pouch', fmtBox(st.coinsEarned), 'Xu đã kiếm'],
    ['sparkles', fmt(st.rare), 'Cá Hiếm+'], ['golden-fish', fmt(st.golden), 'Cá Vàng'],
    ['rainbow-fish', fmt(st.rainbow), 'Cầu Vồng'],
    ['clock', mins >= 60 ? Math.floor(mins / 60) + 'g' + (mins % 60) + 'p' : mins + ' phút', 'Thời gian']
  ];
  stats.forEach(function (it, i) {
    var x = 20 + (i % 4) * 174, gy = y + 462 + Math.floor(i / 4) * 76;
    panel(x, gy, 164, 68, 18);
    A.icon(c, it[0], x + 30, gy + 27, 44);
    fitTxt(it[1], x + 106, gy + 26, 26, INK, 'center', 112, 900);
    fitTxt(it[2], x + 82, gy + 54, 18, MUTED, 'center', 150, 800);
  });

  /* Kệ kỷ vật khách quý: hai prop thật, chưa có thì mờ kèm tên người
     tặng để thấy đích; chạm cả kệ là mở sổ. Không phải decor bể. */
  var ky = y + 614, gs9 = guestSummary();
  panel(20, ky, W - 40, 66, 18, '#fff6df');
  txt('KỶ VẬT', 40, ky + 24, 19, '#8a5a12', 'left', 900);
  fitTxt('sổ ' + gs9.claimed + '/8', 40, ky + 50, 18, MUTED, 'left', 96, 800);
  L.GUEST_COMMISSIONS.filter(function (g) { return g.keepsake; }).forEach(function (g, i) {
    var owned = gs9.keepsakes.some(function (k) { return k.id === g.id; });
    var kx = 122 + i * 288;
    c.save(); if (!owned) c.globalAlpha = 0.38;
    A.drawImg(c, g.keepsake.art, kx + 32, ky + 34, 68, 60, { shadow:owned });
    c.restore();
    fitTxt(g.keepsake.name, kx + 72, ky + 24, 20, owned ? INK : MUTED, 'left', 210, 900);
    fitTxt((owned ? 'Của ' : 'Chưa có · ') + guestShort(g.client),
      kx + 72, ky + 50, 17, owned ? TEAL_D : MUTED, 'left', 210, 700);
  });
  buttons.push({ x:20, y:ky, w:W - 40, h:66, label:'Kỷ vật khách quý trong hồ sơ', o:{},
    cb: function () { SND.play('paper'); openGuests(); } });

  var gy2 = y + 688, rod = L.rodOf(S), bait = L.baitOf(S);
  panel(20, gy2, 334, 110, 22);
  A.texture(c, 'wood-light', 34, gy2 + 12, 108, 80, 16, 'rgba(255,246,225,.42)');
  A.pxFrame(c, 34, gy2 + 12, 108, 80, 12, 'rgba(74,52,28,.80)', 4);
  A.drawImg(c, 'items/rod-' + rod.id, 88, gy2 + 52, 112, 90, { shadow:true });
  txt('CẦN ĐANG DÙNG', 156, gy2 + 18, 17, '#8a5a12', 'left', 900);
  fitTxt(rod.name, 156, gy2 + 44, 24, INK, 'left', 188, 900);
  fitTxt('x' + L.gear(S).power.toFixed(2).replace('.', ',') + ' · hiếm+' +
    Math.round(L.gear(S).rare * 100) + '%', 156, gy2 + 70, 19, MUTED, 'left', 192, 700);
  fitTxt(bait.name, 156, gy2 + 92, 19, TEAL_D, 'left', 188, 700);
  panel(366, gy2, 334, 110, 22);
  A.drawCat(c, 416, gy2 + 100, 0.76, T, T < catHappyUntil);
  txt('Mochi', 462, gy2 + 26, 26, INK, 'left', 900);
  A.drawPxBar(c, 462, gy2 + 48, 220, 14, S.cat.bond / 100, '#ff7fa5', '#173a46');
  txt('Thân ' + S.cat.bond + '/100', 462, gy2 + 72, 18, MUTED, 'left', 700);
  fitTxt('hiếm +' + Math.round(S.cat.bond / 10) + '%' +
    (L.gear(S).sellBonus ? ' · bán +' + Math.round(L.gear(S).sellBonus * 100) + '%' : ''),
    462, gy2 + 96, 17, MUTED, 'left', 224, 700);
  A.icon(c, 'arrow-right', 678, gy2 + 26, 30);
  buttons.push({ x:366, y:gy2, w:334, h:110, label:'Chơi với Mochi', o:{},
    cb: function () { SND.play('paper'); openVillage('mochi'); } });
  btn(20, gy2 + 118, 216, 54, 'Sổ kỷ lục', function () {
    SND.play('paper'); ui.recordPage = 0; modal = { type:'records' };
  }, { color:'#1d86c9', size:23, icon:'v8/frames/record-medal', iconSize:48 });
  btn(252, gy2 + 118, 216, 54, 'Nhật ký', function () {
    SND.play('paper'); ui.journalPage = 0; modal = { type:'journal' };
  }, { color:'#e09a12', size:23, icon:'v8/icons/set-album', iconSize:48 });
  btn(484, gy2 + 118, 216, 54, 'Danh hiệu', function () {
    SND.play('paper'); ui.titlePage = 0; modal = { type:'titles' };
  }, { size:23, icon:'v8/icons/reputation', iconSize:48 });
}
/* ================================================================
   V8 ĐỢT 10 — CÀI ĐẶT SÂU, SAO LƯU SAVE, GIỚI THIỆU
   Âm lượng nhạc/hiệu ứng là hai đường gain thật trong audio.js;
   hiệu ứng ba mức, rung và tiết kiệm pin đều ăn ngay trong vòng
   chơi. Sao lưu chỉ đi bằng FILE: không textarea, không ô nhập
   HTML nào phá lưới pixel — máy chỉ mở hộp chọn file của hệ thống
   đúng một lúc, mọi thứ game vẽ vẫn là canvas pixel.
   ================================================================ */
function drawSwitch(x, y, w, h, on, disabled) {
  if (on && !disabled) A.texture(c, 'fabric-teal', x, y, w, h, h / 2, 'rgba(0,130,105,.15)');
  else { c.fillStyle = disabled ? '#c4cbc6' : '#a9b4ae'; A.rr(c, x, y, w, h, h / 2); c.fill(); }
  A.pxFrame(c, x + 1, y + 1, w - 2, h - 2, h / 2 - 1, 'rgba(74,52,28,.8)', 3);
  var r = h / 2 - 6, cx = on ? x + w - r - 6 : x + r + 6;
  c.save(); c.shadowColor = 'rgba(8,38,52,.4)'; c.shadowBlur = 0; c.shadowOffsetY = 4;
  A.circ(c, cx, y + h / 2, r, disabled ? '#ddd6c4' : '#f3e3c2'); c.restore();
  A.pxEllipse(c, cx, y + h / 2, r, r, 'rgba(74,52,28,.85)', true);
  if (on && !disabled) A.icon(c, 'check', cx, y + h / 2, Math.min(36, h - 8));
}
/* Icon cài đặt vẽ thẳng bằng ô pixel như máy ảnh đợt 7: không asset
   mới, không emoji, mọi cạnh khóa lưới 2px qua R(). */
function drawSettingIcon(kind, cx, cy) {
  cx = snap2(cx); cy = snap2(cy);
  A.pxEllipse(c, cx, cy + 30, 30, 6, 'rgba(6,24,34,.30)');
  if (kind === 'vibrate') {
    c.fillStyle = '#d98f0a';                    /* sóng rung hai bên máy */
    [[-36, -16], [-42, -6], [-36, 4], [30, -16], [36, -6], [30, 4]].forEach(function (q) {
      R(cx + q[0], cy + q[1], 6, 12);
    });
    c.fillStyle = '#102b36'; R(cx - 18, cy - 30, 36, 60);
    c.fillStyle = '#176276'; R(cx - 14, cy - 26, 28, 52);
    c.fillStyle = '#7fd8e8'; R(cx - 10, cy - 18, 20, 34);
    c.fillStyle = '#0e8f7d'; R(cx - 10, cy + 4, 20, 12);
    c.fillStyle = '#fff3d9'; R(cx - 6, cy - 24, 12, 4); R(cx - 4, cy + 20, 8, 4);
    c.fillStyle = '#f2b52e'; R(cx - 4, cy - 10, 8, 8);
  } else if (kind === 'battery') {
    c.fillStyle = '#102b36'; R(cx - 34, cy - 18, 62, 36); R(cx + 28, cy - 10, 8, 20);
    c.fillStyle = '#f3e3c2'; R(cx - 30, cy - 14, 54, 28);
    c.fillStyle = '#0e8f7d'; R(cx - 26, cy - 10, 14, 20); R(cx - 8, cy - 10, 14, 20);
    c.fillStyle = '#7ff0d8'; R(cx - 26, cy - 10, 14, 6); R(cx - 8, cy - 10, 14, 6);
    c.fillStyle = '#cbbd9d'; R(cx + 10, cy - 10, 14, 20);
    c.fillStyle = '#2e7d4f';                    /* lá nhỏ trên pin */
    R(cx + 2, cy - 32, 10, 6); R(cx + 8, cy - 36, 12, 8); R(cx + 16, cy - 32, 8, 6);
    c.fillStyle = '#173a46'; R(cx, cy - 28, 4, 10);
  } else if (kind === 'save') {
    c.fillStyle = '#102b36'; R(cx - 28, cy - 28, 56, 56);
    c.fillStyle = '#176276'; R(cx - 24, cy - 24, 48, 48);
    R(cx + 16, cy - 24, 8, 10);                  /* góc vát của đĩa mềm */
    c.fillStyle = '#d9e6e2'; R(cx - 14, cy - 24, 28, 22);
    c.fillStyle = '#123f4c'; R(cx + 4, cy - 20, 8, 14);
    c.fillStyle = '#fff3d9'; R(cx - 18, cy + 4, 36, 20);
    c.fillStyle = '#0e8f7d'; R(cx - 14, cy + 8, 28, 4);
    c.fillStyle = '#c9973f'; R(cx - 14, cy + 16, 20, 4);
  } else {                                       /* download / upload */
    var down = kind === 'download';
    c.fillStyle = down ? '#173a46' : '#7ff0d8';
    if (down) {
      R(cx - 6, cy - 22, 12, 22); R(cx - 18, cy - 6, 36, 8);
      R(cx - 12, cy + 2, 24, 8); R(cx - 6, cy + 10, 12, 6);
    } else {
      R(cx - 6, cy - 2, 12, 18); R(cx - 18, cy - 10, 36, 8);
      R(cx - 12, cy - 18, 24, 8); R(cx - 6, cy - 24, 12, 6);
    }
    c.fillStyle = '#102b36';
    R(cx - 28, cy + 12, 8, 12); R(cx + 20, cy + 12, 8, 12); R(cx - 28, cy + 18, 56, 8);
    c.fillStyle = '#c9973f'; R(cx - 28, cy + 18, 56, 4);
  }
}
function volumeRow(y, icon, label, desc, onKey, volKey) {
  var q = S.settings, on = q[onKey], v = q[volKey];
  panel(20, y, W - 40, 122, 24);
  /* Hàng đăng ký trước, thanh trượt sau: chạm phần trên là bật/tắt,
     chạm/kéo phần dưới luôn thuộc thanh trượt (hit quét từ cuối). */
  buttons.push({ x:20, y:y, w:W - 40, h:122, label:label, o:{}, cb: function () {
    q[onKey] = !q[onKey]; SND.setSettings(q);
    if (onKey === 'sfx' && q.sfx) SND.play('plip'); else SND.play('tap');
    save();
  } });
  A.icon(c, icon, 72, y + 38, 78, { shadow: true });
  txt(label, 122, y + 30, 28, INK, 'left', 900);
  fitTxt(desc, 122, y + 62, 19, MUTED, 'left', 442, 700);
  drawSwitch(584, y + 12, 96, 50, on);
  var tx = 52, tw = 520, ty = y + 92;
  c.fillStyle = '#173a46'; A.rr(c, tx - 6, ty - 12, tw + 12, 24, 10); c.fill();
  A.pxFrame(c, tx - 6, ty - 12, tw + 12, 24, 10, 'rgba(74,52,28,.85)', 3);
  for (var i = 0; i < 20; i++) {                 /* 20 nấc = 5% một nấc */
    var lit = v >= (i + 1) * 5;
    c.fillStyle = lit ? (on ? (i > 15 ? '#f2b52e' : '#18b99a') : '#8fa39c') : '#31505c';
    R(tx + 2 + i * 26, ty - 7, 22, 14);
    if (lit) { c.fillStyle = 'rgba(255,255,255,.42)'; R(tx + 2 + i * 26, ty - 7, 22, 4); }
  }
  var kx = snap2(tx + tw * v / 100);
  c.fillStyle = 'rgba(6,24,34,.40)'; R(kx - 12, ty - 14, 24, 40);
  c.fillStyle = on ? '#f3e3c2' : '#cfd4cc'; R(kx - 12, ty - 18, 24, 38);
  c.fillStyle = on ? '#c9973f' : '#9aa69e'; R(kx - 12, ty - 18, 24, 8); R(kx - 3, ty - 6, 6, 18);
  A.pxFrame(c, kx - 12, ty - 18, 24, 38, 6, 'rgba(74,52,28,.9)', 3);
  txt(v + '%', 640, ty + 1, 26, on ? TEAL_D : MUTED, 'center', 900);
  function setFromPoint(p) {
    var next = Math.max(0, Math.min(100,
      Math.round((p.x - tx) / tw * 100 / 5) * 5));
    if (next === q[volKey] && (next === 0 || q[onKey])) return;
    q[volKey] = next;
    if (next > 0) q[onKey] = true;               /* kéo lên là muốn nghe */
    SND.setSettings(q); save();
  }
  buttons.push({ x:32, y:y + 70, w:W - 64, h:48,
    label:'Âm lượng ' + label.toLowerCase() + ' ' + v + '%',
    o:{ slider:setFromPoint, sliderEnd: function () {
      SND.setSettings(q);
      if (onKey === 'sfx' && q.sfx && q.sfxVol > 0) SND.play('coins');
      save(true);
    } }, cb: function () {} });
}
function settingCard(x, y, kind, label, desc, on, cb, disabled, reason) {
  panel(x, y, 334, 112, 22);
  drawSettingIcon(kind, x + 44, y + 38);
  fitTxt(label, x + 92, y + 36, 25, disabled ? MUTED : INK, 'left', 228, 900);
  fitTxt(desc, x + 24, y + 84, 19, MUTED, 'left', 204, 700);
  drawSwitch(x + 240, y + 64, 78, 42, on, disabled);
  buttons.push({ x:x, y:y, w:334, h:112, label:label,
    o:{ disabled: !!disabled, reason: reason }, cb: cb });
}

/* ----- file sao lưu: phong bì có tên game + dấu kiểm tra -----
   Dấu FNV-1a không phải khóa bí mật; nó chỉ để một file bị cắt cụt,
   hỏng khi chép hay sửa dở bị từ chối TRƯỚC khi đụng vào save thật. */
var PRE_IMPORT_KEY = 'cau-ca-chill-v1-truoc-nhap';
function backupChecksum(text) {
  var h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) {
    var n = text.charCodeAt(i);
    h ^= n & 255; h = Math.imul(h, 0x01000193);
    h ^= n >> 8; h = Math.imul(h, 0x01000193);
  }
  return ('0000000' + (h >>> 0).toString(16)).slice(-8);
}
function makeBackupText(now) {
  now = now || Date.now();
  var data = JSON.parse(L.serialize(S));
  return JSON.stringify({ game:'cau-ca-chill', backupVersion:1,
    exportedAt:new Date(now).toISOString(),
    checksum:backupChecksum(JSON.stringify(data)), save:data }, null, 2);
}
function backupFileName(now) {
  var d = new Date(now);
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return 'cau-ca-chill-save-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
    '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '.json';
}
function downloadBackup() {
  var now = Date.now();
  ensureAll(now); L.tick(S, now); save(true);    /* file là đúng giây này */
  var blob = new Blob([makeBackupText(now)], { type:'application/json' });
  var url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = backupFileName(now); a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  SND.play('claim');
  toast('Đã tải file save — cất ở nơi an toàn nhé');
}
function prepareImportedSave(data, now) {
  var st = L.deserialize(JSON.stringify(data), now);
  sanitizeSave(st);
  /* Mục lạ trong các danh sách phụ bị bỏ, không để một id cũ làm sập
     màn nhiệm vụ/shop sau khi nhập. */
  st.rods = st.rods.filter(function (id) {
    return L.RODS.some(function (r) { return r.id === id; }); });
  if (!st.rods.length) st.rods = ['tre'];
  if (st.rods.indexOf(st.rod) < 0) st.rods.push(st.rod);
  st.quests.ids = (st.quests.ids || []).filter(function (id) {
    return L.QUEST_POOL.some(function (q) { return q.id === id; }); });
  if (!st.quests.ids.length) st.quests.date = '';
  if (!Array.isArray(st.tank.decorOff)) st.tank.decorOff = [];
  if (!Array.isArray(st.tank.bgs)) st.tank.bgs = ['xanh'];
  if (!L.TANK_BGS.some(function (b) { return b.id === st.tank.bg; })) st.tank.bg = 'xanh';
  L.ensureQuests(st, now);
  L.ensureV8(st, now, Math.random);
  L.tick(st, now);                               /* như mở game: trần 8 giờ */
  return st;
}
function parseBackup(text) {
  function bad(message) { return { ok:false, message:message }; }
  if (typeof text !== 'string' || !text.length)
    return bad('File trống, không có tiến trình nào trong đó.');
  if (text.length > 2000000)
    return bad('File này quá lớn so với một file save của Câu Cá Chill.');
  var env;
  try { env = JSON.parse(text); } catch (e) {
    return bad('Không đọc được nội dung file. Có thể file bị cắt cụt khi tải hay chép.');
  }
  if (!env || typeof env !== 'object' || env.game !== 'cau-ca-chill' ||
      !env.save || typeof env.save !== 'object' || Array.isArray(env.save))
    return bad('Đây không phải file save của Câu Cá Chill.');
  if (env.backupVersion > 1 || env.save.version > 2)
    return bad('File save này từ một bản mới hơn. Cập nhật game rồi nhập lại nhé.');
  if (env.backupVersion !== 1 || typeof env.checksum !== 'string' ||
      env.checksum !== backupChecksum(JSON.stringify(env.save)))
    return bad('File đã hỏng hoặc bị sửa dở, nên game không dám nhập.');
  var d = env.save;
  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function arr(v, max) { return Array.isArray(v) && v.length <= max; }
  if (d.version !== 2 || !num(d.coins) || d.coins < 0 || !num(d.level) ||
      d.level < 1 || d.level > 999 || !num(d.exp) || !num(d.loc) ||
      d.loc < 0 || d.loc > 5 || !num(d.playSeconds) || !num(d.lastTick) ||
      typeof d.rod !== 'string' || typeof d.bait !== 'string' ||
      !arr(d.rods, 40) || !arr(d.basket, 1000) || !arr(d.corner, 60) ||
      !arr(d.claimedAch, 300) || !obj(d.upgrades) || !obj(d.collection) ||
      !obj(d.tank) || !obj(d.cat) || !obj(d.nets) || !obj(d.quests) ||
      !obj(d.daily) || !obj(d.settings) || !obj(d.stats) || !obj(d.v8) ||
      !arr(d.tank.fish, 1000) || !arr(d.tank.decor, 80) ||
      !num(d.tank.level) || !num(d.tank.food) || !num(d.tank.clean) ||
      !num(d.cat.bond) || !arr(d.quests.ids, 20) || !arr(d.quests.claimed, 20) ||
      Object.keys(d.collection).length > 200 ||
      !Object.keys(d.stats).every(function (k) {
        return num(d.stats[k]) || typeof d.stats[k] === 'string'; }) ||
      !Object.keys(d.upgrades).every(function (k) { return num(d.upgrades[k]); }) ||
      !Object.keys(d.collection).every(function (k) {
        return obj(d.collection[k]) && num(d.collection[k].n); }))
    return bad('Dữ liệu trong file thiếu một phần quan trọng, nên game không dám nhập.');
  try {
    var now = Date.now(), at = Date.parse(env.exportedAt);
    return { ok:true, candidate:prepareImportedSave(d, now),
             exportedAt:isFinite(at) ? at : null };
  } catch (e) {
    return bad('Không dựng lại được tiến trình từ file này.');
  }
}
function saveSummary(st) {
  return { level:st.level, coins:st.coins, loc:L.LOCATIONS[st.loc].name,
    species:Object.keys(st.collection).filter(function (k) {
      return st.collection[k] && st.collection[k].n > 0; }).length,
    caught:st.stats.caught || 0, tank:st.tank.fish.length };
}
function replaceState(st) {
  S = st;
  particles = []; floaters = []; toasts = []; transition = null;
  pendingLevel = null; pendingMap = null; offlineReport = null; ambientLoc = -1;
  displayedCoins = null; seenCoins = null; sceneKey = '';
  dropRecordCache(); dropGuestCache(); resetFishing();
  SND.setSettings(S.settings); syncScene(true);
}
function commitImport(m) {
  var before = L.serialize(S);
  try {
    localStorage.setItem(PRE_IMPORT_KEY, before);
    localStorage.setItem(SAVE_KEY, L.serialize(m.candidate));
  } catch (e) {
    modal = { type:'backupError',
      message:'Máy không ghi được tiến trình mới. Kiểm tra bộ nhớ trình duyệt rồi thử lại nhé.' };
    SND.play('denied'); return;
  }
  replaceState(m.candidate);
  screen = 'more'; ui.moreTab = 'caidat';
  modal = { type:'backupDone', before:before, summary:saveSummary(S) };
  SND.play('claim'); burst(W / 2, 430, 'spark', 24);
}
function readBackupFile(file) {
  if (!file) return;
  if (file.size > 2000000) {
    modal = { type:'backupError',
      message:'File này quá lớn so với một file save của Câu Cá Chill.' };
    SND.play('denied'); return;
  }
  function done(text) {
    var r = parseBackup(text);
    if (!r.ok) { modal = { type:'backupError', message:r.message }; SND.play('denied'); return; }
    modal = { type:'backupConfirm', candidate:r.candidate, exportedAt:r.exportedAt };
    SND.play('paper');
  }
  function failed() {
    modal = { type:'backupError', message:'Máy không đọc được file vừa chọn.' };
    SND.play('denied');
  }
  if (file.text) file.text().then(done, failed);
  else {
    var rd = new FileReader();
    rd.onload = function () { done(String(rd.result || '')); };
    rd.onerror = failed;
    rd.readAsText(file);
  }
}
function pickBackupFile() {
  var input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json';
  input.style.display = 'none';
  input.addEventListener('change', function () {
    var file = input.files && input.files[0];
    input.remove();
    readBackupFile(file);
  });
  document.body.appendChild(input);
  input.click();
}
function backupDateText(ms) {
  if (!ms) return 'Không rõ ngày sao lưu';
  var d = new Date(ms);
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return 'Sao lưu ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() +
    ' lúc ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
function drawBackupConfirm(m) {
  panel(46, 238, W - 92, 784, 34);
  drawSettingIcon('save', W / 2, 322);
  txt('Nhập file save này?', W / 2, 396, 38, INK, 'center', 900);
  fitTxt(backupDateText(m.exportedAt), W / 2, 438, 22, TEAL_D, 'center', 540, 800);
  [['ĐANG CHƠI', saveSummary(S), 76], ['TRONG FILE', saveSummary(m.candidate), 376]]
  .forEach(function (it) {
    var x = it[2], q = it[1];
    panel(x, 478, 268, 292, 22, it[0] === 'TRONG FILE' ? '#e4f4e8' : '#ffffff');
    txt(it[0], x + 134, 512, 21, it[0] === 'TRONG FILE' ? TEAL_D : '#8a5a12', 'center', 900);
    A.icon(c, 'title-medal', x + 134, 572, 82, { shadow:true });
    txt('' + q.level, x + 134, 560, q.level > 9 ? 30 : 36, '#6b4305', 'center', 900);
    fitTxt('Cấp ' + q.level + ' · ' + q.loc, x + 134, 630, 21, INK, 'center', 244, 900);
    fitTxt(fmt(q.coins) + ' xu', x + 134, 668, 22, '#8a5f08', 'center', 244, 900);
    fitTxt(q.species + '/72 loài · ' + fmt(q.caught) + ' cá', x + 134, 704, 20, MUTED, 'center', 244, 800);
    fitTxt(q.tank + ' cá trong bể', x + 134, 738, 20, MUTED, 'center', 244, 800);
  });
  wrap('Bản trong file sẽ thay tiến trình trên máy. Game giữ một bản dự phòng để bạn hoàn tác ngay sau khi nhập.',
    W / 2, 812, 540, 22, MUTED, 'center', 30, 700);
  btn(76, 902, 268, 78, 'Giữ bản hiện tại', function () {
    modal = null; SND.play('tap');
  }, { color:'#ffffff', textColor:TEAL_D, size:23 });
  btn(376, 902, 268, 78, 'Nhập file này', function () { commitImport(m); },
    { size:25, iconDraw:function (x, y) { drawSettingIcon('upload', x, y); }, iconSize:52 });
}
function drawBackupError(m) {
  panel(66, 386, W - 132, 470, 34);
  A.icon(c, 'warning', W / 2, 482, 118, { shadow:true });
  txt('Chưa nhập được', W / 2, 572, 38, INK, 'center', 900);
  wrap(m.message, W / 2, 632, 470, 24, MUTED, 'center', 33, 700);
  fitTxt('Tiến trình hiện tại vẫn nguyên vẹn.', W / 2, 724, 22, TEAL_D, 'center', 500, 900);
  btn(190, 762, 340, 72, 'Đã hiểu', function () { modal = null; SND.play('tap'); },
    { size:27, icon:'icons/check', iconSize:54 });
}
function drawBackupDone(m) {
  panel(66, 372, W - 132, 500, 34);
  A.icon(c, 'heart', W / 2, 468, 116, { shadow:true });
  txt('Đã nhập tiến trình', W / 2, 560, 38, INK, 'center', 900);
  fitTxt('Cấp ' + m.summary.level + ' · ' + m.summary.loc + ' · ' +
      m.summary.species + '/72 loài',
    W / 2, 612, 23, TEAL_D, 'center', 520, 900);
  wrap('Nếu chọn nhầm file, bấm Hoàn tác ngay bây giờ để về đúng bản vừa chơi.',
    W / 2, 666, 470, 23, MUTED, 'center', 32, 700);
  btn(96, 762, 240, 76, 'Hoàn tác', function () {
    var st;
    try { st = prepareImportedSave(JSON.parse(m.before), Date.now()); }
    catch (e) { toast('Không hoàn tác được — bản vừa nhập vẫn an toàn'); return; }
    try { localStorage.setItem(SAVE_KEY, L.serialize(st)); } catch (e) { /* giữ bản trong bộ nhớ */ }
    replaceState(st); screen = 'more'; ui.moreTab = 'caidat'; modal = null;
    SND.play('paper'); toast('Đã về tiến trình trước khi nhập');
  }, { color:'#ffffff', textColor:'#c94a4a', size:25 });
  btn(362, 762, 262, 76, 'Chơi tiếp', function () { modal = null; SND.play('tap'); },
    { size:27, icon:'icons/nav-fish', iconSize:58 });
}

/* ----- giới thiệu / credits / có gì mới ----- */
function drawAboutModal(m) {
  var page = m.page || 0;
  panel(36, 138, W - 72, 1004, 34);
  A.icon(c, 'heart', 100, 198, 74, { shadow:true });
  txt('Câu Cá Chill', 150, 190, 40, INK, 'left', 900);
  txt('Bản v8 · một bờ nước nhỏ để ngồi lại', 150, 230, 20, MUTED, 'left', 700);
  [['Giới thiệu', 0], ['Có gì mới ở v8', 1]].forEach(function (it, i) {
    btn(64 + i * 304, 258, 288, 62, it[0], function () {
      m.page = it[1]; SND.play('paper');
    }, { color:page === it[1] ? TEAL : '#ffffff',
         textColor:page === it[1] ? '#fff' : '#5a6b63', size:24 });
  });
  if (page === 0) {
    c.save(); A.rr(c, 64, 338, 592, 248, 24); c.clip();
    var bg = A.asset('ao');
    if (bg) A.drawCover(c, bg, 64, 338, 592, 248, 0.46);
    else { c.fillStyle = '#37b6c9'; R(64, 338, 592, 248); }
    ['ao10', 'ao8', 'ao2'].forEach(function (id, fi) {
      A.drawFish(c, L.SPECIES_BY_ID[id], '', 448 + fi * 66, 528 + fi * 22,
        96 - fi * 12, fi % 2 ? -1 : 1, T, { phase:fi * 2, water:true });
    });
    var dock = A.v3img('dock');
    if (dock) A.drawSpriteAt(c, dock, 52, 512, 372, 60);
    A.drawAnchored(c, 'prop-basket', 232, 526, 50, 0.5, 1.0);
    A.drawCat(c, 174, 524, 0.80, T, T < catHappyUntil);
    A.drawCharacter(c, 306, 524, 0.74, T, 'idle');
    A.drawAnchored(c, 'prop-bucket', 396, 528, 64, 0.5, 1.0);
    c.restore();
    A.pxFrame(c, 64, 338, 592, 248, 24, 'rgba(74,52,28,.85)', 4);
    wrap('Ngồi bên ao với mèo Mochi, câu cá theo giờ và thời tiết thật, nuôi một bể cá của riêng bạn. Không năng lượng, không quảng cáo — chỉ chill.',
      W / 2, 622, 580, 22, MUTED, 'center', 30, 700);
    [['location', '6 địa điểm'], ['fish', '72 loài cá'], ['nav-tank', 'Nuôi bể cá']]
    .forEach(function (it, i) {
      var x = 64 + i * 200;
      panel(x, 700, 188, 62, 16);
      A.icon(c, it[0], x + 28, 731, 44);
      fitTxt(it[1], x + 56, 732, 19, INK, 'left', 126, 900);
    });
    txt('CREDITS', 64, 800, 20, '#8a5a12', 'left', 900);
    [['nav-fish', 'Chơi và cân bằng', 'Câu cá, bể cá, đơn làng, Sổ Khách Quý'],
     ['palette', 'Tranh pixel và chữ', 'Nhân vật, 72 loài cá, giao diện, font vẽ riêng'],
     ['music', 'Âm thanh', 'Nhạc và tiếng nước tự tổng hợp ngay trong game'],
     ['cat', 'Cảm ơn bạn', 'Đã ngồi lại bên bờ nước này với Mochi']]
    .forEach(function (it, i) {
      var y = 842 + i * 62;
      A.icon(c, it[0], 96, y, 58, { shadow:true });
      txt(it[1], 142, y - 14, 23, INK, 'left', 900);
      fitTxt(it[2], 142, y + 16, 19, MUTED, 'left', 514, 700);
    });
    fitTxt('Save trên máy bạn, file sao lưu do bạn giữ.',
      W / 2, 1104, 19, TEAL_D, 'center', 600, 800);
  } else {
    var rows = [
      ['sparkles', 'Pixel toàn bộ', 'Tranh, nút và cả chữ cùng một lưới pixel, nét rõ trên điện thoại.'],
      ['location', 'Bản đồ và lịch bờ nước', 'Thấy trước giờ, mưa nắng, Mưa Cá và Trăng Tròn để chọn bờ câu.'],
      ['v8/icons/order-scroll', 'Làng chài sống động', 'Đơn làng, Chợ Sớm mỗi ngày, quà Mochi và Sổ Khách Quý tám đơn lớn.'],
      ['v8/icons/set-album', 'Sưu tầm dài hạn', '16 bộ, kỷ lục thật, nhật ký, danh hiệu, tuần lễ và bốn mùa.'],
      ['v8/icons/exhibition', 'Bể cá và chế độ ảnh', 'Ba tranh nền mới, triển lãm mỗi tuần, cá con có gen và chụp PNG.'],
      ['nav-settings', 'Chơi thoải mái hơn', 'Hướng dẫn từng bước, âm lượng riêng, tiết kiệm pin và sao lưu save.']
    ];
    rows.forEach(function (it, i) {
      var y = 338 + i * 120;
      panel(64, y, 592, 110, 20);
      A.drawImg(c, it[0].indexOf('/') >= 0 ? it[0] : 'icons/' + it[0],
        122, y + 55, 82, 82, { shadow:true });
      txt(it[1], 182, y + 30, 27, INK, 'left', 900);
      wrap(it[2], 182, y + 62, 446, 21, MUTED, 'left', 28, 700);
    });
    fitTxt('Save cũ vẫn còn nguyên — v8 chỉ bồi thêm bờ nước.',
      W / 2, 1104, 20, TEAL_D, 'center', 600, 900);
  }
  closeBtn(W - 134, 158);                        /* trên cùng */
}

function drawMoreSettings() {
  var y = HUD_H + 182, q = S.settings;
  volumeRow(y, 'music', 'Nhạc nền', 'Giai điệu và tiếng nước bên bờ', 'music', 'musicVol');
  volumeRow(y + 130, 'sound', 'Âm thanh', 'Quăng cần, cá cắn, xu leng keng', 'sfx', 'sfxVol');

  var fy = y + 260;
  panel(20, fy, W - 40, 118, 24);
  A.icon(c, 'sparkles', 72, fy + 32, 70, { shadow:true });
  txt('Hiệu ứng', 122, fy + 28, 28, INK, 'left', 900);
  fitTxt(!q.fx ? 'Không hạt, không chuyển cảnh'
      : q.reduceFx ? 'Ít hạt, bỏ chuyển cảnh và flash'
      : 'Hạt, xu bay và chuyển cảnh',
    680, fy + 30, 19, MUTED, 'right', 392, 700);
  [['Đủ', 'Hiệu ứng đủ', true, false],
   ['Giảm', 'Giảm hiệu ứng', true, true],
   ['Tắt', 'Tắt hiệu ứng', false, false]].forEach(function (it, i) {
    var on = q.fx === it[2] && (!q.fx || q.reduceFx === it[3]);
    var b = btn(36 + i * 220, fy + 54, 208, 52, it[0], function () {
      q.fx = it[2]; q.reduceFx = it[3]; SND.play('tap');
      if (q.fx) burst(W / 2, fy + 58, 'spark', 24);
      save();
    }, { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#5a6b63', size:24 });
    b.label = it[1];
  });

  var cy = y + 386, canBuzz = !!navigator.vibrate;
  settingCard(20, cy, 'vibrate', 'Rung',
    canBuzz ? 'Cá cắn + cảnh báo' : 'Máy này không có rung',
    q.vibrate, function () {
      q.vibrate = !q.vibrate; SND.play('tap');
      if (q.vibrate) buzz(24);
      save();
    }, !canBuzz, 'Trình duyệt này không cho game rung máy');
  settingCard(366, cy, 'battery', 'Tiết kiệm pin', '30 FPS ngoài kéo cá',
    q.battery, function () {
      q.battery = !q.battery; SND.play('tap'); save();
      toast(q.battery ? 'Tiết kiệm pin: 30 FPS ngoài lúc kéo cá'
                       : 'Đã tắt tiết kiệm pin');
    });

  var by = y + 506;
  panel(20, by, W - 40, 140, 24);
  drawSettingIcon('save', 68, by + 38);
  txt('Sao lưu tiến trình', 116, by + 30, 27, INK, 'left', 900);
  fitTxt('Một file giữ cá, xu, bể, sổ và cài đặt của bạn',
    116, by + 62, 19, MUTED, 'left', 564, 700);
  btn(36, by + 78, 316, 52, 'Tải file save', function () { downloadBackup(); },
    { color:'#e09a12', size:23,
      iconDraw:function (x, y2) { drawSettingIcon('download', x, y2); }, iconSize:48 });
  btn(368, by + 78, 316, 52, 'Nhập file save', function () { pickBackupFile(); },
    { color:'#1d86c9', size:23,
      iconDraw:function (x, y2) { drawSettingIcon('upload', x, y2); }, iconSize:48 });

  var ny = y + 654;
  btn(20, ny, 216, 72, 'Cách chơi', function () { modal = { type:'help' }; ui.helpPage = 0; },
    { size:22, icon:'icons/help', iconSize:52 });
  btn(252, ny, 216, 72, 'Bản đồ + lưới', function () {
    SND.play('paper'); modal = { type:'locations' };
  }, { color:'#1d86c9', size:22, icon:'icons/location', iconSize:52 });
  btn(484, ny, 216, 72, 'Lịch bờ nước', function () {
    SND.play('paper'); modal = { type:'calendar' };
  }, { color:'#ffffff', textColor:TEAL_D, size:22, icon:'icons/calendar', iconSize:52 });

  btn(20, ny + 80, 334, 72, 'Giới thiệu v8', function () {
    SND.play('paper'); modal = { type:'about', page:0 };
  }, { color:'#ffffff', textColor:TEAL_D, size:24, sub:'Credits và có gì mới',
       icon:'icons/heart', iconSize:56 });
  btn(366, ny + 80, 334, 72, 'Chơi lại từ đầu', function () { modal = { type:'reset' }; },
    { color:'#ffffff', textColor:'#c94a4a', size:24,
      stroke:'rgba(201,74,74,.55)', icon:'icons/trash', iconSize:54 });
  fitTxt('Tiến trình tự lưu trên máy này · Câu Cá Chill v8',
    W / 2, NAV_Y - 26, 19, MUTED, 'center', 680, 700);
}
function drawMore() {
  screenBg();
  heading('Thêm', L.titleOf(S) + ' · cấp ' + S.level + ' · hồ sơ và cài đặt', 'nav-settings');
  tabs([['hoso','Hồ sơ cần thủ','title-medal'],['caidat','Cài đặt','nav-settings']],
    ui.moreTab, HUD_H + 104, function (t) { ui.moreTab = t; SND.play('paper'); });
  if (ui.moreTab === 'caidat') drawMoreSettings();
  else drawProfile();
}

/* ---------------- Hộp thoại ---------------- */
function dim() { c.fillStyle = 'rgba(6,30,44,.62)'; R(0, 0, W, H); }
/* Nút X: vùng chạm 76x76, LUÔN gọi SAU CÙNG trong modal để vẽ trên cùng
   và thắng hit-order (hit() quét buttons từ cuối). */
function closeBtn(x, y) {
  return btn(x, y, 76, 76, 'Đóng', function () { modal = null; SND.play('tap'); },
    { color: '#ffffff', size: 30, r: 38, icon:'icons/close', iconSize:66, iconOnly:true });
}
function weatherIcon(e) {
  return e.weather === 'mua' ? 'rain' : e.weather === 'may' ? 'cloud' : e.night ? 'moon' : 'sun';
}
function weatherName(e) {
  return e.weather === 'nang' && e.night ? 'Trời quang' : L.WEATHER_NAME[e.weather];
}

/* ================================================================
   V8 đợt 7 — CHẾ ĐỘ ẢNH cảnh câu / bể cá
   Ẩn hẳn HUD, thanh điều hướng và mọi nút của màn chơi. Ảnh xem
   trước và PNG tải xuống đi qua ĐÚNG một hàm drawPhotoCard ở cùng
   cỡ 720px, cảnh giữ nguyên 720x824 và bể giữ 676x452 native x2
   nên không thu phóng thập phân, không chữ mịn, không nút lọt vào
   ảnh. "Giữ yên" đóng băng đúng khoảnh khắc (giờ, thời tiết, cá
   nền, cá bể, decor, điểm) thay vì chỉ dừng một phần hoạt ảnh.
   Không ghi gì vào save. Chia sẻ chỉ hiện khi máy thật sự nhận
   file; còn lại Tải PNG bằng Blob, hợp Chrome Android.
   ================================================================ */
function drawCameraIcon(cx, cy) {
  cx = snap2(cx); cy = snap2(cy);
  A.pxEllipse(c, cx, cy + 24, 30, 6, 'rgba(6,24,34,.38)');
  c.fillStyle = '#102b36'; R(cx - 16, cy - 28, 32, 12);          /* gù ngắm */
  c.fillStyle = '#102b36'; R(cx - 32, cy - 18, 64, 44);          /* thân ngoài */
  c.fillStyle = '#176276'; R(cx - 28, cy - 14, 56, 36);
  c.fillStyle = '#f3dfb8'; R(cx - 28, cy - 14, 56, 10);          /* nắp trên kem */
  c.fillStyle = '#c9973f'; R(cx - 28, cy - 6, 56, 4);
  c.fillStyle = '#123f4c'; R(cx - 12, cy - 24, 24, 10);
  c.fillStyle = '#7ff0d8'; R(cx - 6, cy - 22, 12, 6);            /* ô ngắm */
  c.fillStyle = '#e83a3a'; R(cx + 18, cy - 24, 12, 8);           /* nút bấm */
  c.fillStyle = '#c9973f'; R(cx - 28, cy - 22, 10, 6);
  c.fillStyle = '#102b36'; R(cx - 28, cy - 2, 10, 24);           /* tay cầm */
  c.fillStyle = '#0e8f7d'; R(cx - 24, cy + 2, 4, 16);
  c.fillStyle = '#fff3d9'; R(cx + 18, cy - 2, 10, 8);            /* đèn flash */
  c.fillStyle = '#f2b52e'; R(cx + 20, cy, 6, 4);
  A.circ(c, cx, cy + 8, 18, '#102b36');                          /* ống kính */
  A.circ(c, cx, cy + 8, 14, '#c9973f');
  A.circ(c, cx, cy + 8, 12, '#173a46');
  A.circ(c, cx, cy + 8, 8, '#1d86c9');
  A.circ(c, cx, cy + 8, 4, '#102b36');
  c.fillStyle = '#ffffff'; R(cx - 8, cy, 6, 4); R(cx + 4, cy + 14, 4, 4);
  c.fillStyle = 'rgba(255,255,255,.45)'; R(cx - 28, cy - 14, 56, 4);
  c.fillStyle = 'rgba(6,24,34,.35)'; R(cx - 28, cy + 18, 56, 4);
}
function photoEntryBtn(x, y, w, kind, label) {
  A.texture(c, 'wood-dark-teal', x, y, w, 78, 22, 'rgba(5,28,38,.25)');
  A.pxFrame(c, x + 2, y + 2, w - 4, 74, 21, '#7a5a36', 4);
  A.pxFrame(c, x + 6, y + 6, w - 12, 66, 18, 'rgba(240,215,170,.65)', 2);
  drawCameraIcon(x + w / 2, y + 30);
  txt('Ảnh', x + w / 2, y + 68, 19, '#fff3d9', 'center', 900);
  buttons.push({ x:x, y:y, w:w, h:78, label:label, o:{},
    cb: function () { openPhoto(kind); } });
}
function openPhoto(kind) {
  if (kind === 'scene' && !fishingFree()) return false;
  if (kind === 'scene') ensureAmbient();
  modal = { type:'photo', kind:kind, style:'postcard', frozen:false,
            moment:null, flashUntil:-9, at:T };
  photoMoment(modal);
  SND.play('paper');
  return true;
}
function photoMoment(m) {
  if (m.frozen && m.moment) return m.moment;
  var bg = L.TANK_BGS.filter(function (b) { return b.id === S.tank.bg; })[0] || L.TANK_BGS[0];
  var se = L.seasonInfo(S);
  m.moment = {
    t:T, at:Date.now(), env:Object.assign({}, env()), loc:S.loc,
    ambient:ambient.map(function (a) { return Object.assign({}, a); }),
    corner:S.corner.slice(), rodColor:L.rodOf(S).color,
    catHappy:T < catHappyUntil, happy:T < charHappyUntil,
    seasonName:se ? se.name : '', level:S.level, title:L.titleOf(S),
    tankBg:bg, tankLevel:S.tank.level, tankClean:S.tank.clean, foodFx:foodFx,
    decor:(L.displayedDecor ? L.displayedDecor(S) : S.tank.decor).slice(),
    tankFish:S.tank.fish.map(function (f) {
      return { sp:L.SPECIES_BY_ID[f.sp], variant:f.variant, sizeCm:f.size,
               name:f.name, growth:f.growth };
    }),
    tankScore:L.exhibitionInfo(S, Date.now()).score
  };
  return m.moment;
}
function photoCardSize(m) {
  var imgH = m.kind === 'tank' ? 660 : 824;
  return { w:720, h:imgH + (m.style === 'clean' ? 0 : 144), imgH:imgH };
}
function photoDate(ms) {
  var d = new Date(ms);
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
}
function photoEnvText(e) {
  var clock = e.night ? 'Ban đêm'
    : e.dusk ? (e.hour < 12 ? 'Bình minh' : 'Chiều tà') : 'Ban ngày';
  /* Có sự kiện thì sự kiện thay thời tiết: chú thích ảnh có thêm mùa ở
     trước, giữ cả bốn khúc là tràn thẻ đúng đêm Trăng Tròn nhiều mây. */
  return clock + ' · ' + (e.event && L.EVENT_INFO[e.event]
    ? L.EVENT_INFO[e.event].name.replace('!', '') : weatherName(e));
}
function drawPhotoImage(m, mom, x, y) {
  if (m.kind === 'scene') {
    c.save(); c.beginPath(); c.rect(x, y, 720, 824); c.clip();
    /* Cảnh gốc neo y=HUD_H, cá nền cũng ở hệ đó: dịch nguyên khối
       theo số chẵn thay vì tính lại từng tọa độ hay thu cảnh. */
    c.translate(x, y - HUD_H);
    A.drawScene(c, { x:0, y:HUD_H, w:W, h:824, loc:L.LOCATIONS[mom.loc],
      env:mom.env, t:mom.t, corner:mom.corner, rodColor:mom.rodColor,
      pose:mom.happy ? 'happy' : 'idle', phase:'idle', anim:null, catState:null,
      castU:0, phaseT:0, bend:0.12, ambient:mom.ambient,
      catHappy:mom.catHappy, bobber:null, fightFish:null });
    drawSeasonLayer(mom.env, mom.t);
    c.restore();
    return;
  }
  /* Góc bể trong nhà: tường teal sẫm, đèn lồng, sàn gỗ — bể giữ
     đúng 676x452 như màn chơi, không phóng to cho vừa khung. */
  A.texture(c, 'wood-dark-teal', x, y, 720, 660, 0, 'rgba(4,22,32,.30)');
  A.bands(c, x, y, 720, 592,
    ['rgba(24,74,88,.55)','rgba(17,62,76,.55)','rgba(12,48,62,.60)','rgba(9,38,52,.65)']);
  for (var i = 1; i < 8; i++) {
    c.fillStyle = 'rgba(5,24,34,.55)'; R(x + i * 90, y, 4, 592);
    c.fillStyle = 'rgba(190,235,225,.14)'; R(x + i * 90 + 4, y, 2, 592);
  }
  A.ditherEllipse(c, x + 360, y + 330, 350, 250, 'rgba(255,226,160,.20)', 1);
  A.drawImg(c, 'v8/season/lantern-garland', x + 360, y + 66, 304, 156);
  c.fillStyle = '#4a3218'; R(x, y + 584, 720, 10);
  A.texture(c, 'wood-light', x, y + 594, 720, 66, 0, 'rgba(70,42,18,.30)');
  c.fillStyle = 'rgba(255,232,180,.55)'; R(x, y + 594, 720, 4);
  for (i = 1; i < 6; i++) { c.fillStyle = 'rgba(70,42,18,.55)'; R(x + i * 120, y + 598, 4, 62); }
  A.pxEllipse(c, x + 360, y + 626, 320, 18, 'rgba(6,24,34,.35)');
  A.drawTank(c, { x:x + 22, y:y + 128, w:676, h:452, bg:mom.tankBg,
    decor:mom.decor, t:mom.t, clean:mom.tankClean, foodFx:mom.foodFx,
    fish:mom.tankFish });
}
function drawPhotoCard(m, x, y) {
  var mom = photoMoment(m), size = photoCardSize(m);
  drawPhotoImage(m, mom, x, y);
  if (m.style !== 'clean') {
    var cy = y + size.imgH, wood = m.style === 'wood';
    if (wood) A.texture(c, 'wood-dark-teal', x, cy, 720, 144, 0, 'rgba(5,28,38,.22)');
    else A.texture(c, 'paper-cream', x, cy, 720, 144, 0);
    c.fillStyle = '#c9973f'; R(x, cy, 720, 6);
    c.fillStyle = 'rgba(255,232,180,.85)'; R(x, cy, 720, 2);
    var ink = wood ? '#fff3d9' : INK;
    var sub = wood ? 'rgba(225,244,238,.92)' : MUTED;
    var accent = wood ? '#7ff0d8' : TEAL_D;
    if (m.kind === 'tank') {
      txt('Bể Cá Của Bạn', x + 40, cy + 40, 38, ink, 'left', 900);
      fitTxt(mom.tankBg.name + ' · ' + mom.tankFish.length + ' cá · ' +
          fmt(mom.tankScore) + ' điểm triển lãm',
        x + 40, cy + 80, 23, accent, 'left', 500, 800);
      fitTxt(photoDate(mom.at) + ' · Bể cấp ' + (mom.tankLevel + 1) + ' · ' +
          mom.decor.length + ' món đang bày',
        x + 40, cy + 114, 21, sub, 'left', 500, 700);
      A.drawImg(c, 'v8/icons/exhibition', x + 626, cy + 62, 96, 96, { shadow:true });
    } else {
      txt(L.LOCATIONS[mom.loc].name, x + 40, cy + 40, 38, ink, 'left', 900);
      fitTxt((mom.seasonName ? mom.seasonName + ' · ' : '') + photoEnvText(mom.env),
        x + 40, cy + 80, 23, accent, 'left', 500, 800);
      fitTxt(photoDate(mom.at) + ' · Cấp ' + mom.level + ' · ' + mom.title,
        x + 40, cy + 114, 21, sub, 'left', 500, 700);
      A.drawImg(c, 'v8/badges/set-' + L.LOCATIONS[mom.loc].id,
        x + 626, cy + 62, 104, 104, { shadow:true });
    }
    txt('Câu Cá Chill', x + 626, cy + 128, 18, wood ? '#ffe79a' : '#8a5f08', 'center', 900);
  }
  if (m.style === 'wood') {
    /* Khung gỗ phủ mép ảnh, không thu nhỏ tranh: 18px gỗ + nẹp vàng */
    A.texture(c, 'wood-light', x, y, 720, 18, 0, 'rgba(90,55,25,.20)');
    A.texture(c, 'wood-light', x, y + size.h - 18, 720, 18, 0, 'rgba(90,55,25,.20)');
    A.texture(c, 'wood-light', x, y, 18, size.h, 0, 'rgba(90,55,25,.20)');
    A.texture(c, 'wood-light', x + 702, y, 18, size.h, 0, 'rgba(90,55,25,.20)');
    A.pxFrame(c, x + 18, y + 18, 684, size.h - 36, 0, '#e8c47a', 4);
    A.pxFrame(c, x, y, 720, size.h, 0, '#4a3218', 4);
    [[x + 10, y + 10], [x + 710, y + 10],
     [x + 10, y + size.h - 10], [x + 710, y + size.h - 10]].forEach(function (n) {
      A.circ(c, n[0], n[1], 6, '#6e4328'); A.circ(c, n[0] - 2, n[1] - 2, 2, '#ffe08a');
    });
  }
  return size;
}
function renderPhotoCanvas(m) {
  var size = photoCardSize(m), cv = document.createElement('canvas');
  cv.width = size.w; cv.height = size.h;
  var main = c, logLen = textLog.length;
  c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  try { drawPhotoCard(m, 0, 0); }
  finally { c = main; textLog.length = logLen; }
  return cv;
}
function photoFileName(m) {
  var mom = photoMoment(m), d = new Date(mom.at);
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return 'cau-ca-chill-' + (m.kind === 'tank' ? 'be-ca' : L.LOCATIONS[mom.loc].id) +
    '-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
    '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '.png';
}
function photoBlob(m, cb) {
  var cv = renderPhotoCanvas(m);
  if (cv.toBlob) cv.toBlob(function (b) { cb(b, cv); }, 'image/png');
  else cb(null, cv);
}
function downloadPhoto(m) {
  if (S.settings.fx && !S.settings.reduceFx) m.flashUntil = T + 0.22;
  SND.play('plip');
  photoBlob(m, function (blob, cv) {
    var url = blob ? URL.createObjectURL(blob) : cv.toDataURL('image/png');
    var a = document.createElement('a');
    a.href = url; a.download = photoFileName(m); a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    if (blob) setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('Đã tải PNG ' + cv.width + 'x' + cv.height);
  });
}
var photoShareOK = null;
function canSharePhoto() {
  if (photoShareOK !== null) return photoShareOK;
  try {
    photoShareOK = !!(navigator.share && navigator.canShare && window.File &&
      navigator.canShare({ files:[new File(['x'], 'x.png', { type:'image/png' })] }));
  } catch (e) { photoShareOK = false; }
  return photoShareOK;
}
function sharePhoto(m) {
  if (S.settings.fx && !S.settings.reduceFx) m.flashUntil = T + 0.22;
  SND.play('plip');
  photoBlob(m, function (blob) {
    if (!blob) { downloadPhoto(m); return; }
    var file = new File([blob], photoFileName(m), { type:'image/png' });
    navigator.share({ files:[file], title:'Câu Cá Chill' }).catch(function (e) {
      if (!e || e.name !== 'AbortError') toast('Máy chưa chia sẻ được — bấm Tải PNG nhé');
    });
  });
}
function drawPhotoScreen(m) {
  A.texture(c, 'wood-dark-teal', 0, 0, W, H, 0, 'rgba(4,20,30,.38)');
  drawCameraIcon(48, 40);
  txt('Chế độ ảnh', 96, 30, 32, '#fff3d9', 'left', 900);
  fitTxt((m.kind === 'tank' ? 'Bể cá của bạn' : L.LOCATIONS[photoMoment(m).loc].name) +
      (m.frozen ? ' · đang giữ yên một khoảnh khắc' : ' · cảnh đang sống, chọn lúc đẹp nhé'),
    96, 64, 19, 'rgba(225,244,238,.90)', 'left', 520, 700);
  var size = photoCardSize(m);
  var y = 84 + snap2((980 - size.h) / 2);
  c.fillStyle = 'rgba(3,16,24,.55)'; R(0, y + size.h, W, 10);
  drawPhotoCard(m, 0, y);
  if (T < m.flashUntil) {
    c.save(); c.globalAlpha = 0.75; c.fillStyle = '#ffffff';
    R(0, y, size.w, size.h); c.restore();
  }
  c.fillStyle = '#c9973f'; R(0, 1064, W, 4);
  [['postcard', 'Bưu thiếp'], ['wood', 'Khung gỗ'], ['clean', 'Ảnh sạch']]
  .forEach(function (it, i) {
    var on = m.style === it[0];
    var b = btn(20 + i * 232, 1082, 216, 62, it[1], function () {
      m.style = it[0]; SND.play('tap');
    }, { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#5a6b63', size:24 });
    b.label = 'Kiểu ảnh ' + it[1];
  });
  var share = canSharePhoto();
  var freeze = btn(20, 1160, share ? 216 : 320, 80,
    m.frozen ? 'Chạy tiếp' : 'Giữ yên', function () {
      if (!m.frozen) photoMoment(m);
      m.frozen = !m.frozen; SND.play(m.frozen ? 'plip' : 'tap');
    }, { color:m.frozen ? '#bfe6da' : '#ffffff', textColor:TEAL_D, size:26,
         icon:'icons/clock', iconSize:52 });
  freeze.label = m.frozen ? 'Cho ảnh chạy tiếp' : 'Giữ yên khoảnh khắc';
  if (share) {
    var sh = btn(252, 1160, 216, 80, 'Chia sẻ', function () { sharePhoto(m); },
      { color:'#1d86c9', size:26, icon:'icons/heart', iconSize:50 });
    sh.label = 'Chia sẻ ảnh PNG';
  }
  var dl = btn(share ? 484 : 356, 1160, share ? 216 : 344, 80, 'Tải PNG',
    function () { downloadPhoto(m); },
    { color:'#f2b52e', textColor:'#6b4a05', size:28 });
  dl.label = 'Tải ảnh PNG';
  txt('PNG đúng ảnh đang xem · không nút, không thanh điều hướng',
    W / 2, 1264, 19, 'rgba(225,244,238,.82)', 'center', 700);
  closeBtn(W - 84, 4);
}
function drawMapModal() {
  /* Tranh làng chài một tấm 720x1040 đúng lưới x2; ghim theo tọa độ
     MANIFEST, chạm ghim xem thẻ chi tiết ở đáy (đi câu / lưới / kiểu
     lưới), cờ = nơi của tuần, kính lúp = manh mối, huy hiệu mùa = nơi
     đẹp của mùa. Không tint toàn bản đồ. */
  var MAP_Y = 72;
  A.texture(c, 'wood-dark-teal', 0, 0, W, MAP_Y, 0, 'rgba(5,28,38,.25)');
  A.icon(c, 'location', 44, 36, 58, { shadow:true });
  txt('Bản đồ bờ nước', 82, 30, 32, '#fff3d9', 'left', 900);
  fitTxt('Chạm ghim để xem nơi · lưới ' + L.netsPlaced(S) + '/' + L.netsOwned(S),
    82, 60, 18, 'rgba(225,244,238,.88)', 'left', 470, 700);
  A.drawAnchored(c, 'v8/map/village-map', 0, MAP_Y, 1040, 0, 0);
  A.drawImg(c, 'v8/map/compass', 664, MAP_Y + 980, 92, 92, { shadow:true });
  var PINS = [[270,920],[134,234],[544,484],[248,578],[584,904],[494,202]];
  if (ui.mapLoc === null || ui.mapLoc === undefined) ui.mapLoc = S.loc;
  var clue = L.clueInfo(S, env()), se = L.seasonInfo(S);
  var tmap = L.treasureMapInfo(S);
  L.LOCATIONS.forEach(function (loc, i) {
    var px = PINS[i][0], py = MAP_Y + PINS[i][1];
    var unlocked = L.locUnlocked(S, i), on = S.loc === i, sel = ui.mapLoc === i;
    var net = S.nets[i];
    if (V8().weekly.featured === i)
      A.drawAnchored(c, 'v8/map/flag-featured', px - 52, py + 4, 92, 0.5, 1.0, { shadow:true });
    if (sel) {
      A.pxEllipse(c, px, py + 4, 58, 16, 'rgba(255,231,154,.85)');
      A.pxEllipse(c, px, py + 4, 44, 11, 'rgba(201,151,63,.9)');
    }
    A.drawAnchored(c, 'v8/map/' + (on ? 'pin-current' : unlocked ? 'pin-open' : 'pin-locked'),
      px, py, sel ? 98 : 86, 0.5, 0.98, { shadow:true });
    if (clue.clue && clue.loc === i) {
      A.circ(c, px + 42, py - 78, 26, '#123f4c');
      A.pxEllipse(c, px + 42, py - 78, 26, 26, '#e8c47a', true);
      A.drawImg(c, 'v8/icons/clue', px + 42, py - 78, 46, 46);
    }
    if (se && se.locs.indexOf(i) >= 0)
      A.drawImg(c, SEASON_ICON[se.id], px - 44, py - 82, 48, 48, { shadow:true });
    if (tmap.target === i) {   /* rương kho báu đợt 14, không trùng kính lúp/lưới */
      A.circ(c, px - 44, py - 28, 27, '#123f4c');
      A.pxEllipse(c, px - 44, py - 28, 27, 27, '#f2b52e', true);
      A.item(c, 'treasure', px - 44, py - 28, 50, 50);
    }
    if (net && net.fish.length) {
      A.circ(c, px + 38, py - 28, 19, '#e83a3a');
      txt('' + net.fish.length, px + 38, py - 27, 20, '#ffffff', 'center', 900);
    } else if (net) {
      A.drawImg(c, NET_MODE_ICON[L.netModeOf(net)], px + 40, py - 24, 44, 44, { shadow:true });
    }
    var label = loc.name + (on ? ' · đang câu' : unlocked ? '' : ' · cấp ' + loc.level);
    var lw = Math.min(264, PF.measure(label, 20, 800) + 30);
    var lx = L.clamp(px - lw / 2, 6, W - lw - 6), ly = py + 10;
    c.fillStyle = sel ? '#0a6e61' : 'rgba(10,38,50,.94)';
    A.rr(c, lx, ly, lw, 40, 12); c.fill();
    A.pxFrame(c, lx + 1, ly + 1, lw - 2, 38, 11, sel ? '#ffe79a' : '#c9973f', 2.4);
    fitTxt(label, lx + lw / 2, ly + 21, 20, '#fff3d9', 'center', lw - 12, 800);
    buttons.push({ x:L.clamp(px - 78, 0, W - 156), y:py - 108, w:156, h:162,
      label:'Bản đồ: ' + loc.name, o:{},
      cb:(function (idx) { return function () { ui.mapLoc = idx; SND.play('tap'); }; })(i) });
  });
  /* Thẻ chi tiết một nơi */
  var i = ui.mapLoc, loc = L.LOCATIONS[i], unlocked = L.locUnlocked(S, i);
  var net = S.nets[i], seen = locSeen(i), dy = MAP_Y + 1040;
  A.texture(c, 'wood-dark-teal', 0, dy, W, H - dy, 0, 'rgba(5,28,38,.30)');
  c.fillStyle = '#c9973f'; R(0, dy, W, 4);
  A.drawImg(c, 'v8/badges/set-' + loc.id, 58, dy + 58, 96, 96, { shadow:true });
  fitTxt(loc.name, 116, dy + 34, 30, '#fff3d9', 'left', 220, 900);
  fitTxt(unlocked ? 'Cá ' + priceMulText(loc.priceMul) + ' · sổ ' + seen + '/12 loài'
                  : 'Cấp ' + loc.level + ' · ' + fmt(expToLevel(loc.level)) + ' EXP',
    116, dy + 68, 19, 'rgba(225,244,238,.92)', 'left', 234, 700);
  A.drawPxBar(c, 116, dy + 88, 210, 14,
    unlocked ? seen / 12 : expProgressToLevel(loc.level), '#f2b52e', '#0a2432');
  var notes = [];
  if (V8().weekly.featured === i) notes.push('nơi của tuần');
  if (clue.clue && clue.loc === i) notes.push('manh mối ở đây');
  if (tmap.target === i) notes.push('kho báu ' + tmap.dig + '/' + tmap.digNeed + ' cá');
  if (se && se.locs.indexOf(i) >= 0) notes.push('đẹp nhất mùa này');
  if (net) notes.push(L.NET_MODES[L.netModeOf(net)].name.toLowerCase());
  wrap(notes.length ? notes.join(' · ') : loc.desc, 24, dy + 130, 318, 18,
    'rgba(255,231,154,.95)', 'left', 26, 700);
  if (!unlocked) {
    var lb = btn(356, dy + 24, 344, 66, 'Mở ở cấp ' + loc.level, function () {
      SND.play('denied');
      toast('Còn ' + fmt(expToLevel(loc.level)) + ' EXP nữa là tới ' + loc.name);
    }, { color:'#8d7a63', size:25, icon:'icons/lock', iconSize:54 });
    lb.label = 'Khóa: ' + loc.name;
    fitTxt(notes.length ? loc.desc : 'Câu thêm để mở nơi này',
      356, dy + 126, 19, 'rgba(225,244,238,.85)', 'left', 344, 700);
  } else {
    var go = btn(356, dy + 16, 168, 62, S.loc === i ? 'Đang câu' : 'Đến câu', function () {
      travelTo(i);
    }, { color: S.loc === i ? '#bfe6da' : TEAL, textColor: S.loc === i ? TEAL_D : '#fff',
         size:23, icon:'icons/nav-fish', iconSize:52 });
    go.label = 'Đến ' + loc.name;
    var nb = btn(532, dy + 16, 172, 62,
      !net ? 'Đặt lưới' : net.fish.length ? 'Thu ' + net.fish.length + ' cá!' : 'Lưới chờ cá',
      function () {
        if (!net) {
          if (L.placeNet(S, i, Date.now())) { toast('Đã đặt lưới ở ' + loc.name); SND.play('netPlace'); }
          else { SND.play('denied'); toast('Hết lưới — mua thêm ở Shop, mục Nâng cấp'); }
        } else if (net.fish.length) {
          var r = L.collectNet(S, i, Date.now()); SND.play('netCollect', { n:r.n }); dropRecordCache();
          toast('Thu lưới ' + loc.name + ': ' + r.n + ' cá' +
            (r.coins ? ' + ' + fmt(r.coins) + ' xu (giỏ đầy)' : ''));
        } else { SND.play('netEmpty'); toast(L.NET_MODES[L.netModeOf(net)].desc); }
        save();
      }, { color: net && net.fish.length ? '#e09a12' : '#ffffff',
           textColor: net && net.fish.length ? '#fff' : TEAL_D, size:22,
           icon: NET_MODE_ICON[net ? L.netModeOf(net) : 'thuong'], iconSize:50 });
    nb.label = 'Lưới ' + loc.name + ': ' + nb.label;
    /* Kiểu lưới: có lưới thì đổi thật, chưa có thì đặt luôn kiểu đó */
    [['thuong','Thường'],['to','Cá to'],['dem','Cá đêm']].forEach(function (it, k) {
      var active = net && L.netModeOf(net) === it[0];
      var mb = btn(356 + k * 118, dy + 90, 110, 58, it[1], function () {
        if (!S.nets[i]) {
          if (L.placeNet(S, i, Date.now(), it[0])) {
            SND.play('netPlace'); toast('Đã đặt ' + L.NET_MODES[it[0]].name + ' ở ' + loc.name);
          } else { SND.play('denied'); toast('Hết lưới — mua thêm ở Shop, mục Nâng cấp'); }
        } else {
          var r = L.setNetMode(S, i, it[0], Date.now());
          if (r.ok) { SND.play('netPlace');
            toast(L.NET_MODES[it[0]].name + ' — ' + L.NET_MODES[it[0]].desc); }
          else toast(r.why);
        }
        save(true);
      }, { color: active ? '#f2b52e' : 'rgba(255,255,255,.92)',
           textColor: active ? '#6b4a05' : TEAL_D, size:19,
           icon: NET_MODE_ICON[it[0]], iconSize:42 });
      mb.label = 'Kiểu lưới ' + it[0] + ' ' + loc.name;
    });
  }
  closeBtn(W - 88, 2);   /* trên cùng */
}

/* Bảng Chợ Sớm: chỉ loài của nơi ĐÃ MỞ. Nơi chợ đông chưa mở được
   nói như một tin làng kèm cấp mở, không có nút chạy theo; người mới
   vẫn luôn có loài +20% ở nơi của mình. Không dự báo ngày mai. */
function drawMarketModal() {
  var now = Date.now(), board = L.marketBoard(S, now);
  var high = board.high.filter(function (x) { return x.unlocked; });
  var low = board.low.filter(function (x) { return x.unlocked; });
  var basket = L.marketBasketSummary(S, now);
  var lowH = low.length ? low.length * 68 : 56;
  var panelH = 120 + 102 + 34 + high.length * 80 + 18 + 34 + lowH + 18 + 82 + 16 + 72 + 28;
  var y0 = Math.round((H - panelH) / 2 / 2) * 2;
  panel(28, y0, 664, panelH, 34);
  A.drawImg(c, 'v8/icons/morning-market', 94, y0 + 62, 104, 104, { shadow:true });
  txt('Chợ Sớm', 164, y0 + 48, 40, INK, 'left', 900);
  fitTxt('Giá bán thẳng · ' + marketDateText(board),
    164, y0 + 90, 20, MUTED, 'left', 410, 700);

  var fy = y0 + 120, featured = board.featuredLocation;
  A.pxRect(c, 52, fy, 616, 84, '#123f4c');
  A.pxFrame(c, 52, fy, 616, 84, 14, '#e8c47a', 4);
  A.drawImg(c, 'v8/icons/price-board', 102, fy + 42, 78, 78);
  fitTxt(featured.location.name + ' chợ đông', 154, fy + 30, 27,
    '#fff3d9', 'left', 322, 900);
  fitTxt(featured.unlocked ? '+5% mọi cá của nơi này'
                           : 'Mở ở cấp ' + featured.location.level,
    154, fy + 62, 19, 'rgba(225,244,238,.90)', 'left', 322, 700);
  if (featured.unlocked) {
    var here = S.loc === featured.loc;
    var fb = btn(492, fy + 14, 152, 56, here ? 'Đang ở đây' : 'Đến câu', function () {
      if (here) { modal = null; goScreen('fish'); SND.play('tap'); }
      else travelTo(featured.loc, ' — chợ đông +5%');
    }, { color:here ? '#bfe6da' : '#f2b52e', textColor:here ? TEAL_D : '#6b4a05', size:22 });
    fb.label = 'Chợ Sớm: nơi chợ đông ' + featured.location.name;
  } else A.icon(c, 'lock', 616, fy + 42, 58, { shadow:true });

  function fishBox(sp, x, y, w, h) {
    var loc = L.LOCATIONS[sp.loc];
    c.save(); A.rr(c, x, y, w, h, 12); c.clip();
    A.bands(c, x, y, w, h, loc.water);
    A.dither(c, x, y + h - 12, w, 12, 'rgba(5,26,40,.35)', 1);
    A.drawFish(c, sp, '', x + w / 2, y + h / 2, w - 12, 1, 0,
      { phase:sp.index, maxH:h - 8, noShadow:true });
    c.restore();
    A.pxFrame(c, x, y, w, h, 12, 'rgba(74,52,28,.75)', 3);
  }
  function percentPill(entry, x, y) {
    var label = entry.protected ? 'GIỮ GIÁ' : marketPercentText(entry.percent);
    var w = entry.protected ? 112 : 92;
    c.fillStyle = entry.protected ? '#176276'
      : entry.percent > 0 ? '#0a6e61' : '#c94a4a';
    A.rr(c, x, y - 19, w, 38, 10); c.fill();
    A.pxFrame(c, x + 1, y - 18, w - 2, 36, 9, '#e8c47a', 2);
    txt(label, x + w / 2, y + 1, entry.protected ? 18 : 24,
      '#ffffff', 'center', 900);
  }

  var y = fy + 102;
  txt('CÁ ĐƯỢC GIÁ HÔM NAY', 56, y + 16, 18, '#8a5a12', 'left', 900);
  fitTxt('chạm một hàng để đến câu', 664, y + 16, 18, MUTED, 'right', 300, 700);
  y += 34;
  high.forEach(function (entry, i) {
    var ry = y + i * 80, sp = entry.species, current = S.loc === entry.loc;
    panel(52, ry, 616, 72, 18, current ? '#e2f6ef' : '#ffffff');
    fishBox(sp, 66, ry + 8, 132, 56);
    fitTxt(entry.location.name + ' · ' +
        (entry.locationBonus ? 'chợ đông' : L.RARITIES[sp.rarity].name),
      216, ry + 20, 18, TEAL_D, 'left', 292, 700);
    fitTxt(sp.name, 216, ry + 50, 25, INK, 'left', 292, 900);
    percentPill(entry, 522, ry + 36);
    A.icon(c, 'arrow-right', 640, ry + 36, 36);
    btn(52, ry, 616, 72,
      'Chợ Sớm: đến ' + entry.location.name + ' câu ' + sp.name,
      function () {
        if (current) { modal = null; goScreen('fish'); SND.play('tap'); }
        else travelTo(entry.loc, ' — ' + sp.name + ' ' +
          marketPercentText(entry.percent));
      }, { invisible:true });
  });
  y += high.length * 80 + 18;
  txt('CHỢ ĐANG NHIỀU', 56, y + 16, 18, '#8a5a12', 'left', 900);
  fitTxt(board.protected ? 'cấp dưới 6 được giữ giá' : 'chỉ vài loài thường',
    664, y + 16, 18, MUTED, 'right', 330, 700);
  y += 34;
  if (!low.length) {
    A.pxRect(c, 52, y, 616, 48, 'rgba(14,143,125,.14)');
    A.pxFrame(c, 52, y, 616, 48, 10, 'rgba(10,110,97,.45)', 2);
    fitTxt('Nơi đã mở hôm nay không có loài giảm giá',
      W / 2, y + 25, 19, TEAL_D, 'center', 580, 700);
  }
  low.forEach(function (entry, i) {
    var ry = y + i * 68, sp = entry.species;
    panel(52, ry, 616, 60, 16);
    fishBox(sp, 66, ry + 8, 108, 44);
    fitTxt(sp.name, 192, ry + 20, 22, INK, 'left', 316, 900);
    fitTxt(entry.location.name + ' · ' + L.RARITIES[sp.rarity].name,
      192, ry + 47, 17, MUTED, 'left', 316, 700);
    percentPill(entry, entry.protected ? 522 : 542, ry + 30);
  });
  y += lowH + 18;
  panel(52, y, 616, 82, 18, '#fff6df');
  A.drawImg(c, 'v8/icons/price-board', 100, y + 41, 68, 68);
  fitTxt(basket.n
      ? 'Giỏ ' + basket.n + ' con · chợ ' +
        (basket.delta ? marketDeltaText(basket.delta) : 'đúng giá gốc')
      : board.protected ? 'Cấp dưới 6 không bị giảm giá'
                        : 'Chỉ tính khi bán thẳng',
    148, y + 28, 21, INK, 'left', 500, 800);
  fitTxt(basket.n
      ? basket.bonusCount + ' được giá · ' + basket.discountCount +
        ' giảm · đơn giữ giá gốc'
      : 'Đơn, Khách Quý và kỷ lục giữ giá gốc',
    148, y + 58, 18, MUTED, 'left', 500, 700);
  y += 98;
  btn(52, y, 300, 72, 'Mở giỏ cá', function () {
    modal = null; goScreen('basket'); SND.play('page');
  }, { color:'#e09a12', size:25, icon:'icons/nav-basket', iconSize:60 });
  btn(368, y, 300, 72, 'Ra câu ngay', function () {
    modal = null; goScreen('fish'); SND.play('splash');
  }, { size:25, icon:'icons/nav-fish', iconSize:60 });
  closeBtn(W - 122, y0 + 16);
}

function drawCalendarModal() {
  var info = calendarInfo(), e = info.env;
  panel(32, 76, 656, 1128, 32);
  A.icon(c, 'calendar', 88, 132, 70, { shadow:true });
  txt('Lịch bờ nước', 134, 122, 38, INK, 'left', 900);
  fitTxt('Tính thẳng từ đồng hồ game', 134, 164, 21, MUTED, 'left', 440, 700);

  panel(56, 188, 608, 196, 24);
  A.drawBadge(c, info.phase.icon, 118, 252, 96, '#c9973f', e.night ? '#1c2b57' : '#123d4a');
  txt(gameClock(e.hour), 184, 234, 60, INK, 'left', 900);
  txt(info.phase.name + (e.night ? ' · cá đêm đang ra' : ''), 188, 290, 23, TEAL_D, 'left', 900);
  fitTxt('1 ngày = 8 phút thật', 640, 222, 20, MUTED, 'right', 220, 700);
  fitTxt('Thời tiết đổi 3 phút', 640, 250, 20, MUTED, 'right', 220, 700);
  var bx = 84, bw = 552;
  [[0,5.5,'#1c2b57'],[5.5,7.5,'#e8935a'],[7.5,17,'#4fb6d9'],[17,19,'#c96a7d'],[19,24,'#1c2b57']]
    .forEach(function (seg) {
      A.pxRect(c, bx + bw * seg[0] / 24, 318, bw * (seg[1] - seg[0]) / 24, 30, seg[2]);
    });
  A.dither(c, bx, 336, bw, 12, 'rgba(5,26,40,.35)', 1);
  A.pxFrame(c, bx, 318, bw, 30, 8, 'rgba(74,52,28,.85)', 4);
  var mx = bx + bw * e.hour / 24;
  A.pxRect(c, mx - 3, 308, 6, 50, '#ffffff');
  A.pxRect(c, mx - 1, 308, 2, 50, '#e83a3a');
  A.circ(c, mx, 304, 9, '#e83a3a'); A.circ(c, mx, 304, 4, '#ffe79a');
  [0,6,12,18,24].forEach(function (h) {
    txt(h + 'h', bx + bw * h / 24, 368, 18, MUTED, h === 0 ? 'left' : h === 24 ? 'right' : 'center', 800);
  });

  panel(56, 400, 608, 232, 24);
  txt('NGAY BÂY GIỜ', 84, 428, 18, '#8a5a12', 'left', 900);
  A.icon(c, weatherIcon(e), 118, 482, 94, { shadow:true });
  txt(weatherName(e), 182, 462, 35, INK, 'left', 900);
  fitTxt('Đổi sau ' + countdownText(e.weatherEnds - info.now) +
    ' · tiếp: ' + weatherName(info.nextWeather), 182, 500, 21, MUTED, 'left', 466, 700);
  A.pxRect(c, 76, 518, 568, 46, e.event ? '#123f4c' : 'rgba(122,90,54,.16)');
  A.pxFrame(c, 76, 518, 568, 46, 10, e.event ? '#e8c47a' : 'rgba(122,90,54,.45)', 2);
  if (e.event) {
    A.icon(c, e.event === 'muaca' ? 'fish-rain' : 'full-moon', 108, 541, 52);
    fitTxt(L.EVENT_INFO[e.event].name + ' ' + L.EVENT_INFO[e.event].desc,
      142, 542, 22, '#ffe79a', 'left', 498, 900);
  } else {
    A.icon(c, 'sparkles', 108, 541, 44);
    fitTxt('Chưa có sự kiện — chờ mưa hoặc đêm trăng',
      142, 542, 20, MUTED, 'left', 498, 700);
  }
  txt('Cá hiếm +' + Math.round(info.rareTotal * 100) + '%', 84, 584, 27, TEAL_D, 'left', 900);
  var parts = [];
  if (info.rareWeather) parts.push('trời +' + Math.round(info.rareWeather * 100) + '%');
  if (info.rareNight) parts.push('đêm +' + Math.round(info.rareNight * 100) + '%');
  if (info.rareEvent) parts.push('sự kiện +' + Math.round(info.rareEvent * 100) + '%');
  if (e.weather === 'mua') parts.push('cắn nhanh hơn');
  fitTxt(parts.length ? parts.join(' · ') : 'Trời yên — mưa và đêm mới nhiều cá quý',
    84, 612, 19, MUTED, 'left', 564, 700);

  panel(56, 640, 608, 196, 24);
  txt('SẮP TỚI', 84, 668, 18, '#8a5a12', 'left', 900);
  var rows = [];
  if (info.nextPhase) rows.push([info.nextPhase.phase.icon,
    info.nextPhase.phase.name + ' ' + gameClock(info.nextPhase.env.hour) +
      (info.nextPhase.env.night ? ' · cá đêm' : ''),
    info.nextPhase.at - info.now]);
  rows.push([weatherIcon(info.nextWeather), 'Thời tiết: ' + weatherName(info.nextWeather),
    e.weatherEnds - info.now]);
  if (info.eventChange) rows.push([
    (e.event || info.eventChange.env.event) === 'muaca' ? 'fish-rain' : 'full-moon',
    e.event ? L.EVENT_INFO[e.event].name + ' kết thúc'
            : L.EVENT_INFO[info.eventChange.env.event].name + ' bắt đầu',
    info.eventChange.at - info.now]);
  rows.forEach(function (r, i) {
    var ry = 706 + i * 46;
    if (i) A.pxRect(c, 84, ry - 23, 552, 2, 'rgba(122,90,54,.25)');
    A.icon(c, r[0], 108, ry, 50);
    fitTxt(r[1], 144, ry, 23, INK, 'left', 292, 800);
    fitTxt('sau ' + countdownText(r[2]), 644, ry, 21, TEAL_D, 'right', 204, 700);
  });

  panel(56, 852, 608, 206, 24);
  txt('MƯA NẮNG TIẾP THEO', 84, 880, 18, '#8a5a12', 'left', 900);
  info.slots.forEach(function (slot, i) {
    var x = 72 + i * 148;
    A.pxRect(c, x, 902, 136, 132, i === 0 ? '#123f4c' : 'rgba(122,90,54,.14)');
    A.pxFrame(c, x, 902, 136, 132, 12, i === 0 ? '#e8c47a' : 'rgba(122,90,54,.50)', i === 0 ? 4 : 2);
    fitTxt(i === 0 ? 'BÂY GIỜ' : 'SAU ' + Math.max(1, Math.round((slot.start - info.now) / 60000)) + ' PHÚT',
      x + 68, 922, 17, i === 0 ? '#ffe79a' : MUTED, 'center', 130, 700);
    A.icon(c, weatherIcon(slot.env), x + 68, 958, 58, { shadow:true });
    fitTxt(weatherName(slot.env), x + 68, 994, 20, i === 0 ? '#ffffff' : INK, 'center', 130, 700);
    var slotEvent = i === 0 && e.event ? e.event : slot.events[0];
    fitTxt(slotEvent ? L.EVENT_INFO[slotEvent].name
        : i === 0 ? 'tới ' + gameClock(L.envAt(slot.end + 1).hour)
                  : 'từ ' + gameClock(slot.env.hour),
      x + 68, 1018, 17, slotEvent ? '#e09a12' : i === 0 ? '#bfe6da' : MUTED, 'center', 130, 700);
  });
  btn(56, 1074, 192, 68, 'Mở bản đồ', function () {
    SND.play('paper'); modal = { type:'locations' };
  }, { color:'#1d86c9', size:22, icon:'icons/location', iconSize:48 });
  var marketCal = btn(264, 1074, 192, 68, 'Chợ Sớm', function () {
    SND.play('paper'); modal = { type:'market' };
  }, { color:'#e09a12', size:22, icon:'v8/icons/price-board', iconSize:52 });
  marketCal.label = 'Chợ Sớm hôm nay';
  btn(472, 1074, 192, 68, 'Ra câu ngay', function () {
    modal = null; goScreen('fish'); SND.play('splash');
  }, { size:22, icon:'icons/nav-fish', iconSize:48 });
  closeBtn(W - 126, 90);
}

function drawSellBasketModal(m) {
  var commonMode = m.mode === 'common', now = Date.now();
  var entries = commonMode ? commonBasketEntries(now) : basketEntries('gia', now);
  var kept = basketEntries('moi', now).filter(function (e) { return !!e.keep; });
  var summary = L.marketSummary(S, entries.map(function (e) { return e.f; }), now);
  var total = summary.total;
  var rows = Math.min(5, entries.length), hasMore = entries.length > 5;
  var listBottom = rows ? 336 + (rows - 1) * 62 + 34 + (hasMore ? 38 : 0) : 390;
  var keptY = listBottom + 18, btnY = keptY + 74, panelH = btnY + 78 + 38;
  var y0 = Math.round((H - panelH) / 2);
  panel(48, y0, 624, panelH, 34);
  A.icon(c, 'coin-pouch', 112, y0 + 74, 84, { shadow:true });
  txt(commonMode ? 'Bán cá thường?' : 'Bán hết cả giỏ?', 168, y0 + 60, 36, INK, 'left', 900);
  fitTxt(commonMode ? 'Chỉ cá Thường + Khá, không biển GIỮ'
                    : 'Cả cá biển GIỮ cũng đi theo mẻ này',
    168, y0 + 102, 21, commonMode ? MUTED : '#c94a4a', 'left', 404, 700);
  A.pxRect(c, 72, y0 + 132, 576, 78, '#123f4c');
  A.pxFrame(c, 72, y0 + 132, 576, 78, 14, '#e8c47a', 4);
  txt(entries.length + ' con', 112, y0 + 172, 34, '#ffffff', 'left', 900);
  A.icon(c, 'coin', 392, y0 + 171, 58);
  fitTxt('+' + fmt(total) + ' xu', 620, y0 + 172, 38, '#ffe79a', 'right', 200, 900);
  A.pxRect(c, 72, y0 + 222, 576, 72,
    summary.delta < 0 ? 'rgba(201,74,74,.13)' : 'rgba(14,143,125,.15)');
  A.pxFrame(c, 72, y0 + 222, 576, 72, 12,
    summary.delta < 0 ? 'rgba(201,74,74,.50)' : 'rgba(10,110,97,.50)', 2);
  A.drawImg(c, 'v8/icons/price-board', 112, y0 + 258, 66, 66);
  fitTxt('Chợ Sớm ' + (summary.delta ? marketDeltaText(summary.delta) : 'đúng giá gốc'),
    152, y0 + 246, 22, summary.delta < 0 ? '#c94a4a' : TEAL_D, 'left', 480, 900);
  fitTxt('Gốc ' + fmt(summary.baseTotal) + ' xu · ' + summary.bonusCount +
      ' được giá · ' + summary.discountCount + ' giảm',
    152, y0 + 276, 18, MUTED, 'left', 480, 700);
  if (!entries.length)
    txt('Không còn con nào để bán trong mẻ này', W / 2, y0 + 348, 25, MUTED, 'center', 800);
  entries.slice(0, 5).forEach(function (e, i) {
    var ry = y0 + 336 + i * 62;
    if (i) A.pxRect(c, 84, ry - 31, 552, 2, 'rgba(122,90,54,.25)');
    A.drawFish(c, e.sp, e.f.variant, 116, ry, 92, 1, T,
      { phase:e.sp.index, maxH:52, noShadow:true });
    fitTxt(e.sp.name, 176, ry - 10, 22, INK, 'left', 292, 900);
    fitTxt((e.keep ? 'GIỮ ' + e.keep.label : L.RARITIES[e.sp.rarity].name) +
      ' · ' + e.f.size + ' cm', 176, ry + 18, 18,
      e.keep ? '#c94a4a' : MUTED, 'left', 300, 700);
    var hasTag = !!marketTagText(e.market);
    fitTxt(fmt(e.price) + ' xu', 636, ry + (hasTag ? -15 : 0), 22,
      '#8a5f08', 'right', 160, 900);
    if (hasTag) drawMarketTag(e.market, 636, ry + 17, 'right');
  });
  if (hasMore)
    txt('và ' + (entries.length - 5) + ' con nữa trong mẻ này',
      W / 2, y0 + listBottom - 18, 20, MUTED, 'center', 800);
  var rareN = kept.filter(function (e) { return e.keep.code === 'hiem' || e.keep.code === 'bien-the'; }).length;
  var newN = kept.filter(function (e) { return e.keep.code === 'moi'; }).length;
  var recN = kept.filter(function (e) { return e.keep.code === 'ky-luc'; }).length;
  A.pxRect(c, 72, y0 + keptY, 576, 52, commonMode ? 'rgba(14,143,125,.16)' : 'rgba(201,74,74,.14)');
  A.pxFrame(c, 72, y0 + keptY, 576, 52, 10, commonMode ? 'rgba(10,110,97,.55)' : 'rgba(201,74,74,.55)', 2);
  A.icon(c, commonMode ? 'check' : 'warning', 104, y0 + keptY + 26, 44);
  fitTxt(kept.length
      ? (commonMode ? 'Giữ lại ' : 'Trong mẻ có ') + kept.length + ' quý: ' +
        rareN + ' hiếm · ' + newN + ' mới · ' + recN + ' kỷ lục'
      : 'Giỏ không có con quý nào cần giữ',
    136, y0 + keptY + 27, 20, commonMode ? TEAL_D : '#c94a4a', 'left', 500, 700);
  btn(82, y0 + btnY, 240, 78, 'Thôi, giữ lại', function () { modal = null; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:25 });
  btn(342, y0 + btnY, 296, 78, 'Bán ' + entries.length + ' con', function () {
    if (!entries.length) { modal = null; return; }
    /* Không dùng now/idx của khung vẽ: bấm qua nửa đêm vẫn đúng bảng
       mới, và cá được tìm lại theo chính con đã hiện trong hộp. */
    var at = Date.now(), coins = 0, n = 0;
    if (commonMode) {
      entries.forEach(function (e) {
        var j = S.basket.indexOf(e.f);
        if (j >= 0) { coins += L.sellBasketAt(S, j, at); n++; }
      });
    } else { var sold = L.sellAll(S, at); coins = sold.coins; n = sold.n; }
    modal = null; ui.basketPage = 0; SND.play('coins');
    toast('Đã bán ' + n + ' cá, nhận ' + fmt(coins) + ' xu' +
      (commonMode && kept.length ? ' · giữ ' + kept.length + ' con quý' : ''));
    save(true);
  }, { color:commonMode ? '#e09a12' : '#c94a4a', size:27, icon:'icons/coin-pouch', iconSize:62,
       disabled:!entries.length, reason:'Không còn cá để bán' });
  closeBtn(W - 142, y0 + 16);
}
function drawTankFishModal(m) {
  var f = m.fish, idx = S.tank.fish.indexOf(f);
  panel(48, 140, 624, 940, 34);
  A.icon(c, 'nav-tank', 104, 196, 66, { shadow:true });
  txt('Cá trong bể', 150, 196, 34, INK, 'left', 900);
  if (!f || idx < 0) {
    txt('Con này không còn trong bể nữa', W / 2, 560, 26, MUTED, 'center', 800);
    btn(210, 630, 300, 72, 'Về bể cá', function () { modal = null; }, { size:26 });
    closeBtn(W - 142, 156);
    return;
  }
  var sp = L.SPECIES_BY_ID[f.sp], rec = S.collection[f.sp] || {};
  var market = L.marketPriceInfo(S, f, Date.now());
  waterInset(76, 238, 568, 280, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
  c.save(); A.rr(c, 76, 238, 568, 280, 24); c.clip();
  A.drawAnchored(c, 'tank-rong', 132, 522, 164, 0.5, 1.0);
  A.drawAnchored(c, 'tank-sanh', 596, 522, 92, 0.5, 1.0);
  A.drawFish(c, sp, f.variant, W / 2, 382 + Math.sin(T * 2.2) * 7, 392, 1, T,
    { phase:sp.index, maxH:232, glow:sp.rarity >= 2 });
  c.restore();
  if (f.name) {
    A.pxRect(c, 96, 258, 190, 42, '#123f4c');
    A.pxFrame(c, 96, 258, 190, 42, 10, '#e8c47a', 2);
    A.icon(c, 'pencil', 122, 279, 36);
    fitTxt(f.name, 148, 280, 22, '#ffe79a', 'left', 128, 900);
  }
  if (marketTagText(market)) drawMarketTag(market, 624, 279, 'right');
  fitTxt((f.name ? f.name + ' · ' : '') + sp.name, W / 2, 562, 40, INK, 'center', 560, 900);
  rarityPill(sp, f.variant, W / 2, 608, 'center');
  [['ruler', f.size + ' cm'], ['scale', f.kg + ' kg'],
   ['sprout', '+' + Math.round((f.growth || 0) * 100) + '% lớn'],
   ['coin', fmt(market ? market.price : L.baseSellPrice(S, f)) + ' xu']].forEach(function (it, i) {
    var x = 68 + i * 150;
    A.pxRect(c, x, 642, 144, 66, 'rgba(122,90,54,.14)');
    A.pxFrame(c, x, 642, 144, 66, 10, 'rgba(122,90,54,.45)', 2);
    A.icon(c, it[0], x + 72, 664, 42);
    fitTxt(it[1], x + 72, 694, 20, '#40544e', 'center', 138, 900);
  });
  if (f.trait || f.gen) {
    if (f.trait) A.drawImg(c, 'v8/traits/' + f.trait, 104, 736, 58, 58);
    fitTxt((f.trait ? L.FISH_TRAITS[f.trait].name + ' · ' + L.FISH_TRAITS[f.trait].desc : 'Cá con') +
      (f.gen ? ' · đời ' + f.gen : ''), 140, 736, 22, '#7a4a9e', 'left', 500, 800);
  }
  A.icon(c, 'location', 104, 778, 46);
  fitTxt('Quê nhà: ' + L.LOCATIONS[sp.loc].name + (sp.night ? ' · loài hay ra ban đêm' : ''),
    140, 778, 23, INK, 'left', 500, 800);
  A.icon(c, 'nav-collection', 104, 818, 46);
  fitTxt(rec.n ? 'Sổ: gặp ' + rec.n + ' lần · to nhất ' + rec.best + ' cm'
               : 'Sổ cá: bé này chưa có dòng riêng',
    140, 818, 23, INK, 'left', 500, 800);
  btn(72, 856, 178, 80, 'Đặt tên', function () {
    var old = f.name, name = old;
    for (var i = 0; i < 8 && name === old; i++) name = L.renameFish(S, idx, Math.random);
    SND.play('tap'); hearts(W / 2, 360);
    toast('Từ nay bé tên là "' + name + '"'); save();
  }, { size:24, icon:'icons/pencil', iconSize:54 });
  btn(262, 856, 178, 80, 'Về giỏ', function () {
    if (L.basketFull(S)) {
      SND.play('denied');
      toast('Giỏ đầy ' + L.basketCap(S.upgrades.basket) + ' con — bán bớt trước nhé');
      return;
    }
    S.tank.fish.splice(idx, 1); S.basket.push(f); modal = null;
    SND.play('splash'); toast((f.name || sp.name) + ' đã về giỏ cá'); save(true);
  }, { color:'#1d86c9', size:24, icon:'icons/nav-basket', iconSize:58 });
  btn(452, 856, 196, 80, 'Bán ' + fmt(market ? market.price : L.baseSellPrice(S, f)) + ' xu', function () {
    var j = S.tank.fish.indexOf(f); if (j < 0) { modal = null; return; }
    var p = L.sellTankAt(S, j, Date.now()); modal = null; SND.play('coins');
    toast('Đã bán ' + (f.name || sp.name) + ' · +' + fmt(p) + ' xu'); save(true);
  }, { color:'#e09a12', size:23, icon:'icons/coin-pouch', iconSize:56 });
  fitTxt(market && market.percent
      ? 'Giá gốc ' + fmt(market.basePrice) + ' xu · chợ ' + marketDeltaText(market.delta)
      : 'Cá no bụng, bể sạch sẽ lớn dần mỗi ngày',
    W / 2, 968, 20, MUTED, 'center', 580, 700);
  closeBtn(W - 142, 156);   /* trên cùng, sau mọi nút của thẻ cá */
}

function drawCatGiftModal(m) {
  var r = m.gift;
  panel(66, 330, W - 132, 560, 34);
  A.drawImg(c, 'v8/props/cat-cushion', W / 2 - 120, 560, 220, 176);
  A.drawCat(c, W / 2 - 120, 566, 1.05, T, true);
  A.drawImg(c, 'v8/icons/mochi-gift', W / 2 + 130, 480, 180, 180, { shadow:true });
  A.drawImg(c, 'v8/props/cat-feather-wand', W / 2 + 230, 580, 120, 108);
  txt('Quà của Mochi', W / 2, 640, 42, INK, 'center', 900);
  wrap(r.text + '.', W / 2, 700, 500, 25, MUTED, 'center', 34, 700);
  fitTxt((r.coins || r.shells ? rewardText(r.coins, r.shells, r.exp)
        : '+' + r.exp + ' EXP') + ' · thân ' + r.bond + '/100',
    W / 2, 784, 24, '#8a5f08', 'center', 520, 900);
  btn(180, 816, 360, 68, 'Cảm ơn Mochi!', function () { modal = null; SND.play('purr'); },
    { size:27, icon:'v8/icons/cat-toy', iconSize:62 });
}
function drawReputationModal(m) {
  panel(66, 320, W - 132, 580, 34);
  A.drawImg(c, 'v8/icons/reputation', W / 2, 470, 210, 210, { shadow:true });
  txt('UY TÍN CẤP ' + m.rep.level + '!', W / 2, 612, 42, INK, 'center', 900);
  fitTxt(m.rep.name, W / 2, 664, 32, TEAL_D, 'center', 540, 900);
  var perks = [];
  if (m.rep.level >= 4) perks.push('4 ô đơn trên bảng làng');
  if (m.rep.coinBonus) perks.push('tiền đơn +' + Math.round(m.rep.coinBonus * 100) + '%');
  if (m.rep.shellBonus) perks.push('mỗi đơn thêm 1 vỏ sò');
  perks.push(m.rep.rerollsPerDay + ' lượt đổi đơn mỗi ngày');
  wrap(perks.join(' · ') + '.', W / 2, 726, 500, 23, MUTED, 'center', 32, 700);
  fitTxt('Đơn vừa giao: ' + rewardText(m.order.coins, m.order.shells, m.order.exp),
    W / 2, 800, 22, '#8a5f08', 'center', 540, 800);
  btn(180, 824, 360, 68, 'Cả làng tin cậy!', function () { modal = null; SND.play('tap'); },
    { size:26, icon:'v8/icons/order-crate', iconSize:62 });
}
/* ---------------- Kế hoạch bể (đợt 16) ----------------
   Một hộp trong màn bể sẵn có, không tab/màn mới: việc tiếp theo,
   cặp hoặc ứng viên nhân giống gần nhất, triển lãm và xu chờ. Mọi
   số/chữ điều kiện lấy từ L.tankPlan; app chỉ vẽ và nối nút vào đúng
   hàm cũ (cho ăn, vệ sinh, thu xu, nâng bể, thả cá, đi nơi câu). */
var lastTankPlanLayout = null;
function tankPlanAction(a) {
  if (!a) return;
  if (a.kind === 'feed') {
    if (L.feedTank(S)) { foodFx = 1; SND.play('feed'); toast('Cá ăn ngon lành'); }
    else { SND.play('denied'); toast(S.coins < 20 ? 'Không đủ 20 xu' : 'Cá đang no rồi'); }
    save(); return;
  }
  if (a.kind === 'clean') {
    if (L.cleanTank(S)) { SND.play('splash'); toast('Bể trong veo rồi'); }
    else toast('Bể đang sạch mà');
    save(); return;
  }
  if (a.kind === 'collect') {
    var n = L.collectTank(S);
    if (n) { SND.play('coins'); toast('Bể cá tặng bạn ' + fmt(n) + ' xu'); }
    save(); return;
  }
  if (a.kind === 'upgrade') {
    if (L.upgradeTank(S)) { SND.play('claim'); toast('Bể rộng hơn rồi'); }
    else { SND.play('denied'); toast('Chưa đủ xu nâng bể'); }
    save(); return;
  }
  if (a.kind === 'toTank' || a.kind === 'toTankPair') {
    /* Tìm lại đúng con đã hiện trong kế hoạch, không tin chỉ số cũ. */
    var moved = 0;
    (a.fishes || [a.fish]).forEach(function (f) {
      var j = S.basket.indexOf(f);
      if (j >= 0 && L.toTank(S, j)) moved++;
    });
    if (moved) { SND.play('splash'); toast(moved > 1 ? 'Đã thả cả cặp vào bể' : 'Đã thả vào bể'); }
    else { SND.play('denied'); toast('Bể đầy hoặc cá không còn trong giỏ'); }
    save(true); return;
  }
  if (a.kind === 'breed') { SND.play('paper'); modal = { type:'breed', at:T }; return; }
  if (a.kind === 'travel') { travelTo(a.loc); return; }
  modal = null; SND.play('page');
  if (a.kind === 'exhibition') { ui.tankTab = 'trienlam'; goScreen('tank'); }
  else if (a.kind === 'tankFish') { ui.tankTab = 'ca'; goScreen('tank'); }
  else if (a.kind === 'basket') goScreen('basket');
  else goScreen('fish');
}
function tankPlanFishMeta(f) {
  return (f.variant === 'vang' ? 'Vàng' : f.variant === 'cauvong' ? 'Cầu Vồng' : 'Thường') +
    (f.gen ? ' · đời ' + f.gen : '') +
    (f.trait && L.FISH_TRAITS[f.trait] ? ' · ' + L.FISH_TRAITS[f.trait].name
      : ' · ' + f.size + ' cm');
}
function tankPlanSlot(x, y, sp, f, tag, flip) {
  waterInset(x, y, 272, 112, L.LOCATIONS[sp.loc].id);
  c.save(); A.rr(c, x, y, 272, 112, 18); c.clip();
  if (f) A.drawFish(c, sp, f.variant, x + 136, y + 62, 218, flip, T,
    { phase:sp.index + (flip < 0 ? 3 : 0), maxH:102, glow:!!f.variant });
  else A.drawFish(c, sp, '', x + 136, y + 62, 218, flip, T,
    { silhouette:'#0c1f2c', phase:sp.index + 3, maxH:102, noShadow:true });
  c.restore();
  if (f && f.trait && L.FISH_TRAITS[f.trait])
    A.drawImg(c, 'v8/traits/' + f.trait, x + 238, y + 34, 56, 56);
  var tw = PF.measure(tag, 18, 900) + 20;
  A.pxRect(c, x + 10, y + 10, tw, 32, f ? '#123f4c' : '#6b4a05');
  A.pxFrame(c, x + 10, y + 10, tw, 32, 8, '#e8c47a', 2);
  txt(tag, x + 10 + tw / 2, y + 27, 18, '#ffe79a', 'center', 900);
  fitTxt(f ? (f.name || 'Chưa đặt tên') : 'Bạn còn thiếu',
    x + 136, y + 136, 22, INK, 'center', 288, 900);
  fitTxt(f ? tankPlanFishMeta(f) : 'Chưa có con này',
    x + 136, y + 162, 19, MUTED, 'center', 288, 700);
}
function drawTankPlanModal() {
  var plan = L.tankPlan(S, Date.now()), exh = plan.exhibition;
  panel(28, 84, 664, 1112, 34);
  A.icon(c, 'nav-tank', 92, 148, 80, { shadow:true });
  txt('Kế hoạch bể', 148, 132, 38, INK, 'left', 900);
  fitTxt(plan.count + '/' + plan.cap + ' con · vui ' + plan.happy +
      '/100 · ~' + fmt(plan.income) + ' xu/giờ',
    148, 176, 20, MUTED, 'left', 424, 700);

  panel(52, 210, 616, 240, 24, '#fff6df');
  txt('VIỆC TIẾP THEO', 76, 238, 18, '#8a5a12', 'left', 900);
  fitTxt(plan.next.title, 76, 276, 29, INK, 'left', 568, 900);
  wrap(plan.next.text, 76, 318, 568, 22, '#33475a', 'left', 30, 700);
  var nextBtn = btn(340, 386, 304, 54, plan.next.action.label, function () {
    tankPlanAction(plan.next.action);
  }, { size:23, icon:'icons/arrow-right', iconSize:42 });
  nextBtn.label = 'Kế hoạch tiếp: ' + plan.next.action.label;

  panel(52, 466, 616, 452, 24);
  txt('NHÂN GIỐNG', 76, 492, 18, '#8a5a12', 'left', 900);
  fitTxt(plan.pair
      ? (plan.chosen ? 'Cặp bạn đã chọn' : 'Tự động: đời cao nhất') +
        (plan.pairs.length > 1 ? ' · ' + plan.pairs.length + ' cặp' : '')
      : plan.candidate ? 'Ứng viên gần nhất' : 'Chưa có cặp',
    644, 492, 19, '#7a4a9e', 'right', 360, 800);
  var sp = plan.pair ? plan.pair.species
    : plan.candidate ? plan.candidate.species : null;
  if (sp) {
    var slots;
    if (plan.pair) slots = [[plan.pair.parents[0], 'TRONG BỂ'], [plan.pair.parents[1], 'TRONG BỂ']];
    else if (plan.candidate.kind === 'gio-ghep')
      slots = [[plan.candidate.tankFish, 'TRONG BỂ'], [plan.candidate.basketFish, 'TRONG GIỎ']];
    else if (plan.candidate.kind === 'gio-cap')
      slots = [[plan.candidate.parents[0], 'TRONG GIỎ'], [plan.candidate.parents[1], 'TRONG GIỎ']];
    else if (plan.candidate.kind === 'gio-mot')
      slots = [[plan.candidate.basketFish, 'TRONG GIỎ'], [null, 'CÒN THIẾU']];
    else slots = [[plan.candidate.tankFish, 'TRONG BỂ'], [null, 'CÒN THIẾU']];
    fitTxt(sp.name, W / 2, 522, 25, INK, 'center', 568, 900);
    tankPlanSlot(76, 542, sp, slots[0][0], slots[0][1], 1);
    tankPlanSlot(372, 542, sp, slots[1][0], slots[1][1], -1);
    A.icon(c, 'heart', W / 2, 598, 54, { shadow:true });
  } else {
    A.drawImg(c, 'v8/icons/tank-theme', W / 2, 594, 150, 150);
    txt(plan.count ? 'Chưa loài nào có hai con' : 'Bể chưa có cá',
      W / 2, 690, 24, INK, 'center', 900);
  }
  if (plan.forecast) {
    fitTxt(plan.forecast.text, W / 2, 740, 22, '#8a5f08', 'center', 568, 900);
    fitTxt(plan.forecast.traitText, W / 2, 770, 20, MUTED, 'center', 568, 700);
  } else if (plan.candidate) {
    fitTxt('Quê nhà: ' + plan.candidate.location.name +
        (sp.night && plan.candidate.location.kind !== 'moon' ? ' · loài hay ra ban đêm' : '') +
        (plan.candidate.unlocked ? '' : ' · mở ở cấp ' + plan.candidate.location.level),
      W / 2, 740, 22, TEAL_D, 'center', 568, 900);
    fitTxt('Hai cá cùng loài, chừa 1 chỗ, vui 60 và sạch 55 là đủ.',
      W / 2, 770, 20, MUTED, 'center', 568, 700);
  }
  wrap(plan.status, W / 2, 802, 568, 21, '#33475a', 'center', 28, 800);

  var defs = [];
  if (plan.pair) {
    if (!plan.chosen) defs.push({ label:'Chọn cặp này', color:'#ffffff', textColor:TEAL_D,
      cb:function () {
        var r = L.chooseBreedSpecies(S, plan.pair.sp);
        SND.play(r.ok ? 'paper' : 'denied');
        toast(r.ok ? 'Đã chọn cặp ' + plan.pair.species.name : r.why); save(true);
      } });
    if (plan.pairs.length > 1) defs.push({ label:'Cặp khác', color:'#ffffff', textColor:TEAL_D,
      cb:function () {
        var i = plan.pairs.map(function (x) { return x.sp; }).indexOf(plan.pair.sp);
        var nx = plan.pairs[(i + 1) % plan.pairs.length];
        var r = L.chooseBreedSpecies(S, nx.sp);
        SND.play(r.ok ? 'paper' : 'denied');
        toast(r.ok ? 'Đã chọn cặp ' + nx.species.name : r.why); save(true);
      } });
    if (plan.chosen) defs.push({ label:'Tự động', color:'#ffffff', textColor:TEAL_D,
      cb:function () { L.clearBreedChoice(S); SND.play('paper');
        toast('Lại tự động chọn cặp đời cao nhất'); save(true); } });
    defs.push({ label:'Nhân giống', color:'#b06df0',
      cb:function () { tankPlanAction(plan.breedAction); } });
  } else {
    defs.push({ label:plan.breedAction.label, color:TEAL,
      cb:function () { tankPlanAction(plan.breedAction); } });
    if (plan.candidate && plan.candidate.pinable)
      defs.push({ label:'Ghim loài này', color:'#e09a12', cb:function () {
        var r = L.pinSpecies(S, plan.candidate.species.id);
        SND.play('paper'); toast(r.ok ? 'Đã ghim trong Sổ Cá' : r.why); save(true);
      } });
  }
  var bw = (568 - (defs.length - 1) * 12) / defs.length;
  defs.forEach(function (d, i) {
    var b = btn(76 + i * (bw + 12), 854, bw, 54, d.label, d.cb,
      { color:d.color, textColor:d.textColor, size:22 });
    b.label = 'Kế hoạch nhân giống: ' + d.label;
  });

  panel(52, 934, 616, 138, 24);
  A.drawImg(c, 'v8/icons/exhibition', 104, 1002, 92, 92, { shadow:true });
  txt('TRIỂN LÃM TUẦN NÀY', 164, 962, 18, '#8a5a12', 'left', 900);
  var tierShort = ['Xinh','Đẹp','Ấn Tượng','H.Thoại','Ánh Trăng','Nhớ Tên'];
  fitTxt(fmt(exh.score) + ' điểm' + (exh.tier ? ' · ' + tierShort[exh.tier - 1] : ''),
    164, 996, 27, INK, 'left', 308, 900);
  fitTxt(exh.canClaim ? 'Có thưởng đang chờ nhận'
      : exh.next ? 'Còn ' + fmt(plan.exhibitionNeed) + ' điểm tới ' + tierShort[exh.tier]
      : 'Bậc cao nhất rồi',
    164, 1028, 19, MUTED, 'left', 308, 700);
  bar(164, 1044, 300, 15, exh.next ? exh.score / exh.next.score : 1, '#f2b52e');
  var exhBtn = btn(484, 970, 160, 64, 'Triển lãm', function () {
    tankPlanAction({ kind:'exhibition' });
  }, { color:'#f2b52e', textColor:'#6b4a05', size:23 });
  exhBtn.label = 'Kế hoạch bể: mở triển lãm';

  if (plan.pending > 0) {
    var coinBtn = btn(52, 1092, 616, 64,
      'Thu ' + fmt(plan.pending) + ' xu đang chờ trong bể', function () {
        tankPlanAction({ kind:'collect' });
      }, { color:'#e09a12', size:25, icon:'icons/coin-pouch', iconSize:58 });
    coinBtn.label = 'Kế hoạch bể: thu xu';
  } else {
    fitTxt('Chưa có xu chờ · bể sinh ~' + fmt(plan.income) + ' xu mỗi giờ',
      W / 2, 1124, 21, MUTED, 'center', 600, 800);
  }
  var xBtn = closeBtn(W - 142, 98);   /* trên cùng, sau mọi nút */
  lastTankPlanLayout = { plan:plan, panel:{ x:28, y:84, w:664, h:1112 },
    close:{ x:xBtn.x, y:xBtn.y, w:xBtn.w, h:xBtn.h } };
}
function drawBreedModal() {
  panel(46, 220, W - 92, 760, 34);
  A.drawImg(c, 'v8/icons/fish-gen', 112, 292, 92, 92, { shadow:true });
  txt('Nhân giống cá', 172, 280, 38, INK, 'left', 900);
  txt(V8().breedSpecies ? 'Cặp bạn đã chọn trong Kế hoạch bể'
      : 'Cá con có tính cách thật và đời gen tăng dần', 172, 322, 20, MUTED, 'left', 700);
  var pv = L.breedPreview(S), cd = S.tank.breedReady - Date.now();
  if (!pv) {
    A.drawImg(c, 'v8/icons/tank-theme', W / 2, 480, 180, 180);
    wrap('Chưa có cặp nào. Chừa một chỗ trong bể và giữ hai cá cùng loài, cho bể no, sạch và vui là cá con sẽ tới.',
      W / 2, 620, 520, 24, MUTED, 'center', 34, 700);
    btn(150, 760, 420, 76, 'Mở Kế hoạch bể', function () {
      SND.play('paper'); modal = { type:'tankPlan', at:T };
    }, { size:26, icon:'icons/calendar', iconSize:62 });
    closeBtn(W - 142, 238); return;
  }
  pv.parents.forEach(function (f, i) {
    var x = 76 + i * 310;
    waterInset(x, 368, 262, 170, L.LOCATIONS[pv.species.loc].id);
    c.save(); A.rr(c, x, 368, 262, 170, 18); c.clip();
    A.drawFish(c, pv.species, f.variant, x + 131, 458, 220, i ? -1 : 1, T,
      { phase:pv.species.index + i * 3, maxH:150, glow:!!f.variant });
    c.restore();
    if (f.trait) A.drawImg(c, 'v8/traits/' + f.trait, x + 36, 400, 62, 62);
    fitTxt((f.name || pv.species.name) + (f.gen ? ' · đời ' + f.gen : ''),
      x + 131, 566, 21, INK, 'center', 260, 800);
    fitTxt((f.variant === 'vang' ? 'Cá Vàng' : f.variant === 'cauvong' ? 'Cầu Vồng' : 'Cá thường') +
      (f.trait ? ' · ' + L.FISH_TRAITS[f.trait].name : ''),
      x + 131, 594, 19, MUTED, 'center', 260, 700);
  });
  A.icon(c, 'heart', W / 2, 452, 72, { shadow:true });
  panel(76, 626, W - 152, 150, 22, '#fff6df');
  fitTxt('Bé ' + pv.species.name + ' đời ' + pv.generation, W / 2, 662, 30, INK, 'center', 540, 900);
  txt('Vàng ' + Math.round(pv.chances.vang * 1000) / 10 + '% · Cầu Vồng ' +
      Math.round(pv.chances.cauvong * 1000) / 10 + '%', W / 2, 706, 23, '#8a5f08', 'center', 900);
  wrap(pv.traits.length
      ? 'Dễ thừa hưởng tính cách bố mẹ: ' +
        pv.traits.map(function (t) { return L.FISH_TRAITS[t].name; }).join(', ') + '.'
      : 'Tính cách bé sẽ là Khỏe, Lấp Lánh, Lớn Nhanh hoặc Hiền.',
    W / 2, 744, 520, 20, MUTED, 'center', 27, 700);
  var b = btn(130, 812, 460, 84, cd > 0 ? 'Nghỉ thêm ' + Math.ceil(cd / 60000) + ' phút' : 'Đón cá con nào!',
    function () {
      var r = L.breed(S, Date.now(), Math.random);
      if (!r.ok) { SND.play('denied'); toast(r.why); return; }
      dropRecordCache(); SND.play('breed'); hearts(W / 2, 460);
      modal = { type:'baby', fish:r.fish, at:T }; save(true);
    }, { color:'#b06df0', size:28, icon:'v8/icons/fish-gen', iconSize:68,
         disabled: cd > 0, reason:'Cá đang nghỉ, lát nữa quay lại nhé' });
  b.label = 'Xác nhận nhân giống';
  closeBtn(W - 142, 238);
}
function drawBabyModal(m) {
  var f = m.fish, sp = L.SPECIES_BY_ID[f.sp];
  panel(66, 300, W - 132, 620, 34);
  waterInset(96, 336, W - 192, 250, L.LOCATIONS[sp.loc].id);
  c.save(); A.rr(c, 96, 336, W - 192, 250, 24); c.clip();
  A.drawAnchored(c, 'tank-rong', 150, 590, 150, 0.5, 1.0);
  A.drawFish(c, sp, f.variant, W / 2, 468, 280, 1, T, { phase:sp.index, maxH:200, glow:!!f.variant });
  c.restore();
  if (f.trait) A.drawImg(c, 'v8/traits/' + f.trait, W / 2 + 196, 380, 92, 92, { shadow:true });
  txt('Cá con chào đời!', W / 2, 640, 40, INK, 'center', 900);
  fitTxt(sp.name + (f.gen ? ' · đời ' + f.gen : '') +
    (f.variant === 'vang' ? ' · CÁ VÀNG' : f.variant === 'cauvong' ? ' · CẦU VỒNG' : ''),
    W / 2, 692, 27, TEAL_D, 'center', 540, 900);
  if (f.trait) wrap('Tính cách ' + L.FISH_TRAITS[f.trait].name + ': ' + L.FISH_TRAITS[f.trait].desc + '.',
    W / 2, 746, 500, 23, MUTED, 'center', 31, 700);
  btn(180, 816, 360, 72, 'Chào bé nhé!', function () { modal = null; SND.play('bubble'); },
    { size:27, icon:'v8/icons/fish-gen', iconSize:64 });
}
function recordDate(e) {
  if (!e || e.derived || !e.at) return '';
  var d = new Date(e.at);
  return ' · ' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
}
function drawRecordsModal() {
  var r = cachedRecords();
  panel(28, 92, W - 56, 1096, 34);
  A.drawImg(c, 'v8/frames/record-medal', 96, 168, 100, 122, { shadow:true });
  txt('Sổ kỷ lục', 164, 150, 40, INK, 'left', 900);
  txt('Số thật của bạn · chuỗi tính từ bản này', 164, 194, 20, MUTED, 'left', 700);
  if (ui.recordPage === 0) {
    var cards = [
      ['DÀI NHẤT', r.longest, function (e) { return e.size + ' cm · ' + e.location.name + recordDate(e); }],
      ['NẶNG NHẤT', r.heaviest, function (e) { return e.kg + ' kg · ' + e.size + ' cm' + recordDate(e); }],
      ['ĐẮT NHẤT LÚC CÂU', r.priciest, function (e) { return fmt(e.price) + ' xu · ' + e.location.name; }],
      ['VƯỢT CỠ NHẤT', r.ratio, function (e) {
        return '+' + Math.round((e.ratio - 1) * 100) + '% cỡ thường · ' + e.size + ' cm'; }]
    ];
    cards.forEach(function (it, i) {
      var x = 48 + (i % 2) * 326, y = 238 + Math.floor(i / 2) * 282, e = it[1];
      panel(x, y, 310, 268, 24);
      txt(it[0], x + 155, y + 30, 20, '#8a5a12', 'center', 900);
      if (!e) {
        A.pxRect(c, x + 16, y + 56, 278, 120, '#173a46');
        A.icon(c, 'fish', x + 155, y + 116, 84);
        txt('Chưa có kỷ lục', x + 155, y + 214, 24, MUTED, 'center', 800);
        return;
      }
      waterInset(x + 16, y + 56, 278, 120, e.location.id, e.species.rarity >= 3);
      c.save(); A.rr(c, x + 16, y + 56, 278, 120, 16); c.clip();
      A.drawFish(c, e.species, e.derived ? '' : e.variant, x + 155, y + 118, 240, 1, T,
        { phase:e.species.index, maxH:108, glow:e.species.rarity >= 2 });
      c.restore();
      fitTxt(e.species.name, x + 155, y + 202, 26, INK, 'center', 292, 900);
      wrap(it[2](e), x + 155, y + 230, 292, 19, MUTED, 'center', 24, 700);
    });
    var sy = 820;
    [['v8/icons/streak-flame', r.streak.bestCatch, 'Chuỗi kéo cá'],
     ['icons/golden-fish', r.streak.bestRare, 'Chuỗi Hiếm+'],
     ['icons/calendar', r.streak.bestDay, 'Ngày liên tiếp'],
     ['v8/icons/fish-gen', r.maxGen ? 'Đời ' + r.maxGen : '—', 'Đời cá cao']]
    .forEach(function (it, i) {
      var x = 48 + i * 164;
      panel(x, sy, 154, 132, 20);
      A.drawImg(c, it[0], x + 77, sy + 40, 66, 66);
      fitTxt('' + it[1], x + 77, sy + 88, 28, INK, 'center', 142, 900);
      fitTxt(it[2], x + 77, sy + 116, 17, MUTED, 'center', 146, 700);
    });
    panel(48, 970, W - 96, 92, 22, '#fff6df');
    fitTxt(fmt(r.casts.total) + ' quăng · ' + fmt(r.catches.hand) + ' cá tay · ' +
      fmt(r.catches.net) + ' lưới', W / 2, 1002, 22, INK, 'center', 600, 800);
    fitTxt('Bể ' + fmt(r.bestTankScore) + ' điểm · ' + r.ordersDone + ' đơn · ' +
      r.cluesDone + ' manh mối · ' + r.setsClaimed + '/16 bộ',
      W / 2, 1038, 20, MUTED, 'center', 600, 700);
  } else {
    r.locations.forEach(function (it, i) {
      var y = 238 + i * 132;
      panel(48, y, W - 96, 120, 22, it.unlocked ? '#ffffff' : 'rgba(226,238,242,.92)');
      c.save(); if (!it.unlocked) c.globalAlpha = 0.5;
      A.drawImg(c, 'v8/badges/set-' + it.location.id, 116, y + 60, 112, 112);
      c.restore();
      fitTxt(it.location.name + (it.unlocked ? '' : ' · cấp ' + it.location.level),
        190, y + 34, 27, INK, 'left', 300, 900);
      fitTxt(it.species + '/12 loài · ' + fmt(it.catches) + ' cá · ' + fmt(it.casts) + ' quăng',
        190, y + 70, 20, MUTED, 'left', 330, 700);
      fitTxt('Vàng ' + it.goldenSpecies + ' loài · Cầu Vồng ' + it.rainbowSpecies + ' loài',
        190, y + 100, 19, '#8a5f08', 'left', 330, 700);
      if (it.longest) {
        A.drawFish(c, it.longest.species, '', 596, y + 48, 140, 1, T,
          { phase:it.longest.species.index, maxH:66, noShadow:true });
        fitTxt(it.longest.size + ' cm', 596, y + 98, 20, TEAL_D, 'center', 150, 900);
      }
    });
    txt('Lượt quăng theo nơi tính từ bản này · tổng cũ vẫn giữ nguyên',
      W / 2, 1062, 19, MUTED, 'center', 700);
  }
  pager(ui.recordPage, 2, 1096, function (p) { ui.recordPage = p; SND.play('paper'); });
  closeBtn(W - 122, 108);
}
function drawTitlesModal() {
  panel(28, 92, W - 56, 1096, 34);
  A.drawImg(c, 'v8/frames/profile-avatar', 100, 176, 132, 132, { shadow:true });
  txt('Danh hiệu', 182, 152, 40, INK, 'left', 900);
  fitTxt('Đang hiện: ' + L.titleOf(S), 182, 198, 22, TEAL_D, 'left', 430, 800);
  var auto = btn(48, 258, W - 96, 72, 'Theo cấp: ' + L.levelTitle(S), function () {
    L.selectTitle(S, ''); SND.play('tap'); toast('Danh hiệu theo cấp'); save(true);
  }, { color: V8().title ? '#ffffff' : '#bfe6da', textColor:TEAL_D, size:24,
       icon:'icons/title-medal', iconSize:60 });
  auto.label = 'Danh hiệu theo cấp';
  var list = L.titleList(S);
  var pg = pageSlice(list, ui.titlePage, 5); ui.titlePage = pg.page;
  pg.items.forEach(function (it, i) {
    var y = 348 + i * 140;
    panel(48, y, W - 96, 128, 22, it.selected ? '#dff6e8' : it.earned ? '#fff6df' : '#ffffff');
    c.save(); if (!it.earned) c.globalAlpha = 0.5;
    A.drawImg(c, 'v8/frames/record-medal', 116, y + 64, 88, 108);
    c.restore();
    fitTxt(it.title.name, 180, y + 36, 27, INK, 'left', 330, 900);
    fitTxt(it.title.text, 180, y + 72, 20, MUTED, 'left', 330, 700);
    bar(180, y + 94, 240, 15, it.progress / it.target, it.earned ? '#f2b52e' : '#3fa9f5');
    txt(fmt(it.progress) + '/' + fmt(it.target), 432, y + 102, 20, INK, 'left', 800);
    var b = btn(530, y + 28, 142, 72, it.selected ? 'Đang dùng' : it.earned ? 'Chọn' : 'Chưa mở',
      function () {
        var r = L.selectTitle(S, it.title.id);
        if (r.ok) { SND.play('reputation'); toast('Danh hiệu: ' + r.name); }
        else { SND.play('denied'); toast(r.why); }
        save(true);
      }, { color: it.selected ? '#bfe6da' : it.earned ? '#f2b52e' : '#ffffff',
           textColor: it.earned ? '#6b4a05' : MUTED, size:22,
           disabled: !it.earned || it.selected,
           reason: it.selected ? 'Đang dùng danh hiệu này' : 'Chưa mở: ' + it.title.text });
    b.label = 'Chọn danh hiệu ' + it.title.id;
  });
  pager(pg.page, pg.pages, 1096, function (p) { ui.titlePage = p; SND.play('paper'); });
  closeBtn(W - 122, 108);
}
/* ================================================================
   V8 đợt 7 — NHẬT KÝ BỜ NƯỚC
   Chỉ kể lại dữ liệu thật đã có trong save: ngày tạo, việc hôm nay,
   mốc tay câu/sổ/làng/bể, cá dài nhất, cá quý, nơi câu nhiều nhất,
   Mochi và chuỗi. Save cũ không giữ ngày của cá đầu tiên nên nhật
   ký tuyệt đối không bịa ngày/loài cho mốc đó; kỷ lục có ngày thật
   mới hiện ngày. Không trường save mới, không thưởng, không phạt
   bỏ lỡ — đây là trang để ngắm hành trình, không phải nhiệm vụ nữa.
   ================================================================ */
function journalTrack(value, tiers) {
  var current = null, next = null;
  tiers.forEach(function (t) {
    if (value >= t[0]) current = t;
    else if (!next) next = t;
  });
  var from = current ? current[0] : 0;
  return { value:value, current:current, next:next,
    progress:next ? L.clamp((value - from) / (next[0] - from), 0, 1) : 1 };
}
function journalData() {
  var r = cachedRecords(), created = +S.created || Date.now();
  function dayStart(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }
  var favorite = r.locations.slice().sort(function (a, b) {
    return b.catches - a.catches || b.species - a.species;
  })[0];
  if (!favorite || !favorite.catches) favorite = r.locations[S.loc];
  return {
    records:r, created:created,
    days:Math.max(1, Math.round((dayStart(Date.now()) - dayStart(created)) / 86400000) + 1),
    today:S.daily || {}, reputation:L.reputationInfo(S),
    rarest:profileRecords().rarest, favorite:favorite,
    tracks:{
      caught:journalTrack(S.stats.caught || 0,
        [[1,'Con cá đầu tiên'],[10,'Giỏ cá quen tay'],[50,'Cần thủ quen mặt'],
         [100,'Trăm cá bên bờ'],[300,'Tay câu kỳ cựu'],[500,'Lão làng bờ nước'],
         [1000,'Ngàn cá'],[2000,'Huyền thoại bờ hồ']]),
      species:journalTrack(r.species,
        [[1,'Trang sổ đầu tiên'],[12,'Trọn một vùng nước'],[24,'Sổ cá dày lên'],
         [36,'Nửa bờ nước'],[48,'Người giữ sổ'],[60,'Gần trọn sổ'],[72,'Trọn 72 loài']]),
      orders:journalTrack(r.ordersDone,
        [[1,'Đơn làng đầu tiên'],[5,'Khách quen chợ sớm'],[15,'Cả làng biết tên'],
         [30,'Tay câu được việc'],[60,'Tay câu cả làng nhờ'],[120,'Huyền thoại quán nước']]),
      tank:journalTrack(r.bestTankScore,
        L.EXHIBITION_TIERS.map(function (t) { return [t.score, t.name]; }))
    }
  };
}
function drawJournalModal() {
  var j = journalData(), r = j.records;
  panel(28, 92, W - 56, 1096, 34);
  c.save(); A.rr(c, 28, 92, W - 56, 1096, 34); c.clip();
  A.texture(c, 'fabric-teal', 28, 92, 34, 1096, 0, 'rgba(0,80,70,.18)');
  c.fillStyle = '#c9973f'; R(62, 92, 4, 1096);
  for (var ry = 150; ry < 1160; ry += 96) {
    A.circ(c, 46, ry, 10, '#c9973f'); A.circ(c, 46, ry, 6, '#123f4c');
    c.fillStyle = '#ffe08a'; R(40, ry - 8, 4, 4);
  }
  c.restore();
  A.drawImg(c, 'v8/icons/set-album', 126, 164, 84, 84, { shadow:true });
  txt('Nhật ký bờ nước', 182, 146, 40, INK, 'left', 900);
  fitTxt(photoDate(j.created) + ' · ngày thứ ' + fmt(j.days) +
      ' · cấp ' + S.level,
    182, 190, 21, MUTED, 'left', 408, 700);
  if (ui.journalPage === 0) {
    var y = 232;
    panel(82, y, 590, 164, 24, '#fff6df');
    txt('HÔM NAY BÊN BỜ NƯỚC', 108, y + 28, 19, '#8a5a12', 'left', 900);
    var today = j.today;
    if (!(today.cast || today.catch || today.rare || today.coins || today.orders || today.pet)) {
      A.icon(c, 'sunrise', 140, y + 98, 76, { shadow:true });
      txt('Trang hôm nay còn trắng', 194, y + 82, 27, INK, 'left', 900);
      fitTxt('Quăng một cần là có dòng đầu tiên.',
        194, y + 120, 20, MUTED, 'left', 450, 700);
    } else [
      ['icons/nav-fish', fmt(today.cast || 0), 'Lượt quăng'],
      ['icons/fish', fmt(today.catch || 0), 'Cá bắt được'],
      ['icons/sparkles', fmt(today.rare || 0), 'Cá Hiếm+'],
      ['icons/coin-pouch', fmtBox(today.coins || 0), 'Xu vào túi']
    ].forEach(function (it, i) {
      var cx = 156 + i * 148;
      A.drawImg(c, it[0], cx, y + 72, 56, 56, { shadow:true });
      fitTxt(it[1], cx, y + 112, 27, INK, 'center', 138, 900);
      fitTxt(it[2], cx, y + 140, 18, MUTED, 'center', 140, 700);
    });
    var rows = [
      ['icons/nav-fish', 'TAY CÂU', j.tracks.caught,
       fmt(r.casts.total) + ' quăng · ' + fmt(r.catches.hand) + ' cá tay · ' +
       fmt(r.catches.net) + ' lưới', 'cá'],
      ['v8/icons/set-album', 'SỔ CÁ', j.tracks.species,
       r.species + '/72 loài · ' + r.setsClaimed + '/16 bộ đã nhận', 'loài'],
      ['v8/icons/reputation', 'CẢ LÀNG', j.tracks.orders,
       j.reputation.name + ' · ' + fmt(j.reputation.points) + ' uy tín', 'đơn'],
      ['v8/icons/exhibition', 'BỂ CÁ', j.tracks.tank,
       S.tank.fish.length + '/' + L.tankCap(S.tank.level) + ' cá · bể cấp ' +
       (S.tank.level + 1) + (r.maxGen ? ' · đời ' + r.maxGen : ''), 'điểm']
    ];
    rows.forEach(function (it, i) {
      var ty = 412 + i * 154, tr = it[2];
      panel(82, ty, 590, 142, 24, tr.current ? '#ffffff' : 'rgba(226,238,242,.92)');
      c.save(); if (!tr.current) c.globalAlpha = 0.5;
      A.drawImg(c, it[0], 140, ty + 71, 84, 84, { shadow:true });
      c.restore();
      txt(it[1], 196, ty + 28, 18, '#8a5a12', 'left', 900);
      fitTxt(fmt(tr.value), 656, ty + 32, 30, TEAL_D, 'right', 130, 900);
      fitTxt(tr.current ? tr.current[1] : 'Chưa chạm mốc đầu',
        196, ty + 62, 27, INK, 'left', 340, 900);
      fitTxt(it[3], 196, ty + 92, 20, MUTED, 'left', 460, 700);
      bar(196, ty + 112, 196, 16, tr.progress, tr.next ? '#3fa9f5' : '#f2b52e');
      fitTxt(tr.next ? 'Còn ' + fmt(tr.next[0] - tr.value) + ' ' + it[4] + ' tới ' + fmt(tr.next[0])
                     : 'Đã trọn mọi mốc',
        408, ty + 120, 19, tr.next ? MUTED : '#8a5f08', 'left', 252, 800);
    });
    fitTxt('Mốc từ số thật · bỏ một ngày không mất trang nào',
      377, 1058, 19, MUTED, 'center', 580, 700);
  } else {
    function card(x, y, label) {
      panel(x, y, 288, 304, 24);
      txt(label, x + 144, y + 28, 18, '#8a5a12', 'center', 900);
    }
    function woodInset(x, y) {
      A.texture(c, 'wood-light', x + 14, y + 52, 260, 124, 18, 'rgba(255,246,225,.35)');
      A.pxFrame(c, x + 14, y + 52, 260, 124, 18, 'rgba(74,52,28,.80)', 4);
    }
    function fishInset(x, y, sp, variant) {
      if (!sp) {
        A.pxRect(c, x + 14, y + 52, 260, 124, '#173a46');
        A.dither(c, x + 14, y + 52, 260, 124, 'rgba(110,190,205,.35)', 1);
        A.pxFrame(c, x + 14, y + 52, 260, 124, 18, 'rgba(74,52,28,.80)', 4);
        A.icon(c, 'fish', x + 144, y + 114, 82);
        return;
      }
      waterInset(x + 14, y + 52, 260, 124, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
      c.save(); A.rr(c, x + 14, y + 52, 260, 124, 18); c.clip();
      A.drawFish(c, sp, variant || '', x + 144, y + 116, 226, 1, T,
        { phase:sp.index, maxH:112, glow:sp.rarity >= 2 || !!variant });
      c.restore();
    }
    var e = r.longest;
    card(82, 232, 'CON CÁ DÀI NHẤT');
    fishInset(82, 232, e && e.species, e && !e.derived ? e.variant : '');
    fitTxt(e ? e.species.name : 'Trang còn trắng', 226, 442, 26, INK, 'center', 270, 900);
    fitTxt(e ? e.size + ' cm · ' + e.kg + ' kg' : 'Câu cá đầu tiên nhé',
      226, 476, 20, TEAL_D, 'center', 270, 800);
    fitTxt(e ? e.location.name + recordDate(e) : 'Kỷ lục sẽ tự ghi ở đây',
      226, 506, 19, MUTED, 'center', 270, 700);

    var rare = j.rarest;
    card(384, 232, 'CÁ QUÝ ĐÃ GẶP');
    fishInset(384, 232, rare && rare.sp, '');
    fitTxt(rare ? rare.sp.name : 'Chưa gặp cá quý', 528, 442, 26, INK, 'center', 270, 900);
    fitTxt(rare ? L.RARITIES[rare.sp.rarity].name + ' · ' + fmt(rare.n) + ' lần'
                : 'Mưa đêm có bất ngờ',
      528, 476, 20, TEAL_D, 'center', 270, 800);
    fitTxt('Vàng ' + fmt(r.golden) + ' · Cầu Vồng ' + fmt(r.rainbow),
      528, 506, 19, '#8a5f08', 'center', 274, 700);

    var fav = j.favorite;
    card(82, 552, 'NƠI GẮN BÓ NHẤT');
    woodInset(82, 552);
    A.drawImg(c, 'v8/badges/set-' + fav.location.id, 226, 666, 116, 116, { shadow:true });
    fitTxt(fav.location.name, 226, 762, 26, INK, 'center', 270, 900);
    fitTxt(fav.catches ? fmt(fav.catches) + ' cá · ' + fav.species + '/12 loài'
                       : 'Nơi bắt đầu của bạn',
      226, 796, 20, TEAL_D, 'center', 270, 800);
    fitTxt(fav.longest ? 'Dài nhất ở đây: ' + fav.longest.size + ' cm'
                       : 'Quăng cần đầu tiên nhé',
      226, 826, 19, MUTED, 'center', 270, 700);

    card(384, 552, 'BẠN ĐỒNG HÀNH');
    woodInset(384, 552);
    A.drawCat(c, 528, 722, 0.80, T, T < catHappyUntil);
    txt('Mochi', 528, 762, 27, INK, 'center', 900);
    fitTxt('Thân ' + S.cat.bond + '/100 · ' + fmt(r.catGifts) + ' quà',
      528, 796, 20, TEAL_D, 'center', 270, 800);
    bar(438, 818, 180, 16, S.cat.bond / 100, '#ff7fa5');

    var mins = Math.floor(S.playSeconds / 60);
    panel(82, 876, 590, 164, 24, '#fff6df');
    txt('NHỊP BỜ NƯỚC', 108, 904, 19, '#8a5a12', 'left', 900);
    [['v8/icons/streak-flame', fmt(r.streak.bestCatch), 'Chuỗi kéo cá'],
     ['icons/calendar', fmt(r.streak.bestDay), 'Ngày liên tiếp'],
     ['icons/clock', mins >= 60 ? Math.floor(mins / 60) + 'g' + (mins % 60) + 'p' : mins + ' phút',
      'Thời gian bên hồ']]
    .forEach(function (it, i) {
      var cx = 180 + i * 196;
      A.drawImg(c, it[0], cx, 946, 56, 56, { shadow:true });
      fitTxt(it[1], cx, 988, 27, INK, 'center', 180, 900);
      fitTxt(it[2], cx, 1018, 18, MUTED, 'center', 184, 700);
    });
  }
  pager(ui.journalPage, 2, 1096, function (p) { ui.journalPage = p; SND.play('paper'); });
  closeBtn(W - 122, 108);
}
var lastSpeciesLayout = null;
/* ================================================================
   V8 ĐỢT 9 — SỔ KHÁCH QUÝ (logic đợt 8, RESEARCH-V8.md mục 17)
   Một cuốn sổ cạnh bảng đơn: cả 8 trang nhìn thấy từ đầu, mỗi khách
   một trang có chân dung/chuyện ngắn/4 ô. Cá giỏ góp từng con qua hộp
   xác nhận hiện ĐÚNG con sắp đi (cá đã góp không rút lại), cá bể chỉ
   khoe không mất, ô mốc tự xong không nút. Xong sổ là đơn quý mỗi
   ngày. Mọi thứ đứng yên (cá tĩnh, không bọt, không nhấp nháy) và
   danh sách đi qua cachedGuests() — không chấm lại sổ mỗi khung.
   ================================================================ */
function guestShort(client) { return client.split(' ').slice(0, 2).join(' '); }
function guestItemsText(items) {
  return Object.keys(items || {}).map(function (k) {
    var it = L.craftOf(k);
    return (it ? it.name : k) + (items[k] > 1 ? ' x' + items[k] : '');
  }).join(' · ');
}
function guestWater(x, y, w, h, locId, dark, scene) {
  var img = scene && locId ? A.asset(locId) : null;
  layerAt('guestwater|' + (locId || '') + '|' + x + '|' + y + '|' + w + '|' + h +
      '|' + (dark ? 1 : 0) + '|' + (img ? 1 : 0), x, y, w + 4, h + 4, function () {
    c.save(); A.rr(c, x, y, w, h, 16); c.clip();
    if (img) A.drawCover(c, img, x, y - h * 0.35, w, h * 1.9, 0.72);
    else A.bands(c, x, y, w, h, dark ? ['#2b4a7a', '#1d3760', '#14294a']
      : ['#35a7b8', '#1d8191', '#176276']);
    c.fillStyle = dark ? 'rgba(18,45,70,.52)' : 'rgba(10,95,125,.34)'; R(x, y, w, h);
    c.globalAlpha = 0.2; c.fillStyle = '#ffffff';
    for (var i = 0; i < 7; i++)
      R(x + 12 + A.hash(i * 13 + w) * (w - 40), y + 10 + A.hash(i * 7 + h) * (h - 20), 22, 3);
    c.globalAlpha = 1; c.restore();
    A.pxFrame(c, x + 1, y + 1, w - 2, h - 2, 16, 'rgba(74,52,28,.75)', 3);
    A.pxFrame(c, x + 5, y + 5, w - 10, h - 10, 13, 'rgba(220,245,250,.8)', 1.8);
  });
}
function guestPortrait(path, x, y, size, locked) {
  A.texture(c, 'wood-light', x, y, size, size, 18, 'rgba(255,246,225,.42)');
  A.pxFrame(c, x + 1, y + 1, size - 2, size - 2, 17, 'rgba(74,52,28,.8)', 3);
  c.save(); if (locked) c.globalAlpha = 0.5;
  A.drawImg(c, path, x + size / 2, y + size / 2 + 2, size + 4, size + 4);
  c.restore();
  if (locked) A.icon(c, 'lock', x + size - 16, y + size - 14, 42);
}
function guestSlotIcon(it) {
  if (it.kind === 'tank') return 'v8/icons/fish-gen';
  if (it.kind === 'milestone') return { ordersDone:'v8/icons/order-scroll',
    crafted:'v8/icons/workshop', cluesDone:'v8/icons/clue', setsDone:'v8/icons/set-album',
    bond:'icons/cat', netFish:'v8/icons/net-normal',
    bestTankScore:'v8/icons/exhibition' }[it.slot.key] || 'icons/trophy';
  if (it.slot.variant) return 'icons/golden-fish';
  if (it.slot.minRarity >= 4) return 'v8/icons/legendary-fish';
  if (it.slot.night) return 'icons/moon';
  if (it.slot.ratio) return 'icons/ruler';
  return 'icons/fish';
}
function guestPips(it, cx, y, locked) {
  for (var k = 0; k < it.target; k++) {
    var sx = cx + (k - (it.target - 1) / 2) * 34;
    A.circ(c, sx, y, 14, k < it.progress ? '#0e8f7d'
      : !locked && it.ready && k === it.progress ? '#f2b52e' : 'rgba(122,90,54,.25)');
    A.icon(c, k < it.progress ? 'check' : 'fish', sx, y, 24);
  }
}
function guestStatus(x) {
  if (x.claimed) return 'Trang đã xong';
  if (x.locked) return x.unlockText;
  if (x.canClaim) return 'Đủ ô · có thưởng';
  if (x.slots.some(function (y) { return y.ready; })) return 'Có cá góp ngay';
  return x.doneSlots ? 'Đang gom dần' : 'Chưa góp con nào';
}
function drawGuestList(m, gs) {
  A.drawImg(c, 'v8/icons/legendary-fish', 102, 164, 104, 104, { shadow:true });
  txt('Sổ Khách Quý', 168, 142, 40, INK, 'left', 900);
  fitTxt('Góp từng con · không hết hạn',
    168, 180, 20, MUTED, 'left', 420, 700);
  bar(168, 198, 280, 14, gs.claimed / 8, '#f2b52e');
  txt(gs.claimed + '/8 trang', 460, 206, 20, '#8a5f08', 'left', 900);
  /* Dải trên cùng: đơn quý hôm nay, lời hẹn sáng mai, hoặc cách sổ chạy */
  var by = 226, rep = gs.repeat;
  panel(48, by, W - 96, 86, 22, rep ? '#dff6e8' : '#fff6df');
  if (rep) {
    guestPortrait(rep.portrait, 62, by + 8, 70, false);
    txt('KHÁCH QUÝ ĐANG GHÉ', 148, by + 24, 18, '#0a6e61', 'left', 900);
    fitTxt(rep.name + ' · ' + rep.doneSlots + '/3 ô', 148, by + 56, 25, INK, 'left', 420, 900);
    A.icon(c, 'arrow-right', W - 84, by + 43, 42);
    if (rep.canClaim) { A.circ(c, W - 62, by + 12, 15, '#e83a3a');
      txt('!', W - 62, by + 13, 19, '#fff', 'center', 900); }
    buttons.push({ x:48, y:by, w:W - 96, h:86, label:'Mở đơn quý lặp lại', o:{},
      cb: function () { m.id = rep.id; SND.play('paper'); } });
  } else if (gs.claimed >= 8) {
    A.drawImg(c, 'v8/props/lotus-lantern', 100, by + 43, 92, 82, { shadow:true });
    txt('Sổ đã trọn 8/8', 160, by + 30, 26, INK, 'left', 900);
    fitTxt('Sáng mai khách quý ghé tiếp với một đơn mới',
      160, by + 64, 20, MUTED, 'left', 480, 700);
  } else {
    A.drawImg(c, 'v8/props/delivery-basket', 102, by + 43, 98, 84, { shadow:true });
    txt('Cá đã góp được cất an toàn trong sổ', 164, by + 30, 24, INK, 'left', 900);
    fitTxt('Giỏ nhẹ đi ngay · thưởng ' + priceMulText(L.GUEST_PREMIUM) +
      ' giá cá + vỏ sò', 164, by + 64, 20, MUTED, 'left', 490, 700);
  }
  gs.list.filter(function (x) { return !x.repeat; }).forEach(function (x, i) {
    var cx = 48 + (i % 2) * 318, cy = 326 + Math.floor(i / 2) * 204, cw = 306, ch = 194;
    panel(cx, cy, cw, ch, 22, x.claimed ? '#fff6df' : x.canClaim ? '#dff6e8'
      : x.locked ? 'rgba(226,238,242,.92)' : '#ffffff');
    if (x.canClaim) A.pxFrame(c, cx + 2, cy + 2, cw - 4, ch - 4, 20, '#2ecc8f', 6);
    else if (x.claimed) A.pxFrame(c, cx + 2, cy + 2, cw - 4, ch - 4, 20, '#c9973f', 4);
    guestPortrait(x.portrait, cx + 14, cy + 14, 104, x.locked);
    fitTxt(guestShort(x.client), cx + 130, cy + 26, 20, '#8a5a12', 'left', 164, 900);
    wrapLines(x.name, 164, 21, 900).slice(0, 3).forEach(function (ln, li) {
      txt(ln, cx + 130, cy + 54 + li * 26, 21, INK, 'left', 900);
    });
    if (x.claimed && x.keepsake)
      A.drawImg(c, x.keepsake.art, cx + cw - 36, cy + 118, 58, 52, { shadow:true });
    else if (x.claimed) A.icon(c, 'check', cx + cw - 34, cy + 118, 46);
    else if (x.canClaim) A.icon(c, 'gift', cx + cw - 34, cy + 118, 50);
    x.slots.forEach(function (it, k) {
      var sx = cx + 34 + k * 40;
      A.circ(c, sx, cy + 140, 15, it.done ? '#0e8f7d'
        : !x.locked && it.ready ? '#f2b52e' : 'rgba(122,90,54,.25)');
      A.icon(c, it.done ? 'check' : it.kind === 'milestone' ? 'trophy' : 'fish', sx, cy + 140, 25);
    });
    txt(x.doneSlots + '/4 ô', cx + 196, cy + 141, 19, MUTED, 'left', 800);
    fitTxt(guestStatus(x), cx + 16, cy + 176, 19,
      x.canClaim ? '#0a6e61' : x.locked ? MUTED : TEAL_D, 'left', 206, 800);
    A.drawImg(c, 'v8/icons/shell', cx + cw - 74, cy + 174, 34, 34);
    txt('' + x.reward.shells, cx + cw - 18, cy + 175, 21, '#8a5f08', 'right', 900);
    buttons.push({ x:cx, y:cy, w:cw, h:ch, o:{},
      label:'Khách quý ' + guestShort(x.client) + ': ' + x.name,
      cb:(function (id) { return function () { m.id = id; SND.play('paper'); }; })(x.id) });
  });
  txt('Chạm một trang để xem chuyện và các ô cần gom',
    W / 2, 1162, 19, MUTED, 'center', 700);
}
function guestSeal(icon, cx, cy, col) {
  A.circ(c, cx, cy, 36, col || '#dff6e8');
  A.pxEllipse(c, cx, cy, 36, 36, 'rgba(122,90,54,.55)', true);
  A.drawImg(c, icon.indexOf('/') >= 0 ? icon : 'icons/' + icon, cx, cy, 56, 56);
}
function drawGuestSlot(m, x, it, y) {
  var h = 148, cand = it.candidate;
  panel(48, y, W - 96, h, 22, it.done ? '#dff6e8'
    : it.kind === 'milestone' ? '#fff6df' : '#ffffff');
  if (!x.locked && !x.claimed && it.ready)
    A.pxFrame(c, 50, y + 2, W - 100, h - 4, 20, '#f2b52e', 4);
  var shown = cand ? cand.species : it.species;
  guestWater(64, y + 16, 116, 88,
    shown ? L.LOCATIONS[shown.loc].id : it.location ? it.location.id : null,
    !!(shown && shown.rarity >= 3) || !!it.slot.night);
  if (shown && it.kind !== 'milestone')
    A.drawFish(c, shown, cand ? cand.fish.variant : it.slot.variant || '',
      122, y + 60, 108, 1, 0, { phase:shown.index, maxH:78, still:true });
  else A.drawImg(c, guestSlotIcon(it), 122, y + 60, 76, 76, { shadow:true });
  if (it.kind === 'milestone')
    fitTxt(fmt(it.progress) + '/' + fmt(it.target), 122, y + 128, 20, INK, 'center', 116, 900);
  else guestPips(it, 122, y + 128, x.locked || x.claimed);
  wrapLines(it.text, 302, 21, 900).slice(0, 3).forEach(function (ln, li) {
    txt(ln, 196, y + 28 + li * 26, 21, INK, 'left', 900);
  });
  if (it.kind === 'milestone') {
    bar(196, y + 100, 216, 15, it.target ? it.progress / it.target : 0,
      it.done ? '#2ecc8f' : '#f2b52e');
    fitTxt(it.done ? 'Mốc đã đạt' : 'Tự xong khi đạt mốc',
      196, y + 134, 18, it.done ? '#0a6e61' : MUTED, 'left', 302, 700);
  } else if (it.done) {
    fitTxt(it.kind === 'tank' ? 'Đã khoe · cá vẫn ở trong bể' : 'Đã cất an toàn trong sổ',
      196, y + 120, 19, '#0a6e61', 'left', 302, 800);
  } else if (cand && !x.locked) {
    /* Đúng con sẽ đi nếu bấm ngay, thấy trước khi chạm nút. Đợt 17 QA:
       loài tên dài (Cá Hồi Cầu Vồng Suối) bị cắt mất tên nên chỉ rút
       tiền tố khi dòng không vừa; dòng bể dài thì nói ngắn 'giữ cá'. */
    var candLine = (it.kind === 'tank' ? 'Trong bể: ' : 'Trong giỏ: ') + cand.species.name;
    if (PF.measure(candLine, 18, 900) > 302)
      candLine = (it.kind === 'tank' ? 'Bể: ' : 'Giỏ: ') + cand.species.name;
    fitTxt(candLine, 196, y + 104, 19, TEAL_D, 'left', 302, 900);
    var candSub = cand.fish.size + ' cm' +
        (cand.fish.variant === 'vang' ? ' · Cá Vàng' :
         cand.fish.variant === 'cauvong' ? ' · Cầu Vồng' : '') +
        (cand.fish.gen ? ' · đời ' + cand.fish.gen : '') +
        (it.kind === 'tank' ? ' · không mất cá' : ' · ' + fmt(cand.value) + ' xu');
    if (PF.measure(candSub, 18, 700) > 302)
      candSub = candSub.replace('không mất cá', 'giữ cá');
    fitTxt(candSub, 196, y + 128, 18, MUTED, 'left', 302, 700);
  } else {
    fitTxt(x.locked ? 'Mở trang rồi mới gom'
        : it.kind === 'tank' ? 'Trong bể chưa có cá hợp'
        : 'Trong giỏ chưa có con hợp',
      196, y + 120, 18, MUTED, 'left', 302, 700);
  }
  if (x.locked) { guestSeal('lock', 582, y + 75, 'rgba(226,238,242,.95)'); return; }
  if (it.done || x.claimed) { guestSeal('check', 582, y + 75); return; }
  if (it.kind === 'milestone') { guestSeal('clock', 582, y + 75, '#fff6df'); return; }
  var b;
  if (cand && it.kind === 'fish') {
    b = btn(510, y + 38, 146, 74, 'Góp cá', function () {
      /* Chấm lại đúng lúc bấm rồi giữ nguyên con đó cho hộp xác nhận */
      dropGuestCache();
      var fresh = cachedGuests().filter(function (z) { return z.id === x.id; })[0];
      var slot = fresh && fresh.slots.filter(function (z) { return z.id === it.id; })[0];
      if (!slot || !slot.candidate) { SND.play('denied'); toast('Trong giỏ không còn con hợp ô này'); return; }
      SND.play('paper');
      m.confirm = { id:x.id, slotId:it.id, text:slot.text, premium:fresh.reward.premium,
        client:fresh.client, cand:slot.candidate };
    }, { color:'#2ecc8f', size:24, icon:'v8/icons/order-crate', iconSize:48,
         sub: cand.total > 1 ? cand.total + ' con hợp' : null });
    b.label = 'Góp cá ô ' + it.id;
  } else if (cand) {
    b = btn(510, y + 38, 146, 74, 'Khoe cá', function () {
      var r = L.submitGuestSlot(S, x.id, it.id); dropGuestCache();
      if (r.ok && r.changed) {
        SND.play('claim');
        toast('Đã khoe ' + r.species.name + ' · cá vẫn ở trong bể');
      } else { SND.play('denied'); toast(r.why || 'Ô này xong rồi'); }
      save(true);
    }, { color:'#1d86c9', size:24, icon:'v8/icons/fish-gen', iconSize:48 });
    b.label = 'Khoe cá ô ' + it.id;
  } else if (it.kind === 'tank') {
    b = btn(510, y + 38, 146, 74, 'Vào bể', function () {
      modal = null; goScreen('tank'); SND.play('page');
    }, { color:'#ffffff', textColor:TEAL_D, size:23, icon:'icons/nav-tank', iconSize:48 });
    b.label = 'Vào bể cho ô ' + it.id;
  } else {
    var li = it.location ? L.LOCATIONS.indexOf(it.location) : -1;
    var open = li < 0 || L.locUnlocked(S, li);
    b = btn(510, y + 38, 146, 74, 'Đi câu', function () {
      if (li >= 0) travelTo(li, ' — ' + it.text);
      else { modal = null; goScreen('fish'); SND.play('page'); }
    }, { color:'#1d86c9', size:24, icon:'icons/location', iconSize:46,
         sub: li >= 0 ? L.LOCATIONS[li].name : null,
         disabled: !open,
         reason: li >= 0 ? L.LOCATIONS[li].name + ' mở ở cấp ' + L.LOCATIONS[li].level : '' });
    b.label = 'Đi câu ô ' + it.id;
  }
}
function drawGuestDetail(m, x) {
  var back = btn(48, 112, 142, 56, 'Cả sổ', function () {
    m.id = null; SND.play('paper');
  }, { color:'#ffffff', textColor:TEAL_D, size:22, icon:'icons/arrow-right',
       iconSize:36, iconFlip:true });
  back.label = 'Quay lại cả sổ';
  txt('SỔ KHÁCH QUÝ', 372, 141, 19, '#8a5a12', 'center', 900);
  guestPortrait(x.portrait, 48, 182, 150, x.locked);
  fitTxt(x.client, 216, 198, 20, '#8a5a12', 'left', 440, 900);
  fitTxt(x.name, 216, 234, 32, INK, 'left', 440, 900);
  fitTxt((x.repeat ? 'Mỗi ngày' : 'Cấp ' + x.level) + ' · ' +
      x.doneSlots + '/' + x.slots.length + ' ô · không hết hạn',
    216, 268, 19, TEAL_D, 'left', 440, 800);
  wrap(x.story, 216, 298, 440, 19, MUTED, 'left', 25, 700);
  x.slots.forEach(function (it, i) { drawGuestSlot(m, x, it, 356 + i * 158); });
  if (x.repeat) {
    var started = x.reward.depositedValue > 0 ||
      x.slots.some(function (it) { return it.progress > 0; });
    var ry = 356 + x.slots.length * 158 + 2;
    panel(48, ry, W - 96, 132, 22, '#fff6df');
    A.drawImg(c, 'v8/props/lotus-lantern', 108, ry + 66, 104, 94, { shadow:true });
    txt(started ? 'Đơn này đã góp cá rồi' : 'Chưa ưng đơn hôm nay?',
      176, ry + 38, 24, INK, 'left', 900);
    wrap(started ? 'Cá trong sổ an toàn, gom nốt nhé.'
        : 'Chưa góp con nào nên đổi không mất gì.',
      176, ry + 74, 300, 19, MUTED, 'left', 25, 700);
    var rb = btn(492, ry + 32, 164, 68, 'Đổi đơn', function () {
      var r = L.rerollGuestRepeat(S); dropGuestCache();
      if (r.ok) { m.id = r.info.id; SND.play('orderNew'); toast('Khách quý đổi sang đơn khác'); }
      else { SND.play('denied'); toast(r.why); }
      save(true);
    }, { color:'#ffffff', textColor:TEAL_D, size:23, disabled:started,
         reason:'Đơn này đã góp cá rồi, gom nốt nhé' });
    rb.label = 'Đổi đơn quý lặp lại';
  }
  var r = x.reward, wy = 988;
  panel(48, wy, W - 96, 88, 22, x.canClaim ? '#dff6e8' : '#fff6df');
  if (x.keepsake) A.drawImg(c, x.keepsake.art, 102, wy + 44, 88, 78, { shadow:true });
  else A.drawImg(c, 'v8/icons/shell', 100, wy + 44, 72, 72, { shadow:true });
  fitTxt((r.depositedValue ? 'Đang chờ ' + fmt(r.coins) + ' xu'
        : priceMulText(r.premium) + ' giá cá đã góp + ' + fmt(r.flat) + ' xu') +
      ' · ' + r.shells + ' vỏ sò', 156, wy + (x.keepsake ? 24 : 32), 23, INK, 'left', 504, 900);
  fitTxt('+' + r.exp + ' EXP' +
      (guestItemsText(r.items) ? ' · ' + guestItemsText(r.items) : ''),
    156, wy + (x.keepsake ? 50 : 66), 19, '#8a5f08', 'left', 504, 700);
  if (x.keepsake) fitTxt('Kỷ vật: ' + x.keepsake.name,
    156, wy + 73, 18, TEAL_D, 'left', 504, 800);
  var cb = btn(48, 1088, W - 96, 74,
    x.claimed ? 'Trang này đã nhận thưởng'
      : x.locked ? x.unlockText + ' mới gom được'
      : x.canClaim ? 'Nhận thưởng khách quý'
      : 'Gom đủ ' + x.slots.length + ' ô để nhận thưởng',
    function () {
      var res = L.claimGuest(S, x.id, Date.now()); dropGuestCache();
      if (!res.ok) { SND.play('denied'); toast(res.why); return; }
      SND.play('orderDone'); m.reward = res;
      if (res.levelUps) levelUpToast();
      save(true);
    }, { color: x.canClaim ? '#2ecc8f' : '#ffffff',
         textColor: x.canClaim ? '#fff' : MUTED, size:26,
         disabled: !x.canClaim,
         reason: x.claimed ? 'Trang này nhận thưởng rồi'
           : x.locked ? x.unlockText : 'Còn ' + (x.slots.length - x.doneSlots) + ' ô chưa xong',
         icon: x.claimed ? 'icons/check' : x.locked ? 'icons/lock' : 'icons/gift',
         iconSize:56 });
  cb.label = 'Nhận thưởng khách quý ' + x.id;
}
function drawGuestConfirm(m) {
  var cf = m.confirm, cand = cf.cand, f = cand.fish, sp = cand.species;
  buttons.push({ x:0, y:0, w:W, h:H, label:'Nền xác nhận góp cá', o:{}, cb:function () {} });
  dim();
  panel(66, 286, W - 132, 650, 34);
  txt('Góp con này vào sổ?', W / 2, 344, 36, INK, 'center', 900);
  guestWater(96, 376, W - 192, 196, L.LOCATIONS[sp.loc].id, sp.rarity >= 3, true);
  A.drawFish(c, sp, f.variant, W / 2, 474, 360, 1, 0,
    { phase:sp.index, maxH:172, still:true, glow:sp.rarity >= 2 });
  fitTxt((f.name ? f.name + ' · ' : '') + sp.name, W / 2, 616, 34, INK, 'center', 540, 900);
  rarityPill(sp, f.variant, W / 2, 658, 'center');
  fitTxt(f.size + ' cm · ' + f.kg + ' kg' + (f.gen ? ' · đời ' + f.gen : '') +
      ' · giá ' + fmt(cand.value) + ' xu', W / 2, 700, 22, MUTED, 'center', 540, 800);
  fitTxt('Cho ' + guestShort(cf.client) + ': ' + cf.text,
    W / 2, 736, 19, TEAL_D, 'center', 540, 700);
  A.pxRect(c, 92, 762, W - 184, 64, 'rgba(201,74,74,.14)');
  A.pxFrame(c, 92, 762, W - 184, 64, 10, 'rgba(201,74,74,.55)', 2);
  A.icon(c, 'warning', 126, 794, 46);
  fitTxt('Cá rời giỏ ngay và KHÔNG rút lại được.',
    162, 784, 20, '#c94a4a', 'left', 450, 900);
  fitTxt('Sổ ghi ' + fmt(cand.value) + ' xu, thưởng nhân ' + priceMulText(cf.premium) + '.',
    162, 812, 18, MUTED, 'left', 450, 700);
  btn(92, 846, 220, 72, 'Thôi, giữ lại', function () {
    m.confirm = null; SND.play('tap');
  }, { color:'#ffffff', textColor:TEAL_D, size:24 });
  var yes = btn(330, 846, 298, 72, 'Góp con này', function () {
    /* Giỏ đổi sau lưng hộp xác nhận thì hiện lại con mới, tuyệt đối
       không âm thầm góp một con khác con người chơi vừa nhìn. */
    dropGuestCache();
    var fresh = cachedGuests().filter(function (z) { return z.id === cf.id; })[0];
    var slot = fresh && fresh.slots.filter(function (z) { return z.id === cf.slotId; })[0];
    if (!slot || !slot.candidate) {
      m.confirm = null; SND.play('denied');
      toast('Trong giỏ không còn con hợp ô này'); return;
    }
    if (slot.candidate.fish !== f) {
      cf.cand = slot.candidate; SND.play('paper');
      toast('Giỏ vừa đổi — xem lại đúng con này nhé'); return;
    }
    var r = L.submitGuestSlot(S, cf.id, cf.slotId); dropGuestCache();
    m.confirm = null;
    if (r.ok && r.changed) {
      SND.play('claim');
      toast('Đã cất ' + r.species.name + ' vào sổ · ô ' +
        r.slot.progress + '/' + r.slot.target);
    } else { SND.play('denied'); toast(r.why || 'Ô này xong rồi'); }
    save(true);
  }, { color:'#2ecc8f', size:26, icon:'v8/icons/order-crate', iconSize:56 });
  yes.label = 'Xác nhận góp con này';
}
function drawGuestReward(m) {
  var r = m.reward, x = r.info;
  buttons.push({ x:0, y:0, w:W, h:H, label:'Nền thưởng khách quý', o:{}, cb:function () {} });
  dim();
  panel(66, 272, W - 132, 690, 34);
  if (r.keepsake) A.drawImg(c, r.keepsake.art, W / 2, 420, 230, 206, { shadow:true });
  else {
    guestPortrait(x.portrait, W / 2 - 150, 318, 168, false);
    A.drawImg(c, 'v8/props/delivery-basket', W / 2 + 128, 430, 190, 162, { shadow:true });
  }
  txt('Đơn khách quý xong!', W / 2, 552, 38, INK, 'center', 900);
  fitTxt(x.name + ' · ' + guestShort(x.client), W / 2, 598, 23, TEAL_D, 'center', 540, 900);
  fitTxt('+' + fmt(r.coins) + ' xu · +' + r.shells + ' vỏ sò · +' + r.exp + ' EXP',
    W / 2, 650, 27, '#8a5f08', 'center', 540, 900);
  var extra = guestItemsText(r.items);
  if (extra) fitTxt('Thêm vào túi: ' + extra, W / 2, 694, 21, MUTED, 'center', 540, 800);
  Object.keys(r.items || {}).forEach(function (k, i, all) {
    A.drawImg(c, 'v8/items/' + k, W / 2 + (i - (all.length - 1) / 2) * 92, 756, 80, 80,
      { shadow:true });
  });
  wrap(r.keepsake ? 'Kỷ vật ' + r.keepsake.name + ' đã vào hồ sơ cần thủ của bạn.'
      : r.next ? 'Cả sổ đã trọn! Khách quý đầu tiên của những ngày sau đang chờ trong sổ.'
      : x.repeat ? 'Sáng mai khách quý ghé tiếp với một đơn mới.'
      : 'Trang này được đóng dấu vàng trong sổ.',
    W / 2, extra ? 826 : 760, 500, 21, MUTED, 'center', 28, 700);
  var b = btn(170, 872, 380, 72, r.next ? 'Xem khách đang ghé' : 'Về cả sổ', function () {
    m.reward = null; m.id = r.next ? r.next.id : null; SND.play('paper');
  }, { size:26, icon:'v8/icons/set-album', iconSize:58 });
  b.label = 'Đóng thưởng khách quý';
}
function drawGuestsModal(m) {
  var gs = guestSummary();
  panel(28, 92, W - 56, 1096, 34);
  /* Gáy sổ: dải vải teal + đường chỉ vàng, đứng yên hẳn */
  A.pxRect(c, 28, 116, 10, 1048, '#0a6e61');
  for (var i = 0; i < 26; i++) A.pxRect(c, 31, 132 + i * 40, 4, 14, '#e8c47a');
  var x = m.id ? gs.list.filter(function (z) { return z.id === m.id; })[0] : null;
  if (x) drawGuestDetail(m, x); else drawGuestList(m, gs);
  closeBtn(W - 122, 108);
  if (m.confirm) drawGuestConfirm(m);
  else if (m.reward) drawGuestReward(m);
}

/* ================================================================
   V8 ĐỢT 13 — CHUYỆN LÀNG (logic mục 14)
   Một hộp duy nhất mở từ đầu màn Nhiệm Vụ: năm chuyện hôm nay tính
   thẳng từ trạng thái thật, trò bốn chiếc giỏ của Mochi và thư mốc.
   Thư không bao giờ tự nhảy popup — chỉ một chấm đếm trên nút vào.
   Mèo đứng yên một tư thế như mọi màn v7/v8; trò giỏ là chạm từng
   giỏ tĩnh, không thêm cử động cho nhân vật hay mèo. Mọi thẻ đều
   chạm được tới đúng việc nó nói, giỏ/thư chưa mở là nút khóa có
   lý do rõ ràng chứ không phải hình trang trí.
   ================================================================ */
var villageCache = null, villageCacheKey = '';
function cachedVillage() {
  /* villageDay chấm chợ/bể/mùa và letterList chấm kỷ lục bể: hai lần
     một giây là đủ cho trời đổi, khóa gồm trạng thái người chơi vừa
     đổi nên không bao giờ hiện chữ cũ sau một hành động thật. */
  var v = V8(), clue = v.clue;
  var key = Math.floor(T * 2) + '|' + S.loc + '|' + S.level + '|' + S.coins + '|' +
    S.basket.length + '|' + S.tank.fish.length + '|' + Math.round(S.tank.food) + '|' +
    Math.round(S.tank.clean) + '|' + Math.floor(S.tank.pending) + '|' + S.cat.bond + '|' +
    (clue ? clue.id + (clue.done ? 'd' : '') : '-') + '|' + S.stats.caught + '|' +
    L.unreadLetters(S);
  if (villageCache && villageCacheKey === key) return villageCache;
  villageCacheKey = key;
  var now = Date.now();
  villageCache = { day: L.villageDay(S, now, env()), letters: L.letterList(S, now) };
  return villageCache;
}
function dropVillageCache() { villageCache = null; villageCacheKey = ''; }
function openVillage(tab) {
  dropVillageCache();
  modal = { type:'village', tab: tab || 'ngay', letter: null, letterPage: 0, catText: '' };
}
function villageAction(a) {
  if (!a) return;
  if (a.kind === 'travel') { travelTo(a.loc); return; }
  if (a.kind === 'calendar') { SND.play('paper'); modal = { type:'calendar' }; return; }
  if (a.kind === 'market') {
    SND.play('paper'); goScreen('basket'); modal = { type:'market' }; return;
  }
  modal = null; SND.play('page');
  if (a.kind === 'tank') { ui.tankTab = a.tab || 'be'; goScreen('tank'); }
  else if (a.kind === 'season') { ui.questTab = 'tuan'; ui.weekTab = 'mua'; goScreen('quests'); }
  else if (a.kind === 'quests') { ui.questTab = a.tab || 'ngay'; goScreen('quests'); }
  else if (a.kind === 'basket') goScreen('basket');
  else goScreen('fish');
}
var VILLAGE_ICON = { troi:'icons/cloud', cho:'v8/icons/price-board',
  manhmoi:'v8/icons/clue', be:'icons/nav-tank', mua:'v8/icons/season-blossom' };
function drawVillageToday() {
  var day = cachedVillage().day;
  day.notes.forEach(function (n, i) {
    var y = 250 + i * 182;
    panel(44, y, 632, 172, 24, n.urgent ? '#fff6df' : '#ffffff');
    if (n.urgent) A.pxFrame(c, 46, y + 2, 628, 168, 22, '#c9973f', 5);
    guestPortrait(n.portrait, 60, y + 30, 104, false);
    A.drawImg(c, VILLAGE_ICON[n.id], 150, y + 128, 46, 46, { shadow:true });
    fitTxt(n.client, 182, y + 30, 25, INK, 'left', 300, 900);
    txt(n.label, 626, y + 30, 18, '#8a5a12', 'right', 900);
    A.icon(c, 'arrow-right', 650, y + 30, 32);
    wrap(n.greeting + ' ' + n.text, 182, y + 66, 470, 21, '#33475a', 'left', 28, 700);
    buttons.push({ x:44, y:y, w:632, h:172, o:{},
      label:'Chuyện làng ' + n.label + ': ' + n.action.label,
      cb: function () { villageAction(n.action); } });
  });
  txt('Chạm một thẻ để tới đúng việc đó', W / 2, 1184, 20, MUTED, 'center', 700);
}
function drawVillageMochi(m) {
  var now = Date.now(), info = L.catGameInfo(S, now), gift = L.catGiftInfo(S, now);
  panel(44, 250, 632, 264, 26);
  A.drawImg(c, 'v8/props/cat-cushion', 148, 446, 196, 156);
  A.drawCat(c, 148, 452, 1.0, T, T < catHappyUntil);
  txt('Mochi', 272, 292, 38, INK, 'left', 900);
  fitTxt(info.tier.name + ' · thân ' + S.cat.bond + '/100',
    272, 334, 23, TEAL_D, 'left', 384, 900);
  bar(272, 356, 368, 18, S.cat.bond / 100, '#ff7fa5');
  fitTxt('Quà bậc ' + (gift.tier + 1) + '/4 · cá hiếm +' +
      Math.round(S.cat.bond / 10) + '%',
    272, 396, 19, MUTED, 'left', 388, 700);
  btn(272, 424, 178, 66, 'Vuốt Mochi', function () {
    var gained = L.petCat(S, Date.now());
    catHappyUntil = T + 1.6; hearts(148, 380);
    SND.play(gained ? 'purr' : 'meow');
    m.catText = gained ? 'Mochi dụi đầu vào tay. Thân thiết ' + S.cat.bond + '/100.'
      : 'Mochi kêu meo meo rồi nằm yên. Vuốt nữa cũng được, thân tăng thong thả thôi.';
    dropVillageCache(); save();
  }, { size:23, icon:'icons/heart', iconSize:50 });
  var gb = btn(462, 424, 198, 66, gift.ready ? 'Quà hôm nay' : 'Đã nhận quà', function () {
    var r = L.claimCatGift(S, Date.now(), Math.random);
    if (!r.ok) { SND.play('denied'); toast(r.why); return; }
    SND.play('catGift'); hearts(148, 380); catHappyUntil = T + 2.2;
    dropVillageCache();
    modal = { type:'catGift', gift:r, at:T };
    if (r.levelUps) levelUpToast();
    save(true);
  }, { color: gift.ready ? '#e09a12' : '#ffffff',
       textColor: gift.ready ? '#ffffff' : MUTED, size:23,
       disabled: !gift.ready, reason:'Hôm nay Mochi tặng rồi, mai lại có quà nhé',
       icon:'v8/icons/mochi-gift', iconSize:54 });
  gb.label = 'Nhận quà của Mochi';

  var y = 530;
  panel(44, y, 632, 486, 26, '#fff6df');
  txt('Bốn chiếc giỏ của Mochi', 68, y + 40, 30, INK, 'left', 900);
  A.drawImg(c, 'v8/icons/cat-toy', 624, y + 42, 64, 64, { shadow:true });
  wrap('Mochi giấu một vỏ sò vào một giỏ. Không tốn gì, đoán sai cũng không mất gì.',
    68, y + 82, 560, 21, MUTED, 'left', 28, 700);
  for (var i = 0; i < info.baskets; i++) {
    var x = 56 + i * 154, by = y + 142;
    var hinted = i === info.hint, guessed = info.guesses.indexOf(i) >= 0;
    var isAnswer = info.done && i === info.answer;
    A.pxRect(c, x, by, 144, 196, isAnswer ? '#dff6e8' : 'rgba(122,90,54,.14)');
    A.pxFrame(c, x, by, 144, 196, 16, isAnswer ? '#2ecc8f' : 'rgba(122,90,54,.65)',
      isAnswer ? 6 : 3);
    c.save(); if (hinted || (guessed && !isAnswer)) c.globalAlpha = 0.42;
    A.drawImg(c, 'v8/props/delivery-basket', x + 72, by + 76, 124, 106, { shadow:true });
    c.restore();
    if (isAnswer) A.drawImg(c, 'v8/icons/shell', x + 72, by + 58, 66, 66, { shadow:true });
    else if (hinted) A.icon(c, 'close', x + 72, by + 76, 58);
    else if (guessed) A.icon(c, 'check', x + 72, by + 76, 48);
    txt('Giỏ ' + (i + 1), x + 72, by + 150, 23, INK, 'center', 900);
    fitTxt(isAnswer ? 'Vỏ sò đây!' : hinted ? 'Đã gạt ra'
        : guessed ? 'Trống' : info.done ? 'Chưa mở' : 'Chạm mở',
      x + 72, by + 178, 18, isAnswer ? '#0a6e61' : MUTED, 'center', 136, 800);
    buttons.push({ x:x, y:by, w:144, h:196, label:'Mở giỏ ' + (i + 1),
      o:{ disabled: info.done || hinted || guessed,
        reason: info.done ? 'Hôm nay chơi với Mochi rồi, mai lại có ván mới'
          : hinted ? 'Giỏ này Mochi gạt ra rồi, trống không' : 'Giỏ này mở rồi' },
      cb:(function (index, bx) { return function () {
        var r = L.guessCatGame(S, index, Date.now());
        if (!r.ok) { SND.play('denied'); toast(r.why); return; }
        m.catText = r.text + (r.won ? ' ' + rewardText(r.coins, r.shells, r.exp) + '.' : '');
        if (r.won) { SND.play('catGift'); hearts(bx + 72, 700); catHappyUntil = T + 2.2; }
        else SND.play(r.done ? 'meow' : 'tap');
        if (r.levelUps) levelUpToast();
        dropVillageCache(); save(true);
      }; })(i, x) });
  }
  var status = m.catText || (info.done
    ? (info.won ? 'Hôm nay tìm thấy vỏ sò rồi. Mai Mochi lại giấu chỗ khác.'
                : 'Hôm nay Mochi thắng. Mai lại có ván mới, không mất gì cả.')
    : info.guesses.length ? 'Còn ' + info.left + ' lượt đoán. Mochi vẫn ngồi yên, không lộ gì thêm.'
    : 'Chọn một chiếc giỏ để mở. Mochi đang nhìn bạn rất bình thản.');
  wrap(status, W / 2, y + 378, 580, 22, INK, 'center', 29, 800);
  fitTxt(info.done ? 'Đã chơi ' + fmt(info.games) + ' ván · tìm thấy ' + fmt(info.wins) + ' lần'
      : 'Còn ' + info.left + ' lượt · thưởng ' +
        rewardText(info.reward.coins, info.reward.shells, info.reward.exp),
    W / 2, y + 452, 20, '#8a5f08', 'center', 600, 800);

  panel(44, 1032, 632, 148, 24);
  txt('THÂN THIẾT GIÚP GÌ', 68, 1062, 18, '#8a5a12', 'left', 900);
  fitTxt(info.tier.name + ': ' + info.attempts + ' lượt đoán' +
      (info.hint >= 0 ? ', gạt sẵn một giỏ trống' : ', chưa có gợi ý'),
    68, 1100, 22, INK, 'left', 588, 800);
  fitTxt(info.nextTier
      ? 'Thân ' + info.nextTier.bond + ' (' + info.nextTier.name + '): ' +
        (info.nextTier.bond >= 80 ? 'thêm một lượt, chắc chắn tìm thấy'
          : info.nextTier.hint && info.hint < 0 ? 'gạt sẵn một giỏ trống'
          : 'thưởng vỏ sò và xu hậu hơn')
      : 'Đã ở bậc thân cao nhất của trò giỏ.',
    68, 1140, 20, MUTED, 'left', 588, 700);
}
function drawVillageLetters(m) {
  var list = cachedVillage().letters;
  var got = list.filter(function (x) { return x.done; }).length;
  fitTxt('Đã tới ' + got + '/' + list.length + ' lá thư · mốc lớn tự có thư, không cần canh',
    W / 2, 272, 20, MUTED, 'center', 640, 700);
  var pg = pageSlice(list, m.letterPage || 0, 4); m.letterPage = pg.page;
  pg.items.forEach(function (x, i) {
    var y = 296 + i * 202;
    panel(44, y, 632, 190, 24, x.unread ? '#fff6df' : '#ffffff');
    if (x.unread) A.pxFrame(c, 46, y + 2, 628, 186, 22, '#c9973f', 5);
    c.save(); if (!x.done) c.globalAlpha = 0.5;
    if (x.portrait) guestPortrait(x.portrait, 60, y + 34, 112, false);
    else {
      A.texture(c, 'wood-light', 60, y + 34, 112, 112, 18, 'rgba(255,246,225,.42)');
      A.pxFrame(c, 61, y + 35, 110, 110, 17, 'rgba(74,52,28,.8)', 3);
      A.drawCat(c, 116, y + 142, 0.72, T, false);
    }
    c.restore();
    A.drawImg(c, 'v8/icons/order-scroll', 156, y + 142, 52, 52, { shadow:true });
    fitTxt(x.done ? x.title : 'Thư chưa tới', 194, y + 38, 28,
      x.done ? INK : MUTED, 'left', 340, 900);
    if (x.unread) {
      c.fillStyle = '#e83a3a'; A.rr(c, 566, y + 18, 88, 38, 12); c.fill();
      A.pxFrame(c, 566, y + 18, 88, 38, 12, '#ffe79a', 3);
      txt('MỚI', 610, y + 38, 21, '#ffffff', 'center', 900);
    } else if (x.done) A.icon(c, 'check', 632, y + 38, 44);
    else A.icon(c, 'lock', 632, y + 38, 44);
    fitTxt('Từ ' + x.from,
      194, y + 76, 20, TEAL_D, 'left', 462, 800);
    fitTxt(x.milestone, 194, y + 110, 21, MUTED, 'left', 462, 700);
    bar(194, y + 138, 200, 16, x.target ? x.progress / x.target : 1,
      x.done ? '#f2b52e' : '#3fa9f5');
    fitTxt(fmt(x.progress) + '/' + fmt(x.target) + (x.done ? ' · đọc thư' : ''),
      410, y + 147, 19, MUTED, 'left', 252, 800);
    buttons.push({ x:44, y:y, w:632, h:190, label:'Thư ' + x.id,
      o:{ disabled: !x.done, reason:'Chưa tới mốc: ' + x.milestone +
        ' (' + fmt(x.progress) + '/' + fmt(x.target) + ')' },
      cb: function () {
        var r = L.readLetter(S, x.id, Date.now());
        if (!r.ok) { SND.play('denied'); toast(r.why); return; }
        m.letter = x.id; dropVillageCache(); SND.play('paper'); save(true);
      } });
  });
  pager(pg.page, pg.pages, 1118, function (p) { m.letterPage = p; SND.play('paper'); });
}
function drawVillageLetter(m) {
  var x = cachedVillage().letters.filter(function (z) { return z.id === m.letter; })[0];
  if (!x || !x.done) { m.letter = null; drawVillageLetters(m); return; }
  panel(44, 250, 632, 760, 28, '#fff6df');
  A.pxRect(c, 44, 250, 632, 14, '#0a6e61');
  for (var i = 0; i < 15; i++) A.pxRect(c, 72 + i * 42, 254, 18, 6, '#e8c47a');
  if (x.portrait) guestPortrait(x.portrait, 72, 300, 132, false);
  else {
    A.texture(c, 'wood-light', 72, 300, 132, 132, 18, 'rgba(255,246,225,.42)');
    A.pxFrame(c, 73, 301, 130, 130, 17, 'rgba(74,52,28,.8)', 3);
    A.drawCat(c, 138, 428, 0.86, T, false);
  }
  A.drawImg(c, 'v8/icons/order-scroll', 606, 330, 78, 78, { shadow:true });
  wrap(x.title, 228, 330, 330, 32, INK, 'left', 38, 900);
  fitTxt('Từ ' + x.from, 228, 424, 22, TEAL_D, 'left', 420, 900);
  fitTxt((x.at ? photoDate(x.at) + ' · ' : '') + x.milestone,
    72, 486, 20, '#8a5a12', 'left', 580, 800);
  A.pxRect(c, 72, 516, 576, 4, 'rgba(122,90,54,.45)');
  for (i = 0; i < 10; i++) A.pxRect(c, 72, 588 + i * 36, 576, 2, 'rgba(122,90,54,.16)');
  c.save(); c.globalAlpha = 0.30;
  A.drawImg(c, x.from === 'Mochi' ? 'v8/props/cat-feather-wand' : 'v8/icons/shell',
    588, 880, 104, 94);
  c.restore();
  wrap(x.body, 72, 566, 576, 24, '#33475a', 'left', 36, 700);
  fitTxt('Mốc thật: ' + fmt(x.value) + '/' + fmt(x.target) + ' · thư giữ làm kỷ vật',
    72, 946, 20, MUTED, 'left', 580, 700);
  btn(180, 1050, 360, 72, 'Cất thư lại', function () {
    m.letter = null; SND.play('paper');
  }, { size:26, icon:'v8/icons/order-scroll', iconSize:58 });
}
/* ================================================================
   V8 ĐỢT 14 — BẢN ĐỒ KHO BÁU BỜ NƯỚC (logic mục 15)
   Tab thứ tư trong Chuyện làng, không thêm màn/tab nhiệm vụ mới.
   Bốn mảnh là bốn phần của chính tranh bản đồ làng sẵn có (cắt clip
   theo ô, không art mới); mảnh chưa có là giấy tối có khóa. Mọi số
   đọc từ treasureMapInfo, nút đi thẳng tới nơi đích/bản đồ làng.
   ================================================================ */
function mapCatchNote(ev) {
  if (!ev) return '';
  if (ev.opened) return 'Rương kho báu đã lộ ra!';
  if (ev.mapReady) return 'Đủ 4 mảnh bản đồ!';
  if (ev.piece) return 'Có thêm 1 mảnh bản đồ (' + ev.pieces + '/4)';
  if (ev.digged) return 'Kho báu: ' + ev.dig + '/3 con cá ở ' +
    L.LOCATIONS[ev.loc].name;
  return '';
}
function drawTreasurePieces(info, x, y, w, h) {
  var img = A.v6img('v8/map/village-map');
  var pw = (w - 8) / 2, ph = (h - 8) / 2;
  for (var i = 0; i < 4; i++) {
    var px = x + (i % 2) * (pw + 8), py = y + Math.floor(i / 2) * (ph + 8);
    if (i < info.pieces && img) {
      c.save(); A.rr(c, px, py, pw, ph, 12); c.clip();
      A.drawCover(c, img, x, y, w, h, 0.5);
      c.fillStyle = 'rgba(255,228,170,.14)'; R(px, py, pw, ph);
      c.restore();
    } else if (i < info.pieces) {
      A.texture(c, 'paper-cream', px, py, pw, ph, 12, 'rgba(255,230,180,.35)');
      A.drawImg(c, 'v8/map/compass', px + pw / 2, py + ph / 2, 76, 76, { shadow:true });
    } else {
      A.texture(c, 'paper-cream', px, py, pw, ph, 12, 'rgba(84,62,34,.62)');
      A.icon(c, 'lock', px + pw / 2, py + ph / 2 - 10, 50);
      txt('Mảnh ' + (i + 1), px + pw / 2, py + ph / 2 + 34, 19,
        'rgba(255,243,217,.92)', 'center', 800);
    }
    A.pxFrame(c, px + 1, py + 1, pw - 2, ph - 2, 11,
      i < info.pieces ? '#c9973f' : 'rgba(74,52,28,.8)', 3);
  }
  if (info.target >= 0)
    A.item(c, 'treasure', x + w - 52, y + h - 46, 104, 104, { shadow:true });
}
function drawVillageTreasure() {
  var info = L.treasureMapInfo(S);
  panel(44, 250, 632, 394, 26, '#fff6df');
  txt('Bản đồ kho báu bờ nước', 68, 290, 30, INK, 'left', 900);
  fitTxt(info.target >= 0 ? 'Đủ bản đồ' : info.pieces + '/4 mảnh',
    652, 290, 21, '#8a5a12', 'right', 180, 900);
  drawTreasurePieces(info, 68, 318, 584, 240);
  fitTxt(info.target >= 0
      ? 'Dấu X ở ' + L.LOCATIONS[info.target].name + ' · đã câu ' +
        info.dig + '/' + info.digNeed + ' con ở đó'
      : 'Bảo đảm mảnh: ' + info.since + '/' + info.pityFish + ' con cá câu tay',
    68, 588, 21, INK, 'left', 584, 800);
  bar(68, 608, 584, 18, info.target >= 0 ? info.dig / info.digNeed
    : info.since / info.pityFish, info.target >= 0 ? '#f2b52e' : '#3fa9f5');

  panel(44, 658, 632, 226, 26);
  if (info.target < 0) {
    txt('CÁCH LẤY MẢNH', 68, 690, 18, '#8a5a12', 'left', 900);
    A.item(c, 'treasure', 96, 730, 58, 58, { shadow:true });
    fitTxt('Rương khi câu tay: thêm ngay 1 mảnh', 134, 730, 21, INK, 'left', 518, 800);
    /* Dòng bảo đảm dài 536px ở bậc font nhỏ nhất nên đứng trọn bề
       ngang panel, không chen icon vào rồi cắt chữ. */
    fitTxt('Đủ 14 con cá chưa có mảnh: chắc chắn 1 mảnh',
      68, 770, 21, INK, 'left', 584, 800);
    fitTxt('Không hết hạn · lưới và rác không tính', 68, 802, 20, MUTED, 'left', 584, 700);
    var fishBtn = btn(190, 816, 340, 58, 'Ra câu', function () {
      modal = null; goScreen('fish'); SND.play('tap');
    }, { size:24, icon:'icons/nav-fish', iconSize:52 });
    fishBtn.label = 'Ra câu lấy mảnh bản đồ';
  } else {
    var loc = L.LOCATIONS[info.target];
    fitTxt('DẤU X Ở ' + loc.name.toUpperCase(), 68, 690, 20, '#8a5a12', 'left', 584, 900);
    fitTxt(info.hint, 68, 726, 22, INK, 'left', 584, 800);
    fitTxt('Câu tay 3 con cá bất kỳ ở đây là rương lộ ra',
      68, 762, 21, TEAL_D, 'left', 584, 800);
    fitTxt(rewardText(info.reward.coins, info.reward.shells, info.reward.exp) +
      (info.reward.keepsake ? ' · kỷ vật mới' : ''),
      68, 796, 20, '#8a5f08', 'left', 584, 800);
    var goBtn = btn(68, 816, 292, 58,
      S.loc === info.target ? 'Ra câu ở đây' : 'Đến ' + loc.name, function () {
        travelTo(info.target, ' — dấu X kho báu ở đây');
      }, { color:'#e09a12', size:23, icon:'icons/location', iconSize:50 });
    goBtn.label = 'Đi theo bản đồ kho báu';
    var mapBtn = btn(376, 816, 276, 58, 'Bản đồ làng', function () {
      ui.mapLoc = info.target; SND.play('mapOpen'); modal = { type:'locations' };
    }, { color:'#ffffff', textColor:TEAL_D, size:23,
         icon:'v8/map/compass', iconSize:50 });
    mapBtn.label = 'Xem ghim kho báu trên bản đồ làng';
  }

  panel(44, 898, 632, 302, 26);
  txt('Kỷ vật bờ nước', 68, 930, 26, INK, 'left', 900);
  fitTxt(info.keepsakeCount + '/6 · đã mở ' + fmt(info.opened) + ' rương',
    652, 930, 20, MUTED, 'right', 300, 800);
  info.keepsakes.forEach(function (k, i) {
    var x = 60 + (i % 2) * 308, y = 952 + Math.floor(i / 2) * 82;
    A.pxRect(c, x, y, 292, 76, k.got ? '#fff0c8' : 'rgba(122,90,54,.13)');
    A.pxFrame(c, x, y, 292, 76, 14, k.got ? '#c9973f' : 'rgba(122,90,54,.55)',
      k.got ? 4 : 3);
    c.save(); if (!k.got) c.globalAlpha = 0.42;
    A.drawImg(c, 'v8/badges/set-' + L.LOCATIONS[k.loc].id, x + 34, y + 38, 60, 60,
      { shadow:true });
    c.restore();
    fitTxt(k.name, x + 68, y + 26, 20, k.got ? INK : MUTED, 'left', 218, 900);
    fitTxt(k.got ? L.LOCATIONS[k.loc].name + ' · đã có'
        : k.unlocked ? L.LOCATIONS[k.loc].name + ' · chưa có'
        : 'Mở ở cấp ' + L.LOCATIONS[k.loc].level,
      x + 68, y + 56, 18, k.got ? '#0a6e61' : MUTED, 'left', 218, 700);
  });
}
/* Khoảnh khắc đủ mảnh / mở rương: một hộp xếp hàng sau popup cá như
   lên cấp (frame mở khi màn trống), không popup tự động nào khác. */
function drawTreasureMapModal(m) {
  var ev = m.ev, loc = L.LOCATIONS[ev.loc];
  panel(46, 240, W - 92, 760, 36, '#fff6df');
  var img = A.asset(loc.id);
  c.save(); A.rr(c, 70, 264, W - 140, 300, 28); c.clip();
  if (img) A.drawCover(c, img, 70, 264, W - 140, 300, 0.5);
  else A.bands(c, 70, 264, W - 140, 300, ['#35a7b8', '#1d8191', '#176276']);
  c.restore();
  A.pxFrame(c, 70, 264, W - 140, 300, 28, '#c9973f', 5);
  if (ev.opened) {
    A.item(c, 'treasure-coins', W / 2 + 168, 500, 126, 126, { shadow:true });
    A.item(c, 'treasure', W / 2 - 24, 440, 272, 272, { shadow:true });
  } else {
    A.drawImg(c, 'v8/map/compass', W / 2 - 190, 340, 92, 92, { shadow:true });
    A.item(c, 'treasure', W / 2 + 30, 452, 220, 220, { shadow:true });
    A.drawAnchored(c, 'v8/map/pin-open', W / 2 + 30, 392, 104, 0.5, 0.98,
      { shadow:true });
  }
  txt(ev.opened ? 'Mở được rương kho báu!' : 'Đủ bốn mảnh bản đồ!',
    W / 2, 626, 36, INK, 'center', 900);
  fitTxt(loc.name, W / 2, 676, 28, TEAL_D, 'center', 560, 900);
  if (ev.opened) {
    var r = ev.reward;
    fitTxt(rewardText(r.coins, r.shells, r.exp), W / 2, 728, 24, '#8a5f08',
      'center', 580, 900);
    if (r.keepsake) {
      fitTxt('Kỷ vật mới: ' + r.keepsake.name, W / 2, 776, 23, INK, 'center', 580, 900);
      wrap(r.keepsake.desc, W / 2, 818, 540, 20, MUTED, 'center', 28, 700);
    } else wrap('Nơi này đã có kỷ vật nên rương bù thêm 1 vỏ sò. Vòng bản đồ mới bắt đầu ngay.',
      W / 2, 784, 540, 20, MUTED, 'center', 28, 700);
    var see = btn(84, 896, 268, 72, 'Xem kho báu', function () {
      SND.play('paper'); goScreen('quests'); openVillage('khobau');
    }, { color:'#ffffff', textColor:TEAL_D, size:23,
         icon:'items/treasure', iconSize:54 });
    see.label = 'Xem kỷ vật kho báu';
    btn(368, 896, 268, 72, 'Câu tiếp', function () { modal = null; SND.play('tap'); },
      { color:'#e09a12', size:25, icon:'icons/nav-fish', iconSize:56 });
  } else {
    var reward = L.treasureMapReward(S, ev.loc);
    fitTxt(L.TREASURE_HINTS[ev.loc], W / 2, 724, 22, INK, 'center', 580, 800);
    wrap('Câu tay 3 con cá bất kỳ ở ' + loc.name + ' là rương lộ ra. Không hết hạn, đi lúc nào cũng được.',
      W / 2, 768, 540, 21, MUTED, 'center', 29, 700);
    fitTxt(rewardText(reward.coins, reward.shells, reward.exp) +
      (reward.keepsake ? ' · kỷ vật mới' : ''),
      W / 2, 856, 20, '#8a5f08', 'center', 580, 800);
    var later = btn(84, 896, 220, 72, 'Để sau', function () {
      modal = null; SND.play('tap');
    }, { color:'#ffffff', textColor:TEAL_D, size:23 });
    later.label = 'Để bản đồ kho báu sau';
    var go = btn(320, 896, 316, 72,
      S.loc === ev.loc ? 'Ra câu ở đây' : 'Đến ' + loc.name, function () {
        travelTo(ev.loc, ' — dấu X kho báu ở đây');
      }, { color:'#e09a12', size:24, icon:'icons/location', iconSize:56 });
    go.label = 'Đi theo bản đồ kho báu';
  }
}
function drawVillageModal(m) {
  panel(24, 64, 672, 1152, 34);
  A.drawImg(c, 'v8/icons/morning-market', 88, 126, 92, 92, { shadow:true });
  txt('Chuyện làng', 150, 112, 40, INK, 'left', 900);
  fitTxt('Bờ nước hôm nay · ' + photoDate(Date.now()), 150, 154, 20, MUTED, 'left', 400, 700);
  var unread = L.unreadLetters(S);
  /* Bốn tab từ đợt 14: nhãn thư rút còn "Thư · n" để chữ pixel không
     bị cắt, số thư mới vẫn đúng số thật. */
  [['ngay','Hôm nay','icons/calendar'],['mochi','Mochi','icons/cat'],
   ['thu', unread ? 'Thư · ' + unread : 'Thư','v8/icons/order-scroll'],
   ['khobau','Kho báu','items/treasure']]
  .forEach(function (it, i) {
    var on = m.tab === it[0];
    var b = btn(44 + i * 160, 182, 152, 58, it[1], function () {
      m.tab = it[0]; if (it[0] !== 'thu') m.letter = null;
      dropVillageCache(); SND.play('paper');
    }, { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#5a6b63', size:21,
         icon:it[2], iconSize:38 });
    b.label = 'Chuyện làng: ' + it[0];
  });
  if (m.tab === 'khobau') drawVillageTreasure();
  else if (m.tab === 'mochi') drawVillageMochi(m);
  else if (m.tab === 'thu' && m.letter) drawVillageLetter(m);
  else if (m.tab === 'thu') drawVillageLetters(m);
  else drawVillageToday();
  closeBtn(W - 118, 82);
}

function drawModal() {
  if (!modal) return;
  buttons = [];
  var m = modal;
  if (!(m.type === 'locations' && A.v6img('v8/map/village-map'))) dim();
  if (m.type === 'catch' || m.type === 'treasure' || m.type === 'trash') {
    var age = Math.min(1, Math.max(0, (T - m.at) * 3.2));
    /* Popup trồi lên từng nấc 6px rồi đứng yên (không thu phóng): mọi
       pixel/chữ vẫn trên lưới 2px trong suốt chuyển động */
    var popY = Math.floor((1 - age) * 10) * 6;
    c.save(); c.translate(0, popY);
    var btn0 = buttons.length, txt0 = textLog.length;
    panel(46, 252, W - 92, 712, 36);
    if (m.type === 'catch') {
      var f = m.fish, sp = L.SPECIES_BY_ID[f.sp], r = L.RARITIES[sp.rarity];
      var market = L.marketPriceInfo(S, f, Date.now());
      waterInset(70, 276, W - 140, 330, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
      c.save(); A.rr(c, 70, 276, W - 140, 330, 28); c.clip();
      if (sp.rarity >= 3) { c.fillStyle = 'rgba(45,25,95,.38)'; R(70, 276, W - 140, 330); }
      if (sp.rarity >= 2 || f.variant) {
        /* hào quang tia pixel quay chậm từng nấc, màu theo độ hiếm/biến thể */
        var rayCols = f.variant === 'cauvong'
          ? ['rgba(255,110,140,.30)','rgba(255,200,80,.30)','rgba(110,230,180,.30)','rgba(110,170,255,.30)']
          : f.variant === 'vang' || sp.rarity === 4 ? ['rgba(255,200,70,.34)','rgba(255,230,150,.18)']
          : sp.rarity === 3 ? ['rgba(190,130,255,.32)','rgba(220,190,255,.16)']
          : ['rgba(110,200,255,.28)','rgba(190,230,255,.14)'];
        var spin = Math.floor(T * 3) * 0.09;
        for (var ri = 0; ri < 16; ri++) {
          var ra = spin + ri * Math.PI / 8;
          c.fillStyle = rayCols[ri % rayCols.length];
          for (var rd = 40; rd < 330; rd += 14)
            R(A.snap(W / 2 + Math.cos(ra) * rd) - 7,
                       A.snap(448 + Math.sin(ra) * rd * 0.72) - 7, 14, 14);
        }
      }
      for (var i = 0; i < 26; i++) {
        var tw2 = Math.abs(Math.sin(T * 3 + i * 1.9));
        if (tw2 > 0.3) A.sparkle(c, 100 + A.hash(i * 13) * 520, 300 + A.hash(i * 7) * 280,
          5 + tw2 * 8, sp.rarity >= 2 || f.variant ? '#ffe08a' : 'rgba(255,255,255,.80)');
      }
      A.drawAnchored(c, 'tank-rong', 118, 610, 170, 0.5, 1.0);
      A.drawAnchored(c, 'tank-rong', 612, 610, 142, 0.5, 1.0, { flip: true });
      A.drawAnchored(c, 'tank-sanh', 566, 610, 92, 0.5, 1.0);
      for (i = 0; i < 14; i++) {
        A.bubble(c, 100 + A.hash(i * 13) * 520, 590 - ((T * 40 + A.hash(i * 7) * 300) % 300), 3 + A.hash(i) * 6);
      }
      var jump = Math.sin(Math.min(1, (T - m.at) * 1.6) * Math.PI) * -34;
      var framed = sp.rarity >= 2 || !!f.variant;
      A.drawFish(c, sp, f.variant, W / 2, 448 + jump + Math.sin(T * 2.4) * 8,
        Math.min(framed ? 400 : 420, 265 + f.size * 1.45), 1, T * 1.4,
        { rot: Math.sin(T * 2.4) * 0.06, maxH: framed ? 238 : 272, glow: sp.rarity >= 2 });
      c.restore();
      if (framed)
        A.drawImg(c, 'v8/frames/' + (f.variant || sp.rarity >= 4 ? 'fish-legendary'
          : sp.rarity === 3 ? 'fish-epic' : 'fish-rare'), W / 2, 441, 600, 352);
      A.pxFrame(c, 70, 276, W - 140, 330, 28,
        f.variant === 'cauvong' ? '#9a5ae0' : f.variant === 'vang' ? '#d98f0a' : r.color,
        sp.rarity >= 2 || f.variant ? 8 : 4);
      var badge = m.isNew ? ['LOÀI MỚI', '#d94f33', 'star-exp']
        : m.isBiggest ? ['TO NHẤT TỪ TRƯỚC', '#b45a08', 'crown']
        : m.isRecord ? ['KỶ LỤC LOÀI', '#0a6e61', 'ruler'] : null;
      if (badge) {
        /* Ruy băng bậc thang pixel (không xoay): hai đuôi lệch nấc 6px */
        c.fillStyle = 'rgba(30,18,8,.45)'; R(58, 286, 292, 54);
        c.fillStyle = badge[1]; A.rr(c, 54, 278, 292, 54, 12); c.fill();
        R(46, 290, 12, 30); R(342, 284, 12, 30);
        A.pxFrame(c, 54, 278, 292, 54, 12, '#f0cf8a', 4);
        A.icon(c, badge[2], 88, 305, 42);
        fitTxt(badge[0], 224, 306, 24, '#fff', 'center', 232, 900);
      }
      if (marketTagText(market)) drawMarketTag(market, 630, 305, 'right');
      for (i = 0; i <= sp.rarity; i++)     /* sao độ hiếm, đọc được không cần chữ */
        A.icon(c, 'star-exp', W / 2 + (i - sp.rarity / 2) * 42, 582, 40, { shadow: true });
      txt(f.variant === 'cauvong' ? 'CÁ CẦU VỒNG — CỰC PHẨM!'
        : f.variant === 'vang' ? 'CÁ VÀNG!'
        : sp.rarity >= 3 ? 'CÁ ' + r.name.toUpperCase() + '!' : 'Câu được rồi!', W / 2, 642, 30,
        sp.rarity >= 2 ? '#8a5f08' : MUTED, 'center', 900);
      fitTxt(sp.name, W / 2, 696, 46, INK, 'center', W - 140, 900);
      rarityPill(sp, f.variant, W / 2, 744, 'center');
      [['ruler', f.size + ' cm'], ['scale', f.kg + ' kg'],
       ['coin', fmt(market ? market.price : L.baseSellPrice(S, f)) + ' xu'], ['star-exp', '+' + f.exp + ' EXP']]
        .forEach(function (mt, mi) {
          var cx = 58 + mi * 154;
          c.fillStyle = 'rgba(122,90,54,.14)'; A.rr(c, cx, 768, 148, 64, 12); c.fill();
          A.pxFrame(c, cx, 768, 148, 64, 12, 'rgba(122,90,54,.45)', 2);
          A.icon(c, mt[0], cx + 74, 786, 34);
          fitTxt(mt[1], cx + 74, 816, 23, '#40544e', 'center', 140, 900);
        });
      var idx = S.basket.indexOf(f);
      btn(64, 842, 176, 82, 'Bán ngay', function () {
        var j = S.basket.indexOf(f);
        if (j >= 0) { var p = L.sellBasketAt(S, j, Date.now()); SND.play('coins'); toast('+' + fmt(p) + ' xu'); }
        modal = null; save();
      }, { color: '#e09a12', size: 24, icon:'icons/coin-pouch', iconSize:60 });
      btn(252, 842, 160, 82, 'Vào bể', function () {
        if (idx >= 0 && L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể'); modal = null; }
        else toast('Bể đầy rồi — cá vẫn nằm trong giỏ nhé');
        save();
      }, { color: '#1d86c9', size: 24, icon:'icons/nav-tank', iconSize:62 });
      btn(424, 842, 232, 82, 'Giữ trong giỏ', function () { modal = null; SND.play('tap'); },
        { size: 23, icon:'icons/nav-basket', iconSize:62 });
      /* Một dòng đáy nói đủ việc vừa xảy ra: kho báu và manh mối có
         thể xong trong cùng một con cá, không việc nào bị nuốt. */
      var catchNotes = [], mapNote = mapCatchNote(m.map);
      /* Ba việc trùng một con cá thì mỗi việc một dạng ngắn, không việc
         nào bị cắt mất ở cuối dòng pixel. */
      if (m.pinnedDone) catchNotes.push(mapNote || m.clueDone
        ? 'Xong ghim!' : 'Xong loài đã ghim!');
      if (mapNote) catchNotes.push(m.pinnedDone
        ? mapNote.replace('Có thêm 1 mảnh bản đồ ', 'mảnh ').replace(/[()]/g, '')
            .replace('Đủ 4 mảnh bản đồ!', 'đủ 4 mảnh!')
            .replace('Rương kho báu đã lộ ra!', 'rương lộ ra!')
            /* đào chỉ tiến ở nơi đang đứng nên bỏ tên nơi là đủ nghĩa */
            .replace(/Kho báu: (\d\/3) con cá ở .*/, 'kho báu $1')
        : mapNote);
      if (m.clueDone) catchNotes.push(catchNotes.length
        ? 'manh mối xong' : 'Manh mối xong — vào Nhiệm Vụ nhận thưởng!');
      fitTxt(catchNotes.length ? catchNotes.join(' · ')
          : L.basketFull(S) ? 'Giỏ đã đầy — bán bớt rồi câu tiếp nhé'
          : market && market.percent
            ? 'Giá gốc ' + fmt(market.basePrice) + ' xu · chợ ' + marketDeltaText(market.delta)
            : 'Giỏ ' + S.basket.length + '/' + L.basketCap(S.upgrades.basket) + ' con',
        W / 2, 944, 20, catchNotes.length ? '#0a6e61' : L.basketFull(S) ? '#c94a4a' : MUTED, 'center', 584, 800);
    } else if (m.type === 'treasure') {
      waterInset(70, 276, W - 140, 300, L.LOCATIONS[S.loc].id);
      A.item(c, 'treasure-coins', W / 2 + 178, 500, 130, 130, { shadow: true });
      A.item(c, 'treasure', W / 2 - 20, 432 + Math.sin(T * 2.2) * 7, 300, 300, { shadow: true });
      A.icon(c, 'sparkles', W / 2 - 170, 360, 76); A.icon(c, 'sparkles', W / 2 + 176, 410, 62);
      txt('Kho báu dưới nước!', W / 2, 580, 42, INK, 'center', 900);
      wrap('Một chiếc rương cũ đầy xu mắc vào lưỡi câu của bạn.', W / 2, 646, 470, 25, MUTED, 'center', 34);
      A.icon(c, 'coin', W / 2 - 118, 744, 70); txt('+' + fmt(m.coins) + ' xu', W / 2 + 24, 744, 44, '#8a5f08', 'center', 900);
      /* Rương ngẫu nhiên là nguồn mảnh nhanh (đợt 14); đang có dấu X
         thì nói rõ bản đồ đang chờ, không im lặng nuốt mảnh. */
      fitTxt(mapCatchNote(m.map) || (m.map && m.map.loc >= 0
          ? 'Bản đồ kho báu đang chờ ở ' + L.LOCATIONS[m.map.loc].name : ''),
        W / 2, 800, 21, '#0a6e61', 'center', 580, 800);
      btn(190, 838, 340, 82, 'Tuyệt vời!', function () { modal = null; }, { color: '#e09a12', size: 29, icon:'icons/coin-pouch', iconSize:68 });
    } else {
      waterInset(70, 276, W - 140, 300, L.LOCATIONS[S.loc].id);
      A.item(c, { 'Chiếc Ủng Cũ':'trash-ung', 'Lon Nước Rỗng':'trash-lon', 'Cành Cây Khô':'trash-canh',
        'Chai Nhựa':'trash-chai', 'Bánh Xe Đạp Cũ':'trash-banhxe', 'Mũ Rơm Rách':'trash-mu' }[m.name] || 'trash-ung',
        W / 2, 432 + Math.sin(T * 2.2) * 7, 280, 280, { shadow: true });
      fitTxt(m.name, W / 2, 580, 40, INK, 'center', W - 140, 900);
      wrap('Không phải cá, nhưng dọn sạch bờ hồ cũng đáng khen. Bác ve chai trả bạn ít xu.',
        W / 2, 650, 480, 25, MUTED, 'center', 34);
      A.icon(c, 'coin', W / 2 - 92, 760, 62); txt('+' + m.coins + ' xu', W / 2 + 20, 760, 38, '#8a5f08', 'center', 900);
      btn(190, 838, 340, 82, 'Câu tiếp thôi', function () { modal = null; }, { size: 28, icon:'icons/nav-fish', iconSize:68 });
    }
    c.restore();
    /* Nút đăng ký trong lúc canvas đang dịch popY: cộng lại để chạm
       đúng chỗ mắt thấy, kể cả chạm nhanh ngay khi popup trồi lên. */
    for (var bi = btn0; bi < buttons.length; bi++) buttons[bi].y += popY;
    for (var ti = txt0; ti < textLog.length; ti++) textLog[ti].y += popY;
  }
  else if (m.type === 'locations') drawMapModal();
  else if (m.type === 'calendar') drawCalendarModal();
  else if (m.type === 'market') drawMarketModal();
  else if (m.type === 'sellBasket') drawSellBasketModal(m);
  else if (m.type === 'tankFish') drawTankFishModal(m);
  else if (m.type === 'catGift') drawCatGiftModal(m);
  else if (m.type === 'reputation') drawReputationModal(m);
  else if (m.type === 'breed') drawBreedModal();
  else if (m.type === 'tankPlan') drawTankPlanModal();
  else if (m.type === 'baby') drawBabyModal(m);
  else if (m.type === 'records') drawRecordsModal();
  else if (m.type === 'titles') drawTitlesModal();
  else if (m.type === 'journal') drawJournalModal();
  else if (m.type === 'guests') drawGuestsModal(m);
  else if (m.type === 'village') drawVillageModal(m);
  else if (m.type === 'treasureMap') drawTreasureMapModal(m);
  else if (m.type === 'backupConfirm') drawBackupConfirm(m);
  else if (m.type === 'backupError') drawBackupError(m);
  else if (m.type === 'backupDone') drawBackupDone(m);
  else if (m.type === 'about') drawAboutModal(m);
  else if (m.type === 'species') {
    var sp2 = m.sp, rec = S.collection[sp2.id], got = rec && rec.n > 0;
    /* Đợt 15: gợi ý đọc thẳng L.speciesGuide (chính các hệ số trong
       rollSpecies/rollCatch), app không tự chế điều kiện. Chiều cao
       panel theo SỐ DÒNG THẬT sau khi wrap; chữ trong 500px, dải trên
       88px riêng cho nút X + trăng. Loài chưa gặp vẫn bóng đen, không
       tên; loài đã gặp giữ số lần/kỷ lục và thêm biến thể thật. */
    var guide = L.speciesGuide(S, sp2.id, env());
    var desc2 = 'Chỉ sống ở ' + guide.location.name +
      (sp2.night ? ' · cá đêm' : '') +
      ' · cỡ thường khoảng ' + sp2.baseSize + ' cm. Không có ở nơi khác.';
    var tipEntries = got
      ? [{ text:'Đã câu ' + rec.n + ' lần · con to nhất ' + rec.best + ' cm', color:TEAL_D },
         { text:'Biến thể: Vàng x' + (rec.vang || 0) +
             ' · Cầu Vồng x' + (rec.cauvong || 0), color:INK },
         { text:guide.setText, color:MUTED }]
      : [{ text:guide.nowText,
           color: guide.status === 'hop' ? '#0a6e61'
             : guide.status === 'khoa' || guide.status === 'chua' ? '#b45a08' : TEAL_D }]
          .concat(guide.lines.map(function (ln) { return { text:ln, color:INK }; }),
                  [{ text:guide.setText, color:MUTED }]);
    var descLines = wrapLines(desc2, 500, 23, 600), tipRows = [];
    tipEntries.forEach(function (en) {
      wrapLines('- ' + en.text, 500, 21, 700).forEach(function (ln) {
        tipRows.push({ text:ln, color:en.color });
      });
    });
    var tipLines = tipRows.map(function (r) { return r.text; });
    var imgH = got ? 210 : 184, rel = { img: 88 };
    rel.title = rel.img + imgH + 40; rel.pill = rel.title + 46;
    rel.desc = rel.pill + 42;
    rel.tip = rel.desc + descLines.length * 30 + 8;
    var buttonsH = got ? 66 : 142;   /* chưa gặp: ghim + đi câu, hai nút thật */
    rel.buttons = rel.tip + (tipLines.length - 1) * 28 + 32;
    var panelH = rel.buttons + buttonsH + 24;
    var px = 56, pw = W - 112;
    var py = L.clamp(Math.round(640 - panelH / 2), 110, H - panelH - 14);
    panel(px, py, pw, panelH, 34);
    waterInset(84, py + rel.img, W - 168, imgH, guide.location.id, !got);
    c.save(); A.rr(c, 84, py + rel.img, W - 168, imgH, 26); c.clip();
    A.drawAnchored(c, 'tank-rong', 132, py + rel.img + imgH - 4, 150, 0.5, 1.0);
    A.drawAnchored(c, 'tank-sanh', 596, py + rel.img + imgH - 4, 84, 0.5, 1.0);
    A.drawFish(c, sp2, '', W / 2, py + rel.img + imgH / 2 + Math.sin(T * 2.4) * 8, 320, 1, T,
      got ? { maxH:190 } : { silhouette: '#0c1f2c', maxH:164 });   /* bóng đen đục hẳn */
    c.restore();
    if (guide.pinned) {
      c.fillStyle = '#e09a12'; A.rr(c, 84, py + rel.img + 8, 104, 38, 9); c.fill();
      A.pxFrame(c, 85, py + rel.img + 9, 102, 36, 8, 'rgba(90,55,10,.85)', 2);
      A.icon(c, 'location', 106, py + rel.img + 27, 34);
      txt('GHIM', 150, py + rel.img + 28, 21, '#ffffff', 'center', 900);
    }
    if (sp2.night) A.icon(c, 'moon', 116, py + 46, 58, { shadow: true });
    fitTxt(got ? sp2.name : 'Loài chưa gặp', W / 2, py + rel.title, 42, INK, 'center', pw - 56, 900);
    rarityPill(sp2, '', W / 2, py + rel.pill, 'center');
    descLines.forEach(function (ln, i) { txt(ln, W / 2, py + rel.desc + i * 30, 23, MUTED, 'center', 600); });
    tipRows.forEach(function (r, i) {
      txt(r.text, 110, py + rel.tip + i * 28, 21, r.color, 'left', 700);
    });
    var spLoc = guide.location, spOpen = guide.unlocked, by = py + rel.buttons;
    if (!got) {
      var otherPin = V8().pinnedSpecies && V8().pinnedSpecies !== sp2.id;
      var pinBtn = btn(px + 74, by, pw - 148, 66,
        guide.pinned ? 'Bỏ ghim loài này'
          : otherPin ? 'Đổi ghim sang loài này' : 'Ghim loài này làm mục tiêu',
        function () {
          if (L.pinnedSpeciesInfo(S) && V8().pinnedSpecies === sp2.id) {
            L.unpinSpecies(S); toast('Đã bỏ ghim');
          } else {
            var r = L.pinSpecies(S, sp2.id);
            toast(r.ok ? 'Đã ghim — biển mục tiêu sẽ nhắc' : r.why);
          }
          SND.play('paper'); save(true);
        }, { color: guide.pinned ? '#ffffff' : '#e09a12',
             textColor: guide.pinned ? TEAL_D : '#ffffff', size:24,
             icon:'icons/location', iconSize:52 });
      pinBtn.label = (guide.pinned ? 'Bỏ ghim loài ' : 'Ghim loài ') + sp2.id;
      by += 76;
    }
    var goBtn = btn(px + 74, by, pw - 148, 66,
      spOpen ? 'Đến ' + spLoc.name + ' câu loài này' : spLoc.name + ' mở ở cấp ' + spLoc.level,
      function () {
        if (!spOpen) { SND.play('denied'); toast('Còn ' + fmt(expToLevel(spLoc.level)) + ' EXP nữa'); return; }
        travelTo(sp2.loc, sp2.night && spLoc.kind !== 'moon' ? ' — loài này hay ra ban đêm' : '');
      }, { color: spOpen ? TEAL : '#8d7a63', size: 24,
           icon: spOpen ? 'icons/location' : 'icons/lock', iconSize:52 });
    goBtn.label = spOpen ? 'Đến nơi của loài ' + sp2.id : 'Nơi khóa của loài ' + sp2.id;
    var xBtn = closeBtn(px + pw - 76 - 14, py + 10);   /* SAU CÙNG: trên ảnh/cá, thắng chạm */
    lastSpeciesLayout = { got: !!got, species: sp2.id, textMaxW: 500,
      pinned: guide.pinned, status: guide.status, guide: guide,
      panel: { x: px, y: py, w: pw, h: panelH },
      image: { x: 84, y: py + rel.img, w: W - 168, h: imgH },
      close: { x: xBtn.x, y: xBtn.y, w: xBtn.w, h: xBtn.h },
      descLines: descLines, tipLines: tipLines,
      descY: py + rel.desc, tipY: py + rel.tip, lineH: 28,
      contentBottom: py + panelH - 22 };
  }
  else if (m.type === 'help') {
    panel(36, 170, W - 72, 940, 34);
    A.icon(c, 'help', 100, 232, 74); txt('Cách chơi', 150, 232, 40, INK, 'left', 900);
    var pages = [
      [['nav-fish','Quăng cần', 'GIỮ nút xanh, kim lực chạy qua lại — THẢ tay khi kim trong vùng vàng để cá cắn nhanh và hiếm hơn.'],
       ['bite-exclaim','Giật cần', 'Chờ phao nhấp. Khi dấu chấm than đỏ hiện lên, chạm GIẬT CẦN ngay, chậm là cá chạy mất.'],
       ['fish','Kéo cá', 'GIỮ kéo tới sát mép vàng, NHẢ hẳn cho kim về vạch trắng rồi kéo tiếp. Căng quá là đứt dây.'],
       ['nav-basket','Giỏ cá', 'Cá quý có biển GIỮ. Nút Chợ Sớm hiện loài +20% và nơi chợ đông hôm nay.'],
       ['location','6 địa điểm', 'Lên cấp để mở Suối Trong, Hồ Sen, Sông Lớn, Bờ Biển và Hồ Trăng — mỗi nơi 12 loài riêng.']],
      [['nav-tank','Bể cá', 'Cho ăn, vệ sinh, trang trí, bể tự sinh xu. Kế hoạch bể chỉ việc tiếp theo, cặp cá con và điều còn thiếu.'],
       ['net','Lưới bị động', 'Đặt lưới ở nơi đã mở, cá tự vào theo thời gian thật, kể cả khi bạn tắt game (trần 8 giờ).'],
       ['fish-rain','Thời tiết + sự kiện', 'Chạm thẻ thời tiết để mở Lịch bờ nước: giờ game, mưa nắng sắp tới, Mưa Cá và Trăng Tròn.'],
       ['cat','Mochi + chuyện làng', 'Nút Chuyện làng ở Nhiệm Vụ: gợi ý mỗi ngày, trò giỏ của Mochi, thư mốc lớn và bản đồ kho báu bốn mảnh.'],
       ['rainbow-fish','Cá Vàng + Cầu Vồng', 'Cực hiếm, giá gấp 6 và 18 lần. Mồi xịn, bùa may, cần tốt và sự kiện giúp dễ gặp hơn.']],
      [['v8/icons/order-scroll','Đơn làng + Sổ Khách Quý', 'Đơn làng giao cá trong giỏ lấy vỏ sò. Nút Khách Quý mở sổ 8 đơn lớn: góp từng con an toàn, không hết hạn.'],
       ['v8/icons/workshop','Xưởng vỏ sò', 'Trong Shop: chế thính, bùa cá hiếm, thính cá lạ, phao may mắn, đồ cho bể, Mochi và lưới.'],
       ['v8/icons/clue','Manh mối + tuần lễ', 'Mỗi ngày một manh mối cá quý, đúng nơi đúng lúc dễ ra gấp 3. Tuần lễ và mùa cho mục tiêu dài hạn, bỏ lỡ không phạt.'],
       ['v8/icons/set-album','Bộ sưu tầm + nhật ký', 'Sổ Cá lọc loài còn thiếu; chạm bóng cá xem gợi ý thật và ghim một mục tiêu. Có 16 bộ, kỷ lục và nhật ký.'],
       ['v8/icons/exhibition','Bể cá + chế độ ảnh', 'Triển lãm chấm bể mỗi tuần, cá con có gen và tính cách. Nút máy ảnh ở cảnh câu và bể để tải PNG.']]
    ];
    pages[ui.helpPage].forEach(function (s2, i) {
      var y = 300 + i * 144;
      A.drawImg(c, s2[0].indexOf('/') >= 0 ? s2[0] : 'icons/' + s2[0], 104, y + 26, 82, 82, { shadow: true });
      txt(s2[1], 162, y, 29, INK, 'left', 900);
      wrap(s2[2], 162, y + 44, W - 234, 22, MUTED, 'left', 29, 600);
    });
    btn(120, 1086 - 66, 200, 68, 'Trang trước', function () { ui.helpPage = Math.max(0, ui.helpPage - 1); },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 0, reason:'Đang ở trang đầu rồi', size: 23 });
    txt((ui.helpPage + 1) + '/3', W / 2, 1054, 23, MUTED, 'center', 800);
    btn(400, 1020, 200, 68, 'Trang sau', function () { ui.helpPage = Math.min(2, ui.helpPage + 1); },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 2, reason:'Đang ở trang cuối rồi', size: 23 });
    closeBtn(W - 134, 190);   /* trên cùng */
  }
  else if (m.type === 'welcome') {
    panel(46, 232, W - 92, 782, 36);
    c.save(); A.rr(c, 70, 256, W - 140, 336, 28); c.clip();
    var wbg = A.asset('ao');
    if (wbg) A.drawCover(c, wbg, 70, 256, W - 140, 336, 0.46);
    else { c.fillStyle = '#37b6c9'; R(70, 256, W - 140, 336); }
    ['ao10', 'ao8', 'ao2'].forEach(function (id, fi) {
      A.drawFish(c, L.SPECIES_BY_ID[id], '', 430 + fi * 74 + Math.sin(T * 0.8 + fi * 2) * 18,
        520 + fi * 26, 104 - fi * 14, fi % 2 ? -1 : 1, T, { phase: fi * 2, water: true });
    });
    var wdock = A.v3img('dock');
    if (wdock) A.drawSpriteAt(c, wdock, 58, 472, 384, 62);
    A.drawAnchored(c, 'prop-basket', 238, 490, 52, 0.5, 1.0);
    A.drawCat(c, 178, 488, 0.82, T, T < catHappyUntil);
    A.drawCharacter(c, 316, 488, 0.76, T, 'idle');
    A.drawAnchored(c, 'prop-bucket', 408, 492, 68, 0.5, 1.0);
    c.restore();
    A.pxFrame(c, 71, 257, W - 142, 334, 27, 'rgba(74,52,28,.85)', 3.5);
    c.save(); c.shadowColor = 'rgba(8,38,52,.45)'; c.shadowBlur = 0; c.shadowOffsetY = 6;
    c.fillStyle = '#123f4c'; A.rr(c, 104, 610, 512, 92, 24); c.fill(); c.restore();
    A.texture(c, 'wood-dark-teal', 104, 610, 512, 92, 24, 'rgba(5,28,38,.15)');
    A.pxFrame(c, 106, 612, 508, 88, 23, '#7a5a36', 4);
    A.pxFrame(c, 112, 618, 496, 76, 20, 'rgba(240,215,170,.8)', 2);
    A.icon(c, 'nav-fish', 158, 656, 78, { shadow: true });
    A.icon(c, 'fish', 570, 656, 70, { shadow: true });
    /* Logo là glyph pixel thật: viền 1 pixel art + bóng cứng lệch chẵn */
    var logo = PF.draw(c, 'Câu Cá Chill', W / 2 + 6, 658, 56, '#ffd76e', 'center', 900,
      { outline: '#4a3218', shadow: { color: 'rgba(0,0,0,.6)', x: 0, y: 2 } });
    logText('Câu Cá Chill', W / 2 + 6, 658, 56, 'center', logo.width, false);
    wrap('Ngồi bên ao với mèo Mochi, câu 72 loài cá ở 6 địa điểm, nuôi bể cá của riêng bạn. Không năng lượng, không quảng cáo — chỉ chill.',
      W / 2, 726, 560, 22, MUTED, 'center', 28);
    [['nav-fish','1 · QUĂNG',['Giữ rồi thả','ở vùng vàng']],
     ['bite-exclaim','2 · GIẬT',['Thấy chấm','than là giật']],
     ['nav-tank','3 · NUÔI',['Bán xu hoặc','thả vào bể']]].forEach(function (st, i) {
      var x = 70 + i * 200;
      panel(x, 800, 190, 96, 16);
      A.icon(c, st[0], x + 28, 848, 46, { shadow: true });
      txt(st[1], x + 56, 822, 20, INK, 'left', 900);
      st[2].forEach(function (ln, li) { txt(ln, x + 56, 848 + li * 26, 17, MUTED, 'left', 700); });
    });
    btn(150, 908, 420, 88, 'Bắt đầu câu thôi!', function () {
      S.tutorialSeen = true; modal = null; SND.play('splash'); save(true);
    }, { size: 31, icon:'icons/nav-fish', iconSize:82 });
  }
  else if (m.type === 'offline') {
    var rep = m.rep, hrs = Math.min(8, rep.gapMs / 3600000);
    panel(56, 340, W - 112, 560, 34);
    A.icon(c, 'sunrise', W / 2, 436, 132, { shadow: true });
    txt('Trong lúc bạn vắng mặt', W / 2, 522, 38, INK, 'center', 900);
    txt('(' + (hrs >= 1 ? hrs.toFixed(1) + ' giờ' : Math.round(rep.gapMs / 60000) + ' phút') +
      (rep.gapMs > 8 * 3600000 ? ', tính tối đa 8 giờ' : '') + ')', W / 2, 568, 22, MUTED, 'center', 700);
    var lines = [];
    if (rep.coins) lines.push(['nav-tank', 'Bể cá sinh ' + fmt(rep.coins) + ' xu (vào Bể để thu)']);
    if (rep.netFish) lines.push(['net', 'Lưới bắt được ' + rep.netFish + ' con cá']);
    if (rep.grew) lines.push(['sprout', rep.grew + ' cá trong bể đã lớn thêm']);
    lines.forEach(function (ln, i) {
      A.icon(c, ln[0], 112, 640 + i * 52, 56);
      fitTxt(ln[1], 154, 640 + i * 52, 25, INK, 'left', W - 240, 800);
    });
    var netTotal = Object.keys(S.nets).reduce(function (a, k) { return a + S.nets[k].fish.length; }, 0);
    if (netTotal || Math.floor(S.tank.pending) > 0) {
      btn(96, 796, 340, 82, 'Thu hết ngay', function () {
        var coins = L.collectTank(S), fish = 0;
        Object.keys(S.nets).forEach(function (k) {
          var r = L.collectNet(S, +k, Date.now()); fish += r.n; coins += r.coins;
        });
        modal = null; SND.play('claim'); burst(W / 2, 620, 'spark', 28);
        toast('Đã thu ' + fish + ' cá vào giỏ' + (coins ? ' và ' + fmt(coins) + ' xu' : ''));
        save(true);
      }, { color:'#e09a12', size: 28, icon:'icons/coin-pouch', iconSize:64,
           sub: netTotal + ' cá lưới · ' + fmt(S.tank.pending) + ' xu bể' });
      btn(452, 796, 172, 82, 'Để sau', function () { modal = null; SND.play('tap'); },
        { color:'#ffffff', textColor:TEAL_D, size: 26 });
    } else
      btn(180, 796, 360, 82, 'Hay quá!', function () { modal = null; SND.play('coins'); }, { size: 29, icon:'icons/heart', iconSize:62 });
  }
  else if (m.type === 'levelup') {
    var unlocked = L.LOCATIONS.filter(function (l) { return l.level === m.level; })[0];
    var unlockedIdx = unlocked ? L.LOCATIONS.indexOf(unlocked) : -1;
    var nextLoc = L.LOCATIONS.filter(function (l, i) { return !L.locUnlocked(S, i); })[0];
    panel(66, 300, W - 132, 600, 34);
    for (var li = 0; li < 20; li++) {
      var la = Math.floor(T * 3) * 0.08 + li * Math.PI / 10;
      c.fillStyle = li % 2 ? 'rgba(242,181,46,.30)' : 'rgba(127,240,216,.24)';
      for (var ld = 78; ld < 168; ld += 16)
        R(A.snap(W / 2 + Math.cos(la) * ld) - 7, A.snap(452 + Math.sin(la) * ld * 0.78) - 7, 14, 14);
    }
    A.icon(c, 'title-medal', W / 2, 452, 190, { shadow: true });
    txt('' + m.level, W / 2, 430, m.level > 9 ? 62 : 76, '#6b4305', 'center', 900);
    txt('LÊN CẤP ' + m.level + '!', W / 2, 590, 46, INK, 'center', 900);
    fitTxt('Danh hiệu: ' + L.titleOf(S), W / 2, 640, 26, TEAL_D, 'center', W - 200, 900);
    wrap(unlocked ? 'Mở khóa ' + unlocked.name + ' — ' + unlocked.desc + ' 12 loài mới đang chờ.'
        : nextLoc ? 'Mốc tiếp theo: cấp ' + nextLoc.level + ' mở ' + nextLoc.name +
            ' (còn ' + fmt(expToLevel(nextLoc.level)) + ' EXP).'
        : 'Mọi địa điểm đã mở. Giờ là lúc săn cá hiếm và trọn sổ 72 loài.',
      W / 2, 696, 470, 24, MUTED, 'center', 33);
    if (unlocked) {
      btn(106, 792, 300, 84, 'Đến ' + unlocked.name, function () {
        S.loc = unlockedIdx; ambientLoc = -1; resetFishing(); modal = null;
        goScreen('fish'); SND.play('splash'); toast(unlocked.name); save();
      }, { size: 26, icon:'icons/location', iconSize:64 });
      btn(422, 792, 192, 84, 'Ở lại', function () { modal = null; SND.play('tap'); },
        { color:'#ffffff', textColor:TEAL_D, size: 26 });
    } else
      btn(180, 792, 360, 84, 'Câu tiếp thôi!', function () { modal = null; SND.play('tap'); },
        { size: 29, icon:'icons/nav-fish', iconSize:68 });
  }
  else if (m.type === 'reset') {
    panel(66, 400, W - 132, 440, 34);
    A.icon(c, 'trash', W / 2, 490, 122, { shadow: true });
    txt('Chơi lại từ đầu?', W / 2, 572, 38, INK, 'center', 900);
    wrap('Toàn bộ cá, xu, cấp và bể cá hiện tại sẽ mất hẳn, không khôi phục được.',
      W / 2, 638, 470, 24, MUTED, 'center', 33);
    btn(106, 726, 240, 78, 'Thôi, giữ lại', function () { modal = null; }, { size: 26 });
    btn(374, 726, 240, 78, 'Xóa hết', function () {
      S = L.newState(Date.now()); normalizeSettings(S); ensureAll(Date.now()); dropRecordCache(); dropGuestCache();
      ui.mapLoc = 0; ambientLoc = -1; resetFishing(); screen = 'fish'; modal = { type:'welcome' };
      syncScene();
      SND.setSettings(S.settings); save(true);
    }, { color: '#c94a4a', size: 26 });
  }
}


/* ================================================================
   V8 ĐỢT 8 — HƯỚNG DẪN TƯƠNG TÁC NGƯỜI MỚI
   Một biển gỗ pixel không chặn: chỉ đúng việc kế tiếp (quăng -> giật
   -> kéo -> bán -> đơn làng) và khoanh sáng đúng nút cần chạm. Biển
   không ăn chạm (chạm xuyên xuống game), chỉ nút Bỏ qua là nút thật.
   Bước SUY TỪ DỮ LIỆU SẴN CÓ (stats/giỏ/đơn/phase) — không thêm
   trường nào vào save. Hai cờ không suy được (đã bỏ qua, đã xem bảng
   đơn) nằm ở khóa localStorage riêng của app, save game nguyên vẹn.
   Save cũ/người đã quen (đã giao đơn, hoặc >=30 cá / >=80 lần quăng /
   cấp >6) không bao giờ thấy biển; người mới câu mãi không giao đơn
   thì biển tự lặng ở cùng ngưỡng đó, không dai dẳng.
   ================================================================ */
var GUIDE_KEY = 'cau-ca-chill-guide-v1', guideFlags = {}, guideTop = null,
    guideClock = { key:'', at:0 };
try { guideFlags = JSON.parse(localStorage.getItem(GUIDE_KEY) || '{}') || {}; } catch (e) { guideFlags = {}; }
function guideFlag(k) {
  if (guideFlags[k]) return;
  guideFlags[k] = 1;
  try { localStorage.setItem(GUIDE_KEY, JSON.stringify(guideFlags)); } catch (e) { /* riêng tư */ }
}
function navTarget(i) {
  var w = W / NAV.length;
  return { x: i * w + 4, y: NAV_Y + 6, w: w - 8, h: H - NAV_Y - 12 };
}
function guideStep() {
  if (SHOT || guideFlags.skip || modal) return null;
  var st = S.stats, ph = fishing.phase;
  if ((st.ordersDone || 0) > 0 || st.caught >= 30 || st.casts >= 80 || S.level > 6) return null;
  var big = { x: 60, y: HUD_H + 926, w: W - 120, h: 92 };   /* nút lớn màn câu */
  if (!st.caught) {
    if (screen !== 'fish')
      return { n:1, id:'quang', icon:'icons/nav-fish', label:'QUĂNG CẦN',
        text:'Về bờ nước: chạm Câu ở thanh dưới', target: navTarget(0) };
    if (ph === 'power')
      return { n:1, id:'quang', icon:'icons/star-exp', label:'QUĂNG CẦN',
        text:'THẢ tay khi kim vào vùng VÀNG',
        target: { x: 40, y: HUD_H + 946, w: W - 80, h: 44 } };
    if (ph === 'waiting')
      return { n:2, id:'giat', icon:'icons/clock', label:'CHỜ CÁ CẮN',
        text:'Ngắm phao: chấm than ĐỎ là giật ngay',
        target: fishing.bobber ? { x: fishing.bobber.x - 46, y: WATER_Y - 58, w: 92, h: 100 } : null };
    if (ph === 'bite')
      return { n:2, id:'giat', icon:'icons/bite-exclaim', label:'GIẬT CẦN',
        text:'Cá cắn rồi — chạm nút đỏ ngay!', target: big };
    if (ph === 'fight')
      return { n:3, id:'keo', icon:'icons/fish', label:'KÉO CÁ',
        text:'GIỮ tới mép vàng, NHẢ về vạch trắng',
        target: { x: 56, y: HUD_H + 972, w: 608, h: 70 } };
    if (ph !== 'idle') return null;   /* phao đang bay / outro ngắn: để cảnh tự kể */
    return { n:1, id:'quang', icon:'icons/nav-fish', label:'QUĂNG CẦN',
      text:'GIỮ nút xanh lớn ở dưới', target: big };
  }
  if (!st.sold) {
    var common = commonBasketEntries().length;
    if (screen === 'basket') {
      if (common)
        return { n:4, id:'ban', icon:'icons/coin-pouch', label:'BÁN CÁ',
          text:'Bán thường: cá GIỮ được giữ lại',
          target: { x: 176, y: HUD_H + 116, w: 292, h: 58 } };
      return { n:4, id:'ban', icon:'icons/coin-pouch', label:'BÁN CÁ',
        text: S.basket.length ? 'Cá GIỮ là cá quý, câu thêm nhé'
                              : 'Giỏ trống — ra câu 1 con nữa',
        target: navTarget(0) };
    }
    if (screen === 'fish' && ph !== 'idle') return null;
    if (common)
      return { n:4, id:'ban', icon:'icons/coin-pouch', label:'BÁN CÁ',
        text:'Có cá thường — mở Giỏ để bán', target: navTarget(1) };
    if (screen !== 'fish')
      return { n:4, id:'ban', icon:'icons/nav-fish', label:'BÁN CÁ',
        text:'Câu thêm 1-2 con nữa nhé', target: navTarget(0) };
    return { n:4, id:'ban', icon:'icons/nav-fish', label:'BÁN CÁ',
      text: S.basket.length ? 'Câu thêm nhé: cá đầu là cá quý'
                            : 'Câu 1 con nữa rồi bán lấy xu',
      target: big };
  }
  /* Đơn làng */
  var orders = V8().orders, ready = -1;
  orders.forEach(function (o, i) { if (ready < 0 && L.orderProgress(S, o).ready) ready = i; });
  if (screen === 'quests' && ui.questTab === 'don') {
    guideFlag('don');
    if (!orders.length) return null;
    if (ready >= 0)
      return { n:5, id:'don', icon:'v8/icons/order-crate', label:'ĐƠN LÀNG',
        text:'Đủ cá rồi — chạm Giao đơn nhé',
        target: { x: 536, y: HUD_H + 290 + ready * 188 + 10, w: 164, h: 56 } };
    return { n:5, id:'don', icon:'v8/icons/order-scroll', label:'ĐƠN LÀNG',
      text:'Câu đúng cá vào GIỎ, đủ thì giao',
      target: { x: 536, y: HUD_H + 290 + 72, w: 164, h: 50 } };
  }
  if (screen === 'quests')
    return { n:5, id:'don', icon:'v8/icons/order-scroll', label:'ĐƠN LÀNG',
      text:'Chạm thẻ Đơn làng ở trên',
      target: { x: 158, y: HUD_H + 104, w: 128, h: 66 } };
  if (screen === 'fish' && ph !== 'idle') return null;
  if (ready >= 0)
    return { n:5, id:'don', icon:'v8/icons/order-crate', label:'ĐƠN LÀNG',
      text:'Đơn đủ cá — mở Nhiệm Vụ để giao', target: navTarget(5) };
  if (guideFlags.don) return null;   /* đã xem bảng đơn: để tự câu, không nhắc dai */
  return { n:5, id:'don', icon:'v8/icons/order-scroll', label:'ĐƠN LÀNG',
    text:'Mở Nhiệm Vụ xem Đơn làng nhé', target: navTarget(5) };
}
function drawGuide() {
  var g = guideStep();
  if (!g) { guideClock.key = ''; return; }
  /* Ngoài bờ nước, biển đầy đủ chỉ ở lâu để đọc rồi tự thu thành thẻ
     nhỏ bên trái pager; khoanh sáng vẫn chỉ đúng nút, chạm thẻ là mở
     lại. Đổi màn/bước/chữ thì đồng hồ bắt đầu lại. Không lưu save. */
  var guideKey = [screen, g.n, g.id, g.text].join('|');
  if (guideClock.key !== guideKey) { guideClock.key = guideKey; guideClock.at = T; }
  var compact = screen !== 'fish' && T - guideClock.at > 4.5;
  var x = 20, w = W - 40, h = 100, y = screen === 'fish' ? 784 : 1032;
  guideTop = compact ? NAV_Y - 16 : y - 12;
  /* khoanh sáng đúng nút cần chạm, nhấp nháy theo nấc pixel */
  if (g.target) {
    var t = g.target, on = Math.floor(T * 2.5) % 2;
    A.pxFrame(c, t.x - 6, t.y - 6, t.w + 12, t.h + 12, 18, on ? '#ffe79a' : '#f2b52e', 6);
    A.pxFrame(c, t.x - 12, t.y - 12, t.w + 24, t.h + 24, 20,
      on ? 'rgba(255,231,154,.45)' : 'rgba(242,181,46,.25)', 4);
    /* mũi tên ô vuông từ biển về phía nút */
    var cx = snap2(L.clamp(t.x + t.w / 2, 70, W - 70));
    var down = t.y > y + h, up = t.y + t.h < y;
    if (!compact && (down || up)) {
      var ay = down ? y + h + 4 : y - 4, d = down ? 1 : -1;
      c.fillStyle = on ? '#ffe79a' : '#f2b52e';
      R(cx - 14, down ? ay : ay - 6, 28, 6);
      R(cx - 8, down ? ay + 6 * d : ay - 12, 16, 6);
      R(cx - 3, down ? ay + 12 : ay - 18, 6, 6);
    }
  }
  if (compact) {
    var chip = btn(10, NAV_Y - 58, 126, 50, 'Bước ' + g.n + '/5', function () {
      guideClock.at = T; SND.play('tap');
    }, { color:'#fff6df', textColor:TEAL_D, size:18, icon:g.icon, iconSize:34 });
    chip.label = 'Mở hướng dẫn bước ' + g.n;
    return;
  }
  /* biển gỗ: hai cọc + mặt giấy, đứng yên hẳn (không trồi/rung) */
  c.fillStyle = '#6e5233'; R(x + 60, y + h, 12, 14); R(x + w - 72, y + h, 12, 14);
  panel(x, y, w, h, 18, '#fff6df');
  A.pxFrame(c, x + 2, y + 2, w - 4, h - 4, 16, '#c9973f', 4);
  A.circ(c, x + 50, y + h / 2, 38, '#123d4a');
  A.pxEllipse(c, x + 50, y + h / 2, 38, 38, '#e8c47a', true);
  A.drawImg(c, g.icon, x + 50, y + h / 2, 62, 62);
  txt('BƯỚC ' + g.n + '/5 · ' + g.label, x + 102, y + 24, 19, '#8a5a12', 'left', 900);
  var lines = wrapLines(g.text, 462, 22, 800).slice(0, 2);
  lines.forEach(function (ln, i) {
    txt(ln, x + 102, y + (lines.length > 1 ? 56 + i * 27 : 66), 22, INK, 'left', 800);
  });
  btn(x + w - 122, y + 10, 108, 44, 'Bỏ qua', function () {
    guideFlag('skip'); SND.play('tap');
    toast('Đã tắt hướng dẫn — nút ? ở góc trên có cách chơi');
  }, { color:'#ffffff', textColor:MUTED, size:19 });
}

/* ---------------- Chạm ---------------- */
var pointer = { held:false, id:null, downBtn:null };
function toGame(ev) {
  var r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
}
function hit(p, includeDisabled) {
  for (var i = buttons.length - 1; i >= 0; i--) {
    var b = buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h &&
        (includeDisabled || !b.o.disabled)) return b;
  }
  return null;
}
/* Ngón tay thật hay lệch vài px: không trúng nút nào thì lấy nút GẦN
   NHẤT trong 14px logic (nút 50px trên HONOR chỉ ~28dp). Trúng thẳng
   luôn thắng nên không cướp chạm của nút kề/mèo/nền. */
function hitNear(p) {
  var best = null, bestD = 15;
  for (var i = buttons.length - 1; i >= 0; i--) {
    var b = buttons[i];
    var dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w));
    var dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.h));
    var d = Math.max(dx, dy);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}
canvas.addEventListener('pointerdown', function (ev) {
  ev.preventDefault(); SND.unlock();
  if (pointer.id !== null) return;
  var p = toGame(ev);
  /* Nút trên cùng quyết định: nút khóa đè lên nút thường thì CHẶN,
     không xuyên xuống bấm nhầm nút dưới. */
  var top = hit(p, true) || hitNear(p);
  var b = top && !top.o.disabled ? top : null;
  lastTap = { x: p.x, y: p.y, t: T };
  if (top && top.o.disabled) {    /* nút khóa cũng trả lời, không im lặng */
    denied = { x: top.x, y: top.y, w: top.w, h: top.h, t: T };
    SND.play('denied');
    if (top.o.reason) toast(top.o.reason);
  }
  pointer.id = ev.pointerId; pointer.downBtn = b;
  if (b && b.o.slider) b.o.slider(p);            /* chạm là nhảy tới nấc đó */
  else if (b && b.o.holdZone) pointer.held = true;
  else if (b && b.o.fishButton) {
    if (fishing.phase === 'idle') pointer.held = !!startPower();
    else if (fishing.phase === 'bite' || fishing.phase === 'waiting') fishButtonTap();
  }
});
canvas.addEventListener('pointermove', function (ev) {
  if (ev.pointerId !== pointer.id || !pointer.downBtn || !pointer.downBtn.o.slider) return;
  ev.preventDefault();
  var p = toGame(ev);
  lastTap = { x: p.x, y: p.y, t: T };
  pointer.downBtn.o.slider(p);                   /* kéo ra ngoài vẫn kẹp 0-100 */
});
function pointerEnd(ev) {
  if (ev.pointerId !== pointer.id) return;
  var p = toGame(ev), b = pointer.downBtn;
  lastTap = { x: p.x, y: p.y, t: T };
  if (b && b.o.slider) { b.o.slider(p); if (b.o.sliderEnd) b.o.sliderEnd(); }
  else if (fishing.phase === 'power' && pointer.held) releaseCast();
  else if (b && b.cb && !b.o.holdZone && !b.o.fishButton &&
           p.x >= b.x - 14 && p.x <= b.x + b.w + 14 && p.y >= b.y - 14 && p.y <= b.y + b.h + 14)
    b.cb();
  pointer.id = null; pointer.held = false; pointer.downBtn = null;
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', function (ev) {
  /* Hệ thống hủy chạm (cuộc gọi, vuốt cạnh...): KHÔNG phải thả tay —
     không bấm nút, không quăng cần, đưa lượt lực về yên. */
  if (ev.pointerId !== pointer.id) return;
  if (fishing.phase === 'power') { fishing.phase = 'idle'; fishing.power = 0; }
  /* Thanh trượt đã ăn thật trong lúc kéo: hệ thống hủy chạm thì lưu
     đúng mức đang nghe, không nhảy về mức cũ. */
  if (pointer.downBtn && pointer.downBtn.o.sliderEnd) pointer.downBtn.o.sliderEnd();
  pointer.id = null; pointer.held = false; pointer.downBtn = null;
});
canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

/* ---------------- Vòng lặp ---------------- */
var last = performance.now(), tickTimer = 0, saveTick = 0;
var frameStats = { rendered:0, skipped:0, capped:false };
function frame(nowMs) {
  requestAnimationFrame(frame);
  /* Tiết kiệm pin: bỏ qua khung để còn khoảng 30 FPS ở màn phụ, bể cá
     và lúc chờ cá. Ba khoảnh khắc cần phản xạ (lấy lực, cá cắn, kéo
     cá) luôn chạy trọn tốc độ màn hình; dt của khung được vẽ vẫn là
     thời gian thật nên game không chậm lại, chỉ vẽ thưa hơn. */
  var critical = fishing.phase === 'power' || fishing.phase === 'bite' ||
                 fishing.phase === 'fight';
  frameStats.capped = !!S.settings.battery && !SHOT && !critical;
  if (frameStats.capped && nowMs - last < 31) { frameStats.skipped++; return; }
  frameStats.rendered++;
  syncScene();
  var dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
  if (window.innerWidth !== _fitW || window.innerHeight !== _fitH) {
    _fitW = window.innerWidth; _fitH = window.innerHeight; fit();
  }
  var frozenShot = SHOT && (SHOT.indexOf('v4') === 0 || SHOT.indexOf('v5') === 0 || SHOT.indexOf('v6') === 0);
  if (frozenShot && !window.__ccLive) T = 4.2; else T += dt;   /* shot v4/v5: đóng băng thời gian để QA đúng khoảnh khắc */
  S.playSeconds += dt;
  tickTimer += dt; saveTick += dt;
  if (tickTimer > 20) { tickTimer = 0; ensureAll(Date.now()); L.tick(S, Date.now()); syncScene(); }
  if (saveTick > 15) { saveTick = 0; save(true); }
  if (foodFx > 0) foodFx = Math.max(0, foodFx - dt * 0.35);
  /* Đủ mảnh/mở rương trước lên cấp: đó là kết quả trực tiếp của con
     cá vừa câu, lên cấp vẫn xếp hàng ngay sau, không mất hộp nào. */
  if (!modal && pendingMap && fishing.phase === 'idle') {
    modal = { type:'treasureMap', ev: pendingMap, at: T };
    SND.play(pendingMap.opened ? 'treasure' : 'unlock');
    if (pendingMap.opened) { burst(W / 2, 440, 'spark', 30); buzz(40); }
    pendingMap = null;
  }
  if (!modal && pendingLevel && fishing.phase === 'idle') {
    modal = { type:'levelup', level: pendingLevel.level, at: T }; pendingLevel = null;
    SND.play('level');
  }
  watchCoins(dt);
  if (!SHOT) updateFishing(dt);   /* ?shot= đóng băng phase để chụp đúng trạng thái */
  if (!SHOT || window.__ccLive) updateFightAnim(dt);
  if (!frozenShot || window.__ccLive) ambient.forEach(function (a) {
    a.x += a.dir * a.speed * dt;
    a.y = a.baseY + Math.sin(T * 0.9 + a.phase) * 20;
    if (a.x > W - 60) a.dir = -1;
    if (a.x < 60) a.dir = 1;
  });
  c.setTransform(1, 0, 0, 1, 0, 0);   /* backing 720x1280: vẽ 1:1, không thu phóng thập phân */
  c.imageSmoothingEnabled = false;   /* v6: mọi sprite/nền/texture nearest-neighbor */
  buttons = []; textLog = []; guideTop = null;
  if (modal && modal.type === 'photo') drawPhotoScreen(modal);
  else if (modal && modal.type === 'locations' && A.v6img('v8/map/village-map')) {
    /* Bản đồ phủ KÍN 720x1280 (tiêu đề + tranh 720x1040 đục + thẻ đáy):
       màn dưới/HUD/nav/dim không lộ một pixel nào nên không vẽ nữa. */
    drawModal(); drawFloaters(); drawTransition();
  }
  else {
  if (screen === 'fish') drawFishScreen();
  else if (screen === 'basket') drawBasket();
  else if (screen === 'tank') drawTankScreen();
  else if (screen === 'shop') drawShop();
  else if (screen === 'collection') drawCollection();
  else if (screen === 'quests') drawQuests();
  else drawMore();
  drawHUD(); drawNav();
  /* hạt hiệu ứng */
  particles = particles.filter(function (p) { return p.life < p.max; });
  particles.forEach(function (p) {
    p.life += dt;
    if (p.kind === 'coin') {
      if (p.life < 0) return;
      var cu = L.clamp(p.life / p.max, 0, 1), ce = cu * cu * (3 - 2 * cu);
      p.x = p.x0 + (382 - p.x0) * ce;
      p.y = p.y0 + (52 - p.y0) * ce - Math.sin(cu * Math.PI) * 90;
    } else { p.x += p.vx * dt; p.y += p.vy * dt; }
    if (p.kind === 'drop') p.vy += 900 * dt;
    if (p.kind === 'spark') p.vy += 300 * dt;
    c.globalAlpha = p.kind === 'coin' ? 1 : aStep(Math.max(0, 1 - p.life / p.max));
    if (p.kind === 'coin') A.icon(c, 'coin', A.snap(p.x), A.snap(p.y), p.r * 2.2);
    else if (p.kind === 'heart') A.icon(c, 'heart', p.x, p.y, p.r * 2.6);
    else if (p.kind === 'spark') A.icon(c, 'sparkles', p.x, p.y, 40);
    else A.circ(c, p.x, p.y, p.r, p.col);
    c.globalAlpha = 1;
  });
  drawGuide();
  drawModal();
  drawFloaters();
  drawTransition();
  }
  /* thông báo nổi */
  toasts = toasts.filter(function (t2) { return T - t2.t < 3.4; });
  var toastBottom = modal && modal.type === 'photo' ? 1060 : guideTop || NAV_Y - 16;
  toasts.slice().reverse().forEach(function (t2) {
    var age = T - t2.t, alpha = age < 0.18 ? age / 0.18 : age > 2.9 ? (3.4 - age) / 0.5 : 1;
    c.globalAlpha = aStep(L.clamp(alpha, 0, 1));
    /* Câu dài xuống 2 dòng, hộp cao theo số dòng thật — không cắt chữ */
    var lines = wrapLines(t2.msg, 576, 22, 800).slice(0, 3);
    var w = Math.min(W - 24, Math.max.apply(null, lines.map(function (ln) {
      return PF.measure(ln, 22, 800); })) + 96);
    var h = lines.length > 2 ? 122 : lines.length > 1 ? 92 : 62, y = toastBottom - h / 2;
    toastBottom -= h + 10;
    c.save(); c.shadowColor = 'rgba(5,25,35,.5)'; c.shadowBlur = 0; c.shadowOffsetY = 6;
    c.fillStyle = '#123f4c'; A.rr(c, (W - w) / 2, y - h / 2, w, h, 20); c.fill(); c.restore();
    A.texture(c, 'wood-dark-teal', (W - w) / 2, y - h / 2, w, h, 20, 'rgba(5,28,38,.3)');
    A.pxFrame(c, (W - w) / 2, y - h / 2, w, h, 20, 'rgba(240,215,170,.8)', 2);
    A.icon(c, 'sparkles', (W - w) / 2 + 32, y, 46);
    lines.forEach(function (ln, li) {
      txt(ln, W / 2 + 24, y + (lines.length > 1 ? -(lines.length - 1) * 15 + li * 30 : 1), 22, '#fff3d9', 'center', 800);
    });
    c.globalAlpha = 1;
  });
}

/* ---------------- Dữ liệu mẫu cho ảnh chụp / kiểm thử (?shot=...) ---------------- */
/* Đặt một lượt giằng co THẬT (fight/outro/bite) cho shot lẫn test trình
   duyệt: cfg {loc, fishId, tension, progress, struggling, held, phase,
   outroKind|outro, outroT, from, safeLo, safeHi, over, hook, time}.
   Shot đóng băng nên giữ safeLo/safeHi 22/78 + pha sóng 3 như v4; test
   sống thì giữ vùng an toàn thật theo đồ nghề và chọn pha sóng khớp
   struggling yêu cầu (stepFight tính lại struggling từ sóng mỗi frame,
   đặt bừa là nó tự lật ngay frame sau). */
function pickWavePhase(time, struggling) {
  var best = 0, bestScore = -1e9;
  for (var ph = 0; ph < 10; ph += 0.05) {
    var wave = Math.sin(time * 1.7 + ph) + Math.sin(time * 4.3 + ph * 2) * 0.55;
    var score = struggling ? wave : -wave;
    if (score > bestScore) { bestScore = score; best = ph; }
  }
  return best;
}
function placeFight(cfg, shot) {
  cfg = cfg || {};
  var kind = cfg.outroKind || cfg.outro || null;
  var phase = cfg.phase || (kind ? 'outro' : 'fight');
  if (phase === 'outro' && !kind) kind = 'caught';
  var sp = cfg.fishId ? L.SPECIES_BY_ID[cfg.fishId] : null;
  S.loc = cfg.loc !== undefined ? cfg.loc : sp ? sp.loc : 2;
  if (!sp) sp = cfg.loc !== undefined
    ? L.SPECIES.filter(function (x) { return x.loc === S.loc; })[8]
    : L.SPECIES_BY_ID.hosen10;
  screen = 'fish'; modal = null; ambientLoc = -1; ensureAmbient();
  resetFishing();
  if (phase === 'bite') {
    fishing.phase = 'bite'; fishing.bobber = { x: 580, y: WATER_Y };
    fishing.timer = cfg.timer || 0; pointer.held = false;
    return fishing;
  }
  var fish = L.makeFish(sp, function () { return 0.62; }, {});
  fishing.phase = phase;
  fishing.result = { type:'fish', fish:fish };
  fishing.bobber = { x: 612, y: WATER_Y }; fishing.fightOriginX = 612;
  fishing.fight = L.createFight(S, fish, function () { return 0.3; });
  var f = fishing.fight;
  f.tension = cfg.tension !== undefined ? cfg.tension : 55;
  f.progress = cfg.progress !== undefined ? cfg.progress : 40;
  f.struggling = !!cfg.struggling;
  if (cfg.safeLo !== undefined) f.safeLo = cfg.safeLo; else if (shot) f.safeLo = 22;
  if (cfg.safeHi !== undefined) f.safeHi = cfg.safeHi; else if (shot) f.safeHi = 78;
  f.over = cfg.over || 0; f.loose = 0; f.time = cfg.time !== undefined ? cfg.time : 6;
  f.phase = shot ? 3 : pickWavePhase(f.time, f.struggling);
  hookUntil = cfg.hook ? T + 0.4 : 0;
  pointer.held = !!cfg.held;
  var from = cfg.from || { x: 500, y: WATER_Y + 60 };
  fishing.outro = phase === 'outro' ? { kind: kind,
    t: cfg.outroT !== undefined ? cfg.outroT : 0.25,
    dur: kind === 'caught' ? 0.86 : 0.72, applied: true, from: from,
    fromBobber: { x: from.x - 30, y: WATER_Y + 8 },
    /* test sống: outro thắng phải ra popup + tư thế đứng sau popup, nhưng
       không ghi cá/giỏ/EXP giả vào save như applyCatch thật */
    pending: !shot && kind === 'caught'
      ? { modal: { type:'catch', fish:fish, isNew:false, at:T }, ups: 0 } : null } : null;
  FA = makeFightAnim();
  for (var i = 0; i < 36; i++) stepFightAnimator(FA, fightCtx(), 1 / 60);
  return fishing;
}
/* Shot v4/v5 xác định: đặt gameplay thật rồi chạy animator tới trạng thái
   ổn định; frame() đóng băng T=4.2 + không updateFishing nên không trôi. */
function seedFightShot(cfg) {
  T = 4.2; placeFight(cfg, true);
  ambient.forEach(function (a, i) { a.x = 90 + i * 74; a.baseY = a.y = 700 + (i % 3) * 66; });
}
function seedDemo() {
  S = L.newState(Date.now()); L.ensureQuests(S, Date.now());
  S.tutorialSeen = true; S.level = 12; S.exp = 210; S.coins = 6840; S.cat.bond = 42;
  S.rods = ['tre','go','soi','carbon']; S.rod = 'carbon';
  S.baits = { sau: 14, tom: 8 }; S.bait = 'sau';
  S.upgrades = { basket:2, line:2, hook:1, charm:2, net:1 };
  S.corner = ['ghe','o','den','cay'];
  var rng = function () { seedDemo._s = (seedDemo._s * 16807) % 2147483647; return seedDemo._s / 2147483647; };
  seedDemo._s = 1234567;
  [0,1,2,3].forEach(function (li) {
    L.SPECIES.filter(function (s) { return s.loc === li; }).forEach(function (sp, i) {
      if (i < 9 || (li === 0 && i < 11)) {
        var f = L.makeFish(sp, rng, {});
        L.recordCatch(S, f); L.recordCatch(S, L.makeFish(sp, rng, {}));
      }
    });
  });
  S.basket = [
    L.makeFish(L.SPECIES_BY_ID.hosen10, rng, {}),
    L.makeFish(L.SPECIES_BY_ID.song4, rng, { variant:'vang' }),
    L.makeFish(L.SPECIES_BY_ID.suoi8, rng, {}),
    L.makeFish(L.SPECIES_BY_ID.ao2, rng, {})
  ];
  S.tank.level = 1; S.tank.decor = ['rong','da','sanh','lau','sui','sen'];
  S.tank.food = 82; S.tank.clean = 88; S.tank.pending = 342;
  S.tank.fish = ['hosen10','ao10','suoi8','hosen6','ao8','suoi5'].map(function (id, i) {
    var f = L.makeFish(L.SPECIES_BY_ID[id], rng, i === 1 ? { variant:'vang' } : {});
    f.growth = 0.15 + i * 0.08; if (i < 3) f.name = ['Ngọc','Mập','Bong Bóng'][i];
    return f;
  });
  S.nets = { 0: { since: Date.now(), fish: [L.makeFish(L.SPECIES_BY_ID.ao2, rng, {}),
                                             L.makeFish(L.SPECIES_BY_ID.ao6, rng, {})] } };
  S.daily = { catch:6, cast:12, sell:4, pet:3, coins:520, rare:1, feed:1, tank:0 };
  S.playSeconds = 5400;
  L.ensureV8(S, Date.now(), rng);   /* shot nào cũng có hệ v8 thật, hạt cố định */
  if (SHOT && SHOT.indexOf('v8') === 0) {
    /* Dữ liệu QA đợt 2: giỏ có đủ cá thường bán được + cá quý từng lý do giữ */
    S.loc = 2; S.stats.casts = 148; S.stats.sold = 36; S.stats.coinsEarned = 18450;
    var v8fish = function (id, variant) {
      return L.makeFish(L.SPECIES_BY_ID[id], rng, variant ? { variant:variant } : {}); };
    var plain = [v8fish('ao0'), v8fish('ao1'), v8fish('suoi2'), v8fish('hosen3')];
    plain.forEach(function (f) { S.collection[f.sp] = { n:7, best:Math.round((f.size + 6) * 10) / 10 }; });
    var recordFish = v8fish('ao3'), newFish = v8fish('hosen4');
    S.collection.ao3 = { n:9, best:recordFish.size };
    S.collection.hosen4 = { n:1, best:newFish.size };
    S.basket = [plain[0], v8fish('hosen10'), plain[1], v8fish('song4', 'vang'),
                plain[2], recordFish, plain[3], newFish];
    S.nets[3] = { since:Date.now(), fish:[] };
    S.tank.fish.concat(S.basket).forEach(function (f) {
      var r = S.collection[f.sp] || (S.collection[f.sp] = { n:2, best:f.size });
      if (f.size > r.best && r.n > 1 && f.sp !== 'ao3') r.best = f.size;
    });
    S.stats.golden = 2;
    /* Dữ liệu QA hệ v8: đơn có con sẵn sàng, vỏ sò/xưởng/buff, gen cá,
       một bộ trọn để nhận, tuần/mùa có tiến trình — toàn số qua API thật */
    S.collection.ao11 = { n:2, best:92 };
    var vv = L.v8of(S);
    vv.shells = 26; vv.reputation = 58;
    vv.items = { thinh:1, bua:1, banhmeo:2 };
    vv.buffs = { swift:7, rare:5, missing:0, treasure:9 };
    L.ensureOrders(S, Date.now(), rng);
    vv.orders.forEach(function (o, i) { o.client = L.ORDER_CLIENTS[i * 2 % L.ORDER_CLIENTS.length]; });
    Object.assign(vv.orders[0], { kind:'species', sp:S.basket[0].sp, loc:0, qty:1,
      client:L.ORDER_CLIENTS[0], estimate:180, shells:3, rep:2, exp:45 });
    vv.clue = { id:'c-demo', sp:'hosen10', loc:2, condition:'may', done:false,
                coins:2400, shells:7, exp:240 };
    vv.weekly.metrics = { catch:32, cast:40, rare:6, orders:3, sell:18, coins:5200,
      pet:6, feed:2, tank:2, net:2, catGift:1, clue:1, craft:2, exhibition:0, featuredFish:0 };
    vv.season.metrics = { seasonFish:5, nightFish:12, feed:4, clue:2, catGift:4,
      rare:14, net:5, orders:7, tank:5 };
    if (vv.challenge) vv.challenge.progress = vv.challenge.kind === 'big' ? 1.24
      : Math.max(1, Math.floor(vv.challenge.target / 2));
    S.tank.fish[0].trait = 'laplanh'; S.tank.fish[0].gen = 2;
    var mate = L.makeFish(L.SPECIES_BY_ID.hosen10, rng, { variant:'vang' });
    mate.trait = 'khoe'; mate.gen = 1; mate.growth = 0.3; mate.name = 'Sen Vàng';
    S.tank.fish[5] = mate;
    S.nets[0].mode = 'to'; S.nets[3].mode = 'dem';
    S.stats.ordersDone = 18; S.stats.cluesDone = 6; S.stats.crafted = 9;
    S.stats.weeklyDone = 7; S.stats.catGifts = 5; S.stats.bestTankScore = 260;
    dropRecordCache();
  }
  if (SHOT && SHOT.indexOf('v4') === 0 && SHOT.indexOf('v4species') !== 0) {
    var V4SHOTS = {
      v4hook:    { tension:40, progress:8,  hook:true },
      v4pull:    { tension:72, progress:48, held:true },
      v4yanked:  { tension:79, progress:38, held:true, struggling:true },
      v4danger:  { tension:97, progress:56, held:true, struggling:true, over:0.2 },
      v4balance: { tension:9,  progress:35 },
      v4near:    { tension:66, progress:91, held:true },
      v4win:     { tension:70, progress:100, outro:'caught', outroT:0.40,
                   from:{ x:452, y:WATER_Y + 34 } },
      v4snapped: { tension:104, progress:52, outro:'snapped', outroT:0.22,
                   from:{ x:540, y:WATER_Y + 76 } },
      v4escaped: { tension:6, progress:30, outro:'escaped', outroT:0.30,
                   from:{ x:548, y:WATER_Y + 92 } }
    };
    seedFightShot(V4SHOTS[SHOT] || V4SHOTS.v4pull);
  }
  else if (SHOT && (SHOT.indexOf('v5') === 0 || SHOT.indexOf('v6') === 0) && SHOT.indexOf('v6loc') !== 0 && SHOT.indexOf('v6species') !== 0) {
    var V5SHOTS = {
      v5loose:    { tension:2,  progress:8 },
      v5good:     { tension:62, progress:46, held:true },
      v5struggle: { tension:74, progress:38, held:true, struggling:true },
      v5danger:   { tension:98, progress:56, held:true, struggling:true, over:0.2 },
      v5near:     { tension:64, progress:92, held:true },
      /* đúng ca máy thật của user: Suối Trong ban đêm, trời quang (env()),
         cá suối đêm Cá Mắt Trăng */
      v5night:    { loc:1, fishId:'suoi9', tension:58, progress:44, held:true }
    };
    seedFightShot(V5SHOTS[SHOT] || V5SHOTS['v5' + SHOT.slice(2)] || V5SHOTS.v5good);
  }
  else if (SHOT && SHOT.indexOf('v6loc') === 0) {
    T = 4.2; S.loc = Math.min(5, Math.max(0, parseInt(SHOT.slice(5), 10) || 0)); S.level = 24;
    ambientLoc = -1; ensureAmbient();
    ambient.forEach(function (a, i) { a.x = 110 + i * 72; a.baseY = a.y = 690 + (i % 3) * 72; a.dir = i % 2 ? 1 : -1; });
    fishing.phase = 'waiting'; fishing.bobber = { x: 580, y: 536 }; fishing.biteAt = 999;
  }
  else if (SHOT === 'v4species' || SHOT === 'v4species-seen' || SHOT === 'v6species' || SHOT === 'v6species-seen') {
    /* đúng ca máy thật: koi Ao Làng, Sử Thi, đêm, mô tả dài */
    T = 4.2; screen = 'collection'; ui.colLoc = 0;
    if (SHOT === 'v4species' || SHOT === 'v6species') delete S.collection.ao10;
    else S.collection.ao10 = { n: 7, best: 61 };
    modal = { type:'species', sp: L.SPECIES_BY_ID.ao10 };
  }
  else if (SHOT === 'v8today') { screen = 'quests'; ui.questTab = 'ngay'; }
  else if (SHOT === 'v8orders') { screen = 'quests'; ui.questTab = 'don'; }
  else if (SHOT === 'v8weekly') { screen = 'quests'; ui.questTab = 'tuan'; ui.weekTab = 'tuan'; }
  else if (SHOT === 'v8season') { screen = 'quests'; ui.questTab = 'tuan'; ui.weekTab = 'mua'; }
  else if (SHOT === 'v8workshop') { screen = 'shop'; ui.shopTab = 'xuong'; }
  else if (SHOT === 'v8sets') { screen = 'collection'; ui.colTab = 'bo'; }
  else if (SHOT === 'v8exhibition') { screen = 'tank'; ui.tankTab = 'trienlam'; }
  else if (SHOT === 'v8breed') { screen = 'tank'; modal = { type:'breed', at:0 }; }
  else if (SHOT === 'v8baby') { screen = 'tank';
    var baby = L.makeFish(L.SPECIES_BY_ID.hosen10, rng, { variant:'vang' });
    baby.trait = 'laplanh'; baby.gen = 3; modal = { type:'baby', fish:baby, at:0 }; }
  else if (SHOT === 'v8photo') { screen = 'fish'; ensureAmbient(); openPhoto('scene'); }
  else if (SHOT === 'v8phototank') { screen = 'tank'; openPhoto('tank'); }
  else if (SHOT === 'v8journal') { screen = 'more'; ui.journalPage = 0; modal = { type:'journal' }; }
  else if (SHOT === 'v8journal2') { screen = 'more'; ui.journalPage = 1; modal = { type:'journal' }; }
  else if (SHOT === 'v8records') { screen = 'more'; ui.recordPage = 0; modal = { type:'records' }; }
  else if (SHOT === 'v8records2') { screen = 'more'; ui.recordPage = 1; modal = { type:'records' }; }
  else if (SHOT === 'v8titles') { screen = 'more'; S.cat.bond = 84; modal = { type:'titles' }; }
  else if (SHOT === 'v8gift') modal = { type:'catGift', at:0, gift:{ ok:true, kind:'shells',
    coins:0, shells:3, exp:60, bond:43, text:'Mochi xếp 3 vỏ sò đẹp trước giỏ cá' } };
  else if (SHOT === 'v8reputation') modal = { type:'reputation', at:0,
    rep:L.reputationInfo(S), order:{ coins:1240, shells:4, exp:80 } };
  else if (SHOT === 'v8fish') { screen = 'fish'; ensureAmbient(); }
  else if (SHOT === 'v8catchrare') {
    var rf = L.makeFish(L.SPECIES_BY_ID.hosen11, rng, { variant:'vang' });
    S.basket.push(rf); modal = { type:'catch', fish:rf, isNew:true, at:-2, clueDone:true }; }
  else if (SHOT === 'v8help3') { modal = { type:'help' }; ui.helpPage = 2; }
  else if (SHOT === 'v8map') { ui.mapLoc = 0; modal = { type:'locations' }; }
  else if (SHOT === 'v8calendar') modal = { type:'calendar' };
  else if (SHOT === 'v8market') { screen = 'basket'; modal = { type:'market' }; }
  else if (SHOT === 'v8profile') { screen = 'more'; ui.moreTab = 'hoso'; }
  else if (SHOT === 'v8settings') { screen = 'more'; ui.moreTab = 'caidat'; }
  else if (SHOT === 'v8about') { screen = 'more'; ui.moreTab = 'caidat'; modal = { type:'about', page:0 }; }
  else if (SHOT === 'v8changelog') { screen = 'more'; ui.moreTab = 'caidat'; modal = { type:'about', page:1 }; }
  else if (SHOT === 'v8basket') screen = 'basket';
  else if (SHOT === 'v8sell') { screen = 'basket'; modal = { type:'sellBasket', mode:'common' }; }
  else if (SHOT === 'v8tank') screen = 'tank';
  else if (SHOT === 'v8tankfish') { screen = 'tank'; modal = { type:'tankFish', fish:S.tank.fish[0] }; }
  else if (SHOT === 'welcome') { S = L.newState(Date.now()); L.ensureQuests(S, Date.now());
    ensureAmbient(); modal = { type:'welcome' }; }
  else if (SHOT === 'help') modal = { type:'help' };
  else if (SHOT === 'decor') { screen = 'tank'; ui.tankTab = 'trangtri'; }
  else if (SHOT === 'tankfish') { screen = 'tank'; ui.tankTab = 'ca'; }
  else if (SHOT === 'ach') { screen = 'quests'; ui.questTab = 'thanhtuu'; }
  else if (SHOT === 'stats') { screen = 'quests'; ui.questTab = 'thongke'; }
  else if (SHOT === 'upgrades') { screen = 'shop'; ui.shopTab = 'nang'; }
  else if (SHOT === 'baits') { screen = 'shop'; ui.shopTab = 'moi'; }
  else if (SHOT === 'corner') { screen = 'shop'; ui.shopTab = 'goc'; }
  else if (SHOT === 'tank') screen = 'tank';
  else if (SHOT === 'shop') screen = 'shop';
  else if (SHOT === 'collection') { screen = 'collection'; ui.colLoc = 2; }
  else if (SHOT === 'quests') screen = 'quests';
  else if (SHOT === 'basket') screen = 'basket';
  else if (SHOT === 'more') screen = 'more';
  else if (SHOT === 'locations') modal = { type:'locations' };
  else if (SHOT === 'catch') {
    var f2 = L.makeFish(L.SPECIES_BY_ID.hosen10, rng, {});
    S.basket.push(f2); modal = { type:'catch', fish:f2, isNew:true, at:-2 };
  } else if (SHOT === 'fight' || SHOT === 'fish' || SHOT === 'night' || SHOT === 'sea' || SHOT === 'rain' ||
           SHOT === 'cast' || SHOT === 'bite' || SHOT === 'happy' || SHOT === 'allcorner') {
    if (SHOT === 'night') { S.loc = 5; S.level = 24; }
    else if (SHOT === 'sea') { S.loc = 4; S.level = 17; }
    else S.loc = 2;
    ambientLoc = -1;
    if (SHOT === 'fight') {
      var f3 = L.makeFish(L.SPECIES_BY_ID.hosen10, rng, {});
      fishing.phase = 'fight'; fishing.result = { type:'fish', fish:f3 };
      fishing.bobber = { x: 560, y: 536 };
      fishing.fight = L.createFight(S, f3, function () { return 0.3; });
      fishing.fight.tension = 58; fishing.fight.progress = 46; fishing.fight.struggling = true;
      fishing.fightOriginX = 612; pointer.held = true; FA = makeFightAnim();
      for (var si = 0; si < 36; si++) stepFightAnimator(FA, fightCtx(), 1 / 60);
    } else if (SHOT === 'cast') { fishing.phase = 'power'; fishing.power = 0.82; }
    else if (SHOT === 'bite') { fishing.phase = 'bite'; fishing.bobber = { x: 580, y: 536 }; fishing.timer = -999; }
    else if (SHOT === 'happy') { charHappyUntil = 9999; catHappyUntil = 9999; }
    else {
      if (SHOT === 'allcorner') S.corner = ['ghe','o','den','cay','tham','leu'];
      fishing.phase = 'waiting'; fishing.bobber = { x: 580, y: 536 };
      fishing.biteAt = 999; fishing.nibble = 0;
    }
  }
}
if (SHOT) seedDemo();
else if (!S.tutorialSeen) { ensureAmbient(); modal = { type:'welcome' }; }
else if (offlineReport) modal = { type:'offline', rep: offlineReport };

/* Móc kiểm thử tự động (điều hướng / nút bấm trong trình duyệt thật) */
window.__game = {
  state: function () { return S; },
  screen: function () { return screen; },
  modal: function () { return modal && modal.type; },
  go: function (s2) { screen = s2; modal = null; },
  buttons: function () { return buttons.map(function (b) {
    return { label:b.label, x:b.x, y:b.y, w:b.w, h:b.h, disabled:!!b.o.disabled, pressed:!!b.pressed }; }); },
  fishing: function () { return fishing; },
  save: function () { save(true); }, version: 'v8', assetsReady: function () { return A.assetsReady(); },
  v3Ready: function () { return A.v3Ready(); }, v3Failed: function () { return A.v3Failed(); },
  v3Requested: function () { return A.v3Requested(); },
  v4Ready: function () { return A.v4Ready(); }, v4Failed: function () { return A.v4Failed(); },
  v4Requested: function () { return A.v4Requested(); },
  v4MetadataPlaceholder: function () { return A.v4MetadataPlaceholder; },
  v6Ready: function () { return A.v6Ready(); }, v6Failed: function () { return A.v6Failed(); },
  v6Requested: function () { return A.v6Requested(); },
  lastCharDraw: function () { return A.lastCharDraw(); },
  setTime: function (t) { T = t; }, live: function () { window.__ccLive = true; return true; }, time: function () { return T; },
  preloadFight: function () {
    return typeof A.preloadFight === 'function' ? A.preloadFight() : null; },
  fightAssetsState: fightAssets,
  lastFightDraw: function () {
    return typeof A.lastFightDraw === 'function' ? A.lastFightDraw() : null; },
  fightDrawStats: function () {
    return typeof A.fightDrawStats === 'function' ? A.fightDrawStats() : null; },
  gaugeLayout: function () { return lastGaugeLayout; },
  postFight: function () { return postFight; },
  /* móc test sống (game offline): đặt fight/outro/bite thật ở địa điểm bất
     kỳ để chạy nhiều vòng, rồi testResetFishing() dọn sạch về idle.
     cfg: {loc, fishId, tension, progress, struggling, held, phase,
     outroKind, outroT, from, safeLo, safeHi, over, hook, time} */
  testFight: function (cfg) { return placeFight(cfg || {}, false); },
  testResetFishing: function () {
    resetFishing(); modal = null; pointer.held = false; screen = 'fish';
    return fishing.phase; },
  fightAnim: function () { return fightAnimSnapshot(FA, fishing.fight); },
  sceneCatState: sceneCatState,
  lastCatDraw: function () { return typeof A.lastCatDraw === 'function' ? A.lastCatDraw() : null; },
  /* móc test thuần: chạy đúng animator thật với gameplay giả lập, không cheat UI */
  fightAnimTest: { make: makeFightAnim, step: stepFightAnimator,
    desired: desiredFightState, fishTarget: fightFishTarget,
    snapshot: fightAnimSnapshot, waterY: WATER_Y },
  speciesLayout: function () { return lastSpeciesLayout; },
  textLog: function () { return textLog.slice(); },
  openSpecies: function (id) { screen = 'collection';
    ui.colLoc = L.SPECIES_BY_ID[id].loc; modal = { type:'species', sp: L.SPECIES_BY_ID[id] }; },
  species: function () { return L.SPECIES; },
  openModal: function (t, data) { modal = Object.assign({ type: t, at: T }, data || {}); },
  nextGoal: nextGoal, goScreen: goScreen, guide: guideStep,
  guests: { list:cachedGuests, summary:guestSummary, open:openGuests, drop:dropGuestCache },
  guideFlags: function () { return Object.assign({}, guideFlags); }, cacheStats: A.cacheStats,
  v8ui: { badges:v8Badges, questBadgeCount:questBadgeCount, ensureAll:ensureAll,
    syncScene:syncScene, records:cachedRecords, ui:function () { return ui; } },
  app2: { basketEntries:basketEntries, commonBasketEntries:commonBasketEntries,
    fishProtection:fishProtection, profileRecords:profileRecords, calendarInfo:calendarInfo,
    locSeen:locSeen, tankPositions:function () { return lastTankPositions; },
    clientPortrait:CLIENT_PORTRAIT, journalData:journalData,
    ui:function () { return ui; } },
  photo: { open:openPhoto, cardSize:function () { return modal && modal.type === 'photo' ? photoCardSize(modal) : null; },
    state:function () { return modal && modal.type === 'photo'
      ? { kind:modal.kind, style:modal.style, frozen:modal.frozen,
          momentT:modal.moment && modal.moment.t, momentAt:modal.moment && modal.moment.at } : null; },
    render:function () { return modal && modal.type === 'photo' ? renderPhotoCanvas(modal) : null; },
    fileName:function () { return modal && modal.type === 'photo' ? photoFileName(modal) : null; },
    canShare:canSharePhoto },
  feelState: function () { return { displayedCoins: displayedCoins, floaters: floaters.length,
    particles: particles.length,
    transition: !!transition, pendingLevel: pendingLevel, advice: fishing.advice || null }; },
  /* móc test đợt 10: đúng các hàm UI gọi, không đường tắt riêng */
  dot11: { marketTagText:marketTagText, drawMarketModal:drawMarketModal },
  dot13: { open:openVillage, village:cachedVillage, drop:dropVillageCache,
    action:villageAction },
  dot14: { applyCatch:applyCatch, mapCatchNote:mapCatchNote,
    pendingMap:function () { return pendingMap; } },
  dot16: { plan:function () { return L.tankPlan(S, Date.now()); },
    action:tankPlanAction, layout:function () { return lastTankPlanLayout; } },
  dot10: { backupText:makeBackupText, parseBackup:parseBackup,
    backupFileName:backupFileName, frameStats:function () {
      return Object.assign({}, frameStats); },
    burst:function (n) { particles = []; burst(W / 2, 500, 'spark', n || 24);
      return particles.length; },
    clearParticles:function () { particles = []; floaters = []; toasts = []; transition = null; } }
};
requestAnimationFrame(frame);
})();
