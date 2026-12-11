'use strict';
/* Câu Cá Chill v5 — sprite giằng co ĐỨNG tải ngay khi mở, không bao giờ tụt về nhân vật ngồi/prototype lúc cắn hay giằng co; nền painted v2 + sprite painted v3 + Canvas chuyển động. */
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
/* Thống kê vẽ giằng co thật: seatedFrames tăng TẠI ĐIỂM VẼ nhân vật ngồi
   (sprite v3 trong drawCharacter / prototype trong drawCharacterCanvas)
   nếu điểm đó chạy trong ngữ cảnh cắn/giằng co — không hardcode. */
var FIGHT_STATS = { frames: 0, seatedFrames: 0, substitutions: 0, missingFrames: 0 };
var FIGHT_DRAW_DEPTH = 0, LAST_FIGHT_DRAW = null, LAST_STANDING_POSE = null;
function noteSeatedDraw() { if (FIGHT_DRAW_DEPTH > 0) FIGHT_STATS.seatedFrames++; }

/* ---------------- Cá v2: dáng theo nhóm loài, vảy, vây trong, phát sáng ---------------- */
function fishShape(sp) {
  var n = sp.name || '';
  if (/Chình|Trê|Lóc|Quả|Chạch|Leo|Ngát|Thát Lát/.test(n)) return 'long';
  if (/Tai Tượng|Chim|Bướm|Hề|Sặc|Đĩa/.test(n)) return 'deep';
  if (/Thu|Ngừ|Kiếm|Hồi|Mương|Cơm|Nục/.test(n)) return 'sleek';
  if (/Koi|Chép|Trắm|Mè/.test(n)) return 'koi';
  if (/Bảy Màu|Cờ|Đom Đóm|Sao/.test(n)) return 'fancy';
  return ['classic','deep','sleek','koi'][sp.index % 4];
}
function drawFishCanvas(c, sp, variant, x, y, size, dir, t, opts) {
  opts = opts || {};
  var shape = fishShape(sp);
  var L = size * (shape === 'long' ? 1.16 : shape === 'sleek' ? 1.08 : 1);
  var H = size * ({ long:0.30, deep:0.57, sleek:0.38, koi:0.47, fancy:0.50, classic:0.46 }[shape] || 0.46);
  var wag = Math.sin(t * 6.5 + (opts.phase || 0)) * 0.20;
  var body = sp.body, fin = sp.fin;
  if (variant === 'vang') { body = '#e9a91c'; fin = '#ffe6a3'; }
  if (opts.silhouette) { body = opts.silhouette; fin = opts.silhouette; }
  c.save(); c.translate(x, y); c.scale(dir || 1, 1);
  if (opts.rot) c.rotate(opts.rot);
  if (opts.alpha !== undefined) c.globalAlpha = opts.alpha;

  if (!opts.silhouette && (variant || sp.rarity >= 3)) {
    var glowCol = variant === 'cauvong' ? 'rgba(190,120,255,.48)'
      : variant === 'vang' || sp.rarity >= 4 ? 'rgba(255,205,70,.52)' : 'rgba(120,220,255,.34)';
    var gg = c.createRadialGradient(0, 0, L * 0.08, 0, 0, L * 0.72);
    gg.addColorStop(0, glowCol); gg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gg; c.beginPath(); c.ellipse(0, 0, L * 0.72, H * 1.15, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,245,190,.95)';
    for (var si = 0; si < 7; si++) {
      var sa = t * 1.7 + si * 2.4, sx = Math.cos(sa) * L * (0.34 + hash(si + sp.index) * 0.25);
      var sy = Math.sin(sa * 1.3) * H * 0.72, sr = 2 + Math.abs(Math.sin(t * 4 + si)) * 3.5;
      c.beginPath(); c.moveTo(sx, sy - sr * 2); c.lineTo(sx + sr * 0.55, sy - sr * 0.4);
      c.lineTo(sx + sr * 2, sy); c.lineTo(sx + sr * 0.55, sy + sr * 0.4); c.lineTo(sx, sy + sr * 2);
      c.lineTo(sx - sr * 0.55, sy + sr * 0.4); c.lineTo(sx - sr * 2, sy); c.lineTo(sx - sr * 0.55, sy - sr * 0.4);
      c.closePath(); c.fill();
    }
  }
  if (!opts.silhouette) ell(c, L * 0.02, H * 0.58, L * 0.40, H * 0.10, 'rgba(4,35,55,.18)');

  function finPath(points, alpha) {
    c.save(); c.globalAlpha *= alpha === undefined ? 0.88 : alpha;
    var fg = c.createLinearGradient(-L * 0.5, -H, L * 0.3, H);
    fg.addColorStop(0, opts.silhouette ? fin : shade(fin[0] === '#' ? fin : '#9fc4d4', 1.12));
    fg.addColorStop(1, opts.silhouette ? fin : shade(body[0] === '#' ? body : '#557', 0.82));
    c.fillStyle = fg; c.beginPath(); c.moveTo(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i += 2)
      c.quadraticCurveTo(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    c.closePath(); c.fill();
    if (!opts.silhouette) { c.strokeStyle = 'rgba(15,55,75,.22)'; c.lineWidth = Math.max(1, L * 0.008); c.stroke(); }
    c.restore();
  }
  /* đuôi theo dáng, đung đưa mềm */
  c.save(); c.translate(-L * 0.43, 0); c.rotate(wag);
  var tailH = H * (shape === 'fancy' ? 0.95 : shape === 'long' ? 0.55 : 0.78);
  var tailL = L * (shape === 'fancy' ? 0.38 : shape === 'sleek' ? 0.30 : 0.27);
  finPath([[8,0],[-tailL*0.45,-tailH*0.72],[-tailL,-tailH],[-tailL*0.72,-tailH*0.18],[-tailL*0.82,0],
           [-tailL*0.72,tailH*0.18],[-tailL,tailH],[-tailL*0.45,tailH*0.72],[8,0]], 0.92);
  if (!opts.silhouette) {
    c.strokeStyle = 'rgba(255,255,255,.48)'; c.lineWidth = Math.max(1, L * 0.009); c.lineCap = 'round';
    for (var ti = -3; ti <= 3; ti++) {
      c.beginPath(); c.moveTo(2, 0);
      c.quadraticCurveTo(-tailL * 0.55, ti * tailH * 0.16, -tailL * 0.92, ti * tailH * 0.27); c.stroke();
    }
  }
  c.restore();
  /* vây lưng/bụng nhiều lớp */
  var dorsal = shape === 'deep' || shape === 'fancy' ? 0.92 : shape === 'long' ? 0.58 : 0.82;
  finPath([[-L*0.30,-H*0.34],[-L*0.18,-H*dorsal],[L*0.02,-H*(dorsal+0.08)],
           [L*0.20,-H*dorsal*0.82],[L*0.25,-H*0.38],[0,-H*0.26],[-L*0.30,-H*0.34]], 0.82);
  finPath([[-L*0.26,H*0.36],[-L*0.08,H*0.86],[L*0.08,H*0.80],
           [L*0.18,H*0.58],[L*0.12,H*0.38],[-L*0.05,H*0.28],[-L*0.26,H*0.36]], 0.78);

  function bodyPath() {
    var nose = shape === 'sleek' ? 0.54 : shape === 'deep' ? 0.46 : 0.50;
    var top = shape === 'deep' ? 0.66 : 0.60;
    c.beginPath(); c.moveTo(L * nose, shape === 'deep' ? H * 0.04 : 0);
    c.bezierCurveTo(L * 0.36, -H * top, -L * 0.08, -H * 0.62, -L * 0.46, -H * 0.12);
    c.quadraticCurveTo(-L * 0.52, 0, -L * 0.46, H * 0.12);
    c.bezierCurveTo(-L * 0.08, H * 0.62, L * 0.34, H * 0.64, L * nose, shape === 'deep' ? H * 0.04 : 0);
    c.closePath();
  }
  var g;
  if (variant === 'cauvong' && !opts.silhouette) {
    g = c.createLinearGradient(-L / 2, -H / 2, L / 2, H / 2);
    ['#ff5a6e','#ff9d3c','#f7e94e','#43d68a','#35b6f2','#7a6ff0','#c65df0'].forEach(function (col, i) {
      g.addColorStop(i / 6, col);
    });
  } else {
    g = c.createLinearGradient(0, -H * 0.65, 0, H * 0.65);
    g.addColorStop(0, opts.silhouette ? body : shade(body, 0.78));
    g.addColorStop(0.24, opts.silhouette ? body : shade(body, 1.16));
    g.addColorStop(0.58, body);
    g.addColorStop(0.86, opts.silhouette ? body : fin);
    g.addColorStop(1, opts.silhouette ? body : shade(fin[0] === '#' ? fin : '#d9e8ee', 1.10));
  }
  bodyPath(); c.fillStyle = g; c.fill();
  if (!opts.silhouette) {
    c.strokeStyle = 'rgba(10,45,65,.34)'; c.lineWidth = Math.max(1.4, L * 0.012); c.stroke();
    c.save(); bodyPath(); c.clip();
    /* ánh sáng lưng + bóng bụng */
    c.fillStyle = 'rgba(255,255,255,.34)';
    c.beginPath(); c.ellipse(L * 0.02, -H * 0.43, L * 0.40, H * 0.16, -0.05, 0, TAU); c.fill();
    c.fillStyle = 'rgba(5,35,60,.16)';
    c.beginPath(); c.ellipse(0, H * 0.52, L * 0.44, H * 0.20, 0, 0, TAU); c.fill();
    var i, r2;
    /* hoa văn riêng */
    var name = sp.name || '';
    if (/Hề/.test(name)) {
      c.fillStyle = 'rgba(255,255,255,.96)';
      [-0.28, 0.02, 0.30].forEach(function (u, j) {
        c.save(); c.translate(L * u, 0); c.rotate(0.10 - j * 0.08);
        c.beginPath(); c.ellipse(0, 0, L * 0.075, H * 0.68, 0, 0, TAU); c.fill(); c.restore();
      });
    } else if (/Koi|Ba Màu|Hoa Sen/.test(name)) {
      c.globalAlpha *= 0.92;
      for (i = 0; i < 7; i++) {
        c.fillStyle = i % 3 === 2 ? 'rgba(45,55,75,.78)' : fin;
        c.beginPath();
        c.ellipse(-L * 0.36 + hash(sp.index * 41 + i * 7) * L * 0.72,
          (hash(sp.index * 23 + i) - 0.5) * H * 0.78,
          L * (0.07 + hash(i * 3) * 0.09), H * (0.13 + hash(i) * 0.16), hash(i) * 1.2, 0, TAU); c.fill();
      }
    } else if (sp.index % 4 === 0) {
      c.fillStyle = 'rgba(12,45,68,.34)';
      for (i = 0; i < 5; i++) {
        c.save(); c.translate(-L * 0.34 + i * L * 0.155, 0); c.rotate(0.16);
        c.beginPath(); c.ellipse(0, 0, L * 0.035, H * 0.68, 0, 0, TAU); c.fill(); c.restore();
      }
    } else if (sp.index % 4 === 1) {
      for (i = 0; i < 18; i++) {
        c.fillStyle = i % 3 ? 'rgba(255,255,255,.48)' : 'rgba(10,45,70,.30)';
        circ(c, -L * 0.40 + hash(sp.index * 31 + i) * L * 0.78,
             (hash(sp.index * 57 + i) - 0.5) * H * 0.92, L * (0.014 + hash(i + sp.loc) * 0.028), c.fillStyle);
      }
    } else if (sp.index % 4 === 2) {
      c.fillStyle = 'rgba(255,255,255,.58)';
      c.beginPath(); c.ellipse(-L * 0.02, -H * 0.03, L * 0.47, H * 0.10, -0.035, 0, TAU); c.fill();
      c.fillStyle = 'rgba(10,50,75,.22)';
      c.beginPath(); c.ellipse(-L * 0.02, H * 0.10, L * 0.45, H * 0.055, -0.035, 0, TAU); c.fill();
    }
    /* vảy mịn cho mọi loài */
    c.lineWidth = Math.max(0.8, L * 0.007);
    for (r2 = -3; r2 <= 3; r2++) for (i = 0; i < 8; i++) {
      c.strokeStyle = (i + r2) % 2 ? 'rgba(255,255,255,.34)' : 'rgba(10,50,75,.13)';
      c.beginPath();
      c.arc(-L * 0.38 + i * L * 0.105 + Math.abs(r2 % 2) * L * 0.045,
            r2 * H * 0.155, L * 0.062, -1.12, 1.12);
      c.stroke();
    }
    c.restore();

    /* râu cá trê/lăng, mỏ cá kiếm */
    c.strokeStyle = 'rgba(35,55,70,.72)'; c.lineCap = 'round';
    if (/Trê|Lăng|Ngát|Chốt|Chình/.test(name)) {
      c.lineWidth = Math.max(1.4, L * 0.010);
      [-1, 1].forEach(function (s) {
        c.beginPath(); c.moveTo(L * 0.43, H * 0.10 * s);
        c.quadraticCurveTo(L * 0.62, H * 0.28 * s, L * 0.58, H * 0.52 * s); c.stroke();
        c.beginPath(); c.moveTo(L * 0.40, H * 0.16 * s);
        c.quadraticCurveTo(L * 0.55, H * 0.38 * s, L * 0.45, H * 0.62 * s); c.stroke();
      });
    }
    if (/Kiếm/.test(name)) {
      c.fillStyle = '#c9d9e6'; c.beginPath();
      c.moveTo(L * 0.48, -H * 0.07); c.lineTo(L * 0.88, 0); c.lineTo(L * 0.48, H * 0.07);
      c.closePath(); c.fill();
    }
    /* mang + vây ngực trong mờ */
    c.strokeStyle = 'rgba(15,45,65,.42)'; c.lineWidth = Math.max(1.6, L * 0.014);
    c.beginPath(); c.arc(L * 0.19, 0, H * 0.46, -1.18, 1.18); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.38)'; c.lineWidth = Math.max(1, L * 0.007);
    c.beginPath(); c.arc(L * 0.225, 0, H * 0.44, -1.1, 1.1); c.stroke();
    c.save(); c.translate(L * 0.13, H * 0.12); c.rotate(0.42 + wag * 0.9);
    finPath([[0,0],[-L*0.05,H*0.34],[-L*0.18,H*0.38],[-L*0.20,H*0.12],[-L*0.10,-H*0.02],
             [-L*0.04,-H*0.05],[0,0]], 0.86);
    c.restore();
    /* mắt long lanh + miệng */
    circ(c, L * 0.36, -H * 0.11, Math.max(3.4, L * 0.056), '#ffffff');
    circ(c, L * 0.375, -H * 0.11, Math.max(2.4, L * 0.039), '#173a4a');
    circ(c, L * 0.382, -H * 0.11, Math.max(1.8, L * 0.028), '#0b1720');
    circ(c, L * 0.395, -H * 0.17, Math.max(1.1, L * 0.015), '#ffffff');
    circ(c, L * 0.362, -H * 0.055, Math.max(0.8, L * 0.008), 'rgba(160,225,255,.95)');
    c.strokeStyle = 'rgba(20,40,60,.62)'; c.lineWidth = Math.max(1.5, L * 0.013); c.lineCap = 'round';
    c.beginPath(); c.arc(L * 0.478, H * 0.075, L * 0.042, 2.35, 4.35); c.stroke();
    ell(c, L * 0.30, H * 0.14, L * 0.052, H * 0.085, 'rgba(255,130,155,.42)');
  }
  c.restore();
}

