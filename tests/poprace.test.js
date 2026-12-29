'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const pr = require('../games/poprace');

function playOut(seats, opts) {
  let st = pr.create(seats, opts), n = 0;
  while (!st.finished && n++ < 20000) {
    const cur = st.order[st.turn];
    if (st.phase === 'roll') st = pr.action(st, cur, { type: 'roll' });
    else st = pr.action(st, cur, { type: 'move', pawn: st.legal[Math.floor(Math.random() * st.legal.length)].pawn });
    for (const id of st.order) for (const p of st.pawns[id]) assert.ok(p >= -1 && p <= 43);
  }
  return st;
}

test('poprace: random games finish with a winner (2, 3, 4 players)', () => {
  for (const seats of [['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]) {
    const st = playOut(seats, { bots: 0 });
    assert.ok(st.finished && st.winner);
    assert.ok(st.pawns[st.winner].every(p => p >= 40));
    assert.equal(new Set(st.pawns[st.winner]).size, 4);
    const v = pr.publicView(st);
    assert.equal(v.results[0].id, st.winner);
  }
});

test('poprace: computer players finish a game on their own via tick', () => {
  let st = pr.create(['a'], { bots: 2, exit: 'any' });
  st = { ...st, order: ['cpu1', 'cpu2', 'a'] , turn: 0 };
  st.pawns = { a: [-1, -1, -1, -1], cpu1: [-1, -1, -1, -1], cpu2: [-1, -1, -1, -1] };
  let n = 0;
  while (!st.finished && n++ < 20000) {
    const cur = st.order[st.turn];
    if (cur === 'a') st = st.phase === 'roll' ? pr.action(st, 'a', { type: 'roll' }) : pr.action(st, 'a', { type: 'move', pawn: st.legal[0].pawn });
    else st = pr.tick(st);
  }
  assert.ok(st.finished);
});

function base(order = ['a', 'b']) {
  const st = pr.create(order, { bots: 0 });
  st.order = order; st.turn = 0; st.phase = 'roll';
  return st;
}
test('poprace: needs a 6 to leave home; any-roll option', () => {
  const st = base();
  for (let r = 1; r <= 5; r++) assert.equal(pr.legalMoves(st, 'a', r).length, 0);
  assert.ok(pr.legalMoves(st, 'a', 6).length >= 1);
  st.exit = 'any';
  assert.ok(pr.legalMoves(st, 'a', 3).length >= 1);
});

test('poprace: landing on a rival bumps them home; own pawns block', () => {
  const st = base();
  // a is slot 0, b is slot 2 (two players): b progress 0 sits on ring cell 20
  st.pawns.a = [15, 3, -1, -1];
  st.pawns.b = [0, -1, -1, -1];
  st.pawns.a[0] = 15;
  const m = pr.legalMoves(st, 'a', 5).find(x => x.pawn === 0);
  assert.equal(m.to, 20);
  assert.deepEqual(m.bump && [m.bump.pid, m.bump.pawn], ['b', 0]);
  // own pawn blocks
  st.pawns.a = [10, 13, -1, -1];
  assert.ok(!pr.legalMoves(st, 'a', 3).some(x => x.pawn === 0));
});

test('poprace: finish lane needs exact roll; a 6 rolls again', () => {
  const st = base();
  st.pawns.a = [41, 43, 42, 38];
  assert.equal(pr.legalMoves(st, 'a', 6).length, 0);
  st.pawns.a = [38, 43, 42, 41];
  const moves = pr.legalMoves(st, 'a', 2);
  assert.equal(moves.length, 1); assert.equal(moves[0].to, 40);
  // 6 then a move keeps the turn
  let s = base(); s.pawns.a = [10, 20, -1, -1]; s.phase = 'move'; s.roll = 6;
  s.legal = pr.legalMoves(s, 'a', 6);
  const s2 = pr.action(s, 'a', { type: 'move', pawn: 0 });
  assert.equal(s2.order[s2.turn], 'a'); assert.equal(s2.phase, 'roll');
  // non-6 passes the turn
  s = base(); s.pawns.a = [10, 20, -1, -1]; s.phase = 'move'; s.roll = 3;
  s.legal = pr.legalMoves(s, 'a', 3);
  assert.equal(pr.action(s, 'a', { type: 'move', pawn: 0 }).order[1], 'b');
});

test('poprace: turn order and watcher guards; no mutation', () => {
  const st = base();
  assert.throws(() => pr.action(st, 'b', { type: 'roll' }), /not your turn/);
  assert.throws(() => pr.action(st, 'z', { type: 'roll' }), /watching/);
  const copy = JSON.stringify(st);
  pr.action(st, 'a', { type: 'roll' });
  assert.equal(JSON.stringify(st), copy);
});
