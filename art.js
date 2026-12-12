'use strict';
/* Câu Cá Chill v7 — FULL PIXEL hi-bit thật, nhân vật/mèo chill đứng yên (art v6).
   Mọi hình là asset pixel v6 (assets-v6/, PNG lossless, alpha cứng,
   1 pixel art = 2px logic trên canvas 720x1280) vẽ nearest-neighbor:
   imageSmoothingEnabled=false ở MỌI lần drawImage, vị trí/cỡ snap chẵn
   khi có thể. Không nền/cá/nhân vật Canvas prototype, không fallback
   painted, không gradient/blur: hiệu ứng code (sóng, bọt, mưa, sao,
   đom đóm, lấp lánh, đứt dây) đều là ô vuông pixel cứng, khung UI là
   viền bậc thang + texture pixel + bóng cứng. Chữ giữ smooth cho dễ đọc.
   Nhân vật 41 frame / mèo 15 frame / cá 3 khung ping-pong theo manifest
   (grip, reel, anchor, miệng cá chép nguyên từ manifest v6). */
(function () {
var ACTORS = {"char":{"idle":{"fps":4,"loop":true,"frames":[{"file":"char-idle-1.png","anchor":[0.4524,0.974],"grip":[0.5238,0.6753],"reel":[0.6131,0.6818]},{"file":"char-idle-2.png","anchor":[0.4524,0.974],"grip":[0.5357,0.6623],"reel":[0.625,0.6688]},{"file":"char-idle-3.png","anchor":[0.4524,0.974],"grip":[0.5238,0.6753],"reel":[0.6131,0.6818]},{"file":"char-idle-4.png","anchor":[0.4524,0.974],"grip":[0.5476,0.6623],"reel":[0.6369,0.6688]}]},"cast":{"fps":8,"loop":false,"frames":[{"file":"char-cast-1.png","anchor":[0.4524,0.974],"grip":[0.5893,0.4026],"reel":[0.3036,0.526]},{"file":"char-cast-2.png","anchor":[0.4524,0.974],"grip":[0.6369,0.3247],"reel":[0.7024,0.3052]},{"file":"char-cast-3.png","anchor":[0.4524,0.974],"grip":[0.6667,0.4675],"reel":[0.7321,0.5065]},{"file":"char-cast-4.png","anchor":[0.4524,0.974],"grip":[0.2857,0.539],"reel":[0.3333,0.6039]}]},"hook":{"fps":8,"loop":false,"frames":[{"file":"char-hook-1.png","anchor":[0.4524,0.974],"grip":[0.6131,0.4286],"reel":[0.3274,0.5714]},{"file":"char-hook-2.png","anchor":[0.4524,0.974],"grip":[0.3095,0.4935],"reel":[0.1905,0.526]},{"file":"char-hook-3.png","anchor":[0.4524,0.974],"grip":[0.6488,0.4156],"reel":[0.7143,0.461]}]},"pullLight":{"fps":6,"loop":true,"frames":[{"file":"char-pull-light-1.png","anchor":[0.4524,0.974],"grip":[0.5238,0.6039],"reel":[0.5952,0.6429]},{"file":"char-pull-light-2.png","anchor":[0.4524,0.974],"grip":[0.5357,0.6299],"reel":[0.6012,0.6623]},{"file":"char-pull-light-3.png","anchor":[0.4524,0.974],"grip":[0.6726,0.5],"reel":[0.7262,0.4935]}]},"pullHard":{"fps":7,"loop":true,"frames":[{"file":"char-pull-hard-1.png","anchor":[0.4524,0.974],"grip":[0.5833,0.4416],"reel":[0.619,0.5065]},{"file":"char-pull-hard-2.png","anchor":[0.4524,0.974],"grip":[0.5833,0.4351],"reel":[0.619,0.5]},{"file":"char-pull-hard-3.png","anchor":[0.4524,0.974],"grip":[0.5833,0.4416],"reel":[0.619,0.5065]},{"file":"char-pull-hard-4.png","anchor":[0.4524,0.974],"grip":[0.5833,0.4351],"reel":[0.619,0.5]}]},"yanked":{"fps":8,"loop":true,"frames":[{"file":"char-yanked-1.png","anchor":[0.4524,0.974],"grip":[0.6369,0.5779],"reel":[0.7083,0.6104]},{"file":"char-yanked-2.png","anchor":[0.4524,0.974],"grip":[0.631,0.5779],"reel":[0.7024,0.6104]},{"file":"char-yanked-3.png","anchor":[0.4524,0.974],"grip":[0.631,0.5909],"reel":[0.7024,0.6169]},{"file":"char-yanked-4.png","anchor":[0.4524,0.974],"grip":[0.5893,0.6429],"reel":[0.6607,0.6753]}]},"balance":{"fps":10,"loop":true,"frames":[{"file":"char-balance-1.png","anchor":[0.4524,0.974],"grip":[0.5536,0.6169],"reel":[0.6607,0.6039]},{"file":"char-balance-2.png","anchor":[0.4524,0.974],"grip":[0.5595,0.6169],"reel":[0.6607,0.6039]},{"file":"char-balance-3.png","anchor":[0.4524,0.974],"grip":[0.5476,0.6234],"reel":[0.6548,0.6104]},{"file":"char-balance-4.png","anchor":[0.4524,0.974],"grip":[0.5655,0.6234],"reel":[0.6667,0.6039]}]},"danger":{"fps":9,"loop":true,"frames":[{"file":"char-danger-1.png","anchor":[0.4524,0.974],"grip":[0.6071,0.5455],"reel":[0.6786,0.5844]},{"file":"char-danger-2.png","anchor":[0.4524,0.974],"grip":[0.6071,0.5519],"reel":[0.6786,0.5909]},{"file":"char-danger-3.png","anchor":[0.4524,0.974],"grip":[0.6071,0.5519],"reel":[0.6786,0.5909]},{"file":"char-danger-4.png","anchor":[0.4524,0.974],"grip":[0.6071,0.539],"reel":[0.6786,0.5779]}]},"win":{"fps":8,"loop":false,"frames":[{"file":"char-win-1.png","anchor":[0.4524,0.974],"grip":[0.2083,0.3247],"reel":[0.1548,0.3052]},{"file":"char-win-2.png","anchor":[0.4524,0.974],"grip":[0.2024,0.2662],"reel":[0.1429,0.2468]},{"file":"char-win-3.png","anchor":[0.4524,0.974],"grip":[0.2024,0.2403],"reel":[0.1429,0.2208]},{"file":"char-win-4.png","anchor":[0.4524,0.974],"grip":[0.2024,0.2792],"reel":[0.1429,0.2597]}]},"snapped":{"fps":5,"loop":false,"frames":[{"file":"char-snapped-1.png","anchor":[0.4524,0.974],"grip":[0.4643,0.7727],"reel":[0.5298,0.7662]},{"file":"char-snapped-2.png","anchor":[0.4524,0.974],"grip":[0.5893,0.7143],"reel":[0.6369,0.7792]}]},"escaped":{"fps":4,"loop":false,"frames":[{"file":"char-escaped-1.png","anchor":[0.4524,0.974],"grip":[0.6667,0.5584],"reel":[0.7202,0.5455]},{"file":"char-escaped-2.png","anchor":[0.4524,0.974],"grip":[0.5893,0.7143],"reel":[0.6369,0.7792]}]},"happy":{"fps":6,"loop":false,"frames":[{"file":"char-happy-1.png","anchor":[0.4524,0.974],"grip":[0.6667,0.539],"reel":[0.7202,0.526]},{"file":"char-happy-2.png","anchor":[0.4524,0.974],"grip":[0.2976,0.7078],"reel":[0.3571,0.7597]},{"file":"char-happy-3.png","anchor":[0.4524,0.974],"grip":[0.7024,0.5455],"reel":[0.7619,0.526]}]}},"cat":{"idle":{"fps":5,"loop":true,"frames":[{"file":"cat-idle-1.png","anchor":[0.5,0.9474]},{"file":"cat-idle-2.png","anchor":[0.5,0.9474]},{"file":"cat-idle-3.png","anchor":[0.5,0.9474]},{"file":"cat-idle-4.png","anchor":[0.5,0.9474]}]},"watch":{"fps":8,"loop":true,"frames":[{"file":"cat-watch-1.png","anchor":[0.6042,0.9474]},{"file":"cat-watch-2.png","anchor":[0.5,0.9474]},{"file":"cat-watch-3.png","anchor":[0.5,0.9474]},{"file":"cat-watch-4.png","anchor":[0.5208,0.9474]}]},"startled":{"fps":8,"loop":false,"frames":[{"file":"cat-startled-1.png","anchor":[0.5,0.9474]},{"file":"cat-startled-2.png","anchor":[0.5,0.9474]},{"file":"cat-startled-3.png","anchor":[0.4792,0.9474]}]},"happy":{"fps":8,"loop":true,"frames":[{"file":"cat-happy-1.png","anchor":[0.5,0.9474]},{"file":"cat-happy-2.png","anchor":[0.5,0.9474]},{"file":"cat-happy-3.png","anchor":[0.5,0.9474]},{"file":"cat-happy-4.png","anchor":[0.5,0.9474]}]}}};
var FISH_META = {"ao0":[153,112,[[0.0327,0.5303],[0.0327,0.5079],[0.0327,0.4856]]],"ao1":[152,128,[[0.0329,0.5357],[0.0329,0.5162],[0.0329,0.4966]]],"ao2":[164,112,[[0.0732,0.536],[0.0732,0.5137],[0.0732,0.4914]]],"ao3":[158,112,[[0.0316,0.5361],[0.0316,0.5138],[0.0316,0.4915]]],"ao4":[160,102,[[0.0312,0.5365],[0.0312,0.512],[0.0312,0.4874]]],"ao5":[177,89,[[0.0282,0.5442],[0.0282,0.5161],[0.0282,0.488]]],"ao6":[185,84,[[0.1622,0.5435],[0.1622,0.5137],[0.1622,0.484]]],"ao7":[152,86,[[0.0329,0.543],[0.0329,0.5139],[0.0329,0.4849]]],"ao8":[165,112,[[0.0727,0.5361],[0.0727,0.5138],[0.0727,0.4915]]],"ao9":[180,89,[[0.0278,0.5444],[0.0278,0.5163],[0.0278,0.4882]]],"ao10":[170,114,[[0.0765,0.5358],[0.0765,0.5139],[0.0765,0.492]]],"ao11":[212,128,[[0.1604,0.5401],[0.1604,0.5205],[0.1604,0.501]]],"suoi0":[152,96,[[0.0329,0.5368],[0.0329,0.5108],[0.0329,0.4847]]],"suoi1":[152,86,[[0.0329,0.543],[0.0329,0.5139],[0.0329,0.4849]]],"suoi2":[152,90,[[0.0329,0.5377],[0.0329,0.51],[0.0329,0.4822]]],"suoi3":[155,100,[[0.0323,0.5366],[0.0323,0.5116],[0.0323,0.4866]]],"suoi4":[153,108,[[0.0327,0.536],[0.0327,0.5129],[0.0327,0.4897]]],"suoi5":[156,96,[[0.0321,0.5393],[0.0321,0.5133],[0.0321,0.4872]]],"suoi6":[190,74,[[0.0579,0.5801],[0.0579,0.5262],[0.0579,0.4723]]],"suoi7":[153,110,[[0.0327,0.5348],[0.0327,0.5121],[0.0327,0.4894]]],"suoi8":[158,98,[[0.0316,0.5389],[0.0316,0.5134],[0.0316,0.4879]]],"suoi9":[154,108,[[0.0325,0.5361],[0.0325,0.513],[0.0325,0.4899]]],"suoi10":[162,109,[[0.0309,0.5384],[0.0309,0.5155],[0.0309,0.4925]]],"suoi11":[186,108,[[0.0484,0.543],[0.0484,0.5199],[0.0484,0.4967]]],"hosen0":[146,142,[[0.0342,0.477],[0.0342,0.4593],[0.0342,0.4417]]],"hosen1":[154,104,[[0.0325,0.535],[0.0325,0.511],[0.0325,0.4869]]],"hosen2":[155,126,[[0.0323,0.5287],[0.0323,0.5089],[0.0323,0.4891]]],"hosen3":[171,91,[[0.0292,0.3753],[0.0292,0.3478],[0.0292,0.3204]]],"hosen4":[156,128,[[0.0321,0.5355],[0.0321,0.5159],[0.0321,0.4964]]],"hosen5":[156,103,[[0.0321,0.536],[0.0321,0.5118],[0.0321,0.4875]]],"hosen6":[171,116,[[0.0702,0.5418],[0.0702,0.5203],[0.0702,0.4987]]],"hosen7":[154,105,[[0.0325,0.5271],[0.0325,0.5033],[0.0325,0.4795]]],"hosen8":[160,105,[[0.0312,0.5388],[0.0312,0.515],[0.0312,0.4912]]],"hosen9":[171,109,[[0.0292,0.5384],[0.0292,0.5155],[0.0292,0.4925]]],"hosen10":[179,118,[[0.0782,0.5416],[0.0782,0.5204],[0.0782,0.4992]]],"hosen11":[185,114,[[0.027,0.5338],[0.027,0.5119],[0.027,0.49]]],"song0":[173,100,[[0.0867,0.5364],[0.0867,0.5114],[0.0867,0.4864]]],"song1":[175,102,[[0.1086,0.5363],[0.1086,0.5118],[0.1086,0.4873]]],"song2":[175,100,[[0.0857,0.5366],[0.0857,0.5116],[0.0857,0.4866]]],"song3":[175,96,[[0.1486,0.537],[0.1486,0.511],[0.1486,0.4849]]],"song4":[187,98,[[0.1604,0.5368],[0.1604,0.5113],[0.1604,0.4858]]],"song5":[184,72,[[0.0272,0.5507],[0.0272,0.5159],[0.0272,0.4812]]],"song6":[160,118,[[0.0312,0.5353],[0.0312,0.5142],[0.0312,0.493]]],"song7":[225,75,[[0.16,0.5755],[0.16,0.5223],[0.16,0.4691]]],"song8":[169,124,[[0.0296,0.5351],[0.0296,0.515],[0.0296,0.4948]]],"song9":[201,63,[[0.0249,0.5858],[0.0249,0.5225],[0.0249,0.4592]]],"song10":[198,112,[[0.0859,0.5361],[0.0859,0.5138],[0.0859,0.4915]]],"song11":[234,123,[[0.1453,0.5455],[0.1453,0.5252],[0.1453,0.5048]]],"bien0":[155,98,[[0.0323,0.5368],[0.0323,0.5113],[0.0323,0.4858]]],"bien1":[152,90,[[0.0329,0.5377],[0.0329,0.51],[0.0329,0.4822]]],"bien2":[174,118,[[0.0287,0.532],[0.0287,0.5108],[0.0287,0.4896]]],"bien3":[159,108,[[0.0314,0.539],[0.0314,0.5158],[0.0314,0.4927]]],"bien4":[160,101,[[0.0312,0.5362],[0.0312,0.5114],[0.0312,0.4866]]],"bien5":[153,129,[[0.0327,0.5298],[0.0327,0.5104],[0.0327,0.491]]],"bien6":[185,134,[[0.027,0.5308],[0.027,0.5121],[0.027,0.4934]]],"bien7":[152,101,[[0.0329,0.5362],[0.0329,0.5114],[0.0329,0.4867]]],"bien8":[147,132,[[0.034,0.5132],[0.034,0.4943],[0.034,0.4754]]],"bien9":[186,107,[[0.2043,0.5622],[0.2043,0.5388],[0.2043,0.5154]]],"bien10":[225,120,[[0.2444,0.532],[0.2444,0.5112],[0.2444,0.4903]]],"bien11":[216,148,[[0.0231,0.5299],[0.0231,0.513],[0.0231,0.4962]]],"trang0":[153,108,[[0.0327,0.536],[0.0327,0.5129],[0.0327,0.4897]]],"trang1":[153,108,[[0.0327,0.535],[0.0327,0.5118],[0.0327,0.4887]]],"trang2":[152,104,[[0.0329,0.5354],[0.0329,0.5113],[0.0329,0.4873]]],"trang3":[169,111,[[0.0296,0.5382],[0.0296,0.5156],[0.0296,0.4931]]],"trang4":[155,100,[[0.0323,0.5368],[0.0323,0.5118],[0.0323,0.4868]]],"trang5":[162,112,[[0.0309,0.5424],[0.0309,0.5201],[0.0309,0.4978]]],"trang6":[162,132,[[0.0309,0.5398],[0.0309,0.5209],[0.0309,0.502]]],"trang7":[152,94,[[0.0329,0.542],[0.0329,0.5154],[0.0329,0.4888]]],"trang8":[158,110,[[0.0316,0.5358],[0.0316,0.5131],[0.0316,0.4904]]],"trang9":[174,110,[[0.0287,0.5428],[0.0287,0.5201],[0.0287,0.4973]]],"trang10":[173,109,[[0.0289,0.5383],[0.0289,0.5154],[0.0289,0.4925]]],"trang11":[202,116,[[0.0594,0.5419],[0.0594,0.5203],[0.0594,0.4988]]]};   /* id: [cellW, cellH, mouthFrames[3][x,y]] — đầu sang trái */
function snap(v) { return Math.round(v / 2) * 2; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function shade(hex, f) {
  var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
  function m(v) { return Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))); }
  return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
}
function grad(c, y1, y2, a) { return a; }   /* v6: không gradient — màu phẳng */
/* dải màu phẳng kiểu pixel thay gradient */
function bands(c, x, y, w, h, colors, horizontal) {
  var n = colors.length, i;
  for (i = 0; i < n; i++) {
    c.fillStyle = colors[i];
    if (horizontal) c.fillRect(snap(x + w * i / n), y, Math.ceil(w / n / 2) * 2 + 2, h);
    else c.fillRect(x, snap(y + h * i / n), w, Math.ceil(h / n / 2) * 2 + 2);
  }
}
/* khung bậc thang pixel: góc cắt từng nấc 4px, không bo tròn mịn */
function rr(c, x, y, w, h, r) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  r = Math.min(r || 0, 14, w / 2, h / 2);
  var s = 4, n = Math.max(0, Math.round(r / s)), i;
  c.beginPath();
  if (!n) { c.rect(x, y, w, h); return; }
  var R = n * s;
  c.moveTo(x + R, y);
  c.lineTo(x + w - R, y);
  for (i = 1; i <= n; i++) { c.lineTo(x + w - R + i * s, y + (i - 1) * s); c.lineTo(x + w - R + i * s, y + i * s); }
  c.lineTo(x + w, y + h - R);
  for (i = 1; i <= n; i++) { c.lineTo(x + w - (i - 1) * s, y + h - R + i * s); c.lineTo(x + w - i * s, y + h - R + i * s); }
  c.lineTo(x + R, y + h);
  for (i = 1; i <= n; i++) { c.lineTo(x + R - i * s, y + h - (i - 1) * s); c.lineTo(x + R - i * s, y + h - i * s); }
  c.lineTo(x, y + R);
  for (i = 1; i <= n; i++) { c.lineTo(x + (i - 1) * s, y + R - i * s); c.lineTo(x + i * s, y + R - i * s); }
  c.closePath();
}
/* đĩa/elip pixel: từng hàng 2px, mép răng cưa đúng lưới */
function pxEllipse(c, x, y, rx, ry, col, ring) {
  c.fillStyle = col;
  ry = Math.max(2, snap(ry)); rx = Math.max(2, snap(rx));
  for (var dy = -ry; dy < ry; dy += 2) {
    var u = (dy + 1) / ry, half = snap(rx * Math.sqrt(Math.max(0, 1 - u * u)));
    if (half < 2) continue;
    if (ring && Math.abs(dy) < ry - 3) {
      var inner = snap(Math.max(0, rx - 3) * Math.sqrt(Math.max(0, 1 - Math.pow((dy + 1) / Math.max(2, ry - 3), 2))));
      c.fillRect(snap(x) - half, snap(y) + dy, Math.max(2, half - inner), 2);
      c.fillRect(snap(x) + inner, snap(y) + dy, Math.max(2, half - inner), 2);
    } else c.fillRect(snap(x) - half, snap(y) + dy, half * 2, 2);
  }
}
function circ(c, x, y, r, col) { pxEllipse(c, x, y, r, r, col); }
function ell(c, x, y, rx, ry, col) { pxEllipse(c, x, y, rx, ry, col); }
/* đoạn thẳng pixel (ô vuông dọc đường) */
function line(c, x1, y1, x2, y2, col, w) {
  c.fillStyle = col; w = Math.max(2, snap(w || 2));
  var d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(d / 2)), i;
  for (i = 0; i <= n; i++)
    c.fillRect(snap(x1 + (x2 - x1) * i / n) - w / 2, snap(y1 + (y2 - y1) * i / n) - w / 2, w, w);
}
function px(c, x, y, s, col) { c.fillStyle = col; c.fillRect(snap(x), snap(y), s || 4, s || 4); }
function sparkle(c, x, y, s, col) {           /* lấp lánh chữ thập pixel */
  c.fillStyle = col; x = snap(x); y = snap(y); s = Math.max(4, snap(s));
  c.fillRect(x - 2, y - s, 4, s * 2); c.fillRect(x - s, y - 2, s * 2, 4);
  c.fillRect(x - 4, y - 4, 8, 8);
}
function bubble(c, x, y, r, col) {
  pxEllipse(c, x, y, r, r, col || 'rgba(255,255,255,.85)', true);
  px(c, x - r * 0.45, y - r * 0.45, 3, 'rgba(255,255,255,.95)');
}
function ripple(c, x, y, rx, alpha, col) {
  c.save(); c.globalAlpha = clamp(alpha, 0, 1);
  pxEllipse(c, x, y, rx, Math.max(4, rx * 0.20), col || '#ffffff', true);
  c.restore();
}

