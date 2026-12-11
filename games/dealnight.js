// Deal Night — fast property-set collecting card game. Original card names and districts.
// Draw 2, play up to 3 cards, collect 3 full sets of different districts. Hands stay hidden on phones.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const COLORS = {
  harbor:  { name: 'Harbor Row',     size: 2, rent: [1, 2],       hex: '#9a6a4a', v: 1 },
  lagoon:  { name: 'Lagoon Lane',    size: 3, rent: [1, 2, 3],    hex: '#5ec8e5', v: 1 },
  orchard: { name: 'Orchard Walk',   size: 3, rent: [1, 2, 4],    hex: '#ec7fb6', v: 2 },
  foundry: { name: 'Foundry Yard',   size: 3, rent: [1, 3, 5],    hex: '#f08a2e', v: 2 },
  ember:   { name: 'Ember Street',   size: 3, rent: [2, 3, 6],    hex: '#d9423a', v: 3 },
  market:  { name: 'Sunmarket',      size: 3, rent: [2, 4, 6],    hex: '#f2cf3a', v: 3 },
  pine:    { name: 'Pinewood Park',  size: 3, rent: [2, 4, 7],    hex: '#3fa35a', v: 4 },
  sky:     { name: 'Skyline Heights', size: 2, rent: [3, 8],      hex: '#3b64d6', v: 4 },
  metro:   { name: 'Metro Line',     size: 4, rent: [1, 2, 3, 4], hex: '#3a4150', v: 2, noHouse: true },
  grid:    { name: 'Grid Works',     size: 2, rent: [1, 2],       hex: '#a9b4c2', v: 2, noHouse: true },
};
const COLOR_IDS = Object.keys(COLORS);
const ACTIONS = {
  collect:  { name: 'Collect',     v: 1, text: 'Draw 2 cards.' },
  party:    { name: 'Party',       v: 2, text: 'Everyone pays you 2M.' },
  payday:   { name: 'Payday',      v: 3, text: 'One player pays you 5M.' },
  swipe:    { name: 'Swipe',       v: 3, text: 'Steal a property that is not in a full set.' },
  swap:     { name: 'Swap',        v: 3, text: 'Trade one of your properties for one of theirs (neither in a full set).' },
  takeover: { name: 'Takeover',    v: 5, text: 'Steal a full set.' },
  nope:     { name: 'Not Today!',  v: 4, text: 'Cancels an action played against you.' },
  double:   { name: 'Double Up',   v: 1, text: 'Play with a Rent card: doubles it.' },
  annex:    { name: 'Annex',       v: 3, text: 'Add to a full set: +3M rent.' },
  tower:    { name: 'Tower',       v: 4, text: 'Add to a full set with an Annex: +4M rent.' },
  rent:     { name: 'Rent',        v: 1, text: 'Everyone pays rent for one of your sets.' },
  rentany:  { name: 'Any Rent',    v: 3, text: 'One player pays rent for any of your sets.' },
};
const WILD_PAIRS = [['harbor', 'lagoon', 1], ['lagoon', 'metro', 4], ['orchard', 'foundry', 2], ['orchard', 'foundry', 2], ['ember', 'market', 3], ['ember', 'market', 3], ['pine', 'sky', 4], ['pine', 'metro', 4], ['grid', 'metro', 2]];
const RENT_PAIRS = [['harbor', 'lagoon'], ['orchard', 'foundry'], ['ember', 'market'], ['pine', 'sky'], ['metro', 'grid']];
const MAX_PLAYS = 3, HAND_LIMIT = 7, WIN_SETS = 3, REACT_MS = 15000, PAY_MS = 75000, TURN_CAP = 400;

function buildDeck() {
  let id = 1; const d = [];
  const add = (o, n = 1) => { for (let i = 0; i < n; i++) d.push({ id: id++, ...o }); };
  for (const [v, n] of [[1, 6], [2, 5], [3, 3], [4, 3], [5, 2], [10, 1]]) add({ k: 'm', v }, n);
  for (const c of COLOR_IDS) add({ k: 'p', c, v: COLORS[c].v }, COLORS[c].size);
  for (const [a, b, v] of WILD_PAIRS) add({ k: 'w', cs: [a, b], v });
  add({ k: 'w', cs: [...COLOR_IDS], v: 0, any: true }, 2);
  for (const [a, n] of [['collect', 10], ['party', 3], ['payday', 3], ['swipe', 3], ['swap', 3], ['takeover', 2], ['nope', 3], ['double', 2], ['annex', 3], ['tower', 2], ['rentany', 3]]) add({ k: 'a', a, v: ACTIONS[a].v }, n);
  for (const cs of RENT_PAIRS) add({ k: 'a', a: 'rent', cs, v: 1 }, 2);
  return shuffle(d);
}

