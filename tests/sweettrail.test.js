'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const stz = require('../games/sweettrail');

function fresh(order = ['a', 'b']) {
  const st = stz.create(order, { bots: 0 });
  st.order = order; st.turn = 0; st.pos = Object.fromEntries(order.map(i => [i, 0])); st.skip = {};
  return st;
}
const withCard = (st, card) => { st.deck.push(card); return st; };

test('sweettrail: random games finish (2-4 players), positions stay on the trail', () => {
  for (const seats of [['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']]) {
    let st = stz.create(seats, { bots: 0 }), n = 0;
    while (!st.finished && n++ < 5000) {
      st = stz.action(st, st.order[st.turn], { type: 'draw' });
      for (const id of st.order) assert.ok(st.pos[id] >= 0 && st.pos[id] <= stz.LAST);
    }
    assert.ok(st.finished && st.winner);
    assert.equal(st.pos[st.winner], stz.LAST);
    assert.equal(stz.publicView(st).results[0].id, st.winner);
  }
});

test('sweettrail: single and double colour cards', () => {
  assert.equal(stz.colorAt(1), 0);
  assert.equal(stz.target({ t: 'one', c: 2 }, 0), 3);       // lemon is tile 3
  assert.equal(stz.target({ t: 'two', c: 2 }, 0), 9);
  assert.equal(stz.target({ t: 'one', c: 0 }, 1), 7);       // next berry after tile 1
  assert.equal(stz.target({ t: 'one', c: 5 }, 60), stz.LAST); // none left: reach the palace
});

test('sweettrail: picture cards jump forwards or backwards', () => {
  const s = fresh(); s.pos.a = 40;
  const r = stz.action(withCard(s, { t: 'pic', pic: 'cupcake' }), 'a', { type: 'draw' });
  assert.equal(r.pos.a, 11);
  assert.equal(r.last.to, 11);
});

test('sweettrail: shortcut squares carry you ahead; sticky squares lose a turn', () => {
  let s = fresh(); s.pos.a = 3; // mint=4? find a card landing on 7
  const c7 = stz.colorAt(7);
  let r = stz.action(withCard(s, { t: 'one', c: c7 }), 'a', { type: 'draw' });
  assert.equal(r.pos.a, 19); assert.equal(r.last.special.kind, 'shortcut');
  s = fresh(); s.pos.a = 10;
  r = stz.action(withCard(s, { t: 'one', c: stz.colorAt(14) }), 'a', { type: 'draw' });
  assert.equal(r.pos.a, 14); assert.equal(r.last.special.kind, 'sticky');
  // b plays, then a is skipped, so b plays again
  assert.equal(r.order[r.turn], 'b');
  const r2 = stz.action(r, 'b', { type: 'draw' });
  assert.equal(r2.order[r2.turn], 'b'); assert.deepEqual(r2.last.skipped, ['a']);
  // option off: no penalty
  s = fresh(); s.penalty = false; s.pos.a = 10;
  r = stz.action(withCard(s, { t: 'one', c: stz.colorAt(14) }), 'a', { type: 'draw' });
  const r3 = stz.action(r, 'b', { type: 'draw' });
  assert.equal(r3.order[r3.turn], 'a');
});

test('sweettrail: guards and no mutation; deck reshuffles', () => {
  const s = fresh();
  assert.throws(() => stz.action(s, 'b', { type: 'draw' }), /not your turn/);
  assert.throws(() => stz.action(s, 'x', { type: 'draw' }), /watching/);
  const copy = JSON.stringify(s); stz.action(s, 'a', { type: 'draw' });
  assert.equal(JSON.stringify(s), copy);
  s.deck = [];
  assert.ok(stz.action(s, 'a', { type: 'draw' }).deck.length > 40);
});

test('sweettrail: computer turns run through tick', () => {
  let st = stz.create(['a'], { bots: 1 });
  st.order = ['cpu1', 'a']; st.turn = 0; st.pos = { cpu1: 0, a: 0 };
  const r = stz.tick(st);
  assert.equal(r.seq, 1); assert.equal(r.order[r.turn], 'a'); assert.equal(r.wakeAt, null);
});

test('sweettrail: a draw is held long enough for the card flip and the hops', () => {
  const st = fresh(['a', 'b']);
  const t0 = Date.now();
  const after = stz.action(st, 'a', { type: 'draw' });
  assert.ok(after.last.anim >= 1300 + 1700, 'flip + result pause at least');
  assert.ok(after.readyAt - t0 >= after.last.anim - 5);
  assert.ok(stz.publicView(after).hold > 1500);
});
