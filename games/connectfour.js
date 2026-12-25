// Connect Four — drop discs, line up four. 2 players, or 1 vs the computer.
'use strict';
const { rand, makeBots, isBot } = require('../lib/util');

const R = 6, C = 7;
const ORDER = [3, 2, 4, 1, 5, 0, 6];

function dropRow(b, c) { for (let r = R - 1; r >= 0; r--) if (!b[r * C + c]) return r; return -1; }
function winLine(b, i) {
  const p = b[i]; if (!p) return null;
  const r0 = Math.floor(i / C), c0 = i % C;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [i];
    for (const s of [1, -1]) {
      let r = r0 + dr * s, c = c0 + dc * s;
      while (r >= 0 && r < R && c >= 0 && c < C && b[r * C + c] === p) { line.push(r * C + c); r += dr * s; c += dc * s; }
    }
    if (line.length >= 4) return line;
  }
  return null;
}

// ---- AI --------------------------------------------------------------------
function scoreWindow(w, me) {
  const opp = me === 'r' ? 'y' : 'r';
  const m = w.filter(x => x === me).length, o = w.filter(x => x === opp).length, e = w.filter(x => !x).length;
  if (m === 4) return 1000;
  if (m === 3 && e === 1) return 6;
  if (m === 2 && e === 2) return 2;
  if (o === 3 && e === 1) return -5;
  return 0;
}
function heuristic(b, me) {
  let s = 0;
  for (let r = 0; r < R; r++) if (b[r * C + 3] === me) s += 3;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [-1, 1]]) {
    const er = r + 3 * dr, ec = c + 3 * dc;
    if (er < 0 || er >= R || ec >= C) continue;
    s += scoreWindow([0, 1, 2, 3].map(k => b[(r + k * dr) * C + c + k * dc]), me);
  }
  return s;
}
function negamax(b, me, depth, alpha, beta, ctx, moves) {
  if (Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;
  const opp = me === 'r' ? 'y' : 'r';
  if (moves === R * C) return 0;
  if (depth === 0) return heuristic(b, me) - heuristic(b, opp);
  for (const c of ORDER) {
    const r = dropRow(b, c); if (r < 0) continue;
    const i = r * C + c; b[i] = me;
    let sc;
    if (winLine(b, i)) sc = 100000 + depth;
    else sc = -negamax(b, opp, depth - 1, -beta, -alpha, ctx, moves + 1);
    b[i] = null;
    if (sc > alpha) alpha = sc;
    if (alpha >= beta) break;
  }
  return alpha;
}
function bestCol(board, me, level, moves) {
  const legal = ORDER.filter(c => dropRow(board, c) >= 0);
  if (level === 'easy' && rand(100) < 35) return legal[rand(legal.length)];
  const maxDepth = { easy: 2, normal: 5, hard: 10 }[level] || 5;
  const ctx = { deadline: Date.now() + (level === 'hard' ? 1500 : 600), stop: false };
  let best = legal[0];
  for (let d = 1; d <= maxDepth; d++) {
    let alpha = -Infinity, cand = null;
    for (const c of legal) {
      const b = board.slice(), r = dropRow(b, c), i = r * C + c; b[i] = me;
      const sc = winLine(b, i) ? 100000 + d : -negamax(b, me === 'r' ? 'y' : 'r', d - 1, -Infinity, -alpha, ctx, moves + 1);
      if (ctx.stop) break;
      if (sc > alpha) { alpha = sc; cand = c; }
    }
    if (ctx.stop) break;
    if (cand != null) best = cand;
    if (alpha > 50000) break;
  }
  return best;
}

module.exports = {
  id: 'connectfour',
  name: 'Connect Four',
  blurb: 'Drop discs and line up four in a row before your rival does.',
  help: ['Take turns dropping a disc into a column. It falls to the lowest empty spot.', 'Get four in a row to win: across, up and down, or diagonal.', 'If the board fills up first, it is a draw.'],
  minPlayers: 1, maxPlayers: 2,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
      { id: 'side', label: 'Who goes first', default: 'random', choices: [{ value: 'random', label: 'Random' }, { value: 'first', label: 'First player' }, { value: 'second', label: 'Second player' }] },
    ],
    notes: { solo: 'One player takes on the computer. Pick two players to play each other.', multi: 'Red drops first.' },
  },
  dropRow, winLine,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 2) throw new Error('Connect Four is for 1 or 2 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    let pair = [...seats, ...bots.map(b => b.id)];
    if (opts.side === 'second' || (opts.side !== 'first' && rand(2))) pair = pair.reverse();
    const st = { board: Array(R * C).fill(null), turn: 'r', seats: { r: pair[0], y: pair[1] }, order: pair, bots, level: opts.cpu || 'normal', moves: 0, last: null, line: null, finished: false, winner: null, seq: 0 };
    st.wakeAt = isBot(st.seats.r) ? Date.now() + 900 : null;
    return st;
  },
  slowTick: true, // the computer's search runs on a worker thread (see server.js)
  tick(prev) {
    if (prev.finished || !isBot(prev.seats[prev.turn])) return { ...prev, wakeAt: null };
    return module.exports.action(prev, prev.seats[prev.turn], { type: 'drop', col: bestCol(prev.board.slice(), prev.turn, prev.level, prev.moves) });
  },
  action(prev, pid, a) {
    if (!Object.values(prev.seats).includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.seats[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'drop') throw new Error('Unknown action.');
    const col = Number(a.col);
    if (!(col >= 0 && col < C)) throw new Error('Pick a column.');
    const r = dropRow(prev.board, col);
    if (r < 0) throw new Error('That column is full.');
    const st = { ...prev, board: prev.board.slice(), seq: prev.seq + 1, moves: prev.moves + 1 };
    const i = r * C + col;
    st.board[i] = prev.turn;
    st.last = { i, col, row: r, color: prev.turn, by: pid, seq: st.seq };
    const line = winLine(st.board, i);
    if (line) { st.finished = true; st.winner = pid; st.line = line; }
    else if (st.moves === R * C) { st.finished = true; st.winner = null; }
    else st.turn = prev.turn === 'r' ? 'y' : 'r';
    st.wakeAt = !st.finished && isBot(st.seats[st.turn]) ? Date.now() + 750 : null;
    return st;
  },
  publicView(st) {
    const v = {
      game: 'connectfour', board: st.board, rows: R, cols: C, turn: st.turn, seats: st.seats, order: st.order, bots: st.bots,
      current: st.finished ? null : st.seats[st.turn], last: st.last, line: st.line, finished: st.finished, winner: st.winner, seq: st.seq,
      full: Array.from({ length: C }, (_, c) => dropRow(st.board, c) < 0),
      thinking: !st.finished && isBot(st.seats[st.turn]),
    };
    if (st.finished) {
      v.resultTitle = st.winner ? null : 'It’s a draw';
      v.resultNote = st.winner ? 'Four in a row!' : 'The board filled up';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: id === st.winner ? 1 : 0, label: id === st.winner ? 'Winner' : st.winner ? '—' : 'Draw' })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