/* ---------------- Tải asset v6 (retry có backoff, không chết vĩnh viễn) ---------------- */
var IMGS = {}, RETRY_MS = [800, 2000, 5000, 12000, 30000, 60000];
function rec(path) {
  if (!IMGS[path]) {
    IMGS[path] = { path: path, img: null, ready: false, failed: false, loading: false,
                   attempts: 0, timer: null, timeout: null, token: 0, promise: null, settle: null };
    startLoad(IMGS[path]);
  }
  return IMGS[path];
}
function startLoad(r) {
  if (r.ready) return Promise.resolve(r);
  if (r.loading) return r.promise;
  if (r.timer) { clearTimeout(r.timer); r.timer = null; }
  r.loading = true; r.failed = false; r.attempts++;
  var token = ++r.token, img = new Image();
  r.img = img;
  if ('decoding' in img) img.decoding = 'async';
  r.promise = new Promise(function (resolve) { r.settle = resolve; });
  function current() { return r.token === token && r.loading; }
  function finish(ok) {
    if (!current()) return;
    if (r.timeout) { clearTimeout(r.timeout); r.timeout = null; }
    r.loading = false;
    if (ok) { r.ready = true; r.failed = false; }
    else {
      r.ready = false; r.failed = true;
      r.timer = setTimeout(function () { r.timer = null; startLoad(r); },
                           RETRY_MS[Math.min(r.attempts - 1, RETRY_MS.length - 1)]);
    }
    var settle = r.settle; r.settle = null;
    if (settle) settle(r);
  }
  img.onload = function () {
    if (!current()) return;
    if (!img.naturalWidth) return finish(false);
    if (img.decode) {
      var d; try { d = img.decode(); } catch (e) { d = null; }
      if (d && d.then) { d.then(function () { finish(true); },
                                function () { finish(!!img.naturalWidth); }); return; }
    }
    finish(true);
  };
  img.onerror = function () { finish(false); };
  r.timeout = setTimeout(function () { finish(false); }, 8000);
  img.src = 'assets-v6/' + r.path + '?v=6' + (r.attempts > 1 ? '&r=' + r.attempts + '-' + Date.now() : '');
  return r.promise;
}
function imgOf(path) { var r = rec(path); return r.ready ? r.img : null; }
/* tên code cũ -> file v6: cảnh/bể/cầu dùng bản env (hợp nền, neo chuẩn),
   icon/vật phẩm shop dùng bản ui, rác/kho báu dùng bản fish */
