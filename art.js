'use strict';
/* Câu Cá Chill v2 — tranh nền nguyên bản + Canvas chuyển động (không ảnh mạng). */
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
function drawFish(c, sp, variant, x, y, size, dir, t, opts) {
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
    rec.img.src = 'assets-v2/' + id + '.webp?v=2';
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
      { phase: a.phase, alpha: env.night && loc.kind !== 'moon' ? 0.82 : 0.96 });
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

window.CCArt = { rr: rr, circ: circ, ell: ell, line: line, grad: grad, shade: shade, hash: hash,
  drawFish: drawFish, drawCat: drawCat, drawCharacter: drawCharacter, drawScene: drawScene,
  drawTank: drawTank, drawLotus: drawLotus, plant: plant, asset: asset,
  assetsReady: function () { return Object.keys(ASSETS).filter(function (k) { return ASSETS[k].ready; }); } };
})();
