// Pawn Rush — draw a card, move a pawn, bump rivals back to Start, race all four pawns Home. 2-4 players (+ computer).
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const N = 60, PER = 15;            // 60 track squares, 15 per side
const START = -1, LANE = 100, HOME = 200; // positions: -1 Start, 0..59 track, 100..104 Safety lane, 200 Home
const ent = (s) => PER * s + 4;    // the square a pawn lands on when it leaves Start
const ext = (s) => PER * s + 2;    // the last track square before the pawn turns into its Safety lane
const SLIDE_DEF = [[5, 7], [10, 13]]; // local head/tail squares of the two slides on every side
const SLIDE_AT = {}, SLIDE_SQ = {};
for (let s = 0; s < 4; s++) for (const [a, b] of SLIDE_DEF) {
  SLIDE_AT[PER * s + a] = { sector: s, tail: PER * s + b };
  for (let k = a; k <= b; k++) SLIDE_SQ[PER * s + k] = s;
}
const DECK = { 1: 5, 2: 4, 3: 4, 4: 4, 5: 4, 7: 4, 8: 4, 10: 4, 11: 4, 12: 4, B: 4 };
const SECTORS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
const onTrack = (p) => p >= 0 && p < N;

function fwd1(s, p) { if (p < 0 || p === HOME) return null; if (p >= LANE) return p === LANE + 4 ? HOME : p + 1; return p === ext(s) ? LANE : (p + 1) % N; }
function back1(p) { return onTrack(p) ? (p + N - 1) % N : null; }
function walk(s, p, n, dir) {
  const path = [];
  for (let i = 0; i < n; i++) { p = dir > 0 ? fwd1(s, p) : back1(p); if (p == null) return null; path.push(p); }
  return path;
}
function occupant(P, order, pos) {
  if (!onTrack(pos)) return null;
  for (const pid of order) { const i = P[pid].indexOf(pos); if (i >= 0) return { pid, i }; }
  return null;
}

// Apply one pawn's step sequence (path = squares visited); handles bumps and slides.
function moveOne(P, order, sector, pid, i, path, slideOk, fx, anims) {
  const from = P[pid][i], dest = path[path.length - 1], trail = [from, ...path];
  const o = occupant(P, order, dest);
  if (o && o.pid !== pid) { P[o.pid][o.i] = START; fx.bump.push(o); anims.push({ pid: o.pid, i: o.i, path: [dest, START], late: true }); }
  P[pid][i] = dest;
  if (dest === HOME) fx.home++;
  const sl = SLIDE_AT[dest];
  if (slideOk && sl && sl.sector !== sector[pid]) {
    fx.slide = true;
    for (let q = dest + 1; q <= sl.tail; q++) {
      trail.push(q);
      for (const id of order) for (let j = 0; j < 4; j++) if (P[id][j] === q && !(id === pid && j === i)) {
        P[id][j] = START; fx.bump.push({ pid: id, i: j, slid: true }); anims.push({ pid: id, i: j, path: [q, START], late: true });
      }
    }
    P[pid][i] = sl.tail;
  }
  anims.unshift({ pid, i, path: trail });
}
function stepOk(P, pid, s, i, n, dir) {
  const path = walk(s, P[pid][i], n, dir); if (!path) return null;
  const d = path[path.length - 1];
  if (d !== HOME && P[pid].some((q, j) => j !== i && q === d)) return null;
  return path;
}
function apply(P0, order, sector, pid, mv) {
  const P = clone(P0), s = sector[pid], fx = { bump: [], home: 0, slide: false }, anims = [];
  if (mv.k === 'out') moveOne(P, order, sector, pid, mv.p, [ent(s)], true, fx, anims);
  else if (mv.k === 'fwd') moveOne(P, order, sector, pid, mv.p, walk(s, P[pid][mv.p], mv.n, 1), true, fx, anims);
  else if (mv.k === 'back') moveOne(P, order, sector, pid, mv.p, walk(s, P[pid][mv.p], mv.n, -1), true, fx, anims);
  else if (mv.k === 'split') {
    const parts = mv.order ? [mv.b, mv.a] : [mv.a, mv.b];
    for (const part of parts) {
      const path = walk(s, P[pid][part.p], part.n, 1);
      const sub = []; moveOne(P, order, sector, pid, part.p, path, true, fx, sub);
      anims.push(...sub);
    }
  } else if (mv.k === 'swap') {
    const a = P[pid][mv.p], b = P[mv.tp][mv.ti];
    P[pid][mv.p] = b; P[mv.tp][mv.ti] = a;
    anims.push({ pid, i: mv.p, path: [a, b], direct: true }, { pid: mv.tp, i: mv.ti, path: [b, a], direct: true });
  } else if (mv.k === 'bump') {
    const b = P[mv.tp][mv.ti], from = P[pid][mv.p];
    P[mv.tp][mv.ti] = START; P[pid][mv.p] = b; fx.bump.push({ pid: mv.tp, i: mv.ti });
    anims.push({ pid, i: mv.p, path: [from, b], direct: true }, { pid: mv.tp, i: mv.ti, path: [b, START], late: true });
  }
  return { P, fx, anims };
}

