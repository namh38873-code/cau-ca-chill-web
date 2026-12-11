'use strict';
/* Câu Cá Chill v5 — giao diện Canvas dọc 720x1280, chạm một tay.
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
/* V5: tải + giải mã 9 sprite giằng co NGAY lúc khởi động, đúng một lần ở
   đây (art.js cũng tự preload; startPower() còn chặn quăng tới khi đủ 9/9
   nên nhân vật không bao giờ tụt về sprite ngồi giữa lúc kéo cá). */
if (typeof A.preloadFight === 'function') A.preloadFight();
window.addEventListener('pagehide', function () { S.lastTick = Date.now(); save(true); });
document.addEventListener('visibilitychange', function () { if (document.hidden) save(true); });

var screen = 'fish', modal = null, toasts = [], particles = [];
var ui = { basketPage:0, tankTab:'be', tankFishPage:0, decorPage:0, shopTab:'can', shopPage:0,
           colLoc:0, questTab:'ngay', achPage:0, helpPage:0 };
var T = 0, catHappyUntil = 0, charHappyUntil = 0, hookUntil = 0, foodFx = 0;
var fishing = { phase:'idle', power:0, powerDir:1, quality:0, bobber:null, timer:0,
                biteAt:0, fight:null, castFrom:null, castTo:null, nibble:0, result:null,
                fightOriginX:0, outro:null };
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
  : SHOT === 'v5night' ? { hour:21, night:true, dusk:false, weather:'nang', event:null }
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
function wrapLines(str, maxW, size, weight) {
  c.font = (weight || 600) + ' ' + size + 'px "Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif';
  var words = String(str).split(' '), lines = [], cur = '';
  words.forEach(function (w) {
    if (c.measureText(cur ? cur + ' ' + w : w).width > maxW && cur) { lines.push(cur); cur = w; }
    else cur = cur ? cur + ' ' + w : w;
  });
  if (cur) lines.push(cur);
  return lines;
}
function wrap(str, x, y, maxW, size, color, align, lineH, weight) {
  var lines = wrapLines(str, maxW, size, weight);
  lines.forEach(function (ln, i) { txt(ln, x, y + i * (lineH || size * 1.32), size, color, align, weight || 600); });
  return lines.length * (lineH || size * 1.32);
}

function panel(x, y, w, h, r, fill) {
  r = r || 22;
  c.save();
  c.shadowColor = 'rgba(8,38,52,.38)'; c.shadowBlur = 16; c.shadowOffsetY = 7;
  c.fillStyle = '#e9dcc0'; A.rr(c, x, y, w, h, r); c.fill();
  c.restore();
  A.texture(c, 'paper-cream', x, y, w, h, r);
  if (fill && fill !== '#ffffff') {
    c.save(); A.rr(c, x, y, w, h, r); c.clip();
    c.globalAlpha = fill.indexOf('rgba') === 0 ? 1 : 0.52;
    c.fillStyle = fill; c.fillRect(x, y, w, h); c.restore();
  }
  c.save(); A.rr(c, x, y, w, h, r); c.clip();
  var sheen = c.createLinearGradient(0, y, 0, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,.34)'); sheen.addColorStop(0.25, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(140,100,55,.13)');
  c.fillStyle = sheen; c.fillRect(x, y, w, h); c.restore();
  c.strokeStyle = '#7a5a36'; c.lineWidth = 3.5; A.rr(c, x + 1.5, y + 1.5, w - 3, h - 3, r); c.stroke();
  c.strokeStyle = 'rgba(255,248,225,.9)'; c.lineWidth = 2; A.rr(c, x + 5, y + 5, w - 10, h - 10, Math.max(6, r - 4)); c.stroke();
  if (w > 170 && h > 84) [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]
    .forEach(function (n) { A.circ(c, n[0], n[1], 4, '#a87f4a'); A.circ(c, n[0] - 1, n[1] - 1, 1.6, '#e8cf9a'); });
}

function btn(x, y, w, h, label, cb, o) {
  o = o || {};
  var b = { x:x, y:y, w:w, h:h, label:label, cb:cb, o:o };
  buttons.push(b);
  if (o.invisible) return b;
  var dis = o.disabled;
  var fill = dis ? '#b9c4c2' : o.color || TEAL;
  var r = o.r !== undefined ? o.r : Math.min(24, h / 2.4);
  c.save();
  if (!o.flat) { c.shadowColor = 'rgba(8,38,52,.36)'; c.shadowBlur = 9; c.shadowOffsetY = 5; }
  c.fillStyle = dis ? '#aebbb8' : '#6e5233'; A.rr(c, x, y + 3, w, h, r); c.fill();
  c.restore();
  if (!dis && fill === TEAL) A.texture(c, 'fabric-teal', x, y, w, h, r, 'rgba(0,105,92,.20)');
  else if (!dis && (fill === '#ffffff' || fill === '#e6f0f3')) A.texture(c, 'paper-cream', x, y, w, h, r, 'rgba(255,250,235,.18)');
  else if (!dis && fill === '#bfe6da') A.texture(c, 'fabric-teal', x, y, w, h, r, 'rgba(190,240,220,.72)');
  else {
    if (/^#[0-9a-f]{6}$/i.test(fill)) {
      var bgd = c.createLinearGradient(0, y, 0, y + h);
      bgd.addColorStop(0, A.shade(fill, 1.22)); bgd.addColorStop(0.5, fill); bgd.addColorStop(1, A.shade(fill, 0.78));
      c.fillStyle = bgd;
    } else c.fillStyle = fill;
    A.rr(c, x, y, w, h, r); c.fill();
  }
  if (!dis && !o.flat) {
    c.save(); A.rr(c, x, y, w, h, r); c.clip();
    var hl = c.createLinearGradient(0, y, 0, y + h);
    hl.addColorStop(0, 'rgba(255,255,255,.38)'); hl.addColorStop(0.42, 'rgba(255,255,255,.05)');
    hl.addColorStop(1, 'rgba(40,25,10,.16)');
    c.fillStyle = hl; c.fillRect(x, y, w, h); c.restore();
  }
  c.strokeStyle = o.stroke || (dis ? 'rgba(100,115,110,.55)' : 'rgba(74,52,28,.82)');
  c.lineWidth = o.stroke ? 3 : 2.6; A.rr(c, x + 1.2, y + 1.2, w - 2.4, h - 2.4, r); c.stroke();
  c.strokeStyle = 'rgba(255,246,220,.65)'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x + r, y + 4); c.lineTo(x + w - r, y + 4); c.stroke();
  var iconSize = o.icon ? (o.iconSize || Math.min(h - 8, 56)) : 0;
  var tx0 = x + (iconSize && !o.iconOnly ? iconSize + 16 : 6), tx1 = x + w - 6;
  if (o.icon) {
    c.save(); if (dis) c.globalAlpha = 0.45;
    A.drawImg(c, o.icon, o.iconOnly ? x + w / 2 : x + iconSize / 2 + 10, y + h / 2,
      iconSize, iconSize, { flip: o.iconFlip, shadow: true });
    c.restore();
  }
  if (!o.iconOnly) {
    c.save();
    if (!dis && (o.textColor === undefined)) { c.shadowColor = 'rgba(30,35,20,.45)'; c.shadowBlur = 3; c.shadowOffsetY = 2; }
    fitTxt(label, (tx0 + tx1) / 2, y + h / 2 + (o.sub ? -13 : 1), o.size || 27,
      dis ? '#71827e' : o.textColor || '#ffffff', 'center', tx1 - tx0 - 8, 800);
    c.restore();
    if (o.sub) fitTxt(o.sub, (tx0 + tx1) / 2, y + h / 2 + 20, 20,
      dis ? '#84948f' : o.subColor || (o.textColor && o.textColor !== '#fff' && o.textColor !== '#ffffff' ? MUTED : 'rgba(255,255,255,.92)'), 'center', tx1 - tx0 - 6, 700);
  }
  return b;
}

