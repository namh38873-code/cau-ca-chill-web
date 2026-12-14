'use strict';
/* Âm thanh tự tổng hợp bằng WebAudio, không file ngoài, lỗi audio không bao
   giờ làm sập game. Đợt 2 v8: nhạc nền đổi theo nơi / ngày-đêm / mưa,
   lớp môi trường (nước, mưa, gió, chuông gió, cá quẫy, chim, dế) và tiếng
   riêng cho logic mới (đơn hàng, vỏ sò, set, tuần lễ, quà Mochi, manh mối,
   triển lãm, lưới, bản đồ...).

   API cho app (window.CCAudio):
     unlock()                  gọi trong cú chạm đầu tiên như cũ
     setSettings(S.settings)   {music, sfx, musicVol, sfxVol} — tắt/bật và
                               âm lượng riêng ăn thật, mờ êm 0,25s
     play(id[, opts])          hiệu ứng; opts tuỳ chọn: {n} số cá cho
                               'netCollect', {tier:1..3} cho 'exhibition'
     setScene(...)             báo bối cảnh cho nhạc + môi trường, gọi bao
                               nhiêu lần cũng được, thiếu trường nào giữ
                               nguyên trường đó. Các dạng đều nhận:
                                 setScene({loc: S.loc, screen: screen,
                                           env: L.envAt(Date.now())})
                                 setScene(S.loc, L.envAt(Date.now()))
                                 setScene('hosen', env) / setScene({screen:'tank'})
                                 setScene(env)            // chỉ đổi trời
                               loc: 0..6 hoặc 'ao|suoi|hosen|song|bien|trang|hang'
                               env: đúng object L.envAt trả về
                                    {hour, night, dusk, weather, event}
                               screen: 'fish' | 'tank' | màn khác bất kỳ
                               Không gọi setScene thì mặc định Ao Làng, ngày,
                               nắng — đúng như bản cũ.
     setEnv(env[, loc])        lối tắt của setScene
     getScene()                bản sao bối cảnh hiện tại
     ids()                     danh sách mọi id play() nhận

   Nhạc đổi tông/hợp âm chỉ ở đầu khuông nhạc (không cụt giữa chừng),
   nước/mưa/gió mờ dần ~2 giây. Tiếng lớn (huyền thoại, trọn bộ, triển
   lãm...) tự hạ nhạc nền xuống một nhịp rồi trả lại. */
(function () {
var ctx = null, master = null, musicGain = null, musicFilter = null, ambGain = null, sfxGain = null;
var layers = null, noiseBuf = null, timer = null, step = 0, unlocked = false;
var settings = { music: true, sfx: true, musicVol: 80, sfxVol: 80 };
var LOC_IDS = ['ao', 'suoi', 'hosen', 'song', 'bien', 'trang', 'hang'];
var scene = { loc: 0, screen: 'fish', hour: 10, night: false, dusk: false,
              weather: 'nang', event: null, monster: false };
var activeLoc = 0;                    // tông đang phát; scene.loc là tông đích
var lastPlay = {};

function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function resumeCtx() {                     // resume có thể trả promise bị từ chối
  try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
}
function clamp(v, a, b) { return isFinite(v) ? Math.max(a, Math.min(b, v)) : a; }
/* Âm lượng người chơi chọn 0-100, mặc định 80 = đúng mức đã cân tai từ
   trước (hệ số 1); 100 chỉ nhích thêm 25%, bộ nén ở master giữ tiếng
   không rát. Save cũ không có trường này thì hiểu là 80. */
function volumeFactor(key) {
  var v = settings && settings[key];
  return clamp(typeof v === 'number' && isFinite(v) ? v : 80, 0, 100) / 80;
}
/* Giả ngẫu nhiên ổn định theo bước nhạc: giai điệu không lặp máy móc
   nhưng cũng không nhảy loạn mỗi lần tải trang. */
function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function ensure() {
  try {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      /* Nén nhẹ + cắt chói trên 7kHz — nhiều tiếng chồng nhau
         (kéo cá + nước + thưởng) không bao giờ rát tai điện thoại */
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004;
      var soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 7200;
      master.connect(comp); comp.connect(soft); soft.connect(ctx.destination);
      /* Nhạc qua một lớp lọc riêng: đêm/mưa/bể cá thì tiếng ấm và xa hơn */
      musicFilter = ctx.createBiquadFilter(); musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 6500; musicFilter.connect(master);
      musicGain = ctx.createGain();
      musicGain.gain.value = settings.music ? musicLevel() : 0;
      musicGain.connect(musicFilter);
      ambGain = ctx.createGain();
      ambGain.gain.value = settings.music ? volumeFactor('musicVol') : 0;
      ambGain.connect(master);
      startAmbience();
      /* Mọi hiệu ứng đi qua một gain riêng (tone/noise không chỉ đích
         thì rơi vào đây); nhạc và môi trường luôn chỉ đích rõ ràng
         nên kéo thanh hiệu ứng không bao giờ đụng nhạc nền. */
      sfxGain = ctx.createGain();
      sfxGain.gain.value = settings.sfx ? volumeFactor('sfxVol') : 0;
      sfxGain.connect(master);
      applySceneAudio(0.4);
      /* Úp app xuống nền thì im lặng hẳn, quay lại thì hát tiếp */
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('visibilitychange', function () {
          try {
            if (document.hidden) { if (ctx.state === 'running') ctx.suspend(); }
            else if (unlocked && ctx.state === 'suspended') resumeCtx();
          } catch (e) { /* im lặng */ }
        });
      }
    }
    if (ctx.state === 'suspended' && !(typeof document !== 'undefined' && document.hidden)) resumeCtx();
    return true;
  } catch (e) { return false; }
}
function tone(freq, t0, dur, vol, type, dest, slide, attack) {
  var o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + (attack || 0.015));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || sfxGain || master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
/* Một buffer nhiễu dùng chung, mỗi lần lấy một đoạn khác nhau nên tiếng
   nước/kéo dây không lặp y hệt. */
