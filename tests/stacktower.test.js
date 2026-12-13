'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../games/stacktower');

const calm = () => [0, 0];
const ready = (st) => ({ ...st, busyUntil: 0, selAt: Date.now() - 5000 });
const pull = (st, pid, L, s, ms = 2500, jitter = 0, rng = calm) => S.action(ready(st), pid, { type: 'pull', layer: L, slot: s, ms, jitter }, rng);
const place = (st, pid, s, rng = calm) => S.action(st, pid, { type: 'place', slot: s }, rng);
const cur = (st) => st.order[st.turn];

test('a fresh tower is rock solid; centre of mass maths', () => {
  const st = S.create(['a']);
  assert.equal(st.layers.length, 16);
  assert.ok(S.stability(st.layers).margin >= 1.4);
  // a lone edge block on layer 0 with a centred load: the load is outside it
  const L = st.layers.map(l => l.slice()); L[0] = [true, false, false];
  assert.ok(S.stability(L).margin < 0);
  // a lone centre block still carries a centred load
  L[0] = [false, true, false];
  assert.ok(S.stability(L).margin > 0.3);
  // two edge blocks: still supported
  L[0] = [true, false, true]; assert.ok(S.stability(L).margin > 1);
  // an empty layer anywhere below weight drops everything
  L[0] = [false, false, false]; assert.ok(S.stability(L).margin < 0);
});

test('a lopsided top shifts the centre of mass and eats the margin', () => {
  const st = S.create(['a'], { layers: 12 });
  let L = st.layers.map(l => l.slice());
  L[11] = [true, false, false]; L[10] = [true, false, false]; L[9] = [true, false, false];
  const m0 = S.stability(st.layers).margin, m1 = S.stability(L).margin;
  assert.ok(m1 < m0);
});

test('stress grows with haste, jerk and load; slow pulls are calm', () => {
  const calmS = S.pullStress(2500, 0, 0), fast = S.pullStress(300, 0, 0), jerky = S.pullStress(2500, 1, 0), low = S.pullStress(2500, 0, 50);
  assert.equal(calmS, 0);
  assert.ok(fast >= 1 && jerky > 0.5 && low > calmS);
  assert.ok(S.pullStress(1000, 0, 0) < fast && S.pullStress(1000, 0, 0) > 0);
});

