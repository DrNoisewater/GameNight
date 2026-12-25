// Sea Battle — hide your fleet, then hunt the other side's. 2 players, or 1 vs the computer.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const N = 10;
const FLEET = [
  { id: 'carrier', name: 'Carrier', len: 5 },
  { id: 'battleship', name: 'Battleship', len: 4 },
  { id: 'cruiser', name: 'Cruiser', len: 3 },
  { id: 'submarine', name: 'Submarine', len: 3 },
  { id: 'destroyer', name: 'Destroyer', len: 2 },
];

function validShip(cells, len) {
  if (!Array.isArray(cells) || cells.length !== len) return false;
  if (!cells.every(i => Number.isInteger(i) && i >= 0 && i < N * N)) return false;
  const s = [...cells].sort((a, b) => a - b);
  const row = s.every(i => Math.floor(i / N) === Math.floor(s[0] / N)) && s.every((i, k) => i === s[0] + k);
  const col = s.every((i, k) => i === s[0] + k * N);
  return row || col;
}
function randomFleet() {
  for (;;) {
    const taken = new Set(), ships = [];
    let ok = true;
    for (const f of FLEET) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const horiz = rand(2) === 0;
        const r = rand(horiz ? N : N - f.len + 1), c = rand(horiz ? N - f.len + 1 : N);
        const cells = Array.from({ length: f.len }, (_, k) => horiz ? r * N + c + k : (r + k) * N + c);
        if (cells.some(i => taken.has(i))) continue;
        cells.forEach(i => taken.add(i)); ships.push({ ...f, cells, hits: [] }); placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
}
const opponent = (st, pid) => st.order.find(id => id !== pid);
const allSunk = (fleet) => fleet.every(s => s.hits.length === s.len);

// ---- Computer targeting ----------------------------------------------------------
function cpuPick(st, pid) {
  const shots = st.shots[pid];
  const enemy = st.fleets[opponent(st, pid)];
  const sunkCells = new Set(enemy.filter(s => s.hits.length === s.len).flatMap(s => s.cells));
  const open = []; for (let i = 0; i < N * N; i++) if (!shots[i]) open.push(i);
  const level = st.cpuLevel;
  const liveHits = []; for (let i = 0; i < N * N; i++) if (shots[i] === 'h' && !sunkCells.has(i)) liveHits.push(i);
  const remaining = enemy.filter(s => s.hits.length < s.len).map(s => s.len);

  if (level === 'normal' || level === 'easy') {
    if (liveHits.length && (level === 'normal' || rand(2) === 0)) {
      // Target mode: extend lines of hits first, else any neighbour of a hit.
      const cand = [];
      for (const h of liveHits) for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const r = Math.floor(h / N) + dr, c = (h % N) + dc;
        if (r < 0 || r >= N || c < 0 || c >= N) continue;
        const j = r * N + c; if (shots[j]) continue;
        const back = (Math.floor(h / N) - dr) * N + (h % N) - dc;
        cand.push({ j, w: liveHits.includes(back) ? 3 : 1 });
      }
      if (cand.length) { const best = Math.max(...cand.map(x => x.w)); const top = cand.filter(x => x.w === best); return top[rand(top.length)].j; }
    }
    if (level === 'easy') return open[rand(open.length)];
    const parity = open.filter(i => (Math.floor(i / N) + i) % 2 === 0);
    const pool = parity.length ? parity : open;
    return pool[rand(pool.length)];
  }

  // Hard: probability density of every possible placement of the remaining ships.
  const score = new Array(N * N).fill(0);
  for (const len of remaining) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const horiz of [true, false]) {
      if (horiz ? c + len > N : r + len > N) continue;
      const cells = Array.from({ length: len }, (_, k) => horiz ? r * N + c + k : (r + k) * N + c);
      if (cells.some(i => shots[i] === 'm' || sunkCells.has(i))) continue;
      const hitsCovered = cells.filter(i => liveHits.includes(i)).length;
      if (liveHits.length && !hitsCovered) { for (const i of cells) if (!shots[i]) score[i] += 1; continue; }
      for (const i of cells) if (!shots[i]) score[i] += 1 + hitsCovered * 30;
    }
  }
  let best = -1, picks = [];
  for (const i of open) { if (score[i] > best) { best = score[i]; picks = [i]; } else if (score[i] === best) picks.push(i); }
  return picks[rand(picks.length)];
}

function fire(st, pid, at) {
  const target = opponent(st, pid);
  if (st.shots[pid][at]) throw new Error('You already fired there.');
  const ship = st.fleets[target].find(s => s.cells.includes(at));
  st.seq += 1;
  if (ship) {
    ship.hits.push(at);
    st.shots[pid][at] = 'h';
    const sunk = ship.hits.length === ship.len;
    st.lastShot = { by: pid, at, result: sunk ? 'sunk' : 'hit', ship: sunk ? ship.name : null, seq: st.seq };
    st.stats[pid].hits += 1; st.stats[pid].shots += 1;
    if (allSunk(st.fleets[target])) { st.finished = true; st.winner = pid; st.wakeAt = null; return; }
    if (!st.bonus) st.turn = 1 - st.turn;
  } else {
    st.shots[pid][at] = 'm';
    st.lastShot = { by: pid, at, result: 'miss', seq: st.seq };
    st.stats[pid].shots += 1;
    st.turn = 1 - st.turn;
  }
  schedule(st);
}
function schedule(st) {
  const cur = st.order[st.turn];
  st.wakeAt = (!st.finished && st.phase === 'battle' && isBot(cur)) ? Date.now() + (st.lastShot?.by === cur ? 1300 : 1700) : null;
}