function bar(x, y, w, h, u, col, bg) {
  c.fillStyle = 'rgba(52,38,22,.55)'; A.rr(c, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); c.fill();
  c.fillStyle = bg || 'rgba(90,75,55,.28)'; A.rr(c, x, y, w, h, h / 2); c.fill();
  if (u > 0.005) {
    c.save(); A.rr(c, x, y, w, h, h / 2); c.clip();
    var fw = Math.max(h, w * L.clamp(u, 0, 1));
    var g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, /^#[0-9a-f]{6}$/i.test(col) ? A.shade(col, 1.25) : col);
    g.addColorStop(0.55, col); g.addColorStop(1, /^#[0-9a-f]{6}$/i.test(col) ? A.shade(col, 0.8) : col);
    c.fillStyle = g; c.fillRect(x, y, fw, h);
    c.fillStyle = 'rgba(255,255,255,.45)'; A.rr(c, x + 3, y + 2.5, Math.max(6, fw - 6), h * 0.36, h / 4); c.fill();
    c.restore();
  }
  c.strokeStyle = 'rgba(255,246,220,.55)'; c.lineWidth = 1.5; A.rr(c, x, y, w, h, h / 2); c.stroke();
}

function tabs(items, current, y, cb) {
  var w = (W - 40 - (items.length - 1) * 10) / items.length;
  items.forEach(function (it, i) {
    var on = it[0] === current;
    btn(20 + i * (w + 10), y, w, 66, it[1], function () { cb(it[0]); },
      { color: on ? TEAL : '#ffffff', textColor: on ? '#fff' : '#5a6b63', size: 24,
        icon: it[2] ? (it[2].indexOf('/') >= 0 ? it[2] : 'icons/' + it[2]) : null, iconSize: 48 });
  });
}

function pager(page, pages, y, cb) {
  if (pages <= 1) return;
  btn(140, y, 150, 64, 'Trước', function () { cb(Math.max(0, page - 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled: page <= 0, size:23, icon:'icons/arrow-right', iconSize:34, iconFlip:true });
  txt('Trang ' + (page + 1) + '/' + pages, W / 2, y + 32, 23, '#40544e', 'center', 900);
  btn(430, y, 150, 64, 'Sau', function () { cb(Math.min(pages - 1, page + 1)); },
    { color:'#ffffff', textColor:TEAL_D, disabled: page >= pages - 1, size:23, icon:'icons/arrow-right', iconSize:34 });
}
function pageSlice(list, page, per) {
  var pages = Math.max(1, Math.ceil(list.length / per));
  page = L.clamp(page, 0, pages - 1);
  return { items: list.slice(page * per, page * per + per), page: page, pages: pages, start: page * per };
}

function screenBg() {
  var img = A.asset(L.LOCATIONS[S.loc].id);
  if (img) A.drawCover(c, img, 0, 0, W, H, 0.5);
  else { c.fillStyle = '#7fc4c9'; c.fillRect(0, 0, W, H); }
  var sbg = c.createLinearGradient(0, 0, 0, H);
  sbg.addColorStop(0, 'rgba(226,244,238,.84)'); sbg.addColorStop(0.45, 'rgba(190,226,224,.86)');
  sbg.addColorStop(1, 'rgba(105,170,182,.90)');
  c.fillStyle = sbg; c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.35; c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
  for (var ci = 0; ci < 16; ci++) {
    var cxx = A.hash(ci * 17) * W + Math.sin(T * 0.7 + ci) * 10, cyy = 180 + A.hash(ci * 7) * 940;
    c.beginPath(); c.moveTo(cxx, cyy); c.quadraticCurveTo(cxx + 28, cyy - 8, cxx + 66, cyy); c.stroke();
  }
  c.globalAlpha = 1;
}

function heading(title, sub, iconName) {
  c.save(); c.shadowColor = 'rgba(8,38,52,.4)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
  c.fillStyle = '#123f4c'; A.rr(c, 16, HUD_H + 10, W - 32, 88, 22); c.fill(); c.restore();
  A.texture(c, 'wood-dark-teal', 16, HUD_H + 10, W - 32, 88, 22, 'rgba(5,28,38,.18)');
  c.strokeStyle = '#7a5a36'; c.lineWidth = 3.5; A.rr(c, 17.5, HUD_H + 11.5, W - 35, 85, 21); c.stroke();
  c.strokeStyle = 'rgba(240,215,170,.7)'; c.lineWidth = 2; A.rr(c, 22, HUD_H + 16, W - 44, 76, 18); c.stroke();
  var tx = 40;
  if (iconName) { A.drawImg(c, iconName.indexOf('/') >= 0 ? iconName : 'icons/' + iconName,
    66, HUD_H + 54, 76, 76, { shadow: true }); tx = 116; }
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
  fitTxt(title, tx, HUD_H + 40, 38, '#fff3d9', 'left', W - tx - 30, 900); c.restore();
  if (sub) fitTxt(sub, tx, HUD_H + 76, 21, 'rgba(225,244,238,.88)', 'left', W - tx - 30, 700);
}

function rarityPill(sp, variant, x, y, align) {
  var r = L.RARITIES[sp.rarity];
  var label = r.name + (variant === 'vang' ? ' · VÀNG' : variant === 'cauvong' ? ' · CẦU VỒNG' : '');
  c.font = '800 20px "Segoe UI", Roboto, sans-serif';
  var w = c.measureText(label).width + (variant ? 58 : 30);
  var px = align === 'center' ? x - w / 2 : x;
  var col = variant === 'cauvong' ? '#9a5ae0' : variant === 'vang' ? '#d98f0a' : r.color;
  var g = c.createLinearGradient(0, y - 18, 0, y + 18);
  g.addColorStop(0, A.shade(col, 1.2)); g.addColorStop(1, A.shade(col, 0.8));
  c.fillStyle = g; A.rr(c, px, y - 18, w, 36, 18); c.fill();
  c.strokeStyle = 'rgba(74,52,28,.7)'; c.lineWidth = 2.2; A.rr(c, px + 1, y - 17, w - 2, 34, 17); c.stroke();
  if (variant) A.icon(c, variant === 'vang' ? 'golden-fish' : 'rainbow-fish', px + 22, y, 38);
  c.save(); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 3; c.shadowOffsetY = 1.5;
  txt(label, px + w / 2 + (variant ? 15 : 0), y + 1, 20, '#ffffff', 'center', 800); c.restore();
  return w;
}

function drawHUD() {
  A.texture(c, 'wood-dark-teal', 0, 0, W, HUD_H, 0, 'rgba(5,28,38,.22)');
  c.fillStyle = '#c9973f'; c.fillRect(0, HUD_H - 5, W, 5);
  c.fillStyle = 'rgba(255,232,180,.8)'; c.fillRect(0, HUD_H - 5, W, 2);
  A.icon(c, 'title-medal', 52, 52, 92, { shadow: true });
  txt('' + S.level, 52, 40, S.level > 9 ? 30 : 36, '#6b4305', 'center', 900);
  c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
  txt('Câu Cá Chill', 108, 34, 31, '#fff3d9', 'left', 900); c.restore();
  c.font = '900 31px "Segoe UI", Roboto, sans-serif';
  var tw = c.measureText('Câu Cá Chill').width;
  var vg = c.createLinearGradient(0, 18, 0, 50);
  vg.addColorStop(0, '#ff9a76'); vg.addColorStop(1, '#d94f33');
  c.fillStyle = vg; A.rr(c, 116 + tw, 18, 48, 32, 10); c.fill();
  c.strokeStyle = 'rgba(90,45,20,.8)'; c.lineWidth = 2; A.rr(c, 117 + tw, 19, 46, 30, 9); c.stroke();
  txt('v5', 140 + tw, 35, 22, '#ffffff', 'center', 900);
  A.icon(c, 'star-exp', 116, 72, 34);
  bar(138, 62, 208, 17, S.exp / L.expNeed(S.level), '#4fe0c2', 'rgba(10,30,40,.65)');
  txt(S.exp + '/' + L.expNeed(S.level) + ' EXP', 138, 93, 17, 'rgba(230,248,242,.85)', 'left', 700);
  c.fillStyle = 'rgba(6,28,38,.72)'; A.rr(c, 392, 22, 212, 60, 30); c.fill();
  c.strokeStyle = 'rgba(240,215,170,.65)'; c.lineWidth = 2.2; A.rr(c, 393, 23, 210, 58, 29); c.stroke();
  A.icon(c, 'coin', 426, 52, 56, { shadow: true });
  fitTxt(fmt(S.coins), 590, 53, 32, '#ffe79a', 'right', 128, 900);
  btn(618, 20, 84, 64, '?', function () { modal = { type:'help' }; ui.helpPage = 0; },
    { color:'rgba(255,255,255,.10)', size:34, flat:true, icon:'icons/help', iconSize:60, iconOnly:true });
}
var NAV = [['fish','nav-fish','Câu'],['basket','nav-basket','Giỏ'],['tank','nav-tank','Bể Cá'],['shop','nav-shop','Shop'],
           ['collection','nav-collection','Sổ Cá'],['quests','nav-quests','Nhiệm Vụ'],['more','nav-settings','Thêm']];
function drawNav() {
  A.texture(c, 'wood-dark-teal', 0, NAV_Y, W, H - NAV_Y, 0, 'rgba(4,24,34,.28)');
  c.fillStyle = '#c9973f'; c.fillRect(0, NAV_Y, W, 5);
  c.fillStyle = 'rgba(255,232,180,.8)'; c.fillRect(0, NAV_Y + 3, W, 2);
  var w = W / NAV.length;
  NAV.forEach(function (n, i) {
    var x = i * w, on = screen === n[0];
    if (on) {
      A.texture(c, 'fabric-teal', x + 5, NAV_Y + 11, w - 10, H - NAV_Y - 21, 22, 'rgba(0,120,105,.12)');
      c.strokeStyle = '#e8c47a'; c.lineWidth = 2.6; A.rr(c, x + 6.5, NAV_Y + 12.5, w - 13, H - NAV_Y - 24, 21); c.stroke();
    }
    A.icon(c, n[1], x + w / 2, NAV_Y + 52 + (on ? Math.sin(T * 4) * 3 : 0), on ? 76 : 68, { shadow: true });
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
        if ((fishing.phase === 'fight' || fishing.phase === 'outro') && id !== 'fish') { toast('Đang kéo cá, khoan đã!'); return; }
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
var FIGHT_MIN = { hook:0.38, pullLight:0.30, pullHard:0.30, yanked:0.34,
                  balance:0.30, danger:0.30, win:0, snapped:0, escaped:0 };
function makeFightAnim() {
  return { state:'balance', pose:'balance', cat:'watch', stateT:9, cycle:0, dirT:9,
           offsetX:0, offsetY:0, vx:0, rot:0, squash:1, surge:0, cranking:false,
           fish:null, bobber:null, shake:{ x:0, y:0 }, slack:0, amp:1, transitions:0 };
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
  var dangerAt = cur === 'danger' ? 81 : 88;
  if (f.over > 0 || f.tension >= dangerAt || f.tension >= f.safeHi + 16) return 'danger';
  if (f.struggling) return 'yanked';                 /* cá giãy: bị kéo về phía cá */
  if (!held) return 'balance';                       /* nhả: giữ thăng bằng, dây chùng */
  /* giữ + an toàn + không giãy: kéo ~0,82s rồi hạ cần quay máy ~0,4s */
  if (f.tension >= f.safeLo && f.tension <= f.safeHi - 6 && cycle >= 0.82 && cycle < 1.22)
    return 'balance';
  var score = f.tension + (f.strength - 0.8) * 16;
  return score >= (cur === 'pullHard' ? 55 : 63) ? 'pullHard' : 'pullLight';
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
  if (held && !f.struggling) { a.cycle += dt; if (a.cycle >= 1.22) a.cycle = 0; }
  else a.cycle = 0;
  var desired = o ? (o.kind === 'caught' ? 'win' : o.kind)
    : desiredFightState(f, held, a.state, (ctx.hookUntil || 0) - t, a.cycle);
  var urgent = !!o || desired === 'hook' || desired === 'danger' || desired === 'yanked';
  if (desired !== a.state && (urgent || a.stateT >= (FIGHT_MIN[a.state] || 0.3))) {
    a.state = desired; a.stateT = 0; a.transitions++;
    /* xung lò xo lúc đổi tư thế: bị giật về phía cá / bật lại về sau */
    a.vx += ({ hook:-150, pullLight:-55, pullHard:-115, yanked:300 * a.amp,
               balance:35, danger:-70, win:-90, snapped:-340, escaped:60 })[desired] || 0;
  }
  /* pose vẽ sprite: outro có nhịp riêng (kéo vọt -> thắng; đứt: gồng -> bật sau) */
  var ou = o ? L.clamp(o.t / o.dur, 0, 1) : 0;
  a.pose = a.state === 'win' ? (ou < 0.30 ? 'pullHard' : 'win')
    : a.state === 'snapped' ? (ou < 0.16 ? 'danger' : 'balance')
    : a.state === 'escaped' ? 'balance' : a.state;
  a.cranking = a.state === 'balance' && held;
  a.cat = a.state === 'win' ? 'happy'
    : (a.state === 'hook' || a.state === 'yanked' || a.state === 'danger' ||
       a.state === 'snapped') ? 'startled' : 'watch';
  a.slack = o ? (o.kind === 'caught' ? 0 : 1)
    : L.clamp((Math.max(f.safeLo, 12) - f.tension) / Math.max(10, f.safeLo), 0, 1);
  /* dịch/ngả người theo lực, lò xo có giảm chấn quanh hai chân */
  var pull = L.clamp(f.tension / 100, 0, 1.1);
  var tx = ({ hook:-14, pullLight:-7 - pull * 7, pullHard:-16 - pull * 12 * a.amp,
              yanked:(20 + pull * 16) * a.amp, balance:-2, danger:-22 * a.amp,
              win:2 })[a.pose] || 0;
  if (a.state === 'snapped') tx = -26;
  a.vx += ((tx - a.offsetX) * 115 - a.vx * 14.5) * dt;
  a.offsetX = L.clamp(a.offsetX + a.vx * dt, -46, 58);
  var ty = a.pose === 'pullHard' || a.pose === 'danger' ? 6 : a.pose === 'yanked' ? 4
    : a.pose === 'win' ? -Math.abs(Math.sin(t * 9)) * 7 : 0;
  var trot = ({ hook:-0.045, pullLight:-0.022, pullHard:-0.045, yanked:0.058 * a.amp,
                balance:0.006, danger:-0.055, win:-0.012 })[a.pose] || 0;
  var tsq = a.pose === 'pullHard' || a.pose === 'danger' ? 0.982
    : a.pose === 'yanked' ? 0.99 : a.pose === 'win' ? 1.012 : 1;
  var k = 1 - Math.exp(-dt * 9);
  a.offsetY += (ty - a.offsetY) * k; a.rot += (trot - a.rot) * k; a.squash += (tsq - a.squash) * k;
  var shaking = !o && (f.struggling || a.state === 'danger');
  a.shake = shaking ? { x: Math.sin(t * 47) * 1.9 * a.amp, y: Math.cos(t * 39) * 1.3 * a.amp }
                    : { x: 0, y: 0 };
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
  return { state: a.state, pose: a.pose, cat: a.cat, cranking: a.cranking,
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
  return { state: pf.state, pose: pf.pose, cat: pf.cat, cranking: false,
    offsetX: mix(pf.from.offsetX, pf.pose === 'win' ? 2 : pf.state === 'snapped' ? -10 : -2),
    offsetY: pf.pose === 'win' ? -Math.abs(Math.sin(T * 7)) * 6 : mix(pf.from.offsetY, 0),
    rot: mix(pf.from.rot, pf.pose === 'win' ? -0.012 : 0.006),
    squash: mix(pf.from.squash, pf.pose === 'win' ? 1.012 : 1),
    shake: { x: 0, y: 0 }, slack: pf.pose === 'win' ? 0 : 1, amp: 1, surge: 0,
    cycle: 0, transitions: 0, fishPos: null, bobber: null,
    tension: null, progress: null, struggling: null, postFight: true };
}
function fightAssets() {
  return typeof A.fightAssetsState === 'function' ? A.fightAssetsState() : null;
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
      : ph === 'bite' ? (fishing.timer < 0.55 ? 'startled' : 'watch')
      : ph === 'waiting' && fishing.nibble ? 'watch' : null,
    castU: ph === 'casting' ? Math.min(1, fishing.timer) : 0,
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
    var dip = ph === 'bite' ? 16 + Math.sin(T * 22) * 7
      : fishing.nibble > 0 ? Math.sin(T * 18) * 6 + 5 : Math.sin(T * 2.6 + fishing.bobber.x * 0.04) * 4;
    v.bobber = { x: fishing.bobber.x,
      y: ph === 'casting' ? fishing.bobber.y : WATER_Y + 4 + dip,
      ripple: ph !== 'casting', bite: ph === 'bite' };
  }
  return v;
}
function drawFishScreen() {
  ensureAmbient();
  var e = env(), loc = L.LOCATIONS[S.loc];
  var v = sceneView();
  A.drawScene(c, v);
  /* cá giằng co + dây + phao vẽ trong art.js theo v.fightFish (một hệ nối dây) */
  /* chạm mèo */
  if (v._catPos) buttons.push({ x:v._catPos.x - 62, y:v._catPos.y - 80, w:130, h:170, label:'Vuốt mèo', o:{},
    cb: function () {
      var gained = L.petCat(S, Date.now());
      catHappyUntil = T + 2.2; hearts(v._catPos.x, v._catPos.y - 60); SND.play('meow');
      toast(gained ? 'Mochi thích lắm! Thân thiết ' + S.cat.bond + '/100'
                   : 'Mochi kêu meo meo (thân thiết ' + S.cat.bond + '/100)');
      save();
    } });
  /* thẻ địa điểm + thời tiết: biển gỗ */
  A.texture(c, 'wood-dark-teal', 16, HUD_H + 14, 308, 78, 22, 'rgba(5,28,38,.25)');
  c.strokeStyle = '#7a5a36'; c.lineWidth = 3.2; A.rr(c, 17.5, HUD_H + 15.5, 305, 75, 21); c.stroke();
  c.strokeStyle = 'rgba(240,215,170,.65)'; c.lineWidth = 1.8; A.rr(c, 22, HUD_H + 20, 296, 66, 18); c.stroke();
  A.item(c, 'pond-sign', 58, HUD_H + 53, 72, 72, { shadow: true });
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 4; c.shadowOffsetY = 2;
  fitTxt(loc.name, 100, HUD_H + 41, 29, '#fff3d9', 'left', 212, 900); c.restore();
  txt('Chạm để đổi nơi câu ›', 100, HUD_H + 72, 19, 'rgba(225,244,238,.85)', 'left', 700);
  buttons.push({ x:16, y:HUD_H + 14, w:308, h:78, label:'Đổi địa điểm', o:{},
    cb: function () { if (fishing.phase === 'idle') modal = { type:'locations' }; } });
  var wIcon = e.weather === 'mua' ? 'rain' : e.weather === 'may' ? 'cloud' : e.night ? 'moon' : 'sun';
  var wName = e.weather === 'mua' ? 'Mưa rào' : e.weather === 'may' ? 'Nhiều mây'
    : e.night ? 'Trời quang' : 'Nắng đẹp';
  var clock = e.night ? 'Đêm' : e.dusk ? 'Chiều tà' : 'Ban ngày';
  A.texture(c, 'wood-dark-teal', 452, HUD_H + 14, 252, 78, 22, 'rgba(5,28,38,.25)');
  c.strokeStyle = '#7a5a36'; c.lineWidth = 3.2; A.rr(c, 453.5, HUD_H + 15.5, 249, 75, 21); c.stroke();
  c.strokeStyle = 'rgba(240,215,170,.65)'; c.lineWidth = 1.8; A.rr(c, 458, HUD_H + 20, 240, 66, 18); c.stroke();
  A.icon(c, wIcon, 494, HUD_H + 53, 68, { shadow: true });
  if (e.dusk) A.icon(c, 'sunset', 530, HUD_H + 70, 36);
  fitTxt(wName, 536, HUD_H + 41, 26, '#fff3d9', 'left', 158, 900);
  fitTxt(clock + (e.night ? ' · cá đêm ra' : ''), 536, HUD_H + 72, 19, 'rgba(225,244,238,.85)', 'left', 160, 700);
  if (e.event) {
    var info = L.EVENT_INFO[e.event], pulse = 1 + Math.sin(T * 5) * 0.02;
    c.save(); c.translate(W / 2, HUD_H + 130); c.scale(pulse, pulse);
    A.texture(c, 'wood-dark-teal', -262, -32, 524, 66, 33,
      e.event === 'muaca' ? 'rgba(10,90,150,.45)' : 'rgba(70,45,140,.5)');
    c.strokeStyle = '#e8c47a'; c.lineWidth = 3; A.rr(c, -262, -32, 524, 66, 33); c.stroke();
    A.icon(c, e.event === 'muaca' ? 'fish-rain' : 'full-moon', -230, 1, 54, { shadow: true });
    fitTxt(info.name + ' ' + info.desc, 30, 2, 23, '#fff3d9', 'center', 436, 900);
    c.restore();
  }
  if (fishing.phase === 'bite') {
    var bx = fishing.bobber.x, by = HUD_H + 824 * 0.52 - 86 + Math.sin(T * 16) * 8;
    var bglow = c.createRadialGradient(bx, by, 4, bx, by, 78);
    bglow.addColorStop(0, 'rgba(255,90,70,.55)'); bglow.addColorStop(1, 'rgba(255,90,70,0)');
    c.fillStyle = bglow; c.fillRect(bx - 80, by - 80, 160, 160);
    A.icon(c, 'bite-exclaim', bx, by, 96 + Math.sin(T * 16) * 8, { shadow: true });
  }
  drawFishControls(e);
}

function chip(x, y, w, label, sub, iconPath) {
  panel(x, y, w, 70, 18);
  var tx = x + w / 2;
  if (iconPath) { A.drawImg(c, iconPath, x + 38, y + 35, 66, 66, { shadow: true }); tx = x + 74 + (w - 80) / 2; }
  fitTxt(label, tx, y + 23, 22, INK, 'center', w - (iconPath ? 86 : 14), 900);
  fitTxt(sub, tx, y + 50, 18, MUTED, 'center', w - (iconPath ? 86 : 14), 700);
}
/* ================================================================
   V5 — ĐỒNG HỒ KÉO CÁ (thay dải màu phẳng v4)
   Một cụm duy nhất trong vùng y=928..1152: bảng gỗ sáng + mặt giấy kem,
   nẹp/đinh tán đồng thau, rãnh lõm sơn 4 vùng theo safeLo/safeHi/92 THẬT,
   kim là phao painted + kim kim loại, đường nước "cá về bờ" có cá thật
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
  var status = { loose: 'Dây lỏng — giữ kéo',
                 good: pointer.held ? 'Kéo tốt!' : 'Vùng tốt — giữ kéo',
                 struggle: 'Cá giãy — NHẢ ra!', high: 'Hơi căng — nhả bớt',
                 danger: 'SẮP ĐỨT — nhả ngay!' }[state];
  var ink = { loose:'#2d5f7d', good:'#0a6e61', struggle:'#b45a08',
              high:'#a86a06', danger:'#b92c1e' }[state];
  var stateIcon = { loose:'items/upgrade-line', good:'icons/splash',
                    struggle:'icons/warning', high:'icons/warning',
                    danger:'icons/warning' }[state];
  /* nút luôn chứa 'KÉO' để người chơi tự động trong test cũ tìm thấy */
  var btnLabel = state === 'danger' ? 'NHẢ KÉO NGAY!'
    : state === 'struggle' ? 'NHẢ KÉO RA!'
    : state === 'high' ? 'NHẢ BỚT KÉO'
    : pointer.held ? 'ĐANG KÉO...' : 'GIỮ ĐỂ KÉO CÁ';
  var gx = 78, gw = 564, gy = y + 54, gh = 36, markerR = 30;
  var scaleX = gx + markerR, scaleW = gw - markerR * 2;
  var mx = scaleX + scaleW * ten / 100;
  var tx = 78, tw = 564, ty = y + 105, fishR = 39;
  var fishX = tx + fishR + (tw - fishR * 2) * prog / 100;
  var shakeX = state === 'danger' ? Math.sin(T * 46) * 2.4 : 0;
  var shakeY = state === 'danger' ? Math.cos(T * 39) * 1.3 : 0;
  /* tọa độ GỐC (rung sắp đứt dịch cả bảng+rãnh+kim cùng nhau nên kim vẫn
     trong rãnh); test chứng minh markerX±markerR nằm trong x..x+w */
  lastGaugeLayout = { x: gx, y: gy, w: gw, h: gh, scaleX: scaleX, scaleW: scaleW,
    markerX: mx, markerR: markerR, tension: f.tension, progress: f.progress,
    state: state, status: status, safeLo: f.safeLo, safeHi: f.safeHi, snapAt: 92,
    trackX: tx, trackY: ty, trackW: tw, fishX: fishX, fishR: fishR,
    shakeX: shakeX, shakeY: shakeY, buttonLabel: btnLabel,
    panel: { x: 10, y: y + 5, w: 700, h: 136 },
    button: { x: 56, y: y + 148, w: 608, h: 70 } };

  c.save(); c.translate(shakeX, shakeY);
  /* bảng gỗ + mặt giấy + nẹp đồng thau + đinh tán */
  c.save(); c.shadowColor = 'rgba(5,22,32,.55)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
  c.fillStyle = '#6e5233'; A.rr(c, 10, y + 5, 700, 136, 22); c.fill(); c.restore();
  A.texture(c, 'wood-light', 10, y + 5, 700, 136, 22, 'rgba(96,62,28,.22)');
  c.strokeStyle = '#5d4225'; c.lineWidth = 3.5; A.rr(c, 11.5, y + 6.5, 697, 133, 21); c.stroke();
  A.texture(c, 'paper-cream', 20, y + 13, 680, 120, 16);
  c.save(); A.rr(c, 20, y + 13, 680, 120, 16); c.clip();
  var face = c.createLinearGradient(0, y + 13, 0, y + 133);
  face.addColorStop(0, 'rgba(255,255,255,.36)'); face.addColorStop(0.3, 'rgba(255,255,255,0)');
  face.addColorStop(1, 'rgba(140,100,55,.16)');
  c.fillStyle = face; c.fillRect(20, y + 13, 680, 120); c.restore();
  c.strokeStyle = 'rgba(122,90,54,.85)'; c.lineWidth = 2.4; A.rr(c, 21, y + 14, 678, 118, 15); c.stroke();
  c.strokeStyle = state === 'danger'
      ? 'rgba(220,55,35,' + (0.55 + Math.sin(T * 13) * 0.35) + ')'
      : state === 'struggle' ? 'rgba(217,122,22,.85)' : 'rgba(201,151,63,.75)';
  c.lineWidth = state === 'danger' || state === 'struggle' ? 4 : 2;
  A.rr(c, 14, y + 9, 692, 128, 19); c.stroke();
  [[26, y + 21], [694, y + 21], [26, y + 125], [694, y + 125]].forEach(function (n) {
    A.circ(c, n[0], n[1], 5, '#8a6a35'); A.circ(c, n[0] - 1.4, n[1] - 1.4, 2.1, '#f0d79a');
  });

  /* hàng trạng thái: một dòng duy nhất, icon painted + thẻ tiến độ bờ */
  var med = c.createRadialGradient(50, y + 22, 3, 58, y + 30, 24);
  med.addColorStop(0, '#f4dc9e'); med.addColorStop(0.65, '#c9973f'); med.addColorStop(1, '#8a6a35');
  c.fillStyle = med; c.beginPath(); c.arc(58, y + 30, 22, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#6e5233'; c.lineWidth = 2.4; c.stroke();
  A.drawImg(c, stateIcon, 58, y + 30, 40, 40, { shadow: true });
  fitTxt(status, 90, y + 31, 29, ink, 'left', 438, 900);
  A.texture(c, 'wood-dark-teal', 544, y + 12, 144, 36, 18, 'rgba(5,28,38,.25)');
  c.strokeStyle = '#c9973f'; c.lineWidth = 2.2; A.rr(c, 545, y + 13, 142, 34, 17); c.stroke();
  A.icon(c, 'fish', 572, y + 30, 38);
  fitTxt('Bờ ' + Math.round(prog) + '%', 596, y + 31, 24, '#ffe79a', 'left', 84, 900);

  /* rãnh lực căng lõm: sơn trầm có vân giấy, phần đã căng sáng lên tới kim */
  txt('LỎNG', 46, gy + gh / 2 + 1, 17, '#2d5f7d', 'center', 900);
  txt('ĐỨT', 676, gy + gh / 2 + 1, 17, '#b92c1e', 'center', 900);
  c.save(); A.rr(c, gx, gy, gw, gh, 16); c.clip();
  c.fillStyle = '#3a2c1e'; c.fillRect(gx, gy, gw, gh);        /* hai đầu rãnh gỗ tối */
  [[0, f.safeLo, '#35719b'], [f.safeLo, f.safeHi, '#17976a'],
   [f.safeHi, 92, '#e0951c'], [92, 100, '#d13a28']].forEach(function (z) {
    if (z[1] <= z[0]) return;    /* safeHi có thể >= 92: bỏ vùng vàng, đỏ vẽ đè đúng 92-100 */
    var zg = c.createLinearGradient(0, gy, 0, gy + gh);
    zg.addColorStop(0, A.shade(z[2], 1.14)); zg.addColorStop(0.5, z[2]);
    zg.addColorStop(1, A.shade(z[2], 0.74));
    c.fillStyle = zg;
    c.fillRect(scaleX + scaleW * z[0] / 100, gy, scaleW * (z[1] - z[0]) / 100 + 1, gh);
  });
  c.globalAlpha = 0.09; A.texture(c, 'paper-cream', gx, gy, gw, gh, 16); c.globalAlpha = 1;
  for (var i = 0; i < 46; i++) {                                /* vệt sơn xác định, không nhấp nháy */
    c.globalAlpha = 0.04 + A.hash(i * 3) * 0.06;
    c.fillStyle = i % 2 ? '#ffffff' : '#2a1c0e';
    c.beginPath();
    c.ellipse(gx + 12 + A.hash(i * 13) * (gw - 24), gy + 5 + A.hash(i * 7) * (gh - 10),
      5 + A.hash(i) * 13, 1.6 + A.hash(i * 5) * 2, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  if (ten > 0) {                                                /* dây đã căng: sáng + lõi phát sáng */
    c.fillStyle = state === 'danger' ? 'rgba(255,120,85,.18)' : 'rgba(255,238,180,.16)';
    c.fillRect(scaleX, gy, mx - scaleX, gh);
    c.save();
    c.shadowColor = state === 'danger' ? '#ff4b3e' : state === 'struggle' ? '#f2a541' : '#ffe79a';
    c.shadowBlur = 11; c.strokeStyle = '#fff3cf'; c.lineWidth = 4.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(scaleX, gy + gh / 2); c.lineTo(mx, gy + gh / 2); c.stroke();
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(scaleX, gy + gh / 2); c.lineTo(mx, gy + gh / 2); c.stroke();
  }
  var inset = c.createLinearGradient(0, gy, 0, gy + gh);       /* bóng trong của rãnh lõm */
  inset.addColorStop(0, 'rgba(30,18,8,.36)'); inset.addColorStop(0.32, 'rgba(30,18,8,0)');
  inset.addColorStop(0.82, 'rgba(255,245,215,0)'); inset.addColorStop(1, 'rgba(255,245,215,.22)');
  c.fillStyle = inset; c.fillRect(gx, gy, gw, gh);
  c.strokeStyle = 'rgba(255,246,220,.60)'; c.lineWidth = 2; c.lineCap = 'round';
  for (i = 1; i < 10; i++) {                                    /* vạch chia mỗi 10 */
    var vx = scaleX + scaleW * i / 10;
    c.beginPath(); c.moveTo(vx, gy + 3); c.lineTo(vx, gy + 9); c.stroke();
    c.beginPath(); c.moveTo(vx, gy + gh - 9); c.lineTo(vx, gy + gh - 3); c.stroke();
  }
  [f.safeLo, f.safeHi, 92].forEach(function (b) {               /* nẹp đồng ở biên vùng thật */
    var bx2 = scaleX + scaleW * L.clamp(b, 0, 100) / 100;
    c.fillStyle = 'rgba(42,28,14,.85)'; c.fillRect(bx2 - 2.6, gy, 5.2, gh);
    c.fillStyle = '#e8c47a'; c.fillRect(bx2 - 1.2, gy, 2.4, gh);
  });
  c.restore();
  c.strokeStyle = '#4a3520'; c.lineWidth = 3.5; A.rr(c, gx + 1, gy + 1, gw - 2, gh - 2, 15); c.stroke();
  c.strokeStyle = 'rgba(232,196,122,.8)'; c.lineWidth = 1.8; A.rr(c, gx + 4, gy + 4, gw - 8, gh - 8, 12); c.stroke();
  [f.safeLo, f.safeHi, 92].forEach(function (b) {
    var bx2 = scaleX + scaleW * L.clamp(b, 0, 100) / 100;
    A.circ(c, bx2, gy, 4.2, '#8a6a35'); A.circ(c, bx2 - 1.2, gy - 1.2, 1.8, '#f0d79a');
  });
  /* kim: vạch kim loại xuyên rãnh + phao painted to rõ, luôn trọn trong rãnh */
  if (state === 'danger' || state === 'struggle') {
    var glow = c.createRadialGradient(mx, gy + gh / 2, 4, mx, gy + gh / 2, 52);
    glow.addColorStop(0, state === 'danger' ? 'rgba(255,70,45,.55)' : 'rgba(242,165,65,.45)');
    glow.addColorStop(1, 'rgba(255,70,45,0)');
    c.fillStyle = glow; c.fillRect(mx - 54, gy + gh / 2 - 54, 108, 108);
  }
  c.save(); c.shadowColor = 'rgba(30,18,8,.5)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
  c.fillStyle = '#3d2c18'; A.rr(c, mx - 4.5, gy - 8, 9, gh + 16, 4.5); c.fill(); c.restore();
  var needle = c.createLinearGradient(mx - 3, 0, mx + 3, 0);
  needle.addColorStop(0, '#8a6a35'); needle.addColorStop(0.5, '#f4dc9e'); needle.addColorStop(1, '#8a6a35');
  c.fillStyle = needle; A.rr(c, mx - 2.6, gy - 8, 5.2, gh + 16, 2.6); c.fill();
  A.item(c, 'bobber', mx, gy + gh / 2, markerR * 2, markerR * 2, { shadow: true });

  /* đường nước cá về bờ: sóng + cá thật của lượt này bơi tới giỏ */
  A.icon(c, 'splash', 46, ty + 10, 40);
  c.save(); A.rr(c, tx, ty, tw, 20, 10); c.clip();
  var water = c.createLinearGradient(0, ty, 0, ty + 20);
  water.addColorStop(0, '#1d6a82'); water.addColorStop(1, '#0f4156');
  c.fillStyle = water; c.fillRect(tx, ty, tw, 20);
  if (prog > 0) {
    var done = c.createLinearGradient(0, ty, 0, ty + 20);
    done.addColorStop(0, '#3ec9b8'); done.addColorStop(1, '#17807e');
    c.fillStyle = done; c.fillRect(tx, ty, fishX - tx, 20);
  }
  [0, 1].forEach(function (row) {
    c.strokeStyle = row ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.55)';
    c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
    for (var wx = 0; wx <= tw; wx += 8) {
      var wy = ty + 6 + row * 7 + Math.sin(wx * 0.055 + T * 3.2 + row * 2.1) * 2.4;
      if (wx === 0) c.moveTo(tx + wx, wy); else c.lineTo(tx + wx, wy);
    }
    c.stroke();
  });
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.4;
  for (i = 0; i < 14; i++) {
    var bubX = tx + 16 + A.hash(i * 11) * Math.max(20, fishX - tx - 20);
    if (bubX < fishX) { c.beginPath();
      c.arc(bubX, ty + 4 + A.hash(i * 7) * 10, 1.6 + A.hash(i) * 2.4, 0, Math.PI * 2); c.stroke(); }
  }
  var tinset = c.createLinearGradient(0, ty, 0, ty + 20);
  tinset.addColorStop(0, 'rgba(8,30,44,.5)'); tinset.addColorStop(0.4, 'rgba(8,30,44,0)');
  tinset.addColorStop(1, 'rgba(255,245,215,.16)');
  c.fillStyle = tinset; c.fillRect(tx, ty, tw, 20);
  c.restore();
  c.strokeStyle = '#4a3520'; c.lineWidth = 3; A.rr(c, tx + 1, ty + 1, tw - 2, 18, 9); c.stroke();
  c.strokeStyle = 'rgba(232,196,122,.75)'; c.lineWidth = 1.6; A.rr(c, tx + 3.5, ty + 3.5, tw - 7, 13, 7); c.stroke();
  A.drawFish(c, L.SPECIES_BY_ID[f.fish.sp], f.fish.variant, fishX, ty + 10, fishR * 2, 1, T,
    { maxH: 40, phase: 1.2 });
  A.drawImg(c, 'prop-basket', 674, ty + 9, 50, 50, { shadow: true });
  c.restore();                                                  /* hết rung: nút đứng yên để bấm */

  var hold = btn(56, y + 148, 608, 70, btnLabel, null,
    { color: state === 'danger' ? '#c73325'
           : state === 'struggle' || state === 'high' ? '#d97a16'
           : pointer.held ? '#e08a12' : CORAL,
      size: 33,
      icon: state === 'danger' || state === 'struggle' || state === 'high'
        ? 'icons/warning' : 'icons/nav-fish',
      iconSize: 64 });
  hold.o.holdZone = true;
}
function drawFishControls(e) {
  var y = HUD_H + 824;
  A.texture(c, 'wood-dark-teal', 0, y, W, NAV_Y - y, 0, 'rgba(5,28,38,.30)');
  c.fillStyle = '#c9973f'; c.fillRect(0, y, W, 4);
  var rod = L.rodOf(S), bait = L.baitOf(S);
  if (fishing.phase === 'outro' && fishing.outro) {
    var okind = fishing.outro.kind;
    A.icon(c, okind === 'caught' ? 'splash' : 'warning', 64, y + 112, 76, { shadow: true });
    txt(okind === 'caught' ? 'Kéo lên nào...!' : okind === 'snapped' ? 'Đứt dây rồi!' : 'Cá thoát mất...',
      W / 2 + 30, y + 112, 38, okind === 'caught' ? '#7ff0d8' : '#ffb59d', 'center', 900);
    return;   /* khóa input trong outro ngắn, không nút giữ/đổi mồi */
  }
  if (fishing.phase === 'fight' && fishing.fight) { drawFightGauge(fishing.fight, y); return; }
  chip(20, y + 12, 252, rod.name, 'Lực x' + L.gear(S).power.toFixed(2) + ' · hiếm +' + Math.round(L.gear(S).rare * 100) + '%', 'items/rod-' + rod.id);
  chip(284, y + 12, 216, bait.name,
    bait.pack ? 'Còn ' + (S.baits[bait.id] || 0) + ' mồi' : 'Mồi miễn phí', 'items/bait-' + bait.id);
  buttons.push({ x:284, y:y + 14, w:216, h:66, label:'Đổi mồi', o:{}, cb: cycleBait });
  chip(512, y + 12, 188, 'Giỏ ' + S.basket.length + '/' + L.basketCap(S.upgrades.basket),
    S.nets[S.loc] ? 'Lưới: ' + S.nets[S.loc].fish.length + ' cá' : 'Chưa đặt lưới',
    S.nets[S.loc] ? 'icons/net' : 'icons/nav-basket');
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
    A.icon(c, 'star-exp', px + pw * 0.82, py + 18, 44, { shadow: true });
    var mx2 = px + pw * fishing.power;
    c.fillStyle = '#ffffff'; A.rr(c, mx2 - 8, py - 12, 16, 60, 8); c.fill();
    c.strokeStyle = '#173a4a'; c.lineWidth = 3; A.rr(c, mx2 - 8, py - 12, 16, 60, 8); c.stroke();
  }
  var labels = {
    idle: ['GIỮ RỒI THẢ ĐỂ QUĂNG CẦN', TEAL, 'icons/nav-fish'],
    power: ['THẢ TAY ĐỂ QUĂNG!', '#e08a12', 'icons/star-exp'],
    casting: ['Đang quăng...', '#33566e', 'icons/splash'],
    waiting: ['Chờ cá cắn... chạm để thu cần', '#33566e', 'icons/clock'],
    bite: ['CÁ CẮN RỒI — GIẬT CẦN!', '#e83a3a', 'icons/bite-exclaim']
  };
  var cur = labels[fishing.phase] || labels.idle;
  var bigY = fishing.phase === 'power' ? y + 184 : y + 102;
  var big = btn(60, bigY, W - 120, fishing.phase === 'power' ? 40 : 92, cur[0], fishButtonTap,
    { color: cur[1], size: fishing.phase === 'bite' ? 35 : 30, icon: cur[2], iconSize: fishing.phase === 'power' ? 38 : 76 });
  big.o.fishButton = true;
  if (fishing.phase === 'idle')
    txt(S.cat.bond >= 10 ? 'Mochi ngồi cạnh, may mắn +' + Math.round(S.cat.bond / 10) + '% · chạm vào mèo để vuốt'
                         : 'Mẹo: quăng trúng vùng vàng thì cá cắn nhanh và hiếm hơn',
      W / 2, y + 216, 20, 'rgba(255,255,255,.72)', 'center', 700);
  else if (fishing.phase === 'waiting')
    txt('Phao nhấp là cá đang rỉa mồi, chờ dấu chấm than rồi giật ngay', W / 2, y + 216, 20,
      'rgba(255,255,255,.72)', 'center', 700);
}
function cycleBait() {
  var owned = L.BAITS.filter(function (b) { return !b.pack || (S.baits[b.id] || 0) > 0; });
  var i = owned.findIndex(function (b) { return b.id === S.bait; });
  S.bait = owned[(i + 1) % owned.length].id;
  toast('Đã đổi mồi: ' + L.baitOf(S).name); SND.play('tap'); save();
}
function netQuickAction() {
  var net = S.nets[S.loc];
  if (!net) {
    if (L.placeNet(S, S.loc, Date.now())) { toast('Đã đặt lưới ở ' + L.LOCATIONS[S.loc].name + ' — cá tự vào lưới theo thời gian'); SND.play('splash'); }
    else toast('Hết lưới (' + L.netsPlaced(S) + '/' + L.netsOwned(S) + ') — mua thêm ở Shop › Nâng cấp');
  } else if (net.fish.length) {
    var r = L.collectNet(S, S.loc);
    toast('Thu lưới: ' + r.n + ' cá vào giỏ' + (r.coins ? ', giỏ đầy nên bán bớt +' + fmt(r.coins) + ' xu' : ''));
    SND.play('coins');
  } else toast('Lưới đang chờ cá... khoảng 12 phút một con');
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
  if (L.basketFull(S)) { toast('Giỏ đầy rồi! Bán cá hoặc nâng giỏ đã nhé'); return false; }
  /* V5 gate tải: chưa đủ 9/9 sprite giằng co thì chưa cho quăng, để lúc cá
     cắn/kéo không bao giờ phải mượn sprite ngồi. Chỉ chặn đúng lượt quăng
     này (màn khác chơi bình thường, SHOT đặt fight trực tiếp nên không bị
     chặn); tải xong người chơi chạm lại là quăng được ngay. */
  if (!SHOT) {
    var st = fightAssets();
    if (st && !st.allReady) {
      if (typeof A.preloadFight === 'function') A.preloadFight();
      if (T - lastGateToast > 1.6) {          /* không spam toast mỗi chạm */
        lastGateToast = T;
        toast('Đang tải nhân vật... ' + (st.ready || 0) + '/' + (st.total || 9));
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
    var isNew = L.recordCatch(S, res.fish);
    L.addToBasket(S, res.fish);
    ups = L.addExp(S, res.fish.exp);
    m = { type:'catch', fish: res.fish, isNew: isNew, at: T };
  } else if (res.type === 'treasure') {
    S.stats.treasure++; L.addCoins(S, res.coins); ups = L.addExp(S, res.exp);
    m = { type:'treasure', coins: res.coins, at: T };
  } else {
    S.stats.trash++; L.addCoins(S, res.coins); ups = L.addExp(S, res.exp);
    m = { type:'trash', name: res.name, coins: res.coins, at: T };
  }
  return { modal: m, ups: ups };
}
function catchSound(res) {
  SND.play(res.type === 'fish'
    ? (L.SPECIES_BY_ID[res.fish.sp].rarity >= 2 || res.fish.variant ? 'rare' : 'catch')
    : res.type === 'treasure' ? 'coins' : 'splash');
}
function finishCatch(res) {           /* kho báu/rác: không có giằng co, hiện ngay */
  var a = applyCatch(res);
  resetFishing(); modal = a.modal; modal.at = T; catchSound(res);
  charHappyUntil = T + 6; catHappyUntil = T + 3;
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
    S.stats.snapped++; SND.play('snap'); burst(FA.fish.x, WATER_Y, 'drop', 20);
    if (navigator.vibrate) navigator.vibrate(70);
  } else { S.stats.escaped++; SND.play('escape'); }
  save(true);
  stepFightAnimator(FA, fightCtx(), 0.001);
}
function finishOutro() {
  var o = fishing.outro, res = fishing.result;
  var carry = { offsetX: FA.offsetX, offsetY: FA.offsetY, rot: FA.rot, squash: FA.squash };
  resetFishing();                              /* xóa postFight cũ, đặt mới ở dưới */
  if (!o) return;
  if (o.kind === 'caught' && o.pending) {
    modal = o.pending.modal; modal.at = T; catchSound(res);
    charHappyUntil = T + 6; catHappyUntil = T + 3;
    /* đứng giơ cần sau popup cho tới khi popup đóng (mọi nút đóng đều được) */
    postFight = { pose:'win', state:'win', cat:'happy', modal:true,
                  t0:T, until:T + 86400, from:carry };
    if (o.pending.ups) levelUpToast();
  } else if (o.kind === 'snapped') {
    postFight = { pose:'balance', state:'snapped', cat:'startled', modal:false,
                  t0:T, until:T + 1.2, from:carry };
    toast('Đứt dây! Cá to quá — nhả tay khi cá giãy, hoặc nâng dây/cần');
  } else if (o.kind === 'escaped') {
    postFight = { pose:'balance', state:'escaped', cat:'watch', modal:false,
                  t0:T, until:T + 1.0, from:carry };
    toast('Dây lỏng quá lâu, cá thoát mất rồi');
  }
  save(true);
}
function levelUpToast() {
  SND.play('level');
  var unlocked = L.LOCATIONS.filter(function (l) { return l.level === S.level; })[0];
  toast('Lên cấp ' + S.level + '!' + (unlocked ? ' Mở khóa ' + unlocked.name : ' ' + L.titleOf(S)), '#0a6e61');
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
      if (f.quality === 1) toast('Quăng trúng vùng vàng!');
    }
  } else if (f.phase === 'waiting') {
    f.timer += dt;
    f.nibble = (f.timer > f.biteAt - 1.1 && f.timer < f.biteAt) || Math.sin(f.timer * 2.1) > 0.93 ? 1 : 0;
    if (f.timer >= f.biteAt) { f.phase = 'bite'; f.timer = 0; SND.play('bite');
      burst(f.bobber.x, HUD_H + 824 * 0.52, 'drop', 18); if (navigator.vibrate) navigator.vibrate(60); }
  } else if (f.phase === 'bite') {
    f.timer += dt;
    if (f.timer > 1.6) { resetFishing(); S.stats.escaped++; toast('Cá cắn rồi chạy mất... giật nhanh hơn nhé'); SND.play('escape'); save(); }
  } else if (f.phase === 'fight' && f.fight) {
    L.stepFight(f.fight, dt, pointer.held);
    reelTimer -= dt;
    if (pointer.held && reelTimer <= 0) { SND.play('reel'); reelTimer = 0.16; }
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
  c.save(); A.rr(c, x, y, w, h, 18); c.clip();
  var img = locId ? A.asset(locId) : null;
  if (img) { A.drawCover(c, img, x, y - h * 0.35, w, h * 1.9, 0.72); }
  else { c.fillStyle = A.grad(c, y, y + h, '#4fc3d9', '#146a8c'); c.fillRect(x, y, w, h); }
  c.fillStyle = dark ? 'rgba(18,45,70,.52)' : 'rgba(10,95,125,.34)'; c.fillRect(x, y, w, h);
  c.globalAlpha = 0.16; c.fillStyle = '#fff';
  for (var i = 0; i < 5; i++) {
    var rx = x + 14 + i * w / 4.4 + Math.sin(T * 0.6 + i) * 8;
    c.beginPath(); c.moveTo(rx, y); c.lineTo(rx + 18, y); c.lineTo(rx + 48, y + h); c.lineTo(rx + 18, y + h); c.closePath(); c.fill();
  }
  c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2;
  for (i = 0; i < 9; i++) {
    c.beginPath();
    c.arc(x + 16 + A.hash(i * 13) * (w - 32), y + h - ((T * 26 + A.hash(i * 7) * h) % h),
      2.5 + A.hash(i) * 4.5, 0, 7);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = 'rgba(74,52,28,.75)'; c.lineWidth = 3; A.rr(c, x + 1, y + 1, w - 2, h - 2, 18); c.stroke();
  c.strokeStyle = 'rgba(220,245,250,.8)'; c.lineWidth = 1.8; A.rr(c, x + 5, y + 5, w - 10, h - 10, 15); c.stroke();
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
  fitTxt((f.name ? f.name + ' · ' : '') + sp.name, x + 232, y + 34, 29, INK, 'left', w - 252, 900);
  rarityPill(sp, f.variant, x + 232, y + 73);
  A.icon(c, 'ruler', x + 252, y + 104, 42);
  txt(f.size + ' cm', x + 280, y + 104, 22, MUTED, 'left', 800);
  A.icon(c, 'scale', x + 386, y + 102, 42);
  txt(f.kg + ' kg', x + 414, y + 104, 22, MUTED, 'left', 800);
  if (extra) { A.icon(c, 'sprout', x + 522, y + 102, 40);
    txt(extra, x + 548, y + 104, 22, TEAL_D, 'left', 900); }
  return sp;
}
function drawBasket() {
  screenBg();
  heading('Giỏ Cá', 'Bán lấy xu, thả vào bể nuôi, hoặc thả về nước (+3 EXP)', 'nav-basket');
  var cap = L.basketCap(S.upgrades.basket);
  panel(20, HUD_H + 104, W - 40, 84, 22);
  txt(S.basket.length + '/' + cap + ' con', 46, HUD_H + 136, 28, INK, 'left', 900);
  bar(46, HUD_H + 158, 250, 16, S.basket.length / cap, S.basket.length >= cap ? '#e83a3a' : TEAL);
  var total = S.basket.reduce(function (a, f) { return a + L.sellPrice(S, f); }, 0);
  btn(330, HUD_H + 118, 370, 62, 'Bán hết · ' + fmt(total) + ' xu', function () {
    var r = L.sellAll(S); SND.play('coins');
    toast('Đã bán ' + r.n + ' cá, nhận ' + fmt(r.coins) + ' xu'); save(true);
  }, { color: '#e09a12', disabled: !S.basket.length, size: 27, icon:'icons/coin-pouch', iconSize:56 });
  if (!S.basket.length) {
    panel(60, 430, W - 120, 300, 30);
    A.drawAnchored(c, 'prop-basket', W / 2 - 60, 566, 128, 0.5, 1.0); A.drawCat(c, W / 2 + 92, 566, 0.95, T, false);
    txt('Giỏ đang trống', W / 2, 606, 34, INK, 'center', 900);
    txt('Ra bờ nước câu vài con nào!', W / 2, 650, 24, MUTED, 'center', 700);
    btn(200, 680, 320, 0 + 0, '', null, { invisible: true });
    return;
  }
  var pg = pageSlice(S.basket, ui.basketPage, 4); ui.basketPage = pg.page;
  pg.items.forEach(function (f, i) {
    var idx = pg.start + i, y = HUD_H + 204 + i * 192;
    fishCard(f, 20, y, W - 40, 178);
    A.icon(c, 'coin', 256, y + 142, 42); txt(fmt(L.sellPrice(S, f)) + ' xu', 282, y + 142, 24, '#a8720a', 'left', 900);
    btn(400, y + 114, 92, 58, 'Bán', function () {
      var p = L.sellBasketAt(S, idx); SND.play('coins'); toast('+' + fmt(p) + ' xu'); save();
    }, { color: '#e09a12', size: 24 });
    btn(502, y + 114, 92, 58, 'Vào bể', function () {
      if (L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể'); }
      else toast('Bể đầy rồi (' + L.tankCap(S.tank.level) + ' con) — nâng cấp bể nhé');
      save();
    }, { size: 23 });
    btn(604, y + 114, 92, 58, 'Thả', function () {
      L.releaseAt(S, idx); SND.play('splash'); toast('Thả cá về nước, +3 EXP'); save();
    }, { color: '#ffffff', textColor: MUTED, size: 24, stroke: 'rgba(20,80,100,.18)' });
  });
  pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.basketPage = p; });
}

/* ---------------- Bể cá ---------------- */
function statBar(x, y, w, icon, label, v, col) {
  A.icon(c, icon, x + 18, y + 18, 46);
  txt(label, x + 42, y + 4, 20, MUTED, 'left', 800);
  txt(Math.round(v) + '', x + w, y + 4, 20, INK, 'right', 900);
  bar(x + 42, y + 18, w - 42, 15, v / 100, v < 30 ? '#e83a3a' : col);
}
function drawTankScreen() {
  screenBg();
  heading('Bể Cá Của Bạn', 'Cá lớn dần, bể sinh xu theo thời gian — kể cả khi bạn vắng mặt', 'nav-tank');
  tabs([['be','Bể cá','nav-tank'],['ca','Cá nuôi (' + S.tank.fish.length + ')','fish'],['trangtri','Trang trí','palette']],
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
  statBar(40, y + 16, 196, 'food-bowl', 'No bụng', S.tank.food, '#f2a541');
  statBar(262, y + 16, 196, 'water-drop', 'Sạch', S.tank.clean, '#3fa9f5');
  statBar(484, y + 16, 196, 'heart', 'Vui vẻ', L.tankHappy(S), '#ff7fa5');
  A.icon(c, 'fish', 108, y + 82, 42);
  txt(S.tank.fish.length + '/' + L.tankCap(S.tank.level) + ' con · bể cấp ' + (S.tank.level + 1) +
      ' · thu nhập ~' + fmt(L.tankIncomePerHour(S)) + ' xu/giờ',
    W / 2, y + 82, 22, MUTED, 'center', 800);
  var by = y + 122, bw = (W - 40 - 14) / 2;
  btn(20, by, bw, 78, 'Cho ăn', function () {
    if (!S.tank.fish.length) { toast('Bể chưa có cá để cho ăn'); return; }
    if (L.feedTank(S)) { foodFx = 1; SND.play('feed'); toast('Cá ăn ngon lành'); }
    else toast(S.coins < 20 ? 'Không đủ 20 xu' : 'Cá đang no rồi');
    save();
  }, { sub: '20 xu · cá lớn nhanh hơn', size: 28, icon:'items/fish-food', iconSize:66 });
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
  }, { color: '#e09a12', sub: 'Xu bể sinh ra theo thời gian', size: 28, disabled: pending <= 0, icon:'icons/coin-pouch', iconSize:66 });
  var cd = S.tank.breedReady - Date.now();
  btn(34 + bw, by + 92, bw, 78, 'Nhân giống', function () {
    var r = L.breed(S, Date.now(), Math.random);
    if (r.ok) { SND.play('rare'); hearts(W / 2, HUD_H + 380);
      toast('Chào đời bé ' + L.SPECIES_BY_ID[r.fish.sp].name + '!'); }
    else toast(r.why);
    save();
  }, { color: '#b06df0', size: 28, icon:'icons/egg', iconSize:64,
       sub: cd > 0 ? 'Nghỉ thêm ' + Math.ceil(cd / 60000) + ' phút' : '2 cá cùng loài + bể vui sạch' });
  if (S.tank.level < L.TANK_PRICES.length)
    btn(20, by + 184, W - 40, 62,
      'Nâng cấp bể: ' + L.tankCap(S.tank.level) + ' → ' + L.tankCap(S.tank.level + 1) +
      ' con · ' + fmt(L.TANK_PRICES[S.tank.level]) + ' xu', function () {
        if (L.upgradeTank(S)) { SND.play('level'); toast('Bể rộng hơn rồi'); }
        else toast('Chưa đủ xu');
        save();
      }, { color: '#ffffff', textColor: TEAL_D, size: 24, icon:'items/tank-upgrade', iconSize:58 });
}
function drawTankFish() {
  if (!S.tank.fish.length) {
    panel(60, 460, W - 120, 240, 30);
    A.item(c, 'tank-upgrade', W / 2, 540, 150, 150, { shadow: true });
    txt('Chưa nuôi con nào', W / 2, 622, 32, INK, 'center', 900);
    txt('Cá trong bể lớn dần và tăng giá trị mỗi ngày', W / 2, 662, 22, MUTED, 'center', 700);
    return;
  }
  var pg = pageSlice(S.tank.fish, ui.tankFishPage, 4); ui.tankFishPage = pg.page;
  pg.items.forEach(function (f, i) {
    var idx = pg.start + i, y = HUD_H + 192 + i * 196;
    fishCard(f, 20, y, W - 40, 182, '+' + Math.round((f.growth || 0) * 100) + '%');
    A.icon(c, 'coin', 256, y + 144, 42); txt(fmt(L.sellPrice(S, f)) + ' xu', 282, y + 144, 24, '#a8720a', 'left', 900);
    btn(408, y + 114, 140, 58, 'Đặt tên', function () {
      var n = L.renameFish(S, idx, Math.random); SND.play('tap');
      toast('Từ nay bé tên là "' + n + '"'); save();
    }, { size: 23, icon:'icons/pencil', iconSize:42 });
    btn(560, y + 114, 136, 58, 'Bán cá', function () {
      var p = L.sellTankAt(S, idx); SND.play('coins'); toast('+' + fmt(p) + ' xu'); save();
    }, { color: '#e09a12', size: 23 });
  });
  pager(pg.page, pg.pages, NAV_Y - 76, function (p) { ui.tankFishPage = p; });
}
function drawTankDecor() {
  var pages = 2; ui.decorPage = L.clamp(ui.decorPage, 0, 1);
  if (ui.decorPage === 0) {
    txt('Trang trí trong bể — càng nhiều cá càng vui', W / 2, HUD_H + 206, 23, MUTED, 'center', 800);
    L.TANK_DECOR.forEach(function (d, i) {
      var x = 20 + (i % 2) * 352, y = HUD_H + 236 + Math.floor(i / 2) * 186;
      var owned = S.tank.decor.indexOf(d.id) >= 0;
      panel(x, y, 338, 172, 24, owned ? '#e2f6ef' : '#ffffff');
      waterInset(x + 74, y + 10, 190, 74, 'ao');
      A.item(c, 'decor-' + d.id, x + 169, y + 47, 76, 76, { shadow: true });
      fitTxt(d.name, x + 169, y + 99, 25, INK, 'center', 310, 900);
      btn(x + 54, y + 112, 230, 54, owned ? 'Đã đặt trong bể' : fmt(d.price) + ' xu', function () {
        if (owned) return;
        if (L.buyDecor(S, d.id)) { SND.play('coins'); toast('Đã đặt ' + d.name + ' vào bể'); }
        else toast('Chưa đủ xu');
        save();
      }, { color: owned ? '#bfe6da' : '#e09a12', textColor: owned ? TEAL_D : '#fff', size: 22, icon: owned ? 'icons/check' : 'icons/coin', iconSize:42 });
    });
  } else {
    A.icon(c, 'palette', W / 2 - 92, HUD_H + 206, 44); txt('Nền bể cá', W / 2 + 16, HUD_H + 206, 23, '#40544e', 'center', 900);
    L.TANK_BGS.forEach(function (b, i) {
      var y = HUD_H + 236 + i * 148, owned = S.tank.bgs.indexOf(b.id) >= 0, on = S.tank.bg === b.id;
      panel(20, y, W - 40, 134, 24, on ? '#e2f6ef' : '#ffffff');
      c.save(); A.rr(c, 36, y + 16, 230, 102, 18); c.clip();
      c.fillStyle = A.grad(c, y, y + 134, b.top, b.bot); c.fillRect(36, y + 16, 230, 102);
      c.fillStyle = b.sand;
      c.beginPath(); c.moveTo(36, y + 118); c.quadraticCurveTo(150, y + 88, 266, y + 104);
      c.lineTo(266, y + 118); c.closePath(); c.fill();
      A.drawAnchored(c, 'tank-rong', 78, y + 120, 82, 0.5, 1.0);
      A.drawAnchored(c, 'tank-sanh', 226, y + 120, 58, 0.5, 1.0);
      c.restore();
      txt(b.name, 292, y + 46, 30, INK, 'left', 900);
      txt(owned ? (on ? 'Đang dùng' : 'Đã sở hữu') : 'Đổi màu nước cả bể', 292, y + 84, 22, MUTED, 'left', 700);
      btn(520, y + 36, 164, 62, on ? 'Đang dùng' : owned ? 'Dùng nền' : fmt(b.price) + ' xu', function () {
        if (L.buyOrSetBg(S, b.id)) { SND.play('coins'); toast('Nền bể: ' + b.name); }
        else toast('Chưa đủ xu');
        save();
      }, { color: on ? '#bfe6da' : owned ? TEAL : '#e09a12', textColor: on ? TEAL_D : '#fff', size: 22, icon: on ? 'icons/check' : owned ? 'icons/palette' : 'icons/coin', iconSize:42 });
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
    c.strokeStyle = 'rgba(74,52,28,.8)'; c.lineWidth = 3; A.rr(c, 37, y + 15, imgW - 2, h - 30, 19); c.stroke();
    c.save(); A.rr(c, 36, y + 14, imgW, h - 28, 20); c.clip();
    A.drawImg(c, o.img, 36 + imgW / 2, y + h / 2, o.imgDraw || imgW + 16, o.imgDraw || h - 6, { shadow: true });
    c.restore();
    if (o.highlight) A.icon(c, 'check', 36 + imgW - 8, y + 24, 46, { shadow: true });
  }
  var tx = o.img ? 54 + imgW : 44;
  fitTxt(title, tx, y + 34, 28, INK, 'left', 528 - tx, 900);
  wrap(desc, tx, y + 68, 522 - tx, 20, MUTED, 'left', 26, 600);
  if (stats) wrap(stats, tx, y + h - (h < 160 ? 20 : 42), 522 - tx, 20, TEAL_D, 'left', 25, 900);
  btn(540, y + h / 2 - 42, 158, 84, buttonLabel, cb,
    { color: o.btnColor || '#e09a12', textColor: o.btnText, size: 23, disabled: o.disabled, sub: o.sub,
      icon: o.btnIcon, iconSize: 42 });
}
function drawShop() {
  screenBg();
  heading('Cửa Hàng Bờ Hồ', 'Chỉ dùng xu trong game — không nạp tiền, không quảng cáo', 'nav-shop');
  tabs([['can','Cần','nav-fish'],['moi','Mồi','items/bait-giun'],['nang','Nâng cấp','arrow-up'],['goc','Góc chill','items/pond-sign']],
    ui.shopTab, HUD_H + 104, function (t) { ui.shopTab = t; ui.shopPage = 0; SND.play('tap'); });
  var y0 = HUD_H + 192;
  if (ui.shopTab === 'can') {
    var pg = pageSlice(L.RODS, ui.shopPage, 4); ui.shopPage = pg.page;
    pg.items.forEach(function (r, i) {
      var owned = S.rods.indexOf(r.id) >= 0, on = S.rod === r.id;
      shopCard(y0 + i * 196, 182, r.name, r.desc,
        'Lực x' + r.power.toFixed(2) + ' · vùng xanh +' + r.safe + ' · hiếm +' + Math.round(r.rare * 100) + '%',
        on ? 'Đang dùng' : owned ? 'Dùng cần' : fmt(r.price), function () {
          if (owned) { S.rod = r.id; SND.play('tap'); toast('Đã cầm ' + r.name); }
          else if (L.buyRod(S, r.id)) { SND.play('level'); toast('Sắm ' + r.name + ' rồi!'); }
          else toast('Chưa đủ xu — câu và bán cá thêm nhé');
          save();
        }, { img:'items/rod-' + r.id, imgW:198, imgDraw:184, highlight:on,
             btnColor: on ? '#bfe6da' : owned ? TEAL : '#e09a12', btnText: on ? TEAL_D : '#fff',
             btnIcon: on ? 'icons/check' : owned ? 'icons/nav-fish' : 'icons/coin',
             sub: owned ? null : 'xu' });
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
             sub: b.pack ? 'xu / gói' : null });
      if (b.pack && n > 0 && !on)
        btn(540, y0 + i * 196 + 136, 158, 42, 'Dùng mồi này', function () {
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
        maxed ? 'TỐI ĐA' : fmt(u.prices[lv]), function () {
          if (L.buyUpgrade(S, key)) { SND.play('level'); toast(u.name + ' lên cấp ' + S.upgrades[key]); }
          else toast(maxed ? 'Đã tối đa' : 'Chưa đủ xu');
          save();
        }, { img:'items/upgrade-' + key, disabled:maxed, btnIcon: maxed ? 'icons/crown' : 'icons/coin', sub: maxed ? null : 'xu' });
    });
  } else {
    txt('Trang trí góc câu của bạn — hiện ngay trong cảnh câu', W / 2, y0 + 4, 22, '#40544e', 'center', 900);
    var pg3 = pageSlice(L.CORNER, ui.shopPage, 4); ui.shopPage = pg3.page;
    pg3.items.forEach(function (d, i) {
      var owned = S.corner.indexOf(d.id) >= 0, locked = S.level < d.level;
      shopCard(y0 + 30 + i * 188, 174, d.name,
        owned ? 'Đã bày ở góc câu của bạn.' : locked ? 'Mở ở cấp ' + d.level + ' — câu thêm chút nữa nhé.'
              : 'Bày ra góc câu, Mochi sẽ thích lắm.',
        'Yêu cầu cấp ' + d.level,
        owned ? 'Đã có' : locked ? 'Cấp ' + d.level : fmt(d.price), function () {
          if (L.buyCorner(S, d.id)) { SND.play('level'); toast('Đã bày ' + d.name + ' ở góc câu!'); }
          else toast(locked ? 'Cần cấp ' + d.level : owned ? 'Đã có rồi' : 'Chưa đủ xu');
          save();
        }, { img:'items/corner-' + d.id, highlight:owned, disabled:locked,
             btnColor: owned ? '#bfe6da' : '#e09a12', btnText: owned ? TEAL_D : '#fff',
             btnIcon: owned ? 'icons/check' : locked ? 'icons/lock' : 'icons/coin',
             sub: owned || locked ? null : 'xu' });
    });
    pager(pg3.page, pg3.pages, NAV_Y - 76, function (p) { ui.shopPage = p; });
  }
}

/* ---------------- Sổ sưu tầm ---------------- */
function drawCollection() {
  screenBg();
  var seen = L.achValue(S, 'species');
  heading('Sổ Sưu Tầm', 'Đã gặp ' + seen + '/72 loài · ' + Math.round(seen / 72 * 100) + '% trọn bộ', 'nav-collection');
  bar(26, HUD_H + 108, W - 52, 18, seen / 72, '#f2b52e');
  var loc = L.LOCATIONS[ui.colLoc];
  btn(20, HUD_H + 140, 78, 66, '‹', function () { ui.colLoc = (ui.colLoc + 5) % 6; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38, icon:'icons/arrow-right', iconSize:52, iconFlip:true, iconOnly:true });
  panel(108, HUD_H + 140, 504, 66, 20);
  var locSeen = L.SPECIES.filter(function (s) {
    return s.loc === ui.colLoc && S.collection[s.id] && S.collection[s.id].n; }).length;
  A.icon(c, 'location', 150, HUD_H + 173, 56);
  fitTxt(loc.name + '  ·  ' + locSeen + '/12' + (L.locUnlocked(S, ui.colLoc) ? '' : '  · cấp ' + loc.level),
    W / 2 + 18, HUD_H + 174, 28, INK, 'center', 420, 900);
  if (!L.locUnlocked(S, ui.colLoc)) A.icon(c, 'lock', 578, HUD_H + 173, 52);
  btn(622, HUD_H + 140, 78, 66, '›', function () { ui.colLoc = (ui.colLoc + 1) % 6; SND.play('tap'); },
    { color:'#ffffff', textColor:TEAL_D, size:38, icon:'icons/arrow-right', iconSize:52, iconOnly:true });
  L.SPECIES.filter(function (s) { return s.loc === ui.colLoc; }).forEach(function (sp, i) {
    var x = 20 + (i % 3) * 232, y = HUD_H + 222 + Math.floor(i / 3) * 196;
    var rec = S.collection[sp.id], got = rec && rec.n > 0;
    panel(x, y, 218, 184, 22, got ? '#ffffff' : 'rgba(226,238,242,.92)');
    c.strokeStyle = L.RARITIES[sp.rarity].color; c.lineWidth = sp.rarity >= 2 ? 5 : 2.5;
    A.rr(c, x + 3, y + 3, 212, 178, 20); c.stroke();
    waterInset(x + 12, y + 12, 194, 98, loc.id, !got);
    c.save(); A.rr(c, x + 12, y + 12, 194, 98, 16); c.clip();
    A.drawFish(c, sp, '', x + 109, y + 61 + Math.sin(T * 2 + i * 1.7) * 4, 168, 1, T,
      got ? { phase:i, maxH:88 } : { silhouette:'#0c1f2c', phase:i, maxH:88 });
    c.restore();
    if (sp.night) A.icon(c, 'moon', x + 190, y + 28, 38, { shadow: true });
    if (got) {
      fitTxt(sp.name, x + 109, y + 128, 22, INK, 'center', 204, 900);
      fitTxt(L.RARITIES[sp.rarity].name + ' · x' + rec.n + ' · to nhất ' + rec.best + 'cm',
        x + 109, y + 160, 18, MUTED, 'center', 202, 700);
    } else {
      txt('? ? ?', x + 109, y + 128, 26, MUTED, 'center', 900);
      fitTxt(L.RARITIES[sp.rarity].name + (sp.night ? ' · hay ra đêm' : ''), x + 109, y + 160, 18, MUTED, 'center', 202, 700);
    }
    buttons.push({ x:x, y:y, w:218, h:184, label:sp.name, o:{},
      cb:(function (s2) { return function () { modal = { type:'species', sp:s2 }; }; })(sp) });
  });
}

/* ---------------- Nhiệm vụ / thành tựu / thống kê ---------------- */
function drawQuests() {
  screenBg();
  heading('Nhiệm Vụ', 'Danh hiệu: ' + L.titleOf(S) + ' · cấp ' + S.level, 'nav-quests');
  tabs([['ngay','Hôm nay','calendar'],['thanhtuu','Thành tựu','trophy'],['thongke','Thống kê','stats']],
    ui.questTab, HUD_H + 104, function (t) { ui.questTab = t; SND.play('tap'); });
  var y0 = HUD_H + 192;
  if (ui.questTab === 'ngay') {
    txt('Nhiệm vụ làm mới mỗi ngày thật · xong là nhận thưởng ngay', W / 2, y0 + 2, 21, MUTED, 'center', 800);
    L.questList(S).forEach(function (it, i) {
      var y = y0 + 30 + i * 158;
      panel(20, y, W - 40, 144, 24, it.claimed ? 'rgba(226,238,242,.9)' : '#ffffff');
      A.icon(c, { catch:'fish', rare:'golden-fish', sell:'coin-pouch', cast:'nav-fish', pet:'cat',
        feed:'food-bowl', coins:'coin', tank:'nav-tank' }[it.q.id] || 'nav-quests', 74, y + 72, 88, { shadow: true });
      if (it.claimed) A.icon(c, 'check', 104, y + 106, 46);
      else if (it.done) A.icon(c, 'gift', 104, y + 104, 50);
      fitTxt(it.q.text, 132, y + 38, 28, INK, 'left', 380, 900);
      bar(132, y + 66, 340, 18, it.progress / it.q.target, it.done ? '#2ecc8f' : '#3fa9f5');
      txt(it.progress + '/' + it.q.target + '   ·   thưởng ' + it.q.coins + ' xu + ' + it.q.exp + ' EXP',
        132, y + 108, 21, MUTED, 'left', 800);
      btn(524, y + 32, 172, 80, it.claimed ? 'Đã nhận' : it.done ? 'Nhận' : 'Chưa xong', function () {
        if (L.claimQuest(S, it.q.id)) { SND.play('coins'); burst(600, y + 70, 'spark', 16);
          toast('+' + it.q.coins + ' xu, +' + it.q.exp + ' EXP'); }
        save();
      }, { color: it.done && !it.claimed ? '#2ecc8f' : '#ffffff',
           textColor: it.done && !it.claimed ? '#fff' : MUTED, size: 25,
           disabled: !it.done || it.claimed, icon: it.done && !it.claimed ? 'icons/gift' : it.claimed ? 'icons/check' : 'icons/clock', iconSize:48 });
    });
  } else if (ui.questTab === 'thanhtuu') {
    var pg = pageSlice(L.ACHIEVEMENTS, ui.achPage, 5); ui.achPage = pg.page;
    txt('Đã nhận ' + S.claimedAch.length + '/' + L.ACHIEVEMENTS.length + ' thành tựu',
      W / 2, y0 + 2, 21, MUTED, 'center', 800);
    pg.items.forEach(function (a, i) {
      var y = y0 + 30 + i * 152, v = L.achValue(S, a.key);
      var done = v >= a.target, claimed = S.claimedAch.indexOf(a.id) >= 0;
      panel(20, y, W - 40, 140, 24, claimed ? '#fff6df' : '#ffffff');
      A.icon(c, { gold:'golden-fish', rain:'rainbow-fish', leg:'crown', tank5:'nav-tank', breed:'egg',
        cat:'cat', rich:'coin-pouch' }[a.id] || (a.key === 'species' ? 'nav-collection'
        : a.key === 'level' ? 'title-medal' : 'trophy'), 74, y + 70, 86, { shadow: true });
      if (!done) A.icon(c, 'lock', 106, y + 104, 42);
      else if (!claimed) A.icon(c, 'gift', 106, y + 102, 48);
      fitTxt(a.name, 132, y + 34, 27, INK, 'left', 380, 900);
      fitTxt(a.text + '  ·  thưởng ' + fmt(a.coins) + ' xu', 132, y + 68, 21, MUTED, 'left', 380, 700);
      bar(132, y + 92, 276, 16, v / a.target, done ? '#f2b52e' : '#3fa9f5');
      txt(fmt(Math.min(v, a.target)) + '/' + fmt(a.target), 420, y + 101, 20, MUTED, 'left', 800);
      btn(536, y + 30, 160, 80, claimed ? 'Đã nhận' : done ? 'Nhận' : 'Đang làm', function () {
        if (L.claimAch(S, a.id)) { SND.play('level'); toast(a.name + ' · +' + fmt(a.coins) + ' xu'); }
        save();
      }, { color: done && !claimed ? '#f2b52e' : '#ffffff',
           textColor: done && !claimed ? '#6b4a05' : MUTED, size: 23, disabled: !done || claimed, icon: done && !claimed ? 'icons/gift' : claimed ? 'icons/check' : null, iconSize:46 });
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
      ['clock','Thời gian chơi', mins >= 60 ? Math.floor(mins / 60) + ' giờ ' + (mins % 60) + ' phút' : mins + ' phút']
    ];
    panel(20, y0, W - 40, rows.length * 54 + 30, 26);
    rows.forEach(function (r, i) {
      var y = y0 + 42 + i * 54;
      if (i % 2) { c.fillStyle = 'rgba(20,100,120,.06)'; A.rr(c, 34, y - 25, W - 68, 50, 14); c.fill(); }
      A.icon(c, r[0], 66, y, 48);
      txt(r[1], 100, y, 24, MUTED, 'left', 700);
      fitTxt(r[2], W - 52, y, 24, INK, 'right', 300, 900);
    });
    A.icon(c, 'title-medal', 50, NAV_Y - 56, 56);
    wrap('Danh hiệu: ' + L.TITLES.map(function (t) { return t.name + ' (cấp ' + t.level + ')'; }).join(' → '),
      W / 2 + 20, NAV_Y - 92, W - 120, 18, '#40544e', 'center', 24, 700);
  }
}

/* ---------------- Thêm / cài đặt ---------------- */
function toggleRow(y, icon, label, desc, on, cb) {
  panel(20, y, W - 40, 104, 24);
  A.icon(c, icon, 76, y + 52, 82, { shadow: true });
  txt(label, 132, y + 36, 28, INK, 'left', 900);
  txt(desc, 132, y + 72, 21, MUTED, 'left', 700);
  if (on) A.texture(c, 'fabric-teal', 566, y + 24, 112, 56, 28, 'rgba(0,130,105,.15)');
  else { c.fillStyle = '#a9b4ae'; A.rr(c, 566, y + 24, 112, 56, 28); c.fill(); }
  c.strokeStyle = 'rgba(74,52,28,.8)'; c.lineWidth = 3; A.rr(c, 567, y + 25, 110, 54, 27); c.stroke();
  c.save(); c.shadowColor = 'rgba(8,38,52,.4)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
  A.circ(c, on ? 650 : 594, y + 52, 24, '#f3e3c2'); c.restore();
  c.strokeStyle = '#8a6a3d'; c.lineWidth = 2.6;
  c.beginPath(); c.arc(on ? 650 : 594, y + 52, 23, 0, Math.PI * 2); c.stroke();
  if (on) A.icon(c, 'check', 650, y + 52, 36);
  buttons.push({ x:540, y:y, w:160, h:104, label:label, o:{}, cb:cb });
}
function drawMore() {
  screenBg();
  heading('Thêm', L.titleOf(S) + ' · cấp ' + S.level + ' · Câu Cá Chill v5', 'nav-settings');
  var y = HUD_H + 112;
  panel(20, y, W - 40, 168, 26);
  c.save(); A.rr(c, 36, y + 16, 250, 136, 20); c.clip();
  var moreBg = A.asset(L.LOCATIONS[S.loc].id);
  if (moreBg) A.drawCover(c, moreBg, 36, y + 16, 250, 136, 0.42);
  else { c.fillStyle = '#37b6c9'; c.fillRect(36, y + 16, 250, 136); }
  var moreDock = A.v3img('dock');
  if (moreDock) c.drawImage(moreDock, 30, y + 124, 262, 42);
  A.drawCat(c, 92, y + 133, 0.62, T, T < catHappyUntil);
  A.drawCharacter(c, 190, y + 133, 0.44, T, T < charHappyUntil ? 'happy' : 'idle');
  c.restore();
  A.icon(c, 'cat', 330, y + 40, 48); txt('Mochi · thân thiết ' + S.cat.bond + '/100', 362, y + 40, 26, INK, 'left', 900);
  wrap('Vuốt mèo ở màn câu để thân hơn: cá hiếm +' + Math.round(S.cat.bond / 10) + '%' +
    (S.cat.bond >= 30 ? ', bán cá +' + Math.round(L.gear(S).sellBonus * 100) + '% xu' : ' (30 điểm mở thưởng bán cá)') + '.',
    312, y + 76, 372, 21, MUTED, 'left', 28, 600);
  A.icon(c, 'net', 330, y + 140, 44); txt('Lưới: ' + L.netsPlaced(S) + '/' + L.netsOwned(S) + ' đang đặt', 362, y + 140, 22, TEAL_D, 'left', 800);
  toggleRow(y + 192, 'music', 'Nhạc nền', 'Giai điệu nhẹ bên bờ hồ', S.settings.music, function () {
    S.settings.music = !S.settings.music; SND.setSettings(S.settings); save(); });
  toggleRow(y + 310, 'sound', 'Âm thanh', 'Quăng cần, cá cắn, xu kêu leng keng', S.settings.sfx, function () {
    S.settings.sfx = !S.settings.sfx; SND.setSettings(S.settings); SND.play('tap'); save(); });
  toggleRow(y + 428, 'sparkles', 'Hiệu ứng', 'Bọt nước, tim và lấp lánh', S.settings.fx, function () {
    S.settings.fx = !S.settings.fx; save(); });
  btn(20, y + 556, (W - 54) / 2, 82, 'Cách chơi', function () { modal = { type:'help' }; ui.helpPage = 0; },
    { size: 28, icon:'icons/help', iconSize:62 });
  btn(34 + (W - 54) / 2, y + 556, (W - 54) / 2, 82, 'Địa điểm + lưới', function () {
    modal = { type:'locations' }; }, { color: '#1d86c9', size: 25, icon:'icons/location', iconSize:58 });
  txt('Tiến trình tự lưu trên máy này — tắt trang mở lại vẫn còn nguyên.',
    W / 2, y + 682, 21, MUTED, 'center', 700);
  btn(190, y + 714, 340, 66, 'Chơi lại từ đầu', function () { modal = { type:'reset' }; },
    { color: '#ffffff', textColor: '#c94a4a', size: 24, stroke: 'rgba(201,74,74,.55)', icon:'icons/trash', iconSize:52 });
  txt('Câu Cá Chill v5 · 6 địa điểm · 72 loài cá · làm để chill', W / 2, NAV_Y - 30, 19, MUTED, 'center', 700);
}

/* ---------------- Hộp thoại ---------------- */
function dim() { c.fillStyle = 'rgba(6,30,44,.62)'; c.fillRect(0, 0, W, H); }
/* Nút X: vùng chạm 76x76, LUÔN gọi SAU CÙNG trong modal để vẽ trên cùng
   và thắng hit-order (hit() quét buttons từ cuối). */
function closeBtn(x, y) {
  return btn(x, y, 76, 76, 'Đóng', function () { modal = null; SND.play('tap'); },
    { color: '#ffffff', size: 30, r: 38, icon:'icons/close', iconSize:66, iconOnly:true });
}
var lastSpeciesLayout = null;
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
      waterInset(70, 276, W - 140, 330, L.LOCATIONS[sp.loc].id, sp.rarity >= 3);
      c.save(); A.rr(c, 70, 276, W - 140, 330, 28); c.clip();
      if (sp.rarity >= 3) { c.fillStyle = 'rgba(45,25,95,.38)'; c.fillRect(70, 276, W - 140, 330); }
      c.save(); c.translate(W / 2, 441); c.rotate(T * 0.25);
      c.fillStyle = sp.rarity >= 2 || f.variant ? 'rgba(255,215,110,.20)' : 'rgba(255,255,255,.10)';
      for (var i = 0; i < 12; i++) {
        c.rotate(Math.PI / 6);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(360, -34); c.lineTo(360, 34); c.closePath(); c.fill();
      }
      c.restore();
      A.drawAnchored(c, 'tank-rong', 118, 610, 170, 0.5, 1.0);
      A.drawAnchored(c, 'tank-rong', 612, 610, 142, 0.5, 1.0, { flip: true });
      A.drawAnchored(c, 'tank-sanh', 566, 610, 92, 0.5, 1.0);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2.5;
      for (i = 0; i < 14; i++) {
        c.beginPath();
        c.arc(100 + A.hash(i * 13) * 520, 590 - ((T * 40 + A.hash(i * 7) * 300) % 300),
          3 + A.hash(i) * 6, 0, 7);
        c.stroke();
      }
      var jump = Math.sin(Math.min(1, (T - m.at) * 1.6) * Math.PI) * -34;
      A.drawFish(c, sp, f.variant, W / 2, 448 + jump + Math.sin(T * 2.4) * 8,
        Math.min(420, 265 + f.size * 1.45), 1, T * 1.4, { rot: Math.sin(T * 2.4) * 0.06, maxH: 272, glow: sp.rarity >= 2 });
      c.restore();
      if (m.isNew) {
        c.save(); c.translate(150, 300); c.rotate(-0.16 + Math.sin(T * 5) * 0.05);
        var ng = c.createLinearGradient(0, -26, 0, 26);
        ng.addColorStop(0, '#ff7a5c'); ng.addColorStop(1, '#c93325');
        c.fillStyle = ng; A.rr(c, -84, -27, 168, 54, 27); c.fill();
        c.strokeStyle = '#f0cf8a'; c.lineWidth = 3; A.rr(c, -84, -27, 168, 54, 27); c.stroke();
        A.icon(c, 'star-exp', -60, 0, 38);
        txt('LOÀI MỚI', 20, 2, 25, '#fff', 'center', 900); c.restore();
      }
      txt(sp.rarity >= 3 ? 'CÁ ' + r.name.toUpperCase() + '!' : 'Câu được rồi!', W / 2, 648, 30,
        sp.rarity >= 2 ? '#a8720a' : MUTED, 'center', 900);
      fitTxt(sp.name, W / 2, 696, 46, INK, 'center', W - 140, 900);
      rarityPill(sp, f.variant, W / 2, 744, 'center');
      [['ruler', f.size + ' cm'], ['scale', f.kg + ' kg'],
       ['coin', fmt(L.sellPrice(S, f)) + ' xu'], ['star-exp', '+' + f.exp + ' EXP']]
        .forEach(function (mt, mi) {
          var cx = 138 + mi * 150;
          A.icon(c, mt[0], cx - 58, 796, 44);
          fitTxt(mt[1], cx + 20, 797, 24, '#40544e', 'center', 104, 900);
        });
      var idx = S.basket.indexOf(f);
      btn(76, 838, 176, 82, 'Bán ngay', function () {
        if (idx >= 0) { var p = L.sellBasketAt(S, idx); SND.play('coins'); toast('+' + fmt(p) + ' xu'); }
        modal = null; save();
      }, { color: '#e09a12', size: 24, icon:'icons/coin-pouch', iconSize:60 });
      btn(266, 838, 176, 82, 'Vào bể', function () {
        if (idx >= 0 && L.toTank(S, idx)) { SND.play('splash'); toast('Đã thả vào bể'); modal = null; }
        else toast('Bể đầy rồi — cá vẫn nằm trong giỏ nhé');
        save();
      }, { color: '#1d86c9', size: 24, icon:'icons/nav-tank', iconSize:62 });
      btn(456, 838, 188, 82, 'Giữ trong giỏ', function () { modal = null; SND.play('tap'); },
        { size: 23, icon:'icons/nav-basket', iconSize:62 });
    } else if (m.type === 'treasure') {
      waterInset(70, 276, W - 140, 300, L.LOCATIONS[S.loc].id);
      A.item(c, 'treasure', W / 2, 432 + Math.sin(T * 2.2) * 7, 300, 300, { shadow: true });
      A.icon(c, 'sparkles', W / 2 - 170, 360, 76); A.icon(c, 'sparkles', W / 2 + 176, 410, 62);
      txt('Kho báu dưới nước!', W / 2, 580, 42, INK, 'center', 900);
      wrap('Một chiếc rương cũ đầy xu mắc vào lưỡi câu của bạn.', W / 2, 646, 470, 25, MUTED, 'center', 34);
      A.icon(c, 'coin', W / 2 - 118, 744, 70); txt('+' + fmt(m.coins) + ' xu', W / 2 + 24, 744, 44, '#a8720a', 'center', 900);
      btn(190, 838, 340, 82, 'Tuyệt vời!', function () { modal = null; }, { color: '#e09a12', size: 29, icon:'icons/coin-pouch', iconSize:68 });
    } else {
      waterInset(70, 276, W - 140, 300, L.LOCATIONS[S.loc].id);
      A.item(c, { 'Chiếc Ủng Cũ':'trash-ung', 'Lon Nước Rỗng':'trash-lon', 'Cành Cây Khô':'trash-canh',
        'Chai Nhựa':'trash-chai', 'Bánh Xe Đạp Cũ':'trash-banhxe', 'Mũ Rơm Rách':'trash-mu' }[m.name] || 'trash-ung',
        W / 2, 432 + Math.sin(T * 2.2) * 7, 280, 280, { shadow: true });
      fitTxt(m.name, W / 2, 580, 40, INK, 'center', W - 140, 900);
      wrap('Không phải cá, nhưng dọn sạch bờ hồ cũng đáng khen. Bác ve chai trả bạn ít xu.',
        W / 2, 650, 480, 25, MUTED, 'center', 34);
      A.icon(c, 'coin', W / 2 - 92, 760, 62); txt('+' + m.coins + ' xu', W / 2 + 20, 760, 38, '#a8720a', 'center', 900);
      btn(190, 838, 340, 82, 'Câu tiếp thôi', function () { modal = null; }, { size: 28, icon:'icons/nav-fish', iconSize:68 });
    }
    c.restore();
  }
  else if (m.type === 'locations') {
    panel(24, 128, W - 48, 1024, 32);
    A.icon(c, 'location', 82, 182, 68); txt('Chọn nơi câu', 126, 182, 38, INK, 'left', 900);
    A.icon(c, 'net', 76, 226, 44); txt('Lưới ' + L.netsPlaced(S) + '/' + L.netsOwned(S) + ' · cá tự vào lưới mỗi ~12 phút',
      108, 226, 21, MUTED, 'left', 700);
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
        A.icon(c, 'lock', 156, y + 68, 78, { shadow: true }); }
      c.restore();
      txt(loc.name, 276, y + 34, 30, unlocked ? INK : MUTED, 'left', 900);
      if (on) A.icon(c, 'check', 468, y + 34, 38);
      var seenHere = L.SPECIES.filter(function (sp) {
        return sp.loc === i && S.collection[sp.id] && S.collection[sp.id].n; }).length;
      txt('đã gặp ' + seenHere + '/12 loài', 672, y + 34, 19, MUTED, 'right', 800);
      if (unlocked) fitTxt(loc.desc, 276, y + 64, 20, MUTED, 'left', 392, 600);
      else wrap('Mở khóa ở cấp ' + loc.level + ' (bạn đang cấp ' + S.level + '). ' + loc.desc,
        276, y + 68, 392, 20, MUTED, 'left', 27, 600);
      if (unlocked) {
        btn(276, y + 78, 168, 54, on ? 'Đang câu ở đây' : 'Đến câu ›', function () {
          S.loc = i; ambientLoc = -1; resetFishing(); screen = 'fish'; modal = null;
          SND.play('splash'); toast(loc.name); save();
        }, { color: on ? '#bfe6da' : TEAL, textColor: on ? TEAL_D : '#fff', size: 20 });
        var net = S.nets[i];
        btn(458, y + 78, 214, 54,
          !net ? 'Đặt lưới' : net.fish.length ? 'Thu ' + net.fish.length + ' cá!' : 'Lưới đang chờ',
          function () {
            if (!net) {
              if (L.placeNet(S, i, Date.now())) { toast('Đã đặt lưới ở ' + loc.name); SND.play('splash'); }
              else toast('Hết lưới — mua thêm ở Shop › Nâng cấp');
            } else if (net.fish.length) {
              var r = L.collectNet(S, i); SND.play('coins');
              toast('Thu lưới: ' + r.n + ' cá' + (r.coins ? ' + ' + fmt(r.coins) + ' xu (giỏ đầy)' : ''));
            } else toast('Chưa có cá, khoảng 12 phút một con');
            save();
          }, { color: net && net.fish.length ? '#e09a12' : '#ffffff',
               textColor: net && net.fish.length ? '#fff' : TEAL_D, size: 22,
               icon:'icons/net', iconSize:46 });
      }
    });
    closeBtn(W - 118, 142);   /* trên cùng, sau mọi thẻ địa điểm */
  }
  else if (m.type === 'species') {
    var sp2 = m.sp, rec = S.collection[sp2.id], got = rec && rec.n > 0;
    /* Chiều cao panel theo SỐ DÒNG THẬT của mô tả + mẹo (đo bằng canvas),
       chữ wrap trong 500px giữa panel 608px — tên/mô tả dài nhất, đã gặp
       hay chưa, đêm hay ngày đều không tràn/chồng. Dải trên 84px riêng
       cho nút X + trăng, ảnh không bao giờ che X nữa. */
    var desc2 = 'Sống ở ' + L.LOCATIONS[sp2.loc].name +
      (sp2.night ? ' · hay xuất hiện ban đêm, nhất là đêm Trăng Tròn' : '') +
      ' · cỡ thường khoảng ' + sp2.baseSize + ' cm.';
    var tip2 = got ? 'Đã câu ' + rec.n + ' lần · con to nhất ' + rec.best + ' cm'
                   : 'Mẹo: mồi xịn, bùa may và mưa giúp gặp cá hiếm hơn';
    var descLines = wrapLines(desc2, 500, 24, 600), tipLines = wrapLines(tip2, 500, 24, 800);
    var imgH = 238, rel = { img: 88 };
    rel.title = rel.img + imgH + 44; rel.pill = rel.title + 50;
    rel.desc = rel.pill + 48;
    rel.tip = rel.desc + descLines.length * 33 + 12;
    var panelH = rel.tip + (tipLines.length - 1) * 33 + 44;
    var px = 56, pw = W - 112, py = Math.max(170, Math.round(636 - panelH / 2));
    panel(px, py, pw, panelH, 34);
    waterInset(84, py + rel.img, W - 168, imgH, L.LOCATIONS[sp2.loc].id, !got);
    c.save(); A.rr(c, 84, py + rel.img, W - 168, imgH, 26); c.clip();
    A.drawAnchored(c, 'tank-rong', 132, py + rel.img + imgH - 4, 150, 0.5, 1.0);
    A.drawAnchored(c, 'tank-sanh', 596, py + rel.img + imgH - 4, 84, 0.5, 1.0);
    A.drawFish(c, sp2, '', W / 2, py + rel.img + imgH / 2 + Math.sin(T * 2.4) * 8, 320, 1, T,
      got ? { maxH:200 } : { silhouette: '#0c1f2c', maxH:200 });   /* bóng đen đục hẳn */
    c.restore();
    if (sp2.night) A.icon(c, 'moon', 116, py + 46, 58, { shadow: true });
    fitTxt(got ? sp2.name : 'Loài chưa gặp', W / 2, py + rel.title, 42, INK, 'center', pw - 56, 900);
    rarityPill(sp2, '', W / 2, py + rel.pill, 'center');
    descLines.forEach(function (ln, i) { txt(ln, W / 2, py + rel.desc + i * 33, 24, MUTED, 'center', 600); });
    tipLines.forEach(function (ln, i) { txt(ln, W / 2, py + rel.tip + i * 33, 24, TEAL_D, 'center', 800); });
    var xBtn = closeBtn(px + pw - 76 - 14, py + 10);   /* SAU CÙNG: trên ảnh/cá, thắng chạm */
    lastSpeciesLayout = { got: !!got, species: sp2.id, textMaxW: 500,
      panel: { x: px, y: py, w: pw, h: panelH },
      image: { x: 84, y: py + rel.img, w: W - 168, h: imgH },
      close: { x: xBtn.x, y: xBtn.y, w: xBtn.w, h: xBtn.h },
      descLines: descLines, tipLines: tipLines,
      descY: py + rel.desc, tipY: py + rel.tip, lineH: 33,
      contentBottom: py + rel.tip + (tipLines.length - 1) * 33 + 14 };
  }
  else if (m.type === 'help') {
    panel(36, 170, W - 72, 940, 34);
    A.icon(c, 'help', 100, 232, 74); txt('Cách chơi', 150, 232, 40, INK, 'left', 900);
    var pages = [
      [['nav-fish','Quăng cần', 'GIỮ nút xanh, kim lực chạy qua lại — THẢ tay khi kim trong vùng vàng để cá cắn nhanh và hiếm hơn.'],
       ['bite-exclaim','Giật cần', 'Chờ phao nhấp. Khi dấu chấm than đỏ hiện lên, chạm GIẬT CẦN ngay, chậm là cá chạy mất.'],
       ['fish','Kéo cá', 'GIỮ nút để kéo, NHẢ khi cá giãy. Giữ kim lực căng trong vùng xanh: căng quá thì đứt dây, lỏng quá lâu cá thoát.'],
       ['nav-basket','Giỏ cá', 'Bán lấy xu, thả vào bể nuôi, hoặc thả về nước lấy EXP. Giỏ đầy thì bán bớt hoặc nâng giỏ ở Shop.'],
       ['location','6 địa điểm', 'Lên cấp để mở Suối Trong, Hồ Sen, Sông Lớn, Bờ Biển và Hồ Trăng — mỗi nơi 12 loài riêng.']],
      [['nav-tank','Bể cá', 'Cho ăn, vệ sinh, trang trí. Cá lớn dần và bể tự sinh xu. Hai cá cùng loài + bể vui sạch thì nhân giống được cá con.'],
       ['net','Lưới bị động', 'Đặt lưới ở nơi đã mở, cá tự vào theo thời gian thật, kể cả khi bạn tắt game (trần 8 giờ).'],
       ['fish-rain','Thời tiết + sự kiện', 'Ngày đêm và mưa nắng thay đổi liên tục. Mưa Cá và Trăng Tròn tăng mạnh tỉ lệ cá hiếm, cá đêm chỉ ra khi trời tối.'],
       ['cat','Mochi', 'Chạm vào mèo ở màn câu để vuốt. Càng thân càng may mắn, bán cá được giá hơn.'],
       ['rainbow-fish','Cá Vàng + Cầu Vồng', 'Cực hiếm, giá gấp 6 và 18 lần. Mồi xịn, bùa may, cần tốt và sự kiện giúp dễ gặp hơn.']]
    ];
    pages[ui.helpPage].forEach(function (s2, i) {
      var y = 300 + i * 144;
      A.icon(c, s2[0], 104, y + 26, 82, { shadow: true });
      txt(s2[1], 162, y, 29, INK, 'left', 900);
      wrap(s2[2], 162, y + 44, W - 234, 22, MUTED, 'left', 29, 600);
    });
    btn(120, 1086 - 66, 200, 68, 'Trang trước', function () { ui.helpPage = 0; },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 0, size: 23 });
    txt((ui.helpPage + 1) + '/2', W / 2, 1054, 23, MUTED, 'center', 800);
    btn(400, 1020, 200, 68, 'Trang sau', function () { ui.helpPage = 1; },
      { color:'#ffffff', textColor:TEAL_D, disabled: ui.helpPage === 1, size: 23 });
    closeBtn(W - 134, 190);   /* trên cùng */
  }
  else if (m.type === 'welcome') {
    panel(46, 232, W - 92, 782, 36);
    c.save(); A.rr(c, 70, 256, W - 140, 336, 28); c.clip();
    var wbg = A.asset('ao');
    if (wbg) A.drawCover(c, wbg, 70, 256, W - 140, 336, 0.46);
    else { c.fillStyle = '#37b6c9'; c.fillRect(70, 256, W - 140, 336); }
    ['ao10', 'ao8', 'ao2'].forEach(function (id, fi) {
      A.drawFish(c, L.SPECIES_BY_ID[id], '', 430 + fi * 74 + Math.sin(T * 0.8 + fi * 2) * 18,
        520 + fi * 26, 104 - fi * 14, fi % 2 ? -1 : 1, T, { phase: fi * 2, water: true });
    });
    var wdock = A.v3img('dock');
    if (wdock) c.drawImage(wdock, 58, 472, 384, 62);
    A.drawAnchored(c, 'prop-basket', 238, 490, 52, 0.5, 1.0);
    A.drawCat(c, 178, 488, 0.94, T, T < catHappyUntil);
    A.drawCharacter(c, 316, 488, 0.86, T, 'idle');
    A.drawAnchored(c, 'prop-bucket', 408, 492, 68, 0.5, 1.0);
    c.restore();
    c.strokeStyle = 'rgba(74,52,28,.85)'; c.lineWidth = 3.5; A.rr(c, 71, 257, W - 142, 334, 27); c.stroke();
    c.save(); c.shadowColor = 'rgba(8,38,52,.45)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
    c.fillStyle = '#123f4c'; A.rr(c, 104, 610, 512, 92, 24); c.fill(); c.restore();
    A.texture(c, 'wood-dark-teal', 104, 610, 512, 92, 24, 'rgba(5,28,38,.15)');
    c.strokeStyle = '#7a5a36'; c.lineWidth = 4; A.rr(c, 106, 612, 508, 88, 23); c.stroke();
    c.strokeStyle = 'rgba(240,215,170,.8)'; c.lineWidth = 2; A.rr(c, 112, 618, 496, 76, 20); c.stroke();
    A.icon(c, 'nav-fish', 158, 656, 78, { shadow: true });
    A.icon(c, 'fish', 570, 656, 70, { shadow: true });
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 56px "Segoe UI", Roboto, "Noto Sans", system-ui, sans-serif';
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 6; c.shadowOffsetY = 4;
    c.lineWidth = 10; c.strokeStyle = '#4a3218'; c.lineJoin = 'round';
    c.strokeText('Câu Cá Chill', W / 2 + 6, 658);
    var tg = c.createLinearGradient(0, 626, 0, 690);
    tg.addColorStop(0, '#fff6d8'); tg.addColorStop(0.55, '#ffd76e'); tg.addColorStop(1, '#e09a2e');
    c.fillStyle = tg; c.fillText('Câu Cá Chill', W / 2 + 6, 658);
    c.restore();
    wrap('Ngồi bên ao với mèo Mochi, câu 72 loài cá ở 6 địa điểm, nuôi bể cá của riêng bạn. Không năng lượng, không quảng cáo — chỉ chill.',
      W / 2, 730, 540, 24, MUTED, 'center', 32);
    txt('GIỮ nút xanh rồi THẢ để quăng cần nhé!', W / 2, 866, 25, TEAL_D, 'center', 900);
    btn(150, 890, 420, 90, 'Bắt đầu câu thôi!', function () {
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
    btn(180, 796, 360, 82, 'Hay quá!', function () { modal = null; SND.play('coins'); }, { size: 29, icon:'icons/heart', iconSize:62 });
  }
  else if (m.type === 'reset') {
    panel(66, 400, W - 132, 440, 34);
    A.icon(c, 'trash', W / 2, 490, 122, { shadow: true });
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
    if (fishing.phase === 'idle') pointer.held = !!startPower();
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
  var frozenShot = SHOT && (SHOT.indexOf('v4') === 0 || SHOT.indexOf('v5') === 0);
  if (frozenShot) T = 4.2; else T += dt;   /* shot v4/v5: đóng băng thời gian để QA đúng khoảnh khắc */
  S.playSeconds += dt;
  tickTimer += dt; saveTick += dt;
  if (tickTimer > 20) { tickTimer = 0; L.ensureQuests(S, Date.now()); L.tick(S, Date.now()); }
  if (saveTick > 15) { saveTick = 0; save(true); }
  if (foodFx > 0) foodFx = Math.max(0, foodFx - dt * 0.35);
  if (!SHOT) updateFishing(dt);   /* ?shot= đóng băng phase để chụp đúng trạng thái */
  if (!SHOT) updateFightAnim(dt);
  if (!frozenShot) ambient.forEach(function (a) {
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
    if (p.kind === 'heart') A.icon(c, 'heart', p.x, p.y, p.r * 2.6);
    else if (p.kind === 'spark') A.icon(c, 'sparkles', p.x, p.y, 40);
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
    var w = Math.min(W - 32, c.measureText(t2.msg).width + 92);
    var y = NAV_Y - 78 - (toasts.length - 1 - i) * 68;
    c.save(); c.shadowColor = 'rgba(5,25,35,.5)'; c.shadowBlur = 12; c.shadowOffsetY = 5;
    c.fillStyle = '#123f4c'; A.rr(c, (W - w) / 2, y - 30, w, 60, 30); c.fill(); c.restore();
    A.texture(c, 'wood-dark-teal', (W - w) / 2, y - 30, w, 60, 30, 'rgba(5,28,38,.3)');
    c.strokeStyle = 'rgba(240,215,170,.8)'; c.lineWidth = 2.4; A.rr(c, (W - w) / 2 + 1, y - 29, w - 2, 58, 29); c.stroke();
    A.icon(c, 'sparkles', (W - w) / 2 + 32, y, 48);
    fitTxt(t2.msg, W / 2 + 22, y + 1, 23, '#fff3d9', 'center', w - 82, 800);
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
  else if (SHOT && SHOT.indexOf('v5') === 0) {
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
    seedFightShot(V5SHOTS[SHOT] || V5SHOTS.v5good);
  }
  else if (SHOT === 'v4species' || SHOT === 'v4species-seen') {
    /* đúng ca máy thật: koi Ao Làng, Sử Thi, đêm, mô tả dài */
    T = 4.2; screen = 'collection'; ui.colLoc = 0;
    if (SHOT === 'v4species') delete S.collection.ao10;
    else S.collection.ao10 = { n: 7, best: 61 };
    modal = { type:'species', sp: L.SPECIES_BY_ID.ao10 };
  }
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
    return { label:b.label, x:b.x, y:b.y, w:b.w, h:b.h, disabled:!!b.o.disabled }; }); },
  fishing: function () { return fishing; },
  save: function () { save(true); }, version: 'v5', assetsReady: function () { return A.assetsReady(); },
  v3Ready: function () { return A.v3Ready(); }, v3Failed: function () { return A.v3Failed(); },
  v3Requested: function () { return A.v3Requested(); },
  v4Ready: function () { return A.v4Ready(); }, v4Failed: function () { return A.v4Failed(); },
  v4Requested: function () { return A.v4Requested(); },
  v4MetadataPlaceholder: function () { return A.v4MetadataPlaceholder; },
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
  /* móc test thuần: chạy đúng animator thật với gameplay giả lập, không cheat UI */
  fightAnimTest: { make: makeFightAnim, step: stepFightAnimator,
    desired: desiredFightState, fishTarget: fightFishTarget,
    snapshot: fightAnimSnapshot, waterY: WATER_Y },
  speciesLayout: function () { return lastSpeciesLayout; },
  openSpecies: function (id) { screen = 'collection';
    ui.colLoc = L.SPECIES_BY_ID[id].loc; modal = { type:'species', sp: L.SPECIES_BY_ID[id] }; },
  species: function () { return L.SPECIES; },
  openModal: function (t) { modal = { type: t }; }
};
requestAnimationFrame(frame);
})();
