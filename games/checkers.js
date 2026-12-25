// Checkers (American / English draughts). Captures are compulsory, multi-jumps must be finished.
'use strict';
const { rand, clone, makeBots, isBot, shuffle } = require('../lib/util');

// board: 64 cells, index = row*8+col, row 0 at the top. 'r'/'b' men, 'R'/'B' kings, null empty.
// Red starts at the bottom and moves up (towards row 0). Red moves first.
function initial() {
  const b = Array(64).fill(null);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    if ((r + c) % 2 === 1) { if (r < 3) b[r * 8 + c] = 'b'; else if (r > 4) b[r * 8 + c] = 'r'; }
  }
  return b;
}
const colorOf = (p) => p && p.toLowerCase();
const isKing = (p) => p && p === p.toUpperCase();
const dirsFor = (p) => isKing(p) ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : colorOf(p) === 'r' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
const crownRow = (color) => color === 'r' ? 0 : 7;

// All legal moves for `color` as full sequences {path:[...], caps:[...]}.
function legalMoves(board, color) {
  const jumps = [], steps = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (colorOf(p) !== color) continue;
    const r = Math.floor(i / 8), c = i % 8;
    // jumps (DFS for multi-jumps)
    const walk = (b, at, piece, path, caps) => {
      const ar = Math.floor(at / 8), acx = at % 8;
      let extended = false;
      for (const [dr, dc] of dirsFor(piece)) {
        const mr = ar + dr, mc = acx + dc, tr = ar + 2 * dr, tc = acx + 2 * dc;
        if (tr < 0 || tr > 7 || tc < 0 || tc > 7) continue;
        const mid = mr * 8 + mc, to = tr * 8 + tc;
        if (!b[mid] || colorOf(b[mid]) === color || b[to] || caps.includes(mid)) continue;
        extended = true;
        const nb = b.slice(); nb[to] = piece; nb[at] = null; nb[mid] = null;
        const crowned = !isKing(piece) && tr === crownRow(color);
        if (crowned) jumps.push({ path: [...path, to], caps: [...caps, mid], crown: true });
        else walk(nb, to, piece, [...path, to], [...caps, mid]);
      }
      if (!extended && caps.length) jumps.push({ path, caps });
    };
    walk(board, i, p, [i], []);
    for (const [dr, dc] of dirsFor(p)) {
      const tr = r + dr, tc = c + dc;
      if (tr < 0 || tr > 7 || tc < 0 || tc > 7 || board[tr * 8 + tc]) continue;
      steps.push({ path: [i, tr * 8 + tc], caps: [] });
    }
  }
  return jumps.length ? jumps : steps;
}
function apply(board, m) {
  const b = board.slice();
  const from = m.path[0], to = m.path[m.path.length - 1];
  let p = b[from];
  b[from] = null;
  for (const c of m.caps) b[c] = null;
  if (!isKing(p) && Math.floor(to / 8) === crownRow(colorOf(p))) p = p.toUpperCase();
  b[to] = p;
  return b;
}

// ---- AI -----------------------------------------------------------------------
function evaluate(b, color) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p) continue;
    const r = Math.floor(i / 8), c = i % 8;
    let v = isKing(p) ? 175 : 100;
    if (!isKing(p)) v += (colorOf(p) === 'r' ? 7 - r : r) * 4;           // advance
    if (c >= 2 && c <= 5 && r >= 2 && r <= 5) v += 6;                    // centre
    if (!isKing(p) && r === (colorOf(p) === 'r' ? 7 : 0)) v += 8;         // back-row guard
    s += colorOf(p) === color ? v : -v;
  }
  return s;
}
function search(b, color, depth, alpha, beta, deadline) {
  const moves = legalMoves(b, color);
  if (!moves.length) return -100000 - depth;
  if (depth <= 0 && !moves[0].caps.length) return evaluate(b, color);
  if (Date.now() > deadline) return evaluate(b, color);
  const opp = color === 'r' ? 'b' : 'r';
  moves.sort((x, y) => y.caps.length - x.caps.length);
  for (const m of moves) {
    const sc = -search(apply(b, m), opp, depth - 1, -beta, -alpha, deadline);
    if (sc > alpha) alpha = sc;
    if (alpha >= beta) break;
  }
  return alpha;
}
function bestMove(b, color, level) {
  const moves = shuffle(legalMoves(b, color));
  if (moves.length === 1) return moves[0];
  if (level === 'easy' && rand(3) === 0) return moves[0];
  const maxDepth = level === 'easy' ? 2 : level === 'normal' ? 5 : 10;
  const deadline = Date.now() + (level === 'hard' ? 1500 : 600);
  const opp = color === 'r' ? 'b' : 'r';
  let best = moves[0];
  for (let d = 1; d <= maxDepth; d++) {
    let alpha = -Infinity, cand = null;
    for (const m of moves) {
      const sc = -search(apply(b, m), opp, d - 1, -Infinity, -alpha, deadline);
      if (sc > alpha) { alpha = sc; cand = m; }
    }
    if (Date.now() > deadline && d > 1) break;
    if (cand) best = cand;
  }
  return best;
}

