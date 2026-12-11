'use strict';
/* Câu Cá Chill v2 — giao diện Canvas dọc 720x1280, chạm một tay.
   Logic nằm ở logic.js, hình vẽ ở art.js, âm thanh ở audio.js. */
(function () {
var W = 720, H = 1280, NAV_Y = 1152, HUD_H = 104;
var canvas = document.getElementById('game'), c = canvas.getContext('2d');
var A = window.CCArt, L = window.CC, SND = window.CCAudio;
var SAVE_KEY = 'cau-ca-chill-v1';
var params = new URLSearchParams(location.search);
var SHOT = params.get('shot');
var INK = '#173a4a', MUTED = '#5d7a88', TEAL = '#0e8f7d', TEAL_D = '#0a6e61',
    GOLD = '#f2b52e', CORAL = '#ff7a59', CARD = '#ffffff';

function fit() {
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  var scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + 'px';
  canvas.style.height = Math.floor(H * scale) + 'px';
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
  canvas._scale = scale * dpr;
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
  L.ensureQuests(S, now);
  var rep = L.tick(S, now);
  if (rep.gapMs > 15 * 60 * 1000 && (rep.coins > 0 || rep.netFish > 0 || rep.grew > 0))
    offlineReport = rep;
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
window.addEventListener('pagehide', function () { S.lastTick = Date.now(); save(true); });
document.addEventListener('visibilitychange', function () { if (document.hidden) save(true); });

var screen = 'fish', modal = null, toasts = [], particles = [];
var ui = { basketPage:0, tankTab:'be', tankFishPage:0, decorPage:0, shopTab:'can', shopPage:0,
           colLoc:0, questTab:'ngay', achPage:0, helpPage:0 };
var T = 0, catHappyUntil = 0, foodFx = 0;
var fishing = { phase:'idle', power:0, powerDir:1, quality:0, bobber:null, timer:0,
                biteAt:0, fight:null, castFrom:null, castTo:null, nibble:0, result:null };
var ambient = [], ambientLoc = -1;

function toast(msg, color) {
  toasts.push({ msg: msg, color: color || INK, t: T });
  if (toasts.length > 3) toasts.shift();
}
function burst(x, y, kind, n) {
  if (!S.settings.fx) return;
  for (var i = 0; i < (n || 16); i++)
    particles.push({ x:x, y:y, vx:(Math.random()-0.5)*340, vy:-Math.random()*340-60,
      life:0, max:0.7+Math.random()*0.7, kind:kind, r:3+Math.random()*6,
      col:['#ffffff','#bfe6f2','#6ee7ff'][i%3] });
}
function hearts(x, y) {
  if (!S.settings.fx) return;
  for (var i = 0; i < 8; i++)
    particles.push({ x:x+(Math.random()-0.5)*70, y:y, vx:(Math.random()-0.5)*50,
      vy:-70-Math.random()*70, life:0, max:1.2+Math.random()*0.6, kind:'heart', r:9+Math.random()*8 });
}
function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function env() { return SHOT === 'rain' ? { hour:14, night:false, dusk:false, weather:'mua', event:'muaca' }
  : SHOT === 'night' ? { hour:21, night:true, dusk:false, weather:'nang', event:'trangtron' }
  : SHOT ? { hour:10, night:false, dusk:false, weather:'nang', event:null } : L.envAt(Date.now()); }

/* ---------------- Vẽ chữ / nút ---------------- */
var buttons = [];
function txt(str, x, y, size, color, align, weight) {
  c.font = (weight || 700) + ' ' + size + 'px "Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif';
  c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.fillStyle = color || INK; c.fillText(str, x, y);
}
function fitTxt(str, x, y, size, color, align, maxW, weight) {
  var s = size;
  c.font = (weight || 700) + ' ' + s + 'px "Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif';
  while (c.measureText(str).width > maxW && s > 13) {
    s -= 1.5;
    c.font = (weight || 700) + ' ' + s + 'px "Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif';
  }
  c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.fillStyle = color || INK; c.fillText(str, x, y);
  return s;
}
function wrap(str, x, y, maxW, size, color, align, lineH, weight) {
  c.font = (weight || 600) + ' ' + size + 'px "Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif';
  var words = str.split(' '), lines = [], cur = '';
  words.forEach(function (w) {
    if (c.measureText(cur ? cur + ' ' + w : w).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = cur ? cur + ' ' + w : w;
  });
  if (cur) lines.push(cur);
  lines.forEach(function (ln, i) { txt(ln, x, y + i * (lineH || size * 1.32), size, color, align, weight || 600); });
  return lines.length * (lineH || size * 1.32);
}
function panel(x, y, w, h, r, fill) {
  r = r || 22;
  c.save();
  c.shadowColor = 'rgba(8,45,65,.26)'; c.shadowBlur = 18; c.shadowOffsetY = 7;
  if (!fill || fill === '#ffffff') {
    var pg = c.createLinearGradient(0, y, 0, y + h);
    pg.addColorStop(0, '#fffdf6'); pg.addColorStop(0.55, '#fff8ea'); pg.addColorStop(1, '#eef7f1');
    c.fillStyle = pg;
  } else c.fillStyle = fill;
  A.rr(c, x, y, w, h, r); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(135,105,65,.20)'; c.lineWidth = 2; A.rr(c, x + 1, y + 1, w - 2, h - 2, r); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.82)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x + r, y + 3); c.lineTo(x + w - r, y + 3); c.stroke();
}
function btn(x, y, w, h, label, cb, o) {
  o = o || {};
  var b = { x:x, y:y, w:w, h:h, label:label, cb:cb, o:o };
  buttons.push(b);
  if (o.invisible) return b;
  var dis = o.disabled;
  var fill = dis ? '#c3d2d8' : o.color || TEAL;
  c.save();
  if (!o.flat) { c.shadowColor = 'rgba(15,55,75,.25)'; c.shadowBlur = 10; c.shadowOffsetY = 4; }
  if (/^#[0-9a-f]{6}$/i.test(fill)) {
    var bgd = c.createLinearGradient(0, y, 0, y + h);
    bgd.addColorStop(0, A.shade(fill, 1.18)); bgd.addColorStop(0.52, fill); bgd.addColorStop(1, A.shade(fill, 0.82));
    c.fillStyle = bgd;
  } else c.fillStyle = fill;
  A.rr(c, x, y, w, h, o.r !== undefined ? o.r : Math.min(24, h / 2.4)); c.fill();
  c.restore();
  if (!dis && !o.flat) {
    c.fillStyle = 'rgba(255,255,255,.22)';
    A.rr(c, x + 4, y + 4, w - 8, h * 0.42, Math.min(20, h / 3)); c.fill();
  }
  if (!o.flat) { c.strokeStyle = dis ? 'rgba(100,125,135,.25)' : 'rgba(8,55,70,.20)'; c.lineWidth = 2;
    A.rr(c, x + 1, y + 1, w - 2, h - 2, o.r !== undefined ? o.r : Math.min(24, h / 2.4)); c.stroke(); }
  if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = 3; A.rr(c, x, y, w, h, o.r !== undefined ? o.r : 20); c.stroke(); }
  fitTxt(label, x + w / 2, y + h / 2 + (o.sub ? -13 : 1), o.size || 27,
    dis ? '#7d939d' : o.textColor || '#ffffff', 'center', w - 18, 800);
  if (o.sub) fitTxt(o.sub, x + w / 2, y + h / 2 + 20, 20,
    dis ? '#8aa2ac' : o.subColor || 'rgba(255,255,255,.88)', 'center', w - 14, 700);
  return b;
}
function bar(x, y, w, h, u, col, bg) {
  c.fillStyle = bg || 'rgba(20,60,80,.14)'; A.rr(c, x, y, w, h, h / 2); c.fill();
  if (u > 0.005) {
    c.fillStyle = col; A.rr(c, x, y, Math.max(h, w * L.clamp(u, 0, 1)), h, h / 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)';
    A.rr(c, x + 3, y + 3, Math.max(6, w * L.clamp(u, 0, 1) - 6), h * 0.38, h / 4); c.fill();
  }
}
function tabs(items, current, y, cb) {
  var w = (W - 40 - (items.length - 1) * 10) / items.length;
  items.forEach(function (it, i) {
    var on = it[0] === current;
    btn(20 + i * (w + 10), y, w, 66, it[1], function () { cb(it[0]); },
      { color: on ? TEAL : '#ffffff', textColor: on ? '#fff' : MUTED, size: 25,
        stroke: on ? null : 'rgba(20,80,100,.14)' });
  });
}
function pager(page, pages, y, cb) {
  if (pages <= 1) return;
  btn(150, y, 130, 64, '‹ Trước', function () { cb(Math.max(0, page - 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled: page <= 0, size:24 });
  txt('Trang ' + (page + 1) + '/' + pages, W / 2, y + 32, 24, MUTED, 'center', 800);
  btn(440, y, 130, 64, 'Sau ›', function () { cb(Math.min(pages - 1, page + 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled: page >= pages - 1, size:24 });
}
function pageSlice(list, page, per) {
  var pages = Math.max(1, Math.ceil(list.length / per));
  page = L.clamp(page, 0, pages - 1);
  return { items: list.slice(page * per, page * per + per), page: page, pages: pages, start: page * per };
}
function screenBg() {
  var sbg = c.createLinearGradient(0, 0, 0, H);
  sbg.addColorStop(0, '#dff6ef'); sbg.addColorStop(0.38, '#a9dfe2');
  sbg.addColorStop(0.74, '#6fb8c8'); sbg.addColorStop(1, '#3d829c');
  c.fillStyle = sbg; c.fillRect(0, 0, W, H);
  var sun = c.createRadialGradient(610, 90, 10, 610, 90, 420);
  sun.addColorStop(0, 'rgba(255,226,155,.62)'); sun.addColorStop(1, 'rgba(255,226,155,0)');
  c.fillStyle = sun; c.fillRect(0, 0, W, 560);
  c.save(); c.globalAlpha = 0.13; c.fillStyle = '#ffffff';
  for (var ri = 0; ri < 6; ri++) {
    var rx = 30 + ri * 135 + Math.sin(T * 0.45 + ri) * 16;
    c.beginPath(); c.moveTo(rx, 0); c.lineTo(rx + 38, 0); c.lineTo(rx + 150, H); c.lineTo(rx + 70, H); c.closePath(); c.fill();
  }
  c.restore();
  c.globalAlpha = 0.20; c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
  for (var ci = 0; ci < 22; ci++) {
    var cxx = A.hash(ci * 17) * W + Math.sin(T * 0.7 + ci) * 10, cyy = 150 + A.hash(ci * 7) * 980;
    c.beginPath(); c.moveTo(cxx, cyy); c.quadraticCurveTo(cxx + 28, cyy - 8, cxx + 66, cyy); c.stroke();
  }
  c.globalAlpha = 0.16; c.fillStyle = '#ffffff';
  for (var i = 0; i < 9; i++) {
    var x = A.hash(i * 13) * W, y = (A.hash(i * 7) * H + T * (8 + i * 3)) % H;
    c.beginPath(); c.arc(x, H - y, 8 + A.hash(i) * 26, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
}
function heading(title, sub) {
  txt(title, 26, HUD_H + 42, 40, INK, 'left', 900);
  if (sub) fitTxt(sub, 26, HUD_H + 82, 23, MUTED, 'left', W - 52, 700);
}
function rarityPill(sp, variant, x, y, align) {
  var r = L.RARITIES[sp.rarity];
  var label = r.name + (variant === 'vang' ? ' · VÀNG ✨' : variant === 'cauvong' ? ' · CẦU VỒNG 🌈' : '');
  c.font = '800 20px "Segoe UI", Roboto, sans-serif';
  var w = c.measureText(label).width + 26;
  var px = align === 'center' ? x - w / 2 : x;
  c.fillStyle = variant === 'cauvong' ? '#b06df0' : variant === 'vang' ? '#e09a12' : r.color;
  A.rr(c, px, y - 17, w, 34, 17); c.fill();
  txt(label, px + w / 2, y + 1, 20, '#ffffff', 'center', 800);
  return w;
}

/* ---------------- HUD + điều hướng ---------------- */
function drawHUD() {
  c.fillStyle = A.grad(c, 0, HUD_H, '#14566e', '#082f42'); c.fillRect(0, 0, W, HUD_H);
  c.fillStyle = 'rgba(242,181,46,.88)'; c.fillRect(0, HUD_H - 4, W, 4);
  c.fillStyle = 'rgba(255,255,255,.13)'; c.fillRect(0, 0, W, 3);
  A.circ(c, 52, 52, 40, '#f2b52e'); A.circ(c, 52, 52, 34, '#fff3d6');
  txt('' + S.level, 52, 46, S.level > 9 ? 34 : 40, '#8a5a08', 'center', 900);
  txt('CẤP', 52, 76, 15, '#a87a20', 'center', 900);
  txt('Câu Cá Chill', 108, 34, 31, '#ffffff', 'left', 900);
  c.font = '900 31px "Segoe UI", Roboto, sans-serif';
  var tw = c.measureText('Câu Cá Chill').width;
  c.fillStyle = CORAL; A.rr(c, 116 + tw, 18, 48, 32, 10); c.fill();
  txt('v2', 140 + tw, 35, 22, '#ffffff', 'center', 900);
  bar(108, 62, 238, 17, S.exp / L.expNeed(S.level), '#4fe0c2', 'rgba(255,255,255,.18)');
  txt(S.exp + '/' + L.expNeed(S.level) + ' EXP', 108, 92, 17, 'rgba(255,255,255,.75)', 'left', 700);
  /* xu */
  c.fillStyle = 'rgba(255,255,255,.14)'; A.rr(c, 392, 22, 212, 60, 30); c.fill();
  A.circ(c, 428, 52, 21, '#f2b52e'); A.circ(c, 428, 52, 16, '#ffd76e');
  txt('Xu', 428, 53, 17, '#8a5a08', 'center', 900);
  fitTxt(fmt(S.coins), 590, 53, 32, '#ffe79a', 'right', 132, 900);
  btn(618, 20, 84, 64, '?', function () { modal = { type:'help' }; ui.helpPage = 0; },
    { color:'rgba(255,255,255,.16)', size:34, flat:true });
}
var NAV = [['fish','🎣','Câu'],['basket','🧺','Giỏ'],['tank','🐠','Bể Cá'],['shop','🛒','Shop'],
           ['collection','📖','Sổ Cá'],['quests','🎯','Nhiệm Vụ'],['more','⚙️','Thêm']];
function drawNav() {
  c.fillStyle = A.grad(c, NAV_Y, H, '#10495e', '#062635'); c.fillRect(0, NAV_Y, W, H - NAV_Y);
  c.fillStyle = 'rgba(242,181,46,.82)'; c.fillRect(0, NAV_Y, W, 4);
  var w = W / NAV.length;
  NAV.forEach(function (n, i) {
    var x = i * w, on = screen === n[0];
    if (on) {
      var nvg = c.createLinearGradient(0, NAV_Y + 10, 0, H - 10);
      nvg.addColorStop(0, 'rgba(105,240,210,.38)'); nvg.addColorStop(1, 'rgba(20,145,130,.30)');
      c.fillStyle = nvg; A.rr(c, x + 6, NAV_Y + 10, w - 12, H - NAV_Y - 20, 22); c.fill();
      c.strokeStyle = 'rgba(160,255,235,.55)'; c.lineWidth = 2; A.rr(c, x + 7, NAV_Y + 11, w - 14, H - NAV_Y - 22, 21); c.stroke();
      c.fillStyle = '#4fe0c2'; A.rr(c, x + w / 2 - 22, NAV_Y + 4, 44, 6, 3); c.fill();
    }
    txt(n[1], x + w / 2, NAV_Y + 48 + (on ? Math.sin(T * 4) * 3 : 0), 40, '#fff', 'center', 400);
    fitTxt(n[2], x + w / 2, NAV_Y + 96, 20, on ? '#7ff0d8' : 'rgba(255,255,255,.72)', 'center', w - 6, 800);
    if (n[0] === 'basket' && S.basket.length) {
      A.circ(c, x + w - 20, NAV_Y + 26, 17, CORAL);
      txt('' + S.basket.length, x + w - 20, NAV_Y + 27, 19, '#fff', 'center', 900);
    }
    if (n[0] === 'quests') {
      var ready = L.questList(S).filter(function (q) { return q.done && !q.claimed; }).length +
        L.ACHIEVEMENTS.filter(function (a) {
          return S.claimedAch.indexOf(a.id) < 0 && L.achValue(S, a.key) >= a.target; }).length;
      if (ready) { A.circ(c, x + w - 20, NAV_Y + 26, 17, '#e83a3a');
        txt('' + ready, x + w - 20, NAV_Y + 27, 19, '#fff', 'center', 900); }
    }
    buttons.push({ x:x, y:NAV_Y, w:w, h:H - NAV_Y, label:n[2], o:{},
      cb:(function (id) { return function () {
        if (fishing.phase === 'fight' && id !== 'fish') { toast('Đang kéo cá, khoan đã! 🎣'); return; }
        screen = id; SND.play('tap');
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
function sceneView() {
  var e = env(), loc = L.LOCATIONS[S.loc];
  var v = { x:0, y:HUD_H, w:W, h:824, loc:loc, env:e, t:T, corner:S.corner,
    rodColor: L.rodOf(S).color, pose: fishing.phase === 'fight' ? 'fight'
      : fishing.phase === 'idle' ? 'idle' : 'cast',
    bend: fishing.phase === 'fight' ? L.clamp(fishing.fight.tension / 100, 0, 1)
      : fishing.phase === 'power' ? fishing.power * 0.55 : fishing.phase === 'bite' ? 0.6 : 0.12,
    ambient: ambient, catHappy: T < catHappyUntil, bobber: null };
  if (fishing.bobber) {
    var waterY = HUD_H + 824 * 0.52;
    var dip = fishing.phase === 'bite' ? 16 + Math.sin(T * 22) * 7
      : fishing.nibble > 0 ? Math.sin(T * 18) * 6 + 5 : Math.sin(T * 2.6 + fishing.bobber.x * 0.04) * 4;
    v.bobber = { x: fishing.bobber.x,
      y: fishing.phase === 'casting' ? fishing.bobber.y : waterY + 4 + dip,
      ripple: fishing.phase !== 'casting', bite: fishing.phase === 'bite' || fishing.phase === 'fight' };
  }
  return v;
}
function drawFishScreen() {
  ensureAmbient();
  var e = env(), loc = L.LOCATIONS[S.loc];
  var v = sceneView();
  A.drawScene(c, v);
  /* cá đang kéo: bóng cá giãy dưới phao + bọt nước */
  if (fishing.phase === 'fight' && fishing.fight) {
    var f = fishing.fight, sp = L.SPECIES_BY_ID[f.fish.sp];
    var fx = fishing.bobber.x - f.progress * 1.5 + Math.sin(T * 7) * (f.struggling ? 26 : 8);
    var fy = HUD_H + 824 * 0.52 + 74 + Math.sin(T * 5.2) * 22;
    A.drawFish(c, sp, f.fish.variant, fx, fy, 92 + sp.rarity * 16, f.struggling ? 1 : -1, T * 2.2,
      { rot: Math.sin(T * 9) * 0.22 });
    A.line(c, fishing.bobber.x, HUD_H + 824 * 0.52 + 8, fx + 30, fy - 8, 'rgba(255,255,255,.8)', 2.4);
    if (f.struggling && Math.random() < 0.35) burst(fishing.bobber.x, HUD_H + 824 * 0.52, 'drop', 5);
  }
  /* chạm mèo */
  if (v._catPos) buttons.push({ x:v._catPos.x - 62, y:v._catPos.y - 80, w:130, h:170, label:'Vuốt mèo', o:{},
    cb: function () {
      var gained = L.petCat(S, Date.now());
      catHappyUntil = T + 2.2; hearts(v._catPos.x, v._catPos.y - 60); SND.play('meow');
      toast(gained ? 'Mochi thích lắm! Thân thiết ' + S.cat.bond + '/100 🐱'
                   : 'Mochi kêu meo meo 🐱 (thân thiết ' + S.cat.bond + '/100)');
      save();
    } });
  /* thẻ địa điểm + thời tiết */
  c.fillStyle = 'rgba(8,42,58,.82)'; A.rr(c, 16, HUD_H + 14, 308, 76, 22); c.fill();
  txt('📍 ' + loc.name, 36, HUD_H + 40, 29, '#ffffff', 'left', 900);
  txt('Chạm để đổi nơi câu ›', 36, HUD_H + 70, 19, 'rgba(255,255,255,.78)', 'left', 700);
  buttons.push({ x:16, y:HUD_H + 14, w:308, h:76, label:'Đổi địa điểm', o:{},
    cb: function () { if (fishing.phase === 'idle') modal = { type:'locations' }; } });
  var clock = e.night ? '🌙 Đêm' : e.dusk ? '🌇 Chiều tà' : '☀️ Ban ngày';
  c.fillStyle = 'rgba(8,42,58,.82)'; A.rr(c, 452, HUD_H + 14, 252, 76, 22); c.fill();
  fitTxt(e.night && e.weather === 'nang' ? 'Trời quang 🌙' : L.WEATHER_NAME[e.weather], 578, HUD_H + 38, 25, '#ffffff', 'center', 236, 800);
  txt(clock + (e.night ? ' · cá đêm ra' : ''), 578, HUD_H + 69, 19, 'rgba(255,255,255,.8)', 'center', 700);
  if (e.event) {
    var info = L.EVENT_INFO[e.event], pulse = 1 + Math.sin(T * 5) * 0.02;
    c.save(); c.translate(W / 2, HUD_H + 128); c.scale(pulse, pulse);
    c.fillStyle = e.event === 'muaca' ? '#0e7fc9' : '#5a439c';
    A.rr(c, -258, -30, 516, 62, 31); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; A.rr(c, -258, -30, 516, 62, 31); c.stroke();
    fitTxt((e.event === 'muaca' ? '🌧️🐟 ' : '🌕✨ ') + info.name + ' ' + info.desc, 0, 2, 24, '#fff', 'center', 496, 900);
    c.restore();
  }
  if (fishing.phase === 'bite') {
    var bx = fishing.bobber.x, by = HUD_H + 824 * 0.52 - 86 + Math.sin(T * 16) * 8;
    A.circ(c, bx, by, 40, '#e83a3a'); A.circ(c, bx, by, 34, '#ff5a4a');
    txt('!', bx, by + 2, 54, '#ffffff', 'center', 900);
  }
  drawFishControls(e);
}
function chip(x, y, w, label, sub) {
  c.fillStyle = 'rgba(255,255,255,.94)'; A.rr(c, x, y, w, 66, 18); c.fill();
  fitTxt(label, x + w / 2, y + 22, 22, INK, 'center', w - 12, 800);
  fitTxt(sub, x + w / 2, y + 47, 18, MUTED, 'center', w - 12, 700);
}
function drawFishControls(e) {
  var y = HUD_H + 824;
  c.fillStyle = A.grad(c, y, NAV_Y, '#0d4356', '#0a3345'); c.fillRect(0, y, W, NAV_Y - y);
  var rod = L.rodOf(S), bait = L.baitOf(S);
  if (fishing.phase === 'fight' && fishing.fight) {
    var f = fishing.fight;
    txt('Lực căng dây', 28, y + 26, 22, 'rgba(255,255,255,.85)', 'left', 800);
    txt(f.struggling ? '⚠️ Cá đang giãy — NHẢ ra!' : 'Giữ kéo khi kim trong vùng xanh',
      W - 28, y + 26, 22, f.struggling ? '#ffb59d' : '#7ff0d8', 'right', 800);
    /* thanh lực căng */
    var bx = 28, bw = W - 56, by = y + 44;
    c.fillStyle = '#33566e'; A.rr(c, bx - 4, by - 4, bw + 8, 42, 16); c.fill();
    c.fillStyle = '#3d7fa8'; A.rr(c, bx, by, bw * f.safeLo / 100, 34, 12); c.fill();
    c.fillStyle = '#2ecc8f';
    c.fillRect(bx + bw * f.safeLo / 100, by, bw * (f.safeHi - f.safeLo) / 100, 34);
    c.fillStyle = '#f2b52e'; c.fillRect(bx + bw * f.safeHi / 100, by, bw * (92 - f.safeHi) / 100, 34);
    c.fillStyle = '#e83a3a'; A.rr(c, bx + bw * 0.92, by, bw * 0.08, 34, 12); c.fill();
    txt('LỎNG', bx + bw * f.safeLo / 200, by + 18, 16, '#fff', 'center', 900);
    txt('ĐỨT!', bx + bw * 0.96, by + 18, 16, '#fff', 'center', 900);
    var mx = bx + bw * L.clamp(f.tension, 0, 100) / 100;
    c.fillStyle = '#ffffff'; A.rr(c, mx - 7, by - 9, 14, 52, 7); c.fill();
    c.strokeStyle = '#173a4a'; c.lineWidth = 3; A.rr(c, mx - 7, by - 9, 14, 52, 7); c.stroke();
    txt('Cá về bờ', 28, y + 108, 22, 'rgba(255,255,255,.85)', 'left', 800);
    bar(150, y + 96, W - 178, 24, f.progress / 100, '#4fe0c2', 'rgba(255,255,255,.18)');
    txt('🐟', 150 + (W - 178) * f.progress / 100, y + 109, 28, '#fff', 'center', 400);
    var hold = btn(90, y + 134, W - 180, 82, pointer.held ? '🎣 ĐANG KÉO...' : 'GIỮ ĐỂ KÉO CÁ', null,
      { color: pointer.held ? '#e08a12' : CORAL, size: 34 });
    hold.o.holdZone = true;
    return;
  }
  chip(20, y + 14, 252, '🎣 ' + rod.name, 'Lực kéo x' + L.gear(S).power.toFixed(2) + ' · hiếm +' + Math.round(L.gear(S).rare * 100) + '%');
  chip(284, y + 14, 216, '🪱 ' + bait.name,
    bait.pack ? 'Còn ' + (S.baits[bait.id] || 0) + ' mồi' : 'Mồi miễn phí');
  buttons.push({ x:284, y:y + 14, w:216, h:66, label:'Đổi mồi', o:{}, cb: cycleBait });
  chip(512, y + 14, 188, '🧺 ' + S.basket.length + '/' + L.basketCap(S.upgrades.basket),
    S.nets[S.loc] ? '🕸️ Lưới: ' + S.nets[S.loc].fish.length + ' cá' : 'Chưa đặt lưới');
  buttons.push({ x:512, y:y + 14, w:188, h:66, label:'Lưới', o:{}, cb: netQuickAction });

  if (fishing.phase === 'power') {
    txt('Thả tay khi kim vào vùng vàng!', W / 2, y + 106, 24, '#ffe79a', 'center', 900);
    var px = 40, pw = W - 80, py = y + 126;
    var g = c.createLinearGradient(px, 0, px + pw, 0);
    g.addColorStop(0, '#3d7fa8'); g.addColorStop(0.6, '#2ecc8f');
    g.addColorStop(0.82, '#f2b52e'); g.addColorStop(1, '#e83a3a');
    c.fillStyle = 'rgba(255,255,255,.18)'; A.rr(c, px - 5, py - 5, pw + 10, 46, 18); c.fill();
    c.fillStyle = g; A.rr(c, px, py, pw, 36, 14); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 4;
    A.rr(c, px + pw * 0.72, py - 4, pw * 0.20, 44, 12); c.stroke();
    txt('★', px + pw * 0.82, py + 19, 28, '#ffffff', 'center', 900);
    var mx2 = px + pw * fishing.power;
    c.fillStyle = '#ffffff'; A.rr(c, mx2 - 8, py - 12, 16, 60, 8); c.fill();
    c.strokeStyle = '#173a4a'; c.lineWidth = 3; A.rr(c, mx2 - 8, py - 12, 16, 60, 8); c.stroke();
  }
  var labels = {
    idle: ['🎣  GIỮ RỒI THẢ ĐỂ QUĂNG CẦN', TEAL],
    power: ['THẢ TAY ĐỂ QUĂNG!', '#e08a12'],
    casting: ['Đang quăng...', '#33566e'],
    waiting: ['Chờ cá cắn... chạm để thu cần', '#33566e'],
    bite: ['❗ CÁ CẮN RỒI — GIẬT CẦN!', '#e83a3a']
  };
  var cur = labels[fishing.phase] || labels.idle;
  var bigY = fishing.phase === 'power' ? y + 184 : y + 102;
  var big = btn(60, bigY, W - 120, fishing.phase === 'power' ? 40 : 92, cur[0], fishButtonTap,
    { color: cur[1], size: fishing.phase === 'bite' ? 36 : 31 });
  big.o.fishButton = true;
  if (fishing.phase === 'idle')
    txt(S.cat.bond >= 10 ? '🐱 Mochi ngồi cạnh, may mắn +' + Math.round(S.cat.bond / 10) + '% · chạm vào mèo để vuốt'
                         : 'Mẹo: quăng trúng vùng vàng ★ thì cá cắn nhanh và hiếm hơn',
      W / 2, y + 216, 20, 'rgba(255,255,255,.72)', 'center', 700);
  else if (fishing.phase === 'waiting')
    txt('Phao nhấp là cá đang rỉa mồi, chờ dấu ❗ rồi giật ngay', W / 2, y + 216, 20,
      'rgba(255,255,255,.72)', 'center', 700);
}
function cycleBait() {
  var owned = L.BAITS.filter(function (b) { return !b.pack || (S.baits[b.id] || 0) > 0; });
  var i = owned.findIndex(function (b) { return b.id === S.bait; });
  S.bait = owned[(i + 1) % owned.length].id;
  toast('Đã đổi mồi: ' + L.baitOf(S).name + ' 🪱'); SND.play('tap'); save();
}
function netQuickAction() {
  var net = S.nets[S.loc];
  if (!net) {
    if (L.placeNet(S, S.loc, Date.now())) { toast('Đã đặt lưới ở ' + L.LOCATIONS[S.loc].name + ' 🕸️ Cá tự vào lưới theo thời gian'); SND.play('splash'); }
    else toast('Hết lưới (' + L.netsPlaced(S) + '/' + L.netsOwned(S) + ') — mua thêm ở Shop › Nâng cấp');
  } else if (net.fish.length) {
    var r = L.collectNet(S, S.loc);
    toast('Thu lưới: ' + r.n + ' cá vào giỏ' + (r.coins ? ', giỏ đầy nên bán bớt +' + fmt(r.coins) + ' xu' : '') + ' 🕸️');
    SND.play('coins');
  } else toast('Lưới đang chờ cá... khoảng 12 phút một con 🕸️');
  save();
}
function fishButtonTap() {
  if (fishing.phase === 'bite') hookFish();
  else if (fishing.phase === 'waiting') { resetFishing(); toast('Đã thu cần'); }
}
function resetFishing() {
  fishing = { phase:'idle', power:0, powerDir:1, quality:0, bobber:null, timer:0,
              biteAt:0, fight:null, castFrom:null, castTo:null, nibble:0, result:null };
}
function startPower() {
  if (L.basketFull(S)) { toast('🧺 Giỏ đầy rồi! Bán cá hoặc nâng giỏ đã nhé'); return; }
  fishing.phase = 'power'; fishing.power = 0; fishing.powerDir = 1;
}
function releaseCast() {
  var p = fishing.power;
  fishing.quality = p >= 0.72 && p <= 0.92 ? 1 : p >= 0.5 ? 0.45 : 0;
  fishing.phase = 'casting'; fishing.timer = 0;
  fishing.castFrom = { x: 430, y: HUD_H + 210 };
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
  fishing.phase = 'fight';
  burst(fishing.bobber.x, HUD_H + 824 * 0.52, 'drop', 22);
  SND.play('splash');
}
function finishCatch(res) {
  var ups = 0;
  if (res.type === 'fish') {
    var isNew = L.recordCatch(S, res.fish);
    L.addToBasket(S, res.fish);
    ups = L.addExp(S, res.fish.exp);
    modal = { type:'catch', fish: res.fish, isNew: isNew, at: T };
    SND.play(L.SPECIES_BY_ID[res.fish.sp].rarity >= 2 || res.fish.variant ? 'rare' : 'catch');
  } else if (res.type === 'treasure') {
    S.stats.treasure++; L.addCoins(S, res.coins); ups = L.addExp(S, res.exp);
    modal = { type:'treasure', coins: res.coins, at: T }; SND.play('coins');
  } else {
    S.stats.trash++; L.addCoins(S, res.coins); ups = L.addExp(S, res.exp);
    modal = { type:'trash', name: res.name, coins: res.coins, at: T }; SND.play('splash');
  }
  resetFishing();
  if (ups) levelUpToast();
  save(true);
}
function levelUpToast() {
  SND.play('level');
  var unlocked = L.LOCATIONS.filter(function (l) { return l.level === S.level; })[0];
  toast('🎉 Lên cấp ' + S.level + '!' + (unlocked ? ' Mở khóa ' + unlocked.name + ' 📍' : ' ' + L.titleOf(S)), '#0a6e61');
  burst(W / 2, 300, 'spark', 30);
}
var reelTimer = 0;
function updateFishing(dt) {
  var f = fishing;
  if (f.phase === 'power') {
    f.power += f.powerDir * dt * 1.15;
    if (f.power >= 1) { f.power = 1; f.powerDir = -1; }
    if (f.power <= 0) { f.power = 0; f.powerDir = 1; }
  } else if (f.phase === 'casting') {
    f.timer += dt / 0.72;
    var u = Math.min(1, f.timer);
    f.bobber.x = f.castFrom.x + (f.castTo.x - f.castFrom.x) * u;
    f.bobber.y = f.castFrom.y + (f.castTo.y - f.castFrom.y) * u - Math.sin(u * Math.PI) * 190;
    if (u >= 1) {
      f.phase = 'waiting'; f.timer = 0;
      f.biteAt = L.biteDelay(S, env(), Math.random, f.quality);
      burst(f.bobber.x, f.castTo.y, 'drop', 14); SND.play('splash');
      if (f.quality === 1) toast('★ Quăng trúng vùng vàng!');
    }
  } else if (f.phase === 'waiting') {
    f.timer += dt;
    f.nibble = (f.timer > f.biteAt - 1.1 && f.timer < f.biteAt) || Math.sin(f.timer * 2.1) > 0.93 ? 1 : 0;
    if (f.timer >= f.biteAt) { f.phase = 'bite'; f.timer = 0; SND.play('bite');
      burst(f.bobber.x, HUD_H + 824 * 0.52, 'drop', 18); if (navigator.vibrate) navigator.vibrate(60); }
  } else if (f.phase === 'bite') {
    f.timer += dt;
    if (f.timer > 1.6) { resetFishing(); S.stats.escaped++; toast('Cá cắn rồi chạy mất... giật nhanh hơn nhé 🐟💨'); SND.play('escape'); save(); }
  } else if (f.phase === 'fight' && f.fight) {
    L.stepFight(f.fight, dt, pointer.held);
    reelTimer -= dt;
    if (pointer.held && reelTimer <= 0) { SND.play('reel'); reelTimer = 0.16; }
    if (f.fight.done === 'caught') finishCatch(f.result);
    else if (f.fight.done === 'snapped') {
      S.stats.snapped++; resetFishing(); SND.play('snap');
      toast('💥 Đứt dây! Cá to quá — nhả tay khi cá giãy, hoặc nâng dây/cần'); save();
    } else if (f.fight.done === 'escaped') {
      S.stats.escaped++; resetFishing(); SND.play('escape');
      toast('Dây lỏng quá lâu, cá thoát mất rồi 🐟💨'); save();
    }
  }
}

/* ---------------- Giỏ cá ---------------- */
function fishCard(f, x, y, w, h, extra) {
  var sp = L.SPECIES_BY_ID[f.sp];
  panel(x, y, w, h, 24);
  c.save(); A.rr(c, x + 12, y + 12, 196, h - 24, 18); c.clip();
  c.fillStyle = A.grad(c, y, y + h, '#4fc3d9', '#146a8c'); c.fillRect(x + 12, y + 12, 196, h - 24);
  c.globalAlpha = 0.2; c.fillStyle = '#fff';
  for (var i = 0; i < 6; i++) { c.beginPath(); c.arc(x + 30 + A.hash(i * 7 + sp.index) * 160, y + 24 + A.hash(i * 3) * (h - 50), 4 + A.hash(i) * 6, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  A.plant(c, x + 38, y + h - 12, 62, T, 'rgba(20,110,85,.8)', sp.index);
  A.drawFish(c, sp, f.variant, x + 112, y + h / 2 + Math.sin(T * 2 + sp.index) * 5,
    Math.min(168, 84 + f.size * 0.7), 1, T, { phase: sp.index });
  c.restore();
  fitTxt((f.name ? f.name + ' · ' : '') + sp.name, x + 228, y + 34, 29, INK, 'left', w - 248, 900);
  rarityPill(sp, f.variant, x + 228, y + 72);
  txt('📏 ' + f.size + ' cm   ⚖️ ' + f.kg + ' kg' + (extra || ''), x + 228, y + 102, 22, MUTED, 'left', 700);
  return sp;
}
function drawBasket() {
  screenBg();
  heading('🧺 Giỏ Cá', 'Bán lấy xu, thả vào bể nuôi, hoặc thả về nước (+3 EXP)');
  var cap = L.basketCap(S.upgrades.basket);
  panel(20, HUD_H + 104, W - 40, 84, 22);
  txt(S.basket.length + '/' + cap + ' con', 46, HUD_H + 136, 28, INK, 'left', 900);
  bar(46, HUD_H + 158, 250, 16, S.basket.length / cap, S.basket.length >= cap ? '#e83a3a' : TEAL);
  var total = S.basket.reduce(function (a, f) { return a + L.sellPrice(S, f); }, 0);
  btn(330, HUD_H + 118, 370, 62, '💰 Bán hết · ' + fmt(total) + ' xu', function () {
    var r = L.sellAll(S); SND.play('coins');
    toast('Đã bán ' + r.n + ' cá, nhận ' + fmt(r.coins) + ' xu 💰'); save(true);
  }, { color: '#e09a12', disabled: !S.basket.length, size: 27 });
  if (!S.basket.length) {
    panel(60, 430, W - 120, 300, 30);
    txt('🧺', W / 2, 520, 90, INK, 'center', 400);
    txt('Giỏ đang trống', W / 2, 606, 34, INK, 'center', 900);
    txt('Ra bờ nước câu vài con nào!', W / 2, 650, 24, MUTED, 'center', 700);
    btn(200, 680, 320, 0 + 0, '', null, { invisible: true });
    return;
  }
  var pg = pageSlice(S.basket, ui.basketPage, 4); ui.basketPage = pg.page;
  pg.items.forEach(function (f, i) {
    var idx = pg.start + i, y = HUD_H + 204 + i * 192;
    fishCard(f, 20, y, W - 40, 178);
    txt('💰 ' + fmt(L.sellPrice(S, f)) + ' xu', 248, y + 140, 24, '#a8720a', 'left', 900);
    btn(400, y + 114, 92, 58, 'Bán', function () {
      var p = L.sellBasketAt(S, idx); SND.play('coins'); toast('+' + fmt(p) + ' xu 💰'); save();
    }, { color: '#e09a12', size: 24 });
    btn(502, y + 114, 92, 58, 'Vào bể', function () {
      if (L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể 🐠'); }
      else toast('Bể đầy rồi (' + L.tankCap(S.tank.level) + ' con) — nâng cấp bể nhé');
      save();
    }, { size: 23 });
    btn(604, y + 114, 92, 58, 'Thả', function () {
      L.releaseAt(S, idx); SND.play('splash'); toast('Thả cá về nước, +3 EXP 💙'); save();
    }, { color: '#ffffff', textColor: MUTED, size: 24, stroke: 'rgba(20,80,100,.18)' });
  });
  pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.basketPage = p; });
}

/* ---------------- Bể cá ---------------- */
function statBar(x, y, w, icon, label, v, col) {
  txt(icon, x + 16, y + 14, 28, INK, 'center', 400);
  txt(label, x + 42, y + 4, 20, MUTED, 'left', 800);
  txt(Math.round(v) + '', x + w, y + 4, 20, INK, 'right', 900);
  bar(x + 42, y + 18, w - 42, 15, v / 100, v < 30 ? '#e83a3a' : col);
}
function drawTankScreen() {
  screenBg();
  heading('🐠 Bể Cá Của Bạn', 'Cá lớn dần, bể sinh xu theo thời gian — kể cả khi bạn vắng mặt');
  tabs([['be','🐠 Bể cá'],['ca','🐟 Cá nuôi (' + S.tank.fish.length + ')'],['trangtri','🪸 Trang trí']],
    ui.tankTab, HUD_H + 104, function (t) { ui.tankTab = t; SND.play('tap'); });
  if (ui.tankTab === 'ca') return drawTankFish();
  if (ui.tankTab === 'trangtri') return drawTankDecor();
  var bg = L.TANK_BGS.filter(function (b) { return b.id === S.tank.bg; })[0];
  A.drawTank(c, { x:22, y:HUD_H + 188, w:W - 44, h:452, bg:bg, decor:S.tank.decor, t:T,
    clean:S.tank.clean, foodFx:foodFx,
    fish:S.tank.fish.map(function (f) {
      return { sp:L.SPECIES_BY_ID[f.sp], variant:f.variant, sizeCm:f.size, name:f.name, growth:f.growth };
    }) });
  if (!S.tank.fish.length) {
    c.fillStyle = 'rgba(8,42,58,.72)'; A.rr(c, 110, HUD_H + 372, 500, 86, 24); c.fill();
    txt('Bể chưa có cá', W / 2, HUD_H + 402, 30, '#fff', 'center', 900);
    txt('Câu cá rồi bấm "Vào bể" trong Giỏ nhé', W / 2, HUD_H + 436, 22, 'rgba(255,255,255,.85)', 'center', 700);
  }
  var y = HUD_H + 664;
  panel(20, y, W - 40, 108, 22);
  statBar(40, y + 16, 196, '🍽️', 'No bụng', S.tank.food, '#f2a541');
  statBar(262, y + 16, 196, '🫧', 'Sạch', S.tank.clean, '#3fa9f5');
  statBar(484, y + 16, 196, '💗', 'Vui vẻ', L.tankHappy(S), '#ff7fa5');
  txt('🐟 ' + S.tank.fish.length + '/' + L.tankCap(S.tank.level) + ' con · bể cấp ' + (S.tank.level + 1) +
      ' · thu nhập ~' + fmt(L.tankIncomePerHour(S)) + ' xu/giờ',
    W / 2, y + 82, 22, MUTED, 'center', 800);
  var by = y + 122, bw = (W - 40 - 14) / 2;
  btn(20, by, bw, 78, '🍽️ Cho ăn', function () {
    if (!S.tank.fish.length) { toast('Bể chưa có cá để cho ăn'); return; }
    if (L.feedTank(S)) { foodFx = 1; SND.play('feed'); toast('Cá ăn ngon lành 🐟💗'); }
    else toast(S.coins < 20 ? 'Không đủ 20 xu' : 'Cá đang no rồi');
    save();
  }, { sub: '20 xu · cá lớn nhanh hơn', size: 28 });
  btn(34 + bw, by, bw, 78, '🫧 Vệ sinh bể', function () {
    if (L.cleanTank(S)) { SND.play('splash'); burst(W / 2, HUD_H + 400, 'drop', 24); toast('Bể trong veo rồi ✨'); }
    else toast('Bể đang sạch mà');
    save();
  }, { color: '#1d86c9', sub: 'Miễn phí · cá vui hơn', size: 28 });
  var pending = Math.floor(S.tank.pending);
  btn(20, by + 92, bw, 78, '💰 Thu ' + fmt(pending) + ' xu', function () {
    var n = L.collectTank(S);
    if (n) { SND.play('coins'); burst(180, by + 120, 'spark', 18); toast('Bể cá tặng bạn ' + fmt(n) + ' xu 💰'); }
    else toast('Chưa có xu — nuôi thêm cá và chờ một lúc nhé');
    save();
  }, { color: '#e09a12', sub: 'Xu bể sinh ra theo thời gian', size: 28, disabled: pending <= 0 });
  var cd = S.tank.breedReady - Date.now();
  btn(34 + bw, by + 92, bw, 78, '🥚 Nhân giống', function () {
    var r = L.breed(S, Date.now(), Math.random);
    if (r.ok) { SND.play('rare'); hearts(W / 2, HUD_H + 380);
      toast('🎉 Chào đời bé ' + L.SPECIES_BY_ID[r.fish.sp].name + '!'); }
    else toast(r.why);
    save();
  }, { color: '#b06df0', size: 28,
       sub: cd > 0 ? 'Nghỉ thêm ' + Math.ceil(cd / 60000) + ' phút' : '2 cá cùng loài + bể vui sạch' });
  if (S.tank.level < L.TANK_PRICES.length)
    btn(20, by + 184, W - 40, 62,
      '⬆️ Nâng cấp bể: ' + L.tankCap(S.tank.level) + ' → ' + L.tankCap(S.tank.level + 1) +
      ' con · ' + fmt(L.TANK_PRICES[S.tank.level]) + ' xu', function () {
        if (L.upgradeTank(S)) { SND.play('level'); toast('Bể rộng hơn rồi 🐠'); }
        else toast('Chưa đủ xu');
        save();
      }, { color: '#ffffff', textColor: TEAL_D, size: 25, stroke: 'rgba(20,80,100,.18)' });
}
function drawTankFish() {
  if (!S.tank.fish.length) {
    panel(60, 460, W - 120, 240, 30);
    txt('🐠', W / 2, 540, 80, INK, 'center', 400);
    txt('Chưa nuôi con nào', W / 2, 622, 32, INK, 'center', 900);
    txt('Cá trong bể lớn dần và tăng giá trị mỗi ngày', W / 2, 662, 22, MUTED, 'center', 700);
    return;
  }
  var pg = pageSlice(S.tank.fish, ui.tankFishPage, 4); ui.tankFishPage = pg.page;
  pg.items.forEach(function (f, i) {
    var idx = pg.start + i, y = HUD_H + 192 + i * 196;
    fishCard(f, 20, y, W - 40, 182, '   🌱 +' + Math.round((f.growth || 0) * 100) + '%');
    txt('💰 ' + fmt(L.sellPrice(S, f)) + ' xu', 248, y + 144, 24, '#a8720a', 'left', 900);
    btn(408, y + 114, 140, 58, '✏️ Đặt tên', function () {
      var n = L.renameFish(S, idx, Math.random); SND.play('tap');
      toast('Từ nay bé tên là "' + n + '" 🐟'); save();
    }, { size: 23 });
    btn(560, y + 114, 136, 58, 'Bán cá', function () {
      var p = L.sellTankAt(S, idx); SND.play('coins'); toast('+' + fmt(p) + ' xu 💰'); save();
    }, { color: '#e09a12', size: 23 });
  });
  pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.tankFishPage = p; });
}
function drawTankDecor() {
  var pages = 2; ui.decorPage = L.clamp(ui.decorPage, 0, 1);
  if (ui.decorPage === 0) {
    txt('Trang trí trong bể — càng nhiều cá càng vui 💗', W / 2, HUD_H + 206, 23, MUTED, 'center', 800);
    var icons = { rong:'🌿', da:'🪨', sanh:'🪸', ruong:'🧰', sui:'🫧', lau:'🏰', sen:'🪷', den:'⭐' };
    L.TANK_DECOR.forEach(function (d, i) {
      var x = 20 + (i % 2) * 352, y = HUD_H + 236 + Math.floor(i / 2) * 186;
      var owned = S.tank.decor.indexOf(d.id) >= 0;
      panel(x, y, 338, 172, 24, owned ? '#e2f6ef' : '#ffffff');
      txt(icons[d.id], x + 169, y + 48, 58, INK, 'center', 400);
      fitTxt(d.name, x + 169, y + 96, 26, INK, 'center', 310, 900);
      btn(x + 54, y + 112, 230, 54, owned ? '✓ Đã đặt trong bể' : '💰 ' + fmt(d.price) + ' xu', function () {
        if (owned) return;
        if (L.buyDecor(S, d.id)) { SND.play('coins'); toast('Đã đặt ' + d.name + ' vào bể 🪸'); }
        else toast('Chưa đủ xu');
        save();
      }, { color: owned ? '#bfe6da' : '#e09a12', textColor: owned ? TEAL_D : '#fff', size: 22 });
    });
  } else {
    txt('Nền bể cá', W / 2, HUD_H + 206, 23, MUTED, 'center', 800);
    L.TANK_BGS.forEach(function (b, i) {
      var y = HUD_H + 236 + i * 148, owned = S.tank.bgs.indexOf(b.id) >= 0, on = S.tank.bg === b.id;
      panel(20, y, W - 40, 134, 24, on ? '#e2f6ef' : '#ffffff');
      c.save(); A.rr(c, 36, y + 16, 230, 102, 18); c.clip();
      c.fillStyle = A.grad(c, y, y + 134, b.top, b.bot); c.fillRect(36, y + 16, 230, 102);
      c.fillStyle = b.sand;
      c.beginPath(); c.moveTo(36, y + 118); c.quadraticCurveTo(150, y + 88, 266, y + 104);
      c.lineTo(266, y + 118); c.closePath(); c.fill();
      A.plant(c, 76, y + 116, 66, T, 'rgba(20,110,85,.85)', i * 3);
      c.restore();
      txt(b.name, 292, y + 46, 30, INK, 'left', 900);
      txt(owned ? (on ? 'Đang dùng' : 'Đã sở hữu') : 'Đổi màu nước cả bể', 292, y + 84, 22, MUTED, 'left', 700);
      btn(520, y + 36, 164, 62, on ? '✓ Đang dùng' : owned ? 'Dùng nền' : '💰 ' + fmt(b.price), function () {
        if (L.buyOrSetBg(S, b.id)) { SND.play('coins'); toast('Nền bể: ' + b.name + ' 🎨'); }
        else toast('Chưa đủ xu');
        save();
      }, { color: on ? '#bfe6da' : owned ? TEAL : '#e09a12', textColor: on ? TEAL_D : '#fff', size: 23 });
    });
  }
  pager(ui.decorPage, pages, NAV_Y - 76, function (p) { ui.decorPage = p; });
}

/* ---------------- Cửa hàng ---------------- */
function shopCard(y, h, title, desc, stats, buttonLabel, cb, o) {
  o = o || {};
  panel(20, y, W - 40, h, 24, o.highlight ? '#e2f6ef' : '#ffffff');
  if (o.icon) {
    c.fillStyle = o.iconBg || '#e6f4f6'; A.rr(c, 38, y + 18, 104, h - 36, 20); c.fill();
    txt(o.icon, 90, y + h / 2 + 2, 58, INK, 'center', 400);
  }
  var tx = o.icon ? 164 : 44;
  fitTxt(title, tx, y + 36, 29, INK, 'left', 500 - tx + 160, 900);
  wrap(desc, tx, y + 72, 340, 21, MUTED, 'left', 27, 600);
  if (stats) fitTxt(stats, tx, y + h - 26, 21, TEAL_D, 'left', 360, 800);
  btn(524, y + h / 2 - 40, 172, 80, buttonLabel, cb,
    { color: o.btnColor || '#e09a12', textColor: o.btnText, size: 24, disabled: o.disabled, sub: o.sub });
}
function drawShop() {
  screenBg();
  heading('🛒 Cửa Hàng Bờ Hồ', 'Chỉ dùng xu trong game — không nạp tiền, không quảng cáo');
  tabs([['can','🎣 Cần'],['moi','🪱 Mồi'],['nang','⬆️ Nâng cấp'],['goc','🏕️ Góc chill']],
    ui.shopTab, HUD_H + 104, function (t) { ui.shopTab = t; ui.shopPage = 0; SND.play('tap'); });
  var y0 = HUD_H + 192;
  if (ui.shopTab === 'can') {
    var pg = pageSlice(L.RODS, ui.shopPage, 4); ui.shopPage = pg.page;
    pg.items.forEach(function (r, i) {
      var owned = S.rods.indexOf(r.id) >= 0, on = S.rod === r.id;
      shopCard(y0 + i * 196, 182, r.name, r.desc,
        'Lực x' + r.power.toFixed(2) + ' · vùng xanh +' + r.safe + ' · hiếm +' + Math.round(r.rare * 100) + '%',
        on ? '✓ Đang dùng' : owned ? 'Dùng cần' : '💰 ' + fmt(r.price), function () {
          if (owned) { S.rod = r.id; SND.play('tap'); toast('Đã cầm ' + r.name + ' 🎣'); }
          else if (L.buyRod(S, r.id)) { SND.play('level'); toast('🎣 Sắm ' + r.name + ' rồi!'); }
          else toast('Chưa đủ xu — câu và bán cá thêm nhé');
          save();
        }, { icon:' ', iconBg:'#eef6e9', highlight:on,
             btnColor: on ? '#bfe6da' : owned ? TEAL : '#e09a12', btnText: on ? TEAL_D : '#fff',
             sub: owned ? null : 'xu' });
      (function (yy) {
        A.line(c, 54, yy + 152, 74, yy + 122, '#5a4030', 10);
        c.strokeStyle = r.color; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(68, yy + 130);
        c.quadraticCurveTo(104, yy + 66, 132, yy + 34); c.stroke();
        c.strokeStyle = 'rgba(90,120,140,.8)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(132, yy + 34);
        c.quadraticCurveTo(126, yy + 84, 118, yy + 112); c.stroke();
        A.circ(c, 72, yy + 138, 12, '#33404d'); A.circ(c, 72, yy + 138, 6.5, '#c4d4de');
        A.circ(c, 118, yy + 118, 8, '#e83a3a');
        c.beginPath(); c.arc(118, yy + 118, 8, 0, Math.PI); c.fillStyle = '#fff'; c.fill();
      })(y0 + i * 196);
    });
    pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
  } else if (ui.shopTab === 'moi') {
    var pg2 = pageSlice(L.BAITS, ui.shopPage, 4); ui.shopPage = pg2.page;
    pg2.items.forEach(function (b, i) {
      var n = b.pack ? (S.baits[b.id] || 0) : 0, on = S.bait === b.id;
      shopCard(y0 + i * 196, 182, b.name + (on ? '  ✓' : ''), b.desc,
        (b.pack ? 'Còn ' + n + ' · gói ' + b.pack + ' mồi' : 'Dùng mãi không hết') +
        (b.rare ? ' · hiếm +' + Math.round(b.rare * 100) + '%' : '') +
        (b.bite ? ' · cắn nhanh' : ''),
        b.pack ? '💰 ' + fmt(b.price) : on ? '✓ Đang dùng' : 'Dùng mồi', function () {
          if (!b.pack) { S.bait = b.id; SND.play('tap'); }
          else if (L.buyBait(S, b.id)) { SND.play('coins'); toast('Mua ' + b.pack + ' ' + b.name + ' 🪱'); }
          else toast('Chưa đủ xu');
          save();
        }, { icon:'🪱', highlight:on, btnColor: b.pack ? '#e09a12' : on ? '#bfe6da' : TEAL,
             btnText: !b.pack && on ? TEAL_D : '#fff', sub: b.pack ? 'xu / gói' : null });
      if (b.pack && n > 0 && !on)
        btn(524, y0 + i * 196 + 124, 172, 52, 'Dùng mồi này', function () {
          S.bait = b.id; SND.play('tap'); save();
        }, { color: TEAL, size: 21 });
    });
    pager(pg2.page, pg2.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
  } else if (ui.shopTab === 'nang') {
    Object.keys(L.UPGRADES).forEach(function (key, i) {
      var u = L.UPGRADES[key], lv = S.upgrades[key], maxed = lv >= u.max;
      shopCard(y0 + i * 160, 148, u.name + '  · cấp ' + lv + '/' + u.max,
        maxed ? 'Đã tối đa rồi, xịn nhất bờ hồ!' : u.desc(lv),
        '●'.repeat(lv) + '○'.repeat(u.max - lv),
        maxed ? 'TỐI ĐA' : '💰 ' + fmt(u.prices[lv]), function () {
          if (L.buyUpgrade(S, key)) { SND.play('level'); toast('⬆️ ' + u.name + ' lên cấp ' + S.upgrades[key]); }
          else toast(maxed ? 'Đã tối đa' : 'Chưa đủ xu');
          save();
        }, { icon:u.icon, disabled:maxed, sub: maxed ? null : 'xu' });
    });
  } else {
    txt('Trang trí góc câu của bạn — hiện ngay trong cảnh câu 🏕️', W / 2, y0 + 4, 22, MUTED, 'center', 800);
    var icons = { ghe:'🪑', o:'⛱️', den:'🏮', cay:'🌸', tham:'🧺', leu:'⛺' };
    var pg3 = pageSlice(L.CORNER, ui.shopPage, 4); ui.shopPage = pg3.page;
    pg3.items.forEach(function (d, i) {
      var owned = S.corner.indexOf(d.id) >= 0, locked = S.level < d.level;
      shopCard(y0 + 30 + i * 188, 174, d.name,
        owned ? 'Đã bày ở góc câu của bạn.' : locked ? 'Mở ở cấp ' + d.level + ' — câu thêm chút nữa nhé.'
              : 'Bày ra góc câu, Mochi sẽ thích lắm.',
        'Yêu cầu cấp ' + d.level,
        owned ? '✓ Đã có' : locked ? '🔒 Cấp ' + d.level : '💰 ' + fmt(d.price), function () {
          if (L.buyCorner(S, d.id)) { SND.play('level'); toast('🏕️ Đã bày ' + d.name + ' ở góc câu!'); }
          else toast(locked ? 'Cần cấp ' + d.level : owned ? 'Đã có rồi' : 'Chưa đủ xu');
          save();
        }, { icon:icons[d.id], highlight:owned, disabled:locked,
             btnColor: owned ? '#bfe6da' : '#e09a12', btnText: owned ? TEAL_D : '#fff',
             sub: owned || locked ? null : 'xu' });
    });
    pager(pg3.page, pg3.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
  }
}

/* ---------------- Sổ sưu tầm ---------------- */
function drawCollection() {
  screenBg();
  var seen = L.achValue(S, 'species');
  heading('📖 Sổ Sưu Tầm', 'Đã gặp ' + seen + '/72 loài · ' + Math.round(seen / 72 * 100) + '% trọn bộ');
  bar(26, HUD_H + 108, W - 52, 18, seen / 72, '#f2b52e');
  var loc = L.LOCATIONS[ui.colLoc];
  btn(20, HUD_H + 140, 78, 66, '‹', function () { ui.colLoc = (ui.colLoc + 5) % 6; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38 });
  panel(108, HUD_H + 140, 504, 66, 20);
  var locSeen = L.SPECIES.filter(function (s) {
    return s.loc === ui.colLoc && S.collection[s.id] && S.collection[s.id].n; }).length;
  fitTxt('📍 ' + loc.name + '  ·  ' + locSeen + '/12' + (L.locUnlocked(S, ui.colLoc) ? '' : '  🔒 cấp ' + loc.level),
    W / 2, HUD_H + 174, 28, INK, 'center', 480, 900);
  btn(622, HUD_H + 140, 78, 66, '›', function () { ui.colLoc = (ui.colLoc + 1) % 6; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38 });
  L.SPECIES.filter(function (s) { return s.loc === ui.colLoc; }).forEach(function (sp, i) {
    var x = 20 + (i % 3) * 232, y = HUD_H + 222 + Math.floor(i / 3) * 196;
    var rec = S.collection[sp.id], got = rec && rec.n > 0;
    panel(x, y, 218, 184, 22, got ? '#ffffff' : 'rgba(226,238,242,.92)');
    c.strokeStyle = L.RARITIES[sp.rarity].color; c.lineWidth = sp.rarity >= 2 ? 5 : 2.5;
    A.rr(c, x + 3, y + 3, 212, 178, 20); c.stroke();
    c.save(); A.rr(c, x + 12, y + 12, 194, 96, 16); c.clip();
    c.fillStyle = A.grad(c, y, y + 110, got ? '#4fc3d9' : '#7d9aa8', got ? '#146a8c' : '#4a6575');
    c.fillRect(x + 12, y + 12, 194, 96);
    A.drawFish(c, sp, '', x + 109, y + 60 + Math.sin(T * 2 + i * 1.7) * 4, 126, 1, T,
      got ? { phase:i } : { silhouette:'rgba(18,40,55,.72)', phase:i });
    c.restore();
    if (got) {
      fitTxt(sp.name, x + 109, y + 128, 22, INK, 'center', 204, 900);
      fitTxt(L.RARITIES[sp.rarity].name + ' · x' + rec.n + ' · to nhất ' + rec.best + 'cm',
        x + 109, y + 160, 18, MUTED, 'center', 202, 700);
    } else {
      txt('? ? ?', x + 109, y + 128, 26, MUTED, 'center', 900);
      fitTxt(L.RARITIES[sp.rarity].name + (sp.night ? ' · 🌙 hay ra đêm' : ''), x + 109, y + 160, 18, MUTED, 'center', 202, 700);
    }
    buttons.push({ x:x, y:y, w:218, h:184, label:sp.name, o:{},
      cb:(function (s2) { return function () { modal = { type:'species', sp:s2 }; }; })(sp) });
  });
}

/* ---------------- Nhiệm vụ / thành tựu / thống kê ---------------- */
function drawQuests() {
  screenBg();
  heading('🎯 Nhiệm Vụ', 'Danh hiệu: ' + L.titleOf(S) + ' · cấp ' + S.level);
  tabs([['ngay','📅 Hôm nay'],['thanhtuu','🏆 Thành tựu'],['thongke','📊 Thống kê']],
    ui.questTab, HUD_H + 104, function (t) { ui.questTab = t; SND.play('tap'); });
  var y0 = HUD_H + 192;
  if (ui.questTab === 'ngay') {
    txt('Nhiệm vụ làm mới mỗi ngày thật · xong là nhận thưởng ngay', W / 2, y0 + 2, 21, MUTED, 'center', 800);
    L.questList(S).forEach(function (it, i) {
      var y = y0 + 30 + i * 158;
      panel(20, y, W - 40, 144, 24, it.claimed ? 'rgba(226,238,242,.9)' : '#ffffff');
      txt(it.claimed ? '✅' : it.done ? '🎁' : '🎯', 74, y + 72, 52, INK, 'center', 400);
      fitTxt(it.q.text, 132, y + 38, 28, INK, 'left', 380, 900);
      bar(132, y + 66, 340, 18, it.progress / it.q.target, it.done ? '#2ecc8f' : '#3fa9f5');
      txt(it.progress + '/' + it.q.target + '   ·   thưởng ' + it.q.coins + ' xu + ' + it.q.exp + ' EXP',
        132, y + 108, 21, MUTED, 'left', 800);
      btn(524, y + 32, 172, 80, it.claimed ? 'Đã nhận' : it.done ? '🎁 Nhận' : 'Chưa xong', function () {
        if (L.claimQuest(S, it.q.id)) { SND.play('coins'); burst(600, y + 70, 'spark', 16);
          toast('+' + it.q.coins + ' xu, +' + it.q.exp + ' EXP 🎁'); }
        save();
      }, { color: it.done && !it.claimed ? '#2ecc8f' : '#ffffff',
           textColor: it.done && !it.claimed ? '#fff' : MUTED, size: 25,
           disabled: !it.done || it.claimed });
    });
  } else if (ui.questTab === 'thanhtuu') {
    var pg = pageSlice(L.ACHIEVEMENTS, ui.achPage, 5); ui.achPage = pg.page;
    txt('Đã nhận ' + S.claimedAch.length + '/' + L.ACHIEVEMENTS.length + ' thành tựu',
      W / 2, y0 + 2, 21, MUTED, 'center', 800);
    pg.items.forEach(function (a, i) {
      var y = y0 + 30 + i * 152, v = L.achValue(S, a.key);
      var done = v >= a.target, claimed = S.claimedAch.indexOf(a.id) >= 0;
      panel(20, y, W - 40, 140, 24, claimed ? '#fff6df' : '#ffffff');
      txt(claimed ? '🏆' : done ? '🎁' : '🔒', 74, y + 70, 48, INK, 'center', 400);
      fitTxt(a.name, 132, y + 34, 27, INK, 'left', 380, 900);
      fitTxt(a.text + '  ·  thưởng ' + fmt(a.coins) + ' xu', 132, y + 68, 21, MUTED, 'left', 380, 700);
      bar(132, y + 92, 276, 16, v / a.target, done ? '#f2b52e' : '#3fa9f5');
      txt(fmt(Math.min(v, a.target)) + '/' + fmt(a.target), 420, y + 101, 20, MUTED, 'left', 800);
      btn(536, y + 30, 160, 80, claimed ? '✓ Đã nhận' : done ? '🎁 Nhận' : 'Đang làm', function () {
        if (L.claimAch(S, a.id)) { SND.play('level'); toast('🏆 ' + a.name + ' · +' + fmt(a.coins) + ' xu'); }
        save();
      }, { color: done && !claimed ? '#f2b52e' : '#ffffff',
           textColor: done && !claimed ? '#6b4a05' : MUTED, size: 23, disabled: !done || claimed });
    });
    pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.achPage = p; });
  } else {
    var st = S.stats, mins = Math.floor(S.playSeconds / 60);
    var rows = [
      ['🎣 Tổng cá đã câu', fmt(st.caught)], ['🕸️ Cá từ lưới', fmt(st.netFish)],
      ['📖 Loài đã gặp', L.achValue(S, 'species') + '/72'],
      ['👑 Cá hiếm nhất', st.bestName ? st.bestName + ' (' + L.RARITIES[st.bestRarity].name + ')' : 'Chưa có'],
      ['📏 Con to nhất', st.biggest ? st.biggestName + ' · ' + st.biggest + ' cm' : 'Chưa có'],
      ['✨ Cá Vàng / Cầu Vồng', st.golden + ' / ' + st.rainbow],
      ['💰 Tổng xu đã kiếm', fmt(st.coinsEarned)], ['🧺 Cá đã bán', fmt(st.sold)],
      ['🎯 Lần quăng cần', fmt(st.casts)], ['💥 Đứt dây / cá thoát', st.snapped + ' / ' + st.escaped],
      ['🥚 Cá con chào đời', fmt(st.bred)], ['🐱 Thân thiết với Mochi', S.cat.bond + '/100'],
      ['⏱️ Thời gian chơi', mins >= 60 ? Math.floor(mins / 60) + ' giờ ' + (mins % 60) + ' phút' : mins + ' phút']
    ];
    panel(20, y0, W - 40, rows.length * 54 + 30, 26);
    rows.forEach(function (r, i) {
      var y = y0 + 42 + i * 54;
      if (i % 2) { c.fillStyle = 'rgba(20,100,120,.06)'; A.rr(c, 34, y - 25, W - 68, 50, 14); c.fill(); }
      txt(r[0], 52, y, 24, MUTED, 'left', 700);
      fitTxt(r[1], W - 52, y, 24, INK, 'right', 330, 900);
    });
    wrap('🏅 Danh hiệu: ' + L.TITLES.map(function (t) { return t.name + ' (cấp ' + t.level + ')'; }).join(' → '),
      W / 2, NAV_Y - 62, W - 70, 19, MUTED, 'center', 27, 700);
  }
}

/* ---------------- Thêm / cài đặt ---------------- */
function toggleRow(y, icon, label, desc, on, cb) {
  panel(20, y, W - 40, 104, 24);
  txt(icon, 76, y + 52, 44, INK, 'center', 400);
  txt(label, 132, y + 36, 28, INK, 'left', 900);
  txt(desc, 132, y + 72, 21, MUTED, 'left', 700);
  c.fillStyle = on ? '#2ecc8f' : '#c3d2d8'; A.rr(c, 566, y + 24, 112, 56, 28); c.fill();
  A.circ(c, on ? 650 : 594, y + 52, 24, '#ffffff');
  buttons.push({ x:540, y:y, w:160, h:104, label:label, o:{}, cb:cb });
}
function drawMore() {
  screenBg();
  heading('⚙️ Thêm', L.titleOf(S) + ' · cấp ' + S.level + ' · Câu Cá Chill v2');
  var y = HUD_H + 112;
  panel(20, y, W - 40, 168, 26);
  c.save(); A.rr(c, 36, y + 16, 250, 136, 20); c.clip();
  c.fillStyle = A.grad(c, y, y + 168, '#a5ddf5', '#37b6c9'); c.fillRect(36, y + 16, 250, 136);
  c.fillStyle = '#a97c50'; c.fillRect(36, y + 128, 250, 14);
  A.drawCharacter(c, 156, y + 130, 0.50, T, 'idle');
  A.drawCat(c, 76, y + 130, 0.58, T, T < catHappyUntil);
  c.restore();
  txt('🐱 Mochi · thân thiết ' + S.cat.bond + '/100', 312, y + 40, 26, INK, 'left', 900);
  wrap('Vuốt mèo ở màn câu để thân hơn: cá hiếm +' + Math.round(S.cat.bond / 10) + '%' +
    (S.cat.bond >= 30 ? ', bán cá +' + Math.round(L.gear(S).sellBonus * 100) + '% xu' : ' (30 điểm mở thưởng bán cá)') + '.',
    312, y + 76, 372, 21, MUTED, 'left', 28, 600);
  txt('🕸️ Lưới: ' + L.netsPlaced(S) + '/' + L.netsOwned(S) + ' đang đặt', 312, y + 140, 22, TEAL_D, 'left', 800);
  toggleRow(y + 192, '🎵', 'Nhạc nền', 'Giai điệu nhẹ bên bờ hồ', S.settings.music, function () {
    S.settings.music = !S.settings.music; SND.setSettings(S.settings); save(); });
  toggleRow(y + 310, '🔊', 'Âm thanh', 'Quăng cần, cá cắn, xu kêu leng keng', S.settings.sfx, function () {
    S.settings.sfx = !S.settings.sfx; SND.setSettings(S.settings); SND.play('tap'); save(); });
  toggleRow(y + 428, '✨', 'Hiệu ứng', 'Bọt nước, tim và lấp lánh', S.settings.fx, function () {
    S.settings.fx = !S.settings.fx; save(); });
  btn(20, y + 556, (W - 54) / 2, 82, '❓ Cách chơi', function () { modal = { type:'help' }; ui.helpPage = 0; },
    { size: 28 });
  btn(34 + (W - 54) / 2, y + 556, (W - 54) / 2, 82, '📍 Địa điểm + lưới', function () {
    modal = { type:'locations' }; }, { color: '#1d86c9', size: 26 });
  txt('Tiến trình tự lưu trên máy này — tắt trang mở lại vẫn còn nguyên.',
    W / 2, y + 682, 21, MUTED, 'center', 700);
  btn(190, y + 714, 340, 66, '🗑️ Chơi lại từ đầu', function () { modal = { type:'reset' }; },
    { color: '#ffffff', textColor: '#c94a4a', size: 24, stroke: 'rgba(201,74,74,.4)' });
  txt('Câu Cá Chill v2 · 6 địa điểm · 72 loài cá · làm để chill 💙', W / 2, NAV_Y - 30, 19, MUTED, 'center', 700);
}

/* ---------------- Hộp thoại ---------------- */
function dim() { c.fillStyle = 'rgba(6,30,44,.62)'; c.fillRect(0, 0, W, H); }
function closeBtn(x, y) {
  btn(x, y, 66, 66, '✕', function () { modal = null; SND.play('tap'); },
    { color: '#e6f0f3', textColor: MUTED, size: 30, r: 33 });
}
function drawModal() {
  if (!modal) return;
  buttons = [];
  dim();
  var m = modal;
  if (m.type === 'catch' || m.type === 'treasure' || m.type === 'trash') {
    var age = Math.min(1, (T - m.at) * 3.2), pop = 1 + Math.sin(age * Math.PI) * 0.05;
    c.save(); c.translate(W / 2, 620); c.scale(pop, pop); c.translate(-W / 2, -620);
    panel(46, 252, W - 92, 700, 36);
    if (m.type === 'catch') {
      var f = m.fish, sp = L.SPECIES_BY_ID[f.sp], r = L.RARITIES[sp.rarity];
      c.save(); A.rr(c, 70, 276, W - 140, 330, 28); c.clip();
      c.fillStyle = A.grad(c, 276, 606, sp.rarity >= 3 ? '#3d2a6e' : '#4fc3d9',
        sp.rarity >= 3 ? '#140f33' : '#0f5a80');
      c.fillRect(70, 276, W - 140, 330);
      c.save(); c.translate(W / 2, 441); c.rotate(T * 0.25);
      c.fillStyle = sp.rarity >= 2 || f.variant ? 'rgba(255,215,110,.20)' : 'rgba(255,255,255,.10)';
      for (var i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(360, -34); c.lineTo(360, 34); c.closePath(); c.fill();
      }
      c.restore();
      A.plant(c, 110, 606, 120, T, 'rgba(20,110,85,.85)', 3);
      A.plant(c, 620, 606, 100, T, 'rgba(20,110,85,.8)', 8);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2.5;
      for (i = 0; i < 14; i++) {
        c.beginPath();
        c.arc(100 + A.hash(i * 13) * 520, 590 - ((T * 40 + A.hash(i * 7) * 300) % 300),
          3 + A.hash(i) * 6, 0, 7);
        c.stroke();
      }
      var jump = Math.sin(Math.min(1, (T - m.at) * 1.6) * Math.PI) * -34;
      A.drawFish(c, sp, f.variant, W / 2, 448 + jump + Math.sin(T * 2.4) * 8,
        Math.min(380, 235 + f.size * 1.45), 1, T * 1.4, { rot: Math.sin(T * 2.4) * 0.06 });
      c.restore();
      if (m.isNew) {
        c.save(); c.translate(150, 300); c.rotate(-0.16 + Math.sin(T * 5) * 0.05);
        c.fillStyle = '#e83a3a'; A.rr(c, -78, -26, 156, 52, 26); c.fill();
        txt('★ LOÀI MỚI', 0, 2, 25, '#fff', 'center', 900); c.restore();
      }
      txt(sp.rarity >= 3 ? '🎉 CÁ ' + r.name.toUpperCase() + '!' : 'Câu được rồi!', W / 2, 648, 30,
        sp.rarity >= 2 ? '#a8720a' : MUTED, 'center', 900);
      fitTxt(sp.name, W / 2, 696, 46, INK, 'center', W - 140, 900);
      rarityPill(sp, f.variant, W / 2, 744, 'center');
      txt('📏 ' + f.size + ' cm    ⚖️ ' + f.kg + ' kg    💰 ' + fmt(L.sellPrice(S, f)) +
          ' xu    ⭐ +' + f.exp + ' EXP', W / 2, 796, 25, MUTED, 'center', 800);
      var idx = S.basket.indexOf(f);
      btn(76, 838, 176, 82, '💰 Bán ngay', function () {
        if (idx >= 0) { var p = L.sellBasketAt(S, idx); SND.play('coins'); toast('+' + fmt(p) + ' xu 💰'); }
        modal = null; save();
      }, { color: '#e09a12', size: 25 });
      btn(266, 838, 176, 82, '🐠 Vào bể', function () {
        if (idx >= 0 && L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể 🐠'); modal = null; }
        else toast('Bể đầy rồi — cá vẫn nằm trong giỏ nhé');
        save();
      }, { color: '#1d86c9', size: 25 });
      btn(456, 838, 188, 82, '🧺 Giữ trong giỏ', function () { modal = null; SND.play('tap'); },
        { size: 24 });
    } else if (m.type === 'treasure') {
      txt('🧰', W / 2, 430, 170, INK, 'center', 400);
      txt('Kho báu dưới nước!', W / 2, 580, 42, INK, 'center', 900);
      wrap('Một chiếc rương cũ đầy xu mắc vào lưỡi câu của bạn.', W / 2, 646, 470, 25, MUTED, 'center', 34);
      txt('💰 +' + fmt(m.coins) + ' xu', W / 2, 744, 44, '#a8720a', 'center', 900);
      btn(190, 838, 340, 82, 'Tuyệt vời! 🎉', function () { modal = null; }, { color: '#e09a12', size: 29 });
    } else {
      txt('🥾', W / 2, 430, 150, INK, 'center', 400);
      fitTxt(m.name, W / 2, 580, 40, INK, 'center', W - 140, 900);
      wrap('Không phải cá, nhưng dọn sạch bờ hồ cũng đáng khen. Bác ve chai trả bạn ít xu.',
        W / 2, 650, 480, 25, MUTED, 'center', 34);
      txt('💰 +' + m.coins + ' xu', W / 2, 760, 38, '#a8720a', 'center', 900);
      btn(190, 838, 340, 82, 'Câu tiếp thôi 🎣', function () { modal = null; }, { size: 28 });
    }
    c.restore();
  }
  else if (m.type === 'locations') {
    panel(24, 128, W - 48, 1024, 32);
    txt('📍 Chọn nơi câu', 56, 182, 38, INK, 'left', 900);
    txt('🕸️ Lưới ' + L.netsPlaced(S) + '/' + L.netsOwned(S) + ' · cá tự vào lưới mỗi ~12 phút',
      56, 226, 21, MUTED, 'left', 700);
    closeBtn(W - 112, 150);
    L.LOCATIONS.forEach(function (loc, i) {
      var y = 258 + i * 146, unlocked = L.locUnlocked(S, i), on = S.loc === i;
      panel(44, y, W - 88, 134, 24, on ? '#e2f6ef' : '#f2f8fa');
      c.save(); A.rr(c, 58, y + 12, 196, 110, 18); c.clip();
      c.translate(58, y + 12); c.scale(196 / 720, 196 / 720);
      A.drawScene(c, { x:0, y:0, w:720, h:440, loc:loc, env:env(), t:T, corner:[],
        ambient:[], hideActors:true, pose:'idle' });
      c.restore();
      c.save(); A.rr(c, 58, y + 12, 196, 110, 18); c.clip();
      if (!unlocked) { c.fillStyle = 'rgba(20,45,60,.55)'; c.fillRect(58, y + 12, 196, 110);
        txt('🔒', 156, y + 68, 52, '#fff', 'center', 400); }
      c.restore();
      txt(loc.name + (on ? '  ✓' : ''), 276, y + 34, 30, unlocked ? INK : MUTED, 'left', 900);
      var seenHere = L.SPECIES.filter(function (sp) {
        return sp.loc === i && S.collection[sp.id] && S.collection[sp.id].n; }).length;
      txt('đã gặp ' + seenHere + '/12 loài', 672, y + 34, 19, MUTED, 'right', 800);
      if (unlocked) fitTxt(loc.desc, 276, y + 64, 20, MUTED, 'left', 392, 600);
      else wrap('Mở khóa ở cấp ' + loc.level + ' (bạn đang cấp ' + S.level + '). ' + loc.desc,
        276, y + 68, 392, 20, MUTED, 'left', 27, 600);
      if (unlocked) {
        btn(276, y + 78, 168, 54, on ? 'Đang câu ở đây' : 'Đến câu ›', function () {
          S.loc = i; ambientLoc = -1; resetFishing(); screen = 'fish'; modal = null;
          SND.play('splash'); toast('📍 ' + loc.name); save();
        }, { color: on ? '#bfe6da' : TEAL, textColor: on ? TEAL_D : '#fff', size: 20 });
        var net = S.nets[i];
        btn(458, y + 78, 214, 54,
          !net ? '🕸️ Đặt lưới' : net.fish.length ? '🕸️ Thu ' + net.fish.length + ' cá!' : '🕸️ Lưới đang chờ',
          function () {
            if (!net) {
              if (L.placeNet(S, i, Date.now())) { toast('Đã đặt lưới ở ' + loc.name + ' 🕸️'); SND.play('splash'); }
              else toast('Hết lưới — mua thêm ở Shop › Nâng cấp');
            } else if (net.fish.length) {
              var r = L.collectNet(S, i); SND.play('coins');
              toast('Thu lưới: ' + r.n + ' cá' + (r.coins ? ' + ' + fmt(r.coins) + ' xu (giỏ đầy)' : '') + ' 🕸️');
            } else toast('Chưa có cá, khoảng 12 phút một con');
            save();
          }, { color: net && net.fish.length ? '#e09a12' : '#ffffff',
               textColor: net && net.fish.length ? '#fff' : TEAL_D, size: 22,
               stroke: 'rgba(20,80,100,.18)',
               });
      }
    });
  }
  else if (m.type === 'species') {
    var sp2 = m.sp, rec = S.collection[sp2.id], got = rec && rec.n > 0;
    panel(56, 300, W - 112, 620, 34);
    closeBtn(W - 150, 326);
    c.save(); A.rr(c, 84, 340, W - 168, 260, 26); c.clip();
    c.fillStyle = A.grad(c, 340, 600, '#4fc3d9', '#0f5a80'); c.fillRect(84, 340, W - 168, 260);
    A.plant(c, 130, 600, 110, T, 'rgba(20,110,85,.85)', 2);
    A.drawFish(c, sp2, '', W / 2, 472 + Math.sin(T * 2.4) * 8, 320, 1, T,
      got ? {} : { silhouette: 'rgba(14,36,52,.8)' });
    c.restore();
    fitTxt(got ? sp2.name : 'Loài chưa gặp', W / 2, 656, 42, INK, 'center', W - 160, 900);
    rarityPill(sp2, '', W / 2, 708, 'center');
    wrap('Sống ở ' + L.LOCATIONS[sp2.loc].name + (sp2.night ? ' · 🌙 hay xuất hiện ban đêm, nhất là đêm Trăng Tròn' : '') +
      ' · cỡ thường khoảng ' + sp2.baseSize + ' cm.', W / 2, 766, 500, 24, MUTED, 'center', 33);
    txt(got ? 'Đã câu ' + rec.n + ' lần · con to nhất ' + rec.best + ' cm'
            : 'Mẹo: mồi xịn, bùa may và mưa giúp gặp cá hiếm hơn',
      W / 2, 852, 24, TEAL_D, 'center', 800);
  }
  else if (m.type === 'help') {
    panel(36, 170, W - 72, 940, 34);
    txt('❓ Cách chơi', 72, 232, 40, INK, 'left', 900);
    closeBtn(W - 128, 198);
    var pages = [
      [['🎣 Quăng cần', 'GIỮ nút xanh, kim lực chạy qua lại — THẢ tay khi kim trong vùng vàng ★ để cá cắn nhanh và hiếm hơn.'],
       ['❗ Giật cần', 'Chờ phao nhấp. Khi dấu ❗ đỏ hiện lên, chạm GIẬT CẦN ngay, chậm là cá chạy mất.'],
       ['🐟 Kéo cá', 'GIỮ nút để kéo, NHẢ khi cá giãy. Giữ kim lực căng trong vùng xanh: căng quá thì đứt dây, lỏng quá lâu cá thoát.'],
       ['🧺 Giỏ cá', 'Bán lấy xu, thả vào bể nuôi, hoặc thả về nước lấy EXP. Giỏ đầy thì bán bớt hoặc nâng giỏ ở Shop.'],
       ['📍 6 địa điểm', 'Lên cấp để mở Suối Trong, Hồ Sen, Sông Lớn, Bờ Biển và Hồ Trăng — mỗi nơi 12 loài riêng.']],
      [['🐠 Bể cá', 'Cho ăn, vệ sinh, trang trí. Cá lớn dần và bể tự sinh xu. Hai cá cùng loài + bể vui sạch thì nhân giống được cá con.'],
       ['🕸️ Lưới bị động', 'Đặt lưới ở nơi đã mở, cá tự vào theo thời gian thật, kể cả khi bạn tắt game (trần 8 giờ).'],
       ['🌧️ Thời tiết + sự kiện', 'Ngày đêm và mưa nắng thay đổi liên tục. Mưa Cá và Trăng Tròn tăng mạnh tỉ lệ cá hiếm, cá đêm chỉ ra khi trời tối.'],
       ['🐱 Mochi', 'Chạm vào mèo ở màn câu để vuốt. Càng thân càng may mắn, bán cá được giá hơn.'],
       ['✨ Cá Vàng + Cầu Vồng', 'Cực hiếm, giá gấp 6 và 18 lần. Mồi xịn, bùa may, cần tốt và sự kiện giúp dễ gặp hơn.']]
    ];
    pages[ui.helpPage].forEach(function (s2, i) {
      var y = 306 + i * 152;
      txt(s2[0], 72, y, 29, INK, 'left', 900);
      wrap(s2[1], 72, y + 46, W - 144, 23, MUTED, 'left', 31, 600);
    });
    btn(120, 1086 - 66, 200, 68, '‹ Trang trước', function () { ui.helpPage = 0; },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 0, size: 23 });
    txt((ui.helpPage + 1) + '/2', W / 2, 1054, 23, MUTED, 'center', 800);
    btn(400, 1020, 200, 68, 'Trang sau ›', function () { ui.helpPage = 1; },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 1, size: 23 });
  }
  else if (m.type === 'welcome') {
    panel(46, 240, W - 92, 760, 36);
    c.save(); A.rr(c, 70, 264, W - 140, 300, 28); c.clip();
    c.translate(70, 264); c.scale((W - 140) / 720, (W - 140) / 720);
    A.drawScene(c, { x:0, y:0, w:720, h:520, loc:L.LOCATIONS[0], env:env(), t:T,
      corner:[], ambient:[], pose:'idle', rodColor:'#a97c50' });
    c.restore();
    txt('Câu Cá Chill 🎣', W / 2, 632, 48, INK, 'center', 900);
    wrap('Ngồi bên ao với mèo Mochi, câu 72 loài cá ở 6 địa điểm, nuôi bể cá của riêng bạn. Không năng lượng, không quảng cáo — chỉ chill.',
      W / 2, 692, 520, 25, MUTED, 'center', 34);
    txt('GIỮ nút xanh rồi THẢ để quăng cần nhé!', W / 2, 846, 25, TEAL_D, 'center', 900);
    btn(160, 876, 400, 88, '🎣 Bắt đầu câu thôi!', function () {
      S.tutorialSeen = true; modal = null; SND.play('splash'); save(true);
    }, { size: 31 });
  }
  else if (m.type === 'offline') {
    var rep = m.rep, hrs = Math.min(8, rep.gapMs / 3600000);
    panel(56, 340, W - 112, 560, 34);
    txt('🌅', W / 2, 436, 84, INK, 'center', 400);
    txt('Trong lúc bạn vắng mặt', W / 2, 522, 38, INK, 'center', 900);
    txt('(' + (hrs >= 1 ? hrs.toFixed(1) + ' giờ' : Math.round(rep.gapMs / 60000) + ' phút') +
      (rep.gapMs > 8 * 3600000 ? ', tính tối đa 8 giờ' : '') + ')', W / 2, 568, 22, MUTED, 'center', 700);
    var lines = [];
    if (rep.coins) lines.push('🐠 Bể cá sinh ' + fmt(rep.coins) + ' xu (vào Bể để thu)');
    if (rep.netFish) lines.push('🕸️ Lưới bắt được ' + rep.netFish + ' con cá');
    if (rep.grew) lines.push('🌱 ' + rep.grew + ' cá trong bể đã lớn thêm');
    lines.forEach(function (ln, i) { fitTxt(ln, W / 2, 640 + i * 52, 26, INK, 'center', W - 170, 800); });
    btn(180, 796, 360, 82, 'Hay quá! 💙', function () { modal = null; SND.play('coins'); }, { size: 29 });
  }
  else if (m.type === 'reset') {
    panel(66, 400, W - 132, 440, 34);
    txt('🗑️', W / 2, 490, 76, INK, 'center', 400);
    txt('Chơi lại từ đầu?', W / 2, 572, 38, INK, 'center', 900);
    wrap('Toàn bộ cá, xu, cấp và bể cá hiện tại sẽ mất hẳn, không khôi phục được.',
      W / 2, 638, 470, 24, MUTED, 'center', 33);
    btn(106, 726, 240, 78, 'Thôi, giữ lại', function () { modal = null; }, { size: 26 });
    btn(374, 726, 240, 78, 'Xóa hết', function () {
      S = L.newState(Date.now()); L.ensureQuests(S, Date.now());
      ambientLoc = -1; resetFishing(); screen = 'fish'; modal = { type:'welcome' };
      SND.setSettings(S.settings); save(true);
    }, { color: '#c94a4a', size: 26 });
  }
}

/* ---------------- Chạm ---------------- */
var pointer = { held:false, id:null, downBtn:null };
function toGame(ev) {
  var r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
}
function hit(p) {
  for (var i = buttons.length - 1; i >= 0; i--) {
    var b = buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h && !b.o.disabled) return b;
  }
  return null;
}
canvas.addEventListener('pointerdown', function (ev) {
  ev.preventDefault(); SND.unlock();
  if (pointer.id !== null) return;
  var p = toGame(ev), b = hit(p);
  pointer.id = ev.pointerId; pointer.downBtn = b;
  if (b && b.o.holdZone) pointer.held = true;
  else if (b && b.o.fishButton) {
    if (fishing.phase === 'idle') { startPower(); pointer.held = true; }
    else if (fishing.phase === 'bite' || fishing.phase === 'waiting') fishButtonTap();
  }
});
function pointerEnd(ev) {
  if (ev.pointerId !== pointer.id) return;
  var p = toGame(ev), b = pointer.downBtn;
  if (fishing.phase === 'power' && pointer.held) releaseCast();
  else if (b && b.cb && !b.o.holdZone && !b.o.fishButton &&
           p.x >= b.x - 14 && p.x <= b.x + b.w + 14 && p.y >= b.y - 14 && p.y <= b.y + b.h + 14)
    b.cb();
  pointer.id = null; pointer.held = false; pointer.downBtn = null;
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

/* ---------------- Vòng lặp ---------------- */
var last = performance.now(), tickTimer = 0, saveTick = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  var dt = Math.min(0.05, (nowMs - last) / 1000); last = nowMs;
  if (window.innerWidth !== _fitW || window.innerHeight !== _fitH) {
    _fitW = window.innerWidth; _fitH = window.innerHeight; fit();
  }
  T += dt; S.playSeconds += dt;
  tickTimer += dt; saveTick += dt;
  if (tickTimer > 20) { tickTimer = 0; L.ensureQuests(S, Date.now()); L.tick(S, Date.now()); }
  if (saveTick > 15) { saveTick = 0; save(true); }
  if (foodFx > 0) foodFx = Math.max(0, foodFx - dt * 0.35);
  updateFishing(dt);
  ambient.forEach(function (a) {
    a.x += a.dir * a.speed * dt;
    a.y = a.baseY + Math.sin(T * 0.9 + a.phase) * 20;
    if (a.x > W - 60) a.dir = -1;
    if (a.x < 60) a.dir = 1;
  });
  c.setTransform(canvas._scale, 0, 0, canvas._scale, 0, 0);
  buttons = [];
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
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'drop') p.vy += 900 * dt;
    if (p.kind === 'spark') p.vy += 300 * dt;
    c.globalAlpha = Math.max(0, 1 - p.life / p.max);
    if (p.kind === 'heart') txt('💗', p.x, p.y, p.r * 2, '#fff', 'center', 400);
    else if (p.kind === 'spark') txt('✨', p.x, p.y, 22, '#fff', 'center', 400);
    else A.circ(c, p.x, p.y, p.r, p.col);
    c.globalAlpha = 1;
  });
  drawModal();
  /* thông báo nổi */
  toasts = toasts.filter(function (t2) { return T - t2.t < 3.4; });
  toasts.forEach(function (t2, i) {
    var age = T - t2.t, alpha = age < 0.18 ? age / 0.18 : age > 2.9 ? (3.4 - age) / 0.5 : 1;
    c.globalAlpha = L.clamp(alpha, 0, 1);
    c.font = '800 23px "Segoe UI", Roboto, sans-serif';
    var w = Math.min(W - 40, c.measureText(t2.msg).width + 48);
    var y = NAV_Y - 78 - (toasts.length - 1 - i) * 66;
    c.fillStyle = 'rgba(10,44,60,.94)'; A.rr(c, (W - w) / 2, y - 29, w, 58, 29); c.fill();
    fitTxt(t2.msg, W / 2, y + 1, 23, '#ffffff', 'center', w - 36, 800);
    c.globalAlpha = 1;
  });
}

/* ---------------- Dữ liệu mẫu cho ảnh chụp / kiểm thử (?shot=...) ---------------- */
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
  if (SHOT === 'welcome') { S = L.newState(Date.now()); L.ensureQuests(S, Date.now());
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
  } else if (SHOT === 'fight' || SHOT === 'fish' || SHOT === 'night' || SHOT === 'sea' || SHOT === 'rain') {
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
    } else {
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
    return { label:b.label, x:b.x, y:b.y, w:b.w, h:b.h, disabled:!!b.o.disabled }; }); },
  fishing: function () { return fishing; },
  save: function () { save(true); }, version: 'v2', assetsReady: function () { return A.assetsReady(); }
};
requestAnimationFrame(frame);
})();
