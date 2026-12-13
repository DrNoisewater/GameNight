'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../games/mousetrap');
const free = (st) => ({ ...st, busyUntil: 0 });
const play = (st) => { const pid = st.order[st.turn]; return G.action(free(st), pid, st.phase === 'roll' ? { type: 'roll' } : { type: 'trigger', target: G.targetsFor(st, pid)[0] }); };
const until = (st, pid, pred) => { for (let t = 0; t < 600; t++) { const x = G.action(free(st), pid, { type: 'roll' }); if (pred(x)) return x; } return null; };

test('track has six build spaces, cheese, a wheel and traps', () => {
  assert.equal(G.TYPES.filter(t => t === 'build').length, 6);
  assert.equal(G.TYPES[G.WHEEL], 'wheel');
  assert.ok(G.TYPES.includes('trap') && G.TYPES.includes('cheese'));
});
test('landing on build adds parts in order; cheese space scores', () => {
  const st = G.create(['a', 'b']);
  const b = until(st, 'a', s => s.event.space === 'build');
  assert.ok(b); assert.equal(b.parts[0], 'crank'); assert.equal(b.builders[0], 'a');
  const c = until(st, 'a', s => s.event.space === 'cheese');
  assert.equal(c.cheese.a, 1);
});
test('trap needs a complete contraption, then cages the target and resets it', () => {
  const st = G.create(['a', 'b', 'c']); st.parts = G.PARTS.slice(); st.builders = Array(6).fill('a'); st.pos = { a: 6, b: G.WHEEL, c: 3 };
  const s = until(st, 'a', x => x.phase === 'trap');
  assert.ok(s, 'trap phase reached');
  assert.deepEqual(G.publicView(s).canTrap, ['b'], 'mice on the wheel are the targets');
  assert.throws(() => G.action(free(s), 'a', { type: 'trigger', target: 'c' }), /Pick/);
  const e = G.action(free(s), 'a', { type: 'trigger', target: 'b' });
  assert.ok(e.caged.b); assert.equal(e.chain.target, 'b'); assert.equal(e.parts.length, 0);
  assert.equal(e.order[e.turn], 'c');
});
test('trap before completion does nothing; last free mouse wins', () => {
  const st = G.create(['a', 'b']); st.pos = { a: 6, b: 0 };
  const x = until(st, 'a', s => s.event.space === 'trap');
  assert.ok(x); assert.equal(x.phase, 'roll');
  const s2 = G.create(['a', 'b']); s2.parts = G.PARTS.slice(); s2.pos = { a: 6, b: 0 };
  const t = until(s2, 'a', s => s.phase === 'trap');
  const e = G.action(free(t), 'a', { type: 'trigger', target: 'b' });
  assert.ok(e.finished); assert.equal(e.winner, 'a');
});
test('random full games finish', () => {
  for (const n of [1, 2, 3, 4]) {
    let st = G.create(['a', 'b', 'c', 'd'].slice(0, n));
    for (let i = 0; i < 3000 && !st.finished; i++) st = play(st);
    assert.ok(st.finished); assert.equal(G.publicView(st).results.length, st.order.length);
  }
});

test('a move takes long enough to watch: die, one hop per tile, landing; the next turn waits for it', () => {
  const st = G.create(['a', 'b']);
  const before = Date.now();
  const x = G.action(free(st), 'a', { type: 'roll' });
  const d = x.event.roll;
  assert.ok(x.busyUntil - before >= G.moveMs(d) - 5, 'busy covers the whole show');
  assert.ok(G.moveMs(d) >= 3000, 'a roll plays for at least three seconds');
  assert.deepEqual(Object.keys(G.publicView(x).timing).sort(), ['hop', 'land', 'roll']);
  assert.throws(() => G.action(x, x.order[x.turn], { type: 'roll' }), /wait|turn/, 'cannot roll while the show is on');
  assert.ok(G.CHAIN_MS >= 11000, 'the trap chain reaction gets its full time');
});
test('computer mice wait for the show to end before they roll', () => {
  const st = G.create(['a']);          // a solo game adds a computer mouse
  assert.ok(st.order.length === 2);
  const x = G.action(free(st), 'a', { type: 'roll' });
  if (x.order[x.turn] !== 'a') assert.ok(x.wakeAt >= x.busyUntil, 'the computer wakes after the animation');
});
test('the finishing move still gets its show before the game ends', () => {
  const st = G.create(['a', 'b']); st.parts = G.PARTS.slice(); st.pos = { a: 6, b: 0 };
  const t = until(st, 'a', s => s.phase === 'trap');
  const e = G.action(free(t), 'a', { type: 'trigger', target: 'b' });
  assert.ok(e.finished && e.busyUntil - Date.now() >= G.CHAIN_MS - 100);
});
