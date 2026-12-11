'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const BJ = require('../games/blackjack');

const C = (r, s = 's') => ({ r, s });
const clone = (x) => JSON.parse(JSON.stringify(x));
// Start a round with a stacked shoe (cards are popped from the end).
function stacked(seats, order, opts = {}) {
  const st = BJ.create(seats, { rounds: 3, bankroll: 1000, ...opts });
  // deal order: each player c1, dealer up, each player c2, dealer hole, then extras
  st.shoe = st.shoe.concat(order.slice().reverse());
  return st;
}
const bet = (st, id, amount = 100) => BJ.action(st, id, { type: 'bet', amount });

test('metadata', () => {
  assert.equal(BJ.id, 'blackjack'); assert.equal(BJ.category, 'cards'); assert.equal(BJ.maxPlayers, 7);
});

test('hand scoring: soft aces and busts', () => {
  assert.deepEqual(BJ._score([C('A'), C('K')]), { total: 21, soft: true });
  assert.equal(BJ._score([C('A'), C('A'), C('9')]).total, 21);
  assert.equal(BJ._score([C('K'), C('Q'), C('5')]).total, 25);
});

test('betting validates amounts, then deals', () => {
  const st = stacked(['a'], [C('9'), C('6', 'h'), C('8'), C('10', 'h')]);
  assert.equal(st.phase, 'bet');
  assert.throws(() => bet(st, 'a', 5));
  assert.throws(() => bet(st, 'a', 5000));
  assert.throws(() => bet(st, 'zz', 100));
  const s2 = bet(st, 'a', 100);
  assert.equal(s2.phase, 'play'); assert.equal(s2.chips.a, 900);
  assert.equal(s2.hands.a[0].cards.length, 2);
  assert.equal(st.phase, 'bet', 'action must not mutate previous state');
});

test('hole card is hidden until the reveal; stand then dealer stands on 17', () => {
  let st = stacked(['a'], [C('10'), C('7', 'h'), C('9'), C('10', 'd')]); // player 19, dealer 17
  st = bet(st, 'a', 100);
  const pv = BJ.privateView(st, 'a');
  assert.equal(pv.dealer.cards[1], null);
  assert.throws(() => BJ.action(st, 'b', { type: 'hit' }));
  st = BJ.action(st, 'a', { type: 'stand' });
  assert.equal(st.phase, 'dealer');
  while (st.phase === 'dealer') st = BJ.tick(st);
  assert.equal(st.phase, 'payout');
  assert.equal(st.hands.a[0].result, 'win');
  assert.equal(st.chips.a, 1100);
  assert.equal(st.dealer.cards.length, 2, 'dealer stood on 17');
});

test('blackjack pays 3 to 2; dealer blackjack beats a normal hand', () => {
  let st = stacked(['a'], [C('A'), C('9', 'h'), C('K'), C('7', 'd')]);
  st = bet(st, 'a', 100);
  while (st.phase !== 'payout') st = BJ.tick(st);
  assert.equal(st.hands.a[0].result, 'blackjack'); assert.equal(st.chips.a, 1150);
  let s2 = stacked(['a'], [C('10'), C('A', 'h'), C('9'), C('K', 'd')]);
  s2 = bet(s2, 'a', 100);
  assert.equal(s2.phase, 'payout'); assert.equal(s2.hands.a[0].result, 'lose'); assert.equal(s2.chips.a, 900);
});

test('double takes one card and doubles the bet; bust loses', () => {
  let st = stacked(['a'], [C('5'), C('10', 'h'), C('6'), C('7', 'd'), C('K')]);
  st = bet(st, 'a', 100);
  st = BJ.action(st, 'a', { type: 'double' });
  assert.equal(st.chips.a, 800);
  assert.equal(st.hands.a[0].cards.length, 3); assert.equal(st.hands.a[0].bet, 200);
  assert.equal(st.hands.a[0].state, 'stand');
  while (st.phase !== 'payout') st = BJ.tick(st);
  assert.equal(st.hands.a[0].result, 'win'); assert.equal(st.chips.a, 1200); // 21 beats dealer 17
});

test('split makes two hands with their own bets', () => {
  let st = stacked(['a'], [C('8'), C('6', 'h'), C('8', 'd'), C('10', 'd'), C('3'), C('2')]);
  st = bet(st, 'a', 100);
  st = BJ.action(st, 'a', { type: 'split' });
  assert.equal(st.hands.a.length, 2); assert.equal(st.chips.a, 800);
  assert.deepEqual(st.hands.a.map(h => h.cards.length), [2, 2]);
});

test('cannot split unlike cards', () => {
  let st = stacked(['a'], [C('8'), C('6', 'h'), C('9', 'd'), C('10', 'd')]);
  st = bet(st, 'a', 100);
  assert.throws(() => BJ.action(st, 'a', { type: 'split' }), /pair/);
});

test('a stalled player is auto-bet and auto-stood by tick', () => {
  let st = BJ.create(['a'], { rounds: 2 });
  st = BJ.tick(st);
  assert.ok(['play', 'payout', 'dealer'].includes(st.phase));
  assert.ok(st.bets.a >= 10);
});

test('full games with random legal moves always finish', () => {
  for (let g = 0; g < 25; g++) {
    const n = 1 + (g % 3), bots = g % 4;
    const seats = ['a', 'b', 'c'].slice(0, n);
    let st = BJ.create(seats, { rounds: 5, bankroll: g % 2 ? 500 : 1000, bots });
    let guard = 0;
    while (!st.finished && guard++ < 5000) {
      if (st.phase === 'bet') {
        const who = st.seated.find(id => st.bets[id] == null && !id.startsWith('cpu'));
        if (who && Math.random() < 0.8) { st = bet(st, who, 10 * (1 + Math.floor(Math.random() * Math.min(20, st.chips[who] / 10)))); continue; }
      } else if (st.phase === 'play' && st.turn && !st.turn.pid.startsWith('cpu') && Math.random() < 0.8) {
        const { pid, h } = st.turn, hand = st.hands[pid][h];
        const opts = ['hit', 'stand'];
        if (hand.cards.length === 2 && st.chips[pid] >= hand.bet) opts.push('double');
        if (hand.cards.length === 2 && hand.cards[0].r === hand.cards[1].r && st.chips[pid] >= hand.bet && st.hands[pid].length < 4) opts.push('split');
        st = BJ.action(st, pid, { type: opts[Math.floor(Math.random() * opts.length)] });
        continue;
      }
      st = BJ.tick(st);
    }
    assert.ok(st.finished, 'game finished');
    const v = BJ.publicView(st);
    assert.ok(v.results.length === seats.length + bots && v.results.some(r => r.win));
    for (const id of st.order) assert.ok(st.chips[id] >= 0 && Number.isFinite(st.chips[id]));
  }
});
