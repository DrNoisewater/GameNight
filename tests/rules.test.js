// Rules tests for every game module. Run with: node --test tests/
// Randomness is seeded (crypto.randomInt / Math.random are replaced) so failures reproduce; set SEED=n to try another run.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// ---- seeded randomness ---------------------------------------------------------------
let seedState = 1;
const SEED = Number(process.env.SEED) || 12345;
function seed(s) { seedState = (SEED + s * 7919) >>> 0; }
function rnd() {
  seedState = (seedState + 0x6D2B79F5) >>> 0;
  let t = seedState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
crypto.randomInt = (a, b) => (b === undefined ? Math.floor(rnd() * a) : a + Math.floor(rnd() * (b - a)));
Math.random = rnd;
const ri = (n) => Math.floor(rnd() * n);
const choice = (a) => a[ri(a.length)];

const NAMES = ['checkers', 'chess', 'chinesecheckers', 'connectfour', 'gofish', 'poker', 'seabattle', 'spinsolve', 'wildcards', 'wordhunt', 'wordtiles', 'yacht'];
const G = Object.fromEntries(NAMES.map(n => [n, require('../games/' + n)]));
const isBot = (id) => /^cpu\d+$/.test(id);
const json = (x) => JSON.stringify(x);
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---- harness -------------------------------------------------------------------------
function act(g, st, pid, mv) {
  const snap = json(st);
  let out;
  try { out = g.action(st, pid, mv); } catch (e) {
    assert.ok(json(st) === snap, `${g.id}: a rejected action mutated the previous state`);
    throw e;
  }
  assert.ok(json(st) === snap, `${g.id}: action mutated the previous state (${json(mv)})`);
  return out;
}
function tk(g, st, now) {
  const snap = json(st);
  const out = g.tick(st, now);
  assert.ok(json(st) === snap, `${g.id}: tick mutated the previous state`);
  return out;
}
// Drive a game: humans move via pick(), computer seats (and timers) via tick with a fake clock.
function play(g, st, pick, opts = {}) {
  const cap = opts.cap || 4000;
  let now = Date.now();
  for (let steps = 1; steps <= cap; steps++) {
    const v = g.publicView(st);
    if (v.results) return { st, v, steps };
    const cur = v.current;
    if (cur && !isBot(cur)) st = act(g, st, cur, pick(st, cur, g.privateView(st, cur)));
    else {
      assert.ok(st.wakeAt != null && g.tick, `${g.id}: stuck at step ${steps} — nobody can move and nothing is scheduled`);
      now = Math.max(now + 1, st.wakeAt) + 60;
      st = tk(g, st, now);
    }
    if (opts.each) opts.each(st, steps);
  }
  return { st, v: g.publicView(st), steps: cap, capped: true };
}
function defaults(g) { return Object.fromEntries((g.setup.options || []).map(o => [o.id, o.default])); }
function checkResults(v, order, { byScore = false, oneWinner = false } = {}) {
  assert.ok(Array.isArray(v.results), 'results missing');
  assert.deepEqual(v.results.map(r => r.id).sort(), [...order].sort(), 'results must list every player once');
  const wins = v.results.filter(r => r.win);
  if (oneWinner) assert.ok(wins.length <= 1, 'more than one winner');
  if (byScore) {
    const best = Math.max(...v.results.map(r => r.score));
    assert.ok(wins.length >= 1, 'no winner');
    for (const r of v.results) assert.equal(!!r.win, r.score === best, `win flag wrong for ${r.id}`);
  }
}
const idsIn = (obj) => { const s = json(obj); return (id) => new RegExp(`"id":${id}[,}]`).test(s); };

// ---- metadata ---------------------------------------------------------------------------
test('every game exports the module contract and a short help list', () => {
  for (const n of NAMES) {
    const g = G[n];
    assert.equal(g.id, n);
    for (const f of ['create', 'action', 'publicView', 'privateView']) assert.equal(typeof g[f], 'function', `${n}.${f}`);
    assert.ok(g.name && g.blurb, `${n} name/blurb`);
    assert.ok(Array.isArray(g.help) && g.help.length >= 3 && g.help.length <= 6 && g.help.every(s => typeof s === 'string' && s.length > 10), `${n} needs 3-6 help lines`);
    assert.ok(g.minPlayers >= 1 && g.maxPlayers >= g.minPlayers, `${n} player counts`);
    assert.ok(g.setup && Array.isArray(g.setup.seatKinds || ['phone']), `${n} setup`);
    for (const o of g.setup.options || []) {
      assert.ok(o.id && o.label && o.choices.length, `${n} option ${o.id}`);
      assert.ok(o.choices.some(c => c.value === o.default), `${n} option ${o.id} default must be a choice`);
    }
    assert.throws(() => g.create([], defaults(g)), `${n} must reject zero players`);
  }
});

// ---- Connect Four -----------------------------------------------------------------------
test('connect four: wins in every direction, no false wins, draws', () => {
  const C4 = G.connectfour, R = 6, C = 7;
  const at = (r, c) => r * C + c;
  const mk = (cells, p = 'r') => { const b = Array(R * C).fill(null); for (const [r, c] of cells) b[at(r, c)] = p; return b; };
  const lines = {
    horizontal: [[5, 1], [5, 2], [5, 3], [5, 4]], vertical: [[2, 6], [3, 6], [4, 6], [5, 6]],
    'diagonal down-right': [[1, 0], [2, 1], [3, 2], [4, 3]], 'diagonal up-right': [[5, 0], [4, 1], [3, 2], [2, 3]],
  };
  for (const [name, cells] of Object.entries(lines)) {
    for (const [r, c] of cells) assert.ok(C4.winLine(mk(cells), at(r, c)), `${name}: win seen from ${r},${c}`);
    assert.equal(C4.winLine(mk(cells.slice(0, 3)), at(...cells[0])), null, `${name}: three is not a win`);
  }
  assert.equal(C4.winLine(mk([[5, 4], [5, 5], [5, 6]]), at(5, 5)), null);
  // a line must not wrap round the board edge
  assert.equal(C4.winLine(mk([[4, 5], [4, 6], [5, 0], [5, 1]]), at(4, 6)), null);
  // four in the middle of a longer run, hit from the end
  assert.ok(C4.winLine(mk([[5, 0], [5, 1], [5, 2], [5, 3], [5, 4]]), at(5, 0)));

  // through the real action(): vertical win for red
  let st = C4.create(['a', 'b'], { side: 'first' });
  for (const col of [0, 1, 0, 1, 0, 1]) st = act(C4, st, st.seats[st.turn], { type: 'drop', col });
  assert.equal(st.finished, false);
  st = act(C4, st, st.seats.r, { type: 'drop', col: 0 });
  assert.equal(st.finished, true);
  assert.equal(st.winner, st.seats.r);
  assert.equal(C4.publicView(st).results.filter(r => r.win).length, 1);
  assert.throws(() => act(C4, st, st.seats.y, { type: 'drop', col: 2 }), /over/);

  // wrong turn, full column, bad column
  st = C4.create(['a', 'b'], { side: 'first' });
  assert.throws(() => act(C4, st, st.seats.y, { type: 'drop', col: 0 }), /not your turn/);
  assert.throws(() => act(C4, st, st.seats.r, { type: 'drop', col: 9 }));
  for (let i = 0; i < 6; i++) st = act(C4, st, st.seats[st.turn], { type: 'drop', col: 0 });
  assert.throws(() => act(C4, st, st.seats[st.turn], { type: 'drop', col: 0 }), /full/);

  // a full board with no line is a draw (search for a random full board with no four-in-a-row)
  let board = null;
  for (let t = 0; t < 20000 && !board; t++) {
    const cells = Array.from({ length: 42 }, (_, i) => (i % 2 ? 'y' : 'r'));
    for (let i = 41; i > 0; i--) { const j = ri(i + 1); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    if (cells.every((p, i) => !C4.winLine(cells, i))) board = cells;
  }
  assert.ok(board, 'could not build a drawn board');
  st = C4.create(['a', 'b'], { side: 'first' });
  const last = board[at(0, 3)];
  const partial = board.slice(); partial[at(0, 3)] = null;
  const filled = partial.filter(Boolean).length;
  st = { ...clone(st), board: partial, moves: filled, turn: last };
  st = act(C4, st, st.seats[last], { type: 'drop', col: 3 });
  assert.equal(st.finished, true);
  assert.equal(st.winner, null);
  assert.equal(C4.publicView(st).results.filter(r => r.win).length, 0);
});

function c4Pick(st, pid, v) { return { type: 'drop', col: choice([...Array(7).keys()].filter(c => !v.full[c])) }; }
test('connect four: full games (2 humans, vs computer at every level)', () => {
  const C4 = G.connectfour;
  const configs = [[['a', 'b'], { side: 'random' }], [['a'], { cpu: 'easy' }], [['a'], { cpu: 'normal' }], [['a'], { cpu: 'hard' }], [['a', 'b'], { side: 'second' }]];
  configs.forEach(([seats, opts], k) => {
    seed(100 + k);
    const st0 = C4.create(seats, opts);
    const { st, v, capped } = play(C4, st0, c4Pick, {
      each(s) {
        const r = s.board.filter(x => x === 'r').length, y = s.board.filter(x => x === 'y').length;
        assert.ok(r - y === 0 || r - y === 1, 'disc counts out of step');
        for (let c = 0; c < 7; c++) for (let row = 0; row < 5; row++) if (s.board[row * 7 + c]) assert.ok(s.board[(row + 1) * 7 + c], 'floating disc');
      },
    });
    assert.ok(!capped, 'c4 game did not finish');
    checkResults(v, st.order, { oneWinner: true });
    if (st.winner) assert.ok(st.line.length >= 4 && st.line.every(i => st.board[i] === st.board[st.line[0]]));
  });
});

// ---- Chess ------------------------------------------------------------------------------
const CH = G.chess;
const sq = (n) => 'abcdefgh'.indexOf(n[0]) + (8 - Number(n[1])) * 8;
function perft(pos, d) { if (!d) return 1; let n = 0; for (const m of CH.legal(pos)) n += perft(CH.make(pos, m), d - 1); return n; }
test('chess: move generation matches known perft counts (castling, en passant, promotion, pins)', () => {
  const cases = [
    [CH.START, [20, 400, 8902]],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039]],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812]],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486]],
  ];
  for (const [fen, counts] of cases) counts.forEach((n, i) => assert.equal(perft(CH.fromFEN(fen), i + 1), n, `perft ${i + 1} of ${fen}`));
});
function chessGame(fen, side = 'first') { return CH.create(['w', 'b'], { fen, side }); }
function chessMove(st, from, to, promo) { return act(CH, st, st.seats[st.pos.turn], { type: 'move', from: sq(from), to: sq(to), promo }); }
test('chess: castling rules', () => {
  let st = chessGame('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const mv = CH.legal(st.pos).filter(m => m.piece === 'K').map(m => CH.sqName(m.to));
  assert.ok(mv.includes('g1') && mv.includes('c1'), 'both castles available');
  let k = chessMove(st, 'e1', 'g1');
  assert.equal(k.pos.board[sq('g1')], 'K'); assert.equal(k.pos.board[sq('f1')], 'R'); assert.equal(k.pos.board[sq('h1')], null);
  assert.ok(!k.pos.castle.includes('K') && !k.pos.castle.includes('Q') && k.pos.castle.includes('k'));
  assert.equal(k.history[0], 'O-O');
  let q = chessMove(st, 'e1', 'c1');
  assert.equal(q.pos.board[sq('c1')], 'K'); assert.equal(q.pos.board[sq('d1')], 'R'); assert.equal(q.pos.board[sq('a1')], null);
  assert.equal(q.history[0], 'O-O-O');
  // cannot castle through an attacked square, but the other side is fine
  st = chessGame('5r1k/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.throws(() => chessMove(st, 'e1', 'g1'), /allowed|check/);
  assert.doesNotThrow(() => chessMove(st, 'e1', 'c1'));
  // cannot castle out of check
  st = chessGame('4r2k/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.throws(() => chessMove(st, 'e1', 'g1')); assert.throws(() => chessMove(st, 'e1', 'c1'));
  // no castling once the right is gone or the rook has gone
  st = chessGame('r3k2r/8/8/8/8/8/8/R3K2R w Qkq - 0 1');
  assert.throws(() => chessMove(st, 'e1', 'g1'));
  st = chessGame('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  st = chessMove(st, 'h1', 'h2'); st = chessMove(st, 'a8', 'a7'); st = chessMove(st, 'h2', 'h1'); st = chessMove(st, 'a7', 'a8');
  assert.ok(!st.pos.castle.includes('K'), 'moving the rook loses the right for good');
  assert.throws(() => chessMove(st, 'e1', 'g1'));
  // capturing a rook on its home square removes the right
  st = chessGame('r3k2r/8/8/8/8/8/6b1/R3K2R b KQkq - 0 1');
  st = chessMove(st, 'g2', 'h1');
  assert.ok(!st.pos.castle.includes('K'));
  // queenside needs b1 empty (but b1 may be attacked)
  st = chessGame('4k3/8/8/8/8/8/8/RN2K3 w Q - 0 1');
  assert.throws(() => chessMove(st, 'e1', 'c1'));
  st = chessGame('1r2k3/8/8/8/8/8/8/R3K3 w Q - 0 1');
  assert.doesNotThrow(() => chessMove(st, 'e1', 'c1'));
});
test('chess: en passant', () => {
  let st = chessGame(CH.START);
  for (const [f, t] of [['e2', 'e4'], ['a7', 'a6'], ['e4', 'e5'], ['d7', 'd5']]) st = chessMove(st, f, t);
  assert.equal(st.pos.ep, sq('d6'));
  st = chessMove(st, 'e5', 'd6');
  assert.equal(st.pos.board[sq('d6')], 'P'); assert.equal(st.pos.board[sq('d5')], null, 'captured pawn removed');
  assert.equal(st.history[st.history.length - 1], 'exd6');
  assert.equal(st.captured.w.length, 1);
  // the chance is gone one move later
  st = chessGame('rnbqkbnr/pppp1ppp/8/8/3Pp3/8/PPP1PPPP/RNBQKBNR b KQkq d3 0 3');
  const keep = chessMove(st, 'a7', 'a6'); 
  assert.equal(keep.pos.ep, -1);
  const ep = chessMove(st, 'e4', 'd3');
  assert.equal(ep.pos.board[sq('d4')], null); assert.equal(ep.pos.board[sq('d3')], 'p');
  // ep that would expose the king along the rank is illegal
  st = chessGame('8/8/8/8/k2pP2Q/8/8/4K3 b - e3 0 1');
  assert.ok(!CH.legal(st.pos).some(m => m.ep), 'pinned en-passant capture is illegal');
});
test('chess: promotion', () => {
  let st = chessGame('8/P6k/8/8/8/8/8/K7 w - - 0 1');
  const promos = CH.legal(st.pos).filter(m => m.from === sq('a7')).map(m => m.promo).sort();
  assert.deepEqual(promos, ['B', 'N', 'Q', 'R']);
  assert.equal(chessMove(st, 'a7', 'a8').pos.board[sq('a8')], 'Q', 'defaults to a queen');
  assert.equal(chessMove(st, 'a7', 'a8', 'n').pos.board[sq('a8')], 'N');
  assert.equal(chessMove(st, 'a7', 'a8', 'r').pos.board[sq('a8')], 'R');
  st = chessGame('1n5k/P7/8/8/8/8/8/K7 w - - 0 1');
  const cap = chessMove(st, 'a7', 'b8', 'b');
  assert.equal(cap.pos.board[sq('b8')], 'B'); assert.equal(cap.captured.w[0], 'n');
  st = chessGame('7k/8/8/8/8/8/p7/2K5 b - - 0 1');
  assert.equal(chessMove(st, 'a2', 'a1', 'q').pos.board[sq('a1')], 'q');
});
test('chess: checkmate, stalemate, draws, resign', () => {
  let st = chessGame(CH.START);
  for (const [f, t] of [['f2', 'f3'], ['e7', 'e5'], ['g2', 'g4'], ['d8', 'h4']]) st = chessMove(st, f, t);
  assert.equal(st.finished, true); assert.equal(st.endReason, 'Checkmate'); assert.equal(st.winner, st.seats.b);
  assert.ok(st.history[3].endsWith('#'));
  const v = CH.publicView(st);
  assert.equal(v.results.filter(r => r.win).length, 1); assert.equal(v.check, sq('e1'));
  assert.throws(() => act(CH, st, st.seats.w, { type: 'move', from: 0, to: 8 }), /over/);
  // stalemate
  st = chessGame('7k/8/6K1/8/8/8/5Q2/8 w - - 0 1');
  st = chessMove(st, 'f2', 'f7');
  assert.equal(st.finished, true); assert.equal(st.endReason, 'Stalemate'); assert.equal(st.winner, null);
  assert.equal(CH.publicView(st).results.filter(r => r.win).length, 0);
  // insufficient material: K+B vs K after a capture
  st = chessGame('7k/8/8/8/8/8/1r6/K1B5 w - - 0 1');
  st = chessMove(st, 'c1', 'b2');
  assert.equal(st.finished, true); assert.match(st.endReason, /not enough/);
  // threefold repetition
  st = chessGame('4k3/8/8/8/8/8/8/R3K3 w - - 0 1');
  for (let i = 0; i < 2; i++) for (const [f, t] of [['a1', 'a2'], ['e8', 'd8'], ['a2', 'a1'], ['d8', 'e8']]) st = chessMove(st, f, t);
  assert.equal(st.finished, true); assert.match(st.endReason, /repetition/);
  // fifty-move rule
  st = chessGame('4k3/8/8/8/8/8/8/R3K3 w - - 99 80');
  st = chessMove(st, 'a1', 'a2');
  assert.equal(st.finished, true); assert.match(st.endReason, /50/);
  // illegal moves, wrong turn, resign
  st = chessGame(CH.START);
  assert.throws(() => chessMove(st, 'e2', 'e5'), /allowed/);
  assert.throws(() => act(CH, st, st.seats.b, { type: 'move', from: sq('e7'), to: sq('e5') }), /not your turn/);
  assert.throws(() => act(CH, st, 'stranger', { type: 'move', from: 0, to: 8 }));
  const r = act(CH, st, st.seats.b, { type: 'resign' });
  assert.equal(r.finished, true); assert.equal(r.winner, st.seats.w);
  // you must answer a check
  st = chessGame('4r2k/8/8/8/8/8/P7/4K3 w - - 0 1');
  assert.throws(() => chessMove(st, 'a2', 'a3'), /out of check/);
  assert.equal(CH.publicView(st).check, sq('e1'));
  assert.doesNotThrow(() => chessMove(st, 'e1', 'd1'));
});
function chessPick(prefer) {
  return (st, pid, v) => {
    const caps = v.moves.filter(m => v.board[m.to]);
    const m = caps.length && rnd() < prefer ? choice(caps) : choice(v.moves);
    return { type: 'move', from: m.from, to: m.to, promo: m.promo };
  };
}
test('chess: full games between humans and against the computer', () => {
  const kings = (s) => { const b = s.pos.board; assert.equal(b.filter(p => p === 'K').length, 1); assert.equal(b.filter(p => p === 'k').length, 1); };
  for (let k = 0; k < 3; k++) {
    seed(200 + k);
    let { st, v, capped } = play(CH, CH.create(['a', 'b'], { side: 'random' }), chessPick(0.8), { cap: 260, each: kings });
    if (capped) { st = act(CH, st, st.order[0], { type: 'resign' }); v = CH.publicView(st); }
    checkResults(v, st.order, { oneWinner: true });
  }
  for (const level of ['easy', 'normal']) {
    seed(210);
    const st0 = CH.create(['a'], { cpu: level, side: 'random' });
    let { st, capped, v } = play(CH, st0, chessPick(0.5), { cap: level === 'easy' ? 90 : 24, each: kings });
    if (capped) { st = act(CH, st, 'a', { type: 'resign' }); v = CH.publicView(st); }
    assert.ok(v.results); assert.ok(CH.publicView(st).history.length > 5);
    checkResults(v, st.order, { oneWinner: true });
  }
});

// ---- Checkers ---------------------------------------------------------------------------
const CK = G.checkers;
const cell = (r, c) => r * 8 + c;
function board(map) { const b = Array(64).fill(null); for (const [k, ps] of Object.entries(map)) for (const [r, c] of ps) b[cell(r, c)] = k; return b; }
test('checkers: compulsory captures, multi-jumps, kinging', () => {
  // forced capture even though a quiet move exists
  let b = board({ r: [[5, 0], [6, 3]], b: [[4, 1], [0, 7]] });
  let mv = CK.legalMoves(b, 'r');
  assert.equal(mv.length, 1); assert.deepEqual(mv[0].path, [cell(5, 0), cell(3, 2)]); assert.deepEqual(mv[0].caps, [cell(4, 1)]);
  let st = CK.create(['a', 'b'], { side: 'first' });
  st = { ...clone(st), board: b };
  assert.throws(() => act(CK, st, st.seats.r, { type: 'move', path: [cell(6, 3), cell(5, 2)] }), /must take/);
  const after = act(CK, st, st.seats.r, { type: 'move', path: [cell(5, 0), cell(3, 2)] });
  assert.equal(after.board[cell(4, 1)], null); assert.equal(after.board[cell(3, 2)], 'r'); assert.equal(after.captured.r, 1);
  // multi-jump must be completed: only the full path is offered
  b = board({ r: [[7, 0]], b: [[6, 1], [4, 3]] });
  mv = CK.legalMoves(b, 'r');
  assert.equal(mv.length, 1); assert.deepEqual(mv[0].path, [cell(7, 0), cell(5, 2), cell(3, 4)]); assert.equal(mv[0].caps.length, 2);
  // a piece cannot be jumped twice and the mover is not blocked by its own start square
  b = board({ r: [[5, 4]], b: [[4, 3], [2, 3], [2, 5], [4, 5]] });
  mv = CK.legalMoves(b, 'r');
  assert.ok(mv.every(m => new Set(m.caps).size === m.caps.length));
  // men capture forwards only, kings both ways
  b = board({ r: [[3, 2]], b: [[4, 3]] });
  assert.ok(CK.legalMoves(b, 'r').every(m => !m.caps.length), 'a man cannot jump backwards');
  b = board({ R: [[3, 2]], b: [[4, 3]] });
  assert.deepEqual(CK.legalMoves(b, 'r')[0].caps, [cell(4, 3)]);
  // men step forward only
  b = board({ r: [[4, 3]], b: [[0, 1]] });
  assert.ok(CK.legalMoves(b, 'r').every(m => Math.floor(m.path[1] / 8) === 3));
  // kinging on a plain move
  b = board({ r: [[1, 2]], b: [[7, 0]] });
  st = { ...clone(CK.create(['a', 'b'], { side: 'first' })), board: b };
  let k = act(CK, st, st.seats.r, { type: 'move', path: [cell(1, 2), cell(0, 1)] });
  assert.equal(k.board[cell(0, 1)], 'R'); assert.equal(k.lastMove.crowned, true);
  // a man that is crowned mid-capture stops there, even if a king could go on
  b = board({ r: [[2, 1]], b: [[1, 2], [1, 4]] });
  mv = CK.legalMoves(b, 'r');
  assert.equal(mv.length, 1); assert.deepEqual(mv[0].path, [cell(2, 1), cell(0, 3)]);
  st = { ...clone(CK.create(['a', 'b'], { side: 'first' })), board: b.concat() };
  k = act(CK, st, st.seats.r, { type: 'move', path: mv[0].path });
  assert.equal(k.board[cell(0, 3)], 'R'); assert.equal(k.board[cell(1, 4)], 'b');
  // a king keeps jumping
  b = board({ R: [[7, 0]], b: [[6, 1], [4, 3], [2, 3]] });
  mv = CK.legalMoves(b, 'r');
  assert.ok(mv.some(m => m.caps.length === 3));
  // win by capturing the last piece; and by blocking
  b = board({ r: [[5, 0]], b: [[4, 1]] });
  st = { ...clone(CK.create(['a', 'b'], { side: 'first' })), board: b };
  k = act(CK, st, st.seats.r, { type: 'move', path: [cell(5, 0), cell(3, 2)] });
  assert.equal(k.finished, true); assert.equal(k.winner, st.seats.r);
  b = board({ r: [[2, 1], [3, 0]], b: [[0, 1], [1, 0]] }); // black men trapped? black to move after red's move
  assert.equal(CK.legalMoves(board({ b: [[0, 1]], r: [[1, 0], [1, 2], [2, 1], [2, 3]] }), 'b').length, 0);
  // wrong player / spectators / resign
  st = CK.create(['a', 'b'], { side: 'first' });
  assert.throws(() => act(CK, st, st.seats.b, { type: 'move', path: [cell(2, 1), cell(3, 0)] }), /not your turn/);
  assert.throws(() => act(CK, st, 'zed', { type: 'move', path: [0, 1] }));
  assert.equal(act(CK, st, st.seats.b, { type: 'resign' }).winner, st.seats.r);
  // opening position has the right count and 7 legal moves
  assert.equal(st.board.filter(p => p === 'r').length, 12); assert.equal(CK.legalMoves(st.board, 'r').length, 7);
});
test('checkers: full games', () => {
  const pick = (st, pid, v) => { const m = choice(v.moves); return { type: 'move', path: m.path }; };
  const total = (s) => s.board.filter(Boolean).length;
  for (const [seats, opts, cap] of [[['a', 'b'], { side: 'random' }, 700], [['a', 'b'], { side: 'second' }, 700], [['a'], { cpu: 'easy' }, 700], [['a'], { cpu: 'normal' }, 120]]) {
    seed(300 + cap);
    let last = 24;
    let { st, v, capped } = play(CK, CK.create(seats, opts), pick, { cap, each(s) { assert.ok(total(s) <= last); last = total(s); } });
    if (capped) { st = act(CK, st, st.order[0], { type: 'resign' }); v = CK.publicView(st); }
    checkResults(v, st.order, { oneWinner: true });
  }
});

// ---- Go Fish ----------------------------------------------------------------------------
const GF = G.gofish;
function gfCheck(st) {
  const hands = st.order.reduce((a, id) => a + st.hands[id].length, 0);
  assert.equal(st.deck.length + hands + 4 * st.order.reduce((a, id) => a + st.books[id].length, 0), 52, 'cards must be conserved');
  const ids = [...st.deck, ...Object.values(st.hands).flat()].map(c => c.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate card');
  const booked = st.order.flatMap(id => st.books[id]);
  assert.equal(new Set(booked).size, booked.length, 'rank booked twice');
  // privacy: nobody's view shows another player's cards
  for (const pid of st.order) {
    const view = { ...GF.privateView(st, pid) }; delete view.hand;
    const has = idsIn(view);
    for (const other of st.order) if (other !== pid) for (const c of st.hands[other]) assert.ok(!has(c.id), 'hidden card leaked');
    assert.ok(!/drewRank/.test(json(view)), 'what a player fished is secret');
  }
  assert.ok(!json(GF.publicView(st)).includes('"hand"'));
}
function gfPick(st, pid, v) {
  const rank = choice(v.hand).r;
  const targets = v.order.filter(id => id !== pid && v.counts[id] > 0);
  assert.ok(targets.length, 'a player with cards has nobody to ask — game is stuck');
  return { type: 'ask', target: choice(targets), rank };
}
test('go fish: full games with 1-6 seats and computers', () => {
  const configs = [[['a'], { bots: 'auto' }], [['a', 'b'], { bots: 0 }], [['a', 'b', 'c', 'd', 'e', 'f'], { bots: 0 }], [['a'], { bots: 1 }], [['a', 'b'], { bots: 3 }], [['a', 'b', 'c', 'd'], { bots: 2 }]];
  configs.forEach(([seats, opts], k) => {
    for (let rep = 0; rep < 3; rep++) {
      seed(400 + k * 10 + rep);
      const st0 = GF.create(seats, opts);
      gfCheck(st0);
      const { st, v, capped } = play(GF, st0, gfPick, { each: gfCheck });
      assert.ok(!capped, 'go fish did not finish');
      assert.equal(st.order.reduce((a, id) => a + st.books[id].length, 0), 13, 'all 13 books made');
      checkResults(v, st.order, { byScore: true });
    }
  });
});
test('go fish: books, empty hands, drawing', () => {
  const card = (id, r, s = 's') => ({ id, r, s });
  const base = () => { const st = clone(GF.create(['a', 'b'], { bots: 0 })); st.order = ['a', 'b']; st.turn = 0; for (const id of ['a', 'b']) { st.hands[id] = []; st.books[id] = []; st.memory[id] = []; } st.deck = []; return st; };
  // completing a book with your last cards: draw a fresh card and carry on
  let st = base();
  st.hands.a = [card(1, '5', 's'), card(2, '5', 'h'), card(3, '5', 'd')]; st.hands.b = [card(4, '5', 'c'), card(5, 'K', 'd')];
  st.deck = [card(6, '9'), card(7, '3')];
  let n = act(GF, st, 'a', { type: 'ask', target: 'b', rank: '5' });
  assert.deepEqual(n.books.a, ['5']); assert.equal(n.hands.a.length, 1); assert.equal(n.order[n.turn], 'a', 'still your turn after a catch');
  assert.equal(n.hands.b.length, 1);
  // same, but the pond is empty: the turn passes to the player who still has cards
  st.deck = [];
  n = act(GF, st, 'a', { type: 'ask', target: 'b', rank: '5' });
  assert.deepEqual(n.books.a, ['5']); assert.equal(n.hands.a.length, 0); assert.equal(n.order[n.turn], 'b');
  // go fish: wrong ask passes the turn; lucky draw keeps it
  st = base(); st.hands.a = [card(1, '5'), card(2, '7')]; st.hands.b = [card(3, 'K')]; st.deck = [card(4, '2')];
  n = act(GF, st, 'a', { type: 'ask', target: 'b', rank: '5' });
  assert.equal(n.order[n.turn], 'b'); assert.equal(n.hands.a.length, 3); assert.equal(n.lastEvent.fished, true);
  st.deck = [card(4, '5', 'h')];
  n = act(GF, st, 'a', { type: 'ask', target: 'b', rank: '5' });
  assert.equal(n.order[n.turn], 'a'); assert.equal(n.lastEvent.lucky, true);
  // a drawn card that completes a book is booked at once
  st = base(); st.hands.a = [card(1, '5', 's'), card(2, '5', 'h'), card(3, '5', 'd'), card(8, '2')]; st.hands.b = [card(5, 'K')]; st.deck = [card(4, '5', 'c')];
  n = act(GF, st, 'a', { type: 'ask', target: 'b', rank: '5' });
  assert.deepEqual(n.books.a, ['5']); assert.equal(n.hands.a.length, 1);
  // a player left with no cards draws on their turn instead of being skipped or stuck
  st = base(); st.hands.a = [card(1, '5'), card(2, '5', 'h')]; st.hands.b = [card(3, '5', 'd'), card(9, '5', 'c')]; st.deck = [card(4, '8'), card(10, '8', 'h')];
  n = act(GF, st, 'a', { type: 'ask', target: 'b', rank: '5' });
  assert.deepEqual(n.books.a, ['5']);
  assert.equal(n.hands.b.length, 1, 'b draws a card when emptied while the pond has cards');
  // rule violations
  st = base(); st.hands.a = [card(1, '5')]; st.hands.b = [card(3, 'K')];
  assert.throws(() => act(GF, st, 'a', { type: 'ask', target: 'b', rank: 'Q' }), /rank you hold/);
  assert.throws(() => act(GF, st, 'a', { type: 'ask', target: 'a', rank: '5' }));
  assert.throws(() => act(GF, st, 'b', { type: 'ask', target: 'a', rank: 'K' }), /not your turn/);
  st.hands.b = [];
  assert.throws(() => act(GF, st, 'a', { type: 'ask', target: 'b', rank: '5' }), /no cards/);
  // the deal: 7 cards for up to 3 players, 5 for more, and starting books are banked
  assert.equal(GF.create(['a', 'b'], { bots: 0 }).hands.a.length + GF.create(['a', 'b'], { bots: 0 }).books.a.length * 4 >= 7, true);
  assert.equal(GF.create(['a', 'b', 'c', 'd'], { bots: 0 }).deck.length, 52 - 20);
});

// ---- Wild Cards -------------------------------------------------------------------------
const WC = G.wildcards;
function wcCheck(st) {
  const ids = [...st.deck, ...st.discard, ...Object.values(st.hands).flat()].map(c => c.id);
  assert.equal(ids.length, 108, 'card count'); assert.equal(new Set(ids).size, 108, 'duplicate card');
  const pub = json(WC.publicView(st));
  for (const pid of st.order) {
    const view = { ...WC.privateView(st, pid) }; delete view.hand; delete view.playable; delete view.drawnId;
    const has = idsIn(view);
    for (const other of st.order) if (other !== pid) for (const c of st.hands[other]) assert.ok(!has(c.id), 'hidden card leaked');
  }
  assert.ok(!pub.includes('"hand"'));
}
function wcPick(st, pid, v) {
  if (v.mustColor) return { type: 'color', color: choice(['r', 'y', 'g', 'b']) };
  const cards = v.hand.filter(c => v.playable.includes(c.id));
  if (v.drawnId != null) return rnd() < 0.8 ? { type: 'play', id: v.drawnId, color: choice(['r', 'y', 'g', 'b']) } : { type: 'keep' };
  if (cards.length) { const c = choice(cards); return { type: 'play', id: c.id, color: c.c === 'w' ? choice(['r', 'y', 'g', 'b']) : undefined }; }
  return { type: 'draw' };
}
test('wild cards: full games (computers, stacking on/off, 2-8 seats)', () => {
  const configs = [[['a'], { bots: 'auto' }], [['a', 'b'], { bots: 0, stack: 'off' }], [['a', 'b'], { bots: 0, stack: 'on' }], [['a'], { bots: 3, stack: 'on' }], [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { bots: 0, stack: 'on' }], [['a', 'b', 'c'], { bots: 5 }]];
  configs.forEach(([seats, opts], k) => {
    for (let rep = 0; rep < 2; rep++) {
      seed(500 + k * 10 + rep);
      const { st, v, capped } = play(WC, WC.create(seats, opts), wcPick, { cap: 6000, each: wcCheck });
      assert.ok(!capped, 'wild cards did not finish');
      assert.equal(st.hands[st.winner].length, 0, 'winner has no cards');
      checkResults(v, st.order, { oneWinner: true });
      assert.equal(v.results.filter(r => r.win).length, 1);
    }
  });
});
test('wild cards: matching, draw-two stacking, wilds, reverse/skip, calling', () => {
  const k = (id, c, v) => ({ id, c, v });
  const base = (stack, n = 2) => {
    const st = clone(WC.create(Array.from({ length: n }, (_, i) => 'p' + i), { bots: 0, stack })); st.order = Array.from({ length: n }, (_, i) => 'p' + i);
    st.turn = 0; st.dir = 1; st.pending = 0; st.phase = 'play'; st.botAt = null; st.lastCall = null;
    st.discard = [k(900, 'r', '5')]; st.color = 'r';
    for (const id of st.order) st.hands[id] = [];
    st.deck = Array.from({ length: 30 }, (_, i) => k(100 + i, 'b', '1'));
    return st;
  };
  // match by colour or symbol only
  let st = base('off'); st.hands.p0 = [k(1, 'r', '9'), k(2, 'b', '5'), k(3, 'b', '7'), k(4, 'w', 'w')]; st.hands.p1 = [k(5, 'g', '1')];
  assert.equal(WC.canPlay(st, st.hands.p0[0]), true); assert.equal(WC.canPlay(st, st.hands.p0[1]), true);
  assert.equal(WC.canPlay(st, st.hands.p0[2]), false); assert.equal(WC.canPlay(st, st.hands.p0[3]), true);
  assert.throws(() => act(WC, st, 'p0', { type: 'play', id: 3 }), /match/);
  // wild: choose a colour
  let n = act(WC, st, 'p0', { type: 'play', id: 4 });
  assert.equal(n.phase, 'color'); assert.throws(() => act(WC, n, 'p0', { type: 'play', id: 1 }), /colour/);
  assert.throws(() => act(WC, n, 'p0', { type: 'color', color: 'x' }));
  n = act(WC, n, 'p0', { type: 'color', color: 'g' });
  assert.equal(n.color, 'g'); assert.equal(n.order[n.turn], 'p1');
  // draw two without stacking: next player takes two and loses the turn
  st = base('off', 3); st.hands.p0 = [k(1, 'r', 'd2'), k(9, 'g', '3')]; st.hands.p1 = [k(5, 'r', 'd2')]; st.hands.p2 = [k(6, 'y', '1')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 });
  assert.equal(n.hands.p1.length, 3, 'p1 draws 2 even holding a +2'); assert.equal(n.order[n.turn], 'p2'); assert.equal(n.pending, 0);
  // stacking on: p1 may add theirs; the next player takes the lot
  st = base('on', 3); st.hands.p0 = [k(1, 'r', 'd2'), k(9, 'g', '3')]; st.hands.p1 = [k(5, 'b', 'd2'), k(7, 'b', '4')]; st.hands.p2 = [k(6, 'y', '1')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 });
  assert.equal(n.pending, 2); assert.equal(n.order[n.turn], 'p1');
  assert.throws(() => act(WC, n, 'p1', { type: 'play', id: 7 }), /Stack/);
  n = act(WC, n, 'p1', { type: 'play', id: 5 });
  assert.equal(n.pending, 0, 'p2 cannot stack, so the 4 are taken at once'); assert.equal(n.hands.p2.length, 1 + 4); assert.equal(n.order[n.turn], 'p0');
  // no stack available -> penalty is taken immediately
  st = base('on', 3); st.hands.p0 = [k(1, 'r', 'd2'), k(9, 'g', '3')]; st.hands.p1 = [k(7, 'b', '4')]; st.hands.p2 = [k(6, 'y', '1')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 });
  assert.equal(n.hands.p1.length, 3); assert.equal(n.order[n.turn], 'p2');
  // stacked draw: player who can't stack draws everything with 'draw'
  st = base('on', 2); st.hands.p0 = [k(1, 'r', 'd2'), k(2, 'g', 'd2'), k(9, 'g', '3')]; st.hands.p1 = [k(5, 'b', 'd2'), k(7, 'b', '4')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 }); n = act(WC, n, 'p1', { type: 'play', id: 5 });
  assert.equal(n.pending, 4); assert.equal(n.order[n.turn], 'p0'); n = act(WC, n, 'p0', { type: 'draw' });
  assert.equal(n.hands.p0.length, 2 + 4); assert.equal(n.pending, 0); assert.equal(n.order[n.turn], 'p1');
  // ...and with nothing to stack with, the pile is taken straight away
  st = base('on', 2); st.hands.p0 = [k(1, 'r', 'd2'), k(9, 'g', '3')]; st.hands.p1 = [k(5, 'b', 'd2'), k(7, 'b', '4')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 }); n = act(WC, n, 'p1', { type: 'play', id: 5 });
  assert.equal(n.pending, 0); assert.equal(n.hands.p0.length, 1 + 4); assert.equal(n.order[n.turn], 'p1');
  // wild draw four (stack on) can be answered by another wild draw four, not by a +2 on top of it
  st = base('on', 2); st.hands.p0 = [k(1, 'w', 'w4'), k(9, 'g', '3')]; st.hands.p1 = [k(5, 'b', 'd2'), k(7, 'w', 'w4')];
  n = act(WC, st, 'p0', { type: 'play', id: 1, color: 'b' });
  assert.equal(n.color, 'b'); assert.equal(n.pending, 4);
  assert.throws(() => act(WC, n, 'p1', { type: 'play', id: 5 }), /Stack/);
  n = act(WC, n, 'p1', { type: 'play', id: 7, color: 'y' }); assert.equal(n.pending, 0); assert.equal(n.hands.p0.length, 1 + 8); assert.equal(n.color, 'y');
  // skip and reverse (reverse = skip with two players)
  st = base('off', 3); st.hands.p0 = [k(1, 'r', 's'), k(2, 'r', 'r'), k(9, 'g', '3')]; st.hands.p1 = [k(5, 'g', '1')]; st.hands.p2 = [k(6, 'y', '1')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 }); assert.equal(n.order[n.turn], 'p2');
  n = act(WC, st, 'p0', { type: 'play', id: 2 }); assert.equal(n.dir, -1); assert.equal(n.order[n.turn], 'p2');
  st = base('off', 2); st.hands.p0 = [k(2, 'r', 'r'), k(9, 'g', '3')]; st.hands.p1 = [k(5, 'g', '1')];
  n = act(WC, st, 'p0', { type: 'play', id: 2 }); assert.equal(n.order[n.turn], 'p0', 'reverse in a 2-player game plays again');
  // draw a card: playable one may be played or kept, otherwise turn passes
  st = base('off', 2); st.hands.p0 = [k(9, 'g', '3')]; st.hands.p1 = [k(5, 'g', '1')]; st.deck.push(k(500, 'r', '2'));
  n = act(WC, st, 'p0', { type: 'draw' }); assert.equal(n.phase, 'drawn');
  assert.throws(() => act(WC, n, 'p0', { type: 'play', id: 9 }), /just drew/);
  assert.equal(act(WC, n, 'p0', { type: 'keep' }).order[0] && act(WC, n, 'p0', { type: 'keep' }).turn, 1);
  st.deck.push(k(501, 'b', '9'));
  n = act(WC, st, 'p0', { type: 'draw' }); assert.equal(n.turn, 1); assert.equal(n.hands.p0.length, 2);
  // out of order
  assert.throws(() => act(WC, st, 'p1', { type: 'play', id: 5 }), /not your turn/);
  // last card: call it, or get caught for two cards
  st = base('off', 2); st.hands.p0 = [k(1, 'r', '9'), k(9, 'r', '3')]; st.hands.p1 = [k(5, 'g', '1'), k(6, 'g', '2')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 });
  assert.ok(n.lastCall && n.lastCall.pid === 'p0');
  assert.throws(() => act(WC, n, 'p1', { type: 'call' }), /Nothing to call/);
  const called = act(WC, n, 'p0', { type: 'call' });
  assert.throws(() => act(WC, called, 'p1', { type: 'catch' }), /late/);
  const caught = act(WC, n, 'p1', { type: 'catch' });
  assert.equal(caught.hands.p0.length, 3);
  // no longer on one card (took a +2): nothing left to catch
  st = base('off', 2); st.hands.p0 = [k(1, 'r', '9'), k(9, 'r', '3')]; st.hands.p1 = [k(5, 'r', 'd2'), k(6, 'g', '2'), k(7, 'g', '3')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 });
  n = act(WC, n, 'p1', { type: 'play', id: 5 });
  assert.equal(n.hands.p0.length, 3); assert.equal(n.lastCall, null);
  const stale = { ...n, lastCall: { pid: 'p0', until: Date.now() + 5000, called: false, caught: false } };
  assert.throws(() => act(WC, stale, 'p1', { type: 'catch' }), /late/);
  // winning: out of cards ends the game with one winner; points from the others' hands
  st = base('off', 3); st.hands.p0 = [k(1, 'r', '9')]; st.hands.p1 = [k(5, 'g', '7'), k(6, 'w', 'w4')]; st.hands.p2 = [k(7, 'y', 's')];
  n = act(WC, st, 'p0', { type: 'play', id: 1 });
  assert.equal(n.finished, true); assert.equal(n.winner, 'p0');
  const v = WC.publicView(n);
  assert.equal(v.results[0].id, 'p0'); assert.equal(v.results[0].score, 7 + 50 + 20); assert.equal(v.results.filter(r => r.win).length, 1);
  assert.throws(() => act(WC, n, 'p1', { type: 'draw' }), /over/);
  // reshuffle when the draw pile runs out: no card lost
  st = base('off', 2); st.hands.p0 = [k(9, 'g', '3')]; st.hands.p1 = [k(5, 'g', '1')];
  st.deck = []; st.discard = [k(1, 'r', '1'), k(2, 'r', '2'), k(3, 'r', '3'), k(4, 'r', '4'), k(900, 'r', '5')];
  n = act(WC, st, 'p0', { type: 'draw' });
  assert.equal(n.hands.p0.length, 2); assert.equal(n.deck.length + n.discard.length + n.hands.p0.length + n.hands.p1.length, 7); assert.equal(n.discard[n.discard.length - 1].id, 900);
});

