'use strict';
/* ============================================================================
   Greedy Grove — a real-time tree growing game (Greedy Growers style)
   Trees grow on a grid in real time; tap ripe trees to harvest coins,
   unlock plots, buy upgrades, and fertilize your grove.
   ========================================================================== */

/* ---------------------------- tiny helpers ------------------------------- */
const $  = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand  = (a, b) => a + Math.random() * (b - a);

function fmt(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return Math.floor(n).toLocaleString('en-US');
}

/* ---------------------------- game config -------------------------------- */
const ROWS = 12, COLS = 12, P = 72;                 // grid size + plot size (world px)
const TOTAL = ROWS * COLS;
const START_PLOTS = 16;
const FERT_COOLDOWN = 90e3;                         // ms between fertilizer uses
const OFFLINE_CAP = 8 * 3600e3;                     // max offline growth time (8h)
const SAVE_KEY = 'greedyGroveSave_v1';

const UPGRADES = {
  speed: {
    name: 'Fast Roots', icon: '⚡',
    desc: lvl => `Trees grow ${Math.round((1 - Math.pow(0.88, lvl + 1)) * 100)}% faster`,
    base: 30, mult: 2.1, max: 12,
    cost: lvl => Math.round(30 * Math.pow(2.1, lvl)),
    growTime: lvl => 48 * Math.pow(0.88, lvl),     // seconds for full cycle
  },
  value: {
    name: 'Golden Leaves', icon: '✨',
    desc: lvl => `Trees are worth ${Math.round((1 + 0.6 * (lvl + 1)) * 100)}% more`,
    base: 25, mult: 2.4, max: 15,
    cost: lvl => Math.round(25 * Math.pow(2.4, lvl)),
    mult: lvl => 1 + 0.6 * lvl,
  },
  sprinkler: {
    name: 'Auto Sprinkler', icon: '💧',
    desc: lvl => `Harvests ${2 * (lvl + 1)} ripe trees automatically every 4s`,
    base: 150, mult: 2.6, max: 6,
    cost: lvl => Math.round(150 * Math.pow(2.6, lvl)),
    per: lvl => 2 * lvl,
  },
};

/* ------------------------------- state ----------------------------------- */
function freshPlots() {
  return Array.from({ length: TOTAL }, (_, i) => ({
    unlocked: i < START_PLOTS,
    stage: 0, prog: 0,
    phase: (i * 137.508) % 360,                    // per-plot animation offset
  }));
}

let state = {
  coins: 0,
  totalEarned: 0,
  upgrades: { speed: 0, value: 0, sprinkler: 0 },
  plots: freshPlots(),
  fertReadyAt: 0,                                  // timestamp; 0 => ready
  stats: { harvests: 0, ripened: 0 },
  muted: false,
  lastSeen: Date.now(),
};

function save() {
  state.lastSeen = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) { /* storage unavailable — play on */ }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (!s || s.plots === undefined) return;
    state.coins = +s.coins || 0;
    state.totalEarned = +s.totalEarned || 0;
    state.upgrades = Object.assign({ speed: 0, value: 0, sprinkler: 0 }, s.upgrades || {});
    state.stats = Object.assign({ harvests: 0, ripened: 0 }, s.stats || {});
    state.muted = !!s.muted;
    state.fertReadyAt = +s.fertReadyAt || 0;
    state.plots = freshPlots();
    (s.plots || []).forEach((p, i) => {
      if (i >= TOTAL) return;
      state.plots[i].unlocked = !!p.unlocked;
      state.plots[i].stage = clamp(+p.stage || 0, 0, 4);
      state.plots[i].prog = clamp(+p.prog || 0, 0, 0.999);
    });
    // offline progress
    const elapsed = clamp(Date.now() - (+s.lastSeen || Date.now()), 0, OFFLINE_CAP) / 1000;
    applyOffline(elapsed);
  } catch (e) { /* corrupted save — start fresh */ }
}

/* ---------------------------- game economy ------------------------------- */
const unlockedCount = () => state.plots.filter(p => p.unlocked).length;
const growTimeSec   = () => UPGRADES.speed.growTime(state.upgrades.speed);
const valueMult     = () => UPGRADES.value.mult(state.upgrades.value) * (1 + 0.01 * unlockedCount());

