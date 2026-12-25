/* ehcrea tools: hero launch pad and the scroll story. Everything is drawn in code on two canvases. */
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const pop = t => { t = clamp(t); return t === 0 ? 0 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2); };
const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
let dpr = 1;

/* ---------- drawing kit ---------- */
const NOISE = (() => {
  const c = mk(256, 256), x = c.getContext('2d'), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const r = Math.random(); d.data[i + 3] = r < .45 ? 0 : 255 * Math.pow((r - .45) / .55, .7); }
  x.putImageData(d, 0, 0); return c;
})();
const tinted = {};
const tint = col => {
  if (tinted[col]) return tinted[col];
  const c = mk(256, 256), x = c.getContext('2d'); x.drawImage(NOISE, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, 256, 256);
  return tinted[col] = c;
};
const box = (p, x, y, w, h) => { p.b = [x, y, w, h]; return p; };
const R = (x, y, w, h, r = 0) => { const p = new Path2D(); r ? p.roundRect(x, y, w, h, r) : p.rect(x, y, w, h); return box(p, x, y, w, h); };
const O = (x, y, r, q = r) => { const p = new Path2D(); p.ellipse(x, y, r, q, 0, 0, TAU); return box(p, x - r, y - q, 2 * r, 2 * q); };
const P = (...a) => {
  const p = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < a.length; i += 2) { i ? p.lineTo(a[i], a[i + 1]) : p.moveTo(a[i], a[i + 1]); x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); }
  p.closePath(); return box(p, x0, y0, x1 - x0, y1 - y0);
};
const D = (d, x, y, w, h) => box(new Path2D(d), x, y, w, h);

let tmp = mk(1, 1), tx = tmp.getContext('2d');
class Pen {
  constructor(ctx, fine) { this.c = ctx; this.fine = fine; }
  /* fill, then optional grain of a second colour that fades in towards one side: t b l r, or o for even */
  f(s, col, g, dir = 'b', amt = .8) {
    const c = this.c; c.fillStyle = col; c.fill(s);
    if (g) this.fine ? this.grain(s, g, dir, amt) : this.quick(s, g, amt * .45);
    return this;
  }
  quick(s, g, a) { const c = this.c; c.save(); c.globalAlpha *= a; c.fillStyle = c.createPattern(tint(g), 'repeat'); c.fill(s); c.restore(); }
  grain(s, g, dir, amt) {
    const c = this.c, cv = c.canvas, m = c.getTransform(), [x, y, w, h] = s.b;
    if (tmp.width < cv.width || tmp.height < cv.height) { tmp = mk(Math.max(tmp.width, cv.width), Math.max(tmp.height, cv.height)); tx = tmp.getContext('2d'); }
    const q = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, b]) => m.transformPoint({ x: a, y: b }));
    const X0 = clamp(Math.floor(Math.min(...q.map(p => p.x))) - 1, 0, cv.width), Y0 = clamp(Math.floor(Math.min(...q.map(p => p.y))) - 1, 0, cv.height);
    const X1 = clamp(Math.ceil(Math.max(...q.map(p => p.x))) + 1, 0, cv.width), Y1 = clamp(Math.ceil(Math.max(...q.map(p => p.y))) + 1, 0, cv.height);
    if (X1 <= X0 || Y1 <= Y0) return;
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over'; tx.clearRect(X0, Y0, X1 - X0, Y1 - Y0);
    tx.setTransform(m);
    if (dir === 'o') tx.fillStyle = g;
    else {
      const G = { b: [x, y, x, y + h], t: [x, y + h, x, y], r: [x, y, x + w, y], l: [x + w, y, x, y] }[dir];
      const gr = tx.createLinearGradient(...G); gr.addColorStop(0, g + '00'); gr.addColorStop(.25, g + '10'); gr.addColorStop(1, g); tx.fillStyle = gr;
    }
    tx.fill(s);
    tx.globalCompositeOperation = 'destination-in';
    const n = Math.max(1, dpr * .8); tx.setTransform(n, 0, 0, n, 0, 0); tx.fillStyle = tx.createPattern(NOISE, 'repeat');
    tx.save(); tx.beginPath(); tx.rect(X0 / n, Y0 / n, (X1 - X0) / n, (Y1 - Y0) / n); tx.clip(); tx.fillRect(X0 / n, Y0 / n, (X1 - X0) / n, (Y1 - Y0) / n); tx.restore();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = amt; c.drawImage(tmp, X0, Y0, X1 - X0, Y1 - Y0, X0, Y0, X1 - X0, Y1 - Y0); c.restore();
  }
  s(s, col, w = 3) { const c = this.c; c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(s); return this; }
  l(col, w, ...a) { const p = new Path2D(); for (let i = 0; i < a.length; i += 2) i ? p.lineTo(a[i], a[i + 1]) : p.moveTo(a[i], a[i + 1]); return this.s(p, col, w); }
  at(x, y, fn, rot = 0, sx = 1, sy = sx) { const c = this.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy); fn(this); c.restore(); return this; }
  text(t, x, y, size, col, al = 'center', w = 800) { const c = this.c; c.font = `${w} ${size}px "Sofia XC","Arial Narrow",sans-serif`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(t, x, y); return this; }
}
/* sprite with origin (ox, oy) in world units */
const sprite = (w, h, ox, oy, k, fn) => {
  const c = mk(w * k, h * k), x = c.getContext('2d'); x.setTransform(k, 0, 0, k, ox * k, oy * k); fn(new Pen(x, true)); return { c, w: c.width / k, h: c.height / k, ox, oy };
};
const put = (ctx, s, x = 0, y = 0, k = 1) => ctx.drawImage(s.c, x - s.ox * k, y - s.oy * k, s.w * k, s.h * k);

/* ---------- colour worlds ---------- */
const HOLD = { sky: ['#071230', '#102A66', '#3566B8'], sun: '#EAF2FF', ring: '#B4CBF0', glow: '#7FB0FF', cloud: '#5C88D0', far: '#6E97DA', mid: '#4470BC', near: '#28498C', sea: '#9CBDF0', tree: '#0E2150', soil: '#0F2456', soil2: '#081536', dark: '#040B1F', white: '#F1F6FF', shade: '#7C98CC', acc: '#2F6BEB', acc2: '#143A8C', pad: '#86A9E4', pad2: '#0A1A42', win: '#FFE9A8', leaf: '#0A1C48', flower: '#FF7A59', stem: '#4FA3A5' };
const GO = { sky: ['#1048B0', '#2470DC', '#8CC6F8'], sun: '#FFF8DC', ring: '#F0DFA8', glow: '#E4F2FF', cloud: '#B4DAFB', far: '#B2D8F8', mid: '#7FB6EC', near: '#4684D0', sea: '#DDF0FF', tree: '#1B4A94', soil: '#1A4C9E', soil2: '#103574', dark: '#07183E', white: '#FFFFFF', shade: '#98B9E6', acc: '#1F62E0', acc2: '#123E96', pad: '#C4DFFA', pad2: '#143C80', win: '#FFE9A8', leaf: '#123A7C', flower: '#FF7A59', stem: '#0E5C70' };
const I = { cream: '#DCE8FB', salmon: '#8FB0EA', rose: '#4F78CC', red: '#2F6BEB', deep: '#163478', dark: '#0B1D4A', ink: '#050C22', white: '#F1F6FF', sand: '#8DA6D2', green: '#35C9B4', teal: '#137C86', glow: '#FFE9A8', amber: '#F2A53A', hot: '#FF6B4A' };