function whiteBuf() {
  if (!noiseBuf) {
    var n = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function noise(t0, dur, vol, freq, type, dest, sweepTo) {
  var src = ctx.createBufferSource(); src.buffer = whiteBuf(); src.loop = true;
  var f = ctx.createBiquadFilter(); f.type = type || 'lowpass';
  f.frequency.setValueAtTime(freq || 900, t0);
  if (type === 'bandpass') f.Q.value = 0.8;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t0 + dur);
  var g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.linearRampToValueAtTime(vol * 0.35, t0 + dur * 0.6);
  g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(dest || sfxGain || master);
  src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
}
/* ----- nguyên liệu tiếng: chuông, gảy dây, gỗ, nước ----- */
function bell(f, t, dur, vol, dest) {
  tone(f, t, dur, vol, 'sine', dest);
  tone(f * 2, t, dur * 0.55, vol * 0.32, 'sine', dest);
  tone(f * 2.76, t, dur * 0.28, vol * 0.10, 'sine', dest);
}
function pluck(f, t, vol, dest) {
  tone(f, t, 0.6, vol, 'triangle', dest);
  tone(f * 2, t, 0.22, vol * 0.28, 'sine', dest);
}
function wood(f, t, vol, dest) {
  tone(f, t, 0.18, vol, 'sine', dest, f * 0.82);
  tone(f * 3.9, t, 0.06, vol * 0.22, 'sine', dest);
  noise(t, 0.04, vol * 0.3, 1800, null, dest);
}
function arp(notes, t, gap, vol, kind, dest) {
  notes.forEach(function (m, i) {
    if (kind === 'bell') bell(midi(m), t + i * gap, 0.9, vol, dest);
    else pluck(midi(m), t + i * gap, vol, dest);
  });
}
function shimmer(t, top, n, vol, dest) {          // bụi chuông ngũ cung đi lên
  var pent = [0, 2, 4, 7, 9, 12, 16, 19];
  for (var i = 0; i < n; i++)
    bell(midi(top + pent[i % pent.length]), t + i * 0.055, 0.7, vol * (1 - i / (n * 1.6)), dest);
}
function coinBurst(t, n, vol) {
  for (var i = 0; i < n; i++)
    bell(midi(84 + [0, 4, 7, 12, 7, 16][i % 6]), t + i * 0.05 + hash(i * 7 + t) * 0.02, 0.35, vol);
}
function splashAt(t, vol, bright, dest) {
  noise(t, 0.38, vol, bright || 700, null, dest);
  tone(175, t, 0.24, vol * 0.4, 'sine', dest, 92);
  noise(t + 0.07, 0.2, vol * 0.4, 2400, null, dest);   // giọt bắn lên
}
function plopAt(t, vol, dest) {
  var f = 380 + Math.random() * 220;
  tone(f, t, 0.16, vol, 'sine', dest, f * 1.9);
  noise(t, 0.09, vol * 0.5, 900, null, dest);
}
function flopAt(t, vol, dest) {                    // cá quẫy một cái
  noise(t, 0.13, vol, 650 + Math.random() * 400, 'bandpass', dest, 380);
  tone(150 + Math.random() * 60, t, 0.12, vol * 0.45, 'sine', dest, 95);
}
function bubbleAt(t, vol, dest) {
  var f = 500 + Math.random() * 500;
  tone(f, t, 0.12, vol, 'sine', dest, f * 1.7);
}
function chimeAt(t, root, vol, dest, n) {          // chuông gió, luôn đúng tông nơi
  var pent = [12, 16, 19, 24, 28, 31];
  for (var i = 0; i < (n || 3); i++) {
    var m = root + 24 + pent[Math.floor(Math.random() * pent.length)];
    bell(midi(m), t + i * (0.09 + Math.random() * 0.1), 1.1, vol * (1 - i * 0.18), dest);
  }
}
function stampAt(t, vol) {                         // đóng dấu lên giấy
  noise(t, 0.1, 0.05, 3000);
  wood(128, t + 0.05, vol || 0.13);
}

/* ----- lớp môi trường: nước vỗ bờ + mưa + gió, chạy liên tục ----- */
function loopLayer(buf, make) {
  var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  var out = make(src); src.start(); return out;
}
function startAmbience() {
  try {
    var n = ctx.sampleRate * 4, brown = ctx.createBuffer(1, n, ctx.sampleRate);
    var d = brown.getChannelData(0), last = 0;
    for (var i = 0; i < n; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 3; }
    layers = {};
    layers.water = loopLayer(brown, function (src) {
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      var g = ctx.createGain(); g.gain.value = 0;
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;   // sóng phồng/xẹp
      var lfoG = ctx.createGain(); lfoG.gain.value = 0.04;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(ambGain); lfo.start();
      return { f: f, g: g, lfo: lfo, lfoG: lfoG };
    });
    layers.rain = loopLayer(whiteBuf(), function (src) {
      var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 480;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1650;
      var g = ctx.createGain(); g.gain.value = 0;
      src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(ambGain);
      return { g: g };
    });
    layers.wind = loopLayer(whiteBuf(), function (src) {
      var f = ctx.createBiquadFilter(); f.type = 'bandpass';
      f.frequency.value = 480; f.Q.value = 0.45;
      var g = ctx.createGain(); g.gain.value = 0;
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;   // gió lượn
      var lfoG = ctx.createGain(); lfoG.gain.value = 170;
      lfo.connect(lfoG); lfoG.connect(f.frequency);
      src.connect(f); f.connect(g); g.connect(ambGain); lfo.start();
      return { f: f, g: g };
    });
  } catch (e) { layers = null; }
}

/* ----- tính cách từng nơi -----
   root: nốt gốc (MIDI); prog: vòng hợp âm; tempo: ms một phách;
   density: độ dày giai điệu; arp: cơ hội gảy đệm; water/waterF/wave:
   tiếng nước; chime/bird: cơ hội chuông gió / chim mỗi phách. */
var MAJ = [0, 2, 4, 7, 9, 12, 14, 16, 19];
var MIN = [0, 3, 5, 7, 10, 12, 15, 19, 22];
/* Thế hợp âm sát nhau, tính từ nốt gốc của tông (số đầu là nốt trầm) */
var CHORD = {
  I: [0, 7, 12, 16], ii: [-10, -3, 2, 5], iii: [-8, -1, 4, 7],
  IV: [-7, 0, 5, 9], V: [-5, 2, 7, 11], vi: [-3, 4, 9, 12],
  i: [0, 7, 12, 15], VI: [-4, 3, 8, 12], III: [-9, -2, 3, 7], VII: [-2, 5, 10, 14]
};
var PLACES = [
  { root: 48, prog: ['I', 'vi', 'IV', 'V'],   scale: MAJ, tempo: 1150, density: 0.92,
    arp: 0.42, water: 0.13, waterF: 400, wave: 0.035, wind: 0.006, chime: 0.030, bird: 0.045,
    motif: [4, -1, 3, 2, 4, -1, 5, 4] },                                     // Ao Làng: ấm, quen
  { root: 50, prog: ['I', 'IV', 'vi', 'V'],   scale: MAJ, tempo: 1010, density: 1.0,
    arp: 0.78, water: 0.19, waterF: 950, wave: 0.020, wind: 0.008, chime: 0.018, bird: 0.060,
    motif: [5, 4, 3, 4, 6, -1, 5, 4] },                                      // Suối: sáng, chảy
  { root: 46, prog: ['IV', 'I', 'vi', 'iii'], scale: MAJ, tempo: 1240, density: 0.82,
    arp: 0.34, water: 0.11, waterF: 360, wave: 0.028, wind: 0.007, chime: 0.070, bird: 0.035,
    motif: [3, -1, 5, -1, 4, 3, -1, 2] },                                    // Hồ Sen: mềm, thơm
  { root: 43, prog: ['I', 'IV', 'I', 'V'],    scale: MAJ, tempo: 1200, density: 0.80,
    arp: 0.30, water: 0.17, waterF: 520, wave: 0.045, wind: 0.012, chime: 0.035, bird: 0.028,
    motif: [2, -1, 4, 3, -1, 3, 2, -1] },                                    // Sông: trầm, rộng
  { root: 45, prog: ['I', 'V', 'vi', 'IV'],   scale: MAJ, tempo: 1180, density: 0.86,
    arp: 0.38, water: 0.21, waterF: 620, wave: 0.085, wind: 0.026, chime: 0.095, bird: 0.012,
    motif: [4, 5, -1, 4, 3, -1, 5, 6] },                                     // Biển: sóng, gió
  { root: 45, prog: ['i', 'VI', 'III', 'VII'], scale: MIN, tempo: 1320, density: 0.68,
    arp: 0.22, water: 0.10, waterF: 330, wave: 0.024, wind: 0.017, chime: 0.080, bird: 0,
    motif: [5, -1, -1, 4, 6, -1, 5, -1] },                                   // Hồ Trăng: hộp nhạc đêm
  { root: 43, prog: ['i', 'III', 'i', 'VII'], scale: MIN, tempo: 1420, density: 0.56,
    arp: 0.14, water: 0.14, waterF: 280, wave: 0.018, wind: 0, chime: 0, bird: 0,
    motif: [4, -1, -1, 3, -1, 5, -1, -1] }                                    // Hang: trầm, thưa, nước ngầm
];
function cave() { return scene.loc === 6; }
function raining() { return scene.weather === 'mua'; }
function musicLevel() {
  var v = scene.screen === 'tank' ? 0.34 : (scene.screen === 'fish' ? 0.5 : 0.42);
  if (scene.monster) v *= 0.72;
  if (scene.night) v *= 0.92;
  if (raining()) v *= 0.9;
  return v * volumeFactor('musicVol');
}
function stepMs() {
  var ms = PLACES[scene.loc].tempo;
  if (scene.night) ms *= 1.13;
  if (raining()) ms *= 1.06;
  if (scene.screen === 'tank') ms *= 1.1;
  return Math.round(ms);
}
/* Đưa nước/mưa/gió/lọc nhạc về đúng bối cảnh, mờ dần chứ không nhảy */
function applySceneAudio(tc) {
  if (!ctx || !layers) return;
  var t = ctx.currentTime, k = tc || 0.7, p = PLACES[scene.loc];
  var tank = scene.screen === 'tank', fish = scene.screen === 'fish';
  function to(param, v) { param.cancelScheduledValues(t); param.setTargetAtTime(v, t, k); }
  to(musicFilter.frequency, scene.monster ? 1200 : tank ? 1500 : cave() ? 2400 : raining() ? 3100 :
     scene.night ? 3700 : scene.dusk ? 4800 : scene.weather === 'may' ? 5400 : 6500);
  if (settings.music) to(musicGain.gain, musicLevel());
  to(layers.water.g.gain, tank ? 0.075 : p.water * (fish ? 1 : 0.55) * (raining() ? 1.15 : 1));
  to(layers.water.f.frequency, tank ? 290 : p.waterF);
  to(layers.water.lfoG.gain, tank ? 0.012 : p.wave * (fish ? 1 : 0.6));
  to(layers.water.lfo.frequency, scene.loc === 4 ? 0.085 : scene.loc === 1 ? 0.3 : 0.11);
  /* trong hang mưa chỉ là tiếng nước xa qua vách đá (~1/3), không gió */
  to(layers.rain.g.gain, !raining() || tank ? 0 :
     (scene.event === 'muaca' ? 0.052 : 0.042) * (fish ? 1 : 0.6) * (cave() ? 0.33 : 1));
  to(layers.wind.g.gain, tank || cave() ? 0 : (p.wind + (raining() ? 0.008 : 0)) * (fish ? 1 : 0.5));
}
/* Tiếng thưởng lớn hạ nhạc một nhịp cho nó nổi, rồi trả nhạc lại */
function duck(factor, dur) {
  if (!ctx || !settings.music || !musicGain) return;
  var t = ctx.currentTime;
  musicGain.gain.cancelScheduledValues(t);
  musicGain.gain.setTargetAtTime(musicLevel() * factor, t, 0.03);
  musicGain.gain.setTargetAtTime(musicLevel(), t + dur, 0.35);
}

var SFX = {
  /* --- cũ, giữ nguyên tiếng đã quen tai --- */
  tap:    function (t) { tone(196, t, 0.10, 0.14, 'triangle', null, 147); noise(t, 0.04, 0.05, 1800); },
  page:   function (t) { noise(t, 0.16, 0.05, 2600); tone(392, t, 0.14, 0.06, 'triangle', null, 523); },
  paper:  function (t) { noise(t, 0.22, 0.07, 3400); noise(t + 0.10, 0.14, 0.045, 2200);
            tone(587, t + 0.08, 0.22, 0.05, 'triangle', null, 784); },
  denied: function (t) { tone(174, t, 0.14, 0.10, 'triangle'); tone(165, t + 0.09, 0.18, 0.09, 'triangle'); },
  tick:   function (t) { tone(1318, t, 0.10, 0.07, 'sine'); },
  plip:   function (t) { tone(520, t, 0.16, 0.09, 'sine', null, 880); noise(t, 0.10, 0.04, 900); },
  perfect:function (t) { [784, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.07, 0.5, 0.11, 'sine'); }); },
  warning:function (t) { tone(233, t, 0.13, 0.10, 'triangle'); noise(t, 0.08, 0.05, 3000); },
  milestone:function (t) { tone(659, t, 0.22, 0.09, 'triangle'); tone(988, t + 0.07, 0.3, 0.08, 'sine'); },
  claim:  function (t) { [523, 659, 784].forEach(function (f, i) { tone(f, t + i * 0.07, 0.45, 0.12, 'triangle'); });
            [1318, 1568, 2093, 2637].forEach(function (f, i) { tone(f, t + 0.16 + i * 0.055, 0.35, 0.08, 'sine'); }); },
  legendary:function (t) { [392, 523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.12, 1.1, 0.13, 'sine'); });
            tone(196, t, 1.4, 0.10, 'triangle'); noise(t, 0.5, 0.08, 700);
            [2093, 2637, 3136].forEach(function (f, i) { tone(f, t + 0.55 + i * 0.14, 0.8, 0.06, 'sine'); }); },
  cast:   function (t) { noise(t, 0.35, 0.10, 2400); tone(320, t, 0.3, 0.05, 'sine', null, 720); },
  splash: function (t) { noise(t, 0.4, 0.20, 700); tone(180, t, 0.25, 0.08, 'sine', null, 90); },
  bite:   function (t) { tone(880, t, 0.12, 0.16, 'triangle'); tone(1174, t + 0.09, 0.16, 0.16, 'triangle'); },
  reel:   function (t) { noise(t, 0.07, 0.10, 3200); },   // đo thật: 0.05 gần như không nghe
  catch:  function (t) { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.09, 0.42, 0.15, 'triangle'); }); noise(t, 0.35, 0.14, 800); },
  rare:   function (t) { [659, 784, 987, 1318, 1568].forEach(function (f, i) { tone(f, t + i * 0.1, 0.7, 0.15, 'sine'); }); },
  coins:  function (t) { [1318, 1568, 2093].forEach(function (f, i) { tone(f, t + i * 0.06, 0.3, 0.10, 'sine'); }); },
  snap:   function (t) { noise(t, 0.12, 0.22, 4000); tone(220, t + 0.05, 0.35, 0.10, 'sine', null, 110); },
  escape: function (t) { tone(494, t, 0.4, 0.10, 'sine', null, 330); noise(t, 0.3, 0.10, 600); },
  meow:   function (t) { tone(740, t, 0.28, 0.12, 'triangle', null, 980); tone(980, t + 0.16, 0.24, 0.09, 'triangle', null, 660); },
  level:  function (t) { [392, 523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.11, 0.6, 0.14, 'triangle'); }); },
  feed:   function (t) { for (var i = 0; i < 6; i++) noise(t + i * 0.07, 0.08, 0.06, 1200); },

  /* --- giao diện chung --- */
  popup:  function (t) { wood(262, t, 0.07); pluck(midi(72), t + 0.04, 0.07); },
  close:  function (t) { pluck(midi(67), t, 0.06); wood(196, t + 0.07, 0.06); },
  water:  function (t) { splashAt(t, 0.10, 620); },
  fishFlop:function (t) { for (var i = 0; i < 3; i++) flopAt(t + i * 0.13, 0.11 - i * 0.02);
            plopAt(t + 0.34, 0.06); },
  chime:  function (t) { chimeAt(t, PLACES[activeLoc].root, 0.055, null, 4); },
  bubble: function (t) { for (var i = 0; i < 4; i++) bubbleAt(t + i * 0.08, 0.055); },

  /* --- đơn hàng làng + uy tín --- */
  orderNew: function (t) {                              // chuông cửa tiệm + tờ giấy
    noise(t, 0.14, 0.04, 3000);
    bell(midi(84), t + 0.03, 0.8, 0.075); bell(midi(79), t + 0.16, 0.9, 0.07); },
  orderDone: function (t) {                             // đóng dấu, xu, chuông cảm ơn
    stampAt(t); coinBurst(t + 0.14, 4, 0.055);
    arp([72, 76, 79], t + 0.16, 0.08, 0.085, 'pluck');
    bell(midi(84), t + 0.38, 0.9, 0.06); },
  reputation: function (t) {                            // cả làng tin cậy: kèn ấm ngắn
    [60, 64, 67].forEach(function (m) { tone(midi(m), t, 0.7, 0.07, 'triangle', null, null, 0.05); });
    arp([67, 72, 76, 79], t + 0.12, 0.11, 0.09, 'pluck');
    bell(midi(84), t + 0.52, 1.1, 0.07); noise(t, 0.2, 0.035, 2600); },

  /* --- vỏ sò + xưởng --- */
  shell:  function (t) {                                // hai vỏ sò chạm nhau
    [0, 0.09].forEach(function (dt, i) {
      noise(t + dt, 0.07, 0.07, 3400 + i * 700, 'bandpass');
      tone(midi(88 + i * 4), t + dt, 0.22, 0.05, 'sine');
      tone(midi(95 + i * 4), t + dt, 0.1, 0.02, 'sine'); }); },
  craft:  function (t) {                                // gõ, mài, món xong lấp lánh
    wood(330, t, 0.10); wood(392, t + 0.12, 0.10); wood(494, t + 0.24, 0.11);
    noise(t + 0.05, 0.26, 0.035, 4200, 'bandpass', null, 2600);
    shimmer(t + 0.36, 79, 5, 0.055); bell(midi(79), t + 0.36, 0.9, 0.07); },
  buff:   function (t) {                                // bùa/thính bắt đầu có tác dụng
    noise(t, 0.45, 0.045, 500, 'bandpass', null, 2400);
    shimmer(t + 0.06, 72, 7, 0.05); tone(midi(60), t, 0.8, 0.06, 'sine', null, null, 0.12); },

  /* --- bộ sưu tầm, tuần lễ, mùa --- */
  setProgress: function (t) { pluck(midi(76), t, 0.09); bell(midi(88), t + 0.06, 0.7, 0.045); },
  setDone: function (t) {                               // trọn một bộ: dấu + chuông tủ kính
    stampAt(t, 0.11);
    arp([72, 76, 79, 84, 88], t + 0.1, 0.1, 0.075, 'bell');
    [60, 67, 72].forEach(function (m) { tone(midi(m), t + 0.1, 1.3, 0.055, 'sine', null, null, 0.08); });
    shimmer(t + 0.58, 84, 6, 0.04); },
  weeklyDone: function (t) {                            // lật lịch tuần + hợp âm Fa ấm
    noise(t, 0.2, 0.06, 3200); noise(t + 0.12, 0.14, 0.045, 2300);
    arp([65, 69, 72, 77], t + 0.14, 0.09, 0.09, 'pluck');
    bell(midi(84), t + 0.48, 0.9, 0.055); },
  seasonDone: function (t) {
    arp([62, 66, 69, 74, 78], t, 0.1, 0.085, 'pluck');
    [50, 57, 62].forEach(function (m) { tone(midi(m), t, 1.4, 0.055, 'sine', null, null, 0.1); });
    shimmer(t + 0.5, 81, 6, 0.045); },
  seasonNew: function (t) {                             // gió đổi mùa + chuông gió xa
    noise(t, 1.1, 0.05, 380, 'bandpass', null, 900);
    [53, 60, 65, 69].forEach(function (m) { tone(midi(m), t + 0.1, 1.8, 0.05, 'sine', null, null, 0.45); });
    chimeAt(t + 0.35, 48, 0.05, null, 5); },

  /* --- Mochi --- */
  catGift: function (t) {                               // chuông cổ, meo nhỏ, quà mở ra
    [0, 0.09, 0.18].forEach(function (dt, i) { bell(midi(91 + (i % 2) * 3), t + dt, 0.4, 0.04); });
    tone(780, t + 0.16, 0.26, 0.10, 'triangle', null, 1020);
    tone(1020, t + 0.3, 0.22, 0.08, 'triangle', null, 700);
    arp([76, 79, 84], t + 0.46, 0.09, 0.08, 'bell'); },
  purr:   function (t) {                                // gừ gừ khi vuốt
    for (var i = 0; i < 9; i++) {
      tone(98, t + i * 0.095, 0.11, 0.075, 'triangle');
      tone(196, t + i * 0.095, 0.09, 0.032, 'sine'); } },

  /* --- manh mối cá quý --- */
  clue:   function (t) {                                // tin đồn bờ nước, hơi bí ẩn
    tone(midi(45), t, 1.1, 0.06, 'sine', null, null, 0.1);
    arp([69, 72, 76], t + 0.05, 0.17, 0.075, 'pluck');
    bell(midi(88), t + 0.62, 1.0, 0.04); noise(t, 0.16, 0.035, 2800); },
  clueDone: function (t) {                              // bí ẩn mở ra thành cá thật
    arp([69, 72, 76, 81, 84], t, 0.09, 0.08, 'bell');
    splashAt(t + 0.05, 0.07, 800); shimmer(t + 0.46, 84, 5, 0.04); },

  /* --- bể cá, triển lãm, cá con --- */
  exhibition: function (t, o) {                         // lịch sự như phòng trưng bày
    var tier = clamp(Math.round((o && o.tier) || 2), 1, 3);
    for (var i = 0; i < 3; i++) bubbleAt(t + i * 0.07, 0.04);
    [60, 64, 67, 72].forEach(function (m, i) {
      tone(midi(m), t + 0.08 + i * 0.05, 1.4, 0.06, 'sine', null, null, 0.12); });
    arp([76, 79, 84], t + 0.3, 0.13, 0.07, 'bell');
    if (tier >= 2) bell(midi(88), t + 0.72, 1.1, 0.06);
    if (tier >= 3) shimmer(t + 0.8, 84, 7, 0.045); },
  breed:  function (t) {                                // cá con: bong bóng + ru ngắn
    for (var i = 0; i < 5; i++) bubbleAt(t + i * 0.09, 0.05);
    arp([72, 76, 79, 76, 84], t + 0.12, 0.14, 0.07, 'bell'); },

  /* --- lưới --- */
  netPlace: function (t) {                              // dây trượt, lưới chìm tõm
    noise(t, 0.4, 0.06, 2600, 'bandpass', null, 700);
    splashAt(t + 0.22, 0.13, 560); plopAt(t + 0.55, 0.055); plopAt(t + 0.72, 0.04); },
  netCollect: function (t, o) {                         // kéo lưới nặng, cá quẫy theo số cá
    var n = clamp(Math.round((o && o.n) || 3), 1, 8);
    noise(t, 0.55, 0.09, 500, null, null, 1100);
    splashAt(t + 0.3, 0.13, 750);
    for (var i = 0; i < n; i++) flopAt(t + 0.38 + i * 0.11, 0.085);
    coinBurst(t + 0.5 + n * 0.08, 3, 0.045); },
  netEmpty: function (t) {                              // lưới trống, chỉ nhỏ giọt
    noise(t, 0.4, 0.06, 480, null, null, 900);
    plopAt(t + 0.35, 0.06); plopAt(t + 0.55, 0.045);
    pluck(midi(67), t + 0.4, 0.06); pluck(midi(64), t + 0.58, 0.055); },

  /* --- bản đồ, đi nơi mới --- */
  mapOpen: function (t) {                               // trải tờ bản đồ lớn lên bàn gỗ
    noise(t, 0.3, 0.075, 2400); noise(t + 0.16, 0.22, 0.055, 1700);
    wood(147, t + 0.3, 0.08); pluck(midi(69), t + 0.34, 0.07); pluck(midi(76), t + 0.46, 0.07); },
  travel: function (t) {                                // gió qua tai, tới bờ nước mới
    noise(t, 0.8, 0.055, 420, 'bandpass', null, 1500);
    arp([65, 69, 72, 77], t + 0.18, 0.12, 0.08, 'pluck');
    splashAt(t + 0.62, 0.08, 650); bell(midi(84), t + 0.66, 1.0, 0.055); },
  unlock: function (t) {                                // chìa khoá lách cách rồi mở rộng
    noise(t, 0.06, 0.08, 4200, 'bandpass'); tone(midi(91), t, 0.18, 0.045, 'sine');
    wood(165, t + 0.1, 0.11);
    [53, 60, 65, 72].forEach(function (m) { tone(midi(m), t + 0.16, 1.6, 0.06, 'sine', null, null, 0.18); });
    arp([77, 81, 84, 89], t + 0.3, 0.12, 0.07, 'bell'); },

  /* --- khoảnh khắc câu cá --- */
  record: function (t) {                                // kỷ lục mới: vút lên + đóng dấu sổ
    arp([72, 76, 79, 84, 88, 91], t, 0.06, 0.075, 'bell');
    stampAt(t + 0.4, 0.10); bell(midi(91), t + 0.46, 1.1, 0.06); },
  newSpecies: function (t) {                            // loài mới vào sổ
    plopAt(t, 0.06);
    arp([72, 79, 76, 84], t + 0.06, 0.12, 0.075, 'bell');
    noise(t + 0.4, 0.16, 0.04, 3000); },
  golden: function (t) { shimmer(t, 79, 8, 0.055); bell(midi(84), t + 0.1, 1.2, 0.075);
            coinBurst(t + 0.3, 4, 0.04); },
  rainbow: function (t) {                               // cầu vồng vuốt dây đi lên
    arp([60, 62, 64, 67, 69, 72, 76, 79, 84], t, 0.07, 0.07, 'bell');
    [48, 55, 60].forEach(function (m) { tone(midi(m), t, 1.6, 0.055, 'sine', null, null, 0.15); });
    shimmer(t + 0.66, 86, 6, 0.04); },
  treasure: function (t) {                              // rương kêu cót két, xu trào ra
    tone(96, t, 0.3, 0.08, 'triangle', null, 74);
    wood(130, t + 0.22, 0.11);
    coinBurst(t + 0.3, 8, 0.05); bell(midi(79), t + 0.34, 1.0, 0.07); },

  /* --- v13: trầm, ít tiếng, không rát tai --- */
  hotspot: function (t) { for (var i=0;i<4;i++) bubbleAt(t+i*0.09,0.045);
    bell(midi(79),t+0.12,0.8,0.045); },
  perfectHook: function (t) { arp([76,81,88],t,0.06,0.075,'bell'); splashAt(t,0.08,900); },
  streak: function (t) { arp([72,76,79,84],t,0.08,0.065,'bell'); coinBurst(t+0.28,3,0.035); },
  visitor: function (t) { wood(196,t,0.07); pluck(midi(69),t+0.1,0.07); pluck(midi(76),t+0.24,0.065); },
  monsterAppear: function (t) { tone(55,t,1.8,0.13,'sine',null,41,0.25);
    tone(82.5,t+0.1,1.5,0.07,'triangle',null,62,0.2); noise(t,1.1,0.07,240); splashAt(t+0.35,0.10,420); },
  monsterStage: function (t,o) { var n=clamp((o&&o.stage)||0,0,4);
    tone(midi(38+n*2),t,0.9,0.10,'sine',null,midi(34+n*2),0.08); noise(t,0.55,0.055,320);
    if(n>=3) bell(midi(62+n*3),t+0.18,0.9,0.035); },
  monsterThrash: function (t) { splashAt(t,0.11,430); tone(65,t,0.5,0.07,'sine',null,49); },
  monsterCatch: function (t) { [36,43,48,55,60].forEach(function(m,i){tone(midi(m),t+i*0.13,1.7,0.075,'sine',null,null,0.1);});
    arp([67,72,76,79,84],t+0.45,0.13,0.07,'bell'); splashAt(t,0.12,520); coinBurst(t+0.9,5,0.04); },
  monsterSnap: function (t) { noise(t,0.12,0.10,1800,'bandpass',null,500);
    tone(98,t,0.8,0.10,'triangle',null,49); splashAt(t+0.15,0.12,400); },
  monsterEscape: function (t) { tone(73,t,1.1,0.09,'sine',null,41,0.12); noise(t,0.9,0.05,280); },
  tankPellet: function (t) { plopAt(t,0.055); bubbleAt(t+0.12,0.035); }
};
/* Chặn cùng một tiếng dồn dập (kéo dây, cảnh báo, bấm nhanh) cho khỏi rát */
var MIN_GAP = { reel: 70, tap: 35, tick: 60, plip: 80, warning: 250, splash: 90,
  feed: 150, coins: 70, bubble: 80, water: 120, fishFlop: 140, chime: 300,
  page: 60, paper: 60, denied: 120, meow: 250, purr: 700, shell: 90 };
