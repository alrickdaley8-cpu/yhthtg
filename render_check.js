/* Render recorder: runs game.js against a recording canvas ctx, emits SVG. */
'use strict';
const fs = require('fs');
const vm = require('vm');

/* ---- fake DOM (minimal, same as smoke test) ---- */
class FakeEl {
  constructor(tag) { this.tag = tag; this.listeners = {}; this.children = []; this.style = {}; this.dataset = {};
    this.classList = { _s: new Set(), add: (...c) => c.forEach(x => this.classList._s.add(x)), remove: (...c) => c.forEach(x => this.classList._s.delete(x)), toggle: () => {}, contains: () => false };
    this.rect = { left: 0, top: 0, width: 800, height: 600 }; this._text = ''; }
  querySelector() { return new FakeEl('x'); }
  querySelectorAll() { return []; }
  addEventListener() {}
  appendChild() {}
  setPointerCapture() {}
  getBoundingClientRect() { return this.rect; }
  getContext() { return fakeCtx; }
  set textContent(v) { this._text = v; } get textContent() { return this._text; }
  set innerHTML(v) {} get innerHTML() { return ''; }
  get offsetWidth() { return 100; }
}
const byId = {};
const makeDocEl = id => { const el = new FakeEl('div'); byId[id] = el; return el; };
['world','hint','flash','toast','offline-modal','offline-text','offline-earn','offline-close','coin-amount','coin-rate',
 'mute-btn','buy-plot','plot-cost','plots-progress','plot-error','fert-btn','fert-cd','stat-earned','stat-harvests',
 'stat-ripened','stat-grow','reset-btn','zoom-in','zoom-out','upgrade-list','tab-plots','tab-upgrades','tab-farm']
  .forEach(makeDocEl);