// ---- helpers -------------------------------------------------------------------------
const cardName = (c) => c.k === 'm' ? `${c.v}M` : c.k === 'p' ? COLORS[c.c].name : c.k === 'w' ? (c.any ? 'Any-district wild' : c.cs.map(x => COLORS[x].name).join(' / ')) : ACTIONS[c.a].name;
const isFull = (s) => s.cards.length >= COLORS[s.color].size && s.cards.some(c => c.k === 'p');
const capFull = (s) => s.cards.length >= COLORS[s.color].size;
const hasNope = (st, pid) => st.hands[pid].some(c => c.k === 'a' && c.a === 'nope');
const others = (st, pid) => { const i = st.order.indexOf(pid); return st.order.map((_, k) => st.order[(i + 1 + k) % st.order.length]).filter(x => x !== pid); };
const bankTotal = (st, pid) => st.bank[pid].reduce((a, c) => a + c.v, 0);
function fullColors(st, pid) { return [...new Set(st.table[pid].filter(isFull).map(s => s.color))]; }
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 8); }
function draw(st, pid, n) {
  for (let i = 0; i < n; i++) {
    if (!st.deck.length && st.discard.length) { st.deck = shuffle(st.discard); st.discard = []; }
    const c = st.deck.pop(); if (!c) break; st.hands[pid].push(c);
  }
}
function takeFromHand(st, pid, id) { const i = st.hands[pid].findIndex(c => c.id === id); if (i < 0) return null; return st.hands[pid].splice(i, 1)[0]; }
function rentFor(set, doubles = 0) {
  const c = COLORS[set.color];
  const base = c.rent[Math.min(set.cards.length, c.size) - 1] + (set.house ? 3 : 0) + (set.hotel ? 4 : 0);
  return base * Math.pow(2, doubles);
}
function assets(st, pid) {
  const out = st.bank[pid].map(c => ({ card: c, loc: 'bank' }));
  for (const s of st.table[pid]) {
    for (const c of s.cards) out.push({ card: c, loc: 'set', set: s });
    if (s.house) out.push({ card: s.house, loc: 'house', set: s });
    if (s.hotel) out.push({ card: s.hotel, loc: 'hotel', set: s });
  }
  return out;
}
const assetTotal = (st, pid) => assets(st, pid).reduce((a, x) => a + x.card.v, 0);

// A set that is no longer full loses its Annex / Tower to the bank; empty sets vanish.
function tidySet(st, pid, set) {
  if (!set.cards.length || !isFull(set)) {
    if (set.house) { st.bank[pid].push(set.house); set.house = null; }
    if (set.hotel) { st.bank[pid].push(set.hotel); set.hotel = null; }
  }
  if (!set.cards.length) st.table[pid] = st.table[pid].filter(s => s !== set);
}
function addProp(st, pid, card, color, sid) {
  let set = sid ? st.table[pid].find(s => s.id === sid) : null;
  if (set && (set.color !== color || capFull(set))) set = null;
  if (!set) set = st.table[pid].find(s => s.color === color && !capFull(s));
  if (!set) { set = { id: st.nextSet++, color, cards: [], house: null, hotel: null }; st.table[pid].push(set); }
  set.cards.push(card);
  return set;
}
function takeAsset(st, pid, id) {
  const x = assets(st, pid).find(a => a.card.id === id);
  if (!x) return null;
  if (x.loc === 'bank') st.bank[pid] = st.bank[pid].filter(c => c.id !== id);
  else if (x.loc === 'set') { x.set.cards = x.set.cards.filter(c => c.id !== id); tidySet(st, pid, x.set); }
  else if (x.loc === 'house') { x.set.house = null; if (x.set.hotel) { st.bank[pid].push(x.set.hotel); x.set.hotel = null; } }
  else x.set.hotel = null;
  return { card: x.card, color: x.set && x.set.color };
}
function giveCard(st, to, card, color) { if (card.k === 'p' || card.k === 'w') addProp(st, to, card, color); else st.bank[to].push(card); }

