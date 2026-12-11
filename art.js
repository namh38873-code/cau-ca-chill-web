'use strict';
/* Câu Cá Chill v1 — toàn bộ hình vẽ nguyên bản bằng Canvas (không ảnh mạng). */
(function () {
var TAU = Math.PI * 2;
function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function ell(c, x, y, rx, ry, col, rot) {
  c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fill();
}
function line(c, x1, y1, x2, y2, col, w) {
  c.strokeStyle = col; c.lineWidth = w || 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
function grad(c, y1, y2, a, b) { var g = c.createLinearGradient(0, y1, 0, y2); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function shade(hex, f) {
  var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
  function m(v) { return Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))); }
  return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
}
function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/* ---------------- Cá ---------------- */
function drawFish(c, sp, variant, x, y, size, dir, t, opts) {
  opts = opts || {};
  var L = size, H = size * (0.40 + (sp.index % 3) * 0.045);
  var wag = Math.sin(t * 6 + (opts.phase || 0)) * 0.16;
  c.save(); c.translate(x, y); c.scale(dir || 1, 1);
  if (opts.rot) c.rotate(opts.rot);
  if (opts.alpha !== undefined) c.globalAlpha = opts.alpha;
  var body = sp.body, fin = sp.fin;
  if (variant === 'vang') { body = '#f2b52e'; fin = '#ffe3a3'; }
  if (opts.silhouette) { body = opts.silhouette; fin = opts.silhouette; }

  /* đuôi */
  c.save(); c.translate(-L * 0.42, 0); c.rotate(wag);
  c.fillStyle = opts.silhouette ? fin : shade(fin[0] === '#' ? fin : '#888888', 0.92);
  c.beginPath(); c.moveTo(6, 0);
  c.quadraticCurveTo(-L * 0.20, -H * 0.62, -L * 0.30, -H * 0.66);
  c.quadraticCurveTo(-L * 0.20, 0, -L * 0.30, H * 0.66);
  c.quadraticCurveTo(-L * 0.20, H * 0.62, 6, 0); c.fill(); c.restore();

  /* vây lưng */
  c.fillStyle = fin;
  c.beginPath(); c.moveTo(-L * 0.22, -H * 0.38);
  c.quadraticCurveTo(-L * 0.02, -H * 0.86, L * 0.18, -H * 0.46);
  c.quadraticCurveTo(0, -H * 0.30, -L * 0.22, -H * 0.38); c.fill();
  /* vây bụng */
  c.beginPath(); c.moveTo(-L * 0.18, H * 0.38);
  c.quadraticCurveTo(-L * 0.04, H * 0.78, L * 0.10, H * 0.42); c.closePath(); c.fill();

  /* thân */
  var g;
  if (variant === 'cauvong' && !opts.silhouette) {
    g = c.createLinearGradient(-L / 2, 0, L / 2, 0);
    ['#ff5a6e','#ffb52e','#f7e94e','#4fc98a','#3fa9f5','#b06df0'].forEach(function (col, i) {
      g.addColorStop(i / 5, col);
    });
  } else {
    g = c.createLinearGradient(0, -H / 2, 0, H / 2);
    g.addColorStop(0, opts.silhouette ? body : shade(body, 1.18));
    g.addColorStop(0.55, body);
    g.addColorStop(1, opts.silhouette ? body : fin);
  }
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(L * 0.5, 0);
  c.bezierCurveTo(L * 0.34, -H * 0.62, -L * 0.10, -H * 0.58, -L * 0.46, -H * 0.10);
  c.quadraticCurveTo(-L * 0.50, 0, -L * 0.46, H * 0.10);
  c.bezierCurveTo(-L * 0.10, H * 0.58, L * 0.34, H * 0.62, L * 0.5, 0);
  c.fill();

  if (!opts.silhouette) {
    /* hoa văn theo loài */
    c.save();
    c.beginPath();
    c.moveTo(L * 0.5, 0);
    c.bezierCurveTo(L * 0.34, -H * 0.62, -L * 0.10, -H * 0.58, -L * 0.46, -H * 0.10);
    c.quadraticCurveTo(-L * 0.50, 0, -L * 0.46, H * 0.10);
    c.bezierCurveTo(-L * 0.10, H * 0.58, L * 0.34, H * 0.62, L * 0.5, 0);
    c.clip();
    var pat = sp.index % 4, i;
    c.globalAlpha *= 0.5;
    if (pat === 0) {                       /* sọc dọc */
      c.fillStyle = shade(body[0] === '#' ? body : '#666666', 0.72);
      for (i = 0; i < 4; i++) {
        c.save(); c.translate(-L * 0.30 + i * L * 0.17, 0); c.rotate(0.18);
        c.fillRect(-L * 0.035, -H * 0.7, L * 0.07, H * 1.4); c.restore();
      }
    } else if (pat === 1) {                /* đốm */
      c.fillStyle = fin;
      for (i = 0; i < 9; i++)
        circ(c, -L * 0.36 + hash(sp.index * 31 + i) * L * 0.66,
             (hash(sp.index * 57 + i) - 0.5) * H * 0.8, L * (0.03 + hash(i + sp.loc) * 0.035), fin);
    } else if (pat === 2) {                /* vệt ngang sáng */
      c.fillStyle = 'rgba(255,255,255,.75)';
      c.beginPath(); c.ellipse(-L * 0.02, -H * 0.05, L * 0.44, H * 0.11, -0.04, 0, TAU); c.fill();
    } else {                               /* vảy */
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(1.2, L * 0.012);
      for (var r2 = -2; r2 <= 2; r2++) for (i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(-L * 0.34 + i * L * 0.13 + (r2 % 2) * L * 0.05, r2 * H * 0.2, L * 0.075, -1.1, 1.1);
        c.stroke();
      }
    }
    c.restore();
    /* mang + vây ngực */
    c.strokeStyle = 'rgba(20,40,60,.35)'; c.lineWidth = Math.max(1.5, L * 0.016);
    c.beginPath(); c.arc(L * 0.20, 0, H * 0.42, -1.15, 1.15); c.stroke();
    c.save(); c.translate(L * 0.10, H * 0.14); c.rotate(0.5 + wag * 0.8);
    c.fillStyle = fin;
    c.beginPath(); c.ellipse(-L * 0.06, H * 0.10, L * 0.11, H * 0.13, 0.6, 0, TAU); c.fill(); c.restore();
    /* mắt + miệng */
    circ(c, L * 0.36, -H * 0.10, Math.max(3, L * 0.052), '#ffffff');
    circ(c, L * 0.375, -H * 0.10, Math.max(2, L * 0.033), '#17242f');
    circ(c, L * 0.39, -H * 0.15, Math.max(1, L * 0.013), '#ffffff');
    c.strokeStyle = 'rgba(20,40,60,.55)'; c.lineWidth = Math.max(1.4, L * 0.014); c.lineCap = 'round';
    c.beginPath(); c.arc(L * 0.475, H * 0.07, L * 0.045, 2.4, 4.4); c.stroke();
    ell(c, L * 0.30, H * 0.13, L * 0.05, H * 0.09, 'rgba(255,140,160,.45)');
  }
  c.restore();
}

/* ---------------- Nhân vật + mèo ---------------- */
function drawCat(c, x, y, s, t, happy) {
  c.save(); c.translate(x, y); c.scale(s, s);
  var wag = Math.sin(t * (happy ? 9 : 2.4)) * 0.35;
  ell(c, 0, 6, 44, 10, 'rgba(30,40,50,.18)');
  /* đuôi */
  c.strokeStyle = '#e8934a'; c.lineWidth = 13; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-30, 0);
  c.quadraticCurveTo(-66, -6, -62 + wag * 22, -52); c.stroke();
  c.strokeStyle = '#fff3e2'; c.lineWidth = 13;
  c.beginPath(); c.moveTo(-63 + wag * 18, -38); c.lineTo(-62 + wag * 22, -52); c.stroke();
  /* thân ngồi */
  c.fillStyle = '#f2a65a';
  c.beginPath(); c.moveTo(-36, 4);
  c.bezierCurveTo(-42, -46, -22, -74, 2, -76);
  c.bezierCurveTo(30, -74, 40, -40, 36, 4); c.closePath(); c.fill();
  ell(c, 4, -30, 20, 32, '#fff3e2');
  c.strokeStyle = 'rgba(190,110,40,.55)'; c.lineWidth = 5;
  [-58, -44, -30].forEach(function (yy) {
    c.beginPath(); c.moveTo(-34, yy + 6); c.quadraticCurveTo(-24, yy, -14, yy + 4); c.stroke();
  });
  ell(c, -14, 4, 15, 8, '#fff3e2'); ell(c, 22, 4, 15, 8, '#fff3e2');
  /* đầu */
  var bob = Math.sin(t * 2) * 2;
  c.save(); c.translate(4, -92 + bob);
  [[-26,-16,-34,-48], [30,-16,38,-48]].forEach(function (e) {
    c.fillStyle = '#f2a65a'; c.beginPath();
    c.moveTo(e[0] - 12, e[1] + 8); c.lineTo(e[2], e[3]); c.lineTo(e[0] + 16, e[1] - 4); c.closePath(); c.fill();
    c.fillStyle = '#ffc2c9'; c.beginPath();
    c.moveTo(e[0] - 4, e[1] + 2); c.lineTo(e[2] + 2, e[3] + 12); c.lineTo(e[0] + 9, e[1] - 2); c.closePath(); c.fill();
  });
  circ(c, 0, 0, 36, '#f6b06a');
  ell(c, 2, 14, 22, 16, '#fff3e2');
  c.strokeStyle = 'rgba(190,110,40,.6)'; c.lineWidth = 4.5;
  [-12, 0, 12].forEach(function (xx) { line(c, xx, -34, xx, -22, 'rgba(190,110,40,.6)', 4.5); });
  if (happy) {
    c.strokeStyle = '#3a2a20'; c.lineWidth = 4; c.lineCap = 'round';
    [-15, 17].forEach(function (xx) { c.beginPath(); c.arc(xx, -2, 7, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); });
  } else {
    circ(c, -15, -4, 5.5, '#3a2a20'); circ(c, 17, -4, 5.5, '#3a2a20');
    circ(c, -13, -6, 2, '#fff'); circ(c, 19, -6, 2, '#fff');
  }
  c.fillStyle = '#e06a7d'; c.beginPath();
  c.moveTo(-4, 6); c.lineTo(8, 6); c.lineTo(2, 13); c.closePath(); c.fill();
  c.strokeStyle = '#8a5a40'; c.lineWidth = 3;
  c.beginPath(); c.arc(-4, 12, 7, 0.2, 2.4); c.stroke();
  c.beginPath(); c.arc(8, 12, 7, 0.7, 2.9); c.stroke();
  c.strokeStyle = 'rgba(90,70,60,.5)'; c.lineWidth = 2.2;
  [[-34,4,-14,8],[-34,14,-14,13],[38,4,18,8],[38,14,18,13]].forEach(function (w) {
    line(c, w[0], w[1], w[2], w[3], 'rgba(90,70,60,.5)', 2.2);
  });
  ell(c, -24, 10, 8, 5, 'rgba(255,140,160,.5)'); ell(c, 28, 10, 8, 5, 'rgba(255,140,160,.5)');
  c.restore(); c.restore();
}

