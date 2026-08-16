/* Lightweight smoke test for Greedy Grove game logic (no browser needed). */
'use strict';
const fs = require('fs');
const vm = require('vm');

/* ---- fake DOM elements ---- */
class FakeEl {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = {};
    this.classList = { _s: new Set(), add: (...c) => c.forEach(x => this.classList._s.add(x)), remove: (...c) => c.forEach(x => this.classList._s.delete(x)), toggle: (c, f) => f === undefined ? (this.classList._s.has(c) ? this.classList._s.delete(c) : this.classList._s.add(c)) : (f ? this.classList._s.add(c) : this.classList._s.delete(c)), contains: c => this.classList._s.has(c) };
    this.style = {};
    this.dataset = {};
    this.rect = { left: 0, top: 0, width: 800, height: 600 };
    this._text = '';
  }
  querySelector() { return new FakeEl('x'); }
  querySelectorAll() { return []; }
  addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  appendChild(c) { this.children.push(c); return c; }
  setPointerCapture() {}
  getBoundingClientRect() { return this.rect; }
  getContext() { return fakeCtx; }
  set textContent(v) { this._text = v; }
  get textContent() { return this._text; }
  set innerHTML(v) { this._html = v; }
  get innerHTML() { return this._html || ''; }
  get offsetWidth() { return 100; }
}

/* ---- fake canvas 2d context (Proxy swallows everything) ---- */
const fakeCtx = new Proxy({}, {
  get(t, k) {
    if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
    return typeof k === 'string' ? (t[k] !== undefined ? t[k] : function () {}) : t[k];
  },
  set(t, k, v) { t[k] = v; return true; },
});

/* ---- fake document/window ---- */
const byId = {};
const makeDocEl = id => { const el = new FakeEl('div'); byId[id] = el; return el; };
const els = ['world', 'hint', 'flash', 'toast', 'offline-modal', 'offline-text', 'offline-earn', 'offline-close',
  'coin-amount', 'coin-rate', 'mute-btn', 'buy-plot', 'plot-cost', 'plots-progress', 'plot-error',
  'fert-btn', 'fert-cd', 'stat-earned', 'stat-harvests', 'stat-ripened', 'stat-grow', 'reset-btn',
  'zoom-in', 'zoom-out', 'upgrade-list', 'tab-plots', 'tab-upgrades', 'tab-farm'];
els.forEach(makeDocEl);

const tabs = [new FakeEl('button'), new FakeEl('button'), new FakeEl('button')];
tabs[0].dataset = { tab: 'plots' }; tabs[1].dataset = { tab: 'upgrades' }; tabs[2].dataset = { tab: 'farm' };

const fakeDoc = {
  querySelector: s => {
    const id = s.replace(/^#/, '');
    if (s === 'canvas') return byId.world;
    if (byId[id]) return byId[id];
    return new FakeEl('x');
  },
  querySelectorAll: s => (s === '.tab' ? tabs : []),
  createElement: t => new FakeEl(t),
  addEventListener() {},
  hidden: false,
  body: new FakeEl('body'),
};

const fakeWin = {
  devicePixelRatio: 1,
  addEventListener() {},
  AudioContext: function () { return { state: 'running', currentTime: 0, sampleRate: 44100, resume() {}, createGain: () => ({ connect() {}, gain: { value: 0 } }), createOscillator: () => ({ connect() {}, start() {}, stop() {}, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, type: '' }), createBuffer: () => ({ getChannelData: () => new Float32Array(100) }), createBufferSource: () => ({ connect() {}, start() {} }), destination: {} }; },
};

let stored = {};
const sandbox = {
  document: fakeDoc,
  window: fakeWin,
  localStorage: { getItem: k => (k in stored ? stored[k] : null), setItem: (k, v) => { stored[k] = v; }, removeItem: k => { delete stored[k]; } },
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0,
  setInterval: () => 0,
  setTimeout: () => 0,
  clearTimeout: () => {},
  confirm: () => true,
  console, Math, Date, JSON, Object, Array, Number, String, parseFloat, parseInt, isNaN, Float32Array,
};

/* run game.js + expose internals for testing */
const expose = `
;globalThis.__test = {
  get state() { return state; },
  frame, harvest, unlockPlot, buyUpgrade, useFertilizer, save, load,
  applyCatchup, plotCost, nextPlotIndex, treeValue, growTimeSec, upgradeCost,
};`;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('game.js', 'utf8') + expose, sandbox, { filename: 'game.js' });
const T = sandbox.__test;

