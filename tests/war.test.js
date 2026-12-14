'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const war = require('../games/war');

const C = (r, s, id) => ({ id, r, s });
const clone = (x) => JSON.parse(JSON.stringify(x));
function rig(piles, opts = {}) {
  const st = war.create(['a', 'b'], opts);
  const [x, y] = st.order;
  st.piles = { [x]: piles[0], [y]: piles[1] };
  return st;
}
const flipBoth = (st) => { st = war.action(st, st.order[0], { type: 'flip' }); return war.action(st, st.order[1], { type: 'flip' }); };
const settle = (st) => war.tick(st, st.revealAt + 50);
const sum = (st) => st.order.reduce((a, id) => a + st.piles[id].length + st.pot[id].length, 0);

test('war: setup splits the deck; one player gets a computer', () => {
  const st = war.create(['a', 'b'], {});
  assert.deepEqual(st.order.map(id => st.piles[id].length), [26, 26]);
  assert.equal(new Set([...st.piles[st.order[0]], ...st.piles[st.order[1]]].map(c => c.id)).size, 52);
  const solo = war.create(['a'], {});
  assert.equal(solo.order.filter(x => x.startsWith('cpu')).length, 1);
  assert.equal(solo.bots.length, 1);
  assert.throws(() => war.create([], {}));
  assert.throws(() => war.create(['a', 'b', 'c'], {}));
});

test('war: both must flip; higher card wins both; aces high', () => {
  const st = rig([[C('A', 's', 1), C('2', 's', 3)], [C('K', 'h', 2), C('3', 'h', 4)]]);
  const [x, y] = st.order;
  const snap = clone(st);
  const s1 = war.action(st, x, { type: 'flip' });
  assert.deepEqual(st, snap, 'prev state not mutated');
  assert.equal(s1.phase, 'flip');
  assert.throws(() => war.action(s1, x, { type: 'flip' }), /already flipped/);
  assert.throws(() => war.action(s1, 'zed', { type: 'flip' }), /watching/);
  const s2 = war.action(s1, y, { type: 'flip' });
  assert.equal(s2.phase, 'reveal');
  assert.equal(s2.reveal.winner, x);
  assert.throws(() => war.action(s2, x, { type: 'flip' }), /settle/);
  const s3 = settle(s2);
  assert.equal(s3.phase, 'flip');
  assert.equal(s3.piles[x].length, 3);
  assert.equal(s3.piles[y].length, 1);
  assert.equal(sum(s3), 4);
});

test('war: a tie starts a war with three face-down cards and the next flip decides', () => {
  const mk = (n, s, id) => C(n, s, id);
  const st = rig([[mk('7', 's', 1), mk('2', 's', 2), mk('3', 's', 3), mk('4', 's', 4), mk('Q', 's', 5), mk('9', 'd', 6)], [mk('7', 'h', 11), mk('2', 'h', 12), mk('3', 'h', 13), mk('4', 'h', 14), mk('5', 'h', 15), mk('9', 'c', 16)]]);
  const [x, y] = st.order;
  let s = flipBoth(st);
  assert.equal(s.reveal.winner, null);
  s = settle(s);
  assert.equal(s.phase, 'flip');
  assert.equal(s.wars, 1);
  assert.equal(s.pot[x].length, 4); assert.equal(s.pot[y].length, 4);
  assert.equal(s.piles[x].length, 2);
  const pv = war.publicView(s);
  assert.equal(pv.pot[x].down, 3);
  assert.equal(pv.pot[x].up.length, 1);
  s = flipBoth(s); // Q vs 5: x wins the whole pot
  assert.equal(s.reveal.winner, x);
  s = settle(s);
  assert.equal(s.piles[x].length, 2 - 1 + 10); // 1 left + 10 won (pot of 8 + two just flipped)
  assert.equal(s.piles[y].length, 1);
  assert.equal(s.wars, 0);
  assert.equal(sum(s), 12);
});