function checkWin(st, pref) {
  if (st.finished) return;
  const order = pref ? [pref, ...st.order.filter(x => x !== pref)] : st.order;
  for (const id of order) if (fullColors(st, id).length >= WIN_SETS) { st.finished = true; st.winner = id; st.pend = null; event(st, { kind: 'win', by: id }); return; }
}

// ---- payment -------------------------------------------------------------------------
function validatePay(st, pid, amount, ids) {
  const all = assets(st, pid);
  const set = new Set(ids);
  if (set.size !== ids.length) throw new Error('Pick each card once.');
  const chosen = ids.map(id => all.find(a => a.card.id === id));
  if (chosen.some(x => !x)) throw new Error('You can only pay with your bank and table.');
  const sum = chosen.reduce((a, x) => a + x.card.v, 0);
  const total = all.reduce((a, x) => a + x.card.v, 0);
  if (total <= amount) { if (chosen.length !== all.length) throw new Error('You owe everything you have.'); return; }
  if (sum < amount) throw new Error(`You owe ${amount}M. Pick at least that much.`);
  for (const x of chosen) if (sum - x.card.v >= amount) throw new Error('No change is given: remove cards you do not need.');
  for (const x of chosen) if (x.loc === 'house' && x.set.hotel && !set.has(x.set.hotel.id)) throw new Error('Pay the Tower before its Annex.');
}
function autoPay(st, pid, amount) {
  const all = assets(st, pid);
  const total = all.reduce((a, x) => a + x.card.v, 0);
  if (total <= amount) return all.map(x => x.card.id);
  const cost = (x) => x.card.v + (x.loc === 'bank' ? 0 : x.loc === 'set' ? (isFull(x.set) ? 9 : 1.5) : 6) + (x.card.k === 'a' && x.card.a === 'nope' ? 2 : 0);
  const sorted = [...all].filter(x => x.card.v > 0).sort((a, b) => cost(a) / a.card.v - cost(b) / b.card.v || a.card.v - b.card.v);
  let pick = [], sum = 0;
  for (const x of sorted) { if (sum >= amount) break; pick.push(x); sum += x.card.v; }
  for (const x of [...pick].sort((a, b) => cost(b) - cost(a))) if (sum - x.card.v >= amount) { pick = pick.filter(y => y !== x); sum -= x.card.v; }
  // a house must not be paid while its tower stays
  const ids = new Set(pick.map(x => x.card.id));
  for (const x of pick) if (x.loc === 'house' && x.set.hotel && !ids.has(x.set.hotel.id)) { ids.add(x.set.hotel.id); }
  const res = [...ids];
  try { validatePay(st, pid, amount, res); return res; } catch { return fallbackPay(st, pid, amount); }
}
function fallbackPay(st, pid, amount) { // simple: bank first, largest to smallest, then trim
  const all = assets(st, pid).filter(x => x.loc !== 'house' || !x.set.hotel).sort((a, b) => (a.loc === 'bank' ? 0 : 1) - (b.loc === 'bank' ? 0 : 1) || b.card.v - a.card.v);
  let pick = [], sum = 0;
  for (const x of all) { if (sum >= amount) break; if (x.card.v > 0) { pick.push(x); sum += x.card.v; } }
  for (const x of [...pick].reverse()) if (sum - x.card.v >= amount) { pick = pick.filter(y => y !== x); sum -= x.card.v; }
  return pick.map(x => x.card.id);
}
function doPay(st, pid, ids) {
  const p = st.pend, by = p.by;
  let n = 0, sum = 0;
  const taken = ids.map(id => takeAsset(st, pid, id)).filter(Boolean);
  for (const t of taken) { sum += t.card.v; n++; giveCard(st, by, t.card, t.color); }
  event(st, { kind: 'paid', from: pid, to: by, amount: p.amount, paid: sum, n });
  p.cur = null; p.stage = 'react';
  checkWin(st, by);
}