function resolve(name) {
  if (/\.png$/.test(name)) return name;
  if (name.indexOf('icons/') === 0) return 'ui/' + name + '.png';
  if (name.indexOf('items/') === 0) {
    var it = name.slice(6);
    if (/^(trash-|treasure)/.test(it)) return 'fish/' + it + '.png';
    return 'ui/' + name + '.png';
  }
  if (name.indexOf('ui/') === 0) return 'ui/textures/' + name.slice(3) + '.png';
  if (name === 'dock' || /^(corner-|prop-|tank-)/.test(name)) return 'env/' + name + '.png';
  return name + '.png';
}
function v6img(name) { return imgOf(resolve(name)); }
function asset(id) { return imgOf('env/bg-' + id + '.png'); }
function drawCover(c, img, x, y, w, h, focalY) {
  var ir = img.naturalWidth / img.naturalHeight, tr = w / h, sw, sh, sx, sy;
  if (ir > tr) { sh = img.naturalHeight; sw = sh * tr; sx = (img.naturalWidth - sw) / 2; sy = 0; }
  else {
    sw = img.naturalWidth; sh = sw / tr; sx = 0;
    var f = focalY === undefined ? 0.5 : focalY;
    sy = clamp(img.naturalHeight * f - sh * f, 0, img.naturalHeight - sh);
  }
  c.save(); c.imageSmoothingEnabled = false;
  c.drawImage(img, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh),
              snap(x), snap(y), snap(w), snap(h));
  c.restore();
}
function drawImg(c, path, cx, cy, w, h, o) {
  o = o || {}; var img = typeof path === 'string' ? v6img(path) : path;
  if (!img) return false;
  h = h || w;
  var ir = (img.naturalWidth || img.width) / (img.naturalHeight || img.height), dw = w, dh = w / ir;
  if (dh > h) { dh = h; dw = h * ir; }
  dw = Math.max(2, snap(dw)); dh = Math.max(2, snap(dh));
  c.save(); c.imageSmoothingEnabled = false;
  c.translate(snap(cx), snap(cy));
  if (o.rot) c.rotate(Math.round(o.rot / 0.05) * 0.05);
  if (o.flip) c.scale(-1, 1);
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  if (o.shadow) { c.shadowColor = 'rgba(8,38,52,.38)'; c.shadowBlur = 0; c.shadowOffsetX = 3; c.shadowOffsetY = 4; }
  c.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  c.restore(); return true;
}
function icon(c, name, cx, cy, size, o) { return drawImg(c, 'icons/' + name, cx, cy, size, size, o); }
function item(c, name, cx, cy, w, h, o) { return drawImg(c, 'items/' + name, cx, cy, w, h || w, o); }
function drawAnchored(c, path, x, y, h, ax, ay, o) {
  o = o || {}; var img = v6img(path); if (!img) return null;
  h = Math.max(2, snap(h));
  var w = Math.max(2, snap(h * img.naturalWidth / img.naturalHeight));
  var left = snap(x - w * ax), top = snap(y - h * ay);
  c.save(); c.imageSmoothingEnabled = false;
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;
  if (o.flip) { c.translate(snap(x) * 2, 0); c.scale(-1, 1); }
  c.drawImage(img, left, top, w, h); c.restore();
  return { x: left, y: top, w: w, h: h };
}
var PATTERNS = {};
function texture(c, name, x, y, w, h, r, overlay) {
  var base = { 'paper-cream':'#f3dfb8', 'wood-light':'#c08a52',
               'fabric-teal':'#176276', 'wood-dark-teal':'#123d4a' }[name] || '#f3dfb8';
  c.save(); c.imageSmoothingEnabled = false;
  if (r) { rr(c, x, y, w, h, r); c.clip(); } else { c.beginPath(); c.rect(x, y, w, h); c.clip(); }
  c.fillStyle = base; c.fillRect(x, y, w, h);
  var img = imgOf('ui/textures/' + name + '.png');
  if (img) {
    if (!PATTERNS[name]) {
      var cv = document.createElement('canvas'); cv.width = cv.height = 256;   /* native 128 x2 */
      var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, 256, 256);
      PATTERNS[name] = cv;
    }
    var tile = PATTERNS[name], tx, ty;
    for (ty = snap(y) - 256; ty < y + h; ty += 256)
      for (tx = snap(x) - 256; tx < x + w; tx += 256)
        if (tx + 256 > x && ty + 256 > y) c.drawImage(tile, tx, ty);
  }
  if (overlay) { c.fillStyle = overlay; c.fillRect(x, y, w, h); }
  c.restore();
}

