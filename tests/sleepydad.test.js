'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../games/sleepydad');
const free = (st) => ({ ...st, busyUntil: 0 });

test('colour move goes to the next space of that colour, or the fridge', () => {
  for (const c of G.COLORS) { const to = G.moveFor(0, c); assert.equal(G.colorAt(to), c); assert.ok(to > 0 && to <= 24); }
  assert.equal(G.moveFor(23, 'none'), 24);
});
test('wake threshold stays hidden and a wake sends the presser back', () => {
  let st = G.create(['a', 'b']);
  st = G.action(free(st), 'a', { type: 'spin' });
  assert.equal(st.phase, 'press');
  st.threshold = st.noise + 1; st.pos = { ...st.pos, a: 7 };
  const v = G.publicView(st);
  assert.ok(!('threshold' in v) && !('noise' in v));
  assert.ok(!JSON.stringify(G.privateView(st, 'a')).includes('threshold'));
  st = G.action(free(st), 'a', { type: 'press' });
  assert.equal(st.pos.a, 0); assert.equal(st.event.type, 'wake'); assert.equal(st.order[st.turn], 'b'); assert.equal(st.phase, 'spin');
});
test('need presses then turn passes; wrong phase rejected', () => {
  let st = G.create(['a', 'b']);
  assert.throws(() => G.action(free(st), 'a', { type: 'press' }), /Spin/);
  st = G.action(free(st), 'a', { type: 'spin' });
  assert.throws(() => G.action(free(st), 'a', { type: 'spin' }), /alarm/);
  st.threshold = 999; st.need = 2;
  st = G.action(free(st), 'a', { type: 'press' }); assert.equal(st.order[st.turn], 'a');
  st = G.action(free(st), 'a', { type: 'press' }); assert.equal(st.order[st.turn], 'b');
});
test('reaching the fridge wins', () => {
  let st = G.create(['a', 'b']); st.pos = { a: 23, b: 0 };
  st = G.action(free(st), 'a', { type: 'spin' });
  assert.ok(st.ending && !st.finished && st.winner === 'a', 'the TV plays the walk to the fridge first');
  assert.equal(G.publicView(st).current, null);
  assert.ok(st.wakeAt >= st.busyUntil && st.busyUntil - Date.now() > G.T.end);
  st = G.tick(st);
  assert.ok(st.finished && st.winner === 'a');
});
test('pacing: the spin, each press and a wake-up leave the TV time; computers wait', () => {
  let st = G.create(['a']);
  let t0 = Date.now(); st = G.action(free(st), 'a', { type: 'spin' });
  assert.ok(st.busyUntil - t0 >= G.T.spin);
  st.threshold = 999; st.need = 3; st.done = 0;
  t0 = Date.now(); st = G.action(free(st), 'a', { type: 'press' });
  assert.ok(st.busyUntil - t0 >= G.T.press - 5);
  assert.throws(() => G.action(st, 'a', { type: 'press' }), /Hold on/);
  const w = { ...free(st), threshold: st.noise + 1, order: ['a', 'b'], bots: [{ id: 'b' }] };
  t0 = Date.now(); const after = G.action(w, 'a', { type: 'press' });
  assert.equal(after.event.type, 'wake'); assert.ok(after.busyUntil - t0 >= G.T.wake - 5);
});
test('the view hints how restless grandpa is without leaking the secret number', () => {
  let st = G.create(['a', 'b']); st.threshold = 20;
  const seen = new Set();
  for (const n of [0, 5, 10, 15, 19]) { st.noise = n; const v = G.publicView(st); seen.add(v.stir); assert.ok(v.stir >= 0 && v.stir <= 4); }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4]);
});
test('random full games finish', () => {
  for (const n of [1, 2, 3, 4]) {
    let st = G.create(['a', 'b', 'c', 'd'].slice(0, n));
    for (let i = 0; i < 6000 && !st.finished; i++) { if (st.ending) { st = G.tick(st); break; } st = G.action(free(st), st.order[st.turn], { type: st.phase === 'spin' ? 'spin' : 'press' }); }
    assert.ok(st.finished); assert.equal(G.publicView(st).results.length, st.order.length);
  }
});