test('legal pulls: not the top layer, not the last block of a layer, only present blocks', () => {
  let st = S.create(['a', 'b'], { layers: 12 });
  assert.ok(!S.legalPull(st.layers, 11, 0), 'top layer is off limits');
  assert.ok(S.legalPull(st.layers, 0, 1));
  st = pull(st, 'a', 3, 0); st = place(st, 'a', 0);
  st = pull(st, 'b', 3, 2);
  assert.ok(!S.legalPull(st.layers, 3, 1), 'last block of the layer stays');
  assert.throws(() => S.action(ready(st), 'b', { type: 'select', layer: 3, slot: 1 }), /Place your block|can't take/);
});

test('turn order: pull, place, then the next player; wrong player and wrong phase are refused', () => {
  let st = S.create(['a', 'b', 'c'], { layers: 12 });
  assert.equal(cur(st), 'a');
  assert.throws(() => pull(st, 'b', 2, 1), /not your turn/);
  assert.throws(() => place(st, 'a', 0), /Pull a block first/);
  st = pull(st, 'a', 2, 1);
  assert.equal(st.phase, 'place'); assert.equal(st.pulls.a, 1); assert.equal(cur(st), 'a');
  assert.throws(() => pull(st, 'a', 2, 0), /Place your block/);
  assert.deepEqual(S.publicView(st).free, [0, 1, 2], 'a full top layer starts a new one');
  st = place(st, 'a', 1);
  assert.equal(st.layers.length, 13); assert.equal(cur(st), 'b'); assert.equal(st.phase, 'pick');
  assert.deepEqual(st.layers[12], [false, true, false]);
  assert.throws(() => place({ ...st, phase: 'place' }, 'b', 1), /free/);
  assert.throws(() => S.action(st, 'zed', { type: 'select', layer: 1, slot: 1 }), /watching/);
});

test('careful pulls from a healthy tower never fall; a hasty pull on a thin tower can', () => {
  let st = S.create(['a', 'b'], { layers: 12 });
  for (let i = 0; i < 4; i++) { st = pull(st, cur(st), i, 1, 2500, 0, () => [1, 1]); assert.ok(!st.finished); st = place(st, cur(st), S.freeSlots(st.layers)[0], () => [0, 0]); }
  // hollow out layer 0 to the centre block and load the top on one side
  let thin = S.create(['a'], { layers: 12 });
  thin.layers = thin.layers.map(l => l.slice()); thin.layers[0] = [false, true, true]; thin.layers[1] = [true, true, true];
  thin.layers[11] = [false, false, true];
  const m = S.stability(thin.layers).margin;
  assert.ok(m > 0 && m < 0.6, 'thin but standing, margin ' + m);
  const calmPull = pull(thin, 'a', 0, 2, 2500, 0, () => [1, 0]);
  assert.ok(!calmPull.finished || calmPull.last.fall, 'result is deterministic with fixed noise');
  const gentle = pull({ ...thin, wobble: 0 }, 'a', 4, 1, 2500, 0, () => [1, 1]);
  assert.ok(!gentle.finished, 'a slow pull higher up keeps standing');
  const hasty = pull({ ...thin, wobble: 0 }, 'a', 4, 1, 200, 1, () => [3, 0]);
  assert.ok(hasty.finished && hasty.last.fall, 'hasty and jerky with the same tower collapses');
});

test('leftover wobble makes the next pull riskier', () => {
  let st = S.create(['a', 'b'], { layers: 12 });
  st = pull(st, 'a', 1, 1, 200, 1);
  assert.ok(st.wobble > 0.4);
  const st2 = place(st, 'a', 0);
  assert.ok(st2.wobble < st.wobble && st2.wobble > 0.1);
  const calmWobble = S.pullStress(2500, 0, 20);
  assert.ok((calmWobble + st2.wobble) * 0.3 > calmWobble * 0.3);
});

test('pulling the support from under the load collapses and ends the game', () => {
  let st = S.create(['a', 'b']);
  st.layers = st.layers.map(l => l.slice()); st.layers[0] = [true, true, false];
  st = pull(st, 'a', 0, 1, 2500, 0);       // leaves a lone edge block under a centred tower
  assert.ok(st.finished); assert.equal(st.loser, 'a'); assert.ok(st.last.collapse && typeof st.last.collapse.seed === 'number');
  const v = S.publicView(st);
  assert.equal(v.results.find(r => r.id === 'a').win, false); assert.equal(v.results.find(r => r.id === 'b').win, true);
  assert.throws(() => S.action(st, 'b', { type: 'select', layer: 1, slot: 0 }), /over/);
});

test('placing the block badly can topple the tower too', () => {
  let st = S.create(['a', 'b'], { layers: 12 });
  st.layers = st.layers.map(l => l.slice());
  st.layers[0] = [false, true, false];            // everything stands on one centre block
  for (let j = 1; j < 11; j++) st.layers[j] = [false, true, false];
  st.layers[11] = [true, true, true];
  st = { ...st, phase: 'place', hand: { layer: 3, slot: 0 } };
  const before = S.stability(st.layers).margin;
  assert.ok(before > 0);
  const placed = place(st, 'a', 0);               // new layer 12 slot 0: shifts the COM
  assert.equal(placed.layers.length, 13);
  assert.equal(placed.loser === 'a', S.stability(placed.layers).margin < 0);   // (no safe pulls left is a draw, loser null)
});

test('a phone cannot claim a slower pull than the time that really passed', () => {
  let st = S.create(['a', 'b'], { layers: 12 });
  const fresh = S.action({ ...st, busyUntil: Date.now() - 10 }, 'a', { type: 'pull', layer: 1, slot: 1, ms: 9000, jitter: 0 }, calm);
  assert.ok(fresh.last.ms < 2000, 'no pick yet: counted from when the turn began');
  st = { ...st, busyUntil: 0 };
  st = S.action(st, 'a', { type: 'select', layer: 1, slot: 1 });
  const quick = S.action({ ...st, busyUntil: 0 }, 'a', { type: 'pull', layer: 1, slot: 1, ms: 9000, jitter: 0 }, calm);
  assert.ok(quick.last.ms <= 600, 'only ~0.4 s since the pick');
});

test('solo run scores pulls; a full random game finishes', () => {
  let st = S.create(['a'], { layers: 12 });
  for (let i = 0; i < 400 && !st.finished; i++) {
    if (st.phase === 'pick') {
      let L = -1, s = -1;
      outer: for (let l = 0; l < st.layers.length - 1; l++) for (let k = 0; k < 3; k++) if (S.legalPull(st.layers, l, k)) { L = l; s = k; break outer; }
      st = S.action(ready(st), 'a', { type: 'pull', layer: L, slot: s, ms: 150, jitter: 1 });
    } else st = S.action(st, 'a', { type: 'place', slot: S.freeSlots(st.layers)[0] });
  }
  assert.ok(st.finished, 'sloppy solo play eventually topples it');
  const v = S.publicView(st);
  assert.equal(v.results[0].score, st.pulls.a); assert.ok(v.results[0].win);
});

test('the highest complete layer is locked while a new top layer is being built', () => {
  let st = S.create(['a', 'b'], { layers: 12 });
  assert.ok(S.legalPull(st.layers, 10, 0) && !S.legalPull(st.layers, 11, 0));
  st = pull(st, 'a', 3, 0); st = place(st, 'a', 0);
  assert.equal(st.layers.length, 13);
  assert.ok(S.legalPull(st.layers, 10, 0), 'two below the top is fine');
  assert.ok(!S.legalPull(st.layers, 11, 0), 'full layer under the unfinished top is locked');
  assert.ok(!S.legalPull(st.layers, 12, 0));
  assert.throws(() => S.action(ready(st), 'b', { type: 'select', layer: 11, slot: 0 }), /can't take/);
});

test('the view tells phones what to draw: selection and the last pull', () => {
  let st = S.create(['a', 'b'], { layers: 12 });
  st = S.action(ready(st), 'a', { type: 'select', layer: 4, slot: 2 });
  const v = S.publicView(st);
  assert.deepEqual(v.sel, { layer: 4, slot: 2 }); assert.equal(v.current, 'a'); assert.equal(v.phase, 'pick');
});
