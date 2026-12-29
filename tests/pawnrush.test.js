// Rules tests for Pawn Rush. Run with: node --test tests/pawnrush.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../games/pawnrush');
const { START, LANE, HOME, DECK } = g.constants;
const isBot = (id) => /^cpu\d+$/.test(id);
const json = (x) => JSON.stringify(x);

// A 2-player state with set pawns: a (side 0, enters at 4) and b (side 2 by default, enters at 34).
function mk(a, b, card, { sb = 2, phase = 'move' } = {}) {
  const st = g.create(['a', 'b'], { size: 2 });
  return { ...st, order: ['a', 'b'], bots: [], sector: { a: 0, b: sb }, pawns: { a, b }, turn: 0, phase, card, deck: st.deck.slice(), discard: [], wakeAt: null };
}
const S = START;
function play(st, mvPred) {
  const mv = g.publicView(st).moves.findIndex(mvPred);
  assert.ok(mv >= 0, 'expected move not offered: ' + json(g.publicView(st).moves));
  return g.action(st, 'a', { type: 'move', i: mv });
}
const movesOf = (st) => g.publicView(st).moves || [];

test('deck has the expected cards', () => {
  const st = g.create(['a', 'b'], {});
  assert.equal(st.deck.length, Object.values(DECK).reduce((x, y) => x + y, 0));
  for (const c of ['1', '2', '3', '4', '5', '7', '8', '10', '11', '12', 'B']) assert.ok(st.deck.includes(c), c);
  assert.deepEqual(st.pawns[st.order[0]], [S, S, S, S]);
});

test('landing on a rival bumps it to Start', () => {
  let st = mk([10, S, S, S], [13, S, S, S], '3');
  st = play(st, m => m.k === 'fwd' && m.p === 0);
  assert.equal(st.pawns.a[0], 13);
  assert.equal(st.pawns.b[0], S);
  assert.deepEqual(st.last.fx.bump.map(b => b.pid), ['b']);
});

test('cannot land on your own pawn', () => {
  const st = mk([10, 13, S, S], [S, S, S, S], '3');
  assert.ok(!movesOf(st).some(m => m.k === 'fwd' && m.p === 0));
  assert.ok(movesOf(st).some(m => m.k === 'fwd' && m.p === 1));
});

test('leaving Start: 1 and 2 enter on your entry square (2 draws again)', () => {
  let st = mk([S, S, S, S], [4, S, S, S], '2');
  st = play(st, m => m.k === 'out');
  assert.equal(st.pawns.a[0], 4);
  assert.equal(st.pawns.b[0], S, 'a rival waiting on the entry square is bumped');
  assert.equal(st.order[st.turn], 'a', 'a 2 gives another draw');
  assert.equal(st.phase, 'draw');
  assert.ok(!movesOf(mk([4, S, S, S], [S, S, S, S], '1')).some(m => m.k === 'out'), 'own pawn on entry blocks leaving');
  const one = play(mk([S, S, S, S], [S, S, S, S], '1'), m => m.k === 'out');
  assert.equal(one.order[one.turn], 'b');
});

test('slides move you to the far end and bump everyone on them (not your own colour)', () => {
  // side 1's slide is squares 20..22
  let st = mk([18, S, 21, S], [22, S, S, S], '2', { sb: 1 });
  st = play(st, m => m.k === 'fwd' && m.p === 0);
  assert.equal(st.pawns.a[0], 22, 'slid to the tail');
  assert.equal(st.pawns.b[0], S, 'rival on the slide bumped');
  assert.equal(st.pawns.a[2], S, 'own pawn on the slide bumped too');
  assert.ok(st.last.fx.slide);
  // your own colour does not slide
  const own = play(mk([S, S, S, S], [18, S, S, S], '2', { sb: 1 }), () => true);
  assert.ok(own.phase);
  const b = { ...mk([S, S, S, S], [18, S, S, S], '2', { sb: 1 }), turn: 1 };
  const r = g.action(b, 'b', { type: 'move', i: g.privateView(b, 'b').moves.findIndex(m => m.k === 'fwd') });
  assert.equal(r.pawns.b[0], 20, 'own-colour slide is just a square');
});