/* ---------------- Cá v6: 3 khung ping-pong, variant file riêng, bóng đen đục ---------------- */
var SIL_CACHE = {};
function silhouetteStrip(img, id) {
  if (SIL_CACHE[id]) return SIL_CACHE[id];
  var cv = document.createElement('canvas');
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  var g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = '#0c1f2c'; g.fillRect(0, 0, cv.width, cv.height);   /* đục 100%, alpha cứng giữ dáng */
  SIL_CACHE[id] = cv; return cv;
}
function fishFrameIndex(t, phase, ms) {
  var seq = [0, 1, 2, 1];
  var n = Math.floor((t + (phase || 0) * 0.37) / ((ms || 160) / 1000));
  return seq[((n % 4) + 4) % 4];
}
function fishGeometry(sp, x, y, size, dir, opts, frame) {
  var m = FISH_META[sp.id] || [160, 110, [[0.04,0.5],[0.04,0.5],[0.04,0.5]]];
  var L = size, H = size * m[1] / m[0], maxH = opts.maxH || size * 0.85;
  if (H > maxH) { H = maxH; L = H * m[0] / m[1]; }
  L = Math.max(4, snap(L)); H = Math.max(4, snap(H));
  var mo = m[2][frame], mx = (dir || 1) > 0 ? 1 - mo[0] : mo[0];   /* ảnh đầu trái */
  var lx = (mx - 0.5) * L, ly = (mo[1] - 0.5) * H, rot = opts.rot || 0;
  return { L: L, H: H, cell: m, frame: frame,
           mouthX: x + lx * Math.cos(rot) - ly * Math.sin(rot),
           mouthY: y + lx * Math.sin(rot) + ly * Math.cos(rot) };
}
function drawFish(c, sp, variant, x, y, size, dir, t, opts) {
  opts = opts || {};
  var file = 'fish/' + sp.id + (variant === 'vang' ? '-golden' : variant === 'cauvong' ? '-rainbow' : '') + '.png';
  var img = imgOf(file);
  if (!img && variant) img = imgOf('fish/' + sp.id + '.png');   /* variant đang tải lười: tạm bản thường, không prototype */
  if (!img) return null;
  var frame = opts.still ? 1 : fishFrameIndex(t, opts.phase, opts.frameMs);
  var geo = fishGeometry(sp, x, y, size, dir, opts, frame), L = geo.L, H = geo.H;
  var src = opts.silhouette ? silhouetteStrip(imgOf('fish/' + sp.id + '.png') || img, sp.id) : img;
  c.save(); c.imageSmoothingEnabled = false;
  c.translate(snap(x), snap(y));
  if (opts.rot) c.rotate(Math.round(opts.rot / 0.05) * 0.05);
  if (opts.alpha !== undefined) c.globalAlpha = opts.alpha;
  if (!opts.silhouette && (variant || sp.rarity >= 3 || opts.glow)) {
    var col = variant === 'cauvong' ? '#c99aff' : variant === 'vang' || sp.rarity >= 4 ? '#ffe08a' : '#9fe8f2', si;
    for (si = 0; si < 7; si++) {
      var sa = si * 2.4 + sp.index, tw = Math.abs(Math.sin(t * 4 + si * 1.7));
      if (tw < 0.25) continue;
      sparkle(c, Math.cos(sa) * L * (0.34 + hash(si + sp.index) * 0.22),
              Math.sin(sa * 1.3) * Math.max(H, L * 0.3) * 0.62, 4 + tw * 7, col);
    }
  }
  if (!opts.silhouette && !opts.noShadow)
    pxEllipse(c, 0, H * 0.52, L * 0.36, Math.max(4, H * 0.08), 'rgba(4,35,55,.20)');
  c.scale((dir || 1) > 0 ? -1 : 1, 1);
  c.drawImage(src, frame * geo.cell[0], 0, geo.cell[0], geo.cell[1], -L / 2, -H / 2, L, H);
  c.restore();
  return geo;
}

/* ---------------- Nhân vật + mèo: frame thật theo manifest ---------------- */
var FIGHT_STATS = { frames: 0, seatedFrames: 0, substitutions: 0, missingFrames: 0 };
var FIGHT_DRAW_DEPTH = 0, LAST_FIGHT_DRAW = null, LAST_CHAR_DRAW = null, LAST_CAT_DRAW = null;
function actorFiles() {
  var out = [];
  ['char', 'cat'].forEach(function (who) {
    Object.keys(ACTORS[who]).forEach(function (k) {
      ACTORS[who][k].frames.forEach(function (f) { out.push('actors/' + f.file); });
    });
  });
  return out;
}
function fightAssetsState() {
  var files = actorFiles(), ready = 0, failed = [], loading = [];
  files.forEach(function (f) {
    var r = IMGS[f];
    if (r && r.ready) ready++;
    else if (r && r.failed && !r.loading) failed.push(f);
    else loading.push(f);
  });
  return { ready: ready, total: files.length, allReady: ready === files.length,
           failed: failed, loading: loading };
}
function preloadFight() {
  var rounds = actorFiles().map(function (f) { return startLoad(rec(f)); });
  return Promise.all(rounds).then(function () { return fightAssetsState(); });
}
preloadFight();   /* 56 frame nhân vật+mèo (~0,7MB) tải ngay khi mở; nền/cá/UI lười theo màn */
function pickFrame(anim, elapsed, t) {   /* v7: chỉ còn quăng cần dùng chuỗi này */
  var n = anim.frames.length, i;
  if (anim.loop) i = Math.floor((elapsed === undefined || elapsed === null ? t : elapsed) * anim.fps);
  else i = Math.floor((elapsed || 0) * anim.fps);
  if (anim.loop) return ((i % n) + n) % n;
  return clamp(i, 0, n - 1);
}
/* V7 — CHILL: mỗi trạng thái MỘT frame chính đứng yên. Các frame trong bộ
   v6 khác nhau cả chân/ghế/mặt/tay nên loop 4-10fps nhìn nhún/nhấp nháy
   (kể cả frame chớp mắt idle-3 cũng đổi chân) — yên hẳn tốt hơn nhún.
   Chỉ hai chuỗi một-lần còn lại: quăng cần (cast, theo castU thật) và
   cá thoát (escaped: tiếc 0,35s rồi đứng buồn). Selector thuần này là
   nguồn duy nhất quyết frame sẽ vẽ; test/đo gọi qua CCArt.actorFrame. */
var ACTOR_FRAME = {
  char: { idle:0, hook:0, pullLight:1, pullHard:0, yanked:0, balance:0,
          danger:0, win:0, snapped:1, happy:0 },
  cat: { idle:0, watch:2, startled:0, happy:0 }
};
function actorFrame(who, name, t, elapsed) {
  if (!ACTORS[who][name]) name = 'idle';
  var anim = ACTORS[who][name], idx;
  if (who === 'char' && name === 'cast') idx = pickFrame(anim, elapsed, t);
  else if (who === 'char' && name === 'escaped') idx = (elapsed || 0) < 0.35 ? 0 : 1;
  else idx = ACTOR_FRAME[who][name] || 0;
  idx = clamp(idx, 0, anim.frames.length - 1);
  return { name: name, index: idx, file: anim.frames[idx].file };
}
/* Vẽ 1 frame neo ở chân, KHÔNG xoay/nén (giữ lưới pixel), chỉ dịch chẵn.
   Frame chưa sẵn thì mượn frame khác CÙNG tư thế, rồi tư thế đứng kề —
   trong giằng co tuyệt đối không tụt về idle ngồi. */
