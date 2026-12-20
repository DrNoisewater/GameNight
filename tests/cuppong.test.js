'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../games/cuppong');

const ready = (st) => ({ ...st, busyUntil: 0 });
// Throw straight at cup `id` of the opposing team with a perfect flick and no wobble.
function at(st, pid, cupId, roll = 0.9, dx = 0, dd = 0) {
  const foe = 1 - st.turn.team, cup = st.teams[foe].cups.find(c => c.id === cupId);
  return C.action(ready(st), pid, { type: 'throw', x: cup.x + dx, d: cup.d + dd }, () => [0, 0, roll]);
}
const cur = (st) => C.publicView(st).current;
const miss = (st, pid) => C.action(ready(st), pid, { type: 'throw', x: 0.28, d: 1.75 }, () => [0, 0, 0.9]);

test('formations are tight triangles with the right counts', () => {
  for (const n of [10, 6, 3, 1]) assert.equal(C.formation(n).length, n);
  const f = C.formation(10);
  assert.ok(f.every(c => Math.abs(c.x) < 0.2 && c.d > 1.9 && c.d < 2.3));
});

test('landing: the throw lands where the pull aimed, plus only the wobble', () => {
  const aim = { x: 0.05, d: 2.0 };
  const p = C.landing(aim, [0, 0]);
  assert.ok(p.x === 0.05 && p.d === 2.0);
  const q = C.landing(aim, [1, -1]);
  assert.ok(Math.abs(q.x - 0.05 - C.SIGMA) < 1e-9 && Math.abs(q.d - 2.0 + C.SIGMA) < 1e-9);
  assert.ok(C.WOBBLE_R > C.SIGMA * 2 && C.WOBBLE_R < C.SINK, 'the wobble circle is smaller than a cup mouth');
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
  assert.throws(() => C.action(ready(st), st.teams[1 - first].ids[0], { type: 'throw', x: 0, d: 2 }), /not your turn/);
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

test('last cup starts a redemption turn; a miss ends the game for the cup winners', () => {
  let st = C.create(['a', 'b']);
  const t = st.turn.team, p = cur(st), foe = 1 - t;
  st.teams[foe].cups = st.teams[foe].cups.slice(0, 1);
  st = at(st, p, st.teams[foe].cups[0].id);
  assert.ok(!st.finished); assert.equal(st.turn.team, foe); assert.deepEqual(st.redeem, { winner: t });
  const q = cur(st);
  assert.ok(st.teams[foe].ids.includes(q));
  st = at(st, q, st.teams[t].cups[0].id);          // redemption: sinks one, keeps going
  assert.ok(!st.finished); assert.equal(st.turn.team, foe);
  st = miss(st, q);
  assert.ok(st.finished); assert.equal(st.winnerTeam, t);
  const v = C.publicView(st);
  assert.equal(v.results.find(r => r.id === p).win, true);
  assert.equal(v.results.find(r => r.id !== p).win, false);
  assert.throws(() => C.action(ready(st), p, { type: 'aim', x: 0, d: 2 }), /over/);
});

test('redemption that clears every cup goes to 3-cup overtime', () => {
  let st = C.create(['a', 'b']);
  const t = st.turn.team, p = cur(st), foe = 1 - t;
  st.teams[foe].cups = st.teams[foe].cups.slice(0, 1);
  st.teams[t].cups = st.teams[t].cups.slice(0, 1);
  st = at(st, p, st.teams[foe].cups[0].id);
  const q = cur(st);
  st = at(st, q, st.teams[t].cups[0].id);
  assert.ok(!st.finished); assert.ok(st.overtime); assert.equal(st.redeem, null);
  assert.equal(st.teams[0].cups.length, 3); assert.equal(st.teams[1].cups.length, 3);
  assert.equal(st.turn.team, t, 'the team that was winning throws first');
});

test('solo game: the computer plays its turns from tick and a full game finishes', () => {
  let st = C.create(['a'], { cpu: 'hard' });
  assert.equal(st.order.length, 2); assert.equal(st.bots[0].id, 'cpu1');
  for (let i = 0; i < 4000 && !st.finished; i++) {
    if (cur(st) === 'cpu1') st = C.tick({ ...st, busyUntil: 0 });
    else {
      const foe = 1 - st.turn.team, cups = st.teams[foe].cups, c = cups[i % cups.length];
      st = C.action(ready(st), 'a', { type: 'throw', x: c.x, d: c.d });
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
      st = C.action(ready(st), cur(st), { type: 'throw', x: c.x + (i % 3) * 0.02, d: c.d });
    }
    assert.ok(st.finished, n + ' players');
  }
});
