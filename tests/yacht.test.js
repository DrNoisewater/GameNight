'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Y = require('../games/yacht');

test('dice are uniform over 60,000 real rolls', () => {
  const N = 12000 /* x5 dice = 60,000 */, counts = [0, 0, 0, 0, 0, 0, 0];
  let st = Y.create(['a']);
  for (let i = 0; i < N; i++) {
    st = Y.action(st, 'a', { type: 'roll' });
    st.dice.forEach(d => { assert.ok(d >= 1 && d <= 6 && Number.isInteger(d)); counts[d]++; });
    st = Y.create(['a']);
  }
  const total = N * 5;
  for (let f = 1; f <= 6; f++) assert.ok(Math.abs(counts[f] / total - 1 / 6) < 0.01, `face ${f}: ${counts[f] / total}`);
});

test('held dice keep their value, others re-roll', () => {
  let st = Y.action(Y.create(['a']), 'a', { type: 'roll' });
  const first = st.dice.slice();
  st = Y.action(st, 'a', { type: 'hold', index: 0 });
  st = Y.action(st, 'a', { type: 'hold', index: 2 });
  for (let k = 0; k < 2; k++) {
    st = Y.action(st, 'a', { type: 'roll' });
    assert.equal(st.dice[0], first[0]); assert.equal(st.dice[2], first[2]);
    if (st.rollsLeft === 0) break;
  }
  assert.equal(st.rollsLeft, 0);
  assert.throws(() => Y.action(st, 'a', { type: 'roll' }));
});

test('full game finishes with random legal moves', () => {
  const ids = ['a', 'b', 'c'];
  let st = Y.create(ids), guard = 0;
  while (!st.finished && guard++ < 5000) {
    const pid = st.order[st.turn];
    st = Y.action(st, pid, { type: 'roll' });
    if (Math.random() < 0.5 && st.rollsLeft > 0) st = Y.action(st, pid, { type: 'hold', index: 0 });
    const open = Y.CATS.filter(c => st.cards[pid][c.id] == null);
    st = Y.action(st, pid, { type: 'score', cat: open[Math.floor(Math.random() * open.length)].id });
  }
  assert.ok(st.finished);
  assert.equal(Y.publicView(st).results.length, 3);
});

test('scoring basics', () => {
  assert.equal(Y.scoreFor('fullHouse', [2, 2, 3, 3, 3]), 25);
  assert.equal(Y.scoreFor('largeStraight', [1, 2, 3, 4, 5]), 40);
  assert.equal(Y.scoreFor('yacht', [4, 4, 4, 4, 4]), 50);
  assert.equal(Y.scoreFor('fives', [5, 5, 1, 2, 5]), 15);
});