/* ---------- shared props ---------- */
const ROCKET_H = 430;
function rocket(p, C) {
  // side boosters
  for (const s of [-1, 1]) p.at(s * 50, 0, p => {
    p.f(P(-12, -4, 12, -4, 17, 10, -17, 10), C.dark);
    p.f(D('M-18-4V-208Q-16-238 0-252Q16-238 18-208V-4Z', -18, -252, 36, 248), C.acc, C.acc2, 'l', .95);
    p.f(R(-18, -200, 36, 9), C.white); p.f(R(-18, -34, 36, 14), C.white, C.shade, 'l');
  });
  p.f(P(-20, -8, 20, -8, 27, 12, -27, 12), C.dark, C.acc2, 't', .7);
  p.f(R(-34, -292, 68, 286), C.white, C.shade, 'l', .95);
  p.f(R(-34, -286, 68, 12), C.acc, C.acc2, 'l'); p.f(R(-34, -126, 68, 5), C.acc); p.f(R(-34, -44, 68, 38), C.acc, C.acc2, 'l');
  for (let i = -24; i < 30; i += 12) p.f(R(i, -270, 4, 20), C.acc2);
  p.at(8, -135, p => p.text('ehcrea', 0, 0, 34, C.acc, 'left'), -Math.PI / 2);
  // fairing
  p.f(D('M-34-292L-42-312V-366Q-38-410 0-432Q38-410 42-366V-312L34-292Z', -42, -432, 84, 140), C.white, C.shade, 'l', 1);
  p.f(D('M-22-414Q-12-425 0-432Q12-425 22-414Z', -22, -432, 44, 18), C.acc);
  p.l(C.shade, 1.5, 0, -414, 0, -296);
  p.f(O(0, -346, 15), C.acc); p.f(O(0, -346, 10), C.win);
}
function lattice(p, col, x, y0, y1, w0, w1, n, lw) {
  const X = (t, s) => x + s * mix(w0, w1, t) / 2, Y = t => mix(y0, y1, t);
  p.l(col, lw * 1.5, X(0, -1), Y(0), X(1, -1), Y(1)).l(col, lw * 1.5, X(0, 1), Y(0), X(1, 1), Y(1));
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; p.l(col, lw, X(a, -1), Y(a), X(b, 1), Y(b)).l(col, lw, X(a, 1), Y(a), X(b, -1), Y(b)).l(col, lw, X(b, -1), Y(b), X(b, 1), Y(b)); }
}
function padBase(p, C, x0, x1) {
  p.f(R(x0, -34, x1 - x0, 62), C.pad2, C.dark, 'b', .7);
  for (let x = x0 + 90; x < x1; x += 90) p.l(C.dark, 2, x, -20, x, 26);
  p.f(R(x0, -40, x1 - x0, 12), C.pad, C.acc, 'b', .35);
  for (let x = x0 + 45; x < x1; x += 45) p.l(C.acc2, 1, x, -39, x, -30);
  for (let i = 0; i < 3; i++) p.f(R(x0 - 18 * (i + 1), -40 + 20 * (i + 1) - 6, 18.5, 54 - 20 * i), i % 2 ? C.acc : C.pad2);
  p.f(P(-78, -40, 78, -40, 60, -22, -60, -22), C.dark);
  p.f(R(-72, -52, 24, 14), C.dark); p.f(R(48, -52, 24, 14), C.dark);
}
function tower(p, C) {
  lattice(p, C.dark, 122, -40, -470, 44, 36, 13, 2.6);
  for (const y of [-130, -230, -330]) p.f(R(98, y, 50, 6), C.dark);
  p.f(R(96, -484, 52, 14), C.acc, C.acc2, 'r'); p.l(C.dark, 4, 122, -484, 122, -520); p.f(O(122, -522, 5), C.dark);
}
function swingArm(p, C, a) { // a: 0 closed, 1 swung up
  p.at(104, -318, p => {
    p.f(R(-66, -7, 66, 14), I.hot, '#A8341F', 'l'); p.f(R(-40, -7, 12, 14), C.white); p.f(R(-72, -13, 10, 26, 3), C.white, C.shade, 'b');
  }, a * 1.05);
  p.f(O(104, -318, 7), C.dark);
}
function lamp(p, C, go, x, y) {
  p.f(R(x - 9, y - 19, 18, 38, 6), C.dark); p.f(O(x, y - 8, 5.5), go ? '#4A2030' : '#FF5136'); p.f(O(x, y + 8, 5.5), go ? '#4DF0C0' : '#1A3C50');
}
function halo(ctx, x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.slice(0, 7) + '00'); ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore(); }
function engineer(p, C, up, t) {
  const coat = C.acc2, br = Math.sin(t * 2) * .6;
  p.f(R(-8, -30, 7, 28), C.dark); p.f(R(2, -30, 7, 28), C.dark); p.f(R(-9, -4, 12, 4, 2), C.dark); p.f(R(1, -4, 13, 4, 2), C.dark);
  p.f(D('M-11-24Q-13-56-8-66Q0-72 9-66Q14-54 12-24Z', -13, -72, 27, 48), coat, C.dark, 'l'); p.f(R(-11, -46, 23, 5), C.win);
  p.f(R(-3, -74, 7, 8), '#F0B08C'); p.f(O(1, -80 + br, 8.5), '#F7C3A0');
  p.f(D(`M-10 ${-82 + br}Q-9 ${-94 + br} 1 ${-94 + br}Q11 ${-94 + br} 11 ${-83 + br}H16V${-80 + br}H-10Z`, -10, -94, 26, 14), '#FFC247');
  // clipboard arm
  p.l(coat, 6, -7, -60, -14, -46, -4, -42); p.at(-3, -42, p => { p.f(R(-3, -9, 11, 15, 1), C.white); p.l(C.shade, 1, -1, -5, 6, -5).l(C.shade, 1, -1, -1, 6, -1); }, -.2);
  // flag arm
  p.at(8, -62, p => { p.l(coat, 6, 0, 0, 0, 22); p.f(O(0, 25, 3.6), '#F7C3A0'); p.l(C.white, 2, 0, 20, 0, 50); const w = Math.sin(t * 7) * 3 * up; p.f(P(0, 50, 24, 46 + w, 22, 32 + w, 0, 34), '#19B27C'); }, -up * 2.75 - .12);
}
function dog(p, C, t, happy) {
  p.f(D('M-12 0Q-14-20-3-27Q0-34 8-34L19-28Q20-24 12-23Q12-12 11 0Z', -14, -34, 34, 34), C.dark); p.f(P(-1, -31, 3, -40, 8, -32), C.dark); p.f(O(9, -29, 1.3), C.win);
  p.l(C.dark, 4, -10, -4, -20, -8 - Math.sin(t * (happy ? 14 : 3)) * 5); p.l(C.flower, 3, -2, -23, 9, -21);
}
function cypress(p, C, x, y, h) { p.f(D(`M${x} ${y - h}Q${x + h * .17} ${y - h * .4} ${x + h * .1} ${y - h * .12}Q${x} ${y - h * .04} ${x - h * .1} ${y - h * .12}Q${x - h * .17} ${y - h * .4} ${x} ${y - h}Z`, x - h * .15, y - h, h * .3, h), C.tree, C.near, 'l', .8); p.l(C.tree, 2, x, y - h * .1, x, y); }
function tuft(p, C, x, y, i, fl) {
  for (let j = 0; j < 4; j++) { const a = (rnd(i * 9 + j) - .5) * 16, h = 9 + rnd(i * 7 + j) * 15; p.l(j % 2 ? C.leaf : C.dark, 1.6, x + j * 3, y, x + j * 3 + a, y - h); }
  if (fl) { const h = 20 + rnd(i) * 16, a = (rnd(i + 3) - .5) * 8; p.l(C.stem, 1.8, x + 4, y, x + 4 + a, y - h); p.at(x + 4 + a, y - h, p => p.f(D('M-6-3Q-3-7 0-4Q3-7 6-3Q5 4 0 4Q-5 4-6-3Z', -6, -7, 12, 11), C.flower)); }
}
function bird(p, col, fly, t, i) {
  if (!fly) { p.f(D('M-9 6L-3-6Q0-14 5-14L10-11L6-9Q7-2 0 1Z', -9, -14, 19, 20), col); return; }
  const w = Math.sin(t * 15 + i) * 11; p.f(D('M-12 2Q-2-5 8-3L13-1L7 2Q0 5-12 2Z', -12, -5, 25, 10), col); p.f(P(-4, -1, 4, -2, -3, -w - 3), col);
}
const altitude = t => t < .9 ? 0 : 34 * Math.pow(t - .9, 2.55);
let puffs = {};
const puff = (C, k) => puffs[C.white + k] || (puffs[C.white + k] = sprite(104, 104, 52, 52, k, p => p.f(O(0, 0, 50), C.white, C.shade, 'b', .75)));
function smoke(ctx, C, t, k) {
  if (t <= 0) return; const s = puff(C, k), y = altitude(t);
  for (let i = 0; i < 60; i++) {
    const born = i * .055, a = t - born; if (a < 0) continue;
    const life = clamp(1 - (t - 3.4 - i * .03) / 2.4); if (!life) continue;
    let x, yy, r;
    if (i % 4 === 3) { const h = altitude(born + .5); x = (rnd(i) - .5) * 26; yy = -34 - h * .8 + a * 10; r = 9 + a * 13; if (h > y) continue; }
    else { const side = i % 2 ? 1 : -1, d = (90 + rnd(i) * 240) * (1 - Math.exp(-a * 1.25)); x = side * d; yy = -46 - rnd(i + 9) * 36 * clamp(a) - a * 7; r = 12 + 44 * (1 - Math.exp(-a * .9)) * (.55 + rnd(i + 4) * .6); }
    yy = Math.min(yy, 24 - r); ctx.globalAlpha = Math.min(1, life * 1.4); put(ctx, s, x, yy, r / 50);
  }
  ctx.globalAlpha = 1;
}
function flame(p, t, T) {
  if (t < .35) return; p.c.save(); p.c.beginPath(); p.c.rect(-200, -60, 400, 76 + altitude(t)); p.c.clip(); const pw = clamp((t - .35) / .6), f = 1 + Math.sin(T * 47) * .1 + Math.sin(T * 31) * .08;
  for (const [x, w, h] of [[-50, 13, 70], [50, 13, 70], [0, 20, 110]]) {
    const H = h * pw * f; p.f(D(`M${x - w} 10Q${x - w * .9} ${H * .5} ${x} ${H + 10}Q${x + w * .9} ${H * .5} ${x + w} 10Z`, 0, 0, 1, 1), '#FFB03A'); p.f(D(`M${x - w * .55} 10Q${x - w * .5} ${H * .35} ${x} ${H * .62 + 10}Q${x + w * .5} ${H * .35} ${x + w * .55} 10Z`, 0, 0, 1, 1), '#FFF8D0');
  }
  p.c.restore();
}