function genMoves(P, order, sector, pid, card) {
  const s = sector[pid], mine = P[pid], list = [];
  const startI = mine.indexOf(START);
  const fwdAll = (n) => { for (let i = 0; i < 4; i++) if (mine[i] >= 0 && stepOk(P, pid, s, i, n, 1)) list.push({ k: 'fwd', p: i, n }); };
  const backAll = (n) => { for (let i = 0; i < 4; i++) if (onTrack(mine[i]) && stepOk(P, pid, s, i, n, -1)) list.push({ k: 'back', p: i, n }); };
  if (card === '1' || card === '2') {
    if (startI >= 0 && !mine.includes(ent(s))) list.push({ k: 'out', p: startI });
    fwdAll(Number(card));
  } else if (card === '4') backAll(4);
  else if (card === '10') { fwdAll(10); backAll(1); }
  else if (card === '11') {
    fwdAll(11);
    for (let i = 0; i < 4; i++) if (onTrack(mine[i])) for (const id of order) if (id !== pid) for (let j = 0; j < 4; j++) if (onTrack(P[id][j])) list.push({ k: 'swap', p: i, tp: id, ti: j });
  } else if (card === 'B') {
    if (startI >= 0) for (const id of order) if (id !== pid) for (let j = 0; j < 4; j++) if (onTrack(P[id][j])) list.push({ k: 'bump', p: startI, tp: id, ti: j });
  } else if (card === '7') {
    fwdAll(7);
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      if (!(mine[a] >= 0 && mine[a] !== HOME && mine[b] >= 0 && mine[b] !== HOME)) continue;
      for (let n = 1; n <= 6; n++) {
        const A = { p: a, n }, B = { p: b, n: 7 - n };
        for (const ordr of [0, 1]) {
          const [f, g] = ordr ? [B, A] : [A, B];
          if (!stepOk(P, pid, s, f.p, f.n, 1)) continue;
          const mid = apply(P, order, sector, pid, { k: 'fwd', p: f.p, n: f.n }).P;
          if (!stepOk(mid, pid, s, g.p, g.n, 1)) continue;
          list.push({ k: 'split', a: A, b: B, order: ordr }); break;
        }
      }
    }
  } else fwdAll(Number(card)); // 3 5 8 12
  for (const m of list) {
    const r = apply(P, order, sector, pid, m);
    m.fx = { bump: r.fx.bump.filter(x => x.pid !== pid).map(x => x.pid), self: r.fx.bump.filter(x => x.pid === pid).length, home: r.fx.home, slide: r.fx.slide };
    if (m.k === 'split') { m.a.to = r.P[pid][m.a.p]; m.b.to = r.P[pid][m.b.p]; } else m.to = r.P[pid][m.p];
    if (m.k === 'swap') m.tto = r.P[m.tp][m.ti];
  }
  return list;
}

// ---- AI --------------------------------------------------------------------
function prog(s, p) { if (p === START) return -10; if (p === HOME) return 70; if (p >= LANE) return 60 + p - LANE; return (p - ent(s) + N) % N; }
function evalP(P, order, sector, pid) {
  let me = 0, opp = 0;
  for (const id of order) for (const p of P[id]) { const v = prog(sector[id], p); if (id === pid) me += v + (p === HOME ? 12 : 0); else opp += v; }
  return me - 0.4 * opp / Math.max(1, order.length - 1) * (order.length - 1);
}
function bestMove(st, moves) {
  const pid = st.order[st.turn];
  if (st.level === 'easy' && rand(100) < 35) return rand(moves.length);
  let best = 0, bs = -1e9;
  moves.forEach((m, i) => {
    const r = apply(st.pawns, st.order, st.sector, pid, m);
    let sc = evalP(r.P, st.order, st.sector, pid) + rand(300) / 100;
    if (m.fx.bump.length) sc += 8;
    if (m.k === 'back') sc -= 2;
    if (st.level === 'hard') sc += r.fx.home * 6 - m.fx.self * 12;
    if (sc > bs) { bs = sc; best = i; }
  });
  return best;
}