let pass = 0, fail = 0;
function assert(cond, msg) { if (cond) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗ FAIL:', msg); } }
let simT = Date.now();
function step(ms) { simT += ms; T.frame(simT); }
function runFor(sec) { for (let i = 0; i < sec * 20; i++) step(50); } // 20 fps simulation

const st = T.state;
console.log('Initial state:');
assert(st.coins === 0, 'start with 0 coins');
assert(st.plots.filter(p => p.unlocked).length === 16, '16 starting plots');
assert(st.plots.filter(p => !p.unlocked).length === 128, '128 locked plots');

console.log('Growth:');
runFor(60);                                        // 60 simulated seconds
const fullCount = st.plots.filter(p => p.unlocked && p.stage === 4).length;
assert(fullCount >= 10, `trees ripened after 60s (${fullCount} ripe)`);
assert(st.plots[0].stage >= 1, 'plot 0 started growing (stage >= 1)');

console.log('Harvest:');
const before = st.coins;
const anyRipe = st.plots.findIndex(p => p.unlocked && p.stage === 4);
assert(anyRipe >= 0, 'found a ripe tree');
if (anyRipe >= 0) {
  const v = T.treeValue(4);
  assert(T.harvest(anyRipe) === true, 'harvest succeeds on ripe tree');
  assert(st.coins === before + v, `coins increased by tree value (+${v})`);
  assert(st.plots[anyRipe].stage === 0 && st.plots[anyRipe].prog === 0, 'tree reset to stage 0 after harvest');
}
const unripe = st.plots.find(p => p.unlocked && p.stage < 4);
if (unripe) {
  const c2 = st.coins;
  T.harvest(st.plots.indexOf(unripe));
  assert(st.coins === c2, 'harvest on unripe tree does nothing');
}

console.log('Plots:');
const idx1 = T.nextPlotIndex();
assert(T.plotCost(idx1) === 12, `first plot costs 12 (got ${T.plotCost(idx1)})`);
st.coins = 1000;
assert(T.unlockPlot(idx1) === true, 'unlocked first new plot');
assert(st.plots[idx1].unlocked && st.coins === 1000 - 12, 'plot unlocked, coins deducted');
const idx2 = T.nextPlotIndex();
st.coins = 0;
assert(T.unlockPlot(idx2) === false, 'cannot unlock when broke');
assert(st.plots[idx2].unlocked === false, 'plot stays locked when broke');
st.coins = 5000;

console.log('Upgrades:');
assert(T.upgradeCost('speed') === 30, `speed upgrade costs 30 (got ${T.upgradeCost('speed')})`);
T.buyUpgrade('speed');
assert(st.upgrades.speed === 1 && st.coins === 5000 - 30, 'speed upgraded, coins deducted');
assert(Math.abs(T.growTimeSec() - 48 * 0.88) < 0.01, `grow time now ${T.growTimeSec().toFixed(2)}s`);
T.buyUpgrade('sprinkler');
T.buyUpgrade('sprinkler');
assert(st.upgrades.sprinkler === 2, 'sprinkler upgraded to 2');
T.buyUpgrade('value');
assert(st.upgrades.value === 1, 'value upgraded to 1');
const expectedVal = Math.round(74 * (1 + 0.6) * (1 + 0.01 * 17));
assert(T.treeValue(4) === expectedVal, `value upgrade applies (74*1.6*1.17=${expectedVal})`);

console.log('Sprinkler:');
st.plots.forEach(p => { if (p.unlocked) { p.stage = 4; p.prog = 0; } });
const cBefore = st.coins;
runFor(20);                                        // 20s -> 5 sprinkler ticks
assert(st.coins > cBefore, `sprinkler harvested automatically (+${st.coins - cBefore})`);
assert(st.plots.filter(p => p.unlocked && p.stage === 4).length < 16, 'sprinkler thinned the grove');

console.log('Hidden-tab catch-up:');
st.plots.forEach(p => { if (p.unlocked) { p.stage = 0; p.prog = 0; } });
const cBefore2 = st.coins;
T.applyCatchup(5 * 60, true);                      // "tab hidden" 5 min, silent
assert(st.coins > cBefore2, 'silent catch-up credited hidden growth');
assert(st.plots.some(p => p.unlocked && p.stage > 0), 'trees advanced during catch-up');

console.log('Fertilizer:');
st.plots.forEach(p => { if (p.unlocked) { p.stage = 0; p.prog = 0; } });
T.useFertilizer();
assert(st.plots.every(p => !p.unlocked || p.stage === 4), 'fertilizer ripens every tree');
assert(st.fertReadyAt > Date.now(), 'fertilizer on cooldown now');
T.useFertilizer();                                 // no-op on cooldown, must not crash
assert(st.fertReadyAt > Date.now(), 'cooldown respected');

console.log('Save/Load:');
T.save();
const raw = stored['greedyGroveSave_v1'];
assert(!!raw, 'save written to localStorage');
const parsed = JSON.parse(raw);
assert(parsed.upgrades.speed === 1 && parsed.coins === st.coins, 'save contains upgrades + coins');
assert(parsed.plots.length === 144, 'save contains 144 plots');
parsed.lastSeen = Date.now() - 2 * 3600e3;          // pretend 2h offline
parsed.coins = 0;
stored['greedyGroveSave_v1'] = JSON.stringify(parsed);
const harvestsBefore = st.stats.harvests;
T.load();
assert(st.stats.harvests > harvestsBefore, 'offline time caused auto-harvests');
assert(st.coins > 0, 'offline coins earned');
assert(!byId['offline-modal'].classList.contains('hidden'), 'offline modal shown');

console.log('Economy:');
let totalCost = 0;
for (let i = 16; i < 144; i++) totalCost += T.plotCost(i);
assert(totalCost < 1e8, `all plots together cost ${totalCost.toLocaleString()} (bounded)`);
let spTotal = 0, valTotal = 0;
for (let i = 0; i < 12; i++) spTotal += Math.round(30 * Math.pow(2.1, i));
for (let i = 0; i < 15; i++) valTotal += Math.round(25 * Math.pow(2.4, i));
assert(spTotal < 1e8 && valTotal < 1e8, 'upgrade totals bounded');

console.log('Render:');
try {
  for (let i = 0; i < 30; i++) step(16);
  assert(true, 'render + update loop runs without throwing');
} catch (e) {
  assert(false, 'loop threw: ' + (e && e.stack || e));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