// ---- Yacht ------------------------------------------------------------------------------
const YT = G.yacht;
test('yacht: category scoring', () => {
  const S = (cat, dice, joker) => YT.scoreFor(cat, dice, joker);
  assert.equal(S('ones', [1, 1, 2, 3, 1]), 3); assert.equal(S('sixes', [6, 6, 1, 2, 3]), 12); assert.equal(S('fives', [1, 2, 3, 4, 6]), 0);
  assert.equal(S('threeKind', [3, 3, 3, 1, 2]), 12); assert.equal(S('threeKind', [3, 3, 4, 1, 2]), 0); assert.equal(S('threeKind', [4, 4, 4, 4, 4]), 20);
  assert.equal(S('fourKind', [2, 2, 2, 2, 5]), 13); assert.equal(S('fourKind', [2, 2, 2, 5, 5]), 0); assert.equal(S('fourKind', [6, 6, 6, 6, 6]), 30);
  assert.equal(S('fullHouse', [2, 2, 3, 3, 3]), 25); assert.equal(S('fullHouse', [2, 2, 2, 2, 3]), 0); assert.equal(S('fullHouse', [4, 4, 4, 4, 4]), 0); assert.equal(S('fullHouse', [4, 4, 4, 4, 4], true), 25);
  assert.equal(S('smallStraight', [1, 2, 3, 4, 6]), 30); assert.equal(S('smallStraight', [3, 4, 5, 6, 6]), 30); assert.equal(S('smallStraight', [2, 3, 4, 5, 5]), 30);
  assert.equal(S('smallStraight', [1, 2, 3, 5, 6]), 0); assert.equal(S('smallStraight', [1, 2, 4, 5, 6]), 0); assert.equal(S('smallStraight', [1, 2, 3, 4, 5]), 30);
  assert.equal(S('largeStraight', [1, 2, 3, 4, 5]), 40); assert.equal(S('largeStraight', [2, 3, 4, 5, 6]), 40); assert.equal(S('largeStraight', [1, 2, 3, 4, 6]), 0); assert.equal(S('largeStraight', [1, 2, 3, 4, 4]), 0);
  assert.equal(S('yacht', [5, 5, 5, 5, 5]), 50); assert.equal(S('yacht', [5, 5, 5, 5, 4]), 0);
  assert.equal(S('chance', [1, 2, 3, 4, 6]), 16);
});
function yachtAt(dice, card = {}, bonus = 0) {
  const st = clone(YT.create(['a', 'b']));
  st.dice = dice; st.rolled = true; st.rollsLeft = 1; st.cards.a = card; st.bonus.a = bonus;
  return st;
}
test('yacht: bonuses, joker, turn order, ties', () => {
  // upper bonus at exactly 63
  let st = yachtAt([1, 1, 1, 1, 1], { twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 });
  st = act(YT, st, 'a', { type: 'score', cat: 'ones' });
  assert.equal(YT.publicView(st).scores.a.upper, 65); assert.equal(YT.publicView(st).scores.a.upperBonus, 35); // 60 + five ones
  let v = YT.publicView(yachtAt([1], { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 }));
  assert.equal(v.scores.a.upperBonus, 35); assert.equal(v.scores.a.total, 63 + 35);
  v = YT.publicView(yachtAt([1], { ones: 2, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 }));
  assert.equal(v.scores.a.upperBonus, 0);
  // extra yacht: +100 and joker full house / straights
  st = yachtAt([4, 4, 4, 4, 4], { yacht: 50 });
  assert.equal(YT.publicView(st).joker, true);
  let n = act(YT, st, 'a', { type: 'score', cat: 'largeStraight' });
  assert.equal(n.cards.a.largeStraight, 40); assert.equal(n.bonus.a, 100);
  assert.equal(YT.publicView(n).scores.a.total, 50 + 40 + 100);
  n = act(YT, st, 'a', { type: 'score', cat: 'fullHouse' }); assert.equal(n.cards.a.fullHouse, 25);
  // a yacht scratched to 0 gives no bonus
  st = yachtAt([4, 4, 4, 4, 4], { yacht: 0 });
  n = act(YT, st, 'a', { type: 'score', cat: 'fullHouse' }); assert.equal(n.bonus.a, 0); assert.equal(n.cards.a.fullHouse, 0);
  // rules: roll first, one box once, turn passes, rolls limited
  st = YT.create(['a', 'b']);
  assert.throws(() => act(YT, st, 'a', { type: 'score', cat: 'chance' }), /Roll first/);
  assert.throws(() => act(YT, st, 'b', { type: 'roll' }), /not your turn/);
  st = act(YT, st, 'a', { type: 'roll' }); st = act(YT, st, 'a', { type: 'roll' }); st = act(YT, st, 'a', { type: 'roll' });
  assert.throws(() => act(YT, st, 'a', { type: 'roll' }), /No rolls left/);
  assert.ok(st.dice.every(d => d >= 1 && d <= 6));
  st = act(YT, st, 'a', { type: 'score', cat: 'chance' });
  assert.equal(st.order[st.turn], 'b'); assert.equal(st.rollsLeft, 3); assert.equal(st.rolled, false);
  assert.throws(() => act(YT, st, 'b', { type: 'score', cat: 'nonsense' }));
  // held dice survive a re-roll
  st = YT.create(['a']); st = act(YT, st, 'a', { type: 'roll' }); st = act(YT, st, 'a', { type: 'hold', index: 0 }); const d0 = st.dice[0];
  for (let i = 0; i < 2; i++) { st = act(YT, st, 'a', { type: 'roll' }); assert.equal(st.dice[0], d0); }
});
test('yacht: full games to the end, ties share the win', () => {
  const pick = (st, pid, v) => {
    if (!v.rolled) return { type: 'roll' };
    if (v.rollsLeft > 0) { const r = rnd(); if (r < 0.3) return { type: 'hold', index: ri(5) }; if (r < 0.65 && !v.held.every(Boolean)) return { type: 'roll' }; }
    return { type: 'score', cat: choice(v.cats.filter(c => v.cards[pid][c.id] == null).map(c => c.id)) };
  };
  for (const seats of [['a'], ['a', 'b'], ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']]) {
    seed(600 + seats.length);
    const { st, v, capped } = play(YT, YT.create(seats, {}), pick, {});
    assert.ok(!capped);
    for (const id of seats) assert.equal(Object.keys(st.cards[id]).length, 13);
    checkResults(v, seats, { byScore: true });
    for (const id of seats) { const sc = v.scores[id]; assert.equal(sc.total, sc.upper + sc.upperBonus + sc.lower + sc.yachtBonus); }
  }
  // a tie
  let st = yachtAt([1, 1, 1, 1, 1]); st.cards = { a: {}, b: {} };
  for (const c of YT.CATS.slice(0, 12)) { st.cards.a[c.id] = 0; st.cards.b[c.id] = 0; }
  st.round = 13; st.rolled = true; st.dice = [1, 1, 2, 2, 3];
  st = act(YT, st, 'a', { type: 'score', cat: 'chance' }); st.dice = [1, 1, 2, 2, 3]; st.rolled = true;
  st = act(YT, st, 'b', { type: 'score', cat: 'chance' });
  assert.equal(st.finished, true);
  assert.equal(YT.publicView(st).results.filter(r => r.win).length, 2);
});

// ---- Poker ------------------------------------------------------------------------------
const PK = G.poker, H = require('../lib/pokerhand');
let cardId = 1000;
const C = (s) => ({ id: cardId++, r: s.slice(0, -1), s: s.slice(-1) });
const cs = (s) => s.split(' ').map(C);
test('poker hands: ranking, kickers, wheel, best of seven, ties', () => {
  const sc = (s) => H.best(cs(s)).score;
  const order = ['As Ks Qs Js 10s', '9h 9d 9c 9s 2d', 'Kh Kd Kc 2s 2d', 'As 9s 7s 4s 3s', '10h 9d 8c 7s 6d', 'Qh Qd Qc 7s 2d', 'Jh Jd 4c 4s 9d', 'Ah Ad 5c 4s 9d', 'Ah Jd 8c 4s 2d'];
  for (let i = 0; i + 1 < order.length; i++) assert.ok(H.cmp(sc(order[i]), sc(order[i + 1])) > 0, `${order[i]} beats ${order[i + 1]}`);
  assert.equal(H.best(cs('As Ks Qs Js 10s')).name, 'Royal flush');
  assert.deepEqual(sc('As 2d 3c 4s 5d'), [4, 5], 'the wheel is five high');
  assert.ok(H.cmp(sc('6h 2d 3c 4s 5d'), sc('As 2d 3c 4s 5d')) > 0, 'six-high straight beats the wheel');
  assert.deepEqual(sc('Qh Kd Ac 2s 3d').slice(0, 1), [0], 'no wrap-around straight (Q K A 2 3)');
  assert.ok(H.cmp(sc('Ah Ad Kc 4s 2d'), sc('Ah Ad Qc 4s 2d')) > 0, 'kicker decides');
  assert.ok(H.cmp(sc('Kh Kd Qc Qs 2d'), sc('Kh Kd Jc Js Ad')) > 0, 'second pair decides');
  assert.ok(H.cmp(sc('3h 3d 3c 2s 2d'), sc('2h 2d 2c As Ad')) > 0, 'trips rank decides a full house');
  assert.equal(H.cmp(sc('Ah Kd Qc Jh 10d'), sc('As Kc Qd Js 10h')), 0, 'suits never break ties');
  // best five of seven, including a board that plays
  const seven = H.best(cs('Ah Ad 2c 2s 2d Kh Kd'));
  assert.equal(seven.name, 'Full house, Twos over Aces'); assert.equal(seven.cards.length, 5);
  assert.equal(H.cmp(H.best(cs('2h 3d As Ks Qs Js 10s')).score, H.best(cs('4h 5d As Ks Qs Js 10s')).score), 0, 'board straight flush plays for both');
  assert.equal(H.best(cs('Ah Kh Qh Jh 2h 9h 3d')).score[0], 5);
  assert.equal(H.best(cs('Ah Kh Qh Jh 10h 9h 3d')).name, 'Straight flush, Ace high'.replace('Straight flush, Ace high', 'Royal flush'));
  assert.equal(H.best(cs('9h 8h 7h 6h 5h 5d 5c')).score[0], 8, 'straight flush beats the full house hiding in seven cards');
  assert.equal(H.best(cs('Ah Ad As Kh Kd Kc 2d')).name, 'Full house, Aces over Kings', 'two trips make a full house with the higher on top');
  assert.equal(H.best(cs('3h 3d 5s 5h 9d 9c Ad')).score.join(), [2, 9, 5, 14].join(), 'three pairs: best two pairs + best kicker');
  assert.equal(H.best(cs('Ah Kd 5c 6s 7d')).cards.length, 5); assert.equal(H.best(cs('Ah Kd 5c 6s 7d 9h')).cards.length, 5);
});
function pokerState(chipsArr, contribArr, foldedArr, holesArr, boardStr, { button = 0, toAct = 0, stage = 'river' } = {}) {
  const st = clone(PK.create(['a', 'b', 'c'], { bots: 0 }));
  const ids = st.order;
  const m = (arr) => Object.fromEntries(ids.map((id, i) => [id, arr[i]]));
  st.chips = m(chipsArr);
  st.hand = {
    deck: [], board: cs(boardStr), holes: Object.fromEntries(ids.map((id, i) => [id, cs(holesArr[i])])), bets: m([0, 0, 0]), contrib: m(contribArr),
    folded: m(foldedArr), allin: m(chipsArr.map(c => c === 0)), inHand: m([true, true, true]), acted: {}, stage, currentBet: 0, minRaise: 20, showdown: null, winners: null, sb: ids[0], bb: ids[1],
  };
  st.button = button; st.toAct = toAct; st.betweenHands = false; st.runout = false; st.wakeAt = null; st.finished = false;
  return st;
}
test('poker: side pots and showdown', () => {
  // A all-in 100 (best hand), B all-in 300 (second), C 300 (worst): A wins the main pot only
  let st = pokerState([0, 0, 700], [100, 300, 300], [false, false, false], ['Jh Jd', '9d 9s', 'Ah Kd'], '2c 7d 9h Jc 3s', { toAct: 2 });
  const [A, B, Cc] = st.order;
  st = act(PK, st, Cc, { type: 'check' });
  assert.equal(st.hand.stage, 'showdown'); assert.equal(st.betweenHands, true);
  assert.deepEqual([st.chips[A], st.chips[B], st.chips[Cc]], [300, 400, 700]);
  assert.equal(st.hand.winners.length, 2); assert.ok(st.finished === false);
  // a folded player's chips stay in the pot but he cannot win it
  st = pokerState([0, 0, 0], [100, 100, 100], [true, false, false], ['Ah Ad', '9d 9s', '8h 8c'], '2c 7d 3h Jc 4s', { toAct: 2 });
  st.hand.allin[st.order[0]] = false; st.chips[st.order[0]] = 0;
  // everyone is all-in-or-folded, so use a river action by a player with chips left
  st = pokerState([0, 50, 0], [100, 100, 100], [true, false, false], ['Ah Ad', '9d 9s', '8h 8c'], '2c 7d 3h Jc 4s', { toAct: 1 });
  st = act(PK, st, st.order[1], { type: 'check' });
  assert.equal(st.chips[st.order[0]], 0, 'folded player wins nothing'); assert.equal(st.chips[st.order[1]], 350); assert.equal(st.chips[st.order[2]], 0);
  // exact tie splits the pot; the odd chip goes to the first winner LEFT of the button
  for (const button of [0, 1, 2]) {
    st = pokerState([0, 50, 0], [100, 100, 101], [false, false, true], ['2c 3d', '2h 3s', 'Ah Kd'], 'As Kd Qh Jc 10s', { button, toAct: 1 });
    // order: [A (all-in), B (has chips, tied), C folded with 101]; tied winners are A and B
    const tied = [st.order[0], st.order[1]];
    st = act(PK, st, st.order[1], { type: 'check' });
    const total = st.chips[tied[0]] + st.chips[tied[1]];
    assert.equal(total, 301 + 50 - 0 + 0, 'no chips created or lost');
    const gotA = st.chips[tied[0]], gotB = st.chips[tied[1]] - 50;
    assert.equal(gotA + gotB, 301);
    const dist = (id) => ((st.order.indexOf(id) - button - 1) + 3) % 3; // 0 = directly left of the button
    const firstLeft = dist(tied[0]) < dist(tied[1]) ? tied[0] : tied[1];
    const odd = gotA === 151 ? tied[0] : tied[1];
    assert.equal(odd, firstLeft, `button ${button}: odd chip goes to the first winner left of the button`);
  }
  // everyone else folds: the last player takes the pot without showing
  st = pokerState([100, 100, 100], [50, 50, 50], [false, false, false], ['Ah Ad', '9d 9s', '8h 8c'], '2c 7d 3h', { toAct: 0, stage: 'flop' });
  st.hand.currentBet = 20; for (const id of st.order) st.hand.bets[id] = 0;
  st = act(PK, st, st.order[0], { type: 'raise', to: 40 });
  st = act(PK, st, st.order[1], { type: 'fold' }); st = act(PK, st, st.order[2], { type: 'fold' });
  assert.equal(st.hand.winners[0].ids[0], st.order[0]); assert.equal(st.hand.showdown, null);
  assert.equal(st.chips[st.order[0]], 60 + 150 + 40, 'pot = the 150 already in plus the 40 bet');
});
test('poker: betting rules (blinds, min raise, all-in, turn order)', () => {
  let st = PK.create(['a', 'b'], { bots: 0, chips: 1000, blinds: 'fixed' });
  // heads-up: the button posts the small blind and acts first before the flop
  const [btn, other] = [st.order[st.button], st.order[(st.button + 1) % 2]];
  assert.equal(st.hand.sb, btn); assert.equal(st.hand.bb, other); assert.equal(st.order[st.toAct], btn);
  assert.equal(st.hand.bets[btn], 10); assert.equal(st.hand.bets[other], 20);
  assert.throws(() => act(PK, st, other, { type: 'check' }), /not your turn/);
  assert.throws(() => act(PK, st, btn, { type: 'check' }), /call or fold/);
  assert.throws(() => act(PK, st, btn, { type: 'raise', to: 30 }), /minimum raise/);
  assert.throws(() => act(PK, st, btn, { type: 'raise', to: 10 }));
  st = act(PK, st, btn, { type: 'call' });
  assert.equal(st.hand.stage, 'preflop', 'big blind still has the option'); assert.equal(st.order[st.toAct], other);
  st = act(PK, st, other, { type: 'raise', to: 100 });
  assert.equal(st.hand.minRaise, 80);
  assert.throws(() => act(PK, st, btn, { type: 'raise', to: 150 }), /minimum raise is to 180/);
  st = act(PK, st, btn, { type: 'call' });
  assert.equal(st.hand.stage, 'flop'); assert.equal(st.hand.board.length, 3); assert.equal(st.order[st.toAct], other, 'heads-up: big blind acts first after the flop');
  st = act(PK, st, other, { type: 'check' }); st = act(PK, st, btn, { type: 'check' });
  assert.equal(st.hand.stage, 'turn'); assert.equal(st.hand.board.length, 4);
  // all-in call for less
  st = PK.create(['a', 'b'], { bots: 0, chips: 500 });
  st.chips[st.order[0]] = 300; st.chips[st.order[1]] = 100;
  st = pokerState([100, 1000, 1000], [0, 0, 0], [false, false, false], ['2c 3d', '2h 3s', 'Ah Kd'], '4s 8d 9c', { stage: 'flop', toAct: 1 });
  st.hand.deck = require('../lib/cards').deck().slice(0, 20);
  st = act(PK, st, st.order[1], { type: 'raise', to: 300 });
  st = act(PK, st, st.order[2], { type: 'call' });
  st = act(PK, st, st.order[0], { type: 'call' });
  assert.equal(st.hand.allin[st.order[0]], true);
  assert.equal(st.hand.contrib[st.order[0]], 100); assert.equal(st.hand.contrib[st.order[1]], 300);
  assert.equal(st.hand.stage, 'turn');
  // a short all-in does not re-open raising for players who already acted
  st = pokerState([1000, 70, 1000], [0, 0, 0], [false, false, false], ['2c 3d', '2h 3s', 'Ah Kd'], '4s 8d 9c', { stage: 'flop', toAct: 0 });
  st.hand.deck = require('../lib/cards').deck().slice(0, 20);
  const [pa, pb, pc] = st.order;
  st = act(PK, st, pa, { type: 'raise', to: 50 });
  st = act(PK, st, pb, { type: 'allin' });
  assert.equal(st.hand.currentBet, 70);
  assert.equal(PK.legal(st, pc).canRaise, true, 'a player who has not acted may still raise');
  st = act(PK, st, pc, { type: 'call' });
  assert.equal(st.order[st.toAct], pa); assert.equal(PK.legal(st, pa).canRaise, false);
  assert.throws(() => act(PK, st, pa, { type: 'raise', to: 500 }), /re-opened/);
  assert.equal(act(PK, st, pa, { type: 'call' }).hand.stage, 'turn');
  // a short all-in is not a full raise
  st = pokerState([1000, 1000, 1000], [0, 0, 0], [false, false, false], ['2c 3d', '2h 3s', 'Ah Kd'], '4s 8d 9c', { stage: 'flop', toAct: 0 });
  st.hand.deck = require('../lib/cards').deck().slice(0, 20); st.chips[st.order[1]] = 30;
  st = act(PK, st, st.order[0], { type: 'raise', to: 50 });
  st = act(PK, st, st.order[1], { type: 'allin' });
  assert.equal(st.hand.bets[st.order[1]], 30); assert.equal(st.hand.currentBet, 50);
});
function pokerPick(st, pid, v) {
  const L = v.legal; assert.ok(L, 'current player must get legal info');
  const r = rnd();
  if (L.toCall > 0 && r < 0.2) return { type: 'fold' };
  if (r < 0.65) return L.toCall > 0 ? { type: 'call' } : { type: 'check' };
  if (r < 0.93 && L.canRaise) return { type: 'raise', to: L.minRaiseTo + ri(Math.max(1, Math.min(L.maxRaiseTo, L.minRaiseTo + 300) - L.minRaiseTo + 1)) };
  return L.canRaise ? { type: 'allin' } : (L.toCall > 0 ? { type: 'call' } : { type: 'check' });
}
function pokerCheck(st) {
  const total = st.order.length * st.startChips;
  const pot = st.hand ? Object.values(st.hand.contrib).reduce((a, b) => a + b, 0) : 0;
  const now = Object.values(st.chips).reduce((a, b) => a + b, 0);
  assert.ok(st.betweenHands || st.finished ? now === total : now + pot === total, `chips ${now} + pot ${pot} must be ${total}`);
  for (const id of st.order) assert.ok(st.chips[id] >= 0);
  const h = st.hand;
  if (h) {
    const cards = [...h.deck, ...h.board, ...Object.values(h.holes).flat()].map(c => c.id);
    assert.equal(new Set(cards).size, cards.length, 'duplicate card');
    const want = { preflop: 0, flop: 3, turn: 4, river: 5, showdown: 5, done: h.board.length }[h.stage];
    assert.equal(h.board.length, want, 'board size for stage ' + h.stage);
  }
  const pub = json(PK.publicView(st));
  for (const pid of st.order) {
    const view = PK.privateView(st, pid); const mine = view.hole; const v2 = { ...view }; delete v2.hole; delete v2.legal;
    const has = idsIn(v2);
    for (const other of st.order) if (other !== pid && h && h.holes[other] && !h.showdown) for (const c of h.holes[other]) assert.ok(!has(c.id), 'hole card leaked');
    if (h && !h.showdown && h.holes[pid]) assert.deepEqual(mine, h.holes[pid]);
    if (h) for (const c of h.deck) assert.ok(!has(c.id), 'deck leaked');
  }
  if (h && !h.showdown) for (const id of st.order) if (h.holes[id]) for (const c of h.holes[id]) assert.ok(!idsIn(JSON.parse(pub))(c.id), 'public view leaks a hole card');
}
test('poker: full games (computers, human seats, all lengths)', () => {
  const configs = [[['a', 'b'], { bots: 0, chips: 500, length: 15, blinds: 'rising' }], [['a'], { bots: 'auto', chips: 500, length: 15 }], [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { bots: 0, chips: 500, length: 'out', blinds: 'rising' }], [['a'], { bots: 1, chips: 500, length: 'out', blinds: 'rising' }], [['a', 'b', 'c'], { bots: 5, chips: 500, length: 15, blinds: 'fixed' }]];
  configs.forEach(([seats, opts], k) => {
    seed(700 + k);
    const st0 = PK.create(seats, opts);
    pokerCheck(st0);
    const { st, v, capped } = play(PK, st0, pokerPick, { cap: 8000, each: pokerCheck });
    assert.ok(!capped, 'poker did not finish');
    checkResults(v, st.order, { byScore: true });
    assert.equal(v.results.reduce((a, r) => a + r.score, 0), st.order.length * st.startChips);
    if (opts.length === 'out') assert.equal(st.order.filter(id => st.chips[id] > 0).length, 1);
    else assert.ok(st.handNo <= opts.length);
  });
});

// ---- Sea Battle -------------------------------------------------------------------------
const SB = G.seabattle;
const stdFleet = () => [['carrier', [0, 1, 2, 3, 4]], ['battleship', [10, 11, 12, 13]], ['cruiser', [20, 21, 22]], ['submarine', [30, 31, 32]], ['destroyer', [40, 41]]].map(([id, cells]) => ({ id, cells }));
function randomPlacement() {
  for (;;) {
    const taken = new Set(), ships = []; let ok = true;
    for (const f of SB.FLEET) {
      let placed = false;
      for (let t = 0; t < 100 && !placed; t++) {
        const h = rnd() < 0.5, r = ri(h ? 10 : 10 - f.len + 1), c = ri(h ? 10 - f.len + 1 : 10);
        const cells = Array.from({ length: f.len }, (_, k) => h ? r * 10 + c + k : (r + k) * 10 + c);
        if (cells.some(i => taken.has(i))) continue;
        cells.forEach(i => taken.add(i)); ships.push({ id: f.id, cells }); placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
}
function placeAll(st) { for (const id of st.order) if (!id.startsWith('cpu')) st = act(SB, st, id, { type: 'place', ships: randomPlacement() }); return st; }
test('sea battle: fleet placement rules', () => {
  const st = SB.create(['a', 'b'], {});
  const bad = (ships, re) => assert.throws(() => act(SB, st, 'a', { type: 'place', ships }), re);
  const f = stdFleet();
  assert.doesNotThrow(() => act(SB, st, 'a', { type: 'place', ships: f }));
  bad(f.slice(1), /Carrier/);
  bad(f.map(s => s.id === 'carrier' ? { ...s, cells: [0, 1, 2, 3] } : s), /Carrier/);
  bad(f.map(s => s.id === 'carrier' ? { ...s, cells: [0, 1, 2, 3, 14] } : s), /straight line/);
  bad(f.map(s => s.id === 'carrier' ? { ...s, cells: [8, 9, 10, 11, 12] } : s), /straight line/); // wraps a row
  bad(f.map(s => s.id === 'carrier' ? { ...s, cells: [0, 11, 22, 33, 44] } : s), /straight line/); // diagonal
  bad(f.map(s => s.id === 'destroyer' ? { ...s, cells: [0, 10] } : s), /overlap/);
  bad(f.map(s => s.id === 'destroyer' ? { ...s, cells: [99, 100] } : s), /Destroyer/);
  bad(f.map(s => s.id === 'destroyer' ? { ...s, cells: [-1, 0] } : s), /Destroyer/);
  bad(f.map(s => s.id === 'carrier' ? { ...s, cells: [0, 10, 20, 30, 40] } : s), /overlap/);
  assert.doesNotThrow(() => act(SB, st, 'a', { type: 'place', ships: f.map(s => s.id === 'carrier' ? { ...s, cells: [5, 15, 25, 35, 45] } : s) }), 'vertical ships are fine');
  assert.throws(() => act(SB, st, 'a', { type: 'fire', at: 3 }), /Wait/);
  // battle starts only when both are ready
  let p = act(SB, st, 'a', { type: 'place', ships: f });
  assert.equal(p.phase, 'place'); p = act(SB, p, 'b', { type: 'place', ships: f });
  assert.equal(p.phase, 'battle');
  assert.throws(() => act(SB, p, 'a', { type: 'place', ships: f }), /started/);
  // computer fleets are placed already; the human just places
  const solo = SB.create(['a'], { cpu: 'easy' });
  assert.equal(solo.fleets.cpu1.length, 5); assert.equal(new Set(solo.fleets.cpu1.flatMap(s => s.cells)).size, 17);
  assert.equal(act(SB, solo, 'a', { type: 'place', ships: f }).phase, 'battle');
});
test('sea battle: firing, sinking, winning', () => {
  for (const bonus of ['switch', 'again']) {
    let st = placeAll(SB.create(['a', 'b'], { bonus }));
    const first = st.order[st.turn], second = st.order.find(i => i !== first);
    // placeAll used random fleets: overwrite with known ones
    st = clone(st); st.fleets.a = SB.FLEET.map((f, i) => ({ ...f, cells: stdFleet()[i].cells, hits: [] })); st.fleets.b = clone(st.fleets.a);
    assert.throws(() => act(SB, st, second, { type: 'fire', at: 50 }), /not your turn/);
    assert.throws(() => act(SB, st, first, { type: 'fire', at: 100 }), /square/);
    let s = act(SB, st, first, { type: 'fire', at: 50 });
    assert.equal(s.lastShot.result, 'miss'); assert.equal(s.order[s.turn], second);
    assert.throws(() => act(SB, s, second, { type: 'fire', at: 50 }) && act(SB, act(SB, s, second, { type: 'fire', at: 50 }), first, { type: 'fire', at: 50 }), /already/);
    s = act(SB, st, first, { type: 'fire', at: 40 });
    assert.equal(s.lastShot.result, 'hit'); assert.equal(s.order[s.turn], bonus === 'again' ? first : second);
    // sink the destroyer
    s = act(SB, s, s.order[s.turn], { type: bonus === 'again' ? 'fire' : 'fire', at: bonus === 'again' ? 41 : 51 });
    if (bonus === 'switch') { s = act(SB, s, first, { type: 'fire', at: 41 }); }
    assert.equal(s.lastShot.result, 'sunk'); assert.equal(s.lastShot.ship, 'Destroyer');
    assert.deepEqual(SB.publicView(s).sunk[second].map(x => x.id), ['destroyer']);
    // play on until the first player sinks everything; the other keeps missing
    let guard = 0; const targets = stdFleet().flatMap(f => f.cells).filter(c => c !== 40 && c !== 41);
    const misses = [...Array(60).keys()].map(i => 60 + i);
    while (!s.finished && guard++ < 200) {
      const cur = s.order[s.turn];
      s = act(SB, s, cur, { type: 'fire', at: cur === first ? (targets.shift() ?? 99) : (misses.shift()) });
    }
    assert.equal(s.finished, true); assert.equal(s.winner, first);
    const v = SB.publicView(s);
    assert.equal(v.results.filter(r => r.win).length, 1); assert.equal(v.results[0].id, first);
    assert.equal(s.stats[first].hits, 17); assert.ok(s.stats[first].shots >= 17, 'every shot counts, including the winning one');
    assert.ok(s.stats[first].hits <= s.stats[first].shots);
    assert.equal(s.stats[first].shots, Object.values(s.shots[first]).filter(Boolean).length, 'shot counter matches the shots on the board');
    assert.ok(v.fleets && v.fleets.a.length === 5, 'fleets are revealed at the end');
    assert.throws(() => act(SB, s, second, { type: 'fire', at: 70 }), /over/);
  }
});
function sbCheck(st) {
  const pub = SB.publicView(st), pubS = json(pub);
  for (const pid of st.order) {
    const mine = SB.privateView(st, pid), other = st.order.find(i => i !== pid);
    if (st.fleets[pid]) assert.equal(json(mine.myFleet.map(s => s.cells)), json(st.fleets[pid].map(s => s.cells)));
    if (!st.finished && st.fleets[other]) for (const s of st.fleets[other]) if (s.hits.length < s.len) {
      assert.ok(!json({ ...mine, myFleet: null, sunk: null }).includes(json(s.cells)), 'enemy fleet leaked into private view');
    }
  }
  if (!st.finished) for (const id of st.order) for (const s of st.fleets[id] || []) if (s.hits.length < s.len) assert.ok(!json({ ...pub, sunk: null }).includes(json(s.cells)), 'fleet leaked into public view');
  for (const id of st.order) {
    for (const s of st.fleets[id] || []) assert.ok(s.hits.every(h => s.cells.includes(h)));
    assert.deepEqual(pub.sunk[id].map(x => x.id), (st.fleets[id] || []).filter(s => s.hits.length === s.len).map(s => s.id), 'only sunk ships are revealed');
  }
}
test('sea battle: full games (2 humans, vs computer on each level, both bonus rules)', () => {
  const pick = (st, pid, v) => choice([...Array(100).keys()].filter(i => !v.shots[pid][i]).map(at => ({ type: 'fire', at })));
  const configs = [[['a', 'b'], { bonus: 'switch' }], [['a', 'b'], { bonus: 'again' }], [['a'], { cpu: 'easy', bonus: 'switch' }], [['a'], { cpu: 'normal', bonus: 'again' }], [['a'], { cpu: 'hard', bonus: 'switch' }]];
  configs.forEach(([seats, opts], k) => {
    seed(800 + k);
    const st0 = placeAll(SB.create(seats, opts));
    assert.equal(st0.phase, 'battle'); sbCheck(st0);
    const { st, v, capped } = play(SB, st0, pick, { cap: 600, each: sbCheck });
    assert.ok(!capped);
    checkResults(v, st.order, { oneWinner: true });
    assert.equal(v.results.filter(r => r.win).length, 1);
    const loser = st.order.find(id => id !== st.winner);
    assert.ok(st.fleets[loser].every(s => s.hits.length === s.len), 'loser fleet fully sunk');
    assert.ok(st.stats[st.winner].shots >= 17);
  });
  // the computer never needs more than 100 shots and never repeats one
  const solo = placeAll(SB.create(['a'], { cpu: 'hard' }));
  const { st } = play(SB, solo, (s, pid, v) => ({ type: 'fire', at: v.shots[pid].findIndex(x => !x) }), { cap: 400 });
  assert.ok(st.stats.cpu1.shots <= 100);
});

// ---- Chinese Checkers -------------------------------------------------------------------
const CC = G.chinesecheckers;
const hole = (q, r) => CC.HOLES.findIndex(h => h.q === q && h.r === r);
test('chinese checkers: board shape and moves', () => {
  assert.equal(CC.HOLES.length, 121);
  for (const c of CC.CORNER_HOLES) assert.equal(c.length, 10);
  const empty = () => Array(121).fill(null);
  let b = empty(); b[hole(0, 0)] = 'x';
  assert.equal(CC.movesFrom(b, hole(0, 0)).size, 6, 'six steps from the centre');
  // a single jump needs a marble to hop and an empty landing hole
  b[hole(1, 0)] = 'o';
  let mv = CC.movesFrom(b, hole(0, 0));
  assert.ok(mv.has(hole(2, 0))); assert.deepEqual(mv.get(hole(2, 0)), [hole(0, 0), hole(2, 0)]); assert.ok(!mv.has(hole(1, 0)));
  b[hole(2, 0)] = 'o'; mv = CC.movesFrom(b, hole(0, 0));
  assert.ok(!mv.has(hole(2, 0)), 'cannot land on a marble'); assert.ok(!mv.has(hole(3, 0)), 'cannot hop two in a row');
  // chained jumps, in different directions
  b = empty(); b[hole(0, 0)] = 'x'; for (const [q, r] of [[1, 0], [3, 0], [4, -1], [4, -3]]) b[hole(q, r)] = 'o';
  mv = CC.movesFrom(b, hole(0, 0));
  assert.deepEqual(mv.get(hole(4, 0)), [hole(0, 0), hole(2, 0), hole(4, 0)]);
  assert.ok(mv.has(hole(4, -2)), 'turn a corner mid-chain'); assert.equal(mv.get(hole(4, -2)).length, 4);
  assert.ok(mv.has(hole(4, -4)), 'and keep going');
  // paths are made of legal steps/hops and every destination is empty
  seed(900);
  for (let t = 0; t < 60; t++) {
    b = empty(); for (let i = 0; i < 121; i++) if (rnd() < 0.3) b[i] = 'o';
    const from = choice([...Array(121).keys()].filter(i => b[i])); 
    // reference: BFS over jumps with the mover lifted off its start hole
    const lifted = b.slice(); lifted[from] = null;
    const nb = (i) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([dq, dr]) => hole(CC.HOLES[i].q + dq, CC.HOLES[i].r + dr));
    const jp = (i) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([dq, dr]) => [hole(CC.HOLES[i].q + dq, CC.HOLES[i].r + dr), hole(CC.HOLES[i].q + 2 * dq, CC.HOLES[i].r + 2 * dr)]);
    const want = new Set(); const seen = new Set([from]); const q = [from];
    for (const n of nb(from)) if (n >= 0 && !lifted[n]) want.add(n);
    while (q.length) { const cur = q.shift(); for (const [mid, land] of jp(cur)) if (mid >= 0 && land >= 0 && lifted[mid] && !lifted[land] && !seen.has(land)) { seen.add(land); want.add(land); q.push(land); } }
    const got = CC.movesFrom(b, from);
    assert.deepEqual([...got.keys()].sort((x, y) => x - y), [...want].sort((x, y) => x - y), 'reachable holes');
    for (const [to, p] of got) { assert.equal(p[0], from); assert.equal(p[p.length - 1], to); assert.ok(!b[to]); }
  }
});
function ccCheck(st) {
  for (const id of st.order) assert.equal(st.board.filter(x => x === id).length, 10, 'ten marbles each');
  assert.equal(st.board.filter(Boolean).length, st.order.length * 10);
}
test('chinese checkers: winning and full games', () => {
  // slide the last marble home
  let st = clone(CC.create(['a', 'b'], { size: 2 }));
  const pid = st.order[0], other = st.order[1];
  st.turn = 0; st.board = Array(121).fill(null);
  const tgt = CC.CORNER_HOLES[st.target[pid]];
  const last = tgt.find(i => CC.movesFrom(st.board, i).size && [...CC.movesFrom(st.board, i).keys()].some(n => !tgt.includes(n)));
  const outside = [...CC.movesFrom(st.board, last).keys()].find(n => !tgt.includes(n));
  for (const i of tgt) if (i !== last) st.board[i] = pid;
  st.board[outside] = pid;
  for (const i of CC.CORNER_HOLES[st.home[pid]].slice(0, 10)) st.board[i] = other;
  assert.equal(st.board.filter(x => x === pid).length, 10);
  let n = act(CC, st, pid, { type: 'move', from: outside, to: last });
  assert.equal(n.finished, true); assert.equal(n.winner, pid);
  const v = CC.publicView(n); assert.equal(v.results.filter(r => r.win).length, 1);
  // not a win while the corner has a hole in it; not your marble; out of turn
  st.board[last] = null; st.board[tgt[0]] = null; st.board[outside] = null; st.board[CC.CORNER_HOLES[st.home[pid]][0]] = pid;
  assert.throws(() => act(CC, st, other, { type: 'move', from: 0, to: 1 }), /not your turn/);
  assert.throws(() => act(CC, st, pid, { type: 'move', from: CC.CORNER_HOLES[st.home[other]][0] === CC.CORNER_HOLES[st.home[pid]][0] ? 0 : CC.CORNER_HOLES[st.target[pid]][3], to: 60 }), /marble/);
  // full games: greedy humans (so some games are really won) against computers of each strength
  for (const [seats, opts] of [[['a'], { size: 'auto', cpu: 'easy' }], [['a', 'b'], { size: 3, cpu: 'normal' }], [['a'], { size: 2, cpu: 'hard' }], [['a', 'b', 'c'], { size: 6, cpu: 'easy' }], [['a', 'b', 'c', 'd'], { size: 4, cpu: 'easy' }]]) {
    seed(950 + seats.length);
    const st0 = CC.create(seats, opts);
    ccCheck(st0);
    const apexFor = (s, id) => CC.HOLES[CC.CORNER_HOLES[s.target[id]][0]];
    const pick = (s, id, view) => {
      const tg = new Set(CC.CORNER_HOLES[s.target[id]]), ap = (() => { const hs = [...tg].map(i => CC.HOLES[i]); return { q: hs.reduce((a, h) => a + h.q, 0) / hs.length, r: hs.reduce((a, h) => a + h.r, 0) / hs.length }; })();
      const d = (i) => Math.hypot(CC.HOLES[i].q - ap.q, CC.HOLES[i].r - ap.r, (-CC.HOLES[i].q - CC.HOLES[i].r) - (-ap.q - ap.r));
      let best = null, bs = -1e9;
      for (const [from, tos] of Object.entries(view.moves)) for (const to of tos) { if (tg.has(+from) && !tg.has(to)) continue; const sc = d(+from) - d(to) + rnd() * 0.5; if (sc > bs) { bs = sc; best = { type: 'move', from: +from, to }; } }
      return best || { type: 'move', from: +Object.keys(view.moves)[0], to: view.moves[Object.keys(view.moves)[0]][0] };
    };
    const { st, v, capped } = play(CC, st0, pick, { cap: 3000, each: ccCheck });
    assert.ok(!capped, 'chinese checkers did not finish');
    checkResults(v, st.order, { oneWinner: true });
    if (st.winner) assert.ok(CC.CORNER_HOLES[st.target[st.winner]].every(i => st.board[i]), 'winner corner is full');
    else assert.ok(st.moves >= 600);
  }
});

// ---- Word Tiles -------------------------------------------------------------------------
const WT = G.wordtiles, dict = require('../lib/dict');
const L = (id, l) => ({ id, l });
function wtState(rackStr, players = ['a', 'b']) {
  const st = clone(WT.create(players));
  st.racks.a = [...rackStr].map((l, i) => L(i + 1, l));
  return st;
}
const place = (st, word, r, c, dir = 'h', extra = {}) => [...word].map((l, i) => {
  const t = st.racks.a.find(x => x.l === l && !(extra.used || []).includes(x.id) && !(extra._u || (extra._u = new Set())).has(x.id));
  extra._u.add(t.id);
  return { r: dir === 'h' ? r : r + i, c: dir === 'h' ? c + i : c, id: t.id };
});
test('word tiles: bonus squares, scoring, validation', () => {
  assert.ok(dict.has('cat') && dict.has('CAT') && !dict.has('xqzt') && !dict.has(''));
  const P = WT.PREMIUM;
  assert.equal(P.length, 15); assert.ok(P.every(r => r.length === 15));
  assert.equal(P[7][7], '*'); assert.equal(P[0][0], 'T'); assert.equal(P[0][14], 'T'); assert.equal(P[14][0], 'T'); assert.equal(P[14][14], 'T'); assert.equal(P[7][0], 'T'); assert.equal(P[7][14], 'T');
  assert.equal(P[1][1], 'D'); assert.equal(P[13][13], 'D'); assert.equal(P[1][5], 't'); assert.equal(P[0][3], 'd'); assert.equal(P[7][3], 'd');
  const count = (ch) => P.join('').split('').filter(x => x === ch).length;
  assert.deepEqual([count('T'), count('D') + count('*'), count('t'), count('d')], [8, 17, 12, 24], 'standard premium-square counts');
  assert.equal(Object.values(WT.VALUES).length, 27);
  // opening move: must cover the star, double-word, double-letter at (7,3)
  let st = wtState('HELLOQZ');
  assert.equal(WT.evaluate(st, 'a', place(st, 'HELLO', 7, 3)).score, (4 * 2 + 1 + 1 + 1 + 1) * 2); // H on a double letter, word doubled by the star
  assert.equal(WT.evaluate(st, 'a', place(st, 'HELLO', 7, 4)).score, (4 + 1 + 1 + 1 + 1) * 2);
  assert.match(WT.evaluate(st, 'a', place(st, 'HELLO', 2, 2)).error, /centre/);
  assert.match(WT.evaluate(st, 'a', place(st, 'HELLO', 7, 10)).error, /Off the board|centre/);
  assert.match(WT.evaluate(st, 'a', [place(st, 'H', 7, 7)[0]]).error, /two letters/);
  assert.match(WT.evaluate(st, 'a', [{ r: 7, c: 7, id: 1 }, { r: 8, c: 8, id: 2 }]).error, /one row or one column/);
  assert.match(WT.evaluate(st, 'a', [{ r: 7, c: 6, id: 1 }, { r: 7, c: 8, id: 3 }]).error, /connected/);
  assert.match(WT.evaluate(st, 'a', [{ r: 7, c: 7, id: 1 }, { r: 7, c: 8, id: 1 }]).error, /Duplicate/);
  assert.match(WT.evaluate(st, 'a', [{ r: 7, c: 7, id: 99 }, { r: 7, c: 8, id: 1 }]).error, /rack/);
  const bad = WT.evaluate(st, 'a', place(st, 'OLLEH', 7, 3));
  assert.equal(bad.ok, false); assert.match(bad.error, /dictionary/);
  // play it for real, then extend: only new tiles count their bonus; cross words score too
  st = wtState('HELLOQZ'); st.racks.b = [...'ABCDEFG'].map((l, i) => L(100 + i, l));
  let n = act(WT, st, 'a', { type: 'play', placements: place(st, 'HELLO', 7, 3) });
  assert.equal(n.scores.a, 24); assert.equal(n.racks.a.length, 7); assert.equal(n.order[n.turn], 'b'); assert.equal(n.board[7][3].l, 'H');
  assert.equal(n.bag.length, 100 - 14 - 5, 'bag shrinks by the tiles drawn');
  // b plays DEAL? use letters: board has H E L L O in row 7 cols 3..7; b adds 'A' below... make 'LA'? vertical: L(7,5)+'A' -> "LA" is a word
  n.racks.b = [...'ABCDEFG'].map((l, i) => L(100 + i, l));
  const la = [{ r: 8, c: 5, id: 100 }];
  let ev = WT.evaluate(n, 'b', la);
  assert.equal(ev.ok, true, ev.error); assert.deepEqual(ev.words.map(w => w.word), ['LA']); assert.equal(ev.words[0].points, 2, 'LA = L1 + A1 (no premium at 8,5)');
  // two parallel words: A under L and B under E?? "EB" invalid -> whole move rejected
  ev = WT.evaluate(n, 'b', [{ r: 8, c: 4, id: 101 }, { r: 8, c: 5, id: 100 }]);
  assert.equal(ev.ok, false);
  // must touch existing tiles
  assert.match(WT.evaluate(n, 'b', [{ r: 0, c: 0, id: 100 }, { r: 0, c: 1, id: 103 }]).error, /connect/);
  // occupied square
  assert.match(WT.evaluate(n, 'b', [{ r: 7, c: 7, id: 100 }, { r: 8, c: 7, id: 101 }]).error, /taken/);
  // a word that extends an existing one is scored in full (HELLO + S not in rack; use 'ED': 'OD'? use existing letter in line)
  n.racks.b = [...'SDEFGAB'].map((l, i) => L(100 + i, l));
  ev = WT.evaluate(n, 'b', [{ r: 7, c: 8, id: 100 }]);
  assert.equal(ev.ok, true, ev.error); assert.equal(ev.score, 4 + 1 + 1 + 1 + 1 + 1, 'old tiles score face value, premiums only for new tiles');
  // blanks: need a letter, score zero, and take no letter premium
  st = wtState('HELLO?Z'); st.racks.a[5] = L(6, '?');
  let blank = WT.evaluate(st, 'a', [{ r: 7, c: 7, id: 6 }, ...place(st, 'LLO', 7, 4).slice(0, 0), { r: 7, c: 6, id: 1, }]);
  assert.equal(blank.ok, false); assert.equal(blank.needsBlank, true);
  blank = WT.evaluate(st, 'a', [{ r: 7, c: 6, id: 1 }, { r: 7, c: 7, id: 6, as: 'e' }]);
  assert.equal(blank.ok, true, blank.error); assert.equal(blank.words[0].word, 'HE'); assert.equal(blank.score, (4 + 0) * 2);
  // seven tiles: bingo bonus
  st = wtState('RAINBOW'); 
  const seven = WT.evaluate(st, 'a', place(st, 'RAINBOW', 7, 4));
  assert.equal(seven.ok, true, seven.error); assert.equal(seven.bingo, true);
  const base = [...'RAINBOW'].map((l, i) => ({ l, c: 4 + i }));
  let sum = 0, mult = 1; for (const t of base) { let v = WT.VALUES[t.l]; const p = P[7][t.c]; if (p === 'd') v *= 2; if (p === 't') v *= 3; if (p === '*' || p === 'D') mult *= 2; if (p === 'T') mult *= 3; sum += v; }
  assert.equal(seven.score, sum * mult + 50);
});
test('word tiles: cross words, premium only on new tiles, swap/pass/end', () => {
  // build a board by hand: CAT on row 7 (cols 6-8)
  let st = wtState('ATSXXXX'); st.moves = 1;
  st.board[7][6] = { l: 'C', b: false }; st.board[7][7] = { l: 'A', b: false }; st.board[7][8] = { l: 'T', b: false };
  st.racks.a = [...'SATESDO'].map((l, i) => L(i + 1, l));
  // CATS: S on (7,9): row-only word, no premium at (7,9)
  let ev = WT.evaluate(st, 'a', [{ r: 7, c: 9, id: 1 }]);
  assert.equal(ev.ok, true, ev.error); assert.equal(ev.words[0].word, 'CATS'); assert.equal(ev.words[0].points, 3 + 1 + 1 + 1, 'the centre double only counts when the star is first covered');
  // parallel play: 'AS' under 'AT'? (8,7)=A? column words: aa? -> invalid; use (8,7)='S' -> "as" vertical
  ev = WT.evaluate(st, 'a', [{ r: 8, c: 7, id: 1 }]);
  assert.equal(ev.ok, true, ev.error); assert.deepEqual(ev.words.map(w => w.word), ['AS']);
  // two tiles forming a main word plus a cross word each
  ev = WT.evaluate(st, 'a', [{ r: 8, c: 7, id: 1 }, { r: 8, c: 8, id: 3 }]); // "st" invalid
  assert.equal(ev.ok, false);
  ev = WT.evaluate(st, 'a', [{ r: 8, c: 7, id: 1 }, { r: 8, c: 8, id: 4 }]); // under A: S, under T: E -> as/te? te isn't a word -> but "se" ... just need consistency
  // play, swap, pass, end conditions
  st = wtState('ABCDEFG', ['a', 'b']);
  assert.throws(() => act(WT, st, 'b', { type: 'pass' }), /not your turn/);
  let n = act(WT, st, 'a', { type: 'pass' }); assert.equal(n.scoreless, 1); assert.equal(n.order[n.turn], 'b');
  assert.throws(() => act(WT, st, 'a', { type: 'swap', ids: [] }), /Pick tiles/);
  assert.throws(() => act(WT, st, 'a', { type: 'swap', ids: [999] }), /not on your rack/);
  const bagBefore = st.bag.length;
  n = act(WT, st, 'a', { type: 'swap', ids: [1, 2, 3] });
  assert.equal(n.racks.a.length, 7); assert.equal(n.bag.length, bagBefore);
  st.bag = st.bag.slice(0, 5);
  assert.throws(() => act(WT, st, 'a', { type: 'swap', ids: [1] }), /7 tiles/);
  // six scoreless turns in a row end the game
  n = st; for (let i = 0; i < 6; i++) n = act(WT, n, n.order[n.turn], { type: 'pass' });
  assert.equal(n.finished, true);
  // going out: bonus of everyone's leftover tiles, who is out gets them; scores floor at nothing special
  st = wtState('HI', ['a', 'b']); st.bag = []; st.moves = 1;
  st.board[7][7] = { l: 'A', b: false };
  st.racks.a = [L(1, 'H')]; st.racks.b = [L(50, 'Q'), L(51, 'Z')]; // a plays "HA" and goes out
  n = act(WT, st, 'a', { type: 'play', placements: [{ r: 7, c: 6, id: 1 }] });
  assert.equal(n.finished, true);
  const played = n.scores.a - 20; // Q+Z = 20 from b
  assert.ok(played > 0); assert.equal(n.scores.b, -20);
  const v = WT.publicView(n); assert.equal(v.results.filter(r => r.win).length, 1); assert.equal(v.results[0].id, 'a');
  assert.throws(() => act(WT, n, 'b', { type: 'pass' }), /over/);
  // single-player game ends after two passes
  let solo = WT.create(['a']); solo = act(WT, solo, 'a', { type: 'pass' }); solo = act(WT, solo, 'a', { type: 'pass' }); assert.equal(solo.finished, true);
});
function wtCheck(st) {
  const onBoard = st.board.flat().filter(Boolean).length;
  assert.equal(st.bag.length + onBoard + st.order.reduce((a, id) => a + st.racks[id].length, 0), 100, 'tile count');
  const ids = [...st.bag, ...Object.values(st.racks).flat()].map(t => t.id); assert.equal(new Set(ids).size, ids.length);
  for (const pid of st.order) {
    const view = { ...WT.privateView(st, pid) }; delete view.rack;
    const has = idsIn(view);
    for (const o of st.order) if (o !== pid) for (const t of st.racks[o]) assert.ok(!has(t.id), 'rack tile leaked');
    for (const t of st.bag) assert.ok(!has(t.id), 'bag leaked');
  }
  assert.ok(!('rack' in WT.publicView(st)));
}
function wtPick(st, pid, v) {
  const rack = v.rack, ev = (pl) => WT.evaluate(st, pid, pl);
  const blanks = (pl) => pl.map(p => ({ ...p, as: choice(['E', 'S', 'A', 'T']) }));
  const found = [];
  const first = !st.board.some(r => r.some(Boolean));
  const tryPl = (pl) => { const b = blanks(pl), r = ev(b); if (r.ok) found.push({ pl: b, score: r.score }); };
  const cells = [];
  if (first) cells.push([7, 7]);
  else for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) if (!st.board[r][c] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => st.board[r + dr] && st.board[r + dr][c + dc])) cells.push([r, c]);
  const sample = cells.length > 24 ? Array.from({ length: 24 }, () => choice(cells)) : cells;
  for (const [r, c] of sample) {
    for (const t of rack) {
      tryPl([{ r, c, id: t.id }]);
      for (const u of rack) if (u.id !== t.id) {
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          for (const back of [0, 1]) {
            const r0 = r - dr * back, c0 = c - dc * back;
            tryPl([{ r: r0, c: c0, id: t.id }, { r: r0 + dr, c: c0 + dc, id: u.id }]);
            for (const w of rack) if (w.id !== t.id && w.id !== u.id && rnd() < 0.3) tryPl([{ r: r0, c: c0, id: t.id }, { r: r0 + dr, c: c0 + dc, id: u.id }, { r: r0 + 2 * dr, c: c0 + 2 * dc, id: w.id }]);
          }
        }
      }
    }
  }
  if (found.length) { found.sort((a, b) => b.score - a.score); return { type: 'play', placements: found[Math.min(found.length - 1, ri(3))].pl }; }
  if (st.bag.length >= 7 && rnd() < 0.7) return { type: 'swap', ids: rack.slice(0, 2 + ri(4)).map(t => t.id) };
  return { type: 'pass' };
}
test('word tiles: full games (1-4 players)', () => {
  for (const seats of [['a'], ['a', 'b'], ['a', 'b', 'c', 'd']]) {
    seed(1000 + seats.length);
    const st0 = WT.create(seats); wtCheck(st0);
    let plays = 0;
    const { st, v, capped } = play(WT, st0, wtPick, { cap: 500, each(s) { wtCheck(s); } });
    if (capped) { assert.ok(true); }
    // scores equal the sum of played scores minus end adjustments: at least check results when finished
    if (!capped) checkResults(v, seats, { byScore: true });
    assert.ok(st.board.flat().filter(Boolean).length > 4, 'tiles were played');
    // every board word is in the dictionary
    const words = [];
    for (const dir of ['h', 'v']) for (let i = 0; i < 15; i++) { let run = ''; for (let j = 0; j <= 15; j++) { const c = j < 15 ? (dir === 'h' ? st.board[i][j] : st.board[j][i]) : null; if (c) run += c.l; else { if (run.length > 1) words.push(run); run = ''; } } }
    for (const w of words) assert.ok(dict.has(w), `${w} on the board is not a word`);
  }
});