var DUCK = { legendary: [0.4, 1.2], rainbow: [0.5, 1.0], level: [0.55, 0.8],
  setDone: [0.55, 0.9], exhibition: [0.55, 1.0], unlock: [0.55, 1.0],
  seasonNew: [0.5, 1.2], reputation: [0.65, 0.7], record: [0.65, 0.7],
  travel: [0.7, 0.7], clueDone: [0.7, 0.7], treasure: [0.65, 0.8],
  monsterAppear: [0.35, 1.4], monsterCatch: [0.4, 1.4], monsterSnap: [0.55, 0.8] };

/* ----- nhạc nền: đệm hợp âm + chuông giai điệu + gảy rải ----- */
function musicStep() {
  if (!ctx || !settings.music) return;
  try {
    if (step % 4 === 0) activeLoc = scene.loc;          // đổi tông ở đầu khuông
    var p = PLACES[activeLoc], t = ctx.currentTime + 0.06;
    var bar = Math.floor(step / 4), chord = CHORD[p.prog[bar % p.prog.length]];
    var tank = scene.screen === 'tank';
    if (scene.monster) {   /* nhạc trầm thưa trong trận, trả lại khi app tắt cờ */
      if (step % 2 === 0) tone(midi(p.root - 12 + (step % 8 === 4 ? 3 : 0)), t,
        stepMs() * 2 / 1000 + 0.5, 0.075, 'sine', musicGain, null, 0.25);
      if (step % 8 === 6) tone(midi(p.root + 6), t, 1.4, 0.028, 'triangle', musicGain, null, 0.3);
      step++; return;
    }
    var density = p.density * (scene.night ? 0.72 : 1) * (raining() ? 0.82 : 1) *
                  (tank ? 0.62 : scene.screen === 'fish' ? 1 : 0.85) *
                  (scene.event === 'trangtron' && activeLoc !== 6 ? 1.15 : 1);
    if (step % 4 === 0) {                               // đệm: vào êm, chồng khuông sau
      var dur = stepMs() * 4 / 1000 + 1.5;
      chord.forEach(function (iv, i) {
        tone(midi(p.root + iv), t, dur, i === 0 ? 0.055 : 0.042, 'sine', musicGain, null, 0.9);
      });
      if (hash(bar * 3 + 1) < 0.6)                      // gảy nốt trầm đầu khuông
        pluck(midi(p.root + chord[0] + 12), t + 0.05, 0.045, musicGain);
    }
    if (step % 2 === 0) {                               // giai điệu chuông theo mô-típ nơi
      var slot = (step / 2) % 8, deg = p.motif[slot];
      var cycle = Math.floor(step / 16);
      if (deg >= 0 && hash(step * 3 + 7) < density) {
        var shift = [0, 0, 1, 0, -1, 0, 1, 0][cycle % 8];   // vòng sau nhích một bậc
        var idx = clamp(deg + shift, 0, p.scale.length - 1);
        var m = p.root + 24 + p.scale[idx] + (scene.night && activeLoc !== 5 && activeLoc !== 6 ? -12 : 0);
        bell(midi(m), t, scene.night ? 2.2 : 1.7, 0.052, musicGain);
        if (hash(step * 5 + 2) < 0.22 * density)        // điểm xuyết một nốt sau
          bell(midi(p.root + 24 + p.scale[clamp(idx + 2, 0, p.scale.length - 1)]),
               t + stepMs() / 2000, 1.2, 0.03, musicGain);
      }
    } else if (hash(step * 7 + 3) < p.arp * density) {  // gảy rải nốt của hợp âm
      var iv = chord[1 + Math.floor(hash(step * 11) * (chord.length - 1))];
      pluck(midi(p.root + iv + 12), t, 0.036, musicGain);
    }
    if (scene.event === 'trangtron' && activeLoc !== 6 && step % 8 === 6)  // trăng tròn: một tia chuông cao
      bell(midi(p.root + 36 + p.scale[4]), t, 1.6, 0.028, musicGain);
    ambientEvent(p, t);
    step++;
  } catch (e) { /* im lặng */ }
}
/* Mỗi phách nhiều nhất một tiếng đời thường, nhỏ và thưa: cá đớp, chuông
   gió, chim sáng, dế đêm, ếch ao, giọt mưa, bong bóng bể. */
