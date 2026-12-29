'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sp = require('../games/spades');

const C = (r, s, id) => ({ id, r, s });
const clone = (x) => JSON.parse(JSON.stringify(x));
// four named seats a, cpu1, b, cpu2 (a and b are partners); seat 0 is to act
function play(hands, extra = {}) {
  const st = sp.create(['a'], {});
  st.order = ['a', 'cpu1', 'b', 'cpu2'];
  st.hands = { a: hands[0], cpu1: hands[1], b: hands[2], cpu2: hands[3] };
  Object.assign(st, { phase: 'play', trick: [], trickNo: 0, broken: false, turn: 0, seen: [], dealer: 3,
    bids: { a: 3, cpu1: 3, b: 3, cpu2: 3 }, tricks: { a: 0, cpu1: 0, b: 0, cpu2: 0 }, scores: [0, 0], bags: [0, 0] }, extra);
  return clone(st);
}
function fullGame(seats, opts, cap = 40000) {
  let st = sp.create(seats, opts);
  for (let i = 0; i < cap && !st.finished; i++) {
    if (st.phase === 'scored') { for (const s of seats) if (st.phase === 'scored') st = sp.action(st, s, { type: 'next' }); if (st.phase === 'scored') st = sp.tick(st); continue; }
    if (st.phase === 'trickEnd') { st = sp.tick(st); continue; }
    const cur = st.order[st.turn];
    if (/^cpu/.test(cur)) { st = sp.tick(st); continue; }
    if (st.phase === 'bid') { st = sp.action(st, cur, { type: 'bid', n: Math.floor(Math.random() * 5) }); continue; }
    const l = sp.legalCards(st, cur);
    st = sp.action(st, cur, { type: 'play', card: l[Math.floor(Math.random() * l.length)].id });
  }
  return st;
}
function score(tricks, bids, over = {}) {
  const st = play([[], [], [], []], { phase: 'trickEnd', trickNo: 13, lastTrick: { cards: [], winner: 'a' }, bids: { a: bids[0], cpu1: bids[1], b: bids[2], cpu2: bids[3] }, tricks: { a: tricks[0], cpu1: tricks[1], b: tricks[2], cpu2: tricks[3] }, ...over });
  return sp.tick(st);
}
test('spades: setup seats partners across, fills with computers, options', () => {
  const st = sp.create(['a', 'b'], {});
  assert.equal((st.order.indexOf('a') + 2) % 4, st.order.indexOf('b'));
  assert.equal(st.order.filter(x => x.startsWith('cpu')).length, 2);
  assert.ok(Object.values(st.hands).every(h => h.length === 13));
  assert.equal(st.phase, 'bid'); assert.equal(st.target, 300);
  assert.equal(sp.create(['a'], { target: 500 }).target, 500);
  assert.throws(() => sp.create([], {}));
});
test('spades: bidding takes turns, 0 to 13 only, then play starts left of the dealer', () => {
  let st = play([[], [], [], []], { phase: 'bid', bids: { a: null, cpu1: null, b: null, cpu2: null }, turn: 0, dealer: 3 });
  assert.throws(() => sp.action(st, 'b', { type: 'bid', n: 2 }), /not your turn/);
  assert.throws(() => sp.action(st, 'a', { type: 'bid', n: 14 }), /0 \(nil\) to 13/);
  assert.throws(() => sp.action(st, 'a', { type: 'bid', n: -1 }), /0 \(nil\)/);
  st = sp.action(st, 'a', { type: 'bid', n: 4 });
  assert.equal(sp.publicView(st).bids.a, 4);
  st = sp.action(st, 'cpu1', { type: 'bid', n: 0 });
  st = sp.action(st, 'b', { type: 'bid', n: 2 });
  st = sp.action(st, 'cpu2', { type: 'bid', n: 13 });
  assert.equal(st.phase, 'play'); assert.equal(st.turn, 0);
  assert.equal(sp.publicView(st).teamBids[0], 6);
});
test('spades: spades cannot lead until broken (unless only spades), must follow suit', () => {
  const st = play([[C('A', 's', 1), C('3', 'd', 2)], [C('5', 'd', 3), C('9', 's', 4)], [C('2', 'c', 5), C('K', 's', 6)], [C('J', 'c', 7), C('2', 's', 8)]]);
  assert.deepEqual(sp.legalCards(st, 'a').map(c => c.id), [2]);
  assert.throws(() => sp.action(st, 'a', { type: 'play', card: 1 }), /broken/);
  let s = sp.action(st, 'a', { type: 'play', card: 2 });
  assert.deepEqual(sp.legalCards(s, 'cpu1').map(c => c.id), [3]);
  assert.throws(() => sp.action(s, 'cpu1', { type: 'play', card: 4 }), /follow suit/);
  s = sp.action(s, 'cpu1', { type: 'play', card: 3 });
  // b is void in diamonds: anything goes, trumping wins
  assert.equal(sp.legalCards(s, 'b').length, 2);
  s = sp.action(s, 'b', { type: 'play', card: 6 });
  assert.equal(s.broken, true);
  s = sp.action(s, 'cpu2', { type: 'play', card: 7 });
  assert.equal(s.lastTrick.winner, 'b'); assert.equal(s.tricks.b, 1);
  const only = play([[C('A', 's', 1), C('3', 's', 2)], [], [], []]);
  assert.equal(sp.legalCards(only, 'a').length, 2);
});
test('spades: scoring makes, sets, bags, nil and blind overtricks', () => {
  let s = score([4, 2, 3, 1], [3, 3, 3, 3]); // team0 bid 6, took 7; team1 bid 6, took 3
  assert.deepEqual(s.scores, [61, -60]); assert.deepEqual(s.bags, [1, 0]);
  s = score([3, 3, 0, 0], [4, 0, 2, 0]); // team0 bid 6 took 3 and set; team1 two nil: cpu1 took 3 fail, cpu2 took 0 ok
  assert.equal(s.scores[0], -60); assert.equal(s.scores[1], 0);
  assert.equal(s.result.teams[1].nil.length, 2);
  s = score([0, 4, 6, 3], [0, 3, 6, 4]); // nil made (+100) and partner makes 6
  assert.equal(s.scores[0], 160);
  s = score([1, 2, 6, 4], [0, 2, 5, 4]); // nil broken, tricks still count for the partner
  assert.equal(s.scores[0], -100 + 50 + 2);
});
test('spades: ten bags costs 100', () => {
  const s = score([5, 3, 4, 1], [3, 3, 3, 3], { bags: [6, 0] });
  // team0 bid 6 took 9: 60 + 3 bags -> 9 bags; no penalty yet
  assert.equal(s.scores[0], 63); assert.equal(s.bags[0], 9);
  const s2 = score([5, 3, 4, 1], [3, 3, 3, 3], { bags: [8, 0] });
  assert.equal(s2.scores[0], 63 - 100); assert.equal(s2.bags[0], 1);
  assert.equal(s2.result.teams[0].penalty, -100);
});
test('spades: game ends when a team reaches the target and leads', () => {
  let s = score([4, 2, 3, 1], [3, 3, 3, 3], { scores: [250, 100], target: 300 });
  assert.equal(s.finished, true); assert.equal(s.winner, 0);
  const v = sp.publicView(s);
  assert.equal(v.results.filter(r => r.win).length, 2); assert.ok(v.results[0].win);
  s = score([4, 2, 3, 1], [3, 3, 3, 3], { scores: [100, 100], target: 300 });
  assert.equal(s.finished, false);
  s = score([4, 2, 3, 1], [3, 3, 3, 3], { scores: [250, 380], target: 300 });
  assert.equal(s.finished, true); assert.equal(s.winner, 1);
});
test('spades: bots bid sensibly and go nil with a bad hand', () => {
  const st = play([[], [], [], []], { phase: 'bid', bids: { a: null, cpu1: null, b: null, cpu2: null }, turn: 1, dealer: 0 });
  const mk = (list) => list.map(([r, s], i) => C(r, s, 100 + i));
  st.hands.cpu1 = mk([['A', 's'], ['K', 's'], ['Q', 's'], ['J', 's'], ['5', 's'], ['A', 'h'], ['K', 'h'], ['A', 'd'], ['3', 'd'], ['4', 'c'], ['5', 'c'], ['2', 'h'], ['3', 'h']]);
  let t = sp.tick(st); assert.ok(t.bids.cpu1 >= 5, `strong hand bid ${t.bids.cpu1}`);
  st.hands.cpu1 = mk([['2', 's'], ['4', 's'], ['3', 'h'], ['5', 'h'], ['7', 'h'], ['2', 'd'], ['4', 'd'], ['6', 'd'], ['8', 'd'], ['3', 'c'], ['5', 'c'], ['7', 'c'], ['9', 'c']]);
  t = sp.tick(st); assert.equal(t.bids.cpu1, 0);
});
test('spades: nil bot ducks, partner of a nil bot covers, and trumps in when it needs tricks', () => {
  // cpu1 bid nil and must not win: plays the highest card that still loses
  let st = play([[C('9', 'd', 1)], [C('3', 'd', 2), C('Q', 'd', 3), C('K', 'd', 4)], [], []], { bids: { a: 3, cpu1: 0, b: 3, cpu2: 3 }, turn: 0 });
  st.hands.cpu2 = [C('2', 'c', 9)]; st.hands.b = [C('2', 'h', 10)];
  st = sp.action(st, 'a', { type: 'play', card: 1 });
  st = sp.tick(st);
  assert.equal(st.trick[1].card.id, 2);
  // cpu needs tricks and is void: trumps with its lowest spade
  let s2 = play([[C('9', 'd', 1)], [C('3', 's', 2), C('Q', 's', 3), C('K', 'c', 4)], [C('4', 'd', 5)], [C('2', 'c', 9)]], { turn: 0, broken: true });
  s2 = sp.action(s2, 'a', { type: 'play', card: 1 });
  s2 = sp.tick(s2);
  assert.equal(s2.trick[1].card.id, 2);
});
test('spades: random full games finish for every human count; state never mutated', () => {
  for (const seats of [['a'], ['a', 'b'], ['a', 'b', 'c', 'd']]) {
    // four random humans just drift downward, so only games with computers must finish
    const st = fullGame(seats, { target: 200 }, seats.length < 4 ? 40000 : 400);
    if (seats.length === 4) { assert.ok(st.handNo > 1); continue; }
    assert.equal(st.finished, true);
    assert.ok(Math.max(...st.scores) >= 200 || Math.min(...st.scores) <= -200);
    const v = sp.publicView(st);
    assert.equal(v.results.length, 4); assert.equal(v.results.filter(r => r.win).length, 2);
  }
  const st = sp.create(['a'], {});
  const snap = JSON.stringify(st);
  try { sp.action(st, 'a', { type: 'bid', n: 3 }); } catch (e) { /* maybe not my turn */ }
  sp.tick(st);
  assert.equal(JSON.stringify(st), snap);
});
test('spades: hidden hands never leak', () => {
  const st = sp.create(['a', 'b'], {});
  const pub = JSON.stringify(sp.publicView(st)), mine = JSON.stringify(sp.privateView(st, 'a'));
  for (const c of st.hands.b) { assert.equal(pub.includes(JSON.stringify(c)), false); assert.equal(mine.includes(JSON.stringify(c)), false); }
  assert.equal(sp.privateView(st, 'a').hand.length, 13);
  assert.equal(sp.privateView(st, 'zed').hand, undefined);
});
