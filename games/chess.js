// Chess — full rules (castling, en passant, promotion, check/mate, draws) and a computer opponent.
'use strict';
const { rand, makeBots, isBot, shuffle } = require('../lib/util');

// Board: 64 squares, index 0 = a8 ... 63 = h1. Uppercase = white, lowercase = black.
const FILES = 'abcdefgh';
const sqName = (i) => FILES[i % 8] + (8 - Math.floor(i / 8));
const isWhite = (p) => p && p === p.toUpperCase();
const colorOf = (p) => p ? (isWhite(p) ? 'w' : 'b') : null;
const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

function fromFEN(fen) {
  const [pos, turn, cast, ep, half, full] = fen.split(' ');
  const board = [];
  for (const ch of pos.replace(/\//g, '')) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) board.push(null); else board.push(ch); }
  return { board, turn, castle: cast === '-' ? '' : cast, ep: ep === '-' ? -1 : FILES.indexOf(ep[0]) + (8 - +ep[1]) * 8, half: +half, full: +full };
}
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function attacked(b, sq, by) {
  // Is square `sq` attacked by side `by`?
  const r = Math.floor(sq / 8), c = sq % 8;
  const at = (rr, cc) => (rr < 0 || rr > 7 || cc < 0 || cc > 7) ? undefined : b[rr * 8 + cc];
  const P = by === 'w' ? 'P' : 'p', N = by === 'w' ? 'N' : 'n', B = by === 'w' ? 'B' : 'b', R = by === 'w' ? 'R' : 'r', Q = by === 'w' ? 'Q' : 'q', K = by === 'w' ? 'K' : 'k';
  const pr = by === 'w' ? r + 1 : r - 1;
  if (at(pr, c - 1) === P || at(pr, c + 1) === P) return true;
  for (const [dr, dc] of KN) if (at(r + dr, c + dc) === N) return true;
  for (const [dr, dc] of KG) if (at(r + dr, c + dc) === K) return true;
  for (const [dirs, A] of [[DIAG, B], [ORTH, R]]) for (const [dr, dc] of dirs) {
    let rr = r + dr, cc = c + dc;
    while (true) { const p = at(rr, cc); if (p === undefined) break; if (p) { if (p === A || p === Q) return true; break; } rr += dr; cc += dc; }
  }
  return false;
}
const kingSq = (b, color) => b.indexOf(color === 'w' ? 'K' : 'k');
const inCheck = (pos, color) => attacked(pos.board, kingSq(pos.board, color), color === 'w' ? 'b' : 'w');

function pseudo(pos) {
  const { board: b, turn } = pos, out = [];
  const opp = turn === 'w' ? 'b' : 'w';
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || colorOf(p) !== turn) continue;
    const r = Math.floor(i / 8), c = i % 8, t = p.toLowerCase();
    const add = (to, extra = {}) => out.push({ from: i, to, piece: p, cap: b[to], ...extra });
    if (t === 'p') {
      const dir = turn === 'w' ? -1 : 1, startRow = turn === 'w' ? 6 : 1, lastRow = turn === 'w' ? 0 : 7;
      const one = i + dir * 8;
      const pushPromo = (to, extra) => { if (Math.floor(to / 8) === lastRow) for (const pr of 'qrbn') add(to, { ...extra, promo: turn === 'w' ? pr.toUpperCase() : pr }); else add(to, extra); };
      if (one >= 0 && one < 64 && !b[one]) {
        pushPromo(one);
        const two = i + dir * 16;
        if (r === startRow && !b[two]) add(two, { double: true });
      }
      for (const dc of [-1, 1]) {
        const cc = c + dc, rr = r + dir; if (cc < 0 || cc > 7 || rr < 0 || rr > 7) continue;
        const to = rr * 8 + cc;
        if (b[to] && colorOf(b[to]) === opp) pushPromo(to);
        else if (to === pos.ep) add(to, { ep: true, cap: turn === 'w' ? 'p' : 'P' });
      }
    } else if (t === 'n' || t === 'k') {
      for (const [dr, dc] of t === 'n' ? KN : KG) {
        const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const to = rr * 8 + cc; if (!b[to] || colorOf(b[to]) === opp) add(to);
      }
      if (t === 'k') {
        const row = turn === 'w' ? 7 : 0, home = row * 8 + 4;
        if (i === home && !attacked(b, home, opp)) {
          const [ks, qs] = turn === 'w' ? ['K', 'Q'] : ['k', 'q'];
          if (pos.castle.includes(ks) && !b[home + 1] && !b[home + 2] && b[home + 3] === (turn === 'w' ? 'R' : 'r') && !attacked(b, home + 1, opp) && !attacked(b, home + 2, opp)) add(home + 2, { castle: 'k' });
          if (pos.castle.includes(qs) && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === (turn === 'w' ? 'R' : 'r') && !attacked(b, home - 1, opp) && !attacked(b, home - 2, opp)) add(home - 2, { castle: 'q' });
        }
      }
    } else {
      const dirs = t === 'b' ? DIAG : t === 'r' ? ORTH : [...DIAG, ...ORTH];
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const to = rr * 8 + cc;
          if (b[to]) { if (colorOf(b[to]) === opp) add(to); break; }
          add(to); rr += dr; cc += dc;
        }
      }
    }
  }
  return out;
}

