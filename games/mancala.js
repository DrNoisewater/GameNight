// Mancala (Kalah rules) — sow seeds round the board, capture, take extra turns. 2 players, or 1 vs the computer.
'use strict';
const { rand, makeBots, isBot } = require('../lib/util');

// Board: 0-5 side A pits (left to right as A sees them), 6 A store, 7-12 side B pits, 13 B store.
const STORE = [6, 13];
const SEEDS = 4;
const pitsOf = (side) => Array.from({ length: 6 }, (_, i) => side * 7 + i);

// Pure move: returns { board, path, capture, extra, finished, next, swept }.
function sow(board0, pit, side) {
  const board = board0.slice();
  if (pit < side * 7 || pit > side * 7 + 5) throw new Error('That is not one of your pits.');
  if (!board[pit]) throw new Error('That pit is empty.');
  const before = board.slice();
  let n = board[pit]; board[pit] = 0;
  const skip = STORE[1 - side];
  const path = [];
  let i = pit;
  while (n > 0) { i = (i + 1) % 14; if (i === skip) continue; board[i]++; path.push(i); n--; }
  const last = i;
  let capture = null;
  const extra = last === STORE[side];
  if (!extra && last >= side * 7 && last <= side * 7 + 5 && board[last] === 1 && board[12 - last] > 0) {
    const opp = 12 - last, got = board[opp] + 1;
    capture = { from: opp, pit: last, n: got };
    board[STORE[side]] += got; board[opp] = 0; board[last] = 0;
  }
  let finished = false, swept = null;
  const empty = [0, 1].map(s => pitsOf(s).every(p => board[p] === 0));
  if (empty[0] || empty[1]) {
    finished = true;
    swept = [0, 1].map(s => { const n = pitsOf(s).reduce((a, p) => a + board[p], 0); pitsOf(s).forEach(p => { board[STORE[s]] += board[p]; board[p] = 0; }); return n; });
  }
  return { before, board, path, capture, extra, finished, swept, last, next: extra && !finished ? side : 1 - side };
}
function legal(board, side) { return pitsOf(side).filter(p => board[p] > 0); }

// ---- AI --------------------------------------------------------------------
function search(board, side, depth, alpha, beta, me, ctx) {
  if (Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;
  const moves = legal(board, side);
  if (!moves.length || depth === 0) return board[STORE[me]] - board[STORE[1 - me]];
  const max = side === me;
  let best = max ? -Infinity : Infinity;
  // try moves ending in the store first, then the rest from the store end backwards
  moves.sort((a, b) => (b - side * 7) - (a - side * 7));
  for (const m of moves) {
    const r = sow(board, m, side);
    const sc = r.finished ? r.board[STORE[me]] - r.board[STORE[1 - me]] : search(r.board, r.next, depth - 1, alpha, beta, me, ctx);
    if (max) { if (sc > best) best = sc; if (best > alpha) alpha = best; } else { if (sc < best) best = sc; if (best < beta) beta = best; }
    if (beta <= alpha) break;
  }
  return best;
}
function bestPit(board, side, level) {
  const moves = legal(board, side);
  if (level === 'easy' && rand(100) < 40) return moves[rand(moves.length)];
  const maxDepth = { easy: 2, normal: 6, hard: 12 }[level] || 6;
  const ctx = { deadline: Date.now() + (level === 'hard' ? 1400 : 500), stop: false };
  let best = moves[rand(moves.length)];
  for (let d = 1; d <= maxDepth; d++) {
    let alpha = -Infinity, cand = null;
    for (const m of moves) {
      const r = sow(board, m, side);
      const sc = r.finished ? r.board[STORE[side]] - r.board[STORE[1 - side]] : search(r.board, r.next, d - 1, alpha, Infinity, side, ctx);
      if (ctx.stop) break;
      if (sc > alpha || cand == null) { alpha = sc; cand = m; }
    }
    if (ctx.stop) break;
    if (cand != null) best = cand;
  }
  return best;
}

function wake(st) {
  const cur = st.seats[st.turn];
  st.wakeAt = !st.finished && isBot(cur) ? Date.now() + 900 + (st.last ? st.last.path.length * 330 : 0) : null;
}

module.exports = {
  id: 'mancala',
  name: 'Mancala',
  category: 'board',
  blurb: 'Sow seeds round the wooden board, capture your rival\'s and fill your store.',
  help: [
    'Pick up all the seeds in one of your pits and drop them one by one, going round the board toward your store.',
    'Your store is on your right. You drop a seed in it as you pass, but skip your rival\'s store.',
    'End in your own store and you get another turn.',
    'End in an empty pit of yours and you capture the seeds opposite, plus your last seed.',
    'When one side is empty, the other player keeps their leftover seeds. Most seeds in a store wins.',
  ],
  minPlayers: 1, maxPlayers: 2,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
      { id: 'side', label: 'Who goes first', default: 'random', choices: [{ value: 'random', label: 'Random' }, { value: 'first', label: 'First player' }, { value: 'second', label: 'Second player' }] },
    ],
    notes: { solo: 'One player takes on the computer. Pick two players to play each other.', multi: 'Tap a pit on your phone to see where it lands, then confirm.' },
  },
  sow, legal,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 2) throw new Error('Mancala is for 1 or 2 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    let pair = [...seats, ...bots.map(b => b.id)];
    if (opts.side === 'second' || (opts.side !== 'first' && rand(2))) pair = pair.reverse();
    const board = Array(14).fill(SEEDS); board[6] = 0; board[13] = 0;
    const st = { gid: rand(1e9), board, turn: 0, seats: [pair[0], pair[1]], order: pair, bots, level: opts.cpu || 'normal', seq: 0, last: null, finished: false, winner: null };
    wake(st); if (st.wakeAt) st.wakeAt = Date.now() + 900;
    return st;
  },
  tick(prev) {
    if (prev.finished || !isBot(prev.seats[prev.turn])) return { ...prev, wakeAt: null };
    return module.exports.action(prev, prev.seats[prev.turn], { type: 'sow', pit: bestPit(prev.board, prev.turn, prev.level) });
  },
  action(prev, pid, a) {
    if (!prev.seats.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.seats[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'sow') throw new Error('Unknown action.');
    const pit = Number(a.pit);
    if (!Number.isInteger(pit)) throw new Error('Pick a pit.');
    const r = sow(prev.board, pit, prev.turn);
    const st = { ...prev, board: r.board, seq: prev.seq + 1 };
    st.last = { seq: st.seq, by: pid, side: prev.turn, pit, before: r.before, path: r.path, capture: r.capture, extra: r.extra && !r.finished, swept: r.swept };
    if (r.finished) {
      st.finished = true;
      const [a0, b0] = [r.board[6], r.board[13]];
      st.winner = a0 === b0 ? null : a0 > b0 ? prev.seats[0] : prev.seats[1];
    } else st.turn = r.next;
    wake(st);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'mancala', gid: st.gid, board: st.board, turn: st.turn, seats: st.seats, order: st.order, bots: st.bots,
      current: st.finished ? null : st.seats[st.turn], last: st.last, finished: st.finished, winner: st.winner, seq: st.seq,
      thinking: !st.finished && isBot(st.seats[st.turn]),
    };
    if (st.finished) {
      const sc = [st.board[6], st.board[13]];
      v.resultTitle = st.winner ? null : 'It’s a draw';
      v.resultNote = `${sc[0]} – ${sc[1]} seeds in the stores`;
      v.results = st.seats.map((id, i) => ({ id, win: id === st.winner, score: sc[i], label: `${sc[i]} seeds` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