function treeValue(stage) {
  const base = 4 * stage * stage + 2 * stage + 2;  // 8, 22, 44, 74
  return Math.max(1, Math.round(base * valueMult()));
}

function nextPlotIndex() {
  for (let i = 0; i < TOTAL; i++) if (!state.plots[i].unlocked) return i;
  return -1;
}
function plotCost(i = nextPlotIndex()) {
  if (i < 0) return 0;
  return Math.min(Math.round(12 * Math.pow(1.45, i - START_PLOTS)), 500000);
}
function upgradeCost(id) { return UPGRADES[id].cost(state.upgrades[id]); }

/* ------------------------------- audio ----------------------------------- */
const AudioSys = (() => {
  let ctx = null, master = null;
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.32;
        master.connect(ctx.destination);
      } catch (e) { return; }
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!ctx || state.muted) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol = 0.2, delay = 0) {
    if (!ctx || state.muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(g); g.connect(master);
    src.start(t0);
  }
  return {
    ensure,
    harvest()  { tone(520, 0.08, 'triangle', 0.3, 760); tone(880, 0.12, 'sine', 0.18, 1240, 0.05); },
    coin()     { tone(1180, 0.09, 'square', 0.06, 1560); },
    buy()      { tone(660, 0.09, 'triangle', 0.28); tone(990, 0.14, 'triangle', 0.24, null, 0.08); },
    unlock()   { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.24, null, i * 0.07)); },
    fertilize(){ noise(0.4, 0.22); tone(523, 0.5, 'sine', 0.2, 1047); tone(1319, 0.3, 'triangle', 0.16, null, 0.18); },
    deny()     { tone(160, 0.12, 'square', 0.16, 110); },
    ready()    { tone(784, 0.1, 'sine', 0.12, null, 0); },
  };
})();

/* ------------------------------ particles -------------------------------- */
const particles = [];
const floats = [];
const earnLog = [];                                 // rolling coins/min tracker

function spawnBurst(x, y, n = 7) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y,
      vx: rand(-70, 70), vy: rand(-150, -40),
      g: 340, life: rand(0.4, 0.7), t: 0,
      r: rand(1.8, 3.2), color: Math.random() < 0.75 ? '#ffc93d' : '#ffd54f',
    });
  }
}
function spawnLeaf(x, y) {
  particles.push({
    x, y, vx: rand(-12, 12), vy: rand(-18, -4),
    g: 18, life: rand(2, 3.5), t: 0,
    r: rand(1.6, 2.6), color: Math.random() < 0.5 ? '#7cb342' : '#aed581', leaf: true, sway: rand(1, 3),
  });
}
function floatText(x, y, text, color = '#ffffff') {
  floats.push({ x, y, text, color, t: 0, life: 1.0 });
}

function updateFx(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t += dt;
    if (p.t >= p.life) { particles.splice(i, 1); continue; }
    p.vy += p.g * dt;
    if (p.leaf) p.vx = Math.sin(p.t * p.sway * 2.2 + p.y * 0.05) * 14;
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.t += dt;
    f.y -= 26 * dt;
    if (f.t >= f.life) floats.splice(i, 1);
  }
  // prune old earnings
  const now = performance.now();
  while (earnLog.length && now - earnLog[0].t > 60000) earnLog.shift();
}

/* ------------------------------ gameplay --------------------------------- */
function onRipen() { state.stats.ripened++; }

function harvest(idx, auto = false) {
  const pl = state.plots[idx];
  if (!pl.unlocked || pl.stage < 4) return false;
  const v = treeValue(pl.stage);
  state.coins += v;
  state.totalEarned += v;
  state.stats.harvests++;
  earnLog.push({ t: performance.now(), v });
  const cx = (idx % COLS) * P + P / 2;
  const cy = (Math.floor(idx / COLS)) * P + P / 2;
  if (!auto) {
    spawnBurst(cx, cy - 18);
    floatText(cx, cy - 52, '+' + fmt(v), '#ffd54f');
    AudioSys.harvest();
    hideHint();
  } else {
    floatText(cx, cy - 46, '+' + fmt(v), '#b9f6ca');
    AudioSys.coin();
  }
  pl.stage = 0; pl.prog = 0;
  return true;
}

