'use strict';
const { shuffle } = require('./util');
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUITS = ['s', 'h', 'd', 'c'];
function deck() {
  const d = []; let id = 1;
  for (const s of SUITS) for (const r of RANKS) d.push({ id: id++, r, s });
  return shuffle(d);
}
const RANK_NAME = { A: 'Aces', K: 'Kings', Q: 'Queens', J: 'Jacks', '10': 'Tens', '9': 'Nines', '8': 'Eights', '7': 'Sevens', '6': 'Sixes', '5': 'Fives', '4': 'Fours', '3': 'Threes', '2': 'Twos' };
module.exports = { RANKS, SUITS, deck, RANK_NAME };