/* the telescope, gaining one part per workshop. u = story position */
function telescope(p, u, T) {
  const a = i => pop((u - (i - .3)) / .4), part = (i, x, y, fn) => { const k = i ? a(i) : 1; if (k > 0) p.at(x, y, fn, 0, k); };
  part(10, -20, -92, p => { for (const s of [-1, 1]) { p.l(I.white, 3, 0, 14, s * 18, -4); p.at(s * 50, -10, p => { p.f(R(-36, -13, 72, 26, 2), '#24519C', '#0B2050', 'b'); for (let i = -24; i < 36; i += 12) p.l('#8FB8F2', 1, i, -13, i, 13); p.l('#8FB8F2', 1, -36, 0, 36, 0); p.s(R(-36, -13, 72, 26, 2), I.white, 2); }); } });
  part(1, 0, -16, p => { for (const x of [-52, 40]) { p.f(R(x - 14, 8, 28, 7), I.sand, I.dark); p.l(I.white, 3, x - 9, 8, x - 9, -14).l(I.white, 3, x + 9, 8, x + 9, -14); } });
  // truss frame
  p.l(I.salmon, 3.5, -92, -84, 84, -84).l(I.salmon, 3.5, -92, -30, 84, -30); for (let x = -92; x < 80; x += 35.2) p.l(I.salmon, 2.4, x, -84, x + 35.2, -30).l(I.salmon, 2.4, x, -30, x + 35.2, -84).l(I.salmon, 3, x, -84, x, -30); p.l(I.salmon, 3, 84, -84, 84, -30);
  part(5, -4, -57, p => { p.f(R(-60, -30, 152, 60, 4), u > 6 ? '#F4C25A' : I.white, u > 6 ? '#B5651E' : I.sand, 'b', .9); for (let x = -50; x < 90; x += 20) { p.f(O(x, -24, 2), I.dark); p.f(O(x, 24, 2), I.dark); } p.f(R(-60, -5, 152, 10), I.red, I.deep); });
  part(2, -76, -57, p => { p.f(O(0, 0, 11, 28), '#FFE08A', '#D98A2B', 'b'); p.f(O(2, 0, 6, 19), '#FFF8DC'); p.l(I.dark, 4, -12, -20, -12, 20); });
  part(3, 14, -57, p => { p.f(R(-9, -37, 18, 74, 4), I.dark, I.red, 't', .6); p.f(O(0, 0, 11), I.salmon); p.at(0, 0, p => p.l(I.ink, 3, -7, 0, 7, 0).l(I.ink, 3, 0, -7, 0, 7), T * 1.5); });
  part(4, -52, -96, p => { for (let i = 0; i < 6; i++) p.f(R(-21 + i * 7, -13, 4, 20), I.white, I.sand); p.f(R(-24, 6, 46, 6), I.red); });
  part(7, 88, -57, p => { p.f(R(-5, -33, 10, 66, 5), I.green, I.teal); });
  part(8, 96, -57, p => { p.at(0, -33, p => p.f(R(0, -4, 7, 66, 2), I.white, I.sand, 'b'), -.95 + Math.sin(T * .8) * .06); });
  part(9, 58, -92, p => { p.l(I.white, 3, 0, 6, 0, -8); p.f(D('M-15-22Q0 2 15-22Z', -15, -22, 30, 24), I.white, I.sand); p.l(I.red, 2, 0, -12, 0, -26); p.f(O(0, -27, 3), I.red); });
}
function cart(p, C, roll) {
  p.f(R(-118, -22, 236, 12, 3), C.red, C.deep, 'b'); p.f(R(-108, -26, 216, 5), I.sand);
  for (const x of [-88, -52, 52, 88]) { p.f(O(x, -8, 9), I.ink); p.f(O(x, -8, 5), I.salmon); p.at(x, -8, p => p.l(I.ink, 1.6, -4, 0, 4, 0).l(I.ink, 1.6, 0, -4, 0, 4), roll); }
  p.f(R(108, -34, 14, 16, 2), I.dark); p.f(O(120, -26, 4), I.glow);
}

/* ---------- workshops: interior is 912 wide, floor at y 290 ---------- */
const PITCH = 940, FLOOR = -164, IN = 290;
const lampAt = (p, x, y = 34) => { p.l(I.ink, 2, x, 0, x, y); p.f(P(x - 20, y + 14, x - 6, y, x + 6, y, x + 20, y + 14), I.red, I.deep, 'r'); p.f(O(x, y + 16, 7), I.glow); };
const table = (p, x, w, y = 212) => { p.f(R(x + 12, y + 8, 12, 78 - (y - 212)), I.dark); p.f(R(x + w - 24, y + 8, 12, 78 - (y - 212)), I.dark); p.f(R(x, y, w, 12), I.red, I.deep, 'r'); };
const cabinet = (p, x, y, w, h, nx, ny, c = I.rose) => { p.f(R(x, y, w, h), c, I.deep, 'r'); const a = w / nx, b = h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { p.s(R(x + i * a + 3, y + j * b + 3, a - 6, b - 6), I.deep, 1.6); p.f(R(x + i * a + a * .3, y + j * b + b * .32, a * .4, b * .24), I.white); } };
const poster = (p, x, y, w, h) => p.f(R(x, y, w, h), I.white, I.sand, 'b', .5);
const plant = (p, x, y) => { p.f(P(x - 16, y - 30, x + 16, y - 30, x + 11, y, x - 11, y), I.rose, I.deep, 'l'); for (const [a, h] of [[-.6, 60], [-.2, 84], [.25, 74], [.65, 54]]) p.at(x, y - 28, p => { p.l(I.teal, 3, 0, 0, 0, -h * .7); p.f(O(0, -h * .8, 10, h * .3), I.teal, '#053D2C', 'l'); }, a); };
const gauge = (p, x, y, r) => { p.f(O(x, y, r), I.ink); p.f(O(x, y, r - 4), I.white); for (let i = 0; i < 9; i++) { const a = Math.PI * (.75 + i * 1.5 / 8); p.l(I.ink, 2, x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11), x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7)); } };
const needle = (p, x, y, r, v, col = I.hot) => { const a = Math.PI * (.75 + 1.5 * v); p.l(col, 3, x, y, x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); p.f(O(x, y, 4), I.ink); };
const curve = (p, f, x0, x1, col, w = 3, n = 60) => { const a = []; for (let i = 0; i <= n; i++) { const x = mix(x0, x1, i / n); a.push(x, f(x, i / n)); } p.l(col, w, ...a); };
const hexnut = (p, x, y, r, c = I.sand, h = 0) => { const a = []; for (let i = 0; i < 6; i++) a.push(x + r * Math.cos(i * TAU / 6 + h), y + r * Math.sin(i * TAU / 6 + h)); p.f(P(...a), c, I.dark, 'b', .6); p.f(O(x, y, r * .5), I.dark); };