var ADJACENT = {
  hook:['pullLight','balance','pullHard','yanked','danger'],
  pullLight:['balance','hook','pullHard','yanked','danger'],
  pullHard:['pullLight','danger','balance','hook','yanked'],
  yanked:['pullLight','hook','balance','danger','pullHard'],
  balance:['pullLight','hook','pullHard','yanked','danger'],
  danger:['pullHard','yanked','pullLight','balance','hook'],
  win:['happy','hook','balance','pullLight'], snapped:['escaped','balance','danger'],
  escaped:['snapped','balance','pullLight'], happy:['win','balance'],
  cast:['hook','balance'], idle:['balance']
};
function readyFrame(who, name, idx) {
  var anim = ACTORS[who][name]; if (!anim) return null;
  var order = [idx], i;
  for (i = 0; i < anim.frames.length; i++) if (i !== idx) order.push(i);
  for (i = 0; i < order.length; i++) {
    var f = anim.frames[order[i]], img = imgOf('actors/' + f.file);
    if (img) return { frame: f, img: img, index: order[i], name: name };
  }
  return null;
}
function drawActor(c, who, name, x, y, h, t, elapsed, offsetX, offsetY) {
  var sel = actorFrame(who, name, t, elapsed);
  name = sel.name;
  var idx = sel.index;
  var got = readyFrame(who, name, idx), substituted = false;
  if (!got && who === 'char') {
    var adj = ADJACENT[name] || ['balance'], i;
    for (i = 0; i < adj.length && !got; i++) got = readyFrame(who, adj[i], 0);
    substituted = !!got;
  }
  if (!got && who === 'cat') { got = readyFrame(who, 'idle', 0) || readyFrame(who, 'watch', 0); substituted = !!got; }
  if (!got) return null;
  h = Math.max(4, snap(h));
  var w = Math.max(4, snap(h * got.img.naturalWidth / got.img.naturalHeight));
  var fx = snap(x + (offsetX || 0)), fy = snap(y + (offsetY || 0));
  var left = snap(fx - w * got.frame.anchor[0]), top = snap(fy - h * got.frame.anchor[1]);
  c.save(); c.imageSmoothingEnabled = false;
  c.drawImage(got.img, left, top, w, h);
  c.restore();
  var out = { rect: { x: left, y: top, w: w, h: h }, name: got.name, index: got.index,
              file: got.frame.file, substituted: substituted || got.name !== name, feet: { x: fx, y: fy } };
  if (got.frame.grip) {
    out.x = left + w * got.frame.grip[0]; out.y = top + h * got.frame.grip[1];
    out.reel = got.frame.reel ? { x: left + w * got.frame.reel[0], y: top + h * got.frame.reel[1] }
                              : { x: out.x - 14, y: out.y + 16 };
  }
  return out;
}
function drawCharacter(c, x, y, s, t, pose, o) {
  o = o || {};
  var name = ACTORS.char[pose] ? pose : pose === 'reel' || pose === 'fight' ? 'balance' : 'idle';
  if (FIGHT_DRAW_DEPTH > 0 && name === 'idle') FIGHT_STATS.seatedFrames++;
  pxEllipse(c, x + 6 * s, y + 4 * s, 62 * s, 9 * s, 'rgba(25,38,45,.24)');
  var r = drawActor(c, 'char', name, x, y, 308 * s, t, o.elapsed, o.offsetX, o.offsetY);
  if (!r) return { x: x + 40 * s, y: y - 120 * s, reel: { x: x + 56 * s, y: y - 112 * s }, missing: true };
  LAST_CHAR_DRAW = { pose: r.name, file: r.file, frame: r.index };
  return r;
}
function drawCat(c, x, y, s, t, happy) {
  pxEllipse(c, x, y + 4 * s, 44 * s, 8 * s, 'rgba(25,38,45,.20)');
  var r = drawActor(c, 'cat', happy ? 'happy' : 'idle', x, y, 152 * s * 0.92, t, null);
  if (r) LAST_CAT_DRAW = { pose: r.name, file: r.file, frame: r.index };
}
function drawCatState(c, x, y, s, t, state, happy, elapsed) {
  var name = state && ACTORS.cat[state] ? state : happy ? 'happy' : 'idle';
  pxEllipse(c, x, y + 4 * s, 44 * s, 8 * s, 'rgba(25,38,45,.20)');
  var r = drawActor(c, 'cat', name, x, y, 152 * s * 0.92, t,
            name === 'startled' ? (elapsed === undefined ? 0.2 : elapsed) : null);
  if (r) LAST_CAT_DRAW = { pose: r.name, file: r.file, frame: r.index };
}
function drawFightCharacter(c, x, y, s, t, anim) {
  anim = anim || {};
  FIGHT_DRAW_DEPTH++;
  try {
    FIGHT_STATS.frames++;
    var requested = ACTORS.char[anim.pose] && anim.pose !== 'idle' ? anim.pose : 'balance';
    pxEllipse(c, x + (anim.offsetX || 0) * 0.7 + 6 * s, y + 4 * s, 64 * s, 9 * s, 'rgba(25,38,45,.26)');
    var r = drawActor(c, 'char', requested, x, y, 308 * s, t,
                      anim.stateT === undefined ? null : anim.stateT, anim.offsetX, anim.offsetY);
    if (!r) {
      FIGHT_STATS.missingFrames++;
      LAST_FIGHT_DRAW = { requestedPose: requested, drawnPose: null, file: null, standing: false, missing: true };
      return { x: x + 52 * s, y: y - 130 * s, reel: { x: x + 70 * s, y: y - 118 * s }, missing: true };
    }
    if (r.name === 'idle') FIGHT_STATS.seatedFrames++;
    if (r.substituted) FIGHT_STATS.substitutions++;
    LAST_FIGHT_DRAW = { requestedPose: requested, drawnPose: r.name, file: r.file,
                        frame: r.index, standing: r.name !== 'idle', missing: false };
    LAST_CHAR_DRAW = { pose: r.name, file: r.file, frame: r.index };
    return r;
  } finally { FIGHT_DRAW_DEPTH--; }
}

/* ---------------- Cần / dây pixel ---------------- */
function quadPoint(p0, p1, p2, u) {
  var a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, d = u * u;
  return { x: a * p0.x + b * p1.x + d * p2.x, y: a * p0.y + b * p1.y + d * p2.y };
}
function drawRod(c, grip, ctrl, tip, color) {
  var i, u, p;
  for (i = 0; i <= 44; i++) {                     /* viền tối */
    u = i / 44; p = quadPoint(grip, ctrl, tip, u);
    var w0 = Math.max(4, snap(9 * (1 - u * 0.72)));
    c.fillStyle = '#26313d'; c.fillRect(snap(p.x) - w0 / 2, snap(p.y) - w0 / 2 + 2, w0, w0);
  }
  for (i = 0; i <= 44; i++) {                     /* thân cần + vệt sáng trên-trái */
    u = i / 44; p = quadPoint(grip, ctrl, tip, u);
    var w = Math.max(2, snap(7 * (1 - u * 0.72)));
    c.fillStyle = color || '#96613a'; c.fillRect(snap(p.x) - w / 2, snap(p.y) - w / 2, w, w);
    if (w >= 4) { c.fillStyle = 'rgba(255,240,210,.85)'; c.fillRect(snap(p.x) - w / 2, snap(p.y) - w / 2, 2, 2); }
  }
  [0.30, 0.52, 0.72, 0.88].forEach(function (uu, j) {   /* khoen dây pixel */
    var q = quadPoint(grip, ctrl, tip, uu), r = 7 - j;
    line(c, q.x, q.y, q.x + 2, q.y + r, '#26313d', 2);
    pxEllipse(c, q.x + 2, q.y + r + 4, r * 0.72, r * 0.72, '#3a4652', true);
    px(c, q.x - 2, q.y + r, 2, '#dcecff');
  });
  px(c, tip.x - 3, tip.y - 3, 6, '#e8b73e');
}
function drawLineSeg(c, p0, p1, sag, col, w, vib, t) {
  var mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 + sag }, i, pass;
  for (pass = 0; pass < 2; pass++) {
    c.fillStyle = pass ? col : 'rgba(24,48,64,.42)';
    var s = pass ? Math.max(2, snap(w)) : Math.max(3, snap(w) + 2);
    var n = Math.max(12, Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y) / 3));
    for (i = 0; i <= n; i++) {
      var u = i / n, q = quadPoint(p0, mid, p1, u);
      var off = Math.sin(u * Math.PI) * Math.sin(t * 71 + u * 19) * vib;
      c.fillRect(snap(q.x + off * 0.5) - s / 2, snap(q.y + off + (pass ? 0 : 2)) - s / 2, s, s);
    }
  }
  return mid;
}
function fightRodGeometry(grip, v, k, anim) {
  var a = anim || v.anim, b = clamp(v.bend || 0, 0, 1.08), t = v.t, tip, ctrl;
  function P(dx, dy) { return { x: grip.x + dx * k, y: grip.y + dy * k }; }
  if (a.state === 'snapped' || a.pose === 'snapped') { tip = P(66, -196); ctrl = P(36, -136); }
  else if (a.state === 'escaped' || a.pose === 'escaped') { tip = P(186, -88); ctrl = P(104, -88); }
  else if (a.pose === 'hook') { tip = P(112, -150); ctrl = P(56, -94); }
  else if (a.pose === 'win') { tip = P(238, -84); ctrl = P(122, -150); }
  else if (a.pose === 'danger') { tip = P(148 - b * 28, -8); ctrl = P(54, -126); }
  else if (a.pose === 'yanked') { tip = P(150, -(62 - b * 30)); ctrl = P(80, -70); }
  else if (a.pose === 'pullHard') { tip = P(166 - b * 64, -(132 - b * 86)); ctrl = P(88, -(120 - b * 12)); }
  else if (a.pose === 'balance') { tip = P(198, -(126 - (a.slack || 0) * 24)); ctrl = P(106, -108); }
  else { tip = P(192 - b * 54, -(152 - b * 70)); ctrl = P(102, -(128 - b * 14)); }
  if (v.fightFish && a.state !== 'snapped' && a.pose !== 'win')
    tip.x += clamp((v.fightFish.x - 560) * 0.10, -16, 16);
  return { tip: { x: snap(tip.x), y: snap(tip.y) }, ctrl: ctrl };
}
function drawFightFish(c, v) {
  var f = v.fightFish, t = v.t, waterY = f.waterY, i;
  var energy = f.struggling ? 1 : f.nearU > 0.76 && !f.outro ? 0.75 : f.outro === 'snapped' ? 0.8 : 0.32;
  if (f.y > waterY - 6) {
    for (i = 0; i < 3; i++) {
      var ph = (t * (0.9 + energy * 1.7) + i / 3) % 1;
      ripple(c, f.x, waterY + 10, 18 + ph * (52 + energy * 58), (1 - ph) * (0.35 + energy * 0.55));
    }
    for (i = 0; i < 12; i++) {
      var bp = (t * (0.55 + energy * 0.7) + hash(i * 7)) % 1;
      bubble(c, f.x + (hash(i * 13) - 0.5) * f.size * 0.9 + Math.sin(t * 6 + i) * 5,
             f.y + 16 - bp * Math.max(18, f.y - waterY + 8), 3 + hash(i) * 5);
    }
  }
  var geo = drawFish(c, f.sp, f.variant, f.x, f.y, f.size, f.dir, t,
    { rot: f.rot, alpha: f.alpha, phase: 2.2, frameMs: f.struggling ? 95 : 120,
      glow: f.outro === 'caught' });
  if (energy > 0.5 || f.outro === 'caught') {       /* giọt splash ô vuông */
    var baseY = f.outro === 'caught' ? Math.min(waterY + 6, f.y + 60) : waterY + 6;
    for (i = 0; i < 20; i++) {
      var dp = (t * 1.9 + hash(i * 11)) % 1;
      var dx = (hash(i * 17) - 0.5) * (f.size * 1.15 + 30) * (0.4 + dp * 0.8);
      var dy = Math.sin(dp * Math.PI) * (24 + hash(i * 3) * 52) * (0.6 + energy * 0.6) * f.amp;
      c.save(); c.globalAlpha = (1 - dp * 0.65) * f.alpha;
      px(c, f.x + dx, baseY - dy, i % 3 ? 5 : 7, i % 3 ? '#ffffff' : '#b9ece4');
      if (i % 4 === 0) px(c, f.x + dx, baseY - dy + 9, 4, '#69c8c9');
      c.restore();
    }
  }
  return geo;
}
function drawFightLine(c, tip, v, anim, geo) {
  var f = v.fightFish, b = v.bobber, t = v.t, a = anim || v.anim || {};
  var danger = a.state === 'danger' || f.tension >= 88;
  var col = danger && !f.outro ? '#ff4b3e' : f.tension >= 72 && !f.outro ? '#ffd9c9' : '#ffffff';
  var vib = danger && !f.outro ? 1.2 : f.struggling ? 0.8 : 0.3;   /* v7: dây căng đỏ, không rung bần bật */
  var mouth = geo ? { x: geo.mouthX, y: geo.mouthY } : { x: f.mouthX, y: f.mouthY };  /* miệng manifest */
  if (f.outro === 'snapped') {
    var u = f.outroU, end = { x: tip.x + 96 - u * 34 + Math.sin(t * 17) * 8, y: tip.y + 38 + u * 74 };
    drawLineSeg(c, tip, end, 26 + u * 40, '#ffffff', 2, 2.5 * (1 - u), t);
    if (u < 0.45) for (var i = 0; i < 8; i++) {      /* tia đứt pixel */
      var an = i * 0.79 + 0.4, r1 = 16 + (0.45 - u) * 40;
      line(c, end.x + Math.cos(an) * 7, end.y + Math.sin(an) * 7,
           end.x + Math.cos(an) * r1, end.y + Math.sin(an) * r1, i % 2 ? '#ffe08a' : '#ff5a45', 4);
    }
    return;
  }
  if (f.outro === 'caught') {
    drawLineSeg(c, tip, mouth, 6, col, 2, 0.7, t);
    if (b) drawLineSeg(c, mouth, { x: b.x, y: b.y - 14 }, 12, col, 2, 0.5, t);
    return;
  }
  if (!b) { drawLineSeg(c, tip, mouth, 10, col, 2, vib, t); return; }
  var bobTop = { x: b.x + 4, y: b.y - 20 };
  var sag = f.outro === 'escaped' ? 86 : 5 + (a.slack || 0) * 78 + Math.max(0, 42 - f.tension) * 0.35;
  drawLineSeg(c, tip, bobTop, sag, col, danger ? 3 : 2, vib, t);
  if (f.outro !== 'escaped')
    drawLineSeg(c, { x: b.x + 2, y: b.y + 4 }, mouth, 4 + (a.slack || 0) * 30, col, 2, vib * 0.7, t);
  if (danger && !f.outro) {
    pxEllipse(c, tip.x, tip.y, 14 + Math.sin(t * 14) * 4, 14 + Math.sin(t * 14) * 4, 'rgba(255,70,55,.92)', true);
    icon(c, 'warning', tip.x + 6, tip.y - 44, 52, { shadow: true });
  }
}
function drawBobberSprite(c, v, waterY) {
  var b2 = v.bobber, t = v.t;
  if (b2.ripple) for (var r3 = 0; r3 < 3; r3++) {
    var ph = (t * (b2.bite ? 2.6 : 0.8) + r3 / 3) % 1;
    ripple(c, b2.x, waterY + 9, 12 + ph * (b2.bite ? 68 : 42), (1 - ph) * 0.85);
    ripple(c, b2.x, waterY + 12, 8 + ph * (b2.bite ? 50 : 30), (1 - ph) * 0.4, '#9fe2f2');
  }
  var tilt = v.fightFish ? Math.sin(t * 9) * 0.12 + (v.fightFish.struggling ? 0.2 : 0.05)
                         : Math.sin(t * 3) * 0.08;
  drawImg(c, 'items/bobber', b2.x, b2.y - 4, 46, 54, { rot: tilt });
}

