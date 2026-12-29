'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('../games/hearts');

const C = (r, s, id) => ({ id, r, s });
function table(over = {}) { return Object.assign(h.create(['a'], {}), over); }
function playing(hands, extra = {}) {
  const st = table();
  st.order.forEach((id, i) => { st.hands[id] = hands[i]; });
  Object.assign(st, { phase: 'play', passDir: 'none', trick: [], trickNo: 1, broken: false, turn: 0, seen: [], passed: {}, received: {} }, extra);
  return JSON.parse(JSON.stringify(st));
}
function fullGame(seats, opts) {
  let st = h.create(seats, opts);
  for (let i = 0; i < 40000 && !st.finished; i++) {
    if (st.phase === 'scored') { for (const s of seats) if (st.phase === 'scored') st = h.action(st, s, { type: 'next' }); if (st.phase === 'scored') st = h.tick(st); continue; }
    if (st.phase === 'trickEnd') { st = h.tick(st); continue; }
    if (st.phase === 'pass') {
      for (const s of seats) if (!st.passed[s]) st = h.action(st, s, { type: 'pass', cards: st.hands[s].slice(0, 3).map(c => c.id) });
      if (st.phase === 'pass') st = h.tick(st); continue;
    }
    const cur = st.order[st.turn];
    if (/^cpu/.test(cur)) { st = h.tick(st); continue; }
    const l = h.legalCards(st, cur);
    st = h.action(st, cur, { type: 'play', card: l[Math.floor(Math.random() * l.length)].id });
  }
  return st;
}
test('hearts: setup fills seats, deals 13, first hand passes left', () => {
  const st = h.create(['a'], {});
  assert.equal(st.order.length, 4);
  assert.equal(st.order.filter(x => x.startsWith('cpu')).length, 3);
  assert.ok(Object.values(st.hands).every(x => x.length === 13));
  assert.equal(st.passDir, 'left'); assert.equal(st.phase, 'pass');
  assert.throws(() => h.create([], {}));
  assert.equal(h.create(['a'], { target: 50 }).target, 50);
});
test('hearts: passing moves exactly the chosen cards in the right direction', () => {
  let st = h.create(['a'], {});
  const a = st.order.indexOf('a');
  const mine = st.hands.a.slice(0, 3).map(c => c.id);
  assert.throws(() => h.action(st, 'a', { type: 'pass', cards: mine.slice(0, 2) }), /three/);
  assert.throws(() => h.action(st, 'a', { type: 'pass', cards: [9999, 9998, 9997] }), /not in your hand/);
  const before = JSON.stringify(st);
  st = h.action(st, 'a', { type: 'pass', cards: mine });
  assert.notEqual(JSON.stringify(st), before);
  assert.throws(() => h.action(st, 'a', { type: 'pass', cards: mine }), /already/);
  while (st.phase === 'pass') st = h.tick(st);
  const left = st.order[(a + 1) % 4];
  for (const id of mine) assert.ok(st.hands[left].some(c => c.id === id));
  assert.ok(st.hands.a.every(c => !mine.includes(c.id)));
  assert.ok(Object.values(st.hands).every(x => x.length === 13));
  assert.equal(st.phase, 'play');
});
test('hearts: 2 of clubs leads, no points on the first trick, must follow suit', () => {
  const st = playing([
    [C('2', 'c', 1), C('K', 'c', 2), C('3', 'h', 3)], [C('A', 'h', 4), C('Q', 's', 5), C('9', 'd', 6)],
    [C('5', 'c', 7), C('J', 'd', 8), C('7', 'h', 9)], [C('A', 's', 10), C('8', 'h', 11), C('4', 'd', 12)],
  ], { trickNo: 0, turn: 0 });
  assert.deepEqual(h.legalCards(st, st.order[0]).map(c => c.id), [1]);
  assert.throws(() => h.action(st, st.order[0], { type: 'play', card: 2 }), /2 of clubs/);
  let s = h.action(st, st.order[0], { type: 'play', card: 1 });
  // void in clubs on the first trick: hearts and the queen are off limits when there is a choice
  assert.deepEqual(h.legalCards(s, s.order[1]).map(c => c.id), [6]);
  assert.throws(() => h.action(s, s.order[1], { type: 'play', card: 4 }), /first trick/);
  s = h.action(s, s.order[1], { type: 'play', card: 6 });
  assert.deepEqual(h.legalCards(s, s.order[2]).map(c => c.id), [7]); // must follow clubs
});
test('hearts: first trick allows points only when there is no choice', () => {
  const st = playing([[C('2', 'c', 1)], [C('A', 'h', 4), C('Q', 's', 5)], [C('5', 'c', 7)], [C('8', 'h', 11)]], { trickNo: 0, turn: 0 });
  const s = h.action(st, st.order[0], { type: 'play', card: 1 });
  assert.equal(h.legalCards(s, s.order[1]).length, 2);
});
test('hearts: cannot lead hearts until broken, unless hand is all hearts', () => {
  const st = playing([[C('4', 'h', 1), C('9', 'd', 2)], [C('A', 'c', 3)], [C('K', 'c', 4)], [C('5', 'c', 5)]]);
  assert.deepEqual(h.legalCards(st, st.order[0]).map(c => c.id), [2]);
  assert.throws(() => h.action(st, st.order[0], { type: 'play', card: 1 }), /broken/);
  st.hands[st.order[0]] = [C('4', 'h', 1), C('5', 'h', 8)];
  assert.equal(h.legalCards(st, st.order[0]).length, 2);
  st.broken = true; st.hands[st.order[0]] = [C('4', 'h', 1), C('9', 'd', 2)];
  assert.equal(h.legalCards(st, st.order[0]).length, 2);
});
test('hearts: playing a heart breaks hearts; trick winner takes the points', () => {
  const st = playing([[C('4', 'd', 1), C('2', 's', 20)], [C('A', 'h', 2), C('2', 'c', 21)], [C('K', 'd', 3), C('3', 'c', 22)], [C('Q', 's', 4), C('4', 'c', 23)]]);
  let s = h.action(st, st.order[0], { type: 'play', card: 1 });
  s = h.action(s, s.order[1], { type: 'play', card: 2 });
  assert.equal(s.broken, true);
  s = h.action(s, s.order[2], { type: 'play', card: 3 });
  s = h.action(s, s.order[3], { type: 'play', card: 4 });
  assert.equal(s.phase, 'trickEnd');
  assert.equal(s.lastTrick.winner, s.order[2]);
  assert.equal(s.pts[s.order[2]], 14);
  assert.throws(() => h.action(s, s.order[2], { type: 'play', card: 22 }), /Wait/);
});
test('hearts: scoring, shooting the moon, and ties keep the game going', () => {
  const end = (pts, scores) => {
    const st = playing([[], [], [], []], { trickNo: 13, phase: 'trickEnd', lastTrick: { cards: [], winner: 'x', pts: 0 }, target: 100 });
    st.order.forEach((id, i) => { st.pts[id] = pts[i]; st.scores[id] = scores[i]; });
    st.pts = { ...st.pts };
    return h.tick(st);
  };
  let s = end([10, 5, 8, 3], [0, 0, 0, 0]);
  assert.equal(s.phase, 'scored'); assert.deepEqual(s.order.map(id => s.scores[id]), [10, 5, 8, 3]);
  s = end([26, 0, 0, 0], [10, 10, 10, 10]);
  assert.deepEqual(s.order.map(id => s.scores[id]), [10, 36, 36, 36]); assert.equal(s.result.moon, s.order[0]);
  s = end([5, 5, 5, 11], [95, 90, 90, 50]);
  assert.equal(s.finished, true);
  const v = h.publicView(s);
  assert.equal(v.results[0].id, s.order[3]); assert.equal(v.results.filter(r => r.win).length, 1);
  s = end([0, 0, 0, 26], [100, 100, 100, 0]); // moon by seat 3 -> others +26, still not tied
  assert.equal(s.finished, true);
  s = end([13, 13, 0, 0], [90, 90, 0, 0]);
  assert.equal(s.finished, false); // two-way tie at the bottom with zero points: keeps going
});
test('hearts: bots pass high hearts and the queen, and dump the queen when void', () => {
  let st = h.create(['a'], {});
  const b = st.order.find(x => x.startsWith('cpu'));
  st.hands[b] = [C('Q', 's', 101), C('A', 'h', 102), C('K', 'h', 103), C('2', 'c', 104), C('3', 'c', 105), C('4', 'd', 106), C('5', 'd', 107), C('6', 'd', 108), C('7', 'c', 109), C('8', 'c', 110), C('9', 'd', 111), C('3', 's', 112), C('4', 's', 113)];
  st = JSON.parse(JSON.stringify(st));
  while (!st.passed[b]) st = h.tick(st);
  assert.deepEqual([...st.passed[b]].sort(), [101, 102, 103]);
  const p = playing([[C('9', 'd', 1), C('2', 's', 20)], [C('Q', 's', 5), C('2', 'c', 21), C('A', 'h', 22)], [C('3', 'd', 3), C('3', 'c', 23)], [C('4', 'd', 4), C('4', 'c', 24)]]);
  const hs = p.order.map(id => p.hands[id]);
  p.order = ['a', 'cpu1', 'cpu2', 'cpu3']; p.hands = { a: hs[0], cpu1: hs[1], cpu2: hs[2], cpu3: hs[3] };
  p.scores = { a: 0, cpu1: 0, cpu2: 0, cpu3: 0 }; p.pts = { ...p.scores };
  const s1 = h.action(p, 'a', { type: 'play', card: 1 });
  const t = h.tick(s1); // cpu1 is void in diamonds: dumps the queen of spades
  assert.equal(t.trick[1].card.id, 5);
});
test('hearts: random full games finish for every human count and state is never mutated', () => {
  for (const seats of [['a'], ['a', 'b'], ['a', 'b', 'c', 'd']]) {
    const st = fullGame(seats, { target: 50 });
    assert.equal(st.finished, true);
    const v = h.publicView(st);
    assert.equal(v.results.length, 4); assert.ok(v.results.filter(r => r.win).length >= 1);
    assert.ok(Math.max(...Object.values(st.scores)) >= 50);
  }
  const st = h.create(['a'], {});
  const snap = JSON.stringify(st);
  try { h.action(st, 'a', { type: 'play', card: 1 }); } catch (e) { /* illegal */ }
  h.action(st, 'a', { type: 'pass', cards: st.hands.a.slice(0, 3).map(c => c.id) });
  h.tick(st);
  assert.equal(JSON.stringify(st), snap);
});
test('hearts: hidden cards never leak', () => {
  const st = h.create(['a', 'b'], {});
  const pub = JSON.stringify(h.publicView(st));
  const other = JSON.stringify(h.privateView(st, 'a'));
  for (const c of st.hands.b) { assert.equal(pub.includes(JSON.stringify(c)), false); assert.equal(other.includes(JSON.stringify(c)), false); }
  const pa = st.hands.a.slice(0, 3).map(c => c.id);
  const s2 = h.action(st, 'a', { type: 'pass', cards: pa });
  const pv = h.publicView(s2);
  assert.equal(pv.passed.a, true);
  assert.equal(JSON.stringify(pv).includes('"passed":{"a":[') , false);
  assert.equal(h.privateView(s2, 'a').hand.length, 13);
  assert.equal(h.privateView(s2, 'b').hand.length, 13);
});
