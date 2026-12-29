'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../games/icebreak');
const free = (st) => ({ ...st, busyUntil: 0 });

test('chains fall: a block cut off from the frame drops', () => {
  const g = new Array(36).fill(false);
  for (const i of [2, 8, 14]) g[i] = true; // 2 is an edge block, 8 and 14 hang below it
  const r = G.knockOut(g, 2);
  assert.deepEqual(r.fell.sort((a, b) => a - b), [8, 14]);
});
test('edge blocks are held by the frame; connected inner blocks stay', () => {
  const r = G.knockOut(new Array(36).fill(true), 14);
  assert.deepEqual(r.fell, []);
  assert.ok(!r.grid[14]);
});
test('critter drops when fewer than two middle blocks remain; knocker loses', () => {
  let st = G.create(['a', 'b']);
  st.grid = st.grid.slice(); st.grid[14] = false; st.grid[15] = false;
  st = G.action(free(st), 'a', { type: 'knock', i: 20 });
  assert.ok(st.ending && !st.finished, 'the fall plays out on the TV first');
  assert.equal(G.publicView(st).current, null);
  assert.throws(() => G.action(st, 'a', { type: 'knock', i: 0 }), /Hold on/);
  assert.ok(st.wakeAt >= st.busyUntil && st.busyUntil - Date.now() > 6000);
  st = G.tick(st);
  assert.ok(st.finished && !st.ending); assert.equal(st.loser, 'a');
  const v = G.publicView(st);
  assert.equal(v.results.find(r => r.id === 'a').win, false);
  assert.equal(v.results.find(r => r.id === 'b').win, true);
});
test('turn order and illegal moves', () => {
  const st = G.create(['a', 'b']);
  assert.throws(() => G.action(free(st), 'b', { type: 'knock', i: 0 }), /turn/);
  assert.throws(() => G.action(free(st), 'a', { type: 'knock', i: 99 }), /block/);
  const s2 = G.action(free(st), 'a', { type: 'knock', i: 0 });
  assert.throws(() => G.action(free(s2), 'b', { type: 'knock', i: 0 }), /block/);
  assert.equal(s2.order[s2.turn], 'b');
});
test('solo adds a computer; random games finish', () => {
  const solo = G.create(['a']); assert.equal(solo.order.length, 2); assert.equal(solo.bots.length, 1);
  for (let n = 1; n <= 4; n++) {
    let st = G.create(['a', 'b', 'c', 'd'].slice(0, n), { cpus: n === 1 ? '2' : '0' });
    for (let i = 0; i < 200 && !st.finished && !st.ending; i++) {
      const pid = st.order[st.turn], g = st.grid.map((x, k) => x ? k : -1).filter(k => k >= 0);
      st = G.action(free(st), pid, { type: 'knock', i: g[Math.floor(Math.random() * g.length)] });
    }
    assert.ok(st.ending); st = G.tick(st);
    assert.ok(st.finished);
  }
});
test('computer ticks play on', () => {
  let st = G.create(['a']); st = G.action(free(st), 'a', { type: 'knock', i: 0 });
  assert.ok(st.wakeAt); st = G.tick(st); assert.equal(st.order[st.turn], 'a'); assert.equal(st.seq, 2);
});
test('turns are paced so the TV can show them, and computers wait for it', () => {
  let st = G.create(['a']);
  const t0 = Date.now(); st = G.action(free(st), 'a', { type: 'knock', i: 0 });
  assert.ok(st.busyUntil - t0 >= 3500, 'turn animation time');
  assert.ok(st.wakeAt - st.busyUntil >= 1000, 'computer waits and thinks after the animation');
  assert.throws(() => G.action(st, 'a', { type: 'knock', i: 1 }), /turn|Hold on/);
});
test('a chain adds time and the view shows how steady the critter is', () => {
  let st = G.create(['a', 'b']); st.grid = new Array(36).fill(false);
  for (const i of [12, 13, 14, 15, 20, 21, 24, 25]) st.grid[i] = true;
  const t0 = Date.now(); const s2 = G.action(free(st), 'a', { type: 'knock', i: 24 });
  assert.deepEqual(s2.last.fell, [25]); assert.ok(s2.busyUntil - t0 >= G.PLAY_MS + 250);
  assert.equal(G.publicView(s2).steady, 4);
});
