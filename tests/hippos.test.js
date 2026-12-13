'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../games/hippos');

const live = (opts) => { const st = H.create(['a', 'b'], opts); return H.tick({ ...st, startAt: 0 }, Date.now()); };
const keyOf = (st) => H.publicView(st).simKey;
const eat = (st, m, idx, key = keyOf(st)) => H.action(st, 'a', { type: 'eat', key, marble: m, creature: idx });

test('computer munchers fill the empty seats; solo gets three', () => {
  let st = H.create(['a']);
  assert.equal(st.order.length, 4); assert.equal(st.bots.length, 3); assert.deepEqual(st.order.slice(1), ['cpu1', 'cpu2', 'cpu3']);
  st = H.create(['a', 'b', 'c', 'd']); assert.equal(st.bots.length, 0);
  assert.throws(() => H.create(['a', 'b', 'c', 'd', 'e']));
  assert.ok(!('simKey' in H.privateView(st, 'a')) && H.publicView(st).simKey);
  assert.equal(H.privateView(H.create(['a', 'b']), 'b').myIdx, 1);
});

test('chomp cooldown: a press while recovering does nothing; after it, it counts', () => {
  let st = H.create(['a', 'b']);
  const s1 = H.action(st, 'a', { type: 'chomp' });
  assert.equal(s1.chomps[0], 1);
  assert.ok(s1.cool.a > Date.now());
  assert.equal(H.action(s1, 'a', { type: 'chomp' }), s1, 'mashing inside the cooldown is ignored');
  const s2 = H.action(s1, 'b', { type: 'chomp' });
  assert.equal(s2.chomps[1], 1, 'other players have their own cooldown');
  const s3 = H.action({ ...s1, cool: { a: Date.now() - 1 } }, 'a', { type: 'chomp' });
  assert.equal(s3.chomps[0], 2);
  assert.throws(() => H.action(st, 'zed', { type: 'chomp' }), /watching/);
  assert.equal(H.privateView(s1, 'a').myCool, s1.cool.a);
});

test('waves: nothing is in play before the countdown; the first wave releases a batch', () => {
  let st = H.create(['a']);
  assert.equal(st.phase, 'ready'); assert.equal(st.released, 0);
  assert.equal(eat(st, 0, 0), st, 'no eating before play');
  st = H.tick({ ...st, startAt: 0 }, Date.now());
  assert.equal(st.phase, 'play'); assert.equal(st.released, 8); assert.equal(st.wave, 0);
});

test('eating needs the TV key; each marble counts once; unreleased marbles are ignored', () => {
  let st = live();
  assert.equal(eat(st, 0, 0, 'nope'), st);
  assert.equal(eat(st, 8, 0), st, 'marble 8 is in the next wave');
  assert.equal(eat(st, 0, 7), st, 'no such creature');
  st = eat(st, 0, 0); assert.equal(st.eaten.a, 1);
  assert.equal(eat(st, 0, 1), st, 'marble 0 already eaten');
  st = eat(st, 1, 1); assert.equal(st.eaten.b, 1);
  assert.equal(st.eatenIds.length, 2);
});

test('clearing a wave schedules the next; tick releases it; a stuck marble times out', () => {
  let st = live({ marbles: 16 });
  for (let m = 0; m < 8; m++) st = eat(st, m, m % 2);
  assert.ok(st.nextWaveAt > Date.now());
  assert.equal(H.tick(st, Date.now()).wave, 0, 'not yet');
  st = H.tick(st, st.nextWaveAt);
  assert.equal(st.wave, 1); assert.equal(st.released, 16);
  st = H.tick({ ...st, nextWaveAt: null }, st.waveAt + 25000);
  assert.ok(!st.finished, 'last wave: waits for the end grace');
  st = H.tick(st, st.waveAt + 27000);
  assert.ok(st.finished);
  const w = live({ marbles: 24 });
  const w2 = H.tick(w, w.waveAt + 25000);
  assert.equal(w2.wave, 1, 'a stuck marble does not stall the next wave');
});

test('most marbles wins, ties share, results list everyone', () => {
  let st = live({ marbles: 16 });
  for (let m = 0; m < 8; m++) st = eat(st, m, m < 5 ? 0 : 1);
  st = H.tick(st, st.nextWaveAt);
  for (let m = 8; m < 16; m++) st = eat(st, m, m < 11 ? 1 : 0);
  assert.ok(st.finished);
  const v = H.publicView(st);
  assert.equal(st.eaten.a + st.eaten.b, 16);
  assert.equal(v.results[0].score, Math.max(st.eaten.a, st.eaten.b));
  assert.ok(v.results[0].win); assert.equal(v.results.length, 4);
  let tie = live({ marbles: 16 });
  for (let m = 0; m < 8; m++) tie = eat(tie, m, m % 2);
  tie = H.tick(tie, tie.nextWaveAt);
  for (let m = 8; m < 16; m++) tie = eat(tie, m, m % 2);
  assert.deepEqual(tie.winners.sort(), ['a', 'b']);
  assert.throws(() => H.action(tie, 'a', { type: 'chomp' }), /over/);
});

test('a full game of random eating always finishes with every marble counted once', () => {
  let st = live({ marbles: 32 });
  let guard = 0;
  while (!st.finished && guard++ < 200) {
    for (let m = 0; m < st.released; m++) if (!st.eatenIds.includes(m)) st = eat(st, m, (m * 7) % 4);
    if (!st.finished && st.nextWaveAt) st = H.tick(st, st.nextWaveAt);
  }
  assert.ok(st.finished);
  assert.equal(Object.values(st.eaten).reduce((a, b) => a + b, 0), 32);
});

test('chomping during the countdown only animates; it cannot eat, and the phone view keeps the cooldown but not the key', () => {
  let st = H.create(['a', 'b']);
  assert.equal(st.phase, 'ready');
  st = H.action(st, 'a', { type: 'chomp' });
  assert.equal(st.chomps[0], 1);
  assert.equal(eat(st, 0, 0), st, 'no marble can be eaten before the wave is released');
  const pv = H.privateView(st, 'a');
  assert.equal(pv.cooldownMs, H.COOLDOWN_MS);
  assert.ok(!('simKey' in pv));
});
