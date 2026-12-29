'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../games/snotgame');
const free = (st) => ({ ...st, busyUntil: 0 });

test('secret strand is never in the view', () => {
  const st = G.create(['a', 'b']);
  assert.ok(!('secret' in G.publicView(st)));
  assert.ok(!JSON.stringify(G.privateView(st, 'a')).includes('secret'));
});
test('safe pull scores; popping puts you out and re-arms the lid', () => {
  let st = G.create(['a', 'b', 'c']); st.secret = 3;
  st = G.action(free(st), 'a', { type: 'pull', i: 0 });
  assert.equal(st.got.a, 1); assert.equal(st.order[st.turn], 'b');
  st = G.action(free(st), 'b', { type: 'pull', i: 3 });
  assert.ok(st.out.b); assert.ok(st.left.includes(st.secret)); assert.ok(st.last.pop);
  assert.equal(st.order[st.turn], 'c');
  st = G.action(free(st), 'c', { type: 'pull', i: 1 });
  assert.equal(st.order[st.turn], 'a', 'skips the player who is out');
});
test('last one in wins', () => {
  let st = G.create(['a', 'b']); st.secret = 5;
  st = G.action(free(st), 'a', { type: 'pull', i: 5 });
  assert.ok(st.ending && !st.finished, 'the TV plays the pop first');
  assert.throws(() => G.action(st, 'b', { type: 'pull', i: 0 }), /Hold on|turn|over/);
  assert.ok(st.wakeAt >= st.busyUntil && st.busyUntil - Date.now() > G.T.pop);
  st = G.tick(st);
  assert.ok(st.finished); assert.equal(st.winner, 'b');
});
test('rejects bad pulls and wrong turn', () => {
  let st = G.create(['a', 'b']); st.secret = 9;
  assert.throws(() => G.action(free(st), 'b', { type: 'pull', i: 0 }), /turn/);
  st = G.action(free(st), 'a', { type: 'pull', i: 0 });
  assert.throws(() => G.action(free(st), 'b', { type: 'pull', i: 0 }), /gone/);
});
test('random full games finish', () => {
  for (const n of [1, 2, 3, 4]) {
    let st = G.create(['a', 'b', 'c', 'd'].slice(0, n));
    for (let i = 0; i < 100 && !st.finished && !st.ending; i++) st = G.action(free(st), st.order[st.turn], { type: 'pull', i: st.left[Math.floor(Math.random() * st.left.length)] });
    if (st.ending) st = G.tick(st);
    assert.ok(st.finished);
    assert.equal(G.publicView(st).results.filter(r => r.win).length, 1);
  }
});
test('pulls are paced for the TV, a pop takes longer, computers wait after it', () => {
  let st = G.create(['a']); st.secret = 7; st.turn = 0;
  let t0 = Date.now(); const safe = G.action(free(st), 'a', { type: 'pull', i: 0 });
  assert.ok(safe.busyUntil - t0 >= G.T.safe - 5); assert.ok(safe.wakeAt - safe.busyUntil >= 1500);
  t0 = Date.now(); const pop = G.action(free(st), 'a', { type: 'pull', i: 7 });
  assert.ok(pop.ending || pop.busyUntil - t0 >= G.T.pop - 5);
  assert.throws(() => G.action(safe, 'a', { type: 'pull', i: 1 }), /turn|Hold on/);
});
test('the live "grab" message no longer goes through game state', () => {
  const st = G.create(['a', 'b']);
  assert.throws(() => G.action(free(st), 'a', { type: 'grab', i: 0 }), /Unknown/);
  assert.ok(!('grab' in G.publicView(st)));
});
test('odds grow: the pop strand is one of the strands left', () => {
  let st = G.create(['a', 'b', 'c']); st.secret = 9;
  assert.equal(G.publicView(st).left.length, 10);
  st = G.action(free(st), 'a', { type: 'pull', i: 0 });
  assert.equal(G.publicView(st).left.length, 9);
});