function ambientEvent(p, t) {
  var r = Math.random(), at = t + Math.random() * 0.8;
  if (scene.screen === 'tank') {
    if (r < 0.30) { bubbleAt(at, 0.035, ambGain); if (r < 0.12) bubbleAt(at + 0.14, 0.028, ambGain); }
    return;
  }
  if (scene.screen !== 'fish') return;                  // trong shop/sổ thì chỉ còn nước xa
  if (activeLoc === 6) {   /* hang: chỉ giọt thấm + cá đớp, không chim/dế/chuông gió */
    if (r < (raining() ? 0.34 : 0.18)) { plopAt(at, 0.04, ambGain);
      if (raining() && r < 0.14) plopAt(at + 0.3, 0.026, ambGain); }
    else if (r < 0.42 && scene.event === 'muaca') plopAt(at, 0.05, ambGain);
    return;
  }
  var opts = [[scene.event === 'muaca' ? 0.17 : raining() ? 0.10 : 0.055,
               function () { plopAt(at, 0.05, ambGain); }]];
  if (raining()) opts.push([0.16, function () { plopAt(at, 0.028, ambGain); }]);  // giọt lẻ
  opts.push([p.chime * (raining() ? 0.4 : 1),
             function () { chimeAt(at, p.root, 0.034, ambGain, 3); }]);
  if (!scene.night && !raining() && p.bird) opts.push([p.bird, function () {
    var f = 2300 + Math.random() * 900;                 // chim hót hai tiếng, rất nhỏ
    tone(f, at, 0.14, 0.026, 'sine', ambGain, f * 1.25);
    tone(f * 1.12, at + 0.2, 0.12, 0.02, 'sine', ambGain, f * 0.95);
  }]);
  if (scene.night && !raining()) opts.push([0.10, function () {
    for (var i = 0; i < 3; i++) tone(3900, at + i * 0.09, 0.05, 0.011, 'sine', ambGain);
  }]);                                                  // dế xa, ba tiếng tít rất khẽ
  if ((scene.dusk || scene.night) && (activeLoc === 0 || activeLoc === 2))
    opts.push([0.06, function () { tone(175, at, 0.22, 0.038, 'triangle', ambGain, 138); }]);
  for (var j = 0; j < opts.length; j++) {               // ếch ộp một cái
    if (r < opts[j][0]) { opts[j][1](); return; }
    r -= opts[j][0];
  }
}
function loop() {
  timer = setTimeout(loop, stepMs());
  musicStep();
}

