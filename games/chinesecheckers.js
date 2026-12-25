// Chinese Checkers — race your ten marbles across the star. 2, 3, 4 or 6 players (computer players fill in).
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

// Holes in cube coordinates (q, r, s = -q - r). The star = union of two big triangles.
const HOLES = [];
for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) {
  const s = -q - r;
  if (Math.abs(s) > 8) continue;
  const a = q >= -4 && r >= -4 && s >= -4, b = q <= 4 && r <= 4 && s <= 4;
  if (a || b) HOLES.push({ q, r, s });
}
const KEY = new Map(HOLES.map((h, i) => [`${h.q},${h.r}`, i]));
const at = (q, r) => KEY.get(`${q},${r}`);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
const NEIGH = HOLES.map(h => DIRS.map(([dq, dr]) => at(h.q + dq, h.r + dr)));
const JUMP = HOLES.map(h => DIRS.map(([dq, dr]) => at(h.q + 2 * dq, h.r + 2 * dr)));

// Six corners, clockwise from the top. Opposite corner = (i + 3) % 6.
const CORNERS = [
  { name: 'top', test: h => h.r < -4, apex: { q: 4, r: -8, s: 4 } },
  { name: 'upper-right', test: h => h.q > 4, apex: { q: 8, r: -4, s: -4 } },
  { name: 'lower-right', test: h => h.s < -4, apex: { q: 4, r: 4, s: -8 } },
  { name: 'bottom', test: h => h.r > 4, apex: { q: -4, r: 8, s: -4 } },
  { name: 'lower-left', test: h => h.q < -4, apex: { q: -8, r: 4, s: 4 } },
  { name: 'upper-left', test: h => h.s > 4, apex: { q: -4, r: -4, s: 8 } },
];
const CORNER_HOLES = CORNERS.map(c => HOLES.map((h, i) => c.test(h) ? i : -1).filter(i => i >= 0));
const SETS = { 2: [3, 0], 3: [3, 1, 5], 4: [3, 2, 0, 5], 6: [3, 4, 5, 0, 1, 2] };
const PALETTE = ['#4f9a6a', '#e6b85c', '#47b5c4', '#3b7dd9', '#9b6bd1', '#d9573b'];
const hexDist = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.s - b.s));

function movesFrom(board, from) {
  const out = new Map();
  for (const n of NEIGH[from]) if (n !== undefined && !board[n]) out.set(n, [from, n]);
  // chained jumps (BFS)
  const seen = new Set([from]); const queue = [[from]];
  while (queue.length) {
    const path = queue.shift(), cur = path[path.length - 1];
    for (let d = 0; d < 6; d++) {
      const mid = NEIGH[cur][d], land = JUMP[cur][d];
      if (mid === undefined || land === undefined || !board[mid] || board[land] || seen.has(land)) continue;
      seen.add(land);
      const np = [...path, land];
      if (!out.has(land) || out.get(land).length > np.length) out.set(land, np);
      queue.push(np);
    }
  }
  return out; // dest -> path
}

function allMoves(board, color) {
  const list = [];
  for (let i = 0; i < HOLES.length; i++) if (board[i] === color) for (const [to, path] of movesFrom(board, i)) list.push({ from: i, to, path });
  return list;
}
function isWin(st, pid) {
  const tgt = CORNER_HOLES[st.target[pid]];
  return tgt.every(i => st.board[i]) && tgt.some(i => st.board[i] === pid);
}
function evalFor(board, pid, target) {
  const apex = CORNERS[target].apex, tset = new Set(CORNER_HOLES[target]);
  let s = 0, worst = 0;
  for (let i = 0; i < HOLES.length; i++) if (board[i] === pid) {
    const d = hexDist(HOLES[i], apex);
    s += d; worst = Math.max(worst, d);
    if (tset.has(i)) s -= 2;
  }
  return -(s + worst * 1.5);
}
function botMove(st, pid) {
  const level = st.level;
  const moves = allMoves(st.board, pid);
  if (!moves.length) return null;
  const tgt = st.target[pid];
  const tset = new Set(CORNER_HOLES[tgt]);
  const score = (board) => evalFor(board, pid, tgt);
  const apply = (board, m) => { const b = board.slice(); b[m.to] = b[m.from]; b[m.from] = null; return b; };
  let best = null, bestScore = -Infinity;
  for (const m of shuffle(moves)) {
    if (tset.has(m.from) && !tset.has(m.to)) continue; // never leave the goal
    const b1 = apply(st.board, m);
    let sc = score(b1);
    if (level === 'hard') {
      let follow = -Infinity;
      for (const m2 of allMoves(b1, pid)) { const v2 = score(apply(b1, m2)); if (v2 > follow) follow = v2; }
      sc = sc + (follow - sc) * 0.25; // small bonus for moves that set up a good next move
    }
    if (level === 'easy') sc += Math.random() * 6;
    if (sc > bestScore) { bestScore = sc; best = m; }
  }
  return best || moves[0];
}

