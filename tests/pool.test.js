'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../games/pool');
const { simulate, canPlace, TABLE } = require('../lib/pool-physics');

const fresh = () => ({ ...P.create(['a', 'b', 'c'], { break: 'first' }), isBreak: false, ballInHand: null });
const res = (st, o) => ({ balls: st.balls.map((p, i) => (o.potted || []).includes(i) ? null : p), potted: [], firstHit: 1, railAfterHit: true, ...o });

test('teams alternate seats and rotate shooters', () => {
  const st = P.create(['a', 'b', 'c'], { break: 'first' });
  assert.deepEqual(st.teams, [['a', 'c'], ['b']]);
  assert.equal(st.ballInHand, 'kitchen');
  let s = P.judge({ ...st, isBreak: false }, res(st, { potted: [] }), 'a');
  assert.equal(s.side, 1);
  s = P.judge(s, res(s, { firstHit: 2 }), 'b');
  assert.equal(P.publicView(s).current, 'c');
});

test('scratch is a foul: other side gets ball in hand anywhere', () => {
  const st = fresh();
  const s = P.judge(st, res(st, { potted: [0, 3], firstHit: 3 }), 'a');
  assert.equal(s.side, 1); assert.equal(s.ballInHand, 'anywhere'); assert.equal(s.balls[0], null); assert.ok(s.last.foul);
  assert.equal(s.groups, null, 'no group from a foul');
});

test('open table: first legal pot picks the group and continues the turn', () => {
  const st = fresh();
  const s = P.judge(st, res(st, { potted: [11], firstHit: 11 }), 'a');
  assert.deepEqual(s.groups, ['stripes', 'solids']); assert.equal(s.side, 0); assert.ok(!s.last.foul);
});

test('hitting the wrong group first, or no cushion after contact, is a foul', () => {
  const st = { ...fresh(), groups: ['solids', 'stripes'] };
  let s = P.judge(st, res(st, { firstHit: 12 }), 'a');
  assert.ok(s.last.foul); assert.equal(s.ballInHand, 'anywhere');
  s = P.judge(st, res(st, { firstHit: 2, railAfterHit: false }), 'a');
  assert.ok(s.last.foul && /cushion/.test(s.last.text));
  s = P.judge(st, res(st, { firstHit: null }), 'a');
  assert.ok(s.last.foul);
  s = P.judge(st, res(st, { firstHit: 2, potted: [12] }), 'a'); // legal, but only the opponent's ball went in
  assert.ok(!s.last.foul); assert.equal(s.side, 1);
});

test('the 8: early = loss, after clearing = win, with a scratch = loss, on the break = respotted', () => {
  const st = { ...fresh(), groups: ['solids', 'stripes'] };
  let s = P.judge(st, res(st, { firstHit: 1, potted: [8] }), 'a');
  assert.ok(s.finished); assert.equal(s.winner, 1);
  const cleared = { ...st, balls: st.balls.map((p, i) => i >= 1 && i <= 7 ? null : p) };
  s = P.judge(cleared, res(cleared, { firstHit: 8, potted: [8] }), 'a');
  assert.ok(s.finished); assert.equal(s.winner, 0);
  s = P.judge(cleared, res(cleared, { firstHit: 8, potted: [8, 0] }), 'a');
  assert.ok(s.finished); assert.equal(s.winner, 1);
  s = P.judge(cleared, res(cleared, { firstHit: 9 }), 'a');
  assert.ok(s.last.foul, 'must hit the 8 first once cleared');
  const brk = P.create(['a', 'b'], { break: 'first' });
  s = P.judge(brk, res(brk, { firstHit: 1, potted: [8] }), 'a');
  assert.ok(!s.finished); assert.ok(s.balls[8]); assert.equal(s.groups, null);
});

test('physics: a straight shot sinks a ball in the corner and nothing leaves the table', () => {
  const balls = Array(16).fill(null);
  balls[0] = [0.3, -0.26]; balls[1] = [0.7, 0.14];
  const r = simulate(balls, { angle: Math.PI / 4, speed: 3 });
  assert.deepEqual(r.potted, [1]); assert.equal(r.firstHit, 1); assert.equal(r.pockets[1], 2);
  assert.ok(r.balls[0] && Math.abs(r.balls[0][0]) < TABLE.L / 2 && Math.abs(r.balls[0][1]) < TABLE.W / 2);
});

test('ball in hand: kitchen on the break, no overlaps', () => {
  let st = P.create(['a', 'b'], { break: 'first' });
  assert.throws(() => P.action(st, 'a', { type: 'place', x: 0.5, y: 0 }));
  st = P.action(st, 'a', { type: 'place', x: -0.8, y: 0.1 });
  assert.deepEqual(st.balls[0], [-0.8, 0.1]);
  assert.throws(() => P.action(st, 'b', { type: 'shoot', angle: 0, power: 1 }), /turn/);
  assert.ok(!canPlace(st.balls, st.balls[5][0], st.balls[5][1], false));
});

test('a full game with random aimed shots finishes', () => {
  let st = P.create(['a', 'b'], {});
  for (let n = 0; n < 800 && !st.finished; n++) {
    const pid = P.publicView(st).current;
    st = { ...st, busyUntil: 0 };
    if (st.ballInHand) {
      for (let k = 0; k < 200; k++) {
        const x = (Math.random() - 0.5) * 2.1, y = (Math.random() - 0.5) * 1.0;
        try { st = P.action(st, pid, { type: 'place', x, y }); break; } catch {}
      }
    }
    const targets = st.balls.map((p, i) => i && p ? i : 0).filter(Boolean);
    const t = st.balls[targets[Math.floor(Math.random() * targets.length)]], c = st.balls[0];
    const angle = Math.atan2(t[1] - c[1], t[0] - c[0]) + (Math.random() - 0.5) * 0.08;
    st = P.action(st, pid, { type: 'aim', angle });
    st = P.action(st, pid, { type: 'shoot', angle, power: 0.3 + Math.random() * 0.7, sx: Math.random() - 0.5, sy: Math.random() - 0.5 });
    assert.ok(st.shot.frames.length > 0);
  }
  assert.ok(st.finished, 'game should finish');
  const v = P.publicView(st, { players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] });
  assert.equal(v.results.filter(r => r.win).length, 1);
  assert.equal(P.privateView(st, 'a').shot.frames, undefined, 'phones never get replay frames');
});

test('solo: the computer breaks, aims and plays its turns', () => {
  for (const level of ['easy', 'hard']) {
    let st = P.create(['a'], { cpu: level, break: 'first' });
    assert.deepEqual(st.teams, [['a'], ['cpu1']]);
    let botShots = 0;
    for (let n = 0; n < 600 && !st.finished; n++) {
      const pid = P.publicView(st).current;
      st = { ...st, busyUntil: 0 };
      if (pid === 'cpu1') { st = P.tick(st, Date.now()); assert.ok(st.plan); st = P.tick(st, Date.now()); botShots++; continue; }
      if (st.ballInHand) for (let k = 0; k < 200; k++) { try { st = P.action(st, pid, { type: 'place', x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) }); break; } catch {} }
      st = P.action(st, pid, { type: 'shoot', angle: Math.random() * 7, power: 0.2 + Math.random() * 0.5 });
    }
    assert.ok(botShots > 0 && st.finished, level);
  }
});
