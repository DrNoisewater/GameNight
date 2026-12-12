'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../games/cuppong');

const ready = (st) => ({ ...st, busyUntil: 0 });
// Throw straight at cup `id` of the opposing team with a perfect flick and no wobble.
function at(st, pid, cupId, roll = 0.9, dx = 0, dd = 0) {
  const foe = 1 - st.turn.team, cup = st.teams[foe].cups.find(c => c.id === cupId);
  const speed = C.idealSpeed(cup.d + dd);
  return C.action(ready(st), pid, { type: 'throw', x: cup.x + dx, d: cup.d + dd, vx: 0, vy: -speed }, () => [0, 0, roll]);
}
const cur = (st) => C.publicView(st).current;
const miss = (st, pid) => C.action(ready(st), pid, { type: 'throw', x: 0.28, d: 1.75, vx: 0, vy: -C.idealSpeed(1.75) }, () => [0, 0, 0.9]);

test('formations are tight triangles with the right counts', () => {
  for (const n of [10, 6, 3, 1]) assert.equal(C.formation(n).length, n);
  const f = C.formation(10);
  assert.ok(f.every(c => Math.abs(c.x) < 0.2 && c.d > 1.9 && c.d < 2.3));
});

test('landing: ideal flick lands on the aim, soft falls short, hard flies long, sideways pulls', () => {
  const aim = { x: 0.05, d: 2.0 };
  const p = C.landing(aim, 0, -C.idealSpeed(2.0), [0, 0]);
  assert.ok(Math.abs(p.x - 0.05) < 1e-9 && Math.abs(p.d - 2.0) < 1e-9);
  assert.ok(C.landing(aim, 0, -1, [0, 0]).d < 1.97);
  assert.ok(C.landing(aim, 0, -4, [0, 0]).d > 2.05);
  assert.ok(C.landing(aim, 1, -2, [0, 0]).x > 0.05);
});

test('judge: sunk, rim (roll decides) and miss', () => {
  const cups = C.formation(10).map((c, i) => ({ id: i, ...c }));
  const c = cups[0];
  assert.equal(C.judge(cups, c.x, c.d, 0.9).result, 'sunk');
  assert.equal(C.judge(cups, c.x + 0.045, c.d - 0.03, 0.9).result, 'rim');
  assert.equal(C.judge(cups, c.x + 0.045, c.d - 0.03, 0.1).result, 'sunk');
  assert.equal(C.judge(cups, 0.3, 1.7, 0.1).result, 'miss');
});

test('two balls a turn, then the other team; thrower rotates within the team', () => {
  let st = C.create(['a', 'b', 'c', 'd']);
  const first = st.turn.team;
  const who = cur(st);
  assert.ok(st.teams[first].ids.includes(who));
  assert.throws(() => C.action(ready(st), st.teams[1 - first].ids[0], { type: 'throw', x: 0, d: 2, vx: 0, vy: -2 }), /not your turn/);
  st = miss(st, who); assert.equal(st.turn.ball, 2); assert.equal(cur(st), who);
  st = miss(st, who);
  assert.equal(st.turn.team, 1 - first); assert.equal(st.turn.ball, 1);
  const o1 = cur(st); st = miss(st, o1); st = miss(st, o1);
  assert.equal(st.turn.team, first);
  assert.notEqual(cur(st), who, 'second member of the team now throws');
  assert.equal(cur(st), st.teams[first].ids[1]);
});

test('a hit removes a cup; both hit gives the balls back', () => {
  let st = C.create(['a', 'b']);
  const t = st.turn.team, p = cur(st);
  st = at(st, p, 0); assert.equal(st.teams[1 - t].cups.length, 9);
  st = at(st, p, 1);
  assert.equal(st.teams[1 - t].cups.length, 8);
  assert.equal(st.turn.team, t, 'balls back: same team again'); assert.ok(st.turn.back); assert.equal(st.turn.ball, 1);
  assert.equal(st.hits[p], 2);
  st = at(st, p, 2); st = miss(st, p);
  assert.equal(st.turn.team, 1 - t, 'one hit only: turn passes on');
});

test('re-rack at 6 cups (once per size) keeps ids and tightens the triangle', () => {
  let st = C.create(['a', 'b']);
  const t = st.turn.team, p = cur(st), foe = 1 - t;
  st.teams[foe].cups = st.teams[foe].cups.slice(0, 7);
  st = at(st, p, st.teams[foe].cups[6].id); st = miss(st, p);
  assert.equal(st.teams[foe].cups.length, 6);
  assert.ok(st.last.rerack);
  const f = C.formation(6);
  assert.deepEqual(st.teams[foe].cups.map(c => [c.x, c.d]), f.map(c => [c.x, c.d]));
  assert.equal(st.teams[foe].reracked[6], true);
});

test('last cup wins and the results are filled in', () => {
  let st = C.create(['a', 'b']);
  const t = st.turn.team, p = cur(st), foe = 1 - t;
  st.teams[foe].cups = st.teams[foe].cups.slice(0, 1);
  st = at(st, p, st.teams[foe].cups[0].id);
  assert.ok(st.finished); assert.equal(st.winnerTeam, t);
  const v = C.publicView(st);
  assert.equal(v.results.find(r => r.id === p).win, true);
  assert.equal(v.results.find(r => r.id !== p).win, false);
  assert.throws(() => C.action(ready(st), p, { type: 'aim', x: 0, d: 2 }), /over/);
});

test('busy window blocks a second throw; watchers cannot throw; weak flick refused', () => {
  let st = C.create(['a', 'b']);
  const p = cur(st);
  assert.throws(() => C.action(st, p, { type: 'throw', x: 0, d: 2, vx: 0, vy: -2 }), /flying/);
  assert.throws(() => C.action(ready(st), 'zed', { type: 'aim', x: 0, d: 2 }), /watching/);
  assert.throws(() => C.action(ready(st), p, { type: 'throw', x: 0, d: 2, vx: 0, vy: -0.1 }), /Flick/);
  st = C.action(st, p, { type: 'aim', x: 9, d: 0 }); assert.deepEqual(st.aim, { x: 0.3, d: 1.7 });
});

test('solo game: the computer plays its turns from tick and a full game finishes', () => {
  let st = C.create(['a'], { cpu: 'hard' });
  assert.equal(st.order.length, 2); assert.equal(st.bots[0].id, 'cpu1');
  for (let i = 0; i < 4000 && !st.finished; i++) {
    if (cur(st) === 'cpu1') st = C.tick({ ...st, busyUntil: 0 });
    else {
      const foe = 1 - st.turn.team, cups = st.teams[foe].cups, c = cups[i % cups.length];
      st = C.action(ready(st), 'a', { type: 'throw', x: c.x, d: c.d, vx: 0, vy: -C.idealSpeed(c.d) });
    }
  }
  assert.ok(st.finished, 'game ends');
  assert.ok(C.publicView(st).results.length === 2);
  assert.ok(!('wakeAt' in st) || st.wakeAt === null);
});

test('random play with 3 and 6 players finishes (crypto wobble)', () => {
  for (const n of [3, 6]) {
    const seats = Array.from({ length: n }, (_, i) => 'p' + i);
    let st = C.create(seats);
    for (let i = 0; i < 6000 && !st.finished; i++) {
      const foe = 1 - st.turn.team, cups = st.teams[foe].cups, c = cups[i % cups.length];
      st = C.action(ready(st), cur(st), { type: 'throw', x: c.x, d: c.d, vx: 0, vy: -C.idealSpeed(c.d) - (i % 3) * 0.15 });
    }
    assert.ok(st.finished, n + ' players');
  }
});