/* ----- nhận bối cảnh đủ mọi dạng app có thể gọi ----- */
function locIndex(v) {
  if (typeof v === 'string') { var i = LOC_IDS.indexOf(v); return i >= 0 ? i : null; }
  if (typeof v === 'number' && isFinite(v) && v >= 0 && v < PLACES.length) return Math.floor(v);
  return null;
}
function applyEnv(e) {
  if (!e || typeof e !== 'object') return;
  if (typeof e.hour === 'number' && isFinite(e.hour)) scene.hour = e.hour;
  if (e.night !== undefined) scene.night = !!e.night;
  if (e.dusk !== undefined) scene.dusk = !!e.dusk;
  if (e.weather === 'nang' || e.weather === 'may' || e.weather === 'mua') scene.weather = e.weather;
  if ('event' in e) scene.event = e.event || null;
}
function sceneKey() {
  /* Giờ chạy liên tục nhưng không tự đổi tiếng; chỉ các trường này mới
     cần hẹn lại ramp. Nhờ vậy app gọi setScene định kỳ cũng không phá
     chuyển cảnh hay nhịp hạ nhạc của tiếng thưởng lớn. */
  return [scene.loc, scene.screen, scene.night ? 1 : 0, scene.dusk ? 1 : 0,
          scene.weather, scene.event || '', scene.monster ? 1 : 0].join('|');
}
function setScene(a, b) {
  try {
    var before = sceneKey();
    if (a !== undefined && (typeof a === 'number' || typeof a === 'string')) {
      var i = locIndex(a); if (i !== null) scene.loc = i;
      applyEnv(b);
    } else if (a && typeof a === 'object') {
      var j = locIndex(a.loc); if (j !== null) scene.loc = j;
      if (typeof a.screen === 'string' && a.screen) scene.screen = a.screen;
      if (a.monster !== undefined) scene.monster = !!a.monster;
      applyEnv(a.env || a);                             // {env:{...}} hoặc env trần
      applyEnv(b);
    }
    if (sceneKey() !== before) applySceneAudio();
  } catch (e) { /* bối cảnh hỏng thì giữ nguyên tiếng cũ */ }
  return getScene();
}
function getScene() {
  return { loc: scene.loc, locId: LOC_IDS[scene.loc], screen: scene.screen,
           hour: scene.hour, night: scene.night, dusk: scene.dusk,
           weather: scene.weather, event: scene.event, monster: scene.monster };
}