/* Nhân vật ngồi câu, nhìn sang phải. Trả về điểm tay cầm cần. */
function drawCharacter(c, x, y, s, t, pose) {
  c.save(); c.translate(x, y); c.scale(s, s);
  var bob = Math.sin(t * 1.8) * 2.5;
  var lean = pose === 'fight' ? -0.10 : pose === 'cast' ? 0.08 : 0;
  ell(c, 0, 8, 62, 11, 'rgba(30,40,50,.20)');
  /* chân đung đưa */
  var swing = Math.sin(t * 2.2) * 7;
  [[18, '#f0bd93', swing], [44, '#f7cba3', -swing]].forEach(function (leg) {
    c.strokeStyle = leg[1]; c.lineWidth = 19; c.lineCap = 'round';
    c.beginPath(); c.moveTo(6, -14); c.lineTo(leg[0] + 22, -10);
    c.lineTo(leg[0] + 24 + leg[2], 52); c.stroke();
    c.save(); c.translate(leg[0] + 26 + leg[2], 58); c.rotate(leg[2] * 0.012);
    c.fillStyle = '#e05a4e'; rr(c, -8, -8, 38, 17, 8); c.fill();
    c.fillStyle = '#ffffff'; rr(c, -8, 4, 38, 7, 3); c.fill(); c.restore();
  });
  c.save(); c.rotate(lean); c.translate(0, bob);
  /* quần short */
  c.fillStyle = '#33566e'; rr(c, -34, -34, 78, 36, 14); c.fill();
  /* áo hoodie xanh ngọc */
  var g = grad(c, -128, -20, '#2fb3a3', '#17806f');
  c.fillStyle = g;
  c.beginPath(); c.moveTo(-40, -18);
  c.bezierCurveTo(-48, -78, -38, -122, -4, -130);
  c.bezierCurveTo(34, -134, 48, -96, 44, -52);
  c.bezierCurveTo(42, -30, 38, -20, 30, -16); c.closePath(); c.fill();
  c.fillStyle = '#f2c14e'; rr(c, -42, -34, 86, 13, 6); c.fill();       /* đai áo */
  c.fillStyle = 'rgba(255,255,255,.9)';                                /* túi */
  c.beginPath(); c.moveTo(-6, -62); c.lineTo(34, -62); c.lineTo(26, -36); c.lineTo(2, -36); c.closePath(); c.fill();
  circ(c, -26, -96, 15, '#17806f');                                    /* mũ hoodie sau lưng */
  /* tay xa */
  c.strokeStyle = '#17806f'; c.lineWidth = 21; c.lineCap = 'round';
  c.beginPath(); c.moveTo(16, -108); c.quadraticCurveTo(48, -92, 66, -70); c.stroke();
  /* đầu */
  c.save(); c.translate(6, -158);
  circ(c, -6, 6, 34, '#4a3226');                                       /* tóc sau */
  circ(c, 2, 2, 34, '#f7cba3');
  c.fillStyle = '#4a3226';
  c.beginPath(); c.arc(0, -4, 35, Math.PI * 0.95, Math.PI * 1.95);
  c.quadraticCurveTo(18, -16, 2, -8); c.quadraticCurveTo(-16, -18, -34, -2); c.closePath(); c.fill();
  circ(c, -16, 8, 8, '#f7cba3');                                       /* tai */
  /* mặt */
  if (pose === 'fight') {
    circ(c, 20, 2, 5, '#2b1d16'); circ(c, 21.5, 0, 1.8, '#fff');
    line(c, 12, -10, 27, -6, '#4a3226', 4);
    ell(c, 28, 18, 6, 7, '#a34e3d');
  } else {
    c.strokeStyle = '#2b1d16'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.arc(20, 4, 6.5, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    c.beginPath(); c.arc(24, 13, 8, 0.25, 1.9); c.stroke();
  }
  ell(c, 12, 14, 9, 6, 'rgba(255,140,160,.55)');
  /* mũ rơm */
  c.save(); c.rotate(-0.07);
  ell(c, 2, -26, 58, 13, '#e3b96a');
  ell(c, 2, -29, 58, 13, '#f0cd82');
  c.fillStyle = '#e3b96a';
  c.beginPath(); c.arc(0, -28, 33, Math.PI, TAU); c.closePath(); c.fill();
  c.fillStyle = '#e05a4e'; c.fillRect(-33, -38, 66, 11);
  c.strokeStyle = 'rgba(170,125,55,.5)'; c.lineWidth = 2;
  [-40, -20, 0, 20, 40].forEach(function (xx) {
    c.beginPath(); c.ellipse(2, -29, Math.abs(xx) + 8, 4 + Math.abs(xx) * 0.16, 0, 0, Math.PI); c.stroke();
  });
  c.restore(); c.restore();
  /* tay gần cầm cần */
  c.strokeStyle = '#1d9685'; c.lineWidth = 23; c.lineCap = 'round';
  c.beginPath(); c.moveTo(22, -112); c.quadraticCurveTo(58, -104, 78, -80); c.stroke();
  circ(c, 80, -78, 12, '#f7cba3');
  c.restore(); c.restore();
  return { x: x + 80 * s, y: y - 78 * s + bob * s };
}

/* ---------------- Cảnh câu cá ---------------- */
function tree(c, x, y, s, col, col2) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#6b4a30';
  c.beginPath(); c.moveTo(-7, 0); c.quadraticCurveTo(-3, -60, -14, -92);
  c.lineTo(-4, -96); c.quadraticCurveTo(0, -70, 4, -98); c.lineTo(12, -94);
  c.quadraticCurveTo(6, -55, 8, 0); c.closePath(); c.fill();
  [[0,-128,52],[-42,-102,38],[42,-104,40],[-18,-152,36],[24,-150,34]].forEach(function (b, i) {
    circ(c, b[0], b[1], b[2], i % 2 ? col2 : col);
  });
  c.globalAlpha = 0.35; c.fillStyle = '#ffffff';
  [[-20,-140,20],[18,-122,14]].forEach(function (b) { circ(c, b[0], b[1], b[2], '#ffffff'); });
  c.globalAlpha = 1; c.restore();
}
function cloud(c, x, y, s, col) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = col;
  [[0,0,34],[-34,6,24],[34,6,26],[-12,-12,26],[16,-10,22]].forEach(function (b) {
    c.beginPath(); c.arc(b[0], b[1], b[2], 0, TAU); c.fill();
  });
  c.fillRect(-52, 0, 106, 20); c.restore();
}
function plant(c, x, y, h, t, col, seed) {
  c.strokeStyle = col; c.lineCap = 'round';
  for (var i = 0; i < 5; i++) {
    var sway = Math.sin(t * 1.3 + seed + i) * 10, dx = (i - 2) * 9;
    c.lineWidth = 6 - Math.abs(i - 2);
    c.beginPath(); c.moveTo(x + dx, y);
    c.bezierCurveTo(x + dx - 8, y - h * 0.4, x + dx + 12 + sway, y - h * 0.7,
                    x + dx * 1.7 + sway, y - h * (0.75 + hash(seed + i) * 0.3));
    c.stroke();
  }
}