function make(pos, m) {
  const b = pos.board.slice();
  const turn = pos.turn, opp = turn === 'w' ? 'b' : 'w';
  b[m.to] = m.promo || m.piece; b[m.from] = null;
  if (m.ep) b[m.to + (turn === 'w' ? 8 : -8)] = null;
  if (m.castle === 'k') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
  if (m.castle === 'q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
  let castle = pos.castle;
  const strip = (s) => { castle = castle.replace(s, ''); };
  if (m.piece === 'K') { strip('K'); strip('Q'); } if (m.piece === 'k') { strip('k'); strip('q'); }
  for (const [sq, s] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === sq || m.to === sq) strip(s);
  return {
    board: b, turn: opp, castle, ep: m.double ? (m.from + m.to) / 2 : -1,
    half: m.cap || m.piece.toLowerCase() === 'p' ? 0 : pos.half + 1, full: pos.full + (turn === 'b' ? 1 : 0),
  };
}
function legal(pos) { return pseudo(pos).filter(m => !inCheck(make(pos, m), pos.turn)); }
const posKey = (p) => p.board.map(x => x || '.').join('') + p.turn + p.castle + p.ep;

function san(pos, m, all) {
  const t = m.piece.toLowerCase();
  let s;
  if (m.castle) s = m.castle === 'k' ? 'O-O' : 'O-O-O';
  else {
    s = t === 'p' ? '' : t.toUpperCase();
    if (t !== 'p') {
      const others = all.filter(o => o !== m && o.piece === m.piece && o.to === m.to && o.from !== m.from);
      if (others.length) {
        const sameFile = others.some(o => o.from % 8 === m.from % 8), sameRank = others.some(o => Math.floor(o.from / 8) === Math.floor(m.from / 8));
        s += !sameFile ? FILES[m.from % 8] : !sameRank ? String(8 - Math.floor(m.from / 8)) : sqName(m.from);
      }
    }
    if (m.cap) s += (t === 'p' ? FILES[m.from % 8] : '') + 'x';
    s += sqName(m.to);
    if (m.promo) s += '=' + m.promo.toUpperCase();
  }
  const next = make(pos, m);
  if (inCheck(next, next.turn)) s += legal(next).length ? '+' : '#';
  return s;
}

function insufficient(b) {
  const pcs = b.filter(Boolean).filter(p => p.toLowerCase() !== 'k');
  if (!pcs.length) return true;
  if (pcs.length === 1 && 'nbNB'.includes(pcs[0])) return true;
  if (pcs.every(p => p.toLowerCase() === 'b')) {
    const shades = new Set(b.map((p, i) => p && p.toLowerCase() === 'b' ? (Math.floor(i / 8) + i) % 2 : null).filter(x => x !== null));
    return shades.size === 1;
  }
  return false;
}

// ---- AI: negamax + alpha-beta + quiescence, piece-square tables ----------------------
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PST = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  ke: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
};
function evaluate(pos) {
  const b = pos.board;
  let mat = 0;
  for (const p of b) if (p && 'qQ'.includes(p)) mat += 1;
  const minors = b.filter(p => p && 'nbrNBR'.includes(p)).length;
  const endgame = mat === 0 || (mat <= 2 && minors <= 2);
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p) continue;
    const t = p.toLowerCase(), w = isWhite(p);
    const idx = w ? i : (7 - Math.floor(i / 8)) * 8 + (i % 8);
    const v = VAL[t] + (t === 'k' && endgame ? PST.ke : PST[t])[idx];
    s += w ? v : -v;
  }
  return pos.turn === 'w' ? s : -s;
}
function order(moves) {
  return moves.sort((a, b) => ((b.cap ? 10 * VAL[b.cap.toLowerCase()] - VAL[b.piece.toLowerCase()] : 0) + (b.promo ? 800 : 0))
    - ((a.cap ? 10 * VAL[a.cap.toLowerCase()] - VAL[a.piece.toLowerCase()] : 0) + (a.promo ? 800 : 0)));
}
function quiesce(pos, alpha, beta, ctx, depth = 0) {
  const stand = evaluate(pos);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (depth > 6) return alpha;
  for (const m of order(pseudo(pos).filter(m => m.cap))) {
    const next = make(pos, m);
    if (inCheck(next, pos.turn)) continue;
    const sc = -quiesce(next, -beta, -alpha, ctx, depth + 1);
    if (sc >= beta) return beta;
    if (sc > alpha) alpha = sc;
  }
  return alpha;
}
function negamax(pos, depth, alpha, beta, ctx, ply) {
  if ((++ctx.nodes & 1023) === 0 && Date.now() > ctx.deadline) ctx.stop = true;
  if (ctx.stop) return 0;
  if (depth <= 0) return quiesce(pos, alpha, beta, ctx);
  const moves = order(legal(pos));
  if (!moves.length) return inCheck(pos, pos.turn) ? -100000 + ply : 0;
  for (const m of moves) {
    const sc = -negamax(make(pos, m), depth - 1, -beta, -alpha, ctx, ply + 1);
    if (ctx.stop) return 0;
    if (sc >= beta) return beta;
    if (sc > alpha) alpha = sc;
  }
  return alpha;
}
function think(pos, level, reps = {}) {
  let moves = legal(pos);
  if (moves.length === 1) return moves[0];
  if (level === 'easy' && rand(100) < 30) return moves[rand(moves.length)]; // beginners blunder sometimes
  const cfg = { easy: { depth: 1, ms: 300 }, normal: { depth: 3, ms: 1000 }, hard: { depth: 6, ms: 2200 } }[level] || { depth: 3, ms: 1000 };
  moves = order(shuffle(moves)); // shuffle first so equal moves vary from game to game
  const ctx = { deadline: Date.now() + cfg.ms, nodes: 0, stop: false };
  let best = moves[0], bestOrder = moves;
  for (let d = 1; d <= cfg.depth; d++) {
    let alpha = -Infinity, cand = null;
    for (const m of bestOrder) {
      const next = make(pos, m);
      // Repeating an earlier position counts as a draw, so a winning side won't shuffle back and forth.
      const sc = reps[posKey(next)] ? 0 : -negamax(next, d - 1, -Infinity, -alpha, ctx, 1);
      if (ctx.stop) break;
      if (sc > alpha) { alpha = sc; cand = m; }
    }
    if (ctx.stop && d > 1) break;
    if (cand) { best = cand; bestOrder = [cand, ...bestOrder.filter(x => x !== cand)]; }
    if (alpha > 90000) break; // found a forced mate
  }
  return best;
}