/* ---------------- Cảnh câu ---------------- */
function sceneTint(c, v, waterY) {
  /* overlay màu PHẲNG alpha theo dải — pixel nền vẫn cứng, không mờ */
  var X = v.x, Y = v.y, W = v.w, H = v.h, env = v.env, moon = v.loc.kind === 'moon';
  if (env.dusk && !moon) {
    c.fillStyle = 'rgba(85,65,155,.26)'; c.fillRect(X, Y, W, (waterY - Y) * 0.55);
    c.fillStyle = 'rgba(255,135,70,.24)'; c.fillRect(X, Y + (waterY - Y) * 0.55, W, (waterY - Y) * 0.45);
    c.fillStyle = 'rgba(35,45,105,.22)'; c.fillRect(X, waterY, W, Y + H - waterY);
    var sx = X + W * 0.80;                            /* mặt trời pixel + vệt phản chiếu ô vuông */
    pxEllipse(c, sx, waterY - 58, 34, 34, 'rgba(255,170,90,.55)');
    pxEllipse(c, sx, waterY - 58, 24, 24, '#ffc46b');
    pxEllipse(c, sx, waterY - 58, 16, 16, '#ffe08a');
  } else if (env.night && !moon) {
    c.fillStyle = 'rgba(16,25,72,.50)'; c.fillRect(X, Y, W, waterY - Y);
    c.fillStyle = 'rgba(5,18,55,.44)'; c.fillRect(X, waterY, W, Y + H - waterY);
    var mx = X + W * 0.84, my = Y + H * 0.15, mr = env.event === 'trangtron' ? 40 : 28;
    pxEllipse(c, mx, my, mr + 10, mr + 10, 'rgba(200,205,255,.28)');
    pxEllipse(c, mx, my, mr, mr, '#f4f1e2');
    [[-0.3,-0.2,0.16],[0.25,0.1,0.12],[0.05,0.42,0.09]].forEach(function (p) {
      pxEllipse(c, mx + p[0] * mr, my + p[1] * mr, p[2] * mr, p[2] * mr, '#d8d2ba');
    });
  }
  if (env.weather === 'mua') { c.fillStyle = env.night ? 'rgba(35,55,85,.20)' : 'rgba(80,105,130,.24)'; c.fillRect(X, Y, W, H); }
  else if (env.weather === 'may') { c.fillStyle = 'rgba(150,175,195,.12)'; c.fillRect(X, Y, W, H); }
}
function drawDockAndActors(c, v, waterY) {
  var X = v.x, t = v.t, corner = v.corner || [], env = v.env;
  var k = clamp(v.h / 824, 0.62, 1);
  var floor = snap(waterY - 16 * k), i;
  function has(id) { return corner.indexOf(id) >= 0; }
  var standAnim = v.anim || (v.phase === 'bite' || v.phase === 'fight' || v.phase === 'outro'
    ? { pose: v.phase === 'fight' ? 'pullLight' : v.phase === 'outro' ? 'balance' : 'hook',
        state: v.phase, stateT: v.phaseT === undefined ? 0.2 : v.phaseT, cranking: false, slack: 0,
        offsetX: 0, offsetY: 0 }   /* v7: cá cắn đứng yên giật cần, không rung */
    : null);
  var seated = !standAnim && (v.pose === 'idle' || !v.pose);
  c.save();
  if (v.anim && v.anim.shake) c.translate(snap(v.anim.shake.x), snap(v.anim.shake.y));
  if (has('cay')) {
    drawAnchored(c, 'corner-cay', X + 62, floor + 4, 322 * k, 0.62, 1.0);
    for (i = 0; i < 14; i++) {                        /* cánh hoa ô vuông */
      var pp = (t * 0.10 + hash(i * 7)) % 1;
      px(c, X + 30 + pp * 300 + Math.sin(t * 2 + i) * 18, floor - 280 * k + pp * 285 * k,
         i % 2 ? 6 : 8, i % 3 ? '#ffb7cd' : '#e88ca0');
    }
  }
  if (has('leu')) drawAnchored(c, 'corner-leu', X + 82, floor + 2, 132 * k, 0.5, 1.0);
  if (has('o')) drawAnchored(c, 'corner-o', X + 236, floor, 318 * k, 0.78, 1.0);
  var dock = v6img('dock');
  if (dock) {
    c.fillStyle = 'rgba(35,64,76,.30)';              /* phản chiếu cọc: vạch pixel */
    [36, 138, 252, 372].forEach(function (pxx, j) {
      for (var q = 0; q < 6; q++)
        c.fillRect(snap(X + pxx + Math.sin(t * 2.4 + q + j) * 5), snap(waterY + 26 + q * 16), 14 - q * 2, 5);
    });
    /* env dock 215x35 native -> 430x70, mặt ván floor_y 8 native = 16 logic */
    c.save(); c.imageSmoothingEnabled = false;
    c.drawImage(dock, snap(X - 12), snap(floor - 16 * k), snap(430 * (0.72 + 0.28 * k)), snap(70 * k));
    c.restore();
  }
  if (has('tham')) drawAnchored(c, 'corner-tham', X + 104, floor + 10, 68 * k, 0.5, 1.0);
  /* ghế trang trí chỉ hiện khi nhân vật ĐỨNG — ngồi câu đã có ghế riêng, không 2 ghế */
  if (has('ghe') && !seated) drawAnchored(c, 'corner-ghe', X + 44, floor + 4, 108 * k, 0.5, 1.0);
  drawAnchored(c, 'prop-basket', X + 198, floor + 6, 52 * k, 0.5, 1.0);
  if (has('den')) {
    var lr = drawAnchored(c, 'corner-den', X + 400, floor + 2, 196 * k, 0.12, 1.0);
    if (lr) {
      var lx = lr.x + lr.w * 0.66, ly = lr.y + lr.h * 0.34;
      var warm = env.night || v.loc.kind === 'moon' ? 0.30 : env.dusk ? 0.20 : 0.10;
      pxEllipse(c, lx, ly, 62 * k, 62 * k, 'rgba(255,200,110,' + warm + ')');
      pxEllipse(c, lx, ly, 34 * k, 34 * k, 'rgba(255,220,150,' + (warm + 0.12) + ')');
      if (env.night || v.loc.kind === 'moon') {
        c.fillStyle = 'rgba(255,190,100,.38)';
        for (i = 0; i < 8; i++) {
          var rw = snap(14 + i * 7 + Math.sin(t * 3 + i * 2) * 8);
          c.fillRect(snap(lx - rw / 2 + Math.sin(t * 2.2 + i) * 7), snap(waterY + 14 + i * 15), rw, 5);
        }
      }
    }
  }
  drawCatState(c, X + 146, floor + 2, k, t, v.catState, v.catHappy,
               standAnim ? standAnim.stateT : v.phaseT);
  var pose = v.pose || 'idle', grip;
  if (standAnim) grip = drawFightCharacter(c, X + 258, floor + 2, k, t, standAnim);
  else if (pose === 'cast') {
    /* power: giữ frame vung sau; casting: chạy 4 frame theo castU thật */
    var el = v.phase === 'casting' ? clamp(v.castU || 0, 0, 1) * 0.62 + 0.06 : 0.16;
    grip = drawCharacter(c, X + 258, floor + 2, k, t, 'cast', { elapsed: el });
  } else if (pose === 'happy') grip = drawCharacter(c, X + 258, floor + 2, k, t, 'happy');   /* v7: 1 frame yên, không lặp */
  else grip = drawCharacter(c, X + 264, floor + 2, k, t, 'idle');
  drawAnchored(c, 'prop-bucket', X + 382, floor + 8, 64 * k, 0.5, 1.0);
  var bend = v.bend || 0, tip, ctrl;
  if (standAnim) { var fg = fightRodGeometry(grip, v, k, standAnim); tip = fg.tip; ctrl = fg.ctrl; }
  else if (pose === 'cast' && v.phase === 'casting') {
    var u = Math.min(1, (v.castU || 0) * 3.2), e = u * u * (3 - 2 * u);
    tip = { x: grip.x - 120 * k + e * 366 * k, y: grip.y - 142 * k - Math.sin(e * Math.PI) * 44 * k + e * 36 * k };
    ctrl = { x: (grip.x + tip.x) / 2 + 16 * k, y: Math.min(grip.y, tip.y) - 54 * k };
  } else if (pose === 'cast') {
    tip = { x: grip.x - 116 * k, y: grip.y - 122 * k + bend * 18 * k };
    ctrl = { x: grip.x - 76 * k, y: grip.y - 96 * k };
  } else if (pose === 'happy') {
    tip = { x: grip.x + 196 * k, y: grip.y - 66 * k }; ctrl = { x: grip.x + 108 * k, y: grip.y - 72 * k };
  } else {
    tip = { x: grip.x + (192 - bend * 24) * k, y: grip.y - (132 - bend * 32) * k };
    ctrl = { x: grip.x + 100 * k, y: grip.y - 100 * k };
  }
  drawRod(c, grip, ctrl, tip, v.rodColor);
  /* v7: bỏ sparkle quay máy xoay nhanh — giữ cần yên, cá/dây/thanh tự kể chuyện */
  v._rodTip = tip; v._grip = grip;
  v._catPos = { x: X + 146, y: floor - 58 * k };
  v._dockY = floor;
  if (v.fightFish) {
    var geo = drawFightFish(c, v);
    drawFightLine(c, tip, v, standAnim, geo);
    if (v.bobber) drawBobberSprite(c, v, waterY);
  } else if (v.bobber) {
    drawLineSeg(c, tip, { x: v.bobber.x + 4, y: v.bobber.y - 20 },
                standAnim ? 8 : 52, '#ffffff', 2, 0.3, t);
    drawBobberSprite(c, v, waterY);
  }
  c.restore();
}
function drawScene(c, v) {
  var X = v.x, Y = v.y, W = v.w, H = v.h, loc = v.loc, env = v.env, t = v.t, i;
  var waterY = Y + H * 214 / 412;                     /* mặt nước y native 214/412 */
  c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip();
  var img = asset(loc.id);
  if (img) {
    if (W === 720 && H === 824) {                     /* nền x2 đúng lưới, không cover/crop */
      c.save(); c.imageSmoothingEnabled = false;
      c.drawImage(img, snap(X), snap(Y), 720, 824); c.restore();
    } else drawCover(c, img, X, Y, W, H, 0.52);
  } else { c.fillStyle = '#176276'; c.fillRect(X, Y, W, H); }   /* đang tải: màu phẳng, không tranh prototype */
  sceneTint(c, v, waterY);
  if ((env.night || loc.kind === 'moon') && env.weather !== 'mua') {
    for (i = 0; i < 46; i++) {                        /* sao ô vuông */
      c.save(); c.globalAlpha = 0.3 + Math.abs(Math.sin(t * 2 + i * 1.7)) * 0.7;
      if (i % 7 === 0) sparkle(c, X + hash(i * 3.1) * W, Y + hash(i * 7.7) * H * 0.34, 7, '#ffffff');
      else px(c, X + hash(i * 3.1) * W, Y + hash(i * 7.7) * H * 0.34, i % 3 ? 3 : 5, '#ffffff');
      c.restore();
    }
  }
  if (v.ambient) v.ambient.forEach(function (a) {
    drawFish(c, a.sp, '', a.x, a.y, a.size, a.dir, t,
      { phase: a.phase, frameMs: 170, alpha: env.night && loc.kind !== 'moon' ? 0.88 : 1 });
  });
  for (i = 0; i < 18; i++) {                          /* bọt pixel */
    var speed = 20 + hash(i * 3) * 34;
    bubble(c, X + hash(i * 17) * W + Math.sin(t * 2 + i) * 7,
           Y + H - ((t * speed + hash(i * 9) * H) % (H * 0.44)), 3 + hash(i) * 5);
  }
  /* sóng code tiết chế: vạch pixel ngắn DƯỚI mặt nước nền, không đè dải y214 */
  for (i = 0; i < 22; i++) {
    var wx = X + ((hash(i * 23) * W + t * (10 + hash(i) * 16)) % W);
    var wy = waterY + 18 + hash(i * 7) * 110, wl = snap(16 + hash(i * 3) * 42);
    c.save(); c.globalAlpha = 0.16 + Math.abs(Math.sin(t * 1.9 + i * 2.1)) * 0.5;
    c.fillStyle = '#ffffff'; c.fillRect(snap(wx), snap(wy), wl, 4);
    c.fillRect(snap(wx + wl * 0.3), snap(wy) + 6, snap(wl * 0.4), 3);
    c.restore();
  }
  var reflX = X + W * (loc.kind === 'moon' ? 0.84 : env.night ? 0.84 : 0.80);
  if (env.night || env.dusk || loc.kind === 'moon') {
    c.fillStyle = env.dusk && loc.kind !== 'moon' ? 'rgba(255,175,95,.50)' : 'rgba(225,235,255,.30)';
    for (i = 0; i < 11; i++) {
      var rw2 = snap(12 + i * 6 + Math.sin(t * 3 + i * 2) * 10);
      c.fillRect(snap(reflX - rw2 / 2 + Math.sin(t * 2.2 + i) * 9), snap(waterY + 14 + i * 16), rw2, 5);
    }
  }
  if (env.night || loc.kind === 'moon') {
    for (i = 0; i < 20; i++) {                        /* đom đóm ô vuông 2 lớp */
      var fx = X + hash(i * 29) * W + Math.sin(t * 0.8 + i * 3) * 36;
      var fy = waterY - 20 - hash(i * 11) * H * 0.26 + Math.cos(t * 1.1 + i) * 17;
      c.save(); c.globalAlpha = 0.25 + Math.abs(Math.sin(t * 2.4 + i * 2.7)) * 0.75;
      px(c, fx - 5, fy - 5, 12, 'rgba(255,240,150,.30)'); px(c, fx - 2, fy - 2, 6, '#fff0a0');
      c.restore();
    }
  }
  if (!v.hideActors) drawDockAndActors(c, v, waterY);
  if (env.weather === 'mua') {
    for (i = 0; i < 100; i++) {                       /* mưa: vạch pixel xiên cứng */
      var rxx = X + ((hash(i * 31) * (W + 170) + t * 145) % (W + 170)) - 85;
      var ryy = Y + ((hash(i * 13) * H * 0.62 + t * 680) % (H * 0.62));
      line(c, rxx, ryy, rxx - 8, ryy + 24, i % 4 ? 'rgba(215,240,255,.70)' : '#ffffff', 3);
    }
    for (i = 0; i < 16; i++) {
      var phase = (t * 1.5 + hash(i * 7)) % 1;
      ripple(c, X + hash(i * 37) * W, waterY + 12 + hash(i * 5) * 90, 8 + phase * 30, (1 - phase) * 0.55);
    }
    if (env.event === 'muaca') for (i = 0; i < 6; i++) {
      var jp = (t * 0.55 + i * 0.18) % 1;
      if (jp < 0.55 && v.ambient && v.ambient[i]) {
        var jx = X + W * (0.43 + hash(i * 41 + Math.floor(t * 0.55 + i * 0.18)) * 0.53);
        drawFish(c, v.ambient[i].sp, '', jx, waterY - Math.sin(jp / 0.55 * Math.PI) * 92, 72,
                 i % 2 ? 1 : -1, t, { rot: (jp / 0.55 - 0.5) * 1.4 * (i % 2 ? 1 : -1), phase: i, frameMs: 100 });
      }
    }
  }
  c.restore();
  return { waterY: waterY };
}

