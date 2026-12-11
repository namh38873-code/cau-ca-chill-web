'use strict';
/* Âm thanh tự tổng hợp bằng WebAudio: nhạc nền nhẹ (hợp âm + giai điệu chuông)
   và hiệu ứng. Không file ngoài, lỗi audio không bao giờ làm sập game. */
(function () {
var ctx = null, master = null, musicGain = null, timer = null, step = 0;
var settings = { music: true, sfx: true };
function ensure() {
  try {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.5; musicGain.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  } catch (e) { return false; }
}
function tone(freq, t0, dur, vol, type, dest, slide) {
  var o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(t0, dur, vol, freq) {
  var n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  var src = ctx.createBufferSource(); src.buffer = buf;
  var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 900;
  var g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t0);
}
var SFX = {
  tap:    function (t) { tone(660, t, 0.09, 0.10, 'sine'); },
  cast:   function (t) { noise(t, 0.35, 0.10, 2400); tone(320, t, 0.3, 0.05, 'sine', null, 720); },
  splash: function (t) { noise(t, 0.4, 0.20, 700); tone(180, t, 0.25, 0.08, 'sine', null, 90); },
  bite:   function (t) { tone(880, t, 0.12, 0.16, 'triangle'); tone(1174, t + 0.09, 0.16, 0.16, 'triangle'); },
  reel:   function (t) { noise(t, 0.07, 0.05, 3200); },
  catch:  function (t) { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.09, 0.42, 0.15, 'triangle'); }); noise(t, 0.35, 0.14, 800); },
  rare:   function (t) { [659, 784, 987, 1318, 1568].forEach(function (f, i) { tone(f, t + i * 0.1, 0.7, 0.15, 'sine'); }); },
  coins:  function (t) { [1318, 1568, 2093].forEach(function (f, i) { tone(f, t + i * 0.06, 0.3, 0.10, 'sine'); }); },
  snap:   function (t) { noise(t, 0.12, 0.22, 4000); tone(220, t + 0.05, 0.35, 0.10, 'sine', null, 110); },
  escape: function (t) { tone(494, t, 0.4, 0.10, 'sine', null, 330); noise(t, 0.3, 0.10, 600); },
  meow:   function (t) { tone(740, t, 0.28, 0.12, 'triangle', null, 980); tone(980, t + 0.16, 0.24, 0.09, 'triangle', null, 660); },
  level:  function (t) { [392, 523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.11, 0.6, 0.14, 'triangle'); }); },
  feed:   function (t) { for (var i = 0; i < 6; i++) noise(t + i * 0.07, 0.08, 0.06, 1200); }
};
/* Vòng hợp âm C – Am – F – G nhẹ, chuông rải nốt ngũ cung */
var CHORDS = [[130.8, 196, 261.6, 329.6], [110, 164.8, 220, 261.6],
              [87.3, 130.8, 174.6, 220], [98, 146.8, 196, 246.9]];
var MELODY = [523.3, 587.3, 659.3, 784, 880, 784, 659.3, 587.3];
function musicStep() {
  if (!ctx || !settings.music) return;
  try {
    var t = ctx.currentTime + 0.06, chord = CHORDS[Math.floor(step / 4) % 4];
    if (step % 4 === 0) chord.forEach(function (f) { tone(f, t, 4.6, 0.045, 'sine', musicGain); });
    if (step % 2 === 0) tone(MELODY[(step / 2 + Math.floor(step / 16)) % MELODY.length] *
      (Math.floor(step / 4) % 4 === 1 ? 0.891 : 1), t, 1.7, 0.055, 'sine', musicGain);
    if (step % 8 === 6) tone(1046.5, t, 1.4, 0.03, 'sine', musicGain);
    step++;
  } catch (e) { /* im lặng */ }
}
window.CCAudio = {
  unlock: function () {
    if (!ensure()) return;
    if (!timer) { musicStep(); timer = setInterval(musicStep, 1150); }
  },
  setSettings: function (s) {
    settings = s;
    if (musicGain) musicGain.gain.value = s.music ? 0.5 : 0;
  },
  play: function (name) {
    if (!settings.sfx || !ensure()) return;
    try { if (SFX[name]) SFX[name](ctx.currentTime + 0.01); } catch (e) { /* im lặng */ }
  }
};
})();
