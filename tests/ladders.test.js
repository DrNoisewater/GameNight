'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ld = require('../games/ladders');

test('ladders: board has no overlapping or chained ends', () => {
  const ends = new Set();
  for (const [a, b] of [...Object.entries(ld.LADDERS), ...Object.entries(ld.SLIDES)]) {
    assert.ok(!ends.has(a) && !ends.has(b));
    ends.add(a); ends.add(b);
    assert.ok(+a >= 2 && +a <= 99 && +b >= 1 && +b <= 99);
  }
  for (const [a, b] of Object.entries(ld.LADDERS)) assert.ok(b > +a);
  for (const [a, b] of Object.entries(ld.SLIDES)) assert.ok(b < +a);
  assert.equal(ends.size, (Object.keys(ld.LADDERS).length + Object.keys(ld.SLIDES).length) * 2);
});

test('ladders: step rules (ladder, slide, exact finish, bounce, any-spin finish)', () => {
  assert.deepEqual(ld.step(1, 3, true), { landed: 4, to: 25, via: 'ladder', bounced: false });
  assert.deepEqual(ld.step(13, 3, true), { landed: 16, to: 6, via: 'slide', bounced: false });
  assert.equal(ld.step(96, 4, true).to, 100);
  const b = ld.step(98, 5, true);
  assert.equal(b.to, 98); assert.ok(b.bounced);
  assert.equal(ld.step(98, 5, false).to, 100);
  assert.equal(ld.step(0, 2, true).to, 2);
});

function game(seats, opts) {
  let st = ld.create(seats, { bots: 0, ...opts }), n = 0;
  while (!st.finished && n++ < 20000) st = ld.action(st, st.order[st.turn], { type: 'spin' });
  return st;
}
test('ladders: random games finish for 2-4 players, both finishing rules', () => {
  for (const seats of [['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]) for (const exact of ['exact', 'any']) {
    const st = game(seats, { exact, six: 'extra' });
    assert.ok(st.finished && st.pos[st.winner] === 100);
    assert.equal(ld.publicView(st).results[0].id, st.winner);
  }
});

test('ladders: a 6 spins again only with the option; guards; no mutation', () => {
  let found = false;
  for (let i = 0; i < 400 && !found; i++) {
    const st = ld.create(['a', 'b'], { bots: 0, six: 'extra' }); st.order = ['a', 'b']; st.turn = 0; st.pos = { a: 10, b: 10 };
    const r = ld.action(st, 'a', { type: 'spin' });
    if (r.last.roll === 6) { found = true; assert.equal(r.order[r.turn], 'a'); assert.ok(r.last.again); }
    else assert.equal(r.order[r.turn], 'b');
  }
  assert.ok(found);
  const s = ld.create(['a', 'b'], { bots: 0 }); s.order = ['a', 'b']; s.turn = 0;
  assert.throws(() => ld.action(s, 'b', { type: 'spin' }), /not your turn/);
  assert.throws(() => ld.action(s, 'q', { type: 'spin' }), /watching/);
  const copy = JSON.stringify(s); ld.action(s, 'a', { type: 'spin' }); assert.equal(JSON.stringify(s), copy);
});

test('ladders: computer players act on tick', () => {
  const st = ld.create(['a'], { bots: 1 }); st.order = ['cpu1', 'a']; st.turn = 0; st.pos = { cpu1: 0, a: 0 };
  const r = ld.tick(st);
  assert.equal(r.seq, 1);
});

test('ladders: a spin is held long enough for the TV to spin, hop and show the result', () => {
  const st = ld.create(['a'], { bots: 1 }); st.order = ['a', st.order.find(x => x !== 'a')]; st.turn = 0;
  const t0 = Date.now();
  const after = ld.action(st, 'a', { type: 'spin' });
  const L = after.last, steps = L.bounced ? 0 : L.landed - L.from;
  assert.ok(L.anim >= 1900 + steps * 330 + 1000, 'wheel + every hop + a pause');
  assert.ok(after.readyAt - t0 >= L.anim - 5);
  assert.ok(ld.publicView(after).hold > 1000);
  if (after.wakeAt) assert.ok(after.wakeAt - t0 >= L.anim, 'the computer waits for the show');
});