// ---- reactions & resolution ------------------------------------------------------------
function applyEffect(st) {
  const p = st.pend, t = p.cur, by = p.by, q = p.params;
  if (p.kind === 'rent' || p.kind === 'party' || p.kind === 'payday') { p.stage = 'pay'; return; }
  if (p.kind === 'swipe') {
    const set = st.table[t].find(s => s.cards.some(c => c.id === q.card));
    if (set && !isFull(set)) { const x = takeAsset(st, t, q.card); giveCard(st, by, x.card, x.color); event(st, { kind: 'stole', by, target: t, card: x.card }); }
    else event(st, { kind: 'fizzle', by, target: t });
  } else if (p.kind === 'swap') {
    const sa = st.table[by].find(s => s.cards.some(c => c.id === q.mine)), sb = st.table[t].find(s => s.cards.some(c => c.id === q.theirs));
    if (sa && sb && !isFull(sa) && !isFull(sb)) {
      const a = takeAsset(st, by, q.mine), b = takeAsset(st, t, q.theirs);
      giveCard(st, by, b.card, b.color); giveCard(st, t, a.card, a.color);
      event(st, { kind: 'swapped', by, target: t, mine: a.card, theirs: b.card });
    } else event(st, { kind: 'fizzle', by, target: t });
  } else if (p.kind === 'takeover') {
    const set = st.table[t].find(s => s.id === q.set);
    if (set && isFull(set)) { st.table[t] = st.table[t].filter(s => s !== set); st.table[by].push(set); event(st, { kind: 'tookover', by, target: t, color: set.color }); }
    else event(st, { kind: 'fizzle', by, target: t });
  }
  p.cur = null; checkWin(st, by);
}
function resolvePass(st) {
  const p = st.pend;
  if (p.nt % 2 === 1) { event(st, { kind: 'blocked', by: p.by, target: p.cur }); p.cur = null; return; }
  applyEffect(st);
}
// Moves the pending action forward as far as it can without waiting for anyone.
function advance(st) {
  for (;;) {
    const p = st.pend; if (!p || st.finished) return;
    if (!p.cur) {
      if (!p.queue.length) { st.pend = null; return; }
      p.cur = p.queue.shift(); p.nt = 0; p.resp = p.cur; p.stage = 'react';
    }
    if (p.stage === 'react') {
      if (hasNope(st, p.resp)) { p.ends = Date.now() + (isBot(p.resp) ? 1100 : REACT_MS); return; }
      resolvePass(st); continue;
    }
    if (p.stage === 'pay') {
      if (assetTotal(st, p.cur) <= 0) { event(st, { kind: 'paid', from: p.cur, to: p.by, amount: p.amount, paid: 0, n: 0 }); p.cur = null; p.stage = 'react'; continue; }
      p.ends = Date.now() + (isBot(p.cur) ? 900 : PAY_MS); return;
    }
  }
}
function playNope(st, pid, cardId) {
  const p = st.pend;
  const c = takeFromHand(st, pid, cardId); st.discard.push(c);
  p.nt += 1; event(st, { kind: 'nope', by: pid, against: pid === p.by ? p.cur : p.by, n: p.nt });
  p.resp = p.nt % 2 === 1 ? p.by : p.cur;
}
function botNope(st, pid) {
  const p = st.pend;
  if (p.nt % 2 === 1) return rand(10) < 8; // countering a block
  if (p.kind === 'takeover') return true;
  if (p.kind === 'swipe' || p.kind === 'swap') return rand(10) < 9;
  return (p.amount || 0) >= 3 && rand(10) < 8;
}

// ---- turn flow ------------------------------------------------------------------------
function startTurn(st) {
  const pid = st.order[st.turn];
  st.plays = 0; st.turnNo += 1;
  draw(st, pid, st.hands[pid].length ? 2 : 5);
  event(st, { kind: 'turn', by: pid });
}
function finishByCap(st) {
  const best = Math.max(...st.order.map(id => fullColors(st, id).length * 1000 + bankTotal(st, id)));
  st.winner = st.order.find(id => fullColors(st, id).length * 1000 + bankTotal(st, id) === best); st.finished = true; st.capped = true;
}
function endTurn(st, pid, discardIds) {
  const hand = st.hands[pid];
  if (hand.length > HAND_LIMIT) {
    const need = hand.length - HAND_LIMIT, ids = discardIds || [];
    if (new Set(ids).size !== need || ids.some(id => !hand.some(c => c.id === id))) throw new Error(`Discard ${need} card${need === 1 ? '' : 's'} first.`);
    for (const id of ids) st.discard.push(takeFromHand(st, pid, id));
  }
  if (st.turnNo >= TURN_CAP) { finishByCap(st); return; }
  st.turn = (st.turn + 1) % st.order.length; startTurn(st);
}

