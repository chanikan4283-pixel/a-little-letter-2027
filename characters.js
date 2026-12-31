/* Character rigs. Every body part is an original hand-plotted shape that is
   posed from parameters, so both characters stay identical in every scene. */
(function () {
'use strict';
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (A, B, t) => A.map((p, i) => [lerp(p[0], B[i][0], t), lerp(p[1], B[i][1], t)]);
const INK = '#5a4035';
const SKIN = '#f8dcc6', SKIN_SH = '#eebfa3';
const HAIR = '#3a2923', HAIR_L = '#6d4b3b', HAIR_D = '#281c18';
const KNIT = '#f5ead6', KNIT_SH = '#dcc9ab';
const FUR = '#2c2726', FUR_D = '#1d1a19', FUR_L = '#5e524d';

/* ---------- curve helpers ---------- */
function sample(pts, closed, n = 10) {
  const out = [], L = pts.length, segs = closed ? L : L - 1;
  const g = i => closed ? pts[(i + L) % L] : pts[clamp(i, 0, L - 1)];
  for (let i = 0; i < segs; i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(pts[L - 1].slice(0, 2));
  return out;
}
function poly(P, closed) {
  const p = new Path2D();
  P.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]));
  if (closed) p.closePath();
  return p;
}
const blob = (pts, n) => poly(sample(pts, true, n), true);
const curve = (pts, n) => poly(sample(pts, false, n), false);
function hash(i) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }
/* soft fluffy silhouette: a smooth edge with the odd little tuft */
function fur(pts, amp = 3, step = 7, closed = true) {
  const S = sample(pts, closed, 14), out = []; let acc = 0, k = 0;
  for (let i = 0; i < S.length; i++) {
    const a = S[(i - 1 + S.length) % S.length], b = S[i], c = S[(i + 1) % S.length];
    acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc < step) continue; acc = 0; k++;
    const tx = c[0] - a[0], ty = c[1] - a[1], l = Math.hypot(tx, ty) || 1, nx = ty / l, ny = -tx / l;
    const tuft = hash(k * 3.7) > .74;
    const o = tuft ? amp * 1.5 : (hash(k) - .5) * amp * .35;
    out.push([b[0] + nx * o + (tuft ? tx / l * amp : 0), b[1] + ny * o + (tuft ? ty / l * amp : 0)]);
  }
  const p = new Path2D(), n = out.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let q = m(out[n - 1], out[0]); p.moveTo(q[0], q[1]);
  for (let i = 0; i < n; i++) { q = m(out[i], out[(i + 1) % n]); p.quadraticCurveTo(out[i][0], out[i][1], q[0], q[1]); }
  p.closePath(); return p;
}
/* variable-width tube along a centre line */
function tube(pts, widths, n = 8, raw, round) {
  const S = sample(pts, false, n), L = [], R = [], m = S.length - 1;
  for (let i = 0; i <= m; i++) {
    const a = S[Math.max(0, i - 1)], c = S[Math.min(m, i + 1)];
    let nx = c[1] - a[1], ny = a[0] - c[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const u = i / m * (widths.length - 1), j = Math.min(widths.length - 2, Math.floor(u)), w = lerp(widths[j], widths[j + 1], u - j) / 2;
    L.push([S[i][0] + nx * w, S[i][1] + ny * w]); R.push([S[i][0] - nx * w, S[i][1] - ny * w]);
  }
  const e = S[m], b = S[m - 1], cap = [], w = widths[widths.length - 1] / 2, an = Math.atan2(e[1] - b[1], e[0] - b[0]);
  for (let q = -80; q <= 80; q += 20) cap.push([e[0] + Math.cos(an + q * Math.PI / 180) * w, e[1] + Math.sin(an + q * Math.PI / 180) * w]);
  const ring = L.concat(cap, R.reverse());
  if (round) { const q0 = S[0], q1 = S[1], a0 = Math.atan2(q0[1] - q1[1], q0[0] - q1[0]), r0 = widths[0] / 2; for (let q = -80; q <= 80; q += 20) ring.push([q0[0] + Math.cos(a0 + q * Math.PI / 180) * r0, q0[1] + Math.sin(a0 + q * Math.PI / 180) * r0]); }
  return raw ? ring : poly(ring, true);
}
/* tapered ink stroke */
function ink(c, pts, w = 3, col = INK, a = 1) {
  c.save(); c.globalAlpha *= a; c.fillStyle = col; c.fill(tube(pts, [w * .25, w, w * .9, w * .2], 8)); c.restore();
}
function paint(c, path, fill, line = INK, lw = 2.6) {
  c.fillStyle = fill; c.fill(path);
  if (line) { c.strokeStyle = line; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(path); }
}
/* several shapes that read as one: outline all, then fill all */
function union(c, paths, fill, line = INK, lw = 2.6) {
  c.strokeStyle = line; c.lineWidth = lw * 2; c.lineJoin = 'round';
  paths.forEach(p => c.stroke(p)); c.fillStyle = fill; paths.forEach(p => c.fill(p));
}
const lin = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
const rad = (c, x, y, r, ...s) => { const g = c.createRadialGradient(x, y, 0, x, y, r); s.forEach((v, i) => g.addColorStop(i / (s.length - 1), v)); return g; };
const at = (c, x, y, r, s, f) => { c.save(); c.translate(x, y); if (r) c.rotate(r); if (Array.isArray(s)) c.scale(s[0], s[1]); else if (s !== 1) c.scale(s, s); f(); c.restore(); };

/* ================= THE WOMAN =================
   origin = base of neck; about 1090 units from crown to socks */
const headPos = p => {
  const tilt = p.tilt || 0, bow = p.bow || 0;
  return { x: Math.sin(tilt) * 60, y: -118 + bow * 24, r: tilt };
};
function hairBack(c, p) {
  const s = p.sway || 0, h = headPos(p), hx = h.x, hy = h.y;
  c.save(); c.translate(0, -30); c.scale(.87, .87); c.translate(0, 30);
  const pts = [[hx, hy - 112], [hx - 62, hy - 92], [hx - 96, hy - 30], [hx - 98, hy + 50], [-104 + s * 4, 20], [-100 + s * 10, 100], [-78 + s * 16, 178],
    [-40 + s * 16, 196], [0 + s * 14, 186], [44 + s * 16, 198], [80 + s * 16, 172], [100 + s * 10, 96], [104 + s * 4, 18], [hx + 98, hy + 50], [hx + 96, hy - 30], [hx + 62, hy - 92]];
  paint(c, blob(pts), lin(c, 0, -230, 0, 190, HAIR, HAIR_D, HAIR), INK, 2.2);
  c.restore();
}
function torso(c, p) {
  const b = (p.breath || 0) * 2.5;
  // neck
  paint(c, blob([[-23, -62], [-22, -20], [-34, 8], [0, 26], [34, 8], [22, -20], [23, -62]]), lin(c, 0, -60, 0, 10, SKIN_SH, SKIN), INK, 2);
  const body = blob([[-36, 0], [-66, 10 - b], [-96, 32 - b], [-104, 92], [-96, 200], [-108, 290], [-101, 336], [0, 350], [101, 336], [108, 290], [96, 200], [104, 92], [96, 32 - b], [66, 10 - b], [36, 0], [0, 16]]);
  paint(c, body, lin(c, -130, 0, 140, 320, '#fbf3e3', KNIT, KNIT_SH));
  c.save(); c.clip(body);
  // side shading + cable knit
  c.fillStyle = 'rgba(170,135,100,.20)'; c.fill(blob([[60, 60], [128, 40], [140, 340], [40, 350], [84, 200]]));
  c.fillStyle = 'rgba(170,135,100,.13)'; c.fill(blob([[-128, 60], [-92, 90], [-90, 220], [-128, 340]]));
  c.strokeStyle = 'rgba(150,115,84,.34)'; c.lineWidth = 1.8;
  for (const x of [-46, 0, 46]) for (let y = 34; y < 310; y += 22) {
    c.beginPath(); c.moveTo(x - 9, y); c.bezierCurveTo(x - 9, y + 12, x + 9, y + 10, x + 9, y + 22); c.moveTo(x + 9, y); c.bezierCurveTo(x + 9, y + 8, x + 4, y + 10, x + 2, y + 11); c.stroke();
  }
  c.lineWidth = 1.2; c.strokeStyle = 'rgba(150,115,84,.22)';
  for (const x of [-72, -24, 24, 72]) for (let y = 40; y < 310; y += 11) { c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x, y + 5); c.lineTo(x + 5, y); c.stroke(); }
  c.strokeStyle = 'rgba(150,115,84,.4)'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(-130, 304); c.quadraticCurveTo(0, 322, 130, 304); c.stroke();
  for (let x = -122; x < 126; x += 10) { c.beginPath(); c.moveTo(x, 306 + 10 * (1 - (x / 125) ** 2)); c.lineTo(x * .98, 350); c.stroke(); }
  c.restore();
  ink(c, [[-96, 210], [-70, 232], [-50, 236]], 3, '#a98a6c', .6); ink(c, [[92, 180], [70, 206], [44, 214]], 3, '#a98a6c', .6);
  // collar
  const col = tube([[-38, -4], [-24, 14], [0, 22], [24, 14], [38, -4]], [15, 18, 19, 18, 15]);
  paint(c, col, '#f8eedc', INK, 2.2);
  c.strokeStyle = 'rgba(150,115,84,.45)'; c.lineWidth = 1.3;
  for (let i = -4; i <= 4; i++) { const x = i * 8, y = 21 - (x / 38) ** 2 * 24; c.beginPath(); c.moveTo(x, y - 7); c.lineTo(x * 1.05, y + 7); c.stroke(); }
}
function eye(c, x, y, side, p) {
  const open = clamp(1 - (p.blink || 0)), hp = p.happy || 0, lx = (p.look ? p.look[0] : 0) * 5, ly = (p.look ? p.look[1] : 0) * 5;
  at(c, x, y, 0, [side, 1], () => {
    const W = 18.5, H = 13 * open;
    if (open > .12) {
      const sh = new Path2D();
      sh.moveTo(-W, 2); sh.bezierCurveTo(-9, -H - 3, 8, -H - 4, W + 1, -2); sh.bezierCurveTo(11, 7 - hp * 4, -7, 9 - hp * 5, -W, 2); sh.closePath();
      c.save(); c.clip(sh); c.fillStyle = '#fffaf2'; c.fill(sh);
      const ix = lx * side; c.fillStyle = '#4a2f24'; c.beginPath(); c.ellipse(ix, ly - 1.5, 10.8, 12, 0, 0, TAU); c.fill();
      c.fillStyle = '#8a5a40'; c.beginPath(); c.ellipse(ix, ly + 4, 7, 5.5, 0, 0, TAU); c.fill();
      c.fillStyle = '#23150f'; c.beginPath(); c.arc(ix, ly - 1, 5.6, 0, TAU); c.fill();
      c.fillStyle = 'rgba(60,30,20,.25)'; c.fillRect(-W, -H - 4, 2 * W, 5);
      c.fillStyle = '#fffdf6'; c.beginPath(); c.arc(ix + 3 * side, ly - 5.5, 3.3, 0, TAU); c.fill(); c.beginPath(); c.arc(ix - 3 * side, ly + 3, 1.2, 0, TAU); c.fill();
      c.restore();
      ink(c, [[-W, 2], [-8, -H * .72 - 1.5], [6, -H * .8 - 1.8], [W + 1, -3], [W + 6, -6]], 4.2, '#33201a');
      ink(c, [[-11, -H - 3], [2, -H - 6.5], [15, -H + 1]], 1.7, '#8a5b48', .75);
    } else {
      const k = hp > .4 ? -7 : 6;
      ink(c, [[-W, 1], [-8, 1 + k * .8], [6, 1 + k * .8], [W + 1, -1]], 4, '#33201a');
      ink(c, [[W - 3, 1 + k * .2], [W + 5, k * .5]], 2, '#33201a');
      ink(c, [[-10, -8], [2, -10], [14, -7]], 1.6, '#8a5b48', .5);
    }
  });
}
function head(c, p) {
  const h = headPos(p), yaw = p.yaw || 0, pit = (p.pitch || 0) + (p.bow || 0) * .9, s = p.sway || 0, sm = p.smile == null ? .5 : p.smile;
  c.save(); c.translate(0, -30); c.scale(.87, .87); c.translate(0, 30);
  at(c, h.x, h.y, h.r, 1, () => {
    const fx = yaw * 17, fy = pit * 13;
    // ear on the tucked side
    if (yaw > -.6) {
      const ex = 73 - yaw * 8, ey = 8 - fy * .5;
      paint(c, blob([[ex - 8, ey - 18], [ex + 8, ey - 20], [ex + 12, ey - 4], [ex + 5, ey + 16], [ex - 6, ey + 18]]), SKIN, INK, 2);
      ink(c, [[ex + 1, ey - 11], [ex + 6, ey - 4], [ex, ey + 6]], 2, '#c98f74', .8);
      c.fillStyle = '#d9b878'; c.beginPath(); c.arc(ex + 1, ey + 20, 3.4, 0, TAU); c.fill();
    }
    const face = blob([[-70, -30], [-69 + yaw * 3, 14], [-57 + yaw * 6, 51 + fy * .3], [-28 + yaw * 9, 82 + fy * .4], [yaw * 11, 91 + fy * .4], [28 + yaw * 9, 82 + fy * .4], [57 + yaw * 6, 51 + fy * .3], [69 + yaw * 3, 14], [70, -30], [42, -86], [0, -98], [-42, -86]]);
    paint(c, face, rad(c, fx - 10, fy - 10, 120, '#fee9d8', SKIN, '#f1c8ae'), INK, 2.4);
    c.save(); c.clip(face);
    for (const d of [-1, 1]) { c.fillStyle = rad(c, d * 41 + fx, 30 + fy, 27, 'rgba(222,122,105,.50)', 'rgba(222,122,105,.20)', 'rgba(222,122,105,0)'); c.fillRect(-90, -40, 180, 140); }
    c.fillStyle = lin(c, 0, -95, 0, -30, 'rgba(190,120,90,.30)', 'rgba(190,120,90,0)'); c.fillRect(-90, -100, 180, 75);
    c.restore();
    ['-1', '1'].forEach(d => { // tiny blush strokes
      for (let i = 0; i < 3; i++) ink(c, [[d * 41 + fx - 7 + i * 7, 34 + fy], [d * 41 + fx - 10 + i * 7, 41 + fy]], 1.6, '#cf7d6c', .5);
    });
    // features
    const ex = 32, ey = 8 + fy;
    eye(c, -ex + fx, ey, -1, p); eye(c, ex + fx, ey, 1, p);
    const br = (p.brow || 0) * 6;
    ink(c, [[-51 + fx, -20 + fy - br * .4], [-38 + fx, -28 + fy - br], [-19 + fx, -25 + fy - br * .8]], 5, '#4b342a', .85);
    ink(c, [[51 + fx, -20 + fy - br * .4], [38 + fx, -28 + fy - br], [19 + fx, -25 + fy - br * .8]], 5, '#4b342a', .85);
    const nx = fx * 1.35, ny = fy * 1.15;
    ink(c, [[nx + 3, 16 + ny], [nx + 7, 29 + ny], [nx + 1, 33 + ny], [nx - 5, 31 + ny]], 2.3, '#bf8064', .9);
    // mouth
    const mx = fx * 1.2, my = 54 + fy * 1.1, w = 14 + sm * 8, cv = 4 + sm * 8;
    if (sm > .85) {
      const m = new Path2D(); m.moveTo(mx - w, my - 3); m.quadraticCurveTo(mx, my + 3, mx + w, my - 3); m.quadraticCurveTo(mx + 8, my + 14, mx, my + 14); m.quadraticCurveTo(mx - 8, my + 14, mx - w, my - 3);
      paint(c, m, '#9d4c47', '#8a4540', 1.8); c.save(); c.clip(m); c.fillStyle = '#fff8ee'; c.fillRect(mx - w, my - 5, w * 2, 8.5); c.fillStyle = '#d98a7d'; c.beginPath(); c.ellipse(mx, my + 14, 9, 5, 0, 0, TAU); c.fill(); c.restore();
    } else {
      c.fillStyle = 'rgba(200,95,88,.62)'; c.beginPath(); c.moveTo(mx - w * .72, my + cv * .25); c.quadraticCurveTo(mx - 4, my - 4.5, mx, my - 2); c.quadraticCurveTo(mx + 4, my - 4.5, mx + w * .72, my + cv * .25); c.quadraticCurveTo(mx, my + cv + 9, mx - w * .72, my + cv * .25); c.fill();
      ink(c, [[mx - w, my - cv * .35], [mx - w * .5, my + cv * .55], [mx, my + cv * .72], [mx + w * .5, my + cv * .55], [mx + w, my - cv * .35]], 3, '#8f4540');
      for (const d of [-1, 1]) ink(c, [[mx + d * (w - 1), my - cv * .35 - 3], [mx + d * (w + 3), my - cv * .35], [mx + d * (w + 1), my - cv * .35 + 4]], 2, '#b9705c', .6);
    }
    // hair, front
    const lo = s * 9, g = lin(c, -100, -110, 60, 120, '#52382d', HAIR, HAIR_D);
    const left = blob([[5, -110], [-34, -114], [-74, -88], [-99, -36], [-103, 34], [-106 + lo * .4, 96], [-112 + lo, 168], [-108 + lo * 1.5, 236], [-84 + lo * 1.8, 268], [-58 + lo * 1.6, 236], [-54 + lo, 168], [-66 + lo * .4, 100], [-74, 44], [-68, -8], [-50, -48], [-16, -82], [6, -96]]);
    paint(c, left, g, INK, 2.2);
    const right = blob([[2, -110], [38, -114], [76, -88], [98, -38], [96, 10], [102, 60], [104 + lo * .4, 110], [101 + lo, 170], [92 + lo * 1.4, 222], [74 + lo * 1.6, 238], [66 + lo * 1.2, 190], [74 + lo * .6, 130], [86, 74], [85, 24], [76, -12], [58, -44], [24, -80], [2, -96]]);
    paint(c, right, g, INK, 2.2);
    // strands
    const st = (a, w, col, al) => ink(c, a, w, col, al);
    st([[-6, -104], [-54, -80], [-84, -24], [-90, 50], [-90 + lo, 150], [-86 + lo * 1.5, 230]], 5, HAIR_L, .75);
    st([[-2, -100], [-40, -72], [-68, -26], [-80, 40], [-78 + lo, 150], [-72 + lo * 1.5, 220]], 3, HAIR_L, .55);
    st([[-20, -109], [-70, -76], [-95, -10], [-98 + lo * .5, 90], [-100 + lo, 190]], 2.4, HAIR_D, .7);
    st([[12, -104], [56, -80], [83, -30], [91, 40], [92 + lo, 150], [84 + lo * 1.4, 210]], 5, HAIR_L, .7);
    st([[8, -100], [44, -74], [74, -30], [87, 14]], 3, HAIR_L, .5);
    st([[-62, -84], [-40, -97], [-18, -98]], 7, '#94705a', .45); st([[60, -86], [42, -97], [24, -98]], 6, '#94705a', .4);
    st([[6, -96], [-20, -76], [-44, -46], [-54, -14]], 1.8, HAIR, .7);
    // gold hair clip
    at(c, -76, -30, -1.05, 1, () => {
      paint(c, blob([[-20, -5], [0, -7], [20, -4], [21, 3], [0, 7], [-20, 5]]), lin(c, 0, -7, 0, 7, '#f1d9a2', '#c79f56'), '#7d5a33', 1.8);
      for (const x of [-11, 0, 11]) { c.fillStyle = '#fff6df'; c.beginPath(); c.arc(x, 0, 3.4, 0, TAU); c.fill(); c.strokeStyle = '#a57f45'; c.lineWidth = .9; c.stroke(); }
    });
  });
  c.restore();
}
/* two-bone arm, wrist position in body space. side: -1 = viewer's left */
function armGeom(side, wx, wy, bend) {
  const sx = side * 78, sy = 52; let dx = wx - sx, dy = wy - sy, d = Math.hypot(dx, dy);
  const fs = lerp(.74, 1, clamp((d - 60) / 150)), A = 152 * fs, B = 146 * fs; // arms reaching toward us look shorter
  const D = clamp(d, 30, A + B - 4), a = Math.acos(clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1)), t = Math.atan2(dy, dx) + (bend || side) * -a;
  return { s: [sx, sy], e: [sx + Math.cos(t) * A, sy + Math.sin(t) * A], w: [wx, wy] };
}
function sleeve(c, side, wx, wy, bend) {
  const g = armGeom(side, wx, wy, bend), { s, e, w } = g;
  const m1 = [lerp(s[0], e[0], .55) + side * 5, lerp(s[1], e[1], .55)], m2 = [lerp(e[0], w[0], .5), lerp(e[1], w[1], .5) + 5];
  const cu = [lerp(e[0], w[0], .88), lerp(e[1], w[1], .88)];
  const up = tube([s, m1, e], [62, 68, 66], 8, false, true), fo = tube([e, m2, cu], [66, 58, 40], 8, false, true), path = new Path2D(); path.addPath(up); path.addPath(fo);
  union(c, [up, fo], lin(c, s[0] - 40, s[1], s[0] + 60, e[1] + 30, '#fbf3e3', KNIT, KNIT_SH));
  if (e[1] > w[1] + 20) { c.save(); c.clip(up); c.strokeStyle = 'rgba(120,85,60,.55)'; c.lineWidth = 2.4; c.stroke(fo); c.restore(); c.fillStyle = lin(c, s[0] - 40, s[1], s[0] + 60, e[1] + 30, '#fbf3e3', KNIT, KNIT_SH); c.beginPath(); c.arc(e[0], e[1], 30, 0, TAU); c.fill(); }
  c.save(); c.clip(path); c.strokeStyle = 'rgba(150,115,84,.25)'; c.lineWidth = 1.3;
  const S = sample([s, m1, e, m2, cu], false, 7);
  S.forEach((q, i) => { if (i % 2) return; const n = S[Math.min(i + 1, S.length - 1)], an = Math.atan2(n[1] - q[1], n[0] - q[0]) || 0; at(c, q[0], q[1], an, 1, () => { for (const o of [-16, 0, 16]) { c.beginPath(); c.moveTo(-4, o - 5); c.lineTo(3, o); c.lineTo(-4, o + 5); c.stroke(); } }); });
  c.restore();
  const ex = e[0], ey = e[1], a1 = Math.atan2(w[1] - e[1], w[0] - e[0]);
  at(c, ex, ey, a1, 1, () => { ink(c, [[-6, -22], [8, -8], [10, 6]], 3, '#a98a6c', .55); ink(c, [[16, -24], [26, -10], [26, 0]], 2.6, '#a98a6c', .45); });
  // cuff
  at(c, cu[0], cu[1], a1, 1, () => {
    paint(c, blob([[-9, -20], [8, -17], [13, 0], [8, 17], [-9, 20], [-12, 0]]), '#f8eedc', INK, 2.2);
    c.strokeStyle = 'rgba(150,115,84,.5)'; c.lineWidth = 1.2; for (let y = -13; y <= 13; y += 6.5) { c.beginPath(); c.moveTo(-9, y * 1.05); c.lineTo(9, y * .9); c.stroke(); }
  });
  return a1;
}
/* hand: wrist at origin, fingers toward +x */
function hand(c, x, y, r, pose, flip = 1, extra = 0) {
  at(c, x, y, r, [1, flip], () => {
    const F = lin(c, 0, -20, 50, 20, '#fde6d4', SKIN, SKIN_SH);
    const T = (p, w) => tube(p, w, 5);
    if (pose === 'pen') {
      union(c, [blob([[-12, -14], [10, -18], [32, -12], [34, 8], [14, 17], [-12, 14]]), T([[24, 8], [40, 14], [50, 22]], [12, 11, 8]), T([[26, 2], [44, 5], [54, 18]], [12, 11, 8]), T([[24, -8], [46, -6], [57, 13]], [12, 11, 8]), T([[6, 10], [26, 22], [46, 22]], [12, 12, 8])], F, INK, 1.7);
      ink(c, [[26, 6], [42, 9], [50, 18]], 1.6, '#c08a6e', .9); ink(c, [[24, -2], [44, 0], [54, 13]], 1.6, '#c08a6e', .9);
    } else if (pose === 'pet') {
      union(c, [blob([[-12, -15], [12, -18], [34, -14], [38, 6], [30, 16], [8, 17], [-12, 14]]), T([[28, -11], [48, -12 + extra], [62, -2 + extra * 2]], [12, 11, 8]), T([[30, -3], [52, -2 + extra], [66, 8 + extra * 2]], [12, 11, 8]), T([[28, 5], [50, 8 + extra], [62, 17 + extra * 2]], [12, 11, 8]), T([[24, 12], [42, 17 + extra], [52, 24 + extra * 2]], [11, 10, 7])], F, INK, 1.7);
      ink(c, [[30, -7], [50, -7 + extra], [61, 2 + extra * 2]], 1.5, '#c08a6e', .9); ink(c, [[30, 1], [50, 3 + extra], [61, 12 + extra * 2]], 1.5, '#c08a6e', .9); ink(c, [[27, 9], [43, 13 + extra], [54, 20 + extra * 2]], 1.5, '#c08a6e', .9);
    } else if (pose === 'hold') { // curled around a cup
      union(c, [blob([[-12, -14], [10, -18], [28, -14], [32, 6], [22, 16], [-12, 14]]), T([[20, -13], [40, -14], [50, -8]], [13, 12, 9]), T([[22, -4], [42, -4], [52, 1]], [13, 12, 9]), T([[20, 5], [40, 6], [48, 10]], [12, 11, 8]), T([[4, -12], [18, -28], [34, -30]], [13, 11, 8])], F, INK, 1.7);
      ink(c, [[24, -9], [48, -5]], 1.5, '#c08a6e', .9); ink(c, [[24, 1], [47, 5]], 1.5, '#c08a6e', .9);
    } else { // relaxed
      union(c, [blob([[-12, -14], [10, -17], [30, -13], [33, 6], [22, 15], [-12, 13]]), T([[24, -10], [44, -9], [57, -3]], [12, 11, 7]), T([[26, -3], [48, -1], [61, 4]], [12, 11, 7]), T([[24, 4], [45, 7], [56, 11]], [12, 10, 7]), T([[20, 10], [37, 14], [46, 17]], [11, 9, 6]), T([[2, -10], [18, -23], [32, -24]], [12, 11, 7])], F, INK, 1.7);
      ink(c, [[28, -6], [52, -4]], 1.4, '#c08a6e', .8); ink(c, [[28, 1], [52, 5]], 1.4, '#c08a6e', .8); ink(c, [[24, 8], [43, 12]], 1.4, '#c08a6e', .8);
    }
  });
}
/* palms pressed together, seen from the front: wrists at (0,0), tips up */
function waiHands(c, x, y, r, gap) {
  at(c, x, y, r, 1.12, () => {
    for (const s of [-1, 1]) at(c, s * gap, 0, s * gap * .008, [s, 1], () => {
      const p = blob([[1, 14], [18, 12], [21, -8], [19, -34], [13, -62], [8, -84], [3, -90], [0, -84], [.5, -40]]);
      paint(c, p, lin(c, 0, 0, 22, 0, '#fde6d4', SKIN, SKIN_SH), INK, 2.1);
      ink(c, [[14, -30], [11, -56], [6, -82]], 1.7, '#c08a6e', .85);
      ink(c, [[8, -34], [6, -58], [3.5, -80]], 1.4, '#c08a6e', .6);
      ink(c, [[18, -4], [9, -8], [3, -5]], 1.4, '#c08a6e', .6);
    });
  });
}
function skirt(c, p) {
  const s = (p.sway || 0) * 6;
  // socks
  for (const d of [-1, 1]) at(c, d * 40, 742, 0, [d, 1], () => {
    paint(c, blob([[-15, -36], [16, -36], [14, 22], [17, 44], [30, 60], [31, 77], [10, 83], [-14, 79], [-17, 44]]), lin(c, -20, 0, 40, 60, '#eee1c9', '#cfbb9c'));
    c.strokeStyle = '#904e49'; c.lineWidth = 5; c.globalAlpha = .75; c.beginPath(); c.moveTo(-17, 22); c.quadraticCurveTo(0, 28, 17, 21); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.moveTo(-18, 32); c.quadraticCurveTo(0, 38, 18, 31); c.stroke(); c.globalAlpha = 1;
    ink(c, [[-12, 64], [6, 58], [22, 60]], 2, '#a98a6c', .8);
  });
  const k = blob([[-86, 312], [-97, 400], [-109 + s * .4, 520], [-124 + s, 650], [-132 + s, 738], [-116 + s, 752], [-56 + s, 760], [0 + s, 764], [60 + s, 759], [118 + s, 751], [132 + s, 738], [124 + s, 650], [109 + s * .4, 520], [97, 400], [86, 312], [0, 300]]);
  paint(c, k, lin(c, -140, 340, 150, 760, '#a07458', '#8a6049', '#6b4837'));
  c.save(); c.clip(k);
  [[-60, -96], [-22, -44], [16, 12], [54, 70], [86, 116]].forEach((q, i) => { ink(c, [[q[0], 330], [q[0] * 1.12, 460], [q[1] + s * .5, 600], [q[1] * 1.08 + s, 775]], 5, i % 2 ? '#5a3b2d' : '#c39a7b', i % 2 ? .5 : .34); });
  c.strokeStyle = 'rgba(240,214,180,.10)'; c.lineWidth = 1; for (let i = 0; i < 90; i++) { const x = -150 + hash(i) * 300, y = 360 + hash(i + 99) * 390; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3, y + 12); c.stroke(); }
  c.fillStyle = 'rgba(70,40,30,.28)'; c.fill(blob([[-130, 300], [130, 300], [122, 362], [0, 376], [-122, 362]]));
  c.restore();
}
/* seated, front view: lap and shins hanging from a bench. seat at y=330 */
function lap(c, p) {
  for (const d of [-1, 1]) at(c, d * 40 + 6, 636, d * -.04, [d, 1], () => {
    paint(c, blob([[-15, -36], [16, -36], [14, 22], [17, 44], [30, 60], [31, 77], [10, 83], [-14, 79], [-17, 44]]), lin(c, -20, 0, 40, 60, '#eee1c9', '#cfbb9c'));
    c.strokeStyle = '#904e49'; c.lineWidth = 5; c.globalAlpha = .75; c.beginPath(); c.moveTo(-17, 16); c.quadraticCurveTo(0, 22, 17, 15); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.moveTo(-18, 26); c.quadraticCurveTo(0, 32, 18, 25); c.stroke(); c.globalAlpha = 1;
  });
  const k = blob([[-88, 312], [-122, 348], [-136, 396], [-128, 470], [-124, 560], [-118, 622], [-40, 640], [40, 640], [122, 622], [128, 560], [132, 470], [140, 396], [126, 348], [88, 312], [0, 306]]);
  paint(c, k, lin(c, -120, 300, 140, 640, '#a87b5e', '#8a6049', '#674535'));
  c.save(); c.clip(k);
  c.fillStyle = 'rgba(214,172,140,.16)'; c.fill(blob([[-120, 330], [-70, 316], [-14, 340], [-14, 400], [-70, 418], [-126, 400]])); c.fill(blob([[124, 330], [74, 316], [18, 340], [18, 400], [74, 418], [130, 400]]));
  ink(c, [[2, 324], [2, 420], [4, 520], [6, 640]], 7, '#54372a', .5);
  [[-84, -88], [-44, -46], [46, 48], [90, 92]].forEach((q, i) => ink(c, [[q[0], 420], [q[0], 520], [q[1], 636]], 4.5, i % 2 ? '#c39a7b' : '#5a3b2d', .4));
  c.fillStyle = 'rgba(70,40,30,.28)'; c.fill(blob([[-130, 290], [130, 290], [122, 346], [0, 356], [-122, 346]]));
  c.restore();
}

