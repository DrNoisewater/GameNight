'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../games/reflex');

const start = (st, now = Date.now()) => R.tick({ ...st, startAt: now - 1 }, now);   // jump to the first/next call
const doit = (st, pid, g) => R.action(st, pid, { type: 'do', gesture: g, seq: st.seq });
const right = (st, pid) => doit(st, pid, st.cmd);
const wrong = (st) => R.CMDS.find(c => c !== st.cmd);

test('windows shrink with the rounds but never below the floor', () => {
  assert.ok(R.windowMs(1, 'tap') > R.windowMs(10, 'tap'));
  assert.equal(R.windowMs(50, 'tap'), 1400);
  assert.ok(R.windowMs(50, 'shake') > R.windowMs(50, 'tap'), 'shake gets extra time');
  assert.ok(R.gapMs(1) > R.gapMs(30) && R.gapMs(99) === 800);
});

test('a call is only open after the countdown; moves before it do not count', () => {
  let st = R.create(['a', 'b']);
  assert.equal(st.phase, 'ready');
  assert.equal(doit(st, 'a', 'tap'), st, 'ignored while getting ready');
  st = start(st);
  assert.equal(st.phase, 'call'); assert.equal(st.round, 1); assert.ok(R.CMDS.includes(st.cmd));
  assert.ok(st.deadline > Date.now());
});

test('the right move scores, the wrong move puts you out, stale calls are ignored', () => {
  let st = start(R.create(['a', 'b', 'c']));
  st = right(st, 'a'); assert.equal(st.scores.a, 1); assert.ok('a' in st.done);
  assert.equal(right(st, 'a'), st, 'only counts once');
  assert.equal(R.action(st, 'b', { type: 'do', gesture: st.cmd, seq: st.seq - 1 }), st, 'old call ignored');
  st = doit(st, 'b', wrong(st));
  assert.equal(st.alive.b, false); assert.equal(st.outRound.b, 1);
  assert.throws(() => R.action(st, 'zz', { type: 'do', gesture: 'tap', seq: 1 }), /watching/);
});

test('everyone done early moves on to the next call; slow players are put out on tick', () => {
  let st = start(R.create(['a', 'b', 'c']));
  st = right(st, 'a'); st = right(st, 'b');
  assert.equal(st.phase, 'call', 'c still has time');
  const late = st.deadline + R.GRACE;
  st = R.tick(st, late - 1); assert.equal(st.phase, 'call', 'grace not over yet');
  st = R.tick(st, late);
  assert.equal(st.alive.c, false); assert.equal(st.phase, 'gap'); assert.ok(st.outNow.some(o => o.id === 'c' && o.why === 'slow'));
  const n = R.tick({ ...st, startAt: 0 }, Date.now());
  assert.equal(n.round, 2); assert.equal(n.phase, 'call'); assert.ok(n.seq === 2 && !Object.keys(n.done).length);
  st = right(n, 'a'); st = right(st, 'b');
  assert.equal(st.phase, 'gap', 'all alive players done');
});

test('last one standing wins; all out in the same round is a shared win', () => {
  let st = start(R.create(['a', 'b', 'c']));
  st = doit(st, 'b', wrong(st));
  st = doit(st, 'c', wrong(st));
  assert.ok(st.finished); assert.deepEqual(st.winners, ['a']);
  const v = R.publicView(st);
  assert.equal(v.results[0].id, 'a'); assert.ok(v.results[0].win); assert.ok(!v.results[1].win);

  st = start(R.create(['a', 'b']));
  st = R.tick(st, st.deadline + R.GRACE + 1);
  assert.ok(st.finished); assert.deepEqual(st.winners.sort(), ['a', 'b']);
  assert.match(R.publicView(st).resultNote, /together/);
});

test('solo: score counts completed calls and the run ends on a miss', () => {
  let st = start(R.create(['a']));
  for (let i = 0; i < 6; i++) { st = right(st, 'a'); assert.equal(st.phase, 'gap'); st = R.tick({ ...st, startAt: 0 }, Date.now()); }
  assert.equal(st.scores.a, 6); assert.equal(st.round, 7);
  st = doit(st, 'a', wrong(st));
  assert.ok(st.finished);
  const v = R.publicView(st);
  assert.equal(v.results[0].score, 6); assert.match(v.resultNote, /6 calls/);
});

test('rounds keep coming and calls vary (crypto picks)', () => {
  let st = start(R.create(['a']));
  const seen = new Set();
  for (let i = 0; i < 60; i++) { seen.add(st.cmd); st = right(st, 'a'); st = R.tick({ ...st, startAt: 0 }, Date.now()); }
  assert.equal(seen.size, 4);
  assert.ok(st.windowMs <= R.windowMs(1, 'shake'));
});

test('late actions past the grace are ignored (tick decides)', () => {
  let st = start(R.create(['a', 'b']));
  st = { ...st, deadline: Date.now() - R.GRACE - 50 };
  assert.equal(right(st, 'a'), st);
});

test('calls are slow enough to follow: the first call gets a few seconds, and a pause separates calls', () => {
  assert.ok(R.windowMs(1, 'tap') >= 3000);
  assert.ok(R.gapMs(1) >= 1000 && R.gapMs(40) >= 800);
  assert.ok(R.windowMs(30, 'tap') >= 1400, 'never faster than 1.4 s');
});