function finishCheck(st) {
  const pos = st.pos;
  const moves = legal(pos);
  const key = posKey(pos);
  st.reps[key] = (st.reps[key] || 0) + 1;
  let end = null;
  if (!moves.length) end = inCheck(pos, pos.turn) ? { winner: pos.turn === 'w' ? 'b' : 'w', reason: 'Checkmate' } : { winner: null, reason: 'Stalemate' };
  else if (pos.half >= 100) end = { winner: null, reason: 'Draw — 50 moves without a capture or pawn move' };
  else if (st.reps[key] >= 3) end = { winner: null, reason: 'Draw by threefold repetition' };
  else if (insufficient(pos.board)) end = { winner: null, reason: 'Draw — not enough pieces to checkmate' };
  if (end) { st.finished = true; st.winner = end.winner ? st.seats[end.winner] : null; st.endReason = end.reason; }
  st.wakeAt = !st.finished && isBot(st.seats[pos.turn]) ? Date.now() + 500 : null;
}

function publicMoves(pos) {
  return legal(pos).map(m => ({ from: m.from, to: m.to, promo: m.promo ? m.promo.toLowerCase() : undefined }));
}

module.exports = {
  id: 'chess',
  name: 'Chess',
  blurb: 'The full game, with move hints and a computer opponent.',
  help: ['Pick a piece to see where it can go, then tap the square.', 'Checkmate wins: attack the enemy king so it cannot escape.', 'Castling and en passant work. A pawn that reaches the far side turns into a queen, rook, bishop or knight.', 'Draws: no legal move but not in check, the same position 3 times, or too few pieces to mate.', 'Also a draw: 50 moves each with no capture or pawn move.'],
  minPlayers: 1,
  maxPlayers: 2,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'],
    cpu: true,
    options: [
      { id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
      { id: 'side', label: 'Who plays white', default: 'random', choices: [{ value: 'random', label: 'Random' }, { value: 'first', label: 'First player' }, { value: 'second', label: 'Second player' }] },
    ],
    note: 'Pick one player to play the computer, or two to play each other.',
  },
  fromFEN, legal, make, san, sqName, inCheck, think, START,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 2) throw new Error('Chess is for 1 or 2 players.');
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    let pair = [...seats, ...bots.map(b => b.id)];
    if (opts.side === 'second' || (opts.side !== 'first' && rand(2))) pair = pair.reverse();
    const pos = fromFEN(opts.fen || START);
    const st = {
      pos, seats: { w: pair[0], b: pair[1] }, order: pair, bots, level: opts.cpu || 'normal',
      history: [], reps: { [posKey(pos)]: 1 }, lastMove: null, captured: { w: [], b: [] }, finished: false, winner: null, seq: 0,
    };
    st.wakeAt = isBot(st.seats[pos.turn]) ? Date.now() + 900 : null;
    return st;
  },

  slowTick: true, // the computer's search runs on a worker thread (see server.js)
  tick(prev) {
    if (prev.finished || !isBot(prev.seats[prev.pos.turn])) return { ...prev, wakeAt: null };
    const m = think(prev.pos, prev.level, prev.reps);
    return module.exports.action(prev, prev.seats[prev.pos.turn], { type: 'move', from: m.from, to: m.to, promo: m.promo && m.promo.toLowerCase() });
  },

  action(prev, pid, a) {
    if (!Object.values(prev.seats).includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (a.type === 'resign') {
      const st = { ...prev };
      const col = prev.seats.w === pid ? 'w' : 'b';
      return { ...st, finished: true, winner: prev.seats[col === 'w' ? 'b' : 'w'], endReason: `${col === 'w' ? 'White' : 'Black'} resigned`, wakeAt: null };
    }
    const pos = prev.pos;
    if (prev.seats[pos.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'move') throw new Error('Unknown action.');
    const all = legal(pos);
    const promo = a.promo ? (pos.turn === 'w' ? a.promo.toUpperCase() : a.promo.toLowerCase()) : null;
    const m = all.find(x => x.from === Number(a.from) && x.to === Number(a.to) && (!x.promo || x.promo === (promo || (pos.turn === 'w' ? 'Q' : 'q'))));
    if (!m) throw new Error(inCheck(pos, pos.turn) ? 'You must get out of check.' : 'That move isn’t allowed.');
    const note = san(pos, m, all);
    const st = { ...prev, history: [...prev.history, note], reps: { ...prev.reps }, captured: { w: [...prev.captured.w], b: [...prev.captured.b] }, seq: prev.seq + 1 };
    if (m.cap) st.captured[pos.turn].push(m.cap);
    st.pos = make(pos, m);
    st.lastMove = { from: m.from, to: m.to, san: note, by: pid, color: pos.turn, cap: !!m.cap, castle: m.castle || null, seq: st.seq };
    finishCheck(st);
    return st;
  },

  publicView(st) {
    const pos = st.pos;
    const check = !st.finished && inCheck(pos, pos.turn) ? kingSq(pos.board, pos.turn) : (st.finished && st.endReason === 'Checkmate' ? kingSq(pos.board, pos.turn) : null);
    const v = {
      game: 'chess', board: pos.board, turn: pos.turn, seats: st.seats, order: st.order, bots: st.bots,
      current: st.finished ? null : st.seats[pos.turn], lastMove: st.lastMove, history: st.history, captured: st.captured,
      check, moves: st.finished ? [] : publicMoves(pos), finished: st.finished, winner: st.winner, seq: st.seq,
      thinking: !st.finished && isBot(st.seats[pos.turn]),
    };
    if (st.finished) {
      v.resultTitle = st.winner ? null : 'It’s a draw';
      v.resultNote = st.endReason;
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: id === st.winner ? 1 : 0, label: id === st.winner ? 'Winner' : st.winner ? '—' : '½' }))
        .sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
