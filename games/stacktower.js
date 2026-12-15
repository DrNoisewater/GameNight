// Tumble Tower: a wooden block tower (layers of three blocks, crossed at right angles). On your turn you pick a block
// on the phone, slide it out slowly (a quick or jerky pull adds wobble), then place it on top. The SERVER decides if
// the tower stands: for every layer it checks that the centre of mass of everything above lands on the blocks that are
// left, after a shake that grows with haste and with wobble left over from earlier pulls (noise from crypto).
// Whoever makes it fall loses. On your own it is a score run: how many blocks can you pull?
'use strict';
const crypto = require('crypto');
const { rand } = require('../lib/util');

const SLOW_MS = 1800;       // a pull this slow (or slower) is fully careful
const GAIN = 0.3;           // shake of the centre of mass (in block widths) per point of stress
const BUSY_MS = 1100;
const gauss = () => { const u = (rand(1e6) + 0.5) / 1e6, v = (rand(1e6) + 0.5) / 1e6; return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? clamp(n, lo, hi) : d; };

// Layer i even: blocks lie along x and sit side by side in z. Odd: along z, side by side in x. Slot 0,1,2 = offset -1,0,+1.
const centre = (i, slot) => (i % 2 === 0 ? [0, slot - 1] : [slot - 1, 0]);
const present = (layer) => [0, 1, 2].filter(s => layer[s]);

// How firmly the tower stands: the smallest distance (in block widths) by which the centre of mass of everything above
// a layer sits inside the footprint of that layer's remaining blocks. Negative = it falls. Top layer carries nothing.
function stability(layers) {
  let min = Infinity, at = -1, dir = [0, 0];
  for (let i = 0; i < layers.length - 1; i++) {
    const have = present(layers[i]);
    let sx = 0, sz = 0, n = 0;
    for (let j = i + 1; j < layers.length; j++) for (const s of present(layers[j])) { const [x, z] = centre(j, s); sx += x; sz += z; n++; }
    if (!n) continue;
    const cx = sx / n, cz = sz / n;
    let m, d;
    if (!have.length) { m = -1; d = [cx, cz]; }
    else {
      const lo = Math.min(...have) - 1 - 0.5, hi = Math.max(...have) - 1 + 0.5; // extent across the layer's width
      let x0 = -1.5, x1 = 1.5, z0 = -1.5, z1 = 1.5;
      if (i % 2 === 0) { z0 = lo; z1 = hi; } else { x0 = lo; x1 = hi; }
      const gaps = [[cx - x0, [-1, 0]], [x1 - cx, [1, 0]], [cz - z0, [0, -1]], [z1 - cz, [0, 1]]];
      gaps.sort((a, b) => a[0] - b[0]);
      m = gaps[0][0]; d = gaps[0][1];
    }
    if (m < min) { min = m; at = i; dir = d; }
  }
  return { margin: min === Infinity ? 9 : Math.round(min * 1000) / 1000, layer: at, dir };
}
const blocksAbove = (layers, i) => { let n = 0; for (let j = i + 1; j < layers.length; j++) n += present(layers[j]).length; return n; };

// Stress of a pull: friction from the load on that layer, plus haste (< SLOW_MS) and jerkiness (0..1).
function pullStress(ms, jitter, above) {
  const haste = clamp((SLOW_MS - ms) / (SLOW_MS - 300), 0, 1);
  return Math.min(0.5, above * 0.01) * 0.5 + haste + clamp(jitter, 0, 1) * 0.6;
}

// Like the real game: the top layer is off limits, and so is the highest complete layer when the top one is still being built.
const lowestLocked = (layers) => layers.length - (present(layers[layers.length - 1]).length >= 3 ? 1 : 2);
const legalPull = (layers, i, s) => i >= 0 && i < lowestLocked(layers) && !!layers[i] && !!layers[i][s] && present(layers[i]).length >= 2;
const anyPull = (layers) => layers.some((l, i) => legalPull(layers, i, 0) || legalPull(layers, i, 1) || legalPull(layers, i, 2));
const freeSlots = (layers) => { const top = layers[layers.length - 1]; return present(top).length >= 3 ? [0, 1, 2] : [0, 1, 2].filter(s => !top[s]); };