function newPend(st, by, kind, card, queue, extra) {
  st.pend = { kind, by, card: { id: card.id, a: card.a, cs: card.cs }, queue, cur: null, stage: 'react', nt: 0, resp: null, ends: null, amount: 0, params: {}, ...extra };
}

function ownSet(st, pid, sid) { const s = st.table[pid].find(x => x.id === sid); if (!s) throw new Error('Pick one of your sets.'); return s; }
function oppCard(st, pid, target, id, label) {
  if (!others(st, pid).includes(target)) throw new Error('Pick another player.');
  const s = st.table[target].find(x => x.cards.some(c => c.id === id));
  if (!s) throw new Error(`Pick one of their ${label}.`);
  if (isFull(s)) throw new Error('That property is in a full set.');
}

function doPlay(st, pid, a) {
  if (st.plays >= MAX_PLAYS) throw new Error('You have already played 3 cards.');
  const card = st.hands[pid].find(c => c.id === a.card);
  if (!card) throw new Error("That card isn't in your hand.");
  if (a.as === 'bank') {
    if (card.k === 'p' || card.k === 'w') throw new Error('Properties go on your table.');
    takeFromHand(st, pid, card.id); st.bank[pid].push(card); st.plays += 1;
    event(st, { kind: 'bank', by: pid, card }); return;
  }
  if (a.as === 'prop') {
    if (card.k !== 'p' && card.k !== 'w') throw new Error('That is not a property.');
    const color = card.k === 'p' ? card.c : a.color;
    if (card.k === 'w' ? !card.cs.includes(color) : false) throw new Error('Pick a district for the wildcard.');
    takeFromHand(st, pid, card.id); addProp(st, pid, card, color, a.set); st.plays += 1;
    event(st, { kind: 'prop', by: pid, card, color }); checkWin(st, pid); return;
  }
  if (a.as !== 'action' || card.k !== 'a') throw new Error('You cannot play that card that way.');
  const opp = others(st, pid);
  const use = () => { takeFromHand(st, pid, card.id); st.discard.push(card); };
  switch (card.a) {
    case 'collect': use(); draw(st, pid, 2); st.plays += 1; event(st, { kind: 'collect', by: pid }); return;
    case 'nope': case 'double': throw new Error(card.a === 'nope' ? 'Not Today! is played when someone targets you.' : 'Double Up is played together with a Rent card.');
    case 'annex': case 'tower': {
      const s = ownSet(st, pid, a.set);
      if (!isFull(s) || COLORS[s.color].noHouse) throw new Error('Only full sets of a district can be built on.');
      if (card.a === 'annex' ? s.house : (!s.house || s.hotel)) throw new Error(card.a === 'annex' ? 'That set already has an Annex.' : 'A Tower needs an Annex first.');
      takeFromHand(st, pid, card.id); s[card.a === 'annex' ? 'house' : 'hotel'] = card; st.plays += 1;
      event(st, { kind: card.a, by: pid, color: s.color }); return;
    }
    case 'party': use(); st.plays += 1; event(st, { kind: 'party', by: pid }); newPend(st, pid, 'party', card, [...opp], { amount: 2 }); return;
    case 'payday':
      if (!opp.includes(a.target)) throw new Error('Pick a player.');
      use(); st.plays += 1; event(st, { kind: 'payday', by: pid, target: a.target }); newPend(st, pid, 'payday', card, [a.target], { amount: 5 }); return;
    case 'swipe':
      oppCard(st, pid, a.target, a.theirs, 'properties');
      use(); st.plays += 1; event(st, { kind: 'swipe', by: pid, target: a.target }); newPend(st, pid, 'swipe', card, [a.target], { params: { card: a.theirs } }); return;
    case 'swap': {
      oppCard(st, pid, a.target, a.theirs, 'properties');
      const mine = st.table[pid].find(s => s.cards.some(c => c.id === a.mine));
      if (!mine || isFull(mine)) throw new Error('Pick one of your properties that is not in a full set.');
      use(); st.plays += 1; event(st, { kind: 'swap', by: pid, target: a.target }); newPend(st, pid, 'swap', card, [a.target], { params: { mine: a.mine, theirs: a.theirs } }); return;
    }
    case 'takeover': {
      if (!opp.includes(a.target)) throw new Error('Pick a player.');
      const s = st.table[a.target].find(x => x.id === a.set);
      if (!s || !isFull(s)) throw new Error('Pick one of their full sets.');
      use(); st.plays += 1; event(st, { kind: 'takeover', by: pid, target: a.target, color: s.color }); newPend(st, pid, 'takeover', card, [a.target], { params: { set: a.set } }); return;
    }
    case 'rent': case 'rentany': {
      const s = ownSet(st, pid, a.set);
      if (card.a === 'rent' && !card.cs.includes(s.color)) throw new Error('That Rent card does not match the set.');
      if (card.a === 'rentany' && !opp.includes(a.target)) throw new Error('Pick a player to charge.');
      const dbl = [...new Set(a.doubles || [])];
      if (dbl.some(id => !st.hands[pid].some(c => c.id === id && c.k === 'a' && c.a === 'double'))) throw new Error('Those are not Double Up cards.');
      if (st.plays + 1 + dbl.length > MAX_PLAYS) throw new Error('Not enough plays left for that.');
      use(); for (const id of dbl) st.discard.push(takeFromHand(st, pid, id));
      st.plays += 1 + dbl.length;
      const amount = rentFor(s, dbl.length);
      event(st, { kind: 'rent', by: pid, color: s.color, amount, doubles: dbl.length, target: card.a === 'rentany' ? a.target : null });
      newPend(st, pid, 'rent', card, card.a === 'rentany' ? [a.target] : [...opp], { amount, params: { color: s.color } }); return;
    }
    default: throw new Error('Unknown card.');
  }
}