function drawScene(c, v) {
  /* v: {x,y,w,h, loc, env, t, corner[], bobber, rodColor, pose, bend, fishUnder, catHappy, hideActors} */
  var X = v.x, Y = v.y, W = v.w, H = v.h, loc = v.loc, env = v.env, t = v.t;
  var waterY = Y + H * 0.52;
  c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip();
  var skyA = loc.sky[0], skyB = loc.sky[1];
  if (env.night && loc.kind !== 'moon') { skyA = '#1d2a52'; skyB = '#3d4a7d'; }
  else if (env.dusk) { skyA = '#7a6bb5'; skyB = '#ffb37a'; }
  if (env.weather === 'mua' && !env.night) { skyA = '#6d87a0'; skyB = '#b8c8d4'; }
  c.fillStyle = grad(c, Y, waterY, skyA, skyB); c.fillRect(X, Y, W, waterY - Y);

  /* sao + trăng / mặt trời */
  var i;
  if (env.night || loc.kind === 'moon') {
    for (i = 0; i < 70; i++) {
      var sx = X + hash(i * 3.1) * W, sy = Y + hash(i * 7.7) * H * 0.42;
      c.globalAlpha = 0.35 + Math.abs(Math.sin(t * 2 + i)) * 0.65;
      circ(c, sx, sy, hash(i) * 2.2 + 0.8, '#ffffff');
    }
    c.globalAlpha = 1;
    var mx = X + W * 0.86, my = Y + H * 0.24, mr = loc.kind === 'moon' || env.event === 'trangtron' ? 58 : 38;
    var glow = c.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 2.6);
    glow.addColorStop(0, 'rgba(240,240,255,.55)'); glow.addColorStop(1, 'rgba(240,240,255,0)');
    c.fillStyle = glow; c.fillRect(mx - mr * 2.6, my - mr * 2.6, mr * 5.2, mr * 5.2);
    circ(c, mx, my, mr, '#f4f1e2');
    [[-0.3,-0.2,0.16],[0.25,0.1,0.12],[0.05,0.42,0.09],[-0.45,0.3,0.08]].forEach(function (p) {
      circ(c, mx + p[0] * mr, my + p[1] * mr, p[2] * mr, '#ded8c4');
    });
    if (env.event !== 'trangtron' && loc.kind !== 'moon')
      circ(c, mx + mr * 0.42, my - mr * 0.12, mr * 0.92, skyA);
  } else {
    var sunX = X + W * (env.dusk ? 0.74 : 0.82), sunY = Y + H * (env.dusk ? 0.34 : 0.14);
    var sg = c.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
    sg.addColorStop(0, 'rgba(255,225,140,.95)'); sg.addColorStop(0.35, 'rgba(255,205,110,.45)');
    sg.addColorStop(1, 'rgba(255,205,110,0)');
    c.fillStyle = sg; c.fillRect(sunX - 150, sunY - 150, 300, 300);
    circ(c, sunX, sunY, env.dusk ? 46 : 38, env.dusk ? '#ff9d5c' : '#ffd76e');
    circ(c, sunX, sunY, env.dusk ? 38 : 31, env.dusk ? '#ffb37a' : '#ffe79a');
  }
  /* mây */
  var cloudCol = env.night ? 'rgba(70,84,130,.85)' : env.weather === 'nang' ? 'rgba(255,255,255,.95)' : 'rgba(205,216,228,.95)';
  var nCloud = env.weather === 'nang' ? 3 : 6;
  for (i = 0; i < nCloud; i++) {
    var cx = X + ((hash(i * 11) * W * 1.3 + t * (7 + i * 2)) % (W + 260)) - 130;
    cloud(c, cx, Y + 42 + hash(i * 5) * H * 0.17, 0.8 + hash(i * 3) * 0.7, cloudCol);
  }
  /* chim */
  if (!env.night && env.weather !== 'mua') {
    c.strokeStyle = 'rgba(40,60,80,.65)'; c.lineWidth = 3; c.lineCap = 'round';
    for (i = 0; i < 4; i++) {
      var bx = X + ((i * 190 + t * 26) % (W + 160)) - 80, by = Y + 70 + i * 26 + Math.sin(t * 2 + i) * 7;
      var flap = Math.sin(t * 7 + i * 2) * 7;
      c.beginPath(); c.moveTo(bx - 15, by + flap); c.quadraticCurveTo(bx - 5, by - 7, bx, by);
      c.quadraticCurveTo(bx + 5, by - 7, bx + 15, by + flap); c.stroke();
    }
  }

  var dark = env.night ? 0.55 : env.dusk ? 0.82 : 1;
  /* núi / đồi xa */
  c.fillStyle = shade(loc.far, dark);
  c.beginPath(); c.moveTo(X, waterY);
  if (loc.kind === 'sea') {
    c.lineTo(X, waterY - 26); c.quadraticCurveTo(X + W * 0.16, waterY - 62, X + W * 0.30, waterY - 20);
    c.lineTo(X + W * 0.72, waterY - 14); c.quadraticCurveTo(X + W * 0.88, waterY - 44, X + W, waterY - 16);
  } else {
    [[0.10,150],[0.26,86],[0.42,178],[0.58,104],[0.74,162],[0.90,96],[1.02,140]].forEach(function (p, j, a) {
      var px = X + p[0] * W, py = waterY - p[1] * (loc.kind === 'stream' || loc.kind === 'moon' ? 1.25 : 0.8);
      if (j === 0) c.lineTo(X, py + 60);
      c.quadraticCurveTo(px - W * 0.07, py + 40, px, py);
      c.quadraticCurveTo(px + W * 0.07, py + 44, X + (a[j + 1] ? a[j + 1][0] : 1.1) * W - W * 0.07, waterY - 60);
    });
  }
  c.lineTo(X + W, waterY); c.closePath(); c.fill();
  if (loc.kind === 'stream' || loc.kind === 'moon') {          /* đỉnh tuyết / sáng */
    c.fillStyle = env.night ? 'rgba(220,228,255,.8)' : 'rgba(255,255,255,.92)';
    [[0.42,178],[0.74,162],[0.10,150]].forEach(function (p) {
      var px = X + p[0] * W, py = waterY - p[1] * 1.25;
      c.beginPath(); c.moveTo(px - 30, py + 34); c.quadraticCurveTo(px, py - 4, px + 30, py + 34);
      c.quadraticCurveTo(px + 12, py + 22, px, py + 34); c.quadraticCurveTo(px - 14, py + 20, px - 30, py + 34);
      c.fill();
    });
  }
  /* thác nước suối */
  if (loc.kind === 'stream') {
    var fx = X + W * 0.86;
    c.fillStyle = shade('#5d6b73', dark);
    c.beginPath(); c.moveTo(fx - 66, waterY); c.lineTo(fx - 40, waterY - 168);
    c.lineTo(fx + 74, waterY - 182); c.lineTo(fx + 96, waterY); c.closePath(); c.fill();
    c.fillStyle = 'rgba(190,240,255,.92)';
    c.beginPath(); c.moveTo(fx - 8, waterY - 176); c.lineTo(fx + 30, waterY - 176);
    c.quadraticCurveTo(fx + 22, waterY - 80, fx + 34, waterY); c.lineTo(fx - 16, waterY);
    c.quadraticCurveTo(fx - 2, waterY - 84, fx - 8, waterY - 176); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3.5;
    for (i = 0; i < 5; i++) {
      var lx = fx - 2 + i * 8, off = (t * 220 + i * 37) % 60;
      for (var j2 = 0; j2 < 3; j2++)
        line(c, lx, waterY - 168 + off + j2 * 60, lx + 2, waterY - 140 + off + j2 * 60, 'rgba(255,255,255,.8)', 3.5);
    }
    for (i = 0; i < 9; i++)
      circ(c, fx - 22 + hash(i * 7 + Math.floor(t * 3)) * 72, waterY - 4 - hash(i) * 20, 5 + hash(i * 3) * 8, 'rgba(255,255,255,.85)');
  }
  /* hải đăng + thuyền biển */
  if (loc.kind === 'sea') {
    var hx = X + W * 0.87, hy = waterY - 18;
    c.fillStyle = shade('#54626e', dark);
    c.beginPath(); c.ellipse(hx, hy + 6, 74, 20, 0, Math.PI, TAU); c.fill();
    for (i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#e05a4e' : '#ffffff';
      var ww = 44 - i * 4;
      c.fillRect(hx - ww / 2, hy - 34 - i * 30, ww, 31);
    }
    c.fillStyle = '#33404d'; c.fillRect(hx - 20, hy - 150, 40, 28);
    circ(c, hx, hy - 136, 10, env.night ? '#ffe79a' : '#bfe6f2');
    c.fillStyle = '#e05a4e'; c.beginPath();
    c.moveTo(hx - 27, hy - 148); c.lineTo(hx, hy - 180); c.lineTo(hx + 27, hy - 148); c.closePath(); c.fill();
    if (env.night) {
      var ang = Math.sin(t * 0.7) * 0.5;
      c.save(); c.translate(hx, hy - 136); c.rotate(Math.PI + ang);
      var bg2 = c.createLinearGradient(0, 0, 320, 0);
      bg2.addColorStop(0, 'rgba(255,231,154,.5)'); bg2.addColorStop(1, 'rgba(255,231,154,0)');
      c.fillStyle = bg2; c.beginPath(); c.moveTo(0, 0); c.lineTo(320, -52); c.lineTo(320, 52); c.closePath(); c.fill();
      c.restore();
    }
    var boatX = X + W * 0.60 + Math.sin(t * 0.35) * 26, boatY = waterY - 16 + Math.sin(t * 1.6) * 4;
    c.save(); c.translate(boatX, boatY); c.rotate(Math.sin(t * 1.6) * 0.04);
    c.fillStyle = '#8a5a35'; c.beginPath();
    c.moveTo(-52, -8); c.lineTo(56, -8); c.quadraticCurveTo(40, 14, 10, 16); c.lineTo(-30, 16);
    c.quadraticCurveTo(-48, 8, -52, -8); c.fill();
    line(c, 0, -8, 0, -88, '#6b4a30', 5);
    c.fillStyle = '#ffffff'; c.beginPath();
    c.moveTo(4, -86); c.quadraticCurveTo(46, -58, 40, -14); c.lineTo(4, -14); c.closePath(); c.fill();
    c.fillStyle = '#ff8fab'; c.beginPath();
    c.moveTo(-4, -80); c.quadraticCurveTo(-34, -56, -30, -14); c.lineTo(-4, -14); c.closePath(); c.fill();
    c.restore();
  }
  /* nhà nhỏ ao làng / cầu sông */
  if (loc.kind === 'pond') {
    var nx = X + W * 0.80, ny = waterY - 30;
    c.fillStyle = shade('#f3e2c2', dark); c.fillRect(nx - 52, ny - 66, 104, 68);
    c.fillStyle = shade('#b5563d', dark); c.beginPath();
    c.moveTo(nx - 68, ny - 62); c.lineTo(nx, ny - 112); c.lineTo(nx + 68, ny - 62); c.closePath(); c.fill();
    c.fillStyle = '#6b4a30'; rr(c, nx - 14, ny - 48, 28, 50, 5); c.fill();
    c.fillStyle = env.night ? '#ffd76e' : '#9fd4e8';
    rr(c, nx - 44, ny - 52, 22, 22, 4); c.fill(); rr(c, nx + 22, ny - 52, 22, 22, 4); c.fill();
  }
  if (loc.kind === 'river') {
    c.strokeStyle = shade('#7a5a3d', dark); c.lineWidth = 10; c.lineCap = 'round';
    c.beginPath(); c.moveTo(X + W * 0.52, waterY - 34);
    c.quadraticCurveTo(X + W * 0.78, waterY - 104, X + W + 20, waterY - 40); c.stroke();
    c.lineWidth = 5;
    for (i = 0; i <= 8; i++) {
      var u = i / 8, px2 = X + W * (0.52 + u * 0.52);
      var py2 = waterY - 34 - Math.sin(u * Math.PI) * 56;
      line(c, px2, py2, px2, py2 - 30, shade('#7a5a3d', dark), 5);
    }
    c.beginPath(); c.moveTo(X + W * 0.52, waterY - 64);
    c.quadraticCurveTo(X + W * 0.78, waterY - 134, X + W + 20, waterY - 70); c.stroke();
  }
  /* bờ gần + cây */
  c.fillStyle = shade(loc.near, dark);
  c.beginPath(); c.moveTo(X, waterY + 4);
  c.quadraticCurveTo(X + W * 0.2, waterY - 46, X + W * 0.42, waterY - 12);
  c.quadraticCurveTo(X + W * 0.66, waterY - 40, X + W * 0.86, waterY - 8);
  c.quadraticCurveTo(X + W * 0.96, waterY - 24, X + W, waterY - 6);
  c.lineTo(X + W, waterY + 6); c.closePath(); c.fill();
  if (loc.kind !== 'sea') {
    tree(c, X + W * 0.66, waterY - 8, 0.72, shade(loc.near, dark * 0.92), shade(loc.near, dark * 1.12));
    tree(c, X + W * 0.95, waterY - 4, 0.95, shade(loc.near, dark * 0.88), shade(loc.near, dark * 1.1));
    tree(c, X + W * 0.47, waterY - 6, 0.52, shade(loc.near, dark), shade(loc.near, dark * 1.15));
  }

  /* ---------- dưới nước ---------- */
  var wA = env.night ? shade(loc.water[0], 0.5) : loc.water[0];
  var wB = env.night ? shade(loc.water[1], 0.55) : loc.water[1];
  c.fillStyle = grad(c, waterY, Y + H, wA, wB);
  c.fillRect(X, waterY, W, Y + H - waterY);
  /* tia sáng */
  if (!env.night) {
    c.globalAlpha = 0.13; c.fillStyle = '#ffffff';
    for (i = 0; i < 5; i++) {
      var rx = X + W * (0.14 + i * 0.2) + Math.sin(t * 0.6 + i) * 16;
      c.beginPath(); c.moveTo(rx, waterY); c.lineTo(rx + 42, waterY);
      c.lineTo(rx + 110, Y + H); c.lineTo(rx + 30, Y + H); c.closePath(); c.fill();
    }
    c.globalAlpha = 1;
  }
  /* đáy cát + đá + rong */
  c.fillStyle = shade(loc.sand, env.night ? 0.55 : 0.92);
  c.beginPath(); c.moveTo(X, Y + H);
  c.quadraticCurveTo(X + W * 0.25, Y + H - 58, X + W * 0.52, Y + H - 34);
  c.quadraticCurveTo(X + W * 0.8, Y + H - 62, X + W, Y + H - 40);
  c.lineTo(X + W, Y + H); c.closePath(); c.fill();
  for (i = 0; i < 7; i++) {
    var stx = X + 40 + hash(i * 13 + loc.level) * (W - 80);
    ell(c, stx, Y + H - 26 - hash(i * 7) * 22, 22 + hash(i) * 26, 13 + hash(i * 3) * 9,
        shade('#7d8a92', env.night ? 0.6 : 1));
    ell(c, stx - 8, Y + H - 36 - hash(i * 7) * 22, 12, 6, 'rgba(255,255,255,.35)');
  }
  var plantCol = env.night ? '#14504a' : '#1d7a5f';
  [0.06, 0.20, 0.38, 0.58, 0.76, 0.93].forEach(function (u, j) {
    plant(c, X + W * u, Y + H - 18, 90 + hash(j * 7 + loc.level) * 110, t, plantCol, j * 3.3 + loc.level);
  });
  if (loc.kind === 'sea') {                       /* san hô */
    [0.30, 0.68, 0.88].forEach(function (u, j) {
      var cxx = X + W * u, cyy = Y + H - 24;
      c.strokeStyle = j % 2 ? '#ff8fab' : '#ff7a59'; c.lineCap = 'round';
      for (var b = 0; b < 6; b++) {
        c.lineWidth = 9 - Math.abs(b - 2.5);
        c.beginPath(); c.moveTo(cxx, cyy);
        c.quadraticCurveTo(cxx + (b - 2.5) * 14, cyy - 34, cxx + (b - 2.5) * 24, cyy - 58 - hash(b + j) * 30);
        c.stroke();
        circ(c, cxx + (b - 2.5) * 24, cyy - 58 - hash(b + j) * 30, 7, j % 2 ? '#ffc2d4' : '#ffb59d');
      }
    });
  }
  /* cá bơi dưới nước (loài thật của địa điểm) */
  if (v.ambient) v.ambient.forEach(function (a) {
    drawFish(c, a.sp, '', a.x, a.y, a.size, a.dir, t, { phase: a.phase, alpha: env.night ? 0.75 : 0.92 });
  });
  /* bong bóng */
  c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 2;
  for (i = 0; i < 16; i++) {
    var speed = 22 + hash(i * 3) * 30;
    var byy = Y + H - ((t * speed + hash(i * 9) * H) % (H * 0.46));
    var bxx = X + hash(i * 17) * W + Math.sin(t * 2 + i) * 6;
    c.beginPath(); c.arc(bxx, byy, 2.5 + hash(i) * 4, 0, TAU); c.stroke();
  }
  /* mặt nước gợn */
  c.fillStyle = 'rgba(255,255,255,.28)';
  c.beginPath(); c.moveTo(X, waterY + 8);
  for (var px3 = 0; px3 <= W; px3 += 18)
    c.lineTo(X + px3, waterY + Math.sin(px3 * 0.045 + t * 2.6) * 4.5);
  c.lineTo(X + W, waterY + 14); c.lineTo(X, waterY + 14); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.lineCap = 'round';
  for (i = 0; i < 12; i++) {
    var wx = X + ((hash(i * 23) * W + t * 18) % W), wy = waterY + 16 + hash(i * 7) * 66;
    var wl = 18 + hash(i * 3) * 34;
    c.globalAlpha = 0.25 + Math.abs(Math.sin(t * 1.7 + i * 2)) * 0.55;
    c.beginPath(); c.moveTo(wx, wy);
    c.quadraticCurveTo(wx + wl / 2, wy - 5, wx + wl, wy); c.stroke();
  }
  c.globalAlpha = 1;
  /* phản chiếu trăng/nắng */
  var reflX = X + W * 0.84;
  c.fillStyle = env.night || loc.kind === 'moon' ? 'rgba(230,235,255,.38)' : 'rgba(255,215,130,.30)';
  for (i = 0; i < 9; i++) {
    var rw = 14 + i * 9 + Math.sin(t * 3 + i * 2) * 8;
    rr(c, reflX - rw / 2 + Math.sin(t * 2 + i) * 7, waterY + 12 + i * 17, rw, 5, 3); c.fill();
  }
  /* lá sen */
  if (loc.kind === 'lotus' || loc.kind === 'pond') {
    var pads = loc.kind === 'lotus' ? 9 : 4;
    for (i = 0; i < pads; i++) {
      var lx2 = X + W * (0.40 + hash(i * 19) * 0.58), ly2 = waterY + 14 + hash(i * 7) * 92;
      var lr = 24 + hash(i * 3) * 26;
      c.fillStyle = shade('#2e8f63', env.night ? 0.6 : 1);
      c.beginPath(); c.ellipse(lx2, ly2 + Math.sin(t * 1.8 + i) * 3, lr, lr * 0.34, 0, 0.35, TAU - 0.35);
      c.lineTo(lx2, ly2); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(lx2, ly2 + Math.sin(t * 1.8 + i) * 3, lr * 0.7, lr * 0.22, 0, 0.4, TAU - 0.4); c.stroke();
      if (i % 3 === 0) drawLotus(c, lx2 + lr * 0.3, ly2 - 12 + Math.sin(t * 1.8 + i) * 3, 1);
    }
  }
  /* đom đóm đêm */
  if (env.night || loc.kind === 'moon') {
    for (i = 0; i < 18; i++) {
      var fxx = X + hash(i * 29) * W + Math.sin(t * 0.8 + i * 3) * 34;
      var fyy = waterY - 20 - hash(i * 11) * H * 0.26 + Math.cos(t * 1.1 + i) * 16;
      c.globalAlpha = 0.25 + Math.abs(Math.sin(t * 2.4 + i * 2.7)) * 0.75;
      circ(c, fxx, fyy, 6, 'rgba(255,240,160,.35)');
      circ(c, fxx, fyy, 2.6, '#fff0a0');
    }
    c.globalAlpha = 1;
  }

  if (!v.hideActors) drawDockAndActors(c, v, waterY);

  /* mưa */
  if (env.weather === 'mua') {
    c.strokeStyle = 'rgba(210,235,255,.75)'; c.lineWidth = 2.4; c.lineCap = 'round';
    for (i = 0; i < 90; i++) {
      var rxx = X + ((hash(i * 31) * (W + 160) + t * 130) % (W + 160)) - 80;
      var ryy = Y + ((hash(i * 13) * H * 0.62 + t * 620) % (H * 0.62));
      line(c, rxx, ryy, rxx - 7, ryy + 22, 'rgba(210,235,255,.7)', 2.4);
    }
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2;
    for (i = 0; i < 14; i++) {
      var phase = (t * 1.4 + hash(i * 7)) % 1;
      c.globalAlpha = 1 - phase;
      c.beginPath(); c.ellipse(X + hash(i * 37) * W, waterY + 10 + hash(i * 5) * 80,
        6 + phase * 26, 2 + phase * 7, 0, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    if (env.event === 'muaca') {                  /* cá nhảy trong mưa cá */
      for (i = 0; i < 5; i++) {
        var jp = (t * 0.55 + i * 0.21) % 1;
        if (jp < 0.55 && v.ambient && v.ambient[i]) {
          var jx = X + W * (0.45 + hash(i * 41 + Math.floor(t * 0.55 + i * 0.21)) * 0.5);
          var jy = waterY - Math.sin(jp / 0.55 * Math.PI) * 86;
          drawFish(c, v.ambient[i].sp, '', jx, jy, 62, i % 2 ? 1 : -1, t,
            { rot: (jp / 0.55 - 0.5) * 1.6 * (i % 2 ? 1 : -1), phase: i });
        }
      }
    }
  }
  c.restore();
  return { waterY: waterY };
}
function drawLotus(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  [[-16, 2, -0.7], [16, 2, 0.7], [-8, -4, -0.35], [8, -4, 0.35], [0, -8, 0]].forEach(function (p, i) {
    c.save(); c.translate(p[0], p[1]); c.rotate(p[2]);
    c.fillStyle = i === 4 ? '#ffd0dd' : '#ff9ebc';
    c.beginPath(); c.moveTo(0, 8);
    c.quadraticCurveTo(-11, -6, 0, -24); c.quadraticCurveTo(11, -6, 0, 8); c.fill();
    c.restore();
  });
  circ(c, 0, 0, 6, '#f2c14e');
  c.restore();
}

function drawDockAndActors(c, v, waterY) {
  var X = v.x, t = v.t, corner = v.corner || [];
  var dockY = waterY - 26, dockEnd = X + 316;
  /* góc chill: cây anh đào / lều phía sau */
  if (corner.indexOf('cay') >= 0) {
    tree(c, X + 58, dockY + 6, 1.25, '#f2a8c4', '#ffc9da');
    for (var i = 0; i < 14; i++) {
      var pp = (t * 0.12 + hash(i * 7)) % 1;
      c.save();
      c.translate(X + 40 + pp * 260 + Math.sin(t * 2 + i) * 18, dockY - 220 + pp * 230);
      c.rotate(t * 2 + i);
      ell(c, 0, 0, 7, 4.5, 'rgba(255,183,205,.9)');
      c.restore();
    }
  }
  if (corner.indexOf('leu') >= 0) {
    c.fillStyle = '#2f8f7d';
    c.beginPath(); c.moveTo(X + 6, dockY + 4); c.lineTo(X + 78, dockY - 118);
    c.lineTo(X + 152, dockY + 4); c.closePath(); c.fill();
    c.fillStyle = '#1d6657';
    c.beginPath(); c.moveTo(X + 52, dockY + 4); c.lineTo(X + 80, dockY - 76);
    c.lineTo(X + 108, dockY + 4); c.closePath(); c.fill();
    c.fillStyle = '#f2c14e';
    c.beginPath(); c.moveTo(X + 78, dockY - 118); c.lineTo(X + 104, dockY - 108);
    c.lineTo(X + 78, dockY - 98); c.closePath(); c.fill();
  }
  /* cọc cầu */
  [46, 150, 256, 306].forEach(function (px) {
    c.fillStyle = '#6b4a30'; c.fillRect(X + px, dockY, 17, 150);
    c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(X + px, dockY, 6, 150);
  });
  /* ván cầu */
  c.fillStyle = '#8a6238'; rr(c, X - 6, dockY + 8, dockEnd - X + 12, 18, 6); c.fill();
  for (var px2 = 0; px2 < 9; px2++) {
    c.fillStyle = px2 % 2 ? '#a97c50' : '#b8895a';
    rr(c, X + px2 * 37 - 4, dockY - 6, 34, 18, 5); c.fill();
    circ(c, X + px2 * 37 + 4, dockY + 3, 2.4, 'rgba(90,60,35,.7)');
    circ(c, X + px2 * 37 + 22, dockY + 3, 2.4, 'rgba(90,60,35,.7)');
  }
  /* thùng + giỏ cá trên cầu */
  c.fillStyle = '#3fa9f5';
  c.beginPath(); c.moveTo(X + 262, dockY - 46); c.lineTo(X + 306, dockY - 46);
  c.lineTo(X + 300, dockY - 4); c.lineTo(X + 268, dockY - 4); c.closePath(); c.fill();
  ell(c, X + 284, dockY - 46, 23, 7, '#bfe6f2');
  c.strokeStyle = '#2b7fb5'; c.lineWidth = 4;
  c.beginPath(); c.arc(X + 284, dockY - 46, 23, Math.PI, TAU); c.stroke();
  /* thảm picnic */
  if (corner.indexOf('tham') >= 0) {
    c.save(); c.translate(X + 96, dockY - 2);
    for (var a = 0; a < 5; a++) for (var b = 0; b < 2; b++) {
      c.fillStyle = (a + b) % 2 ? '#e05a4e' : '#fff3e2';
      c.fillRect(a * 18 - 46 + b * 5, -6 + b * 7, 18, 7);
    }
    c.fillStyle = '#a97c50'; rr(c, -58, -34, 38, 28, 6); c.fill();
    c.strokeStyle = '#8a6238'; c.lineWidth = 4;
    c.beginPath(); c.arc(-39, -34, 17, Math.PI, TAU); c.stroke();
    circ(c, 22, -12, 9, '#ffffff'); circ(c, 22, -12, 6, '#b5763d');
    c.restore();
  }
  /* ô che nắng */
  if (corner.indexOf('o') >= 0) {
    var ox = X + 150;
    line(c, ox, dockY, ox + 14, dockY - 232, '#7a7a7a', 6);
    c.save(); c.translate(ox + 14, dockY - 232); c.rotate(0.10);
    for (var s2 = 0; s2 < 6; s2++) {
      c.fillStyle = s2 % 2 ? '#ffffff' : '#ff7a59';
      c.beginPath(); c.moveTo(0, 0);
      c.arc(0, 6, 106, Math.PI + s2 * Math.PI / 6, Math.PI + (s2 + 1) * Math.PI / 6);
      c.closePath(); c.fill();
    }
    circ(c, 0, -6, 8, '#f2c14e');
    c.restore();
  }
  /* ghế */
  var charX = X + 196, charY = dockY - 4;
  if (corner.indexOf('ghe') >= 0) {
    c.strokeStyle = '#7a5a3d'; c.lineWidth = 9; c.lineCap = 'round';
    line(c, charX - 44, dockY, charX - 38, dockY - 118, '#7a5a3d', 9);
    line(c, charX + 30, dockY, charX + 24, dockY - 30, '#7a5a3d', 9);
    c.fillStyle = '#2f8f7d';
    c.save(); c.translate(charX - 40, dockY - 118); c.rotate(0.10);
    rr(c, -8, 0, 26, 96, 10); c.fill(); c.restore();
    rr(c, charX - 46, dockY - 38, 84, 17, 8); c.fill();
    charY = dockY - 34;
  }
  /* đèn lồng trên cọc */
  if (corner.indexOf('den') >= 0) {
    var dx = X + 308;
    line(c, dx, dockY, dx, dockY - 150, '#6b4a30', 8);
    line(c, dx, dockY - 150, dx - 40, dockY - 150, '#6b4a30', 7);
    var sway = Math.sin(t * 1.6) * 6;
    line(c, dx - 40, dockY - 150, dx - 40 + sway, dockY - 128, '#444', 3);
    var lg = c.createRadialGradient(dx - 40 + sway, dockY - 104, 4, dx - 40 + sway, dockY - 104, 78);
    lg.addColorStop(0, 'rgba(255,210,120,.75)'); lg.addColorStop(1, 'rgba(255,210,120,0)');
    c.fillStyle = lg; c.fillRect(dx - 120 + sway, dockY - 182, 160, 160);
    ell(c, dx - 40 + sway, dockY - 104, 24, 28, '#ff8a4a');
    ell(c, dx - 40 + sway, dockY - 104, 15, 28, '#ffb37a');
    ell(c, dx - 40 + sway, dockY - 104, 6, 28, '#ffe0a8');
    c.fillStyle = '#b5563d'; c.fillRect(dx - 52 + sway, dockY - 134, 24, 7);
    c.fillRect(dx - 52 + sway, dockY - 80, 24, 7);
  }
  /* mèo Mochi */
  drawCat(c, X + 88, dockY - 2, 0.92, t, v.catHappy);
  /* nhân vật + cần */
  var hand = drawCharacter(c, charX, charY, 1.02, t, v.pose);
  var bend = v.bend || 0;                       /* 0 thẳng .. 1 cong hết */
  var tipX, tipY;
  if (v.pose === 'idle') { tipX = hand.x + 150; tipY = hand.y - 128; }
  else { tipX = hand.x + 196 - bend * 58; tipY = hand.y - 168 + bend * 74; }
  c.strokeStyle = v.rodColor || '#a97c50'; c.lineCap = 'round';
  c.lineWidth = 8;
  line(c, hand.x - 34, hand.y + 22, hand.x + 16, hand.y - 8, '#5a4030', 10);
  c.lineWidth = 6; c.strokeStyle = v.rodColor || '#a97c50';
  c.beginPath(); c.moveTo(hand.x + 8, hand.y - 4);
  c.quadraticCurveTo(hand.x + 118, hand.y - 128 + bend * 18, tipX, tipY); c.stroke();
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(hand.x + 96, hand.y - 92 + bend * 10);
  c.quadraticCurveTo(hand.x + 160, hand.y - 140 + bend * 34, tipX, tipY); c.stroke();
  circ(c, hand.x + 2, hand.y + 14, 13, '#33404d');          /* máy câu */
  circ(c, hand.x + 2, hand.y + 14, 7, '#c4d4de');
  v._rodTip = { x: tipX, y: tipY };
  v._catPos = { x: X + 88, y: dockY - 60 };
  v._dockY = dockY;
  /* dây + phao */
  if (v.bobber) {
    var b2 = v.bobber;
    c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(tipX, tipY);
    var sag = v.pose === 'fight' ? 4 : 46;
    c.quadraticCurveTo((tipX + b2.x) / 2, Math.min(tipY, b2.y) + sag, b2.x, b2.y - 14);
    c.stroke();
    if (b2.ripple) {
      for (var r3 = 0; r3 < 3; r3++) {
        var ph = (t * (b2.bite ? 2.6 : 0.8) + r3 / 3) % 1;
        c.globalAlpha = (1 - ph) * 0.8;
        c.strokeStyle = '#ffffff'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(b2.x, waterY + 8, 10 + ph * (b2.bite ? 62 : 38),
          3 + ph * 11, 0, 0, TAU); c.stroke();
      }
      c.globalAlpha = 1;
    }
    c.save(); c.translate(b2.x, b2.y); c.rotate(Math.sin(t * 3) * 0.14);
    line(c, 0, -26, 0, -8, '#e05a4e', 4);
    circ(c, 0, -28, 5, '#f2c14e');
    c.beginPath(); c.arc(0, 0, 13, Math.PI, TAU); c.fillStyle = '#e83a3a'; c.fill();
    c.beginPath(); c.arc(0, 0, 13, 0, Math.PI); c.fillStyle = '#ffffff'; c.fill();
    circ(c, -4, -5, 4, 'rgba(255,255,255,.8)');
    c.restore();
  }
}

/* ---------------- Bể cá ---------------- */
function drawTank(c, v) {
  /* v:{x,y,w,h,bg,decor[],fish:[{sp,variant,sizeCm,name,growth}],t,foodFx,clean} */
  var X = v.x, Y = v.y, W = v.w, H = v.h, t = v.t;
  c.save();
  /* tủ gỗ */
  c.fillStyle = '#7a5a3d'; rr(c, X - 8, Y + H - 6, W + 16, 46, 8); c.fill();
  c.fillStyle = '#8a6a48'; rr(c, X - 8, Y + H - 6, W + 16, 14, 7); c.fill();
  /* kính + nước */
  rr(c, X, Y, W, H, 26); c.clip();
  c.fillStyle = grad(c, Y, Y + H, v.bg.top, v.bg.bot); c.fillRect(X, Y, W, H);
  c.globalAlpha = 0.14; c.fillStyle = '#fff';
  for (var i = 0; i < 4; i++) {
    var rx = X + W * (0.12 + i * 0.26) + Math.sin(t * 0.5 + i) * 12;
    c.beginPath(); c.moveTo(rx, Y); c.lineTo(rx + 36, Y);
    c.lineTo(rx + 96, Y + H); c.lineTo(rx + 26, Y + H); c.closePath(); c.fill();
  }
  c.globalAlpha = 1;
  /* mặt nước */
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.beginPath(); c.moveTo(X, Y + 16);
  for (var px = 0; px <= W; px += 16) c.lineTo(X + px, Y + 12 + Math.sin(px * 0.05 + t * 3) * 4);
  c.lineTo(X + W, Y); c.lineTo(X, Y); c.closePath(); c.fill();
  /* nền cát + sỏi */
  c.fillStyle = v.bg.sand;
  c.beginPath(); c.moveTo(X, Y + H);
  c.quadraticCurveTo(X + W * 0.3, Y + H - 62, X + W * 0.55, Y + H - 40);
  c.quadraticCurveTo(X + W * 0.82, Y + H - 66, X + W, Y + H - 44);
  c.lineTo(X + W, Y + H); c.closePath(); c.fill();
  for (i = 0; i < 46; i++)
    ell(c, X + hash(i * 13) * W, Y + H - 8 - hash(i * 7) * 40, 5 + hash(i) * 8, 3.5 + hash(i * 3) * 4,
        ['#d9c08d', '#c9b4a8', '#a8bfc9', '#e8d9b4'][i % 4]);
  var floor = Y + H - 30, decor = v.decor || [];
  if (decor.indexOf('da') >= 0) {
    [[0.16,52,34],[0.24,38,26],[0.82,46,30]].forEach(function (p) {
      ell(c, X + W * p[0], floor - p[2] * 0.4, p[1], p[2], '#7d8a92');
      ell(c, X + W * p[0] - 12, floor - p[2] * 0.75, p[1] * 0.55, p[2] * 0.4, '#97a5ad');
    });
  }
  if (decor.indexOf('rong') >= 0 || true) {
    var n = decor.indexOf('rong') >= 0 ? 7 : 2;
    for (i = 0; i < n; i++)
      plant(c, X + W * (0.07 + i * (0.88 / Math.max(1, n - 1 || 1)) * (n > 2 ? 1 : 0.12) + (n > 2 ? 0 : i * 0.8)),
        Y + H - 16, 110 + hash(i * 7) * 130, t, i % 2 ? '#1d8a68' : '#27a87d', i * 2.7);
  }
  if (decor.indexOf('sanh') >= 0) {
    [0.34, 0.70].forEach(function (u, j) {
      var cxx = X + W * u;
      c.strokeStyle = j ? '#ff7a59' : '#ff8fab'; c.lineCap = 'round';
      for (var b = 0; b < 7; b++) {
        c.lineWidth = 10 - Math.abs(b - 3) * 1.4;
        c.beginPath(); c.moveTo(cxx, floor + 6);
        c.quadraticCurveTo(cxx + (b - 3) * 13, floor - 40, cxx + (b - 3) * 23, floor - 72 - hash(b + j * 9) * 42);
        c.stroke();
        circ(c, cxx + (b - 3) * 23, floor - 72 - hash(b + j * 9) * 42, 8, j ? '#ffb59d' : '#ffc2d4');
      }
    });
  }
  if (decor.indexOf('lau') >= 0) {
    var lx = X + W * 0.50, ly = floor + 8;
    c.fillStyle = '#b8c2cc';
    c.fillRect(lx - 62, ly - 96, 124, 96);
    c.fillRect(lx - 84, ly - 132, 40, 132); c.fillRect(lx + 44, ly - 132, 40, 132);
    c.fillStyle = '#97a5ad';
    for (i = 0; i < 5; i++) c.fillRect(lx - 62 + i * 27, ly - 112, 16, 18);
    [[lx - 64], [lx + 64]].forEach(function (p) {
      c.fillStyle = '#e05a6e'; c.beginPath();
      c.moveTo(p[0] - 30, ly - 130); c.lineTo(p[0], ly - 186); c.lineTo(p[0] + 30, ly - 130);
      c.closePath(); c.fill();
      c.fillStyle = '#f2c14e'; c.beginPath();
      c.moveTo(p[0], ly - 186); c.lineTo(p[0] + 30, ly - 178); c.lineTo(p[0], ly - 168);
      c.closePath(); c.fill();
    });
    c.fillStyle = '#4a3a2c';
    c.beginPath(); c.moveTo(lx - 22, ly); c.lineTo(lx - 22, ly - 46);
    c.arc(lx, ly - 46, 22, Math.PI, TAU); c.lineTo(lx + 22, ly); c.closePath(); c.fill();
    c.fillStyle = '#ffd76e';
    rr(c, lx - 74, ly - 108, 16, 22, 7); c.fill(); rr(c, lx + 58, ly - 108, 16, 22, 7); c.fill();
    rr(c, lx - 10, ly - 88, 20, 24, 8); c.fill();
  }
  if (decor.indexOf('ruong') >= 0) {
    var tx = X + W * 0.78, ty = floor + 8;
    c.fillStyle = '#8a5a35'; rr(c, tx - 46, ty - 44, 92, 46, 8); c.fill();
    c.save(); c.translate(tx - 46, ty - 44); c.rotate(-0.5 - Math.sin(t * 1.2) * 0.06);
    c.fillStyle = '#a97c50'; rr(c, 0, -26, 92, 28, 12); c.fill(); c.restore();
    for (i = 0; i < 12; i++)
      circ(c, tx - 36 + hash(i * 7) * 72, ty - 46 - hash(i * 3) * 12, 8, i % 3 ? '#f2c14e' : '#ffe79a');
    circ(c, tx + 6, ty - 56, 7, '#ff5a6e'); circ(c, tx - 16, ty - 52, 6, '#3fa9f5');
    c.fillStyle = '#f2c14e'; c.fillRect(tx - 8, ty - 46, 16, 22);
  }
  if (decor.indexOf('sui') >= 0) {
    var ax = X + W * 0.10;
    ell(c, ax, floor + 4, 34, 13, '#54626e');
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2.2;
    for (i = 0; i < 26; i++) {
      var prog = (t * (0.25 + hash(i) * 0.2) + hash(i * 7)) % 1;
      c.globalAlpha = 1 - prog * 0.5;
      c.beginPath();
      c.arc(ax + (hash(i * 3) - 0.5) * 44 + Math.sin(t * 4 + i) * 6,
            floor - prog * (H - 90), 3 + hash(i) * 6, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  if (decor.indexOf('sen') >= 0) {
    [0.22, 0.46, 0.74].forEach(function (u, j) {
      var sx2 = X + W * u, sy2 = Y + 26 + Math.sin(t * 1.8 + j * 2) * 4;
      c.fillStyle = '#2e8f63';
      c.beginPath(); c.ellipse(sx2, sy2, 44, 13, 0, 0.3, TAU - 0.3); c.lineTo(sx2, sy2); c.closePath(); c.fill();
      if (j !== 1) drawLotus(c, sx2 + 14, sy2 - 8, 0.95);
    });
  }
  if (decor.indexOf('den') >= 0) {
    for (i = 0; i < 9; i++) {
      var dx2 = X + 40 + i * (W - 80) / 8, dy2 = Y + 34 + Math.sin(i * 1.2) * 12;
      var cols = ['#ffd76e', '#ff9ed2', '#6ee7ff', '#b8f28f'];
      c.globalAlpha = 0.55 + Math.abs(Math.sin(t * 2.5 + i * 1.7)) * 0.45;
      circ(c, dx2, dy2, 13, cols[i % 4] + '');
      c.globalAlpha = 1;
      c.fillStyle = cols[i % 4];
      c.beginPath();
      for (var s3 = 0; s3 < 10; s3++) {
        var ang2 = s3 * Math.PI / 5 - Math.PI / 2, rad = s3 % 2 ? 5 : 11;
        var px4 = dx2 + Math.cos(ang2) * rad, py4 = dy2 + Math.sin(ang2) * rad;
        if (s3 === 0) c.moveTo(px4, py4); else c.lineTo(px4, py4);
      }
      c.closePath(); c.fill();
    }
  }
  /* cá bơi thật: mỗi con một tốc độ / làn / pha riêng, quay đầu ở hai đầu bể */
  var positions = [];
  (v.fish || []).forEach(function (f, idx) {
    var size = Math.max(58, Math.min(168, 46 + f.sizeCm * 1.15 + (f.growth || 0) * 34));
    var speed = 0.028 + hash(idx * 7 + 1) * 0.03;
    var prog = (t * speed + hash(idx * 13 + 2)) % 1;
    var dir = prog < 0.5 ? 1 : -1;
    var u = prog < 0.5 ? prog * 2 : (1 - prog) * 2;
    u = u * u * (3 - 2 * u);
    var margin = size * 0.62 + 16;
    var fx = X + margin + u * Math.max(40, W - margin * 2);
    var lane = 0.18 + (hash(idx * 17 + 3) * 0.58);
    var fy = Y + H * lane + Math.sin(t * (0.9 + hash(idx) * 0.8) + idx * 2.4) * 26;
    fy = Math.max(Y + 88, Math.min(Y + H - 86, fy));
    drawFish(c, f.sp, f.variant, fx, fy, size, dir, t, { phase: idx * 1.9 });
    if (f.name) {
      c.font = '700 19px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillStyle = 'rgba(8,35,55,.55)';
      var tw = c.measureText(f.name).width + 18;
      rr(c, fx - tw / 2, fy - size * 0.34 - 30, tw, 27, 13); c.fill();
      c.fillStyle = '#ffffff'; c.fillText(f.name, fx, fy - size * 0.34 - 10);
    }
    positions.push({ x: fx, y: fy, size: size });
  });
  /* thức ăn rơi */
  if (v.foodFx > 0) {
    for (i = 0; i < 34; i++) {
      var fp = ((1 - v.foodFx) * 1.4 + hash(i * 7) * 0.5) % 1.2;
      if (fp > 1) continue;
      circ(c, X + W * (0.2 + hash(i * 11) * 0.6) + Math.sin(t * 3 + i) * 8,
           Y + 20 + fp * (H - 90), 3.5 + hash(i) * 3, i % 3 ? '#c98a4a' : '#e8b06a');
    }
  }
  /* bể bẩn thì nước đục */
  if (v.clean !== undefined && v.clean < 62) {
    c.fillStyle = 'rgba(90,110,70,' + ((62 - v.clean) / 62 * 0.42) + ')';
    c.fillRect(X, Y, W, H);
  }
  /* vệt kính */
  c.fillStyle = 'rgba(255,255,255,.13)';
  c.beginPath(); c.moveTo(X + 40, Y + H); c.lineTo(X + 150, Y); c.lineTo(X + 220, Y);
  c.lineTo(X + 130, Y + H); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(X + 160, Y + H); c.lineTo(X + 250, Y); c.lineTo(X + 282, Y);
  c.lineTo(X + 200, Y + H); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = 'rgba(210,240,250,.95)'; c.lineWidth = 7;
  rr(c, X, Y, W, H, 26); c.stroke();
  c.strokeStyle = '#33404d'; c.lineWidth = 10;
  c.beginPath(); c.moveTo(X - 4, Y + 4); c.lineTo(X + W + 4, Y + 4); c.stroke();
  return positions;
}

window.CCArt = { rr: rr, circ: circ, ell: ell, line: line, grad: grad, shade: shade, hash: hash,
  drawFish: drawFish, drawCat: drawCat, drawCharacter: drawCharacter, drawScene: drawScene,
  drawTank: drawTank, drawLotus: drawLotus, plant: plant };
})();