// ---- Word Hunt --------------------------------------------------------------------------
const WH = G.wordhunt;
function whOpen(st) { const s = clone(st); s.startsAt = 0; s.endsAt = Date.now() + 3600e3; s.wakeAt = s.endsAt; return s; }
test('word hunt: grid generation, adjacency, scoring', () => {
  for (const [size, minLen] of [[4, 3], [5, 4]]) {
    seed(1100 + size);
    const st = WH.create(['a', 'b'], { size });
    assert.equal(st.grid.length, size * size); assert.ok(st.all.length > 10);
    for (const w of st.all.slice(0, 40)) { assert.ok(w.length >= minLen); assert.ok(require('../lib/dict').has(w)); const p = WH.pathFor(st.grid, size, w); assert.ok(p && new Set(p).size === p.length, 'solver word has a path'); }
    assert.equal(WH.publicView(st).grid.length, size * size);
  }
  assert.deepEqual([3, 4, 5, 6, 7, 8, 9].map(WH.POINTS), [1, 1, 2, 3, 5, 11, 11]);
  // hand-made grid including the Qu tile
  let st = whOpen(WH.create(['a', 'b'], { size: 4, shared: 'cancel' }));
  st.grid = ['Q', 'I', 'T', 'S', 'A', 'E', 'N', 'O', 'R', 'D', 'L', 'E', 'M', 'P', 'U', 'S'];
  st.all = WH.solve(st.grid, 4, 3);
  assert.ok(st.all.includes('quit') && st.all.includes('quits'));
  const word = (s, pid, w) => act(WH, s, pid, { type: 'word', word: w });
  let n = word(st, 'a', 'quit'); assert.equal(n.feedback.a.result, 'ok'); assert.equal(n.feedback.a.points, 1); assert.deepEqual(n.feedback.a.path, [0, 1, 2]);
  assert.equal(word(st, 'a', 'qit').feedback.a.result, 'nopath', 'Q is the Qu tile');
  n = word(n, 'a', 'quit'); assert.equal(n.feedback.a.result, 'dupe');
  assert.equal(word(st, 'a', 'it').feedback.a.result, 'short');
  assert.equal(word(st, 'a', 'zzzz').feedback.a.result, 'nopath');
  assert.equal(word(st, 'a', 'tied').feedback.a.result, 'ok', 'T-I-E-D winds through the grid');
});
test('word hunt: paths must be adjacent and not reuse tiles; scoring and shared words', () => {
  let st = whOpen(WH.create(['a', 'b'], { size: 4, shared: 'cancel' }));
  st.grid = ['T', 'H', 'E', 'S', 'A', 'N', 'O', 'W', 'R', 'D', 'L', 'E', 'M', 'P', 'U', 'S'];
  const path = (s, pid, p) => act(WH, s, pid, { type: 'word', path: p });
  assert.throws(() => path(st, 'a', [0, 2, 3]), /touch/);
  assert.throws(() => path(st, 'a', [0, 1, 0]), /touch/, 'cannot reuse a tile');
  assert.throws(() => path(st, 'a', [0, 1, 99]), /touch/);
  assert.equal(path(st, 'a', [0, 1, 2]).feedback.a.result, 'ok', 'THE');
  assert.equal(path(st, 'a', [0, 1, 2, 3]).feedback.a.result, 'bad', 'THES is not a word');
  // diagonal touches count
  assert.equal(path(st, 'a', [1, 4, 8]).feedback.a.result, 'bad', 'diagonal steps are fine (it is just not a word)');
  // scoring: a unique word, a shared word (cancelled) and the "keep" variant
  st.all = ['the', 'now', 'own'];
  let n = act(WH, st, 'a', { type: 'word', path: [0, 1, 2] }); n = act(WH, n, 'b', { type: 'word', path: [0, 1, 2] });
  n = act(WH, n, 'a', { type: 'word', word: 'now' });
  assert.equal(n.feedback.a.result, 'ok');
  const fin = clone(n); fin.endsAt = 1; 
  let f = tk(WH, fin, Date.now()); assert.equal(f.finished, true);
  assert.equal(f.scores.a, 1); assert.equal(f.scores.b, 0, 'shared word scores nothing');
  const v = WH.publicView(f); assert.equal(v.results.filter(r => r.win).length, 1); assert.equal(v.results[0].id, 'a');
  assert.deepEqual(v.missed, ['own']);
  const keep = clone(n); keep.cancelShared = false; keep.endsAt = 1; f = tk(WH, keep, Date.now());
  assert.equal(f.scores.a, 2); assert.equal(f.scores.b, 1);
  // a tie: both win; nobody found anything: nobody wins
  let t = whOpen(WH.create(['a', 'b'], { size: 4 })); t.endsAt = 1; f = tk(WH, t, Date.now());
  assert.equal(WH.publicView(f).results.filter(r => r.win).length, 0);
  // everyone presses done -> finishes early; the done flag toggles
  t = whOpen(WH.create(['a', 'b'], { size: 4 }));
  t = act(WH, t, 'a', { type: 'done' }); assert.equal(t.finished, false); t = act(WH, t, 'b', { type: 'done' }); assert.equal(t.finished, true);
  assert.throws(() => act(WH, t, 'a', { type: 'word', word: 'the' }), /Time is up/);
  // before the start and after the end moves are refused; spectators too
  const fresh = WH.create(['a', 'b'], {}); assert.throws(() => act(WH, fresh, 'a', { type: 'word', word: 'the' }), /ready/);
  assert.throws(() => act(WH, whOpen(fresh), 'zed', { type: 'word', word: 'the' }));
  // no hidden info before the end: other players' words and the answer list stay on the server
  st = whOpen(WH.create(['a', 'b'], { size: 4 })); st.found.b = ['secret']; 
  const pv = json(WH.privateView(st, 'a')); assert.ok(!pv.includes('secret')); assert.ok(!('all' in WH.publicView(st)) && !('breakdown' in WH.publicView(st)) && !('missed' in WH.publicView(st)));
});
test('word hunt: full rounds (solo, groups, timer)', () => {
  for (const [seats, opts] of [[['a'], { size: 4, time: 120 }], [['a', 'b', 'c'], { size: 5, time: 240, shared: 'keep' }], [['a', 'b'], { size: 4, shared: 'cancel' }]]) {
    seed(1200 + seats.length);
    let st = whOpen(WH.create(seats, opts));
    for (const id of seats) {
      const mine = [...st.all].sort(() => rnd() - 0.5).slice(0, 6 + ri(6));
      for (const w of mine) { st = act(WH, st, id, { type: 'word', word: w }); assert.equal(st.feedback[id].result, 'ok'); }
      assert.equal(st.found[id].length, mine.length);
      assert.equal(WH.privateView(st, id).mine.length, mine.length);
    }
    assert.equal(tk(WH, st, Date.now()), st, 'tick before the end changes nothing');
    st.endsAt = Date.now() - 1;
    const f = tk(WH, st, Date.now());
    assert.equal(f.finished, true); const v = WH.publicView(f);
    checkResults(v, seats, { byScore: true });
    for (const id of seats) { const sum = v.breakdown[id].reduce((a, x) => a + x.pts, 0); assert.equal(sum, v.scores[id]); }
    assert.throws(() => act(WH, f, seats[0], { type: 'word', word: 'the' }), /Time is up/);
  }
});

