'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const oc = require('../games/orchard');

test('orchard: pick, bird/dog and spill rules', () => {
  assert.deepEqual(oc.apply(10, 0, 2), { tree: 7, basket: 3, delta: 3, kind: 'pick' });
  assert.equal(oc.apply(2, 5, 3).tree, 0);                 // pick more than is left: take what remains
  assert.deepEqual([oc.apply(5, 5, 4).tree, oc.apply(5, 5, 4).basket], [7, 3]);
  assert.deepEqual([oc.apply(9, 1, 5).tree, oc.apply(9, 1, 5).basket], [10, 0]);
  assert.deepEqual([oc.apply(3, 7, 6).tree, oc.apply(3, 7, 6).basket], [10, 0]);
  assert.equal(oc.apply(10, 0, 4).tree, 10);               // empty basket: nothing to put back
});

test('orchard: random race games finish with an empty tree (2-4 players)', () => {
  for (const seats of [['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]) {
    let st = oc.create(seats, { bots: 0 }), n = 0;
    while (!st.finished && n++ < 5000) st = oc.action(st, st.order[st.turn], { type: 'spin' });
    assert.ok(st.finished && st.tree[st.winner] === 0);
    assert.equal(oc.publicView(st).results[0].id, st.winner);
  }
});

test('orchard: co-op shares one tree, ends in a team win or the sunset', () => {
  let wins = 0;
  for (let g = 0; g < 60; g++) {
    let st = oc.create(['a', 'b'], { mode: 'coop', bots: 0 }), n = 0;
    assert.deepEqual(Object.keys(st.tree), ['team']);
    while (!st.finished && n++ < 100) st = oc.action(st, st.order[st.turn], { type: 'spin' });
    assert.ok(st.finished && st.spins <= oc.TEAM_SPINS);
    const v = oc.publicView(st);
    assert.ok(v.results.every(r => r.win === !st.lost));
    if (!st.lost) { wins++; assert.equal(st.tree.team, 0); }
  }
  assert.ok(wins > 20);
  assert.doesNotThrow(() => oc.create(['solo'], { mode: 'coop' }));
  assert.throws(() => oc.create(['solo'], { bots: 0 }), /at least 2/);
});

test('orchard: guards, no mutation, computer ticks', () => {
  const s = oc.create(['a', 'b'], { bots: 0 }); s.order = ['a', 'b']; s.turn = 0;
  assert.throws(() => oc.action(s, 'b', { type: 'spin' }), /not your turn/);
  assert.throws(() => oc.action(s, 'z', { type: 'spin' }), /watching/);
  const copy = JSON.stringify(s); oc.action(s, 'a', { type: 'spin' }); assert.equal(JSON.stringify(s), copy);
  const b = oc.create(['a'], { bots: 1 }); b.order = ['cpu1', 'a']; b.turn = 0; b.tree = { cpu1: 10, a: 10 }; b.basket = { cpu1: 0, a: 0 };
  assert.equal(oc.tick(b).seq, 1);
});

test('orchard: a spin is held long enough for the wheel and the fruit to move one by one', () => {
  const st = oc.create(['a', 'b'], { bots: 0 });
  const t0 = Date.now();
  const after = oc.action(st, st.order[st.turn], { type: 'spin' }); // the first player is random
  assert.ok(after.last.anim >= 1900 + 1800, 'wheel + result pause at least');
  assert.ok(after.last.anim >= 1900 + 700 + Math.min(3000, Math.abs(after.last.delta) * 450) + 1800 - 5);
  assert.ok(oc.publicView(after).hold > 1500);
  void t0;
});
