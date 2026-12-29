'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CH = require('../games/cheat');

const nCards = (st) => st.order.reduce((a, id) => a + st.hands[id].length, 0) + st.pile.length;
function fixed(hands, opts = {}) {
  const st = CH.create(['a', 'b', 'c'], { bots: 0, window: 8, ...opts });
  st.order = ['a', 'b', 'c']; st.turn = 0; st.rank = 0;
  let id = 1; const mk = (r, s = 's') => ({ id: id++, r, s });
  st.hands = { a: hands.a.map(r => mk(r)), b: hands.b.map(r => mk(r, 'h')), c: hands.c.map(r => mk(r, 'd')) };
  st.pile = []; st.phase = 'play'; st.last = null;
  return st;
}
const idsOf = (st, pid, ...ranks) => ranks.map(r => st.hands[pid].find(c => c.r === r).id);

test('metadata and dealing: 52 cards all dealt, hidden from others', () => {
  assert.equal(CH.id, 'cheat'); assert.equal(CH.category, 'cards');
  const st = CH.create(['a', 'b'], { bots: 1, deal: 'all' });
  assert.equal(nCards(st), 52);
  assert.equal(nCards(CH.create(['a', 'b'], { bots: 1 })), 18, 'default deals 6 each'); assert.equal(st.order.length, 3);
  const pv = CH.privateView(st, 'a'), pub = CH.publicView(st);
  assert.ok(Array.isArray(pv.hand)); assert.equal(pub.hand, undefined);
  assert.equal(JSON.stringify(pub).includes('"s":"'), false, 'public view leaks no card faces');
  assert.throws(() => CH.create(['a'], { bots: 0 }), /2 players/);
});

test('play validation', () => {
  const st = fixed({ a: ['A', '5', '9'], b: ['2', '3'], c: ['4', '6'] });
  assert.throws(() => CH.action(st, 'b', { type: 'play', cards: idsOf(st, 'b', '2') }), /not your turn/);
  assert.throws(() => CH.action(st, 'a', { type: 'play', cards: [] }), /1 and 4/);
  assert.throws(() => CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'b', '2') }), /hold/);
  assert.throws(() => CH.action(st, 'a', { type: 'call' }), /Nothing to call/);
  const s2 = CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'a', 'A') });
  assert.equal(s2.phase, 'window'); assert.equal(s2.pile.length, 1); assert.equal(st.pile.length, 0, 'no mutation');
  assert.deepEqual(CH.publicView(s2).last, { pid: 'a', n: 1, rank: 'A' });
  assert.equal(s2.rank, 1);
  assert.throws(() => CH.action(s2, 'a', { type: 'call' }), /own play/);
});

test('calling an honest play: the caller takes the pile', () => {
  let st = fixed({ a: ['A', '5', '9'], b: ['2', '3'], c: ['4', '6'] });
  st = CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'a', 'A') });
  st = CH.action(st, 'b', { type: 'call' });
  assert.equal(st.phase, 'reveal'); assert.equal(st.reveal.honest, true);
  assert.equal(st.hands.b.length, 3); assert.equal(st.pile.length, 0);
  assert.equal(nCards(st), 7);
  st = CH.tick(st);
  assert.equal(st.phase, 'play'); assert.equal(st.order[st.turn], 'b');
});

test('calling a bluff: the liar takes the pile', () => {
  let st = fixed({ a: ['A', '5', '9'], b: ['2', '3'], c: ['4', '6'] });
  st = CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'a', '5', '9') });
  st = CH.action(st, 'c', { type: 'call' });
  assert.equal(st.reveal.honest, false); assert.equal(st.reveal.loser, 'a');
  assert.equal(st.hands.a.length, 3);
});

test('window expiry moves to the next player and the rank advances', () => {
  let st = fixed({ a: ['A', '5', '9'], b: ['2', '3'], c: ['4', '6'] });
  st = CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'a', 'A') });
  st.botCall = null;
  st = CH.tick(st);
  assert.equal(st.phase, 'play'); assert.equal(st.order[st.turn], 'b'); assert.equal(CH.publicView(st).required, '2');
});

test('emptying your hand wins once the window passes', () => {
  let st = fixed({ a: ['A'], b: ['2', '3'], c: ['4', '6'] });
  st = CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'a', 'A') });
  st.botCall = null;
  st = CH.tick(st);
  assert.equal(st.finished, true); assert.equal(st.winner, 'a');
  const v = CH.publicView(st); assert.equal(v.results[0].id, 'a'); assert.ok(v.results[0].win);
});

test('a called last bluff does not win; a called honest last play does', () => {
  let st = fixed({ a: ['5'], b: ['2', '3'], c: ['4', '6'] });
  st = CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'a', '5') });
  st = CH.action(st, 'b', { type: 'call' });
  st = CH.tick(st);
  assert.equal(st.finished, false); assert.equal(st.hands.a.length, 1);
  let s2 = fixed({ a: ['A'], b: ['2', '3'], c: ['4', '6'] });
  s2 = CH.action(s2, 'a', { type: 'play', cards: idsOf(s2, 'a', 'A') });
  s2 = CH.action(s2, 'b', { type: 'call' });
  s2 = CH.tick(s2);
  assert.equal(s2.finished, true); assert.equal(s2.winner, 'a');
});

test('everyone passing ends the window early', () => {
  let st = fixed({ a: ['A', '5'], b: ['2', '3'], c: ['4', '6'] });
  st = CH.action(st, 'a', { type: 'play', cards: idsOf(st, 'a', 'A') });
  st = CH.action(st, 'b', { type: 'pass' });
  assert.equal(st.phase, 'window');
  st = CH.action(st, 'c', { type: 'pass' });
  assert.equal(st.phase, 'play'); assert.equal(st.order[st.turn], 'b');
});

test('full games (humans acting randomly plus computer players) always finish', () => {
  for (let g = 0; g < 30; g++) {
    const seats = ['a', 'b', 'c'].slice(0, 1 + (g % 3));
    let st = CH.create(seats, { bots: seats.length === 1 ? 2 : g % 2, window: 5, deal: g % 3 === 0 ? 'all' : 6 });
    const total = nCards(st);
    let guard = 0;
    while (!st.finished && guard++ < 20000) {
      const cur = st.order[st.turn];
      if (st.phase === 'play' && !cur.startsWith('cpu') && Math.random() < 0.8) {
        const h = st.hands[cur], k = 1 + Math.floor(Math.random() * Math.min(4, h.length));
        st = CH.action(st, cur, { type: 'play', cards: h.slice(0, k).map(c => c.id) });
      } else if (st.phase === 'window' && Math.random() < 0.15) {
        const who = st.order.filter(id => id !== st.last.pid && !id.startsWith('cpu'))[0];
        if (who) { st = CH.action(st, who, { type: 'call' }); } else st = CH.tick(st);
      } else st = CH.tick(st);
      assert.equal(nCards(st), total);
    }
    assert.ok(st.finished, `game ${g} finished`);
    assert.equal(st.hands[st.winner].length, 0);
  }
});
