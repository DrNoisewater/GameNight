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
  assert.throws(() => A.action(st, 'a', { type: 'pad', u: 0.5, v: 0.5 }));
});

test('pads clamp to the player\'s half and watchers cannot move them', () => {
  let st = A.create(['a', 'b'], { to: 5 });
  assert.equal(st.to, 5);
  st = A.action(st, 'b', { type: 'pad', u: 2, v: -1 });
  assert.deepEqual(st.pads.R, [1, 0]);
  assert.throws(() => A.action(st, 'z', { type: 'pad', u: 0, v: 0 }));
});

test('solo game gets a computer opponent', () => {
  const st = A.create(['a'], { cpu: 'hard' });
  assert.equal(st.sides.R, 'cpu1'); assert.equal(st.level, 'hard');
});
