// Memory Match — a shared grid of face-down cards. Flip two; a match is yours and you go again.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const SIZES = { '4x4': [4, 4], '6x4': [6, 4], '6x5': [6, 5], '6x6': [6, 6] };
const THEMES = ['critters', 'treats', 'shapes'];
const LEVEL = { easy: 0.35, normal: 0.7, hard: 0.97 };
const SHOW_MISS = 1600, SHOW_HIT = 1100, TURN_MS = 45000;

function ev(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; }
function hiddenCells(st) { const o = []; st.matched.forEach((m, i) => { if (m == null) o.push(i); }); return o; }

function beginTurn(st, idx) {
  st.turn = idx; st.phase = 'pick'; st.flipped = [];
  const cur = st.order[idx];
  st.ends = Date.now() + TURN_MS;
  st.wakeAt = isBot(cur) ? Date.now() + 900 + rand(500) : st.ends;
}

// A computer player "remembers" each card it has seen with probability `mem`.
function recalled(st) {
  const out = {};
  for (const [cell, val] of Object.entries(st.seen)) if (st.matched[cell] == null && rand(1000) / 1000 < st.mem) out[cell] = val;
  return out;
}
function botFlip(st) {
  const mem = recalled(st), first = st.flipped[0];
  const hidden = hiddenCells(st);
  if (first == null) {
    const byVal = {};
    for (const [c, v] of Object.entries(mem)) (byVal[v] = byVal[v] || []).push(Number(c));
    const pair = Object.values(byVal).find(a => a.length >= 2);
    if (pair) return pair[0];
    const fresh = hidden.filter(c => st.seen[c] == null);
    const pool = fresh.length ? fresh : hidden;
    return pool[rand(pool.length)];
  }
  const v = st.layout[first];
  const known = Object.entries(mem).find(([c, val]) => Number(c) !== first && val === v);
  if (known) return Number(known[0]);
  const rest = hidden.filter(c => c !== first);
  const fresh = rest.filter(c => st.seen[c] == null);
  const pool = fresh.length ? fresh : rest;
  return pool[rand(pool.length)];
}

function flip(st, pid, cell) {
  st.flipped.push(cell);
  st.seen[cell] = st.layout[cell];
  ev(st, { kind: 'flip', pid, cell });
  if (st.flipped.length === 2) {
    st.tries[pid] += 1;
    const [a, b] = st.flipped, hit = st.layout[a] === st.layout[b];
    st.phase = 'show'; st.ends = null; st.wakeAt = Date.now() + (hit ? SHOW_HIT : SHOW_MISS);
  } else {
    st.ends = Date.now() + TURN_MS;
    st.wakeAt = isBot(pid) ? Date.now() + 800 + rand(500) : st.ends;
  }
}
function resolve(st) {
  const pid = st.order[st.turn], [a, b] = st.flipped;
  if (st.layout[a] === st.layout[b]) {
    st.matched[a] = pid; st.matched[b] = pid; st.scores[pid] += 1;
    ev(st, { kind: 'match', pid, cells: [a, b] });
    if (!hiddenCells(st).length) { st.finished = true; st.phase = 'over'; st.flipped = []; st.wakeAt = null; st.ends = null; return; }
    beginTurn(st, st.turn);
  } else {
    ev(st, { kind: 'miss', pid, cells: [a, b] });
    beginTurn(st, (st.turn + 1) % st.order.length);
  }
}

module.exports = {
  id: 'memory',
  name: 'Memory Match',
  category: 'cards',
  blurb: 'Flip two cards at a time and find the matching pairs.',
  help: [
    'All the cards start face down. On your turn, tap a card on your phone to flip it, then tap a second one.',
    'If the two pictures match, you keep the pair and go again.',
    'If not, they flip back and the next player goes. Remember where things are!',
    'When every pair is found, the player with the most pairs wins.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'size', label: 'Grid size', default: '4x4', choices: [{ value: '4x4', label: '4 × 4' }, { value: '6x4', label: '6 × 4' }, { value: '6x5', label: '6 × 5' }, { value: '6x6', label: '6 × 6' }] },
      { id: 'theme', label: 'Pictures', default: 'critters', choices: [{ value: 'critters', label: 'Critters' }, { value: 'treats', label: 'Treats' }, { value: 'shapes', label: 'Shapes' }] },
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 2' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'cpu', label: 'Computer memory', default: 'normal', choices: [{ value: 'easy', label: 'Forgetful' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Sharp' }] },
    ],
    note: 'Everyone flips from their own phone; the grid is mirrored there.',
  },

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Memory Match needs at least one player.');
    const nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 2 - seats.length) : Number(opts.bots);
    const bots = makeBots(Math.min(nb, 6 - seats.length), null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const [cols, rows] = SIZES[opts.size] || SIZES['4x4'];
    const theme = THEMES.includes(opts.theme) ? opts.theme : 'critters';
    const pairs = cols * rows / 2;
    const pool = shuffle(Array.from({ length: 18 }, (_, i) => i)).slice(0, pairs);
    const layout = shuffle([...pool, ...pool]);
    const st = {
      order, bots, cols, rows, theme, layout, matched: layout.map(() => null), flipped: [], seen: {}, phase: 'pick', turn: 0,
      scores: {}, tries: {}, mem: LEVEL[opts.cpu] ?? LEVEL.normal, seq: 0, lastEvent: null, ends: null, finished: false, wakeAt: null,
    };
    for (const id of order) { st.scores[id] = 0; st.tries[id] = 0; }
    beginTurn(st, 0);
    return st;
  },

  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    st.wakeAt = null;
    const cur = st.order[st.turn];
    if (st.phase === 'show') resolve(st);
    else if (st.phase === 'pick') {
      if (isBot(cur)) flip(st, cur, botFlip(st));
      else beginTurn(st, (st.turn + 1) % st.order.length); // human ran out of time: pass the turn
    }
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (a.type !== 'flip') throw new Error('Unknown action.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (prev.phase !== 'pick') throw new Error('Wait for the cards to turn back.');
    const cell = Number(a.cell);
    if (!Number.isInteger(cell) || cell < 0 || cell >= prev.layout.length) throw new Error('Pick a card on the grid.');
    if (prev.matched[cell] != null) throw new Error('That pair is already taken.');
    if (prev.flipped.includes(cell)) throw new Error('That card is already face up.');
    const st = clone(prev);
    flip(st, pid, cell);
    return st;
  },

  publicView(st) {
    const up = (i) => st.matched[i] != null || st.flipped.includes(i);
    const v = {
      game: 'memory', order: st.order, bots: st.bots, cols: st.cols, rows: st.rows, theme: st.theme, phase: st.phase,
      current: st.finished ? null : st.order[st.turn], cells: st.layout.map((val, i) => (up(i) ? val : null)), owner: st.matched,
      flipped: st.flipped, scores: st.scores, tries: st.tries, pairsLeft: st.matched.filter(m => m == null).length / 2,
      ends: st.ends, seq: st.seq, lastEvent: st.lastEvent, finished: st.finished,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best, label: `${st.scores[id]} pair${st.scores[id] === 1 ? '' : 's'}${st.order.length === 1 ? ` · ${st.tries[id]} tries` : ''}` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.order.includes(pid)) v.you = pid;
    return v;
  },
};