function doMove(st, pid, a) {
  const from = st.table[pid].find(s => s.cards.some(c => c.id === a.card));
  const card = from && from.cards.find(c => c.id === a.card);
  if (!card || card.k !== 'w') throw new Error('Only wildcards can move.');
  if (!card.cs.includes(a.color)) throw new Error('That wildcard cannot go there.');
  if (from.color === a.color && (!a.set || a.set === from.id)) throw new Error('It is already there.');
  from.cards = from.cards.filter(c => c.id !== card.id); tidySet(st, pid, from);
  addProp(st, pid, card, a.color, a.set);
  event(st, { kind: 'move', by: pid, color: a.color }); checkWin(st, pid);
}

// ---- computer players -----------------------------------------------------------------
function botPlan(st, pid) {
  const hand = st.hands[pid], opp = others(st, pid), mySets = st.table[pid];
  const rich = [...opp].sort((x, y) => assetTotal(st, y) - assetTotal(st, x))[0];
  const find = (a) => hand.filter(c => c.k === 'a' && c.a === a);
  const sum = (s) => s.cards.length;
  // 1. draw first
  if (find('collect').length) return { as: 'action', card: find('collect')[0].id };
  // 2. takeover a full set
  const tk = find('takeover')[0];
  if (tk) for (const t of opp) { const s = st.table[t].find(isFull); if (s) return { as: 'action', card: tk.id, target: t, set: s.id }; }
  // 3. properties: natural first, then wilds placed where they help
  const nat = hand.find(c => c.k === 'p');
  if (nat) return { as: 'prop', card: nat.id };
  const w = hand.find(c => c.k === 'w');
  if (w) {
    let best = null;
    for (const c of w.cs) {
      const set = mySets.find(s => s.color === c && !capFull(s));
      const score = set ? sum(set) + (sum(set) + 1 >= COLORS[c].size ? 5 : 0) : (COLORS[c].size === 2 ? 0.6 : 0.2);
      if (!best || score > best.score) best = { c, score, set };
    }
    return { as: 'prop', card: w.id, color: best.c, set: best.set && best.set.id };
  }
  // 4. rent
  const rents = hand.filter(c => c.k === 'a' && (c.a === 'rent' || c.a === 'rentany'));
  const dbl = find('double');
  let bestR = null;
  for (const r of rents) for (const s of mySets) {
    if (r.a === 'rent' && !r.cs.includes(s.color)) continue;
    const nd = Math.min(dbl.length, MAX_PLAYS - st.plays - 1, rentFor(s) >= 3 ? 1 : 0);
    const per = rentFor(s, nd), tot = r.a === 'rent' ? per * opp.length : per;
    if (!bestR || tot > bestR.tot) bestR = { r, s, nd, tot, per };
  }
  if (bestR && bestR.per >= 2) return { as: 'action', card: bestR.r.id, set: bestR.s.id, target: bestR.r.a === 'rentany' ? rich : undefined, doubles: dbl.slice(0, bestR.nd).map(c => c.id) };
  // 5. build
  for (const s of mySets) if (isFull(s) && !COLORS[s.color].noHouse) {
    const an = find('annex')[0], tw = find('tower')[0];
    if (!s.house && an) return { as: 'action', card: an.id, set: s.id };
    if (s.house && !s.hotel && tw) return { as: 'action', card: tw.id, set: s.id };
  }
  // 6. swipe / swap for a card that helps
  const need = (colorId) => { const s = mySets.find(x => x.color === colorId && !capFull(x)); return s ? sum(s) : 0; };
  const targets = [];
  for (const t of opp) for (const s of st.table[t]) if (!isFull(s)) for (const c of s.cards) {
    const col = s.color; targets.push({ t, c, score: need(col) * 2 + c.v * 0.5 });
  }
  targets.sort((a, b) => b.score - a.score);
  const sw = find('swipe')[0];
  if (sw && targets[0] && targets[0].score >= 2) return { as: 'action', card: sw.id, target: targets[0].t, theirs: targets[0].c.id };
  const sp = find('swap')[0];
  if (sp && targets[0] && targets[0].score >= 3) {
    const junk = mySets.filter(s => !isFull(s) && s.cards.length === 1 && s.cards[0].k === 'p' && s.cards[0].v <= targets[0].c.v + 1)[0];
    if (junk && junk.color !== st.table[targets[0].t].find(s => s.cards.some(c => c.id === targets[0].c.id)).color) return { as: 'action', card: sp.id, target: targets[0].t, mine: junk.cards[0].id, theirs: targets[0].c.id };
  }
  // 7. cash grabs
  const pd = find('payday')[0];
  if (pd && rich && assetTotal(st, rich) >= 4) return { as: 'action', card: pd.id, target: rich };
  const pa = find('party')[0];
  if (pa && opp.some(o => assetTotal(st, o) >= 2)) return { as: 'action', card: pa.id };
  // 8. bank money, and spare cards when the hand is crowded
  const money = hand.filter(c => c.k === 'm').sort((a, b) => b.v - a.v)[0];
  if (money) return { as: 'bank', card: money.id };
  if (hand.length > HAND_LIMIT) {
    const spare = hand.filter(c => c.k === 'a' && c.a !== 'nope').sort((a, b) => a.v - b.v)[0];
    if (spare) return { as: 'bank', card: spare.id };
  }
  return null;
}
function botDiscardIds(st, pid, need) {
  return [...st.hands[pid]].sort((a, b) => (a.k === 'a' && a.a === 'nope' ? 9 : 0) + a.v - ((b.k === 'a' && b.a === 'nope' ? 9 : 0) + b.v)).slice(0, need).map(c => c.id);
}
function botTurn(st, pid) {
  const plan = st.plays < MAX_PLAYS ? botPlan(st, pid) : null;
  if (plan) {
    try { doPlay(st, pid, { type: 'play', ...plan }); return; } catch { /* fall through and end the turn */ }
  }
  const hand = st.hands[pid];
  endTurn(st, pid, hand.length > HAND_LIMIT ? botDiscardIds(st, pid, hand.length - HAND_LIMIT) : null);
}