// ---- state flow --------------------------------------------------------------
// Pacing (ms): the TV shows the drawn card (CARD), pawns hop one square at a time (SEG; slides, bumps and swaps glide in DIRECT),
// then the result is held (HOLD). Computer players and the next turn wait for all of it.
const SEG = 300, DIRECT = 700, CARD = 1500, HOLD = 1500, PASS_SHOW = 1800;
const isDirect = (a) => !!(a.late || a.direct || a.path.includes(START));
function animMs(anims) {
  let mover = 0, late = 0;
  for (const a of anims) { const ms = (a.path.length - 1) * (isDirect(a) ? DIRECT : SEG); if (a.late) late = Math.max(late, ms); else mover = Math.max(mover, ms); }
  return mover + late;
}
function schedule(st, delay = 1000) {
  const cur = st.order[st.turn], bot = isBot(cur);
  st.readyAt = Date.now() + (st.last && st.last.anim ? st.last.anim : 0);
  if (st.finished) st.wakeAt = null;
  else if (st.phase === 'pass') st.wakeAt = Date.now() + delay;
  else st.wakeAt = bot ? Date.now() + delay : null;
  return st;
}
function homeCount(st, id) { return st.pawns[id].filter(p => p === HOME).length; }
function nextTurn(st, delay = 1000) {
  const again = st.card === '2';
  st.discard.push(st.card);
  if (!again) st.turn = (st.turn + 1) % st.order.length;
  st.phase = 'draw';
  if (st.turns > 2500) finish(st, null);
  return schedule(st, delay);
}
function finish(st, winner) {
  st.finished = true; st.winner = winner; st.phase = 'done'; st.wakeAt = null;
}
function drawCard(prev) {
  const st = { ...prev, deck: prev.deck.slice(), discard: prev.discard.slice(), log: prev.log.slice(), seq: prev.seq + 1, turns: prev.turns + 1 };
  const pid = st.order[st.turn];
  if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = []; }
  st.card = st.deck.pop();
  const moves = genMoves(st.pawns, st.order, st.sector, pid, st.card);
  if (!moves.length) { st.phase = 'pass'; st.last = { seq: st.seq, by: pid, card: st.card, none: true, again: st.card === '2', anim: CARD + PASS_SHOW }; }
  else { st.phase = 'move'; st.last = { seq: st.seq, by: pid, card: st.card, drew: true, anim: CARD }; }
  st.log.push(st.last); if (st.log.length > 6) st.log.shift();
  return schedule(st, st.last.anim + (moves.length ? 1100 : 600));
}
function doMove(prev, pid, idx) {
  const moves = genMoves(prev.pawns, prev.order, prev.sector, pid, prev.card);
  const mv = moves[idx];
  if (!mv) throw new Error('That move is not available.');
  const r = apply(prev.pawns, prev.order, prev.sector, pid, mv);
  const st = { ...prev, pawns: r.P, discard: prev.discard.slice(), log: prev.log.slice(), seq: prev.seq + 1 };
  const { fx: _f, ...plain } = mv;
  st.last = { seq: st.seq, by: pid, card: prev.card, move: plain, fx: { bump: r.fx.bump, home: r.fx.home, slide: r.fx.slide }, anims: r.anims, again: prev.card === '2', anim: animMs(r.anims) + HOLD + (r.fx.bump.length || r.fx.home ? 800 : 0) };
  st.log.push(st.last); if (st.log.length > 6) st.log.shift();
  if (homeCount(st, pid) === 4) { st.discard.push(st.card); finish(st, pid); return st; }
  return nextTurn(st, st.last.anim + 600);
}