function unlockPlot(i) {
  const pl = state.plots[i];
  if (pl.unlocked || i >= TOTAL) return false;
  const cost = plotCost(i);
  if (state.coins < cost) { AudioSys.deny(); return false; }
  state.coins -= cost;
  pl.unlocked = true;
  pl.stage = 0; pl.prog = 0;
  const cx = (i % COLS) * P + P / 2, cy = Math.floor(i / COLS) * P + P / 2;
  spawnBurst(cx, cy, 12);
  floatText(cx, cy - 30, 'New plot!', '#c8ffb0');
  AudioSys.unlock();
  renderShop();
  save();
  return true;
}

function buyUpgrade(id) {
  const u = UPGRADES[id];
  const lvl = state.upgrades[id];
  if (lvl >= u.max) return;
  const cost = u.cost(lvl);
  if (state.coins < cost) { AudioSys.deny(); shakeError('Not enough coins!'); return; }
  state.coins -= cost;
  state.upgrades[id]++;
  AudioSys.buy();
  renderShop();
  save();
}

function useFertilizer() {
  if (state.fertReadyAt > Date.now()) return;
  let n = 0;
  for (const pl of state.plots) {
    if (pl.unlocked && pl.stage < 4) { pl.stage = 4; pl.prog = 0; n++; }
  }
  if (!n) { AudioSys.deny(); return; }
  state.fertReadyAt = Date.now() + FERT_COOLDOWN;
  const fx = $('#flash');
  fx.classList.remove('hidden');
  void fx.offsetWidth;                              // restart animation
  fx.classList.add('hidden');
  AudioSys.fertilize();
  floatText(COLS * P / 2, ROWS * P / 2 - 30, '🌿 FERTILIZED!', '#d4ffb0');
  renderShop();
  save();
}

function applyCatchup(elapsedSec, silent) {
  if (elapsedSec < 5) return;
  const rate = 1 / growTimeSec();
  let harvested = 0, earned = 0;
  for (const pl of state.plots) {
    if (!pl.unlocked) continue;
    let g = pl.stage + pl.prog + elapsedSec * rate;
    while (g >= 4) {
      g -= 4;
      earned += treeValue(4);
      harvested++;
    }
    pl.stage = Math.min(4, Math.floor(g));
    pl.prog = g - Math.floor(g);
  }
  if (!harvested) return;
  state.coins += earned;
  state.totalEarned += earned;
  state.stats.harvests += harvested;
  if (!silent) {
    const el = $('#offline-modal');
    $('#offline-text').textContent =
      `While you were away (${Math.round(elapsedSec / 60)} min), ${harvested} tree${harvested === 1 ? '' : 's'} ripened and were harvested automatically.`;
    $('#offline-earn').textContent = '+' + fmt(earned) + ' 🪙';
    el.classList.remove('hidden');
    AudioSys.unlock();
  }
}
function applyOffline(elapsedSec) { applyCatchup(elapsedSec, false); }

