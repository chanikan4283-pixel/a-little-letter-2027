/* Original score and sound effects, synthesised live. No audio files. */
(function () {
'use strict';
let ac, out, music, fxBus, verb, on = true, started = false, next = 0, bar = 0, timer, noiseBuf;
const f = m => 440 * Math.pow(2, (m - 69) / 12);
function init() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ac = new AC();
  out = ac.createGain(); out.gain.value = 0; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; out.connect(lim); lim.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 2.6, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
  verb = ac.createConvolver(); verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = .3; verb.connect(wet); wet.connect(out);
  music = ac.createGain(); music.gain.value = .5; music.connect(out); music.connect(verb); fxBus = ac.createGain(); fxBus.gain.value = .55; fxBus.connect(out); fxBus.connect(verb);
  const w = ac.createBufferSource(); w.buffer = noiseBuf; w.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; const g = ac.createGain(); g.gain.value = .012; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .07; lg.gain.value = .006; l.connect(lg); lg.connect(g.gain); l.start(); w.connect(lp); lp.connect(g); g.connect(out); w.start();
  return true;
}
function tone(bus, type, fr, t, a, dur, vol, det = 0) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = fr; o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + .05); }
function piano(m, t, v = 1, dur = 2.8) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(420, t + dur); lp.connect(music); tone(lp, 'triangle', f(m), t, .014, dur, .17 * v); tone(lp, 'sine', f(m), t, .02, dur * 1.1, .15 * v, 3); tone(lp, 'sine', f(m + 12), t, .01, dur * .5, .035 * v); air(t, .03, 700, 1, .018 * v, music); }
function box(m, t, v = 1) { tone(music, 'sine', f(m), t, .003, 2.2, .07 * v); tone(music, 'sine', f(m) * 3.01, t, .002, .7, .016 * v); tone(music, 'sine', f(m) * 5.4, t, .002, .25, .007 * v); }
function air(t, dur, fr, q, vol, bus = fxBus, type = 'bandpass', to) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(fr, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.linearRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + .05); }
/* eight-bar lullaby in F, two verses */
const CH = [[41, 60, 65, 69], [40, 60, 64, 67], [38, 57, 62, 65], [34, 58, 62, 69], [45, 60, 65, 69], [43, 58, 62, 65], [36, 58, 62, 67], [41, 57, 60, 65]];
const ME = [[[0, 72], [1.5, 74], [2, 77]], [[0, 76], [2, 72]], [[0, 74], [1.5, 72], [2, 69]], [[0, 70], [2.5, 72]], [[0, 77], [1.5, 76], [2, 72]], [[0, 74], [1, 70], [2, 69]], [[0, 67], [1.5, 70], [2, 74]], [[0, 72]]];
const M2 = [[[0, 81], [2, 79]], [[.5, 76], [1.5, 79], [2.5, 84]], [[0, 81], [1.5, 77]], [[0, 74], [1, 77], [2, 82]], [[0, 81], [2, 77]], [[0, 79], [1.5, 77], [2, 74]], [[0, 76], [2, 79]], [[0, 77]]];
const BT = 60 / 63;
function sched() { if (!ac || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .1;
  while (next < ac.currentTime + 1.2) { const i = bar % 8, v = Math.floor(bar / 8) % 3, c = CH[i], h = () => Math.random() * .018; piano(c[0], next + h(), .9, 4); [1, 2, 3, 2].forEach((k, j) => piano(c[k], next + BT * (.5 + j * .62) + h(), .42 + Math.random() * .08, 2.4)); const L = v === 1 ? M2[i] : ME[i]; if (bar > 0) L.forEach(n => (v === 1 ? box(n[1], next + n[0] * BT + h(), .85) : piano(n[1], next + n[0] * BT + h(), .8, 3))); if (v === 2 && i % 2 === 0) box(c[3] + 24, next + BT * 1.5, .4); if (bar % 16 === 7) S.bell(.12, 1); next += BT * 3; bar++; } }
const ok = g => (...a) => { if (ac && on && ac.state === 'running') g(...a); };
const S = {
  start() { if (!started) { if (!init()) return; started = true; bar = 0; next = ac.currentTime + 1.6; timer = setInterval(sched, 250); } ac.resume(); out.gain.cancelScheduledValues(ac.currentTime); out.gain.linearRampToValueAtTime(on ? .8 : 0, ac.currentTime + .6); },
  toggle() { on = !on; if (ac) { if (on) ac.resume(); out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .15); } return on; },
  pause(h) { if (ac) h ? ac.suspend() : ac.resume(); }, state: () => ({ started, on, ctx: ac && ac.state }),
  paper: ok(() => { const t = ac.currentTime; for (let i = 0; i < 5; i++) air(t + i * .07 + Math.random() * .03, .12, 2600 + Math.random() * 2600, .8, .07); }),
  slide: ok(() => air(ac.currentTime, .9, 1800, .7, .06, fxBus, 'bandpass', 3800)),
  ribbon: ok(() => air(ac.currentTime, .8, 900, 1.2, .1, fxBus, 'bandpass', 4200)),
  seal: ok(() => { const t = ac.currentTime; tone(fxBus, 'sine', 190, t, .002, .12, .16); air(t, .05, 2400, 1, .12); }),
  pencil: ok(() => { const t = ac.currentTime; for (let i = 0; i < 5; i++) air(t + i * .13, .1, 3600 + Math.random() * 900, 2.4, .022); }),
  bell: ok((v = .3, d = 0) => { const t = ac.currentTime + d; [0, .09].forEach((q, i) => { tone(fxBus, 'sine', 2350 + i * 160, t + q, .002, .5, .06 * v / .3); tone(fxBus, 'sine', 3920 + i * 200, t + q, .002, .28, .03 * v / .3); }); }),
  step: ok(() => { const t = ac.currentTime; tone(fxBus, 'sine', 120, t, .004, .09, .09); air(t, .06, 500, .8, .05); }),
  tick: ok(() => { const t = ac.currentTime; air(t, .025, 2600, 5, .22); tone(fxBus, 'sine', 900, t, .001, .04, .04); }),
  chime: ok((v = 1) => { const t = ac.currentTime; [77, 81, 84, 89].forEach((m, i) => box(m, t + i * .12, v * .8)); }),
  midnight: ok(() => { const t = ac.currentTime; for (const [m, v] of [[1, .12], [2.02, .05], [2.99, .035], [4.2, .015]]) tone(fxBus, 'sine', 349 * m, t, .006, 4.2 / Math.sqrt(m), v); }),
  boom: ok(() => { const t = ac.currentTime; tone(fxBus, 'sine', 70, t, .02, .7, .11); air(t, .8, 380, .6, .05, fxBus, 'lowpass', 90); for (let i = 0; i < 9; i++) air(t + .35 + Math.random() * .8, .04, 2200 + Math.random() * 1800, 2, .014); }),
  gift: ok(d => { const t = ac.currentTime + d; air(t, .3, 1600, .8, .08); [72, 77, 81, 84, 89, 93].forEach((m, i) => box(m, t + .15 + i * .11, .9)); })
};
window.LetterSound = S;
})();