function schedule(st) {
  const cur = st.order[st.turn];
  st.wakeAt = !st.finished && isBot(cur) ? Date.now() + 900 + rand(400) : null;
}

module.exports = {
  id: 'chinesecheckers',
  name: 'Chinese Checkers',
  blurb: 'Race all ten marbles across the star, hopping over everyone in your way.',
  help: ['Move one marble a turn: step to a hole next to it, or jump over any marble into the empty hole beyond.', 'Jumps can chain: hop again and again in one turn. Nothing is captured.', 'Win by filling the opposite point of the star. It counts if at least one marble there is yours.'],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'size', label: 'Players around the star', default: 'auto', choices: [{ value: 'auto', label: 'Just us' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }, { value: 6, label: '6' }] },
      { id: 'cpu', label: 'Computer strength', default: 'normal', choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
    ],
    note: 'Computer players fill any empty points of the star. One player alone plays against the computer.',
  },
  HOLES, CORNERS, CORNER_HOLES, movesFrom,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Chinese Checkers needs at least one player.');
    let size = opts.size === 'auto' || !opts.size ? Math.max(2, seats.length) : Number(opts.size);
    if (size === 5) size = 6;
    if (size < seats.length) throw new Error(`Pick a star size of at least ${seats.length}.`);
    const bots = makeBots(size - seats.length, size - seats.length === 1 ? 'Computer' : null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const corners = SETS[size];
    const st = { order, bots, board: Array(HOLES.length).fill(null), home: {}, target: {}, colors: {}, turn: 0, moves: 0, last: null, finished: false, winner: null, seq: 0, level: opts.cpu || 'normal' };
    order.forEach((id, k) => {
      st.home[id] = corners[k]; st.target[id] = (corners[k] + 3) % 6; st.colors[id] = PALETTE[corners[k]];
      for (const i of CORNER_HOLES[corners[k]]) st.board[i] = id;
    });
    schedule(st);
    return st;
  },
  tick(prev) {
    const cur = prev.order[prev.turn];
    if (prev.finished || !isBot(cur)) return { ...prev, wakeAt: null };
    const m = botMove(prev, cur);
    if (!m) { const st = clone(prev); st.turn = (st.turn + 1) % st.order.length; schedule(st); return st; }
    return module.exports.action(prev, cur, { type: 'move', from: m.from, to: m.to });
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'move') throw new Error('Unknown action.');
    const from = Number(a.from), to = Number(a.to);
    if (prev.board[from] !== pid) throw new Error('Pick one of your marbles.');
    const path = movesFrom(prev.board, from).get(to);
    if (!path) throw new Error('That marble can’t reach there.');
    const st = { ...prev, board: prev.board.slice(), seq: prev.seq + 1, moves: prev.moves + 1 };
    st.board[to] = pid; st.board[from] = null;
    st.last = { from, to, path, by: pid, seq: st.seq, jumps: path.length > 2 || (path.length === 2 && !NEIGH[from].includes(to)) ? path.length - 1 : 0 };
    if (isWin(st, pid)) { st.finished = true; st.winner = pid; }
    else if (st.moves >= 600) { st.finished = true; st.winner = null; }
    else st.turn = (st.turn + 1) % st.order.length;
    schedule(st);
    return st;
  },
  publicView(st) {
    const inGoal = Object.fromEntries(st.order.map(id => [id, CORNER_HOLES[st.target[id]].filter(i => st.board[i] === id).length]));
    const v = {
      game: 'chinesecheckers', order: st.order, bots: st.bots, board: st.board, holes: HOLES, colors: st.colors, home: st.home, target: st.target,
      current: st.finished ? null : st.order[st.turn], last: st.last, inGoal, finished: st.finished, winner: st.winner, seq: st.seq,
      thinking: !st.finished && isBot(st.order[st.turn]),
    };
    if (st.finished) {
      v.results = st.order.map(id => ({ id, score: inGoal[id] + (id === st.winner ? 100 : 0), win: id === st.winner, label: id === st.winner ? 'Winner' : `${inGoal[id]} / 10 home` })).sort((a, b) => b.score - a.score);
      v.resultNote = st.winner ? 'All the way across the star' : 'Move limit reached';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    if (v.current === pid) v.moves = Object.fromEntries(st.board.map((p, i) => p === pid ? [i, [...movesFrom(st.board, i).keys()]] : null).filter(Boolean));
    return v;
  },
};