test('war: not enough cards for a war uses the last card face up; empty pile loses', () => {
  const st = rig([[C('5', 's', 1), C('9', 's', 2)], [C('5', 'h', 3)]]);
  const [x, y] = st.order;
  let s = settle(flipBoth(st));
  // y has no cards left after the tie: x wins
  assert.equal(s.finished, true);
  assert.equal(s.winner, x);
  assert.equal(war.publicView(s).results[0].id, x);
  const st2 = rig([[C('5', 's', 1), C('9', 's', 2), C('2', 'c', 7)], [C('5', 'h', 3), C('K', 'h', 4)]]);
  let t = settle(flipBoth(st2));
  assert.equal(t.piles[st2.order[1]].length, 1); // keeps its last card to flip
  assert.equal(t.pot[st2.order[1]].length, 1);
  assert.equal(t.finished, false);
  t = settle(flipBoth(t));
  assert.equal(t.finished, true);
  assert.equal(t.winner, st2.order[1]); // K beats 9... x had a 2 left: x flips 9? check winner by rule below
});

test('war: quick game ends on time with the most cards', () => {
  const st = rig([[C('A', 's', 1), C('2', 's', 3)], [C('K', 'h', 2), C('3', 'h', 4)]], { length: 'quick' });
  assert.ok(st.endsAt > Date.now());
  st.endsAt = Date.now() - 1;
  const s = settle(flipBoth(st));
  assert.equal(s.finished, true);
  assert.equal(s.why, 'time');
  assert.equal(s.winner, st.order[0]);
  const full = war.create(['a', 'b'], { length: 'full' });
  assert.equal(full.endsAt, null);
});

test('war: the computer flips by itself after a moment', () => {
  let st = war.create(['a'], {});
  assert.ok(st.wakeAt > Date.now() - 10);
  st = war.action(st, 'a', { type: 'flip' });
  assert.equal(st.phase, 'flip');
  st = war.tick(st, st.wakeAt + 5);
  assert.equal(st.phase, 'reveal');
  st = war.tick(st, st.wakeAt + 5);
  assert.equal(st.phase, 'flip');
});

test('war: piles stay hidden in every view', () => {
  const st = war.create(['a', 'b'], {});
  const [x, y] = st.order;
  for (const view of [war.publicView(st), war.privateView(st, x), war.privateView(st, y)]) {
    const j = JSON.stringify(view);
    assert.ok(!('piles' in view));
    for (const c of st.piles[x].concat(st.piles[y])) assert.ok(!j.includes(`"id":${c.id},`), 'card leaked');
    assert.equal(view.counts[x], 26);
  }
  const s = war.action(st, x, { type: 'flip' });
  assert.ok(!('cards' in (war.publicView(s).reveal || {})), 'nothing revealed until both flip');
  assert.equal(war.privateView(s, x).canFlip, false);
  assert.equal(war.privateView(s, y).canFlip, true);
});

test('war: full games finish (human vs computer, and two humans)', () => {
  for (const seats of [['a'], ['a', 'b']]) {
    let st = war.create(seats, { length: 'full' });
    let steps = 0;
    while (!st.finished && steps++ < 30000) {
      if (st.phase === 'reveal') { st = war.tick(st, st.revealAt + 10); continue; }
      let moved = false;
      for (const id of st.order) {
        if (id.startsWith('cpu')) continue;
        if (!st.flipped[id]) { st = war.action(st, id, { type: 'flip' }); moved = true; if (st.phase !== 'flip') break; }
      }
      if (!moved && st.phase === 'flip') st = war.tick(st, st.botFlipAt + 10);
      assert.equal(sum(st), 52);
    }
    assert.ok(st.finished, 'finished');
    const v = war.publicView(st);
    assert.equal(v.results.filter(r => r.win).length, v.winner ? 1 : 2);
    assert.equal(v.counts[v.winner || st.order[0]] >= 0, true);
  }
});
