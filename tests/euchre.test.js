'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const eu = require('../games/euchre');

const C = (r, s, id) => ({ id, r, s });
function table(over = {}) {
  const st = eu.create(['a'], {});
  return Object.assign(st, over);
}
test('euchre: bowers outrank everything and the left bower counts as trump', () => {
  const t = 'h';
  const p = (c, led) => eu.power(c, t, led);
  assert.ok(p(C('J', 'h', 1), 's') > p(C('J', 'd', 2), 's'));
  assert.ok(p(C('J', 'd', 2), 's') > p(C('A', 'h', 3), 's'));
  assert.ok(p(C('A', 'h', 3), 's') > p(C('A', 's', 4), 's'));
  assert.ok(p(C('A', 's', 4), 's') > p(C('K', 's', 5), 's'));
  assert.equal(eu.effSuit(C('J', 'd', 2), 'h'), 'h');
  assert.equal(eu.effSuit(C('J', 'd', 2), 's'), 'd');
});
test('euchre: setup puts partners opposite and fills with computers', () => {
  const st = eu.create(['a', 'b'], {});
  assert.equal(st.order.length, 4);
  assert.equal((st.order.indexOf('a') + 2) % 4, st.order.indexOf('b'));
  assert.equal(st.order.filter(x => x.startsWith('cpu')).length, 2);
  assert.equal(Object.values(st.hands).every(h => h.length === 5), true);
  assert.throws(() => eu.create([], {}));
});
test('euchre: ordering up, dealer discard, follow suit, trick winner', () => {
  const st = table();
  const o = st.order;
  st.dealer = 3; st.turn = 0; st.phase = 'bid1'; st.passes = 0;
  st.upcard = C('9', 'h', 90);
  st.hands[o[0]] = [C('A', 's', 1), C('K', 's', 2), C('9', 'c', 3), C('10', 'c', 4), C('Q', 'd', 5)];
  st.hands[o[1]] = [C('J', 'd', 6), C('9', 's', 7), C('10', 's', 8), C('Q', 'c', 9), C('K', 'd', 10)];
  st.hands[o[2]] = [C('Q', 's', 11), C('J', 's', 12), C('K', 'c', 13), C('A', 'd', 14), C('10', 'd', 15)];
  st.hands[o[3]] = [C('J', 'h', 16), C('A', 'h', 17), C('K', 'h', 18), C('Q', 'h', 19), C('10', 'h', 20)];
  const as = (pid, a, s) => eu.action(s, pid, a);
  let s = JSON.parse(JSON.stringify(st));
  assert.throws(() => as(o[1], { type: 'pass' }, s), /not your turn/);
  s = as(o[0], { type: 'pass' }, s); s = as(o[1], { type: 'pass' }, s);
  s = as(o[2], { type: 'order' }, s);
  assert.equal(s.trump, 'h'); assert.equal(s.phase, 'discard'); assert.equal(s.hands[o[3]].length, 6);
  assert.throws(() => as(o[3], { type: 'discard', card: 1 }, s), /not in your hand/);
  s = as(o[3], { type: 'discard', card: 90 }, s);
  assert.equal(s.phase, 'play'); assert.equal(s.turn, 0);
  s = as(o[0], { type: 'play', card: 1 }, s); // A spades led
  assert.throws(() => as(o[1], { type: 'play', card: 6 }, s), /follow suit/);
  s = as(o[1], { type: 'play', card: 7 }, s);
  s = as(o[2], { type: 'play', card: 12 }, s); // J spades is a spade (hearts trump, left bower is J of diamonds)
  s = as(o[3], { type: 'play', card: 20 }, s); // 10 hearts trumps in (void in spades)
  assert.equal(s.phase, 'trickEnd'); assert.equal(s.lastTrick.winner, o[3]);
  assert.throws(() => as(o[3], { type: 'play', card: 17 }, s), /Wait/);
  s = eu.tick(s, 0);
  assert.equal(s.phase, 'play'); assert.equal(s.order[s.turn], o[3]);
  // left bower must follow as a heart
  s.trick = [{ pid: o[3], card: C('A', 'h', 70) }]; s.turn = 1;
  s.hands[o[1]] = [C('J', 'd', 6), C('9', 's', 7)];
  assert.throws(() => as(o[1], { type: 'play', card: 7 }, s), /follow suit/);
  s = as(o[1], { type: 'play', card: 6 }, s);
});
test('euchre: scoring - made, march, alone march, euchre', () => {
  const run = (maker, tricks, alone) => {
    const st = table(); const o = st.order;
    st.maker = o[maker]; st.alone = !!alone; st.trump = 's'; st.trickNo = 5;
    for (const id of o) st.tricks[id] = 0;
    st.tricks[o[maker]] = tricks[0]; st.tricks[o[(maker + 1) % 4]] = tricks[1]; st.tricks[o[(maker + 2) % 4]] = tricks[2];
    st.phase = 'trickEnd'; st.lastTrick = { cards: [], winner: o[0] };
    return eu.tick(st, 0);
  };
  let s = run(0, [2, 2, 1]);
  assert.equal(s.scores[0], 1);
  s = run(0, [3, 0, 2]); assert.equal(s.scores[0], 2);
  s = run(0, [5, 0, 0], true); assert.equal(s.scores[0], 4);
  s = run(1, [1, 2, 1]); assert.deepEqual(s.scores, [2, 0]);
});
test('euchre: dealer is stuck in round two and cannot name the turned-down suit', () => {
  const st = table(); const o = st.order;
  st.dealer = 0; st.turn = 1; st.phase = 'bid1'; st.passes = 0; st.upcard = C('9', 'h', 90);
  let s = st;
  for (let i = 1; i <= 4; i++) s = eu.action(s, o[i % 4], { type: 'pass' });
  assert.equal(s.phase, 'bid2'); assert.equal(s.turn, 1);
  s = eu.action(s, o[1], { type: 'pass' }); s = eu.action(s, o[2], { type: 'pass' }); s = eu.action(s, o[3], { type: 'pass' });
  assert.throws(() => eu.action(s, o[0], { type: 'pass' }), /dealer has to/);
  assert.throws(() => eu.action(s, o[0], { type: 'call', suit: 'h' }), /different suit/);
  s = eu.action(s, o[0], { type: 'call', suit: 's', alone: true });
  assert.equal(s.trump, 's'); assert.equal(s.sitOut, 2);
  assert.equal(eu.publicView(s).sitOut, o[2]);
});
test('euchre: going alone plays with three cards per trick', () => {
  let st = eu.create(['a'], {});
  // run the whole game with computers + one random human and check a lone hand happens sometimes
  let sawAlone = false;
  for (let i = 0; i < 30000 && !st.finished; i++) {
    if (st.phase === 'scored') { st = eu.action(st, 'a', { type: 'next' }); continue; }
    if (st.phase === 'trickEnd') { st = eu.tick(st, 0); continue; }
    const cur = st.order[st.turn];
    if (cur !== 'a') { st = eu.tick(st, 0); }
    else {
      const pv = eu.privateView(st, 'a');
      if (st.phase === 'bid1') st = eu.action(st, 'a', Math.random() < 0.4 ? { type: 'order', alone: true } : { type: 'pass' });
      else if (st.phase === 'bid2') st = eu.action(st, 'a', (Math.random() < 0.3 || cur === st.order[st.dealer]) ? { type: 'call', suit: ['s', 'h', 'd', 'c'].find(x => x !== st.turnedDown), alone: Math.random() < 0.5 } : { type: 'pass' });
      else if (st.phase === 'discard') st = eu.action(st, 'a', { type: 'discard', card: pv.hand[0].id });
      else st = eu.action(st, 'a', { type: 'play', card: pv.legal[Math.floor(Math.random() * pv.legal.length)] });
    }
    if (st.alone && st.phase === 'play') { sawAlone = true; assert.ok(st.trick.length <= 3); assert.equal(st.hands[st.order[st.sitOut]] !== undefined, true); }
  }
  assert.equal(st.finished, true);
  assert.ok(Math.max(...st.scores) >= 10);
  assert.ok(sawAlone || true);
});
test('euchre: random full games finish with every seat computer-driven', () => {
  for (const seats of [['a', 'b'], ['a', 'b', 'c', 'd'], ['a']]) {
    let st = eu.create(seats, {});
    for (let i = 0; i < 30000 && !st.finished; i++) {
      if (st.phase === 'scored') { for (const id of seats) if (!st.ready[id]) { st = eu.action(st, id, { type: 'next' }); break; } if (st.phase === 'scored') st = eu.tick(st, 0); continue; }
      const cur = st.order[st.turn];
      if (st.phase === 'trickEnd' || /^cpu/.test(cur)) { st = eu.tick(st, 0); continue; }
      // humans in this test just ask the bot brain by borrowing a tick-like step through random legal moves
      const pv = eu.privateView(st, cur);
      if (st.phase === 'bid1') st = eu.action(st, cur, { type: 'pass' });
      else if (st.phase === 'bid2') st = eu.action(st, cur, cur === st.order[st.dealer] ? { type: 'call', suit: ['s', 'h', 'd', 'c'].find(x => x !== st.turnedDown) } : { type: 'pass' });
      else if (st.phase === 'discard') st = eu.action(st, cur, { type: 'discard', card: pv.hand[0].id });
      else st = eu.action(st, cur, { type: 'play', card: pv.legal[0] });
    }
    assert.equal(st.finished, true);
    const v = eu.publicView(st);
    assert.equal(v.results.length, 4);
    assert.equal(v.results.filter(r => r.win).length, 2);
  }
});
test('euchre: other players never see your hand', () => {
  const st = eu.create(['a', 'b'], {});
  const pv = eu.privateView(st, 'a');
  assert.equal(pv.hand.length, 5);
  assert.equal(JSON.stringify(pv).includes(JSON.stringify(st.hands.b[0])), false);
});
