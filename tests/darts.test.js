'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../games/darts');

const zero = () => [0, 0];
const at = (st, pid, n, ring) => { const [x, y] = D.spotFor(n, ring); return D.action({ ...st, busyUntil: 0 }, pid, { type: 'throw', x, y, vx: 0, vy: -2.2 }, zero); };

test('board scoring', () => {
  assert.equal(D.scoreAt(0, 0).label, 'Bull');
  assert.equal(D.scoreAt(0, 10).pts, 25);
  assert.equal(D.scoreAt(0, 103).label, 'T20');
  assert.equal(D.scoreAt(...D.spotFor(16, 'D')).label, 'D16');
  assert.equal(D.scoreAt(...D.spotFor(3, 'S')).pts, 3);
  assert.equal(D.scoreAt(0, 200).label, 'Miss');
  assert.equal(D.scoreAt(150, 0).n, 6);
});

test('a straight medium flick lands on the aim; soft drops, hard rises', () => {
  const [x, y] = D.landing(10, 20, 0, -2.2, [0, 0]);
  assert.equal(x, 10); assert.equal(y, 20);
  assert.ok(D.landing(0, 0, 0, -1, [0, 0])[1] < -20);
  assert.ok(D.landing(0, 0, 0, -4, [0, 0])[1] > 20);
  assert.ok(D.landing(0, 0, 1, -2.2, [0, 0])[0] > 10);
});

test('501: bust below zero, on 1, or on zero without a double; checkout on a double or bull', () => {
  let st = D.create(['a', 'b']);
  st.scores.a = 40;
  st = at(st, 'a', 20, 'T');
  assert.equal(st.scores.a, 40); assert.equal(st.order[st.turn], 'b', 'bust ends the turn'); assert.ok(st.lastTurn.bust);
  st = at(st, 'b', 20, 'S'); st = at(st, 'b', 20, 'S'); st = at(st, 'b', 20, 'S');
  assert.equal(st.scores.b, 441);
  st.scores.a = 21; st = at(st, 'a', 20, 'S');
  assert.equal(st.scores.a, 21, 'leaving 1 is a bust');
  st = at(st, 'b', 1, 'S'); st = at(st, 'b', 1, 'S'); st = at(st, 'b', 1, 'S');
  st.scores.a = 20; st = at(st, 'a', 20, 'S');
  assert.equal(st.scores.a, 20, 'zero needs a double');
  st = at(st, 'b', 1, 'S'); st = at(st, 'b', 1, 'S'); st = at(st, 'b', 1, 'S');
  st.scores.a = 48; st = at(st, 'a', 16, 'S'); assert.equal(st.scores.a, 32);
  st = at(st, 'a', 16, 'D');
  assert.ok(st.finished); assert.equal(st.winner, 'a');
  let s2 = D.create(['a']); s2.scores.a = 50; s2 = at(s2, 'a', 25, 'bull'); assert.ok(s2.finished, 'bull counts as a double');
});

test('Around the Clock goes 1..20 then the bull', () => {
  let st = D.create(['a'], { mode: 'clock' });
  st = at(st, 'a', 2, 'S'); assert.equal(st.scores.a, 1);
  for (let n = 1; n <= 20; n++) st = at(st, 'a', n, 'T');
  assert.equal(st.scores.a, 21); assert.ok(!st.finished);
  st = at(st, 'a', 25, 'outer');
  assert.ok(st.finished); assert.equal(st.winner, 'a');
});

test('turn order, wrong player, weak flick', () => {
  const st = D.create(['a', 'b', 'c'], { mode: '301' });
  assert.equal(st.scores.c, 301);
  assert.throws(() => D.action(st, 'b', { type: 'throw', x: 0, y: 0, vx: 0, vy: -2 }), /turn/);
  assert.throws(() => D.action(st, 'a', { type: 'throw', x: 0, y: 0, vx: 0, vy: 0.2 }), /Flick/);
});

test('random full games finish (both modes)', () => {
  for (const mode of ['501', 'clock']) {
    let st = D.create(['a', 'b', 'c', 'd', 'e', 'f'], { mode });
    for (let i = 0; i < 2000 && !st.finished; i++) {
      const pid = st.order[st.turn];
      st = D.action({ ...st, busyUntil: 0 }, pid, { type: 'throw', x: (Math.random() - 0.5) * 300, y: (Math.random() - 0.5) * 300, vx: Math.random() - 0.5, vy: -1 - Math.random() * 2.5 });
    }
    assert.ok(st.finished, mode);
    assert.equal(D.publicView(st).results.length, 6);
  }
});