test('exact count to reach Home, via the Safety lane', () => {
  // side 0 exits the track after square 2
  let st = mk([2, S, S, S], [S, S, S, S], '3');
  st = play(st, m => m.k === 'fwd');
  assert.equal(st.pawns.a[0], LANE + 2);
  assert.ok(movesOf(mk([LANE + 2, S, S, S], [S, S, S, S], '3')).some(m => m.k === 'fwd' && m.to === HOME));
  assert.equal(movesOf(mk([LANE + 2, S, S, S], [S, S, S, S], '5')).length, 0, 'overshooting is not allowed');
  assert.equal(movesOf(mk([LANE + 4, S, S, S], [S, S, S, S], '3')).length, 0);
  const h = play(mk([LANE + 4, S, S, S], [S, S, S, S], '1'), m => m.k === 'fwd');
  assert.equal(h.pawns.a[0], HOME);
  // rivals cannot be hit in the lane, and safe pawns do not block the track
  assert.ok(!movesOf(mk([S, S, S, S], [LANE + 1, S, S, S], 'B')).some(m => m.k === 'bump'));
});

test('4 moves backward (also from your entry square), never in the lane or Start', () => {
  let st = play(mk([10, S, S, S], [S, S, S, S], '4'), m => m.k === 'back');
  assert.equal(st.pawns.a[0], 6);
  st = play(mk([2, LANE + 1, S, S], [S, S, S, S], '4'), m => m.k === 'back');
  assert.equal(st.pawns.a[0], 58);
  assert.equal(movesOf(mk([LANE + 1, S, S, S], [S, S, S, S], '4')).length, 0);
  // moving back onto a rival bumps it
  const b = play(mk([10, S, S, S], [6, S, S, S], '4'), m => m.k === 'back');
  assert.equal(b.pawns.b[0], S);
});

test('10 may go forward 10 or back 1', () => {
  const ms = movesOf(mk([10, S, S, S], [S, S, S, S], '10'));
  assert.deepEqual(ms.map(m => [m.k, m.n]).sort(), [['back', 1], ['fwd', 10]]);
});

test('7 can be split between two pawns', () => {
  let st = mk([10, 20, S, S], [S, S, S, S], '7');
  const ms = movesOf(st);
  assert.ok(ms.some(m => m.k === 'fwd' && m.n === 7));
  assert.equal(ms.filter(m => m.k === 'split').length, 6, 'splits 1+6 .. 6+1');
  st = play(st, m => m.k === 'split' && m.a.n === 3 && m.b.n === 4);
  assert.deepEqual([st.pawns.a[0], st.pawns.a[1]], [13, 24]);
  // a split part can bump too
  const t = play(mk([10, 20, S, S], [13, S, S, S], '7'), m => m.k === 'split' && m.a.n === 3);
  assert.equal(t.pawns.b[0], S);
  // one pawn alone cannot split
  assert.ok(!movesOf(mk([10, S, S, S], [S, S, S, S], '7')).some(m => m.k === 'split'));
});

test('11 swaps with a rival on the track', () => {
  const st = play(mk([10, S, S, S], [30, LANE + 1, S, S], '11'), m => m.k === 'swap' && m.ti === 0);
  assert.equal(st.pawns.a[0], 30);
  assert.equal(st.pawns.b[0], 10);
  const ms = movesOf(mk([10, S, S, S], [30, LANE + 1, S, S], '11'));
  assert.ok(!ms.some(m => m.k === 'swap' && m.ti === 1), 'no swapping with pawns in a Safety lane');
  assert.ok(ms.some(m => m.k === 'fwd' && m.n === 11));
});