/* ------------------------------ update loop ------------------------------ */
let sprinklerAcc = 0, leafTimer = 0;
function update(dt) {
  const rate = 4 / growTimeSec();   // growTimeSec = seconds for a FULL tree (4 stages)
  for (let i = 0; i < TOTAL; i++) {
    const pl = state.plots[i];
    if (!pl.unlocked || pl.stage >= 4) continue;
    pl.prog += dt * rate;
    while (pl.prog >= 1) { pl.prog -= 1; pl.stage++; }
    if (pl.stage >= 4) { pl.stage = 4; pl.prog = 0; onRipen(); AudioSys.ready(); }
  }

  // sprinkler auto-harvest
  const sp = state.upgrades.sprinkler;
  if (sp > 0) {
    sprinklerAcc += dt;
    if (sprinklerAcc >= 4) {
      sprinklerAcc = 0;
      let todo = UPGRADES.sprinkler.per(sp);
      for (let k = 0; k < todo; k++) {
        const full = [];
        for (let i = 0; i < TOTAL; i++)
          if (state.plots[i].unlocked && state.plots[i].stage === 4) full.push(i);
        if (!full.length) break;
        harvest(full[(Math.random() * full.length) | 0], true);
      }
    }
  }

  // ambient falling leaves from ripe trees
  leafTimer += dt;
  if (leafTimer > 0.35) {
    leafTimer = 0;
    const ripe = [];
    for (let i = 0; i < TOTAL; i++) {
      const pl = state.plots[i];
      if (pl.unlocked && pl.stage === 4) ripe.push(i);
    }
    if (ripe.length) {
      const i = ripe[(Math.random() * ripe.length) | 0];
      const cx = (i % COLS) * P + P / 2, cy = Math.floor(i / COLS) * P + P * 0.25;
      spawnLeaf(cx + rand(-14, 14), cy + rand(-14, 14));
    }
  }

  updateFx(dt);
}

/* ----------------------------- rendering --------------------------------- */
const canvas = $('#world');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1;
let camX = 0, camY = 0, zoom = 1, viewFitted = false;
let hoverIdx = -1;

function resize() {
  const r = canvas.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(r.width * dpr));
  canvas.height = Math.max(1, Math.round(r.height * dpr));
  W = r.width; H = r.height;
  if (!viewFitted) fitView();
}
function fitView() {
  viewFitted = true;
  zoom = clamp(Math.min((W - 36) / (COLS * P), (H - 36) / (ROWS * P)), 0.32, 1.15);
  camX = (W - COLS * P * zoom) / 2;
  camY = (H - ROWS * P * zoom) / 2;
}
function zoomAt(mx, my, factor) {
  const nz = clamp(zoom * factor, 0.32, 2.6);
  if (nz === zoom) return;
  const wx = (mx - camX) / zoom, wy = (my - camY) / zoom;
  zoom = nz;
  camX = mx - wx * zoom;
  camY = my - wy * zoom;
}