/* ================= THE BLACK CAT ================= */
function catHead(c, p = {}) {
  const yaw = p.yaw || 0, pit = p.pitch || 0, bl = clamp(p.blink || 0), el = p.earL || 0, er = p.earR || 0, L = p.look || [0, 0];
  const fx = yaw * 20, fy = pit * 14;
  const ear = (s, tw) => at(c, s * 50 - yaw * 5, -44 - fy * .3, s * .1 + tw * .3 * s, [s, 1], () => {
    paint(c, fur([[-34, 14], [-20, -28], [8, -64], [18, -66], [28, -30], [32, 18], [0, 26]], 1.6, 6), lin(c, 0, -60, 0, 20, '#3b3331', FUR), '#171413', 2);
    const sq = 1 - Math.max(0, yaw * -s) * .25;
    c.fillStyle = lin(c, 0, -50, 0, 14, '#c99a85', '#7d574b'); c.fill(blob([[-16 * sq, 10], [-6, -24], [11, -52], [20, -24], [21, 12]]));
    ink(c, [[-14, 14], [-2, -8], [6, -30]], 3, '#57443d', .9); ink(c, [[-4, 14], [6, -4], [11, -22]], 2.4, '#8a6e62', .8);
  });
  ear(-1, el); ear(1, er);
  const pts = [[0, -60], [-42, -56], [-74, -28], [-86, 8], [-74, 40], [-42, 60], [0, 66], [42, 60], [74, 40], [86, 8], [74, -28], [42, -56]];
  const sh = fur(pts, 2.6, 7);
  paint(c, sh, rad(c, fx * .6 - 10, fy - 22, 110, '#4a413e', '#332d2b', FUR_D), '#171413', 2);
  // soft sheen and tufts
  c.save(); c.clip(sh);
  for (let i = 0; i < 9; i++) { const x = -34 + i * 8.5; ink(c, [[x + fx * .4, -54 + Math.abs(i - 4) * 1.6], [x * 1.05 + fx * .5, -40 + Math.abs(i - 4) * 2]], 2.6, '#7a6a63', .5); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ink(c, [[s * (80 - i * 3), 6 + i * 11], [s * (64 - i * 4), 12 + i * 11]], 2.4, '#75655e', .4);
  c.restore();
  // eyes
  for (const s of [-1, 1]) at(c, s * 35 + fx, -2 + fy, 0, [1 - Math.max(0, yaw * s) * .16, 1], () => {
    const R = 21, o = 1 - bl;
    if (o > .1) {
      const e = new Path2D(); e.ellipse(0, 0, R, R * o * .98, 0, 0, TAU);
      c.fillStyle = '#151211'; c.beginPath(); c.ellipse(0, 0, R + 2.6, R * o + 2.6, 0, 0, TAU); c.fill();
      c.save(); c.clip(e); c.fillStyle = rad(c, 0, 5, 25, '#ffe58e', '#f0bd3f', '#bd7f22'); c.fillRect(-R, -R, 2 * R, 2 * R);
      const pw = 9.5 * (p.pupil == null ? 1 : p.pupil);
      c.fillStyle = '#17110d'; c.beginPath(); c.ellipse(L[0] * 6, L[1] * 6, pw, 14, 0, 0, TAU); c.fill();
      c.fillStyle = '#fffef4'; c.beginPath(); c.arc(L[0] * 5 - 5, L[1] * 5 - 7, 4.6, 0, TAU); c.fill(); c.globalAlpha = .75; c.beginPath(); c.arc(L[0] * 5 + 6, L[1] * 5 + 7, 2.2, 0, TAU); c.fill(); c.globalAlpha = 1;
      c.fillStyle = 'rgba(60,30,10,.28)'; c.beginPath(); c.ellipse(0, -R - 7, R + 6, 14, 0, 0, TAU); c.fill();
      c.restore();
    } else ink(c, [[-18, -3], [-8, 5], [8, 5], [18, -3]], 4, '#c9a25a', .95);
  });
  // muzzle
  const mx = fx * 1.25, my = 27 + fy * 1.15;
  c.fillStyle = 'rgba(98,84,78,.42)'; c.beginPath(); c.ellipse(mx - 13, my + 7, 17, 12, 0, 0, TAU); c.ellipse(mx + 13, my + 7, 17, 12, 0, 0, TAU); c.fill();
  c.fillStyle = '#8f625a'; c.beginPath(); c.moveTo(mx - 8, my - 6); c.quadraticCurveTo(mx, my - 9, mx + 8, my - 6); c.quadraticCurveTo(mx + 5, my + 3, mx, my + 4); c.quadraticCurveTo(mx - 5, my + 3, mx - 8, my - 6); c.fill();
  const mo = p.mouth || 0;
  if (mo > .1) { c.fillStyle = '#a0544f'; c.beginPath(); c.ellipse(mx, my + 15, 8, 9 * mo, 0, 0, TAU); c.fill(); }
  ink(c, [[mx, my + 3], [mx - 1, my + 9], [mx - 8, my + 13], [mx - 15, my + 9]], 2.6, '#0f0c0b'); ink(c, [[mx, my + 3], [mx + 1, my + 9], [mx + 8, my + 13], [mx + 15, my + 9]], 2.6, '#0f0c0b');
  if (p.hold) at(c, mx, my + 14, 0, 1, () => p.hold(c));
  // whiskers
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = my + 1 + i * 6; ink(c, [[mx + s * 24, y], [mx + s * 60, y - 6 + i * 6 + (p.whisk || 0) * 3], [mx + s * 96, y - 4 + i * 10]], 1.9, '#d8cabb', .8); }
}
function collar(c, w = 48, bell = 0, y = 0) {
  paint(c, tube([[-w, y - 8], [-w * .5, y + 4], [0, y + 8], [w * .5, y + 4], [w, y - 8]], [11, 13, 13, 13, 11]), '#d4a397', '#8a5a52', 1.8);
  c.strokeStyle = 'rgba(255,244,232,.8)'; c.lineWidth = 1.3; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(-w + 6, y - 6); c.quadraticCurveTo(0, y + 20, w - 6, y - 6); c.stroke(); c.setLineDash([]);
  at(c, 0, y + 13, bell * .5, 1, () => {
    const b = new Path2D(); b.arc(0, 10, 11, 0, TAU); paint(c, b, rad(c, -4, 5, 17, '#fff0bd', '#e2bb65', '#a97a30'), '#75511f', 1.8);
    c.strokeStyle = '#75511f'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-10, 9); c.quadraticCurveTo(0, 13, 10, 9); c.moveTo(0, 14); c.lineTo(0, 20); c.stroke(); c.fillStyle = '#5c3e16'; c.beginPath(); c.arc(0, 14, 2, 0, TAU); c.fill();
  });
}
function patch(c, x, y, s = 1) {
  at(c, x, y, 0, s, () => { c.fillStyle = '#f7efe2'; c.fill(fur([[0, -20], [-18, -14], [-22, 4], [-8, 18], [0, 34], [8, 18], [22, 4], [18, -14]], 3, 5)); ink(c, [[-7, -6], [-5, 6], [-2, 16]], 2, '#cdbba4', .8); ink(c, [[8, -8], [6, 4], [3, 12]], 2, '#cdbba4', .8); });
}
function tail(c, pts, w = 25) {
  const S = sample(pts, false, 10), W = [w, w * 1.04, w * 1.08, w * 1.02, w * .72], ring = tube(pts, W, 9, true);
  paint(c, fur(ring.filter((_, i) => i % 3 === 0), 1.8, 7), FUR, '#171413', 2);
  ink(c, S.filter((_, i) => i % 8 === 0).map(q => [q[0] - 3, q[1] - 4]), 4, FUR_L, .5);
}
function pawPads(c, x, y, s = 1, r = 0) {
  at(c, x, y, r, s, () => { c.fillStyle = '#e2a79c'; c.fill(blob([[0, -5], [-9, 3], [-6, 10], [0, 8], [6, 10], [9, 3]])); for (const q of [[-11, -6], [-4, -12], [4, -12], [11, -6]]) { c.beginPath(); c.ellipse(q[0], q[1], 3.2, 4.2, 0, 0, TAU); c.fill(); } });
}
function limb(c, pts, w, fill) {
  const m = pts[1], a = tube([pts[0], [(pts[0][0] + m[0]) / 2, (pts[0][1] + m[1]) / 2], m], [w[0], (w[0] + w[1]) / 2, w[1]], 6, false, true), b = tube([m, pts[2]], w.slice(1), 6, false, true);
  c.save(); c.strokeStyle = '#171413'; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(b); c.stroke(a); c.fillStyle = fill; c.fill(a); c.fill(b);
  c.beginPath(); c.arc(pts[0][0], pts[0][1], w[0] / 2 + 3, 0, TAU); c.fillStyle = rad(c, pts[0][0], pts[0][1], w[0] / 2 + 3, '#352e2c', '#352e2c', 'rgba(53,46,44,0)'); c.fill(); c.restore();
}
function foreleg(c, pts, pad) {
  limb(c, pts, [44, 38, 33, 36], lin(c, 0, pts[0][1], 0, pts[2][1] + 14, '#393230', '#3a3331', '#2a2523'));
  const e = pts[pts.length - 1];
  if (pad > .3) { c.save(); c.globalAlpha *= clamp((pad - .3) * 2); pawPads(c, e[0], e[1] - 1, .95); c.restore(); }
  else { ink(c, [[e[0] - 6, e[1] + 4], [e[0] - 6, e[1] + 14]], 2, '#7a6a63', .9); ink(c, [[e[0] + 5, e[1] + 4], [e[0] + 5, e[1] + 14]], 2, '#7a6a63', .9); }
}
/* sitting, facing us. origin = floor between front paws; about 330 tall */
function catSit(c, p = {}) {
  const b = (p.breath || 0), wai = p.wai || 0, lean = p.lean || 0, sq = p.squash || 0, tl = p.tail || 0;
  c.save(); c.scale(1 + sq * .12, 1 - sq * .14);
  const T = p.tailSide || 1;
  tail(c, [[T * 52, -26], [T * 112, -18], [T * (142 + tl * 6), -58 - tl * 10], [T * (128 + tl * 26), -108 - tl * 8], [T * (152 + tl * 34), -138 + tl * 6]]);
  c.rotate(lean);
  const w = 1 + b * .018;
  const body = [[0, -212], [-46, -200], [-72 * w, -158], [-92 * w, -100], [-104 * w, -46], [-88, -8], [-40, 3], [0, 5], [40, 3], [88, -8], [104 * w, -46], [92 * w, -100], [72 * w, -158], [46, -200]];
  const bp = fur(body, 3, 8);
  paint(c, bp, rad(c, -20, -120, 170, '#443b38', '#2f2927', FUR_D), '#171413', 2);
  c.save(); c.clip(bp);
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, y = -170 + i * 13; ink(c, [[s * (58 + i * 2.4), y], [s * (66 + i * 2.6), y + 14]], 2.6, '#7a6a63', .38); }
  c.restore();
  // haunches + hind toes
  for (const s of [-1, 1]) { ink(c, [[s * 58, -92], [s * 88, -62], [s * 84, -22]], 3, '#7a6a63', .5); paint(c, fur([[s * 44, -10], [s * 62, -20], [s * 88, -14], [s * 90, 4], [s * 62, 9], [s * 44, 5]], 1.2, 6), FUR, '#171413', 2); if (wai > .5) pawPads(c, s * 68, -3, .7); }
  patch(c, 0, -132, 1.05);
  const pw = p.paw || 0, fl = p.kneadL || 0, fr = p.kneadR || 0;
  const leg = (s) => {
    const up = s > 0 ? Math.max(wai, pw) : wai, k = s > 0 ? fr : fl, only = s > 0 && pw > wai;
    const tx = only ? lerp(24, 70, up) : lerp(24, 15, up), ty = only ? lerp(-12, -214 + (p.wave || 0) * 10, up) : lerp(-12, -150, up) - k * 14;
    foreleg(c, [[s * 38, -128], [s * lerp(31, only ? 70 : 54, up), lerp(-70, -112, up)], [s * tx, ty]], up);
  };
  if (wai > .4) collar(c, 50, p.bell || 0, -183);
  leg(-1); leg(1);
  if (wai <= .4) collar(c, 50, p.bell || 0, -183);
  at(c, (p.hx || 0), -248 + (p.hy || 0) - 8 + b * 1.5, p.tilt || 0, 1, () => catHead(c, p));
  c.restore();
}
/* resting on the desk: curl -> wake -> stretch -> paw on the letter. faces left */
function catDesk(c, p = {}) {
  const st = p.stretch || 0, up = p.up || 0, b = p.breath || 0, r = p.reach || 0;
  const curl = [[-128, -28], [-122, -66 - b * 2], [-78, -100 - b * 5], [-10, -114 - b * 7], [62, -106 - b * 6], [116, -72 - b * 3], [130, -32], [104, -4], [40, 4], [-40, 5], [-100, 1]];
  const strc = [[-120, -16], [-110, -48], [-66, -74], [-6, -112], [64, -166], [118, -150], [134, -84], [112, -8], [66, -2], [-20, -20], [-90, -6]];
  const body = mix(curl, strc, st);
  const tw = p.tail || 0;
  if (st > .02) tail(c, mix([[100, -40], [118, -36], [124, -20], [90, -8], [40, -4]], [[104, -132], [140, -190], [134 + tw * 16, -240], [150 + tw * 24, -278], [176 + tw * 24, -282]], st));
  if (st > .3) paint(c, tube([[92, -70], [104, -36], [100, -8]], [52, 38, 32]), FUR_D, '#171413', 2);
  const bp = fur(body, 3.2, 8);
  paint(c, bp, rad(c, 0, -100, 190, '#463d3a', '#2f2927', FUR_D), '#171413', 2);
  c.save(); c.clip(bp);
  for (let i = 0; i < 16; i++) { const x = -90 + i * 13, y = -92 + Math.abs(i - 8) * 5 - st * (i - 4) * 3; ink(c, [[x, y], [x + 11, y + 7]], 2.6, '#7a6a63', .45); }
  if (st < .5) { c.globalAlpha = 1 - st * 2; ink(c, [[52, -20], [88, -40], [96, -78]], 4, '#7a6a63', .5); }
  c.restore();
  if (st <= .02) tail(c, [[112, -26], [70, -8 + tw * 2], [10, -4], [-46, -8], [-84 - tw * 4, -20]], 27);
  const hx = lerp(lerp(-92, -112, up), -128, st) - r * 8 + (p.hx || 0), hy = lerp(lerp(-46, -118, up), -66, st) + (p.hy || 0);
  // reaching front paws
  if (st > .05) for (const o of [0, 26]) foreleg(c, [[-70 + o, -36], [-120 + o * .8 - 30 * st, -16], [-150 + o - 60 * st, -14]], 0);
  if (up > .1) { patch(c, hx + 16, hy + 72, .8 * up); }
  if (r > .01) foreleg(c, [[-84, -48], [-130 - r * 34, -40 - Math.sin(r * Math.PI) * 50], [-150 - r * 66, -14 - Math.sin(r * Math.PI) * 44]], 0);
  else if (up > .3 && st < .5) { foreleg(c, [[-96, -34], [-112, -20], [-126, -13]], 0); foreleg(c, [[-64, -30], [-76, -18], [-88, -12]], 0); }
  if (up > .3) at(c, hx + 8, hy + 62, .12, 1, () => collar(c, 40, p.bell || 0, 0));
  at(c, hx, hy, lerp(-.28, 0, up) + (p.tilt || 0) + st * -.1, .94, () => catHead(c, p));
}
/* walking straight toward us. phase in radians */
function catWalk(c, p = {}) {
  const ph = p.phase || 0, k = p.stride == null ? 1 : p.stride, s1 = Math.sin(ph), c1 = Math.cos(ph), bob = Math.abs(c1) * 7 * k, sw = s1 * 7 * k;
  const tt = Math.sin(ph * .5 + (p.time || 0) * 1.4);
  tail(c, [[10 + sw, -170], [22 + sw, -230], [30 + tt * 24, -286], [22 + tt * 52, -334], [48 + tt * 62, -372]], 26);
  // hind legs
  for (const s of [-1, 1]) { const l = Math.max(0, -s * s1) * k; paint(c, tube([[s * 56 + sw, -90], [s * 62 + sw * .6, -44 - l * 8], [s * 56, -14 - l * 22]], [54, 40, 36]), '#231f1e', '#151211', 2); }
  const body = fur([[sw, -218 + bob], [-58 + sw, -206 + bob], [-94 + sw, -150 + bob], [-90 + sw, -88 + bob], [-46 + sw * .7, -56 + bob], [0 + sw * .7, -50 + bob], [46 + sw * .7, -56 + bob], [90 + sw, -88 + bob], [94 + sw, -150 + bob], [58 + sw, -206 + bob]], 3, 8);
  paint(c, body, rad(c, -20 + sw, -160, 140, '#443b38', '#2f2927', FUR_D), '#171413', 2);
  for (const s of [-1, 1]) {
    const l = Math.max(0, s * s1) * k, fwd = s * c1 * k; // lifted leg swings forward
    foreleg(c, [[s * 36 + sw, -112 + bob], [s * (34 - fwd * 4) + sw * .5, -62 - l * 16], [s * (24 + l * 8), -14 - l * 34 + fwd * 5]], 0);
  }
  patch(c, sw * 1.1, -118 + bob, 1);
  collar(c, 47, (p.bell || 0) + s1 * .5 * k, -166 + bob);
  at(c, sw * 1.2 + (p.hx || 0), -238 + bob * .8 + (p.hy || 0), (p.tilt || 0) + s1 * .035 * k, 1, () => catHead(c, p));
}
/* side walk for the little fence scene. faces right */
function catSide(c, ph, t) {
  const s = Math.sin(ph), k = Math.cos(ph), b = Math.abs(k) * 4;
  const L = (x, a, lift, dark) => limb(c, [[x, -66 + b], [x + a * 14, -34], [x + a * 26, -8 - lift * 14]], [46, 27, 24], dark ? FUR_D : '#302a28');
  tail(c, [[-88, -88 + b], [-126, -112], [-140, -160 + Math.sin(t * 2) * 6], [-122 + Math.sin(t * 2) * 12, -198], [-140 + Math.sin(t * 2) * 18, -222]], 22);
  L(-58, -s, Math.max(0, k), 1); L(60, s, Math.max(0, -k), 1);
  paint(c, fur([[-94, -70 + b], [-86, -112 + b], [-30, -124 + b], [40, -120 + b], [88, -112 + b], [92, -70 + b], [40, -42 + b], [-50, -40 + b]], 3, 8), rad(c, 0, -120, 130, '#443b38', '#2f2927', FUR_D), '#171413', 2);
  L(-72, s, Math.max(0, -k)); L(76, -s, Math.max(0, k));
  at(c, 92, -112 + b, .2, 1, () => collar(c, 32, s * .5, 0));
  at(c, 112, -152 + b + s * 2, .03 * s, .74, () => catHead(c, { yaw: .75, look: [.4, 0], blink: Math.sin(t * .9) > .985 ? 1 : 0 }));
}
/* on her back, paws in the air. origin = floor centre */
function catRoll(c, p = {}) {
  const w = p.wig || 0;
  tail(c, [[104, -30], [150, -22], [176, -52 + w * 8], [166 + w * 10, -92], [190 + w * 14, -112]]);
  for (const x of [54, 84]) paint(c, tube([[x, -76], [x + 14 + w * 5, -118], [x + 4 + w * 10, -140]], [42, 32, 32]), FUR, '#171413', 2);
  paint(c, fur([[-90, -30], [-78, -84], [-20, -104], [50, -108], [106, -84], [124, -40], [100, -2], [20, 5], [-60, 2]], 3, 8), rad(c, 0, -80, 150, '#4a413e', '#312b29', FUR_D), '#171413', 2);
  pawPads(c, 58 + w * 10, -146, .8); pawPads(c, 90 + w * 10, -146, .8);
  patch(c, -52, -64, .9);
  foreleg(c, [[-40, -80], [-30 + w * 4, -120], [-54 + w * 8, -140]], 1); foreleg(c, [[-6, -84], [12 + w * 4, -122], [-10 + w * 8, -144]], 1);
  at(c, -84, -46, 1.35, 1, () => collar(c, 42, w, 0));
  at(c, -138, -58 + w * 3, -.62 + w * .06, .96, () => catHead(c, { blink: p.blink == null ? 1 : p.blink, earL: w, look: [0, 0] }));
}
window.Rig = { TAU, lerp, clamp, mix, sample, blob, curve, fur, tube, ink, paint, union, lin, rad, at, poly, INK, hash,
  hairBack, torso, head, headPos, sleeve, hand, waiHands, skirt, lap, catHead, collar, patch, tail, pawPads, catSit, catDesk, catWalk, catSide, catRoll };
})();
