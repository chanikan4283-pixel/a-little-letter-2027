/* A little letter: scenes, letter, surprises and controls.
   Every scene is a pure function of time, so replay always starts clean. */
(function () {
'use strict';
const R = window.Rig, { lerp, clamp, at, ink, paint, blob, tube, rad, lin, TAU, INK, hash } = R;
const $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAMES = ['sky', 'village', 'fence', 'room', 'desk', 'shade', 'bench', 'blanket', 'paper', 'edge-b', 'edge-s', 'edge-t', 'env-back', 'env-front', 'flap', 'flap-in', 'seal', 'mask', 'grain'];
const I = {};
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const soft = t => t * t * (3 - 2 * t);
const outBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const seg = (t, a, b, e = soft) => e(clamp((t - a) / (b - a)));
/* keyframes: K(t, [t0, v0, t1, v1, ...]) */
function K(t, k, e = soft) {
  if (t <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) if (t < k[i]) return lerp(k[i - 1], k[i + 1], e((t - k[i - 2]) / (k[i] - k[i - 2])));
  return k[k.length - 1];
}
const pulse = (t, a, b, c, d) => seg(t, a, b) * (1 - seg(t, c, d));
function blinkAt(t, s = 0, len = .2, gap = 3.6) { // natural irregular blinking
  const n = Math.floor((t + s) / gap), o = (t + s) - n * gap - hash(n + s) * (gap - 1); return o > 0 && o < len ? Math.sin(o / len * Math.PI) : 0;
}
const twitch = (t, s) => { const n = Math.floor((t + s) / 4.7), o = (t + s) - n * 4.7 - hash(n * 3 + s) * 3.4; return o > 0 && o < .5 ? Math.sin(o * TAU * 2) * (1 - o * 2) : 0; };

/* ================= view ================= */
function makeView(W, H) { // px size -> world window; the paper margin always starts near y 1370
  const a = W / H, vw = lerp(880, 1100, clamp((a - .46) / .29)), vh = vw / a, top = (1739 - vh) * .77;
  return { W, H, vw, vh, left: 600 - vw / 2, top, k: W / vw };
}
const toPx = (v, x, y) => [(x - v.left) * v.k, (y - v.top) * v.k];
function base(c, v) { c.setTransform(v.k, 0, 0, v.k, -v.left * v.k, -v.top * v.k); }
function cam(c, cx, cy, z) { if (RM) return; const X = 600, Y = 760; c.translate(X, Y); c.scale(z, z); c.translate(-lerp(X, cx, z === 1 ? 0 : 1), -lerp(Y, cy, z === 1 ? 0 : 1)); }
const img = (c, n, x, y, w, h) => c.drawImage(I[n], x, y, w, h);
function paperFill(c, v) {
  c.fillStyle = '#fff9ef'; c.fillRect(v.left - 5, v.top - 5, v.vw + 10, v.vh + 10);
  c.save(); c.globalAlpha = .8; for (let y = Math.floor(v.top / 700) * 700; y < v.top + v.vh; y += 700) for (let x = 0; x < 1400; x += 700) img(c, 'paper', x - 50, y, 700.5, 700.5); c.restore();
}
/* the painting ends in a loose watercolour edge on handmade paper */
function frame(c, v) {
  const R0 = v.left + v.vw;
  img(c, 'edge-b', -50, 1290, 1300, 500); c.fillStyle = '#fff9ef'; c.fillRect(v.left - 5, 1700, v.vw + 10, 400);
  if (v.top < 0) c.fillRect(v.left - 5, v.top - 5, v.vw + 10, -v.top + 6);
  img(c, 'edge-t', -50, Math.max(0, v.top) - 6, 1300, 130);
  img(c, 'edge-s', v.left - 6, -20, 120, 1800); c.save(); c.translate(R0 + 6, 0); c.scale(-1, 1); img(c, 'edge-s', 0, -20, 120, 1800); c.restore();
}

/* ================= shared scenery ================= */
function snow(c, t, x0, y0, w, h, n, s = 1, a = .85) {
  if (RM) t = 2;
  c.fillStyle = '#fffdf7';
  for (let i = 0; i < n; i++) {
    const d = .4 + hash(i) * .9, y = y0 + ((hash(i + 50) * h + t * (20 + 34 * d) * s) % h), x = x0 + ((hash(i + 90) * w + Math.sin(t * .6 + i) * 16 + t * 5) % w + w) % w;
    c.globalAlpha = a * (.45 + d * .4); c.beginPath(); c.arc(x, y, (1 + d * 2.3) * s, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}
const FW = ['#e9c987', '#fff4dc', '#dfaea2', '#efb765'];
function burst(c, x, y, r, age, i) { // one watercolour firework, age 0..1
  const g = 1 - Math.pow(1 - clamp(age * 1.7), 3), f = 1 - seg(age, .42, 1), col = FW[i % 4], co2 = FW[(i + 1) % 4], n = 20 + (i % 3) * 4;
  c.save(); c.translate(x, y + age * age * 26);
  c.globalCompositeOperation = 'screen'; c.globalAlpha = f * .62; c.fillStyle = rad(c, 0, 0, r * g * 1.15 + 1, col + '18', col + '50', col + '70', col + '22', col + '00'); c.beginPath(); c.arc(0, 0, r * g * 1.15 + 1, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
  for (let ring = 0; ring < 2; ring++) for (let q = 0; q < n; q++) {
    const a = q / n * TAU + ring * .16 + hash(i) * 2, l = r * g * (ring ? .6 : .86 + hash(q + i * 7) * .16), l0 = l * lerp(.25, .62, age), cs = Math.cos(a), sn = Math.sin(a), dr = age * age * r * .22;
    c.globalAlpha = f * (ring ? .75 : .92); c.fillStyle = ring ? co2 : col;
    c.fill(tube([[cs * l0, sn * l0], [cs * (l0 + l) / 2, sn * (l0 + l) / 2 + dr * .4], [cs * l, sn * l + dr]], [1.4, 4.4, 7.4 * (1 - age * .5)], 3));
    if (q % 2 === 0) { c.globalAlpha = f * .9 * (.6 + .4 * Math.sin(age * 40 + q)); c.beginPath(); c.arc(cs * l * 1.1, sn * l * 1.1 + dr * 1.2, 3.4, 0, TAU); c.fill(); }
  }
  c.restore();
}
function fireworks(c, t, gap = 1.15, area = [370, 830, 215, 470], size = 1) {
  if (t < 0) return 0; let lit = 0; const life = 3.6;
  if (RM) { burst(c, 460, 330, 90, .4, 0); burst(c, 720, 280, 76, .45, 2); return .3; }
  const n = Math.floor(t / gap);
  for (let i = Math.max(0, n - Math.ceil(life / gap)); i <= n; i++) {
    const s = t - i * gap - hash(i + 3) * .5; if (s < 0 || s > life + .7) continue;
    const x = lerp(area[0], area[1], (i * .618 + .22) % 1), y = lerp(area[2], area[3], hash(i + 21)), r = (92 + hash(i + 5) * 62) * size;
    if (s < .7) { const u = s / .7; c.globalAlpha = .8 * (1 - u * .5); ink(c, [[x, lerp(area[3] + 150, y, ease(u)) + 34 * (1 - u)], [x + 1, lerp(area[3] + 150, y, ease(u)) + 14], [x, lerp(area[3] + 150, y, ease(u))]], 3.4, '#f6dfae'); c.globalAlpha = 1; }
    else { const a = (s - .7) / life; burst(c, x, y, r, a, i); lit += Math.max(0, 1 - a * 3) * .5; }
  }
  return Math.min(1, lit);
}
function clockHands(c, m) { // m = minutes after 11:00
  const X = 948, Y = 222; c.lineCap = 'round';
  const D = (q, f, l, w) => { const p = new Path2D(); p.arc(X, Y, q, 0, TAU); paint(c, p, f, l, w); };
  D(62, lin(c, X - 50, Y - 50, X + 50, Y + 50, '#b98a62', '#8d6245', '#74503a'), INK, 2.8); D(50, rad(c, X - 10, Y - 14, 66, '#fffaf0', '#fbf1de', '#ead9ba'), INK, 2);
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12, b = i % 3 ? 38 : 34; ink(c, [[X + 44 * Math.sin(a), Y - 44 * Math.cos(a)], [X + b * Math.sin(a), Y - b * Math.cos(a)]], i % 3 ? 2 : 4, '#5a4035'); }
  c.save(); c.globalAlpha = .85; at(c, X, Y + 17, 0, .36, () => { ink(c, [[-24, 6], [0, -4], [24, 6]], 5, '#6f8a72'); for (const q of [-15, -5, 5, 15]) ink(c, [[q, 0], [q + 5, -14]], 5, '#6f8a72'); c.fillStyle = '#b8695f'; c.beginPath(); c.arc(0, -4, 5, 0, TAU); c.fill(); }); c.restore();
  const h = (len, w, a) => ink(c, [[X - Math.sin(a) * 8, Y + Math.cos(a) * 8], [X, Y], [X + Math.sin(a) * len * .6, Y - Math.cos(a) * len * .6], [X + Math.sin(a) * len, Y - Math.cos(a) * len]], w, '#3c2c25');
  h(25, 6.5, (11 + m / 60) * TAU / 12); h(37, 4.8, m / 60 * TAU); c.fillStyle = '#d9b878'; c.beginPath(); c.arc(X, Y, 3.8, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
}
function calPage(c, d, my, a = 1) {
  c.save(); c.globalAlpha = a; c.fillStyle = '#fcf6ea'; c.fillRect(214, 296, 96, 88); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#904e49'; c.font = '500 50px "Cormorant Garamond",serif'; c.fillText(d, 262, 345); c.fillStyle = '#4c5f50'; c.font = '500 13.5px "Cormorant Garamond",serif'; c.fillText(my, 262, 366); c.strokeStyle = '#d9b878'; c.lineWidth = 1; c.beginPath(); c.moveTo(242, 373); c.quadraticCurveTo(262, 376, 282, 373); c.stroke(); c.restore();
}
function calendar(c, f) {
  ink(c, [[262, 213], [248, 226], [230, 237]], 2.6); ink(c, [[262, 213], [276, 226], [294, 237]], 2.6); c.fillStyle = '#d9b878'; c.beginPath(); c.arc(262, 212, 4, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
  const sh = new Path2D('M211 237Q262 234 313 237Q315 310 312 387Q262 390 212 387Q209 310 211 237Z'); paint(c, sh, '#fcf6ea', INK, 2.4);
  c.save(); c.beginPath(); c.rect(213, 238, 98, 55); c.clip(); c.fillStyle = lin(c, 0, 238, 0, 293, '#3b5168', '#8d9dac', '#e3cbb6'); c.fillRect(210, 236, 104, 58); c.fillStyle = '#fff3d2'; c.beginPath(); c.arc(292, 251, 6, 0, TAU); c.fill(); c.fillStyle = '#c4ced8'; c.fill(blob([[200, 300], [212, 276], [236, 262], [262, 278], [288, 268], [320, 282], [320, 300]])); c.fillStyle = '#f7f5ef'; c.fill(blob([[200, 304], [214, 286], [246, 280], [280, 288], [320, 282], [320, 304]])); for (const [x, y, q] of [[228, 288, 1], [240, 290, .7], [296, 289, .9]]) { c.fillStyle = '#4d6860'; c.beginPath(); c.moveTo(x, y - 20 * q); c.quadraticCurveTo(x + 3, y - 6, x + 7 * q, y); c.lineTo(x - 7 * q, y); c.quadraticCurveTo(x - 3, y - 6, x, y - 20 * q); c.fill(); } c.restore();
  ink(c, [[212, 294], [262, 295], [312, 294]], 1.6); for (const x of [224, 243, 262, 281, 300]) ink(c, [[x, 230], [x, 236], [x, 242]], 2.8, '#8d6245');
  if (f < 1) calPage(c, '31', 'December 2026');
  if (f > 0) {
    calPage(c, '1', 'January 2027');
    if (f < 1) { const s = Math.cos(f * Math.PI * .92); c.save(); c.translate(0, 296); c.transform(1, 0, (1 - s) * -.12, s, 0, 0); c.translate(0, -296); if (s > 0) calPage(c, '31', 'December 2026', 1); else { c.fillStyle = '#eadfc9'; c.fillRect(214, 296, 96, 87); } c.fillStyle = `rgba(80,50,35,${.28 * Math.sin(f * Math.PI)})`; c.fillRect(214, 296, 96, 87); c.restore(); }
  }
}
function curtains(c, t) {
  const w = RM ? 0 : Math.sin(t * .7) * 5 + Math.sin(t * 1.13) * 2.5;
  for (const s of [-1, 1]) at(c, s < 0 ? 350 : 850, 146, 0, [s * .8, 1], () => { // outer edge at +x
    const p = blob([[-46, 0], [36, 0], [38, 200], [34, 400], [30 + w * .3, 520], [44 + w, 700], [6 + w, 712], [-30 + w, 706], [-6 + w * .4, 520], [-24, 380], [-44, 190]]);
    paint(c, p, lin(c, -50, 0, 44, 0, '#f8efdd', '#eadbbf', '#f4e8d0', '#dcc9a8'), INK, 2.4);
    c.save(); c.clip(p); for (const x of [-26, -6, 14]) ink(c, [[x, 0], [x + 4, 220], [lerp(x, 12, .7), 500], [x + 10 + w, 716]], 4, '#b99a74', .5); c.restore();
    paint(c, tube([[-14, 505], [12, 514], [38, 505]], [15, 17, 15]), '#93a28b', INK, 2);
  });
  paint(c, tube([[304, 146], [600, 142], [896, 146]], [13, 13, 13]), '#8d6245', INK, 2.4);
  for (const x of [300, 900]) { c.beginPath(); c.arc(x, 146, 11, 0, TAU); c.fillStyle = '#d9b878'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); }
}
function fairy(c, t, b = 1) {
  for (let i = 0; i < 24; i++) {
    const y = 1034 - i * 13.6, w = 98 * (1 - i / 27), x = 975 + Math.sin(i * 2.35) * w, g = (.62 + .38 * Math.sin(t * 1.1 + i * 1.9)) * b;
    c.globalAlpha = clamp(g * .55); c.fillStyle = rad(c, x, y, 22, '#ffd87f', 'rgba(255,206,110,.35)', 'rgba(255,206,110,0)'); c.fillRect(x - 22, y - 22, 44, 44);
    c.globalAlpha = 1; c.fillStyle = '#fff1c4'; c.beginPath(); c.ellipse(x, y, 3.6, 4.8, 0, 0, TAU); c.fill(); c.strokeStyle = '#b88b45'; c.lineWidth = 1; c.stroke();
  }
}
/* o: snow time t, fw (seconds of fireworks, <0 none), mins, cal, glow */
function room(c, t, o = {}) {
  img(c, 'sky', 280, 100, 700, 583);
  let lit = 0; if (o.fw >= 0) lit = fireworks(c, o.fw, o.gap, o.area, o.size);
  img(c, 'village', 205, 455, 800, 427);
  if (lit) { c.globalAlpha = lit * .22; c.fillStyle = '#ffdc9c'; c.fillRect(320, 560, 560, 250); c.globalAlpha = 1; }
  snow(c, t, 325, 170, 550, 650, 46, 1);
  if (o.flake) o.flake();
  c.drawImage(I.room, 0, 0, 1500, 40, 0, -420, 1200, 422); img(c, 'room', 0, 0, 1200, 1800);
  calendar(c, o.cal || 0); clockHands(c, o.mins == null ? 20 : o.mins); curtains(c, t); fairy(c, t, o.glow || 1);
  if (lit) { c.save(); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = lit * .5; c.fillStyle = rad(c, 600, 500, 800, '#ffe2ad', 'rgba(255,214,150,.4)', 'rgba(255,214,150,0)'); c.fillRect(0, 0, 1200, 1800); c.restore(); }
}
function lampGlow(c, t) {
  const g = .92 + .08 * Math.sin(t * 1.7); c.save(); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = g; c.fillStyle = rad(c, 258, 1030, 520, 'rgba(255,214,128,.95)', 'rgba(255,196,104,.45)', 'rgba(255,190,100,0)'); c.fillRect(-300, 480, 1100, 1000); c.restore();
}
function steam(c, x, y, t, s = 1) {
  for (let i = 0; i < 3; i++) {
    const u = RM ? .4 : ((t * .28 + i / 3) % 1), h = 90 * s, a = Math.sin(u * Math.PI) * .6, w = q => Math.sin(q * 4 + t * 1.3 + i * 2) * 9 * s * (q + .2), bx = x + (i - 1) * 11 * s, by = y - u * 46 * s;
    ink(c, [[bx, by], [bx + w(.35), by - h * .3], [bx + w(.7), by - h * .62], [bx + w(1), by - h]], 7 * s, '#fffaf0', a);
  }
}
function shadow(c, x, y, rx, ry, a = .28) { c.save(); c.translate(x, y); c.scale(1, ry / rx); c.fillStyle = rad(c, 0, 0, rx, `rgba(70,42,28,${a})`, `rgba(70,42,28,${a * .6})`, 'rgba(70,42,28,0)'); c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore(); }
function miniEnv(c, w = 130, ribbon = 1) { // little envelope, centred
  const h = w * .66; c.save(); c.scale(w / 130, w / 130);
  paint(c, blob([[-64, -42], [0, -43], [64, -42], [65, 0], [64, 42], [0, 43], [-64, 42], [-65, 0]], 4), '#fbf2df', INK, 2.4);
  ink(c, [[-62, 40], [-20, 2], [0, -6]], 2, '#b99a74'); ink(c, [[62, 40], [20, 2], [0, -6]], 2, '#b99a74');
  paint(c, blob([[-63, -41], [63, -41], [6, 12], [0, 15], [-6, 12]], 3), '#f6ead2', INK, 2.2);
  if (ribbon > 0) { c.globalAlpha *= clamp(ribbon * 2); paint(c, tube([[-65, 6], [0, 9], [65, 6]], [11, 11, 11]), '#405648', '#26352c', 1.5); bow(c, 0, 8, .3, ribbon); c.fillStyle = '#904e49'; c.beginPath(); c.arc(0, 9, 9, 0, TAU); c.fill(); c.strokeStyle = '#5e2c2a'; c.lineWidth = 1.6; c.stroke(); }
  c.restore();
}
function bow(c, x, y, s, k, w = 0) { // k 1 = tied, 0 = undone
  at(c, x, y, 0, s, () => {
    for (const d of [-1, 1]) at(c, 0, 0, 0, [d, 1], () => {
      paint(c, tube([[4, 6], [26 + 14 * (1 - k), 44], [42 + w * d + 40 * (1 - k), 88 + 26 * (1 - k)], [70 + w * d + 50 * (1 - k), 134 + 50 * (1 - k)]], [18, 26, 28, 30]), '#4a6353', '#26352c', 2.2);
      if (k > .04) { const L = 150 * k, H = 58 * k; paint(c, blob([[2, 0], [L * .45, -H], [L * .92, -H * .9], [L, 4], [L * .85, H * .62], [L * .4, H * .5]]), lin(c, 0, 0, L, 0, '#33463a', '#4f6a59', '#3b5144'), '#26352c', 2.2); ink(c, [[8, 0], [L * .4, -H * .25], [L * .78, -H * .2]], 5, '#26352c', .55); ink(c, [[L * .5, -H * .7], [L * .82, -H * .62], [L * .9, -H * .2]], 3, '#8ba392', .7); }
    });
  });
}

/* arms: [wristX, wristY, handAngle, pose, flip, bend, extra] */
function woman(c, x, y, s, p, o) {
  p.breath = Math.sin(o.t * 1.6); if (p.sway == null) p.sway = Math.sin(o.t * .9) * .35;
  at(c, x, y, p.lean || 0, s, () => {
    R.hairBack(c, p); if (o.lower === 'skirt') R.skirt(c, p); if (o.lower === 'lap') R.lap(c, p); R.torso(c, p); if (o.mid) o.mid();
    for (const d of ['L', 'R']) if (o[d]) { const a = o[d]; R.sleeve(c, d === 'L' ? -1 : 1, a[0], a[1], a[5]); if (!o.handsLast) R.hand(c, a[0], a[1], a[2], a[3], a[4] || 1, a[6] || 0); }
    R.head(c, p);
    if (o.over) o.over();
    if (o.handsLast) for (const d of ['L', 'R']) if (o[d] && o[d][3]) { const a = o[d]; R.hand(c, a[0], a[1], a[2], a[3], a[4] || 1, a[6] || 0); }
  });
}
const catIdle = (t, s = 0) => ({ breath: Math.sin(t * 2.1), tail: Math.sin(t * 1.2 + s), earL: twitch(t, s + 1), earR: twitch(t, s + 6), blink: blinkAt(t, s, .5, 5), whisk: Math.sin(t * 2.3) });

/* blurred shadows are painted once and reused, which keeps phones cool */
const SH = {};
function castShadow(c, n, x, y, w, h, blur = 24, off = 12, a = .38) {
  if (!SH[n]) { const k = .5, m = 80, q = document.createElement('canvas'); q.width = (w + m * 2) * k; q.height = (h + m * 2) * k; const g = q.getContext('2d'); g.scale(k, k); g.shadowColor = `rgba(76,46,28,${a})`; g.shadowBlur = blur * k; g.shadowOffsetX = 5000 * k; g.shadowOffsetY = off * k; if (I[n]) g.drawImage(I[n], m - 5000, m, w, h); else g.fillRect(m - 5000, m, w, h); SH[n] = { q, m, w, h }; }
  const s = SH[n], kx = w / s.w, ky = h / s.h; c.drawImage(s.q, x - s.m * kx, y - s.m * ky, (s.w + s.m * 2) * kx, (s.h + s.m * 2) * ky);
}

/* ================= scene 1: the envelope ================= */
function ribbonBand(c, k) { // k 1 tied -> 0 slid away
  if (k <= 0) return; const g = (1 - k) * 640;
  c.save(); c.beginPath(); c.rect(288, 700, 624, 260); c.clip(); c.globalAlpha = clamp(k * 3);
  for (const d of [-1, 1]) { const x0 = 600 + d * g * .2, x1 = 600 + d * (312 + g); paint(c, tube([[x0, 831 + (1 - k) * 50], [lerp(x0, x1, .5), 834 + (1 - k) * 70], [x1, 830 + (1 - k) * 40]], [25, 25, 25]), '#405648', '#26352c', 2.2); ink(c, [[x0, 826 + (1 - k) * 50], [lerp(x0, x1, .5), 828 + (1 - k) * 70], [x1, 825 + (1 - k) * 40]], 3, '#8ba392', .6); }
  c.restore();
}
function envelope(c, t, o) { // o = seconds since tap, or -1
  const L = (t % 15), pk = o >= 0 ? 0 : 1;
  const ear = K(L, [.9, 0, 1.7, .3, 2.3, .3, 2.9, 1, 5.7, 1, 6.15, 0]) * pk, push = pulse(L, 3.7, 4.2, 4.5, 5) * pk, wig = L > 6 && L < 7.2 ? Math.sin((L - 6) * 19) * (7.2 - L) * .018 * pk : 0;
  const drop = o >= 0 ? seg(o, 3.5, 5.2, ease) : 0, z = 1 + push * .045;
  if (ear > .01) at(c, 712, lerp(716, 549, outBack(clamp(ear))), .06, 1, () => R.catHead(c, { pitch: .15, look: [K(L, [3, 0, 3.4, -.5, 3.8, 0]), .4 * push], blink: Math.max(blinkAt(L, .4, .24, 2.2), 1 - seg(L, 2.9, 3.2)), earL: twitch(L, 2) + Math.sin(L * 9) * .3 * pulse(L, 1.6, 1.7, 2.1, 2.2), earR: twitch(L, 3) }));
  c.save(); c.translate(600, 800 + drop * 520); c.rotate(wig - .012); c.scale(z, z); c.translate(-600, -800); c.globalAlpha = 1 - seg(o, 4.3, 5.3) * (o >= 0);
  shadow(c, 604, 1022, 350, 34, .30); castShadow(c, 'env-back', 260, 560, 680, 480, 34, 16, .4); img(c, 'env-back', 260, 560, 680, 480);
  const f = o >= 0 ? K(o, [1.7, 1, 2.75, -1], ease) : 1;
  if (f < 0) { c.save(); c.translate(260, 582); c.scale(1, f); c.drawImage(I['flap-in'], 0, -14, 680, 300); c.fillStyle = `rgba(90,60,40,${.16 * (1 + f)})`; c.restore(); }
  if (o >= 0) return { flap: f, rest() { envFront(c, t, o, f); c.restore(); }, drop };
  envFront(c, t, o, f); c.restore();
  const paw = pulse(L, 3.2, 3.65, 5.3, 5.7) * pk;
  if (paw > .01) { c.save(); c.beginPath(); c.rect(500, 578 - push * 10 - paw * 14, 200, 200); c.clip(); at(c, 588, 556 + paw * 26 - push * 6, .08, 1.12, () => { paint(c, tube([[2, -8], [3, 12], [0, 34 + push * 9]], [42, 40, 42], 8, false, true), rad(c, -4, 18, 40, '#443b38', '#2c2726'), '#171413', 2.2); const y = 36 + push * 9; ink(c, [[-7, y + 3], [-7, y + 15]], 2.2, '#7a6a63'); ink(c, [[6, y + 3], [6, y + 15]], 2.2, '#7a6a63'); }); c.restore(); }
}
function envFront(c, t, o, f) {
  img(c, 'env-front', 260, 560, 680, 480);
  if (f >= 0) { c.save(); c.translate(260, 582); c.scale(1, f); castShadow(c, 'flap', 0, -14, 680, 300, 14, 6, .4); c.drawImage(I.flap, 0, -14, 680, 300); c.restore(); }
  const un = o >= 0 ? 1 - seg(o, .1, .95) : 1, rb = o >= 0 ? 1 - seg(o, .55, 1.6) : 1;
  ribbonBand(c, rb); if (rb > 0) { c.save(); c.globalAlpha *= clamp(rb * 2.5); bow(c, 600, 832 + (1 - rb) * 90, 1, un, RM ? 0 : Math.sin(t * 1.3) * 2); c.restore(); }
  const s = o >= 0 ? seg(o, .75, 1.7) : 0;
  if (s < 1) { c.save(); c.globalAlpha *= 1 - seg(s, .55, 1); at(c, 600 + s * 70, 832 - Math.sin(s * Math.PI * .8) * 90 + s * 90, s * .9, 1 + s * .25, () => { castShadow(c, 'seal', -68, -68 + s * 14, 136, 136, 10, 5, .5); img(c, 'seal', -68, -68, 136, 136); }); c.restore(); }
}
let dprK = 1;
const grow12 = c => { c.translate(600, 800); c.scale(1.2, 1.2); c.translate(-600, -800); };
function sceneEnv(c, v, t) {
  paperFill(c, v); c.save(); grow12(c); envelope(c, t, -1);
  // handwritten arrow toward the seal
  const a = seg(t, 1.6, 2.6), b = RM ? 0 : Math.sin(t * 2.4) * 5;
  if (a > 0) { c.save(); c.globalAlpha = a * .9; const P = [[806, 1082], [828, 1010 + b * .3], [798, 932 + b * .6], [700, 878 + b]]; ink(c, P, 5.5, '#63483c'); ink(c, [[732, 872 + b], [714, 872 + b], [698, 877 + b]], 5, '#63483c'); ink(c, [[698, 877 + b], [709, 893 + b], [716, 908 + b]], 5, '#63483c'); c.restore(); }
  c.restore();
}
function sceneOpen(c, v, t) {
  paperFill(c, v); c.save(); grow12(c); const e = envelope(c, 0, t);
  const rise = seg(t, 2.7, 3.9, ease), grow = seg(t, 3.8, 5.9, ease);
  // the postcard: a window that grows until it becomes the scene
  const card = () => {
    const w = lerp(660, v.vw + 20, grow), h = lerp(470, v.vh + 20, grow), cx = lerp(600, v.left + v.vw / 2, grow), cy = lerp(lerp(800, 560, rise), v.top + v.vh / 2, grow), b = 18 * (1 - grow);
    if (grow < .97) castShadow(c, 'card', cx - w / 2, cy - h / 2, w, h, 24, 8, .4); c.fillStyle = '#fffaf0'; c.fillRect(cx - w / 2, cy - h / 2, w, h);
    c.save(); c.beginPath(); c.rect(cx - w / 2 + b, cy - h / 2 + b, w - 2 * b, h - 2 * b); c.clip();
    const k = Math.max(w / v.vw, h / v.vh), fy = lerp(860, v.top + v.vh / 2, grow);
    c.translate(cx, cy); c.scale(k, k); c.translate(-600, -fy); scene2art(c, v, 0, 1 - grow < .02 ? 1 : grow);
    c.restore(); if (grow < 1) { c.strokeStyle = `rgba(217,184,120,${1 - grow})`; c.lineWidth = 2; c.strokeRect(cx - w / 2 + b, cy - h / 2 + b, w - 2 * b, h - 2 * b); }
  };
  const flat = () => { c.save(); c.translate(600, 800); c.scale(1 / 1.2, 1 / 1.2); c.translate(-600, -800); card(); c.restore(); };
  if (grow <= 0) { if (rise > 0) flat(); e.rest(); c.restore(); } else { e.rest(); c.restore(); card(); }
}

/* ================= scene 2: the last evening ================= */
function letterOnDesk(c, prog, fold) { // fold 0..1..2
  const h = lerp(74, 26, clamp(fold)) , y = 1128 + clamp(fold) * 24; if (fold > 1.6) return;
  const p = blob([[438, y], [612, y], [632, y + h], [414, y + h]], 2); shadow(c, 524, y + h, 130, 10, .25);
  const q = new Path2D(`M438 ${y}Q524 ${y - 3} 612 ${y}L${632} ${y + h}Q524 ${y + h + 4} 414 ${y + h}Z`); paint(c, q, '#fffaf0', INK, 2.2);
  if (fold < .1) for (let i = 0; i < 5; i++) { const u = clamp(prog * 5 - i); if (u > 0) { const yy = y + 13 + i * 12.5, x0 = 446 - i * 2.6, L = (i === 4 ? 80 : 150) + i * 4; const P = []; for (let k = 0; k <= 14; k++) { const s = k / 14 * u; P.push([x0 + L * s, yy + Math.sin(k * 2.1 + i) * 2.2]); } ink(c, P, 2.4, '#63483c', .8); } }
  else ink(c, [[430, y + h * .6], [524, y + h * .7], [620, y + h * .6]], 2, '#b99a74', .8);
}
function deskSet(c, t, W, cat, extra) {
  woman(c, 520, 780, .95, Object.assign({}, W.p), { t });
  img(c, 'desk', 0, 970, 1200, 480); extra.under && extra.under();
  img(c, 'blanket', 672, 1100, 350, 158);
  img(c, 'shade', 148, 925, 220, 150); lampGlow(c, t); steam(c, 384, 1128, t, .9);
  // arms rest on the desk, in front of it
  const p = Object.assign({}, W.p); p.breath = Math.sin(t * 1.6); if (p.sway == null) p.sway = Math.sin(t * .9) * .35;
  at(c, 520, 780, 0, .95, () => { R.sleeve(c, -1, W.L[0], W.L[1]); R.sleeve(c, 1, W.R[0], W.R[1]); R.head(c, p); });
  extra.mid && extra.mid();
  at(c, 520, 780, 0, .95, () => { R.hand(c, W.L[0], W.L[1], W.L[2], W.L[3], W.L[4]); if (W.pen) { const [x, y] = W.R; ink(c, [[x - 26, y + 56], [x + 12, y - 6], [x + 34, y - 52]], 8, '#904e49'); ink(c, [[x - 26, y + 56], [x - 20, y + 46], [x - 17, y + 41]], 5, '#3c2c25'); } R.hand(c, W.R[0], W.R[1], W.R[2], W.R[3], W.R[4]); });
  shadow(c, 846, 1186, 140, 16, .35); at(c, 840, 1186, 0, .9, () => R.catDesk(c, cat));
  extra.over && extra.over();
}
function scene2art(c, v, t, fr = 1) {
  c.save(); const z = 1 + .045 * seg(t, 0, 12.6, x => x); cam(c, lerp(600, 610, seg(t, 6, 12)), 760 + 20 * seg(t, 6, 12), z);
  room(c, t, { mins: 20 });
  const rest = pulse(t, 3.1, 3.7, 4.9, 5.5), see = seg(t, 8.9, 9.7), wr = t < 8.8 ? 1 - rest : 0;
  const prog = clamp((K(t, [0, .28, 3.2, .55, 5.2, .55, 8.8, .9], x => x)));
  const row = clamp(prog * 5 % 1), wob = wr * Math.sin(t * 15) * 3.2;
  const W = {
    p: { pitch: lerp(lerp(.75, .1, rest), .35, see), yaw: lerp(lerp(-.05, -.35, rest), .75, see), tilt: K(t, [0, -.03, 3.1, .03, 4, -.09, 5.5, .02, 8.9, .02, 9.8, .13]), smile: lerp(.45 + rest * .35, .8, see), look: [lerp(rest * -.4, .7, see), lerp(lerp(.8, -.2, rest), .75, see)], blink: Math.max(blinkAt(t, 1), lerp(lerp(.42, 0, rest), .12, see)), brow: see * .5 + rest * .3, sway: Math.sin(t * .9) * .35 + rest * -.4 + see * .5 },
    L: [-100, 366, .35, 'r', 1], R: [lerp(-14, 66, row) + wob, 340 + Math.floor(prog * 5) * 7 + wr * Math.cos(t * 19) * 2.5 - rest * 16, 2.5, 'pen', -1], pen: 1
  };
  const wake = seg(t, 5.2, 6), up = seg(t, 5.7, 6.6), st = pulse(t, 6.7, 7.5, 7.9, 8.5), re = seg(t, 9, 9.9);
  const id = catIdle(t, 2);
  const cat = Object.assign(id, { blink: Math.max(1 - wake + pulse(t, 5.7, 5.8, 5.9, 6.05), st, id.blink * wake), up, stretch: st, reach: re, breath: Math.sin(t * 1.9) * (1 - up * .5), mouth: pulse(t, 6.8, 7.2, 7.5, 7.9), yaw: K(t, [6, 0, 6.6, -.4, 8.6, -.4, 9.2, -.75]), pitch: K(t, [8.6, 0, 9.4, .5, 10.4, .2, 11, -.4]), look: [-.5 * up, K(t, [8.6, 0, 9.4, .5, 10.6, -.6])], tilt: K(t, [10.4, 0, 11, -.14]), bell: Math.sin(t * 12) * pulse(t, 5.7, 5.9, 6.1, 6.8) * .8 });
  deskSet(c, t, W, cat, { under: () => letterOnDesk(c, prog, 0) });
  c.restore(); c.save(); c.globalAlpha = fr; frame(c, v); c.restore();
}
/* ================= scene 3: the delivery ================= */
function scene3a(c, v, t) {
  c.save(); cam(c, 640, 800, 1.045 + .07 * seg(t, 0, 4.6));
  room(c, t + 13, { mins: 24 });
  const f1 = seg(t, .5, 1.3), f2 = seg(t, 1.4, 2), rib = seg(t, 2, 2.9), take = seg(t, 3.5, 3.95), sn = pulse(t, 2.7, 3.1, 3.35, 3.55), lift = seg(t, 3.95, 4.5);
  const fold = f1 + f2, u = Math.sin(clamp(rib) * Math.PI * 3) * 14 * (rib < 1 ? 1 : 0), away = seg(t, 3, 3.5);
  const W = { p: { pitch: lerp(.75, .4, away), yaw: lerp(0, .7, away), tilt: lerp(.02, .12, away), smile: lerp(.6, .9, seg(t, 3.7, 4)), look: [lerp(0, .6, away), .7], blink: Math.max(blinkAt(t, 2), .35 * (1 - away)), brow: away * .5 },
    L: [lerp(-96, -62, fold / 2) - u - away * 30, 356 - Math.sin(f1 * Math.PI) * 26, .3, 'r', 1], R: [lerp(100, 72, fold / 2) + u + away * 6, 356 - Math.sin(f2 * Math.PI) * 26, 2.8, 'r', -1] };
  const id = catIdle(t, 4), hx = K(t, [2.4, 0, 3, -76, 3.5, -92, 3.95, -92, 4.5, -10]), hy = K(t, [2.4, 0, 3, 34, 3.2, 26, 3.35, 36, 3.6, 40, 3.95, 40, 4.5, -8]);
  const env = c => { at(c, 0, 34, .05, 1, () => miniEnv(c, 136, 1)); };
  const cat = Object.assign(id, { up: 1, hx, hy, yaw: K(t, [0, -.6, 2.4, -.6, 3, -.3, 4, 0]), pitch: K(t, [2.3, .2, 3, .7, 4, .5, 4.5, 0]), look: [-.5 * (1 - lift), .7 * (1 - lift)], whisk: sn * Math.sin(t * 40) * 1.6, tilt: K(t, [2.3, 0, 2.9, -.12, 4, 0]), bell: Math.sin(t * 13) * (sn + lift * (1 - lift) * 3) * .7, hold: take >= 1 ? env : null });
  deskSet(c, t + 13, W, cat, { under: () => letterOnDesk(c, 1, fold), mid: () => { if (fold > 1.3 && take < 1) at(c, 524, 1160, 0, seg(t, 1.8, 2.1), () => { shadow(c, 0, 34, 80, 10); at(c, 0, 0, 0, [1, .8], () => miniEnv(c, 118, rib)); }); } });
  c.restore(); frame(c, v);
}
function sittingWoman(t, o = {}) {
  const pet = o.pet == null ? 1 : o.pet, st = Math.sin(t * 1.1);
  const wx = lerp(120, 214 + st * 5, pet), wy = lerp(322, 6 + (o.petY || 0) + Math.abs(st) * 4, pet);
  return { p: Object.assign({ pitch: .1, yaw: .4, tilt: .1, smile: .75, look: [.4, .2], blink: blinkAt(t, 1) }, o.p || {}), L: [-34, 330, .35, 'r', 1], R: [wx, wy, lerp(2.6, .12, pet), pet > .5 ? 'pet' : 'r', pet > .5 ? 1 : -1, pet > .02 ? -1 : 1, st * 2] };
}
function cushion(c, x = 725, y = 1036) { paint(c, blob([[x - 126, y - 8], [x - 100, y - 30], [x, y - 36], [x + 104, y - 30], [x + 128, y - 6], [x + 104, y + 18], [x, y + 24], [x - 104, y + 18]]), lin(c, 0, y - 30, 0, y + 24, '#dfb3a6', '#c08e81'), INK, 2.6); ink(c, [[x - 118, y - 4], [x, y + 6], [x + 120, y - 4]], 3, '#f5e2d4', .7); }
function scene3b(c, v, t) { // t from 0
  const go = K(t, [.2, 0, 2.2, .46, 3.7, .46, 5.3, 1], x => x), mv = pulse(t, .1, .5, 2, 2.35) + pulse(t, 3.6, 3.9, 5.1, 5.4), see = pulse(t, 2.2, 2.7, 3.2, 3.55), put = seg(t, 5.4, 6.1), z = seg(t, 6.2, 7.5, ease);
  const s = lerp(.56, 1.12, go), x = lerp(668, 600, go), y = lerp(1330, 1500, go);
  const phase = go * 19;
  c.save(); if (z > 0 && !RM) { const zz = 1 + z * 4.5; c.translate(600, lerp(1440, v.top + v.vh / 2, z)); c.scale(zz, zz); c.translate(-600, -1440); }
  c.save(); cam(c, 600, 760, 1.02);
  const ft = clamp((t - 1.5) / 2.6), flake = () => { if (ft > 0 && ft < 1) at(c, 770 + Math.sin(ft * 9) * 26, lerp(230, 760, ft), ft * 3, 1, () => { c.strokeStyle = '#fffdf6'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -18); c.moveTo(-5, -14); c.lineTo(0, -9); c.lineTo(5, -14); c.stroke(); } c.globalAlpha = .4; c.fillStyle = rad(c, 0, 0, 34, '#fff', 'rgba(255,255,255,0)'); c.fillRect(-34, -34, 68, 68); }); };
  room(c, t + 20, { mins: 30, flake });
  img(c, 'bench', 0, 920, 1200, 400);
  const W = sittingWoman(t, { pet: 0, p: { yaw: lerp(.25, .05, go), pitch: lerp(.7, .85, go), look: [.1, .8], smile: .7 + see * .2, blink: Math.max(.2, blinkAt(t, 3)), tilt: .06 } });
  woman(c, 470, 760, .82, W.p, { t, lower: 'lap', L: W.L, R: [44, 336, 2.7, 'r', -1] });
  c.restore(); frame(c, v);
  shadow(c, x, y + 2, 120 * s, 20 * s, .32);
  const hold = c => at(c, 0, 34, Math.sin(phase) * .07 * mv, 1, () => miniEnv(c, 142));
  at(c, x, y, 0, s, () => R.catWalk(c, Object.assign(catIdle(t, 3), { time: t, phase, stride: mv, yaw: see * .95, pitch: lerp(-see * .9, .7, put) * (put > 0 || see > 0 ? 1 : 0), look: [see * .7, lerp(-see * .8, -.2, put)], tilt: see * .12, pupil: 1 + see * .45, earL: see * -.4, earR: see * .5, blink: pulse(t, 3.15, 3.22, 3.28, 3.4), hy: Math.sin(put * Math.PI / 2) * 60, bell: mv * Math.sin(phase * 1) * .6, hold: put < 1 ? hold : null })));
  if (put >= 1) at(c, 600, 1440, 0, s, () => { miniEnv(c, 142); });
  c.restore();
  if (z > .35) { c.save(); c.globalAlpha = seg(z, .35, .95); paperFill(c, v); // the envelope opens and becomes the letter
    const f = K(t, [9.7, 1, 10.4, -1], ease), up = seg(t, 10.3, 10.9, ease), g = seg(t, 10.8, 11.6, ease), Y = 880, cw = lerp(610, v.vw + 40, g), ch = lerp(410, v.vh + 40, g), cy = lerp(lerp(Y + 4, Y - 190, up), v.top + v.vh / 2, g), px0 = lerp(600, v.left + v.vw / 2, g);
    const sheet = () => { castShadow(c, 'sheet', px0 - cw / 2, cy - ch / 2, cw, ch, 20, 8, .35); c.save(); c.beginPath(); c.rect(px0 - cw / 2, cy - ch / 2, cw, ch); c.clip(); paperFill(c, v); c.restore(); if (g < .9) { c.strokeStyle = 'rgba(217,184,120,.8)'; c.lineWidth = 2; c.globalAlpha *= 1 - g; c.strokeRect(px0 - cw / 2 + 14, cy - ch / 2 + 14, cw - 28, ch - 28); } };
    c.save(); castShadow(c, 'env-back', 260, Y - 240, 680, 480, 34, 16, .4); img(c, 'env-back', 260, Y - 240, 680, 480);
    if (f < 0) { c.save(); c.translate(260, Y - 218); c.scale(1, f); c.drawImage(I['flap-in'], 0, -14, 680, 300); c.restore(); }
    if (g <= 0 && up > 0) { c.save(); sheet(); c.restore(); }
    img(c, 'env-front', 260, Y - 240, 680, 480); if (f >= 0) { c.save(); c.translate(260, Y - 218); c.scale(1, f); castShadow(c, 'flap', 0, -14, 680, 300, 14, 6, .4); c.drawImage(I.flap, 0, -14, 680, 300); c.globalAlpha *= clamp(f * 3 - 2); img(c, 'seal', 276, 184, 124, 124); c.restore(); }
    c.restore(); if (g > 0) sheet(); c.restore(); }
}

/* ================= scene 5: the first moment ================= */
function scene5(c, v, t) {
  const mins = K(t, [0, 57.6, .7, 57.6, 1.05, 58.4, 1.5, 58.4, 1.85, 59.2, 2.25, 59.2, 2.7, 60], outBack), flip = seg(t, 3.75, 4.75), wide = seg(t, 4.9, 6.5, ease);
  let cx, cy, z;
  if (t < 3.6) { const m = seg(t, 2.95, 3.6, ease); cx = lerp(948, 262, m); cy = lerp(222, 310, m); z = lerp(3.5 + t * .06, 3.5, m) - Math.sin(m * Math.PI) * 1.4; }
  else { cx = lerp(262, 600, wide); cy = lerp(310, 760, wide); z = lerp(3.5, 1.0001, wide); const near = seg(t, 8.2, 9.8) * (1 - seg(t, 15, 16.2)); if (near > 0) { cx = lerp(600, 604, near); cy = lerp(760, 800, near); z = 1.0001 + near * .27; } }
  const fw = t - 5, T = t + 30;
  c.save(); cam(c, cx, cy, z);
  room(c, T, { mins, cal: flip, fw: fw > 0 ? fw : -1, glow: 1 + seg(t, 4.6, 6) * .5, gap: .95 });
  if (wide > .02 || RM) {
    img(c, 'bench', 0, 920, 1200, 400);
    const turn = seg(t, 7.9, 8.7), h = seg(t, 9, 9.9), bw = pulse(t, 10, 10.9, 11.5, 12.3), dn = seg(t, 12.6, 13.4), aw = seg(t, 13.5, 14.1), w = h * (1 - dn);
    const P = { yaw: lerp(lerp(.62, 0, turn), .7, aw), pitch: lerp(lerp(-.45, .05, turn), .3, aw), tilt: lerp(.05, .12, aw) * (turn < 1 ? 1 - turn * .6 : aw + .3), look: [lerp(lerp(.7, 0, turn), .7, aw), lerp(lerp(-.6, 0, turn), .5, aw)], smile: K(t, [7.9, .55, 8.8, .8, 10, .7, 13.6, .7, 14.2, 1]), bow: bw * .95, blink: Math.max(blinkAt(t, .5), bw), happy: Math.max(bw, .25), brow: aw * .6, sway: Math.sin(T * .9) * .35 + bw * .5 - turn * (1 - turn) * 2.4, lean: 0 };
    const hx = 110, wy = lerp(344, 62 + bw * 6, w), wx = lerp(hx, 15, w);
    const o = { t: T, lower: 'skirt', L: [-wx, wy, 1.55, w > .02 ? null : 'r', 1], R: [wx, wy, 1.6, w > .02 ? null : 'r', -1], handsLast: true };
    o.over = () => { if (w > .02 && w < .8) { R.hand(c, -wx, wy, lerp(1.5, -1.2, w), 'r', 1); R.hand(c, wx, wy, lerp(1.6, 4.34, w), 'r', -1); } else if (w >= .8) R.waiHands(c, 0, 58 + bw * 8, bw * .02, (1 - w) * 60); };
    shadow(c, 470, 1352, 130, 14, .35);
    at(c, 470, 655, 0, 1, () => { c.translate(0, bw * 6); c.scale(1, 1 - bw * .012); woman(c, 0, 0, .82, P, o); });
    // the cat studies her, then has a try
    const cw = K(t, [12.2, 0, 12.45, -.12, 13, 1, 14.5, 1, 14.95, 0], soft), wb = t > 13.1 && t < 14.7 ? Math.sin((t - 13.1) * 6.6) * .25 * Math.exp(-(t - 13.1) * .75) : 0;
    const id = catIdle(t, 1), watch = pulse(t, 8.4, 9, 12.1, 12.5);
    cushion(c); at(c, 725, 1026, 0, .8, () => R.catSit(c, Object.assign(id, { wai: clamp(cw, 0, 1), squash: Math.max(0, -cw) * 4 + pulse(t, 14.85, 14.95, 15, 15.25) * .5, lean: wb, tail: id.tail + wb * 7, yaw: lerp(K(t, [6, .3, 8, .3, 8.4, 0]), -.8, watch), pitch: K(t, [6, -.6, 8, -.6, 8.6, -.35, 12.2, -.35, 12.6, 0, 13.1, .25, 14.4, 0]), look: [lerp(0, -.7, watch), watch * -.4], tilt: watch * -.14 - wb * .8, pupil: 1 + pulse(t, 13, 13.3, 14.2, 14.6) * .4, bell: wb * 5, blink: t > 12.5 && t < 13.2 ? 0 : id.blink, hy: cw > 0 ? cw * 9 : 0 })));
  }
  c.restore(); c.save(); c.globalAlpha = RM ? 1 : seg(wide, .3, 1); frame(c, v); c.restore();
}

/* ================= scene 6: final postcard ================= */
const F = { taps: 0, act: null, t0: 0, asleep: false, gift: false, order: [] };
const ACTS = ['slow', 'paw', 'star', 'jump', 'roll', 'hide', 'stretch', 'tilt'], ADUR = { slow: 2.6, paw: 2.6, star: 3, jump: 1.8, roll: 3.6, hide: 3.6, stretch: 2.8, tilt: 2.4, gift: 8.4, wake: 1.4 };
function starShape(c, x, y, r, a = 0, col = '#e6c37a') { at(c, x, y, a, r / 10, () => { const p = new Path2D(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, l = i % 2 ? 4.6 : 10.5 + hash(i) * 1.2; p[i ? 'lineTo' : 'moveTo'](Math.cos(q) * l, Math.sin(q) * l); } p.closePath(); paint(c, p, col, '#9a7336', 1.3); }); }
function giftBox(c, x, y, s, open) {
  at(c, x, y, 0, s, () => {
    const G = (a, b) => lin(c, -50, 0, 50, 0, a, b);
    if (open > 0) { c.globalAlpha = open; c.fillStyle = rad(c, 0, -70, 90, 'rgba(255,224,150,.9)', 'rgba(255,214,130,.35)', 'rgba(255,214,130,0)'); c.fillRect(-90, -160, 180, 180); c.globalAlpha = 1; }
    paint(c, blob([[-44, -62], [0, -64], [44, -62], [42, -4], [0, 0], [-42, -4]], 4), G('#4a6353', '#35493c'), '#26352c', 2.4); paint(c, tube([[0, -62], [0, -30], [0, -2]], [15, 15, 15]), '#d9b878', '#9a7336', 1.6);
    at(c, open * 50, -62 - Math.sin(open * Math.PI * .6) * 46 + open * 40, open * 1.1, 1, () => { paint(c, blob([[-50, -18], [0, -20], [50, -18], [50, 2], [0, 4], [-50, 2]], 4), G('#58745f', '#3e5546'), '#26352c', 2.4); paint(c, tube([[0, -19], [0, -8], [0, 2]], [15, 15, 15]), '#d9b878', '#9a7336', 1.6); for (const d of [-1, 1]) paint(c, blob([[0, -18], [d * 14, -40], [d * 32, -36], [d * 28, -20]]), '#e2c386', '#9a7336', 1.8); paint(c, blob([[-6, -24], [6, -24], [6, -14], [-6, -14]]), '#c79f56', '#9a7336', 1.6); });
  });
}
function finalScene(c, v, t, still) {
  c.save(); const z = 1 + .035 * (1 - seg(t, 0, 5)); cam(c, 600, 760, z);
  const T = t + 46; room(c, T, { mins: 64, cal: 1, fw: still ? 11.5 : t + 2, gap: 1.9, area: [402, 806, 512, 556], size: .62, glow: 1.35 });
  const id = catIdle(t, 5), A = F.act, a = A ? t - F.t0 : 0, D = A ? ADUR[A] : 1, u = clamp(a / D), sl = F.asleep && A !== 'wake';
  let pet = A ? 1 - seg(a, 0, .35) + seg(a, D - .5, D) : 1; if (A === 'gift') pet = 1 - seg(a, 0, .3); if (sl && !A) pet = 1;
  const hi = pulse(t, 6, 6.6, 9.4, 10), CX = 725, CY = 1026;
  const P = { yaw: K(t, [0, .55, 5, .55, 6, .35]) + .12 * Math.sin(t * .33), pitch: lerp(-.12 + .16 * Math.sin(t * .27), .3, A || hi ? .8 : 0), look: [.55, lerp(-.25, .5, A ? 1 : hi)], smile: A ? .95 : .78, blink: Math.max(blinkAt(t, 1), A ? 0 : 0), tilt: .11, brow: .3 };
  const W = sittingWoman(t, { pet, p: P, petY: sl ? 200 : 0 }); if (sl) W.R[0] = lerp(120, 186 + Math.sin(t * 1.1) * 5, pet);
  let behind = null, cat = null, over = null;
  const sit = (p, x = 0, y = 0, r = 0) => () => at(c, CX + x, CY + y, r, .8, () => R.catSit(c, Object.assign({ lean: -.05 * pet }, id, p)));
  const curl = (p = {}) => () => at(c, CX + 4, CY - 2, 0, .86, () => R.catDesk(c, Object.assign({}, id, { blink: 1, breath: Math.sin(t * 1.5), tail: Math.sin(t * .6) * .6 }, p)));
  if (sl && !A) cat = curl();
  else if (!A) cat = sit({ tilt: -.10 * pet + hi * .3, yaw: lerp(-.12, 0, hi), pitch: lerp(-.1, 0, hi), look: [0, hi ? 0 : -.2], pupil: 1 + hi * .3 });
  else if (A === 'wake') cat = a < .8 ? curl({ up: seg(a, .1, .7), blink: 1 - seg(a, .2, .6) }) : sit({ blink: 0, squash: pulse(a, .8, .9, .95, 1.2) * .6 });
  else if (A === 'slow') cat = sit({ blink: Math.max(pulse(a, .3, .9, 1.1, 1.6), pulse(a, 1.7, 2, 2.1, 2.5)), tilt: .06 * Math.sin(u * Math.PI) });
  else if (A === 'paw') { const q = pulse(a, .2, .7, 2, 2.5); cat = sit({ paw: q, wave: Math.sin(a * 11) * q, tilt: -.1 * q, bell: Math.sin(a * 11) * q * .3 }); }
  else if (A === 'star') { const q = pulse(a, .7, 1.05, 2.3, 2.8), sy = lerp(300, 764, seg(a, 0, 1.15, x => x * x)), sx = lerp(860, 752, seg(a, 0, 1.15)); cat = sit({ wai: q, pitch: K(a, [0, -.4, .8, -.8, 1.3, .5, 2.4, .5, 2.8, 0]), look: [.2, K(a, [0, -.7, 1, -.7, 1.4, .8])], squash: -.3 * pulse(a, .8, 1.05, 1.15, 1.4), pupil: 1.4 }); over = () => { if (a < 1.15) { c.globalAlpha = .5; ink(c, [[sx + 40, sy - 130], [sx + 20, sy - 60], [sx + 6, sy - 14]], 7, '#f6dfae'); c.globalAlpha = 1; starShape(c, sx, sy, 21, a * 4); } else { c.globalAlpha = 1 - seg(a, 2.3, 2.8); starShape(c, CX, CY - 142, 22, .1 * Math.sin(a * 5)); c.globalAlpha = 1; } }; }
  else if (A === 'jump') { const cr = pulse(a, 0, .2, .25, .4), j = Math.max(0, Math.sin(clamp((a - .32) / .55) * Math.PI)), ld = pulse(a, .85, .93, .97, 1.3); cat = sit({ squash: cr + ld - j * .5, pupil: 1.4, earL: -j, earR: -j, tail: id.tail + j * 1.4, bell: Math.sin(a * 16) * (1 - u), blink: 0 }, 0, -j * 86); }
  else if (A === 'roll') { const q = pulse(a, .35, .7, D - .65, D - .25); cat = q < .5 ? sit({ lean: -q * .9, squash: q }) : () => at(c, CX + 26, CY + 2, Math.sin(a * 5) * .02, .82 * (.9 + .1 * outBack(clamp((q - .5) * 2))), () => R.catRoll(c, { wig: Math.sin(a * 7), blink: a > 2 ? 0 : 1 })); }
  else if (A === 'hide') { const q = pulse(a, .25, .75, D - .8, D - .3), pk = pulse(a, 1.3, 1.6, 2.4, 2.6); behind = () => { c.save(); c.beginPath(); c.rect(300, 0, 900, 1010); c.clip(); sit({ blink: pk > .5 ? blinkAt(a, 1, .3, 1) : 0, pitch: .2, pupil: 1.4, look: [K(a, [1.5, 0, 1.8, -.8, 2.2, .8, 2.5, 0]), .2] }, 0, q * 268 - pk * 108)(); c.restore(); }; }
  else if (A === 'stretch') { const q = pulse(a, .3, 1, 1.7, 2.4); cat = q < .15 ? sit({ blink: q * 5 }) : () => at(c, CX + 14, CY - 2, 0, .86, () => R.catDesk(c, Object.assign({}, id, { up: 1, stretch: q, blink: q, mouth: q > .8 ? 1 : 0 }))); }
  else if (A === 'tilt') cat = sit({ tilt: K(a, [.1, 0, .6, .38, 1.2, .38, 1.6, -.34, 2, -.34, 2.4, 0]), pupil: 1.35, earR: pulse(a, .5, .7, 1, 1.3) * .8, blink: 0 });
  else if (A === 'gift') {
    const dn = seg(a, .3, .9), up = seg(a, 1.7, 2.5), y = dn * 330 - up * 330, op = seg(a, 3.3, 3.9), cu = seg(a, 7.2, 7.8), gx = lerp(CX, CX + 22, seg(a, 2.6, 3));
    const hold = a < 2.9 ? cc => at(cc, 0, 56, 0, 1.12, () => giftBox(cc, 0, 34, 1, 0)) : null;
    const body = sit({ hold, blink: a < 1 ? 0 : id.blink, pitch: K(a, [2.6, 0, 3, .5, 3.6, .4, 4.2, -.5, 5.6, -.2, 6.6, .3]), look: [0, K(a, [3.6, .6, 4.3, -.7, 5.5, 0])], pupil: 1.35 }, 0, y);
    if (a < 2.45 && dn > .02) behind = () => { c.save(); c.beginPath(); c.rect(300, 0, 900, 1010); c.clip(); body(); c.restore(); };
    else cat = cu > .5 ? curl({ blink: 1 }) : body;
    over = () => {
      if (a > 2.9) { c.globalAlpha = 1 - seg(a, 6.8, 7.5); giftBox(c, CX - 10, CY + 74, .98, op); c.globalAlpha = 1; }
      if (a > 3.4 && a < 7.2) for (let i = 0; i < 13; i++) { const q = clamp((a - 3.4 - i * .07) / 3); if (q <= 0 || q >= 1) continue; const an = -Math.PI / 2 + (hash(i) - .5) * 2, d = 260 * (1 - Math.pow(1 - q, 2.4)); c.globalAlpha = 1 - seg(q, .6, 1); starShape(c, CX - 10 + Math.cos(an) * d * .9, CY + 10 + Math.sin(an) * d + q * q * 90, 8 + hash(i + 4) * 10, q * 3 + i, ['#e6c37a', '#f3dca6', '#d9b878'][i % 3]); c.globalAlpha = 1; }
    };
  }
  if (behind) behind();
  img(c, 'bench', 0, 920, 1200, 400); cushion(c);
  shadow(c, 470, 1352, 110, 12, .32);
  woman(c, 505, 760, .82, W.p, { t: T, lower: 'lap', L: W.L });
  const armR = () => at(c, 505, 760, 0, .82, () => { const q = W.R; R.sleeve(c, 1, q[0], q[1], q[5]); });
  armR(); if (cat) cat(); at(c, 505, 760, 0, .82, () => { const q = W.R; R.hand(c, q[0], q[1], q[2], q[3], q[4], q[6]); });
  if (over) over();
  c.restore(); frame(c, v); finalText(c, v, still ? 99 : t);
}
function finalText(c, v, t) {
  const a = i => seg(t, 1 + i * .9, 2.2 + i * .9); c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.shadowColor = 'rgba(24,36,54,.85)'; c.shadowBlur = 16 * v.k; c.fillStyle = '#fff6e2';
  c.globalAlpha = a(0); c.font = 'italic 500 66px "Cormorant Garamond",serif'; c.fillText('Happy New Year', 600, 282);
  c.globalAlpha = a(1); c.font = '500 112px "Cormorant Garamond",serif'; c.fillStyle = '#f0d294'; c.fillText('2027', 600, 384);
  c.globalAlpha = a(2); c.font = '400 50px Pridi,"Noto Serif Thai",serif'; c.fillStyle = '#fff6e2'; c.fillText('สวัสดีปีใหม่ ๒๕๗๐', 600, 460);
  c.shadowBlur = 0; c.shadowColor = 'transparent'; c.fillStyle = '#4e382f';
  c.globalAlpha = a(4); c.font = '400 48px Pridi,"Noto Serif Thai",serif'; c.fillText('ขอให้ปีนี้เต็มไปด้วย', 600, 1476); c.fillText('วันธรรมดาที่แสนพิเศษนะคะ', 600, 1556);
  c.restore(); signature(c, 512, 1604, 1.02, clamp((t - 6.4) / 2.2), 1);
}

/* ================= signature, hand-drawn strokes ================= */
const SIG = (() => {
  const o = (x, y, r, a0) => { const p = []; for (let i = 0; i <= 7; i++) { const q = a0 + i / 7 * TAU; p.push([x + Math.cos(q) * r, y + Math.sin(q) * r]); } return p; };
  const sh = (P, dx) => P.map(q => [q[0] + dx, q[1]]);
  return [
    sh([...o(13, 31, 5.4, .2), [22, 42], [28, 57], [36, 50], [39, 28], [33, 6], [18, 0], [4, 11]], 0),
    sh([[2, 12], [10, 1], [20, 3], [24, 18], [24, 40], [23, 61]], 50),
    sh([[5, 61], [6, 42], [7, 29], [1, 21], [6, 8], [20, 0], [34, 7], [38, 28], [37, 61]], 84),
    sh([[4, -2], [3, 24], [4, 48], [9, 60], [16, 56], [13, 48], [5, 51]], 150), sh([[4, -2], [3, 24], [4, 48], [9, 60], [16, 56], [13, 48], [5, 51]], 174),
    sh([...o(8, 7, 5.2, 0).slice(0, 8), [12, 22], [14, 42], [17, 60], [23, 42], [28, 20], [33, 42], [38, 60], [43, 34], [46, 0]], 200),
    sh([...o(19, 55, 5.2, -.4), [26, 40], [24, 25], [12, 17], [8, 11], [15, 5], [28, 3]], 254),
    sh([...o(17, 54, 5.4, 0), [25, 40], [26, 18], [18, 2], [7, 3], [0, 13]], 292)
  ].map(P => R.sample(P, false, 8));
})();
const HEART = R.sample([[352, 34], [343, 20], [332, 26], [336, 42], [353, 58], [370, 38], [372, 22], [360, 18], [351, 35]], false, 8);
function signature(c, x, y, s, k, heart) {
  if (k <= 0) return; const all = SIG.concat(heart ? [HEART] : []), n = all.reduce((a, b) => a + b.length, 0); let left = k * n;
  at(c, x, y, -.035, s * .52, () => {
    c.lineCap = c.lineJoin = 'round';
    for (const P of all) { if (left <= 1) break; const m = Math.min(P.length, Math.ceil(left)); c.strokeStyle = P === HEART ? '#a35c55' : '#4f3329'; for (let i = 1; i < m; i++) { c.lineWidth = 5 + Math.sin(i * .21) * 1.1; c.beginPath(); c.moveTo(P[i - 1][0], P[i - 1][1]); c.lineTo(P[i][0], P[i][1]); c.stroke(); } left -= P.length; }
  });
}

/* ================= letter illustrations ================= */
function pic(c, page, W, H, t) {
  const k = Math.max(W / 800, H / 440); c.setTransform(k, 0, 0, k, (W - 800 * k) / 2, (H - 440 * k) / 2); c.clearRect(-400, -400, 1600, 1300); c.save();
  if (page === 0) {
    c.translate(400, 250); c.scale(.92, .92); c.translate(-610, -760); room(c, t, {});
    img(c, 'bench', 0, 920, 1200, 400);
    const br = Math.sin(t * 1.5) * 2, sip = pulse(t % 11, 5, 6, 7.4, 8.4);
    woman(c, 520, 800, .95, { yaw: .22, pitch: lerp(.38, .15, sip), tilt: .1, smile: .62, blink: Math.max(.25, blinkAt(t, 1), sip), happy: sip, look: [.3, .5] }, { t, L: [-44, 148 - sip * 34 + br, -.1, 'hold', 1], R: [46, 148 - sip * 34 + br, Math.PI + .1, 'hold', -1], handsLast: true, over: () => { const y = 138 - sip * 34 + br; paint(c, blob([[-34, y - 30], [0, y - 34], [34, y - 30], [31, y + 16], [18, y + 34], [-18, y + 34], [-31, y + 16]], 5), lin(c, -34, 0, 34, 0, '#fffaf0', '#f1e4cb', '#dcc8a5'), INK, 2.6); c.fillStyle = '#9a6540'; c.beginPath(); c.ellipse(0, y - 29, 30, 6.5, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); ink(c, [[-32, y - 4], [0, y + 3], [32, y - 4]], 4, '#93a28b'); steam(c, 0, y - 36, t, .8); } });
    at(c, 735, 1090, -.06, .92, () => R.catSit(c, Object.assign(catIdle(t, 2), { tilt: -.42, hx: -34, hy: 16, blink: 1, yaw: -.25 })));
  } else {
    img(c, 'sky', -60, -190, 920, 560); img(c, 'village', -110, 4, 1020, 480); snow(c, t, 0, 0, 800, 440, 60, 1.15);
    for (const [x, y] of [[271, 296], [570, 304]]) { const g = .55 + .12 * Math.sin(t * 2 + x); c.globalAlpha = g; c.fillStyle = rad(c, x, y, 66, '#ffdc92', 'rgba(255,214,130,.3)', 'rgba(255,214,130,0)'); c.fillRect(x - 66, y - 66, 132, 132); c.globalAlpha = 1; }
    img(c, 'fence', -60, 300, 920, 260);
    const T = RM ? 9 : t + 6, x = (T * 34) % 1040 - 120, stop = 0; at(c, x, 372, 0, .52, () => R.catSide(c, T * 5.4, t));
    snow(c, t + 40, 0, 0, 800, 440, 14, 2, .9);
  }
  c.restore(); c.globalCompositeOperation = 'destination-in'; c.drawImage(I.mask, 0, 0, 800, 440); c.globalCompositeOperation = 'source-over';
}

/* ================= stage, loop, state ================= */
const stage = $('stage'), cv = $('film'), cx2 = cv.getContext('2d'), fx = $('fx'), fxc = fx.getContext('2d');
let V, S = 'load', t = 0, last = 0, page = 0, pt = 0, wipe = 0, frozen = false; const pics = [$('pic0'), $('pic1')];
const Snd = window.LetterSound;
const sfxDone = new Set(); const cue = (k, time, fn) => { if (t >= time && !sfxDone.has(k)) { sfxDone.add(k); if (t < time + .6) fn(); } };
function px(el, x, y) { const p = toPx(V, x, y); el.style.left = p[0] / dprK2 + 'px'; el.style.top = p[1] / dprK2 + 'px'; }
let dprK2 = 1, quality = 1, slow = .016, slowN = 0;
function resize() {
  const w = innerWidth, h = document.documentElement.clientHeight || innerHeight, H = stage.parentElement.clientHeight || h, a = clamp(w / H, .44, .75), sw = Math.min(w, H * a), sh = Math.min(H, sw / .44);
  stage.style.width = sw + 'px'; stage.style.height = sh + 'px'; document.body.classList.toggle('framed', w / H > .76);
  const d = Math.min(devicePixelRatio || 1, sw > 600 ? 1.6 : 2.25) * quality; dprK2 = d; cv.width = Math.round(sw * d); cv.height = Math.round(sh * d); fx.width = cv.width; fx.height = cv.height; V = makeView(cv.width, cv.height); dprK = V.k;
  const capTop = toPx(V, 0, 1392)[1] / d; $('cap').style.setProperty('--mid', toPx(V, 0, 628)[1] / d + 'px'); $('cap').style.top = capTop + 'px'; $('cap').style.height = sh - capTop - 6 + 'px';
  px($('hello'), 600, 296); px($('open'), 600, 1150); px($('to'), 530, 1000);
  const [a0, b0] = toPx(V, 228, 416), [a1, b1] = toPx(V, 972, 1090), E = $('env').style; E.left = a0 / d + 'px'; E.top = b0 / d + 'px'; E.width = (a1 - a0) / d + 'px'; E.height = (b1 - b0) / d + 'px';
  const [c0, d0] = toPx(V, 610, 715), [c1, d1] = toPx(V, 880, 1070), C = $('cat').style; C.left = c0 / d + 'px'; C.top = d0 / d + 'px'; C.width = (c1 - c0) / d + 'px'; C.height = (d1 - d0) / d + 'px';
  px($('hint'), 778, 1196); px($('note'), 600, 420);
  pics.forEach(p => { const r = p.getBoundingClientRect(), e = p.clientWidth || 300; p.width = Math.round(e * Math.min(d, 2)); p.height = Math.round(p.width * .55); });
}
const ui = () => { document.body.dataset.scene = S; $('skip').hidden = !['open', 's2', 's3', 's5'].includes(S); $('save').hidden = S !== 'final'; $('replay').hidden = S === 'env' || S === 'load'; };
function go(s) { S = s; t = 0; sfxDone.clear(); setCap(''); ui(); if (s === 'final') { $('srfinal').hidden = false; } }
let capNow = '';
function setCap(s, center) { if (s === capNow) return; capNow = s; const el = $('cap'); el.classList.remove('on'); clearTimeout(setCap.h); setCap.h = setTimeout(() => { if (s) { el.firstElementChild.textContent = s; el.classList.toggle('mid', !!center); if (center) { el.style.setProperty('--h', '100%'); } requestAnimationFrame(() => el.classList.add('on')); } }, s ? (el.firstElementChild.textContent ? 420 : 30) : 0); }

function render(c, v) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; base(c, v);
  if (S === 'env') sceneEnv(c, v, t);
  else if (S === 'open') sceneOpen(c, v, t);
  else if (S === 's2') scene2art(c, v, t);
  else if (S === 's3') { if (t < 4.75) scene3a(c, v, t); else scene3b(c, v, t - 4.9); fade(c, v, pulse(t, 4.4, 4.75, 4.75, 5.15)); }
  else if (S === 's5') { scene5(c, v, t); fade(c, v, 1 - seg(t, 0, .8)); fade(c, v, seg(t, 15.7, 16.3)); }
  else if (S === 'final') { finalScene(c, v, t); fade(c, v, 1 - seg(t, 0, 1.1)); }
}
function fade(c, v, a) { if (a <= 0) return; c.save(); c.globalAlpha = a; paperFill(c, v); c.restore(); }
function direct() { // cues and scene changes
  if (S === 'env') { cue('b', 5.8, () => Snd.bell(.3)); $('hello').classList.toggle('on', t > .5); $('open').classList.toggle('on', t > 1.3); $('to').classList.toggle('on', t > .3); }
  else if (S === 'open') { cue('r', .1, Snd.ribbon); cue('w', .85, Snd.seal); cue('f', 1.75, Snd.paper); cue('p', 2.75, Snd.slide); cue('c', 4, () => Snd.chime()); if (t > 6) go('s2'); }
  else if (S === 's2') {
    setCap(t > .7 && t < 3.7 ? 'ก่อนที่ปีนี้จะผ่านไป…' : t > 4.2 && t < 7 ? 'มีบางคำที่อยากบอก' : t > 7.5 && t < 12.1 ? 'และอยากส่งไปพร้อมกับ\nการเริ่มต้นปีใหม่ค่ะ' : '');
    [0, .8, 1.6, 2.4, 5.6, 6.4, 7.2, 8].forEach(q => cue('w' + q, q, Snd.pencil)); cue('b', 5.8, () => Snd.bell(.35)); if (t > 12.6) go('s3');
  } else if (S === 's3') {
    cue('f', .5, Snd.paper); cue('g', 1.4, Snd.paper); cue('r', 2, Snd.ribbon); cue('b', 4, () => Snd.bell(.35));
    const w = t - 4.9; for (let i = 0; i < 20; i++) { const q = i < 9 ? .3 + i * .22 : 3.8 + (i - 9) * .15; if (q < 5.3) cue('s' + i, 4.9 + q, () => { Snd.step(); if (i % 3 === 0) Snd.bell(.12); }); } cue('k', 4.9 + 2.3, () => Snd.chime(.5)); cue('p', 4.9 + 6, Snd.paper);
    if (w > 7) setCap('แด่คนสำคัญคนหนึ่ง\nในปีที่ผ่านมา', true); cue('o', 4.9 + 9.8, Snd.paper); cue('o2', 4.9 + 10.3, Snd.slide); if (w > 9.3) setCap(''); if (w > 11.65) openLetter();
  } else if (S === 's5') { [.75, 1.55, 2.3].forEach((q, i) => cue('k' + i, q, Snd.tick)); cue('m', 2.75, Snd.midnight); cue('f', 3.8, Snd.paper); [5.8, 7, 8, 9.2, 10.4, 11.6, 12.8, 14].forEach(q => cue('x' + q, q, Snd.boom)); cue('b', 13.2, () => Snd.bell(.4)); if (t > 16.3) go('final'); }
  else if (S === 'final') { if (t > 2 && Math.floor(t / 6) !== direct.n) { direct.n = Math.floor(t / 6); if (t < 60) Snd.boom(); } $('hint').classList.toggle('on', t > 9.4 && F.taps < 1); $('cat').hidden = t < 3; if (F.act && t - F.t0 > ADUR[F.act]) { const w = F.act; F.act = null; if (w === 'gift') F.asleep = true; if (w === 'wake') F.asleep = false; } if (F.act === 'gift') { const a = t - F.t0; if (a > 4.3 && !F.gift) { F.gift = true; showNote('ขอบคุณที่เป็นส่วนหนึ่ง\nของเรื่องราวดี ๆ ในปีที่ผ่านมานะคะ', true); } } }
}
function loop(now) {
  requestAnimationFrame(loop); if (S === 'load') return; const raw = (now - last) / 1000 || 0, dt = Math.min(.1, raw); last = now; if (document.hidden || frozen) return;
  if (raw < .5) { slow = slow * .95 + raw * .05; if (slow > .036 && quality > .5 && ++slowN > 45) { quality = Math.max(.5, quality - .17); slowN = 0; slow = .02; resize(); } } // lighter canvas on slower phones
  t += dt; pt += dt; direct();
  if (S === 'letter') drawLetter(); else render(cx2, V);
}

/* ================= the letter ================= */
const pages = [...document.querySelectorAll('.page')];
function openLetter() { go('letter'); $('letter').classList.add('on'); $('letter').setAttribute('aria-hidden', 'false'); $('letter').inert = false; showPage(0); Snd.paper(); }
function closeLetter() { $('letter').classList.remove('on'); $('letter').setAttribute('aria-hidden', 'true'); $('letter').inert = true; }
function showPage(n) {
  pages.forEach((p, i) => { p.classList.toggle('on', i === n); p.classList.toggle('past', i < n); p.classList.remove('ink'); p.inert = i !== n; });
  page = n; pt = 0; const p = pages[n]; p.scrollTop = 0; resize(); void p.offsetWidth; p.classList.add('ink'); $('prev').hidden = n === 0; stamped = false; $('more').classList.remove('on');
}
let stamped = false;
function drawLetter() {
  if (page < 2) pic(pics[page].getContext('2d'), page, pics[page].width, pics[page].height, pt + page * 9);
  const c = fxc, d = dprK2; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fx.width, fx.height); const W = fx.width / d, H = fx.height / d; c.setTransform(d, 0, 0, d, 0, 0);
  const L = (pt + 4) % 17, q = page < 2 ? pulse(L, 9, 9.8, 13, 13.5) : 0; // a shy visitor at the edge of the page
  let hy = 0; if (q > 0) { const h2 = pages[page].querySelector('h2').getBoundingClientRect(); hy = h2.top + h2.height / 2 - stage.getBoundingClientRect().top; }
  if (q > 0) at(c, W + 50 - outBack(q) * 46, hy, -.42, .46, () => R.catHead(c, { look: [-.6, 0], yaw: -.4, blink: blinkAt(L, 0, .4, 2.4), earL: twitch(L, 1) }));
  if (page === 2) {
    const s = $('sig').getBoundingClientRect(), b = stage.getBoundingClientRect(), sx = s.left - b.left, sy = s.top - b.top, k = s.width / 205;
    const st = 7.6; signature(c, sx + 4 * k, sy + 10 * k, k, clamp((pt - st) / 3), 1);
    if (pt > st && pt < st + .1) Snd.pencil(); if (pt > st + 1.4 && pt < st + 1.45) Snd.pencil();
    const a = pt - st - 3.5, X = sx + s.width + 18, Y = sy + 26 * k, reach = pulse(a, 0, .8, 1.15, 1.9);
    if (a > .85) { if (!stamped) { stamped = true; Snd.step(); Snd.bell(.2); } at(c, X, Y, .25, .62, () => { c.globalAlpha = .82; c.fillStyle = '#3a2f2b'; c.fill(blob([[0, -7], [-12, 4], [-8, 14], [0, 11], [8, 14], [12, 4]])); for (const m of [[-15, -8, -.4], [-6, -17, -.1], [6, -17, .1], [15, -8, .4]]) { c.beginPath(); c.ellipse(m[0], m[1], 4.6, 6.4, m[2], 0, TAU); c.fill(); } }); }
    if (reach > .01) { const ex = lerp(W + 40, X + 3, reach), ey = lerp(Y + 120, Y + 1 - (a > .8 && a < 1.15 ? 0 : 7), reach); const ox = W + 90, oy = Y + 128; paint(c, tube([[ox, oy], [lerp(ox, ex, .5) + 8, lerp(oy, ey, .5) + 12], [ex, ey]], [44, 32, 27]), '#2c2726', '#171413', 1.8); ink(c, [[ex - 11, ey - 5], [ex - 4, ey - 3]], 1.8, '#7a6a63'); ink(c, [[ex - 11, ey + 4], [ex - 4, ey + 3]], 1.8, '#7a6a63'); }
    if (a > 2.6) $('more').classList.add('on');
  }
}

/* ================= surprises ================= */
const WISH = ['ขอให้ปีนี้มีเรื่องให้อมยิ้ม\nมากกว่าเรื่องให้กังวลนะคะ', 'ขอให้วันที่เหนื่อย\nมีเรื่องเล็ก ๆ ที่ช่วยเติมพลังใจเสมอ', 'ขอให้มีเวลาได้ทำสิ่งที่รัก\nและได้พักโดยไม่ต้องรู้สึกผิด', 'ขอให้ทุกเช้าเป็นการเริ่มต้นที่ดี\nและทุกคืนจบลงด้วยความสบายใจ', 'ขอให้มีสุขภาพแข็งแรง\nทั้งกายและใจตลอดปีนะคะ', 'ขอให้ได้พบเจอแต่ความใจดี\nในวันที่ต้องการมันมากที่สุด', 'ขอให้ปีนี้มีเวลาให้ตัวเองมากขึ้น\nและมีความสุขกับเรื่องเล็ก ๆ ได้ทุกวัน', 'ขอให้ความสุขเดินทางมาหาท่าน\nบ่อยกว่าที่คาดหวังไว้', 'ขอให้สิ่งดี ๆ ที่เคยมอบให้ผู้อื่น\nย้อนกลับมาในวันที่ท่านต้องการนะคะ', 'ขอให้ทุกวันมีอย่างน้อยหนึ่งเรื่อง\nที่ทำให้รู้สึกว่าวันนี้เป็นวันที่ดี'];
function nextWish() { if (!F.order.length) { F.order = WISH.map((_, i) => i); for (let i = 9; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [F.order[i], F.order[j]] = [F.order[j], F.order[i]]; } if (F.order[9] === F.lastWish) F.order.unshift(F.order.pop()); } return F.lastWish = F.order.pop(); }
function showNote(s, heart) { const n = $('note'); clearTimeout(showNote.h); n.classList.remove('on'); showNote.h = setTimeout(() => { $('noteText').textContent = s; n.classList.toggle('gift', !!heart); n.classList.add('on'); Snd.paper(); showNote.h = setTimeout(hideNote, heart ? 12000 : 9000); }, n.classList.contains('was') ? 260 : 30); n.classList.add('was'); }
function hideNote() { clearTimeout(showNote.h); $('note').classList.remove('on'); }
function tapCat() {
  if (S !== 'final' || (F.act && t - F.t0 < Math.min(1.2, ADUR[F.act])) || F.act === 'gift') return;
  F.taps++; F.t0 = t; hideNote(); Snd.bell(.4);
  if (F.taps === 5) { F.act = 'gift'; F.gift = false; Snd.gift(3.3); return; }
  if (F.asleep) F.act = 'wake'; else F.act = ACTS[(F.taps < 5 ? F.taps - 1 : F.taps - 3) % ACTS.length];
  showNote(WISH[nextWish()]);
}
/* ================= saving ================= */
function postcard(W = 1080, H = 1920) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const v = makeView(W, H), x = c.getContext('2d'), keep = [F.act, F.asleep, dprK]; F.act = null; F.asleep = false; dprK = v.k;
  base(x, v); finalScene(x, v, 20.4, true); x.setTransform(1, 0, 0, 1, 0, 0); [F.act, F.asleep, dprK] = keep;
  x.globalAlpha = .5; x.fillStyle = x.createPattern(I.grain, 'repeat'); x.fillRect(0, 0, W, H); return c;
}
let saved = null, savedURL = '';
async function save() {
  const b = $('save'); b.disabled = true;
  try {
    const c = postcard(); saved = await new Promise(r => c.toBlob(r, 'image/png')); if (savedURL) URL.revokeObjectURL(savedURL); savedURL = URL.createObjectURL(saved);
    $('shot').src = c.toDataURL('image/jpeg', .92); // a data image can be long-pressed inside LINE
    $('saver').classList.add('on'); $('saver').inert = false; $('dl').focus({ preventScroll: true });
  } finally { b.disabled = false; }
}
async function download() {
  const name = 'happy-new-year-2027.png';
  try { if (window.claude && claude.use) { const d = await Promise.race([claude.use('downloads'), new Promise(r => setTimeout(r, 1500))]); if (d) { await d.save({ filename: name, data: saved }); return; } } } catch (e) { return; }
  const file = new File([saved], name, { type: 'image/png' });
  if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = savedURL; a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
/* ================= controls ================= */
function openEnvelope() { if (S !== 'env') return; Snd.start(); ['hello', 'open', 'to'].forEach(i => $(i).classList.remove('on')); $('env').hidden = true; go('open'); }
function replay() {
  hideNote(); closeLetter(); closeSaver(); Object.assign(F, { taps: 0, act: null, t0: 0, asleep: false, gift: false, order: [] }); $('hint').classList.remove('on'); $('cat').hidden = true; $('env').hidden = false; $('srfinal').hidden = true; direct.n = -1; go('env');
}
const closeSaver = () => { $('saver').classList.remove('on'); $('saver').inert = true; };
$('env').onclick = openEnvelope; $('replay').onclick = replay; $('cat').onclick = tapCat; $('note').onclick = hideNote; $('save').onclick = save; $('dl').onclick = download; $('closeSave').onclick = closeSaver;
$('skip').onclick = () => { if (S === 's5') go('final'); else { $('env').hidden = true; openLetter(); } };
$('prev').onclick = () => { if (page > 0) { showPage(page - 1); Snd.paper(); } };
document.querySelectorAll('[data-next]').forEach(b => b.onclick = () => { showPage(page + 1); Snd.paper(); });
$('more').onclick = () => { closeLetter(); go('s5'); };
$('sound').onclick = () => { const on = Snd.toggle(); $('sound').setAttribute('aria-pressed', on); $('sound').classList.toggle('off', !on); };
addEventListener('keydown', e => { if (e.key === 'Escape') { closeSaver(); hideNote(); } if (S === 'letter' && e.key === 'ArrowRight' && page < 2) { showPage(page + 1); } if (S === 'letter' && e.key === 'ArrowLeft' && page) showPage(page - 1); });
document.addEventListener('visibilitychange', () => Snd.pause(document.hidden)); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
/* recipient: read from the address only, shown as plain text, never stored */
let to = ''; try { to = (new URLSearchParams(location.search).get('to') || '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 70); } catch (e) { }
if (to) { const el = $('to'); el.textContent = 'เรียน ' + to + ' ที่เคารพ'; el.hidden = false; if (to.length > 24) el.classList.add('long'); }

Promise.all(NAMES.map(n => new Promise((ok, no) => { const i = I[n] = new Image(); i.onload = ok; i.onerror = () => no(new Error('missing ' + n)); i.src = (window.LETTER_ASSETS && LETTER_ASSETS[n]) || 'assets/' + n + '.webp'; })).concat(
  document.fonts ? [Promise.race([Promise.all(['400 20px Pridi', '400 20px Mali', '400 20px Sarabun', '500 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"'].map(f => document.fonts.load(f, 'กขA๒'))), new Promise(r => setTimeout(r, 4000))])] : [])
).then(() => { resize(); $('sound').classList.remove('off'); S = 'env'; ui(); document.body.classList.add('ready'); requestAnimationFrame(loop); }).catch(e => { document.body.classList.add('failed'); });
/* small hook used by the automated checks */
window.LetterFilm = { go, seek(s, T) { ['hello', 'open', 'to'].forEach(i => $(i).style.visibility = s === 'env' ? '' : 'hidden'); frozen = true; if (s === 'letter') return; S = s; ui(); t = T; render(cx2, V); }, play() { frozen = false; }, state: () => ({ S, t, page, taps: F.taps, act: F.act, asleep: F.asleep }), F, postcard, openLetter, showPage, I, makeView, base, draw: { finalScene, room, woman, sittingWoman, miniEnv, frame, fireworks, burst, catSit: R.catSit, cushion, img, shadow, paperFill } };
})();