function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlot(r, c, t) {
  const idx = r * COLS + c;
  const pl = state.plots[idx];
  const x = c * P, y = r * P;

  // tile
  const tile = rrect.bind(null, x + 4, y + 4, P - 8, P - 8, 11);
  tile();
  ctx.fillStyle = (r + c) % 2 === 0 ? '#79c85a' : '#73bf54';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.07)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // soft top highlight
  tile();
  const hl = ctx.createLinearGradient(0, y + 4, 0, y + 4 + 26);
  hl.addColorStop(0, 'rgba(255,255,255,0.14)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hl;
  ctx.fill();

  const cx = x + P / 2, baseY = y + P * 0.86;

  if (pl.unlocked) {
    if (hoverIdx === idx && zoom > 0.45) {
      tile();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    drawTree(pl, t, cx, baseY);
  } else {
    // locked plot
    ctx.fillStyle = 'rgba(30,45,32,0.82)';
    tile(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    tile(); ctx.stroke();
    // lock glyph
    const lx = cx, ly = y + P * 0.42;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    rrect(lx - 8, ly - 4, 16, 12, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(lx, ly - 4, 5.5, Math.PI, 0);
    ctx.stroke();
    if (hoverIdx === idx) {
      const cost = plotCost(idx);
      const label = '🪙 ' + fmt(cost);
      ctx.font = '800 13px "Baloo 2", "Nunito", sans-serif';
      const tw = ctx.measureText(label).width + 16;
      const bx = cx - tw / 2, by = y + P * 0.68;
      ctx.fillStyle = 'rgba(20,40,22,0.92)';
      rrect(bx, by, tw, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#ffd54f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, by + 12);
    }
  }
}

function drawTree(pl, t, cx, baseY) {
  const g = pl.stage + pl.prog;                     // 0..4 total growth
  const h = clamp(g / 4, 0, 1);

  // shadow
  ctx.fillStyle = 'rgba(30,60,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 3, 13 + 11 * h, 4 + 2.5 * h, 0, 0, Math.PI * 2);
  ctx.fill();

  if (pl.stage >= 4) {
    // golden glow pulse on ripe trees
    const pulse = 0.10 + 0.09 * Math.sin(t * 3 + pl.phase);
    const gr = ctx.createRadialGradient(cx, baseY - 34, 4, cx, baseY - 34, 34);
    gr.addColorStop(0, `rgba(255,214,79,${pulse})`);
    gr.addColorStop(1, 'rgba(255,214,79,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(cx, baseY - 34, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(Math.sin(t * 1.6 + pl.phase) * 0.035 * Math.max(0.15, h));

  if (g < 0.22) {
    // tiny sprout
    ctx.strokeStyle = '#5da03a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(-2, -7, -6, -9);
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(2, -7, 6, -9);
    ctx.stroke();
    ctx.fillStyle = '#6dbb44';
    ctx.beginPath(); ctx.ellipse(-6, -10, 4.6, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -10, 4.6, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }

  const trunkH = 7 + 26 * h;
  const trunkW = 3 + 3.4 * h;
  const canR = 7 + 15 * h;

  // trunk
  ctx.fillStyle = '#7a5230';
  rrect(-trunkW / 2, -trunkH, trunkW, trunkH, trunkW / 2);
  ctx.fill();
  ctx.fillStyle = '#8d5f39';
  rrect(-trunkW / 4, -trunkH, trunkW / 2, trunkH * 0.55, 1.5);
  ctx.fill();

  // canopy
  const ccy = -trunkH - canR * 0.55;
  const blobs = [
    { dx: 0, dy: 0, r: canR * 0.95, col: '#3e8e41' },
    { dx: -canR * 0.72, dy: canR * 0.28, r: canR * 0.72, col: '#4caf50' },
    { dx: canR * 0.72, dy: canR * 0.28, r: canR * 0.72, col: '#57bb5a' },
    { dx: canR * 0.32, dy: -canR * 0.42, r: canR * 0.6, col: '#66bb6a' },
    { dx: -canR * 0.3, dy: canR * 0.12, r: canR * 0.62, col: '#43a047' },
  ];
  for (const b of blobs) {
    ctx.fillStyle = b.col;
    ctx.beginPath();
    ctx.arc(b.dx, ccy + b.dy, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // top highlight
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(-canR * 0.18, ccy - canR * 0.35, canR * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // fruits on ripe trees
  if (pl.stage >= 4) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + pl.phase * 0.02;
      const fx = Math.cos(a) * canR * 0.82;
      const fy = ccy + Math.sin(a) * canR * 0.72 + canR * 0.1;
      ctx.fillStyle = '#ffb300';
      ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe082';
      ctx.beginPath(); ctx.arc(fx - 0.8, fy - 0.9, 0.9, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();

  // growth progress bar (only for growing trees)
  if (pl.stage < 4 && zoom > 0.45) {
    const bw = 30, bh = 4.5;
    const bx = cx - bw / 2, by = baseY - trunkH - canR * 1.35 - 9;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    rrect(bx, by, bw, bh, 2.5); ctx.fill();
    ctx.fillStyle = '#ffd54f';
    rrect(bx + 1, by + 1, (bw - 2) * (g / 4), bh - 2, 2); ctx.fill();
  }
}

function render() {
  const t = performance.now() / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // background
  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.5, Math.max(W, H) * 0.8);
  bg.addColorStop(0, '#e4f8cf');
  bg.addColorStop(1, '#aed888');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // soft light spots
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.arc(W * 0.2, H * 0.22, 90, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.85, H * 0.3, 130, 0, Math.PI * 2); ctx.fill();

  // world (camera)
  ctx.save();
  ctx.translate(camX, camY);
  ctx.scale(zoom, zoom);

  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawPlot(r, c, t);

  // particles (world space)
  for (const p of particles) {
    const a = 1 - p.t / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    if (p.leaf) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(p.t * 3 + p.y * 0.1) * 0.8);
      ctx.ellipse(0, 0, p.r * 1.7, p.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // floating texts
  for (const f of floats) {
    const a = 1 - f.t / f.life;
    ctx.globalAlpha = a;
    ctx.font = '800 15px "Baloo 2", "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,40,20,0.75)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // vignette (screen space)
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(20,50,20,0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

/* ------------------------------ input ------------------------------------ */
let dragging = false, moved = false;
let downX = 0, downY = 0, downT = 0;

function screenToWorld(mx, my) {
  return { x: (mx - camX) / zoom, y: (my - camY) / zoom };
}
function hitTest(mx, my) {
  const w = screenToWorld(mx, my);
  const c = Math.floor(w.x / P), r = Math.floor(w.y / P);
  if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return -1;
  const idx = r * COLS + c;
  const pl = state.plots[idx];
  if (!pl.unlocked) return idx;
  // generous circular hit area around the tree
  const cx = c * P + P / 2, cy = r * P + P * 0.55;
  const dx = w.x - cx, dy = w.y - cy;
  return (dx * dx + dy * dy < (P * 0.52) * (P * 0.52)) ? idx : -1;
}

canvas.addEventListener('pointerdown', e => {
  AudioSys.ensure();
  dragging = true; moved = false;
  downX = e.clientX; downY = e.clientY; downT = performance.now();
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  if (dragging) {
    const dx = e.clientX - downX, dy = e.clientY - downY;
    if (Math.hypot(dx, dy) > 6) moved = true;
    if (moved) {
      camX += dx; camY += dy;
      downX = e.clientX; downY = e.clientY;
      canvas.classList.add('grabbing');
    }
  } else {
    const idx = hitTest(mx, my);
    hoverIdx = idx;
    const pl = idx >= 0 ? state.plots[idx] : null;
    canvas.classList.toggle('hover-tree', !!pl && (pl.stage === 4 || !pl.unlocked));
  }
});
canvas.addEventListener('pointerup', e => {
  if (!dragging) return;
  dragging = false;
  canvas.classList.remove('grabbing');
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  if (!moved && performance.now() - downT < 600) {
    const idx = hitTest(mx, my);
    if (idx >= 0) {
      const pl = state.plots[idx];
      if (pl.unlocked) {
        if (pl.stage === 4) harvest(idx);
        else {
          AudioSys.deny();
          const cx = (idx % COLS) * P + P / 2, cy = Math.floor(idx / COLS) * P + P / 2;
          floatText(cx, cy - 46, 'Not ripe yet!', '#ffe0b2');
        }
      } else {
        unlockPlot(idx);
      }
    }
  }
});
canvas.addEventListener('pointerleave', () => { hoverIdx = -1; });

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.pow(0.9992, e.deltaY));
}, { passive: false });

$('#zoom-in').addEventListener('click', () => zoomAt(W / 2, H / 2, 1.3));
$('#zoom-out').addEventListener('click', () => zoomAt(W / 2, H / 2, 1 / 1.3));

/* ------------------------------- UI -------------------------------------- */
let toastTimer = null;
function showToast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
function shakeError(msg) { showToast(msg); }

let hintHidden = false;
function hideHint() {
  if (hintHidden) return;
  hintHidden = true;
  const h = $('#hint');
  h.classList.add('hidden');
}

function setCoins() {
  $('#coin-amount').textContent = fmt(state.coins);
  const perMin = earnLog.reduce((s, e) => s + e.v, 0);
  $('#coin-rate').textContent = perMin > 0 ? `+${fmt(perMin)}/min` : 'idle…';
  $('#coin-rate').style.color = perMin > 0 ? '#ffd54f' : '';
}

function renderUpgrades() {
  const list = $('#upgrade-list');
  list.innerHTML = '';
  for (const id of ['speed', 'value', 'sprinkler']) {
    const u = UPGRADES[id], lvl = state.upgrades[id];
    const card = document.createElement('div');
    card.className = 'upgrade';
    card.innerHTML = `
      <div class="upgrade-icon">${u.icon}</div>
      <div class="upgrade-info">
        <div class="upgrade-name">${u.name}</div>
        <div class="upgrade-desc">${u.desc(lvl)}</div>
        <div class="upgrade-level">Lv ${lvl}${lvl >= u.max ? ' — MAX' : ` / ${u.max}`}</div>
      </div>`;
    if (lvl >= u.max) {
      const b = document.createElement('button');
      b.className = 'btn btn-max';
      b.textContent = 'MAX';
      b.disabled = true;
      card.appendChild(b);
    } else {
      const b = document.createElement('button');
      b.className = 'btn btn-gold';
      b.innerHTML = `<span class="btn-cost">🪙 ${fmt(u.cost(lvl))}</span>`;
      b.addEventListener('click', () => buyUpgrade(id));
      card.appendChild(b);
    }
    list.appendChild(card);
  }
}

function renderShop() {
  // plots tab
  const next = nextPlotIndex();
  const cost = next >= 0 ? plotCost(next) : 0;
  const btn = $('#buy-plot');
  if (next >= 0) {
    btn.disabled = state.coins < cost;
    $('#plot-cost').textContent = fmt(cost);
    btn.querySelector('.btn-label').textContent = `Plant plot #${next + 1}`;
  } else {
    btn.disabled = true;
    $('#plot-cost').textContent = '—';
    btn.querySelector('.btn-label').textContent = 'All plots planted!';
  }
  $('#plots-progress').textContent = `${unlockedCount()} / ${TOTAL} plots unlocked`;

  // upgrades
  renderUpgrades();

  // farm tab
  const fertReady = state.fertReadyAt <= Date.now();
  const fb = $('#fert-btn');
  if (fertReady) {
    fb.disabled = false;
    fb.classList.remove('cooling');
    fb.querySelector('.btn-label').textContent = 'Fertilize all trees!';
    fb.querySelector('.btn-cooldown').textContent = '';
  } else {
    fb.disabled = true;
    fb.classList.add('cooling');
    fb.querySelector('.btn-label').textContent = 'Fertilizer charging…';
  }
  $('#stat-earned').textContent = fmt(state.totalEarned);
  $('#stat-harvests').textContent = fmt(state.stats.harvests);
  $('#stat-ripened').textContent = fmt(state.stats.ripened);
  $('#stat-grow').textContent = Math.round(growTimeSec()) + 's';
  $('#mute-btn').textContent = state.muted ? '🔇' : '🔊';
}

function tickUI() {
  setCoins();
  // fertilizer countdown text
  const left = state.fertReadyAt - Date.now();
  const fb = $('#fert-btn');
  if (left > 0) {
    fb.disabled = true;
    fb.classList.add('cooling');
    fb.querySelector('.btn-label').textContent = 'Fertilizer charging…';
    fb.querySelector('.btn-cooldown').textContent = `${Math.ceil(left / 1000)}s`;
  } else if (fb.classList.contains('cooling')) {
    renderShop();
  }
}

/* --------------------------- event wiring -------------------------------- */
$$('.tab').forEach(tab => tab.addEventListener('click', () => {
  $$('.tab').forEach(t => t.classList.toggle('active', t === tab));
  $$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab.dataset.tab));
}));

$('#buy-plot').addEventListener('click', () => {
  const i = nextPlotIndex();
  if (i >= 0) {
    if (state.coins < plotCost(i)) { AudioSys.deny(); shakeError('Not enough coins!'); }
    else unlockPlot(i);
  }
});
$('#fert-btn').addEventListener('click', useFertilizer);
$('#mute-btn').addEventListener('click', () => {
  state.muted = !state.muted;
  $('#mute-btn').textContent = state.muted ? '🔇' : '🔊';
  save();
});
$('#offline-close').addEventListener('click', () => {
  $('#offline-modal').classList.add('hidden');
  AudioSys.buy();
});
$('#reset-btn').addEventListener('click', () => {
  if (confirm('Reset your grove? All progress will be lost!')) {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    location.reload();
  }
});

window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save();
  } else if (Date.now() - state.lastSeen > 15e3) {
    // catch up on growth while the tab was hidden
    applyCatchup(Math.min((Date.now() - state.lastSeen) / 1000, OFFLINE_CAP), true);
    save();
  }
});
window.addEventListener('beforeunload', save);
setInterval(save, 5000);

/* ------------------------------- boot ------------------------------------ */
load();
resize();
renderShop();
setCoins();

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
setInterval(tickUI, 250);