module.exports = {
  id: 'pawnrush',
  name: 'Pawn Rush',
  blurb: 'Draw a card, move a pawn, bump rivals back to Start and race all four home.',
  help: [
    'Draw a card each turn and move a pawn. 1 or 2 brings a pawn out of Start; a 2 also gives you another draw.',
    'Land on a rival and they go back to Start. Land on a slide that is not your colour and you zoom along it, bumping everyone on it.',
    '4 moves backward, 7 can be split between two pawns, 10 can go back 1, 11 can swap with a rival, and Bump takes a pawn out of Start and replaces any rival on the track.',
    'Turn into your Safety lane and reach Home with an exact count. First to get all four pawns Home wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'size', label: 'Players around the board', default: 'auto', choices: [{ value: 'auto', label: 'Just us' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }] },
      { id: 'cpu', label: 'Computer strength', default: 'normal', choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
    ],
    note: 'Computer players fill any empty places. One player alone races the computer.',
  },
  constants: { N, PER, START, LANE, HOME, DECK, SLIDE_AT, SLIDE_SQ },
  ent, ext, walk, genMoves, apply, onTrack,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Pawn Rush needs at least one player.');
    let size = opts.size === 'auto' || !opts.size ? Math.max(2, seats.length) : Number(opts.size);
    if (size < seats.length) throw new Error(`Pick at least ${seats.length} players around the board.`);
    if (size > 4) throw new Error('Pawn Rush is for up to 4 players.');
    const bots = makeBots(size - seats.length, size - seats.length === 1 ? 'Computer' : null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const sector = {}, pawns = {};
    order.forEach((id, k) => { sector[id] = SECTORS[size][k]; pawns[id] = [START, START, START, START]; });
    const deck = [];
    for (const [c, n] of Object.entries(DECK)) for (let i = 0; i < n; i++) deck.push(c);
    const st = { order, bots, sector, pawns, deck: shuffle(deck), discard: [], turn: 0, phase: 'draw', card: null, last: null, log: [], seq: 0, turns: 0, finished: false, winner: null, level: opts.cpu || 'normal' };
    return schedule(st);
  },
  tick(prev) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const cur = prev.order[prev.turn];
    if (prev.phase === 'pass') { const n = { ...prev, discard: prev.discard.slice() }; n.last = { ...prev.last, anim: 0 }; n.log = prev.log.slice(); n.log[n.log.length - 1] = prev.log[prev.log.length - 1]; return nextTurn(n, 900); }
    if (isBot(cur) && prev.phase === 'draw') return drawCard(prev);
    if (isBot(cur) && prev.phase === 'move') {
      const moves = genMoves(prev.pawns, prev.order, prev.sector, cur, prev.card);
      return doMove(prev, cur, bestMove(prev, moves));
    }
    return { ...prev, wakeAt: null };
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type === 'draw') {
      if (prev.phase !== 'draw') throw new Error('You have already drawn.');
      return drawCard(prev);
    }
    if (a.type === 'move') {
      if (prev.phase !== 'move') throw new Error('Draw a card first.');
      return doMove(prev, pid, Number(a.i));
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const home = Object.fromEntries(st.order.map(id => [id, homeCount(st, id)]));
    const v = {
      game: 'pawnrush', order: st.order, bots: st.bots, sector: st.sector, pawns: st.pawns, home,
      current: st.finished ? null : st.order[st.turn], phase: st.phase, card: st.card, last: st.last, log: st.log,
      deckLeft: st.deck.length, finished: st.finished, winner: st.winner, seq: st.seq,
      thinking: !st.finished && isBot(st.order[st.turn]), hold: Math.max(0, (st.readyAt || 0) - Date.now()),
    };
    if (!st.finished && st.phase === 'move') v.moves = genMoves(st.pawns, st.order, st.sector, st.order[st.turn], st.card); // the board and card are public, so are the choices
    if (st.finished) {
      const sc = (id) => home[id] * 10 + st.pawns[id].reduce((t, p) => t + Math.max(0, prog(st.sector[id], p)) / 100, 0) + (id === st.winner ? 100 : 0);
      v.results = st.order.map(id => ({ id, score: Math.round(sc(id) * 100) / 100, win: id === st.winner, label: id === st.winner ? 'Winner' : `${home[id]} / 4 home` })).sort((a, b) => b.score - a.score);
      v.resultNote = st.winner ? 'All four pawns made it Home' : 'Turn limit reached';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    return v;
  },
};