/* ---------------- Bể cá ---------------- */
function drawTank(c, v) {
  var X = v.x, Y = v.y, W = v.w, H = v.h, t = v.t, i;
  texture(c, 'wood-light', X - 10, Y + H - 4, W + 20, 34, 8, 'rgba(90,55,25,.28)');
  c.strokeStyle = 'rgba(70,45,28,.65)'; c.lineWidth = 3; rr(c, X - 10, Y + H - 4, W + 20, 34, 8); c.stroke();
  [0.25, 0.5, 0.75].forEach(function (u) {
    c.fillStyle = 'rgba(70,45,28,.60)'; c.fillRect(snap(X + W * u), Y + H + 2, 4, 24);
    circ(c, X + W * u - 14, Y + H + 14, 5, '#6e4328');
  });
  c.save(); rr(c, X, Y, W, H, 14); c.clip();
  var tankImg = asset('tank');
  if (tankImg) {
    c.save(); c.imageSmoothingEnabled = false;
    c.drawImage(tankImg, snap(X), snap(Y), snap(W), snap(H)); c.restore();   /* 338x226 -> 676x452 đúng x2 */
    var tint = { xanh:null, sen:'rgba(20,150,125,.14)', hoang:'rgba(245,130,70,.24)',
                 dem:'rgba(12,25,80,.42)', hong:'rgba(240,110,190,.22)' }[v.bg.id];
    if (tint) { c.fillStyle = tint; c.fillRect(X, Y, W, H); }
    if (v.bg.id === 'dem') for (i = 0; i < 30; i++) {
      c.save(); c.globalAlpha = 0.35 + Math.abs(Math.sin(t * 2 + i)) * 0.65;
      px(c, X + hash(i * 13) * W, Y + hash(i * 7) * H * 0.55, i % 3 ? 3 : 5, '#dcecff'); c.restore();
    }
  } else { c.fillStyle = v.bg.bot; c.fillRect(X, Y, W, H); }
  var floor = Y + H - 14, decor = v.decor || [];
  function has(id) { return decor.indexOf(id) >= 0; }
  if (has('rong')) {
    drawAnchored(c, 'tank-rong', X + W * 0.075, floor, 206, 0.5, 1.0);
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
    for (i = 0; i < 24; i++) {
      var prog = (t * (0.25 + hash(i) * 0.2) + hash(i * 7)) % 1;
      c.save(); c.globalAlpha = 1 - prog * 0.5;
      bubble(c, ax + (hash(i * 3) - 0.5) * 42 + Math.sin(t * 4 + i) * 6,
             floor - 40 - prog * (H - 110), 3 + hash(i) * 6);
      c.restore();
    }
  }
  if (has('ruong')) drawAnchored(c, 'tank-ruong', X + W * 0.82, floor + 2, 108, 0.5, 1.0);
  if (has('den')) {
    pxEllipse(c, X + W * 0.93, floor - 92, 66, 66, 'rgba(255,220,140,.26)');
    pxEllipse(c, X + W * 0.93, floor - 92, 38, 38, 'rgba(255,230,170,.30)');
    drawAnchored(c, 'tank-den', X + W * 0.93, floor, 138, 0.5, 1.0);
  }
  if (has('sen')) {
    drawAnchored(c, 'tank-sen', X + W * 0.76, Y + 40 + Math.sin(t * 1.8) * 4, 96, 0.5, 0.35);
    drawAnchored(c, 'tank-sen', X + W * 0.20, Y + 36 + Math.sin(t * 1.8 + 2) * 4, 72, 0.5, 0.35, { flip: true });
  }
  c.fillStyle = 'rgba(255,255,255,.55)';              /* mặt nước bể: vạch pixel */
  for (i = 0; i < W / 16; i++)
    c.fillRect(snap(X + i * 16), snap(Y + 10 + Math.sin(i * 0.8 + t * 3) * 4), 12, 4);
  var positions = [];
  (v.fish || []).forEach(function (f, idx) {
    var size = Math.max(70, Math.min(182, 54 + f.sizeCm * 1.2 + (f.growth || 0) * 36));
    var speed = 0.028 + hash(idx * 7 + 1) * 0.03;
    var prog2 = (t * speed + hash(idx * 13 + 2)) % 1;
    var dir = prog2 < 0.5 ? 1 : -1;
    var u = prog2 < 0.5 ? prog2 * 2 : (1 - prog2) * 2;
    u = u * u * (3 - 2 * u);
    var margin = size * 0.58 + 14;
    var fx = X + margin + u * Math.max(40, W - margin * 2);
    var fy = Y + H * (0.18 + hash(idx * 17 + 3) * 0.56) + Math.sin(t * (0.9 + hash(idx) * 0.8) + idx * 2.4) * 24;
    fy = clamp(fy, Y + 92, Y + H - 92);
    drawFish(c, f.sp, f.variant, fx, fy, size, dir, t, { phase: idx * 1.9, frameMs: 185 });
    if (f.name) {
      c.font = '700 19px system-ui, sans-serif'; c.textAlign = 'center';
      var tw = c.measureText(f.name).width + 20;
      texture(c, 'wood-dark-teal', fx - tw / 2, fy - size * 0.30 - 34, tw, 29, 8, 'rgba(6,30,42,.25)');
      c.strokeStyle = 'rgba(240,215,170,.75)'; c.lineWidth = 2;
      rr(c, fx - tw / 2, fy - size * 0.30 - 34, tw, 29, 8); c.stroke();
      c.fillStyle = '#fff6e2'; c.fillText(f.name, fx, fy - size * 0.30 - 14);
    }
    positions.push({ x: fx, y: fy, size: size });
  });
  if (v.foodFx > 0) for (i = 0; i < 34; i++) {
    var fp = ((1 - v.foodFx) * 1.4 + hash(i * 7) * 0.5) % 1.2;
    if (fp <= 1) px(c, X + W * (0.2 + hash(i * 11) * 0.6) + Math.sin(t * 3 + i) * 8,
                    Y + 20 + fp * (H - 90), 6, i % 3 ? '#c98a4a' : '#e8b06a');
  }
  if (v.clean !== undefined && v.clean < 62) {
    c.fillStyle = 'rgba(90,110,70,' + ((62 - v.clean) / 62 * 0.42) + ')';
    c.fillRect(X, Y, W, H);
  }
  c.fillStyle = 'rgba(255,255,255,.13)';              /* vệt kính phẳng bậc thang */
  for (i = 0; i < 12; i++) c.fillRect(snap(X + 52 + i * 9), snap(Y + H - (i + 1) * H / 12), 58, Math.ceil(H / 12));
  c.restore();
  c.strokeStyle = '#173a46'; c.lineWidth = 10; rr(c, X - 2, Y - 2, W + 4, H + 4, 14); c.stroke();
  c.strokeStyle = 'rgba(210,240,250,.95)'; c.lineWidth = 4; rr(c, X + 4, Y + 4, W - 8, H - 8, 12); c.stroke();
  texture(c, 'wood-dark-teal', X + 42, Y - 19, W - 84, 22, 8, 'rgba(4,22,32,.35)');
  c.strokeStyle = 'rgba(240,215,170,.65)'; c.lineWidth = 2; rr(c, X + 42, Y - 19, W - 84, 22, 8); c.stroke();
  c.fillStyle = '#ffedb4'; c.fillRect(snap(X + 74), snap(Y - 4), snap(W - 148), 6);
  return positions;
}
function requested() { return Object.keys(IMGS); }
window.CCArt = { rr: rr, circ: circ, ell: ell, line: line, grad: grad, bands: bands, shade: shade,
  hash: hash, snap: snap, px: px, sparkle: sparkle, bubble: bubble, ripple: ripple, pxEllipse: pxEllipse,
  drawFish: drawFish, drawCat: drawCat, drawCharacter: drawCharacter, drawScene: drawScene,
  drawTank: drawTank, asset: asset, drawCover: drawCover,
  v6img: v6img, v3img: v6img, drawImg: drawImg, icon: icon, item: item, texture: texture,
  drawAnchored: drawAnchored, fishMeta: FISH_META, actors: ACTORS,
  v6Ready: function () { return requested().filter(function (k) { return IMGS[k].ready; }); },
  v6Failed: function () { return requested().filter(function (k) { return IMGS[k].failed; }); },
  v6Requested: requested,
  v3Ready: function () { return requested().filter(function (k) { return IMGS[k].ready; }); },
  v3Failed: function () { return requested().filter(function (k) { return IMGS[k].failed; }); },
  v3Requested: requested,
  v4Ready: function () { return actorFiles().filter(function (k) { return IMGS[k] && IMGS[k].ready; }); },
  v4Failed: function () { return actorFiles().filter(function (k) { return IMGS[k] && IMGS[k].failed; }); },
  v4Requested: actorFiles, v4MetadataPlaceholder: false,
  preloadFight: preloadFight, fightAssetsState: fightAssetsState,
  lastFightDraw: function () { return LAST_FIGHT_DRAW ? Object.assign({}, LAST_FIGHT_DRAW) : null; },
  lastCharDraw: function () { return LAST_CHAR_DRAW ? Object.assign({}, LAST_CHAR_DRAW) : null; },
  lastCatDraw: function () { return LAST_CAT_DRAW ? Object.assign({}, LAST_CAT_DRAW) : null; },
  actorFrame: actorFrame, actorTiming: ACTOR_FRAME,
  fightDrawStats: function () { return Object.assign({}, FIGHT_STATS); },
  assetsReady: function () { return requested().filter(function (k) { return IMGS[k].ready; }); } };
})();
