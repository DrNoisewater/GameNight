// Yacht — the classic five-dice game (public-domain ancestor of Yahtzee).
// Server-authoritative. Every function returns a NEW state object.
'use strict';
const crypto = require('crypto');
const { clone } = require('../lib/util');

const CATS = [
  { id: 'ones', name: 'Ones', upper: 1 },
  { id: 'twos', name: 'Twos', upper: 2 },
  { id: 'threes', name: 'Threes', upper: 3 },
  { id: 'fours', name: 'Fours', upper: 4 },
  { id: 'fives', name: 'Fives', upper: 5 },
  { id: 'sixes', name: 'Sixes', upper: 6 },
  { id: 'threeKind', name: '3 of a Kind', hint: 'Sum of all dice' },
  { id: 'fourKind', name: '4 of a Kind', hint: 'Sum of all dice' },
  { id: 'fullHouse', name: 'Full House', hint: '25' },
  { id: 'smallStraight', name: 'Sm Straight', hint: '30 · four in a row' },
  { id: 'largeStraight', name: 'Lg Straight', hint: '40 · five in a row' },
  { id: 'yacht', name: 'Yacht', hint: '50 · five of a kind' },
  { id: 'chance', name: 'Chance', hint: 'Sum of all dice' },
];
const UPPER_BONUS_AT = 63, UPPER_BONUS = 35, EXTRA_YACHT_BONUS = 100;

function counts(d) { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(x => c[x]++); return c; }
function sum(d) { return d.reduce((a, b) => a + b, 0); }
function hasRun(d, len) {
  const s = new Set(d); let run = 0, best = 0;
  for (let i = 1; i <= 6; i++) { run = s.has(i) ? run + 1 : 0; best = Math.max(best, run); }
  return best >= len;
}

// Score a category for the given dice. `joker` = extra Yacht with the Yacht box already 50.
function scoreFor(cat, dice, joker) {
  const c = counts(dice), s = sum(dice), max = Math.max(...c);
  const def = CATS.find(x => x.id === cat);
  if (def.upper) return c[def.upper] * def.upper;
  switch (cat) {
    case 'threeKind': return max >= 3 ? s : 0;
    case 'fourKind': return max >= 4 ? s : 0;
    case 'fullHouse': return joker || (c.includes(3) && c.includes(2)) ? 25 : 0;
    case 'smallStraight': return joker || hasRun(dice, 4) ? 30 : 0;
    case 'largeStraight': return joker || hasRun(dice, 5) ? 40 : 0;
    case 'yacht': return max === 5 ? 50 : 0;
    case 'chance': return s;
  }
  return 0;
}

function totals(card, bonus) {
  let upper = 0, lower = 0;
  for (const c of CATS) {
    const v = card[c.id];
    if (v == null) continue;
    if (c.upper) upper += v; else lower += v;
  }
  const upperBonus = upper >= UPPER_BONUS_AT ? UPPER_BONUS : 0;
  return { upper, upperBonus, lower, yachtBonus: bonus || 0, total: upper + upperBonus + lower + (bonus || 0) };
}

function isYacht(dice) { return dice.every(x => x === dice[0]); }

// Joker rule (simplified, friendly version): if you roll an extra Yacht and your Yacht box
// already holds 50, you get +100 and may score Full House / Straights at full value.
function jokerActive(st, pid) {
  return st.rolled && isYacht(st.dice) && st.cards[pid].yacht === 50;
}

function potentials(st) {
  const pid = st.order[st.turn];
  if (!st.rolled || st.finished) return {};
  const joker = jokerActive(st, pid), out = {};
  for (const c of CATS) if (st.cards[pid][c.id] == null) out[c.id] = scoreFor(c.id, st.dice, joker);
  return out;
}