window.CCAudio = {
  unlock: function () {
    unlocked = true;
    if (!ensure()) return;
    if (!timer) loop();
  },
  setSettings: function (s) {
    if (!s || typeof s !== 'object') return;
    settings = s;
    if (!ctx) return;
    /* tắt/bật ăn thật và êm: nhạc + tiếng nước mờ trong 0,25s, không cụt */
    var t = ctx.currentTime;
    if (musicGain) { musicGain.gain.cancelScheduledValues(t);
      musicGain.gain.setTargetAtTime(s.music ? musicLevel() : 0, t, 0.08); }
    if (ambGain) { ambGain.gain.cancelScheduledValues(t);
      ambGain.gain.setTargetAtTime(s.music ? volumeFactor('musicVol') : 0, t, 0.08); }
    if (sfxGain) { sfxGain.gain.cancelScheduledValues(t);
      sfxGain.gain.setTargetAtTime(s.sfx ? volumeFactor('sfxVol') : 0, t, 0.03); }
  },
  play: function (name, opts) {
    if (!settings.sfx || !SFX[name] || !ensure()) return;
    try {
      var now = ctx.currentTime * 1000;
      if (lastPlay[name] !== undefined && now - lastPlay[name] < (MIN_GAP[name] || 30)) return;
      lastPlay[name] = now;
      if (DUCK[name]) duck(DUCK[name][0], DUCK[name][1]);
      SFX[name](ctx.currentTime + 0.01, opts || {});
    } catch (e) { /* im lặng */ }
  },
  setScene: setScene,
  setEnv: function (env, loc) {
    return loc === undefined ? setScene(env) : setScene(loc, env);
  },
  getScene: getScene,
  ids: function () { return Object.keys(SFX); },
  /* Mức gain thật + đích của ramp, cho test chứng minh hai thanh trượt
     ăn vào đúng hai đường tiếng riêng. */
  levels: function () {
    return { music: musicGain ? musicGain.gain.value : null,
      ambience: ambGain ? ambGain.gain.value : null,
      sfx: sfxGain ? sfxGain.gain.value : null,
      musicTarget: settings.music ? musicLevel() : 0,
      ambienceTarget: settings.music ? volumeFactor('musicVol') : 0,
      sfxTarget: settings.sfx ? volumeFactor('sfxVol') : 0 };
  }
};
})();