module.exports = {
  id: 'seabattle',
  name: 'Sea Battle',
  blurb: 'Hide your fleet on your phone, then hunt the other side’s.',
  help: ['Place your five ships in straight lines on the grid, then tap Ready.', 'Take turns firing at one square of the other fleet’s grid. (A game option lets you fire again after a hit.)', 'A splash is a miss, a flame is a hit. Hit every square of a ship to sink it.', 'Sink the whole enemy fleet first to win.'],
  minPlayers: 1,
  maxPlayers: 2,
  setup: {
    seatKinds: ['phone'],
    cpu: true,
    options: [
      { id: 'cpu', label: 'Computer admiral', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
      { id: 'bonus', label: 'After a hit', default: 'switch', choices: [{ value: 'switch', label: 'Next player fires' }, { value: 'again', label: 'Fire again' }] },
    ],
    notes: { solo: 'One player battles the computer. Pick two players for a head-to-head.', multi: 'Fleets stay hidden on each player’s phone.' },
  },
  FLEET, N,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 2) throw new Error('Sea Battle is for 1 or 2 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    const order = [...seats, ...bots.map(b => b.id)];
    const st = {
      order, bots, phase: 'place', turn: rand(2), seq: 0,
      fleets: {}, ready: {}, shots: {}, stats: {}, lastShot: null,
      bonus: opts.bonus === 'again', cpuLevel: opts.cpu || 'normal', finished: false, winner: null, wakeAt: null,
    };
    for (const id of order) {
      st.fleets[id] = isBot(id) ? randomFleet() : null; st.ready[id] = isBot(id);
      st.shots[id] = new Array(N * N).fill(null); st.stats[id] = { shots: 0, hits: 0 };
    }
    return st;
  },

  tick(prev) {
    if (prev.finished || prev.phase !== 'battle') return { ...prev, wakeAt: null };
    const cur = prev.order[prev.turn];
    if (!isBot(cur)) return { ...prev, wakeAt: null };
    const st = clone(prev);
    fire(st, cur, cpuPick(st, cur));
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this battle.");
    if (prev.finished) throw new Error('The battle is over.');
    const st = clone(prev);

    if (a.type === 'place') {
      if (st.phase !== 'place') throw new Error('The battle has started.');
      const ships = Array.isArray(a.ships) ? a.ships : [];
      const taken = new Set(); const fleet = [];
      for (const f of FLEET) {
        const s = ships.find(x => x.id === f.id);
        if (!s || !validShip(s.cells, f.len)) throw new Error(`Place your ${f.name} in a straight line.`);
        if (s.cells.some(i => taken.has(i))) throw new Error('Ships cannot overlap.');
        s.cells.forEach(i => taken.add(i));
        fleet.push({ ...f, cells: [...s.cells].sort((x, y) => x - y), hits: [] });
      }
      st.fleets[pid] = fleet; st.ready[pid] = a.ready !== false;
      if (st.order.every(id => st.ready[id])) { st.phase = 'battle'; st.seq += 1; schedule(st); }
      return st;
    }
    if (a.type === 'unready') {
      if (st.phase !== 'place') throw new Error('The battle has started.');
      st.ready[pid] = false; return st;
    }
    if (a.type === 'fire') {
      if (st.phase !== 'battle') throw new Error('Wait for everyone to place their fleet.');
      if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
      const at = typeof a.at === 'number' ? a.at : NaN;
      if (!(Number.isInteger(at) && at >= 0 && at < N * N)) throw new Error('Pick a square.');
      fire(st, pid, at);
      return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const sunk = {}, status = {};
    for (const id of st.order) {
      const fleet = st.fleets[id] || [];
      sunk[id] = fleet.filter(s => s.hits.length === s.len).map(s => ({ id: s.id, cells: s.cells }));
      status[id] = FLEET.map(f => { const s = fleet.find(x => x.id === f.id); return { id: f.id, name: f.name, len: f.len, sunk: !!s && s.hits.length === s.len, hits: s ? s.hits.length : 0 }; });
    }
    const v = {
      game: 'seabattle', n: N, order: st.order, bots: st.bots, phase: st.phase,
      current: st.finished || st.phase !== 'battle' ? null : st.order[st.turn],
      ready: st.ready, shots: st.shots, sunk, status, lastShot: st.lastShot, stats: st.stats,
      finished: st.finished, winner: st.winner, seq: st.seq,
    };
    if (st.finished) {
      v.fleets = Object.fromEntries(st.order.map(id => [id, st.fleets[id].map(s => ({ id: s.id, cells: s.cells }))]));
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: st.stats[id].hits, label: `${st.stats[id].hits} hits · ${st.stats[id].shots ? Math.round(st.stats[id].hits / st.stats[id].shots * 100) : 0}%` }))
        .sort((a, b) => (b.win - a.win));
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.order.includes(pid)) {
      v.you = pid;
      v.myFleet = (st.fleets[pid] || []).map(s => ({ id: s.id, cells: s.cells, hits: s.hits }));
    }
    return v;
  },
};