module.exports = {
  id: 'yacht',
  name: 'Yacht',
  blurb: 'Five dice, thirteen rounds. Roll, hold and fill your scorecard.',
  help: ['Roll the five dice up to three times a turn. Tap dice to hold them between rolls.', 'Then pick one box on your score card to fill. Each box is used once, even if it scores 0.', 'Ones to Sixes add up just those dice. Reach 63 there for 35 extra points.', 'Full House 25, small straight (4 in a row) 30, large straight (5 in a row) 40, Yacht (5 the same) 50. The rest add up all five dice.', 'After thirteen rounds the highest total wins.'],
  minPlayers: 1,
  maxPlayers: 8,
  setup: { seatKinds: ['phone', 'keyboard', 'gamepad'] },
  CATS,
  scoreFor,

  create(playerIds) {
    if (!playerIds.length) throw new Error('Yacht needs at least one player.');
    const cards = {}, bonus = {};
    for (const id of playerIds) { cards[id] = {}; bonus[id] = 0; }
    return {
      order: [...playerIds], turn: 0, round: 1,
      dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false],
      rollsLeft: 3, rolled: false, rollId: 0,
      cards, bonus, finished: false, lastEvent: null, log: [],
    };
  },

  action(prev, pid, a) {
    const st = clone(prev);
    if (st.finished) throw new Error('The game is over.');
    if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
    st.lastEvent = null;

    if (a.type === 'roll') {
      if (st.rollsLeft <= 0) throw new Error('No rolls left — pick a box to score.');
      if (st.rolled && st.held.every(Boolean)) throw new Error('All dice are held — release one or score.');
      st.dice = st.dice.map((v, i) => (st.rolled && st.held[i]) ? v : 1 + crypto.randomInt(6));
      if (!st.rolled) st.held = [false, false, false, false, false];
      st.rolled = true;
      st.rollsLeft -= 1;
      st.rollId += 1;
      st.lastEvent = { kind: 'roll', yacht: isYacht(st.dice) };
      return st;
    }

    if (a.type === 'hold') {
      const i = Number(a.index);
      if (!st.rolled) throw new Error('Roll first.');
      if (st.rollsLeft <= 0) throw new Error('No rolls left — holding does nothing now.');
      if (!(i >= 0 && i < 5)) throw new Error('Bad die.');
      st.held[i] = a.value === undefined ? !st.held[i] : !!a.value;
      return st;
    }

    if (a.type === 'score') {
      if (!st.rolled) throw new Error('Roll first.');
      const def = CATS.find(c => c.id === a.cat);
      if (!def) throw new Error('Unknown box.');
      const card = st.cards[pid];
      if (card[a.cat] != null) throw new Error('That box is already used.');
      const joker = jokerActive(st, pid);
      const pts = scoreFor(a.cat, st.dice, joker);
      if (isYacht(st.dice) && card.yacht === 50) st.bonus[pid] += EXTRA_YACHT_BONUS;
      card[a.cat] = pts;
      st.lastEvent = { kind: 'score', pid, cat: a.cat, name: def.name, points: pts, yachtBonus: joker };
      st.log.unshift({ pid, cat: def.name, points: pts });
      st.log = st.log.slice(0, 12);

      // Next turn
      st.turn += 1;
      if (st.turn >= st.order.length) { st.turn = 0; st.round += 1; }
      st.rolled = false; st.rollsLeft = 3; st.held = [false, false, false, false, false];
      if (st.round > CATS.length) { st.finished = true; st.round = CATS.length; }
      return st;
    }

    throw new Error('Unknown action.');
  },

  publicView(st) {
    const scores = {};
    for (const id of st.order) scores[id] = totals(st.cards[id], st.bonus[id]);
    let winners = [];
    if (st.finished) {
      const best = Math.max(...st.order.map(id => scores[id].total));
      winners = st.order.filter(id => scores[id].total === best);
    }
    return {
      game: 'yacht', cats: CATS, order: st.order, current: st.finished ? null : st.order[st.turn],
      round: st.round, rounds: CATS.length, dice: st.dice, held: st.held, rollsLeft: st.rollsLeft,
      rolled: st.rolled, rollId: st.rollId, cards: st.cards, scores, potentials: potentials(st),
      joker: st.finished ? false : jokerActive(st, st.order[st.turn]),
      finished: st.finished, winners, lastEvent: st.lastEvent, log: st.log,
      results: st.finished ? st.order.map(id => ({ id, score: scores[id].total, win: winners.includes(id) })).sort((a, b) => b.score - a.score) : null,
    };
  },

  // Yacht has no hidden information, so players see the same view.
  privateView(st, pid) {
    return { ...module.exports.publicView(st), you: pid };
  },
};