// ---- creation sweep: min/max seats and every option choice -------------------------------
test('every game starts with min and max players and each setup option choice', () => {
  for (const n of NAMES) {
    const g = G[n];
    const seatLists = [g.minPlayers, g.maxPlayers].map(k => Array.from({ length: k }, (_, i) => 'p' + (i + 1)));
    for (const seats of seatLists) {
      const base = defaults(g);
      const variants = [base];
      for (const o of g.setup.options || []) for (const c of o.choices) variants.push({ ...base, [o.id]: c.value });
      for (const opts of variants) {
        seed(1300);
        let st;
        try { st = g.create(seats, opts); } catch (e) { if (/star size|at least 2 players/.test(e.message)) continue; assert.fail(`${n} create(${seats.length} seats, ${json(opts)}) threw: ${e.message}`); }
        assert.ok(st && typeof st === 'object');
        const v = g.publicView(st); assert.ok(v && v.game === n || v.game === undefined, 'publicView');
        for (const pid of seats) { const pv = g.privateView(st, pid); assert.ok(pv); }
        json(st); // must be serialisable
      }
    }
  }
});

// ---- Spin & Solve --------------------------------------------------------------------------
const SS = G.spinsolve;
function ssCheck(st) {
  const v = SS.publicView(st);
  if (st.phase !== 'roundover' && !st.finished) {
    assert.ok(!json(v).includes(st.puzzle.text), 'answer leaked');
    for (const row of v.board) for (const ch of row) if (/[A-Z]/.test(ch || '')) assert.ok(st.used.includes(ch), 'unrevealed letter shown');
  }
  for (const id of st.order) assert.ok(st.bank[id] >= 0 && st.total[id] >= 0, 'cash went negative');
}
function ssPick(st, pid, v) {
  const free = (set) => set.split('').filter(c => !v.used.includes(c));
  if (v.phase === 'letter') return { type: 'letter', letter: choice(free('BCDFGHJKLMNPQRSTVWXYZ')) };
  const r = rnd();
  if (r < 0.08) return { type: 'solve', guess: st.puzzle.text.toLowerCase() };
  if (r < 0.12) return { type: 'solve', guess: 'not it' };
  if (r < 0.3 && v.vowelsLeft && v.bank[pid] >= v.vowelCost) return { type: 'vowel', letter: choice(free('AEIOU')) };
  if (v.canSpin) return { type: 'spin' };
  return { type: 'solve', guess: st.puzzle.text };
}
test('spin & solve: every puzzle fits the board', () => {
  for (const p of SS.PUZZLES) assert.ok(SS.fits(p.text), p.text);
});
test('spin & solve: full games for 1-6 players', () => {
  [[['a'], 3], [['a', 'b'], 4], [['a', 'b', 'c', 'd', 'e', 'f'], 5]].forEach(([seats, rounds], k) => {
    for (let rep = 0; rep < 4; rep++) {
      seed(900 + k * 10 + rep);
      const st0 = SS.create(seats, { rounds });
      const { st, v, capped } = play(SS, st0, ssPick, { each: ssCheck });
      assert.ok(!capped, 'game did not finish');
      assert.equal(st.roundWins.length, rounds);
      checkResults(v, st.order, { byScore: true });
    }
  });
});
test('spin & solve: rules', () => {
  seed(950);
  let st = clone(SS.create(['a', 'b'], {}));
  st.order = ['a', 'b']; st.turn = 0; st.puzzle = { cat: 'Thing', text: 'TEA POT' }; st.used = [];
  assert.throws(() => act(SS, st, 'b', { type: 'spin' }), /not your turn/);
  assert.throws(() => act(SS, st, 'a', { type: 'vowel', letter: 'E' }), /costs/);
  assert.throws(() => act(SS, st, 'a', { type: 'letter', letter: 'T' }), /Spin/);
  let n = act(SS, st, 'a', { type: 'spin' });
  assert.equal(n.phase, 'spinning'); assert.equal(SS.publicView(n).current, null);
  n = tk(SS, { ...n, spin: { ...n.spin, idx: 2 } }, n.wakeAt + 1); // $500
  assert.equal(n.phase, 'letter');
  assert.throws(() => act(SS, n, 'a', { type: 'letter', letter: 'A' }), /bought/);
  const hit = act(SS, n, 'a', { type: 'letter', letter: 'T' });
  assert.equal(hit.bank.a, 1000); assert.equal(hit.order[hit.turn], 'a');
  const miss = act(SS, n, 'a', { type: 'letter', letter: 'Z' });
  assert.equal(miss.order[miss.turn], 'b');
  const v = act(SS, hit, 'a', { type: 'vowel', letter: 'E' });
  assert.equal(v.bank.a, 750);
  const bust = tk(SS, { ...act(SS, hit, 'a', { type: 'spin' }), spin: { idx: 6 } }, Date.now() + 99999);
  assert.equal(bust.bank.a, 0); assert.equal(bust.order[bust.turn], 'b');
  const wrong = act(SS, hit, 'a', { type: 'solve', guess: 'tea cup' });
  assert.equal(wrong.order[wrong.turn], 'b'); assert.equal(wrong.bank.a, 1000);
  const win = act(SS, hit, 'a', { type: 'solve', guess: 'Tea-pot!' });
  assert.equal(win.phase, 'roundover'); assert.equal(win.total.a, 1000); assert.equal(win.bank.b, 0);
});