const ROOMS = [
 { wall: I.cream, draw(p) { // fits: giant caliper, block stack
    cabinet(p, 60, 60, 150, 130, 4, 4); poster(p, 640, 52, 190, 110); p.l(I.ink, 2, 655, 146, 815, 146); for (let i = 0; i < 13; i++) { const h = 78 * Math.exp(-Math.pow((i - 6) / 2.6, 2)); p.f(R(660 + i * 12, 146 - h, 9, h), I.salmon, I.red, 't'); }
    table(p, 230, 420); const c = [I.red, I.sand, I.teal, I.salmon, I.white]; let x = 318; [54, 38, 62, 30, 46].forEach((w, i) => { p.f(R(x, 138, w, 74), c[i], I.dark, 'r', .55); x += w; });
    plant(p, 700, 286); p.f(R(746, 236, 90, 54), I.deep, I.ink); },
   live(p, t) { const j = 4 + 4 * Math.sin(t * 1.6), x0 = 318, x1 = 548 + j; p.f(R(270, 88, 370, 22, 3), I.white, I.sand); for (let i = 0; i < 34; i++) p.l(I.ink, 1.4, 280 + i * 10.4, 110, 280 + i * 10.4, i % 5 ? 104 : 99); p.f(P(x0, 88, x0 - 34, 88, x0 - 34, 130, x0 - 12, 206, x0, 206), I.ink); p.f(P(x1, 82, x1 + 60, 82, x1 + 60, 124, x1 + 34, 130, x1 + 12, 206, x1, 206), I.red); p.f(R(x1 + 10, 90, 40, 20, 2), '#CFE4F8'); p.text((230 + j / 10).toFixed(2), x1 + 30, 107, 18, I.ink); } },
 { wall: I.salmon, draw(p) { // flexures
    poster(p, 70, 60, 150, 104); for (let i = 0; i < 4; i++) { p.l(I.sand, 2, 84, 78 + i * 22, 206, 78 + i * 22); curve(p, (x, k) => 78 + i * 22 + k * k * (3 - k) * (3 + i * 3), 84, 206, I.red, 3); } p.f(R(78, 70, 7, 88), I.ink);
    table(p, 240, 420); p.f(R(270, 192, 360, 20), I.ink, I.deep, 't'); cabinet(p, 690, 66, 150, 200, 3, 5, I.red); p.f(R(80, 210, 110, 80), I.deep, I.ink); hexnut(p, 135, 192, 20); },
   live(p, t) { const d = 24 * Math.sin(t * 1.7), y = 78 + Math.abs(d) * .12; for (const x of [300, 330, 570, 600]) p.s(D(`M${x} 194C${x} 150 ${x + d} 140 ${x + d} ${y + 22}`, 0, 0, 1, 1), I.white, 5); p.f(R(280 + d, y, 340, 26, 3), I.red, I.deep, 'b'); p.f(O(450 + d, y - 24, 24), I.sand, I.dark); p.f(O(450 + d, y - 24, 10), I.dark); gauge(p, 450, 156, 27); needle(p, 450, 156, 27, .5 + d / 60); p.l(I.ink, 4, 476, 156, 500, 156); } },
 { wall: I.cream, draw(p) { // optics
    p.f(R(44, 26, 824, 230), I.dark, I.deep, 't', .8); poster(p, 690, 50, 140, 84); p.s(O(760, 92, 30), I.red, 3); p.s(O(760, 92, 18), I.red, 2); p.l(I.ink, 1.5, 722, 92, 798, 92).l(I.ink, 1.5, 760, 58, 760, 126);
    table(p, 90, 720); p.f(R(112, 150, 96, 42, 4), I.red, I.deep); p.f(R(150, 192, 20, 20), I.sand); for (const x of [300, 520]) { p.f(R(x - 5, 186, 10, 26), I.sand); p.f(R(x - 18, 206, 36, 7), I.sand); } p.f(R(675, 190, 10, 22), I.sand); },
   live(p, t) { const w = Math.sin(t * 1.2) * 3; const c = p.c; c.save(); c.globalAlpha = .85; p.f(P(208, 168, 300, 140, 300, 200, 208, 174), '#FF5B3D'); p.f(P(300, 140, 520, 152 + w, 520, 188 - w, 300, 200), '#FF5B3D'); p.f(P(520, 152 + w, 678, 170, 520, 188 - w), '#FF5B3D'); c.restore();
     p.f(O(300, 168, 13, 48), '#E4F1FF', '#7FB0E8', 'r'); p.f(O(520, 168, 10, 38), '#E4F1FF', '#7FB0E8', 'r'); p.f(P(655, 192, 705, 192, 680, 146), '#F0F7FF', '#7FB0E8', 'r'); ['#FF5136', '#F2A53A', '#FFF0A8', '#19B27C', '#5BC7D6'].forEach((q, i) => p.l(q, 4, 690, 171, 850, 158 + i * 13 + w)); halo(c, 680, 170, 40, '#FFF0A8', .7); } },
 { wall: I.salmon, draw(p) { // motion
    p.f(R(78, 56, 210, 130, 8), I.ink); p.f(R(90, 68, 160, 106, 4), '#0A2A4A'); for (let i = 1; i < 5; i++) { p.l('#27598C', 1, 90 + i * 32, 68, 90 + i * 32, 174); if (i < 4) p.l('#27598C', 1, 90, 68 + i * 26, 250, 68 + i * 26); } for (let i = 0; i < 3; i++) p.f(O(269, 86 + i * 28, 8), [I.red, I.white, I.green][i]);
    table(p, 70, 230); cabinet(p, 720, 60, 120, 110, 2, 3); p.f(R(330, 236, 510, 18), I.ink, I.deep, 't'); p.f(R(350, 254, 20, 34), I.dark); p.f(R(800, 254, 20, 34), I.dark); for (let i = 0; i < 24; i++) p.f(R(342 + i * 20, 226, 14, 10), i % 2 ? I.red : I.white); },
   live(p, t) { const c = (t * .33) % 2, k = c < 1 ? c : c - 1, step = 1 - Math.exp(-k * 7) * Math.cos(k * 26), q = c < 1 ? step : 1 - step, x = 390 + q * 300; p.f(R(x, 188, 104, 36, 4), I.white, I.sand); p.f(R(x + 12, 176, 80, 14), I.red); p.f(R(x + 38, 110, 28, 66), I.deep, I.ink); p.f(O(x + 52, 104, 17), I.sand, I.dark); p.f(O(x + 52, 104, 7), I.glow);
     const f = z => 158 - 62 * (1 - Math.exp(-z * 7) * Math.cos(z * 26)); curve(p, (_, z) => f(z), 96, 244, '#27598C', 2); const n = Math.max(2, Math.floor(60 * k)), a = []; for (let i = 0; i <= n; i++) a.push(96 + 148 * i / 60, f(i / 60)); p.l('#4DF0C0', 3, ...a); } },
 { wall: I.cream, draw(p) { // cooling
    p.f(R(270, 58, 360, 150, 8), I.ink); p.f(R(280, 68, 340, 130, 5), I.salmon); const c = p.c; for (const [x, y, r] of [[380, 120, 90], [520, 140, 80]]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#FFF0A8'); g.addColorStop(.35, '#F2A53A'); g.addColorStop(.75, '#E8502FAA'); g.addColorStop(1, '#E8502F00'); c.fillStyle = g; c.fillRect(280, 68, 340, 130); } p.grain(R(280, 68, 340, 130, 5), I.deep, 'l', .5);
    p.f(R(90, 130, 96, 158, 10), I.white, I.sand, 'r'); p.f(R(104, 170, 68, 100, 4), '#2E8C86', '#0B4A48', 'b'); p.s(D('M186 250H236V92H270M630 176H700V250', 0, 0, 1, 1), I.dark, 12); p.f(R(690, 210, 140, 78, 6), I.red, I.deep); table(p, 262, 380); },
   live(p, t) { const pts = [[270, 92], [600, 92], [600, 118], [300, 118], [300, 146], [600, 146], [600, 176], [630, 176]]; const path = pts.flat(); p.l('#0B4A48', 12, ...path); p.l('#7ED6C8', 7, ...path); const c = p.c; c.save(); c.setLineDash([10, 22]); c.lineDashOffset = -t * 60; p.l(I.white, 3, ...path); c.restore(); p.f(O(736, 248, 27), I.ink); for (let i = 0; i < 6; i++) p.at(736, 248, p => p.f(D('M0 0Q14-6 8-22Q-4-16 0 0Z', 0, -22, 14, 22), I.salmon), t * 5 + i * TAU / 6); gauge(p, 796, 240, 22); needle(p, 796, 240, 22, .6 + .05 * Math.sin(t * 9)); } },
 { wall: I.salmon, draw(p) { // bolts
    for (let j = 0; j < 3; j++) { p.f(R(66, 92 + j * 46, 150, 7), I.dark); for (let i = 0; i < 4; i++) { const x = 84 + i * 36; if ((i + j) % 2) hexnut(p, x, 78 + j * 46, 13, I.white); else { p.f(R(x - 5, 66 + j * 46, 10, 26), I.sand, I.dark, 'r'); p.f(R(x - 10, 60 + j * 46, 20, 9, 2), I.red); } } }
    poster(p, 690, 54, 150, 112); p.l(I.ink, 2, 706, 150, 826, 150).l(I.ink, 2, 706, 150, 706, 66).l(I.red, 4, 706, 150, 776, 80).l(I.teal, 4, 776, 80, 816, 150); p.l(I.ink, 1.5, 776, 80, 776, 150);
    p.f(R(300, 150, 320, 34), I.white, I.sand, 'r'); p.f(R(300, 186, 320, 34), I.sand, I.deep, 'r'); p.f(R(330, 220, 40, 68), I.dark); p.f(R(550, 220, 40, 68), I.dark); p.f(R(438, 220, 44, 46), I.white, I.sand, 'r'); for (let i = 0; i < 5; i++) p.l(I.dark, 2, 438, 226 + i * 8, 482, 230 + i * 8); p.f(R(420, 222, 80, 22, 3), I.red, I.deep, 'r'); },
   live(p, t) { const c = (t * .45) % 1, a = c < .6 ? ease(c / .6) : 1 - ease((c - .6) / .4), w = 210 * Math.cos(a * 1.1); p.f(R(410, 138, 100, 12, 2), I.sand, I.dark); p.f(R(424, 104, 72, 34, 4), I.red, I.deep, 'r'); p.l(I.deep, 2, 448, 106, 448, 136).l(I.deep, 2, 474, 106, 474, 136); p.f(R(418, 84, 84, 24, 6), I.ink); p.f(R(460, 90, w, 13, 6), I.white, I.sand); p.f(R(460 + w * .72, 87, w * .32, 19, 8), I.red); gauge(p, 460, 62, 24); needle(p, 460, 62, 24, c < .6 ? a * .8 : .8 - .8 * ease((c - .6) / .4)); } },
 { wall: I.cream, draw(p) { // corrosion
    poster(p, 70, 54, 170, 120); p.text('Mg', 90, 84, 20, I.red, 'left').text('Zn', 90, 106, 20, I.red, 'left').text('Al', 90, 128, 20, I.rose, 'left').text('Fe', 90, 150, 20, I.teal, 'left'); [30, 52, 66, 92].forEach((w, i) => p.f(R(122, 70 + i * 22, w, 12), [I.red, I.red, I.rose, I.teal][i], I.dark, 'r', .4));
    table(p, 280, 380); p.f(R(690, 60, 140, 96), I.dark); p.f(R(698, 68, 124, 80), '#5C8FE0'); p.f(O(760, 122, 26), I.white); p.f(R(698, 122, 124, 26), I.rose, I.deep); p.l(I.dark, 6, 760, 62, 760, 154); plant(p, 780, 288); p.f(R(80, 214, 140, 76), I.red, I.deep); },
   live(p, t) { p.f(R(330, 90, 280, 122, 6), '#FFFFFF44'); p.f(D(`M334 118Q400 ${112 + Math.sin(t * 2) * 4} 470 118T606 118V206Q606 210 600 210H340Q334 210 334 206Z`, 334, 112, 272, 98), '#3BA59B', '#0B5A54'); p.s(R(330, 90, 280, 122, 6), I.white, 4);
     p.f(D('M376 70H410V190Q404 178 398 190Q392 170 384 184Q380 176 376 182Z', 376, 70, 34, 120), I.white, I.sand); p.f(R(530, 70, 34, 124), '#D9873B', '#7A3512', 'r'); for (let i = 0; i < 12; i++) { const k = (t * .35 + rnd(i)) % 1; p.s(O(536 + rnd(i + 2) * 40, 192 - k * 72, 2 + rnd(i) * 3), '#E9FFF6', 1.6); const q = (t * .2 + rnd(i + 20)) % 1; p.f(O(mix(404, 528, q), 150 + rnd(i + 5) * 40, 2.4), I.glow); }
     p.s(D('M393 70V44H440M500 44H547V70', 0, 0, 1, 1), I.ink, 3); gauge(p, 470, 46, 31); needle(p, 470, 46, 31, .62 + .04 * Math.sin(t * 3)); } },
 { wall: I.salmon, draw(p) { // seals
    for (let i = 0; i < 6; i++) { const x = 84 + (i % 3) * 52, y = 76 + (i > 2) * 66; p.f(R(x - 2, y - 24, 4, 10), I.dark); p.s(O(x, y, 20 - i % 3 * 4), i % 2 ? I.green : I.ink, 6); }
    p.f(R(290, 84, 340, 40), I.white, I.sand, 'r'); p.f(R(290, 176, 340, 40), I.white, I.sand, 'r'); p.f(R(290, 84, 24, 132), I.sand, I.deep); p.f(R(330, 216, 34, 72), I.dark); p.f(R(556, 216, 34, 72), I.dark); cabinet(p, 706, 62, 130, 204, 3, 6);
    p.f(R(70, 224, 160, 64), I.deep, I.ink); },
   live(p, t) { const x = 380 + 76 * Math.sin(t * 1.3); p.f(R(314, 124, x - 314, 52), '#3BA59B', '#0B5A54'); p.f(R(x, 124, 92, 52), I.red, I.deep); p.f(R(x + 92, 138, 230, 24), I.white, I.sand); p.f(R(x + 312, 126, 20, 48, 4), I.ink); for (const q of [18, 60]) { p.f(R(x + q, 124, 20, 12), I.dark); p.f(R(x + q, 164, 20, 12), I.dark); p.f(O(x + q + 10, 129, 9, 7), I.green); p.f(O(x + q + 10, 171, 9, 7), I.green); } } },
 { wall: I.cream, draw(p) { // vacuum
    p.f(R(250, 230, 330, 26), I.dark); p.f(R(280, 256, 26, 32), I.dark); p.f(R(520, 256, 26, 32), I.dark); p.f(R(230, 62, 370, 172, 80), I.white, I.sand, 'b', 1); for (const x of [300, 530]) { p.f(R(x, 58, 14, 180, 3), I.red, I.deep); } p.f(O(422, 148, 74), I.dark); for (let i = 0; i < 16; i++) p.f(O(422 + 67 * Math.cos(i * TAU / 16), 148 + 67 * Math.sin(i * TAU / 16), 4), I.sand); p.f(O(422, 148, 59), '#040A1C');
    p.s(D('M600 160H670V210', 0, 0, 1, 1), I.dark, 18); p.f(R(640, 206, 190, 82, 6), I.red, I.deep); for (let i = 0; i < 6; i++) p.f(R(656 + i * 12, 224, 6, 46), I.dark); poster(p, 690, 52, 146, 96); p.l(I.ink, 2, 704, 136, 824, 136).l(I.ink, 2, 704, 136, 704, 64); curve(p, (x, k) => 68 + 60 * (1 - Math.exp(-k * 4)), 704, 822, I.red, 3.5); cabinet(p, 66, 90, 120, 176, 2, 5); },
   live(p, t) { const k = (t * .16) % 1, v = Math.exp(-k * 5); for (let i = 0; i < 26; i++) { if (rnd(i) > v + .06) continue; const a = rnd(i + 3) * TAU + t * (1 + rnd(i)), r = 50 * Math.sqrt(rnd(i + 8)); p.f(O(422 + r * Math.cos(a), 148 + r * Math.sin(a * 1.3), 3), I.glow); } p.at(422, 172, p => telescope(p, 7.6, t), 0, .34); gauge(p, 790, 244, 27); needle(p, 790, 244, 27, .05 + v * .9); } },
 { wall: I.dark, draw(p) { // EMC chamber
    p.f(R(44, 26, 560, 230), I.dark, I.ink); for (let j = 0; j < 6; j++) for (let i = 0; i < 14; i++) { const x = 46 + i * 40, y = 28 + j * 38; p.f(P(x, y, x + 38, y, x + 19, y + 18), I.rose, I.deep, 'r'); p.f(P(x, y, x + 19, y + 18, x, y + 36), I.red, I.deep); p.f(P(x + 38, y, x + 19, y + 18, x + 38, y + 36), I.deep); p.f(P(x, y + 36, x + 19, y + 18, x + 38, y + 36), I.dark); }
    p.f(R(604, 26, 264, 230), I.cream, I.sand, 'b'); p.f(R(598, 20, 12, 238), I.ink); p.f(R(640, 56, 200, 128, 8), I.ink); p.f(R(650, 66, 180, 108, 4), '#0A2A4A'); table(p, 632, 216); p.f(R(664, 194, 150, 18, 3), I.white, I.sand);
    p.f(R(176, 228, 130, 10), I.white); p.f(R(234, 238, 14, 50), I.sand); p.f(R(196, 190, 88, 38, 4), I.white, I.sand); for (let i = 0; i < 4; i++) p.f(O(212 + i * 18, 209, 5), i ? I.red : I.green); p.f(R(486, 120, 8, 168), I.white); for (let i = 0; i < 7; i++) p.l(I.white, 4, 446 + i * 12, 122 - 10 - i * 7, 446 + i * 12, 122 + 10 + i * 7); p.l(I.white, 5, 440, 122, 524, 122); },
   live(p, t) { const c = p.c; for (let i = 0; i < 4; i++) { const k = (t * .5 + i / 4) % 1; c.save(); c.globalAlpha = 1 - k; const q = new Path2D(); q.arc(290, 190, 20 + k * 150, -.95, .25); p.s(q, I.glow, 4); c.restore(); } p.l('#FF5136', 2.5, 652, 96, 730, 96, 730, 84, 828, 84); const a = []; for (let i = 0; i <= 60; i++) { const x = i / 60, s = [.12, .3, .48, .66, .84].reduce((m, f, j) => m + (50 - j * 7) * Math.exp(-Math.pow((x - f) * 60, 2)), 0); a.push(652 + x * 176, 164 - s - rnd(i + Math.floor(t * 12)) * 8); } p.l('#4DF0C0', 2, ...a); } },
 { wall: I.salmon, draw(p) { // vibration
    poster(p, 66, 54, 190, 116); p.l(I.ink, 2, 82, 154, 242, 154).l(I.ink, 2, 82, 154, 82, 68).l(I.red, 4, 84, 140, 120, 96, 176, 96, 238, 134); p.f(R(300, 232, 320, 56, 6), I.ink, I.deep, 't'); p.f(R(336, 196, 248, 40, 10), I.red, I.deep); for (let i = 0; i < 5; i++) p.f(R(356 + i * 46, 206, 24, 20, 3), I.dark); cabinet(p, 700, 62, 136, 200, 3, 5, I.red); p.f(R(84, 214, 130, 74), I.deep, I.ink); p.f(O(116, 236, 9), I.green); p.f(O(146, 236, 9), I.amber); p.f(O(176, 236, 9), I.red); },
   live(p, t) { const on = clamp(Math.sin(t * .9) * 3 + 1.4), y = Math.sin(t * 58) * 4 * on, x = Math.sin(t * 41) * 1.6 * on; p.f(R(400, 184 + y * .5, 120, 14), I.sand); p.f(R(370, 170 + y, 180, 16, 3), I.white, I.sand); p.f(R(410 + x, 92 + y, 100, 78, 4), '#F4C25A', '#B5651E'); p.l(I.dark, 4, 410 + x, 130 + y, 510 + x, 130 + y).l(I.dark, 4, 460 + x, 92 + y, 460 + x, 170 + y); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { p.c.save(); p.c.globalAlpha = on * (1 - i * .28); const q = new Path2D(); q.arc(460, 130, 80 + i * 16, s > 0 ? -.45 : Math.PI - .45, s > 0 ? .45 : Math.PI + .45); p.s(q, I.white, 4); p.c.restore(); } } },
];
function shell(p, i) { // one bay of the building with its tunnel below
  const r = ROOMS[i];
  p.at(14, FLOOR - IN, p => {
    p.f(R(0, 0, 912, IN), r.wall, I.deep, 't', .5);
    p.f(P(0, 0, 912, 0, 868, 26, 44, 26), I.sand, I.dark, 't', .9); for (let x = 60; x < 900; x += 95) p.l(I.dark, 3, x, 0, 456 + (x - 456) * .903, 26);
    p.f(R(44, 26, 824, 230), r.wall, r.wall === I.cream ? I.sand : I.rose, 't', .7); p.f(R(44, 190, 824, 66), I.rose, I.deep, 'b', .9); p.l(I.deep, 3, 44, 190, 868, 190); for (let x = 90; x < 868; x += 46) p.l(I.deep, 1.4, x, 194, x, 256);
    p.f(P(0, 290, 44, 256, 868, 256, 912, 290), I.deep, I.ink, 'b'); for (let x = 60; x < 868; x += 40) p.l(I.dark, 1.6, x, 256, 456 + (x - 456) * 1.107, 290);
    p.f(P(0, 0, 44, 26, 44, 256, 0, 290), I.sand, I.deep, 'l', .95); p.f(P(912, 0, 868, 26, 868, 256, 912, 290), I.sand, I.deep, 'r', .95);
    p.f(P(10, 104, 34, 112, 34, 264, 10, 283), I.dark); p.f(P(902, 104, 878, 112, 878, 264, 902, 283), I.dark);
    r.draw(p); lampAt(p, 300, i === 6 || i === 5 ? 14 : 22); lampAt(p, 640, 22);
  });
  // tunnel
  p.f(R(0, -150, PITCH + 3, 150), '#071434', '#1D4090', 't', .55); for (let x = 60; x < PITCH; x += 235) { p.f(R(x, -150, 16, 150), I.dark, I.deep, 'r'); p.f(P(x - 16, -150, x + 32, -150, x + 16, -132, x, -132), I.dark); p.f(R(x + 112, -146, 26, 7, 3), I.glow); }
  for (let y = 0; y < 3; y++) p.l(I.deep, 5 - y, 0, -112 + y * 13, PITCH + 3, -112 + y * 13);
  // white frame and roof
  p.f(R(0, FLOOR - 1, PITCH + 3, 15), I.white, I.salmon, 'b', .35); p.f(R(0, -462, 14, 300), I.white); p.f(R(926, -462, 17, 300), I.white);
  p.f(P(0, -454, 0, -474, 60, -486, 880, -486, 943, -474, 943, -454), I.white, I.salmon, 't', .25);
  p.f(R(150 + (i * 137) % 400, -506, 70, 21), I.dark, I.deep, 'r'); p.f(R(640, -500, 24, 15), I.dark); if (i % 3 === 1) { p.l(I.dark, 4, 760, -486, 760, -540); p.f(O(760, -542, 4), I.red); }
}

/* ---------- hero ---------- */
const hero = { cv: $('#hero-canvas'), go: null, wipe: null, mode: 'hold', job: 0, T0: 0 };
// Translated pages (de/, nl/, tr/) set window.TEXTS; the English page has none.
const LANG = document.documentElement.lang, tr = s => (window.TEXTS || {})[s] || s;
// The EMI/EMC and mechatronics calculators have one page for all languages and read this key.
const setLang = l => { try { localStorage.setItem('ehcrea.lang', l); } catch (e) { /* private mode */ } };
if (LANG !== 'en') setLang(LANG);
$$('a[hreflang]').forEach(a => a.addEventListener('click', () => setLang(a.hreflang)));
const JOBS = [
  { s: 'Adapter ring bolts', l: '<strong>M12, class 8.8, friction 0.12</strong><br>Tightening torque 83 N·m<br>Preload 43.1 kN', k: 'bolted-joint-calculator', t: 1, ok: 'Go. The bolts hold, and flight 1 is away.' },
  { s: 'Instrument door seal', l: '<strong>3 mm O-ring in a 2.3 × 4.0 mm groove</strong><br>Squeeze 23 %<br>Gland fill 77 %', k: 'o-ring-groove-designer', t: 1, ok: 'Go. The seal is tight, and flight 2 is away.' },
  { s: 'Mirror cell stack-up', l: '<strong>Five parts in a row, ±0.1 mm each</strong><br>Worst case ±0.50 mm<br>RSS ±0.22 mm', k: 'tolerance-chain-calculator', t: 1, ok: 'Go. The parts fit, and flight 3 is away.' },
];
const BIRDS = [-428, -414, -390, -330, -318, -304, -236, -222, -170, -158, -130].map((x, i) => ({ x, i, off: 0 }));
const wire = x => { const t = clamp((x + 470) / 592); return mix(-318, -455, t) + 74 * 4 * t * (1 - t) * .5; };

function heroBuild() {
  const h = hero, b = h.cv.getBoundingClientRect(); h.W = b.width; h.H = b.height; h.k = dpr; h.cv.width = h.W * dpr; h.cv.height = h.H * dpr; h.x = h.cv.getContext('2d');
  const low = $('#hero-low').getBoundingClientRect(), h1 = $('.hero h1').getBoundingClientRect(), small = h.W <= 860 && innerHeight > 480;
  h.gy = low.top - b.top - (small ? 34 : 44); h.S = clamp(small ? (h.gy - (h1.bottom - b.top) + 10) / 540 : (h.gy - (innerHeight > 480 ? 84 : 14)) / 545, .3, 1.35); h.rx = h.W * (small ? .64 : .735);
  h.ww = { l: -h.rx / h.S, r: (h.W - h.rx) / h.S };
  const S = h.S * dpr; h.set = {};
  for (const [n, C] of [['hold', HOLD], ['go', GO]]) {
    const bg = mk(h.cv.width, h.cv.height), x = bg.getContext('2d'); x.scale(dpr, dpr);
    const g = x.createLinearGradient(0, 0, 0, h.gy); C.sky.forEach((c, i) => g.addColorStop([0, .5, 1][i], c)); x.fillStyle = g; x.fillRect(0, 0, h.W, h.H);
    const p = new Pen(x, true); p.grain(R(0, 0, h.W, h.gy), C.sky[0], 't', .35);
    x.translate(h.rx, h.gy); x.scale(h.S, h.S); const { l, r } = h.ww, top = -h.gy / h.S;
    halo(x, 0, -190, 520, C.glow, .75);
    x.save(); x.beginPath(); x.rect(l, top, r - l, -top - 92); x.clip();
    p.f(O(0, -190, 270), C.sun, C.ring, 'b', .9); for (let i = 1; i < 8; i++) { p.s(O(0, -190 + i * 6, 270 - i * 32), C.ring, 1.6); }
    x.restore();
    for (const [cx, cy, w] of [[-560, -330, 300], [-180, -404, 330], [200, -300, 300], [-900, -250, 240], [-330, -250, 190]]) { x.save(); x.globalAlpha = .6; p.f(D(`M${cx - w / 2} ${cy}Q${cx - w * .2} ${cy - 11} ${cx} ${cy - 7}T${cx + w / 2} ${cy}Q${cx} ${cy + 9} ${cx - w / 2} ${cy}Z`, cx - w / 2, cy - 10, w, 20), C.cloud, C.sun, 'r', .35); x.restore(); }
    // coast
    let d = `M${l} -96`; for (let q = l; q <= r + 60; q += 60) d += `L${q} ${-112 - 26 * Math.sin(q * .004 + 1) - 12 * Math.sin(q * .011)}`; p.f(D(d + `L${r + 60} -60L${l} -60Z`, l, -152, r - l + 60, 92), C.far, C.mid, 'b', .8);
    p.f(R(l, -100, r - l, 34), C.sea, C.mid, 't', .5); for (let i = 0; i < 26; i++) p.l(C.sun, 1.6, mix(l, r, rnd(i)), -94 + rnd(i + 50) * 22, mix(l, r, rnd(i)) + 20 + rnd(i + 9) * 40, -94 + rnd(i + 50) * 22);
    d = `M${l} 0L${l} -72`; for (let q = l; q <= r + 50; q += 50) d += `L${q} ${-66 - 9 * Math.sin(q * .006)}`; p.f(D(d + `L${r + 50} 0Z`, l, -76, r - l + 50, 76), C.mid, C.near, 'b', .95);
    // assembly hall, tanks, trees
    for (let i = 0; i < 16; i++) cypress(p, C, -560 - i * 47 + rnd(i) * 26, -52 + rnd(i + 5) * 10, 70 + rnd(i + 2) * 66);
    if (innerHeight > 480) { p.f(R(-1010, -250, 200, 206), C.white, C.shade, 'l', .95); p.f(R(-1010, -258, 200, 14), C.acc, C.acc2, 'l'); p.f(R(-944, -216, 68, 172), C.acc2, C.dark, 'b'); for (let y = -200; y < -50; y += 18) p.l(C.dark, 1.5, -944, y, -876, y); p.f(R(-810, -132, 130, 88), C.acc, C.acc2, 'l'); for (let i = 0; i < 5; i++) p.f(R(-796 + i * 23, -112, 13, 18), C.win); }
    for (const q of [-592, -520]) { p.l(C.dark, 4, q - 20, -44, q - 15, -84).l(C.dark, 4, q + 20, -44, q + 15, -84); p.f(O(q, -98, 31), C.white, C.shade, 'l', 1); p.l(C.acc, 5, q - 30, -98, q + 30, -98); }
    p.l(C.dark, 5, -489, -92, -455, -92, -455, -30, -330, -30); for (let i = 0; i < 5; i++) cypress(p, C, 230 + i * 62 + rnd(i) * 20, -50, 60 + rnd(i + 8) * 50);
    // mast and cable
    lattice(p, C.dark, -470, -20, -318, 26, 8, 11, 1.7); const a = []; for (let i = 0; i <= 30; i++) { const q = mix(-470, 122, i / 30); a.push(q, wire(q)); } p.l(C.dark, 1.8, ...a); p.l(C.dark, 1.4, -470, -318, l, -210).l(C.dark, 1.5, 122, -470, r, -330);
    // ground
    p.f(R(l, -24, r - l, h.H / h.S), C.soil, C.soil2, 'b', .8); p.f(R(l, -24, r - l, 30), C.near, C.soil, 'b', 1);
    p.f(R(l, -14, r - l, 4), C.dark); p.f(R(l, -6, r - l, 3), C.dark); for (let q = l; q < r; q += 15) p.f(R(q, -11, 7, 6), C.dark);
    for (let i = 0; i < 7; i++) { x.save(); x.globalAlpha = .5; const y = 50 + i * 34; p.grain(D(`M${l} ${y + 26}Q${l / 2} ${y - 22} ${r} ${y - 6}L${r} ${y + 6}Q${l / 2} ${y + 2} ${l} ${y + 40}Z`, l, y - 22, r - l, 62), C.soil2, 'l', .7); x.restore(); }
    padBase(p, C, -330, r + 40); tower(p, C);
    const fg = sprite(-330 - l > 0 ? -330 - l : 1, 60, -l, 50, S, p => { for (let i = 0; i < (-330 - l) / 17; i++) tuft(p, C, l + i * 17 + rnd(i) * 12, 6 + rnd(i + 1) * 12, i, rnd(i + 70) > .62); });
    h.set[n] = { C, bg, fg, rocket: sprite(190, 480, 95, 445, S, p => rocket(p, C)) };
  }
}
function heroLayer(ctx, n, T) {
  const h = hero, { C, bg, fg, rocket: rk } = h.set[n]; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0);
  ctx.setTransform(h.S * dpr, 0, 0, h.S * dpr, h.rx * dpr, h.gy * dpr); const p = new Pen(ctx, false);
  const t = h.go === null ? 0 : T - h.go, roll = h.roll === undefined ? 0 : h.roll, up = h.go === null ? 0 : ease(t / .5);
  put(ctx, fg);
  const y = altitude(t), sh = t > .3 && t < 2 ? Math.sin(T * 70) * 1.2 : 0;
  if (roll) { p.f(R(roll - 86, -52, 172, 16, 4), C.dark); for (let i = -70; i <= 70; i += 28) { p.f(O(roll + i, -34, 10), C.dark); p.f(O(roll + i, -34, 4), C.shade); } }
  if (y < 1500) { p.at(roll + sh, -52 - y, p => flame(p, t, T)); if (t > .35) halo(ctx, 0, -40 - y, 190, '#FFE6A0', .8 * clamp(t - .35)); put(ctx, rk, roll + sh, -52 - y); }
  smoke(ctx, C, t - .3, h.S * dpr);
  swingArm(p, C, roll ? 1 : clamp(up)); lamp(p, C, h.go !== null, 156, -400); if (h.go !== null) halo(ctx, 156, -392, 60, '#4DF0C0', .9);
  p.at(-262, -40, p => engineer(p, C, h.go === null ? 0 : clamp(up) * (1 - ease((t - 7) / 1)), T)); p.at(-212, -40, p => dog(p, C, T, h.go !== null));
  for (const b of BIRDS) { if (b.x < h.ww.l) continue; const y0 = wire(b.x);
    if (b.fly) { const a = T - b.fly; if (a < 5.5) { const o = 60 * a + 46 * a * a, dx = b.dir * o; p.at(b.x + dx, y0 - 34 * a - 20 * a * a + Math.sin(a * 3 + b.i) * 14, p => bird(p, C.dark, true, T, b.i), 0, b.dir, 1); } else { const q = ease((a - 9 - b.i * .15) / 2); if (a > 9 + b.i * .15) p.at(b.x - (1 - q) * 300, y0 - (1 - q) * 200, p => bird(p, C.dark, q < 1, T, b.i)); if (q >= 1) b.fly = 0; } }
    else p.at(b.x, y0 + Math.sin(T * 2 + b.i) * .6, p => bird(p, C.dark, false), 0, b.i % 3 ? 1 : -1, 1); }
}
let buf = mk(1, 1);
/* draw layer B over A through a soft-edged circle */
function reveal(ctx, x, y, r, soft, glow, draw) {
  if (buf.width !== ctx.canvas.width || buf.height !== ctx.canvas.height) buf = mk(ctx.canvas.width, ctx.canvas.height);
  const b = buf.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, buf.width, buf.height); draw(b);
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'destination-in'; const g = b.createRadialGradient(x, y, Math.max(0, r - soft), x, y, r + 1); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); b.fillStyle = g; b.fillRect(0, 0, buf.width, buf.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(buf, 0, 0);
  const q = ctx.createRadialGradient(x, y, Math.max(0, r - soft * 2), x, y, r + soft * .4); q.addColorStop(0, glow + '00'); q.addColorStop(.65, glow + 'BB'); q.addColorStop(1, glow + '00'); ctx.fillStyle = q; ctx.fillRect(0, 0, buf.width, buf.height);
}
function heroDraw(T) {
  const h = hero; if (!h.set) return; let other = null, k = 1;
  if (h.wipe) { k = (T - h.wipe.t) / 1.5; if (k >= 1 || still.matches) { h.wipe = null; } else if (k > 0) other = h.mode; }
  if (h.rollT) { const q = (T - h.rollT) / 4.2; h.roll = q >= 1 || still.matches ? 0 : Math.max(1, (h.ww.r + 120) * (1 - ease(q))); if (!h.roll) h.rollT = 0; }
  if (h.wipe) { heroLayer(h.x, h.wipe.from, T); if (other) { const x = (h.rx + 156 * h.S) * dpr, y = (h.gy - 392 * h.S) * dpr; reveal(h.x, x, y, k * k * 1.1 * Math.hypot(h.cv.width, h.cv.height), 110 * dpr, h.mode === 'go' ? '#FFFFFF' : '#9CC4FF', b => heroLayer(b, h.mode, T)); } }
  else heroLayer(h.x, h.mode, T);
}
const now = () => performance.now() / 1000;
function setMode(m, T) { hero.wipe = { from: hero.mode, t: T }; hero.mode = m; document.documentElement.classList.toggle('is-go', m === 'go'); }
const goBtn = $('#go');
goBtn.addEventListener('click', () => {
  const T = now(), h = hero;
  if (h.go === null) {
    if (h.roll) { h.roll = 0; h.rollT = 0; }
    h.go = still.matches ? T - 60 : T; setMode('go', T + .45); if (!still.matches) BIRDS.forEach(b => { if (!b.fly) { b.fly = T + .3 + rnd(b.i) * .5; b.dir = b.x > -200 && rnd(b.i) > .5 ? 1 : -1; } });
    $('#t-status').textContent = tr(JOBS[h.job].ok); $('#waiting').textContent = tr('Nothing waiting'); goBtn.textContent = tr('Next check');
  } else {
    h.go = null; h.job = (h.job + 1) % JOBS.length; h.rollT = T; h.roll = h.ww.r + 120; setMode('hold', T); const j = JOBS[h.job];
    $('#t-title').textContent = tr(j.s); $('#t-lines').innerHTML = tr(j.l); $('#t-link').href = `https://tools.ehcrea.com/${j.k}/${LANG !== 'en' && j.t ? LANG + '/' : ''}`; $('#t-status').textContent = tr('Flight {n} waits for your go').replace('{n}', h.job + 1); $('#waiting').textContent = tr('1 waiting for your go'); goBtn.textContent = tr('Give the go');
  }
  if (still.matches) heroDraw(T);
});
$('.hero').addEventListener('pointermove', e => { if (still.matches || !hero.set) return; const b = hero.cv.getBoundingClientRect(), x = (e.clientX - b.left - hero.rx) / hero.S, y = (e.clientY - b.top - hero.gy) / hero.S; for (const q of BIRDS) if (!q.fly && Math.hypot(q.x - x, wire(q.x) - 6 - y) < 34) { q.fly = now(); q.dir = q.x > x ? 1 : -1; } });