const fakeDoc = {
  querySelector: s => { const id = s.replace(/^#/, ''); if (s === 'canvas') return byId.world; return byId[id] || new FakeEl('x'); },
  querySelectorAll: () => [],
  createElement: t => new FakeEl(t),
  addEventListener() {}, hidden: false, body: new FakeEl('body'),
};

/* ---- recording canvas context ---- */
let T = [1, 0, 0, 1, 0, 0];                    // a,b,c,d,e,f
const stateStack = [];
const ops = [];
let curPath = null;
let fillStyle = '#000', strokeStyle = '#000', lw = 1, alpha = 1, font = '10px sans';

function P(x, y) { return [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]]; }
function R(r) { return r * (Math.sqrt(T[0] * T[0] + T[1] * T[1]) + Math.sqrt(T[2] * T[2] + T[3] * T[3])) / 2; }
function color(c) { return c && c.stops ? c.stops[0][1] : (c || '#000'); }

const fakeCtx = new Proxy({}, {
  get(t, k) {
    if (k === 'measureText') return () => ({ width: 30 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ stops: [], addColorStop(p, c) { this.stops.push([p, c]); } });
    switch (k) {
      case 'setTransform': return (a, b, c, d, e, f) => { T = [a, b, c, d, e, f]; };
      case 'translate': return (x, y) => { T = [T[0], T[1], T[2], T[3], T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]]; };
      case 'scale': return (sx, sy) => { T = [T[0] * sx, T[1] * sx, T[2] * sy, T[3] * sy, T[4], T[5]]; };
      case 'rotate': return th => { const c = Math.cos(th), s = Math.sin(th); T = [T[0] * c + T[2] * s, T[1] * c + T[3] * s, -T[0] * s + T[2] * c, -T[1] * s + T[3] * c, T[4], T[5]]; };
      case 'save': return () => stateStack.push({ T: [...T], fillStyle, strokeStyle, lw, alpha, font });
      case 'restore': return () => {
        const s = stateStack.pop();
        if (!s) return;
        T = s.T; fillStyle = s.fillStyle; strokeStyle = s.strokeStyle; lw = s.lw; alpha = s.alpha; font = s.font;
      };
      case 'beginPath': return () => { curPath = []; };
      case 'moveTo': return (x, y) => { curPath = curPath || []; curPath.push({ op: 'M', p: P(x, y) }); };
      case 'lineTo': return (x, y) => { curPath.push({ op: 'L', p: P(x, y) }); };
      case 'quadraticCurveTo': return (cx, cy, x, y) => { curPath.push({ op: 'Q', c: P(cx, cy), p: P(x, y) }); };
      case 'arc': return (x, y, r, sa, ea) => { const c = P(x, y), rad = R(r); curPath.push({ op: 'A', c, r: rad, sa, ea }); };
      case 'arcTo': return (x1, y1, x2, y2, radius) => {
        if (!curPath || !curPath.length) return;
        const p0 = curPath[curPath.length - 1].p || curPath[curPath.length - 1].c;
        const x0 = p0[0], y0 = p0[1];
        const v1x = x0 - x1, v1y = y0 - y1, v2x = x2 - x1, v2y = y2 - y1;
        const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
        if (!l1 || !l2) return;
        const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
        const sinA = Math.sqrt(1 - cosA * cosA);
        const d = radius / (sinA / (1 + cosA));              // dist corner->tangent pts
        if (d > l1 || d > l2) { curPath.push({ op: 'L', p: [x1, y1] }); return; }
        const t1 = [v1x / l1, v1y / l1], t2 = [v2x / l2, v2y / l2];
        const A = [x1 + t1[0] * d, y1 + t1[1] * d];
        const B = [x1 + t2[0] * d, y1 + t2[1] * d];
        // center along bisector at distance r / sin(theta/2)
        const bx = (t1[0] + t2[0]) / 2, by = (t1[1] + t2[1]) / 2;
        const bl = Math.hypot(bx, by) || 1;
        const distC = radius / Math.sqrt((1 - cosA) / 2);    // r / sin(theta/2)
        const C = [x1 + (bx / bl) * distC, y1 + (by / bl) * distC];
        const aA = Math.atan2(A[1] - C[1], A[0] - C[0]);
        const aB = Math.atan2(B[1] - C[1], B[0] - C[0]);
        let d1 = aB - aA;
        while (d1 > Math.PI) d1 -= 2 * Math.PI;
        while (d1 < -Math.PI) d1 += 2 * Math.PI;
        const mid = [C[0] + radius * Math.cos(aA + d1 / 2), C[1] + radius * Math.sin(aA + d1 / 2)];
        const dP1 = Math.hypot(mid[0] - x1, mid[1] - y1);
        let dAlt = d1 - 2 * Math.PI * Math.sign(d1 || 1);
        const midAlt = [C[0] + radius * Math.cos(aA + dAlt / 2), C[1] + radius * Math.sin(aA + dAlt / 2)];
        if (Math.hypot(midAlt[0] - x1, midAlt[1] - y1) < dP1) d1 = dAlt;
        curPath.push({ op: 'L', p: A });
        for (let i = 1; i <= 8; i++) {
          const a = aA + d1 * i / 8;
          curPath.push({ op: 'L', p: [C[0] + radius * Math.cos(a), C[1] + radius * Math.sin(a)] });
        }
      };
      case 'ellipse': return (x, y, rx, ry, rot, sa, ea) => { const c = P(x, y); ops.push({ t: 'ellipse', c, rx: R(rx), ry: R(ry), fill: color(fillStyle), a: alpha }); };
      case 'closePath': return () => { if (curPath && curPath.length) { curPath[curPath.length - 1].close = true; } };
      case 'fill': return () => { if (curPath) ops.push({ t: 'path', path: curPath, fill: color(fillStyle), a: alpha }); curPath = null; };
      case 'stroke': return () => { if (curPath) ops.push({ t: 'path', path: curPath, stroke: color(strokeStyle), lw: lw, a: alpha, fill: 'none' }); curPath = null; };
      case 'fillRect': return (x, y, w, h) => { const p = P(x, y); ops.push({ t: 'rect', x: p[0], y: p[1], w: w * R(1), h: h * R(1), fill: color(fillStyle), a: alpha }); };
      case 'fillText': return (txt, x, y) => { const p = P(x, y); ops.push({ t: 'text', x: p[0], y: p[1], txt, fill: color(fillStyle), stroke: color(strokeStyle), a: alpha, font }); };
      case 'strokeText': return (txt, x, y) => { const p = P(x, y); ops.push({ t: 'text', x: p[0], y: p[1], txt, stroke: color(strokeStyle), a: alpha, font }); };
      default: return typeof k === 'string' ? function () {} : undefined;
    }
  },
  set(t, k, v) {
    if (k === 'fillStyle') fillStyle = v;
    else if (k === 'strokeStyle') strokeStyle = v;
    else if (k === 'lineWidth') lw = v;
    else if (k === 'globalAlpha') alpha = v;
    else if (k === 'font') font = v;
    else if (k === 'textAlign' || k === 'textBaseline' || k === 'lineCap' || k === 'lineJoin') {}
    else t[k] = v;
    return true;
  },
});

/* ---- load game ---- */
const sandbox = {
  document: fakeDoc,
  window: { devicePixelRatio: 1, addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0, setInterval: () => 0, setTimeout: () => 0, clearTimeout: () => {},
  console, Math, Date, JSON, Object, Array, Number, String, parseFloat, parseInt, isNaN, Float32Array,
};
const expose = `;globalThis.__test = { get state(){return state;}, frame, setHover: i => { hoverIdx = i; }, setZoom: z => { zoom = z; camX = (800 - 864 * zoom) / 2; camY = (600 - 864 * zoom) / 2; } };`;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('game.js', 'utf8') + expose, sandbox);
const T2 = sandbox.__test, st = T2.state;

