// Shared helpers for the four-player trick-taking games (Hearts, Spades).
'use strict';
const RV = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13, A: 14 };
const rv = (c) => RV[c.r];
const mod4 = (n) => ((n % 4) + 4) % 4;
// suits alternate black / red so neighbours are easy to tell apart
const SUIT_ORDER = ['s', 'h', 'c', 'd'];
function sortHand(hand) {
  return [...hand].sort((a, b) => SUIT_ORDER.indexOf(a.s) - SUIT_ORDER.indexOf(b.s) || rv(b) - rv(a));
}
// Cards you may play when following: the led suit if you have any, otherwise anything.
function followSuit(hand, led) {
  const f = hand.filter(c => c.s === led);
  return f.length ? f : hand;
}
// Winner of a finished or partly played trick. trump may be null.
function trickWinner(trick, trump) {
  const led = trick[0].card.s;
  let best = trick[0];
  for (const t of trick.slice(1)) {
    const a = t.card, b = best.card;
    if (a.s === b.s ? rv(a) > rv(b) : (a.s === trump && b.s !== trump)) best = t;
  }
  return best;
}
// Put humans and computers into four seats. slots says where successive humans sit.
function seatFour(humans, bots, shuffle, slots = [0, 1, 2, 3]) {
  const order = new Array(4);
  shuffle(humans.slice()).forEach((id, i) => { order[slots[i]] = id; });
  bots.forEach((b, i) => { order[slots[humans.length + i]] = b.id; });
  return order;
}
module.exports = { RV, rv, mod4, SUIT_ORDER, sortHand, followSuit, trickWinner, seatFour };