test('the Bump card replaces a rival from a pawn in Start', () => {
  const st = play(mk([S, 8, S, S], [30, S, S, S], 'B'), m => m.k === 'bump');
  assert.equal(st.pawns.a[0], 30);
  assert.equal(st.pawns.b[0], S);
  assert.equal(movesOf(mk([8, 9, 10, 11], [30, S, S, S], 'B')).length, 0, 'needs a pawn in Start');
  assert.equal(movesOf(mk([S, S, S, S], [S, S, S, S], 'B')).length, 0, 'needs a rival on the track');
});

test('no legal move passes the turn', () => {
  let st = mk([S, S, S, S], [S, S, S, S], '5', { phase: 'draw' });
  st.deck = ['5'];
  st = g.action(st, 'a', { type: 'draw' });
  assert.equal(st.phase, 'pass');
  assert.ok(st.wakeAt);
  st = g.tick(st);
  assert.equal(st.order[st.turn], 'b');
  assert.equal(st.phase, 'draw');
});

test('four pawns Home wins', () => {
  let st = mk([HOME, HOME, HOME, LANE + 4], [S, S, S, S], '1');
  st = play(st, m => m.k === 'fwd');
  assert.ok(st.finished);
  assert.equal(st.winner, 'a');
  const v = g.publicView(st);
  assert.equal(v.results[0].id, 'a');
  assert.equal(v.results.length, 2);
});

test('rejected actions do not mutate state; wrong player and phase are refused', () => {
  const st = mk([10, S, S, S], [S, S, S, S], '3');
  const snap = json(st);
  assert.throws(() => g.action(st, 'b', { type: 'move', i: 0 }));
  assert.throws(() => g.action(st, 'a', { type: 'draw' }));
  assert.throws(() => g.action(st, 'a', { type: 'move', i: 99 }));
  assert.equal(json(st), snap);
  assert.equal(g.privateView(st, 'b').you, 'b');
});

function fullGame(humans, size) {
  const seats = Array.from({ length: humans }, (_, i) => 'p' + (i + 1));
  let st = g.create(seats, { size, cpu: 'normal' });
  for (let step = 0; step < 20000; step++) {
    const v = g.publicView(st);
    if (v.finished) return { st, v, step };
    const cur = v.current;
    if (!isBot(cur) && st.phase !== 'pass') {
      if (st.phase === 'draw') st = g.action(st, cur, { type: 'draw' });
      else { const ms = g.privateView(st, cur).moves; assert.ok(ms.length); st = g.action(st, cur, { type: 'move', i: Math.floor(Math.random() * ms.length) }); }
    } else { assert.ok(st.wakeAt != null, 'stuck with nothing scheduled'); st = g.tick(st); }
    for (const id of st.order) assert.equal(st.pawns[id].length, 4);
    const seen = new Set();
    for (const id of st.order) for (const p of st.pawns[id]) if (p >= 0 && p < 60) { assert.ok(!seen.has(p), 'two pawns share a square'); seen.add(p); }
  }
  throw new Error('game did not finish');
}
test('random full games finish (2, 3 and 4 players, humans and computers)', () => {
  for (const [h, size] of [[2, 2], [3, 3], [4, 4], [1, 'auto'], [1, 4], [2, 4]]) {
    for (let k = 0; k < 4; k++) {
      const { v } = fullGame(h, size);
      assert.ok(v.winner || v.results, 'has a result');
      assert.equal(v.results.filter(r => r.win).length, v.winner ? 1 : 0);
    }
  }
});
test('computer-only games finish', () => {
  for (let k = 0; k < 5; k++) {
    
    assert.ok(fullGame(1, 3).v.finished);
  }
});

test('pacing: a drawn card and a move are each held for the TV before the next step', () => {
  const st = mk([0, S, S, S], [S, S, S, S], '3', { phase: 'draw' });
  const d = g.action({ ...st, deck: ['3', ...st.deck] }, 'a', { type: 'draw' });
  assert.ok(d.last.anim >= 1500, 'card show time');
  assert.ok(g.publicView(d).hold >= 1000);
  const st2 = mk([0, S, S, S], [S, S, S, S], '3');
  const after = play(st2, (m) => m.k === 'fwd');
  assert.ok(after.last.anim >= 3 * 300 + 1500, 'three hops and a pause');
});