/* ---- arrange a showcase scene (rows 3-4 so it lands on screen at zoom 1.2) ---- */
const idx = (r, c) => r * 12 + c;
const showcase = [
  { i: idx(3, 2), stage: 0.08, prog: 0.08 },   // sprout
  { i: idx(3, 3), stage: 0.5,  prog: 0.5 },    // young
  { i: idx(3, 4), stage: 1.4,  prog: 0.4 },    // sapling
  { i: idx(3, 5), stage: 2.8,  prog: 0.8 },    // almost full
  { i: idx(3, 6), stage: 4,    prog: 0 },      // RIPE (golden, fruits)
  { i: idx(3, 7), stage: 4,    prog: 0 },      // RIPE
  { i: idx(3, 8), stage: 1,    prog: 0.5 },    // growing w/ progress bar
  { i: idx(4, 5), stage: 0,    prog: 0 },      // empty plot
];
for (const s of showcase) { st.plots[s.i].unlocked = true; st.plots[s.i].stage = s.stage; st.plots[s.i].prog = s.prog; }
st.plots[idx(4, 4)].unlocked = false;          // locked plot
T2.setHover(idx(3, 6));                        // hover on the ripe tree
T2.setZoom(1.2);

T2.frame(Date.now());                    // one full render

/* ---- emit SVG ---- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let out = [];
out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">`);
out.push(`<rect width="800" height="600" fill="#cfe8b0"/>`);

for (const o of ops) {
  const a = o.a === undefined ? 1 : o.a;
  const opacity = a < 1 ? ` opacity="${a.toFixed(2)}"` : '';
  if (o.t === 'rect') {
    out.push(`<rect x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" width="${o.w.toFixed(1)}" height="${o.h.toFixed(1)}" fill="${esc(o.fill)}"${opacity}/>`);
  } else if (o.t === 'ellipse') {
    out.push(`<ellipse cx="${o.c[0].toFixed(1)}" cy="${o.c[1].toFixed(1)}" rx="${o.rx.toFixed(1)}" ry="${o.ry.toFixed(1)}" fill="${esc(o.fill)}"${opacity}/>`);
  } else if (o.t === 'path') {
    let d = '';
    for (const seg of o.path) {
      if (seg.op === 'M') d += `M${seg.p[0].toFixed(1)} ${seg.p[1].toFixed(1)}`;
      else if (seg.op === 'L') d += `L${seg.p[0].toFixed(1)} ${seg.p[1].toFixed(1)}`;
      else if (seg.op === 'Q') d += `Q${seg.c[0].toFixed(1)} ${seg.c[1].toFixed(1)} ${seg.p[0].toFixed(1)} ${seg.p[1].toFixed(1)}`;
      else if (seg.op === 'A') {
        const { c, r, sa, ea } = seg;
        if (Math.abs(ea - sa) >= Math.PI * 1.99) { d += `M${(c[0] - r).toFixed(1)} ${c[1].toFixed(1)} a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0`; }
        else {
          const sx = c[0] + r * Math.cos(sa), sy = c[1] + r * Math.sin(sa);
          const ex = c[0] + r * Math.cos(ea), ey = c[1] + r * Math.sin(ea);
          d += `M${sx.toFixed(1)} ${sy.toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
        }
      }
    }
    if (o.fill && o.fill !== 'none') out.push(`<path d="${d}" fill="${esc(o.fill)}"${opacity}/>`);
    if (o.stroke) out.push(`<path d="${d}" fill="none" stroke="${esc(o.stroke)}" stroke-width="${(o.lw || 1).toFixed(1)}"${opacity}/>`);
  } else if (o.t === 'text') {
    const size = /([\d.]+)px/.exec(o.font || '') ? /([\d.]+)px/.exec(o.font)[1] : 12;
    if (o.stroke) out.push(`<text x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" font-size="${size}" font-weight="800" fill="${esc(o.stroke)}" stroke="${esc(o.stroke)}" stroke-width="4" text-anchor="middle"${opacity}>${esc(o.txt)}</text>`);
    out.push(`<text x="${o.x.toFixed(1)}" y="${o.y.toFixed(1)}" font-size="${size}" font-weight="800" fill="${esc(o.fill || '#fff')}" text-anchor="middle"${opacity}>${esc(o.txt)}</text>`);
  }
}
out.push(`</svg>`);
fs.writeFileSync('render_out.svg', out.join('\n'));
fs.writeFileSync('render_out.json', JSON.stringify(ops));
console.log('Wrote render_out.svg + render_out.json with', ops.length, 'ops');