/* ---------------- Nhân vật + mèo ---------------- */
function drawCatCanvas(c, x, y, s, t, happy) {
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
  /* lông mịn + vòng cổ chuông */
  c.strokeStyle = 'rgba(255,220,180,.65)'; c.lineWidth = 2.4; c.lineCap = 'round';
  for (var fi = 0; fi < 9; fi++) {
    c.beginPath(); c.moveTo(-28 + fi * 7, -18 - (fi % 3) * 13);
    c.quadraticCurveTo(-24 + fi * 7, -25 - (fi % 3) * 13, -18 + fi * 7, -20 - (fi % 3) * 13); c.stroke();
  }
  c.strokeStyle = '#17806f'; c.lineWidth = 8;
  c.beginPath(); c.arc(3, -76, 25, 0.25, Math.PI - 0.25); c.stroke();
  circ(c, 5, -49, 8, '#f2c14e'); circ(c, 2, -52, 2.5, '#fff0b0');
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
function drawCharacterCanvas(c, x, y, s, t, pose) {
  noteSeatedDraw();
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
  c.strokeStyle = 'rgba(7,80,72,.38)'; c.lineWidth = 3; c.lineCap = 'round';
  [[-28,-112,-20,-48],[-8,-122,-2,-70],[30,-116,34,-70]].forEach(function (q) {
    c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(q[0] + 9, (q[1] + q[3]) / 2, q[2], q[3]); c.stroke();
  });
  c.strokeStyle = 'rgba(190,255,240,.55)'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(-34, -116); c.quadraticCurveTo(-42, -76, -34, -38); c.stroke();
  line(c, 8, -126, 12, -92, 'rgba(255,255,255,.85)', 3.5);
  line(c, 22, -124, 25, -94, 'rgba(255,255,255,.75)', 3.5);
  circ(c, 12, -90, 4, '#f2c14e'); circ(c, 25, -92, 4, '#f2c14e');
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
  ell(c, 0, 5, 54, 9, 'rgba(35,45,45,.18)');
  c.strokeStyle = '#5d4030'; c.lineCap = 'round';
  c.lineWidth = 15; c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(-5, -58, 2, -104); c.stroke();
  c.lineWidth = 8;
  [[2,-92,-48,-132],[2,-100,46,-140],[0,-76,-62,-104],[1,-82,62,-108],[2,-104,4,-158]].forEach(function (b) {
    c.beginPath(); c.moveTo(b[0], b[1]); c.quadraticCurveTo((b[0]+b[2])/2, b[1]-24, b[2], b[3]); c.stroke();
  });
  c.strokeStyle = 'rgba(150,105,72,.75)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-4, 0); c.quadraticCurveTo(-8, -55, -2, -98); c.stroke();
  var blobs = [[0,-142,58],[-52,-116,43],[52,-118,45],[-24,-170,42],[30,-168,40],[0,-112,48],[-72,-142,30],[74,-144,31]];
  blobs.forEach(function (b, j) {
    circ(c, b[0]+5, b[1]+8, b[2], 'rgba(70,55,75,.20)');
    circ(c, b[0], b[1], b[2], j % 2 ? col2 : col);
    for (var i = 0; i < 18; i++) {
      var a = hash(j*31+i*7)*TAU, d = Math.sqrt(hash(j*17+i*11))*b[2]*0.88;
      c.globalAlpha = 0.34 + hash(i+j)*0.48;
      circ(c, b[0]+Math.cos(a)*d, b[1]+Math.sin(a)*d*0.82, 5+hash(i*3+j)*10,
           i%3===0 ? 'rgba(255,255,255,.88)' : i%3===1 ? col : col2);
    }
    c.globalAlpha = 1;
  });
  c.restore();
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

/* ---------------- Asset tranh v2 (tải lười, Canvas v1 là fallback) ---------------- */
var ASSETS = {};
function asset(id) {
  if (!ASSETS[id]) {
    var rec = ASSETS[id] = { img: new Image(), ready: false, failed: false };
    rec.img.onload = function () { rec.ready = true; };
    rec.img.onerror = function () { rec.failed = true; };
    rec.img.src = 'assets-v2/' + id + '.webp?v=3';
  }
  return ASSETS[id].ready ? ASSETS[id].img : null;
}
function drawCover(c, img, x, y, w, h, focalY) {
  var ir = img.naturalWidth / img.naturalHeight, tr = w / h, sw, sh, sx, sy;
  if (ir > tr) { sh = img.naturalHeight; sw = sh * tr; sx = (img.naturalWidth - sw) / 2; sy = 0; }
  else {
    sw = img.naturalWidth; sh = sw / tr; sx = 0;
    sy = img.naturalHeight * (focalY === undefined ? 0.5 : focalY) - sh * (focalY === undefined ? 0.5 : focalY);
    sy = Math.max(0, Math.min(img.naturalHeight - sh, sy));
  }
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
function sceneTint(c, v, waterY) {
  var X = v.x, Y = v.y, W = v.w, H = v.h, env = v.env, moon = v.loc.kind === 'moon';
  if (env.dusk && !moon) {
    var dg = c.createLinearGradient(0, Y, 0, Y + H);
    dg.addColorStop(0, 'rgba(85,65,155,.34)'); dg.addColorStop(0.46, 'rgba(255,135,70,.28)');
    dg.addColorStop(0.58, 'rgba(255,165,90,.13)'); dg.addColorStop(1, 'rgba(35,45,105,.28)');
    c.fillStyle = dg; c.fillRect(X, Y, W, H);
    var sg = c.createRadialGradient(X + W * 0.78, waterY - 34, 8, X + W * 0.78, waterY - 34, 250);
    sg.addColorStop(0, 'rgba(255,205,130,.62)'); sg.addColorStop(1, 'rgba(255,140,80,0)');
    c.fillStyle = sg; c.fillRect(X, Y, W, H * 0.72);
  } else if (env.night && !moon) {
    var ng = c.createLinearGradient(0, Y, 0, Y + H);
    ng.addColorStop(0, 'rgba(16,25,72,.58)'); ng.addColorStop(0.52, 'rgba(35,48,105,.46)');
    ng.addColorStop(1, 'rgba(5,18,55,.50)');
    c.fillStyle = ng; c.fillRect(X, Y, W, H);
  }
  if (env.weather === 'mua') {
    c.fillStyle = env.night ? 'rgba(35,55,85,.20)' : 'rgba(80,105,130,.24)';
    c.fillRect(X, Y, W, H);
  } else if (env.weather === 'may') {
    c.fillStyle = 'rgba(150,175,195,.12)'; c.fillRect(X, Y, W, H);
  }
  if (env.event === 'trangtron') {
    var mg = c.createRadialGradient(X + W * 0.82, Y + H * 0.16, 10, X + W * 0.82, Y + H * 0.16, 310);
    mg.addColorStop(0, 'rgba(235,240,255,.48)'); mg.addColorStop(1, 'rgba(180,170,255,0)');
    c.fillStyle = mg; c.fillRect(X, Y, W, H);
  }
}
function drawPaintedScene(c, v, img) {
  var X = v.x, Y = v.y, W = v.w, H = v.h, loc = v.loc, env = v.env, t = v.t;
  var waterY = Y + H * 0.52, i;
  c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip();
  drawCover(c, img, X, Y, W, H, 0.52);
  sceneTint(c, v, waterY);

  if ((env.night || loc.kind === 'moon') && env.weather !== 'mua') {
    for (i = 0; i < 54; i++) {
      c.globalAlpha = 0.25 + Math.abs(Math.sin(t * 2 + i * 1.7)) * 0.75;
      circ(c, X + hash(i * 3.1) * W, Y + hash(i * 7.7) * H * 0.36,
           hash(i) * 1.9 + 0.7, '#ffffff');
    }
    c.globalAlpha = 1;
  }
  /* mây trôi rất nhẹ trên tranh khi trời mây/mưa */
  if (env.weather !== 'nang') {
    var cc = env.night ? 'rgba(55,68,112,.72)' : 'rgba(220,230,240,.78)';
    for (i = 0; i < 4; i++) {
      var cx = X + ((hash(i * 11) * W * 1.25 + t * (8 + i * 3)) % (W + 300)) - 150;
      cloud(c, cx, Y + 38 + hash(i * 5) * H * 0.13, 0.85 + hash(i * 3) * 0.65, cc);
    }
  }
  /* vệt sáng/caustics dưới nước */
  c.save(); c.beginPath(); c.rect(X, waterY, W, Y + H - waterY); c.clip();
  if (!env.night || loc.kind === 'moon') {
    c.globalAlpha = loc.kind === 'moon' ? 0.06 : 0.07; c.fillStyle = '#ffffff';
    for (i = 0; i < 6; i++) {
      var rx = X + W * (0.08 + i * 0.18) + Math.sin(t * 0.55 + i * 1.8) * 18;
      c.beginPath(); c.moveTo(rx, waterY); c.lineTo(rx + 34, waterY);
      c.lineTo(rx + 112, Y + H); c.lineTo(rx + 38, Y + H); c.closePath(); c.fill();
    }
    c.globalAlpha = 1;
  }
  c.strokeStyle = 'rgba(210,250,255,.55)'; c.lineCap = 'round';
  for (i = 0; i < 24; i++) {
    var qx = X + hash(i * 19) * W + Math.sin(t * 0.8 + i) * 12;
    var qy = waterY + 42 + hash(i * 7) * (H * 0.42);
    c.globalAlpha = 0.10 + Math.abs(Math.sin(t * 1.6 + i * 2.2)) * 0.30;
    c.lineWidth = 2 + hash(i) * 2;
    c.beginPath(); c.moveTo(qx, qy);
    c.quadraticCurveTo(qx + 22, qy - 7, qx + 48 + hash(i * 3) * 36, qy); c.stroke();
  }
  c.globalAlpha = 1; c.restore();

  if (v.ambient) v.ambient.forEach(function (a, idx) {
    drawFish(c, a.sp, '', a.x, a.y, a.size, a.dir, t,
      { phase: a.phase, water: true, alpha: env.night && loc.kind !== 'moon' ? 0.86 : 0.98 });
  });
  /* bong bóng có vệt sáng */
  for (i = 0; i < 22; i++) {
    var speed = 20 + hash(i * 3) * 34;
    var by = Y + H - ((t * speed + hash(i * 9) * H) % (H * 0.46));
    var bx = X + hash(i * 17) * W + Math.sin(t * 2 + i) * 7, br = 2.5 + hash(i) * 5;
    c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = 1.8;
    c.beginPath(); c.arc(bx, by, br, 0, TAU); c.stroke();
    circ(c, bx - br * 0.35, by - br * 0.35, Math.max(1, br * 0.22), 'rgba(255,255,255,.9)');
  }
  /* mặt nước sống: dải sáng, gợn và phản chiếu */
  var wg = c.createLinearGradient(0, waterY - 5, 0, waterY + 28);
  wg.addColorStop(0, 'rgba(255,255,255,.72)'); wg.addColorStop(0.28, 'rgba(190,240,250,.30)');
  wg.addColorStop(1, 'rgba(190,240,250,0)');
  c.fillStyle = wg;
  c.beginPath(); c.moveTo(X, waterY + 3);
  for (var px = 0; px <= W; px += 14)
    c.lineTo(X + px, waterY + Math.sin(px * 0.042 + t * 2.7) * 4 + Math.sin(px * 0.011 - t * 1.3) * 2);
  c.lineTo(X + W, waterY + 30); c.lineTo(X, waterY + 30); c.closePath(); c.fill();
  c.lineCap = 'round';
  for (i = 0; i < 30; i++) {
    var wx = X + ((hash(i * 23) * W + t * (12 + hash(i) * 18)) % W);
    var wy = waterY + 10 + hash(i * 7) * 105, wl = 14 + hash(i * 3) * 46;
    c.globalAlpha = 0.18 + Math.abs(Math.sin(t * 1.9 + i * 2.1)) * 0.62;
    c.strokeStyle = '#ffffff'; c.lineWidth = 2 + hash(i) * 1.8;
    c.beginPath(); c.moveTo(wx, wy); c.quadraticCurveTo(wx + wl / 2, wy - 5, wx + wl, wy); c.stroke();
  }
  c.globalAlpha = 1;
  var reflX = X + W * (loc.kind === 'moon' ? 0.80 : 0.84);
  c.fillStyle = env.night || loc.kind === 'moon' ? 'rgba(225,235,255,.26)'
    : env.dusk ? 'rgba(255,175,95,.48)' : 'rgba(255,225,145,.20)';
  for (i = 0; i < 12; i++) {
    var rw = 10 + i * 6 + Math.sin(t * 3 + i * 2) * 10;
    rr(c, reflX - rw / 2 + Math.sin(t * 2.2 + i) * 9, waterY + 10 + i * 16, rw, 4.5, 3); c.fill();
  }
  if (env.night || loc.kind === 'moon') {
    for (i = 0; i < 22; i++) {
      var fx = X + hash(i * 29) * W + Math.sin(t * 0.8 + i * 3) * 36;
      var fy = waterY - 18 - hash(i * 11) * H * 0.28 + Math.cos(t * 1.1 + i) * 17;
      c.globalAlpha = 0.20 + Math.abs(Math.sin(t * 2.4 + i * 2.7)) * 0.80;
      circ(c, fx, fy, 7, 'rgba(255,240,150,.30)'); circ(c, fx, fy, 2.7, '#fff0a0');
    }
    c.globalAlpha = 1;
  }
  if (!v.hideActors) drawDockAndActors(c, v, waterY);
  if (env.weather === 'mua') {
    c.lineCap = 'round';
    for (i = 0; i < 110; i++) {
      var rxx = X + ((hash(i * 31) * (W + 170) + t * 145) % (W + 170)) - 85;
      var ryy = Y + ((hash(i * 13) * H * 0.62 + t * 680) % (H * 0.62));
      line(c, rxx, ryy, rxx - 8, ryy + 25, i % 4 ? 'rgba(215,240,255,.68)' : 'rgba(255,255,255,.9)', 2.3);
    }
    c.strokeStyle = 'rgba(255,255,255,.72)'; c.lineWidth = 2;
    for (i = 0; i < 18; i++) {
      var phase = (t * 1.5 + hash(i * 7)) % 1;
      c.globalAlpha = (1 - phase) * 0.52;
      c.beginPath(); c.ellipse(X + hash(i * 37) * W, waterY + 9 + hash(i * 5) * 92,
        6 + phase * 30, 2 + phase * 8, 0, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    if (env.event === 'muaca') {
      for (i = 0; i < 6; i++) {
        var jp = (t * 0.55 + i * 0.18) % 1;
        if (jp < 0.55 && v.ambient && v.ambient[i]) {
          var jx = X + W * (0.43 + hash(i * 41 + Math.floor(t * 0.55 + i * 0.18)) * 0.53);
          var jy = waterY - Math.sin(jp / 0.55 * Math.PI) * 92;
          drawFish(c, v.ambient[i].sp, '', jx, jy, 66, i % 2 ? 1 : -1, t,
            { rot: (jp / 0.55 - 0.5) * 1.6 * (i % 2 ? 1 : -1), phase: i });
        }
      }
    }
  }
  /* viền sáng ấm rất nhẹ, tạo cảm giác tranh hoàn thiện */
  var vg = c.createRadialGradient(X + W / 2, Y + H * 0.46, H * 0.28, X + W / 2, Y + H * 0.46, H * 0.78);
  vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(5,35,55,.16)');
  c.fillStyle = vg; c.fillRect(X, Y, W, H);
  c.restore();
  return { waterY: waterY };
}

function drawScene(c, v) {
  var paintedImg = asset(v.loc.id);
  if (paintedImg) return drawPaintedScene(c, v, paintedImg);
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
    drawFish(c, a.sp, '', a.x, a.y, a.size, a.dir, t, { phase: a.phase, water: true, alpha: env.night ? 0.82 : 0.95 });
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

function drawDockAndActorsCanvas(c, v, waterY) {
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
  /* phản chiếu cọc dưới mặt nước */
  c.globalAlpha = 0.20; c.fillStyle = '#3d2b20';
  [46, 150, 256, 306].forEach(function (px, j) {
    for (var q = 0; q < 7; q++) c.fillRect(X + px + Math.sin(t * 2.4 + q + j) * 5, waterY + 18 + q * 17, 17 - q, 7);
  });
  c.globalAlpha = 1;
  /* ván cầu */
  c.fillStyle = '#8a6238'; rr(c, X - 6, dockY + 8, dockEnd - X + 12, 18, 6); c.fill();
  for (var px2 = 0; px2 < 9; px2++) {
    c.fillStyle = px2 % 2 ? '#a97c50' : '#b8895a';
    rr(c, X + px2 * 37 - 4, dockY - 6, 34, 18, 5); c.fill();
    circ(c, X + px2 * 37 + 4, dockY + 3, 2.4, 'rgba(90,60,35,.7)');
    circ(c, X + px2 * 37 + 22, dockY + 3, 2.4, 'rgba(90,60,35,.7)');
    c.strokeStyle = 'rgba(105,68,38,.42)'; c.lineWidth = 1.7;
    c.beginPath(); c.moveTo(X + px2 * 37 + 1, dockY + 1 + (px2 % 3) * 3);
    c.quadraticCurveTo(X + px2 * 37 + 15, dockY - 2 + (px2 % 3) * 3, X + px2 * 37 + 29, dockY + 2 + (px2 % 2) * 4); c.stroke();
    c.strokeStyle = 'rgba(255,225,180,.42)';
    c.beginPath(); c.moveTo(X + px2 * 37 - 1, dockY - 4); c.lineTo(X + px2 * 37 + 28, dockY - 4); c.stroke();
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
    c.strokeStyle = 'rgba(145,70,55,.38)'; c.lineWidth = 2.5;
    for (var ui = 0; ui <= 6; ui++) {
      var ua = Math.PI + ui * Math.PI / 6;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(ua) * 106, 6 + Math.sin(ua) * 106); c.stroke();
    }
    c.fillStyle = 'rgba(120,55,45,.14)';
    c.beginPath(); c.arc(0, 6, 106, Math.PI * 1.52, TAU); c.lineTo(0, 0); c.closePath(); c.fill();
    for (var uj = 0; uj < 6; uj++) {
      var ux = -88 + uj * 35;
      c.fillStyle = uj % 2 ? '#fff6ea' : '#ff8a6b';
      c.beginPath(); c.arc(ux, 7, 18, 0, Math.PI); c.fill();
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
  if (v.anim || v.phase === 'bite' || v.phase === 'fight' || v.phase === 'outro') FIGHT_DRAW_DEPTH++;
  var hand = drawCharacter(c, charX, charY, 1.02, t, v.pose);
  if (v.anim || v.phase === 'bite' || v.phase === 'fight' || v.phase === 'outro') FIGHT_DRAW_DEPTH--;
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
function drawTankCanvas(c, v) {
  /* v:{x,y,w,h,bg,decor[],fish:[{sp,variant,sizeCm,name,growth}],t,foodFx,clean} */
  var X = v.x, Y = v.y, W = v.w, H = v.h, t = v.t;
  c.save();
  /* tủ gỗ */
  c.fillStyle = '#7a5a3d'; rr(c, X - 8, Y + H - 6, W + 16, 46, 8); c.fill();
  c.fillStyle = '#8a6a48'; rr(c, X - 8, Y + H - 6, W + 16, 14, 7); c.fill();
  c.strokeStyle = 'rgba(70,45,28,.55)'; c.lineWidth = 2;
  for (var gi = 0; gi < 9; gi++) {
    c.beginPath(); c.moveTo(X + gi * W / 8, Y + H + 12); c.lineTo(X + gi * W / 8, Y + H + 38); c.stroke();
    c.beginPath(); c.moveTo(X + gi * W / 8 + 10, Y + H + 24);
    c.quadraticCurveTo(X + gi * W / 8 + 38, Y + H + 18, X + gi * W / 8 + 68, Y + H + 25); c.stroke();
  }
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
  var tankImg = asset('tank');
  if (tankImg) {
    drawCover(c, tankImg, X, Y, W, H, 0.5);
    var tint = { xanh:null, sen:'rgba(20,150,125,.14)', hoang:'rgba(245,130,70,.25)',
                 dem:'rgba(12,25,80,.42)', hong:'rgba(240,110,190,.24)' }[v.bg.id];
    if (tint) { c.fillStyle = tint; c.fillRect(X, Y, W, H); }
    if (v.bg.id === 'dem') for (i = 0; i < 34; i++) {
      c.globalAlpha = 0.35 + Math.abs(Math.sin(t * 2 + i)) * 0.65;
      circ(c, X + hash(i * 13) * W, Y + hash(i * 7) * H * 0.55, 1.6 + hash(i) * 2, '#dcecff');
    }
    c.globalAlpha = 1;
    /* tia sáng và caustics chuyển động trên tranh */
    c.globalAlpha = 0.12; c.fillStyle = '#ffffff';
    for (i = 0; i < 5; i++) {
      var trx = X + W * (0.08 + i * 0.22) + Math.sin(t * 0.5 + i * 1.7) * 14;
      c.beginPath(); c.moveTo(trx, Y); c.lineTo(trx + 34, Y);
      c.lineTo(trx + 104, Y + H); c.lineTo(trx + 34, Y + H); c.closePath(); c.fill();
    }
    c.globalAlpha = 1; c.strokeStyle = 'rgba(220,252,255,.65)'; c.lineCap = 'round';
    for (i = 0; i < 20; i++) {
      c.globalAlpha = 0.10 + Math.abs(Math.sin(t * 1.7 + i * 2)) * 0.28; c.lineWidth = 2.2;
      var tqx = X + hash(i * 17) * W + Math.sin(t * 0.7 + i) * 10, tqy = Y + 50 + hash(i * 7) * (H - 90);
      c.beginPath(); c.moveTo(tqx, tqy); c.quadraticCurveTo(tqx + 24, tqy - 7, tqx + 58, tqy); c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.42)';
    c.beginPath(); c.moveTo(X, Y + 15);
    for (var tpx = 0; tpx <= W; tpx += 14) c.lineTo(X + tpx, Y + 11 + Math.sin(tpx * 0.05 + t * 3) * 4);
    c.lineTo(X + W, Y); c.lineTo(X, Y); c.closePath(); c.fill();
  }
  var floor = Y + H - 30, decor = v.decor || [];
  if (decor.indexOf('da') >= 0) {
    [[0.16,52,34],[0.24,38,26],[0.82,46,30]].forEach(function (p) {
      ell(c, X + W * p[0], floor - p[2] * 0.4, p[1], p[2], '#7d8a92');
      ell(c, X + W * p[0] - 12, floor - p[2] * 0.75, p[1] * 0.55, p[2] * 0.4, '#97a5ad');
    });
  }
  if (decor.indexOf('rong') >= 0 || true) {
    var n = decor.indexOf('rong') >= 0 ? 7 : tankImg ? 0 : 2;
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
    c.strokeStyle = 'rgba(80,100,115,.42)'; c.lineWidth = 2;
    for (i = 0; i < 6; i++) {
      line(c, lx - 82, ly - 18 - i * 18, lx + 82, ly - 18 - i * 18, 'rgba(80,100,115,.30)', 2);
      for (var sj = 0; sj < 6; sj++)
        line(c, lx - 70 + sj * 28 + (i % 2) * 12, ly - 18 - i * 18,
             lx - 70 + sj * 28 + (i % 2) * 12, ly - i * 18, 'rgba(80,100,115,.28)', 2);
    }
    c.fillStyle = 'rgba(70,150,105,.72)';
    [[-72,-8,24,8],[-38,-4,30,7],[48,-6,34,8],[76,-12,20,7],[-58,-118,18,6],[62,-122,16,6]].forEach(function (m) {
      c.beginPath(); c.ellipse(lx + m[0], ly + m[1], m[2], m[3], 0, 0, TAU); c.fill();
    });
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
    line(c, lx - 80, ly - 128, lx - 80, ly - 8, 'rgba(255,255,255,.45)', 3);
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
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3;
  rr(c, X + 7, Y + 7, W - 14, H - 14, 21); c.stroke();
  var lamp = c.createLinearGradient(X, Y - 18, X, Y + 8);
  lamp.addColorStop(0, '#43515e'); lamp.addColorStop(1, '#1f2b35');
  c.fillStyle = lamp; rr(c, X + 42, Y - 17, W - 84, 20, 10); c.fill();
  c.fillStyle = 'rgba(255,238,180,.95)'; rr(c, X + 72, Y - 2, W - 144, 5, 3); c.fill();
  c.strokeStyle = '#33404d'; c.lineWidth = 10;
  c.beginPath(); c.moveTo(X - 4, Y + 4); c.lineTo(X + W + 4, Y + 4); c.stroke();
  return positions;
}


/* ================================================================
   V3 — sprite painted: tải lười theo màn/địa điểm, cache, fallback Canvas
   ================================================================ */
var V3 = {}, V3_CACHE = {}, PATTERNS = {};
function v3img(path) {
  if (!V3[path]) {
    var rec = V3[path] = { img: new Image(), ready: false, failed: false };
    rec.img.onload = function () { rec.ready = true; };
    rec.img.onerror = function () { rec.failed = true; };
    rec.img.src = 'assets-v3/' + path + '.webp?v=3';
  }
  return V3[path].ready ? V3[path].img : null;
}
function drawImg(c, path, cx, cy, w, h, o) {
  o = o || {}; var img = typeof path === 'string' ? v3img(path) : path;
  if (!img) return false;
  h = h || w;
  var ir = (img.naturalWidth || img.width) / (img.naturalHeight || img.height), dw = w, dh = w / ir;
  if (dh > h) { dh = h; dw = h * ir; }
  c.save(); c.translate(cx, cy);
  if (o.rot) c.rotate(o.rot);
  if (o.flip) c.scale(-1, 1);
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  if (o.shadow) { c.shadowColor = 'rgba(8,38,52,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 4; }
  c.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  c.restore(); return true;
}
function icon(c, name, cx, cy, size, o) { return drawImg(c, 'icons/' + name, cx, cy, size, size, o); }
function item(c, name, cx, cy, w, h, o) { return drawImg(c, 'items/' + name, cx, cy, w, h || w, o); }
/* sprite neo theo điểm chạm sàn: anchor chuẩn hóa [ax, ay], cao h */
function drawAnchored(c, path, x, y, h, ax, ay, o) {
  o = o || {}; var img = v3img(path); if (!img) return null;
  var w = h * img.naturalWidth / img.naturalHeight;
  var left = x - w * ax, top = y - h * ay;
  c.save();
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  if (o.flip) { c.translate(x * 2, 0); c.scale(-1, 1); }
  c.drawImage(img, left, top, w, h); c.restore();
  return { x: left, y: top, w: w, h: h };
}
function texture(c, name, x, y, w, h, r, overlay) {
  var base = { 'paper-cream':'#f6ecd7', 'wood-light':'#d9b47e',
               'fabric-teal':'#14707a', 'wood-dark-teal':'#123f4c' }[name] || '#f6ecd7';
  c.save();
  if (r) { rr(c, x, y, w, h, r); c.clip(); } else { c.beginPath(); c.rect(x, y, w, h); c.clip(); }
  c.fillStyle = base; c.fillRect(x, y, w, h);
  var img = v3img('ui/' + name);
  if (img) {
    if (!PATTERNS[name]) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 256;
      cv.getContext('2d').drawImage(img, 0, 0, 256, 256);
      PATTERNS[name] = c.createPattern(cv, 'repeat');
    }
    c.fillStyle = PATTERNS[name]; c.fillRect(x, y, w, h);
  }
  if (overlay) { c.fillStyle = overlay; c.fillRect(x, y, w, h); }
  c.restore();
}
function processedFish(img, key, variant, silhouette, water) {
  if (!variant && !silhouette && !water) return img;
  var k = silhouette ? key + '|silhouette-opaque' : key + '|' + variant + '||' + (water ? 1 : 0);
  if (V3_CACHE[k]) return V3_CACHE[k];
  var cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  var g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  if (silhouette) {
    /* Bóng đen THẬT: màu ĐỤC 100% (rgba .88 cũ để lộ 12% màu koi đỏ/đen),
       bỏ qua alpha của màu truyền vào; source-atop giữ nguyên dáng cá. */
    g.fillStyle = '#0c1f2c'; g.fillRect(0, 0, cv.width, cv.height);
  }
  else if (variant === 'vang') {
    var gg = g.createLinearGradient(0, 0, 0, cv.height);
    gg.addColorStop(0, 'rgba(255,225,130,.62)'); gg.addColorStop(0.55, 'rgba(240,170,25,.55)');
    gg.addColorStop(1, 'rgba(190,120,10,.48)'); g.fillStyle = gg; g.fillRect(0, 0, cv.width, cv.height);
  } else if (variant === 'cauvong') {
    var rg = g.createLinearGradient(0, 0, cv.width, cv.height);
    ['rgba(255,80,110,.55)','rgba(255,170,60,.50)','rgba(250,235,90,.48)','rgba(70,220,150,.50)',
     'rgba(60,180,245,.52)','rgba(150,100,240,.55)'].forEach(function (col, i) { rg.addColorStop(i / 5, col); });
    g.fillStyle = rg; g.fillRect(0, 0, cv.width, cv.height);
  }
  if (water && !silhouette) { g.fillStyle = 'rgba(24,105,135,.17)'; g.fillRect(0, 0, cv.width, cv.height); }
  V3_CACHE[k] = cv; return cv;
}
function fishGlow(c, sp, variant, L, H, t) {
  var glowCol = variant === 'cauvong' ? 'rgba(190,120,255,.50)'
    : variant === 'vang' || sp.rarity >= 4 ? 'rgba(255,205,70,.55)' : 'rgba(120,220,255,.36)';
  var gg = c.createRadialGradient(0, 0, L * 0.06, 0, 0, L * 0.68);
  gg.addColorStop(0, glowCol); gg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gg; c.beginPath(); c.ellipse(0, 0, L * 0.68, Math.max(H * 1.05, L * 0.34), 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,245,190,.95)';
  for (var si = 0; si < 8; si++) {
    var sa = t * 1.7 + si * 2.4, sx = Math.cos(sa) * L * (0.32 + hash(si + sp.index) * 0.26);
    var sy = Math.sin(sa * 1.3) * Math.max(H, L * 0.3) * 0.66, sr = 2 + Math.abs(Math.sin(t * 4 + si)) * 3.5;
    c.beginPath(); c.moveTo(sx, sy - sr * 2); c.lineTo(sx + sr * 0.55, sy - sr * 0.4);
    c.lineTo(sx + sr * 2, sy); c.lineTo(sx + sr * 0.55, sy + sr * 0.4); c.lineTo(sx, sy + sr * 2);
    c.lineTo(sx - sr * 0.55, sy + sr * 0.4); c.lineTo(sx - sr * 2, sy); c.lineTo(sx - sr * 0.55, sy - sr * 0.4);
    c.closePath(); c.fill();
  }
}
/* Cá sprite v3 (đầu sang trái trong ảnh). Vẫy đuôi bằng lát dọc lệch dần về đuôi. */
function drawFish(c, sp, variant, x, y, size, dir, t, opts) {
  opts = opts || {};
  var img = v3img('fish/' + sp.id);
  if (!img) return drawFishCanvas(c, sp, variant, x, y, size, dir, t, opts);
  var src = processedFish(img, sp.id, variant, opts.silhouette, opts.water);
  var iw = img.naturalWidth, ih = img.naturalHeight;
  var L = size, H = size * ih / iw;
  var maxH = opts.maxH || size * 0.80;
  if (H > maxH) { H = maxH; L = H * iw / ih; }
  c.save(); c.translate(x, y);
  if (opts.rot) c.rotate(opts.rot);
  if (opts.alpha !== undefined) c.globalAlpha = opts.alpha;
  if (!opts.silhouette && (variant || sp.rarity >= 3 || opts.glow)) fishGlow(c, sp, variant, L, H, t);
  if (!opts.silhouette && !opts.noShadow) ell(c, 0, H * 0.52, L * 0.38, Math.max(4, H * 0.09), 'rgba(4,35,55,.18)');
  c.scale((dir || 1) > 0 ? -1 : 1, 1);          /* ảnh đầu trái; dir=1 là bơi sang phải */
  var slices = opts.still ? 1 : 12, phase = opts.phase || 0;
  for (var i = 0; i < slices; i++) {
    var u = i / slices, u2 = (i + 1) / slices;
    var tail = Math.max(0, (u - 0.30) / 0.70);  /* đuôi ở mép phải ảnh */
    var off = opts.still ? 0 : Math.sin(t * 6.2 + phase - u * 2.1) * L * 0.045 * tail * tail
              + Math.sin(t * 6.2 + phase) * L * 0.006;
    c.drawImage(src, u * iw, 0, Math.max(1, (u2 - u) * iw + 1.5), ih,
                -L / 2 + u * L, -H / 2 + off, (u2 - u) * L + 1.2, H);
  }
  c.restore();
}
var CHAR = {
  idle:  { file:'char-idle',  grip:[0.78,0.67], anchor:[0.42,1.0] },
  cast:  { file:'char-cast',  grip:[0.15,0.28], anchor:[0.42,1.0] },
  hook:  { file:'char-hook',  grip:[0.20,0.41], anchor:[0.35,0.98] },
  reel:  { file:'char-reel',  grip:[0.72,0.48], anchor:[0.35,0.99] },
  fight: { file:'char-reel',  grip:[0.72,0.48], anchor:[0.35,0.99] },
  happy: { file:'char-happy', grip:[0.36,0.70], anchor:[0.40,1.0] }
};
function drawCharacter(c, x, y, s, t, pose) {
  var d = CHAR[pose] || CHAR.idle;
  if (!v3img(d.file)) return drawCharacterCanvas(c, x, y, s, t, pose === 'reel' ? 'fight' : pose);
  noteSeatedDraw();
  var h = 258 * s * (1 + Math.sin(t * 1.8) * 0.007);       /* nhấp thở, chân vẫn bám sàn */
  ell(c, x + 8 * s, y + 4 * s, 66 * s, 10 * s, 'rgba(25,38,45,.22)');
  var r = drawAnchored(c, d.file, x, y, h, d.anchor[0], d.anchor[1]);
  return { x: r.x + r.w * d.grip[0], y: r.y + r.h * d.grip[1], rect: r };
}
function drawCat(c, x, y, s, t, happy) {
  var name = happy ? 'cat-happy' : ((t % 4.7) < 0.16 ? 'cat-blink' : 'cat-idle');
  if (!v3img(name)) return drawCatCanvas(c, x, y, s, t, happy);
  var h = 112 * s * (1 + Math.sin(t * 2.2 + 1) * 0.01);
  var lift = happy ? Math.abs(Math.sin(t * 7)) * 7 * s : 0;
  ell(c, x, y + 4 * s, 46 * s, 8 * s, 'rgba(25,38,45,.20)');
  drawAnchored(c, name, x, y - lift, h, 0.5, 1.0);
}
function quadPoint(p0, p1, p2, u) {
  var a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, d = u * u;
  return { x: a * p0.x + b * p1.x + d * p2.x, y: a * p0.y + b * p1.y + d * p2.y };
}
/* Cần động: thân thuôn có viền tối + vệt sáng + khoen dây, cong theo lực căng */
function drawRod(c, grip, ctrl, tip, color) {
  var passes = [
    { col:'rgba(35,30,28,.88)', extra:2.6, dx:0, dy:1.2 },
    { col:color || '#a97c50', extra:0, dx:0, dy:0 },
    { col:'rgba(255,240,210,.75)', extra:-3.4, dx:-0.8, dy:-1.4 }
  ];
  c.lineCap = 'round';
  passes.forEach(function (ps) {
    c.strokeStyle = ps.col;
    for (var i = 0; i < 20; i++) {
      var u = i / 20, a = quadPoint(grip, ctrl, tip, u), b = quadPoint(grip, ctrl, tip, (i + 1) / 20);
      c.lineWidth = Math.max(1.1, 7.2 * (1 - u * 0.78) + ps.extra);
      c.beginPath(); c.moveTo(a.x + ps.dx, a.y + ps.dy); c.lineTo(b.x + ps.dx, b.y + ps.dy); c.stroke();
    }
  });
  [0.30, 0.52, 0.72, 0.88].forEach(function (u, i) {
    var p = quadPoint(grip, ctrl, tip, u), q = quadPoint(grip, ctrl, tip, Math.min(1, u + 0.03));
    var dx = q.x - p.x, dy = q.y - p.y, m = Math.hypot(dx, dy) || 1;
    var nx = -dy / m, ny = dx / m; if (ny < 0) { nx = -nx; ny = -ny; }
    var r = 7 - i * 1.2;
    c.strokeStyle = 'rgba(45,50,55,.9)'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + nx * r * 0.7, p.y + ny * r * 0.7); c.stroke();
    c.beginPath(); c.arc(p.x + nx * r, p.y + ny * r, r * 0.72, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(230,240,245,.8)'; c.lineWidth = 1.1;
    c.beginPath(); c.arc(p.x + nx * r - 1, p.y + ny * r - 1, r * 0.72, Math.PI, Math.PI * 1.7); c.stroke();
  });
  circ(c, tip.x, tip.y, 3.2, '#e8b64a');
}

/* ================================================================
   V4 — SPRITE GIẰNG CO (assets-v4) + CẦN/DÂY/CÁ MỘT HỆ
   Metadata ở MỘT bảng duy nhất dưới đây để coordinator cập nhật từ
   assets-v4/manifest-fight.json (anchor/grip/reel/display_h chuẩn
   hóa 0-1 theo sprite; anchor = điểm giữa hai chân trên mặt cầu).
   Số dưới đây chép nguyên từ manifest-fight.json của agent art.
   V5: cả 9 sprite tải + decode NGAY khi art.js chạy, lỗi thì thử lại
   có backoff mãi (không chết vĩnh viễn). Pose chưa sẵn chỉ được thay
   bằng pose ĐỨNG khác — tuyệt đối không sprite v3 ngồi, không Canvas
   prototype. Asset v2/v3 giữ ?v=3 (không đổi, khỏi tải lại nặng);
   asset giằng co ?v=5, mỗi lần retry thêm cache-bust riêng.
   ================================================================ */
var V4 = {}, V4_METADATA_PLACEHOLDER = false;
var V4_RETRY_MS = [800, 2000, 5000, 12000, 30000, 60000];   /* sau đó giữ 60s/lần */
var V4_ATTEMPT_TIMEOUT_MS = 8000;
function v4rec(path) {
  if (!V4[path]) {
    V4[path] = { path: path, img: null, ready: false, failed: false, loading: false,
                 attempts: 0, timer: null, timeout: null, token: 0, promise: null, settle: null };
    startV4Load(V4[path]);
  }
  return V4[path];
}
function startV4Load(rec) {
  if (rec.ready) return Promise.resolve(rec);
  if (rec.loading) return rec.promise;
  if (rec.timer) { clearTimeout(rec.timer); rec.timer = null; }
  rec.loading = true; rec.failed = false; rec.attempts++;
  var token = ++rec.token, img = new Image();
  rec.img = img;
  if ('decoding' in img) img.decoding = 'async';
  rec.promise = new Promise(function (resolve) { rec.settle = resolve; });
  function current() { return rec.token === token && rec.loading; }
  function finish(ok) {
    if (!current()) return;
    if (rec.timeout) { clearTimeout(rec.timeout); rec.timeout = null; }
    rec.loading = false;
    if (ok) { rec.ready = true; rec.failed = false; }
    else {
      rec.ready = false; rec.failed = true;
      var delay = V4_RETRY_MS[Math.min(rec.attempts - 1, V4_RETRY_MS.length - 1)];
      rec.timer = setTimeout(function () { rec.timer = null; startV4Load(rec); }, delay);
    }
    var settle = rec.settle; rec.settle = null;
    if (settle) settle(rec);
  }
  img.onload = function () {
    if (!current()) return;
    if (!img.naturalWidth) return finish(false);
    /* decode trước khi coi là sẵn để khung đầu không khựng; trình duyệt
       cũ không có decode() thì onload là đủ. decode() từ chối mà ảnh đã
       có kích thước thật thì vẫn dùng được (một số máy từ chối oan). */
    if (img.decode) {
      var d;
      try { d = img.decode(); } catch (e) { d = null; }
      if (d && d.then) { d.then(function () { finish(true); },
                                function () { finish(!!img.naturalWidth); }); return; }
    }
    finish(true);
  };
  img.onerror = function () { finish(false); };
  rec.timeout = setTimeout(function () { finish(false); }, V4_ATTEMPT_TIMEOUT_MS);
  img.src = 'assets-v4/' + rec.path + '.webp?v=5' +
    (rec.attempts > 1 ? '&r=' + rec.attempts + '-' + Date.now() : '');
  return rec.promise;
}
function v4img(path) {
  var rec = v4rec(path);   /* đang chờ backoff thì KHÔNG thúc mỗi khung vẽ */
  return rec.ready ? rec.img : null;
}
var V4_CHAR = {
  hook:      { file:'char-stand-hook', anchor:[0.494,0.99], grip:[0.826,0.367], reel:[0.916,0.436], display_h:304, aspect:458/600 },
  pullLight: { file:'char-pull-light', anchor:[0.485,0.99], grip:[0.704,0.365], reel:[0.785,0.443], display_h:300, aspect:398/595 },
  pullHard:  { file:'char-pull-hard', anchor:[0.606,0.99], grip:[0.884,0.285], reel:[0.913,0.374], display_h:290, aspect:479/575 },
  yanked:    { file:'char-yanked', anchor:[0.37,0.989], grip:[0.902,0.378], reel:[0.938,0.464], display_h:284, aspect:566/560 },
  balance:   { file:'char-balance', anchor:[0.555,0.99], grip:[0.57,0.547], reel:[0.645,0.629], display_h:300, aspect:422/595 },
  danger:    { file:'char-danger', anchor:[0.617,0.99], grip:[0.604,0.345], reel:[0.533,0.434], display_h:290, aspect:541/575 },
  win:       { file:'char-win', anchor:[0.629,0.99], grip:[0.273,0.157], reel:[0.167,0.122], display_h:308, aspect:485/605 }
};
var V4_CAT = {
  startled: { file:'cat-startled', anchor:[0.432,0.981], display_h:128 },
  watch:    { file:'cat-watch', anchor:[0.5,0.978], display_h:112 }
};

/* Pose kề theo độ giống tư thế (gần -> xa); đủ cả 6 pose còn lại nên
   chỉ cần MỘT sprite đứng tải xong là không bao giờ trống nhân vật. */
var V4_ADJACENT = {
  hook:      ['pullLight', 'balance', 'pullHard', 'yanked', 'danger', 'win'],
  pullLight: ['balance', 'hook', 'pullHard', 'yanked', 'danger', 'win'],
  pullHard:  ['pullLight', 'danger', 'balance', 'hook', 'yanked', 'win'],
  yanked:    ['pullLight', 'hook', 'balance', 'pullHard', 'danger', 'win'],
  balance:   ['pullLight', 'hook', 'pullHard', 'yanked', 'danger', 'win'],
  danger:    ['pullHard', 'pullLight', 'yanked', 'balance', 'hook', 'win'],
  win:       ['hook', 'balance', 'pullLight', 'pullHard', 'yanked', 'danger']
};
function fightFiles() {
  return Object.keys(V4_CHAR).map(function (k) { return V4_CHAR[k].file; })
    .concat(Object.keys(V4_CAT).map(function (k) { return V4_CAT[k].file; }));
}
function fightAssetsState() {
  var files = fightFiles(), ready = 0, failed = [], loading = [];
  files.forEach(function (f) {
    var rec = V4[f];
    if (rec && rec.ready) ready++;
    else if (rec && rec.loading) loading.push(f);
    else if (rec && rec.failed) failed.push(f);
    else loading.push(f);
  });
  return { ready: ready, total: files.length, allReady: ready === files.length,
           failed: failed, loading: loading };
}
/* Bắt đầu/thúc tải cả 9 (asset đang chờ backoff được thử ngay; đừng gọi
   mỗi khung). Promise resolve khi VÒNG THỬ HIỆN TẠI xong — sẵn hết thì
   ngay, mạng chết/treo thì tối đa 8s (timeout từng lần) — kèm
   fightAssetsState(); retry nền vẫn tiếp tục theo backoff sau đó. */
function preloadFight() {
  var rounds = fightFiles().map(function (f) { return startV4Load(v4rec(f)); });
  return Promise.all(rounds).then(function () { return fightAssetsState(); });
}
preloadFight();   /* ngay khi art.js tải, không chờ quăng/cắn */
/* Vẽ sprite neo ở chân, xoay/nén rất nhẹ quanh chân; trả grip+reel THẬT
   sau biến đổi để cần động luôn bắt đầu đúng tay. */
function poseTransform(meta, w, h, x, y, anim) {
  anim = anim || {};
  return { w: w, h: h, rot: anim.rot || 0,
           sq: anim.squash === undefined ? 1 : anim.squash,
           fx: x + (anim.offsetX || 0), fy: y + (anim.offsetY || 0) };
}
function poseGrip(meta, tr) {
  function place(p) {
    var lx = tr.w * (p[0] - meta.anchor[0]), ly = tr.h * (p[1] - meta.anchor[1]) * tr.sq;
    return { x: tr.fx + lx * Math.cos(tr.rot) - ly * Math.sin(tr.rot),
             y: tr.fy + lx * Math.sin(tr.rot) + ly * Math.cos(tr.rot) };
  }
  var g = place(meta.grip);
  g.reel = meta.reel ? place(meta.reel) : { x: g.x - 14, y: g.y + 16 };
  g.feet = { x: tr.fx, y: tr.fy };
  return g;
}
function drawPoseSprite(c, img, meta, x, y, h, anim) {
  var tr = poseTransform(meta, h * img.naturalWidth / img.naturalHeight, h, x, y, anim);
  c.save(); c.translate(tr.fx, tr.fy); c.rotate(tr.rot); c.scale(1, tr.sq);
  c.drawImage(img, -tr.w * meta.anchor[0], -h * meta.anchor[1], tr.w, h);
  c.restore();
  return poseGrip(meta, tr);
}
/* Chọn sprite ĐỨNG để vẽ: đúng pose; chưa sẵn thì giữ pose đứng vẽ gần
   nhất nếu còn hợp (trong 3 pose kề gần nhất, tránh nhấp nháy đổi dáng),
   rồi đi dọc bảng kề. Chưa có sprite đứng nào -> null. */
function pickStandingPose(requested) {
  if (v4img(V4_CHAR[requested].file)) return requested;
  var adj = V4_ADJACENT[requested];
  if (LAST_STANDING_POSE && adj.indexOf(LAST_STANDING_POSE) >= 0 &&
      adj.indexOf(LAST_STANDING_POSE) < 3 && v4img(V4_CHAR[LAST_STANDING_POSE].file))
    return LAST_STANDING_POSE;
  for (var i = 0; i < adj.length; i++)
    if (v4img(V4_CHAR[adj[i]].file)) return adj[i];
  return null;
}
function drawFightCharacter(c, x, y, s, t, anim) {
  anim = anim || {};
  FIGHT_DRAW_DEPTH++;
  try {
    FIGHT_STATS.frames++;
    ell(c, x + (anim.offsetX || 0) * 0.7 + 8 * s, y + 4 * s, 68 * s, 10 * s, 'rgba(25,38,45,.24)');
    var requested = V4_CHAR[anim.pose] ? anim.pose : 'balance';
    var drawn = pickStandingPose(requested);
    if (!drawn) {
      /* Lưới an toàn cuối (app chặn quăng khi chưa sẵn): KHÔNG vẽ ngồi/
         prototype, chỉ trả grip đúng hình học pose yêu cầu để cần/dây
         không vỡ, và ghi missing thật. */
      FIGHT_STATS.missingFrames++;
      LAST_FIGHT_DRAW = { requestedPose: requested, drawnPose: null, file: null,
                          standing: false, missing: true };
      var m0 = V4_CHAR[requested], h0 = m0.display_h * 0.88 * s;
      return poseGrip(m0, poseTransform(m0, h0 * m0.aspect, h0, x, y, anim));
    }
    if (drawn !== requested) FIGHT_STATS.substitutions++;
    LAST_STANDING_POSE = drawn;
    var meta = V4_CHAR[drawn];
    LAST_FIGHT_DRAW = { requestedPose: requested, drawnPose: drawn, file: meta.file,
                        standing: true, missing: false };
    /* 0,88 đồng nhất mọi tư thế: display_h gốc làm đầu sát thẻ địa điểm và
       tay yanked che đèn; chân vẫn bám cầu, giằng co vẫn rất rõ. */
    return drawPoseSprite(c, v4img(meta.file), meta, x, y, meta.display_h * 0.88 * s, anim);
  } finally { FIGHT_DRAW_DEPTH--; }
}
function drawCatState(c, x, y, s, t, state, happy) {
  if (state === 'happy') return drawCat(c, x, y, s, t, true);
  var meta = state && V4_CAT[state];
  if (meta) {
    var img = v4img(meta.file);
    if (img) {
      var lift = state === 'startled' ? Math.abs(Math.sin(t * 13)) * 5 * s : 0;
      ell(c, x, y + 4 * s, 46 * s, 8 * s, 'rgba(25,38,45,.20)');
      var h = meta.display_h * s, w = h * img.naturalWidth / img.naturalHeight;
      c.drawImage(img, x - w * meta.anchor[0], y - lift - h * meta.anchor[1], w, h);
      return;
    }
  }
  drawCat(c, x, y, s, t, happy);
}
/* Đầu cần theo tư thế + lực căng + vị trí cá: gồng thì cần cong gập,
   bị kéo thì đầu cần bị lôi xuống phía cá, đứt thì cần bật thẳng lên. */
function fightRodGeometry(grip, v, k, anim) {
  var a = anim || v.anim, b = Math.max(0, Math.min(1.08, v.bend || 0)), t = v.t, tip, ctrl;
  function P(dx, dy) { return { x: grip.x + dx * k, y: grip.y + dy * k }; }
  if (a.state === 'snapped') { tip = P(72, -208); ctrl = P(40, -142); }
  else if (a.state === 'escaped') { tip = P(192, -94); ctrl = P(108, -92); }
  else if (a.pose === 'hook') { tip = P(98, -160); ctrl = P(50, -98); }
  else if (a.pose === 'win') { tip = P(248, -92); ctrl = P(128, -158); }  /* grip cao bên trái, cần qua đầu sang phải */
  else if (a.pose === 'danger') { tip = P(150 - b * 30, -12); ctrl = P(56, -132); }
  else if (a.pose === 'yanked') { tip = P(156, -(68 - b * 32)); ctrl = P(84, -74); }
  else if (a.pose === 'pullHard') { tip = P(172 - b * 68, -(140 - b * 90)); ctrl = P(92, -(126 - b * 12)); }
  else if (a.pose === 'balance') { tip = P(204, -(132 - (a.slack || 0) * 26)); ctrl = P(110, -112); }
  else { tip = P(198 - b * 58, -(160 - b * 74)); ctrl = P(106, -(134 - b * 16)); }
  if (v.fightFish && a.state !== 'snapped' && a.pose !== 'win')
    tip.x += Math.max(-16, Math.min(16, (v.fightFish.x - 560) * 0.10));
  if (a.state === 'danger') { tip.x += Math.sin(t * 63) * 3.2; tip.y += Math.cos(t * 57) * 2.4; }
  return { tip: tip, ctrl: ctrl };
}
/* Cá mắc câu: vòng nước + bọt + giọt bắn đúng vị trí cá, nổi giãy khi gần bờ */
function drawFightFish(c, v) {
  var f = v.fightFish, t = v.t, waterY = f.waterY, i;
  var inWater = f.y > waterY - 6;
  var energy = f.struggling ? 1 : f.nearU > 0.76 && !f.outro ? 0.75
    : f.outro === 'snapped' ? 0.8 : 0.32;
  if (inWater) {
    for (i = 0; i < 3; i++) {
      var ph = (t * (0.9 + energy * 1.7) + i / 3) % 1;
      c.globalAlpha = (1 - ph) * (0.35 + energy * 0.55); c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath();
      c.ellipse(f.x, waterY + 10, 18 + ph * (52 + energy * 58), 4 + ph * 13, 0, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    /* bọt từ miệng/thân cá nổi lên */
    for (i = 0; i < 12; i++) {
      var bp = (t * (0.55 + energy * 0.7) + hash(i * 7)) % 1;
      var bx = f.x + (hash(i * 13) - 0.5) * f.size * 0.9 + Math.sin(t * 6 + i) * 5;
      var by = f.y + 16 - bp * Math.max(18, f.y - waterY + 8);
      c.strokeStyle = 'rgba(255,255,255,' + (0.85 - bp * 0.5) + ')'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(bx, by, 2.5 + hash(i) * 4.5, 0, TAU); c.stroke();
    }
  }
  drawFish(c, f.sp, f.variant, f.x, f.y, f.size, f.dir,
    t * (f.struggling ? 2.6 : 1.5),
    { rot: f.rot, water: f.y > waterY + 20, alpha: f.alpha, phase: 2.2,
      glow: f.outro === 'caught' });
  /* giọt nước bắn khi giãy/gần bờ/vọt lên — xác định theo t, chụp shot vẫn có */
  if (energy > 0.5 || f.outro === 'caught') {
    var baseY = f.outro === 'caught' ? Math.min(waterY + 6, f.y + 60) : waterY + 6;
    for (i = 0; i < 18; i++) {
      var dp = (t * 1.9 + hash(i * 11)) % 1;
      var dx = (hash(i * 17) - 0.5) * (f.size * 1.15 + 30) * (0.4 + dp * 0.8);
      var dy = Math.sin(dp * Math.PI) * (24 + hash(i * 3) * 52) * (0.6 + energy * 0.6) * f.amp;
      c.globalAlpha = (1 - dp * 0.65) * f.alpha;
      circ(c, f.x + dx, baseY - dy, 2.4 + hash(i) * 3.6, i % 3 ? '#ffffff' : '#bfe6f2');
    }
    c.globalAlpha = 1;
  }
}
/* Một đoạn dây cong có võng + rung; vẽ bóng trước cho nổi trên tranh */
function drawLineSeg(c, p0, p1, sag, col, w, vib, t) {
  var mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 + sag };   /* sag thật so với dây thẳng */
  [['rgba(24,48,64,.38)', w + 1.6, 1.6], [col, w, 0]].forEach(function (pass) {
    c.strokeStyle = pass[0]; c.lineWidth = pass[1]; c.lineCap = 'round';
    c.beginPath();
    for (var i = 0; i <= 20; i++) {
      var u = i / 20, q = quadPoint(p0, mid, p1, u);
      var off = Math.sin(u * Math.PI) * Math.sin(t * 71 + u * 19) * vib;
      if (i === 0) c.moveTo(q.x, q.y + pass[2]); else c.lineTo(q.x + off * 0.5, q.y + off + pass[2]);
    }
    c.stroke();
  });
  return mid;
}
/* Dây liên tục: đầu cần -> phao -> miệng cá. Đỏ+rung khi sắp đứt,
   võng sâu khi lỏng, đứt thì chỉ còn đoạn dây bật lại, thoát thì dây chùng. */
function drawFightLine(c, tip, v, anim) {
  var f = v.fightFish, b = v.bobber, t = v.t, a = anim || v.anim || {};
  var danger = a.state === 'danger' || f.tension >= 88;
  var col = danger && !f.outro ? '#ff4b3e' : f.tension >= 72 && !f.outro ? '#ffd9c9' : 'rgba(255,255,255,.96)';
  var vib = danger && !f.outro ? 4.6 : f.struggling ? 2.0 : 0.5;
  var mouth = { x: f.mouthX, y: f.mouthY };
  if (f.outro === 'snapped') {
    var u = f.outroU, end = { x: tip.x + 96 - u * 34 + Math.sin(t * 17) * 8,
                              y: tip.y + 38 + u * 74 };
    drawLineSeg(c, tip, end, 26 + u * 40, 'rgba(255,255,255,.96)', 2.2, 2.5 * (1 - u), t);
    if (u < 0.4) {   /* tia đứt ở đầu dây */
      c.strokeStyle = '#ff5a45'; c.lineWidth = 3.4; c.lineCap = 'round';
      for (var i = 0; i < 6; i++) {
        var an = i * 1.05 + 0.4, r0 = 7, r1 = 17 + (0.4 - u) * 36;
        c.beginPath(); c.moveTo(end.x + Math.cos(an) * r0, end.y + Math.sin(an) * r0);
        c.lineTo(end.x + Math.cos(an) * r1, end.y + Math.sin(an) * r1); c.stroke();
      }
    }
    return;
  }
  if (f.outro === 'caught') {
    drawLineSeg(c, tip, mouth, 6, col, 2.4, 0.7, t);
    if (b) drawLineSeg(c, mouth, { x: b.x, y: b.y - 14 }, 12, col, 2, 0.5, t);
    return;
  }
  if (!b) { drawLineSeg(c, tip, mouth, 10, col, 2.4, vib, t); return; }
  var bobTop = { x: b.x + 6, y: b.y - 18 };
  var sag = f.outro === 'escaped' ? 86 : 5 + (a.slack || 0) * 78 + Math.max(0, 42 - f.tension) * 0.35;
  drawLineSeg(c, tip, bobTop, sag, col, danger ? 3 : 2.4, vib, t);
  if (f.outro !== 'escaped')
    drawLineSeg(c, { x: b.x + 2, y: b.y + 4 }, mouth, 4 + (a.slack || 0) * 30, col, 2.4, vib * 0.7, t);
  if (danger && !f.outro) {   /* cảnh báo sắp đứt ngay đầu cần */
    var pr = 13 + Math.sin(t * 14) * 4;
    c.strokeStyle = 'rgba(255,70,55,.9)'; c.lineWidth = 3.6;
    c.beginPath(); c.arc(tip.x, tip.y, pr, 0, TAU); c.stroke();
    icon(c, 'warning', tip.x + 6, tip.y - 42, 52, { shadow: true });
  }
}
function drawBobberSprite(c, v, waterY) {
  var b2 = v.bobber, t = v.t;
  if (b2.ripple) {
    for (var r3 = 0; r3 < 3; r3++) {
      var ph = (t * (b2.bite ? 2.6 : 0.8) + r3 / 3) % 1;
      c.globalAlpha = (1 - ph) * 0.85; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(b2.x, waterY + 9, 12 + ph * (b2.bite ? 68 : 42), 3 + ph * 12, 0, 0, TAU); c.stroke();
      c.globalAlpha = (1 - ph) * 0.4; c.strokeStyle = '#9fe2f2';
      c.beginPath(); c.ellipse(b2.x, waterY + 11, 8 + ph * (b2.bite ? 52 : 30), 2 + ph * 8, 0, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
  }
  var tilt = v.fightFish ? Math.sin(t * 9) * 0.14 + (v.fightFish.struggling ? 0.22 : 0.06)
                         : Math.sin(t * 3) * 0.10;
  if (!drawImg(c, 'items/bobber', b2.x, b2.y - 4, 66, 66, { rot: tilt })) {
    c.beginPath(); c.arc(b2.x, b2.y, 13, Math.PI, TAU); c.fillStyle = '#e83a3a'; c.fill();
    c.beginPath(); c.arc(b2.x, b2.y, 13, 0, Math.PI); c.fillStyle = '#ffffff'; c.fill();
  }
}
function drawDockAndActors(c, v, waterY) {
  var X = v.x, t = v.t, corner = v.corner || [], env = v.env;
  var k = Math.max(0.62, Math.min(1, v.h / 824));           /* cảnh thu nhỏ vẫn đúng tỉ lệ */
  var floor = waterY - 18 * k, i;
  function has(id) { return corner.indexOf(id) >= 0; }
  c.save();
  if (v.anim && v.anim.shake) c.translate(v.anim.shake.x, v.anim.shake.y);   /* cầu rung rất nhẹ khi cá giãy */
  /* sau cùng: cây, lều, ô */
  if (has('cay')) {
    drawAnchored(c, 'corner-cay', X + 62, floor + 4, 322 * k, 0.62, 1.0);
    for (i = 0; i < 14; i++) {
      var pp = (t * 0.10 + hash(i * 7)) % 1;
      c.save();
      c.translate(X + 30 + pp * 300 + Math.sin(t * 2 + i) * 18, floor - 280 * k + pp * 285 * k);
      c.rotate(t * 2 + i); ell(c, 0, 0, 7, 4.5, 'rgba(255,183,205,.92)'); c.restore();
    }
  }
  if (has('leu')) drawAnchored(c, 'corner-leu', X + 88, floor + 2, 132 * k, 0.5, 1.0);
  if (has('o')) drawAnchored(c, 'corner-o', X + 228, floor, 318 * k, 0.78, 1.0);
  /* cầu gỗ sprite (floor_y .22), phản chiếu cọc */
  var dock = v3img('dock');
  if (dock) {
    var dw = 430, dh = dw * 130 / 800 * (0.72 + 0.28 * k);
    c.globalAlpha = 0.16; c.fillStyle = '#23404c';
    [30, 130, 245, 360].forEach(function (px, j) {
      for (var q = 0; q < 6; q++) c.fillRect(X + px + Math.sin(t * 2.4 + q + j) * 5, waterY + 22 + q * 16, 15 - q, 6);
    });
    c.globalAlpha = 1;
    c.drawImage(dock, X - 14, floor - dh * 0.22, dw, dh);
  } else { c.fillStyle = '#8a6238'; rr(c, X - 6, floor - 4, 420, 20, 6); c.fill(); }
  /* thảm + ghế trang trí (ghế lệch trái, nhân vật đã có ghế riêng) */
  if (has('tham')) drawAnchored(c, 'corner-tham', X + 112, floor + 10, 68 * k, 0.5, 1.0);
  if (has('ghe')) drawAnchored(c, 'corner-ghe', X + 44, floor + 4, 108 * k, 0.5, 1.0);
  /* giỏ mây cạnh mèo, xô cá ở đầu cầu */
  drawAnchored(c, 'prop-basket', X + 196, floor + 6, 52 * k, 0.5, 1.0);
  /* đèn lồng: glow Canvas, đậm hơn ban đêm */
  if (has('den')) {
    var lr = drawAnchored(c, 'corner-den', X + 398, floor + 2, 196 * k, 0.12, 1.0);
    if (lr) {
      var lx = lr.x + lr.w * 0.66, ly = lr.y + lr.h * 0.34;
      var warm = env.night || v.loc.kind === 'moon' ? 0.78 : env.dusk ? 0.55 : 0.26;
      var lg = c.createRadialGradient(lx, ly, 4, lx, ly, 120 * k);
      lg.addColorStop(0, 'rgba(255,214,130,' + warm + ')'); lg.addColorStop(1, 'rgba(255,190,100,0)');
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lg;
      c.fillRect(lx - 130 * k, ly - 130 * k, 260 * k, 260 * k); c.restore();
      if (env.night || v.loc.kind === 'moon') {
        c.fillStyle = 'rgba(255,190,100,.30)';
        for (i = 0; i < 8; i++) {
          var rw = 12 + i * 7 + Math.sin(t * 3 + i * 2) * 8;
          rr(c, lx - rw / 2 + Math.sin(t * 2.2 + i) * 7, waterY + 12 + i * 15, rw, 4.5, 3); c.fill();
        }
      }
    }
  }
  drawCatState(c, X + 148, floor + 2, k, t, v.catState, v.catHappy);
  var pose = v.pose || 'idle';
  /* Cắn (và lưới an toàn giằng co/outro thiếu anim) vẫn ĐỨNG: giật mình
     đứng dậy nắm cần, không bao giờ char-hook ngồi v3. */
  var standAnim = v.anim || (v.phase === 'bite' || v.phase === 'fight' || v.phase === 'outro'
    ? { pose: v.phase === 'fight' ? 'pullLight' : v.phase === 'outro' ? 'balance' : 'hook',
        state: v.phase, cranking: false, slack: 0,
        offsetX: v.phase === 'bite' ? Math.sin(t * 22) * 3 * k : 0, offsetY: 0,
        rot: v.phase === 'bite' ? Math.sin(t * 22) * 0.018 : 0, squash: 1 }
    : null);
  var grip = standAnim ? drawFightCharacter(c, X + 252, floor + 2, k, t, standAnim)
                       : drawCharacter(c, X + 264, floor + 2, k, t, pose);
  drawAnchored(c, 'prop-bucket', X + 378, floor + 8, 64 * k, 0.5, 1.0);
  /* cần động từ đúng grip của từng tư thế */
  var bend = v.bend || 0, tip, ctrl;
  if (standAnim) { var fg = fightRodGeometry(grip, v, k, standAnim); tip = fg.tip; ctrl = fg.ctrl; }
  else if (pose === 'cast' && v.phase === 'casting') {
    var u = Math.min(1, (v.castU || 0) * 3.2), e = u * u * (3 - 2 * u);
    tip = { x: grip.x - 128 * k + e * 380 * k, y: grip.y - 150 * k - Math.sin(e * Math.PI) * 46 * k + e * 34 * k };
    ctrl = { x: (grip.x + tip.x) / 2 + 18 * k, y: Math.min(grip.y, tip.y) - 58 * k };
  } else if (pose === 'cast') {
    tip = { x: grip.x - 124 * k, y: grip.y - 128 * k + bend * 20 * k };
    ctrl = { x: grip.x - 80 * k, y: grip.y - 100 * k };
  } else if (pose === 'hook') {
    tip = { x: grip.x - 86 * k, y: grip.y - 150 * k };
    ctrl = { x: grip.x - 26 * k, y: grip.y - 112 * k };
  } else if (pose === 'happy') {
    tip = { x: grip.x + 218 * k, y: grip.y - 58 * k };
    ctrl = { x: grip.x + 118 * k, y: grip.y - 62 * k };
  } else {
    tip = { x: grip.x + (198 - bend * 26) * k, y: grip.y - (138 - bend * 34) * k };
    ctrl = { x: grip.x + 104 * k, y: grip.y - 104 * k };
  }
  drawRod(c, grip, ctrl, tip, v.rodColor);
  if (v.anim && v.anim.cranking && grip.reel) {   /* vệt tay quay máy thu dây */
    c.strokeStyle = 'rgba(255,244,205,.85)'; c.lineCap = 'round';
    for (var ci = 0; ci < 3; ci++) {
      c.lineWidth = 3 - ci * 0.7;
      c.beginPath();
      c.arc(grip.reel.x, grip.reel.y, (13 + ci * 6) * k,
            t * 11 - ci * 0.7, t * 11 - ci * 0.7 + 1.5);
      c.stroke();
    }
  }
  v._rodTip = tip; v._grip = grip;
  v._catPos = { x: X + 148, y: floor - 56 * k };
  v._dockY = floor;
  if (v.fightFish) {
    drawFightFish(c, v);
    drawFightLine(c, tip, v, standAnim);
    if (v.bobber) drawBobberSprite(c, v, waterY);
  } else if (v.bobber) {
    var b2 = v.bobber;
    var lineTo = { x: b2.x + 7, y: b2.y - 20 };
    drawLineSeg(c, tip, lineTo, standAnim || pose === 'hook' ? 8 : 52, 'rgba(255,255,255,.95)', 2.2, 0.3, t);
    drawBobberSprite(c, v, waterY);
  }
  c.restore();
}

/* ---------------- Bể cá v3: nền painted + trang trí sprite + cá sprite ---------------- */
function drawTank(c, v) {
  var X = v.x, Y = v.y, W = v.w, H = v.h, t = v.t, i;
  /* tủ gỗ dưới bể */
  texture(c, 'wood-light', X - 10, Y + H - 4, W + 20, 34, 8, 'rgba(90,55,25,.28)');
  c.strokeStyle = 'rgba(70,45,28,.65)'; c.lineWidth = 2.5; rr(c, X - 10, Y + H - 4, W + 20, 34, 8); c.stroke();
  [0.25, 0.5, 0.75].forEach(function (u) {
    line(c, X + W * u, Y + H + 2, X + W * u, Y + H + 26, 'rgba(70,45,28,.55)', 2.5);
    circ(c, X + W * u - 14, Y + H + 14, 4.5, '#8a6238');
  });
  c.save(); rr(c, X, Y, W, H, 26); c.clip();
  c.fillStyle = grad(c, Y, Y + H, v.bg.top, v.bg.bot); c.fillRect(X, Y, W, H);
  var tankImg = asset('tank');
  if (tankImg) {
    drawCover(c, tankImg, X, Y, W, H, 0.5);
    var tint = { xanh:null, sen:'rgba(20,150,125,.15)', hoang:'rgba(245,130,70,.26)',
                 dem:'rgba(12,25,80,.44)', hong:'rgba(240,110,190,.25)' }[v.bg.id];
    if (tint) { c.fillStyle = tint; c.fillRect(X, Y, W, H); }
    if (v.bg.id === 'dem') for (i = 0; i < 34; i++) {
      c.globalAlpha = 0.35 + Math.abs(Math.sin(t * 2 + i)) * 0.65;
      circ(c, X + hash(i * 13) * W, Y + hash(i * 7) * H * 0.55, 1.6 + hash(i) * 2, '#dcecff');
    }
    c.globalAlpha = 1;
  }
  c.globalAlpha = 0.11; c.fillStyle = '#ffffff';
  for (i = 0; i < 5; i++) {
    var trx = X + W * (0.08 + i * 0.22) + Math.sin(t * 0.5 + i * 1.7) * 14;
    c.beginPath(); c.moveTo(trx, Y); c.lineTo(trx + 34, Y);
    c.lineTo(trx + 104, Y + H); c.lineTo(trx + 34, Y + H); c.closePath(); c.fill();
  }
  c.globalAlpha = 1; c.strokeStyle = 'rgba(220,252,255,.65)'; c.lineCap = 'round';
  for (i = 0; i < 20; i++) {
    c.globalAlpha = 0.10 + Math.abs(Math.sin(t * 1.7 + i * 2)) * 0.28; c.lineWidth = 2.2;
    var tqx = X + hash(i * 17) * W + Math.sin(t * 0.7 + i) * 10, tqy = Y + 50 + hash(i * 7) * (H - 90);
    c.beginPath(); c.moveTo(tqx, tqy); c.quadraticCurveTo(tqx + 24, tqy - 7, tqx + 58, tqy); c.stroke();
  }
  c.globalAlpha = 1;
  var floor = Y + H - 14, decor = v.decor || [];
  function has(id) { return decor.indexOf(id) >= 0; }
  if (has('rong')) {
    drawAnchored(c, 'tank-rong', X + W * 0.075, floor, 205, 0.5, 1.0);
    drawAnchored(c, 'tank-rong', X + W * 0.945, floor, 178, 0.5, 1.0, { flip: true });
    drawAnchored(c, 'tank-rong', X + W * 0.36, floor, 118, 0.5, 1.0, { alpha: 0.92 });
  }
  if (has('lau')) drawAnchored(c, 'tank-lau', X + W * 0.52, floor, 182, 0.5, 1.0);
  if (has('sanh')) {
    drawAnchored(c, 'tank-sanh', X + W * 0.74, floor, 142, 0.5, 1.0);
    drawAnchored(c, 'tank-sanh', X + W * 0.27, floor, 92, 0.5, 1.0, { flip: true });
  }
  if (has('da')) {
    drawAnchored(c, 'tank-da', X + W * 0.20, floor + 2, 76, 0.5, 1.0);
    drawAnchored(c, 'tank-da', X + W * 0.86, floor + 2, 58, 0.5, 1.0, { flip: true });
  }
  if (has('sui')) {
    var ax = X + W * 0.13;
    drawAnchored(c, 'tank-sui', ax, floor, 132, 0.5, 1.0);
    c.strokeStyle = 'rgba(255,255,255,.92)'; c.lineWidth = 2.2;
    for (i = 0; i < 26; i++) {
      var prog = (t * (0.25 + hash(i) * 0.2) + hash(i * 7)) % 1;
      c.globalAlpha = 1 - prog * 0.5;
      c.beginPath();
      c.arc(ax + (hash(i * 3) - 0.5) * 42 + Math.sin(t * 4 + i) * 6,
            floor - 40 - prog * (H - 110), 3 + hash(i) * 6, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  if (has('ruong')) drawAnchored(c, 'tank-ruong', X + W * 0.82, floor + 2, 108, 0.5, 1.0);
  if (has('den')) {
    var dx = X + W * 0.93;
    var dg = c.createRadialGradient(dx, floor - 92, 4, dx, floor - 92, 120);
    dg.addColorStop(0, 'rgba(255,220,140,.65)'); dg.addColorStop(1, 'rgba(255,200,100,0)');
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = dg;
    c.fillRect(dx - 120, floor - 212, 240, 240); c.restore();
    drawAnchored(c, 'tank-den', dx, floor, 138, 0.5, 1.0);
  }
  if (has('sen')) {
    drawAnchored(c, 'tank-sen', X + W * 0.76, Y + 40 + Math.sin(t * 1.8) * 4, 96, 0.5, 0.35);
    drawAnchored(c, 'tank-sen', X + W * 0.20, Y + 36 + Math.sin(t * 1.8 + 2) * 4, 72, 0.5, 0.35, { flip: true });
  }
  /* mặt nước */
  c.fillStyle = 'rgba(255,255,255,.42)';
  c.beginPath(); c.moveTo(X, Y + 15);
  for (var tpx = 0; tpx <= W; tpx += 14) c.lineTo(X + tpx, Y + 11 + Math.sin(tpx * 0.05 + t * 3) * 4);
  c.lineTo(X + W, Y); c.lineTo(X, Y); c.closePath(); c.fill();
  /* cá bơi: mỗi con tốc độ/làn/pha riêng, quay đầu ở hai đầu bể */
  var positions = [];
  (v.fish || []).forEach(function (f, idx) {
    var size = Math.max(66, Math.min(178, 52 + f.sizeCm * 1.2 + (f.growth || 0) * 36));
    var speed = 0.028 + hash(idx * 7 + 1) * 0.03;
    var prog = (t * speed + hash(idx * 13 + 2)) % 1;
    var dir = prog < 0.5 ? 1 : -1;
    var u = prog < 0.5 ? prog * 2 : (1 - prog) * 2;
    u = u * u * (3 - 2 * u);
    var margin = size * 0.58 + 14;
    var fx = X + margin + u * Math.max(40, W - margin * 2);
    var lane = 0.18 + hash(idx * 17 + 3) * 0.56;
    var fy = Y + H * lane + Math.sin(t * (0.9 + hash(idx) * 0.8) + idx * 2.4) * 24;
    fy = Math.max(Y + 92, Math.min(Y + H - 92, fy));
    drawFish(c, f.sp, f.variant, fx, fy, size, dir, t, { phase: idx * 1.9, water: true });
    if (f.name) {
      c.font = '700 19px system-ui, sans-serif'; c.textAlign = 'center';
      var tw = c.measureText(f.name).width + 20;
      texture(c, 'wood-dark-teal', fx - tw / 2, fy - size * 0.30 - 34, tw, 29, 14, 'rgba(6,30,42,.25)');
      c.strokeStyle = 'rgba(240,215,170,.75)'; c.lineWidth = 1.8;
      rr(c, fx - tw / 2, fy - size * 0.30 - 34, tw, 29, 14); c.stroke();
      c.fillStyle = '#fff6e2'; c.fillText(f.name, fx, fy - size * 0.30 - 14);
    }
    positions.push({ x: fx, y: fy, size: size });
  });
  if (v.foodFx > 0) {
    for (i = 0; i < 34; i++) {
      var fp = ((1 - v.foodFx) * 1.4 + hash(i * 7) * 0.5) % 1.2;
      if (fp > 1) continue;
      circ(c, X + W * (0.2 + hash(i * 11) * 0.6) + Math.sin(t * 3 + i) * 8,
           Y + 20 + fp * (H - 90), 3.5 + hash(i) * 3, i % 3 ? '#c98a4a' : '#e8b06a');
    }
  }
  if (v.clean !== undefined && v.clean < 62) {
    c.fillStyle = 'rgba(90,110,70,' + ((62 - v.clean) / 62 * 0.42) + ')';
    c.fillRect(X, Y, W, H);
  }
  c.fillStyle = 'rgba(255,255,255,.12)';
  c.beginPath(); c.moveTo(X + 40, Y + H); c.lineTo(X + 150, Y); c.lineTo(X + 220, Y);
  c.lineTo(X + 130, Y + H); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(X + 160, Y + H); c.lineTo(X + 250, Y); c.lineTo(X + 282, Y);
  c.lineTo(X + 200, Y + H); c.closePath(); c.fill();
  c.restore();
  /* khung kính + đèn bể */
  c.strokeStyle = '#173a46'; c.lineWidth = 11; rr(c, X - 2, Y - 2, W + 4, H + 4, 28); c.stroke();
  c.strokeStyle = 'rgba(210,240,250,.95)'; c.lineWidth = 5; rr(c, X + 3, Y + 3, W - 6, H - 6, 24); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2.5; rr(c, X + 9, Y + 9, W - 18, H - 18, 20); c.stroke();
  texture(c, 'wood-dark-teal', X + 42, Y - 19, W - 84, 22, 11, 'rgba(4,22,32,.35)');
  c.strokeStyle = 'rgba(240,215,170,.65)'; c.lineWidth = 2; rr(c, X + 42, Y - 19, W - 84, 22, 11); c.stroke();
  c.fillStyle = 'rgba(255,238,180,.97)'; rr(c, X + 74, Y - 3, W - 148, 5, 3); c.fill();
  return positions;
}
function v3Ready() { return Object.keys(V3).filter(function (k) { return V3[k].ready; }); }
function v3Failed() { return Object.keys(V3).filter(function (k) { return V3[k].failed; }); }
function v3Requested() { return Object.keys(V3); }

window.CCArt = { rr: rr, circ: circ, ell: ell, line: line, grad: grad, shade: shade, hash: hash,
  drawFish: drawFish, drawCat: drawCat, drawCharacter: drawCharacter, drawScene: drawScene,
  drawTank: drawTank, drawLotus: drawLotus, plant: plant, asset: asset, drawCover: drawCover,
  v3img: v3img, drawImg: drawImg, icon: icon, item: item, texture: texture, drawAnchored: drawAnchored,
  v3Ready: v3Ready, v3Failed: v3Failed, v3Requested: v3Requested,
  preloadFight: preloadFight, fightAssetsState: fightAssetsState,
  lastFightDraw: function () {
    return LAST_FIGHT_DRAW ? { requestedPose: LAST_FIGHT_DRAW.requestedPose,
      drawnPose: LAST_FIGHT_DRAW.drawnPose, file: LAST_FIGHT_DRAW.file,
      standing: LAST_FIGHT_DRAW.standing, missing: LAST_FIGHT_DRAW.missing } : null;
  },
  fightDrawStats: function () {
    return { frames: FIGHT_STATS.frames, seatedFrames: FIGHT_STATS.seatedFrames,
             substitutions: FIGHT_STATS.substitutions, missingFrames: FIGHT_STATS.missingFrames };
  },
  v4Char: V4_CHAR, v4Cat: V4_CAT,
  v4MetadataPlaceholder: V4_METADATA_PLACEHOLDER,
  v4Ready: function () { return Object.keys(V4).filter(function (k) { return V4[k].ready; }); },
  v4Failed: function () { return Object.keys(V4).filter(function (k) { return V4[k].failed; }); },
  v4Requested: function () { return Object.keys(V4); },
  assetsReady: function () { return Object.keys(ASSETS).filter(function (k) { return ASSETS[k].ready; }); } };
})();