function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.pend) { st.wakeAt = st.pend.ends || Date.now() + 1000; return; }
  const cur = st.order[st.turn];
  st.wakeAt = isBot(cur) ? Date.now() + 1000 + rand(500) : null;
}

module.exports = {
  id: 'dealnight',
  name: 'Deal Night',
  blurb: 'Collect districts, charge rent and swipe sets. Three full sets wins.',
  help: [
    'Each turn you draw 2 cards, then play up to 3: money to your bank, properties to your table, or action cards.',
    'Complete 3 full sets of different districts to win. Wildcards can be moved between sets on your turn.',
    'Rent, Party and Payday make others pay from their bank or table. No change is given.',
    'Swipe steals a property, Swap trades one, Takeover steals a full set. Cards in full sets are safe from Swipe and Swap.',
    'Hold a Not Today! to cancel an action against you. It can be cancelled by another one.',
    'You may keep only 7 cards when you end your turn.',
  ],
  minPlayers: 1, maxPlayers: 5,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }] }],
    note: 'Hands stay secret, so everyone plays from a phone (or /play on a PC).',
  },
  COLORS, ACTIONS,
  _internals: { rentFor, isFull, validatePay, autoPay, buildDeck, fullColors, assets, advance, addProp },

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Deal Night needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 5 - seats.length);
    if (seats.length + nb < 2) throw new Error('Deal Night needs at least 2 players — add a computer player.');
    if (seats.length + nb > 5) throw new Error('Deal Night is for up to 5 players.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { order, bots, deck: buildDeck(), discard: [], hands: {}, bank: {}, table: {}, turn: 0, turnNo: 0, plays: 0, pend: null, nextSet: 1, seq: 0, lastEvent: null, log: [], finished: false, winner: null, capped: false, wakeAt: null };
    for (const id of order) { st.hands[id] = []; st.bank[id] = []; st.table[id] = []; draw(st, id, 5); }
    startTurn(st); schedule(st);
    return st;
  },

  tick(prev, now = Date.now()) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = clone(prev);
    const p = st.pend;
    if (p) {
      const who = p.stage === 'pay' ? p.cur : p.resp;
      if (!isBot(who) && p.ends && now < p.ends - 50) return prev;
      if (p.stage === 'pay') doPay(st, p.cur, autoPay(st, p.cur, p.amount));
      else if (isBot(who) && botNope(st, who)) { playNope(st, who, st.hands[who].find(c => c.k === 'a' && c.a === 'nope').id); }
      else resolvePass(st);
      advance(st);
    } else {
      const cur = st.order[st.turn];
      if (!isBot(cur)) return { ...prev, wakeAt: null };
      botTurn(st, cur);
    }
    advance(st); schedule(st);
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev), p = st.pend;
    if (a.type === 'react') {
      if (!p || p.stage !== 'react' || p.resp !== pid) throw new Error('Nothing to react to.');
      if (a.nope) {
        const c = st.hands[pid].find(x => x.k === 'a' && x.a === 'nope'); if (!c) throw new Error("You don't have Not Today!");
        playNope(st, pid, c.id);
      } else resolvePass(st);
    } else if (a.type === 'pay') {
      if (!p || p.stage !== 'pay' || p.cur !== pid) throw new Error('You do not owe anything.');
      validatePay(st, pid, p.amount, a.ids || []);
      doPay(st, pid, a.ids);
    } else {
      if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
      if (p) throw new Error('Wait for the action to finish.');
      if (a.type === 'play') doPlay(st, pid, a);
      else if (a.type === 'move') doMove(st, pid, a);
      else if (a.type === 'end') endTurn(st, pid, a.discard);
      else throw new Error('Unknown action.');
    }
    advance(st); schedule(st);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'dealnight', order: st.order, bots: st.bots, current: st.finished ? null : st.order[st.turn], plays: st.plays, maxPlays: MAX_PLAYS,
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])),
      bank: st.bank, bankTotal: Object.fromEntries(st.order.map(id => [id, bankTotal(st, id)])),
      table: st.table, full: Object.fromEntries(st.order.map(id => [id, fullColors(st, id).length])),
      deck: st.deck.length, discard: st.discard.length, lastEvent: st.lastEvent, log: st.log, finished: st.finished, seq: st.seq,
      meta: { colors: COLORS, actions: ACTIONS, win: WIN_SETS, handLimit: HAND_LIMIT },
      pend: st.pend && { kind: st.pend.kind, by: st.pend.by, cur: st.pend.cur, stage: st.pend.stage, resp: st.pend.resp, nt: st.pend.nt, amount: st.pend.amount, ends: st.pend.ends, left: st.pend.queue.length, card: st.pend.card, color: st.pend.params.color },
    };
    if (st.finished) {
      v.results = st.order.map(id => ({ id, score: fullColors(st, id).length * 1000 + bankTotal(st, id), win: id === st.winner, label: `${fullColors(st, id).length} full set${fullColors(st, id).length === 1 ? '' : 's'}` })).sort((a, b) => b.score - a.score);
      if (st.capped) v.resultNote = 'Time called: most full sets wins.';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.hands[pid]) { v.you = pid; v.hand = [...st.hands[pid]]; v.canNope = hasNope(st, pid); }
    return v;
  },
};