function afterMove(st) {
  const moves = legalMoves(st.board, st.turn);
  if (!moves.length) {
    st.finished = true;
    st.winner = st.seats[st.turn === 'r' ? 'b' : 'r'];
    st.endReason = st.board.some(p => colorOf(p) === st.turn) ? 'has no moves left' : 'lost every piece';
    st.loser = st.seats[st.turn];
  } else if (st.quiet >= 80) {
    st.finished = true; st.winner = null; st.endReason = 'draw — 40 moves each without a capture';
  }
  st.wakeAt = !st.finished && isBot(st.seats[st.turn]) ? Date.now() + 700 : null;
}

module.exports = {
  id: 'checkers',
  name: 'Checkers',
  blurb: 'Jump, crown and clear the board. Play a friend or the computer.',
  help: ['Move a piece one square diagonally forward. The player marked "Moves first" starts.', 'If you can jump an enemy piece you must — and keep jumping if you can.', 'Reach the far row to get a king. That ends your turn. Kings move and jump both ways.', 'Capture every enemy piece, or leave them with no move, to win.', '40 moves each with no capture or new king is a draw.'],
  minPlayers: 1,
  maxPlayers: 2,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'],
    cpu: true,
    options: [
      { id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
      { id: 'side', label: 'Who moves first', default: 'random', choices: [{ value: 'random', label: 'Random' }, { value: 'first', label: 'First player' }, { value: 'second', label: 'Second player' }] },
    ],
    note: 'Pick one player to play the computer, or two to play each other.',
  },
  legalMoves, apply,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 2) throw new Error('Checkers is for 1 or 2 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    let pair = [...seats, ...bots.map(b => b.id)];
    if (opts.side === 'second' || (opts.side !== 'first' && rand(2))) pair = pair.reverse();
    const st = {
      board: initial(), turn: 'r', seats: { r: pair[0], b: pair[1] }, order: pair, bots, level: opts.cpu || 'normal',
      lastMove: null, quiet: 0, finished: false, winner: null, seq: 0, captured: { r: 0, b: 0 },
    };
    st.wakeAt = isBot(st.seats.r) ? Date.now() + 900 : null;
    return st;
  },

  slowTick: true, // the computer's search runs on a worker thread (see server.js)
  tick(prev) {
    if (prev.finished || !isBot(prev.seats[prev.turn])) return { ...prev, wakeAt: null };
    const m = bestMove(prev.board, prev.turn, prev.level);
    return module.exports.action(prev, prev.seats[prev.turn], { type: 'move', path: m.path }, true);
  },

  action(prev, pid, a, fromBot) {
    if (!Object.values(prev.seats).includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (a.type === 'resign') {
      const st = clone(prev);
      const col = st.seats.r === pid ? 'r' : 'b';
      st.finished = true; st.winner = st.seats[col === 'r' ? 'b' : 'r']; st.endReason = 'resigned'; st.loser = pid; st.wakeAt = null;
      return st;
    }
    if (prev.seats[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'move') throw new Error('Unknown action.');
    const path = (a.path || []).map(Number);
    const legal = legalMoves(prev.board, prev.turn);
    const m = legal.find(x => x.path.length === path.length && x.path.every((v, i) => v === path[i]))
      || legal.find(x => x.path[0] === path[0] && x.path[x.path.length - 1] === path[path.length - 1]);
    if (!m) throw new Error(legal.some(x => x.caps.length) ? 'You must take a piece when you can.' : 'That move isn’t allowed.');
    const st = clone(prev);
    const wasKing = isKing(st.board[m.path[0]]);
    st.board = apply(st.board, m);
    const crowned = !wasKing && isKing(st.board[m.path[m.path.length - 1]]);
    st.captured[st.turn] += m.caps.length;
    st.quiet = m.caps.length || crowned ? 0 : st.quiet + 1;
    st.seq += 1;
    st.lastMove = { path: m.path, caps: m.caps, crowned, by: pid, color: st.turn, seq: st.seq };
    st.turn = st.turn === 'r' ? 'b' : 'r';
    afterMove(st);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'checkers', board: st.board, turn: st.turn, seats: st.seats, order: st.order, bots: st.bots,
      current: st.finished ? null : st.seats[st.turn], lastMove: st.lastMove, captured: st.captured, quiet: st.quiet,
      finished: st.finished, winner: st.winner, seq: st.seq,
      moves: st.finished ? [] : legalMoves(st.board, st.turn).map(m => ({ path: m.path, caps: m.caps })),
      counts: { r: st.board.filter(p => colorOf(p) === 'r').length, b: st.board.filter(p => colorOf(p) === 'b').length },
    };
    if (st.finished) {
      v.resultNote = st.winner ? `${st.endReason === 'resigned' ? 'Opponent resigned' : `The other side ${st.endReason}`}` : st.endReason;
      v.resultTitle = st.winner ? null : 'It’s a draw';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: id === st.winner ? 1 : 0, label: id === st.winner ? 'Winner' : st.winner ? '—' : 'Draw' }))
        .sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
