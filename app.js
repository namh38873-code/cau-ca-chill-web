'use strict';
/* Câu Cá Chill v10 — giao diện Canvas dọc 720x1280, PIXEL 100% kể cả chữ (một lưới 2px:
   backing cố định, font bitmap CCPixelFont, khung tô đặc pxFrame, không stroke/scale/rotate
   trên canvas game). Chạm một tay. Nhân vật/mèo chill: mỗi trạng thái một pose yên.
   Logic nằm ở logic.js, hình vẽ ở art.js, âm thanh ở audio.js. */
(function () {
var W = 720, BASE_H = 1280, H = BASE_H, NAV_Y = 1152, HUD_H = 104;
var SCENE_H = 824, WATER_Y = 532, EXTRA_H = 0, SAFE_T = 0, SAFE_B = 0, RENDER_SCALE = 1;
var canvas = document.getElementById('game');
var viewCtx = canvas.getContext('2d', { alpha:false });
/* v28 FULL PIXEL ALL: vẽ toàn game vào framebuffer logic 720xH rồi
   phóng nearest một lần ra backing vật lý. WebView/compositor không
   còn tự bilinear làm mịn nền/nút/chữ khi scale lẻ. */
var frameCanvas = document.createElement('canvas');
var c = frameCanvas.getContext('2d', { alpha:false });
function presentFrame() {
  viewCtx.setTransform(1, 0, 0, 1, 0, 0);
  viewCtx.imageSmoothingEnabled = false;
  viewCtx.drawImage(frameCanvas, 0, 0, canvas.width, canvas.height);
}
var A = window.CCArt, L = window.CC, SND = window.CCAudio, PF = window.CCPixelFont;
/* Lưới pixel duy nhất: mọi hình chữ nhật của app khóa hai đầu vào lưới
   2px (1 pixel art = 2x2px logic). Khung bo dùng A.rr/A.pxFrame (tự
   khóa lưới trong art.js), chữ dùng PF (tự khóa), sprite qua pipeline
   buffer native của art.js — không đường vẽ nào sinh pixel 1px/nhoè. */
/* v28 FULL PIXEL ALL dễ nhận diện: lưới 3px logic thống nhất art.js. */
function snap2(v) { return Math.round(v / 3) * 3; }
function R(x, y, w, h) {
  var x0 = snap2(x), y0 = snap2(y), x1 = snap2(x + w), y1 = snap2(y + h);
  if (x1 !== x0 && y1 !== y0) c.fillRect(x0, y0, x1 - x0, y1 - y0);
}
/* Alpha hiệu ứng theo bậc 1/4 như art.js: nhấp nháy kiểu pixel, không mờ liên tục */
function aStep(a) { return Math.max(0, Math.min(1, Math.round(a * 4) / 4)); }
/* Đợt 8: đo chữ pixel là hàm thuần của (chuỗi, cỡ, đậm) nhưng textIn/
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
/* Ngày 2 ủy quyền: bản dự phòng lăn trên cùng máy. Khóa chính giữ nguyên;
   khóa này chỉ chứa bản tốt gần nhất để khôi phục khi bản chính hỏng/mất. */
var BACKUP_SAVE_KEY = 'cau-ca-chill-v1-du-phong';
var params = new URLSearchParams(location.search);
var SHOT = params.get('shot');
var INK = '#16313d', MUTED = '#435f69', TEAL = '#177a6e', TEAL_D = '#12665c',
    GOLD = '#c99032', CORAL = '#d96a52', CARD = '#ffffff';
/* v9: một bảng màu yên cho mọi nút, kể cả màu chói cũ ở từng màn. */
var QUIET_COLOR = { '#e09a12':'#bd7f27', '#e08a12':'#bd7f27', '#d97a16':'#b9782c',
  '#f2b52e':'#d2a03c', '#1d86c9':'#3d7f9d', '#b06df0':'#8067a3', '#2ecc8f':'#24836d',
  '#e83a3a':'#c94f43', '#8d7a63':'#8a7d6b', '#123f4c':'#1d4654', '#bfe6da':'#cfe5dc', '#3fa9f5':'#4d8fa8', '#ff7fa5':'#c47d92', '#f2a541':'#c99032' };

/* ================= HỆ BỐ CỤC V10 =================
   Một lưới dùng cho toàn game: lề 20, khe 16, đệm thẻ 20, năm bậc
   chữ và các mốc header/tab/nội dung/pager cố định. Mọi chiều cao
   chữ lấy từ PF.lineHeight() lúc chạy, mọi bề rộng từ PF.measure();
   chữ dài xuống dòng hoặc danh sách giảm số mục, không thu/cắt chữ. */
var UI = { margin:20, gap:16, pad:20, radius:18,
  caption:20, body:24, label:28, title:36, display:48,
  headerY:116, headerH:76, tabsY:204, tabH:64, contentY:284,
  bottom:1136, pagerY:1072, pagerH:64, touch:64 };
function uiSize(size) {
  size = +size || UI.body;
  return size <= 22 ? UI.caption : size <= 27 ? UI.body
    : size <= 33 ? UI.label : size <= 45 ? UI.title : UI.display;
}
function textH(size) { return PF.lineHeight(uiSize(size)); }
function inkH(size) { return PF.metrics(uiSize(size)).inkHeight; }
function contentW() { return W - UI.margin * 2; }

/* Full màn hình tự thích ứng: bề ngang logic luôn 720, chiều cao backing
   theo đúng tỷ lệ máy (1152..1680, khóa lưới 2px). Máy dài giãn cảnh/nội
   dung ở giữa, HUD neo trên, nav neo đáy; không kéo giãn chữ/sprite và
   không letterbox lớn. Ngoài khoảng này (màn ngang/tablet) mới fit trọn. */
function safeInset(name, vw, cap) {
  try {
    var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
    return Math.max(0, Math.min(cap, snap2(v * W / Math.max(1, vw))));
  } catch (e) { return 0; }
}
function pondDepthScale() { return (SCENE_H - (WATER_Y - HUD_H)) / 396; }
function pondY(y) { return WATER_Y + (y - 532) * pondDepthScale(); }
function depthOff(v) { return v * pondDepthScale(); }
function extraAt(frac) {
  /* v20: chiều cao thừa KHÔNG còn cộng thẳng vào thẻ. Chỉ nới khe/căn
     giữa một lượng nhỏ; phần lớn không gian máy dài phải thành thêm
     hàng/mục thật ở từng màn, tránh thẻ cao rỗng như ảnh HONOR v20. */
  return Math.min(Math.max(0, EXTRA_H) * frac, 14 + frac * 58);
}
function tallExtra() { return EXTRA_H >= 150; }
function perPage(base, tall) { return tallExtra() ? tall : base; }
function questPer() { return perPage(3, 5); }
function rowsThatFit(top, cardH, pitch, bottom) {
  return Math.max(1, Math.floor((bottom - top - cardH) / pitch) + 1);
}
function fit() {
  var vw = Math.max(1, window.innerWidth || W), vh = Math.max(1, window.innerHeight || BASE_H);
  var oldH = H, oldWater = WATER_Y, oldHud = HUD_H;
  H = snap2(Math.max(1152, Math.min(1680, W * vh / vw)));
  SAFE_T = safeInset('--sat', vw, 56); SAFE_B = safeInset('--sab', vw, 40);
  HUD_H = 100 + SAFE_T; NAV_Y = H - 128 - SAFE_B;
  UI.headerY = HUD_H + 12; UI.tabsY = UI.headerY + 88; UI.contentY = UI.tabsY + 80;
  UI.bottom = NAV_Y - 16; UI.pagerY = NAV_Y - 80;
  /* Phần thừa thật sau safe-area: v20 tính theo H-1280 nên tai thỏ ăn
     mất một đoạn mà thẻ vẫn giãn đủ, thành pager đè thẻ/nav cắt nút. */
  EXTRA_H = Math.max(0, Math.min(420, UI.bottom - UI.contentY - 852));
  /* Cảnh chỉ nhận một phần chiều cao thừa; phần còn lại thành vùng
     điều khiển cao hơn (thẻ cần/mồi/giỏ + nút quăng thoáng), hồ không
     còn chiếm gần hết màn và nhân vật không bị đẩy sát thanh trên. */
  SCENE_H = Math.max(640, Math.min(NAV_Y - HUD_H - 224, 824 + EXTRA_H * 0.58));
  WATER_Y = HUD_H + SCENE_H * 214 / 412;
  var scale = Math.min(vw / W, vh / H);
  /* Backing theo pixel vật lý thật (HONOR 1224x2700, CSS 612x1350,
     DPR 2 -> scale 1,7). v20 để backing 720 rồi compositor phóng
     1,7 lần nên font bitmap/sprite mờ và không đều trên WebView. */
  /* v24: trần 1,5 thay 1,7-1,8. HONOR 1224x2700 (3,3MP) là nguồn lag
     chính: mọi blit phủ màn bị phóng 1,7 lần. 1,5 cho canvas
     1080x2376 (-22% pixel) và đúng 3px thiết bị cho 1 pixel art
     (2px logic) nên vẫn nét nguyên, không nhoè như backing 720 cũ. */
  RENDER_SCALE = 1;
  var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  var bw = Math.max(1, Math.round(vw * dpr)), bh = Math.max(1, Math.round(vh * dpr));
  if (frameCanvas.width !== W || frameCanvas.height !== H) {
    frameCanvas.width = W; frameCanvas.height = H;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0a3345';
    c.fillRect(0, 0, W, H);
  }
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw; canvas.height = bh;
    /* Đổi kích thước canvas xoá trắng khung: trình ngay framebuffer
       cũ/màu cảnh, không để compositor hiện khung xám/trong. */
    viewCtx.setTransform(1, 0, 0, 1, 0, 0); viewCtx.fillStyle = '#0a3345';
    viewCtx.fillRect(0, 0, bw, bh); presentFrame();
  }
  canvas.style.width = Math.max(1, Math.floor(W * scale)) + 'px';
  canvas.style.height = Math.max(1, Math.floor(H * scale)) + 'px';
  if (H !== oldH && typeof pond !== 'undefined' && pond) {
    var mapY = function (y) {
      return y <= oldWater ? y + (HUD_H - oldHud)
        : WATER_Y + (y - oldWater) * pondDepthScale();
    };
    pond.slots.forEach(function (slot) { var g = slot.group; if (!g) return;
      ['y','baseY','ty','homeY','fleeY'].forEach(function (k) { g[k] = mapY(g[k]); }); });
    var m = pond.monster;
    ['y','depthY'].forEach(function (k) { m[k] = mapY(m[k]); });
    if (m.approach) {
      m.approach.bait.y = WATER_Y + 58; m.approach.end.y = mapY(m.approach.end.y);
      m.approach.points.forEach(function (q) { q.y = mapY(q.y); });
    }
  }
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', function () { setTimeout(fit, 60); });
window.addEventListener('load', fit);
fit();
var _fitW = 0, _fitH = 0;

/* ---------------- Trạng thái + lưu ---------------- */
var S, offlineReport = null, saveNotice = null;
/* Kiểm tra tối thiểu trước khi tin/ghi một bản save: đúng JSON, là object
   và có hai số cốt lõi. Hỏng một phần (sai kiểu danh sách...) vẫn để
   deserialize + sanitize cứu từng mục, không vứt cả tiến trình. */
function validSaveText(text) {
  if (!text || typeof text !== 'string') return false;
  try {
    var d = JSON.parse(text);
    return !!d && typeof d === 'object' && !Array.isArray(d) &&
      isFinite(+d.coins) && isFinite(+d.level);
  } catch (e) { return false; }
}
function load() {
  var now = Date.now(), text = null, backupText = null;
  try { text = localStorage.getItem(SAVE_KEY); } catch (e) { /* riêng tư */ }
  try { backupText = localStorage.getItem(BACKUP_SAVE_KEY); } catch (e) { /* riêng tư */ }
  if ((!text || !validSaveText(text)) && validSaveText(backupText)) {
    /* Bản chính hỏng/mất nhưng bản dự phòng còn tốt: chơi tiếp từ bản
       dự phòng và ghi lại khóa chính ngay (trừ chế độ chụp QA). */
    saveNotice = text ? 'Bản lưu chính bị hỏng — game đã khôi phục từ bản dự phòng trên máy.'
                      : 'Game đã khôi phục tiến trình từ bản dự phòng trên máy.';
    text = backupText;
    if (!SHOT) { try { localStorage.setItem(SAVE_KEY, text); } catch (e) { /* báo ở lần lưu sau */ } }
  } else if (text && !validSaveText(text)) {
    saveNotice = 'Bản lưu cũ bị hỏng và không có bản dự phòng dùng được, nên game bắt đầu lại.';
  }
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
  function okTankFish(f) { return okFish(f) || !!(f && f.monsterBaby &&
    L.MONSTER_BY_ID[f.monsterId] && isFinite(+f.size)); }   /* v13 con con không phải loài thường */
  st.basket = (st.basket || []).filter(okFish);
  st.tank.fish = (st.tank.fish || []).filter(okTankFish);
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
var saveTimer = 0, lastBackupRotate = 0, lastSaveWarn = 0;
function save(now) {
  if (SHOT) return;
  var write = function () {
    var text = L.serialize(S);
    if (!validSaveText(text)) return;      /* không ghi đè bản tốt bằng bản hỏng */
    try {
      var current = null, nowMs = Date.now();
      try { current = localStorage.getItem(SAVE_KEY); } catch (e) { /* riêng tư */ }
      /* Lăn bản dự phòng tối đa 1 lần/phút: bản dự phòng là bản tốt ngay
         trước lần ghi này, đủ gần mà không nhân đôi mọi lần lưu nhỏ.
         Bản chính đang hỏng thì tuyệt đối không chép sang dự phòng. */
      if (current && current !== text && validSaveText(current) &&
          nowMs - lastBackupRotate > 60000) {
        try {
          localStorage.setItem(BACKUP_SAVE_KEY, current);
          lastBackupRotate = nowMs;
        } catch (e) { /* dự phòng hỏng không chặn bản chính */ }
      }
      localStorage.setItem(SAVE_KEY, text);
      lastSaveWarn = 0;
    } catch (e) {
      /* Đầy quota/riêng tư: không chặn chơi, nhưng không nuốt lặng nữa.
         Nhắc tối đa 1 lần/phút để không spam toast khi lưu định kỳ. */
      var t = Date.now();
      if (t - lastSaveWarn > 60000) {
        lastSaveWarn = t;
        toast('Máy không ghi được tiến trình — bộ nhớ trình duyệt có thể đã đầy. Hãy tải file save trong Cài đặt.', CORAL);
      }
    }
  };
  if (now) { write(); return; }
  clearTimeout(saveTimer); saveTimer = setTimeout(write, 250);
}
load();
SND.setSettings(S.settings);
syncCosmeticsBoot();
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

var screen = 'fish', modal = null, toasts = [], pendingLoadingToasts = [], particles = [];
var ui = { basketPage:0, basketSort:'moi', tankTab:'be', tankFishPage:0, decorPage:0,
           shopTab:'can', shopPage:0, colLoc:0, colTab:'loai', colFilter:'all', setPage:0,
           questTab:'ngay', achPage:0, helpPage:0, moreTab:'hoso', mapLoc:null,
           recordPage:0, titlePage:0, weekTab:'tuan', journalPage:0,
           profileTab:'tong', colPage:0, todayPage:0, orderPage:0, statsPage:0, weekPage:0,
           cosmeticSlot:'shirt', cosmeticSel:null, monsterPage:0 };
var T = 0, catHappyUntil = 0, charHappyUntil = 0, hookUntil = 0, foodFx = 0;
var fishing = { phase:'idle', power:0, powerDir:1, quality:0, bobber:null, timer:0,
                biteAt:0, fight:null, castFrom:null, castTo:null, nibble:0, result:null,
                fightOriginX:0, outro:null };
var ambient = [], ambientLoc = -1;
/* V13 trạng thái thuần giao diện (kinh tế/save vẫn ở logic.js) */
var currentHotspot = null, shotEnv = null, tankMode = null, tankDrag = null;
var tankPellets = [], tankFinger = null, tankFeedAt = 0, monsterMusic = false;
function syncCosmetics() { if (A.setCosmetics) A.setCosmetics(L.equippedCosmetics(S)); }
function syncCosmeticsBoot() { syncCosmetics(); }   /* v24: mặc đúng đồ từ frame đầu sau reload, không đợi vào shop/cảnh */
function setMonsterMusic(on) {
  monsterMusic = !!on;
  if (SND.setScene) SND.setScene({ loc:S.loc, screen:screen, env:env(), monster:monsterMusic });
}
var v13BadgeCache = null, v13BadgeKey = '';
function v13BadgeInfo() {
  var key = Math.floor(T * 2) + '|' + S.basket.length + '|' + S.tank.fish.length + '|' +
    JSON.stringify(S.v13 && S.v13.pendingBabies) + '|' + (S.v13 && S.v13.visitor && S.v13.visitor.done);
  if (v13BadgeCache && v13BadgeKey === key) return v13BadgeCache;
  v13BadgeKey = key; return v13BadgeCache = L.v13Badges(S, Date.now());
}
function visitorNow() { return L.dailyVisitorInfo(S, Date.now()); }
function npcArtId(info) { return String(info.portrait || '').split('/').pop(); }

function toast(msg, color) {
  /* Toast sinh trong loading (khôi phục save/quota) chờ hết loading mới
     hiện, không hết hạn sau lưng cảnh tải 10-30 giây. */
  if (typeof bootLoading !== 'undefined' && loadingActive()) {
    if (!pendingLoadingToasts.some(function (t) { return t.msg === msg; }))
      pendingLoadingToasts.push({ msg: msg, color: color || INK });
    return;
  }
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
  guestCache = null; dropBadgeCache();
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
function openGuests(id, page) {
  dropGuestCache();
  modal = { type:'guests', id: id || null, confirm: null, reward: null,
            page: page || 0 };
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
/* v12 — MỘT nguồn sự thật cho badge Nhiệm Vụ: đúng 8 nguồn badge đỏ
   cũ (việc ngày, manh mối, thử thách, đơn làng, khách quý, tuần, mùa,
   thành tựu) nhưng kèm CHỈ SỐ mục theo đúng danh sách UI vẽ, để số
   trên nav/tab/tab con/pager và trang mở tới không bao giờ lệch nhau.
   Chuyện làng/thư, quà Mochi, trò giỏ, kho báu, bộ sưu tầm/triển lãm
   KHÔNG vào đây. Cache chung khóa với v8Badges; mọi claim xóa cache. */
var questRewardsCache = null, questRewardsCacheKey = null;
function dropBadgeCache() {
  badgeCache = null; badgeCacheKey = '';
  questRewardsCache = null; questRewardsCacheKey = null;
}
function rewardIndices(list, ready) {
  var out = [];
  list.forEach(function (x, i) { if (ready(x)) out.push(i); });
  return out;
}
function questRewards() {
  v8Badges();                       /* đặt badgeCacheKey của khung này */
  if (questRewardsCache && questRewardsCacheKey === badgeCacheKey)
    return questRewardsCache;
  questRewardsCacheKey = badgeCacheKey;
  var gs = guestSummary();
  var normal = gs.list.filter(function (x) { return !x.repeat; });
  var rep = gs.list.filter(function (x) { return x.repeat; })[0] || null;
  function guestReady(x) { return !x.locked && !x.claimed && x.canClaim; }
  var daily = rewardIndices(L.questList(S),
    function (q) { return q.done && !q.claimed; });
  var clue = L.clueInfo(S).done ? 1 : 0;
  var ch = L.challengeInfo(S);
  var challenge = ch && ch.done && !ch.claimed ? 1 : 0;
  var orders = rewardIndices(V8().orders,
    function (o) { return L.orderProgress(S, o).ready; });
  var guests = rewardIndices(normal, guestReady);
  var guestRepeat = rep && guestReady(rep) ? 1 : 0;
  var weekly = rewardIndices(L.weeklyList(S),
    function (x) { return x.done && !x.claimed; });
  var season = rewardIndices(L.seasonList(S),
    function (x) { return x.done && !x.claimed; });
  var ach = rewardIndices(L.ACHIEVEMENTS, function (a) {
    return S.claimedAch.indexOf(a.id) < 0 && L.achValue(S, a.key) >= a.target; });
  var r = { daily:daily, clue:clue, challenge:challenge, tin:clue + challenge,
    ngay:clue + challenge + daily.length,
    orders:orders, guests:guests, guestRepeat:guestRepeat,
    guestCount:guests.length + guestRepeat,
    don:orders.length + guests.length + guestRepeat,
    weekly:weekly, season:season, tuan:weekly.length + season.length,
    ach:ach };
  r.total = r.ngay + r.don + r.tuan + ach.length;
  questRewardsCache = r; return r;
}
function questBadgeCount() { return questRewards().total; }
/* Trang thưởng đầu + số thưởng ở trang trước/sau cho pager. */
function rewardPage(indices, per) {
  return indices.length ? Math.floor(indices[0] / per) : 0;
}
function pagerBadges(indices, page, per) {
  return { before:indices.filter(function (i) { return Math.floor(i / per) < page; }).length,
           after:indices.filter(function (i) { return Math.floor(i / per) > page; }).length };
}
function guestRewardPage(r) {
  /* Dải khách lặp lại nằm trên cùng mọi trang: có thưởng lặp lại thì
     mở trang 0, thưởng thẻ thường ở trang sau đã có số trên pager. */
  return r.guestRepeat ? 0 : rewardPage(r.guests, 4);
}
/* Route chỉ chạy trong callback chạm, không bao giờ trong draw:
   thưởng đầu theo thứ tự trái sang phải, đúng tab con/trang của nó. */
function routeToday(r) {
  if (r.tin) ui.todayPage = 0;
  else if (r.daily.length) {
    ui.todayPage = 1; ui.todayQuestPage = rewardPage(r.daily, questPer());
  }
}
function routeWeekly(r) {
  if (r.weekly.length) { ui.weekTab = 'tuan'; ui.weekPage = rewardPage(r.weekly, perPage(2, 3)); }
  else if (r.season.length) { ui.weekTab = 'mua'; ui.weekPage = rewardPage(r.season, perPage(1, 2)); }
}
function routeQuestTab(t) {
  var r = questRewards();
  ui.questTab = t;
  if (t === 'ngay') routeToday(r);
  else if (t === 'don' && r.orders.length) ui.orderPage = rewardPage(r.orders, perPage(2, 3));
  else if (t === 'tuan') routeWeekly(r);
  else if (t === 'thanhtuu' && r.ach.length) ui.achPage = rewardPage(r.ach, 4);
  return r;
}
/* Người mới đang ở bước 5 (đã câu + đã bán, chưa giao đơn nào, chưa
   qua ngưỡng tắt guide, đơn sẵn sàng hoặc chưa từng xem bảng đơn):
   chạm Nhiệm Vụ vào thẳng Đơn làng như biển guide nói, kể cả khi
   chưa có thưởng nào hoặc thưởng Hôm nay đang chờ. Ngoài bước 5 giữ
   nguyên thứ tự route cũ. Điều kiện khớp nhánh đơn làng của
   guideStep() để hai nơi không lệch nhau. */
function guide5Active() {
  if (guideFlags.skip) return false;
  var st = S.stats;
  if (!st.caught || !st.sold) return false;
  if ((st.ordersDone || 0) > 0 || st.caught >= 30 || st.casts >= 80 || S.level > 6) return false;
  var orders = V8().orders;
  for (var i = 0; i < orders.length; i++)
    if (L.orderProgress(S, orders[i]).ready) return true;
  return !guideFlags.don;
}
function openQuestsRouted() {
  var r = questRewards();
  if (guide5Active()) { routeQuestTab('don'); goScreen('quests'); return; }
  if (!r.total) { goScreen('quests'); return; }   /* 0: giữ tab/trang cũ */
  if (r.ngay) routeQuestTab('ngay');
  else if (r.don) {
    routeQuestTab('don');
    goScreen('quests');
    /* Chỉ khách quý: mở thẳng sổ đúng trang, không bắt tìm nút. */
    if (!r.orders.length) openGuests(null, guestRewardPage(r));
    return;
  }
  else if (r.tuan) routeQuestTab('tuan');
  else routeQuestTab('thanhtuu');
  goScreen('quests');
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
  dropBadgeCache();                 /* số mục/tab/pager/nav đúng ngay */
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
    var w = PF.measure(f.msg, UI.body, 900) + 36;
    var x = L.clamp(f.x, w / 2 + 8, W - w / 2 - 8), y = Math.max(130, f.y - steps * 4);
    c.fillStyle = 'rgba(10,38,50,.92)'; A.rr(c, x - w / 2, y - 27, w, 54, 10); c.fill();
    A.pxFrame(c, x - w / 2 + 1, y - 26, w - 2, 52, 9, '#c9973f', 2.4);
    txt(f.msg, x, y, UI.body, f.color, 'center', 900);
    c.globalAlpha = 1;
  });
}
function notEnough(price) {
  SND.play('denied');
  toast('Còn thiếu ' + fmt(price - S.coins) + ' xu — bán cá trong giỏ hoặc làm nhiệm vụ nhé');
}
/* Thả cá hợp đơn vào bể khi chưa giao đơn nào: đơn chỉ lấy cá trong
   giỏ nên nhắc ngay lúc thả (không chặn thả). Gọi SAU toast thả thành
   công để lời nhắc là toast mới nhất. */
function warnTankOrderFish(fish) {
  if (!fish || (S.stats.ordersDone || 0) > 0) return;
  if (V8().orders.some(function (o) { return L.matchesOrder(o, fish); }))
    toast('Cá này hợp đơn làng — đơn chỉ lấy cá trong giỏ nhé');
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
/* Đơn đầu kẹt im lặng (đo ca sáng ngày 10): người mới xem bảng đơn
   xong sang nơi câu cao hơn, cá không còn khớp đơn Ao, guide đã tắt,
   badge chỉ nhắc khi đơn đủ — 20,7% không giao được đơn đầu trong
   60 phút. Chưa giao đơn nào + đã bán lần đầu (qua bước guide bán)
   thì nextGoal nhắc đơn chưa đủ gần xong nhất kèm nơi + tiến độ giỏ.
   Đã giao đơn rồi thì không nhắc kiểu này nữa. */
function firstOrderGoal() {
  var st = S.stats;
  if ((st.ordersDone || 0) > 0 || !st.sold) return null;
  var best = null;
  V8().orders.forEach(function (o, i) {
    if (!L.locUnlocked(S, o.loc)) return;
    var pr = L.orderProgress(S, o);
    if (pr.ready) return;
    var ratio = pr.need ? pr.have / pr.need : 0;
    if (!best || ratio > best.ratio ||
        (ratio === best.ratio && pr.have > best.pr.have))
      best = { o:o, pr:pr, ratio:ratio, i:i };
  });
  if (!best) return null;
  var place = L.LOCATIONS[best.o.loc].name;
  return { icon:'v8/icons/order-scroll',
    text:'Đơn đầu chưa đủ: ' + L.orderText(best.o) +
      ' · giỏ có ' + best.pr.have + '/' + best.pr.need,
    short:'Đơn đầu ' + best.pr.have + '/' + best.pr.need + ' · câu ở ' + place,
    screen:'quests', questTab:'don', orderIndex:best.i };
}
/* Chạm biển mục tiêu (dải máy dài màn câu + hàng Hồ sơ) mở đúng chỗ
   mục tiêu nói tới; hiện chỉ nối màn Nhiệm Vụ, các mục tiêu khác
   giữ nguyên chỉ-hiện-chữ như trước. */
function openGoalDestination(goal) {
  if (!goal || goal.screen !== 'quests') return;
  SND.play('paper');
  routeQuestTab(goal.questTab || 'ngay');
  goScreen('quests');
  if (goal.modal === 'guests') {
    var r = questRewards();
    openGuests(null, r.guestCount ? guestRewardPage(r) : 0);
  }
}
/* Một mục tiêu duy nhất, đúng việc đáng làm nhất lúc này. v11: chỉ còn
   hiện trong Hồ sơ + dải máy dài màn câu, badge ở thanh điều hướng
   dưới là đủ để biết có thưởng. */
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
  /* Ngày 11: trong cửa sổ đơn đầu (ordersDone=0), nhắc đơn chưa đủ
     đứng ngay dưới đơn đủ/khách quý đủ — trên thưởng chung/bộ/triển
     lãm/quà Mochi. Các tín hiệu kia đã có chỗ hiện riêng (badge nav,
     nhãn Quà cạnh Mochi), còn đơn đầu chưa đủ không có tín hiệu bền
     nào khác khi guide tắt, quà mỗi ngày/thành tựu sớm che mất đúng
     ca kẹt v30 sinh ra để cứu. firstOrderGoal tự trả null khi đã
     giao đơn đầu nên sau đó thứ tự cũ nguyên vẹn. */
  var firstOrder = firstOrderGoal();
  if (firstOrder) return firstOrder;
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
  if (seen < L.SPECIES.length) return { icon:'nav-collection', text:'Sổ cá ' + seen + '/' + L.SPECIES.length + ' loài — cá đêm ra khi trời tối', short:'Sổ cá ' + seen + '/' + L.SPECIES.length + ' loài', screen:'collection' };
  return { icon:'crown', text:'Trọn bộ ' + L.SPECIES.length + ' loài — giờ săn cá Cầu Vồng thôi', short:'Săn cá Cầu Vồng', screen:'fish' };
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
  return fmt(n) + (Math.abs(n) < 1000 ? ' xu' : '');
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
  if (live && calendarCache && calendarCache.second === Math.floor(now / 1000) &&
      calendarCache.loc === S.loc)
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
    /* v16: phần cộng là của NƠI ĐANG ĐỨNG (hang chỉ mưa/nước dâng cộng);
       dự báo bên dưới vẫn trời thật ngoài núi để săn mưa/Mạch Long */
    rareTotal:L.envRareBonus(e, S.loc),
    rareWeather:L.envRareBonus({ weather:e.weather, night:false, event:null }, S.loc),
    rareNight:e.night ? L.envRareBonus({ weather:'nang', night:true, event:null }, S.loc) : 0,
    rareEvent:e.event ? L.envRareBonus({ weather:'nang', night:false, event:e.event }, S.loc) : 0 };
  if (live) calendarCache = { second:Math.floor(now / 1000), loc:S.loc, info:info };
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
function env() { return shotEnv ? shotEnv : SHOT === 'rain' || SHOT === 'v6rain' ? { hour:14, night:false, dusk:false, weather:'mua', event:'muaca' }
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
                 h: textH(size), truncated: !!truncated });
}
/* Bóng canvas quanh chữ (nút/tiêu đề, lệch chẵn 2px, blur 0) làm font
   pixel BỎ cache và tô lại từng run glyph mỗi khung. Quy nó về bóng
   cứng của chính font (pixel font v10 = 1px logic), chữ vào cache. */
function pfDraw(str, x, y, size, color, align, weight) {
  var ox = c.shadowOffsetX || 0, oy = c.shadowOffsetY || 0;
  /* v9: chữ thường/nhỏ không bóng; chỉ tiêu đề lớn trên cảnh mới giữ. */
  if (size >= 40 && (ox || oy) && !c.shadowBlur && c.shadowColor &&
      c.shadowColor !== 'rgba(0, 0, 0, 0)' && c.shadowColor !== 'transparent') {
    var col = c.shadowColor; c.shadowColor = 'rgba(0,0,0,0)';
    var r = PF.draw(c, str, x, y, size, color, align, weight,
      { shadow: { color: col, x: Math.round(ox), y: Math.round(oy) } });
    c.shadowColor = col;
    return r;
  }
  return PF.draw(c, str, x, y, size, color, align, weight);
}
function txt(str, x, y, size, color, align, weight) {
  str = String(str); size = uiSize(size);
  var r = pfDraw(str, x, y, size, color || INK, align || 'left', weight || 700);
  logText(str, x, y, size, align || 'left', r.width, false);
  return r;
}
var _wrapCache = {}, _wrapKeys = [];
function wrapLines(str, maxW, size, weight) {
  size = uiSize(size); weight = weight || 600;
  maxW = Math.max(24, maxW);
  var key = maxW + '|' + size + '|' + weight + '|' + str, hit = _wrapCache[key];
  if (hit) return hit.slice();
  var lines = [];
  String(str).split('\n').forEach(function (para) {
    var words = para.split(/\s+/).filter(Boolean), cur = '';
    function pushWord(word) {
      /* Một từ dài hơn cột được bẻ theo ký tự, tuyệt đối không cắt mất. */
      while (PF.measure(word, size, weight) > maxW && word.length > 1) {
        var n = word.length - 1;
        while (n > 1 && PF.measure(word.slice(0, n), size, weight) > maxW) n--;
        lines.push(word.slice(0, n)); word = word.slice(n);
      }
      return word;
    }
    words.forEach(function (w) {
      var next = cur ? cur + ' ' + w : w;
      if (PF.measure(next, size, weight) <= maxW) { cur = next; return; }
      if (cur) lines.push(cur);
      cur = PF.measure(w, size, weight) <= maxW ? w : pushWord(w);
    });
    if (cur) lines.push(cur);
    if (!words.length) lines.push('');
  });
  _wrapCache[key] = lines; _wrapKeys.push(key);
  if (_wrapKeys.length > 800)
    _wrapKeys.splice(0, 200).forEach(function (k) { delete _wrapCache[k]; });
  return lines.slice();
}
/* Chữ trong một cột thật: giữ nguyên bậc chữ, vừa thì một dòng, dài
   thì xuống dòng quanh tâm y bằng trọn PF.lineHeight (gồm dấu). */
function textIn(str, x, y, size, color, align, maxW, weight) {
  str = String(str); size = uiSize(size); weight = weight || 700;
  if (!str) return size;
  var lines = PF.measure(str, size, weight) <= maxW ? [str]
    : wrapLines(str, maxW, size, weight);
  var lh = textH(size), y0 = y - (lines.length - 1) * lh / 2;
  lines.forEach(function (ln, i) {
    txt(ln, x, y0 + i * lh, size, color, align, weight);
  });
  return size;
}
/* Khối chữ neo mép trên; trả chiều cao thật để hàng sau đi theo chữ. */
function textBlock(str, x, y, maxW, size, color, align, weight) {
  size = uiSize(size);
  var lines = wrapLines(str, maxW, size, weight || 600), lh = textH(size);
  lines.forEach(function (ln, i) {
    txt(ln, x, y + lh / 2 + i * lh, size, color, align, weight || 600);
  });
  return lines.length * lh;
}
function wrap(str, x, y, maxW, size, color, align, lineH, weight) {
  /* lineH cũ chỉ còn là gợi ý tối thiểu: không bao giờ nén dưới trọn
     chiều cao font, nên dấu trên/dưới của hai dòng không chạm nhau. */
  size = uiSize(size);
  var lines = wrapLines(str, maxW, size, weight);
  var lh = Math.max(textH(size), lineH || 0);
  lines.forEach(function (ln, i) { txt(ln, x, y + i * lh, size, color, align, weight || 600); });
  return lines.length * lh;
}

function panelRaw(x, y, w, h, r, fill) {
  r = r || 22;
  /* v9: giấy kem phẳng, một viền mảnh, bóng rất nhẹ — không đinh,
     không viền trong, không dải sáng/tối tranh với chữ. */
  c.save();
  c.shadowColor = 'rgba(8,38,52,.10)'; c.shadowBlur = 0; c.shadowOffsetY = 3;
  c.fillStyle = '#f6ecd7'; A.rr(c, x, y, w, h, r); c.fill();
  c.restore();
  A.texture(c, 'paper-cream', x, y, w, h, r);
  if (fill && fill !== '#ffffff') {
    c.save(); A.rr(c, x, y, w, h, r); c.clip();
    c.globalAlpha = fill.indexOf('rgba') === 0 ? 1 : 0.5;
    c.fillStyle = fill; R(x, y, w, h); c.restore();
  }
  A.pxFrame(c, x, y, w, h, r, '#7a5a36', 3);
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

function drawIconPath(path, cx, cy, size, o) {
  if (!path) return;
  A.drawImg(c, path.indexOf('/') >= 0 ? path : 'icons/' + path,
    cx, cy, size, size, o || {});
}
function btn(x, y, w, h, label, cb, o) {
  o = o || {};
  var b = { x:x, y:y, w:w, h:h, label:label, cb:cb, o:o };
  buttons.push(b);
  if (o.invisible) return b;
  var dis = o.disabled;
  var pressed = !dis && typeof pointer !== 'undefined' && pointer &&
    ((pointer.downBtn && pointer.downBtn.x === x && pointer.downBtn.y === y &&
      pointer.downBtn.w === w && pointer.downBtn.h === h) ||
     (o.holdZone && pointer.held) || (o.fishButton && pointer.held));
  b.pressed = !!pressed;
  if (pressed) y += 3;
  var fill = dis ? '#ccd3cf' : QUIET_COLOR[o.color] || o.color || TEAL;
  if (fill === '#ffffff' || fill === '#e6f0f3') fill = '#f7efdc';
  var r = o.r !== undefined ? o.r : UI.radius;
  layerAt('btn10|' + x + '|' + y + '|' + w + '|' + h + '|' + r + '|' + fill + '|' +
      (dis ? 1 : 0) + (o.flat ? 1 : 0) + (pressed ? 1 : 0) + '|' + (o.stroke || ''),
    x - 4, y - 4, w + 12, h + 20, function () {
    c.save();
    if (!o.flat) { c.shadowColor = 'rgba(8,38,52,.12)'; c.shadowBlur = 0; c.shadowOffsetY = pressed ? 0 : 3; }
    c.fillStyle = fill; A.rr(c, x, y, w, h, r); c.fill();
    c.restore();
    if (pressed) { c.fillStyle = 'rgba(24,16,6,.14)'; A.rr(c, x, y, w, h, r); c.fill(); }
    A.pxFrame(c, x, y, w, h, r,
      o.stroke || (dis ? '#64736e' : '#173a46'), 3);
  });
  if (denied && T - denied.t < 0.4 && denied.x === b.x && denied.y === b.y &&
      denied.w === b.w && denied.h === b.h) {
    A.pxFrame(c, x + 2, y + 2, w - 4, h - 4, r,
      Math.floor((T - denied.t) * 16) % 2 ? '#e83a3a' : '#ffb59d', 3);
  }
  var labelSize = uiSize(o.size || UI.label), subSize = UI.caption;
  var hasIcon = !!(o.icon || o.iconDraw);
  var iconW = hasIcon && !o.iconOnly ? Math.min(76, Math.max(60, h - 8)) : 0;
  function textLayout(iw) {
    var tw = Math.max(40, w - iw - 16);
    return { w:tw, lines:wrapLines(label, tw, labelSize, 800),
      sub:o.sub ? wrapLines(o.sub, tw, subSize, 700) : [] };
  }
  var lay = textLayout(iconW);
  /* Icon là một cột riêng, không bao giờ đè chữ. Cột quá hẹp thì bỏ
     icon trang trí trước; bậc chữ và nội dung nhãn giữ nguyên. */
  if (iconW && (lay.lines.length > 1 || lay.sub.length > 1)) {
    var plain = textLayout(0);
    if (plain.lines.length + plain.sub.length < lay.lines.length + lay.sub.length) {
      iconW = 0; lay = plain;
    }
  }
  if (hasIcon && (o.iconOnly || iconW)) {
    var iconSize = Math.min(o.iconSize || 52, o.iconOnly ? h - 12 : iconW - 10, h - 12);
    c.save(); if (dis) c.globalAlpha = 0.5;
    if (o.iconDraw) o.iconDraw(o.iconOnly ? x + w / 2 : x + iconW / 2 + 4, y + h / 2);
    else A.drawImg(c, o.icon, o.iconOnly ? x + w / 2 : x + iconW / 2 + 4, y + h / 2,
      iconSize, iconSize, { flip:o.iconFlip, shadow:true });
    c.restore();
  }
  if (!o.iconOnly) {
    var tx = o.align === 'left' ? x + iconW + 16 : x + iconW + (w - iconW) / 2;
    var lh = textH(labelSize), sh = textH(subSize);
    var total = lay.lines.length * lh + lay.sub.length * sh;
    var cy = y + h / 2 - total / 2;
    lay.lines.forEach(function (ln, i) {
      txt(ln, tx, cy + lh / 2 + i * lh, labelSize,
        dis ? '#71827e' : o.textColor || '#ffffff', o.align || 'center', 800);
    });
    lay.sub.forEach(function (ln, i) {
      txt(ln, tx, cy + lay.lines.length * lh + sh / 2 + i * sh, subSize,
        dis ? '#84948f' : o.subColor ||
          (o.textColor && o.textColor !== '#fff' && o.textColor !== '#ffffff'
            ? MUTED : 'rgba(255,255,255,.92)'),
        o.align || 'center', 700);
    });
  }
  return b;
}

function bar(x, y, w, h, u, col, bg) {
  c.fillStyle = bg || 'rgba(90,75,55,.18)'; A.rr(c, x, y, w, h, h / 2); c.fill();
  if (u > 0.005) {
    c.save(); A.rr(c, x, y, w, h, h / 2); c.clip();
    c.fillStyle = QUIET_COLOR[col] || col; R(x, y, Math.max(h, w * L.clamp(u, 0, 1)), h);
    c.restore();
  }
}
/* Thẻ/hàng/số/tiến độ dùng chung: icon một cột, chữ một cột, giá trị
   neo phải. Các màn chỉ cấp nội dung, không tự chế lại căn lề. */
function card(x, y, w, h, fill) { panel(x, y, w, h, UI.radius, fill); }
function sectionTitle(str, x, y, color) {
  txt(str, x, y + textH(UI.caption) / 2, UI.caption, color || '#8a5a12', 'left', 900);
  return y + textH(UI.caption);
}
function divider(x, y, w) {
  c.fillStyle = 'rgba(122,90,54,.20)'; R(x, y, w, 2);
}
function infoRow(x, y, w, h, icon, title, sub, value, o) {
  o = o || {};
  if (o.card !== false) card(x, y, w, h, o.fill);
  var iconW = icon ? 76 : 0;
  if (icon) drawIconPath(icon, x + 46, y + h / 2, Math.min(58, h - 20), { shadow:true });
  var valueW = value ? (o.valueW || 176) : 0;
  var tx = x + UI.pad + iconW, tw = w - UI.pad * 2 - iconW - valueW;
  var titleLines = wrapLines(title, tw, o.titleSize || UI.label, 800);
  var subLines = sub ? wrapLines(sub, tw, UI.caption, 700) : [];
  var th = textH(o.titleSize || UI.label), sh = textH(UI.caption);
  var cy = y + h / 2 - (titleLines.length * th + subLines.length * sh) / 2;
  titleLines.forEach(function (ln, i) {
    txt(ln, tx, cy + th / 2 + i * th, o.titleSize || UI.label, o.color || INK, 'left', 800);
  });
  subLines.forEach(function (ln, i) {
    txt(ln, tx, cy + titleLines.length * th + sh / 2 + i * sh,
      UI.caption, o.subColor || MUTED, 'left', 700);
  });
  if (value) textIn(value, x + w - UI.pad, y + h / 2, o.valueSize || UI.body,
    o.valueColor || TEAL_D, 'right', valueW - 12, 900);
  return y + h;
}
function statCard(x, y, w, h, icon, value, label, o) {
  o = o || {}; card(x, y, w, h, o.fill);
  if (icon) drawIconPath(icon, x + 44, y + h / 2, 54, { shadow:true });
  var tx = x + (icon ? 82 : UI.pad), tw = w - (tx - x) - UI.pad;
  var vh = textH(UI.label), lh = textH(UI.caption);
  var cy = y + h / 2 - (vh + lh) / 2;
  textIn(value, tx, cy + vh / 2, UI.label, INK, 'left', tw, 900);
  textIn(label, tx, cy + vh + lh / 2, UI.caption, MUTED, 'left', tw, 700);
}
function progressLine(x, y, w, u, text, col) {
  var tw = text ? 148 : 0;
  bar(x, y - 8, w - tw, 16, u, col || TEAL);
  if (text) textIn(text, x + w, y, UI.caption, INK, 'right', tw - 12, 800);
}
function gridX(x, w, cols, i) {
  var cw = (w - UI.gap * (cols - 1)) / cols;
  return { x:x + (i % cols) * (cw + UI.gap), w:cw };
}
function emptyState(y, icon, title, sub, label, cb) {
  card(60, y, W - 120, 320);
  if (icon) drawIconPath(icon, W / 2, y + 82, 104, { shadow:true });
  textIn(title, W / 2, y + 168, UI.title, INK, 'center', W - 180, 900);
  if (sub) textBlock(sub, W / 2, y + 196, W - 190, UI.body, MUTED, 'center', 700);
  if (label) btn(200, y + 244, 320, 64, label, cb, { size:UI.body });
}
function modalSheet(x, y, w, h, title, sub, icon, o) {
  o = o || {}; panel(x, y, w, h, 28, o.fill);
  var tx = x + UI.pad + 4;
  if (icon) { drawIconPath(icon, x + 58, y + 54, 68, { shadow:true }); tx = x + 104; }
  textIn(title, tx, y + (sub ? 40 : 54), UI.title, INK, 'left', x + w - tx - 104, 900);
  if (sub) textIn(sub, tx, y + 40 + (textH(UI.title) + textH(UI.caption)) / 2,
    UI.caption, MUTED, 'left', x + w - tx - 104, 700);
  divider(x + UI.pad, y + 104, w - UI.pad * 2);
  return y + 120;
}
/* v12: pill đỏ viền sáng, 2 chữ số vừa (thành tựu tới 34, tổng 60),
   0 không vẽ. Tâm bị kẹp trong màn để tab mép phải không tràn. */
function rewardBadge(cx, cy, n) {
  if (!n) return;
  var s = '' + n, w = s.length > 1 ? 48 : 34;
  cx = L.clamp(cx, w / 2 + 2, W - w / 2 - 2);
  c.fillStyle = '#d63a2e'; A.rr(c, cx - w / 2, cy - 16, w, 32, 16); c.fill();
  A.pxFrame(c, cx - w / 2, cy - 16, w, 32, 16, '#fff3d9', 3);
  txt(s, cx, cy + 1, 20, '#ffffff', 'center', 900);
}
/* Mục nhận được: viền đỏ quanh thẻ + chấm ! góc trên phải. Chưa
   xong/đã nhận không bao giờ gọi hàm này. */
function rewardMark(x, y, w, h) {
  A.pxFrame(c, x + 2, y + 2, w - 4, h - 4, UI.radius, '#d63a2e', 4);
  A.circ(c, x + w - 8, y + 8, 17, '#d63a2e');
  A.pxEllipse(c, x + w - 8, y + 8, 17, 17, '#fff3d9', true);
  txt('!', x + w - 8, y + 9, 20, '#ffffff', 'center', 900);
}
function tabs(items, current, y, cb, o) {
  o = o || {};
  var x0 = o.x === undefined ? UI.margin : o.x;
  var totalW = o.w || contentW(), h = o.h || UI.tabH, gap = 8;
  var sizes = o.size ? [o.size] : items.length <= 2 ? [UI.label, UI.body, UI.caption]
    : [UI.body, UI.caption];
  var chosen = null;
  sizes.forEach(function (size) {
    if (chosen) return;
    var needs = items.map(function (it) {
      return PF.measure(it[1], size, 800) + (o.pad === undefined ? 28 : o.pad) +
        (items.length <= 3 && it[2] && !o.noIcons ? 62 : 0);
    });
    if (needs.reduce(function (a, b) { return a + b; }, 0) +
        gap * (items.length - 1) <= totalW)
      chosen = { size:size, needs:needs };
  });
  if (!chosen && items.length > 3 && !o.oneRow) {
    /* Không ép năm nhãn vào một hàng: chia hai hàng cân nhau. */
    var n = Math.ceil(items.length / 2);
    var oo = Object.assign({}, o, { oneRow:true });
    tabs(items.slice(0, n), current, y, cb, oo);
    return tabs(items.slice(n), current, y + h + 12, cb, oo);
  }
  if (!chosen) {
    var size = UI.caption;
    chosen = { size:size, needs:items.map(function (it) {
      return PF.measure(it[1], size, 800) + 28; }) };
    o = Object.assign({}, o, { noIcons:true });
  }
  var extra = (totalW - gap * (items.length - 1) -
    chosen.needs.reduce(function (a, b) { return a + b; }, 0)) / items.length;
  var x = x0, cells = [];
  items.forEach(function (it, i) {
    var on = it[0] === current;
    var w = i === items.length - 1 ? x0 + totalW - x : snap2(chosen.needs[i] + extra);
    var b = btn(x, y, w, h, it[1], function () { cb(it[0]); },
      { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#52665f',
        size:chosen.size,
        icon:items.length <= 3 && it[2] && !o.noIcons
          ? (it[2].indexOf('/') >= 0 ? it[2] : 'icons/' + it[2]) : null,
        iconSize:44 });
    if (o.labelPrefix) b.label = o.labelPrefix + it[0];
    cells.push({ id:it[0], x:x, w:w });
    x += w + gap;
  });
  /* Badge vẽ SAU vòng tab để tab kế không che mất số. */
  if (o.badges) cells.forEach(function (cell) {
    rewardBadge(cell.x + cell.w - 12, y + 4, o.badges[cell.id] || 0);
  });
  return y + h;
}
function pager(page, pages, y, cb, o) {
  if (pages <= 1) return y;
  o = o || {};
  var x = o.x === undefined ? UI.margin : o.x, w = o.w || contentW();
  btn(x, y, 168, UI.pagerH, 'Trước', function () { cb(Math.max(0, page - 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled:page <= 0,
      reason:'Đang ở trang đầu rồi', size:UI.body, icon:'icons/arrow-right',
      iconSize:34, iconFlip:true });
  txt('Trang ' + (page + 1) + '/' + pages, x + w / 2, y + UI.pagerH / 2,
    UI.body, '#40544e', 'center', 900);
  btn(x + w - 168, y, 168, UI.pagerH, 'Sau', function () { cb(Math.min(pages - 1, page + 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled:page >= pages - 1,
      reason:'Đang ở trang cuối rồi', size:UI.body, icon:'icons/arrow-right', iconSize:34 });
  if (o.badges) {
    rewardBadge(x + 16, y + 4, o.badges.before || 0);
    rewardBadge(x + w - 16, y + 4, o.badges.after || 0);
  }
  return y + UI.pagerH;
}
function pageSlice(list, page, per) {
  var pages = Math.max(1, Math.ceil(list.length / per));
  page = L.clamp(page, 0, pages - 1);
  return { items:list.slice(page * per, page * per + per), page:page, pages:pages, start:page * per };
}

function screenBg() {
  var img = A.asset(L.LOCATIONS[S.loc].id);
  /* v9: cảnh chỉ còn là hơi biển rất nhạt sau thẻ; bỏ vệt sáng chạy. */
  var wash = ['rgba(232,244,239,.94)','rgba(205,231,228,.95)','rgba(176,214,216,.96)','rgba(154,198,204,.97)'];
  if (img) {
    layerAt('screenbg9|' + L.LOCATIONS[S.loc].id, 0, 0, W, H, function () {
      A.drawCover(c, img, 0, 0, W, H, 0.5);
      A.bands(c, 0, 0, W, H, wash);
    });
  } else {
    c.fillStyle = '#9fc6cc'; R(0, 0, W, H);
    A.bands(c, 0, 0, W, H, wash);
  }
}
function heading(title, sub, iconName) {
  var y = UI.headerY;
  c.fillStyle = '#173f4c'; A.rr(c, UI.margin, y, contentW(), UI.headerH, UI.radius); c.fill();
  var tx = UI.margin + UI.pad;
  if (iconName) {
    drawIconPath(iconName, UI.margin + 42, y + UI.headerH / 2, 58);
    tx = UI.margin + 82;
  }
  txt(title, tx, y + UI.headerH / 2, UI.title, '#fff3d9', 'left', 900);
  if (sub) {
    var sx = tx + PF.measure(title, UI.title, 900) + 24;
    textIn(sub, W - UI.margin - UI.pad, y + UI.headerH / 2, UI.caption,
      'rgba(215,235,231,.88)', 'right', W - UI.margin - UI.pad - sx, 700);
  }
  return y + UI.headerH;
}
function rarityPill(sp, variant, x, y, align) {
  var r = L.RARITIES[sp.rarity];
  var label = r.name + (variant === 'vang' ? ' · VÀNG' : variant === 'cauvong' ? ' · CẦU VỒNG' : '');
  var w = PF.measure(label, 20, 800) + (variant ? 58 : 30);
  var px = align === 'center' ? x - w / 2 : x;
  var col = variant === 'cauvong' ? '#9a5ae0' : variant === 'vang' ? '#d98f0a' : r.color;
  var ph = Math.max(38, textH(UI.caption) + 8); c.fillStyle = col; A.rr(c, px, y - ph / 2, w, ph, ph / 2); c.fill();
  if (variant) A.icon(c, variant === 'vang' ? 'golden-fish' : 'rainbow-fish', px + 22, y, 38);
  txt(label, px + w / 2 + (variant ? 15 : 0), y + 1, 20, '#ffffff', 'center', 800);
  return w;
}

function drawHUD() {
  c.fillStyle = '#143a47'; R(0, 0, W, HUD_H);
  c.fillStyle = 'rgba(201,144,50,.8)'; R(0, HUD_H - 2, W, 2);
  /* Ba cột cố định: cấp/EXP · tiền · vỏ sò + trợ giúp. EXP nằm dưới
     thanh trong vùng riêng, không còn chạm thanh hay mép HUD. */
  A.icon(c, 'title-medal', 52, SAFE_T + 50, 78);
  txt('' + S.level, 52, SAFE_T + 40, S.level > 9 ? UI.label : UI.title, '#6b4305', 'center', 900);
  txt('Câu Cá Chill', 100, SAFE_T + 26, UI.body, '#fff3d9', 'left', 900);
  bar(100, SAFE_T + 48, 196, 14, S.exp / L.expNeed(S.level), '#63b8a8', 'rgba(10,30,40,.65)');
  txt(S.exp + '/' + L.expNeed(S.level) + ' EXP', 100, SAFE_T + 80, UI.caption,
    'rgba(230,248,242,.92)', 'left', 700);
  c.fillStyle = 'rgba(255,255,255,.14)'; R(312, SAFE_T + 18, 2, 64); R(506, SAFE_T + 18, 2, 64);
  A.circ(c, 336, SAFE_T + 50, 27, '#0d2f3c'); A.icon(c, 'coin', 336, SAFE_T + 50, 48);
  var coinTxt = fmtShort(displayedCoins === null ? S.coins : displayedCoins);
  textIn(coinTxt, 494, SAFE_T + 50,
    PF.measure(coinTxt, UI.body, 900) <= 136 ? UI.body : UI.caption,
    '#ffe79a', 'right', 136, 900);
  A.circ(c, 522, SAFE_T + 50, 24, '#0d2f3c'); A.drawImg(c, 'v8/icons/shell', 522, SAFE_T + 50, 42, 42);
  var shellTxt = fmtShort(V8().shells);
  textIn(shellTxt, 618, SAFE_T + 50,
    PF.measure(shellTxt, UI.body, 900) <= 84 ? UI.body : UI.caption,
    '#ffd9c9', 'right', 84, 900);
  buttons.push({ x:508, y:SAFE_T + 14, w:112, h:76, label:'Vỏ sò: ' + V8().shells, o:{}, cb:function () {
    if (!fishingFree()) return;
    ui.shopTab = 'xuong'; ui.shopPage = 0; goScreen('shop'); SND.play('shell');
  } });
  btn(628, SAFE_T + 14, 76, 72, '?', function () { if (!fishingFree()) return; modal = { type:'help' }; ui.helpPage = 0; },
    { color:'rgba(255,255,255,.10)', size:UI.title, flat:true, icon:'icons/help', iconSize:66, iconOnly:true });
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
var _navLayout = null;
function navLayout() {
  if (_navLayout) return _navLayout;
  var needs = NAV.map(function (n) {
    return Math.max(84, PF.measure(n[2], UI.caption, 800) + 22);
  });
  var extra = (W - needs.reduce(function (a, b) { return a + b; }, 0)) / NAV.length;
  var x = 0;
  _navLayout = needs.map(function (w, i) {
    var ww = i === NAV.length - 1 ? W - x : snap2(w + extra);
    var cell = { x:x, w:ww }; x += ww; return cell;
  });
  return _navLayout;
}
function drawNav() {
  c.fillStyle = '#143a47'; R(0, NAV_Y, W, H - NAV_Y);
  c.fillStyle = 'rgba(201,144,50,.8)'; R(0, NAV_Y, W, 2);
  NAV.forEach(function (n, i) {
    var cell = navLayout()[i], x = cell.x, w = cell.w, on = screen === n[0];
    if (on) {
      c.fillStyle = '#1d5a5e'; A.rr(c, x + 6, NAV_Y + 10, w - 12, H - NAV_Y - 20, 18); c.fill();
    }
    A.icon(c, n[1], x + w / 2, NAV_Y + 45, 66);
    txt(n[2], x + w / 2, NAV_Y + 98, UI.caption, on ? '#a8ddd2' : 'rgba(255,255,255,.82)', 'center', 800);
    if (n[0] === 'basket' && S.basket.length) {
      A.circ(c, x + w - 20, NAV_Y + 26, 18, '#e0c184');
      txt('' + S.basket.length, x + w - 20, NAV_Y + 27, 18, '#5b4216', 'center', 900);
    }
    if (n[0] === 'fish' && v13BadgeInfo().visitor) rewardBadge(x + w - 20, NAV_Y + 26, 1);
    if (n[0] === 'tank' && v13BadgeInfo().pendingBabies)
      rewardBadge(x + w - 20, NAV_Y + 26, v13BadgeInfo().pendingBabies);
    else if (n[0] === 'tank' && S.tank.fish.length &&
        (Math.floor(S.tank.pending) >= 40 || S.tank.food < 30 || S.tank.clean < 35 ||
         v8Badges().exhibition)) {
      A.circ(c, x + w - 20, NAV_Y + 26, 15, '#d2a03c');
      txt('!', x + w - 20, NAV_Y + 27, 20, '#6b4305', 'center', 900);
    }
    if (n[0] === 'quests' || n[0] === 'collection') {
      var ready = n[0] === 'quests' ? questBadgeCount() : v8Badges().sets;
      if (ready) rewardBadge(x + w - 20, NAV_Y + 26, ready);
      else if (n[0] === 'quests' && v8Badges().guestReady) {
        A.circ(c, x + w - 20, NAV_Y + 26, 9, '#d2a03c');   /* chấm nhỏ: có cá góp sổ */
      }
    }
    buttons.push({ x:x, y:NAV_Y, w:w, h:H - NAV_Y, label:n[2], o:{},
      cb:(function (id) { return function () {
        if (id !== 'fish' && !fishingFree()) return;
        /* Nhiệm Vụ có thưởng: tới thẳng tab/trang thưởng đầu, kể cả
           đang đứng ở Thống kê bấm lại. 0 thưởng giữ nguyên chỗ cũ. */
        if (id === 'quests') openQuestsRouted();
        else if (id === 'fish' && v13BadgeInfo().visitor && fishing.phase === 'idle') {
          var vis = visitorNow(); S.loc = vis.loc; ambientLoc = -1; goScreen('fish');
          modal = { type:'visitor', at:T }; SND.play('visitor');
        } else if (id === 'tank' && v13BadgeInfo().pendingBabies) {
          ui.tankTab = 'be'; tankMode = null; goScreen('tank');
        } else goScreen(id);
        SND.play('page');
      }; })(n[0]) });
  });
}

/* ---------------- Màn câu cá ---------------- */
/* ================================================================
   V14 — HỒ SỐNG: cá nền + thủy quái có mặt thật.
   Bỏ 8 con cố định dao động/quay đầu trong khung của v13. Hồ gồm các
   NHÓM có trạng thái riêng (một nhóm = một đàn hoặc một con lẻ):
   - Phần lớn bơi xuyên màn: vào từ ngoài mép, một chiều, chỉ biến mất
     khi ra hết mép kia, con khác từ ngoài mép vào thay.
   - Luôn có một vài con/đàn nhỏ quanh quẩn một khu vực (rong/đá/ổ cá)
     một lúc: bơi tới điểm ngẫu nhiên quanh khu, chậm lại, nghỉ, quay
     đầu có giảm tốc thật (gia tốc hữu hạn, không bật ngược tức thì),
     điểm quay/độ sâu/thời gian đổi theo từng nhóm. Hết hồi quanh quẩn
     chính nó rời khu và bơi khỏi khung hình — không con nào ở mãi.
   - Cá nhỏ thường theo đàn, cá lớn lẻ; khác độ sâu/tốc độ, nhấp nhô
     chỉ ±3px. Khởi tạo phân bố sẵn trong/ngoài màn cho cảnh không
     trống, sau đó mọi con mới đều từ ngoài mép.
   Thủy quái: đúng nơi + giờ/sự kiện + thời tiết (L.monsterPresent,
   chưa tính vùng) là CHẮC CHẮN có mặt, không tung % xuất hiện — lượt
   đầu trong vài giây, sau đó thỉnh thoảng bơi xuyên màn tầng sâu rồi
   nghỉ ngoài khung. Sai điều kiện không có lượt mới; hết điều kiện
   giữa lúc bơi rảnh thì bơi ra tự nhiên. Cắn vẫn nguyên tỉ lệ v13 ở
   logic.js: trúng thì CHÍNH con đang có mặt quay lại/bơi tới phao
   (steering có gia tốc, cá nhỏ tản), miệng chạm mồi rồi mới cắn;
   không trúng nó cứ bơi ngang tầng sâu, không lao phao giả vờ.
   Trạng thái thuần giao diện: không vào save, không đụng kinh tế.
   stepPond tự kẹp dt <= 0,05s nên ẩn tab/quay lại không nhảy/dồn cá.
   ================================================================ */
var POND_ROLES = [
  { id:'loiter-school', kind:'loiter', n:[4, 4], cls:'small',  y:[612, 692], home:[140, 370] },
  { id:'loiter-pair',   kind:'loiter', n:[2, 2], cls:'small',  y:[700, 782], home:[420, 595] },
  { id:'loiter-solo',   kind:'loiter', n:[1, 1], cls:'large',  y:[778, 850], home:[230, 470] },
  { id:'cross-school',  kind:'cross',  n:[4, 4], cls:'small',  y:[618, 706] },
  { id:'cross-trio',    kind:'cross',  n:[3, 3], cls:'medium', y:[706, 790] },
  { id:'cross-large',   kind:'cross',  n:[1, 1], cls:'large',  y:[782, 856] },
  { id:'cross-medium',  kind:'cross',  n:[1, 1], cls:'medium', y:[600, 674] }
];
var POND_MONSTER_SIZE = { 'cu-tre':404, 'thuong-luong':448, 'sen-ma':396,
  'thuy-quai-song':448, 'ong-kinh':432, 'nguyet-long':400, 'mach-long':448 };
var pond = null, pondSeq = 0;
function pondRand(p, a, b) { return a + p.rng() * (b - a); }
function pondSpecies(p, cls, e) {
  var used = {};
  p.slots.forEach(function (s) { if (s.group) used[s.group.sp.id] = 1; });
  var pool = L.SPECIES.filter(function (s) { return s.loc === p.loc && s.rarity <= 2; });
  var weights = pool.map(function (sp) {
    var w = [5, 2.2, 0.5][sp.rarity];                  /* hiếm nền không dày */
    if (cls === 'small') w *= sp.baseSize <= 24 ? 2.2 : sp.baseSize <= 38 ? 1 : 0.35;
    else if (cls === 'large') w *= sp.baseSize >= 34 ? 2.4 : sp.baseSize >= 24 ? 1 : 0.3;
    if (sp.night) w *= e && e.night ? 1.7 : 0.35;      /* cá đêm ra đêm */
    if (used[sp.id]) w *= 0.22;                        /* hồ đa loài, không trùng đàn */
    return w;
  });
  var total = weights.reduce(function (a, b) { return a + b; }, 0), r = p.rng() * total;
  for (var i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) return pool[i]; }
  return pool[0];
}
function pickLoiterTarget(p, g) {
  /* Điểm tới mới thường ở phía kia của khu vực nhưng không luôn luôn,
     bán kính/độ sâu ngẫu nhiên từng lượt: không lộ vòng lặp máy móc. */
  var away = g.x <= g.homeX ? 1 : -1;
  var side = p.rng() < 0.78 ? away : -away;
  g.tx = L.clamp(g.homeX + side * g.radius * pondRand(p, 0.42, 1), 76, 644);
  g.ty = L.clamp(g.homeY + (p.rng() - 0.5) * 54, pondY(598), pondY(864));
  g.targetT = 0;
}
function spawnPondGroup(p, slot, ctx, opts) {
  opts = opts || {}; ctx = ctx || {};
  var role = slot.role, cls = role.cls;
  var n = role.n[0] + Math.floor(p.rng() * (role.n[1] - role.n[0] + 1));
  var base = cls === 'small' ? pondRand(p, 58, 72)
    : cls === 'medium' ? pondRand(p, 78, 96) : pondRand(p, 106, 134);
  var members = [];
  for (var i = 0; i < n; i++)
    members.push({
      ox: n === 1 ? 0 : 42 - i * 46 + (i ? (p.rng() - 0.5) * 16 : 0),
      dy: n === 1 || i === 0 ? 0 : (i % 2 ? 1 : -1) * pondRand(p, 16, 36),
      size: Math.round(base * pondRand(p, 0.88, 1.08) / 2) * 2,
      phase: p.rng() * 9 });
  var g = { id: ++pondSeq, role: role.id, kind: role.kind, cls: cls,
    sp: pondSpecies(p, cls, ctx.env), members: members,
    x: 0, y: 0, baseY: pondRand(p, pondY(role.y[0]), pondY(role.y[1])), ty: 0,
    dir: 1, heading: 1, vel: 0, travelDir: 1, exitDir: 1, state: role.kind,
    speed: (cls === 'small' ? pondRand(p, 40, 56)
      : cls === 'medium' ? pondRand(p, 32, 46) : pondRand(p, 25, 36)) *
      (role.kind === 'loiter' ? 0.86 : 1),
    phase: p.rng() * 9, age: 0, fleeT: 0, fleeCd: 0, fleeDir: 1, fleeMul: 1, fleeY: 0,
    homeX: 0, homeY: 0, radius: 0, loiterLeft: 0, tx: 0, targetT: 0, pauseT: 0, turns: 0 };
  g.ty = g.baseY; g.y = g.baseY; g.fleeY = g.baseY;
  g.halfW = Math.max.apply(null, members.map(function (m) {
    return Math.abs(m.ox) + m.size / 2; })) + 8;
  /* Mép thật của đàn: con dẫn đầu / con cuối, để đàn vào khung ngay
     khi sinh ngoài mép chứ không bơi không hình cả đoạn dài. */
  g.lead = Math.max.apply(null, members.map(function (m) { return m.ox + m.size / 2; }));
  g.trail = -Math.min.apply(null, members.map(function (m) { return m.ox - m.size / 2; }));
  if (role.kind === 'loiter') {
    g.homeX = role.id === 'loiter-school' && ctx.hotspotX && p.rng() < 0.55
      ? L.clamp(ctx.hotspotX + (p.rng() - 0.5) * 90, 140, 600)   /* quanh ổ cá */
      : pondRand(p, role.home[0], role.home[1]);
    g.homeY = g.baseY;
    g.radius = cls === 'large' ? pondRand(p, 72, 122) : pondRand(p, 88, 150);
    g.loiterLeft = opts.loiterLeft !== undefined ? opts.loiterLeft : pondRand(p, 26, 44);
    if (opts.initial) {
      g.state = 'loiter';
      g.x = L.clamp(g.homeX + (p.rng() - 0.5) * g.radius * 1.2, 70, 650);
      g.dir = p.rng() < 0.5 ? 1 : -1; g.vel = g.dir * g.speed * 0.6;
      pickLoiterTarget(p, g);
    } else {
      g.state = 'enter';
      g.dir = g.homeX < W / 2 ? 1 : -1;                /* vào từ mép gần khu vực */
      g.x = g.dir > 0 ? -g.lead - 12 : W + g.lead + 12;
      g.vel = g.dir * g.speed;
    }
  } else {
    g.state = 'cross';
    g.travelDir = opts.dir || (p.rng() < 0.5 ? 1 : -1);
    g.dir = g.travelDir;
    g.x = opts.initial ? opts.x
      : g.travelDir > 0 ? -g.lead - 12 : W + g.lead + 12;
    g.vel = g.dir * g.speed;
  }
  g.heading = g.dir;
  slot.group = g; slot.wait = 0;
  return g;
}
function makePond(loc, rng, ctx) {
  var p = { loc: loc, rng: rng || Math.random, time: 0,
    slots: POND_ROLES.map(function (role) { return { role: role, group: null, wait: 0 }; }),
    monster: { id: '', mode: 'gone', x: -400, y: pondY(776), dir: 1, vx: 0, vy: 0, rot: 0,
      size: 356, speed: 82, depthY: pondY(776), restT: 0, passes: 0, lastDir: 1,
      wasPresent: false, present: false, biteReady: false, approach: null } };
  var loiterStart = [27, 17, 36];                      /* so le: không rời cùng lúc */
  var crossStart = [ { x:180, dir:1 }, { x:540, dir:-1 }, { x:660, dir:-1 }, { x:360, dir:1 } ];
  p.slots.forEach(function (slot, i) {
    if (slot.role.kind === 'loiter')
      spawnPondGroup(p, slot, ctx, { initial: true,
        loiterLeft: loiterStart[i] + p.rng() * 7 });
    else {
      var cs = crossStart[i - 3];
      spawnPondGroup(p, slot, ctx, { initial: true,
        x: cs.x + (p.rng() - 0.5) * 110, dir: p.rng() < 0.72 ? cs.dir : -cs.dir });
    }
  });
  return p;
}
function stepPondGroup(p, g, dt) {
  g.age += dt; g.fleeCd -= dt;
  var desired = 0, targetY = g.ty;
  if (g.fleeT > 0) {
    g.fleeT -= dt;
    desired = g.fleeDir * g.speed * g.fleeMul; targetY = g.fleeY;
    if (g.state === 'loiter') g.loiterLeft -= dt;
  } else if (g.state === 'cross') {
    desired = g.travelDir * g.speed * (1 + Math.sin(p.time * 0.32 + g.phase) * 0.08);
  } else if (g.state === 'enter') {
    var dh = g.homeX - g.x;
    if (Math.abs(dh) < 30) { g.state = 'loiter'; pickLoiterTarget(p, g); }
    else desired = (dh > 0 ? 1 : -1) * Math.min(g.speed * 1.7, 22 + Math.abs(dh) * 0.7);
    targetY = g.homeY;
  } else if (g.state === 'loiter') {
    g.loiterLeft -= dt;
    if (g.loiterLeft <= 0) {
      g.state = 'leave';                               /* hết hồi: bơi khỏi khung */
      g.exitDir = p.rng() < 0.62 ? g.dir : (g.x < W / 2 ? -1 : 1);
    } else if (g.pauseT > 0) {
      g.pauseT -= dt; desired = g.dir * 5;             /* lững lờ một nhịp */
      if (g.pauseT <= 0) pickLoiterTarget(p, g);
    } else {
      g.targetT += dt;
      var d = g.tx - g.x;
      if (Math.abs(d) < 13 || g.targetT > 14) g.pauseT = pondRand(p, 0.7, 2.2);
      else desired = (d > 0 ? 1 : -1) * Math.min(g.speed, 13 + Math.abs(d) * 0.52);
    }
  } else if (g.state === 'leave') {
    desired = g.exitDir * g.speed * 1.45;
  }
  if (g.state === 'leave' && g.fleeT <= 0) desired = g.exitDir * g.speed * 1.45;
  /* Ngoài khung thì bơi nhanh hơn một chút: hồ không có khoảnh khắc
     thưa khi nhiều nhóm cùng lúc đang vào/ra mép. */
  if ((g.x < -24 || g.x > W + 24) && g.state !== 'loiter' && g.fleeT <= 0) desired *= 1.55;
  /* Gia tốc hữu hạn: quay đầu = chậm dần, gần đứng, rồi mới tăng tốc
     chiều kia; mặt chỉ lật khi đã thật sự bơi chiều mới. */
  var accel = (g.cls === 'large' ? 48 : 74) * (g.fleeT > 0 ? 2.4 : 1);
  g.vel += L.clamp(desired - g.vel, -accel * dt, accel * dt);
  g.x += g.vel * dt;
  var oldDir = g.dir;
  if (g.vel > 5) g.dir = 1; else if (g.vel < -5) g.dir = -1;
  if (g.dir !== oldDir) g.turns++;
  g.heading += L.clamp(g.dir - g.heading, -dt * 1.25, dt * 1.25);
  g.baseY += (targetY - g.baseY) * (1 - Math.exp(-dt * (g.fleeT > 0 ? 2.2 : 0.55)));
  g.y = g.baseY + Math.sin(p.time * 0.8 + g.phase) * 3;
  var outDir = g.state === 'cross' ? g.travelDir : g.state === 'leave' ? g.exitDir : 0;
  return !(outDir > 0 && g.x - g.trail > W + 10) && !(outDir < 0 && g.x + g.trail < -10);
}
function monsterMouthOffset(id, size, dir, rot) {
  var meta = A.monsterMeta[id] || [282, 160, [[0.05, 0.5], [0.05, 0.5], [0.05, 0.5]]];
  var h = size * meta[1] / meta[0], mo = meta[2][1];
  var mx = dir > 0 ? 1 - mo[0] : mo[0];                /* ảnh gốc đầu trái */
  var lx = (mx - 0.5) * size, ly = (mo[1] - 0.5) * h, r = rot || 0;
  return { x: lx * Math.cos(r) - ly * Math.sin(r),
           y: lx * Math.sin(r) + ly * Math.cos(r), h: h };
}
function pondMonsterMouth(m) {
  var o = monsterMouthOffset(m.id, m.size, m.dir, m.rot);
  return { x: m.x + o.x, y: m.y + o.y };
}
function startMonsterPass(p) {
  var m = p.monster;
  m.dir = p.rng() < 0.8 ? -m.lastDir : (p.rng() < 0.5 ? 1 : -1);
  m.lastDir = m.dir; m.mode = 'pass'; m.passes++; m.approach = null; m.biteReady = false;
  m.depthY = pondRand(p, pondY(752), pondY(796)); m.y = m.depthY;
  m.speed = pondRand(p, 80, 98);
  m.x = m.dir > 0 ? -m.size / 2 - 14 : W + m.size / 2 + 14;
  m.vx = m.dir * m.speed; m.vy = 0; m.rot = 0;
}
function startMonsterLeave(p) {
  var m = p.monster;
  if (m.mode !== 'approach' && m.mode !== 'bite') return;
  m.mode = 'leave'; m.approach = null; m.biteReady = false;
  m.lastDir = m.dir;
}
/* Trúng tỉ lệ cắn v13: chính con đang có mặt đi tới mồi. Đường bơi có
   điểm đệm (vòng xuống sâu nếu đang ở phía kia/đang bơi ngược, rồi
   trườn tầng sâu, cuối mới ngoi lên) và steering gia tốc hữu hạn nên
   quay đầu thành cung thật. Cắn chỉ sẵn sàng khi miệng đã chạm mồi. */
function startMonsterApproach(p, bobberX, opts) {
  opts = opts || {};
  var m = p.monster;
  if (!m.id) {
    var mon = L.MONSTERS.filter(function (x) { return x.loc === p.loc; })[0];
    m.id = mon.id; m.size = POND_MONSTER_SIZE[mon.id] || 404;
  }
  var bait = { x: bobberX, y: WATER_Y + 58 };
  /* Táp đầu ngóc lên mồi, thân/đuôi còn chìm: nằm ngang thì quái cao
     như Mạch Long thò cả lưng khỏi nước, gai bị cầu che và bụng nhạt
     trông như lật ngửa. -pi/16 là đúng bậc xoay pixel của art.js. */
  var biteRot = -Math.PI / 16;
  var off = monsterMouthOffset(m.id, m.size, 1, biteRot);
  var end = { x: bait.x - off.x, y: bait.y - off.y };  /* tới từ trái: thân còn trong khung */
  if (m.mode === 'rest' || m.mode === 'gone' || m.x + m.size / 2 < 0 || m.x - m.size / 2 > W) {
    m.x = -m.size / 2 - 24; m.y = pondY(776); m.dir = 1; m.vx = 58; m.vy = 0; m.rot = 0;
  }
  var points = [];
  var needLoop = m.dir > 0 ? m.x > end.x - 60 : m.x > end.x - 180;
  if (needLoop)                                        /* đang ở phải/quá phao: vòng sâu xuống trái */
    points.push({ x: Math.max(66, end.x - 268), y: pondY(794) });
  if (m.x < end.x - 195 || points.length)
    points.push({ x: end.x - 145, y: pondY(754) });
  points.push(end);
  var dist = 0, px = m.x, py = m.y;
  points.forEach(function (q) { dist += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y; });
  m.mode = 'approach'; m.biteReady = false;
  m.approach = { bait: bait, end: end, points: points, idx: 0, t: 0,
    delay: opts.delay !== undefined ? opts.delay : 0.55,
    maxSpeed: L.clamp(dist / 2.2, 140, 272), lunge: null, dist: dist, biteRot: biteRot };
  return m.approach.delay + dist / (m.approach.maxSpeed * 0.78) + 0.4;
}
function stepPondMonster(p, dt, ctx) {
  var m = p.monster;
  var present = L.monsterPresent(p.loc, ctx.env);
  m.present = !!present;
  if (present && m.id !== present.id) {
    m.id = present.id; m.size = POND_MONSTER_SIZE[present.id] || 404;
  }
  if (present && !m.wasPresent && m.mode === 'gone') {
    m.mode = 'rest'; m.restT = pondRand(p, 0.7, 1.8);  /* lượt đầu trong vài giây */
  }
  m.wasPresent = !!present;
  if (!present && m.mode === 'rest') m.mode = 'gone'; /* bơi rảnh dở thì cứ bơi ra */
  if (m.mode === 'rest') {
    if (!ctx.monsterFight) {                            /* đang giằng co: chưa đếm nghỉ */
      m.restT -= dt;
      if (m.restT <= 0 && present) startMonsterPass(p);
    }
    return;
  }
  if (m.mode === 'gone') return;
  if (m.mode === 'pass' || m.mode === 'leave') {
    var sp = m.mode === 'pass' ? m.speed : 158;
    var ty = m.mode === 'pass' ? m.depthY + Math.sin(p.time * 0.55) * 6 : pondY(788);
    m.vx += L.clamp(m.dir * sp - m.vx, -130 * dt, 130 * dt);
    m.vy = (ty - m.y) * 1.4;
    m.x += m.vx * dt; m.y += m.vy * dt;
    m.rot += (L.clamp(m.vy / 460, -0.12, 0.12) * m.dir - m.rot) * (1 - Math.exp(-dt * 4));
    if ((m.dir > 0 && m.x - m.size / 2 > W + 16) || (m.dir < 0 && m.x + m.size / 2 < -16)) {
      m.mode = present ? 'rest' : 'gone';
      m.restT = pondRand(p, 12, 20); m.vx = 0; m.vy = 0; m.rot = 0;
    }
    return;
  }
  if (m.mode === 'bite') {
    m.y = m.approach.end.y + Math.sin(p.time * 7) * 3; /* ngậm mồi, giằng nhẹ */
    m.rot = m.approach.biteRot || 0;
    return;
  }
  if (m.mode !== 'approach' || !m.approach) return;
  var a = m.approach; a.t += dt;
  if (a.delay > 0) {                                   /* nghe tiếng phao, bơi tiếp một nhịp */
    a.delay -= dt; m.x += m.vx * dt; m.y += m.vy * dt;
    return;
  }
  if (a.lunge) {
    a.lunge.t += dt;
    var u = L.clamp(a.lunge.t / 0.3, 0, 1), e = u * u * (3 - 2 * u);
    m.x = a.lunge.x + (a.end.x - a.lunge.x) * e;
    m.y = a.lunge.y + (a.end.y - a.lunge.y) * e;
    m.rot = a.lunge.rot0 + ((a.biteRot || 0) - a.lunge.rot0) * e;
    if (u >= 1) { m.mode = 'bite'; m.biteReady = true; m.vx = 0; m.vy = 0; m.dir = 1; }
    return;
  }
  var target = a.points[a.idx], last = a.idx === a.points.length - 1;
  var dx = target.x - m.x, dy = target.y - m.y, dist = Math.hypot(dx, dy) || 1;
  if (!last && dist < 92) { a.idx++; return; }
  if (last && dist < 20) { a.lunge = { x: m.x, y: m.y, t: 0, rot0: m.rot }; return; }
  var maxSpeed = a.maxSpeed * (a.t > 7.5 ? 1.45 : 1);
  var want = last ? Math.min(maxSpeed, 46 + dist * 0.85) : maxSpeed;
  var dvx = dx / dist * want - m.vx, dvy = dy / dist * want - m.vy;
  var dv = Math.hypot(dvx, dvy), cap = 265 * dt;
  if (dv > cap) { dvx *= cap / dv; dvy *= cap / dv; }
  m.vx += dvx; m.vy += dvy; m.x += m.vx * dt; m.y += m.vy * dt;
  if (m.vx > 10) m.dir = 1; else if (m.vx < -10) m.dir = -1;
  m.rot = L.clamp(m.vy / 430, -0.15, 0.15) * m.dir;
}
function stepPond(p, dt, ctx) {
  ctx = ctx || {};
  dt = L.clamp(+dt || 0, 0, 0.05);                      /* ẩn tab lâu cũng không nhảy */
  if (!dt) return p;
  p.time += dt;
  stepPondMonster(p, dt, ctx);
  var m = p.monster;
  if (m.mode === 'pass' || m.mode === 'approach' || m.mode === 'bite') {
    var headX = m.x + m.dir * m.size * 0.42, hot = m.mode !== 'pass';
    p.slots.forEach(function (slot) {
      var g = slot.group;
      if (!g || g.fleeT > 0 || g.fleeCd > 0 || g.x < -40 || g.x > W + 40) return;
      if (Math.abs(g.x - headX) < (hot ? 265 : 195) && Math.abs(g.y - m.y) < (hot ? 180 : 135)) {
        g.fleeT = hot ? pondRand(p, 1.1, 1.8) : pondRand(p, 0.7, 1.1);
        g.fleeCd = hot ? 4.5 : 7;
        g.fleeDir = g.x < m.x ? -1 : 1;
        g.fleeMul = (hot ? 2.35 : 1.6) * (g.cls === 'large' ? 0.72 : 1);
        g.fleeY = L.clamp(g.baseY + (g.baseY < m.y ? -36 : 44), pondY(600), pondY(862));
      }
    });
  }
  /* V15: cá nền tản cục bộ khỏi bóng/phao (và cá đang kéo), hồ vẫn
     đủ 7 nhóm. Chỉ nhóm thật sự chồng vùng mới lặn/bơi tránh. */
  if (ctx.avoid && ctx.avoid.length) p.slots.forEach(function (slot) {
    var g = slot.group;
    if (!g || g.fleeT > 0) return;
    var hit = null;
    ctx.avoid.forEach(function (z) {
      if (hit) return;
      g.members.forEach(function (mb) {
        if (hit) return;
        var b = fishDrawBox(g.sp, mb.size, g.dir, 0.85);
        var a = { x:g.x + g.heading * mb.ox, y:g.y + mb.dy, w:b.w, h:b.h };
        if (boxesOverlap(a, z, 30)) hit = z;
      });
    });
    if (hit) {
      g.fleeT = pondRand(p, 1.2, 1.8);
      g.fleeDir = g.x < hit.x ? -1 : 1;
      g.fleeMul = 2.7 * (g.cls === 'large' ? 0.8 : 1);
      g.fleeY = L.clamp(Math.max(g.baseY + 64, hit.y + hit.h / 2 + 52), pondY(600), pondY(862));
    }
  });
  p.slots.forEach(function (slot) {
    if (!slot.group) {
      slot.wait -= dt;
      if (slot.wait <= 0) spawnPondGroup(p, slot, ctx, {});
      return;
    }
    if (!stepPondGroup(p, slot.group, dt)) {
      slot.group = null;
      slot.wait = slot.role.kind === 'loiter' ? pondRand(p, 0, 1) : pondRand(p, 0.2, 1.8);
    }
  });
  return p;
}
function pondFishViews(p) {
  var out = [];
  p.slots.forEach(function (slot) {
    var g = slot.group; if (!g) return;
    g.members.forEach(function (mb) {
      out.push({ sp: g.sp, x: g.x + g.heading * mb.ox,
        y: g.y + mb.dy + Math.sin(p.time * 1.1 + mb.phase) * 2,
        dir: g.dir, size: mb.size, phase: mb.phase, baseY: g.baseY,
        groupId: g.id, kind: g.kind, state: g.state });
    });
  });
  return out.sort(function (a, b) { return b.y - a.y; });   /* sâu vẽ trước */
}
function pondMonsterView(p) {
  var m = p && p.monster;
  if (!m || (m.mode !== 'pass' && m.mode !== 'approach' &&
             m.mode !== 'bite' && m.mode !== 'leave')) return null;
  if (m.x + m.size / 2 < -20 || m.x - m.size / 2 > W + 20) return null;
  return { id: m.id, x: m.x, y: m.y, dir: m.dir, size: m.size, rot: m.rot,
    mode: m.mode, deep: m.mode === 'pass' || m.mode === 'leave',
    dark: L.clamp((m.y - pondY(600)) / Math.max(1, pondY(795) - pondY(600)), 0, 1) * 0.34 + 0.04 };
}
function ensureAmbient() {
  if (ambientLoc === S.loc && pond && pond.loc === S.loc) return;
  ambientLoc = S.loc;
  pond = makePond(S.loc, Math.random,
    { env: env(), hotspotX: currentHotspot ? castX(currentHotspot.x) : null, avoid: activeFishZones() });
  ambient = pondFishViews(pond);
}
function updatePond(dt) {
  ensureAmbient();
  stepPond(pond, dt, { env: env(), phase: fishing.phase,
    monsterFight: !!(fishing.fight && fishing.fight.monsterId &&
      (fishing.phase === 'fight' || fishing.phase === 'outro')),
    hotspotX: currentHotspot ? castX(currentHotspot.x) : null });
  ambient = pondFishViews(pond);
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
/* V13 dải quăng thật: 0 sát cầu -> 1 xa nhất. Ba vùng logic chia đúng
   ba phần của chính dải này; y chuẩn hóa là làn mặt nước người chơi
   điều khiển được bằng một thanh lực (ổ cá xét x + làn này). */
var CAST_X0 = 430, CAST_X1 = 670, CAST_Y = 0.525;
function castX(u) { return CAST_X0 + (CAST_X1 - CAST_X0) * L.clamp(u, 0, 1); }
function powerQuality(pw) {
  var z = L.zoneForPower(pw), center = z === 'near' ? 1/6 : z === 'mid' ? 0.5 : 5/6;
  var d = Math.abs(pw - center);
  return d <= 0.055 ? 1 : d <= 0.115 ? 0.45 : 0;
}
function zoneShort(id) { return id === 'near' ? 'GẦN' : id === 'far' ? 'XA' : 'GIỮA'; }
/* V15 — MỘT NGUỒN HIỂN THỊ CHO CÁ THƯỜNG.
   Cá đã chốt lúc phao rơi quyết luôn loài/biến thể/cỡ vẽ; bóng đen là
   silhouette chính sprite đó với cùng hộp vẽ (maxH 0,72) như cá lúc
   kéo. Không còn công thức cỡ bóng riêng, cỡ fight riêng hay clamp
   làm miệng lệch mồi. Cá lớn/vùng Xa bơi tới từ phía còn chỗ để miệng
   vẫn chạm đúng mồi và thân còn thấy rõ trong khung. */
function fishDisplaySize(fish) {
  var scale = L.clamp(((fish && fish.size) || 0) / 55, 0.32, 2.6);
  return L.clamp(82 + scale * 58, 92, 226);
}
function fishDrawBox(sp, size, dir, maxHRatio) {
  var m = (sp && A.fishMeta[sp.id]) || [160, 110, [[0.04,0.5],[0.04,0.5],[0.04,0.5]]];
  var w = size, h = size * m[1] / m[0], maxH = size * (maxHRatio || 0.72);
  if (h > maxH) { h = maxH; w = h * m[0] / m[1]; }
  w = Math.max(4, Math.round(w / 2) * 2); h = Math.max(4, Math.round(h / 2) * 2);
  var mo = m[2][1], mx = (dir || 1) > 0 ? 1 - mo[0] : mo[0];
  return { w:w, h:h, mouthX:(mx - 0.5) * w, mouthY:(mo[1] - 0.5) * h };
}
function boxesOverlap(a, b, pad) {
  pad = pad || 0;
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + pad &&
         Math.abs(a.y - b.y) < (a.h + b.h) / 2 + pad;
}
function castFishPlan(cast, bobberX) {
  if (!cast || cast.result.type !== 'fish') return null;
  var fish = cast.result.fish, sp = L.SPECIES_BY_ID[fish.sp];
  var size = fishDisplaySize(fish), bait = { x:bobberX, y:WATER_Y + 58 };
  var boxR = fishDrawBox(sp, size, -1), endRX = bait.x - boxR.mouthX;
  var dir = endRX + boxR.w / 2 <= 718 ? -1 : 1;   /* phải trước; chật thì từ trái */
  var box = fishDrawBox(sp, size, dir);
  return { fish:fish, sp:sp, variant:fish.variant || '', size:size, dir:dir,
    box:box, bait:bait, end:{ x:bait.x - box.mouthX, y:bait.y - box.mouthY } };
}
function activeFishZones() {
  var f = fishing, zones = [];
  if ((f.phase === 'waiting' || f.phase === 'bite') && f.cast && f.bobber &&
      f.cast.result.type === 'fish') {
    var plan = castFishPlan(f.cast, f.bobber.x), sh = castShadowView();
    if (sh && sh.kind === 'fish') zones.push(sh);
    zones.push({ x:plan.end.x, y:plan.end.y, w:plan.box.w, h:plan.box.h, dir:plan.dir });
    zones.push({ x:f.bobber.x, y:WATER_Y + 34, w:54, h:88 });
  } else if ((f.phase === 'fight' || f.phase === 'outro') && f.fight &&
             !f.fight.monsterId && FA.fish) {
    var sp = L.SPECIES_BY_ID[f.fight.fish.sp], size = fishDisplaySize(f.fight.fish);
    var b = fishDrawBox(sp, size, FA.fish.dir);
    zones.push({ x:FA.fish.x, y:FA.fish.y, w:b.w, h:b.h, dir:FA.fish.dir });
  }
  return zones;
}
function ambientClearOf(list, zones) {
  if (!zones || !zones.length) return list;
  return list.filter(function (a) {
    var b = fishDrawBox(a.sp, a.size, a.dir, 0.85);
    var box = { x:a.x, y:a.y, w:b.w, h:b.h };
    return !zones.some(function (z) { return boxesOverlap(box, z, 10); });
  });
}
function castShadowView() {
  var f = fishing, cast = f.cast;
  if (!cast || (f.phase !== 'waiting' && f.phase !== 'bite') || !f.bobber) return null;
  var u = f.phase === 'bite' ? 1 : L.clamp(f.timer / Math.max(0.1, f.biteAt), 0, 1);
  if (u < 0.12) return null;
  var e = u * u * (3 - 2 * u), sh = cast.shadow;
  /* V14: thủy quái không còn là bóng riêng hiện từ hư không — chính
     con đang bơi trong hồ (v.pondMonster) quay lại cắn phao. */
  if (sh.kind === 'monster') return null;
  if (sh.kind === 'fish') {
    var plan = castFishPlan(cast, f.bobber.x);
    var startX = L.clamp(plan.end.x - plan.dir * 165, 64, 692);
    var x = startX + (plan.end.x - startX) * e + Math.sin(T * 2) * 5 * (1 - e);
    var y = WATER_Y + 118 + (plan.end.y - (WATER_Y + 118)) * e +
      Math.sin(T * 1.8) * 7 * (1 - e);
    return { kind:'fish', sp:plan.sp, variant:plan.variant, size:plan.size,
      dir:plan.dir, x:x, y:y, w:plan.box.w, h:plan.box.h,
      mouthX:x + plan.box.mouthX, mouthY:y + plan.box.mouthY,
      bait:plan.bait, end:plan.end,
      alpha: (sh.rarity >= 2 ? 0.75 : 0.5) + e * 0.25 };
  }
  var item = sh.kind === 'treasure' ? 'items/treasure'
    : 'items/' + ({ 'Chiếc Ủng Cũ':'trash-ung', 'Lon Nước Rỗng':'trash-lon',
      'Cành Cây Khô':'trash-canh', 'Chai Nhựa':'trash-chai',
      'Bánh Xe Đạp Cũ':'trash-banhxe', 'Mũ Rơm Rách':'trash-mu' }[cast.result.name] || 'trash-ung');
  return { kind:sh.kind, item:item, size:sh.kind === 'treasure' ? 86 : 72, dir:-1,
    x:f.bobber.x + 34 - 18 * e, y:WATER_Y + 112 - 34 * e, alpha:0.5 + e * 0.25 };
}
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
           want:null, wantT:0, turn:null };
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
  if (f.monsterId) {
    /* Đầu luôn hướng bờ để dây tới miệng sạch; giai đoạn đọc bằng độ sâu
       và khoảng cách, không xoay sprite khổng lồ loạn xạ. */
    var depthM = { run:150, dive:238, thrash:118, feign:92, final:132 }[f.stage] || 150;
    var mx = 574 - 62 * u + surge * 0.35 +
      (f.struggling ? Math.sin(t * 2.4) * (f.stage === 'thrash' || f.stage === 'final' ? 14 : 7) : 0);
    var my = WATER_Y + depthOff(depthM) + Math.sin(t * (f.struggling ? 3.2 : 1.3)) *
      (f.stage === 'thrash' ? 18 : f.stage === 'feign' ? 4 : 9);
    var mSize = POND_MONSTER_SIZE[f.monsterId] || 438;
    return { x:L.clamp(mx, 500, Math.min(606, W - mSize * 0.36)), y:L.clamp(my, WATER_Y + depthOff(76), WATER_Y + depthOff(252)),
             dir:-1, rot:f.struggling ? Math.sin(t * 2.8) * 0.055 : 0, nearU:u };
  }
  var far = L.clamp(Math.max(566, originX || 606), 566, 628), near = 444;
  var strug = !!f.struggling, inten = f.struggleIntensity || 0;
  var patX = 0, patY = 0;
  if (strug && f.pattern === 'surger') patX = 34 * inten;
  else if (strug && f.pattern === 'erratic') {
    patX = Math.sin(t * 5.7 + (f.phase || 0) * 3) * 20 * inten;
    patY = Math.cos(t * 4.1 + (f.phase || 0)) * 24 * inten;
  } else if (strug && f.pattern === 'stubborn') { patX = 10; patY = 22; }
  else if (strug) patY = Math.sin(t * 2.2) * 6;
  if (f.stage === 'final-burst') { patX += 28; patY += Math.sin(t * 7) * 18; }
  var x = far + (near - far) * Math.pow(u, 0.92) + surge + patX +
          Math.sin(t * (strug ? 9.5 : 4.2) + (f.phase || 0)) * (strug ? 8 * amp : 4);
  var depth = depthOff(122 + (34 - 122) * u);
  var y = WATER_Y + depth + patY + Math.sin(t * (strug ? 8.2 : 3.4) + 1.3) * (strug ? 14 * amp : 8);
  if (u > 0.76) y -= (u - 0.76) / 0.24 * (10 + Math.abs(Math.sin(t * 7.4)) * 16 * amp);
  var dir = (state === 'yanked' || state === 'danger' || state === 'hook') ? 1
    : state === 'balance' ? (held ? -1 : 1) : -1;
  var rot = strug ? Math.sin(t * 10.5 + (f.phase || 0)) * 0.20 * amp
    : dir < 0 ? 0.15 + Math.sin(t * 5) * 0.07 : -0.06 + Math.sin(t * 4) * 0.06;
  /* V15: cá kéo giữ cỡ bóng nên đích phải biết bề ngang thật; cá lớn
     không lao mất đầu ra mép phải. */
  var fw = fishDrawBox(L.SPECIES_BY_ID[f.fish.sp], fishDisplaySize(f.fish), dir).w;
  return { x: L.clamp(x, 416, Math.min(664, 716 - fw / 2)),
           y: L.clamp(y, WATER_Y + 12, WATER_Y + depthOff(210)),
           dir: dir, rot: rot, nearU: u };
}
function outroFishTarget(o, t, amp) {
  var u = L.clamp(o.t / o.dur, 0, 1), e = 1 - Math.pow(1 - u, o.kind === 'caught' ? 1.6 : 2.2), from = o.from;
  if (o.kind === 'caught')
    return { x: from.x + (398 - from.x) * e,
             y: from.y + (HUD_H + SCENE_H * 0.383 - from.y) * e - Math.sin(u * Math.PI) * 146,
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
  var size = f.monsterId ? (POND_MONSTER_SIZE[f.monsterId] || 438) : fishDisplaySize(f.fish);
  var target = o && f.monsterId
    ? (function () { var u2 = L.clamp(o.t / o.dur, 0, 1);
        return o.kind === 'caught'
          ? { x:o.from.x + (520 - o.from.x) * u2, y:o.from.y + (WATER_Y + 82 - o.from.y) * u2,
              dir:-1, rot:0, nearU:1, u:u2, alpha:1 }
          : { x:o.from.x + 90 * u2, y:o.from.y + 110 * u2 * u2, dir:1, rot:-0.05,
              nearU:0, u:u2, alpha:1 - u2 * 0.45 }; })()
    : o ? outroFishTarget(o, t, a.amp)
    : fightFishTarget(f, a.state, held, t, ctx.originX, a.surge, a.amp);
  if (!a.fish || dt <= 0) a.fish = { x: target.x, y: target.y, dir: target.dir, rot: target.rot, turnScale:1 };
  else {
    var fk = 1 - Math.exp(-dt * (o ? 30 : 5.2));    /* outro bám cung bay, fight thì có quán tính */
    var fdx = (target.x - a.fish.x) * fk, fdy = (target.y - a.fish.y) * fk;
    if (!o) {
      /* V14 QA: con quái khổng lồ có tốc độ tối đa thật. Không kẹp thì
         lò xo fight kéo nó từ chỗ ngậm mồi sang vị trí giằng co hơn
         60px trong vài khung hình (nhìn như nhảy hình); kẹp 165px/s
         để nó lao ra/lặn xuống thành chuyển động liên tục, cỡ giữ
         nguyên cỡ đang bơi trong hồ ở trên. */
      var fd = Math.hypot(fdx, fdy), fcap = (f.monsterId ? 165 : 195) * dt;
      if (fd > fcap) { fdx *= fcap / fd; fdy *= fcap / fd; }
    }
    a.fish.x += fdx; a.fish.y += fdy;
    if (!o && f.monsterId) {
      /* Trước lúc quay đầu, quái vẫn hướng ra xa: không cho đích giằng
         co kéo mất đầu/miệng ra mép phải (đuôi có thể còn khuất). */
      if (a.fish.dir > 0) a.fish.x = Math.min(a.fish.x, W - 4 - size / 2);
      else a.fish.x = Math.max(a.fish.x, 4 + size / 2);
    }
    a.fish.rot += (target.rot - a.fish.rot) * (1 - Math.exp(-dt * 10));
    if (a.turn) {
      /* Quay đầu thật: thân hẹp dần khi hướng về người xem rồi mở ra
         phía kia, không lật sprite trong một khung hình. */
      a.turn.t += dt;
      var tu = L.clamp(a.turn.t / a.turn.dur, 0, 1);
      if (tu >= 0.5) a.fish.dir = a.turn.to;
      a.fish.turnScale = Math.max(0.18, Math.abs(Math.cos(Math.PI * tu)));
      if (tu >= 1) { a.turn = null; a.fish.turnScale = 1; a.dirT = 0; }
    } else if (target.dir !== a.fish.dir && (o || a.dirT > 0.38)) {
      a.turn = { from:a.fish.dir, to:target.dir, t:0, dur:o ? 0.26 : f.monsterId ? 0.55 : 0.38 };
      a.fish.turnScale = 1;
    } else a.fish.turnScale = 1;
  }
  a.fish.size = size; a.fish.nearU = target.nearU; a.fish.alpha = target.alpha === undefined ? 1 : target.alpha;
  a.fish.outroU = target.u || 0;
  /* miệng cá theo hướng + góc xoay — đầu dây phải chạm đúng đây */
  var mbox = f.monsterId ? null
    : fishDrawBox(ctx.sp || L.SPECIES_BY_ID[f.fish.sp], size, a.fish.dir);
  var moff = f.monsterId ? monsterMouthOffset(f.monsterId, size, a.fish.dir) : null;
  var mx = (mbox ? mbox.mouthX : moff.x) * (a.fish.turnScale || 1);
  var my = mbox ? mbox.mouthY : moff.y;
  var cr = Math.cos(a.fish.rot), sr = Math.sin(a.fish.rot);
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
      nearU: a.fish.nearU, alpha: a.fish.alpha, outroU: a.fish.outroU,
      turnScale: a.fish.turnScale || 1 } : null,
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
var charMove = null;   /* v11: chuyển tiếp ngồi<->đứng thuần hình ảnh, không khóa input/gameplay */
function startSitDown(holdPose, delay) {
  charMove = { kind:'sitDown', t0:T + (delay || 0), dur:0.50, holdPose:holdPose || null };
}
function postFightAnim() {
  if (!postFight) return null;
  if (fishing.phase !== 'idle') { postFight = null; return null; }
  if (postFight.modal && !modal) {   /* popup cuối đóng: giữ thắng 0,13s rồi ngồi xuống */
    var hp = postFight.pose; postFight = null; startSitDown(hp, 0.13); return null;
  }
  if (!postFight.modal && T >= postFight.until - 0.32) {   /* đứt/thoát: ngồi trong phần cuối post */
    postFight = null; startSitDown(null, 0); return null;
  }
  if (T >= postFight.until) { postFight = null; return null; }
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

/* V7 mèo ngoài giằng co: chờ thường ngồi yên, 1,1s cuối trước cắn
   (cùng lúc phao nhấp thật) mới rình; cắn thì giật mình
   0,35s rồi rình. Thuần + expose __game.sceneCatState cho test/đo. */
function sceneCatState(phase, timer, biteAt, nibble) {
  if (phase === 'bite') return timer < 0.35 ? 'startled' : 'watch';
  if (phase === 'waiting' && fishing.cast && fishing.cast.shadow.kind === 'monster' &&
      timer > biteAt * 0.45) return 'startled';
  if (phase === 'waiting' && biteAt && timer > biteAt - 1.1 && timer < biteAt) return 'watch';
  return null;
}
function sceneView() {
  syncCosmetics();
  var e = env(), loc = L.LOCATIONS[S.loc], ph = fishing.phase;
  var inFight = (ph === 'fight' || ph === 'outro') && fishing.fight;
  if (inFight && !FA.fish) stepFightAnimator(FA, fightCtx(), 0.001);
  var post = inFight ? null : postFightAnim();   /* đứng sau popup / sau đứt-thoát */
  if (charMove && (inFight || post || T - charMove.t0 >= charMove.dur ||
      (ph !== 'idle' && ph !== 'waiting' && ph !== 'power'))) charMove = null;
  var move = charMove ? { kind:charMove.kind, age:T - charMove.t0, holdPose:charMove.holdPose } : null;
  var snap = inFight ? fightAnimSnapshot(FA, fishing.fight) : post;
  /* pose v3 chỉ là tên dự phòng truyền kèm; v5 art.js không vẽ ngồi khi có
     v.anim (fight/outro/sau giằng co) hay khi phase 'bite' */
  var fallback = { hook:'hook', pullLight:'reel', pullHard:'reel', yanked:'reel',
                   balance:'reel', danger:'reel', win:'happy' };
  var pose = snap ? (fallback[snap.pose] || 'reel')
    : ph === 'bite' ? 'hook'
    : ph === 'power' || ph === 'casting' ? 'cast'
    : ph === 'idle' && !move && T < charHappyUntil ? 'happy' : 'idle';
  var bend = ph === 'fight' ? L.clamp(fishing.fight.tension / 100, 0, 1.08)
    : ph === 'outro' ? (fishing.outro.kind === 'caught'
        ? 0.72 - L.clamp(fishing.outro.t / fishing.outro.dur, 0, 1) * 0.5
        : fishing.outro.kind === 'snapped' ? 0.04 : 0.10)
    : post ? (post.pose === 'win' ? 0.22 : 0.05)
    : ph === 'power' ? fishing.power * 0.55 : ph === 'bite' ? 0.6 : 0.12;
  var v = { x:0, y:HUD_H, w:W, h:SCENE_H, loc:loc, env:e, t:T, corner:S.corner,
    rodColor: L.rodOf(S).color, pose: pose, phase: ph, anim: snap,
    catState: snap ? snap.cat
      : sceneCatState(ph, fishing.timer, fishing.biteAt, fishing.nibble),
    npc: (function () { var vi = visitorNow();
      return vi.loc === S.loc ? { id:npcArtId(vi), info:vi } : null; })(),
    hotspot: currentHotspot ? { x:castX(currentHotspot.x),
      y:WATER_Y + 10 + (currentHotspot.y - CAST_Y) * 36,
      hit:!!(fishing.cast && fishing.cast.hotspotHit), castsLeft:currentHotspot.castsLeft } : null,
    castShadow: castShadowView(), pondMonster: pondMonsterView(pond),
    castU: ph === 'casting' ? Math.min(1, fishing.timer) : 0, phaseT: Math.max(0, fishing.timer || 0),
    bend: bend, charMove: move, ambient: ambient, catHappy: T < catHappyUntil, bobber: null,
    fightFish: null };
  if (inFight) {
    var f = fishing.fight;
    v.fightFish = { sp: L.SPECIES_BY_ID[f.fish.sp], monsterId: f.monsterId || '', variant: f.fish.variant,
      x: snap.fishPos.x, y: snap.fishPos.y, dir: snap.fishPos.dir, rot: snap.fishPos.rot,
      size: snap.fishPos.size, mouthX: snap.fishPos.mouthX, mouthY: snap.fishPos.mouthY,
      nearU: snap.fishPos.nearU, alpha: snap.fishPos.alpha, state: snap.state,
      struggling: ph === 'fight' && !!f.struggling, tension: f.tension,
      slack: snap.slack, amp: snap.amp, outro: ph === 'outro' ? fishing.outro.kind : null,
      outroU: snap.fishPos.outroU, turnScale: snap.fishPos.turnScale || 1, waterY: WATER_Y };
    v.bobber = { x: snap.bobber.x, y: snap.bobber.y, ripple: snap.bobber.ripple,
                 bite: ph === 'fight' };
  } else if (fishing.bobber) {
    var dip = ph === 'bite'
        ? (fishing.cast && fishing.cast.result.type === 'monster' ? 32 : 18)
      : fishing.nibble > 0 ? Math.sin(T * 6) * 3 + 5 : Math.sin(T * 2.6 + fishing.bobber.x * 0.04) * 4;
    v.bobber = { x: fishing.bobber.x,
      y: ph === 'casting' ? fishing.bobber.y : WATER_Y + 4 + dip,
      ripple: ph !== 'casting', bite: ph === 'bite' };
  }
  /* Lưới an toàn hình ảnh: cá nền đã tản trong stepPond, con nào còn
     chồng bóng/phao/cá đang kéo thì không vẽ đè gây nhầm loài. */
  var clearZones = [];
  if (v.castShadow && v.castShadow.kind === 'fish') {
    clearZones.push(v.castShadow);
    if (fishing.bobber) clearZones.push({ x:fishing.bobber.x, y:WATER_Y + 34, w:54, h:88 });
  } else if (v.fightFish && !v.fightFish.monsterId) {
    var fb = fishDrawBox(v.fightFish.sp, v.fightFish.size, v.fightFish.dir);
    clearZones.push({ x:v.fightFish.x, y:v.fightFish.y, w:fb.w, h:fb.h });
  }
  if (v.fightFish && v.fightFish.monsterId)
    clearZones.push({ x:v.fightFish.x, y:v.fightFish.y, w:v.fightFish.size, h:v.fightFish.size * 0.56 });
  else if (v.pondMonster && !v.pondMonster.deep)
    clearZones.push({ x:v.pondMonster.x, y:v.pondMonster.y, w:v.pondMonster.size, h:v.pondMonster.size * 0.56 });
  if (clearZones.length) v.ambient = ambientClearOf(ambient, clearZones);
  return v;
}
/* Lớp mùa nhẹ trên cảnh câu: một cụm cánh/lá/tuyết phía phải + sương
   trên mặt nước mùa lạnh, đom đóm chỉ khi đêm. Dời từng nấc 4px, không
   che cần thủ/mèo bên trái, không thêm cử động cho nhân vật. */
function drawSeasonLayer(e, tt, locIdx) {
  if (L.LOCATIONS[locIdx === undefined ? S.loc : locIdx].kind === 'cave') return;   /* hang không mùa/sương/đom đóm */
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
  var w = 104, x0 = W - 16 - buffs.length * (w + 8) + 8, y = HUD_H + SCENE_H - 62;
  buffs.forEach(function (b, i) {
    var x = x0 + i * (w + 8);
    c.fillStyle = 'rgba(10,38,50,.92)'; A.rr(c, x, y, w, 52, 14); c.fill();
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
  L.ensureHotspot(S, S.loc, Date.now(), Math.random);
  currentHotspot = L.hotspotInfo(S, S.loc, Date.now());
  var e = env(), loc = L.LOCATIONS[S.loc];
  var v = sceneView();
  A.drawScene(c, v);
  drawSeasonLayer(e, undefined, S.loc);
  /* cá giằng co + dây + phao vẽ trong art.js theo v.fightFish (một hệ nối dây) */
  if (v.npc && v._npcPos) {
    var vi2 = v.npc.info;
    var npcHeadY = v._npcPos.headY === undefined ? v._npcPos.y : v._npcPos.headY;
    buttons.push({ x:Math.max(0, v._npcPos.cx - 62), y:npcHeadY - 6, w:124, h:(v._npcPos.floor - npcHeadY) * 0.62,   /* đầu/thân trên: không tranh chạm với Mochi */
      label:'Nói chuyện với ' + vi2.name, o:{}, cb:function () {
        if (fishing.phase !== 'idle') { toast('Thu cần đã rồi mình nói chuyện nhé'); return; }
        SND.play('visitor'); modal = { type:'visitor', at:T };
      } });
    if (vi2.actionable) rewardBadge(v._npcPos.cx + 48, npcHeadY - 2, 1);
    else if (!vi2.done) {
      c.fillStyle = 'rgba(18,52,66,.94)'; A.rr(c, v._npcPos.cx - 30, npcHeadY - 42, 60, 34, 12); c.fill();
      txt('...', v._npcPos.cx, npcHeadY - 26, UI.body, '#fff3d9', 'center', 900);
    }
  }
  if (currentHotspot && (fishing.phase === 'idle' || fishing.phase === 'power')) {
    c.fillStyle = 'rgba(18,52,66,.94)'; A.rr(c, 20, HUD_H + SCENE_H - 66, 292, 52, 14); c.fill();
    A.drawImg(c, 'v13/icons/o-ca', 50, HUD_H + SCENE_H - 40, 48, 48);
    textIn('Ổ cá · ' + zoneShort(currentHotspot.zone) + ' · còn ' + currentHotspot.castsLeft,
      82, HUD_H + SCENE_H - 40, UI.caption, '#fff3d9', 'left', 224, 900);
  }
  /* chạm mèo */
  if (v._catPos) buttons.push({ x:v._catPos.x - 84, y:v._catPos.y - 80, w:160, h:170, label:'Vuốt mèo', o:{},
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
    /* v12: hộp quà nép mép trái cầu, không đè lên Mochi nữa; nút quà
       đẩy sau nút mèo nên vùng chồng nhau quà luôn thắng. V13 QA:
       có khách đứng đầu cầu thì quà dời hẳn ra cuối cầu cạnh xô cá,
       không che chân khách/Mochi/cần thủ. */
    var gx = v.npc ? 398 : 44, gy = v._catPos.y + 38;
    A.pxEllipse(c, gx, gy + 30, 44, 10, 'rgba(10,30,40,.35)');
    A.drawImg(c, 'v8/icons/mochi-gift', gx, gy, 72, 72, { shadow:true });
    c.fillStyle = '#c94f43'; A.rr(c, gx - 34, gy - 72, 68, 30, 10); c.fill();
    txt('Quà', gx, gy - 56, 19, '#ffffff', 'center', 900);
    buttons.push({ x:v.npc ? gx - 38 : 0, y:gy - 84, w:76, h:140, label:'Nhận quà của Mochi', o:{},
      cb: function () {
        var r = L.claimCatGift(S, Date.now(), Math.random);
        if (!r.ok) { SND.play('denied'); toast(r.why); return; }
        SND.play('catGift'); hearts(gx, gy - 40); catHappyUntil = T + 2.2;
        modal = { type:'catGift', gift:r, at:T };
        if (r.levelUps) levelUpToast();
        save(true);
      } });
  }
  /* v11 — một thanh duy nhất, ba cột CỐ ĐỊNH ở mọi phase/sự kiện:
     nơi câu 20..288 · máy ảnh 288..376 · thời tiết 376..700.
     Cỡ cột đo bằng chính PF v10: tên nơi dài nhất "Suối Trong ›" 193px
     ở label 28/900 (chữ bắt đầu 80, trần 196), dòng trời dài nhất
     "Chiều · Nhiều mây" 251px và "Đêm · Trăng Tròn!" 250px ở body
     24/700 (chữ bắt đầu 432, trần 256, mép thanh 700) — một dòng,
     không rớt/cắt/chồng, không thu chữ. Thanh sự kiện toàn chiều rộng
     cũ bỏ hẳn cùng thanh mục tiêu: có Mưa Cá/Trăng Tròn thì cột thời
     tiết đổi nền + icon sự kiện + tên sự kiện (như chú thích ảnh),
     chạm cột vẫn mở Lịch bờ nước xem đủ thời tiết và phần trăm cộng.
     Máy ảnh luôn đứng đúng chỗ; ngoài idle chỉ mờ đi và không có nút
     (chế độ ảnh vẫn chỉ mở khi cảnh yên) nên bố cục không nhảy. */
  var barY = HUD_H + 12;
  var cave = loc.kind === 'cave';
  var clock = e.night ? 'Đêm' : e.dusk ? 'Chiều' : 'Ngày';
  /* v16: trong hang trời ngoài núi chỉ còn hai trạng thái thật — mưa là
     nước dâng (Mưa Cá giữ tên), còn lại tối và lặng; Trăng Tròn không
     cộng gì trong hang nên không tô sự kiện/ghi tên trăng ở đây. */
  var caveEvent = cave && e.event === 'muaca';
  var wName = cave ? (e.weather === 'mua' ? 'Nước dâng' : 'Tối và lặng')
    : e.weather === 'mua' ? 'Mưa rào' : e.weather === 'may' ? 'Nhiều mây'
    : e.night ? 'Quang' : 'Nắng';
  var showEvent = cave ? caveEvent : !!e.event;
  var wText = clock + ' · ' + (showEvent ? L.EVENT_INFO[e.event].name : wName);
  if (cave) {
    /* Tên đầy đủ 311px ở label không vừa cột 196: thanh hang cao hai
       hàng có chủ ý (tên + máy ảnh / nước trong hang), không thu/cắt
       chữ, không tên ngắn. Trần hang tối nên thanh cao không che cầu. */
    c.fillStyle = 'rgba(18,52,66,.94)'; A.rr(c, UI.margin, barY, contentW(), 104, UI.radius); c.fill();
    if (showEvent) {
      c.save(); A.rr(c, UI.margin, barY, contentW(), 104, UI.radius); c.clip();
      c.fillStyle = 'rgba(29,79,105,.94)'; R(UI.margin, barY + 56, contentW(), 48);
      c.restore();
    }
    c.fillStyle = 'rgba(255,255,255,.16)'; R(36, barY + 56, contentW() - 32, 2);
    A.item(c, 'pond-sign', 48, barY + 28, 54, 54);
    textIn(loc.name + ' ›', 80, barY + 28, UI.label, '#fff3d9', 'left', 500, 900);
    buttons.push({ x:UI.margin, y:barY, w:576, h:56, label:'Đổi địa điểm', o:{},
      cb:function () { if (!fishingFree()) return; ui.mapLoc = S.loc; modal = { type:'locations' }; SND.play('mapOpen'); } });
    if (e.weather === 'mua') A.icon(c, showEvent ? 'fish-rain' : 'rain', 48, barY + 80, 48);
    else A.drawImg(c, 'v16/icons/hang', 48, barY + 80, 48, 48);
    textIn(wText, 80, barY + 80, UI.body, showEvent ? '#ffe79a' : '#fff3d9', 'left', 560, 700);
    buttons.push({ x:UI.margin, y:barY + 56, w:contentW(), h:48, label:'Thời tiết', o:{}, cb:function () {
      if (!fishingFree()) return;
      SND.play('paper'); modal = { type:'calendar' };
    } });
    c.save();
    if (fishing.phase !== 'idle') c.globalAlpha = 0.5;
    drawCameraIcon(648, barY + 26);
    c.restore();
    if (fishing.phase === 'idle')
      buttons.push({ x:596, y:barY, w:104, h:56, label:'Chế độ ảnh cảnh câu', o:{},
        cb:function () { openPhoto('scene'); } });
  } else {
  c.fillStyle = 'rgba(18,52,66,.94)'; A.rr(c, UI.margin, barY, contentW(), 72, UI.radius); c.fill();
  if (e.event) {
    c.save(); A.rr(c, UI.margin, barY, contentW(), 72, UI.radius); c.clip();
    c.fillStyle = e.event === 'muaca' ? 'rgba(29,79,105,.94)' : 'rgba(67,58,105,.94)';
    R(376, barY, W - UI.margin - 376, 72);
    c.restore();
  }
  c.fillStyle = 'rgba(255,255,255,.16)';
  R(288, barY + 12, 2, 48); R(376, barY + 12, 2, 48);
  A.item(c, 'pond-sign', 48, barY + 36, 54, 54);
  textIn(loc.name + ' ›', 80, barY + 36, UI.label, '#fff3d9', 'left', 196, 900);
  buttons.push({ x:UI.margin, y:barY, w:268, h:72, label:'Đổi địa điểm', o:{},
    cb:function () { if (!fishingFree()) return; ui.mapLoc = S.loc; modal = { type:'locations' }; SND.play('mapOpen'); } });
  var wIcon = e.event ? (e.event === 'muaca' ? 'fish-rain' : 'full-moon')
    : e.weather === 'mua' ? 'rain' : e.weather === 'may' ? 'cloud'
    : e.dusk ? 'sunset' : e.night ? 'moon' : 'sun';
  A.circ(c, 404, barY + 36, 27, '#102d3a'); A.icon(c, wIcon, 404, barY + 36, 48);
  textIn(wText, 432, barY + 36, UI.body, e.event ? '#ffe79a' : '#fff3d9', 'left', 256, 700);
  buttons.push({ x:376, y:barY, w:324, h:72, label:'Thời tiết', o:{}, cb:function () {
    if (!fishingFree()) return;
    SND.play('paper'); modal = { type:'calendar' };
  } });
  c.save();
  if (fishing.phase !== 'idle') c.globalAlpha = 0.5;
  drawCameraIcon(332, barY + 34);
  c.restore();
  if (fishing.phase === 'idle')
    buttons.push({ x:288, y:barY, w:88, h:72, label:'Chế độ ảnh cảnh câu', o:{},
      cb:function () { openPhoto('scene'); } });
  }
  if (fishing.phase === 'bite') {
    var bx = fishing.bobber.x, by = WATER_Y - 86;   /* v7: chấm than đứng yên */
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
  drawBuffChips();
  drawFishControls(e);
}

function chip(x, y, w, label, sub, iconPath) {
  var iconW = iconPath ? 48 : 0;
  if (iconPath) A.drawImg(c, iconPath, x + 27, y + 42, 54, 54);
  var tx = x + iconW + 8, tw = w - iconW - 16;
  textIn(label, tx, y + 28, UI.caption, INK, 'left', tw, 900);
  textIn(sub, tx, y + 28 + (textH(UI.caption) * 2) / 2 + 2, UI.caption, MUTED, 'left', tw, 700);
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
     Nhịp này — kéo tới vạch vàng rồi nhả HẲN về vạch trắng đầu vùng
     xanh mới kéo tiếp — cùng logic cũ còn 11,5s / 27,2s và bắt được
     600/600. Hằng số logic vẫn nên nới thêm (báo cáo v8).
     Ngày 16 ủy quyền: điểm nhả cá thường kẹp trần 68. safeHi nới theo
     cần (72→90,2) nên safeHi-4 đẩy điểm nhả sát vạch đứt 100, đệm còn
     9,8 điểm — làm đúng chữ thì cần càng xịn càng dễ đứt Huyền Thoại
     (Tre 86,6% → Mạch 39,9%, sim 800 lượt/tổ hợp). Trần 68 khôi phục
     83–89% mọi cần, Hiếm/Sử Thi 100%. Vạch vàng vẽ đúng điểm nhả này.
     Ngày 17: thủy quái nhả sớm hơn, safeHi-12 thay safeHi-4. Điểm nhả
     cũ quá sát vùng đỏ: quái giãy lực căng vọt ~60 điểm/s, phản xạ
     0,35s đã ăn sâu vào đỏ mỗi vòng giữ/nhả nên đồ ghi "kham được"
     vẫn đứt dây 95,5–100% (sim 200 lượt/tổ hợp). safeHi-12 cứu nhóm
     biên lên 100%, đồ hơi đuối/yếu vẫn đứt, trận không dài hơn. */
  var releaseAt = f.monsterId ? f.safeHi - 12 : Math.min(f.safeHi - 4, 68);
  if (!fishing.advice) fishing.advice = f.tension >= releaseAt ? 'ease' : 'pull';
  if (f.tension >= releaseAt) fishing.advice = 'ease';
  else if (f.tension <= f.safeLo + 6) fishing.advice = 'pull';
  var ease = fishing.advice === 'ease' && state !== 'danger';
  var adviceTxt = state === 'danger' ? 'SẮP ĐỨT — nhả ngay!'
    : ease ? 'NHẢ tới vạch trắng'
    : state === 'loose' ? 'Dây lỏng — giữ kéo'
    : f.struggling ? 'coi chừng vạch vàng' : 'giữ tới vạch vàng';
  var status = f.monsterId
    ? f.stageName + ' · ' + adviceTxt
    : (f.stage === 'final-burst' ? 'Giãy cuối! · ' : f.struggling ? f.stageName + ' · ' : '') + adviceTxt;
  var ink = { loose:'#2d5f7d', good:'#0a6e61', struggle:'#b45a08',
              high:'#a86a06', danger:'#b92c1e' }[state];
  var stateIcon = { loose:'items/upgrade-line', good:'icons/splash',
                    struggle:'icons/warning', high:'icons/warning',
                    danger:'icons/warning' }[state];
  /* nút luôn chứa 'KÉO' để người chơi tự động trong test cũ tìm thấy */
  var btnLabel = state === 'danger' ? 'NHẢ KÉO NGAY!'
    : ease ? 'NHẢ KÉO — CHỜ KIM VỀ VẠCH'
    : pointer.held ? 'ĐANG KÉO...' : 'GIỮ ĐỂ KÉO CÁ';
  var gx = 96, gw = 490, gy = y + (f.monsterId ? 56 : 62), gh = f.monsterId ? 30 : 36, markerR = 30;
  var scaleX = gx + markerR, scaleW = gw - markerR * 2;
  var mx = scaleX + scaleW * ten / 100;
  var tx = 96, tw = 490, ty = y + (f.monsterId ? 122 : 114), fishR = 39;
  var fishX = tx + fishR + (tw - fishR * 2) * prog / 100;
  var shakeX = 0, shakeY = 0;   /* v7: thanh sắp đứt báo bằng màu/chữ, không rung */
  /* tọa độ GỐC (rung sắp đứt dịch cả bảng+rãnh+kim cùng nhau nên kim vẫn
     trong rãnh); test chứng minh markerX±markerR nằm trong x..x+w */
  lastGaugeLayout = { x: gx, y: gy, w: gw, h: gh, scaleX: scaleX, scaleW: scaleW,
    markerX: mx, markerR: markerR, tension: f.tension, progress: f.progress,
    state: state, status: status, safeLo: f.safeLo, safeHi: f.safeHi, snapAt: 92,
    trackX: tx, trackY: ty, trackW: tw, fishX: fishX, fishR: fishR,
    shakeX: shakeX, shakeY: shakeY, buttonLabel: btnLabel, advice: fishing.advice, easeTo: f.safeLo + 6,
    releaseAt: releaseAt,
    panel: { x:UI.margin, y:y + 8, w:contentW(), h:140 },
    button: { x:UI.margin, y:y + 156, w:contentW(), h:64 } };

  c.save(); c.translate(snap2(shakeX), snap2(shakeY));
  /* v9: một thẻ giấy phẳng; nguy hiểm chỉ đổi viền, không nhấp nháy. */
  card(UI.margin, y + 8, contentW(), 140);
  if (state === 'danger' || state === 'struggle')
    A.pxFrame(c, UI.margin + 1, y + 9, contentW() - 2, 138, 17, state === 'danger' ? '#c94f43' : '#c99032', 4);

  /* hàng trạng thái: một dòng duy nhất, icon pixel + thẻ tiến độ bờ */
  A.drawImg(c, stateIcon, 56, y + 27, 40, 40);
  textIn(status, 88, y + 30, UI.body, ink, 'left', 452, 900);
  textIn('Bờ ' + Math.round(prog) + '%', 680, y + 30, UI.body, TEAL_D, 'right', 132, 900);

  /* rãnh lực căng lõm: vùng màu phẳng dither pixel, phần đã căng sáng lên tới kim */
  txt('LỎNG', 57, gy + gh / 2 + 1, 17, '#2d5f7d', 'center', 700);
  txt('ĐỨT', 642, gy + gh / 2 + 1, 17, '#b92c1e', 'center', 700);
  c.save(); A.rr(c, gx, gy, gw, gh, 16); c.clip();
  c.fillStyle = '#3a2c1e'; R(gx, gy, gw, gh);        /* hai đầu rãnh gỗ tối */
  [[0, f.safeLo, '#35719b'], [f.safeLo, f.safeHi, '#17976a'],
   [f.safeHi, 92, '#e0951c'], [92, 100, '#d13a28']].forEach(function (z) {
    if (z[1] <= z[0]) return;    /* safeHi có thể >= 92: bỏ vùng vàng, đỏ vẽ đè đúng 92-100 */
    var zw = scaleW * (z[1] - z[0]) / 100 + 1, zx = scaleX + scaleW * z[0] / 100;
    c.fillStyle = z[2]; R(zx, gy, zw, gh);
  });
  if (ten > 0) {
    c.fillStyle = '#fff3cf'; R(scaleX, gy + gh / 2 - 2, mx - scaleX, 4);
  }
  [f.safeLo, f.safeHi, 92].forEach(function (b) {               /* nẹp đồng ở biên vùng thật */
    var bx2 = scaleX + scaleW * L.clamp(b, 0, 100) / 100;
    c.fillStyle = 'rgba(42,28,14,.85)'; R(bx2 - 2.6, gy, 5.2, gh);
    c.fillStyle = '#e8c47a'; R(bx2 - 1.2, gy, 2.4, gh);
  });
  c.restore();
  A.pxFrame(c, gx + 1, gy + 1, gw - 2, gh - 2, 15, '#4a3520', 3.5);
  /* kim: vạch kim loại xuyên rãnh + phao pixel to rõ, luôn trọn trong rãnh */
  if (state === 'danger' || state === 'struggle') {
    A.pxEllipse(c, mx, gy + gh / 2, 48, 40, state === 'danger' ? 'rgba(255,70,45,.26)' : 'rgba(242,165,65,.24)');
  }
  c.save(); c.shadowColor = 'rgba(30,18,8,.5)'; c.shadowBlur = 0; c.shadowOffsetY = 3;
  c.fillStyle = '#3d2c18'; A.rr(c, mx - 4.5, gy - 8, 9, gh + 16, 4.5); c.fill(); c.restore();
  c.fillStyle = '#e8c47a'; A.rr(c, mx - 2.6, gy - 8, 5.2, gh + 16, 2.6); c.fill();
  A.drawImg(c, 'v13/floats/' + L.equippedCosmetics(S).bobber, mx, gy + gh / 2, markerR * 2, markerR * 2, { shadow: true });
  /* vạch vàng: điểm bắt đầu nhả của lời khuyên (releaseAt, trần 68 cá
     thường) — sáng rõ lúc đang giữ kéo tới nó, mờ khi đang nhả về */
  var relX = scaleX + scaleW * L.clamp(releaseAt, 0, 100) / 100;
  var tick = f.monsterId ? 7 : 14;
  c.fillStyle = '#3a2c1e'; R(A.snap(relX) - 5, gy - tick + 4, 10, gh + tick);
  c.fillStyle = ease ? 'rgba(242,181,46,.55)' : '#f2b52e';
  R(A.snap(relX) - 3, gy - tick + 6, 6, gh + tick - 4);
  R(A.snap(relX) - 10, gy - tick - 2, 20, 8);
  c.fillStyle = '#3a2c1e'; R(A.snap(relX) - 2, gy - tick, 4, 4);
  /* vạch trắng: đích nhả dây của nhịp v8, nổi rõ đúng lúc cần nhả */
  var easeX = scaleX + scaleW * L.clamp(f.safeLo + 6, 0, 100) / 100;
  c.fillStyle = '#3a2c1e'; R(A.snap(easeX) - 5, gy - tick, 10, gh + tick + 4);
  c.fillStyle = ease ? '#ffffff' : 'rgba(255,255,255,.65)';
  R(A.snap(easeX) - 3, gy - tick + 2, 6, gh + tick);
  R(A.snap(easeX) - 10, gy - tick - 6, 20, 8);
  c.fillStyle = '#3a2c1e'; R(A.snap(easeX) - 2, gy - tick - 4, 4, 4);

  if (f.monsterId) {
    txt('DÂY', 57, y + 104, 17, '#6b4a18', 'center', 900);
    c.fillStyle = '#3a2c1e'; A.rr(c, 96, y + 96, 490, 16, 7); c.fill();
    c.fillStyle = f.lineHealth < 28 ? '#d13a28' : f.lineHealth < 55 ? '#e0951c' : '#17976a';
    R(100, y + 100, Math.max(0, 482 * L.clamp(f.lineHealth, 0, 100) / 100), 8);
    textIn(Math.round(f.lineHealth) + '%', 642, y + 104, UI.caption,
      f.lineHealth < 28 ? '#b92c1e' : MUTED, 'center', 96, 900);
  }
  /* đường nước cá về bờ: sóng + cá thật của lượt này bơi tới giỏ */
  A.icon(c, 'splash', 57, ty + 10, 40);
  c.save(); A.rr(c, tx, ty, tw, 20, 10); c.clip();
  c.fillStyle = '#176276'; R(tx, ty, tw, 20);
  c.fillStyle = '#123d4a'; R(tx, ty + 13, tw, 7);
  if (prog > 0) {
    c.fillStyle = '#35a7b8'; R(tx, ty, fishX - tx, 20);
    c.fillStyle = '#1d8191'; R(tx, ty + 13, fishX - tx, 7);
  }
  c.fillStyle = 'rgba(255,255,255,.35)';
  for (var wx = 12; wx < tw; wx += 64) R(tx + wx, ty + 8, 18, 2);
  c.restore();
  A.pxFrame(c, tx + 1, ty + 1, tw - 2, 18, 9, '#4a3520', 3);
  if (f.monsterId) A.drawMonster(c, f.monsterId, fishX, ty + 10, 92, 1, T, { maxH:42, phase:1.2 });
  else A.drawFish(c, L.SPECIES_BY_ID[f.fish.sp], f.fish.variant, fishX, ty + 10, fishR * 2, 1, T,
    { maxH: 40, phase: 1.2 });
  A.drawImg(c, 'prop-basket', 648, ty + 10, 46, 46, { shadow: true });
  c.restore();                                                  /* hết rung: nút đứng yên để bấm */

  var hold = btn(UI.margin, y + 156, contentW(), 64, btnLabel, null,
    { color: state === 'danger' ? '#c73325'
           : ease ? '#d97a16'
           : pointer.held ? '#e08a12' : CORAL,
      size: 33,
      icon: state === 'danger' || ease ? 'icons/warning' : 'icons/nav-fish',
      iconSize: 64, holdZone: true });
  hold.o.holdZone = true;
}
function drawFishControls(e) {
  var y = HUD_H + SCENE_H, ctrlH = NAV_Y - y;
  c.fillStyle = '#143a47'; R(0, y, W, NAV_Y - y);
  c.fillStyle = 'rgba(201,144,50,.8)'; R(0, y, W, 2);
  var rod = L.rodOf(S), bait = L.baitOf(S);
  if (fishing.phase === 'outro' && fishing.outro) {
    var okind = fishing.outro.kind;
    A.icon(c, okind === 'caught' ? 'splash' : 'warning', 64, y + ctrlH / 2, 76, { shadow: true });
    txt(okind === 'caught' ? 'Kéo lên nào...!' : okind === 'snapped' ? 'Đứt dây rồi!' : 'Cá thoát mất...',
      W / 2 + 30, y + ctrlH / 2, 38, okind === 'caught' ? '#7ff0d8' : '#ffb59d', 'center', 900);
    return;   /* khóa input trong outro ngắn, không nút giữ/đổi mồi */
  }
  if (fishing.phase === 'fight' && fishing.fight) { drawFightGauge(fishing.fight, NAV_Y - 224); return; }
  if (fishing.phase !== 'power') {
    var gearH = Math.min(112, 84 + EXTRA_H * 0.10); card(UI.margin, y + 12, contentW(), gearH);
    /* v12: chia lại đúng thẻ 20..700 — cần 254, mồi 214, giỏ 208.
       Đo PF v10: Cần Ánh Trăng 175<184, Cơm Nguội 132<144, Không lưới
       129<138 nên mọi tên một dòng, không cắt/thu nhỏ chữ (cột mồi cũ
       120px làm Cơm Nguội rớt 2 dòng đè Còn 16 trên máy thật). */
    /* v16 đo PF: cần 222/222, Cơm Nguội 132/132, Không lưới 129/130 — cột 286/196/194 */
    c.fillStyle = 'rgba(122,90,54,.20)'; R(306, y + 24, 2, gearH - 28); R(504, y + 24, 2, gearH - 28);
    chip(UI.margin, y + 12 + (gearH - 84) / 2, 286, rod.name.replace('Sợi Thủy Tinh', 'Thủy Tinh'),
      'Lực x' + L.gear(S).power.toFixed(2).replace('.', ','), A.rodArt(rod.id));
    buttons.push({ x:UI.margin, y:y + 12, w:286, h:gearH, label:'Đổi cần', o:{}, cb:function () {
      if (fishing.phase !== 'idle') { toast('Thu cần đã rồi đổi nhé'); return; }
      ui.shopTab = 'can'; goScreen('shop'); SND.play('page');
    } });
    chip(308, y + 12 + (gearH - 84) / 2, 196, bait.id === 'gia' ? 'Mồi Giả' : bait.name.replace(/^Mồi /, ''),
      bait.pack ? 'Còn ' + fmtBox(S.baits[bait.id] || 0) : 'Miễn phí', A.baitArt(bait.id));
    buttons.push({ x:308, y:y + 12, w:196, h:gearH, label:'Đổi mồi', o:{}, cb:cycleBait });
    chip(506, y + 12 + (gearH - 84) / 2, 194, 'Giỏ ' + S.basket.length + '/' + L.basketCap(S.upgrades.basket),
      S.nets[S.loc] ? 'Lưới ' + S.nets[S.loc].fish.length + ' cá' : 'Không lưới',
      S.nets[S.loc] ? 'icons/net' : 'icons/nav-basket');
    buttons.push({ x:506, y:y + 12, w:194, h:gearH, label:'Lưới', o:{}, cb:netQuickAction });
  }

  if (fishing.phase === 'power') {
    var pz = L.zoneForPower(fishing.power);
    /* v13 QA cuối: ba hàng chữ cũ (hướng dẫn + tên vùng + chú thích)
       chỉ cách nhau 30/24px trong khi hộp mực body cao 38, line 43 —
       dấu của dòng trên gần chạm nhãn dưới. Gộp tên vùng + chú thích
       thành MỘT dòng ngắn (đo PF: 175/158/136 < ô vùng 213), hai dòng
       chữ cách tâm 44px, kim chỉ thò 5px trên thanh nên không chạm
       chữ ở bất kỳ vị trí nào; nút dưới nhích xuống, vẫn cao 74. */
    txt('Thả tay chọn vùng · vạch vàng là quăng đẹp', W / 2, y + Math.max(22, ctrlH - 202), UI.body, '#ffe79a', 'center', 900);
    var px = 40, pw = W - 80, py = y + Math.max(96, ctrlH - 128);
    [['near','#35719b','#8fd0f2','GẦN · nhanh'],['mid','#17976a','#7fe8c0','GIỮA · vừa'],
     ['far','#6d5a9e','#c9b8f2','XA · hiếm']].forEach(function (z, zi) {
      var zx = px + pw * zi / 3, zw = pw / 3;
      txt(z[3], zx + zw / 2, py - 30, UI.body, pz === z[0] ? '#ffffff' : z[2], 'center', 900);
      c.fillStyle = z[1]; A.rr(c, zx + 3, py, zw - 6, 32, 10); c.fill();
      if (pz === z[0]) A.pxFrame(c, zx + 3, py, zw - 6, 32, 10, '#ffffff', 4);
      c.fillStyle = '#f2c94c';
      R(px + pw * ((zi + 0.5) / 3 - 0.055), py + 22, pw * 0.11, 8);
    });
    if (currentHotspot)
      A.drawImg(c, 'v13/icons/o-ca', px + pw * currentHotspot.x, py + 16, 30, 30);
    var mx2 = px + pw * fishing.power;
    c.fillStyle = '#ffffff'; A.rr(c, mx2 - 6, py - 5, 12, 42, 6); c.fill();
    A.pxFrame(c, mx2 - 6, py - 5, 12, 42, 6, '#173a4a', 3);
  }
  if (tallExtra() && fishing.phase !== 'power') {
    var goal = nextGoal(), gy = y + 12 + gearH + 12;
    c.fillStyle = 'rgba(255,243,217,.12)'; A.rr(c, UI.margin, gy, contentW(), 56, 14); c.fill();
    drawIconPath(goal.icon, 52, gy + 28, 42, { shadow:true });
    textIn(goal.short || goal.text, 84, gy + 28, UI.caption, '#fff3d9', 'left', 596, 800);
    if (goal.screen === 'quests')
      buttons.push({ x:UI.margin, y:gy, w:contentW(), h:56,
        label:'Mục tiêu: ' + (goal.short || goal.text), o:{},
        cb:function () { openGoalDestination(goal); } });
  }
  var labels = {
    idle: ['GIỮ RỒI THẢ ĐỂ QUĂNG', TEAL, 'icons/nav-fish'],
    power: ['THẢ TAY ĐỂ QUĂNG!', '#e08a12', 'icons/star-exp'],
    casting: ['Đang quăng...', '#33566e', 'icons/splash'],
    waiting: ['Chờ cá cắn... chạm để thu cần', '#33566e', 'icons/clock'],
    bite: ['CÁ CẮN RỒI — GIẬT CẦN!', '#e83a3a', 'icons/bite-exclaim']
  };
  var cur = labels[fishing.phase] || labels.idle;
  if (fishing.phase === 'waiting' && fishing.cast)
    cur = [(fishing.cast.hotspotHit ? 'Ổ cá! ' : '') + L.WATER_ZONES[fishing.cast.zone].name +
      ' · chờ cá cắn...', '#33566e', fishing.cast.hotspotHit ? 'v13/icons/o-ca' : 'icons/clock'];
  if (fishing.phase === 'idle' && L.streakInfo(S).clean >= 2)
    cur = ['GIỮ RỒI THẢ · chuỗi ' + L.streakInfo(S).clean, TEAL, 'icons/nav-fish'];
  if (fishing.phase === 'idle' && L.basketFull(S))
    cur = ['GIỎ ĐẦY — CHẠM ĐỂ DỌN GIỎ', '#c94a4a', 'icons/nav-basket'];
  var bigH = fishing.phase === 'power' ? 74 : Math.min(112, 96 + EXTRA_H * 0.06);
  /* Đệm 24px tới nav (trước 16): hitNear với 14px, chạm hụt 10px trên
     mép nav phải về nav chứ không bị nút quăng cướp thành quăng yếu
     (đo ca sáng ngày 3). Giữa hai nút, nút gần hơn thắng. */
  var big = btn(UI.margin, NAV_Y - 24 - bigH,
    contentW(), bigH, cur[0], fishButtonTap,
    { color:cur[1], size:UI.label, icon:cur[2], iconSize:64, fishButton:true });
  big.o.fishButton = true;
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
  else if (fishing.phase === 'waiting') {
    if (fishing.cast) L.resolveCastOutcome(S, fishing.cast, 'retrieved', { now:Date.now() });
    resetFishing(); startSitDown(null, 0); toast('Đã thu cần'); save(true);
  }
}
function resetFishing() {
  /* Thu cần giữa lúc quái đang tới / cắn hụt: nó lặn xuống bơi khỏi
     khung tự nhiên, không biến mất tại chỗ. */
  if (pond) startMonsterLeave(pond);
  fishing = { phase:'idle', power:0, powerDir:1, quality:0, bobber:null, timer:0,
              biteAt:0, fight:null, castFrom:null, castTo:null, nibble:0, result:null,
              fightOriginX:0, outro:null, cast:null, baitId:null, zone:'mid', advice:null };
  FA = makeFightAnim(); postFight = null; charMove = null; setMonsterMusic(false);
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
        toast('Đang tải nhân vật... ' + (st.ready || 0) + '/' + (st.total || 39));
      }
      return false;
    }
  }
  var wasStanding = !!postFight || (charMove && T - charMove.t0 < 0);
  postFight = null;
  charMove = wasStanding ? null : { kind:'standUp', t0:T, dur:0.36, holdPose:null };
  fishing.phase = 'power'; fishing.power = 0; fishing.powerDir = 1;
  /* Ngày 14: màn tĩnh vẽ 30fps, khung bỏ qua không cập nhật đồng hồ khung,
     nên dt khung đầu lấy lực gồm cả thời gian TRƯỚC khi bấm (marker nhảy
     cóc tới 0,0575). Đặt lại đồng hồ ngay lúc bấm để thanh lực chỉ tính
     từ lúc ngón chạm. */
  last = performance.now();
  return true;
}
function releaseCast() {
  var pw = fishing.power;
  fishing.quality = powerQuality(pw);
  fishing.zone = L.zoneForPower(pw);
  fishing.castPower = pw;
  fishing.phase = 'casting'; fishing.timer = 0;
  fishing.castFrom = { x: 536, y: HUD_H + 232 };
  charMove = null;
  fishing.castTo = { x: castX(pw), y: WATER_Y + 4 };
  fishing.bobber = { x: fishing.castFrom.x, y: fishing.castFrom.y };
  fishing.baitId = S.bait;                 /* chụp TRƯỚC useBait */
  S.stats.casts++; L.bump(S, 'cast'); L.useBait(S);
  SND.play('cast'); save();
}
function hookFish() {
  var cast = fishing.cast;
  if (!cast) return;
  var biteShadow = castShadowView();   /* chụp trước khi đổi phase */
  var hook = L.noteHook(S, cast, fishing.timer);
  var res = cast.result; fishing.result = res;
  if (hook.perfect) {
    SND.play('perfectHook');
    floater(fishing.bobber.x, WATER_Y - 64, 'MÓC CHUẨN!', '#ffe79a');
    burst(fishing.bobber.x, WATER_Y - 20, 'spark', 14);
  }
  if (res.type !== 'fish' && res.type !== 'monster') { finishCatch(res); return; }
  fishing.fight = L.createFight(S, res.fish, Math.random,
    { zone:cast.zone, perfectHook:hook.perfect });
  fishing.phase = 'fight'; fishing.advice = null; hookUntil = T + 0.5;
  fishing.fightOriginX = fishing.bobber.x; fishing.outro = null;
  fishing._stage = fishing.fight.stage;
  FA = makeFightAnim();
  if (res.type === 'monster' && pond && pond.monster.mode === 'bite') {
    /* V14: giằng co bắt đầu ĐÚNG chỗ con quái đang ngậm mồi, cùng hướng;
       nó lao ra xa rồi mới quay đầu về bờ, không nhảy/lật hình tức thì.
       Con trong hồ nghỉ ngoài khung suốt trận (một con duy nhất). */
    FA.fish = { x: pond.monster.x, y: pond.monster.y, dir: pond.monster.dir, rot: pond.monster.rot, turnScale:1 };
    FA.dirT = -1.1;
    pond.monster.mode = 'rest'; pond.monster.biteReady = false;
    pond.monster.approach = null; pond.monster.restT = 18 + Math.random() * 10;
  } else if (res.type === 'fish' && biteShadow && biteShadow.kind === 'fish') {
    /* V15: cá thật lộ ra đúng chỗ/hướng/cỡ bóng đen lúc cắn; tốc độ
       đầu trận bị kẹp và quay đầu phải qua chuyển tiếp ở animator. */
    FA.fish = { x:biteShadow.x, y:biteShadow.y, dir:biteShadow.dir, rot:0, turnScale:1 };
    FA.dirT = -0.30;
  }
  stepFightAnimator(FA, fightCtx(), 0.001);
  burst(fishing.bobber.x, WATER_Y, 'drop', res.type === 'monster' ? 38 : 22);
  if (res.type === 'monster') {
    setMonsterMusic(true); SND.play('monsterAppear'); buzz([50, 60, 80]);
    floater(W / 2 + 90, WATER_Y - 132, res.name + '!', '#ffe79a');
  } else SND.play('splash');
  save(true);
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
  if (fishing.cast) L.resolveCastOutcome(S, fishing.cast, 'caught', { now:Date.now() });
  resetFishing(); modal = a.modal; modal.at = T; catchSound(res, modal);
  postFight = { pose:'win', state:'win', cat:'happy', modal:true, t0:T, until:T + 86400,
                from:{ offsetX:0, offsetY:0, rot:0, squash:1 } };   /* đóng popup mới ngồi xuống */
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
  var out = fishing.cast
    ? L.resolveCastOutcome(S, fishing.cast, kind, { now:Date.now(), fight:fishing.fight })
    : { levelUps:0, milestone:null, monster:null };
  o.outcome = out;
  if (fishing.result && fishing.result.type === 'monster') {
    o.pending = { modal:{ type:'monsterResult', monster:out.monster, kind:kind,
      milestone:out.milestone, at:T }, ups:out.levelUps };
    if (kind === 'caught') { burst(FA.fish.x, WATER_Y, 'drop', 36); SND.play('monsterCatch'); }
    else if (kind === 'snapped') { S.stats.snapped++; L.noteMiss(S, 'snapped');
      SND.play('monsterSnap'); buzz(90); }
    else { S.stats.escaped++; L.noteMiss(S, 'escaped'); SND.play('monsterEscape'); }
  } else if (kind === 'caught') {
    o.pending = applyCatch(fishing.result);
    o.pending.ups += out.levelUps;
    if (o.pending.modal) { o.pending.modal.milestone = out.milestone;
      o.pending.modal.streak = out.streak; o.pending.modal.perfect =
        !!(fishing.cast && fishing.cast.hook && fishing.cast.hook.perfect); }
    burst(FA.fish.x, WATER_Y, 'drop', 30); SND.play('splash');
    if (out.milestone) SND.play('streak');
  } else if (kind === 'snapped') {
    S.stats.snapped++; L.noteMiss(S, 'snapped'); SND.play('snap'); burst(FA.fish.x, WATER_Y, 'drop', 20);
    buzz(70);
  } else { S.stats.escaped++; L.noteMiss(S, 'escaped'); SND.play('escape'); }
  setMonsterMusic(false);
  save(true);
  stepFightAnimator(FA, fightCtx(), 0.001);
}
function finishOutro() {
  var o = fishing.outro, res = fishing.result;
  var carry = { offsetX: FA.offsetX, offsetY: FA.offsetY, rot: FA.rot, squash: FA.squash };
  resetFishing();                              /* xóa postFight cũ, đặt mới ở dưới */
  if (!o) return;
  if (o.pending && o.pending.modal && o.pending.modal.type === 'monsterResult') {
    modal = o.pending.modal; modal.at = T;
    postFight = { pose:o.kind === 'caught' ? 'win' : o.kind, state:o.kind === 'caught' ? 'win' : o.kind,
      cat:o.kind === 'caught' ? 'happy' : 'watch', modal:true, t0:T, until:T + 86400, from:carry };
    if (o.kind === 'caught') { charHappyUntil = T + 2.5; catHappyUntil = T + 1.8; }
    if (o.pending.ups) levelUpToast();
  } else if (o.kind === 'caught' && o.pending) {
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
    /* Ngày 14 ca tối: phản xạ phần vượt biên thay vì kẹp cứng — kẹp vứt
       tới dt*1,15 mỗi lần chạm đỉnh/đáy, lượt về lệch tâm tới 0,014. */
    if (f.power > 1) { f.power = 2 - f.power; f.powerDir = -1; }
    if (f.power < 0) { f.power = -f.power; f.powerDir = 1; }
    var inGold = powerQuality(f.power) === 1;
    if (inGold && !f._inGold) SND.play('tick');
    f._inGold = inGold;
  } else if (f.phase === 'casting') {
    f.timer += dt / 0.72;
    var u = Math.min(1, f.timer);
    f.bobber.x = f.castFrom.x + (f.castTo.x - f.castFrom.x) * u;
    f.bobber.y = f.castFrom.y + (f.castTo.y - f.castFrom.y) * u - Math.sin(u * Math.PI) * 190;
    if (u >= 1) {
      f.phase = 'waiting'; f.timer = 0; startSitDown(null, 0);
      f.cast = L.prepareCast(S, { loc:S.loc, env:env(), zone:f.zone, quality:f.quality,
        x:f.castPower, y:CAST_Y, baitId:f.baitId, rng:Math.random, now:Date.now() });
      f.biteAt = f.cast.biteDelay; f._monsterHeard = false;
      /* V14: tỉ lệ cắn vẫn nguyên v13 (prepareCast ở trên). Trúng quái
         thì chính con đang có mặt bơi tới mồi và nhịp chờ là quãng bơi
         thật của nó; không trúng thì không đụng gì tới nó cả. */
      if (f.cast.result.type === 'monster') {
        ensureAmbient();
        f.biteAt = Math.max(2.4, startMonsterApproach(pond, f.bobber.x));
      }
      currentHotspot = L.hotspotInfo(S, S.loc, Date.now());
      save(true);
      burst(f.bobber.x, f.castTo.y, 'drop', 14); SND.play('splash');
      if (f.cast.hotspotHit) { SND.play('hotspot');
        floater(f.bobber.x, f.castTo.y - 56, 'TRÚNG Ổ CÁ!', '#ffe79a'); }
      else if (f.quality === 1) { SND.play('perfect'); burst(f.bobber.x, f.castTo.y - 20, 'spark', 12);
        floater(f.bobber.x, f.castTo.y - 56, 'QUĂNG ĐẸP!', '#ffe79a'); }
    }
  } else if (f.phase === 'waiting') {
    f.timer += dt;
    var wasNibble = f.nibble;
    /* Nhấp phao + plip chỉ trong 1,1s cuối trước cắn thật: tín hiệu sớm
       giống nhấp thật là bẫy thu cần mất lượt/mồi (ngày 15). */
    f.nibble = f.timer > f.biteAt - 1.1 && f.timer < f.biteAt ? 1 : 0;
    if (f.nibble && !wasNibble) { SND.play('plip');
      if (f.bobber) burst(f.bobber.x, WATER_Y, 'drop', 5); }
    if (f.cast && f.cast.shadow.kind === 'monster' && !f._monsterHeard &&
        f.timer > f.biteAt * 0.45) { f._monsterHeard = true; SND.play('monsterAppear'); buzz(35); }
    /* Quái: chỉ cắn khi miệng đã chạm mồi (biteReady), không cắn theo
       đồng hồ; 14 giây là lưới an toàn không bao giờ chạm trong test. */
    var monsterWait = f.cast && f.cast.result.type === 'monster';
    if (monsterWait ? (pond && pond.monster.biteReady) || f.timer > 14
                    : f.timer >= f.biteAt) {
      if (f.cast) { L.commitCastBite(S, f.cast, Date.now()); save(true); }
      f.phase = 'bite'; f.timer = 0; SND.play('bite');
      burst(f.bobber.x, HUD_H + 824 * 0.52, 'drop', monsterWait ? 34 : 18);
      buzz(monsterWait ? 90 : 60); }
  } else if (f.phase === 'bite') {
    f.timer += dt;
    if (f.timer > 1.6) {
      var wasMonster = f.cast && f.cast.result.type === 'monster';
      if (f.cast) L.resolveCastOutcome(S, f.cast, 'missed', { now:Date.now() });
      resetFishing(); startSitDown(null, 0); S.stats.escaped++; L.noteMiss(S, 'escaped');
      toast(wasMonster ? 'Bóng khổng lồ chìm mất rồi...' : 'Cá cắn rồi chạy mất... giật nhanh hơn nhé');
      SND.play(wasMonster ? 'monsterEscape' : 'escape'); save(true);
    }
  } else if (f.phase === 'fight' && f.fight) {
    var wasStruggling = !!f.fight.struggling, prevProg = f.fight.progress;
    L.stepFight(f.fight, dt, pointer.held);
    reelTimer -= dt;
    if (pointer.held && reelTimer <= 0) { SND.play('reel'); reelTimer = 0.16; }
    if (f.fight.stage !== f._stage) {
      f._stage = f.fight.stage;
      if (f.fight.monsterId) { SND.play('monsterStage', { stage:f.fight.stageIndex });
        floater(W / 2 + 90, WATER_Y - 54, f.fight.stageName, '#ffe79a');
        if (f.fight.stage === 'final') buzz(55); }
      else if (f.fight.stage === 'final-burst') floater(FA.fish ? FA.fish.x : 540, WATER_Y - 54, 'GIÃY CUỐI!', '#ffe79a');
    }
    if (f.fight.struggling && !wasStruggling)
      SND.play(f.fight.monsterId ? 'monsterThrash' : 'splash');
    f._warnT = (f._warnT || 0) - dt;
    if ((f.fight.tension >= 92 || (f.fight.monsterId && f.fight.tension > f.fight.safeHi && f.fight.lineHealth < 45)) && f._warnT <= 0) { SND.play('warning'); f._warnT = 0.55;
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
  c.globalAlpha = 0.25; c.fillStyle = '#fff';
  for (var i = 0; i < 2; i++) {
    var rx = x + w * (0.28 + i * 0.38);
    for (var st = 0; st < 8; st++) R(A.snap(rx + st * 4), A.snap(y + st * h / 8), 18, Math.ceil(h / 8));
  }
  c.globalAlpha = 1;
  for (i = 0; i < 4; i++)
    A.bubble(c, x + 16 + A.hash(i * 13) * (w - 32), y + h - ((T * 18 + A.hash(i * 7) * h) % h), 3 + A.hash(i) * 4);
  c.restore();
  A.pxFrame(c, x + 1, y + 1, w - 2, h - 2, 18, 'rgba(74,52,28,.75)', 3);
}

function fishCard(f, x, y, w, h, extra) {
  var tinfo = L.tankFishInfo(f);
  var sp = tinfo.species || { id:f.sp, loc:tinfo.loc, index:0, rarity:4,
    name:tinfo.speciesName, night:false };
  card(x, y, w, h);
  waterInset(x + 16, y + 16, 208, h - 32, L.LOCATIONS[sp.loc].id);
  c.save(); A.rr(c, x + 16, y + 16, 208, h - 32, 18); c.clip();
  A.drawAnchored(c, 'tank-rong', x + 40, y + h - 14, 86, 0.5, 1.0, { alpha:0.9 });
  if (f.monsterBaby) A.drawMonster(c, f.monsterId + '-con', x + 120, y + h / 2, 196, 1, T, { maxH:h - 52 });
  else A.drawFish(c, sp, f.variant, x + 120, y + h / 2 + Math.sin(T * 2 + sp.index) * 5,
    Math.min(190, 100 + f.size * 0.7), 1, T, { phase:sp.index, maxH:h - 52 });
  c.restore();
  var tx = x + 248, tw = w - 248 - UI.pad;
  var title = (f.name ? f.name + ' · ' : '') + sp.name;
  var used = textBlock(title, tx, y + 14, tw, UI.label, INK, 'left', 900);
  var pillY = y + 18 + used + 20;
  if (f.monsterBaby) txt('THỦY QUÁI CON', tx, pillY, UI.caption, '#7a4a9e', 'left', 900);
  else rarityPill(sp, f.variant, tx, pillY);
  textIn(f.size + ' cm · ' + f.kg + ' kg' + (extra ? ' · ' + extra : ''),
    tx, pillY + 46, UI.caption, MUTED, 'left', tw, 700);
  return sp;
}
function drawBasket() {
  screenBg();
  heading('Giỏ Cá', '', 'nav-basket');
  var marketBtn = btn(456, UI.headerY + 8, 224, 60, 'Chợ Sớm +20%', function () {
    SND.play('paper'); modal = { type:'market' };
  }, { color:'#ffffff', textColor:'#7a5a18', size:UI.caption });
  marketBtn.label = 'Chợ Sớm hôm nay';
  var cap = L.basketCap(S.upgrades.basket), basketTop = UI.headerY + 92;
  if (!S.basket.length) {
    card(UI.margin, basketTop, contentW(), 88);
    txt('0/' + cap + ' con', 44, basketTop + 32, UI.label, INK, 'left', 900);
    bar(44, basketTop + 60, 220, 14, 0, TEAL);
    txt('Giỏ sẵn sàng cho mẻ cá mới', W - 44, basketTop + 44, UI.body, MUTED, 'right', 800);
    var emptyY = basketTop + 128 + (tallExtra() ? 36 : Math.max(0, (UI.bottom - basketTop - 128 - 430) / 2));
    panel(60, emptyY, W - 120, 320, 30);
    A.drawAnchored(c, 'prop-basket', W / 2 - 60, emptyY + 146, 128, 0.5, 1.0); A.drawCat(c, W / 2 + 92, emptyY + 146, 0.95, T, false);
    txt('Giỏ đang trống', W / 2, emptyY + 190, 34, INK, 'center', 900);
    txt('Ra bờ nước câu vài con nào!', W / 2, emptyY + 228, 24, MUTED, 'center', 700);
    btn(200, emptyY + 252, 320, 64, 'Ra câu ngay', function () { goScreen('fish'); SND.play('page'); },
      { size: 28, icon:'icons/nav-fish', iconSize:64 });
    if (tallExtra()) {
      var clue = L.clueInfo(S, env());
      infoRow(UI.margin, emptyY + 348, contentW(), 96, 'v8/icons/clue', 'Manh mối hôm nay',
        clue.clue ? clue.species.name + ' · ' + L.LOCATIONS[clue.loc].name : clue.text, null, { titleSize:UI.body });
      infoRow(UI.margin, UI.bottom - 104, contentW(), 88, 'coin-pouch',
        'Chợ Sớm hôm nay', 'Cá thường được giá hơn, cá quý vẫn giữ lại', null, { titleSize:UI.body });
    }
    return;
  }
  var now = Date.now();
  var common = commonBasketEntries(now);
  txt(S.basket.length + '/' + cap, UI.margin, basketTop + 24, UI.label, INK, 'left', 900);
  bar(UI.margin, basketTop + 52, 116, 14, S.basket.length / cap, S.basket.length >= cap ? '#e83a3a' : TEAL);
  var commonBtn = btn(152, basketTop, 300, 68,
    common.length ? 'Bán thường (' + common.length + ')' : 'Chưa có cá thường',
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
  btn(468, basketTop, 232, 68, 'Bán hết giỏ', function () {
    SND.play('paper'); modal = { type:'sellBasket', mode:'all' };
  }, { color:'#ffffff', textColor:'#8a5f08', size: 22, stroke:'rgba(168,114,10,.55)' });
  tabs([['moi','Mới nhất'],['gia','Giá cao'],['hiem','Hiếm nhất']],
    ui.basketSort, basketTop + 84, function (t) {
      ui.basketSort = t; ui.basketPage = 0; SND.play('tap');
    }, { h:56, noIcons:true, oneRow:true });
  var pg = pageSlice(basketEntries(ui.basketSort, now), ui.basketPage, perPage(3, 4)); ui.basketPage = pg.page;
  pg.items.forEach(function (e, i) {
    var f = e.f, idx = e.idx, y = basketTop + 156 + i * 224;
    fishCard(f, UI.margin, y, contentW(), 208);
    if (e.keep) {
      A.pxRect(c, 36, y + 24, 208, 42, '#123f4c');
      A.icon(c, e.keep.code === 'ky-luc' ? 'crown' : e.keep.code === 'moi' ? 'star-exp' : 'check',
        52, y + 45, 26);
      textIn('GIỮ · ' + (e.keep.code === 'hiem' ? 'CÁ QUÝ' : e.keep.label),
        70, y + 45, UI.caption, '#ffe79a', 'left', 170, 700);
    }
    if (V8().orders.some(function (o) { return L.matchesOrder(o, f); })) {
      A.pxRect(c, 588, y + 16, 96, 40, '#0a6e61');
      A.drawImg(c, 'v8/icons/order-scroll', 612, y + 36, 36, 36);
      txt('ĐƠN', 652, y + 36, UI.caption, '#ffffff', 'center', 900);
    }
    var priceY = y + 124;
    A.icon(c, 'coin', 516, priceY, 34);
    textIn(marketCoinText(e.price), 680, priceY, UI.body, '#8a5f08', 'right', 140, 900);
    /* Nhãn chợ là biển trên tranh, không chen vào hàng giá/nút nữa. */
    if (marketTagText(e.market)) drawMarketTag(e.market, 44, y + 176);
    btn(268, y + 144, 112, 56, 'Bán', function () {
      var j = S.basket.indexOf(f); if (j < 0) return;
      var p = L.sellBasketAt(S, j, Date.now());
      SND.play('coins'); toast('+' + fmt(p) + ' xu'); save();
    }, { color: '#e09a12', size: 24 });
    btn(392, y + 144, 144, 56, 'Vào bể', function () {
      var bf = S.basket[idx];
      if (L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể'); warnTankOrderFish(bf); }
      else toast('Bể đầy rồi (' + L.tankCap(S.tank.level) + ' con) — nâng cấp bể nhé');
      save();
    }, { size: 23 });
    btn(548, y + 144, 132, 56, 'Thả', function () {
      var lv = S.level; L.releaseAt(S, idx); checkLevel(lv);
      SND.play('splash'); toast('Thả cá về nước, +3 EXP'); save();
    }, { color: '#ffffff', textColor: MUTED, size: 24, stroke: 'rgba(20,80,100,.18)' });
  });
  pager(pg.page, pg.pages, UI.pagerY, function (p) { ui.basketPage = p; });
}

/* ---------------- Bể cá ---------------- */
function statBar(x, y, w, icon, label, v, col) {
  A.icon(c, icon, x + 18, y + 16, 36);
  txt(label, x + 46, y + 16, UI.body, INK, 'left', 800);
  txt(Math.round(v) + '', x + w, y + 16, UI.body, INK, 'right', 900);
  bar(x, y + 40, w, 14, v / 100, v < 30 ? '#e83a3a' : col);
}
var lastTankPositions = [];
function drawExhibition() {
  var info = L.exhibitionInfo(S, Date.now()), y = UI.contentY;
  card(UI.margin, y, contentW(), 204, '#fff6df');
  A.drawImg(c, 'v8/icons/exhibition', 112, y + 94, 148, 148, { shadow:true });
  txt('TRIỂN LÃM TUẦN NÀY', 204, y + 30, UI.caption, '#8a5a12', 'left', 900);
  txt(fmt(info.score) + ' điểm', 204, y + 76, UI.display, INK, 'left', 900);
  textIn(info.tierInfo ? info.tierInfo.name : 'Chưa vào bậc nào — nuôi thêm cá nhé',
    204, y + 126, UI.body, TEAL_D, 'left', 476, 900);
  textIn(info.next ? 'Còn ' + fmt(info.next.score - info.score) + ' điểm tới bậc sau (' +
        fmt(info.next.score) + ')'
      : 'Bậc cao nhất rồi',
    204, y + 162, UI.caption, MUTED, 'left', 476, 700);
  bar(204, y + 184, 456, 14,
    info.next ? info.score / info.next.score : 1, '#f2b52e');
  var parts = [['Cá quý + cá to', info.parts.fish, 'fish'],
    ['Cá Vàng / Cầu Vồng', info.parts.variants, 'golden-fish'],
    ['Đời cá + tính cách', info.parts.traits, 'v8/icons/fish-gen'],
    ['Đa dạng loài + nơi', info.parts.diversity, 'nav-collection'],
    ['Trang trí + nền', info.parts.decor, 'palette'],
    ['Cá vui vẻ', info.parts.happy, 'heart']];
  var max = Math.max.apply(null, parts.map(function (x) { return x[1]; }).concat([1]));
  card(UI.margin, y + 220 + extraAt(0.35), contentW(), 320 + extraAt(0.3));
  txt('ĐIỂM TỪ ĐÂU RA', 44, y + 252, UI.caption, '#8a5a12', 'left', 900);
  parts.forEach(function (it, i) {
    var ry = y + 296 + extraAt(0.35) + i * (44 + extraAt(0.06));
    A.drawImg(c, it[2].indexOf('/') >= 0 ? it[2] : 'icons/' + it[2], 66, ry, 44, 44);
    textIn(it[0], 98, ry, UI.caption, INK, 'left', 252, 700);
    bar(368, ry - 8, 216, 16, it[1] / max, '#3fa9f5');
    txt(fmt(it[1]), 676, ry, UI.body, INK, 'right', 900);
  });
  var ty = y + 556 + extraAt(0.65);
  L.EXHIBITION_TIERS.forEach(function (t, i) {
    var x = 20 + (i % 3) * 232, yy = ty + Math.floor(i / 3) * (104 + extraAt(0.12)), got = info.score >= t.score;
    card(x, yy, 216, 92, got ? '#fff6df' : 'rgba(226,238,242,.92)');
    c.save(); if (!got) c.globalAlpha = 0.5;
    A.drawImg(c, 'v8/frames/record-medal', x + 30, yy + 46, 44, 64);
    c.restore();
    txt(fmt(t.score), x + 64, yy + 30, UI.caption, got ? '#8a5f08' : MUTED, 'left', 900);
    textIn(['Xinh','Đẹp','Ấn Tượng','Huyền Thoại','Trăng','Nhớ Tên'][i], x + 60, yy + 70, UI.caption, MUTED, 'left', 150, 700);
  });
  var by = ty + 220 + extraAt(0.23);
  if (info.canClaim && info.reward) {
    var b = btn(90, by, 540, 76, 'Nhận thưởng triển lãm', function () {
      var r = L.claimExhibition(S, Date.now());
      if (r.ok) { dropRecordCache(); dropBadgeCache();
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
    card(90, by, 540, 76);
    textIn(info.tier ? 'Nhận rồi — lên bậc nhận phần chênh'
                     : 'Đạt 50 điểm là có thưởng tuần đầu tiên',
      W / 2, by + 38, UI.body, MUTED, 'center', 500, 800);
  }
}
/* ---------------- V13 bể tự tay ---------------- */
function tankViewFish() {
  return S.tank.fish.map(function (f) {
    return { sp:L.SPECIES_BY_ID[f.sp], variant:f.variant, sizeCm:f.size, name:f.name,
      growth:f.growth, monsterBaby:!!f.monsterBaby, monsterId:f.monsterId || '' };
  });
}
function tankLure(x, y, w, h) {
  tankPellets = tankPellets.filter(function (pl) { return T - pl.at < 6; });
  var pl = tankPellets[tankPellets.length - 1];
  if (pl) {
    var age = T - pl.at;
    return { x:x + w * pl.x, y:y + 36 + Math.min(h - 130, age * 52),
      count:6, strength:L.clamp(age / 1.4, 0, 1) * (age > 4.5 ? Math.max(0, (6 - age) / 1.5) : 1) * 0.78 };
  }
  if (tankFinger) return { x:tankFinger.x, y:tankFinger.y, count:3, strength:0.62 };
  return null;
}
function drawTankAt(x, y, w, h, o) {
  o = o || {};
  var bg = L.TANK_BGS.filter(function (b) { return b.id === S.tank.bg; })[0] || L.TANK_BGS[0];
  var lure = o.noLure ? null : tankLure(x, y, w, h);
  return A.drawTank(c, { x:x, y:y, w:w, h:h, bg:bg, t:T, clean:S.tank.clean,
    foodFx:foodFx, decor:L.displayedDecor(S), layout:L.decorPositions(S),
    trophies:L.v13of(S).trophies.slice(), simpleDecor:!!o.simpleDecor,
    arrange:!!o.arrange, dragId:tankDrag && tankDrag.id, lure:lure,
    pellets:tankPellets.map(function (pl) {
      return { x:x + w * pl.x, y:y + 30 + Math.min(h - 120, (T - pl.at) * 52), seed:pl.seed };
    }), fish:tankViewFish() }) || [];
}
function drawTankArrange() {
  screenBg(); heading('Sắp Xếp Bể', 'kéo từng món', 'nav-tank');
  var x = 20, y = UI.headerY + 98, w = 680, h = Math.max(520, NAV_Y - y - 188);
  var pos = drawTankAt(x, y, w, h, { simpleDecor:true, arrange:true, noLure:true });
  (pos.decorRects || []).forEach(function (r) {
    buttons.push({ x:r.cx - 62, y:r.cy - 62, w:124, h:124,
      label:'Kéo ' + r.id, o:{ gesture:{
        down:function (pp) { tankDrag = { id:r.id, dx:pp.x - r.cx, dy:pp.y - r.cy }; },
        move:function (pp) {
          if (!tankDrag || tankDrag.id !== r.id) return;
          L.setDecorPosition(S, r.id, (pp.x - tankDrag.dx - x) / w, (pp.y - tankDrag.dy - y) / h);
        },
        up:function () { tankDrag = null; SND.play('tap'); save(true); }
      } }, cb:null });
  });
  textIn((pos.decorRects || []).length ? 'Chạm giữ một món rồi kéo · cúp cũng kéo được'
      : 'Chưa có trang trí — mua ở tab Trang trí trước nhé',
    W / 2, NAV_Y - 172, UI.caption, MUTED, 'center', 640, 800);
  btn(20, NAV_Y - 140, 332, 76, 'Về mặc định', function () {
    L.resetDecorPositions(S); SND.play('tap'); save(true); toast('Đã về bố cục mặc định');
  }, { color:'#ffffff', textColor:INK, size:UI.body });
  btn(368, NAV_Y - 140, 332, 76, 'Xong', function () { tankMode = null; SND.play('claim'); save(true); },
    { size:UI.body, icon:'icons/check', iconSize:52 });
}
function drawTankFull() {
  c.fillStyle = '#0b2c3a'; R(0, 0, W, H);
  var x = 10, y = 24 + SAFE_T, w = 700, h = H - 48 - SAFE_T - SAFE_B;
  drawTankAt(x, y, w, h, {});
  var down = null;
  buttons.push({ x:0, y:0, w:W, h:H, label:'Ngắm bể toàn màn hình', o:{ gesture:{
    down:function (pp) { down = { x:pp.x, y:pp.y, t:T, moved:false }; },
    move:function (pp) {
      if (down && Math.hypot(pp.x - down.x, pp.y - down.y) > 14) down.moved = true;
      if (down && down.moved) tankFinger = { x:pp.x, y:pp.y };
    },
    up:function (pp) {
      var tap = down && !down.moved && T - down.t < 0.6;
      down = null; tankFinger = null;
      if (tap) tankMode = null;
    }
  } }, cb:null });
}
function openFishNameInput(fish) {
  closeFishNameInput();
  var wrap = document.createElement('div'); wrap.id = 'cc-name-wrap';
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(6,30,44,.72);z-index:50;' +
    'display:flex;align-items:flex-start;justify-content:center;padding-top:12vh;font-family:system-ui,sans-serif';
  var box = document.createElement('div');
  box.style.cssText = 'background:#f6ecd7;border-radius:18px;padding:20px;width:min(88vw,420px);box-sizing:border-box';
  var title = document.createElement('div'); title.textContent = 'Đặt tên cho cá';
  title.style.cssText = 'font-size:22px;font-weight:800;color:#1b3a46;margin-bottom:12px';
  var input = document.createElement('input'); input.id = 'cc-fish-name';
  input.type = 'text'; input.maxLength = 32; input.value = fish.name || '';
  input.placeholder = 'Ví dụ: Bé Mập Ớt'; input.autocomplete = 'off';
  input.style.cssText = 'width:100%;box-sizing:border-box;font-size:20px;padding:13px;border:2px solid #177a6e;border-radius:12px';
  var row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;margin-top:14px';
  function mk(label, bg, fn) {
    var b = document.createElement('button'); b.textContent = label; b.type = 'button';
    b.style.cssText = 'flex:1;padding:13px 6px;border:0;border-radius:12px;font-size:16px;font-weight:800;background:' + bg + ';color:#fff';
    b.addEventListener('click', fn); row.appendChild(b); return b;
  }
  mk('Hủy', '#7d8b88', closeFishNameInput);
  mk('Ngẫu nhiên', '#c99032', function () {
    var i = S.tank.fish.indexOf(fish); if (i < 0) return closeFishNameInput();
    input.value = L.renameFish(S, i, Math.random); save(true);
  });
  var saveBtn = mk('Lưu tên', '#177a6e', function () {
    var i = S.tank.fish.indexOf(fish);
    var r = i < 0 ? { ok:false, why:'Cá không còn trong bể' } : L.setFishName(S, i, input.value);
    if (!r.ok) { toast(r.why); return; }
    closeFishNameInput(); SND.play('claim'); toast('Từ nay bé tên là "' + r.name + '"'); save(true);
  });
  saveBtn.id = 'cc-fish-name-save';
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') saveBtn.click(); });
  box.appendChild(title); box.appendChild(input); box.appendChild(row); wrap.appendChild(box);
  wrap.addEventListener('pointerdown', function (e) { if (e.target === wrap) closeFishNameInput(); });
  document.body.appendChild(wrap);
  setTimeout(function () { input.focus(); input.select(); }, 30);
}
function closeFishNameInput() {
  var el = document.getElementById('cc-name-wrap'); if (el) el.remove();
}
function drawTankScreen() {
  if (tankMode === 'arrange') return drawTankArrange();
  if (tankMode === 'feed') {
    var tf = L.v13of(S).tankFeed;
    if (!tf.pelletsLeft) tankMode = null;
    else if (Date.now() >= tf.until) { L.finishTankFeeding(S); tankMode = null; save(true); }
  }
  screenBg();
  heading('Bể Cá', '', 'nav-tank');
  if (ui.tankTab === 'be') photoEntryBtn(612, UI.headerY + 4, 76, 'tank', 'Chế độ ảnh bể cá');
  tabs([['be','Bể cá','nav-tank'],['ca','Cá nuôi','fish'],['trienlam','Triển lãm','v8/icons/exhibition'],['trangtri','Trang trí','palette']],
    ui.tankTab, UI.tabsY, function (t) { ui.tankTab = t; SND.play('tap'); });
  if (ui.tankTab === 'ca') return drawTankFish();
  if (ui.tankTab === 'trienlam') return drawExhibition();
  if (ui.tankTab === 'trangtri') return drawTankDecor();
  var tankH = Math.max(404, Math.min(620, UI.bottom - UI.contentY - 424)); lastTankPositions = drawTankAt(UI.margin, UI.contentY, contentW(), tankH, {});
  /* Vùng chạm đi theo đúng vị trí art.js vừa vẽ; con vẽ sau nằm trên
     cùng nên cũng thắng chạm khi hai con bơi chồng nhau. */
  lastTankPositions.forEach(function (pos, i) {
    var f = S.tank.fish[i]; if (!f) return;
    var bw2 = Math.max(104, pos.size * 0.94), bh2 = Math.max(80, pos.size * 0.56);
    buttons.push({ x:pos.x - bw2 / 2, y:pos.y - bh2 / 2, w:bw2, h:bh2,
      label:'Xem cá bể ' + (i + 1) + ': ' + L.tankFishInfo(f).name, o:{},
      cb:(function (fish) { return function () {
        SND.play('plip'); modal = { type:'tankFish', fish:fish };
      }; })(f) });
  });
  if (tankMode === 'feed') {
    buttons.push({ x:UI.margin, y:UI.contentY, w:contentW(), h:tankH,
      label:'Chạm mặt nước thả thức ăn', o:{ gesture:{ down:function (pp) {
        var r = L.dropTankFood(S, Date.now(), (pp.x - UI.margin) / contentW());
        if (!r.ok) { toast(r.why); tankMode = null; save(true); return; }
        tankPellets.push({ x:r.x, at:T, seed:Math.floor(Math.random() * 99) });
        SND.play('tankPellet');
        if (r.done) { tankMode = null; toast('Cá ăn ngon lành'); }
        save(true);
      } } }, cb:null });
    c.fillStyle = 'rgba(18,52,66,.96)'; A.rr(c, 150, UI.contentY + 12, 420, 54, 14); c.fill();
    textIn('Chạm mặt nước · còn ' + L.v13of(S).tankFeed.pelletsLeft + ' viên',
      W / 2, UI.contentY + 39, UI.body, '#fff3d9', 'center', 400, 900);
  } else {
    btn(32, UI.contentY + tankH - 64, 168, 54, 'Sắp xếp', function () { tankMode = 'arrange'; SND.play('tap'); },
      { color:'#173f4c', size:UI.caption });
    btn(520, UI.contentY + tankH - 64, 168, 54, 'Ngắm bể', function () { tankMode = 'full'; SND.play('tap'); },
      { color:'#173f4c', size:UI.caption });
  }
  var pendBaby = L.v13of(S).pendingBabies[0];
  if (pendBaby && tankMode !== 'feed') {
    var pm = L.MONSTER_BY_ID[pendBaby.monsterId];
    card(32, UI.contentY + 10, 656, 76, '#fff6df');
    A.drawMonster(c, pm.id + '-con', 104, UI.contentY + 48, 128, 1, T, { maxH:66 });
    textIn(pm.babyName + ' chờ chỗ', 176, UI.contentY + 48, UI.body, INK, 'left', 312, 900);
    var full = S.tank.fish.length >= L.tankCap(S.tank.level);
    btn(500, UI.contentY + 20, 172, 56, full ? 'Bể đang đầy' : 'Nhận vào bể', function () {
      var r = L.claimPendingMonsterBaby(S, pm.id);
      if (!r.ok) { SND.play('denied'); toast(r.why); return; }
      v13BadgeCache = null; SND.play('claim'); hearts(W / 2, UI.contentY + 160);
      toast(pm.babyName + ' đã vào bể!'); save(true);
    }, { size:UI.caption, disabled:full, reason:'Nâng bể hoặc dọn một chỗ rồi nhận nhé' });
  }
  if (!S.tank.fish.length) {
    c.fillStyle = 'rgba(8,42,58,.72)'; A.rr(c, 110, UI.contentY + tankH / 2 - 70, 500, 96, 20); c.fill();
    txt('Bể chưa có cá', W / 2, UI.contentY + tankH / 2 - 36, UI.label, '#fff', 'center', 900);
    txt('Câu cá rồi bấm "Vào bể" trong Giỏ nhé', W / 2, UI.contentY + tankH / 2 + 2, UI.caption, 'rgba(255,255,255,.85)', 'center', 700);
    btn(220, UI.contentY + tankH / 2 + 42, 280, 68, S.basket.length ? 'Mở giỏ cá' : 'Đi câu cá', function () {
      goScreen(S.basket.length ? 'basket' : 'fish'); SND.play('page');
    }, { size: 26, icon: S.basket.length ? 'icons/nav-basket' : 'icons/nav-fish', iconSize:58 });
  }
  var y = UI.contentY + tankH + 16;
  card(UI.margin, y, contentW(), 108);
  statBar(44, y + 16, 196, 'food-bowl', 'No', S.tank.food, '#f2a541');
  statBar(262, y + 16, 196, 'water-drop', 'Sạch', S.tank.clean, '#3fa9f5');
  statBar(480, y + 16, 196, 'heart', 'Vui', L.tankHappy(S), '#ff7fa5');
  txt(S.tank.fish.length + '/' + L.tankCap(S.tank.level) + ' con · cấp ' + (S.tank.level + 1) +
      ' · ~' + fmt(L.tankIncomePerHour(S)) + ' xu/giờ',
    W / 2, y + 86, UI.caption, MUTED, 'center', 800);
  var by = y + 124, bw = (contentW() - UI.gap) / 2;
  btn(UI.margin, by, bw, 84, 'Cho ăn', function () {
    if (!S.tank.fish.length) { toast('Bể chưa có cá để cho ăn'); return; }
    var fr = L.startTankFeeding(S, Date.now());
    if (fr.ok) { tankMode = 'feed'; SND.play('feed'); toast('Chạm mặt nước để rắc thức ăn'); }
    else toast(fr.why);
    save();
  }, { color:'#ffffff', textColor:INK, sub: '20 xu', size: 27, icon:'items/fish-food', iconSize:58 });
  btn(UI.margin + bw + UI.gap, by, bw, 84, 'Vệ sinh bể', function () {
    if (L.cleanTank(S)) { SND.play('splash'); burst(W / 2, UI.contentY + 200, 'drop', 24); toast('Bể trong veo rồi'); }
    else toast('Bể đang sạch mà');
    save();
  }, { color:'#ffffff', textColor:INK, sub: 'Miễn phí', size: 27, icon:'icons/water-drop', iconSize:54 });
  var pending = Math.floor(S.tank.pending);
  btn(UI.margin, by + 100, bw, 84, 'Thu ' + fmt(pending) + ' xu', function () {
    var n = L.collectTank(S);
    if (n) { SND.play('coins'); burst(180, by + 120, 'spark', 18); toast('Bể cá tặng bạn ' + fmt(n) + ' xu'); }
    else toast('Chưa có xu — nuôi thêm cá và chờ một lúc nhé');
    save();
  }, { color: '#e09a12', size: 27, disabled: pending <= 0, reason:'Chưa có xu — nuôi thêm cá và chờ một lúc nhé', icon:'icons/coin-pouch', iconSize:66 });
  var cd = S.tank.breedReady - Date.now();
  btn(UI.margin + bw + UI.gap, by + 100, bw, 84, 'Nhân giống', function () {
    SND.play('paper'); modal = { type:'breed', at:T };
  }, { color:'#ffffff', textColor:INK, size: 27, icon:'v8/icons/fish-gen', iconSize:56,
       sub: cd > 0 ? 'Nghỉ thêm ' + Math.ceil(cd / 60000) + ' phút'
         : L.breedPreview(S) ? 'Có cặp phù hợp' : 'Cần 2 cá cùng loài' });
  /* Đợt 16: hàng dưới chia cho Kế hoạch bể (việc tiếp theo hiện ngay
     dưới nút) và nâng bể; tranh bể 676x452 và bốn nút chăm bể giữ
     nguyên cỡ. Bể lớn nhất thì kế hoạch lấy trọn hàng. */
  var plan16 = L.tankPlan(S, Date.now());
  var planBtn = btn(UI.margin, by + 200, S.tank.level < L.TANK_PRICES.length ? bw : contentW(), 84,
    'Kế hoạch bể', function () {
      SND.play('paper'); modal = { type:'tankPlan', at:T };
    }, { color:'#ffffff', textColor:INK, size:UI.body, sub:plan16.next.short,
         icon:'icons/calendar', iconSize:52 });
  planBtn.label = 'Kế hoạch bể';
  if (S.tank.level < L.TANK_PRICES.length)
    var upgradeBtn = btn(UI.margin + bw + UI.gap, by + 200, bw, 84,
      'Nâng bể ' + L.tankCap(S.tank.level) + ' → ' + L.tankCap(S.tank.level + 1), function () {
        if (L.upgradeTank(S)) { SND.play('claim'); toast('Bể rộng hơn rồi'); }
        else notEnough(L.TANK_PRICES[S.tank.level]);
        save();
      }, { color:'#ffffff', textColor:TEAL_D, size:UI.body, sub:fmt(L.TANK_PRICES[S.tank.level]) + ' xu', icon:'items/tank-upgrade', iconSize:54 });
  if (upgradeBtn) upgradeBtn.label = 'Nâng ' + L.tankCap(S.tank.level) + ' → ' + L.tankCap(S.tank.level + 1);
}
function drawTankFish() {
  if (!S.tank.fish.length) {
    var ey = UI.contentY + Math.max(60, (UI.bottom - UI.contentY - 340) / 2); panel(60, ey, W - 120, 340, 30);
    A.item(c, 'tank-upgrade', W / 2, ey + 100, 150, 150, { shadow: true });
    txt('Chưa nuôi con nào', W / 2, ey + 182, 32, INK, 'center', 900);
    txt('Cá trong bể lớn dần và tăng giá trị mỗi ngày', W / 2, ey + 216, 22, MUTED, 'center', 700);
    btn(210, ey + 246, 300, 68, S.basket.length ? 'Mở giỏ cá' : 'Đi câu cá', function () {
      goScreen(S.basket.length ? 'basket' : 'fish'); SND.play('page');
    }, { size: 27, icon: S.basket.length ? 'icons/nav-basket' : 'icons/nav-fish', iconSize:60 });
    return;
  }
  var now = Date.now();
  var pg = pageSlice(S.tank.fish, ui.tankFishPage, 2); ui.tankFishPage = pg.page;
  pg.items.forEach(function (f, i) {
    var idx = pg.start + i, y = UI.contentY + i * Math.min(452, 384 + EXTRA_H * 0.24);
    fishCard(f, UI.margin, y, contentW(), 368, '+' + Math.round((f.growth || 0) * 100) + '%');
    if (f.trait || f.gen) {
      if (f.trait) A.drawImg(c, 'v8/traits/' + f.trait, 288, y + 248, 40, 40, { shadow:true });
      textIn((f.trait ? L.FISH_TRAITS[f.trait].name : 'Cá con') + (f.gen ? ' · đời ' + f.gen : ''),
        320, y + 248, UI.caption, '#7a4a9e', 'left', 360, 800);
    }
    var info = L.marketPriceInfo(S, f, now), priceY = y + 326;
    A.icon(c, 'coin', 288, priceY, 36);
    textIn(marketCoinText(info ? info.price : L.baseSellPrice(S, f)),
      314, priceY, UI.body, '#8a5f08', 'left', 120, 900);
    if (marketTagText(info)) drawMarketTag(info, 44, y + 326);
    btn(424, y + 298, 140, 56, 'Đặt tên', function () { openFishNameInput(f); },
      { size: 23, icon:'icons/pencil', iconSize:42 });
    btn(576, y + 298, 108, 56, 'Bán cá', function () {
      var j = S.tank.fish.indexOf(f); if (j < 0) return;
      var p = L.sellTankAt(S, j, Date.now());
      SND.play('coins'); toast('+' + fmt(p) + ' xu'); save();
    }, { color: '#e09a12', size: 23, disabled:!!f.monsterBaby,
         reason:'Thủy quái con là con cưng, không bán được' });
  });
  pager(pg.page, pg.pages, UI.pagerY, function (p) { ui.tankFishPage = p; });
}
function drawTankDecor() {
  /* 14 decor (8 thẻ/trang) rồi 8 nền (5 thẻ/trang): năm nền màu cũ
     một trang, ba tranh đợt 11 trang kế, không thẻ nào tràn qua pager. */
  var decorPer = perPage(8, 10), bgPer = perPage(5, 7);
  var decorPages = Math.max(1, Math.ceil(L.TANK_DECOR.length / decorPer));
  var bgPages = Math.max(1, Math.ceil(L.TANK_BGS.length / bgPer));
  var pages = decorPages + bgPages;
  ui.decorPage = L.clamp(ui.decorPage, 0, pages - 1);
  if (ui.decorPage < decorPages) {
    var info = L.decorInfo ? L.decorInfo(S) : null;
    textIn(info && ui.decorPage
        ? 'Món lớn ' + info.largeShown + '/' + info.largeMax +
          (info.themeName ? ' · đủ bộ ' + info.themeName + ' +' + info.themeBonus + ' điểm' : ' · đủ bộ 3 món cộng điểm')
        : '',
      W / 2, UI.contentY + 16, UI.caption, MUTED, 'center', 640, 800);
    var shown = L.displayedDecor ? L.displayedDecor(S) : S.tank.decor;
    L.TANK_DECOR.slice(ui.decorPage * decorPer, ui.decorPage * decorPer + decorPer).forEach(function (d, i) {
      var x = 20 + (i % 2) * 348, y = UI.contentY + 40 + Math.floor(i / 2) * (tallExtra() ? 200 : 184);
      var owned = S.tank.decor.indexOf(d.id) >= 0;
      var locked = S.level < (d.level || 1), on = shown.indexOf(d.id) >= 0;
      card(x, y, 332, tallExtra() ? 188 : 172, owned ? '#e2f6ef' : '#ffffff');
      waterInset(x + 66, y + 12, 200, tallExtra() ? 80 : 68, d.theme === 'hang' ? 'hang' : 'ao');
      c.save(); if (locked) c.globalAlpha = 0.5;
      A.drawImg(c, d.art || 'items/decor-' + d.id, x + 166, y + (tallExtra() ? 52 : 46), 96, 78, { shadow: true });
      c.restore();
      if (locked) A.icon(c, 'lock', x + 300, y + 34, 42, { shadow:true });
      textIn(d.name, x + 166, y + (tallExtra() ? 108 : 98), UI.body, INK, 'center', 312, 900);
      btn(x + 46, y + (tallExtra() ? 126 : 116), 240, 52,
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
    A.icon(c, 'palette', W / 2 - 118, UI.contentY + 16, 42);
    txt('Nền bể cá · ' + (bgPage + 1) + '/' + bgPages,
      W / 2 + 18, UI.contentY + 16, UI.body, '#40544e', 'center', 900);
    L.TANK_BGS.slice(bgPage * bgPer, bgPage * bgPer + bgPer).forEach(function (b, i) {
      var y = UI.contentY + 40 + i * 144, owned = S.tank.bgs.indexOf(b.id) >= 0, on = S.tank.bg === b.id;
      card(UI.margin, y, contentW(), 132, on ? '#e2f6ef' : '#ffffff');
      c.save(); A.rr(c, 36, y + 16, 200, 102, 18); c.clip();
      var bgImg = b.art ? A.v6img(b.art) : null;
      if (bgImg) {
        /* Focal thấp theo QA art: cắt giữa mất cát, Hồ Trăng chỉ còn
           mảng tím. Đây là chính tranh sẽ vào bể, không dựng cảnh giả. */
        A.drawCover(c, bgImg, 36, y + 16, 200, 102, 0.78);
      } else {
        A.bands(c, 36, y + 16, 200, 102, [b.top, b.bot]);
        c.fillStyle = b.sand;
        for (var sd = 0; sd < 15; sd++) { var sh2 = 10 + Math.round(Math.sin(sd / 14 * Math.PI) * 10 / 2) * 2;
          R(36 + sd * 16, y + 118 - sh2, 16, sh2); }
        if (!b.art) {
          A.drawAnchored(c, 'tank-rong', 78, y + 120, 82, 0.5, 1.0);
          A.drawAnchored(c, 'tank-sanh', 226, y + 120, 58, 0.5, 1.0);
        }
      }
      c.restore();
      A.pxFrame(c, 36, y + 16, 200, 102, 18, 'rgba(74,52,28,.75)', 3);
      /* v16: tên nền đầy đủ một hàng trên, mô tả + nút hàng dưới */
      textIn(b.name, 252, y + 32, UI.label, INK, 'left', 432, 900);
      textBlock(b.desc || 'Đổi màu nước bể', 252, y + 60, 252, UI.caption, MUTED, 'left', 700);
      var bgBtn = btn(520, y + 62, 164, 62, on ? 'Đang dùng' : owned ? 'Dùng nền' : fmt(b.price) + ' xu', function () {
        if (L.buyOrSetBg(S, b.id)) { SND.play('coins'); toast('Nền bể: ' + b.name); }
        else notEnough(b.price);
        save();
      }, { color: on ? '#bfe6da' : owned ? TEAL : S.coins < b.price ? '#8d7a63' : '#e09a12', textColor: on ? TEAL_D : '#fff', size: 22, icon: on ? 'icons/check' : owned ? 'icons/palette' : 'icons/coin', iconSize:42 });
      bgBtn.label = (on ? 'Đang dùng nền ' : owned ? 'Dùng nền ' : 'Mua nền ') + b.name;
    });
  }
  pager(ui.decorPage, pages, UI.pagerY, function (p) { ui.decorPage = p; });
}

/* ---------------- Cửa hàng ---------------- */

function shopCard(y, h, title, desc, stats, buttonLabel, cb, o) {
  o = o || {};
  card(UI.margin, y, contentW(), h, o.highlight ? '#bfe8d8' : '#ffffff');
  var imgW = 180;
  if (o.img) {
    A.texture(c, 'wood-light', 36, y + 16, imgW, h - 32, 18, 'rgba(255,246,225,.42)');
    A.pxFrame(c, 37, y + 17, imgW - 2, h - 34, 17, 'rgba(74,52,28,.8)', 3);
    c.save(); A.rr(c, 36, y + 16, imgW, h - 32, 18); c.clip();
    A.drawImg(c, o.img, 36 + imgW / 2, y + h / 2, o.imgDraw || 168, o.imgDraw || h - 24, { shadow:true });
    c.restore();
    if (o.highlight) A.icon(c, 'check', 36 + imgW - 8, y + 28, 46, { shadow:true });
  }
  var tx = o.img ? 236 : 44, tw = W - UI.margin - UI.pad - tx;
  var cy = y + 14;
  cy += textBlock(title, tx, cy, tw, UI.label, INK, 'left', 900) + 2;
  cy += textBlock(desc, tx, cy, tw, UI.caption, MUTED, 'left', 600) + 2;
  /* v16: mô tả 2 dòng (cần/mồi hang) vẫn đủ chỗ trên hàng nút,
     giữ nguyên cỡ chữ, không cắt thông số. */
  if (stats) textBlock(stats, tx, cy, tw, UI.caption, TEAL_D, 'left', 900);
  var cant = o.price && S.coins < o.price && !o.disabled;
  btn(452, y + h - 84, 228, 68, buttonLabel, cant ? function () {
      SND.play('denied');
      toast('Còn thiếu ' + fmt(o.price - S.coins) + ' xu — bán cá trong giỏ hoặc làm nhiệm vụ nhé');
    } : cb,
    { color:cant ? '#8d7a63' : o.btnColor || '#e09a12', textColor:o.btnText, size:UI.body,
      disabled:o.disabled, reason:o.reason,
      sub:cant ? 'thiếu ' + fmt(o.price - S.coins) : (o.sub === 'xu' || o.sub === 'xu / gói' ? null : o.sub),
      icon:o.btnIcon, iconSize:42 });
}
function drawWorkshop(y0) {
  var v = V8();
  card(UI.margin, y0, contentW(), 76, '#fff6df');
  A.drawImg(c, 'v8/icons/workshop', 72, y0 + 38, 76, 76, { shadow:true });
  txt('Xưởng vỏ sò', 124, y0 + 38, UI.label, INK, 'left', 900);
  A.drawImg(c, 'v8/icons/shell', 540, y0 + 38, 52, 52);
  textIn(fmtShort(v.shells), 676, y0 + 38, UI.title, '#8a5f08', 'right', 104, 900);
  var pg = pageSlice(L.CRAFTS, ui.shopPage, perPage(3, 4)); ui.shopPage = pg.page;
  pg.items.forEach(function (it, i) {
    var y = y0 + 92 + i * 228, have = v.items[it.id] || 0;
    var charges = it.buff ? v.buffs[it.buff] : 0;
    card(UI.margin, y, contentW(), 216, charges ? '#dff6e8' : '#ffffff');
    A.texture(c, 'wood-light', 36, y + 16, 164, 176, 18, 'rgba(255,246,225,.42)');
    A.pxFrame(c, 37, y + 17, 162, 174, 17, 'rgba(74,52,28,.8)', 3);
    A.drawImg(c, 'v8/items/' + it.id, 118, y + 104, 152, 152, { shadow:true });
    if (have) {
      A.circ(c, 188, y + 30, 22, '#0e8f7d');
      txt('x' + have, 188, y + 30, UI.caption, '#ffffff', 'center', 900);
    }
    textBlock(it.name, 224, y + 18, 456, UI.label, INK, 'left', 900);
    var descH = textBlock(it.desc, 224, y + 64, 456, UI.caption, MUTED, 'left', 700);
    textIn(charges ? 'Đang chạy: còn ' + charges + ' lượt'
        : have ? 'Đang có ' + have + ' món trong túi' : 'Chưa có món nào',
      224, y + 72 + descH + 18, UI.caption, charges ? '#0a6e61' : TEAL_D, 'left', 456, 800);
    var craft = btn(224, y + 152, 220, 56, 'Chế · ' + it.shells + ' sò', function () {
      var r = L.craftItem(S, it.id);
      if (r.ok) { SND.play('craft'); burst(610, y + 50, 'spark', 16);
        toast('Chế xong ' + it.name + ' (có ' + r.have + ')'); }
      else { SND.play('denied'); toast('Chưa đủ vỏ sò — giao đơn làng để kiếm thêm'); }
      save(true);
    }, { color: v.shells >= it.shells ? '#e09a12' : '#8d7a63', size:22,
         icon:'v8/icons/shell', iconSize:48 });
    craft.label = 'Chế ' + it.name;
    var use = btn(460, y + 152, 220, 56, 'Dùng ngay', function () {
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
  pager(pg.page, pg.pages, UI.pagerY, function (p) { ui.shopPage = p; });
}
function cosmeticArt(id) {
  if (id.indexOf('ao-') === 0 || id.indexOf('mu-') === 0) return 'v13/cosmetics/preview-' + id;
  if (id.indexOf('phao-') === 0) return 'v13/floats/' + id;
  if (id === 'meo-trong') return 'icons/cat';
  return 'v13/icons/' + id;
}
function drawCosmetics(y0) {
  var eq = L.equippedCosmetics(S);
  var list = L.cosmeticsList(S, ui.cosmeticSlot);
  if (!list.length) { ui.cosmeticSlot = 'shirt'; list = L.cosmeticsList(S, 'shirt'); }
  var sel = list.filter(function (x) { return x.id === ui.cosmeticSel; })[0] ||
            list.filter(function (x) { return x.equipped; })[0] || list[0];
  ui.cosmeticSel = sel.id;
  var preview = Object.assign({}, eq); preview[sel.slot] = sel.id;
  card(UI.margin, y0, contentW(), 218);
  waterInset(36, y0 + 14, 648, 190, L.LOCATIONS[S.loc].id);
  c.save(); A.rr(c, 36, y0 + 14, 648, 190, 18); c.clip();
  var dock = A.v6img('dock'); if (dock) A.drawSpriteAt(c, dock, 28, y0 + 168, 400, 66);
  A.setCosmetics(preview);
  A.drawCat(c, 190, y0 + 184, 0.78, T, false);
  var grip = A.drawCharacter(c, 330, y0 + 186, 0.72, T, 'idle', {});
  if (grip && grip.tip) A.line(c, grip.tip.x, grip.tip.y, 566, y0 + 136, 'rgba(255,255,255,.9)', 2);
  A.drawImg(c, 'v13/floats/' + preview.bobber, 566, y0 + 152, 34, 40);
  c.restore();
  syncCosmetics();
  tabs(L.COSMETIC_SLOTS.map(function (x) { return [x.id, x.name]; }), ui.cosmeticSlot,
    y0 + 232, function (t) { ui.cosmeticSlot = t; ui.cosmeticSel = null; SND.play('tap'); },
    { h:56, noIcons:true, oneRow:true, labelPrefix:'Ngoại hình: ' });
  list.forEach(function (it, i) {
    var y = y0 + 302 + i * 98;
    card(UI.margin, y, contentW(), 88, it.id === sel.id ? '#dff6e8' : '#ffffff');
    if (it.id === sel.id) A.pxFrame(c, UI.margin + 2, y + 2, contentW() - 4, 84, 17, '#177a6e', 3);
    A.drawImg(c, cosmeticArt(it.id), 82, y + 44, 86, 80, { shadow:true });
    textIn(it.name, 142, y + 30, UI.body, INK, 'left', 330, 900);
    textIn(it.equipped ? 'Đang mặc' : it.owned ? 'Đã có' :
        fmt(it.price) + (it.currency === 'shells' ? ' vỏ sò' : ' xu'),
      142, y + 66, UI.caption, it.equipped ? TEAL_D : MUTED, 'left', 330, 800);
    buttons.push({ x:UI.margin, y:y, w:470, h:88, label:'Xem trước ' + it.name, o:{},
      cb:(function (id) { return function () { ui.cosmeticSel = id; SND.play('tap'); }; })(it.id) });
    var b = btn(506, y + 14, 178, 60,
      it.equipped ? 'Đang mặc' : it.owned ? 'Mặc ngay' : 'Mua + mặc', function () {
        var r = it.owned ? L.equipCosmetic(S, it.id) : L.buyCosmetic(S, it.id);
        if (!r.ok) { SND.play('denied'); toast(r.why + ' — cần ' + fmt(r.need) +
          (it.currency === 'shells' ? ' vỏ sò' : ' xu')); return; }
        ui.cosmeticSel = it.id; syncCosmetics(); SND.play(r.bought ? 'claim' : 'tap');
        toast('Đã mặc ' + it.name); save(true);
      }, { size:UI.caption, color:it.equipped ? '#bfe6da' : it.affordable ? TEAL : '#8d7a63',
           textColor:it.equipped ? TEAL_D : '#fff', disabled:it.equipped,
           reason:'Đang mặc món này rồi' });
    b.label = (it.owned ? 'Mặc ' : 'Mua ') + it.name;
  });
}
function drawShop() {
  screenBg();
  heading('Cửa Hàng', '', 'nav-shop');
  tabs([['can','Cần','nav-fish'],['moi','Mồi','items/bait-giun'],['nang','Nâng cấp','arrow-up'],['goc','Góc chill','items/pond-sign'],['mac','Mặc đẹp','v13/icons/ngoai-hinh'],['xuong','Xưởng','v8/icons/workshop']],
    ui.shopTab, UI.tabsY, function (t) { ui.shopTab = t; ui.shopPage = 0; SND.play('tap'); }, { pad:22, oneRow:true });
  var y0 = UI.contentY;
  if (ui.shopTab === 'xuong') return drawWorkshop(y0);
  if (ui.shopTab === 'mac') return drawCosmetics(y0);
  if (ui.shopTab === 'can') {
    var pg = pageSlice(L.RODS, ui.shopPage, perPage(3, 4)); ui.shopPage = pg.page;
    pg.items.forEach(function (r, i) {
      var owned = S.rods.indexOf(r.id) >= 0, on = S.rod === r.id;
      shopCard(y0 + i * 256, 240, r.name, r.desc,
        'Lực x' + r.power.toFixed(2) + ' · xanh +' + r.safe + ' · hiếm +' + Math.round(r.rare * 100) + '%',
        on ? 'Đang dùng' : owned ? 'Dùng cần' : fmt(r.price), function () {
          if (owned) { S.rod = r.id; SND.play('tap'); toast('Đã cầm ' + r.name); }
          else if (L.buyRod(S, r.id)) { SND.play('claim'); toast('Sắm ' + r.name + ' rồi!'); }
          else toast('Chưa đủ xu — câu và bán cá thêm nhé');
          save();
        }, { img:A.rodArt(r.id), imgW:170, imgDraw:188, highlight:on,
             btnColor: on ? '#bfe6da' : owned ? TEAL : '#e09a12', btnText: on ? TEAL_D : '#fff',
             btnIcon: on ? 'icons/check' : owned ? 'icons/nav-fish' : 'icons/coin',
             sub: owned ? null : 'xu', price: owned ? 0 : r.price });
    });
    pager(pg.page, pg.pages, UI.pagerY, function (p) { ui.shopPage = p; });
  } else if (ui.shopTab === 'moi') {
    var pg2 = pageSlice(L.BAITS, ui.shopPage, perPage(3, 4)); ui.shopPage = pg2.page;
    pg2.items.forEach(function (b, i) {
      var n = b.pack ? (S.baits[b.id] || 0) : 0, on = S.bait === b.id;
      shopCard(y0 + i * 256, 240, b.name, b.desc,
        (b.pack ? 'Còn ' + n + ', gói ' + b.pack : 'Dùng mãi không hết') +
        (b.rare ? ', hiếm +' + Math.round(b.rare * 100) + '%' : '') +
        (b.bite ? ', cắn nhanh' : ''),
        b.pack ? fmt(b.price) : on ? 'Đang dùng' : 'Dùng mồi', function () {
          if (!b.pack) { S.bait = b.id; SND.play('tap'); }
          else if (L.buyBait(S, b.id)) { SND.play('coins'); toast('Mua ' + b.pack + ' ' + b.name); }
          else toast('Chưa đủ xu');
          save();
        }, { img:A.baitArt(b.id), highlight:on, btnColor: b.pack ? '#e09a12' : on ? '#bfe6da' : TEAL,
             btnText: !b.pack && on ? TEAL_D : '#fff', btnIcon: b.pack ? 'icons/coin' : on ? 'icons/check' : null,
             sub: b.pack ? 'xu / gói' : null, price: b.pack ? b.price : 0,
             btnDy: b.pack && n > 0 && !on ? -22 : 0 });
      if (b.pack && n > 0 && !on)
        btn(224, y0 + i * 256 + 168, 212, 56, 'Dùng mồi này', function () {
          S.bait = b.id; SND.play('tap'); save();
        }, { color: TEAL, size: 21 });
    });
    pager(pg2.page, pg2.pages, UI.pagerY, function (p) { ui.shopPage = p; });
  } else if (ui.shopTab === 'nang') {
    var pg4 = pageSlice(Object.keys(L.UPGRADES), ui.shopPage, perPage(3, 4)); ui.shopPage = pg4.page;
    pg4.items.forEach(function (key, i) {
      var u = L.UPGRADES[key], lv = S.upgrades[key], maxed = lv >= u.max;
      shopCard(y0 + i * 256, 240, u.name + '  · cấp ' + lv + '/' + u.max,
        maxed ? 'Đã tối đa rồi, xịn nhất bờ hồ!' : u.desc(lv),
        '',
        maxed ? 'TỐI ĐA' : fmt(u.prices[lv]), function () {
          if (L.buyUpgrade(S, key)) { SND.play('claim'); toast(u.name + ' lên cấp ' + S.upgrades[key]); }
          else toast(maxed ? 'Đã tối đa' : 'Chưa đủ xu');
          save();
        }, { img:'items/upgrade-' + key, disabled:maxed, reason: u.name + ' đã tối đa rồi', btnIcon: maxed ? 'icons/crown' : 'icons/coin', sub: maxed ? null : 'xu', price: maxed ? 0 : u.prices[lv] });
    });
    pager(pg4.page, pg4.pages, UI.pagerY, function (p) { ui.shopPage = p; });
  } else {
    var pg3 = pageSlice(L.CORNER, ui.shopPage, perPage(3, 4)); ui.shopPage = pg3.page;
    pg3.items.forEach(function (d, i) {
      var owned = S.corner.indexOf(d.id) >= 0, locked = S.level < d.level;
      shopCard(y0 + i * 256, 240, d.name,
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
    pager(pg3.page, pg3.pages, UI.pagerY, function (p) { ui.shopPage = p; });
  }
}

/* ---------------- Sổ sưu tầm ---------------- */
function setIcon(set) {
  if (set.loc !== undefined) return A.locBadge(L.LOCATIONS[set.loc].id);
  return { dem:'icons/moon', suthi:'v8/icons/legendary-fish', huyenthoai:'v8/frames/record-medal',
    tron72:'v8/icons/set-album', suthi7:'v8/icons/legendary-fish',
    huyenthoai7:'v8/frames/record-medal', tron84:'v8/icons/set-album', vang6:'icons/golden-fish', vang18:'icons/golden-fish',
    cauvong3:'icons/rainbow-fish', khung12:'v8/frames/record-medal',
    khung36:'v8/frames/record-medal', than12:'v8/icons/cat-toy' }[set.id] || 'v8/icons/set-album';
}
function drawCollectionSets() {
  var sets = L.collectionSets(S);
  var done = sets.filter(function (x) { return x.claimed; }).length;
  textIn('Đã nhận ' + done + '/' + L.COLLECTION_SETS.length + ' bộ',
    W / 2, UI.contentY + 18, UI.body, '#40544e', 'center', 640, 700);
  var pg = pageSlice(sets, ui.setPage, perPage(3, 4)); ui.setPage = pg.page;
  pg.items.forEach(function (it, i) {
    var y = UI.contentY + 48 + i * (240), set = it.set;
    card(UI.margin, y, contentW(), 224, it.claimed ? '#fff6df' : it.done ? '#dff6e8' : '#ffffff');
      c.save(); if (!it.done) c.globalAlpha = 0.75;
    A.drawImg(c, setIcon(set), 84, y + 104, 128, 128, { shadow:true });
    c.restore();
    if (it.claimed) A.icon(c, 'check', 132, y + 164, 50);
    /* v16: Trọn Bộ Hang Nước Ngầm 371px vừa cột 376, bóng thiếu nép phải */
    var setNameH = textBlock(set.name, 160, y + 14, 376, UI.body, INK, 'left', 900);
    var setDescH = textBlock(set.desc, 160, y + 18 + setNameH, 360, UI.caption, MUTED, 'left', 700);
    var setBarY = Math.max(y + 146, y + 26 + setNameH + setDescH);
    bar(160, setBarY, 220, 16, it.target ? it.have / it.target : 0,
      it.done ? '#f2b52e' : '#3fa9f5');
    txt(it.have + '/' + it.target, 392, setBarY + 8, UI.body, INK, 'left', 900);
    textIn(fmt(set.coins) + ' xu · ' + set.shells + ' sò · ' + set.exp + ' EXP', 160, setBarY + 42, UI.caption, '#8a5f08', 'left', 360, 700);
    /* loài còn thiếu: bóng cá thật, chạm để biết đi đâu */
    if (it.missing && it.missing.length) {
      it.missing.slice(0, 4).forEach(function (id, k) {
        var sp = L.SPECIES_BY_ID[id], x = 580 + (k % 2) * 80, yy = y + 44 + Math.floor(k / 2) * 60;
        A.pxRect(c, x - 36, yy - 24, 72, 48, '#2d7d94');
        A.pxFrame(c, x - 36, yy - 24, 72, 48, 8, 'rgba(74,52,28,.8)', 2);
        A.drawFish(c, sp, '', x, yy, 64, 1, T, { silhouette:'#0c1f2c', maxH:42, noShadow:true });
        buttons.push({ x:x - 36, y:yy - 24, w:72, h:48,
          label:'Loài thiếu ' + sp.id, o:{},
          cb:(function (s2) { return function () { modal = { type:'species', sp:s2 }; SND.play('paper'); }; })(sp) });
      });
      if (it.missing.length > 4)
        txt('+' + (it.missing.length - 4) + ' loài nữa', 620, y + 140, UI.caption, MUTED, 'center', 700);
    }
    var b = btn(516, y + 160, 164, 56, it.claimed ? 'Đã nhận' : it.done ? 'Nhận bộ' : 'Chưa đủ',
      function () {
        var r = L.claimSet(S, set.id);
        if (r.ok) claimFeedback(r, 'setDone', set.name);
      }, { color: it.done && !it.claimed ? '#f2b52e' : '#ffffff',
           textColor: it.done && !it.claimed ? '#6b4a05' : MUTED, size:21,
           disabled: !it.done || it.claimed,
           reason: it.claimed ? 'Bộ này nhận rồi' : 'Còn thiếu: ' + set.desc });
    b.label = 'Nhận bộ ' + set.id;
  });
  pager(pg.page, pg.pages, UI.pagerY, function (p) { ui.setPage = p; });
}
function drawCollection() {
  screenBg();
  var seen = L.achValue(S, 'species');
  heading('Sổ Sưu Tầm', seen + '/' + L.SPECIES.length + ' loài · ' + Math.round(seen / L.SPECIES.length * 100) + '%', 'nav-collection');
  tabs([['loai','Loài cá','nav-collection'],['quai','Thủy quái','v13/icons/thuy-quai'],['bo','Bộ sưu tầm','v8/icons/set-album']],
    ui.colTab, UI.tabsY, function (t) { ui.colTab = t; ui.colPage = 0; SND.play('paper'); });
  if (ui.colTab === 'bo') return drawCollectionSets();
  if (ui.colTab === 'quai') return drawMonsterBook();
  var loc = L.LOCATIONS[ui.colLoc];
  btn(UI.margin, UI.contentY, 76, 68, '‹', function () { ui.colLoc = (ui.colLoc + L.LOCATIONS.length - 1) % L.LOCATIONS.length; ui.colPage = 0; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38, icon:'icons/arrow-right', iconSize:52, iconFlip:true, iconOnly:true });
  card(108, UI.contentY, 504, 68);
  var locSeen = L.SPECIES.filter(function (s) {
    return s.loc === ui.colLoc && S.collection[s.id] && S.collection[s.id].n; }).length;
  /* v16: tên đầy đủ neo trái, sổ/cấp neo phải riêng — không chồng khóa */
  textIn(loc.name, 128, UI.contentY + 34, UI.label, INK, 'left', 360, 900);
  if (L.locUnlocked(S, ui.colLoc))
    textIn(locSeen + '/12 loài', 600, UI.contentY + 34, UI.body, MUTED, 'right', 164, 800);
  else {
    A.icon(c, 'lock', 496, UI.contentY + 34, 44);
    textIn('Cấp ' + loc.level, 596, UI.contentY + 34, UI.body, MUTED, 'right', 80, 800);
  }
  btn(624, UI.contentY, 76, 68, '›', function () { ui.colLoc = (ui.colLoc + 1) % L.LOCATIONS.length; ui.colPage = 0; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38, icon:'icons/arrow-right', iconSize:52, iconOnly:true });
  /* Lọc tại nơi (đợt 15): số thật của chính nơi này, thứ tự ô giữ
     nguyên bảng loài (Thường trước, Huyền Thoại cuối). Hàng lọc lấy
     46px nên thẻ thấp hơn 10px, lưới 4 hàng vẫn trên thanh điều hướng. */
  var col = L.collectionList(S, ui.colLoc, ui.colFilter);
  ui.colFilter = col.filter;
  tabs([['all','Tất cả ' + col.total],['missing','Còn thiếu ' + col.missing],
        ['seen','Đã gặp ' + col.seen]], ui.colFilter, UI.contentY + 84,
    function (t) { ui.colFilter = t; ui.colPage = 0; SND.play('paper'); },
    { h:56, noIcons:true, oneRow:true, labelPrefix:'Lọc sổ cá: ' });
  if (!col.items.length) {
    var ey2 = UI.contentY + 180 + Math.max(0, (UI.bottom - UI.contentY - 440) / 2); card(70, ey2, W - 140, 260, '#ffffff');
    A.drawImg(c, 'v8/icons/set-album', W / 2, ey2 + 80, 100, 100, { shadow:true });
    textIn(ui.colFilter === 'missing' ? 'Trọn 12 loài ở ' + loc.name + ' rồi!'
        : 'Chưa gặp loài nào ở ' + loc.name,
      W / 2, ey2 + 166, UI.label, INK, 'center', W - 190, 900);
    textIn(ui.colFilter === 'missing' ? 'Đổi nơi ở hàng trên để săn tiếp nhé'
        : L.locUnlocked(S, ui.colLoc) ? 'Ra câu ở đây là sổ có dòng đầu tiên'
        : loc.name + ' mở ở cấp ' + loc.level,
      W / 2, ey2 + 212, UI.caption, MUTED, 'center', W - 190, 700);
    return;
  }
  var pinnedId = V8().pinnedSpecies;
  var colPg = pageSlice(col.items, ui.colPage, perPage(6, 8)); ui.colPage = colPg.page;
  colPg.items.forEach(function (sp, i) {
    var x = 20 + (i % 2) * 348, y = UI.contentY + 156 + Math.floor(i / 2) * (tallExtra() ? 220 : 200);
    var rec = S.collection[sp.id], got = rec && rec.n > 0, isPin = pinnedId === sp.id;
    card(x, y, 332, tallExtra() ? 204 : 184, got ? '#ffffff' : 'rgba(226,238,242,.92)');
    if (isPin) A.pxFrame(c, x + 2, y + 2, 328, tallExtra() ? 200 : 180, 17, '#c99032', 4);
    waterInset(x + 16, y + 14, 300, tallExtra() ? 112 : 96, loc.id, !got);
    c.save(); A.rr(c, x + 16, y + 14, 300, tallExtra() ? 112 : 96, 16); c.clip();
    A.drawFish(c, sp, '', x + 166, y + (tallExtra() ? 70 : 62) + Math.sin(T * 2 + i * 1.7) * 4, 252, 1, T,
      got ? { phase:i, maxH:tallExtra() ? 100 : 86 } : { silhouette:'#0c1f2c', phase:i, maxH:tallExtra() ? 100 : 86 });
    c.restore();
    if (sp.night) A.icon(c, 'moon', x + 292, y + 36, 40, { shadow:true });
    if (isPin) {   /* biển ghim pixel cứng, đọc được cả khi bóng cá tối */
      c.fillStyle = '#e09a12'; A.rr(c, x + 12, y + 10, 96, 38, 8); c.fill();
      A.pxFrame(c, x + 13, y + 11, 94, 36, 7, 'rgba(90,55,10,.85)', 2);
      A.icon(c, 'location', x + 32, y + 29, 32);
      txt('GHIM', x + 72, y + 29, UI.caption, '#ffffff', 'center', 900);
    }
    if (got) {
      textIn(sp.name, x + 166, y + (tallExtra() ? 148 : 132), UI.body, INK, 'center', 312, 900);
      textIn(L.RARITIES[sp.rarity].name + ' x' + rec.n + ' · ' + rec.best + ' cm',
        x + 166, y + (tallExtra() ? 182 : 166), UI.caption, MUTED, 'center', 300, 700);
    } else {
      txt('? ? ?', x + 166, y + (tallExtra() ? 148 : 132), UI.label, MUTED, 'center', 900);
      textIn(L.RARITIES[sp.rarity].name + (sp.night ? ' · đêm' : ''),
        x + 166, y + (tallExtra() ? 182 : 166), UI.caption, MUTED, 'center', 300, 700);
    }
    buttons.push({ x:x, y:y, w:332, h:tallExtra() ? 204 : 184,
      label: got ? sp.name : 'Loài chưa gặp ' + sp.id, o:{},
      cb:(function (s2) { return function () { modal = { type:'species', sp:s2 }; }; })(sp) });
  });
  pager(colPg.page, colPg.pages, UI.pagerY, function (p) { ui.colPage = p; SND.play('paper'); });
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
  card(UI.margin, y, contentW(), h, claimed ? 'rgba(226,238,242,.9)' : done ? '#dff6e8' : '#ffffff');
  A.drawImg(c, iconPath.indexOf('/') >= 0 ? iconPath : 'icons/' + iconPath,
    68, y + h / 2, 76, 76, { shadow:true });
  if (claimed) A.icon(c, 'check', 100, y + h - 28, 40);
  var tx = 120, tw = 380;
  var goalH = wrapLines(text, tw, UI.body, 900).length * textH(UI.body) + 32 +
    wrapLines(reward, tw, UI.caption, 700).length * textH(UI.caption);
  var cy = y + Math.max(10, (h - goalH) / 2);
  cy += textBlock(text, tx, cy, tw, UI.body, INK, 'left', 900) + 4;
  bar(tx, cy + 4, 196, 14, target ? progress / target : 0, done ? '#2ecc8f' : '#3fa9f5');
  textIn(progressText, tx + 212, cy + 11, UI.caption, INK, 'left', 180, 800);
  textBlock(reward, tx, cy + 28, tw, UI.caption, '#8a5f08', 'left', 700);
  var b = btn(516, y + h / 2 - 36, 180, 72, claimed ? 'Đã nhận' : done ? 'Nhận' : 'Chưa xong', cb,
    { color:done && !claimed ? '#2ecc8f' : '#ffffff',
      textColor:done && !claimed ? '#fff' : MUTED, size:UI.body,
      disabled:!done || claimed,
      reason:claimed ? 'Thưởng này nhận rồi' : 'Chưa xong: ' + text,
      icon:done && !claimed ? 'icons/gift' : claimed ? 'icons/check' : 'icons/clock', iconSize:40 });
  if (label) b.label = label;
  if (done && !claimed) rewardMark(UI.margin, y, contentW(), h);
  return b;
}
function drawToday(y0) {
  var rw = questRewards();
  tabs([['tin','Tin hôm nay'],['viec','Việc hôm nay']], ui.todayPage ? 'viec' : 'tin', y0,
    function (t) {
      ui.todayPage = t === 'viec' ? 1 : 0;
      var r = questRewards();
      if (t === 'viec' && r.daily.length) ui.todayQuestPage = rewardPage(r.daily, questPer());
      SND.play('tap');
    },
    { h:56, noIcons:true, oneRow:true,
      badges:{ tin:rw.tin, viec:rw.daily.length } });
  y0 += 72;
  if (ui.todayPage) {
    var readyQ = L.questList(S).filter(function (q) { return q.done && !q.claimed; });
    txt('Việc hôm nay', UI.margin, y0 + 24, UI.label, '#123f4c', 'left', 900);
    if (readyQ.length > 1)
      btn(396, y0, 304, 56, 'Nhận hết ' + readyQ.length + ' thưởng', function () {
        var lv = S.level, coins = 0;
        readyQ.forEach(function (q) { if (L.claimQuest(S, q.q.id)) coins += q.q.coins; });
        dropBadgeCache();
        checkLevel(lv); SND.play('claim'); burst(W / 2, y0 + 160, 'spark', 26);
        toast('Nhận hết: +' + fmt(coins) + ' xu'); save(true);
      }, { color:'#2ecc8f', size:UI.caption, icon:'icons/gift', iconSize:40 });
    var qpg = pageSlice(L.questList(S), ui.todayQuestPage || 0, questPer()); ui.todayQuestPage = qpg.page;
    qpg.items.forEach(function (it, i) {
      goalRow(y0 + 72 + i * 168, 152,
        { catch:'fish', rare:'golden-fish', sell:'coin-pouch', cast:'nav-fish', pet:'cat',
          feed:'food-bowl', coins:'coin', tank:'nav-tank' }[it.q.id] || 'nav-quests',
        it.q.text, it.progress, it.q.target, fmt(it.progress) + '/' + fmt(it.q.target),
        rewardText(it.q.coins, 0, it.q.exp), it.done, it.claimed, function () {
          var lv = S.level;
          if (L.claimQuest(S, it.q.id)) { dropBadgeCache(); checkLevel(lv); SND.play('claim');
            burst(600, y0 + 140 + i * 168, 'spark', 16);
            toast('+' + fmt(it.q.coins) + ' xu, +' + it.q.exp + ' EXP'); }
          save();
        });
    });
    pager(qpg.page, qpg.pages, UI.pagerY, function (p) { ui.todayQuestPage = p; },
      { badges:pagerBadges(rw.daily, qpg.page, questPer()) });
    return;
  }
  /* Manh mối cá quý */
  var ci = L.clueInfo(S, env());
  card(UI.margin, y0, contentW(), 224, ci.done ? '#dff6e8' : '#ffffff');
  A.drawImg(c, 'v8/icons/clue', 66, y0 + 38, 68, 68, { shadow:true });
  txt('MANH MỐI CÁ QUÝ', 112, y0 + 34, UI.caption, '#8a5a12', 'left', 900);
  if (!ci.clue) {
    textBlock(ci.text, 112, y0 + 64, 556, UI.body, INK, 'left', 800);
    textIn('Mỗi ngày một tin — đúng lúc dễ ra gấp 3',
      112, y0 + 184, UI.caption, MUTED, 'left', 556, 700);
  } else {
    waterInset(36, y0 + 76, 136, 104, L.LOCATIONS[ci.loc].id, ci.species.rarity >= 3);
    c.save(); A.rr(c, 36, y0 + 76, 136, 104, 14); c.clip();
    A.drawFish(c, ci.species, '', 104, y0 + 128, 124, 1, T,
      ci.missing ? { silhouette:'#0c1f2c', maxH:92 } : { phase:ci.species.index, maxH:92 });
    c.restore();
    textBlock(ci.species.name, 186, y0 + 60, 344, UI.label, INK, 'left', 900);
    textIn(L.LOCATIONS[ci.loc].name + ' · ' + ci.conditionName,
      188, y0 + 132, UI.caption, TEAL_D, 'left', 340, 800);
    textIn(ci.done ? 'Bắt được rồi! Nhận thưởng nào'
        : ci.conditionNow ? 'Đúng lúc rồi — dễ ra gấp 3!'
        : 'Câu tay đúng lúc dễ ra gấp 3',
      /* v12 QA: câu xong manh mối dài 365px, cột cũ 354 làm nó rớt
         2 dòng đè dòng nơi/thưởng; nút Nhận nằm trên nên dòng này
         được rộng hơn, hai câu còn lại vốn vừa 354. */
      188, y0 + 164, UI.caption, ci.done || ci.conditionNow ? '#0a6e61' : MUTED,
      'left', ci.done ? 380 : 354, 700);
    textIn(rewardText(ci.clue.coins, ci.clue.shells, ci.clue.exp).replace('vỏ sò','sò'),
      184, y0 + 200, UI.caption, '#8a5f08', 'left', 348, 700);
    if (ci.done) {
      var cb1 = btn(532, y0 + 76, 164, 72, 'Nhận', function () {
        var r = L.claimClue(S, Date.now(), Math.random);
        if (r.ok) claimFeedback(r, 'clueDone', 'Manh mối xong'); else toast(r.why);
      }, { color:'#2ecc8f', size:26, icon:'icons/gift', iconSize:52 });
      cb1.label = 'Nhận thưởng manh mối';
    } else {
      var go = btn(532, y0 + 64, 164, 64, S.loc === ci.loc ? 'Ra câu' : 'Đến đó', function () {
        travelTo(ci.loc, ci.conditionNow ? ' — manh mối đang đúng lúc!' : ' — chờ ' + ci.conditionName);
      }, { size:23, icon:'icons/location', iconSize:46 });
      go.label = 'Đi theo manh mối';
      var rr = btn(532, y0 + 144, 164, 64, 'Đổi tin (' + ci.rerollsLeft + ')', function () {
        var r = L.rerollClue(S, Date.now(), Math.random);
        if (r.ok) { SND.play('clue'); toast('Bờ nước có tin mới'); }
        else { SND.play('denied'); toast(r.why); }
        save();
      }, { color:'#ffffff', textColor:TEAL_D, size:20 });
      rr.label = 'Đổi manh mối';
    }
  }
  if (ci.done) rewardMark(UI.margin, y0, contentW(), 224);
  /* Thử thách cá nhân */
  var ch = L.challengeInfo(S), cy = y0 + 248;
  if (ch) {
    var pText = ch.kind === 'big'
      ? (ch.progress ? '+' + Math.round((ch.progress - 1) * 100) + '%' : 'chưa có') +
        ' / +' + Math.round((ch.target - 1) * 100) + '%'
      : ch.progress + '/' + ch.target;
    var prog = ch.kind === 'big' ? Math.max(0, (ch.progress - 1) / (ch.target - 1)) : ch.progress / ch.target;
    txt('THỬ THÁCH CỦA BẠN', UI.margin, cy + 18, UI.caption, '#8a5a12', 'left', 900);
    goalRow(cy + 44, 228, 'v8/icons/streak-flame', ch.text,
      L.clamp(prog, 0, 1), 1, pText,
      rewardText(ch.reward.coins, ch.reward.shells, ch.reward.exp), ch.done, ch.claimed, function () {
        var r = L.claimChallenge(S, Date.now());
        if (r.ok) claimFeedback(r, 'claim', 'Thử thách xong'); else toast(r.why);
      }, 'Nhận thử thách ngày');
  }
  var qs = L.questList(S), doneQ = qs.filter(function (q) { return q.done; }).length;
  infoRow(UI.margin, y0 + 540, contentW(), 116, 'nav-quests', 'Việc hôm nay',
    doneQ + '/' + qs.length + ' việc đã xong', null, { titleSize:UI.label });
  if (tallExtra()) {
    var wk = L.weeklyList(S), wkDone = wk.filter(function (x) { return x.done; }).length;
    infoRow(UI.margin, y0 + 672, contentW(), 104, 'v8/icons/weekly', 'Tuần lễ bờ nước',
      wkDone + '/' + wk.length + ' mục đã xong', null, { titleSize:UI.body });
    btn(476, y0 + 690, 204, 68, 'Xem tuần', function () {
      ui.questTab = 'tuan'; ui.weekTab = 'tuan'; SND.play('tap');
    }, { size:UI.body });
    var ord = V8().orders, ordReady = ord.filter(function (o) { return L.orderProgress(S, o).ready; }).length;
    infoRow(UI.margin, y0 + 788, contentW(), 104, 'v8/icons/order-scroll', 'Đơn làng',
      ordReady ? ordReady + ' đơn đã đủ cá trong giỏ' : ord.length + ' đơn đang chờ cá', null, { titleSize:UI.body });
    btn(476, y0 + 806, 204, 68, 'Xem đơn', function () {
      ui.questTab = 'don'; SND.play('tap');
    }, { size:UI.body });
  }
  btn(476, y0 + 564, 204, 68, 'Xem việc', function () {
    ui.todayPage = 1;
    var r = questRewards();
    if (r.daily.length) ui.todayQuestPage = rewardPage(r.daily, questPer());
    SND.play('tap');
  },
    { size:UI.body });
}
function drawOrders(y0) {
  var v = V8(), rep = L.reputationInfo(S);
  var rerolls = Math.max(0, rep.rerollsPerDay - v.rerolls);
  card(UI.margin, y0, contentW(), 116, '#fff6df');
  A.drawImg(c, 'v8/props/order-board', 80, y0 + 58, 100, 96, { shadow:true });
  textIn(rep.name, 144, y0 + 32, UI.body, INK, 'left', 340, 900);
  textIn('Cấp ' + rep.level + ' · ' + rep.points +
      (rep.nextAt ? '/' + rep.nextAt + ' điểm' : ' điểm · tối đa'),
    144, y0 + 68, UI.caption, MUTED, 'left', 340, 700);
  bar(144, y0 + 92, 180, 14,
    rep.nextAt ? rep.points / rep.nextAt : 1, '#f2b52e');
  textIn(rerolls + ' lượt đổi', 340, y0 + 99, UI.caption, MUTED, 'left', 144, 700);
  /* Cửa vào Sổ Khách Quý ngay cạnh bảng đơn (vỏ sò đã có trên HUD):
     số trang đã xong + chấm đỏ khi có thưởng, chấm vàng khi có cá góp. */
  var gs9 = guestSummary(), rw = questRewards();
  var gb9 = btn(500, y0 + 14, 184, 88, 'Khách Quý', function () {
    SND.play('paper');
    var r = questRewards();
    openGuests(null, r.guestCount ? guestRewardPage(r) : 0);
  }, { color:'#e09a12', size:24, icon:'v8/icons/legendary-fish', iconSize:56,
       sub: gs9.claimable ? 'Có thưởng!'
         : gs9.repeat ? 'Khách đang ghé'
         : 'Sổ ' + gs9.claimed + '/8' });
  gb9.label = 'Sổ Khách Quý';
  if (rw.guestCount) rewardBadge(682, y0 + 14, rw.guestCount);
  else if (gs9.readySlots) A.circ(c, 682, y0 + 14, 11, '#f2b52e');
  var orders = v.orders, opg = pageSlice(orders, ui.orderPage, perPage(2, 3)); ui.orderPage = opg.page;
  opg.items.forEach(function (o, ii) {
    var i = opg.start + ii, y = y0 + 124 + ii * (tallExtra() ? 288 : 336), pr = L.orderProgress(S, o);
    var cand = L.orderCandidates(S, o).slice(0, o.qty);
    var precious = !o.variant && cand.some(function (idx) { return !!S.basket[idx].variant; });
    card(UI.margin, y, contentW(), tallExtra() ? 272 : 320, pr.ready ? '#dff6e8' : '#ffffff');
    A.texture(c, 'wood-light', 36, y + 16, 144, tallExtra() ? 160 : 184, 18, 'rgba(255,246,225,.42)');
    A.pxFrame(c, 37, y + 17, 142, tallExtra() ? 158 : 182, 17, 'rgba(74,52,28,.8)', 3);
    A.drawImg(c, CLIENT_PORTRAIT[o.client] || 'v8/portraits/ong-ba', 108, y + (tallExtra() ? 96 : 108), 152, 152);
    textIn(o.client, 200, y + 32, UI.caption, '#8a5a12', 'left', 480, 900);
    var progY = y + 56 + textBlock(L.orderText(o), 200, y + 56, 480, UI.body, INK, 'left', 900) + 16;
    for (var k = 0; k < o.qty; k++) {
      var sx = 224 + k * 56;
      A.circ(c, sx, progY, 21, k < pr.have ? '#0e8f7d' : 'rgba(122,90,54,.25)');
      A.icon(c, k < pr.have ? 'check' : 'fish', sx, progY, 34);
    }
    txt(pr.have + '/' + pr.need + ' trong giỏ', 224 + o.qty * 56, progY, UI.caption,
      pr.ready ? '#0a6e61' : MUTED, 'left', 800);
    if (precious && pr.ready)
      textIn('Chú ý: có cá Vàng/Cầu Vồng!', 200, progY + 36, UI.caption, '#c94a4a', 'left', 480, 700);
    else
      textIn('Khoảng ' + fmt(o.estimate) + ' xu · +' + (o.shells + rep.shellBonus) +
        ' vỏ sò', 200, progY + 36, UI.caption, '#8a5f08', 'left', 480, 700);
    textIn('+' + o.rep + ' uy tín · +' + o.exp + ' EXP', 200, progY + 70, UI.caption, MUTED, 'left', 480, 700);
    var db = btn(36, y + (tallExtra() ? 204 : 252), 212, 56, pr.ready ? 'Giao đơn' : 'Chưa đủ cá', function () {
      var r = L.deliverOrder(S, o.id, Date.now(), Math.random);
      if (!r.ok) { SND.play('denied'); toast(r.why); return; }
      dropRecordCache();
      if (r.repLevelUp) {
        dropBadgeCache();
        SND.play('reputation');
        modal = { type:'reputation', rep:r.reputation, order:r, at:T };
        if (r.levelUps) levelUpToast();
        save(true);
      } else claimFeedback(r, 'orderDone', 'Giao đơn xong');
    }, { color: pr.ready ? '#2ecc8f' : '#ffffff', textColor: pr.ready ? '#fff' : MUTED,
         size:23, disabled: !pr.ready, reason: 'Cá cho đơn phải nằm trong giỏ: ' + L.orderText(o),
         icon:'v8/icons/order-crate', iconSize:50 });
    db.label = 'Giao đơn ' + (i + 1) + ': ' + L.orderText(o);
    var gb = btn(264, y + (tallExtra() ? 204 : 252), 212, 56, S.loc === o.loc ? 'Đang ở đây' : 'Đi câu',
      function () { travelTo(o.loc, ' — ' + L.orderText(o)); },
      { color:'#1d86c9', size:19 });
    gb.label = 'Đến câu cho đơn ' + (i + 1);
    var rb = btn(492, y + (tallExtra() ? 204 : 252), 192, 56, 'Đổi đơn', function () {
      var r = L.rerollOrder(S, o.id, Date.now(), Math.random);
      if (r.ok) { SND.play('orderNew'); toast('Có đơn mới trên bảng'); }
      else { SND.play('denied'); toast(r.why); }
      save();
    }, { color:'#ffffff', textColor:TEAL_D, size:19 });
    rb.label = 'Đổi đơn ' + (i + 1);
    if (pr.ready) rewardMark(UI.margin, y, contentW(), tallExtra() ? 272 : 320);
  });
  if (orders.length < 4 && opg.pages <= 1)
    textIn('Cấp 4 mở ô đơn thứ tư', W / 2, y0 + 132 + orders.length * 336 + 24,
      UI.caption, '#40544e', 'center', 640, 700);
  pager(opg.page, opg.pages, UI.pagerY, function (p) { ui.orderPage = p; },
    { badges:pagerBadges(rw.orders, opg.page, perPage(2, 3)) });
}
function drawWeeklySeason(y0) {
  var v = V8(), w = v.weekly;
  var rw = questRewards();
  tabs([['tuan','Tuần lễ'],['mua','Mùa bờ nước']], ui.weekTab, y0,
    function (t) {
      ui.weekTab = t;
      var r = questRewards();
      ui.weekPage = t === 'mua' ? rewardPage(r.season, perPage(1, 2)) : rewardPage(r.weekly, perPage(2, 3));
      SND.play('tap');
    },
    { h:56, noIcons:true, oneRow:true,
      badges:{ tuan:rw.weekly.length, mua:rw.season.length } });
  var metricIcon = { featuredFish:'v8/icons/weekly', catch:'fish', cast:'nav-fish', rare:'golden-fish',
    clue:'v8/icons/clue', orders:'v8/icons/order-scroll', sell:'coin-pouch', coins:'coin',
    craft:'v8/icons/workshop', pet:'cat', feed:'food-bowl', tank:'nav-tank', net:'net',
    catGift:'v8/icons/mochi-gift', exhibition:'v8/icons/exhibition', seasonFish:'fish',
    nightFish:'moon', challenge:'v8/icons/streak-flame', guest:'v8/icons/legendary-fish' };
  var y = y0 + 72;
  if (ui.weekTab === 'mua') {
    var se = L.seasonInfo(S); if (!se) return;
    card(UI.margin, y, contentW(), 248, '#ffffff');
    var branch = { xuan:'v8/season/blossom-branch', ha:'v8/season/lantern-garland',
                   thu:'v8/season/autumn-branch', dong:'v8/season/pine-snow' }[se.id];
    A.drawImg(c, branch, 596, y + 70, 220, 160);
    A.drawImg(c, SEASON_ICON[se.id], 82, y + 70, 104, 104, { shadow:true });
    txt(se.name, 148, y + 48, UI.title, INK, 'left', 900);
    textIn(se.locations.map(function (l) { return l.name; }).join(' + ') + ' đẹp nhất',
      148, y + 96, UI.caption, TEAL_D, 'left', 360, 700);
    textBlock(se.desc + '. Loài của mùa dễ gặp gấp đôi ở mọi nơi đã mở, không loài nào bị khóa theo mùa.',
      44, y + 128, 632, UI.caption, MUTED, 'left', 700);
    var mine = se.species.filter(function (x) { return x.unlocked; });
    var cur = mine.filter(function (x) { return x.loc === S.loc; })[0] || mine[mine.length - 1];
    if (cur) {
      card(UI.margin, y + 264, contentW(), 160, '#fff6df');
      waterInset(36, y + 280, 210, 128, L.LOCATIONS[cur.loc].id);
      c.save(); A.rr(c, 36, y + 280, 210, 128, 16); c.clip();
      A.drawFish(c, cur.species, '', 141, y + 344, 190, 1, T, { phase:cur.species.index, maxH:112 });
      c.restore();
      txt('LOÀI CỦA MÙA', 270, y + 292, UI.caption, '#8a5a12', 'left', 900);
      var seNameH = textBlock(cur.species.name, 270, y + 310, 264, UI.body, INK, 'left', 900);
      textBlock(L.LOCATIONS[cur.loc].name + ' · ' + L.RARITIES[cur.species.rarity].name +
          (cur.species.night ? ' · cá đêm' : ''),
        270, y + 314 + seNameH, 264, UI.caption, MUTED, 'left', 700);
      btn(548, y + 310, 152, 68, 'Đi câu', function () {
        travelTo(cur.loc, ' — ' + se.name.toLowerCase());
      }, { size:24, icon:'icons/nav-fish', iconSize:54 });
    }
    var spg = pageSlice(L.seasonList(S), ui.weekPage, perPage(1, 2)); ui.weekPage = spg.page;
    spg.items.forEach(function (it, i) {
      goalRow(y + 440 + i * 200, 184, metricIcon[it.goal.metric] || SEASON_ICON[se.id],
        it.goal.text, it.progress, it.goal.target,
        fmt(it.progress) + '/' + fmt(it.goal.target),
        rewardText(it.reward.coins, it.reward.shells, it.reward.exp), it.done, it.claimed, function () {
          var r = L.claimSeason(S, it.goal.id);
          if (r.ok) claimFeedback(r, 'seasonDone', se.name);
        }, 'Nhận mùa ' + it.goal.id);
    });
    pager(spg.page, spg.pages, UI.pagerY, function (p) { ui.weekPage = p; },
      { badges:pagerBadges(rw.season, spg.page, perPage(1, 2)) });
    return;
  }
  card(UI.margin, y, contentW(), 240, '#fff6df');
  A.drawImg(c, 'v8/icons/weekly', 82, y + 64, 100, 100, { shadow:true });
  txt('TUẦN LỄ BỜ NƯỚC', 148, y + 36, UI.caption, '#8a5a12', 'left', 900);
  if (w.featured >= 0 && w.species) {
    var sp = L.SPECIES_BY_ID[w.species];
    textBlock(L.LOCATIONS[w.featured].name + ' là nơi của tuần', 148, y + 58, 332, UI.label, INK, 'left', 900);
    textBlock('Cá hiếm hơn, cắn nhanh, đơn +1 vỏ sò. Loài tuần: ' + sp.name + '.',
      44, y + 160, 436, UI.caption, MUTED, 'left', 700);
    waterInset(500, y + 16, 184, 136, L.LOCATIONS[w.featured].id);
    c.save(); A.rr(c, 500, y + 16, 184, 136, 16); c.clip();
    A.drawFish(c, sp, '', 592, y + 84, 168, 1, T, { phase:sp.index, maxH:120 });
    c.restore();
    A.drawImg(c, 'v8/map/flag-featured', 514, y + 30, 56, 60);
    var gb = btn(500, y + 164, 184, 60, 'Đi câu ngay', function () {
      travelTo(w.featured, ' — nơi của tuần này');
    }, { size:20 });
    gb.label = 'Đến nơi của tuần';
  }
  var wpg = pageSlice(L.weeklyList(S), ui.weekPage, perPage(2, 3)); ui.weekPage = wpg.page;
  wpg.items.forEach(function (it, i) {
    goalRow(y + 256 + i * 200, 184, metricIcon[it.goal.metric] || 'nav-quests',
      it.goal.text, it.progress, it.goal.target,
      fmt(it.progress) + '/' + fmt(it.goal.target),
      rewardText(it.goal.coins, it.goal.shells, it.goal.exp), it.done, it.claimed, function () {
        var r = L.claimWeekly(S, it.goal.id);
        if (r.ok) claimFeedback(r, 'weeklyDone', 'Tuần lễ');
      }, 'Nhận tuần ' + it.goal.id);
  });
  pager(wpg.page, wpg.pages, UI.pagerY, function (p) { ui.weekPage = p; },
    { badges:pagerBadges(rw.weekly, wpg.page, perPage(2, 3)) });
}

/* ---------------- Nhiệm vụ / thành tựu / thống kê ---------------- */
function drawQuests() {
  screenBg();
  heading('Nhiệm Vụ', null, 'nav-quests');
  /* Cửa vào đời sống làng ngay trên đầu màn: năm tab cũ giữ nguyên
     từng pixel (tab thứ sáu là cắt chữ font pixel), thư mới chỉ là
     một chấm đếm ở đây, không bao giờ tự nhảy popup. */
  var villageBtn = btn(468, UI.headerY + 6, 216, 64, 'Chuyện làng', function () {
    SND.play('paper'); openVillage('ngay');
  }, { color:'#e09a12', size:23, icon:'v8/icons/morning-market', iconSize:54 });
  villageBtn.label = 'Chuyện làng hôm nay';
  if (L.unreadLetters(S)) {
    A.circ(c, 684, UI.headerY + 8, 17, '#e83a3a');
    txt('' + L.unreadLetters(S), 684, UI.headerY + 8, UI.caption, '#fff', 'center', 900);
  }
  var rw = questRewards();
  tabs([['ngay','Hôm nay','calendar'],['don','Đơn làng','v8/icons/order-scroll'],
        ['tuan','Tuần','v8/icons/weekly'],['thanhtuu','Thành tựu','trophy'],['thongke','Thống kê','stats']],
    ui.questTab, UI.tabsY, function (t) {
      ui.weekPage = 0; routeQuestTab(t); SND.play('tap');
    }, { badges:{ ngay:rw.ngay, don:rw.don, tuan:rw.tuan,
                  thanhtuu:rw.ach.length } });
  var y0 = UI.contentY;
  if (ui.questTab === 'ngay') drawToday(y0);
  else if (ui.questTab === 'don') drawOrders(y0);
  else if (ui.questTab === 'tuan') drawWeeklySeason(y0);
  else if (ui.questTab === 'thanhtuu') {
    var pg = pageSlice(L.ACHIEVEMENTS, ui.achPage, perPage(4, 5)); ui.achPage = pg.page;
    var readyA = L.ACHIEVEMENTS.filter(function (a) {
      return S.claimedAch.indexOf(a.id) < 0 && L.achValue(S, a.key) >= a.target; });
    if (readyA.length > 1)
      btn(396, y0, 304, 56, 'Nhận hết ' + readyA.length + ' thưởng', function () {
        var coins = 0, shells = 0;
        readyA.forEach(function (a) { if (L.claimAch(S, a.id)) { coins += a.coins; shells += a.shells || 0; } });
        dropBadgeCache();
        SND.play('claim'); burst(W / 2, y0 + 120, 'spark', 26);
        toast('Nhận hết: ' + rewardText(coins, shells, 0)); save(true);
      }, { color:'#f2b52e', textColor:'#6b4a05', size: 22, icon:'icons/gift', iconSize:44 });
    txt('Đã nhận ' + S.claimedAch.length + '/' + L.ACHIEVEMENTS.length + ' thành tựu',
      readyA.length > 1 ? UI.margin : W / 2, y0 + 28, UI.caption, MUTED, readyA.length > 1 ? 'left' : 'center', 800);
    pg.items.forEach(function (a, i) {
      var y = y0 + 64 + i * 180, v = L.achValue(S, a.key);
      var done = v >= a.target, claimed = S.claimedAch.indexOf(a.id) >= 0;
      card(UI.margin, y, contentW(), 168, claimed ? '#fff6df' : done ? '#dff6e8' : '#ffffff');
      var aIcon = { gold:'golden-fish', rain:'rainbow-fish', leg:'v8/icons/legendary-fish', tank5:'nav-tank',
        breed:'v8/icons/fish-gen', cat:'cat', rich:'coin-pouch', o10:'v8/icons/order-scroll',
        o60:'v8/icons/order-crate', rep55:'v8/icons/reputation', set4:'v8/icons/set-album',
        set12:'v8/icons/set-album', craft15:'v8/icons/workshop', clue5:'v8/icons/clue',
        clue25:'v8/icons/clue', gift10:'v8/icons/mochi-gift', tank350:'v8/icons/exhibition',
        exh8:'v8/icons/exhibition', week12:'v8/icons/weekly', gen3:'v8/icons/fish-gen',
        season3:'v8/icons/season-blossom', guest4:'v8/icons/legendary-fish',
        guest8:'v8/props/moon-pearl' }[a.id] ||
        (a.key === 'species' ? 'nav-collection' : a.key === 'level' ? 'title-medal' : 'trophy');
      A.drawImg(c, aIcon.indexOf('/') >= 0 ? aIcon : 'icons/' + aIcon, 74, y + 84, 86, 86, { shadow:true });
      if (!done) A.icon(c, 'lock', 106, y + 126, 42);
      else if (!claimed) A.icon(c, 'gift', 106, y + 126, 48);
      textBlock(a.name, 128, y + 14, 392, UI.body, INK, 'left', 900);
      textIn(a.text, 128, y + 78, UI.caption, MUTED, 'left', 404, 700);
      textIn(rewardText(a.coins, a.shells || 0, 0), 128, y + 112, UI.caption, '#8a5f08', 'left', 392, 800);
      bar(128, y + 136, 196, 14, v / a.target, done ? '#f2b52e' : '#3fa9f5');
      textIn(fmt(Math.min(v, a.target)) + '/' + fmt(a.target), 340, y + 143, UI.caption, MUTED, 'left', 180, 800);
      btn(536, y + 48, 160, 72, claimed ? 'Đã nhận' : done ? 'Nhận' : 'Đang làm', function () {
        if (L.claimAch(S, a.id)) { dropBadgeCache(); SND.play('claim'); burst(600, y + 70, 'spark', 18); toast(a.name + ' · ' + rewardText(a.coins, a.shells || 0, 0)); }
        save();
      }, { color: done && !claimed ? '#f2b52e' : '#ffffff',
           textColor: done && !claimed ? '#6b4a05' : MUTED, size: 23, disabled: !done || claimed, reason: claimed ? 'Thành tựu này nhận rồi' : 'Chưa xong: ' + a.text, icon: done && !claimed ? 'icons/gift' : claimed ? 'icons/check' : null, iconSize:46 });
      if (done && !claimed) rewardMark(UI.margin, y, contentW(), 168);
    });
    pager(pg.page, pg.pages, UI.pagerY, function (p) { ui.achPage = p; },
      { badges:pagerBadges(rw.ach, pg.page, perPage(4, 5)) });
  } else {
    var st = S.stats, mins = Math.floor(S.playSeconds / 60);
    var rows = [
      ['nav-fish','Tổng cá đã câu', fmt(st.caught)], ['net','Cá từ lưới', fmt(st.netFish)],
      ['nav-collection','Loài đã gặp', L.achValue(S, 'species') + '/' + L.SPECIES.length],
      ['crown','Cá hiếm nhất', st.bestName ? (PF.measure(st.bestName + ' (' + L.RARITIES[st.bestRarity].name + ')', 20, 900) <= 392 ? st.bestName + ' (' + L.RARITIES[st.bestRarity].name + ')' : st.bestName) : 'Chưa có'],
      ['ruler','Con to nhất', st.biggest ? (PF.measure(st.biggestName + ' · ' + st.biggest + ' cm', 20, 900) <= 410 ? st.biggestName + ' · ' + st.biggest + ' cm' : st.biggest + ' cm') : 'Chưa có'],
      ['golden-fish','Cá Vàng / Cầu Vồng', st.golden + ' / ' + st.rainbow],
      ['coin-pouch','Tổng xu đã kiếm', fmt(st.coinsEarned)], ['nav-basket','Cá đã bán', fmt(st.sold)],
      ['nav-quests','Lần quăng cần', fmt(st.casts)], ['splash','Đứt dây / cá thoát', st.snapped + ' / ' + st.escaped],
      ['egg','Cá con chào đời', fmt(st.bred)], ['cat','Thân thiết với Mochi', S.cat.bond + '/100'],
      ['clock','Thời gian chơi', mins >= 60 ? Math.floor(mins / 60) + ' giờ ' + (mins % 60) + ' phút' : mins + ' phút'],
      ['nav-quests','Đơn làng / khách quý', (st.ordersDone || 0) + ' đơn · sổ ' + guestSummary().claimed + '/8'],
      ['sparkles','Manh mối / bộ sưu tầm', (st.cluesDone || 0) + ' · ' + (st.setsDone || 0) + '/' + L.COLLECTION_SETS.length + ' bộ']
    ];
    var stpg = pageSlice(rows, ui.statsPage, perPage(8, 10)); ui.statsPage = stpg.page;
    stpg.items.forEach(function (r, i) {
      infoRow(UI.margin, y0 + i * 96, contentW(), 84, r[0], r[1], null, r[2],
        { titleSize:UI.body, valueSize:UI.caption, valueW:260, valueColor:INK });
    });
    pager(stpg.page, stpg.pages, UI.pagerY, function (p) { ui.statsPage = p; });
  }
}

/* ---------------- Thêm / cài đặt ---------------- */
function drawProfile() {
  var rec = profileRecords(), book = cachedRecords(), st = S.stats;
  tabs([['tong','Tổng quan'],['thongke','Thống kê'],['kyluc','Kỷ lục'],['kyvat','Kỷ vật']],
    ui.profileTab, UI.contentY, function (t) { ui.profileTab = t; SND.play('paper'); },
    { h:56, noIcons:true, oneRow:true });
  var y = UI.contentY + 72;
  if (ui.profileTab === 'thongke') {
    var mins = Math.floor(S.playSeconds / 60);
    var stats = [
      ['nav-fish', fmtBox(st.casts), 'Lượt quăng'], ['fish', fmtBox(st.caught), 'Cá đã câu'],
      ['nav-collection', L.achValue(S, 'species') + '/' + L.SPECIES.length, 'Loài đã gặp'],
      ['coin-pouch', fmtBox(st.coinsEarned), 'Xu đã kiếm'],
      ['sparkles', fmt(st.rare), 'Cá Hiếm+'], ['golden-fish', fmt(st.golden), 'Cá Vàng'],
      ['rainbow-fish', fmt(st.rainbow), 'Cầu Vồng'],
      ['clock', mins >= 60 ? Math.floor(mins / 60) + ' giờ ' + (mins % 60) + ' phút' : mins + ' phút', 'Thời gian']
    ];
    stats.forEach(function (it, i) {
      statCard(UI.margin + (i % 2) * 348, y + Math.floor(i / 2) * 148,
        332, 132, it[0], it[1], it[2]);
    });
    infoRow(UI.margin, y + 592, contentW(), 116, 'crown', 'Chuỗi cá tốt nhất',
      'Uy tín ' + L.reputationInfo(S).points + ' · ' + book.setsClaimed + '/' + L.COLLECTION_SETS.length + ' bộ' +
      (book.maxGen ? ' · cá đời ' + book.maxGen : ''),
      '' + book.streak.bestCatch, { titleSize:UI.body, valueSize:UI.label, valueW:120 });
    if (tallExtra()) infoRow(UI.margin, y + 724, contentW(), 104, 'nav-collection', 'Sổ sưu tầm',
      L.achValue(S, 'species') + '/' + L.SPECIES.length + ' loài · ' + book.setsClaimed + '/' + L.COLLECTION_SETS.length + ' bộ',
      null, { titleSize:UI.body });
    return;
  }
  if (ui.profileTab === 'kyluc') {
    function recordCard(ry, title, icon, sp, variant, name, line, empty) {
      card(UI.margin, ry, contentW(), 248);
      if (!sp) {
        A.pxRect(c, 36, ry + 16, 288, 216, '#173a46');
        A.dither(c, 36, ry + 16, 288, 216, 'rgba(110,190,205,.35)', 1);
        A.icon(c, 'fish', 180, ry + 124, 96);
      } else {
        waterInset(36, ry + 16, 288, 216, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
        c.save(); A.rr(c, 36, ry + 16, 288, 216, 18); c.clip();
        A.drawFish(c, sp, variant || '', 180, ry + 124, 256, 1, T,
          { phase:sp.index, maxH:180, glow:sp.rarity >= 2 });
        c.restore();
      }
      A.icon(c, icon, 368, ry + 42, 48);
      txt(title, 404, ry + 42, UI.caption, '#8a5a12', 'left', 900);
      textBlock(sp ? name : 'Chưa có kỷ lục', 348, ry + 72, 332, UI.label, INK, 'left', 900);
      textBlock(sp ? line : empty, 348, ry + 152, 332, UI.body, MUTED, 'left', 700);
    }
    recordCard(y, 'DÀI NHẤT', 'crown', book.longest && book.longest.species,
      book.longest && !book.longest.derived ? book.longest.variant : '',
      book.longest && book.longest.species.name,
      book.longest && (book.longest.size + ' cm · ' + book.longest.kg + ' kg\n' + book.longest.location.name),
      'Câu cá đầu tiên nhé');
    recordCard(y + 264, 'ĐẮT NHẤT', 'coin-pouch', book.priciest && book.priciest.species,
      book.priciest && !book.priciest.derived ? book.priciest.variant : '',
      book.priciest && book.priciest.species.name,
      book.priciest && (fmt(book.priciest.price) + ' xu\n' + book.priciest.location.name),
      'Câu cá để mở kỷ lục này');
    infoRow(UI.margin, y + 528, contentW(), 116, 'sparkles',
      rec.rarest ? 'Cá hiếm nhất: ' + rec.rarest.sp.name : 'Cá hiếm nhất',
      'Chuỗi ' + book.streak.bestCatch + ' · uy tín ' + L.reputationInfo(S).points +
      ' · ' + book.setsClaimed + '/' + L.COLLECTION_SETS.length + ' bộ' + (book.maxGen ? ' · đời ' + book.maxGen : ''),
      null, { titleSize:UI.body });
    btn(160, y + (tallExtra() ? 724 : 660), 400, 72, 'Sổ kỷ lục', function () {
      SND.play('paper'); ui.recordPage = 0; modal = { type:'records' };
    }, { size:UI.body, icon:'v8/frames/record-medal', iconSize:48 });
    return;
  }
  if (ui.profileTab === 'kyvat') {
    var gs9 = guestSummary();
    txt('Sổ Khách Quý ' + gs9.claimed + '/8', UI.margin, y + 24, UI.label, INK, 'left', 900);
    L.GUEST_COMMISSIONS.filter(function (g) { return g.keepsake; }).forEach(function (g, i) {
      var owned = gs9.keepsakes.some(function (k) { return k.id === g.id; });
      var ky = y + 64 + i * 256;
      card(UI.margin, ky, contentW(), 240, '#fff6df');
      c.save(); if (!owned) c.globalAlpha = 0.5;
      A.drawImg(c, g.keepsake.art, 140, ky + 120, 200, 184, { shadow:owned });
      c.restore();
      textBlock(g.keepsake.name, 268, ky + 28, 412, UI.label, owned ? INK : MUTED, 'left', 900);
      var clientH = textBlock((owned ? 'Của ' : 'Chưa có · ') + g.client, 268, ky + 92, 412,
        UI.body, owned ? TEAL_D : MUTED, 'left', 700);
      txt(owned ? 'Đã nhận' : 'Đang chờ khách', 268, ky + 104 + clientH + 16, UI.caption,
        owned ? TEAL_D : MUTED, 'left', 900);
    });
    var kb = btn(160, y + (tallExtra() ? 660 : 592), 400, 72, 'Mở Sổ Khách Quý', function () {
      SND.play('paper');
      var r = questRewards();
      openGuests(null, r.guestCount ? guestRewardPage(r) : 0);
    }, { size:UI.body });
    kb.label = 'Kỷ vật khách quý trong hồ sơ';
    return;
  }
  /* Tổng quan: danh tính, mục tiêu, cần/Mochi và ba lối đi sâu. */
  card(UI.margin, y, contentW(), 256);
  A.drawSceneThumb(c, { x:0, y:0, w:720, h:440, loc:L.LOCATIONS[S.loc], env:env(), t:T,
    corner:[], ambient:[], hideActors:true, pose:'idle' }, 36, y + 16, 288, 224);
  var profDock = A.v3img('dock');
  if (profDock) A.drawSpriteAt(c, profDock, 30, y + 188, 300, 48);
  A.drawCat(c, 100, y + 208, 0.62, T, T < catHappyUntil);
  A.drawCharacter(c, 214, y + 208, 0.46, T, T < charHappyUntil ? 'happy' : 'idle');
  A.pxFrame(c, 36, y + 16, 288, 224, 12, 'rgba(74,52,28,.85)', 4);
  A.icon(c, 'title-medal', 380, y + 54, 80, { shadow:true });
  txt('' + S.level, 380, y + 44, S.level > 9 ? UI.label : UI.title, '#6b4305', 'center', 900);
  textBlock(L.titleOf(S), 432, y + 12, 248, UI.label, INK, 'left', 900);
  /* cấp đã có trên huy chương; tên nơi đầy đủ đứng riêng một dòng */
  textIn(L.LOCATIONS[S.loc].name, 348, y + 140, UI.body, MUTED, 'left', 332, 800);
  bar(348, y + 172, 332, 16, S.exp / L.expNeed(S.level), TEAL);
  txt(S.exp + '/' + L.expNeed(S.level) + ' EXP tới cấp ' + (S.level + 1),
    348, y + 216, UI.caption, MUTED, 'left', 800);
  var goal = nextGoal();
  infoRow(UI.margin, y + 272, contentW(), 104, goal.icon, goal.short || goal.text,
    null, null, { titleSize:UI.body, fill:'#e2f6ef' });
  if (goal.screen === 'quests')
    buttons.push({ x:UI.margin, y:y + 272, w:contentW(), h:104,
      label:'Mục tiêu: ' + (goal.short || goal.text), o:{},
      cb:function () { openGoalDestination(goal); } });
  var gy2 = y + 392, rod = L.rodOf(S), bait = L.baitOf(S);
  card(UI.margin, gy2, 332, 216);
  A.texture(c, 'wood-light', 36, gy2 + 16, 116, 116, 16, 'rgba(255,246,225,.42)');
  A.drawImg(c, A.rodArt(rod.id), 94, gy2 + 74, 112, 104, { shadow:true });
  txt('CẦN CÂU', 168, gy2 + 34, UI.caption, '#8a5a12', 'left', 900);
  textBlock(rod.name, 168, gy2 + 56, 164, UI.body, INK, 'left', 900);
  textBlock('Lực x' + L.gear(S).power.toFixed(2).replace('.', ',') +
    ' · hiếm ' + Math.round(L.gear(S).rare * 100) + '%\n' + bait.name,
    40, gy2 + 144, 292, UI.caption, MUTED, 'left', 700);
  card(368, gy2, 332, 216);
  A.drawCat(c, 440, gy2 + 132, 0.82, T, T < catHappyUntil);
  txt('Mochi', 500, gy2 + 42, UI.label, INK, 'left', 900);
  bar(500, gy2 + 76, 180, 14, S.cat.bond / 100, '#ff7fa5');
  txt('Thân ' + S.cat.bond + '/100', 500, gy2 + 116, UI.caption, MUTED, 'left', 700);
  textBlock('Cá hiếm +' + Math.round(S.cat.bond / 10) + '%' +
    (L.gear(S).sellBonus ? '\nBán cá +' + Math.round(L.gear(S).sellBonus * 100) + '%' : ''),
    392, gy2 + 144, 288, UI.caption, MUTED, 'left', 700);
  buttons.push({ x:368, y:gy2, w:332, h:216, label:'Chơi với Mochi', o:{},
    cb:function () { SND.play('paper'); openVillage('mochi'); } });
  btn(20, gy2 + 232, 216, 72, 'Sổ kỷ lục', function () {
    SND.play('paper'); ui.recordPage = 0; modal = { type:'records' };
  }, { color:'#ffffff', textColor:INK, size:UI.caption, icon:'v8/frames/record-medal', iconSize:44 });
  btn(252, gy2 + 232, 216, 72, 'Nhật ký', function () {
    SND.play('paper'); ui.journalPage = 0; modal = { type:'journal' };
  }, { color:'#ffffff', textColor:INK, size:UI.caption, icon:'v8/icons/set-album', iconSize:44 });
  btn(484, gy2 + 232, 216, 72, 'Danh hiệu', function () {
    SND.play('paper'); ui.titlePage = 0; modal = { type:'titles' };
  }, { color:'#ffffff', textColor:INK, size:UI.caption, icon:'v8/icons/reputation', iconSize:44 });
  if (tallExtra()) infoRow(UI.margin, gy2 + 320, contentW(), 104, 'crown', 'Chuỗi cá tốt nhất',
    'Uy tín ' + L.reputationInfo(S).points + ' · ' + book.setsClaimed + '/' + L.COLLECTION_SETS.length + ' bộ sưu tầm',
    '' + book.streak.bestCatch, { titleSize:UI.body, valueSize:UI.label, valueW:120 });
  if (tallExtra()) infoRow(UI.margin, gy2 + 440, contentW(), 104, 'nav-collection', 'Sổ sưu tầm',
    L.achValue(S, 'species') + '/' + L.SPECIES.length + ' loài · ' + book.setsClaimed + '/' + L.COLLECTION_SETS.length + ' bộ đã nhận',
    null, { titleSize:UI.body });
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
  c.fillStyle = on && !disabled ? TEAL : disabled ? '#c4cbc6' : '#a9b4ae';
  A.rr(c, x, y, w, h, h / 2); c.fill();
  var r = h / 2 - 6, cx = on ? x + w - r - 6 : x + r + 6;
  A.circ(c, cx, y + h / 2, r, disabled ? '#ddd6c4' : '#f7efdc');
  if (on && !disabled) A.icon(c, 'check', cx, y + h / 2, Math.min(32, h - 10));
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
  card(UI.margin, y, contentW(), 112);
  /* Hàng đăng ký trước, thanh trượt sau: chạm phần trên là bật/tắt,
     chạm/kéo phần dưới luôn thuộc thanh trượt (hit quét từ cuối). */
  buttons.push({ x:UI.margin, y:y, w:contentW(), h:112, label:label, o:{}, cb: function () {
    q[onKey] = !q[onKey]; SND.setSettings(q);
    if (onKey === 'sfx' && q.sfx) SND.play('plip'); else SND.play('tap');
    save();
  } });
  A.icon(c, icon, 72, y + 38, 78, { shadow: true });
  txt(label, 122, y + 36, UI.label, INK, 'left', 900);
  if (desc) textIn(desc, 122, y + 62, 19, MUTED, 'left', 442, 700);
  drawSwitch(584, y + 10, 96, 50, on);
  var tx = 52, tw = 520, ty = y + 86;
  c.fillStyle = '#173a46'; A.rr(c, tx - 6, ty - 12, tw + 12, 24, 10); c.fill();
  for (var i = 0; i < 20; i++) {                 /* 20 nấc = 5% một nấc */
    var lit = v >= (i + 1) * 5;
    c.fillStyle = lit ? (on ? (i > 15 ? '#c99032' : '#2b8a7a') : '#8fa39c') : '#31505c';
    R(tx + 2 + i * 26, ty - 7, 22, 14);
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
  buttons.push({ x:32, y:y + 62, w:W - 64, h:48,
    label:'Âm lượng ' + label.toLowerCase() + ' ' + v + '%',
    o:{ slider:setFromPoint, sliderEnd: function () {
      SND.setSettings(q);
      if (onKey === 'sfx' && q.sfx && q.sfxVol > 0) SND.play('coins');
      save(true);
    } }, cb: function () {} });
}
function settingCard(x, y, kind, label, desc, on, cb, disabled, reason) {
  card(x, y, 332, 112);
  drawSettingIcon(kind, x + 44, y + 38);
  textIn(label, x + 92, y + 34, UI.body, disabled ? MUTED : INK, 'left', 228, 900);
  textIn(desc, x + 24, y + 82, UI.caption, MUTED, 'left', 204, 700);
  drawSwitch(x + 240, y + 64, 78, 42, on, disabled);
  buttons.push({ x:x, y:y, w:332, h:112, label:label,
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
      d.loc < 0 || d.loc >= L.LOCATIONS.length || !num(d.playSeconds) || !num(d.lastTick) ||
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
  textIn(backupDateText(m.exportedAt), W / 2, 438, 22, TEAL_D, 'center', 540, 800);
  [['ĐANG CHƠI', saveSummary(S), 76], ['TRONG FILE', saveSummary(m.candidate), 376]]
  .forEach(function (it) {
    var x = it[2], q = it[1];
    panel(x, 478, 268, 292, 22, it[0] === 'TRONG FILE' ? '#e4f4e8' : '#ffffff');
    txt(it[0], x + 134, 512, 21, it[0] === 'TRONG FILE' ? TEAL_D : '#8a5a12', 'center', 900);
    A.icon(c, 'title-medal', x + 134, 572, 82, { shadow:true });
    txt('' + q.level, x + 134, 560, q.level > 9 ? 30 : 36, '#6b4305', 'center', 900);
    textIn('Cấp ' + q.level + ' · ' + q.loc, x + 134, 630, 21, INK, 'center', 244, 900);
    textIn(fmt(q.coins) + ' xu', x + 134, 668, 22, '#8a5f08', 'center', 244, 900);
    textIn(q.species + '/' + L.SPECIES.length + ' loài · ' + fmt(q.caught) + ' cá', x + 134, 704, 20, MUTED, 'center', 244, 800);
    textIn(q.tank + ' cá trong bể', x + 134, 738, 20, MUTED, 'center', 244, 800);
  });
  textBlock('Bản trong file sẽ thay tiến trình trên máy. Game giữ một bản dự phòng để bạn hoàn tác ngay sau khi nhập.',
    W / 2, 786, 540, UI.caption, MUTED, 'center', 700);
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
  textBlock(m.message, W / 2, 606, 470, UI.body, MUTED, 'center', 700);
  textIn('Tiến trình hiện tại vẫn nguyên vẹn.', W / 2, 724, 22, TEAL_D, 'center', 500, 900);
  btn(190, 762, 340, 72, 'Đã hiểu', function () { modal = null; SND.play('tap'); },
    { size:27, icon:'icons/check', iconSize:54 });
}
function drawBackupDone(m) {
  panel(66, 372, W - 132, 500, 34);
  A.icon(c, 'heart', W / 2, 468, 116, { shadow:true });
  txt('Đã nhập tiến trình', W / 2, 560, 38, INK, 'center', 900);
  textIn('Cấp ' + m.summary.level + ' · ' + m.summary.loc + ' · ' +
      m.summary.species + '/' + L.SPECIES.length + ' loài',
    W / 2, 612, 23, TEAL_D, 'center', 520, 900);
  textBlock('Nếu chọn nhầm file, bấm Hoàn tác ngay bây giờ để về đúng bản vừa chơi.',
    W / 2, 644, 470, UI.body, MUTED, 'center', 700);
  btn(96, 762, 240, 76, 'Hoàn tác', function () {
    var st;
    try { st = prepareImportedSave(JSON.parse(m.before), Date.now()); }
    catch (e) { toast('Không hoàn tác được — bản vừa nhập vẫn an toàn'); return; }
    var wrote = true;
    try { localStorage.setItem(SAVE_KEY, L.serialize(st)); } catch (e) { wrote = false; }
    replaceState(st); screen = 'more'; ui.moreTab = 'caidat'; modal = null;
    SND.play('paper');
    toast(wrote ? 'Đã về tiến trình trước khi nhập'
                : 'Đã về bản cũ trong phiên này, nhưng máy chưa ghi được — hãy tải file save.', wrote ? undefined : CORAL);
  }, { color:'#ffffff', textColor:'#c94a4a', size:25 });
  btn(362, 762, 262, 76, 'Chơi tiếp', function () { modal = null; SND.play('tap'); },
    { size:27, icon:'icons/nav-fish', iconSize:58 });
}

/* ----- giới thiệu / credits / có gì mới ----- */
function drawAboutModal(m) {
  var page = m.page || 0;
  panel(36, 138, W - 72, 1004, 34);
  A.icon(c, 'heart', 100, 198, 74, { shadow:true });
  txt('Câu Cá Chill', 150, 188, UI.title, INK, 'left', 900);
  txt('Bản v37 · một bờ nước nhỏ để ngồi lại', 150, 232, UI.caption, MUTED, 'left', 700);
  [['Giới thiệu', 0], ['Có gì mới ở v37', 1]].forEach(function (it, i) {
    btn(64 + i * 304, 258, 288, 62, it[0], function () {
      m.page = it[1]; SND.play('paper');
    }, { color:page === it[1] ? TEAL : '#ffffff',
         textColor:page === it[1] ? '#fff' : '#5a6b63', size:24 });
  });
  if (page === 0) {
    c.save(); A.rr(c, 64, 338, 592, 240, 24); c.clip();
    var bg = A.asset('ao');
    if (bg) A.drawCover(c, bg, 64, 338, 592, 240, 0.46);
    else { c.fillStyle = '#37b6c9'; R(64, 338, 592, 240); }
    ['ao10', 'ao8', 'ao2'].forEach(function (id, fi) {
      A.drawFish(c, L.SPECIES_BY_ID[id], '', 448 + fi * 66, 520 + fi * 18,
        96 - fi * 12, fi % 2 ? -1 : 1, T, { phase:fi * 2, water:true });
    });
    var dock = A.v3img('dock');
    if (dock) A.drawSpriteAt(c, dock, 52, 512, 372, 60);
    A.drawAnchored(c, 'prop-basket', 232, 526, 50, 0.5, 1.0);
    A.drawCat(c, 174, 524, 0.80, T, T < catHappyUntil);
    A.drawCharacter(c, 306, 524, 0.74, T, 'idle');
    A.drawAnchored(c, 'prop-bucket', 396, 528, 64, 0.5, 1.0);
    c.restore();
    A.pxFrame(c, 64, 338, 592, 240, 24, 'rgba(74,52,28,.85)', 4);
    textBlock('Ngồi bên ao với mèo Mochi, câu cá theo giờ và thời tiết thật, nuôi một bể cá của riêng bạn. Không năng lượng, không quảng cáo — chỉ chill.',
      W / 2, 588, 580, UI.caption, MUTED, 'center', 700);
    [['location', L.LOCATIONS.length + ' địa điểm'], ['fish', L.SPECIES.length + ' loài cá'], ['nav-tank', 'Nuôi bể cá']]
    .forEach(function (it, i) {
      var x = 64 + i * 200;
      card(x, 700, 188, 62);
      A.icon(c, it[0], x + 26, 731, 40);
      textIn(it[1], x + 54, 731, UI.caption, INK, 'left', 126, 900);
    });
    txt('CREDITS', 64, 782, UI.caption, '#8a5a12', 'left', 900);
    [['nav-fish', 'Chơi và cân bằng', 'Câu cá, bể cá, đơn làng, Sổ Khách Quý'],
     ['palette', 'Tranh pixel và chữ', 'Nhân vật, ' + L.SPECIES.length + ' loài, giao diện, font riêng'],
     ['music', 'Âm thanh', 'Nhạc và tiếng nước tự tổng hợp trong game'],
     ['cat', 'Cảm ơn bạn', 'Đã ngồi lại bên bờ nước này với Mochi']]
    .forEach(function (it, i) {
      var y = 840 + extraAt(0.45) + i * (73 + extraAt(0.12));
      A.icon(c, it[0], 96, y, 54, { shadow:true });
      txt(it[1], 142, y - 18, UI.body, INK, 'left', 900);
      textIn(it[2], 142, y + 18, UI.caption, MUTED, 'left', 528, 700);
    });
    textIn('Save trên máy bạn, file sao lưu do bạn giữ.',
      W / 2, 1118, UI.caption, TEAL_D, 'center', 600, 800);
  } else {
    var rows = [
      ['nav-fish', 'Full pixel rõ hình', 'Pixel cứng toàn game, icon và nền dễ nhận diện.'],
      ['arrow-up', 'Cập nhật trong game', 'APK tự báo bản mới và tải ngay trong game.'],
      ['nav-fish', 'Nhả sớm khi kéo thủy quái', 'Vạch vàng lùi vào vùng xanh, đồ kham được không còn đứt dây oan.'],
      ['nav-collection', 'Sổ cá dài thêm', '84 loài, 20 bộ sưu tầm.']
    ];
    rows.forEach(function (it, i) {
      var y = 338 + i * 144;
      card(64, y, 592, 128);
      A.drawImg(c, it[0].indexOf('/') >= 0 ? it[0] : 'icons/' + it[0],
        122, y + 64, 86, 86, { shadow:true });
      txt(it[1], 182, y + 42, UI.body, INK, 'left', 900);
      textBlock(it[2], 182, y + 72, 446, UI.caption, MUTED, 'left', 700);
    });
    textIn('Save cũ vẫn còn nguyên.',
      W / 2, 1092, UI.caption, TEAL_D, 'center', 600, 900);
  }
  closeBtn(W - 134, 158);                        /* trên cùng */
}


/* ---------------- Cập nhật trong game (APK) ----------------
   Web vẫn dùng update.js/PWA. APK: native kiểm tra manifest HTTPS,
   JS chỉ hiện popup pixel và ra lệnh qua CCAndroidUpdate. Offline/lỗi
   tự động thì im lặng chơi tiếp; bấm kiểm tra tay mới báo lỗi. */
var APP_VERSION = 'v37';
var appUpdate = { status:'idle', info:null, progress:0, downloaded:0, total:0,
  error:'', manual:false, dismissedVersion:0, checkedAt:0, currentName:'', currentCode:0 };
function updateBridge() { return window.CCAndroidUpdate || null; }
function updateVersionText() {
  var b = updateBridge();
  try { if (b && b.versionName) return b.versionName; } catch (e) { /* web */ }
  return APP_VERSION;
}
function updateErrorText(code) {
  return ({ offline:'Máy đang không có mạng. Có mạng rồi bấm Kiểm tra lại nhé.',
    network:'Mạng chập chờn, chưa tải được bản mới.',
    timeout:'Mạng chậm quá, chưa kiểm tra được bản mới.',
    'no-space':'Máy không còn đủ dung lượng trống để tải bản mới.',
    'sha256-mismatch':'File tải về không khớp bản gốc nên game đã hủy, không cài.',
    'size-mismatch':'File tải về chưa đủ dung lượng nên game đã hủy, không cài.',
    'install-permission':'Android chưa cho phép game cài bản cập nhật.',
    'no-installer':'Máy không mở được trình cài đặt Android.',
    busy:'Game đang kiểm tra hoặc tải bản mới rồi.' })[code] ||
    'Chưa cập nhật được lúc này. Kiểm tra mạng rồi thử lại nhé.';
}
function fmtBytes(n) {
  n = +n || 0;
  if (!n) return '';
  return (n / 1048576).toFixed(n >= 10485760 ? 0 : 1).replace('.', ',') + ' MB';
}
function openAppUpdate() { modal = { type:'appUpdate', at:T }; }
var UPDATE_SESSION_KEY = 'cau-ca-chill-update-session-v1';
var BOOT_SESSION_KEY = 'cau-ca-chill-boot-session-v1';
function readJsonKey(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function writeJsonKey(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function clearKey(k) { try { localStorage.removeItem(k); } catch (e) {} }
function persistUpdateSession() {
  if (!updateLoading.active && !updateLoading.session) return;
  var info = appUpdate.info || {};
  writeJsonKey(UPDATE_SESSION_KEY, { startedAt:updateLoading.startedAt, duration:120,
    status:appUpdate.status, progress:appUpdate.progress, downloaded:appUpdate.downloaded,
    total:appUpdate.total, readyPending:!!updateLoading.readyPending,
    info:{ versionCode:+(info.versionCode||0), versionName:info.versionName||'',
      apkUrl:info.apkUrl||'', sha256:info.sha256||'', size:+(info.size||0),
      fileName:info.fileName||'', notes:info.notes||'', mandatory:!!info.mandatory } });
}
function clearUpdateSession() { updateLoading.session = false; clearKey(UPDATE_SESSION_KEY); }
function notifyNativeLoading() {
  try { var b = updateBridge(); if (b && b.setLoadingActive) b.setLoadingActive(loadingActive()); } catch (e) {}
}
function handleAppUpdateEvent(ev) {
  if (!ev || !(ev.type || ev.status)) return;
  var type = ev.status || ev.type;
  if (ev.source === 'manual') appUpdate.manual = true;
  if (type === 'available') {
    if (updateLoading.active) { appUpdate.info = ev.info || ev; persistUpdateSession(); return; }
    appUpdate.info = ev.info || ev;
    appUpdate.currentName = ev.currentVersionName || appUpdate.info.currentVersionName || updateVersionText();
    appUpdate.currentCode = ev.currentVersionCode || appUpdate.info.currentVersionCode || 0;
    appUpdate.status = 'available'; appUpdate.error = '';
    var code = +(appUpdate.info.versionCode || 0);
    var dismissed = appUpdate.dismissedVersion;
    try { dismissed = Math.max(dismissed, +localStorage.getItem('ccUpdateDismissed') || 0); } catch (e) {}
    if (appUpdate.manual || code > dismissed) {
      if (!modal && fishing.phase === 'idle') openAppUpdate();
      else appUpdate.pendingPopup = true;
    }
  } else if (type === 'none') {
    appUpdate.status = 'none'; appUpdate.checkedAt = Date.now();
    if (appUpdate.manual) toast('Bạn đang dùng bản mới nhất (' + updateVersionText() + ')');
    if (modal && modal.type === 'appUpdate' && appUpdate.manual) modal = null;
  } else if (type === 'checking') {
    appUpdate.status = 'checking';
  } else if (type === 'progress' || type === 'downloading') {
    appUpdate.status = 'downloading';
    appUpdate.progress = Math.max(appUpdate.progress || 0,
      Math.max(0, Math.min(100, +(ev.percent !== undefined ? ev.percent : ev.progress) || 0)));
    appUpdate.downloaded = Math.max(appUpdate.downloaded || 0, +ev.downloaded || 0);
    appUpdate.total = +ev.total || +ev.size || +(appUpdate.info && appUpdate.info.size) || appUpdate.total;
    if (updateLoading.active) persistUpdateSession();
    else if (!modal || modal.type !== 'appUpdate') openAppUpdate();
  } else if (type === 'verifying') {
    appUpdate.status = 'verifying'; appUpdate.progress = 100; persistUpdateSession();
  } else if (type === 'ready') {
    appUpdate.status = 'ready'; appUpdate.progress = 100;
    if (updateLoading.active) {
      updateLoading.readyPending = true; syncLoadingClock(); persistUpdateSession();
      if (updateLoading.elapsed >= updateLoading.duration) finishUpdateLoadingToInstall();
    } else openAppUpdate();
  } else if (type === 'permission') {
    appUpdate.status = 'permission'; appUpdate.error = ev.message || '';
    updateLoading.active = false; persistUpdateSession(); notifyNativeLoading(); openAppUpdate();
  } else if (type === 'installing') {
    appUpdate.status = 'installing'; updateLoading.readyPending = true;
    persistUpdateSession();
  } else if (type === 'cancelled') {
    appUpdate.status = 'available'; appUpdate.progress = 0;
    updateLoading.active = false; clearUpdateSession(); notifyNativeLoading(); openAppUpdate();
  } else if (type === 'error') {
    appUpdate.status = 'error';
    appUpdate.error = ev.message || updateErrorText(ev.error);
    if (updateLoading.active) { updateLoading.active = false; clearUpdateSession(); notifyNativeLoading(); openAppUpdate(); }
    else if (appUpdate.manual || (modal && modal.type === 'appUpdate')) openAppUpdate();
  }
  appUpdate.manual = false;
}

/* Loading v20 (user sửa sau ảnh HONOR v20): một cảnh pixel liền mạch phủ
   kín chiều cao máy + logo + chữ trạng thái + thanh load %. Không nút/
   HUD/nav/panel. Mở game lần đầu 30s, các lần sau 10s; cập nhật >=120s. */
var LOADING_FLAG_KEY = 'cau-ca-chill-loading-v1';
var bootLoading = { active:false, first:false, duration:10, elapsed:0, startedAt:0 };
var updateLoading = { active:false, duration:120, elapsed:0, readyPending:false, startedAt:0, session:false };
function loadingActive() { return bootLoading.active || updateLoading.active; }
function syncLoadingClock() {
  var now = Date.now();
  if (bootLoading.active && bootLoading.startedAt)
    bootLoading.elapsed = Math.max(bootLoading.elapsed, (now - bootLoading.startedAt) / 1000);
  if (updateLoading.active && updateLoading.startedAt)
    updateLoading.elapsed = Math.max(updateLoading.elapsed, (now - updateLoading.startedAt) / 1000);
}
function startBootLoading() {
  if (SHOT && SHOT.indexOf('loading') !== 0) return;
  if (!SHOT && navigator.webdriver && !params.has('ccLoadingTest')) return;
  if (restoreUpdateSession()) return; /* cập nhật đang dở thắng boot loading */
  var seen = false;
  try { seen = localStorage.getItem(LOADING_FLAG_KEY) === 'seen'; } catch (e) {}
  var saved = SHOT ? null : readJsonKey(BOOT_SESSION_KEY);
  if (saved && saved.startedAt && saved.duration) {
    bootLoading.first = !!saved.first; bootLoading.duration = +saved.duration;
    bootLoading.startedAt = +saved.startedAt; bootLoading.elapsed = 0;
    syncLoadingClock();
    if (bootLoading.elapsed >= bootLoading.duration) { finishBootLoading(); return; }
  } else {
    bootLoading.first = SHOT === 'loading-first' ? true : SHOT === 'loading' ? false : !seen;
    bootLoading.duration = bootLoading.first ? 30 : 10;
    bootLoading.elapsed = SHOT === 'loading-first' ? 12 : SHOT === 'loading' ? 4 : 0;
    bootLoading.startedAt = Date.now() - bootLoading.elapsed * 1000;
    if (!SHOT) writeJsonKey(BOOT_SESSION_KEY, { startedAt:bootLoading.startedAt,
      duration:bootLoading.duration, first:bootLoading.first });
  }
  bootLoading.active = true; notifyNativeLoading();
  if (A.v6img) A.v6img('v22/logo-main');
  if (A.preloadFight) A.preloadFight();
}
function finishBootLoading() {
  bootLoading.active = false; clearKey(BOOT_SESSION_KEY); notifyNativeLoading();
  try { localStorage.setItem(LOADING_FLAG_KEY, 'seen'); } catch (e) {}
}
function startUpdateLoading() {
  var saved = readJsonKey(UPDATE_SESSION_KEY);
  var code = +((appUpdate.info || {}).versionCode || 0);
  if (saved && saved.startedAt && +(saved.info || {}).versionCode === code) {
    updateLoading.startedAt = +saved.startedAt;
    updateLoading.readyPending = !!saved.readyPending;
    appUpdate.progress = Math.max(appUpdate.progress || 0, +saved.progress || 0);
    appUpdate.downloaded = Math.max(appUpdate.downloaded || 0, +saved.downloaded || 0);
  } else {
    updateLoading.startedAt = Date.now(); updateLoading.readyPending = false;
  }
  updateLoading.active = true; updateLoading.session = true; updateLoading.elapsed = 0;
  syncLoadingClock(); modal = null; persistUpdateSession(); notifyNativeLoading();
}
function restoreUpdateSession() {
  if (SHOT) return false;
  var saved = readJsonKey(UPDATE_SESSION_KEY);
  if (!saved || !saved.startedAt || !saved.info || !saved.info.versionCode) return false;
  var b = updateBridge(), current = 0;
  try { current = +(b && b.versionCode) || 0; } catch (e) {}
  if (current && current >= +saved.info.versionCode) { clearUpdateSession(); return false; }
  appUpdate.info = saved.info; appUpdate.status = saved.status || 'downloading';
  appUpdate.progress = +saved.progress || 0; appUpdate.downloaded = +saved.downloaded || 0;
  appUpdate.total = +saved.total || +saved.info.size || 0;
  updateLoading.startedAt = +saved.startedAt; updateLoading.readyPending = !!saved.readyPending;
  updateLoading.active = true; updateLoading.session = true; updateLoading.elapsed = 0;
  syncLoadingClock(); modal = null; notifyNativeLoading();
  if (A.v6img) A.v6img('v22/logo-main');
  /* Native còn trạng thái sẽ replay qua shim; nếu process đã chết thì
     tải tiếp file .part, đồng hồ/% vẫn giữ nguyên. Đã ready/installing/
     permission mà đủ 120s thì mở installer ngay, không chờ lại. */
  setTimeout(function () {
    if (!updateLoading.active) return;
    syncLoadingClock();
    if (updateLoading.readyPending && updateLoading.elapsed >= updateLoading.duration) {
      finishUpdateLoadingToInstall(); return;
    }
    if (appUpdate.status === 'downloading' || appUpdate.status === 'verifying') {
      var bb = updateBridge();
      if (bb && bb.download) { var dp = bb.download(appUpdate.info); if (dp && dp.catch) dp.catch(function () {}); }
    }
  }, 350);
  return true;
}
function finishUpdateLoadingToInstall() {
  updateLoading.active = false; updateLoading.readyPending = true;
  appUpdate.status = 'installing'; persistUpdateSession(); notifyNativeLoading();
  var b = updateBridge();
  if (b && b.install) b.install(); else openAppUpdate();
}
if (window.CCAndroidUpdate && window.CCAndroidUpdate.on)
  window.CCAndroidUpdate.on(handleAppUpdateEvent);
function loadingProgress() {
  var u = 0;
  if (bootLoading.active) {
    u = bootLoading.duration > 0 ? bootLoading.elapsed / bootLoading.duration : 1;
    u = u >= 1 ? 1 : Math.min(0.99, Math.max(0, u));
  } else if (updateLoading.active) {
    var timeU = updateLoading.elapsed / updateLoading.duration;
    var dlU = Math.max(0, Math.min(1, (+appUpdate.progress || 0) / 100));
    if (updateLoading.readyPending)
      u = timeU >= 1 ? 1 : Math.min(0.99, Math.max(0, timeU));
    else if (appUpdate.status === 'verifying')
      u = Math.min(0.99, Math.max(0.96, timeU * 0.96));
    else
      /* Tải thật dẫn trước thì % theo tải; tải chậm/chưa báo % thì thời
         gian vẫn đẩy thanh tới 95% trong 120s, sau đó tiến dần tới 99%
         theo tải thật — không đứng lâu, không chạm 100% trước khi sẵn sàng. */
      u = Math.max(Math.min(0.95, Math.max(0, timeU) * 0.95),
                   Math.min(0.99, dlU));
  }
  return Math.max(0, Math.min(1, u));
}
/* Logo chính v22 (mẫu 1 user chọn 18/12/2026): chữ pixel khối lớn,
   cá vàng nhảy qua chữ, sóng nước + cần/phao. Asset trong suốt tách từ
   mẫu duyệt, vẽ qua pipeline pixel chung; mẫu 2 giữ dự phòng ngoài game,
   mẫu 3 bỏ. */
function drawGameLogo(cx, cy, w) {
  w = snap2(w || 604);
  var h = snap2(w * 654 / 939);
  var ok = A.drawImg(c, 'v22/logo-main', cx, cy, w, h, {});
  if (!ok) {
    /* Asset đang tải ở khung đầu: giữ chỗ bằng tên game, không để trống. */
    txt('Câu Cá Chill', cx, cy, UI.display, '#fff3d9', 'center', 900);
  }
  logText('Câu Cá Chill', cx, cy, UI.display, 'center', w, false);
  return { x:snap2(cx - w / 2), y:snap2(cy - h / 2), w:w, h:h };
}
function drawLoadingChrome(elapsed) {
  var updating = updateLoading.active;
  var dots = '.'.repeat(1 + Math.floor(elapsed * 2) % 3);
  var status = updating
    ? (appUpdate.status === 'verifying' ? 'Đang kiểm tra bản cập nhật'
      : updateLoading.readyPending ? 'Đang chuẩn bị cài đặt'
      : 'Đang tải bản cập nhật') + dots
    : 'Đang tải dữ liệu' + dots;
  var u = loadingProgress(), pct = Math.floor(u * 100);
  /* Logo neo vùng trời phía trên; trạng thái + thanh + % neo đáy trên
     lớp nước sâu. Chỉ chữ/thanh, không panel/nút/HUD/nav. */
  drawGameLogo(W / 2, SAFE_T + Math.round(H * 0.146), 540);
  var barW = 520, barX = (W - barW) / 2, barY = H - SAFE_B - 118;
  var statusY = barY - 42;
  var st = PF.draw(c, status, W / 2, statusY, UI.label, '#fff3d9', 'center', 900,
    { outline:'#0b2c3d', shadow:{ color:'#051824', x:6, y:6 } });
  logText(status, W / 2, statusY, UI.label, 'center', st.width, false);
  A.drawPxBar(c, barX, barY, barW, 36, u, '#63d6a4', 'rgba(7,34,48,.88)');
  var pctText = pct + '%';
  var pr = PF.draw(c, pctText, W / 2, barY + 58, UI.body, '#ffffff', 'center', 900,
    { outline:'#0b2c3d', shadow:{ color:'#051824', x:6, y:6 } });
  logText(pctText, W / 2, barY + 58, UI.body, 'center', pr.width, false);
}
var loadingLocIdx = 0;
function drawLoadingScene(elapsed) {
  var locs = L.LOCATIONS; elapsed = isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  var wantIdx = Math.floor(elapsed / 7.5) % locs.length;
  /* v24: chỉ đổi cảnh loading khi nền địa điểm mới đã tải xong; chưa
     xong thì giữ nguyên cảnh cũ (trước đây nền chưa về là tô phẳng
     chớp một nhịp mỗi 7,5s). Tải trước nền kế tiếp trong lúc chờ. */
  locs.forEach(function (l) { A.asset(l.id); });
  if (A.asset(locs[wantIdx].id)) loadingLocIdx = wantIdx;
  var idx = loadingLocIdx, loc = locs[idx], phase = Math.floor(elapsed / 7.5) % 3;
  var e = { hour: phase === 0 ? 10 : phase === 1 ? 18 : 21,
    night: phase === 2, dusk: phase === 1, weather:'nang', event:null };
  /* v20: cảnh phủ TOÀN BỘ chiều cao backing. v20 chỉ vẽ 72% rồi nối
     dải nước phẳng ở đáy nên máy dài trông cụt một khúc. drawScene tự
     cover-crop nền theo H, nước/cá/bọt/đáy cùng một tranh liền mạch. */
  var sceneH = H, waterY = sceneH * 214 / 412;
  var fish = L.SPECIES.filter(function (sp) { return sp.loc === idx; });
  var amb = [], depth = Math.max(240, H - waterY - 250);
  for (var i = 0; i < 12; i++) {
    var sp = fish[i % fish.length], dir = i % 2 ? -1 : 1;
    var span = W + 260, x = ((i * 173 + elapsed * (26 + i * 4) * dir) % span + span) % span - 130;
    amb.push({ sp:sp, x:x,
      y:waterY + 84 + (i % 6) * depth / 6 + Math.sin(elapsed * 1.7 + i) * 8,
      size:92 + (i % 3) * 26, dir:dir, phase:i * 1.37 });
  }
  var mon = L.MONSTERS.filter(function (m) { return m.loc === idx; })[0];
  var monX = ((elapsed * 34) % (W + 520)) - 260;
  A.drawScene(c, { x:0, y:0, w:W, h:sceneH, loc:loc, env:e, t:T,
    corner:S.corner, rodColor:L.rodOf(S).color, pose:'idle', phase:'waiting',
    catState:'watch', npc:null, hotspot:null, castShadow:null,
    pondMonster: mon ? { id:mon.id, x:monX, y:waterY + depth * 0.58,
      size:300, dir:1, deep:true } : null,
    castU:0, phaseT:elapsed, bend:0.12, charMove:null, ambient:amb,
    catHappy:false, bobber:{ x:566, y:waterY + 6 + Math.sin(elapsed * 2.6) * 5,
      ripple:true, bite:false }, fightFish:null });
  drawLoadingChrome(elapsed);
}
window.addEventListener('cc-android-update', function (e) {
  /* Shim đã gọi on() rồi; chỉ dùng CustomEvent khi không có on(). */
  if (!(window.CCAndroidUpdate && window.CCAndroidUpdate.on)) handleAppUpdateEvent(e.detail);
});
function checkAppUpdate(manual) {
  var b = updateBridge();
  if (!b || !b.check) {
    if (manual) toast('Bản web tự cập nhật khi có mạng · ' + APP_VERSION);
    return false;
  }
  appUpdate.manual = !!manual; appUpdate.status = 'checking'; appUpdate.checkedAt = Date.now();
  try { var pr = b.check(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {
    appUpdate.status = 'error'; appUpdate.error = 'Không kiểm tra được cập nhật lúc này.';
    if (manual) openAppUpdate();
  }
  return true;
}
function drawAppUpdateModal() {
  var info = appUpdate.info || {}, st = appUpdate.status;
  panel(46, 320, W - 92, 560, 36);
  A.icon(c, 'arrow-up', W / 2, 414, 92, { shadow:true });
  txt(st === 'downloading' || st === 'verifying' ? 'Đang tải bản mới'
      : st === 'ready' || st === 'permission' || st === 'installing' ? 'Sẵn sàng cập nhật'
      : st === 'error' ? 'Chưa cập nhật được' : 'Có bản mới!', W / 2, 492, UI.title, INK, 'center', 900);
  var cur = appUpdate.currentName || updateVersionText();
  var next = info.versionName || info.name || 'bản mới';
  textIn(cur + '  →  ' + next + (info.size ? ' · ' + fmtBytes(info.size) : ''),
    W / 2, 540, UI.body, TEAL_D, 'center', 560, 900);
  if (st === 'downloading' || st === 'verifying') {
    bar(96, 596, 528, 28, appUpdate.progress / 100, TEAL);
    txt(st === 'verifying' ? 'Đang kiểm tra file...' : Math.floor(appUpdate.progress) + '%',
      W / 2, 662, UI.label, INK, 'center', 900);
    if (appUpdate.total) textIn(fmtBytes(appUpdate.downloaded) + ' / ' + fmtBytes(appUpdate.total),
      W / 2, 704, UI.caption, MUTED, 'center', 520, 700);
    btn(210, 756, 300, 76, 'Hủy tải', function () {
      var b = updateBridge(); if (b && b.cancel) b.cancel();
      appUpdate.status = 'available'; appUpdate.progress = 0; SND.play('tap');
    }, { color:'#ffffff', textColor:TEAL_D, size:UI.body });
    return;
  }
  var notes = info.notes || info.changelog || 'Bản mới sửa lỗi và cân bằng game.';
  if (Array.isArray(notes)) notes = notes.join('\n');
  textBlock(st === 'error' ? appUpdate.error
      : st === 'permission' ? 'Android cần bạn cho phép Câu Cá Chill cài ứng dụng từ nguồn này. Bấm nút dưới, bật cho phép rồi quay lại game.'
      : st === 'ready' ? 'Đã tải và kiểm tra xong. Android sẽ hỏi xác nhận cài đè, tiến trình trong game vẫn giữ nguyên.'
      : String(notes), W / 2, 580, 540, UI.body, MUTED, 'center', 700);
  if (st === 'permission') {
    btn(96, 756, 528, 80, 'Mở quyền cài đặt', function () {
      var b = updateBridge(); if (b && b.openPermissionSettings) b.openPermissionSettings();
    }, { size:UI.body, icon:'icons/arrow-up', iconSize:56 });
    btn(210, 852, 300, 64, 'Để sau', function () { modal = null; }, { color:'#ffffff', textColor:TEAL_D, size:UI.body });
  } else if (st === 'ready' || st === 'installing') {
    btn(96, 756, 528, 80, st === 'installing' ? 'Đang mở trình cài...' : 'Cài đặt ngay', function () {
      var b = updateBridge(); if (b && b.install) b.install();
    }, { size:UI.body, icon:'icons/check', iconSize:56, disabled:st === 'installing' });
    btn(210, 852, 300, 64, 'Để sau', function () { modal = null; }, { color:'#ffffff', textColor:TEAL_D, size:UI.body });
  } else if (st === 'error') {
    btn(96, 756, 252, 80, 'Thử lại', function () {
      if (appUpdate.info) {
        var b = updateBridge(); appUpdate.status = 'downloading'; startUpdateLoading();
        if (b && b.download) { var dp = b.download(appUpdate.info); if (dp && dp.catch) dp.catch(function () {}); }
      } else checkAppUpdate(true);
    }, { size:UI.body, icon:'icons/arrow-up', iconSize:52 });
    btn(372, 756, 252, 80, 'Chơi tiếp', function () { modal = null; },
      { color:'#ffffff', textColor:TEAL_D, size:UI.body });
  } else {
    btn(96, 756, 332, 84, 'Cập nhật ngay', function () {
      var b = updateBridge(); appUpdate.status = 'downloading'; startUpdateLoading();
      appUpdate.downloaded = 0; appUpdate.total = +info.size || 0;
      if (b && b.download) { var dp2 = b.download(info); if (dp2 && dp2.catch) dp2.catch(function () {}); }
      else { appUpdate.status = 'error'; appUpdate.error = 'Bản này chưa có luồng tải cập nhật.'; }
      SND.play('tap');
    }, { size:UI.body, icon:'icons/arrow-up', iconSize:58 });
    btn(452, 756, 172, 84, 'Để sau', function () {
      appUpdate.dismissedVersion = +(info.versionCode || 0); appUpdate.pendingPopup = false; try { localStorage.setItem('ccUpdateDismissed', '' + appUpdate.dismissedVersion); } catch (e) {} modal = null; SND.play('tap');
    }, { color:'#ffffff', textColor:TEAL_D, size:UI.body });
  }
}

function drawMoreSettings() {
  normalizeSettings(S);
  var y = UI.contentY, q = S.settings;
  volumeRow(y, 'music', 'Nhạc nền', '', 'music', 'musicVol');
  volumeRow(y + 124, 'sound', 'Âm thanh', '', 'sfx', 'sfxVol');

  var fy = y + 252;
  card(UI.margin, fy, contentW(), 128);
  A.icon(c, 'sparkles', 72, fy + 32, 70, { shadow:true });
  txt('Hiệu ứng', 122, fy + 34, UI.label, INK, 'left', 900);
  textIn(!q.fx ? 'Không hạt, không chuyển cảnh'
      : q.reduceFx ? 'Ít hạt, bỏ chuyển cảnh và flash'
      : 'Hạt, xu bay và chuyển cảnh',
    680, fy + 34, UI.caption, MUTED, 'right', 360, 700);
  [['Đủ', 'Hiệu ứng đủ', true, false],
   ['Giảm', 'Giảm hiệu ứng', true, true],
   ['Tắt', 'Tắt hiệu ứng', false, false]].forEach(function (it, i) {
    var on = q.fx === it[2] && (!q.fx || q.reduceFx === it[3]);
    var b = btn(36 + i * 220, fy + 64, 208, 52, it[0], function () {
      q.fx = it[2]; q.reduceFx = it[3]; SND.play('tap');
      if (q.fx) burst(W / 2, fy + 58, 'spark', 24);
      save();
    }, { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#5a6b63', size:24 });
    b.label = it[1];
  });

  var cy = y + 396, canBuzz = !!navigator.vibrate;
  settingCard(20, cy, 'vibrate', 'Rung',
    canBuzz ? 'Khi cá cắn' : 'Máy không rung',
    q.vibrate, function () {
      q.vibrate = !q.vibrate; SND.play('tap');
      if (q.vibrate) buzz(24);
      save();
    }, !canBuzz, 'Trình duyệt này không cho game rung máy');
  settingCard(368, cy, 'battery', 'Tiết kiệm pin', '30 FPS lúc rảnh',
    q.battery, function () {
      q.battery = !q.battery; SND.play('tap'); save();
      toast(q.battery ? 'Tiết kiệm pin: 30 FPS ngoài lúc kéo cá'
                       : 'Đã tắt tiết kiệm pin');
    });

  var by = y + 524;
  card(UI.margin, by, contentW(), 152);
  drawSettingIcon('save', 68, by + 38);
  txt('Sao lưu tiến trình', 116, by + 34, UI.body, INK, 'left', 900);
  textIn('Có bản dự phòng trên máy + file chuyển máy',
    116, by + 70, UI.caption, MUTED, 'left', 564, 700);
  btn(36, by + 92, 316, 52, 'Tải file save', function () { downloadBackup(); },
    { color:'#ffffff', textColor:INK, size:22,
      iconDraw:function (x, y2) { drawSettingIcon('download', x, y2); }, iconSize:48 });
  btn(368, by + 92, 316, 52, 'Nhập file save', function () { pickBackupFile(); },
    { color:'#ffffff', textColor:INK, size:22,
      iconDraw:function (x, y2) { drawSettingIcon('upload', x, y2); }, iconSize:48 });

  var uy = y + 692;
  card(UI.margin, uy, contentW(), 104, '#e2f6ef');
  A.icon(c, 'arrow-up', 68, uy + 52, 62, { shadow:true });
  txt('Cập nhật game', 116, uy + 34, UI.body, INK, 'left', 900);
  textIn('Bản ' + updateVersionText() + (updateBridge() ? ' · kiểm tra trong game' : ' · web tự cập nhật'),
    116, uy + 70, UI.caption, MUTED, 'left', 330, 700);
  btn(452, uy + 18, 228, 68, appUpdate.status === 'checking' ? 'Đang kiểm tra' : 'Kiểm tra', function () {
    SND.play('tap'); checkAppUpdate(true);
  }, { size:UI.body, icon:'icons/arrow-up', iconSize:48, disabled:appUpdate.status === 'checking' });
  var ny = y + 812;
  btn(20, ny, 216, 72, 'Cách chơi', function () { modal = { type:'help' }; ui.helpPage = 0; },
    { size:22, icon:'icons/help', iconSize:52 });
  btn(252, ny, 216, 72, 'Bản đồ + lưới', function () {
    SND.play('paper'); modal = { type:'locations' };
  }, { color:'#ffffff', textColor:TEAL_D, size:22, icon:'icons/location', iconSize:52 });
  btn(484, ny, 216, 72, 'Lịch bờ nước', function () {
    SND.play('paper'); modal = { type:'calendar' };
  }, { color:'#ffffff', textColor:TEAL_D, size:22, icon:'icons/calendar', iconSize:52 });

  btn(20, ny + 84, 332, 68, 'Giới thiệu v37', function () {
    SND.play('paper'); modal = { type:'about', page:0 };
  }, { color:'#ffffff', textColor:TEAL_D, size:24, icon:'icons/heart', iconSize:56 });
  btn(368, ny + 84, 332, 68, 'Chơi lại từ đầu', function () { modal = { type:'reset' }; },
    { color:'#ffffff', textColor:'#c94a4a', size:24,
      stroke:'rgba(201,74,74,.55)', icon:'icons/trash', iconSize:54 });
}
function drawMore() {
  screenBg();
  heading('Thêm', '', 'nav-settings');
  tabs([['hoso','Hồ sơ cần thủ','title-medal'],['caidat','Cài đặt','nav-settings']],
    ui.moreTab, UI.tabsY, function (t) { ui.moreTab = t; SND.play('paper'); });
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
  c.fillStyle = 'rgba(255,255,255,.10)'; A.rr(c, x, y, w, 66, 16); c.fill();
  drawCameraIcon(x + w / 2, y + 30);
  buttons.push({ x:x, y:y, w:w, h:66, label:label, o:{},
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
    pondMonster:pondMonsterView(pond),
    corner:S.corner.slice(), rodColor:L.rodOf(S).color,
    catHappy:T < catHappyUntil, happy:T < charHappyUntil,
    seasonName:se ? se.name : '', level:S.level, title:L.titleOf(S),
    tankBg:bg, tankLevel:S.tank.level, tankClean:S.tank.clean, foodFx:foodFx,
    decor:(L.displayedDecor ? L.displayedDecor(S) : S.tank.decor).slice(),
    tankFish:tankViewFish(), layout:L.decorPositions(S),
    trophies:L.v13of(S).trophies.slice(),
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
function photoEnvText(e, locIdx) {
  var clock = e.night ? 'Ban đêm'
    : e.dusk ? (e.hour < 12 ? 'Bình minh' : 'Chiều tà') : 'Ban ngày';
  if (locIdx !== undefined && L.LOCATIONS[locIdx].kind === 'cave')
    return clock + ' · ' + (e.event === 'muaca' ? 'Mưa Cá'
      : e.weather === 'mua' ? 'Nước dâng' : 'Tối và lặng');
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
      castU:0, phaseT:0, bend:0.12, ambient:mom.ambient, pondMonster:mom.pondMonster,
      catHappy:mom.catHappy, bobber:null, fightFish:null });
    drawSeasonLayer(mom.env, mom.t, mom.loc);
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
    decor:mom.decor, layout:mom.layout, trophies:mom.trophies, t:mom.t, clean:mom.tankClean, foodFx:mom.foodFx,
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
      txt('Bể Cá Của Bạn', x + 40, cy + 34, UI.title, ink, 'left', 900);
      textIn(mom.tankBg.name + ' · ' + mom.tankFish.length + ' cá · ' +
          fmt(mom.tankScore) + ' điểm',
        x + 40, cy + 76, UI.caption, accent, 'left', 500, 800);
      textIn(photoDate(mom.at) + ' · Bể cấp ' + (mom.tankLevel + 1) + ' · ' +
          mom.decor.length + ' món đang bày',
        x + 40, cy + 122, UI.caption, sub, 'left', 640, 700);
      A.drawImg(c, 'v8/icons/exhibition', x + 642, cy + 34, 64, 64, { shadow:true });
    } else {
      txt(L.LOCATIONS[mom.loc].name, x + 40, cy + 34, UI.title, ink, 'left', 900);
      textIn((mom.seasonName && L.LOCATIONS[mom.loc].kind !== 'cave' ? mom.seasonName + ' · ' : '') + photoEnvText(mom.env, mom.loc),
        x + 40, cy + 76, UI.caption, accent, 'left', 500, 800);
      textIn(photoDate(mom.at) + ' · Cấp ' + mom.level + ' · ' + mom.title,
        x + 40, cy + 122, UI.caption, sub, 'left', 640, 700);
      A.drawImg(c, A.locBadge(L.LOCATIONS[mom.loc].id),
        x + 642, cy + 34, 64, 64, { shadow:true });
    }
    txt('Câu Cá Chill', x + 626, cy + 84, UI.caption, wood ? '#ffe79a' : '#8a5f08', 'center', 900);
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
  txt('Chế độ ảnh', 96, 26, UI.body, '#fff3d9', 'left', 900);
  textIn((m.kind === 'tank' ? 'Bể cá của bạn' : L.LOCATIONS[photoMoment(m).loc].name) +
      (m.frozen ? ' · đang giữ yên' : ' · cảnh đang sống'),
    96, 64, UI.caption, 'rgba(225,244,238,.90)', 'left', 520, 700);
  var size = photoCardSize(m);
  var y = 84 + snap2(Math.max(0, H - 300 - size.h) / 2);
  c.fillStyle = 'rgba(3,16,24,.55)'; R(0, y + size.h, W, 10);
  drawPhotoCard(m, 0, y);
  if (T < m.flashUntil) {
    c.save(); c.globalAlpha = 0.75; c.fillStyle = '#ffffff';
    R(0, y, size.w, size.h); c.restore();
  }
  c.fillStyle = '#c9973f'; R(0, H - 216, W, 4);
  [['postcard', 'Bưu thiếp'], ['wood', 'Khung gỗ'], ['clean', 'Ảnh sạch']]
  .forEach(function (it, i) {
    var on = m.style === it[0];
    var b = btn(20 + i * 232, H - 198, 216, 62, it[1], function () {
      m.style = it[0]; SND.play('tap');
    }, { color:on ? TEAL : '#ffffff', textColor:on ? '#fff' : '#5a6b63', size:24 });
    b.label = 'Kiểu ảnh ' + it[1];
  });
  var share = canSharePhoto();
  var freeze = btn(20, H - 120, share ? 216 : 320, 80,
    m.frozen ? 'Chạy tiếp' : 'Giữ yên', function () {
      if (!m.frozen) photoMoment(m);
      m.frozen = !m.frozen; SND.play(m.frozen ? 'plip' : 'tap');
    }, { color:m.frozen ? '#bfe6da' : '#ffffff', textColor:TEAL_D, size:26,
         icon:'icons/clock', iconSize:52 });
  freeze.label = m.frozen ? 'Cho ảnh chạy tiếp' : 'Giữ yên khoảnh khắc';
  if (share) {
    var sh = btn(252, H - 120, 216, 80, 'Chia sẻ', function () { sharePhoto(m); },
      { color:'#1d86c9', size:26, icon:'icons/heart', iconSize:50 });
    sh.label = 'Chia sẻ ảnh PNG';
  }
  var dl = btn(share ? 484 : 356, H - 120, share ? 216 : 344, 80, 'Tải PNG',
    function () { downloadPhoto(m); },
    { color:'#f2b52e', textColor:'#6b4a05', size:28 });
  dl.label = 'Tải ảnh PNG';
  txt('PNG đúng ảnh đang xem · không nút',
    W / 2, H - 16, 19, 'rgba(225,244,238,.82)', 'center', 700);
  closeBtn(W - 84, 4);
}
function drawMapModal() {
  /* Tranh làng chài một tấm 720x1040 đúng lưới x2; ghim theo tọa độ
     MANIFEST, chạm ghim xem thẻ chi tiết ở đáy (đi câu / lưới / kiểu
     lưới), cờ = nơi của tuần, kính lúp = manh mối, huy hiệu mùa = nơi
     đẹp của mùa. Không tint toàn bản đồ. */
  var MAP_Y = 72, MAP_H = Math.max(760, H - 296), MAP_K = MAP_H / 1040;
  A.texture(c, 'wood-dark-teal', 0, 0, W, MAP_Y, 0, 'rgba(5,28,38,.25)');
  A.icon(c, 'location', 44, 36, 58, { shadow:true });
  txt('Bản đồ bờ nước', 82, 26, UI.body, '#fff3d9', 'left', 900);
  textIn('Lưới ' + L.netsPlaced(S) + '/' + L.netsOwned(S),
    82, 62, UI.caption, 'rgba(225,244,238,.88)', 'left', 470, 700);
  A.drawAnchored(c, 'v8/map/village-map', 0, MAP_Y, MAP_H, 0, 0);
  A.drawImg(c, 'v8/map/compass', 664, MAP_Y + 700 * MAP_K, 92, 92, { shadow:true });
  /* v16: cửa hang trong suốt phủ sườn núi trước ghim, không vẽ lại tranh làng */
  A.drawImg(c, 'v16/env/map-hang', 322, MAP_Y + 126 * MAP_K, 214, 166 * MAP_K);
  var PINS = [[270,920],[134,234],[544,484],[248,578],[584,904],[494,202],[322,140]];
  if (ui.mapLoc === null || ui.mapLoc === undefined) ui.mapLoc = S.loc;
  var clue = L.clueInfo(S, env()), se = L.seasonInfo(S);
  var tmap = L.treasureMapInfo(S);
  L.LOCATIONS.forEach(function (loc, i) {
    var px = PINS[i][0], py = MAP_Y + PINS[i][1] * MAP_K;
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
    var label = loc.name + (on && loc.id !== 'hang' ? ' · đang câu' : unlocked ? '' : ' · cấp ' + loc.level);
    var lw = Math.min(392, PF.measure(label, 20, 800) + 30);   /* Hang Nước Ngầm · đang câu một dòng */
    var lx = L.clamp(px - lw / 2, 6, W - lw - 6), ly = py + 10;
    c.fillStyle = sel ? '#0a6e61' : 'rgba(10,38,50,.94)';
    A.rr(c, lx, ly, lw, 44, 12); c.fill();
    A.pxFrame(c, lx + 1, ly + 1, lw - 2, 42, 11, sel ? '#ffe79a' : '#c9973f', 2.4);
    textIn(label, lx + lw / 2, ly + 22, UI.caption, '#fff3d9', 'center', lw - 12, 800);
    buttons.push({ x:L.clamp(px - 78, 0, W - 156), y:py - 108, w:156, h:162,
      label:'Bản đồ: ' + loc.name, o:{},
      cb:(function (idx) { return function () { ui.mapLoc = idx; SND.play('tap'); }; })(i) });
  });
  /* Thẻ chi tiết một nơi */
  var i = ui.mapLoc, loc = L.LOCATIONS[i], unlocked = L.locUnlocked(S, i);
  var net = S.nets[i], seen = locSeen(i), dy = H - 224;   /* v16: thẻ 224px, tên đầy đủ + mô tả không đè nút */
  A.texture(c, 'wood-dark-teal', 0, dy, W, H - dy, 0, 'rgba(5,28,38,.30)');
  c.fillStyle = '#c9973f'; R(0, dy, W, 4);
  A.drawImg(c, A.locBadge(loc.id), 54, dy + 48, 84, 84, { shadow:true });
  textIn(loc.name, 106, dy + 30, UI.label, '#fff3d9', 'left', 420, 900);
  textIn(unlocked ? 'Cá ' + priceMulText(loc.priceMul) + ' · sổ ' + seen + '/12 loài'
                  : 'Cấp ' + loc.level + ' · còn ' + fmt(expToLevel(loc.level)) + ' EXP',
    106, dy + 72, UI.caption, 'rgba(225,244,238,.92)', 'left', 420, 700);
  A.drawPxBar(c, 36, dy + 98, 288, 10,
    unlocked ? seen / 12 : expProgressToLevel(loc.level), '#f2b52e', '#0a2432');
  var notes = [];
  if (V8().weekly.featured === i) notes.push('tuần này');
  if (clue.clue && clue.loc === i) notes.push('manh mối');
  if (tmap.target === i) notes.push('kho báu ' + tmap.dig + '/' + tmap.digNeed + ' cá');
  if (se && se.locs.indexOf(i) >= 0) notes.push('mùa đẹp');
  textBlock(notes.length ? notes.join(' · ') : loc.desc, 36, dy + 116, 292,
    UI.caption, 'rgba(255,231,154,.95)', 'left', 700);
  if (!unlocked) {
    var lb = btn(344, dy + 100, 360, 62, 'Mở ở cấp ' + loc.level, function () {
      SND.play('denied');
      toast('Còn ' + fmt(expToLevel(loc.level)) + ' EXP nữa là tới ' + loc.name);
    }, { color:'#8d7a63', size:25, icon:'icons/lock', iconSize:54 });
    lb.label = 'Khóa: ' + loc.name;
    textBlock(notes.length ? loc.desc : 'Câu thêm để mở nơi này',
      344, dy + 170, 360, UI.caption, 'rgba(225,244,238,.85)', 'left', 700);
  } else {
    var go = btn(344, dy + 96, 174, 60, S.loc === i ? 'Đang câu' : 'Đến câu', function () {
      travelTo(i);
    }, { color: S.loc === i ? '#bfe6da' : TEAL, textColor: S.loc === i ? TEAL_D : '#fff',
         size:23, icon:'icons/nav-fish', iconSize:52 });
    go.label = 'Đến ' + loc.name;
    var nb = btn(526, dy + 96, 178, 60,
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
      var mb = btn(344 + k * 124, dy + 164, 116, 54, it[1], function () {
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
           });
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
  var y0 = 64;
  panel(24, y0, 672, H - y0 - 64, 28);
  A.drawImg(c, 'v8/icons/morning-market', 88, y0 + 58, 92, 92, { shadow:true });
  txt('Chợ Sớm', 152, y0 + 44, UI.title, INK, 'left', 900);
  textIn('Giá bán thẳng · ' + marketDateText(board),
    152, y0 + 88, UI.caption, MUTED, 'left', 410, 700);
  var fy = y0 + 124, featured = board.featuredLocation;
  A.pxRect(c, 52, fy, 616, 96, '#123f4c');
  A.pxFrame(c, 52, fy, 616, 96, 14, '#e8c47a', 4);
  A.drawImg(c, 'v8/icons/price-board', 102, fy + 48, 78, 78);
  textIn(featured.location.name, 154, fy + 34, UI.body,
    '#fff3d9', 'left', 330, 900);
  textIn(featured.unlocked ? 'Chợ đông · +5% cá nơi này'
                           : 'Chợ đông · cấp ' + featured.location.level,
    154, fy + 72, UI.caption, 'rgba(225,244,238,.90)', 'left', 330, 700);
  if (featured.unlocked) {
    var here = S.loc === featured.loc;
    var fb = btn(492, fy + 16, 152, 64, here ? 'Đang ở đây' : 'Đến câu', function () {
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
    A.rr(c, x, y - 22, w, 44, 10); c.fill();
    A.pxFrame(c, x + 1, y - 21, w - 2, 42, 9, '#e8c47a', 2);
    txt(label, x + w / 2, y + 1, entry.protected ? 18 : 24,
      '#ffffff', 'center', 900);
  }

  var y = fy + 112;
  tabs([['cao','Cá được giá'],['nhieu','Chợ đang nhiều']], modal.page ? 'nhieu' : 'cao', y,
    function (t) { modal.page = t === 'nhieu' ? 1 : 0; SND.play('paper'); },
    { x:52, w:616, h:56, noIcons:true, oneRow:true });
  y += 72;
  if (!modal.page) {
  var mktPg = pageSlice(high, modal.marketPage || 0, 4); modal.marketPage = mktPg.page;
  mktPg.items.forEach(function (entry, i) {
    var ry = y + i * 116, sp = entry.species, current = S.loc === entry.loc;
    card(52, ry, 616, 104, current ? '#e2f6ef' : '#ffffff');
    fishBox(sp, 66, ry + 12, 128, 80);
    /* nơi riêng một dòng, tên cá đầy đủ dòng dưới (301px < 304) */
    textIn(entry.location.name + (entry.locationBonus ? ' · đông' : ''),
      210, ry + 30, UI.caption, TEAL_D, 'left', 304, 700);
    textIn(sp.name, 210, ry + 72, UI.body, INK, 'left', 304, 900);
    percentPill(entry, 522, ry + 52);
    A.icon(c, 'arrow-right', 640, ry + 52, 36);
    btn(52, ry, 616, 104,
      'Chợ Sớm: đến ' + entry.location.name + ' câu ' + sp.name,
      function () {
        if (current) { modal = null; goScreen('fish'); SND.play('tap'); }
        else travelTo(entry.loc, ' — ' + sp.name + ' ' +
          marketPercentText(entry.percent));
      }, { invisible:true });
  });
  if (mktPg.pages > 1)
    pager(mktPg.page, mktPg.pages, y + 4 * 116 + 8,
      function (pp) { modal.marketPage = pp; SND.play('paper'); }, { x:52, w:616 });
  } else {
  txt('CHỢ ĐANG NHIỀU', 56, y + 18, UI.caption, '#8a5a12', 'left', 900);
  textIn(board.protected ? 'cấp dưới 6 được giữ giá' : 'chỉ vài loài thường',
    664, y + 18, UI.caption, MUTED, 'right', 330, 700);
  y += 44;
  if (!low.length) {
    A.pxRect(c, 52, y, 616, 72, 'rgba(14,143,125,.14)');
    A.pxFrame(c, 52, y, 616, 72, 10, 'rgba(10,110,97,.45)', 2);
    textIn('Nơi đã mở hôm nay không có loài giảm giá',
      W / 2, y + 36, UI.caption, TEAL_D, 'center', 580, 700);
  }
  low.forEach(function (entry, i) {
    var ry = y + i * 116, sp = entry.species;
    card(52, ry, 616, 104);
    fishBox(sp, 66, ry + 12, 128, 80);
    textIn(sp.name, 210, ry + 38, UI.body, INK, 'left', 304, 900);
    textIn(entry.location.name,
      210, ry + 78, UI.caption, MUTED, 'left', 304, 700);
    percentPill(entry, entry.protected ? 522 : 542, ry + 52);
  });
  y += Math.max(1, low.length) * 116 + 16;
  card(52, y, 616, 104, '#fff6df');
  A.drawImg(c, 'v8/icons/price-board', 100, y + 52, 68, 68);
  textIn(basket.n
      ? 'Giỏ ' + basket.n + ' con · chợ ' +
        (basket.delta ? marketDeltaText(basket.delta) : 'đúng giá gốc')
      : board.protected ? 'Cấp dưới 6 không bị giảm giá'
                        : 'Chỉ tính khi bán thẳng',
    148, y + 36, UI.caption, INK, 'left', 500, 800);
  textIn(basket.n
      ? basket.bonusCount + ' được giá · ' + basket.discountCount +
        ' giảm · đơn giữ giá gốc'
      : 'Đơn, Khách Quý và kỷ lục giữ giá gốc',
    148, y + 74, UI.caption, MUTED, 'left', 500, 700);
  }
  y = y0 + 1056;
  btn(52, y, 300, 72, 'Mở giỏ cá', function () {
    modal = null; goScreen('basket'); SND.play('page');
  }, { color:'#e09a12', size:25, icon:'icons/nav-basket', iconSize:60 });
  btn(368, y, 300, 72, 'Ra câu ngay', function () {
    modal = null; goScreen('fish'); SND.play('splash');
  }, { size:25, icon:'icons/nav-fish', iconSize:60 });
  closeBtn(W - 116, y0 + 16);
}

function drawCalendarModal() {
  var info = calendarInfo(), e = info.env;
  panel(24, 56, 672, H - 112, 28);
  A.icon(c, 'calendar', 80, 112, 68, { shadow:true });
  txt('Lịch bờ nước', 128, 112, UI.title, INK, 'left', 900);
  divider(52, 156, 616);

  A.drawBadge(c, info.phase.icon, 104, 220, 92, '#c9973f', e.night ? '#1c2b57' : '#123d4a');
  txt(gameClock(e.hour), 176, 208, UI.display, INK, 'left', 900);
  txt(info.phase.name + (e.night && L.LOCATIONS[S.loc].kind !== 'cave' ? ' · cá đêm đang ra' : ''), 180, 264, UI.body, TEAL_D, 'left', 900);
  textIn('Ngày = 8 phút thật\nTrời đổi 3 phút', 668, 220, UI.caption, MUTED, 'right', 220, 700);
  var bx = 52, bw = 616;
  [[0,5.5,'#1c2b57'],[5.5,7.5,'#e8935a'],[7.5,17,'#4fb6d9'],[17,19,'#c96a7d'],[19,24,'#1c2b57']]
    .forEach(function (seg) {
      A.pxRect(c, bx + bw * seg[0] / 24, 300, bw * (seg[1] - seg[0]) / 24, 28, seg[2]);
    });
  A.pxFrame(c, bx, 300, bw, 28, 8, 'rgba(74,52,28,.85)', 4);
  var mx = bx + bw * e.hour / 24;
  A.pxRect(c, mx - 3, 290, 6, 48, '#ffffff');
  A.pxRect(c, mx - 1, 290, 2, 48, '#e83a3a');
  A.circ(c, mx, 286, 9, '#e83a3a'); A.circ(c, mx, 286, 4, '#ffe79a');
  [0,6,12,18,24].forEach(function (h) {
    txt(h + 'h', bx + bw * h / 24, 352, UI.caption, MUTED,
      h === 0 ? 'left' : h === 24 ? 'right' : 'center', 800);
  });
  divider(52, 380, 616);

  txt('NGAY BÂY GIỜ', 52, 412, UI.caption, '#8a5a12', 'left', 900);
  var inCave = L.LOCATIONS[S.loc].kind === 'cave';
  if (inCave && e.weather !== 'mua') A.drawImg(c, 'v16/icons/hang', 96, 472, 82, 82, { shadow:true });
  else A.icon(c, weatherIcon(e), 96, 472, 82, { shadow:true });
  txt(inCave ? (e.weather === 'mua' ? 'Nước dâng' : 'Tối và lặng') : weatherName(e),
    156, 456, UI.title, INK, 'left', 900);
  txt('Đổi sau ' + countdownText(e.weatherEnds - info.now), 156, 504, UI.caption, MUTED, 'left', 700);
  txt('Cá hiếm +' + Math.round(info.rareTotal * 100) + '%', 668, 456, UI.label, TEAL_D, 'right', 900);
  var parts = [];
  if (info.rareWeather) parts.push('trời +' + Math.round(info.rareWeather * 100) + '%');
  if (info.rareNight) parts.push('đêm +' + Math.round(info.rareNight * 100) + '%');
  if (info.rareEvent) parts.push('sự kiện +' + Math.round(info.rareEvent * 100) + '%');
  if (e.weather === 'mua') parts.push('cắn nhanh');
  /* v10: chỉ ghi chi tiết khi có từ hai nguồn cộng lại (một nguồn thì
     trùng ý con số tổng), và căn phải ngay dưới con số tổng. */
  /* chi tiết nguồn không vẽ nữa: dải sự kiện ngay dưới đã nói rõ */
  var calEvent = inCave && e.event === 'trangtron' ? null : e.event;
  A.pxRect(c, 52, 556, 616, 68, calEvent ? '#123f4c' : 'rgba(122,90,54,.14)');
  if (calEvent) {
    A.icon(c, calEvent === 'muaca' ? 'fish-rain' : 'full-moon', 92, 590, 52);
    textIn(inCave ? 'Mưa Cá! Nước trong hang dâng mạnh, cá quẫy khắp mạch.'
        : L.EVENT_INFO[calEvent].name + ' ' + L.EVENT_INFO[calEvent].desc,
      132, 590, UI.caption, '#ffe79a', 'left', 516, 700);
  } else {
    A.icon(c, 'sparkles', 92, 590, 44);
    textIn(inCave ? 'Trong hang chỉ mưa ngoài núi mới làm nước dâng' : 'Chưa có sự kiện — chờ mưa, đêm trăng', 132, 590, UI.caption, MUTED, 'left', 516, 700);
  }
  divider(52, 656, 616);

  txt('SẮP TỚI', 52, 684, UI.caption, '#8a5a12', 'left', 900);
  var rows = [];
  if (info.nextPhase) rows.push([info.nextPhase.phase.icon,
    info.nextPhase.phase.name + ' ' + gameClock(info.nextPhase.env.hour),
    info.nextPhase.at - info.now]);
  if (info.eventChange) rows.push([
    (e.event || info.eventChange.env.event) === 'muaca' ? 'fish-rain' : 'full-moon',
    e.event ? L.EVENT_INFO[e.event].name + ' kết thúc'
            : L.EVENT_INFO[info.eventChange.env.event].name + ' bắt đầu',
    info.eventChange.at - info.now]);
  if (!rows.length) txt('Bờ nước đang yên', 52, 736, UI.body, MUTED, 'left', 700);
  rows.forEach(function (r, i) {
    var ry = 736 + i * 62;
    if (i) divider(52, ry - 31, 616);
    A.icon(c, r[0], 84, ry, 50);
    textIn(r[1], 124, ry, UI.body, INK, 'left', 292, 800);
    textIn('sau ' + countdownText(r[2]), 668, ry, UI.caption, TEAL_D, 'right', 244, 700);
  });
  divider(52, 838, 616);

  txt('MƯA NẮNG TIẾP THEO', 52, 866, UI.caption, '#8a5a12', 'left', 900);
  info.slots.forEach(function (slot, i) {
    var x = 52 + (i % 2) * 316, y = 892 + Math.floor(i / 2) * 120;
    c.fillStyle = i === 0 ? '#123f4c' : 'rgba(122,90,54,.12)';
    A.rr(c, x, y, 300, 108, 16); c.fill();
    A.icon(c, weatherIcon(slot.env), x + 48, y + 56, 66, { shadow:true });
    txt(i === 0 ? 'BÂY GIỜ' : '+' + Math.max(1, Math.round((slot.start - info.now) / 60000)) + ' PHÚT',
      x + 92, y + 24, UI.caption, i === 0 ? '#ffe79a' : MUTED, 'left', 900);
    txt(weatherName(slot.env), x + 92, y + 60, UI.body, i === 0 ? '#ffffff' : INK, 'left', 900);
    var slotEvent = i === 0 && e.event ? e.event : slot.events[0];
    textIn(slotEvent ? L.EVENT_INFO[slotEvent].name.replace('!', '')
        : i === 0 ? 'tới ' + gameClock(L.envAt(slot.end + 1).hour)
                  : 'từ ' + gameClock(slot.env.hour),
      x + 92, y + 94, UI.caption, slotEvent ? '#d98f0a' : i === 0 ? '#bfe6da' : MUTED,
      'left', 188, 700);
  });
  btn(52, 1140, 196, 64, 'Mở bản đồ', function () {
    SND.play('paper'); modal = { type:'locations' };
  }, { color:'#1d86c9', size:UI.caption, icon:'icons/location', iconSize:44 });
  var marketCal = btn(262, 1140, 196, 64, 'Chợ Sớm', function () {
    SND.play('paper'); modal = { type:'market' };
  }, { color:'#e09a12', size:UI.caption, icon:'v8/icons/price-board', iconSize:44 });
  marketCal.label = 'Chợ Sớm hôm nay';
  btn(472, 1140, 196, 64, 'Ra câu ngay', function () {
    modal = null; goScreen('fish'); SND.play('splash');
  }, { size:UI.caption, icon:'icons/nav-fish', iconSize:44 });
  closeBtn(W - 116, 76);
}

function drawSellBasketModal(m) {
  var commonMode = m.mode === 'common', now = Date.now();
  var entries = commonMode ? commonBasketEntries(now) : basketEntries('gia', now);
  var kept = basketEntries('moi', now).filter(function (e) { return !!e.keep; });
  var summary = L.marketSummary(S, entries.map(function (e) { return e.f; }), now);
  var total = summary.total;
  var rows = Math.min(4, entries.length), hasMore = entries.length > 4;
  var listBottom = rows ? 344 + (rows - 1) * 80 + 42 + (hasMore ? 42 : 0) : 400;
  var keptY = listBottom + 18, btnY = keptY + 74, panelH = btnY + 78 + 38;
  var y0 = Math.round((H - panelH) / 2);
  panel(48, y0, 624, panelH, 34);
  A.icon(c, 'coin-pouch', 112, y0 + 74, 84, { shadow:true });
  txt(commonMode ? 'Bán cá thường?' : 'Bán hết cả giỏ?', 168, y0 + 60, 36, INK, 'left', 900);
  textIn(commonMode ? 'Chỉ cá Thường + Khá'
                    : 'Cả cá GIỮ cũng đi theo mẻ này',
    168, y0 + 102, 21, commonMode ? MUTED : '#c94a4a', 'left', 404, 700);
  A.pxRect(c, 72, y0 + 132, 576, 78, '#123f4c');
  A.pxFrame(c, 72, y0 + 132, 576, 78, 14, '#e8c47a', 4);
  txt(entries.length + ' con', 112, y0 + 172, 34, '#ffffff', 'left', 900);
  A.icon(c, 'coin', 392, y0 + 171, 58);
  textIn('+' + fmt(total) + ' xu', 620, y0 + 172, 38, '#ffe79a', 'right', 200, 900);
  A.pxRect(c, 72, y0 + 222, 576, 72,
    summary.delta < 0 ? 'rgba(201,74,74,.13)' : 'rgba(14,143,125,.15)');
  A.pxFrame(c, 72, y0 + 222, 576, 72, 12,
    summary.delta < 0 ? 'rgba(201,74,74,.50)' : 'rgba(10,110,97,.50)', 2);
  A.drawImg(c, 'v8/icons/price-board', 112, y0 + 258, 66, 66);
  textIn('Chợ Sớm ' + (summary.delta ? marketDeltaText(summary.delta) : 'đúng giá gốc'),
    152, y0 + 246, 22, summary.delta < 0 ? '#c94a4a' : TEAL_D, 'left', 480, 900);
  textIn('Gốc ' + fmt(summary.baseTotal) + ' xu · ' + summary.bonusCount +
      ' được giá · ' + summary.discountCount + ' giảm',
    152, y0 + 276, 18, MUTED, 'left', 480, 700);
  if (!entries.length)
    txt('Không còn con nào để bán trong mẻ này', W / 2, y0 + 348, 25, MUTED, 'center', 800);
  entries.slice(0, 4).forEach(function (e, i) {
    var ry = y0 + 344 + i * 80;
    if (i) A.pxRect(c, 84, ry - 40, 552, 2, 'rgba(122,90,54,.25)');
    A.drawFish(c, e.sp, e.f.variant, 116, ry, 92, 1, T,
      { phase:e.sp.index, maxH:52, noShadow:true });
    textIn(e.sp.name, 176, ry - 18, UI.caption, INK, 'left', 292, 900);
    textIn((e.keep ? 'GIỮ ' + e.keep.label : L.RARITIES[e.sp.rarity].name) +
      ' · ' + e.f.size + ' cm', 176, ry + 18, UI.caption,
      e.keep ? '#c94a4a' : MUTED, 'left', 342, 700);
    var hasTag = !!marketTagText(e.market);
    textIn(fmt(e.price) + ' xu', 636, ry + (hasTag ? -18 : 0), UI.caption,
      '#8a5f08', 'right', 160, 900);
    if (hasTag) drawMarketTag(e.market, 636, ry + 20, 'right');
  });
  if (hasMore)
    txt('và ' + (entries.length - 4) + ' con nữa trong mẻ này',
      W / 2, y0 + listBottom - 18, 20, MUTED, 'center', 800);
  var rareN = kept.filter(function (e) { return e.keep.code === 'hiem' || e.keep.code === 'bien-the'; }).length;
  var newN = kept.filter(function (e) { return e.keep.code === 'moi'; }).length;
  var recN = kept.filter(function (e) { return e.keep.code === 'ky-luc'; }).length;
  A.pxRect(c, 72, y0 + keptY, 576, 60, commonMode ? 'rgba(14,143,125,.16)' : 'rgba(201,74,74,.14)');
  A.pxFrame(c, 72, y0 + keptY, 576, 60, 10, commonMode ? 'rgba(10,110,97,.55)' : 'rgba(201,74,74,.55)', 2);
  A.icon(c, commonMode ? 'check' : 'warning', 104, y0 + keptY + 26, 44);
  textIn(kept.length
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
  var tinfo = L.tankFishInfo(f);
  var sp = tinfo.species || { id:f.sp, loc:tinfo.loc, index:0, rarity:4,
    name:tinfo.speciesName, night:false }, rec = S.collection[f.sp] || {};
  var market = L.marketPriceInfo(S, f, Date.now());
  waterInset(76, 238, 568, 248, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
  c.save(); A.rr(c, 76, 238, 568, 248, 24); c.clip();
  A.drawAnchored(c, 'tank-rong', 132, 490, 164, 0.5, 1.0);
  A.drawAnchored(c, 'tank-sanh', 596, 490, 92, 0.5, 1.0);
  if (f.monsterBaby) A.drawMonster(c, f.monsterId + '-con', W / 2, 366, 420, 1, T, { maxH:208 });
  else A.drawFish(c, sp, f.variant, W / 2, 366 + Math.sin(T * 2.2) * 7, 392, 1, T,
    { phase:sp.index, maxH:208, glow:sp.rarity >= 2 });
  c.restore();
  if (f.name) {
    A.pxRect(c, 96, 258, 214, 42, '#123f4c');
    A.pxFrame(c, 96, 258, 214, 42, 10, '#e8c47a', 2);
    A.icon(c, 'pencil', 122, 279, 36);
    textIn(f.name, 148, 280, 22, '#ffe79a', 'left', 156, 900);
  }
  if (marketTagText(market)) drawMarketTag(market, 624, 279, 'right');
  textIn((f.name ? f.name + ' · ' : '') + sp.name, W / 2, 532, UI.title, INK, 'center', 560, 900);
  if (f.monsterBaby) txt('THỦY QUÁI CON · KHÔNG BÁN · KHÔNG NHÂN GIỐNG', W / 2, 580, UI.caption, '#7a4a9e', 'center', 900);
  else rarityPill(sp, f.variant, W / 2, 580, 'center');
  [['ruler', f.size + ' cm'], ['scale', f.kg + ' kg'],
   ['sprout', '+' + Math.round((f.growth || 0) * 100) + '% lớn'],
   ['coin', marketCoinText(market ? market.price : L.baseSellPrice(S, f))]].forEach(function (it, i) {
    var x = 76 + (i % 2) * 292, y = 612 + Math.floor(i / 2) * 76;
    card(x, y, 276, 64);
    A.icon(c, it[0], x + 40, y + 32, 42);
    textIn(it[1], x + 76, y + 32, UI.body, '#40544e', 'left', 184, 900);
  });
  if (f.trait || f.gen) {
    if (f.trait) A.drawImg(c, 'v8/traits/' + f.trait, 104, 796, 52, 52);
    textIn((f.trait ? L.FISH_TRAITS[f.trait].name + ' · ' + L.FISH_TRAITS[f.trait].desc : 'Cá con') +
      (f.gen ? ' · đời ' + f.gen : ''), 140, 796, UI.caption, '#7a4a9e', 'left', 500, 800);
  }
  A.icon(c, 'location', 104, 848, 44);
  textIn('Quê nhà: ' + L.LOCATIONS[sp.loc].name + (sp.night ? ' · loài hay ra ban đêm' : ''),
    140, 848, UI.caption, INK, 'left', 500, 700);
  A.icon(c, 'nav-collection', 104, 896, 44);
  textIn(f.monsterBaby ? 'Con của ' + tinfo.monster.name + ' · cúp và kỷ lục ở Sổ Thủy Quái'
               : rec.n ? 'Sổ: gặp ' + rec.n + ' lần · to nhất ' + rec.best + ' cm'
               : 'Sổ cá: bé này chưa có dòng riêng',
    140, 896, UI.caption, INK, 'left', 500, 800);
  btn(72, 936, 178, 72, 'Đặt tên', function () { openFishNameInput(f); },
    { size:24, icon:'icons/pencil', iconSize:54 });
  btn(262, 936, 178, 72, 'Về giỏ', function () {
    if (L.basketFull(S)) {
      SND.play('denied');
      toast('Giỏ đầy ' + L.basketCap(S.upgrades.basket) + ' con — bán bớt trước nhé');
      return;
    }
    S.tank.fish.splice(idx, 1); S.basket.push(f); modal = null;
    SND.play('splash'); toast((f.name || sp.name) + ' đã về giỏ cá'); save(true);
  }, { color:'#1d86c9', size:24, icon:'icons/nav-basket', iconSize:58,
       disabled:!!f.monsterBaby, reason:'Thủy quái con ở trong bể nhé' });
  btn(452, 936, 196, 72, 'Bán ' + marketCoinText(market ? market.price : L.baseSellPrice(S, f)), function () {
    var j = S.tank.fish.indexOf(f); if (j < 0) { modal = null; return; }
    var p = L.sellTankAt(S, j, Date.now()); modal = null; SND.play('coins');
    toast('Đã bán ' + (f.name || sp.name) + ' · +' + fmt(p) + ' xu'); save(true);
  }, { color:'#e09a12', size:23, icon:'icons/coin-pouch', iconSize:56,
       disabled:!!f.monsterBaby, reason:'Thủy quái con là con cưng, không bán được' });
  textIn(market && market.percent
      ? 'Giá gốc ' + fmt(market.basePrice) + ' xu · chợ ' + marketDeltaText(market.delta)
      : 'Cá no bụng, bể sạch sẽ lớn dần mỗi ngày',
    W / 2, 1040, UI.caption, MUTED, 'center', 580, 700);
  closeBtn(W - 142, 156);   /* trên cùng, sau mọi nút của thẻ cá */
}

function drawCatGiftModal(m) {
  var r = m.gift;
  panel(66, 330, W - 132, 560, 34);
  A.drawImg(c, 'v8/props/cat-cushion', W / 2 - 120, 522, 220, 176);
  A.drawCat(c, W / 2 - 120, 528, 1.05, T, true);
  A.drawImg(c, 'v8/icons/mochi-gift', W / 2 + 130, 480, 180, 180, { shadow:true });
  A.drawImg(c, 'v8/props/cat-feather-wand', W / 2 + 230, 545, 120, 108);
  txt('Quà của Mochi', W / 2, 640, 42, INK, 'center', 900);
  textBlock(r.text + '.', W / 2, 676, 500, UI.body, MUTED, 'center', 700);
  textIn((r.coins || r.shells ? rewardText(r.coins, r.shells, r.exp)
        : '+' + r.exp + ' EXP') + ' · thân ' + r.bond + '/100',
    W / 2, 784, 24, '#8a5f08', 'center', 520, 900);
  btn(180, 816, 360, 68, 'Cảm ơn Mochi!', function () { modal = null; SND.play('purr'); },
    { size:27, icon:'v8/icons/cat-toy', iconSize:62 });
}
function drawReputationModal(m) {
  panel(66, 320, W - 132, 580, 34);
  A.drawImg(c, 'v8/icons/reputation', W / 2, 470, 210, 210, { shadow:true });
  txt('UY TÍN CẤP ' + m.rep.level + '!', W / 2, 612, 42, INK, 'center', 900);
  textIn(m.rep.name, W / 2, 664, 32, TEAL_D, 'center', 540, 900);
  var perks = [];
  if (m.rep.level >= 4) perks.push('4 ô đơn trên bảng làng');
  if (m.rep.coinBonus) perks.push('tiền đơn +' + Math.round(m.rep.coinBonus * 100) + '%');
  if (m.rep.shellBonus) perks.push('mỗi đơn thêm 1 vỏ sò');
  perks.push(m.rep.rerollsPerDay + ' lượt đổi đơn mỗi ngày');
  textBlock(perks.join(' · ') + '.', W / 2, 700, 500, UI.caption, MUTED, 'center', 700);
  textIn('Vừa giao: ' + rewardText(m.order.coins, m.order.shells, m.order.exp),
    W / 2, 792, UI.caption, '#8a5f08', 'center', 560, 800);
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
    var moved = 0, movedFish = [];
    (a.fishes || [a.fish]).forEach(function (f) {
      var j = S.basket.indexOf(f);
      if (j >= 0 && L.toTank(S, j)) { moved++; movedFish.push(f); }
    });
    if (moved) { SND.play('splash'); toast(moved > 1 ? 'Đã thả cả cặp vào bể' : 'Đã thả vào bể');
      movedFish.forEach(warnTankOrderFish); }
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
  var trait = f.trait && L.FISH_TRAITS[f.trait] ? L.FISH_TRAITS[f.trait].name : '';
  var parts = [];
  parts.push(f.variant === 'vang' ? 'Vàng' : f.variant === 'cauvong' ? 'Cầu Vồng' : 'Thường');
  if (f.gen) parts.push('đời ' + f.gen);
  parts.push(trait || f.size + ' cm');
  var meta = parts.join(' · ');
  return PF.measure(meta, 18, 700) > 290 ? parts.slice(1).join(' · ') : meta;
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
  A.pxRect(c, x + 10, y + 10, tw, 40, f ? '#123f4c' : '#6b4a05');
  A.pxFrame(c, x + 10, y + 10, tw, 40, 8, '#e8c47a', 2);
  txt(tag, x + 10 + tw / 2, y + 30, UI.caption, '#ffe79a', 'center', 900);
  textIn(f ? (f.name || 'Chưa đặt tên') : 'Bạn còn thiếu',
    x + 136, y + 140, UI.caption, INK, 'center', 288, 900);
  textIn(f ? tankPlanFishMeta(f) : 'Chưa có con này',
    x + 136, y + 174, UI.caption, MUTED, 'center', 288, 700);
}
function drawTankPlanModal() {
  var plan = L.tankPlan(S, Date.now()), exh = plan.exhibition;
  panel(28, 84, 664, 1112, 34);
  A.icon(c, 'nav-tank', 92, 148, 80, { shadow:true });
  txt('Kế hoạch bể', 148, 132, 38, INK, 'left', 900);
  textIn(plan.count + '/' + plan.cap + ' con · vui ' + plan.happy +
      '/100 · ~' + fmt(plan.income) + ' xu/giờ',
    148, 176, 20, MUTED, 'left', 466, 700);

  panel(52, 210, 616, 240, 24, '#fff6df');
  txt('VIỆC TIẾP THEO', 76, 238, 18, '#8a5a12', 'left', 900);
  textIn(plan.next.title, 76, 276, 29, INK, 'left', 568, 900);
  wrap(plan.next.text, 76, 318, 568, 22, '#33475a', 'left', 30, 700);
  var nextBtn = btn(340, 386, 304, 54, plan.next.action.label, function () {
    tankPlanAction(plan.next.action);
  }, { size:23, icon:'icons/arrow-right', iconSize:42 });
  nextBtn.label = 'Kế hoạch tiếp: ' + plan.next.action.label;

  panel(52, 466, 616, 452, 24);
  txt('NHÂN GIỐNG', 76, 492, 18, '#8a5a12', 'left', 900);
  textIn(plan.pair
      ? (plan.chosen ? 'Cặp bạn đã chọn' : 'Tự động: đời cao nhất') +
        (plan.pairs.length > 1 ? ' · ' + plan.pairs.length + ' cặp' : '')
      : plan.candidate ? 'Ứng viên gần nhất' : 'Chưa có cặp',
    644, 492, 19, '#7a4a9e', 'right', 380, 700);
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
    textIn(sp.name, W / 2, 522, 25, INK, 'center', 568, 900);
    tankPlanSlot(76, 542, sp, slots[0][0], slots[0][1], 1);
    tankPlanSlot(372, 542, sp, slots[1][0], slots[1][1], -1);
    A.icon(c, 'heart', W / 2, 598, 54, { shadow:true });
  } else {
    A.drawImg(c, 'v8/icons/tank-theme', W / 2, 594, 150, 150);
    txt(plan.count ? 'Chưa loài nào có hai con' : 'Bể chưa có cá',
      W / 2, 690, 24, INK, 'center', 900);
  }
  if (plan.forecast) {
    textIn(plan.forecast.text, W / 2, 740, 22, '#8a5f08', 'center', 604, 700);
    textIn(plan.forecast.traitText.replace('Chắc có 1 tính cách: ', 'Tính cách: ').replace('Chắc có 1 tính cách, ', '1 tính cách, '), W / 2, 770, 20, MUTED, 'center', 604, 700);
  } else if (plan.candidate) {
    textIn('Quê nhà: ' + plan.candidate.location.name +
        (sp.night && plan.candidate.location.kind !== 'moon' ? ' · loài hay ra ban đêm' : '') +
        (plan.candidate.unlocked ? '' : ' · mở ở cấp ' + plan.candidate.location.level),
      W / 2, 740, 22, TEAL_D, 'center', 568, 900);
    textIn('Cùng loài, chừa 1 chỗ, vui 60 và sạch 55.',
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
  var bw = (584 - (defs.length - 1) * 12) / defs.length;
  defs.forEach(function (d, i) {
    var b = btn(68 + i * (bw + 12), 854, bw, 54, d.label, d.cb,
      { color:d.color, textColor:d.textColor, size:22 });
    b.label = 'Kế hoạch nhân giống: ' + d.label;
  });

  panel(52, 934, 616, 138, 24);
  A.drawImg(c, 'v8/icons/exhibition', 104, 1002, 92, 92, { shadow:true });
  txt('TRIỂN LÃM TUẦN NÀY', 164, 962, 18, '#8a5a12', 'left', 900);
  var tierShort = ['Xinh','Đẹp','Ấn Tượng','H.Thoại','Ánh Trăng','Nhớ Tên'];
  textIn(fmt(exh.score) + ' điểm' + (exh.tier ? ' · ' + tierShort[exh.tier - 1] : ''),
    164, 996, 27, INK, 'left', 308, 900);
  textIn(exh.canClaim ? 'Có thưởng đang chờ nhận'
      : exh.next ? 'Còn ' + fmt(plan.exhibitionNeed) + ' điểm tới ' + tierShort[exh.tier]
      : 'Bậc cao nhất rồi',
    160, 1028, 19, MUTED, 'left', 320, 700);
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
    textIn('Chưa có xu chờ · bể sinh ~' + fmt(plan.income) + ' xu mỗi giờ',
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
      : 'Cá con có tính cách, đời gen tăng dần', 172, 322, 20, MUTED, 'left', 700);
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
    textIn((f.name || pv.species.name) + (f.gen ? ' · đời ' + f.gen : ''),
      x + 131, 566, 21, INK, 'center', 260, 800);
    textIn((f.variant === 'vang' ? 'Cá Vàng' : f.variant === 'cauvong' ? 'Cầu Vồng' : 'Cá thường') +
      (f.trait ? ' · ' + L.FISH_TRAITS[f.trait].name : ''),
      x + 131, 594, 19, MUTED, 'center', 260, 700);
  });
  A.icon(c, 'heart', W / 2, 452, 72, { shadow:true });
  card(76, 626, W - 152, 164, '#fff6df');
  textIn('Bé ' + pv.species.name + ' đời ' + pv.generation, W / 2, 662, 30, INK, 'center', 540, 900);
  txt('Vàng ' + Math.round(pv.chances.vang * 1000) / 10 + '% · Cầu Vồng ' +
      Math.round(pv.chances.cauvong * 1000) / 10 + '%', W / 2, 706, 23, '#8a5f08', 'center', 900);
  textBlock(pv.traits.length
      ? 'Dễ thừa hưởng tính cách bố mẹ: ' +
        pv.traits.map(function (t) { return L.FISH_TRAITS[t].name; }).join(', ') + '.'
      : 'Tính cách bé sẽ là Khỏe, Lấp Lánh, Lớn Nhanh hoặc Hiền.',
    W / 2, 724, 520, UI.caption, MUTED, 'center', 700);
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
  textIn(sp.name + (f.gen ? ' · đời ' + f.gen : '') +
    (f.variant === 'vang' ? ' · CÁ VÀNG' : f.variant === 'cauvong' ? ' · CẦU VỒNG' : ''),
    W / 2, 692, 27, TEAL_D, 'center', 540, 900);
  if (f.trait) textBlock('Tính cách ' + L.FISH_TRAITS[f.trait].name + ': ' + L.FISH_TRAITS[f.trait].desc + '.',
    W / 2, 724, 500, UI.body, MUTED, 'center', 700);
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
      var x = 48 + (i % 2) * 326, y = 232 + Math.floor(i / 2) * 272, e = it[1];
      card(x, y, 310, 256);
      txt(it[0], x + 155, y + 30, 20, '#8a5a12', 'center', 900);
      if (!e) {
        A.pxRect(c, x + 16, y + 52, 278, 104, '#173a46');
        A.icon(c, 'fish', x + 155, y + 104, 80);
        txt('Chưa có kỷ lục', x + 155, y + 196, UI.body, MUTED, 'center', 800);
        return;
      }
      waterInset(x + 16, y + 48, 278, 96, e.location.id, e.species.rarity >= 3);
      c.save(); A.rr(c, x + 16, y + 48, 278, 96, 16); c.clip();
      A.drawFish(c, e.species, e.derived ? '' : e.variant, x + 155, y + 96, 240, 1, T,
        { phase:e.species.index, maxH:90, glow:e.species.rarity >= 2 });
      c.restore();
      textIn(e.species.name, x + 155, y + 172, UI.body, INK, 'center', 306, 900);
      textBlock(it[2](e), x + 155, y + 190, 282, UI.caption, MUTED, 'center', 700);
    });
    var sy = 792;
    [['v8/icons/streak-flame', r.streak.bestCatch, 'Chuỗi cá'],
     ['icons/golden-fish', r.streak.bestRare, 'Chuỗi Hiếm+'],
     ['icons/calendar', r.streak.bestDay, 'Ngày liền'],
     ['v8/icons/fish-gen', r.maxGen ? 'Đời ' + r.maxGen : '—', 'Đời cá cao']]
    .forEach(function (it, i) {
      var x = 48 + i * 164;
      card(x, sy, 154, 140);
      A.drawImg(c, it[0], x + 77, sy + 40, 66, 66);
      textIn('' + it[1], x + 77, sy + 90, UI.label, INK, 'center', 142, 900);
      textIn(it[2], x + 77, sy + 122, UI.caption, MUTED, 'center', 146, 700);
    });
    card(48, 948, W - 96, 104, '#fff6df');
    textIn(fmt(r.casts.total) + ' quăng · ' + fmt(r.catches.hand) + ' cá tay · ' +
      fmt(r.catches.net) + ' lưới', W / 2, 984, UI.caption, INK, 'center', 600, 800);
    textIn('Bể ' + fmt(r.bestTankScore) + ' điểm · ' + r.ordersDone + ' đơn · ' +
      r.cluesDone + ' manh mối · ' + r.setsClaimed + '/' + L.COLLECTION_SETS.length + ' bộ',
      W / 2, 1020, UI.caption, MUTED, 'center', 600, 700);
  } else {
    /* v16: 7 nơi = trang 4 + trang 3, giữ nguyên cao hàng */
    r.locations.slice((ui.recordPage - 1) * 4, ui.recordPage * 4).forEach(function (it, i) {
      var y = 232 + i * 132;
      card(48, y, W - 96, 120, it.unlocked ? '#ffffff' : 'rgba(226,238,242,.92)');
      c.save(); if (!it.unlocked) c.globalAlpha = 0.5;
      A.drawImg(c, A.locBadge(it.location.id), 116, y + 60, 112, 112);
      c.restore();
      textIn(it.location.name + (it.unlocked ? '' : ' · cấp ' + it.location.level),
        190, y + 30, UI.body, INK, 'left', it.unlocked ? 330 : 460, 900);
      textIn(it.species + '/12 loài · ' + fmt(it.catches) + ' cá · ' + fmt(it.casts) + ' quăng',
        190, y + 68, UI.caption, MUTED, 'left', 346, 700);
      textIn('Vàng ' + it.goldenSpecies + ' · Cầu Vồng ' + it.rainbowSpecies + ' loài',
        190, y + 102, UI.caption, '#8a5f08', 'left', 330, 700);
      if (it.longest) {
        A.drawFish(c, it.longest.species, '', 596, y + 48, 140, 1, T,
          { phase:it.longest.species.index, maxH:66, noShadow:true });
        textIn(it.longest.size + ' cm', 596, y + 98, 20, TEAL_D, 'center', 150, 900);
      }
    });
    txt('Lượt quăng theo nơi tính từ bản này',
      W / 2, 1062, 19, MUTED, 'center', 700);
  }
  pager(ui.recordPage, 1 + Math.ceil(r.locations.length / 4), 1096, function (p) { ui.recordPage = p; SND.play('paper'); }, { x:48, w:W - 96 });
  closeBtn(W - 122, 108);
}
function drawTitlesModal() {
  panel(28, 92, W - 56, 1096, 34);
  A.drawImg(c, 'v8/frames/profile-avatar', 100, 176, 132, 132, { shadow:true });
  txt('Danh hiệu', 182, 152, 40, INK, 'left', 900);
  textIn('Đang hiện: ' + L.titleOf(S), 182, 198, 22, TEAL_D, 'left', 430, 800);
  var auto = btn(48, 258, W - 96, 72, 'Theo cấp: ' + L.levelTitle(S), function () {
    L.selectTitle(S, ''); SND.play('tap'); toast('Danh hiệu theo cấp'); save(true);
  }, { color: V8().title ? '#ffffff' : '#bfe6da', textColor:TEAL_D, size:24,
       icon:'icons/title-medal', iconSize:60 });
  auto.label = 'Danh hiệu theo cấp';
  var list = L.titleList(S);
  var pg = pageSlice(list, ui.titlePage, 3); ui.titlePage = pg.page;
  pg.items.forEach(function (it, i) {
    var y = 348 + i * 236;
    card(48, y, W - 96, 220, it.selected ? '#dff6e8' : it.earned ? '#fff6df' : '#ffffff');
    c.save(); if (!it.earned) c.globalAlpha = 0.5;
    A.drawImg(c, 'v8/frames/record-medal', 116, y + 110, 88, 108);
    c.restore();
    var titleH = textBlock(it.title.name, 172, y + 12, 358, UI.body, INK, 'left', 900);
    textIn(it.title.text, 172, y + 20 + titleH + 18, UI.caption, MUTED, 'left', 338, 700);
    bar(172, y + 184, 240, 14, it.progress / it.target, it.earned ? '#f2b52e' : '#3fa9f5');
    txt(fmt(it.progress) + '/' + fmt(it.target), 424, y + 191, UI.caption, INK, 'left', 800);
    var b = btn(530, y + 74, 142, 72, it.selected ? 'Đang dùng' : it.earned ? 'Chọn' : 'Chưa mở',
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
  pager(pg.page, pg.pages, 1096, function (p) { ui.titlePage = p; SND.play('paper'); }, { x:48, w:W - 96 });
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
         [36,'Sổ cá nửa dày'],[48,'Người giữ sổ'],[60,'Gần trọn bờ nước'],[72,'Trọn bờ nước'],[84,'Trọn cả mạch nước']]),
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
  textIn(photoDate(j.created) + ' · ngày thứ ' + fmt(j.days) +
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
      textIn('Quăng một cần là có dòng đầu tiên.',
        194, y + 120, 20, MUTED, 'left', 450, 700);
    } else [
      ['icons/nav-fish', fmt(today.cast || 0), 'Lượt quăng'],
      ['icons/fish', fmt(today.catch || 0), 'Cá bắt'],
      ['icons/sparkles', fmt(today.rare || 0), 'Cá Hiếm+'],
      ['icons/coin-pouch', fmtBox(today.coins || 0), 'Xu vào túi']
    ].forEach(function (it, i) {
      var cx = 156 + i * 148;
      A.drawImg(c, it[0], cx, y + 72, 56, 56, { shadow:true });
      textIn(it[1], cx, y + 110, UI.body, INK, 'center', 138, 900);
      textIn(it[2], cx, y + 142, UI.caption, MUTED, 'center', 140, 700);
    });
    var rows = [
      ['icons/nav-fish', 'TAY CÂU', j.tracks.caught,
       fmt(r.casts.total) + ' quăng · ' + fmt(r.catches.hand) + ' cá tay · ' +
       fmt(r.catches.net) + ' lưới', 'cá'],
      ['v8/icons/set-album', 'SỔ CÁ', j.tracks.species,
       r.species + '/' + L.SPECIES.length + ' loài · ' + r.setsClaimed + '/' + L.COLLECTION_SETS.length + ' bộ đã nhận', 'loài'],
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
      textIn(fmt(tr.value), 656, ty + 32, 30, TEAL_D, 'right', 130, 900);
      textIn(tr.current ? tr.current[1] : 'Chưa chạm mốc đầu',
        196, ty + 60, UI.body, INK, 'left', 340, 900);
      textIn(it[3], 196, ty + 96, UI.caption, MUTED, 'left', 460, 700);
      bar(196, ty + 120, 168, 12, tr.progress, tr.next ? '#3fa9f5' : '#f2b52e');
      textIn(tr.next ? 'Còn ' + fmt(tr.next[0] - tr.value) + ' ' + it[4] + ' tới ' + fmt(tr.next[0])
                     : 'Đã trọn mọi mốc',
        378, ty + 126, UI.caption, tr.next ? MUTED : '#8a5f08', 'left', 282, 800);
    });
    textIn('Mốc thật · bỏ một ngày không mất trang',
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
        A.pxRect(c, x + 14, y + 52, 260, 96, '#173a46');
        A.dither(c, x + 14, y + 52, 260, 96, 'rgba(110,190,205,.35)', 1);
        A.pxFrame(c, x + 14, y + 52, 260, 96, 18, 'rgba(74,52,28,.80)', 4);
        A.icon(c, 'fish', x + 144, y + 100, 82);
        return;
      }
      waterInset(x + 14, y + 52, 260, 96, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
      c.save(); A.rr(c, x + 14, y + 52, 260, 96, 18); c.clip();
      A.drawFish(c, sp, variant || '', x + 144, y + 100, 226, 1, T,
        { phase:sp.index, maxH:90, glow:sp.rarity >= 2 || !!variant });
      c.restore();
    }
    /* Tên dài nhất 301px trong thẻ 288: hai dòng có chủ ý, hai dòng
       số liệu đi theo chiều cao tên thật thay vì bị tên đè. */
    function journalFishText(x, name, line1, line2) {
      var used = textBlock(name, x + 144, 388, 270, 26, INK, 'center', 900);
      textIn(line1, x + 144, 388 + used + 16, UI.caption, TEAL_D, 'center', 282, 800);
      textIn(line2, x + 144, 388 + used + 48, UI.caption, MUTED, 'center', 282, 700);
    }
    var e = r.longest;
    card(82, 232, 'CON CÁ DÀI NHẤT');
    fishInset(82, 232, e && e.species, e && !e.derived ? e.variant : '');
    journalFishText(82, e ? e.species.name : 'Trang còn trắng',
      e ? e.size + ' cm · ' + e.kg + ' kg' : 'Câu cá đầu tiên nhé',
      e ? e.location.name + recordDate(e) : 'Kỷ lục sẽ tự ghi ở đây');

    var rare = j.rarest;
    card(384, 232, 'CÁ QUÝ ĐÃ GẶP');
    fishInset(384, 232, rare && rare.sp, '');
    journalFishText(384, rare ? rare.sp.name : 'Chưa gặp cá quý',
      rare ? L.RARITIES[rare.sp.rarity].name + ' · ' + fmt(rare.n) + ' lần' : 'Mưa đêm có bất ngờ',
      'Vàng ' + fmt(r.golden) + ' · Cầu Vồng ' + fmt(r.rainbow));

    var fav = j.favorite;
    card(82, 552, 'NƠI GẮN BÓ NHẤT');
    woodInset(82, 552);
    A.drawImg(c, A.locBadge(fav.location.id), 226, 666, 116, 116, { shadow:true });
    textIn(fav.location.name, 226, 762, 26, INK, 'center', 270, 900);
    textIn(fav.catches ? fmt(fav.catches) + ' cá · ' + fav.species + '/12 loài'
                       : 'Nơi bắt đầu của bạn',
      226, 800, UI.caption, TEAL_D, 'center', 270, 800);
    textIn(fav.longest ? 'Dài nhất: ' + fav.longest.size + ' cm'
                       : 'Quăng cần đầu tiên nhé',
      226, 832, UI.caption, MUTED, 'center', 282, 700);

    card(384, 552, 'BẠN ĐỒNG HÀNH');
    woodInset(384, 552);
    A.drawCat(c, 528, 722, 0.80, T, T < catHappyUntil);
    txt('Mochi', 528, 762, 27, INK, 'center', 900);
    textIn('Thân ' + S.cat.bond + ' · ' + fmt(r.catGifts) + ' quà',
      528, 800, UI.caption, TEAL_D, 'center', 282, 800);
    bar(438, 818, 180, 16, S.cat.bond / 100, '#ff7fa5');

    var mins = Math.floor(S.playSeconds / 60);
    panel(82, 876, 590, 164, 24, '#fff6df');
    txt('NHỊP BỜ NƯỚC', 108, 904, 19, '#8a5a12', 'left', 900);
    [['v8/icons/streak-flame', fmt(r.streak.bestCatch), 'Chuỗi cá'],
     ['icons/calendar', fmt(r.streak.bestDay), 'Ngày liền'],
     ['icons/clock', mins >= 60 ? Math.floor(mins / 60) + 'g' + (mins % 60) + 'p' : mins + ' phút',
      'Thời gian']]
    .forEach(function (it, i) {
      var cx = 180 + i * 196;
      A.drawImg(c, it[0], cx, 946, 56, 56, { shadow:true });
      textIn(it[1], cx, 988, 27, INK, 'center', 180, 900);
      textIn(it[2], cx, 1018, 18, MUTED, 'center', 184, 700);
    });
  }
  pager(ui.journalPage, 2, 1096, function (p) { ui.journalPage = p; SND.play('paper'); }, { x:82, w:590 });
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
    c.globalAlpha = 0.25; c.fillStyle = '#ffffff';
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
  textIn('Góp từng con · không hết hạn',
    168, 180, 20, MUTED, 'left', 420, 700);
  bar(168, 202, 280, 14, gs.claimed / 8, '#f2b52e');
  txt(gs.claimed + '/8 trang', 460, 206, 20, '#8a5f08', 'left', 900);
  /* Dải trên cùng: đơn quý hôm nay, lời hẹn sáng mai, hoặc cách sổ chạy */
  var by = 226, rep = gs.repeat;
  panel(48, by, W - 96, 86, 22, rep ? '#dff6e8' : '#fff6df');
  if (rep) {
    guestPortrait(rep.portrait, 62, by + 8, 70, false);
    txt('KHÁCH QUÝ ĐANG GHÉ', 148, by + 24, 18, '#0a6e61', 'left', 900);
    textIn(rep.name + ' · ' + rep.doneSlots + '/3 ô', 148, by + 56, 25, INK, 'left', 420, 900);
    A.icon(c, 'arrow-right', W - 84, by + 43, 42);
    if (rep.canClaim && !rep.locked && !rep.claimed) rewardMark(48, by, W - 96, 86);
    buttons.push({ x:48, y:by, w:W - 96, h:86, label:'Mở đơn quý lặp lại', o:{},
      cb: function () { m.id = rep.id; SND.play('paper'); } });
  } else if (gs.claimed >= 8) {
    A.drawImg(c, 'v8/props/lotus-lantern', 100, by + 43, 92, 82, { shadow:true });
    txt('Sổ đã trọn 8/8', 160, by + 30, 26, INK, 'left', 900);
    textIn('Sáng mai khách quý ghé tiếp',
      160, by + 64, 20, MUTED, 'left', 480, 700);
  } else {
    A.drawImg(c, 'v8/props/delivery-basket', 102, by + 43, 98, 84, { shadow:true });
    textIn('Cá góp được cất an toàn trong sổ', 164, by + 30, 24, INK, 'left', 492, 900);
    textIn('Thưởng ' + priceMulText(L.GUEST_PREMIUM) +
      ' giá cá + vỏ sò', 164, by + 64, 20, MUTED, 'left', 490, 700);
  }
  var gpg = pageSlice(gs.list.filter(function (x) { return !x.repeat; }), m.page || 0, 4); m.page = gpg.page;
  gpg.items.forEach(function (x, i) {
    var cx = 48 + (i % 2) * 318, cy = 332 + Math.floor(i / 2) * 336, cw = 306, ch = 320;
    panel(cx, cy, cw, ch, 22, x.claimed ? '#fff6df' : x.canClaim ? '#dff6e8'
      : x.locked ? 'rgba(226,238,242,.92)' : '#ffffff');
    if (x.canClaim) A.pxFrame(c, cx + 2, cy + 2, cw - 4, ch - 4, 20, '#2ecc8f', 6);
    else if (x.claimed) A.pxFrame(c, cx + 2, cy + 2, cw - 4, ch - 4, 20, '#c9973f', 4);
    guestPortrait(x.portrait, cx + 16, cy + 16, 128, x.locked);
    textIn(guestShort(x.client), cx + 160, cy + 36, UI.caption, '#8a5a12', 'left', 130, 900);
    textBlock(x.name, cx + 16, cy + 160, 274, UI.body, INK, 'left', 900);
    if (x.claimed && x.keepsake)
      A.drawImg(c, x.keepsake.art, cx + cw - 36, cy + 80, 58, 52, { shadow:true });
    else if (x.claimed) A.icon(c, 'check', cx + cw - 34, cy + 80, 46);
    else if (x.canClaim) A.icon(c, 'gift', cx + cw - 34, cy + 80, 50);
    x.slots.forEach(function (it, k) {
      var sx = cx + 34 + k * 40;
      A.circ(c, sx, cy + 252, 15, it.done ? '#0e8f7d'
        : !x.locked && it.ready ? '#f2b52e' : 'rgba(122,90,54,.25)');
      A.icon(c, it.done ? 'check' : it.kind === 'milestone' ? 'trophy' : 'fish', sx, cy + 252, 25);
    });
    txt(x.doneSlots + '/4 ô', cx + 196, cy + 252, UI.caption, MUTED, 'left', 800);
    textIn(guestStatus(x), cx + 16, cy + 292, UI.caption,
      x.canClaim ? '#0a6e61' : x.locked ? MUTED : TEAL_D, 'left', 210, 700);
    A.drawImg(c, 'v8/icons/shell', cx + cw - 74, cy + 292, 34, 34);
    txt('' + x.reward.shells, cx + cw - 18, cy + 292, UI.caption, '#8a5f08', 'right', 900);
    buttons.push({ x:cx, y:cy, w:cw, h:ch, o:{},
      label:'Khách quý ' + guestShort(x.client) + ': ' + x.name,
      cb:(function (id) { return function () { m.id = id; SND.play('paper'); }; })(x.id) });
    if (x.canClaim && !x.locked && !x.claimed) rewardMark(cx, cy, cw, ch);
  });
  pager(gpg.page, gpg.pages, 1036, function (p) { m.page = p; SND.play('paper'); },
    { x:48, w:W - 96, badges:pagerBadges(questRewards().guests, gpg.page, 4) });
  txt('Chạm một trang để xem chuyện và các ô cần gom',
    W / 2, 1140, UI.caption, MUTED, 'center', 700);
}
function guestSeal(icon, cx, cy, col) {
  A.circ(c, cx, cy, 36, col || '#dff6e8');
  A.pxEllipse(c, cx, cy, 36, 36, 'rgba(122,90,54,.55)', true);
  A.drawImg(c, icon.indexOf('/') >= 0 ? icon : 'icons/' + icon, cx, cy, 56, 56);
}
function drawGuestSlot(m, x, it, y) {
  var h = 200, cand = it.candidate;
  panel(48, y, W - 96, h, 22, it.done ? '#dff6e8'
    : it.kind === 'milestone' ? '#fff6df' : '#ffffff');
  if (!x.locked && !x.claimed && it.ready)
    A.pxFrame(c, 50, y + 2, W - 100, h - 4, 20, '#f2b52e', 4);
  var shown = cand ? cand.species : it.species;
  guestWater(64, y + 16, 128, 112,
    shown ? L.LOCATIONS[shown.loc].id : it.location ? it.location.id : null,
    !!(shown && shown.rarity >= 3) || !!it.slot.night);
  if (shown && it.kind !== 'milestone')
    A.drawFish(c, shown, cand ? cand.fish.variant : it.slot.variant || '',
      128, y + 72, 116, 1, 0, { phase:shown.index, maxH:100, still:true });
  else A.drawImg(c, guestSlotIcon(it), 128, y + 72, 82, 82, { shadow:true });
  if (it.kind === 'milestone')
    textIn(fmt(it.progress) + '/' + fmt(it.target), 128, y + 164, UI.caption, INK, 'center', 116, 900);
  else guestPips(it, 128, y + 164, x.locked || x.claimed);
  var slotTextH = textBlock(it.text.replace(/\(dài hơn cỡ thường (\d+%)\)/, '(cỡ lớn +$1)').replace(' (không mất cá)', ''), 204, y + 14, 300, UI.body, INK, 'left', 900);
  if (it.kind === 'milestone') {
    bar(204, y + 26 + slotTextH, 216, 14, it.target ? it.progress / it.target : 0,
      it.done ? '#2ecc8f' : '#f2b52e');
    textIn(it.done ? 'Mốc đã đạt' : 'Tự xong khi đạt mốc',
      204, y + 62 + slotTextH, UI.caption, it.done ? '#0a6e61' : MUTED, 'left', 302, 700);
  } else if (it.done) {
    textIn(it.kind === 'tank' ? 'Đã khoe · cá vẫn ở trong bể' : 'Đã cất an toàn trong sổ',
      204, y + 172, UI.caption, '#0a6e61', 'left', 300, 700);
  } else if (cand && !x.locked) {
    /* Đúng con sẽ đi nếu bấm ngay, thấy trước khi chạm nút. Đợt 17 QA:
       loài tên dài (Cá Hồi Cầu Vồng Suối) bị cắt mất tên nên chỉ rút
       tiền tố khi dòng không vừa; dòng bể dài thì nói ngắn 'giữ cá'. */
    var candLine = (it.kind === 'tank' ? 'Bể: ' : 'Giỏ: ') + cand.species.name;
    if (PF.measure(candLine, 18, 900) > 318)
      candLine = (it.kind === 'tank' ? 'Bể: ' : 'Giỏ: ') + cand.species.name;
    var candH = textBlock(candLine, 204, y + 20 + slotTextH, 300, UI.caption, TEAL_D, 'left', 900);
    var candSub = cand.fish.size + ' cm' +
        (cand.fish.variant === 'vang' ? ' · Vàng' :
         cand.fish.variant === 'cauvong' ? ' · Cầu Vồng' : '') +
        (cand.fish.gen ? ' · đời ' + cand.fish.gen : '') +
        (it.kind === 'tank' ? ' · không mất cá' : ' · ' + fmt(cand.value) + ' xu');
    if (PF.measure(candSub, 18, 700) > 318)
      candSub = candSub.replace('không mất cá', 'giữ cá');
    textBlock(candSub, 204, y + 24 + slotTextH + candH, 300, UI.caption, MUTED, 'left', 700);
  } else {
    textIn(x.locked ? 'Mở trang rồi mới gom'
        : it.kind === 'tank' ? 'Bể chưa có cá hợp'
        : 'Giỏ chưa có con hợp',
      204, y + 172, UI.caption, MUTED, 'left', 300, 700);
  }
  if (x.locked) { guestSeal('lock', 582, y + 100, 'rgba(226,238,242,.95)'); return; }
  if (it.done || x.claimed) { guestSeal('check', 582, y + 75); return; }
  if (it.kind === 'milestone') { guestSeal('clock', 582, y + 100, '#fff6df'); return; }
  var b;
  if (cand && it.kind === 'fish') {
    b = btn(518, y + 63, 138, 74, 'Góp cá', function () {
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
    b = btn(518, y + 63, 138, 74, 'Khoe cá', function () {
      var r = L.submitGuestSlot(S, x.id, it.id); dropGuestCache();
      if (r.ok && r.changed) {
        SND.play('claim');
        toast('Đã khoe ' + r.species.name + ' · cá vẫn ở trong bể');
      } else { SND.play('denied'); toast(r.why || 'Ô này xong rồi'); }
      save(true);
    }, { color:'#1d86c9', size:24, icon:'v8/icons/fish-gen', iconSize:48 });
    b.label = 'Khoe cá ô ' + it.id;
  } else if (it.kind === 'tank') {
    b = btn(518, y + 63, 138, 74, 'Vào bể', function () {
      modal = null; goScreen('tank'); SND.play('page');
    }, { color:'#ffffff', textColor:TEAL_D, size:23, icon:'icons/nav-tank', iconSize:48 });
    b.label = 'Vào bể cho ô ' + it.id;
  } else {
    var li = it.location ? L.LOCATIONS.indexOf(it.location) : -1;
    var open = li < 0 || L.locUnlocked(S, li);
    b = btn(500, y + 63, 156, 74, 'Đi câu', function () {
      if (li >= 0) travelTo(li, ' — ' + it.text);
      else { modal = null; goScreen('fish'); SND.play('page'); }
    }, { color:'#1d86c9', size:24,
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
  textIn(x.client, 216, 198, 20, '#8a5a12', 'left', 440, 900);
  textIn(x.name, 216, 234, 32, INK, 'left', 440, 900);
  textIn((x.repeat ? 'Mỗi ngày' : 'Cấp ' + x.level) + ' · ' +
      x.doneSlots + '/' + x.slots.length + ' ô · không hết hạn',
    216, 268, 19, TEAL_D, 'left', 440, 800);
  textBlock(x.story, 216, 288, 440, UI.caption, MUTED, 'left', 700);
  var slotPg = pageSlice(x.slots, m.slotPage || 0, 2); m.slotPage = slotPg.page;
  slotPg.items.forEach(function (it, i) { drawGuestSlot(m, x, it, 400 + i * 208); });
  pager(slotPg.page, slotPg.pages, 816, function (p) { m.slotPage = p; SND.play('paper'); }, { x:48, w:W - 96 });
  if (x.repeat && slotPg.page === slotPg.pages - 1 && slotPg.items.length < 2) {
    var started = x.reward.depositedValue > 0 ||
      x.slots.some(function (it) { return it.progress > 0; });
    var ry = 596;
    panel(48, ry, W - 96, 132, 22, '#fff6df');
    A.drawImg(c, 'v8/props/lotus-lantern', 108, ry + 66, 104, 94, { shadow:true });
    txt(started ? 'Đơn này đã góp cá rồi' : 'Chưa ưng đơn hôm nay?',
      176, ry + 38, 24, INK, 'left', 900);
    textBlock(started ? 'Cá trong sổ an toàn, gom nốt nhé.'
        : 'Chưa góp con nào nên đổi không mất gì.',
      176, ry + 64, 300, UI.caption, MUTED, 'left', 700);
    var rb = btn(492, ry + 32, 164, 68, 'Đổi đơn', function () {
      var r = L.rerollGuestRepeat(S); dropGuestCache();
      if (r.ok) { m.id = r.info.id; SND.play('orderNew'); toast('Khách quý đổi sang đơn khác'); }
      else { SND.play('denied'); toast(r.why); }
      save(true);
    }, { color:'#ffffff', textColor:TEAL_D, size:23, disabled:started,
         reason:'Đơn này đã góp cá rồi, gom nốt nhé' });
    rb.label = 'Đổi đơn quý lặp lại';
  }
  var r = x.reward, wy = 908;
  card(48, wy, W - 96, 112, x.canClaim ? '#dff6e8' : '#fff6df');
  if (x.keepsake) A.drawImg(c, x.keepsake.art, 102, wy + 44, 88, 78, { shadow:true });
  else A.drawImg(c, 'v8/icons/shell', 100, wy + 44, 72, 72, { shadow:true });
  textIn((r.depositedValue ? 'Đang chờ ' + fmt(r.coins) + ' xu'
        : priceMulText(r.premium) + ' giá cá góp + ' + fmt(r.flat) + ' xu') +
      ' · ' + r.shells + ' vỏ sò', 156, wy + (x.keepsake ? 28 : 38), UI.caption, INK, 'left', 504, 900);
  textIn('+' + r.exp + ' EXP' +
      (guestItemsText(r.items) ? ' · ' + guestItemsText(r.items) : ''),
    156, wy + (x.keepsake ? 62 : 78), UI.caption, '#8a5f08', 'left', 504, 700);
  if (x.keepsake) textIn('Kỷ vật: ' + x.keepsake.name,
    156, wy + 94, UI.caption, TEAL_D, 'left', 504, 800);
  var cb = btn(48, 1044, W - 96, 76,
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
  textIn((f.name ? f.name + ' · ' : '') + sp.name, W / 2, 616, 34, INK, 'center', 540, 900);
  rarityPill(sp, f.variant, W / 2, 658, 'center');
  textIn(f.size + ' cm · ' + f.kg + ' kg' + (f.gen ? ' · đời ' + f.gen : '') +
      ' · giá ' + fmt(cand.value) + ' xu', W / 2, 700, 22, MUTED, 'center', 540, 800);
  textIn('Cho ' + guestShort(cf.client) + ': ' + cf.text.replace('(dài hơn cỡ thường)', '(cỡ lớn)'),
    W / 2, 736, 19, TEAL_D, 'center', 540, 700);
  A.pxRect(c, 92, 762, W - 184, 64, 'rgba(201,74,74,.14)');
  A.pxFrame(c, 92, 762, W - 184, 64, 10, 'rgba(201,74,74,.55)', 2);
  A.icon(c, 'warning', 126, 794, 46);
  textIn('Cá rời giỏ ngay và KHÔNG rút lại được.',
    158, 782, UI.caption, '#c94a4a', 'left', 462, 700);
  textIn('Sổ ghi ' + fmt(cand.value) + ' xu, thưởng nhân ' + priceMulText(cf.premium) + '.',
    158, 812, UI.caption, MUTED, 'left', 450, 700);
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
  textIn(x.name + ' · ' + guestShort(x.client), W / 2, 598, 23, TEAL_D, 'center', 540, 900);
  textIn('+' + fmt(r.coins) + ' xu · +' + r.shells + ' vỏ sò · +' + r.exp + ' EXP',
    W / 2, 650, 27, '#8a5f08', 'center', 540, 900);
  var extra = guestItemsText(r.items);
  if (extra) textIn('Thêm vào túi: ' + extra, W / 2, 694, 21, MUTED, 'center', 540, 800);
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
    m.reward = null; m.id = r.next ? r.next.id : null;
    if (!r.next) { var rw = questRewards();
      if (rw.guestCount) m.page = guestRewardPage(rw); }
    SND.play('paper');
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
  else if (a.kind === 'season') {
    ui.questTab = 'tuan'; ui.weekTab = 'mua';
    ui.weekPage = rewardPage(questRewards().season, 1); goScreen('quests');
  }
  else if (a.kind === 'quests') { routeQuestTab(a.tab || 'ngay'); goScreen('quests'); }
  else if (a.kind === 'basket') goScreen('basket');
  else goScreen('fish');
}
var VILLAGE_ICON = { troi:'icons/cloud', cho:'v8/icons/price-board',
  manhmoi:'v8/icons/clue', be:'icons/nav-tank', mua:'v8/icons/season-blossom' };
function drawVillageToday() {
  var day = cachedVillage().day;
  var vpg = pageSlice(day.notes, modal.todayPage || 0, 2); modal.todayPage = vpg.page;
  vpg.items.forEach(function (n, i) {
    var y = 262 + i * 404;
    card(44, y, 632, 388, n.urgent ? '#fff6df' : '#ffffff');
    guestPortrait(n.portrait, 64, y + 36, 128, false);
    A.drawImg(c, VILLAGE_ICON[n.id], 168, y + 164, 46, 46, { shadow:true });
    textIn(n.client.replace(' thiên nhiên', ''), 216, y + 40, UI.body, INK, 'left', 300, 900);
    txt(n.label, 620, y + 40, UI.caption, '#8a5a12', 'right', 900);
    A.icon(c, 'arrow-right', 650, y + 40, 32);
    textBlock(n.greeting + ' ' + n.text, 216, y + 72, 436, UI.body, '#33475a', 'left', 700);
    buttons.push({ x:44, y:y, w:632, h:388, o:{},
      label:'Chuyện làng ' + n.label + ': ' + n.action.label,
      cb: function () { villageAction(n.action); } });
  });
  pager(vpg.page, vpg.pages, 1080, function (p) { modal.todayPage = p; SND.play('paper'); }, { x:44, w:632 });
}
function drawVillageMochi(m) {
  var now = Date.now(), info = L.catGameInfo(S, now), gift = L.catGiftInfo(S, now);
  panel(44, 250, 632, 264, 26);
  A.drawImg(c, 'v8/props/cat-cushion', 148, 446, 196, 156);
  A.drawCat(c, 148, 452, 1.0, T, T < catHappyUntil);
  txt('Mochi', 272, 292, 38, INK, 'left', 900);
  textIn(info.tier.name + ' · thân ' + S.cat.bond + '/100',
    272, 334, 23, TEAL_D, 'left', 384, 900);
  bar(272, 356, 368, 18, S.cat.bond / 100, '#ff7fa5');
  textIn('Quà bậc ' + (gift.tier + 1) + '/4 · cá hiếm +' +
      Math.round(S.cat.bond / 10) + '%',
    272, 396, 19, MUTED, 'left', 388, 700);
  btn(272, 424, 178, 66, 'Vuốt Mochi', function () {
    var gained = L.petCat(S, Date.now());
    catHappyUntil = T + 1.6; hearts(148, 380);
    SND.play(gained ? 'purr' : 'meow');
    m.catText = gained ? 'Mochi dụi đầu vào tay. Thân thiết ' + S.cat.bond + '/100.'
      : 'Mochi kêu meo meo rồi nằm yên. Vuốt nữa cũng được, thân tăng thong thả thôi.';
    dropVillageCache(); save();
  }, { size:UI.caption, icon:'icons/heart', iconSize:44 });
  var gb = btn(462, 424, 198, 66, gift.ready ? 'Quà hôm nay' : 'Đã nhận quà', function () {
    var r = L.claimCatGift(S, Date.now(), Math.random);
    if (!r.ok) { SND.play('denied'); toast(r.why); return; }
    SND.play('catGift'); hearts(148, 380); catHappyUntil = T + 2.2;
    dropVillageCache();
    modal = { type:'catGift', gift:r, at:T };
    if (r.levelUps) levelUpToast();
    save(true);
  }, { color: gift.ready ? '#e09a12' : '#ffffff',
       textColor: gift.ready ? '#ffffff' : MUTED, size:UI.caption,
       disabled: !gift.ready, reason:'Hôm nay Mochi tặng rồi, mai lại có quà nhé',
       icon:'v8/icons/mochi-gift', iconSize:54 });
  gb.label = 'Nhận quà của Mochi';

  var y = 530;
  panel(44, y, 632, 486, 26, '#fff6df');
  txt('Bốn chiếc giỏ của Mochi', 68, y + 40, 30, INK, 'left', 900);
  A.drawImg(c, 'v8/icons/cat-toy', 624, y + 42, 64, 64, { shadow:true });
  textBlock('Mochi giấu một vỏ sò vào một giỏ. Không tốn gì, đoán sai cũng không mất gì.',
    68, y + 64, 560, UI.caption, MUTED, 'left', 700);
  for (var i = 0; i < info.baskets; i++) {
    var x = 56 + i * 154, by = y + 142;
    var hinted = i === info.hint, guessed = info.guesses.indexOf(i) >= 0;
    var isAnswer = info.done && i === info.answer;
    A.pxRect(c, x, by, 144, 196, isAnswer ? '#dff6e8' : 'rgba(122,90,54,.14)');
    A.pxFrame(c, x, by, 144, 196, 16, isAnswer ? '#2ecc8f' : 'rgba(122,90,54,.65)',
      isAnswer ? 6 : 3);
    c.save(); if (hinted || (guessed && !isAnswer)) c.globalAlpha = 0.5;
    A.drawImg(c, 'v8/props/delivery-basket', x + 72, by + 76, 124, 106, { shadow:true });
    c.restore();
    if (isAnswer) A.drawImg(c, 'v8/icons/shell', x + 72, by + 58, 66, 66, { shadow:true });
    else if (hinted) A.icon(c, 'close', x + 72, by + 76, 58);
    else if (guessed) A.icon(c, 'check', x + 72, by + 76, 48);
    txt('Giỏ ' + (i + 1), x + 72, by + 150, 23, INK, 'center', 900);
    textIn(isAnswer ? 'Vỏ sò đây!' : hinted ? 'Đã gạt ra'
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
  textBlock(status, W / 2, y + 356, 580, UI.caption, INK, 'center', 800);
  textIn(info.done ? 'Đã chơi ' + fmt(info.games) + ' ván · tìm thấy ' + fmt(info.wins) + ' lần'
      : 'Còn ' + info.left + ' lượt · thưởng ' +
        rewardText(info.reward.coins, info.reward.shells, info.reward.exp),
    W / 2, y + 452, 20, '#8a5f08', 'center', 616, 700);

  panel(44, 1032, 632, 148, 24);
  txt('THÂN THIẾT GIÚP GÌ', 68, 1062, 18, '#8a5a12', 'left', 900);
  textIn(info.tier.name + ': ' + info.attempts + ' lượt đoán' +
      (info.hint >= 0 ? ', gạt sẵn một giỏ trống' : ', chưa có gợi ý'),
    68, 1100, 22, INK, 'left', 588, 800);
  textIn(info.nextTier
      ? 'Thân ' + info.nextTier.bond + ' (' + info.nextTier.name + '): ' +
        (info.nextTier.bond >= 80 ? 'thêm lượt, chắc tìm thấy'
          : info.nextTier.hint && info.hint < 0 ? 'gạt sẵn một giỏ trống'
          : 'thưởng vỏ sò và xu hậu hơn')
      : 'Đã ở bậc thân cao nhất của trò giỏ.',
    68, 1140, 20, MUTED, 'left', 588, 700);
}
function drawVillageLetters(m) {
  var list = cachedVillage().letters;
  var got = list.filter(function (x) { return x.done; }).length;
  textIn('Đã tới ' + got + '/' + list.length + ' lá thư · mốc lớn tự có thư, không cần canh',
    W / 2, 272, 20, MUTED, 'center', 640, 700);
  var pg = pageSlice(list, m.letterPage || 0, 3); m.letterPage = pg.page;
  pg.items.forEach(function (x, i) {
    var y = 304 + i * 256;
    card(44, y, 632, 240, x.unread ? '#fff6df' : '#ffffff');
    c.save(); if (!x.done) c.globalAlpha = 0.5;
    if (x.portrait) guestPortrait(x.portrait, 60, y + 34, 112, false);
    else {
      A.texture(c, 'wood-light', 60, y + 34, 112, 112, 18, 'rgba(255,246,225,.42)');
      A.pxFrame(c, 61, y + 35, 110, 110, 17, 'rgba(74,52,28,.8)', 3);
      A.drawCat(c, 116, y + 142, 0.72, T, false);
    }
    c.restore();
    A.drawImg(c, 'v8/icons/order-scroll', 156, y + 142, 52, 52, { shadow:true });
    var titleH = textBlock(x.done ? x.title : 'Thư chưa tới', 194, y + 16, 356, UI.label,
      x.done ? INK : MUTED, 'left', 900);
    if (x.unread) {
      c.fillStyle = '#e83a3a'; A.rr(c, 566, y + 18, 88, 38, 12); c.fill();
      A.pxFrame(c, 566, y + 18, 88, 38, 12, '#ffe79a', 3);
      txt('MỚI', 610, y + 38, 21, '#ffffff', 'center', 900);
    } else if (x.done) A.icon(c, 'check', 632, y + 38, 44);
    else A.icon(c, 'lock', 632, y + 38, 44);
    textIn('Từ ' + x.from,
      194, y + 28 + titleH + 18, UI.caption, TEAL_D, 'left', 462, 800);
    textIn(x.milestone, 194, y + 66 + titleH + 18, UI.caption, MUTED, 'left', 462, 700);
    bar(194, y + 104 + titleH + 18, 200, 16, x.target ? x.progress / x.target : 1,
      x.done ? '#f2b52e' : '#3fa9f5');
    textIn(fmt(x.progress) + '/' + fmt(x.target) + (x.done ? ' · đọc thư' : ''),
      406, y + 112 + titleH + 18, UI.caption, MUTED, 'left', 258, 700);
    buttons.push({ x:44, y:y, w:632, h:240, label:'Thư ' + x.id,
      o:{ disabled: !x.done, reason:'Chưa tới mốc: ' + x.milestone +
        ' (' + fmt(x.progress) + '/' + fmt(x.target) + ')' },
      cb: function () {
        var r = L.readLetter(S, x.id, Date.now());
        if (!r.ok) { SND.play('denied'); toast(r.why); return; }
        m.letter = x.id; dropVillageCache(); SND.play('paper'); save(true);
      } });
  });
  pager(pg.page, pg.pages, 1096, function (p) { m.letterPage = p; SND.play('paper'); }, { x:44, w:632 });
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
  textBlock(x.title, 228, 306, 330, UI.label, INK, 'left', 900);
  textIn('Từ ' + x.from, 228, 424, 22, TEAL_D, 'left', 420, 900);
  textIn((x.at ? photoDate(x.at) + ' · ' : '') + x.milestone,
    72, 486, 20, '#8a5a12', 'left', 580, 800);
  A.pxRect(c, 72, 516, 576, 4, 'rgba(122,90,54,.45)');
  c.save(); c.globalAlpha = 0.25;
  A.drawImg(c, x.from === 'Mochi' ? 'v8/props/cat-feather-wand' : 'v8/icons/shell',
    588, 880, 104, 94);
  c.restore();
  textBlock(x.body, 72, 540, 576, UI.body, '#33475a', 'left', 700);
  textIn('Mốc thật: ' + fmt(x.value) + '/' + fmt(x.target) + ' · thư giữ làm kỷ vật',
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
  textIn(info.target >= 0 ? 'Đủ bản đồ' : info.pieces + '/4 mảnh',
    652, 290, 21, '#8a5a12', 'right', 180, 900);
  drawTreasurePieces(info, 68, 318, 584, 240);
  textIn(info.target >= 0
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
    textIn('Rương khi câu tay: thêm ngay 1 mảnh', 134, 730, 21, INK, 'left', 518, 800);
    /* Dòng bảo đảm dài 536px ở bậc font nhỏ nhất nên đứng trọn bề
       ngang panel, không chen icon vào rồi cắt chữ. */
    textIn('14 cá chưa mảnh: chắc chắn 1 mảnh',
      68, 770, 21, INK, 'left', 584, 800);
    textIn('Không hết hạn · lưới và rác không tính', 68, 796, 20, MUTED, 'left', 584, 700);
    var fishBtn = btn(190, 816, 340, 58, 'Ra câu', function () {
      modal = null; goScreen('fish'); SND.play('tap');
    }, { size:24, icon:'icons/nav-fish', iconSize:52 });
    fishBtn.label = 'Ra câu lấy mảnh bản đồ';
  } else {
    var loc = L.LOCATIONS[info.target];
    textIn('DẤU X Ở ' + loc.name.toUpperCase(), 68, 690, 20, '#8a5a12', 'left', 584, 900);
    textIn(info.hint, 68, 726, 22, INK, 'left', 584, 800);
    textIn('Câu tay 3 con cá bất kỳ ở đây là rương lộ ra',
      68, 762, 21, TEAL_D, 'left', 584, 800);
    textIn(rewardText(info.reward.coins, info.reward.shells, info.reward.exp) +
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
  textIn(info.keepsakeCount + '/6 · đã mở ' + fmt(info.opened) + ' rương',
    652, 930, 20, MUTED, 'right', 300, 800);
  info.keepsakes.forEach(function (k, i) {
    var x = 60 + (i % 2) * 308, y = 952 + Math.floor(i / 2) * 82;
    A.pxRect(c, x, y, 292, 76, k.got ? '#fff0c8' : 'rgba(122,90,54,.13)');
    A.pxFrame(c, x, y, 292, 76, 14, k.got ? '#c9973f' : 'rgba(122,90,54,.55)',
      k.got ? 4 : 3);
    c.save(); if (!k.got) c.globalAlpha = 0.5;
    A.drawImg(c, A.locBadge(L.LOCATIONS[k.loc].id), x + 34, y + 38, 60, 60,
      { shadow:true });
    c.restore();
    textIn(k.name, x + 68, y + 24, UI.caption, k.got ? INK : MUTED, 'left', 218, 900);
    textIn(k.got ? L.LOCATIONS[k.loc].name + ' · đã có'
        : k.unlocked ? L.LOCATIONS[k.loc].name + ' · chưa'
        : 'Mở ở cấp ' + L.LOCATIONS[k.loc].level,
      x + 68, y + 56, UI.caption, k.got ? '#0a6e61' : MUTED, 'left', 218, 700);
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
  textIn(loc.name, W / 2, 676, 28, TEAL_D, 'center', 560, 900);
  if (ev.opened) {
    var r = ev.reward;
    textIn(rewardText(r.coins, r.shells, r.exp), W / 2, 728, 24, '#8a5f08',
      'center', 580, 900);
    if (r.keepsake) {
      textIn('Kỷ vật mới: ' + r.keepsake.name, W / 2, 776, 23, INK, 'center', 580, 900);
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
    textIn(L.TREASURE_HINTS[ev.loc], W / 2, 724, 22, INK, 'center', 580, 800);
    wrap('Câu tay 3 con cá bất kỳ ở ' + loc.name + ' là rương lộ ra. Không hết hạn, đi lúc nào cũng được.',
      W / 2, 768, 540, 21, MUTED, 'center', 29, 700);
    textIn(rewardText(reward.coins, reward.shells, reward.exp) +
      (reward.keepsake ? ' · kỷ vật mới' : ''),
      W / 2, 856, 20, '#8a5f08', 'center', 580, 800);
    var later = btn(84, 896, 176, 72, 'Để sau', function () {
      modal = null; SND.play('tap');
    }, { color:'#ffffff', textColor:TEAL_D, size:23 });
    later.label = 'Để bản đồ kho báu sau';
    var go = btn(276, 896, 360, 72,
      S.loc === ev.loc ? 'Ra câu ở đây' : 'Đến ' + loc.name, function () {
        travelTo(ev.loc, ' — dấu X kho báu ở đây');
      }, { color:'#e09a12', size:24, icon:'icons/location', iconSize:56 });
    go.label = 'Đi theo bản đồ kho báu';
  }
}
function drawVillageModal(m) {
  panel(24, 64, 672, H - 128, 34);
  A.drawImg(c, 'v8/icons/morning-market', 88, 126, 92, 92, { shadow:true });
  txt('Chuyện làng', 150, 112, 40, INK, 'left', 900);
  textIn(photoDate(Date.now()), 150, 154, 20, MUTED, 'left', 400, 700);
  var unread = L.unreadLetters(S);
  /* Bốn tab từ đợt 14: nhãn thư rút còn "Thư · n" để chữ pixel không
     bị cắt, số thư mới vẫn đúng số thật. */
  tabs([['ngay','Hôm nay'],['mochi','Mochi'],
    ['thu', unread ? 'Thư · ' + unread : 'Thư'],['khobau','Kho báu']], m.tab, 182,
    function (t) { m.tab = t; if (t !== 'thu') m.letter = null; dropVillageCache(); SND.play('paper'); },
    { x:44, w:632, h:60, noIcons:true, oneRow:true, labelPrefix:'Chuyện làng: ' });
  if (m.tab === 'khobau') drawVillageTreasure();
  else if (m.tab === 'mochi') drawVillageMochi(m);
  else if (m.tab === 'thu' && m.letter) drawVillageLetter(m);
  else if (m.tab === 'thu') drawVillageLetters(m);
  else drawVillageToday();
  closeBtn(W - 118, 82);
}

/* ---------------- V13: sổ thủy quái / NPC / popup quái ---------------- */
function drawMonsterBook() {
  var book = L.monsterBook(S, env());
  var pg = pageSlice(book, ui.monsterPage, 1); ui.monsterPage = pg.page;
  var b = pg.items[0], y = UI.contentY;
  card(UI.margin, y, contentW(), 772 + extraAt(0.5), b.caught ? '#fff6df' : '#ffffff');
  /* v16: điều kiện Mạch Long 2 dòng + gợi ý 3 dòng — ảnh gọn lại và
     mọi hàng sau đi theo chiều cao chữ thật, không đè số liệu */
  waterInset(36, y + 16, 648, 196, b.location.id, !b.caught);
  c.save(); A.rr(c, 36, y + 16, 648, 196, 18); c.clip();
  A.drawMonster(c, b.id, W / 2, y + 116 + Math.sin(T * 1.6) * 5, 520, 1, T,
    b.caught ? { maxH:178 } : { silhouette:true, noShadow:true, maxH:178 });
  c.restore();
  if (b.trophyOwned) A.drawImg(c, A.cupArt(b.id), 632, y + 66, 76, 92, { shadow:true });
  var my = y + 220;
  my += textBlock(b.name, W / 2, my, 620, UI.title, INK, 'center', 900) + 2;
  my += textBlock(b.conditionText, W / 2, my, 620, UI.body, TEAL_D, 'center', 900) + 4;
  my += textBlock(b.hint, W / 2, my, 600, UI.caption, MUTED, 'center', 700) + 12;
  var statsY = my;
  [['Gặp', b.seen], ['Bắt', b.caught], ['Đứt', b.snapped], ['Thoát', b.escaped]].forEach(function (it, i) {
    var x = 36 + i * 166;
    card(x, statsY, 150, 76);
    txt('' + it[1], x + 75, statsY + 30, UI.label, INK, 'center', 900);
    txt(it[0], x + 75, statsY + 62, UI.caption, MUTED, 'center', 800);
  });
  my = statsY + 88;
  textIn(b.caught
      ? 'Kỷ lục ' + b.bestSize + ' cm · nhanh nhất ' + Math.round(b.fastest) + ' giây'
      : 'Đúng hết điều kiện: ' +
        String(Math.round(b.chance * 1000) / 10).replace('.', ',') + '% mỗi lượt',
    W / 2, my + 18, UI.caption, INK, 'center', 620, 800);
  textIn(b.gearText, W / 2, my + 54, UI.caption,
    b.gearVerdict === 'weak' ? '#b92c1e' : b.gearVerdict === 'risky' ? '#a86a06' : TEAL_D,
    'center', 620, 900);
  if (b.trophyOwned) A.drawImg(c, A.cupArt(b.id), 86, y + 656, 50, 62);
  else A.drawImg(c, 'v13/icons/thuy-quai', 86, y + 656, 50, 50);
  textIn((b.trophyOwned ? b.trophy.name : 'Cúp chưa có') +
      (b.babyInTank ? ' · con con đang trong bể' : b.babyPending ? ' · con con chờ chỗ trong bể' : ''),
    126, y + 656, UI.caption, MUTED, 'left', 540, 800);
  btn(140, y + 692, 440, 64, b.unlocked ? 'Đi tới ' + b.location.name : 'Mở ở cấp ' + b.location.level,
    function () {
      if (!b.unlocked) return;
      S.loc = b.loc; ambientLoc = -1; goScreen('fish'); SND.play('travel'); save();
    }, { size:UI.body, disabled:!b.unlocked, reason:b.location.name + ' mở ở cấp ' + b.location.level,
         icon:'icons/location', iconSize:50 });
  pager(pg.page, pg.pages, UI.pagerY, function (pp) { ui.monsterPage = pp; SND.play('paper'); });
}
function drawVisitorModal(m) {
  var info = visitorNow();
  panel(42, 126, 636, 980, 34);
  waterInset(66, 150, 588, 252, info.location.id);
  c.save(); A.rr(c, 66, 150, 588, 252, 18); c.clip();
  var dock = A.v6img('dock'); if (dock) A.drawSpriteAt(c, dock, 54, 378, 430, 70);
  A.drawNPC(c, npcArtId(info), 210, 392, 0.86);
  syncCosmetics(); A.drawCat(c, 350, 394, 0.82, T, false);
  A.drawCharacter(c, 478, 394, 0.78, T, 'idle');
  c.restore();
  textIn(info.name, W / 2, 446, UI.title, INK, 'center', 580, 900);
  textIn('Ghé ' + info.location.name + ' hôm nay', W / 2, 488, UI.caption, MUTED, 'center', 580, 800);
  var yy = 520;
  yy += textBlock(info.dialogue[0], W / 2, yy, 560, UI.body, INK, 'center', 700) + 8;
  yy += textBlock(info.dialogue[1], W / 2, yy, 560, UI.body, INK, 'center', 700) + 16;
  card(66, yy, 588, 132, '#fff6df');
  if (info.kind === 'order') {
    A.drawFish(c, info.order.species, '', 150, yy + 66, 142, 1, T, { maxH:92 });
    textIn(info.order.qty + ' con ' + info.order.species.name, 238, yy + 38, UI.body, INK, 'left', 390, 900);
    textIn('Giỏ có ' + info.order.total + '/' + info.order.qty + ' · ' +
      rewardText(info.order.reward.coins, info.order.reward.shells, info.order.reward.exp),
      238, yy + 84, UI.caption, MUTED, 'left', 390, 800);
  } else {
    A.drawImg(c, 'v8/icons/mochi-gift', 140, yy + 66, 96, 96, { shadow:true });
    textIn(info.done ? 'Quà hôm nay đã nhận' : 'Một món quà nhỏ', 220, yy + 38, UI.body, INK, 'left', 400, 900);
    textIn(info.gift.baitId ? info.gift.baitN + ' ' + info.gift.bait.name + ' · +' + info.gift.exp + ' EXP'
        : rewardText(info.gift.coins, info.gift.shells, info.gift.exp),
      220, yy + 84, UI.caption, MUTED, 'left', 400, 800);
  }
  yy += 156;
  A.drawImg(c, 'v13/icons/thuy-quai', 92, yy + 24, 48, 48);
  textBlock(info.hint.text, 132, yy, 500, UI.caption, TEAL_D, 'left', 700);
  var can = info.actionable;
  btn(150, 980, 420, 76,
    info.done ? 'Hẹn mai gặp lại' : info.kind === 'gift' ? 'Nhận quà'
      : can ? 'Giao cá ngay' : 'Chưa đủ cá trong giỏ', function () {
      if (info.done) { modal = null; return; }
      var r = info.kind === 'gift' ? L.claimVisitorGift(S, Date.now())
                                   : L.deliverVisitorOrder(S, Date.now());
      if (!r.ok) { SND.play('denied'); toast(r.why); return; }
      v13BadgeCache = null; SND.play('claim'); burst(W / 2, 620, 'spark', 24);
      toast('Cảm ơn ' + info.name + '! ' + rewardText(r.coins, r.shells, r.exp));
      if (r.levelUps) levelUpToast();
      modal = null; save(true);
    }, { size:UI.body, disabled:!can && !info.done,
         reason:info.kind === 'order' ? 'Câu đủ ' + info.order.qty + ' con ' + info.order.species.name + ' rồi quay lại nhé' : '',
         icon:info.kind === 'gift' ? 'v8/icons/mochi-gift' : 'icons/nav-basket', iconSize:56 });
  closeBtn(W - 138, 142);
}
function drawMonsterResultModal(m) {
  var r = m.monster, mon = r.monster || L.MONSTER_BY_ID[r.monsterId];
  panel(36, 116, 648, 1000, 34);
  waterInset(60, 140, 600, 286, L.LOCATIONS[mon.loc].id, m.kind !== 'caught');
  c.save(); A.rr(c, 60, 140, 600, 286, 20); c.clip();
  A.drawMonster(c, mon.id, W / 2, 292 + Math.sin(T * 1.6) * 6, 540, 1, T, { maxH:248 });
  c.restore();
  txt(m.kind === 'caught' ? 'BẮT ĐƯỢC THỦY QUÁI!' : m.kind === 'snapped' ? 'ĐỨT DÂY RỒI...' : 'NÓ THOÁT MẤT...',
    W / 2, 470, UI.body, m.kind === 'caught' ? '#8a5f08' : '#b92c1e', 'center', 900);
  textIn(mon.name, W / 2, 522, UI.title, INK, 'center', 590, 900);
  textIn(r.size + ' cm' + (r.kg ? ' · ' + r.kg + ' kg' : '') +
      (r.seconds ? ' · kéo ' + Math.round(r.seconds) + ' giây' : ''),
    W / 2, 568, UI.body, MUTED, 'center', 590, 800);
  if (m.kind === 'caught') {
    card(70, 604, 580, 92, '#fff6df');
    textIn(rewardText(r.coins, r.shells, r.exp), W / 2, 662, UI.label, '#7a5a12', 'center', 540, 900);
    var yy = 724;
    if (r.trophy) {
      A.drawImg(c, A.cupArt(mon.id), 130, yy + 42, 72, 88, { shadow:true });
      textIn(r.trophy.name + ' đã vào bể', 184, yy + 42, UI.body, INK, 'left', 440, 900);
      yy += 104;
    }
    if (r.baby || r.pendingBaby) {
      A.drawMonster(c, mon.id + '-con', 150, yy + 44, 170, 1, T, { maxH:88 });
      textIn(r.baby ? mon.babyName + ' đã vào bể nuôi' : mon.babyName + ' đang chờ một chỗ trong bể',
        252, yy + 44, UI.body, TEAL_D, 'left', 390, 900);
      yy += 104;
    }
    if (m.milestone)
      textIn('Chuỗi ' + m.milestone.streak + ' · ' +
        rewardText(m.milestone.coins, m.milestone.shells, m.milestone.exp),
        W / 2, Math.min(yy + 24, 958), UI.caption, TEAL_D, 'center', 580, 900);
  } else {
    textBlock(m.kind === 'snapped'
        ? 'Dây mòn hết trong vùng đỏ. Nâng cần/dây, nhả sớm hơn khi nó quẫy rồi thử lại đúng điều kiện cũ.'
        : 'Dây lỏng quá lâu nên nó lặn mất. Nó vẫn ở đúng nơi, đúng trời đó.',
      W / 2, 620, 560, UI.body, MUTED, 'center', 700);
    textIn('Đã ghi vào Sổ Thủy Quái · gặp ' + r.record.seen + ' lần',
      W / 2, 760, UI.caption, TEAL_D, 'center', 580, 800);
  }
  btn(170, 990, 380, 78, m.kind === 'caught' ? 'Xem bể cá' : 'Câu tiếp thôi', function () {
    modal = null;
    if (m.kind === 'caught') { ui.tankTab = 'be'; goScreen('tank'); }
    SND.play('tap');
  }, { size:UI.body, icon:m.kind === 'caught' ? 'icons/nav-tank' : 'icons/nav-fish', iconSize:58 });
  closeBtn(W - 132, 132);
}
function drawModal() {
  if (!modal) return;
  buttons = [];
  var m = modal;
  var modalDy = (m.type === 'locations' || m.type === 'photo' || m.type === 'species') ? 0
    : Math.max(0, Math.min(154, Math.floor((H - BASE_H) / 2 / 2) * 2));
  if (modalDy) { c.save(); c.translate(0, modalDy); }
  var modalBtn0 = buttons.length, modalTxt0 = textLog.length;
  if (!(m.type === 'locations' && A.v6img('v8/map/village-map'))) dim();
  if (m.type === 'appUpdate') drawAppUpdateModal();
  else if (m.type === 'catch' || m.type === 'treasure' || m.type === 'trash') {
    var age = Math.min(1, Math.max(0, (T - m.at) * 3.2));
    /* Popup trồi lên từng nấc 6px rồi đứng yên (không thu phóng): mọi
       pixel/chữ vẫn trên lưới 2px trong suốt chuyển động */
    var popY = Math.floor((1 - age) * 10) * 6;
    c.save(); c.translate(0, popY);
    var btn0 = buttons.length, txt0 = textLog.length;
    panel(46, 220, W - 92, 848, 36);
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
        var spin = 0.2;
        for (var ri = 0; ri < 8; ri++) {
          var ra = spin + ri * Math.PI / 4;
          c.fillStyle = rayCols[ri % rayCols.length];
          for (var rd = 40; rd < 330; rd += 14)
            R(A.snap(W / 2 + Math.cos(ra) * rd) - 7,
                       A.snap(448 + Math.sin(ra) * rd * 0.72) - 7, 14, 14);
        }
      }
      for (var i = 0; i < 8; i++) {
        var tw2 = Math.abs(Math.sin(T * 3 + i * 1.9));
        if (tw2 > 0.3) A.sparkle(c, 100 + A.hash(i * 13) * 520, 300 + A.hash(i * 7) * 280,
          5 + tw2 * 8, sp.rarity >= 2 || f.variant ? '#ffe08a' : 'rgba(255,255,255,.80)');
      }
      A.drawAnchored(c, 'tank-rong', 118, 610, 170, 0.5, 1.0);
      A.drawAnchored(c, 'tank-rong', 612, 610, 142, 0.5, 1.0, { flip: true });
      A.drawAnchored(c, 'tank-sanh', 566, 610, 92, 0.5, 1.0);
      var jump = Math.sin(Math.min(1, (T - m.at) * 1.6) * Math.PI) * -34;
      var framed = sp.rarity >= 2 || !!f.variant;
      A.drawFish(c, sp, f.variant, W / 2, 448 + jump + Math.sin(T * 2.4) * 8,
        Math.min(framed ? 400 : 420, 265 + f.size * 1.45), 1, T * 1.4,
        { rot: Math.sin(T * 2.4) * 0.06, maxH: framed ? 238 : 272, glow: sp.rarity >= 2 });
      c.restore();
      if (framed)
        A.drawImg(c, 'v8/frames/' + (f.variant || sp.rarity >= 4 ? 'fish-legendary'
          : sp.rarity === 3 ? 'fish-epic' : 'fish-rare'), W / 2, 441, 600, 352);
      if (!framed) A.pxFrame(c, 70, 276, W - 140, 330, 28, 'rgba(74,52,28,.55)', 2);
      var badge = m.isNew ? ['LOÀI MỚI', '#d94f33', 'star-exp']
        : m.isBiggest ? ['TO NHẤT TỪ TRƯỚC', '#b45a08', 'crown']
        : m.isRecord ? ['KỶ LỤC LOÀI', '#0a6e61', 'ruler'] : null;
      if (badge) {
        /* Ruy băng bậc thang pixel (không xoay): hai đuôi lệch nấc 6px */
        c.fillStyle = badge[1]; A.rr(c, 54, 278, 292, 54, 12); c.fill();
        A.icon(c, badge[2], 88, 305, 42);
        textIn(badge[0], 224, 306, 24, '#fff', 'center', 232, 900);
      }
      if (marketTagText(market)) drawMarketTag(market, 630, 305, 'right');
      txt(f.variant === 'cauvong' ? 'CÁ CẦU VỒNG — CỰC PHẨM!'
        : f.variant === 'vang' ? 'CÁ VÀNG!'
        : sp.rarity >= 3 ? 'CÁ ' + r.name.toUpperCase() + '!' : 'Câu được rồi!', W / 2, 642, 30,
        sp.rarity >= 2 ? '#8a5f08' : MUTED, 'center', 900);
      textIn(sp.name, W / 2, 696, UI.title, INK, 'center', W - 140, 900);
      rarityPill(sp, f.variant, W / 2, 744, 'center');
      [['ruler', f.size + ' cm'], ['scale', f.kg + ' kg'],
       ['coin', marketCoinText(market ? market.price : L.baseSellPrice(S, f))], ['star-exp', '+' + f.exp + ' EXP']]
        .forEach(function (mt, mi) {
          var cx = 70 + (mi % 2) * 300, cy = 772 + Math.floor(mi / 2) * 72;
          card(cx, cy, 280, 60);
          A.icon(c, mt[0], cx + 40, cy + 30, 40);
          textIn(mt[1], cx + 76, cy + 30, UI.body, '#40544e', 'left', 188, 900);
        });
      var idx = S.basket.indexOf(f);
      btn(64, 924, 176, 72, 'Bán ngay', function () {
        var j = S.basket.indexOf(f);
        if (j >= 0) { var p = L.sellBasketAt(S, j, Date.now()); SND.play('coins'); toast('+' + fmt(p) + ' xu'); }
        modal = null; save();
      }, { color: '#e09a12', size: 24, icon:'icons/coin-pouch', iconSize:60 });
      btn(252, 924, 160, 72, 'Vào bể', function () {
        if (idx >= 0 && L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể'); warnTankOrderFish(f); modal = null; }
        else toast('Bể đầy rồi — cá vẫn nằm trong giỏ nhé');
        save();
      }, { color:'#ffffff', textColor:INK, size: 23, icon:'icons/nav-tank', iconSize:62 });
      btn(424, 924, 232, 72, 'Giữ trong giỏ', function () { modal = null; SND.play('tap'); },
        { size: 23, icon:'icons/nav-basket', iconSize:62 });
      /* Một dòng đáy nói đủ việc vừa xảy ra: kho báu và manh mối có
         thể xong trong cùng một con cá, không việc nào bị nuốt. */
      var catchNotes = [], mapNote = mapCatchNote(m.map);
      if (m.milestone) catchNotes.push('Chuỗi ' + m.milestone.streak + ' +' + fmt(m.milestone.coins) + ' xu');
      else if (m.perfect) catchNotes.push('Móc chuẩn!');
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
        ? 'manh mối xong' : 'Manh mối xong — nhận ở Nhiệm Vụ!');
      textIn(catchNotes.length ? catchNotes.join(' · ')
          : L.basketFull(S) ? 'Giỏ đã đầy — bán bớt rồi câu tiếp nhé'
          : market && market.percent
            ? 'Giá gốc ' + fmt(market.basePrice) + ' xu · chợ ' + marketDeltaText(market.delta)
            : 'Giỏ ' + S.basket.length + '/' + L.basketCap(S.upgrades.basket) + ' con',
        W / 2, 1024, UI.caption, catchNotes.length ? '#0a6e61' : L.basketFull(S) ? '#c94a4a' : MUTED, 'center', 584, 800);
    } else if (m.type === 'treasure') {
      waterInset(70, 276, W - 140, 300, L.LOCATIONS[S.loc].id);
      A.item(c, 'treasure-coins', W / 2 + 178, 500, 130, 130, { shadow: true });
      A.item(c, 'treasure', W / 2 - 20, 432 + Math.sin(T * 2.2) * 7, 300, 300, { shadow: true });
      A.icon(c, 'sparkles', W / 2 - 170, 360, 76); A.icon(c, 'sparkles', W / 2 + 176, 410, 62);
      txt('Kho báu dưới nước!', W / 2, 614, 42, INK, 'center', 900);
      textBlock('Một chiếc rương cũ đầy xu mắc vào lưỡi câu của bạn.', W / 2, 650, 470, UI.caption, MUTED, 'center', 700);
      A.icon(c, 'coin', W / 2 - 118, 762, 70); txt('+' + fmt(m.coins) + ' xu', W / 2 + 24, 762, 44, '#8a5f08', 'center', 900);
      /* Rương ngẫu nhiên là nguồn mảnh nhanh (đợt 14); đang có dấu X
         thì nói rõ bản đồ đang chờ, không im lặng nuốt mảnh. */
      textIn(mapCatchNote(m.map) || (m.map && m.map.loc >= 0
          ? 'Bản đồ kho báu đang chờ ở ' + L.LOCATIONS[m.map.loc].name : ''),
        W / 2, 812, 21, '#0a6e61', 'center', 580, 800);
      btn(190, 838, 340, 82, 'Tuyệt vời!', function () { modal = null; }, { color: '#e09a12', size: 29, icon:'icons/coin-pouch', iconSize:68 });
    } else {
      waterInset(70, 276, W - 140, 300, L.LOCATIONS[S.loc].id);
      A.item(c, { 'Chiếc Ủng Cũ':'trash-ung', 'Lon Nước Rỗng':'trash-lon', 'Cành Cây Khô':'trash-canh',
        'Chai Nhựa':'trash-chai', 'Bánh Xe Đạp Cũ':'trash-banhxe', 'Mũ Rơm Rách':'trash-mu' }[m.name] || 'trash-ung',
        W / 2, 432 + Math.sin(T * 2.2) * 7, 280, 280, { shadow: true });
      textIn(m.name, W / 2, 614, 40, INK, 'center', W - 140, 900);
      textBlock('Không phải cá, nhưng dọn sạch bờ hồ cũng đáng khen. Bác ve chai trả bạn ít xu.',
        W / 2, 650, 480, UI.caption, MUTED, 'center', 700);
      A.icon(c, 'coin', W / 2 - 92, 784, 62); txt('+' + m.coins + ' xu', W / 2 + 20, 784, 38, '#8a5f08', 'center', 900);
      btn(190, 838, 340, 82, 'Câu tiếp thôi', function () { modal = null; }, { size: 28, icon:'icons/nav-fish', iconSize:68 });
    }
    c.restore();
    /* Nút đăng ký trong lúc canvas đang dịch popY: cộng lại để chạm
       đúng chỗ mắt thấy, kể cả chạm nhanh ngay khi popup trồi lên. */
    for (var bi = btn0; bi < buttons.length; bi++) buttons[bi].y += popY;
    for (var ti = txt0; ti < textLog.length; ti++) textLog[ti].y += popY;
  }
  else if (m.type === 'visitor') drawVisitorModal(m);
  else if (m.type === 'monsterResult') drawMonsterResultModal(m);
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
    var descLines = wrapLines(desc2, 500, UI.body, 600), tipRows = [];
    tipEntries.forEach(function (en) {
      wrapLines('- ' + en.text, 500, UI.caption, 700).forEach(function (ln) {
        tipRows.push({ text:ln, color:en.color });
      });
    });
    var tipLines = tipRows.map(function (r) { return r.text; });
    var buttonsH0 = got ? 66 : 142;
    var textH0 = 88 + 128 + descLines.length * textH(UI.body) + 28 +
      tipLines.length * textH(UI.caption) + buttonsH0 + 24;
    var imgH = Math.max(64, Math.min(got ? 210 : 184, 1144 - textH0))   /* mùa+đêm nhiều dòng: ảnh co, chữ không tràn */, rel = { img: 88 };
    rel.title = rel.img + imgH + 40; rel.pill = rel.title + 52;
    rel.desc = rel.pill + 36;
    rel.tip = rel.desc + descLines.length * textH(UI.body) + 12;
    var buttonsH = got ? 66 : 142;   /* chưa gặp: ghim + đi câu, hai nút thật */
    rel.buttons = rel.tip + tipLines.length * textH(UI.caption) + 16;
    var panelH = rel.buttons + buttonsH + 24;
    var px = 56, pw = W - 112;
    var py = L.clamp(Math.round((H - panelH) / 2), 110, H - panelH - 14);
    panel(px, py, pw, panelH, 34);
    waterInset(84, py + rel.img, W - 168, imgH, guide.location.id, !got);
    c.save(); A.rr(c, 84, py + rel.img, W - 168, imgH, 26); c.clip();
    A.drawAnchored(c, 'tank-rong', 132, py + rel.img + imgH - 4, 150, 0.5, 1.0);
    A.drawAnchored(c, 'tank-sanh', 596, py + rel.img + imgH - 4, 84, 0.5, 1.0);
    A.drawFish(c, sp2, '', W / 2, py + rel.img + imgH / 2 + Math.sin(T * 2.4) * 8, 320, 1, T,
      got ? { maxH:190 } : { silhouette: '#0c1f2c', maxH:164 });   /* bóng đen đục hẳn */
    c.restore();
    if (guide.pinned) {
      c.fillStyle = '#e09a12'; A.rr(c, 84, py + rel.img + 8, 104, 44, 9); c.fill();
      A.pxFrame(c, 85, py + rel.img + 9, 102, 36, 8, 'rgba(90,55,10,.85)', 2);
      A.icon(c, 'location', 106, py + rel.img + 27, 34);
      txt('GHIM', 150, py + rel.img + 28, 21, '#ffffff', 'center', 900);
    }
    if (sp2.night) A.icon(c, 'moon', 116, py + 46, 58, { shadow: true });
    textIn(got ? sp2.name : 'Loài chưa gặp', W / 2, py + rel.title, 42, INK, 'center', pw - 56, 900);
    rarityPill(sp2, '', W / 2, py + rel.pill, 'center');
    descLines.forEach(function (ln, i) { txt(ln, W / 2, py + rel.desc + textH(UI.body) / 2 + i * textH(UI.body), UI.body, MUTED, 'center', 600); });
    tipRows.forEach(function (r, i) {
      txt(r.text, 110, py + rel.tip + textH(UI.caption) / 2 + i * textH(UI.caption), UI.caption, r.color, 'left', 700);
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
    var goBtn = btn(px + 34, by, pw - 68, 66,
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
      descY: py + rel.desc, tipY: py + rel.tip, lineH: textH(UI.caption),
      contentBottom: py + panelH - 22 };
  }
  else if (m.type === 'help') {
    panel(36, 132, W - 72, 1016, 34);
    A.icon(c, 'help', 100, 196, 74); txt('Cách chơi', 150, 196, UI.title, INK, 'left', 900);
    var pages = [
      [['nav-fish','Quăng cần', 'GIỮ nút xanh rồi THẢ ở vùng Gần, Giữa hay Xa. Vạch vàng giữa vùng là quăng đẹp; vòng bọt là ổ cá.'],
       ['bite-exclaim','Giật cần', 'Chờ phao nhấp. Khi dấu chấm than đỏ hiện lên, chạm GIẬT CẦN ngay, chậm là cá chạy mất.'],
       ['fish','Kéo cá', 'GIỮ kéo tới vạch vàng, NHẢ hẳn cho kim về vạch trắng rồi kéo tiếp. Căng quá là đứt dây.'],
       ['nav-basket','Giỏ cá', 'Cá quý có biển GIỮ. Nút Chợ Sớm hiện loài +20% và nơi chợ đông hôm nay.'],
       ['location','7 địa điểm', 'Lên cấp mở dần từng nơi, cuối là Hang Nước Ngầm ở cấp 28 — mỗi nơi 12 loài riêng.']],
      [['nav-tank','Bể cá', 'Cho ăn, vệ sinh, trang trí, bể tự sinh xu. Kế hoạch bể chỉ việc tiếp theo, cặp cá con và điều còn thiếu.'],
       ['net','Lưới bị động', 'Đặt lưới ở nơi đã mở, cá tự vào theo thời gian thật, kể cả khi bạn tắt game (trần 8 giờ).'],
       ['fish-rain','Thời tiết + sự kiện', 'Chạm thẻ thời tiết để mở Lịch bờ nước: giờ game, mưa nắng sắp tới, Mưa Cá và Trăng Tròn.'],
       ['cat','Mochi + chuyện làng', 'Nút Chuyện làng ở Nhiệm Vụ: gợi ý mỗi ngày, trò giỏ của Mochi, thư mốc lớn và bản đồ kho báu bốn mảnh.'],
       ['rainbow-fish','Cá Vàng + Cầu Vồng', 'Cực hiếm, giá gấp 6 và 18 lần. Mồi xịn, bùa may, cần tốt và sự kiện giúp dễ gặp hơn.']],
      [['v8/icons/order-scroll','Đơn làng + Sổ Khách Quý', 'Đơn làng giao cá trong giỏ lấy vỏ sò. Nút Khách Quý mở sổ 8 đơn lớn: góp từng con an toàn, không hết hạn.'],
       ['v8/icons/workshop','Xưởng vỏ sò', 'Trong Shop: chế thính, bùa cá hiếm, thính cá lạ, phao may mắn, đồ cho bể, Mochi và lưới.'],
       ['v8/icons/clue','Manh mối + tuần lễ', 'Mỗi ngày một manh mối cá quý, đúng nơi đúng lúc dễ ra gấp 3. Tuần lễ và mùa cho mục tiêu dài hạn, bỏ lỡ không phạt.'],
       ['v8/icons/set-album','Bộ sưu tầm + nhật ký', 'Sổ Cá lọc loài còn thiếu; chạm bóng cá xem gợi ý thật và ghim một mục tiêu. Có 20 bộ, kỷ lục và nhật ký.'],
       ['v8/icons/exhibition','Bể cá + chế độ ảnh', 'Triển lãm chấm bể mỗi tuần, cá con có gen và tính cách. Nút máy ảnh ở cảnh câu và bể để tải PNG.']],
      [['v13/icons/o-ca','Ba vùng nước + ổ cá', 'Gần bờ cắn nhanh, nước xa cá to và hiếm hơn. Phao rơi vào vòng bọt thì ổ cá giúp cắn nhanh, chỉ vài lượt.'],
       ['v13/icons/moc-chuan','Bóng cá + móc chuẩn', 'Bóng dưới nước là con thật đang tới phao. Giật đúng khoảnh khắc để móc chuẩn và giữ chuỗi bắt sạch.'],
       ['v13/icons/thuy-quai','Bảy thủy quái', 'Đúng nơi, giờ và trời là thấy nó bơi tầng sâu. Quăng đúng vùng của nó mới có cơ hội cắn; điều kiện ở Sổ Cá.'],
       ['v13/icons/ngoai-hinh','Khách ghé cầu + ngoại hình', 'Mỗi ngày một người ghé một bờ nước với quà, đơn nhỏ và manh mối. Shop có áo, mũ, đồ Mochi và phao.'],
       ['nav-tank','Bể tự tay', 'Kéo trang trí và cúp, tự gõ tên cá, chạm mặt nước rắc thức ăn, ngắm bể toàn màn hình. Thủy quái con nuôi được.']]
    ];
    pages[ui.helpPage].forEach(function (s2, i) {
      var y = 248 + i * 156;
      A.drawImg(c, s2[0].indexOf('/') >= 0 ? s2[0] : 'icons/' + s2[0], 104, y + 36, 82, 82, { shadow: true });
      txt(s2[1], 162, y + 22, UI.body, INK, 'left', 900);
      textBlock(s2[2], 162, y + 48, W - 234, UI.caption, MUTED, 'left', 600);
    });
    btn(100, 1052, 200, 68, 'Trang trước', function () { ui.helpPage = Math.max(0, ui.helpPage - 1); },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 0, reason:'Đang ở trang đầu rồi', size: 23 });
    txt((ui.helpPage + 1) + '/4', W / 2, 1086, UI.body, MUTED, 'center', 800);
    btn(420, 1052, 200, 68, 'Trang sau', function () { ui.helpPage = Math.min(3, ui.helpPage + 1); },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 3, reason:'Đang ở trang cuối rồi', size: 23 });
    closeBtn(W - 134, 152);   /* trên cùng */
  }
  else if (m.type === 'welcome') {
    panel(46, 232, W - 92, 800, 36);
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
    drawGameLogo(W / 2, 630, 300);
    textBlock('Câu ' + L.SPECIES.length + ' loài cá ở ' + L.LOCATIONS.length + ' địa điểm và nuôi bể cá cùng mèo Mochi.',
      W / 2, 728, 560, UI.caption, MUTED, 'center', 700);
    [['nav-fish','1 · QUĂNG',['Giữ rồi thả','ở vùng vàng']],
     ['bite-exclaim','2 · GIẬT',['Thấy chấm','than là giật']],
     ['nav-tank','3 · NUÔI',['Bán xu hoặc','thả vào bể']]].forEach(function (st, i) {
      var x = 70 + i * 200;
      c.fillStyle = 'rgba(122,90,54,.10)'; A.rr(c, x, 812, 190, 112, 14); c.fill();
      A.icon(c, st[0], x + 28, 868, 46, { shadow: true });
      txt(st[1], x + 56, 836, UI.caption, INK, 'left', 900);
      st[2].forEach(function (ln, li) { txt(ln, x + 56, 870 + li * textH(UI.caption), UI.caption, MUTED, 'left', 700); });
    });
    btn(150, 932, 420, 88, 'Bắt đầu câu thôi!', function () {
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
      A.icon(c, ln[0], 112, 640 + i * 60, 56);
      textIn(ln[1], 154, 640 + i * 60, UI.body, INK, 'left', W - 240, 800);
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
    for (var li = 0; li < 10; li++) {
      var la = 0.2 + li * Math.PI / 5;
      c.fillStyle = li % 2 ? 'rgba(242,181,46,.30)' : 'rgba(127,240,216,.24)';
      for (var ld = 78; ld < 168; ld += 16)
        R(A.snap(W / 2 + Math.cos(la) * ld) - 7, A.snap(452 + Math.sin(la) * ld * 0.78) - 7, 14, 14);
    }
    A.icon(c, 'title-medal', W / 2, 452, 190, { shadow: true });
    txt('' + m.level, W / 2, 430, m.level > 9 ? 62 : 76, '#6b4305', 'center', 900);
    txt('LÊN CẤP ' + m.level + '!', W / 2, 590, 46, INK, 'center', 900);
    textIn('Danh hiệu: ' + L.titleOf(S), W / 2, 640, 26, TEAL_D, 'center', W - 200, 900);
    textBlock(unlocked ? 'Mở khóa ' + unlocked.name + ' — ' + unlocked.desc + ' 12 loài mới đang chờ.'
        : nextLoc ? 'Mốc tiếp theo: cấp ' + nextLoc.level + ' mở ' + nextLoc.name +
            ' (còn ' + fmt(expToLevel(nextLoc.level)) + ' EXP).'
        : 'Mọi địa điểm đã mở. Giờ là lúc săn cá hiếm và trọn sổ cá.',
      W / 2, 672, 470, UI.body, MUTED, 'center', 700);
    if (unlocked) {
      btn(92, 792, 368, 84, 'Đến ' + unlocked.name, function () {
        S.loc = unlockedIdx; ambientLoc = -1; resetFishing(); modal = null;
        goScreen('fish'); SND.play('splash'); toast(unlocked.name); save();
      }, { size: 26, icon:'icons/location', iconSize:64 });
      btn(476, 792, 152, 84, 'Ở lại', function () { modal = null; SND.play('tap'); },
        { color:'#ffffff', textColor:TEAL_D, size: 26 });
    } else
      btn(180, 792, 360, 84, 'Câu tiếp thôi!', function () { modal = null; SND.play('tap'); },
        { size: 29, icon:'icons/nav-fish', iconSize:68 });
  }
  else if (m.type === 'reset') {
    panel(66, 400, W - 132, 440, 34);
    A.icon(c, 'trash', W / 2, 490, 122, { shadow: true });
    txt('Chơi lại từ đầu?', W / 2, 572, 38, INK, 'center', 900);
    textBlock('Toàn bộ cá, xu, cấp và bể cá hiện tại sẽ mất hẳn, không khôi phục được.',
      W / 2, 612, 470, UI.body, MUTED, 'center', 700);
    btn(106, 726, 240, 78, 'Thôi, giữ lại', function () { modal = null; }, { size: 26 });
    btn(374, 726, 240, 78, 'Xóa hết', function () {
      S = L.newState(Date.now()); normalizeSettings(S); ensureAll(Date.now()); dropRecordCache(); dropGuestCache();
      ui.mapLoc = 0; ambientLoc = -1; resetFishing(); screen = 'fish'; modal = { type:'welcome' };
      syncScene();
      SND.setSettings(S.settings); save(true);
    }, { color: '#c94a4a', size: 26 });
  }
  if (modalDy) {
    c.restore();
    buttons.slice(modalBtn0).forEach(function (b) { b.y += modalDy; });
    textLog.slice(modalTxt0).forEach(function (t) { t.y += modalDy; });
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
  var cell = navLayout()[i];
  return { x:cell.x + 4, y:NAV_Y + 6, w:cell.w - 8, h:H - NAV_Y - 12 };
}
function guideStep() {
  if (SHOT || guideFlags.skip || modal) return null;
  var st = S.stats, ph = fishing.phase;
  if ((st.ordersDone || 0) > 0 || st.caught >= 30 || st.casts >= 80 || S.level > 6) return null;
  /* Khớp nút lớn thật: x=UI.margin, đáy NAV_Y-24, cao 96–112 theo máy.
     Khung cũ (đáy NAV_Y-134) lơ lửng trên nút, người mới nhìn lệch chỗ. */
  var bigH2 = Math.min(112, 96 + EXTRA_H * 0.06);
  var big = { x: UI.margin, y: NAV_Y - 24 - bigH2, w: contentW(), h: bigH2 };
  if (!st.caught) {
    if (screen !== 'fish')
      return { n:1, id:'quang', icon:'icons/nav-fish', label:'QUĂNG CẦN',
        text:'Về bờ nước: chạm Câu ở thanh dưới', target: navTarget(0) };
    if (ph === 'power')
      return { n:1, id:'quang', icon:'icons/star-exp', label:'QUĂNG CẦN',
        text:'THẢ tay khi kim vào vùng VÀNG',
        target: { x: 40, y: NAV_Y - 206, w: W - 80, h: 44 } };
    if (ph === 'waiting')
      return { n:2, id:'giat', icon:'icons/clock', label:'CHỜ CÁ CẮN',
        text:'Ngắm phao: chấm than ĐỎ là giật ngay',
        target: fishing.bobber ? { x: fishing.bobber.x - 46, y: WATER_Y - 58, w: 92, h: 100 } : null };
    if (ph === 'bite')
      return { n:2, id:'giat', icon:'icons/bite-exclaim', label:'GIẬT CẦN',
        text:'Cá cắn rồi — chạm nút đỏ ngay!', target: big };
    if (ph === 'fight')
      return { n:3, id:'keo', icon:'icons/fish', label:'KÉO CÁ',
        text:'GIỮ tới vạch vàng, NHẢ về vạch trắng',
        target: { x: 56, y: NAV_Y - 180, w: 608, h: 70 } };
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
          target: { x: 176, y: UI.contentY - 76, w: 292, h: 58 } };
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
    /* Khung tính từ bố cục thẻ thật của drawOrders (kể cả trang hiện
       tại), không dùng tọa độ thẻ cũ. */
    var per = perPage(2, 3), pitch = tallExtra() ? 288 : 336,
        btnY = tallExtra() ? 204 : 252;
    function cardBtnY(visible) { return UI.contentY + 124 + visible * pitch + btnY; }
    if (ready >= 0) {
      var visible = ready - ui.orderPage * per;
      if (visible >= 0 && visible < per)
        return { n:5, id:'don', icon:'v8/icons/order-crate', label:'ĐƠN LÀNG',
          text:'Đủ cá rồi — chạm Giao đơn nhé',
          target: { x: 36, y: cardBtnY(visible), w: 212, h: 56 } };
      var after = visible >= per;
      return { n:5, id:'don', icon:'v8/icons/order-crate', label:'ĐƠN LÀNG',
        text: after ? 'Đơn đủ ở trang sau — chạm Sau nhé'
                    : 'Đơn đủ ở trang trước — chạm Trước nhé',
        target: { x: after ? UI.margin + contentW() - 168 : UI.margin,
                  y: UI.pagerY, w: 168, h: UI.pagerH } };
    }
    return { n:5, id:'don', icon:'v8/icons/order-scroll', label:'ĐƠN LÀNG',
      text:'Câu đúng cá vào GIỎ, đủ thì giao',
      target: { x: 264, y: cardBtnY(0), w: 212, h: 56 } };
  }
  if (screen === 'quests')
    return { n:5, id:'don', icon:'v8/icons/order-scroll', label:'ĐƠN LÀNG',
      text:'Chạm thẻ Đơn làng ở trên',
      target: { x: 158, y: UI.tabsY, w: 128, h: 66 } };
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
  var x = 20, w = W - 40, guideLines = wrapLines(g.text, 462, UI.caption, 800);
  var h = 56 + guideLines.length * textH(UI.caption), y = screen === 'fish' ? HUD_H + SCENE_H - 44 - h : NAV_Y - 20 - h;
  guideTop = compact ? NAV_Y - 16 : y - 12;
  /* khoanh sáng đúng nút cần chạm, nhấp nháy theo nấc pixel */
  if (g.target) {
    var t = g.target, on = Math.floor(T * 2.5) % 2;
    A.pxFrame(c, t.x - 6, t.y - 6, t.w + 12, t.h + 12, 18, on ? '#ffe79a' : '#f2b52e', 6);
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
    var chip = btn(10, NAV_Y - 66, 148, 56, 'Bước ' + g.n + '/5', function () {
      guideClock.at = T; SND.play('tap');
    }, { color:'#fff6df', textColor:TEAL_D, size:18, icon:g.icon, iconSize:34 });
    chip.label = 'Mở hướng dẫn bước ' + g.n;
    return;
  }
  /* biển gỗ: hai cọc + mặt giấy, đứng yên hẳn (không trồi/rung) */
  panel(x, y, w, h, 18, '#fff6df');
  A.circ(c, x + 50, y + h / 2, 38, '#e7dcc4');
  A.drawImg(c, g.icon, x + 50, y + h / 2, 62, 62);
  txt('BƯỚC ' + g.n + '/5 · ' + g.label, x + 102, y + 26, UI.caption, '#8a5a12', 'left', 900);
  guideLines.forEach(function (ln, i) {
    txt(ln, x + 102, y + 48 + textH(UI.caption) / 2 + i * textH(UI.caption), UI.caption, INK, 'left', 800);
  });
  btn(x + w - 122, y + 10, 108, 52, 'Bỏ qua', function () {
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
  if (b && b.o.gesture && b.o.gesture.down) b.o.gesture.down(p);
  else if (b && b.o.slider) b.o.slider(p);            /* chạm là nhảy tới nấc đó */
  else if (b && b.o.holdZone) pointer.held = true;
  else if (b && b.o.fishButton) {
    if (fishing.phase === 'idle') pointer.held = !!startPower();
    else if (fishing.phase === 'bite' || fishing.phase === 'waiting') fishButtonTap();
  }
});
canvas.addEventListener('pointermove', function (ev) {
  if (ev.pointerId !== pointer.id || !pointer.downBtn ||
      (!pointer.downBtn.o.slider && !pointer.downBtn.o.gesture)) return;
  ev.preventDefault();
  var p = toGame(ev);
  lastTap = { x: p.x, y: p.y, t: T };
  if (pointer.downBtn.o.gesture && pointer.downBtn.o.gesture.move) pointer.downBtn.o.gesture.move(p);
  else if (pointer.downBtn.o.slider) pointer.downBtn.o.slider(p);
});
function pointerEnd(ev) {
  if (ev.pointerId !== pointer.id) return;
  var p = toGame(ev), b = pointer.downBtn;
  lastTap = { x: p.x, y: p.y, t: T };
  if (b && b.o.gesture) { if (b.o.gesture.up) b.o.gesture.up(p); }
  else if (b && b.o.slider) { b.o.slider(p); if (b.o.sliderEnd) b.o.sliderEnd(); }
  else if (fishing.phase === 'power' && pointer.held) {
    /* Ngày 14: power đang giữ là của khung vẽ cuối, cũ tới ~16,7ms so với
       ngón thả thật. Bù đúng quãng khung cuối -> pointerup (kẹp 0–50ms,
       phản xạ ở biên 0/1 như thanh đang chạy) rồi mới chốt quăng, để điểm
       thả khớp ngón. SHOT đóng băng phase nên bỏ qua. */
    if (!SHOT) {
      var extraMs = Math.max(0, Math.min(50, (ev.timeStamp || performance.now()) - last));
      if (extraMs > 0) {
        fishing.power += fishing.powerDir * extraMs / 1000 * 1.15;
        if (fishing.power > 1) { fishing.power = 2 - fishing.power; fishing.powerDir = -1; }
        else if (fishing.power < 0) { fishing.power = -fishing.power; fishing.powerDir = 1; }
      }
    }
    releaseCast();
  }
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
var frameStats = { rendered:0, skipped:0, capped:false, errors:0, lastError:'', maxMs:0 };
function frame(nowMs) {
  var frameT0 = performance.now(), renderedBefore = frameStats.rendered;
  try { frameBody(nowMs); if (frameStats.rendered !== renderedBefore) presentFrame(); } catch (e) {
    frameStats.errors++; frameStats.lastError = String(e && e.message || e);
    last = nowMs; c.setTransform(1,0,0,1,0,0); presentFrame();
  }
  frameStats.maxMs = Math.max(frameStats.maxMs, performance.now() - frameT0);
}
function frameBody(nowMs) {
  requestAnimationFrame(frame);
  /* Tiết kiệm pin: bỏ qua khung để còn khoảng 30 FPS ở màn phụ, bể cá
     và lúc chờ cá. Ba khoảnh khắc cần phản xạ (lấy lực, cá cắn, kéo
     cá) luôn chạy trọn tốc độ màn hình; dt của khung được vẽ vẫn là
     thời gian thật nên game không chậm lại, chỉ vẽ thưa hơn. */
  var critical = fishing.phase === 'power' || fishing.phase === 'bite' ||
                 fishing.phase === 'fight' || fishing.phase === 'casting';
  /* v24: màn tĩnh/phụ + loading + chờ cá vẽ 30fps là đủ mượt cho pixel
     art (cá bơi/bọt/thanh % không cần 60), giảm nửa tải raster trên
     máy thật. Khoảnh khắc phản xạ (lấy lực/cắn/kéo/quăng) vẫn 60fps.
     Chạm vẫn ăn ngay vì handler độc lập với vòng vẽ. */
  var calm = !critical && !modal && !transition && !particles.length;
  frameStats.capped = (!!S.settings.battery || calm) && !SHOT && !critical;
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
  if (!modal && appUpdate.pendingPopup && fishing.phase === 'idle') {
    appUpdate.pendingPopup = false; openAppUpdate();
  }
  if (!modal && pendingLevel && fishing.phase === 'idle') {
    modal = { type:'levelup', level: pendingLevel.level, at: T }; pendingLevel = null;
    SND.play('level');
  }
  if (saveNotice) { toast(saveNotice, TEAL_D); saveNotice = null; }
  watchCoins(dt);
  if (!SHOT) updateFishing(dt);   /* ?shot= đóng băng phase để chụp đúng trạng thái */
  if (!SHOT || window.__ccLive) updateFightAnim(dt);
  if (!frozenShot || window.__ccLive) updatePond(dt);   /* v14 hồ sống, dt đã kẹp 0,05s */
  c.setTransform(1, 0, 0, 1, 0, 0);   /* framebuffer logic 720xH, present nearest */
  c.imageSmoothingEnabled = false;   /* v6: mọi sprite/nền/texture nearest-neighbor */
  buttons.length = 0; textLog.length = 0; guideTop = null;
  if (loadingActive()) {
    syncLoadingClock();
    if (bootLoading.active) {
      bootLoading.elapsed += dt;
      if (bootLoading.elapsed >= bootLoading.duration) {
        if (SHOT) bootLoading.active = false; else finishBootLoading();
      }
    }
    if (updateLoading.active) {
      updateLoading.elapsed += dt;
      if (updateLoading.readyPending && updateLoading.elapsed >= updateLoading.duration)
        finishUpdateLoadingToInstall();
    }
    if (loadingActive()) {
      drawLoadingScene(bootLoading.active ? bootLoading.elapsed : updateLoading.elapsed);
      return;
    }
    if (pendingLoadingToasts.length) {
      var queued = pendingLoadingToasts; pendingLoadingToasts = [];
      queued.forEach(function (t2) { toast(t2.msg, t2.color); });
    }
  }
  if (screen === 'tank' && tankMode === 'full' && !modal) drawTankFull();
  else if (modal && modal.type === 'photo') drawPhotoScreen(modal);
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
  var toastBottom = modal && modal.type === 'photo' ? H - 220 : guideTop || NAV_Y - 16;
  toasts.slice().reverse().forEach(function (t2) {
    var age = T - t2.t, alpha = age < 0.18 ? age / 0.18 : age > 2.9 ? (3.4 - age) / 0.5 : 1;
    c.globalAlpha = aStep(L.clamp(alpha, 0, 1));
    /* Câu dài xuống 2 dòng, hộp cao theo số dòng thật — không cắt chữ */
    var lines = wrapLines(t2.msg, 576, UI.caption, 800);
    var w = Math.min(W - 24, Math.max.apply(null, lines.map(function (ln) {
      return PF.measure(ln, UI.caption, 800); })) + 56);
    var h = lines.length * textH(UI.caption) + 28, y = toastBottom - h / 2;
    toastBottom -= h + 10;
    c.fillStyle = 'rgba(18,52,66,.96)'; A.rr(c, (W - w) / 2, y - h / 2, w, h, 16); c.fill();
    lines.forEach(function (ln, li) {
      txt(ln, W / 2, y - (lines.length - 1) * textH(UI.caption) / 2 + li * textH(UI.caption), UI.caption, '#fff3d9', 'center', 800);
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
    T = 4.2; S.loc = Math.min(L.LOCATIONS.length - 1, Math.max(0, parseInt(SHOT.slice(5), 10) || 0)); S.level = Math.max(24, L.LOCATIONS[S.loc].level);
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
startBootLoading();
if (SHOT) seedDemo();
else if (!S.tutorialSeen) { ensureAmbient(); modal = { type:'welcome' }; }
else if (offlineReport) modal = { type:'offline', rep: offlineReport };

/* Móc kiểm thử tự động (điều hướng / nút bấm trong trình duyệt thật) */
window.__game = {
  state: function () { return S; },
  screen: function () { return screen; },
  loadingState: function () { return { active:loadingActive(),
    boot:{ active:bootLoading.active, first:bootLoading.first,
      duration:bootLoading.duration, elapsed:bootLoading.elapsed },
    update:{ active:updateLoading.active, duration:updateLoading.duration,
      elapsed:updateLoading.elapsed, readyPending:updateLoading.readyPending },
    progress:loadingProgress(), percent:Math.floor(loadingProgress() * 100) }; },
  loadingAdvance: function (sec) {
    sec = +sec || 0;
    if (bootLoading.active) { bootLoading.elapsed += sec; bootLoading.startedAt -= sec * 1000; }
    if (updateLoading.active) { updateLoading.elapsed += sec; updateLoading.startedAt -= sec * 1000; persistUpdateSession(); }
    return true;
  },
  updateSession: function () { return readJsonKey(UPDATE_SESSION_KEY); },
  restoreUpdateSession: restoreUpdateSession,
  modal: function () { return modal && modal.type; }, modalObj: function () { return modal; },
  go: function (s2) { screen = s2; modal = null; },
  buttons: function () { return buttons.map(function (b) {
    return { label:b.label, x:b.x, y:b.y, w:b.w, h:b.h, disabled:!!b.o.disabled, pressed:!!b.pressed }; }); },
  fishing: function () { return fishing; },
  save: function () { save(true); },
  saveHealth: { backupKey: BACKUP_SAVE_KEY, validSaveText: validSaveText,
    notice: function () { return saveNotice; } }, version: 'v37', assetsReady: function () { return A.assetsReady(); },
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
  v11: { charMove:function () { return charMove; }, startPower:startPower,
    releaseCast:releaseCast, hookFish:hookFish, updateFishing:updateFishing,
    sceneView:sceneView, finishCatch:finishCatch, setModal:function (m) { modal = m; } },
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
    snapshot: fightAnimSnapshot, waterY: function () { return WATER_Y; } },
  speciesLayout: function () { return lastSpeciesLayout; },
  textLog: function () { return textLog.slice(); },
  openSpecies: function (id) { screen = 'collection';
    ui.colLoc = L.SPECIES_BY_ID[id].loc; modal = { type:'species', sp: L.SPECIES_BY_ID[id] }; },
  species: function () { return L.SPECIES; },
  openModal: function (t, data) { modal = Object.assign({ type: t, at: T }, data || {}); },
  nextGoal: nextGoal, goScreen: goScreen, guide: guideStep,
  guests: { list:cachedGuests, summary:guestSummary, open:openGuests, drop:dropGuestCache },
  guideFlags: function () { return Object.assign({}, guideFlags); }, cacheStats: A.cacheStats,
  v8ui: { badges:v8Badges, questBadgeCount:questBadgeCount, rewards:questRewards,
    dropBadges:dropBadgeCache, ensureAll:ensureAll,
    syncScene:syncScene, records:cachedRecords, ui:function () { return ui; } },
  appUpdate:function () { return appUpdate; }, checkAppUpdate:checkAppUpdate,
  layout:function () { return { w:W, h:H, baseH:BASE_H, navY:NAV_Y, hudH:HUD_H,
    sceneH:SCENE_H, waterY:WATER_Y, extraH:EXTRA_H, safeTop:SAFE_T, safeBottom:SAFE_B,
    canvasW:canvas.width, canvasH:canvas.height, cssW:canvas.style.width, cssH:canvas.style.height,
    renderScale:RENDER_SCALE, extraH:EXTRA_H, sceneH:SCENE_H, waterY:WATER_Y,
    safeTop:SAFE_T, safeBottom:SAFE_B, contentY:UI.contentY, bottom:UI.bottom, pagerY:UI.pagerY }; },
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
  v13: { setEnv:function (e) { shotEnv = e; }, badges:v13BadgeInfo,
    dropBadges:function () { v13BadgeCache = null; }, hotspot:function () { return currentHotspot; },
    visitor:visitorNow, syncCosmetics:syncCosmetics, castX:castX, powerQuality:powerQuality,
    tankMode:function (m) { if (m !== undefined) tankMode = m; return tankMode; },
    pellets:function () { return tankPellets.slice(); },
    openFishNameInput:openFishNameInput, closeFishNameInput:closeFishNameInput,
    refreshFightAnim:function () { FA = makeFightAnim();
      for (var i = 0; i < 36; i++) stepFightAnimator(FA, fightCtx(), 1 / 60); },
    setAmbient:function () { ambientLoc = -1; ensureAmbient(); },
    clearToasts:function () { toasts = []; floaters = []; particles = []; } },
  /* móc test v14: đúng hệ hồ sống app chạy, mô phỏng được nhiều hồ
     độc lập trong một trang (make/step thuần theo trạng thái + ctx) */
  v14: { pond:function () { return pond; }, makePond:makePond, stepPond:stepPond,
    fishViews:pondFishViews, monsterView:pondMonsterView,
    startApproach:startMonsterApproach, startLeave:startMonsterLeave,
    mouth:pondMonsterMouth, updatePond:updatePond,
    resetPond:function (rng) { pond = makePond(S.loc, rng || Math.random,
        { env: env(), hotspotX: currentHotspot ? castX(currentHotspot.x) : null });
      ambientLoc = S.loc; ambient = pondFishViews(pond); return pond; },
    ambient:function () { return ambient; }, waterY:function () { return WATER_Y; } },
  v15: { displaySize:fishDisplaySize, drawBox:fishDrawBox, castPlan:castFishPlan,
    shadowView:castShadowView, activeZones:activeFishZones,
    ambientClearOf:ambientClearOf, boxesOverlap:boxesOverlap,
    updateFightAnim:updateFightAnim },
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
