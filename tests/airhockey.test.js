'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../games/airhockey');

test('goals count once, need the TV key, and first to 7 wins', () => {
  let st = A.create(['a', 'b']);
  const key = A.publicView(st).simKey;
  assert.ok(key && !('simKey' in A.privateView(st, 'a')), 'phones never see the key');
  assert.equal(A.action(st, 'a', { type: 'goal', key: 'nope', point: 0, scorer: 'L' }), st);
  st = A.action(st, 'b', { type: 'goal', key, point: 0, scorer: 'L' });
  assert.equal(st.score.L, 1); assert.equal(st.serve, 'R');
  assert.equal(A.action(st, 'b', { type: 'goal', key, point: 0, scorer: 'L' }), st, 'repeat report ignored');
  for (let i = 0; i < 6; i++) st = A.action(st, 'a', { type: 'goal', key, point: st.point, scorer: i % 2 ? 'R' : 'L' });
  assert.ok(!st.finished);
  while (!st.finished) st = A.action(st, 'a', { type: 'goal', key, point: st.point, scorer: 'L' });
  assert.equal(st.score.L, 7); assert.equal(st.winner, 'a');
  const v = A.publicView(st);
  assert.equal(v.results[0].id, 'a'); assert.ok(v.results[0].win);
  assert.throws(() => A.action(st, 'a', { type: 'goal', key, point: st.point, scorer: 'L' }), 'no goals after the game is over');
});

test('mallet input is not game state: the old pad action is gone and views carry no pads', () => {
  const st = A.create(['a', 'b'], { to: 5 });
  assert.equal(st.to, 5);
  assert.throws(() => A.action(st, 'a', { type: 'pad', u: 0.5, v: 0.5 }));
  assert.ok(!('pads' in A.publicView(st)) && !('pads' in A.privateView(st, 'a')));
  assert.equal(A.privateView(st, 'a').mySide, 'L'); assert.equal(A.privateView(st, 'b').mySide, 'R'); assert.equal(A.privateView(st, 'z').mySide, null);
});

test('a goal needs the right point number and a real side', () => {
  const st = A.create(['a', 'b']), key = A.publicView(st).simKey;
  assert.equal(A.action(st, 'a', { type: 'goal', key, point: 3, scorer: 'L' }), st);
  assert.equal(A.action(st, 'a', { type: 'goal', key, point: 0, scorer: 'X' }), st);
});

test('solo game gets a computer opponent', () => {
  const st = A.create(['a'], { cpu: 'hard' });
  assert.equal(st.sides.R, 'cpu1'); assert.equal(st.level, 'hard');
});