function finish(st, loser, note) {
  return { ...st, finished: true, loser, phase: 'over', wakeAt: null, note };
}

module.exports = {
  id: 'stacktower',
  name: 'Tumble Tower',
  category: 'action',
  blurb: 'Pull wooden blocks out of a tall tower, slowly, and stack them on top. Don\'t be the one who makes it fall.',
  help: [
    'On your turn, tap a block end on the tower picture on your phone (the arrows nudge the choice). The top layer, and the top full layer while a new one is being built, are off limits.',
    'Then drag the big handle across slowly and steadily: the block slides out on your phone and on the TV. A fast or jerky push shakes the tower more, and blocks lower down take more care.',
    'Next, tap a free spot on the top layer to place the block you pulled. Wobble you cause lingers for the next player.',
    'The tower stands as long as the weight above each layer rests on the blocks still there. Take too many from one side and it tips. Whoever makes it fall loses.',
    'Playing alone? Pull as many blocks as you can before it falls.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'],
    options: [{ id: 'layers', label: 'Tower height', default: 16, choices: [{ value: 12, label: '12 layers' }, { value: 16, label: '16 layers' }, { value: 20, label: '20 layers' }] }],
    notes: { solo: 'Solo run: see how many blocks you can pull.', multi: 'Take turns. Whoever makes the tower fall loses.' },
  },
  stability, pullStress, centre, legalPull, freeSlots, SLOW_MS,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 8) throw new Error('Tumble Tower is for 1 to 8 players.');
    const n = [12, 16, 20].includes(Number(opts.layers)) ? Number(opts.layers) : 16;
    const now = Date.now();
    return {
      order: seats.slice(), solo: seats.length === 1, layers: Array.from({ length: n }, () => [true, true, true]), turn: 0, phase: 'pick', sel: null, selAt: now, hand: null,
      wobble: 0, pulls: Object.fromEntries(seats.map(id => [id, 0])), total: 0, last: null, busyUntil: now + 1500, finished: false, loser: null, note: null, seq: 0, wakeAt: null,
    };
  },
  tick(st) { return { ...st, wakeAt: null }; },
  action(prev, pid, a, rng) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    const now = Date.now();
    if (a.type === 'select') {
      if (prev.phase !== 'pick') throw new Error('Place your block first.');
      const L = Math.floor(num(a.layer, -1, 99, -1)), s = Math.floor(num(a.slot, -1, 9, -1));
      if (!legalPull(prev.layers, L, s)) throw new Error("You can't take that block.");
      return { ...prev, sel: { layer: L, slot: s }, selAt: now };
    }
    if (a.type === 'pull') {
      if (prev.phase !== 'pick') throw new Error('Place your block first.');
      if (now < prev.busyUntil) throw new Error('Hold on: the tower is settling.');
      const L = Math.floor(num(a.layer, -1, 99, -1)), s = Math.floor(num(a.slot, -1, 9, -1));
      if (!legalPull(prev.layers, L, s)) throw new Error("You can't take that block.");
      // The phone says how long the slide took; it can't claim longer than has really passed since the pick.
      const since = now - (prev.sel && prev.sel.layer === L && prev.sel.slot === s ? prev.selAt : prev.busyUntil - BUSY_MS) + 400;
      const ms = Math.min(num(a.ms, 0, 20000, 0), Math.max(0, since)), jitter = num(a.jitter, 0, 1, 0);
      const layers = prev.layers.map(l => l.slice()); layers[L][s] = false;
      const stress = pullStress(ms, jitter, blocksAbove(prev.layers, L));
      const w = (stress + prev.wobble) * GAIN;
      const unit = rng ? rng() : [gauss(), gauss()];   // standard normal pair (tests inject their own)
      const nz = [unit[0] * w, unit[1] * w];
      const st0 = stability(layers);
      const eff = st0.margin - Math.max(Math.abs(nz[0]), Math.abs(nz[1]));
      const seq = prev.seq + 1;
      const pulls = { ...prev.pulls, [pid]: prev.pulls[pid] + 1 };
      const last = { seq, kind: 'pull', by: pid, layer: L, slot: s, ms: Math.round(ms), stress: Math.round(stress * 100) / 100, margin: st0.margin, fall: eff < 0, at: Date.now() };
      let st = { ...prev, layers, pulls, total: prev.total + 1, seq, last, wobble: Math.round((prev.wobble * 0.55 + stress * 0.45) * 1000) / 1000, sel: null, hand: { layer: L, slot: s } };
      if (eff < 0) {
        last.collapse = { layer: st0.layer, dir: st0.dir, seed: crypto.randomInt(1e9) };
        return finish({ ...st, phase: 'over', hand: null }, pid, 'pull');
      }
      st.phase = 'place';
      return st;
    }
    if (a.type === 'place') {
      if (prev.phase !== 'place') throw new Error('Pull a block first.');
      const s = Math.floor(num(a.slot, -1, 9, -1));
      if (!freeSlots(prev.layers).includes(s)) throw new Error("That spot isn't free.");
      let layers = prev.layers.map(l => l.slice());
      if (present(layers[layers.length - 1]).length >= 3) layers.push([false, false, false]);
      layers[layers.length - 1][s] = true;
      const st0 = stability(layers), w = (prev.wobble * 0.5 + 0.1) * GAIN;
      const unit = rng ? rng() : [gauss(), gauss()];
      const nz = [unit[0] * w, unit[1] * w];
      const eff = st0.margin - Math.max(Math.abs(nz[0]), Math.abs(nz[1]));
      const seq = prev.seq + 1;
      const last = { seq, kind: 'place', by: pid, layer: layers.length - 1, slot: s, margin: st0.margin, fall: eff < 0, at: Date.now() };
      let st = { ...prev, layers, seq, last, hand: null, wobble: Math.round((prev.wobble * 0.8 + 0.05) * 1000) / 1000 };
      if (eff < 0) { last.collapse = { layer: st0.layer, dir: st0.dir, seed: crypto.randomInt(1e9) }; return finish({ ...st, phase: 'over' }, pid, 'place'); }
      st.turn = (prev.turn + 1) % prev.order.length; st.phase = 'pick'; st.selAt = Date.now(); st.busyUntil = Date.now() + BUSY_MS;
      if (!anyPull(layers)) return finish(st, null, 'stuck');
      return st;
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const cur = st.finished ? null : st.order[st.turn];
    const s = stability(st.layers);
    const v = {
      game: 'stacktower', order: st.order, solo: st.solo, layers: st.layers, current: cur, phase: st.phase, sel: st.sel, hand: st.hand, wobble: st.wobble,
      margin: s.margin, pulls: st.pulls, total: st.total, last: st.last, busyUntil: st.busyUntil, free: st.phase === 'place' ? freeSlots(st.layers) : [], finished: st.finished, loser: st.loser, seq: st.seq,
    };
    if (st.finished) {
      v.resultNote = st.loser == null ? 'No safe blocks left: a draw' : st.solo ? `${st.pulls[st.loser]} block${st.pulls[st.loser] === 1 ? '' : 's'} pulled before it fell` : 'The tower came tumbling down';
      if (st.loser != null) v.resultTitle = st.solo ? 'Timber! It fell' : 'Timber!';
      v.results = st.order.map(id => ({ id, win: st.solo || id !== st.loser, score: st.pulls[id], label: `${st.pulls[id]} block${st.pulls[id] === 1 ? "" : "s"}${id === st.loser && !st.solo ? ' · toppled it' : ''}` }))
        .sort((a, b) => (b.win - a.win) || (b.score - a.score));
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