/* ---------- story ---------- */
const story = { cv: $('#story-canvas'), el: $('#story'), u: 0, rooms: [] }, N = ROOMS.length, LAST = N + 1.1, PADX = N * PITCH + 760;
const caps = $$('.cap'), stops = $$('.route button');
const camU = u => { const i = Math.floor(u), f = u - i; return u >= N ? N : i + mix(f, ease(ease(f)), .75); };
function storyBuild() {
  const s = story, b = s.cv.getBoundingClientRect(); if (!b.width) return; s.W = b.width; s.H = $('.stage').offsetHeight; s.CH = b.height; /* canvas is taller than the stage: it also covers the area a phone toolbar frees up */ s.cv.width = s.W * dpr; s.cv.height = s.CH * dpr; s.x = s.cv.getContext('2d'); s.small = s.W <= 860 || s.H <= 480; s.low = s.H <= 480; /* phone on its side */ s.short = s.small && !s.low && s.H < 620;
  s.gy = s.H * (s.low ? .6 : s.short ? .52 : s.small ? .57 : .665); s.S = clamp(Math.min((s.gy - (s.low ? 20 : s.small ? 96 : 92)) / 505, s.W / (s.small ? 560 : 1180)), s.low ? .28 : .4, 1.5); s.k = s.S * dpr; s.rooms = []; puffs = {};
  const S = s.k, wide = s.W / s.S;
  s.pad = {}; for (const [n, C] of [['hold', HOLD], ['go', GO]]) {
    s.pad[n] = { C, rocket: sprite(190, 480, 95, 445, S, p => rocket(p, C)),
      base: sprite(1200, 640, 420, 560, S, p => { padBase(p, C, -330, 780); tower(p, C); }) };
    const bg = mk(s.cv.width, s.cv.height), x = bg.getContext('2d'); x.scale(dpr, dpr); const g = x.createLinearGradient(0, 0, 0, s.gy); C.sky.forEach((c, i) => g.addColorStop([0, .5, 1][i], c)); x.fillStyle = g; x.fillRect(0, 0, s.W, s.CH); const p = new Pen(x, true); p.grain(R(0, 0, s.W, s.gy), C.sky[0], 't', .35);
    const cx = s.W * .5, R0 = 250 * s.S; halo(x, cx, s.gy - 210 * s.S, R0 * 2, C.glow, .75); p.f(O(cx, s.gy - 210 * s.S, R0), C.sun, C.ring, 'b', .9); for (let i = 1; i < 7; i++) p.s(O(cx, s.gy - 210 * s.S + i * 5, R0 * (1 - i * .13)), C.ring, 1.5);
    let d = `M0 ${s.CH}`; for (let q = 0; q <= s.W + 40; q += 40) d += `L${q} ${s.gy - (100 + 34 * Math.sin(q * .006) + 14 * Math.sin(q * .017)) * s.S}`; p.f(D(d + `L${s.W + 40} ${s.CH}Z`, 0, s.gy - 150 * s.S, s.W, 150 * s.S), C.far, C.near, 'b', .9);
    p.f(R(0, s.gy - 20 * s.S, s.W, s.CH), C.soil, C.soil2, 'b', .9); s.pad[n].bg = bg;
  }
  s.night = mk(s.cv.width, s.cv.height); { const x = s.night.getContext('2d'); x.scale(dpr, dpr); const g = x.createLinearGradient(0, 0, 0, s.gy); g.addColorStop(0, '#040A1E'); g.addColorStop(.75, '#0E2458'); g.addColorStop(1, '#14306E'); x.fillStyle = g; x.fillRect(0, 0, s.W, s.CH); for (let i = 0; i < 90; i++) { x.globalAlpha = .25 + rnd(i) * .6; x.fillStyle = '#DCE8FF'; x.fillRect(rnd(i + 100) * s.W, rnd(i + 200) * s.gy * .5, 1.6, 1.6); } x.globalAlpha = 1; new Pen(x, true).grain(R(0, 0, s.W, s.CH), '#14306E', 'b', .5); }
  s.soil = mk(s.cv.width, (s.CH - s.gy + 4) * dpr); { const x = s.soil.getContext('2d'); x.scale(dpr, dpr); x.fillStyle = '#050D26'; x.fillRect(0, 0, s.W, s.CH); new Pen(x, true).grain(R(0, 0, s.W, s.CH - s.gy + 4), '#122B66', 't', .8); }
  s.moon = sprite(150, 150, 75, 75, S, p => { p.f(O(0, 0, 50), '#E6EFFF', '#6C8FD0', 'b', .7); p.s(O(0, 2, 38), '#A9C2EC', 1.3).s(O(0, 4, 25), '#A9C2EC', 1.3); });
  s.trees = sprite(1400, 200, 0, 190, S, p => { for (let i = 0; i < 22; i++) cypress(p, { tree: '#060F2A', near: '#14306E' }, 30 + i * 62 + rnd(i) * 30, 0, 80 + rnd(i + 3) * 100); });
  s.grass = sprite(1400, 70, 0, 50, S, p => { for (let i = 0; i < 44; i++) tuft(p, { leaf: '#0E2152', dark: '#060F2A', stem: '#3B8C92', flower: '#F06C4E' }, 10 + i * 31 + rnd(i) * 18, 8 + rnd(i + 1) * 10, i, rnd(i + 30) > .6); });
  s.endWall = sprite(60, 520, 0, 512, S, p => p.f(R(0, -474, 16, 474), I.white, I.salmon, 'r', .5));
  storyLayout();
}
const room = i => story.rooms[i] || (story.rooms[i] = sprite(PITCH + 3, 560, 0, 550, story.k, p => shell(p, i)));
function storyPad(ctx, n, camX, L, T) {
  const s = story, q = s.pad[n], C = q.C; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(q.bg, 0, 0);
  const t = L * 4.9, y = altitude(t), look = Math.min(40, y * .2);
  ctx.setTransform(s.k, 0, 0, s.k, (s.W / 2 - camX * s.S) * dpr, (s.gy + look * s.S * .5) * dpr); const p = new Pen(ctx, false);
  put(ctx, q.base, PADX, 0);
  if (n === 'hold' || s.u < N) { const u = s.u, lift = ease((u - (N - .28)) / .28), cx = Math.min(camX, PADX - 535); p.at(cx, -3, p => cart(p, I, cx / 9), 0, 1.14); if (lift < 1) p.at(mix(cx, PADX, lift), mix(-12, -340, ease(lift * 1.4)), p => { p.l(I.dark, 2, -60, -84, 0, -150, 60, -84).l(I.dark, 2.5, 0, -150, 0, -5000); telescope(p, 11, T); }, 0, mix(1.14, .16, ease((lift - .35) / .65))); }
  p.at(PADX, 0, p => {
    if (y < 1600) { p.at(0, -52 - y, p => flame(p, t, T)); if (t > .35) halo(ctx, 0, -40 - y, 190, '#FFE6A0', .8 * clamp(t - .35)); put(ctx, q.rocket, Math.sin(T * 70) * (t > .3 && t < 2 ? 1 : 0), -52 - y); }
    smoke(ctx, C, t - .3, s.k); swingArm(p, C, ease(t * 1.6)); lamp(p, C, L > .02, 156, -400); if (L > .02) halo(ctx, 156, -392, 60, '#4DF0C0', .9);
    p.at(230, -40, p => engineer(p, C, ease(t * 2), T)); p.at(284, -40, p => dog(p, C, T, L > .02));
  });
}
function storyDraw(T) {
  const s = story; if (!s.x) return; const ctx = s.x, u = s.u, c = camU(u), camX = c >= N - 1 ? mix((N - 1) * PITCH + 470, PADX, c - (N - 1)) : c * PITCH + 470, L = clamp((u - N) / .95);
  const dawn = ease((u - (N - 2.2)) / 1.7), left = camX - s.W / 2 / s.S, right = camX + s.W / 2 / s.S;
  if (dawn > 0) storyPad(ctx, 'hold', camX, L, T);
  if (dawn < 1) {
    ctx.globalAlpha = 1 - dawn; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(s.night, 0, 0);
    ctx.setTransform(s.k, 0, 0, s.k, s.W / 2 * dpr, s.gy * dpr); put(ctx, s.moon, 250 - c * 34, -505); const o = -((camX * .35) % 1400); for (let x = o - 1400; x < s.W / s.S; x += 1400) put(ctx, s.trees, x, -8); ctx.globalAlpha = 1;
  }
  const mat = () => ctx.setTransform(s.k, 0, 0, s.k, (s.W / 2 - camX * s.S) * dpr, s.gy * dpr);
  if (left < N * PITCH + 40) {
    // earth below, only as far as the building reaches
    const ex = Math.min(s.cv.width, (N * PITCH - left) * s.k); ctx.setTransform(1, 0, 0, 1, 0, 0); if (ex > 0) { ctx.save(); ctx.globalAlpha = 1 - dawn * .75; ctx.drawImage(s.soil, 0, 0, s.cv.width, s.soil.height, 0, s.gy * dpr - 2, s.cv.width, s.soil.height); ctx.restore(); }
    mat(); 
    ctx.save(); ctx.beginPath(); ctx.rect(left, 0, N * PITCH - left, 200); ctx.clip(); for (let x = Math.floor(left / 1400) * 1400; x < right; x += 1400) put(ctx, s.grass, x, 44); ctx.restore();
    const p = new Pen(ctx, false);
    for (let i = Math.max(0, Math.floor(left / PITCH)); i <= Math.min(N - 1, Math.floor(right / PITCH)); i++) { put(ctx, room(i), i * PITCH); p.at(i * PITCH + 14, FLOOR - IN, p => ROOMS[i].live(p, T)); }
    put(ctx, s.endWall, N * PITCH); p.f(R(Math.max(left, 0), -4, Math.min(right, N * PITCH + 16) - Math.max(left, 0), 5), I.salmon);
    if (camX < PADX - 535 && u < N - .28) { const j = Math.sin(camX * .05) * 1.2; p.at(camX, -3 + j, p => { cart(p, I, camX / 9); p.at(0, -8, p => telescope(p, u, T)); }, 0, 1.14); }
  }
  if (L > .06) { const x = (s.W / 2 + 156 * s.S) * dpr, y = (s.gy - 392 * s.S) * dpr, k = clamp((L - .06) / .34); k >= 1 ? storyPad(ctx, 'go', camX, L, T) : reveal(ctx, x, y, k * 1.15 * Math.hypot(s.cv.width, s.cv.height), 110 * dpr, '#FFFFFF', b => storyPad(b, 'go', camX, L, T)); }
}
let curStop = -1, clockTxt = '';
function storyLayout() {
  const s = story, u = s.u, c = camU(u), pad = s.small ? 20 : 0, step = s.small ? s.W : PITCH * s.S, top = s.gy + (s.low ? 18 : s.short ? 36 : s.small ? 62 : 74 * Math.min(1.1, s.S));
  caps.forEach((el, i) => { const d = i - c, x = s.small ? pad + d * step : s.W / 2 - Math.min(470 * s.S, s.W * .33) + d * step, o = clamp(1.5 - Math.abs(d) * 2.6); el.style.transform = `translate(${x}px,${top}px)`; el.style.opacity = o; el.style.visibility = o ? 'visible' : 'hidden'; });
  $('#s-head').style.opacity = clamp(1.4 - u * 2.4);
  const q = clamp(u / N); $('#route-car').style.left = q * 100 + '%';
  const st = Math.min(N, Math.round(c)); if (st !== curStop) { stops.forEach((b, i) => i === st ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); curStop = st; }
  const m = Math.round(660 * (1 - q)), txt = m ? `T−${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : u > N + .06 ? tr('Lift-off') : 'T−00:00';
  if (txt !== clockTxt) { $('#clock-t').textContent = clockTxt = txt; const a = 19 * 60 - m; $('#hh').setAttribute('transform', `rotate(${a / 2 % 360})`); $('#mh').setAttribute('transform', `rotate(${a * 6 % 360})`); }
}
/* footer link: jump, because a smooth scroll would replay the whole story backwards */
$('#up').addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'instant' }); $('.logo').focus({ preventScroll: true }); });
const target = () => { const r = story.el.getBoundingClientRect(), run = r.height - story.H; return clamp(-r.top / run) * LAST; };
const goTo = i => { const r = story.el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - story.H) * (i / LAST) + 1, behavior: still.matches ? 'auto' : 'smooth' }); };
stops.forEach((b, i) => { b.setAttribute('aria-label', tr('Go to step {n}: {name}').replace('{n}', i + 1).replace('{name}', b.textContent.trim())); b.addEventListener('click', () => goTo(i)); });

/* ---------- small icons for the list ---------- */
const ICONS = ['M3 5h18M5 5v13l3-3V5M14 5v10l3 3V5M8 12h6', 'M4 20h16M4 4h16v4H4zM7 8c0 6 3 6 3 12M14 8c0 6 3 6 3 12', 'M9 3c4 5 4 13 0 18M9 3c-4 5-4 13 0 18M13 12h9M2 12h3M13 12l8-5M13 12l8 5', 'M3 19h18M5 14h6v5H5zM3 9c3 0 3-6 6-6s3 8 6 8 2-3 6-3', 'M4 4h16v16H4zM4 8h12v4H8v4h12', 'M7 3h10v5H7zM10 8v13M14 8v13M10 12l4-1M10 16l4-1M10 20l4-1', 'M4 9v10a2 2 0 002 2h12a2 2 0 002-2V9M4 13h16M8 4v13M16 4v13M8 4h8', 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z', 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 12l4-4M8 8.500v0M20 12h2M2 12h2M12 15h.01', 'M12 12v9M8.500 8.500a5 5 0 000 7M15.500 8.500a5 5 0 010 7M5.500 5.500a9 9 0 000 13M18.500 5.500a9 9 0 010 13M12 12h.01', 'M8 8h8v8H8zM5 8v8M2 10v4M19 8v8M22 10v4M6 20h12'];
$$('[data-icon]').forEach(e => { e.innerHTML = `<svg viewBox="0 0 24 24"><path d="${ICONS[e.dataset.icon]}"/></svg>`; });
$('#ticks').innerHTML = Array.from({ length: 12 }, (_, i) => `<path d="M0-44V-${i % 3 ? 38 : 33}" stroke="#050C22" stroke-width="4" transform="rotate(${i * 30})"/>`).join('');

/* ---------- run ---------- */
const seen = { hero: true, story: false };
new IntersectionObserver(es => es.forEach(e => { seen[e.target === story.el ? 'story' : 'hero'] = e.isIntersecting; }), { rootMargin: '10%' }).observe(story.el);
new IntersectionObserver(es => es.forEach(e => { seen.hero = e.isIntersecting; })).observe($('.hero'));
let warm = 0;
function frame() {
  const T = still.matches ? 3 : now();
  if (seen.hero) heroDraw(still.matches ? now() : T);
  if (seen.story) { const t = target(); story.u = still.matches || Math.abs(t - story.u) > 4 ? t : Math.abs(t - story.u) < .0004 ? t : mix(story.u, t, .13); storyLayout(); storyDraw(T); }
  else if (warm < N && story.x && !hero.wipe && hero.go === null) { if (!story.rooms[warm]) room(warm); warm++; }
  $('#sh').setAttribute('transform', `rotate(${Math.floor(T) * 6 % 360})`);
  requestAnimationFrame(frame);
}
let lw = 0, lh = 0, tm;
function build() { dpr = Math.min(2, devicePixelRatio || 1); heroBuild(); storyBuild(); warm = 0; lw = innerWidth; lh = innerHeight; if (story.x) { story.u = target(); storyLayout(); } }
addEventListener('resize', () => { clearTimeout(tm); tm = setTimeout(() => { if (innerWidth !== lw || Math.abs(innerHeight - lh) > 120) build(); }, 160); });
Promise.race([Promise.all([document.fonts.load('800 30px "Sofia XC"'), document.fonts.load('500 16px "Sofia Sans"')]), new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(() => { build(); requestAnimationFrame(frame); });
})();
