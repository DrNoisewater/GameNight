// Landlords — an original property-trading board game for 2-6 players (computer players supported).
// Roll, buy or auction, collect rent, build houses, trade, and outlast everyone (or be richest at the turn limit).
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

// ---- the board: a fictional harbour city, Marlow Bay ------------------------------------------
const HOUSE = { brown: 50, sky: 50, rose: 100, orange: 100, red: 150, gold: 150, green: 200, navy: 200 };
const prop = (n, g, p, r) => ({ t: 'prop', n, g, p, r });
const BOARD = [
  { t: 'start', n: 'Opening Day' },
  prop('Brine Lane', 'brown', 60, [2, 10, 30, 90, 160, 250]),
  { t: 'hall', n: 'City Hall' },
  prop('Kelp Court', 'brown', 60, [4, 20, 60, 180, 320, 450]),
  { t: 'tax', n: 'Harbour Levy', amt: 200 },
  { t: 'tram', n: 'Northgate Tram', p: 200 },
  prop('Cobble Row', 'sky', 100, [6, 30, 90, 270, 400, 550]),
  { t: 'luck', n: 'Lucky Break' },
  prop('Lantern Walk', 'sky', 100, [6, 30, 90, 270, 400, 550]),
  prop('Tinsmith Street', 'sky', 120, [8, 40, 100, 300, 450, 600]),
  { t: 'jail', n: 'Holding Cells' },
  prop('Orchard Close', 'rose', 140, [10, 50, 150, 450, 625, 750]),
  { t: 'util', n: 'Tidal Power', p: 150 },
  prop('Cider Street', 'rose', 140, [10, 50, 150, 450, 625, 750]),
  prop('Plum Terrace', 'rose', 160, [12, 60, 180, 500, 700, 900]),
  { t: 'tram', n: 'Eastside Tram', p: 200 },
  prop('Foundry Road', 'orange', 180, [14, 70, 200, 550, 750, 950]),
  { t: 'hall', n: 'City Hall' },
  prop('Anvil Alley', 'orange', 180, [14, 70, 200, 550, 750, 950]),
  prop('Smelter Square', 'orange', 200, [16, 80, 220, 600, 800, 1000]),
  { t: 'park', n: 'Market Day' },
  prop('Rosewood Avenue', 'red', 220, [18, 90, 250, 700, 875, 1050]),
  { t: 'luck', n: 'Lucky Break' },
  prop('Garnet Gardens', 'red', 220, [18, 90, 250, 700, 875, 1050]),
  prop('Ruby Row', 'red', 240, [20, 100, 300, 750, 925, 1100]),
  { t: 'tram', n: 'Southgate Tram', p: 200 },
  prop('Saffron Street', 'gold', 260, [22, 110, 330, 800, 975, 1150]),
  prop('Citron Crescent', 'gold', 260, [22, 110, 330, 800, 975, 1150]),
  { t: 'util', n: 'Aqueduct Works', p: 150 },
  prop('Amber Arcade', 'gold', 280, [24, 120, 360, 850, 1025, 1200]),
  { t: 'gojail', n: 'Straight to Cells' },
  prop('Fernhill Drive', 'green', 300, [26, 130, 390, 900, 1100, 1275]),
  prop('Mossgate', 'green', 300, [26, 130, 390, 900, 1100, 1275]),
  { t: 'hall', n: 'City Hall' },
  prop('Laurel Boulevard', 'green', 320, [28, 150, 450, 1000, 1200, 1400]),
  { t: 'tram', n: 'Westside Tram', p: 200 },
  { t: 'luck', n: 'Lucky Break' },
  prop('Skyline Terrace', 'navy', 350, [35, 175, 500, 1100, 1300, 1500]),
  { t: 'tax', n: 'Luxury Levy', amt: 100 },
  prop('Crown Heights', 'navy', 400, [50, 200, 600, 1400, 1700, 2000]),
];
const GROUP_SQS = {};
BOARD.forEach((b, i) => { if (b.g) (GROUP_SQS[b.g] = GROUP_SQS[b.g] || []).push(i); });
const TRAMS = [5, 15, 25, 35], UTILS = [12, 28], JAIL = 10, SALARY = 200, JAIL_FEE = 50;
const buyable = (sq) => ['prop', 'tram', 'util'].includes(BOARD[sq].t);

// ---- the two decks ---------------------------------------------------------------------------
const DECKS = {
  luck: [
    { t: 'move', to: 0, text: 'Advance to Opening Day and collect $200.' },
    { t: 'move', to: 39, text: 'Take a stroll up to Crown Heights.' },
    { t: 'move', to: 11, text: 'Head to Orchard Close. Pass Opening Day on the way and you collect $200.' },
    { t: 'move', to: 24, text: 'Your cousin needs a hand on Ruby Row. Go there now.' },
    { t: 'tram', text: 'Hop on the nearest tram. If someone owns it, pay them double rent.' },
    { t: 'util', text: 'Visit the nearest utility. If owned, pay the owner 10 times the dice.' },
    { t: 'cash', amt: 50, text: 'Your window display wins a prize. Collect $50.' },
    { t: 'back', n: 3, text: 'A shortcut backfires. Go back three spaces.' },
    { t: 'jail', text: 'Caught feeding pigeons in the fountain. Go straight to the Holding Cells.' },
    { t: 'repairs', house: 25, hotel: 100, text: 'Storm season! Pay $25 per house and $100 per hotel.' },
    { t: 'cash', amt: -15, text: 'Parking ticket on a tram line. Pay $15.' },
    { t: 'cash', amt: 150, text: 'Your sourdough stall takes off. Collect $150.' },
    { t: 'eachpay', amt: 50, text: 'You host the street party. Pay every player $50.' },
    { t: 'free', text: 'Out of the Holding Cells free. Keep this card until you need it.' },
  ],
  hall: [
    { t: 'move', to: 0, text: 'Council meets at dawn. Advance to Opening Day and collect $200.' },
    { t: 'cash', amt: 200, text: 'Heritage grant approved. Collect $200.' },
    { t: 'cash', amt: -100, text: 'Pothole levy. Pay $100.' },
    { t: 'cash', amt: 100, text: 'Your lost umbrella is returned with a $100 reward.' },
    { t: 'cash', amt: 50, text: 'You sell your old bicycle. Collect $50.' },
    { t: 'collect', amt: 10, text: 'It is your birthday! Every player gives you $10.' },
    { t: 'cash', amt: -50, text: 'Pay the bell-ringers $50.' },
    { t: 'jail', text: 'Noise complaint at 3 a.m. Go straight to the Holding Cells.' },
    { t: 'free', text: 'Out of the Holding Cells free. Keep this card until you need it.' },
    { t: 'cash', amt: 75, text: 'Library fines refunded. Collect $75.' },
    { t: 'cash', amt: -40, text: 'Fix the leaky roof. Pay $40.' },
    { t: 'repairs', house: 40, hotel: 115, text: 'Street repairs. Pay $40 per house and $115 per hotel.' },
    { t: 'cash', amt: 25, text: 'Second prize in the flower show. Collect $25.' },
    { t: 'cash', amt: 20, text: 'Tax rebate. Collect $20.' },
    { t: 'cash', amt: -150, text: 'School fees are due. Pay $150.' },
  ],
};
const FREE_IDX = { luck: 13, hall: 8 };

// ---- helpers ---------------------------------------------------------------------------------
const ev = (st, e) => { st.seq += 1; st.log.push({ ...e, seq: st.seq }); if (st.log.length > 14) st.log.shift(); };
const alive = (st) => st.order.filter(id => !st.bankrupt[id]);
const curOf = (st) => st.order[st.turn];
const monopoly = (st, pid, g) => GROUP_SQS[g].every(i => st.own[i] === pid);
const unmortCost = (sq) => Math.ceil(BOARD[sq].p * 0.55);
const owned = (st, pid) => BOARD.map((_, i) => i).filter(i => st.own[i] === pid);

function rentFor(st, sq, dice = 7, opt = {}) {
  const b = BOARD[sq], o = st.own[sq];
  if (!o || st.mort[sq]) return 0;
  if (b.t === 'prop') { const h = st.hs[sq]; let r = b.r[h]; if (!h && monopoly(st, o, b.g)) r *= 2; return r; }
  if (b.t === 'tram') { const n = TRAMS.filter(i => st.own[i] === o).length; return 25 * Math.pow(2, n - 1) * (opt.double ? 2 : 1); }
  if (b.t === 'util') { const n = UTILS.filter(i => st.own[i] === o).length; return (opt.util10 || n > 1 ? 10 : 4) * dice; }
  return 0;
}
function canBuild(st, pid, sq) {
  const b = BOARD[sq];
  if (b.t !== 'prop' || st.own[sq] !== pid || !monopoly(st, pid, b.g)) return false;
  const g = GROUP_SQS[b.g], h = st.hs[sq];
  return h < 5 && !g.some(i => st.mort[i]) && !g.some(i => st.hs[i] < h) && st.cash[pid] >= HOUSE[b.g];
}
function canSell(st, pid, sq) {
  const b = BOARD[sq];
  if (b.t !== 'prop' || st.own[sq] !== pid || st.hs[sq] < 1) return false;
  return !GROUP_SQS[b.g].some(i => st.hs[i] > st.hs[sq]);
}
function canMortgage(st, pid, sq) {
  if (!buyable(sq) || st.own[sq] !== pid || st.mort[sq]) return false;
  const b = BOARD[sq];
  return b.t !== 'prop' || GROUP_SQS[b.g].every(i => !st.hs[i]);
}
const canUnmortgage = (st, pid, sq) => buyable(sq) && st.own[sq] === pid && st.mort[sq] && st.cash[pid] >= unmortCost(sq);
function netWorth(st, pid) {
  let w = st.cash[pid];
  for (const i of owned(st, pid)) { w += st.mort[i] ? BOARD[i].p / 2 : BOARD[i].p; if (BOARD[i].g) w += st.hs[i] * HOUSE[BOARD[i].g]; }
  return w;
}

function settle(st, d) {
  st.cash[d.pid] -= d.amt;
  if (d.each) { for (const id of d.each) if (!st.bankrupt[id]) st.cash[id] += d.per; }
  else if (d.to === 'pot') { if (st.opts.jackpot) st.pot += d.amt; }
  else if (d.to !== 'bank') st.cash[d.to] += d.amt;
}
function pay(st, pid, amt, to) {
  if (amt <= 0) return;
  if (st.cash[pid] >= amt) settle(st, { pid, amt, to }); else st.debt = { pid, amt, to };
}

function walk(st, pid, steps) {
  const from = st.pos[pid], to = (from + steps + 40) % 40;
  if (steps > 0 && from + steps >= 40) { st.cash[pid] += SALARY; ev(st, { k: 'salary', pid, amt: SALARY }); }
  st.pos[pid] = to; st.moves.push({ pid, from, to, mode: steps > 0 ? 'f' : 'b' }); st.mseq += 1;
}
function sendJail(st, pid) {
  const from = st.pos[pid];
  st.pos[pid] = JAIL; st.jail[pid] = 0; st.again = false; st.doubles = 0;
  st.moves.push({ pid, from, to: JAIL, mode: 'j' }); st.mseq += 1;
  ev(st, { k: 'jail', pid });
}
const forward = (st, pid, to) => walk(st, pid, ((to - st.pos[pid] + 40) % 40) || 40);

function drawCard(st, pid, deck) {
  const idx = st.decks[deck].shift(), c = DECKS[deck][idx];
  st.card = { deck, text: c.text, pid, seq: st.seq + 1 };
  ev(st, { k: 'card', pid, deck, text: c.text });
  if (c.t === 'free') { st.jcards[pid].push(deck); } else st.decks[deck].push(idx);
  const others = alive(st).filter(id => id !== pid);
  switch (c.t) {
    case 'cash': if (c.amt > 0) st.cash[pid] += c.amt; else pay(st, pid, -c.amt, 'pot'); break;
    case 'move': forward(st, pid, c.to); land(st, pid); break;
    case 'back': walk(st, pid, -c.n); land(st, pid); break;
    case 'tram': forward(st, pid, TRAMS.find(i => i > st.pos[pid]) ?? TRAMS[0]); land(st, pid, { double: true }); break;
    case 'util': forward(st, pid, UTILS.find(i => i > st.pos[pid]) ?? UTILS[0]); land(st, pid, { util10: true }); break;
    case 'jail': sendJail(st, pid); break;
    case 'repairs': {
      let h = 0, H = 0;
      for (const i of owned(st, pid)) { if (st.hs[i] === 5) H++; else h += st.hs[i]; }
      pay(st, pid, h * c.house + H * c.hotel, 'pot'); break;
    }
    case 'eachpay': {
      const total = c.amt * others.length;
      if (st.cash[pid] >= total) settle(st, { pid, amt: total, each: others, per: c.amt });
      else st.debt = { pid, amt: total, each: others, per: c.amt };
      break;
    }
    case 'collect':
      for (const o of others) { const t = Math.min(st.cash[o], c.amt); st.cash[o] -= t; st.cash[pid] += t; }
      break;
    default: break;
  }
}

function land(st, pid, opt = {}) {
  const sq = st.pos[pid], b = BOARD[sq];
  switch (b.t) {
    case 'prop': case 'tram': case 'util': {
      const o = st.own[sq];
      if (!o) st.buy = { sq };
      else if (o !== pid && !st.mort[sq]) {
        const amt = rentFor(st, sq, st.dice[0] + st.dice[1], opt);
        if (amt > 0) { ev(st, { k: 'rent', pid, to: o, amt, sq }); pay(st, pid, amt, o); }
      }
      break;
    }
    case 'tax': ev(st, { k: 'tax', pid, amt: b.amt, sq }); pay(st, pid, b.amt, 'pot'); break;
    case 'luck': case 'hall': drawCard(st, pid, b.t); break;
    case 'park':
      if (st.opts.jackpot && st.pot > 0) { st.cash[pid] += st.pot; ev(st, { k: 'pot', pid, amt: st.pot }); st.pot = 0; }
      break;
    case 'gojail': sendJail(st, pid); break;
    default: break;
  }
}

function endGame(st, winner) {
  st.finished = true; st.phase = 'over'; st.debt = null; st.buy = null; st.auction = null; st.trades = [];
  const w = {}; for (const id of st.order) w[id] = st.bankrupt[id] ? 0 : netWorth(st, id);
  const best = winner || [...st.order].sort((a, b) => w[b] - w[a])[0];
  st.winner = best; st.worth = w;
  ev(st, { k: 'win', pid: best });
}
function finishMove(st) {
  if (st.finished) return;
  const pid = curOf(st);
  if (st.debt) st.phase = 'debt';
  else if (st.buy) st.phase = 'buy';
  else if (st.again && st.jail[pid] === undefined && !st.bankrupt[pid]) st.phase = 'roll';
  else st.phase = 'end';
}
function nextTurn(st) {
  if (alive(st).length <= 1) return endGame(st, alive(st)[0] || null);
  let i = st.turn;
  do { i = (i + 1) % st.order.length; } while (st.bankrupt[st.order[i]]);
  if (i <= st.turn) st.round += 1;
  st.turn = i; st.doubles = 0; st.again = false; st.buy = null; st.debt = null; st.phase = 'roll';
  const limit = st.opts.rounds || 150;
  if (st.round > limit) { st.round = limit; endGame(st, null); }
}

function bankrupt(st, pid, creditor) {
  const toPlayer = creditor && creditor !== 'bank' && creditor !== 'pot' && !st.bankrupt[creditor];
  for (const i of owned(st, pid)) {
    st.hs[i] = 0;
    if (toPlayer) st.own[i] = creditor; else { st.own[i] = null; st.mort[i] = false; }
  }
  if (toPlayer) { st.cash[creditor] += st.cash[pid]; st.jcards[creditor].push(...st.jcards[pid]); }
  else for (const d of st.jcards[pid]) st.decks[d].push(FREE_IDX[d]);
  st.cash[pid] = 0; st.jcards[pid] = []; st.bankrupt[pid] = true; delete st.jail[pid];
  st.trades = st.trades.filter(t => t.from !== pid && t.to !== pid);
  if (st.auction && st.auction.bidder === pid) { st.auction.bidder = null; st.auction.bid = 0; }
  ev(st, { k: 'bankrupt', pid, to: toPlayer ? creditor : null });
  if (alive(st).length <= 1) return endGame(st, alive(st)[0]);
  if (curOf(st) === pid) { nextTurn(st); }
}


function doRoll(st, pid) {
  const d1 = rand(6) + 1, d2 = rand(6) + 1, tot = d1 + d2, dbl = d1 === d2;
  st.dice = [d1, d2]; st.rseq += 1;
  ev(st, { k: 'roll', pid, d: [d1, d2] });
  if (st.jail[pid] !== undefined) {
    st.again = false;
    if (dbl) { delete st.jail[pid]; ev(st, { k: 'escape', pid }); walk(st, pid, tot); land(st, pid); }
    else {
      st.jail[pid] += 1;
      if (st.jail[pid] >= 3 && st.cash[pid] >= JAIL_FEE) {
        st.cash[pid] -= JAIL_FEE; if (st.opts.jackpot) st.pot += JAIL_FEE; delete st.jail[pid]; ev(st, { k: 'bail', pid });
        walk(st, pid, tot); land(st, pid);
      } else ev(st, { k: 'stuck', pid });
    }
  } else {
    st.doubles = dbl ? st.doubles + 1 : 0;
    if (st.doubles >= 3) { ev(st, { k: 'speeding', pid }); sendJail(st, pid); }
    else { st.again = dbl; walk(st, pid, tot); land(st, pid); }
  }
  finishMove(st);
}

// ---- auctions --------------------------------------------------------------------------------
const hasHumans = (st) => alive(st).some(id => !isBot(id));
function startAuction(st, sq) {
  const now = Date.now(), humans = hasHumans(st);
  const botMax = {};
  for (const id of alive(st)) if (isBot(id)) botMax[id] = Math.round(BOARD[sq].p * (0.5 + rand(65) / 100) / 10) * 10;
  st.buy = null;
  st.auction = { sq, bid: 0, bidder: null, ends: now + (humans ? 20000 : 2500), botMax };
  st.phase = 'auction';
  ev(st, { k: 'auction', sq });
}
function endAuction(st) {
  const a = st.auction;
  if (a.bidder) { st.cash[a.bidder] -= a.bid; st.own[a.sq] = a.bidder; ev(st, { k: 'won', pid: a.bidder, sq: a.sq, amt: a.bid }); }
  else ev(st, { k: 'nobid', sq: a.sq });
  st.auction = null;
  finishMove(st);
}

// ---- trades ----------------------------------------------------------------------------------
function cleanOffer(o) {
  const props = Array.isArray(o?.props) ? [...new Set(o.props.map(Number))] : [];
  const cash = Math.floor(Number(o?.cash) || 0);
  if (cash < 0 || props.some(i => !(i >= 0 && i < 40) || !buyable(i))) throw new Error('That offer is not valid.');
  return { cash, props };
}
function tradeProblem(st, t) {
  if (st.bankrupt[t.from] || st.bankrupt[t.to]) return 'Someone has left the game.';
  for (const [who, o] of [[t.from, t.give], [t.to, t.get]]) {
    if (o.cash > st.cash[who]) return 'Not enough cash for that deal.';
    for (const i of o.props) {
      if (st.own[i] !== who) return 'A property in the deal has changed hands.';
      if (BOARD[i].g && GROUP_SQS[BOARD[i].g].some(j => st.hs[j] > 0)) return 'Sell the houses on that colour first.';
    }
  }
  return null;
}
function applyTrade(st, t) {
  st.cash[t.from] += t.get.cash - t.give.cash; st.cash[t.to] += t.give.cash - t.get.cash;
  for (const i of t.give.props) st.own[i] = t.to;
  for (const i of t.get.props) st.own[i] = t.from;
}

// ---- computer players --------------------------------------------------------------------------
function tradeValue(st, pid, props, gives) {
  let v = 0;
  for (const i of props) {
    const b = BOARD[i]; let x = b.p * (st.mort[i] ? 0.6 : 1);
    if (b.g) {
      const mine = GROUP_SQS[b.g].filter(j => st.own[j] === pid).length;
      if (!gives && mine + 1 === GROUP_SQS[b.g].length) x *= 1.8;
      if (gives && mine === GROUP_SQS[b.g].length) x *= 2;
      if (gives && mine >= 2) x *= 1.2;
    }
    v += x;
  }
  return v;
}
function botAnswersTrade(st, t) {
  const get = t.give.cash + tradeValue(st, t.to, t.give.props, false);
  const lose = t.get.cash + tradeValue(st, t.to, t.get.props, true);
  return get >= lose * 1.1 && !tradeProblem(st, t);
}
function manageMove(st, pid) {
  for (const i of owned(st, pid)) if (st.mort[i] && st.cash[pid] - unmortCost(i) >= 450) return { type: 'unmortgage', sq: i };
  let best = null;
  for (const i of owned(st, pid)) if (canBuild(st, pid, i) && st.cash[pid] - HOUSE[BOARD[i].g] >= 200 && (!best || st.hs[i] < st.hs[best])) best = i;
  return best != null ? { type: 'build', sq: best } : null;
}
function raiseMove(st, pid) {
  let best = null;
  for (const i of owned(st, pid)) if (canSell(st, pid, i) && (best == null || st.hs[i] > st.hs[best])) best = i;
  if (best != null) return { type: 'sell', sq: best };
  const m = owned(st, pid).filter(i => canMortgage(st, pid, i)).sort((a, b) => BOARD[a].p - BOARD[b].p)[0];
  return m != null ? { type: 'mortgage', sq: m } : null;
}
// A computer player that is one street short of a colour set offers cash for it (once per round).
function botOffer(st, pid) {
  if (st.tradeRound[pid] === st.round || st.trades.some(t => t.from === pid)) return null;
  for (const g of Object.keys(GROUP_SQS)) {
    const sqs = GROUP_SQS[g], missing = sqs.filter(i => st.own[i] !== pid);
    if (missing.length !== 1) continue;
    const o = st.own[missing[0]];
    if (!o || st.bankrupt[o] || sqs.some(i => st.hs[i] > 0)) continue;
    const amt = Math.round(BOARD[missing[0]].p * 2.2 / 10) * 10;
    if (st.cash[pid] - amt >= 100) return { type: 'trade', to: o, give: { cash: amt, props: [] }, get: { cash: 0, props: [missing[0]] } };
  }
  return null;
}
// What would this player do next? Used by computer seats (and by the tests to drive human seats).
function aiAction(st, pid) {
  if (st.finished || st.bankrupt[pid]) return null;
  if (st.phase === 'auction') {
    const a = st.auction;
    if (a.bidder === pid) return null;
    const max = a.botMax[pid] ?? Math.round(BOARD[a.sq].p * 0.7 / 10) * 10;
    const amt = a.bid + (a.bid < 200 ? 10 : 25);
    return amt <= max && amt <= st.cash[pid] ? { type: 'bid', amount: amt } : null;
  }
  if (curOf(st) !== pid) return null;
  const cash = st.cash[pid];
  switch (st.phase) {
    case 'roll': {
      const m = manageMove(st, pid); if (m) return m;
      if (st.jail[pid] !== undefined) {
        if (st.jcards[pid].length) return { type: 'jailcard' };
        if (cash >= 400 && st.jail[pid] < 2 && st.round > 3) return { type: 'jailpay' };
      }
      return { type: 'roll' };
    }
    case 'buy': {
      const b = BOARD[st.buy.sq];
      const completes = b.g && GROUP_SQS[b.g].filter(j => st.own[j] === pid).length === GROUP_SQS[b.g].length - 1;
      return cash >= b.p && (cash - b.p >= 120 || completes) ? { type: 'buy' } : { type: 'auction' };
    }
    case 'debt': {
      if (cash >= st.debt.amt) return { type: 'pay' };
      return raiseMove(st, pid) || { type: 'resign' };
    }
    case 'end': return manageMove(st, pid) || botOffer(st, pid) || { type: 'end' };
    default: return null;
  }
}

// Pacing: the TV rolls the dice (DICE_MS), hops square by square (HOP_MS each), then shows what happened (LAND_MS).
// Computer players wait until it is done; phones lock their buttons for the same time.
const DICE_MS = 1500, HOP_MS = 300, LAND_MS = 2200, CARD_MS = 3200, SMALL_MS = 1100;
const hops = (m) => m.mode === 'j' ? 2 : m.mode === 'b' ? ((m.from - m.to + 40) % 40) : ((m.to - m.from + 40) % 40);
function holdFor(st, kind, evStart) {
  if (kind !== 'roll') return SMALL_MS;
  const fresh = st.log.filter(e => e.seq > evStart);
  const n = st.moves.reduce((a, m) => a + hops(m), 0);
  const card = fresh.some(e => e.k === 'card');
  return DICE_MS + n * HOP_MS + (card ? CARD_MS : fresh.some(e => ['rent', 'tax', 'jail', 'salary', 'bankrupt'].includes(e.k)) ? LAND_MS : 1400);
}
function schedule(st) {
  const now = Date.now();
  let at = null;
  const soon = (t) => { at = at == null ? t : Math.min(at, t); };
  if (st.finished) { st.wakeAt = null; return st; }
  if (st.phase === 'auction') {
    soon(st.auction.ends);
    if (alive(st).some(id => isBot(id) && aiAction(st, id))) soon(now + 600 + rand(700));
  }
  if (st.trades.some(t => isBot(t.to))) soon(now + 1500);
  const c = curOf(st);
  if (isBot(c) && st.phase !== 'auction' && st.phase !== 'over') soon(Math.max(now + (st.phase === 'roll' ? 1300 : 950), st.readyAt || 0));
  st.wakeAt = at;
  return st;
}

// ---- the module ------------------------------------------------------------------------------
const M = module.exports = {
  id: 'landlord',
  name: 'Landlords',
  category: 'board',
  blurb: 'Buy up Marlow Bay, collect rent, build, trade and bankrupt your friends.',
  help: [
    'Roll two dice and move around Marlow Bay. Land on a free property to buy it, or let the table bid for it in a quick auction.',
    'Own a whole colour to double its rent, then build houses (evenly!) and a hotel to make rent really hurt.',
    'Mortgage properties for cash, and trade with other players from your phone: properties plus cash, they accept or decline.',
    'Doubles give you another roll (three in a row sends you to the Holding Cells). Run out of money and you are bankrupt.',
    'Last landlord standing wins. With a round limit, the richest player when time is up wins.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'cash', label: 'Starting cash', default: 1500, choices: [{ value: 1000, label: '$1,000' }, { value: 1500, label: '$1,500' }, { value: 2000, label: '$2,000' }] },
      { id: 'rounds', label: 'Game length', default: 20, choices: [{ value: 12, label: 'Quick · 12 rounds' }, { value: 20, label: 'Evening · 20 rounds' }, { value: 35, label: 'Long · 35 rounds' }, { value: 0, label: 'Until one is left' }] },
      { id: 'jackpot', label: 'Market Day jackpot', default: 'off', choices: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'Taxes pile up' }] },
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }] },
    ],
    note: 'Everyone plays from a phone. Each round, every player takes a turn; when the rounds run out the richest player wins.',
  },
  BOARD, DECKS, HOUSE, GROUP_SQS, rentFor, canBuild, canSell, canMortgage, canUnmortgage, netWorth, aiAction, unmortCost,

  create(seats, opts = {}) {
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.max(0, Math.min(nb, 6 - seats.length));
    if (seats.length + nb < 2) throw new Error('Landlords needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const startCash = Number(opts.cash) || 1500;
    const st = {
      order, bots, opts: { jackpot: opts.jackpot === 'on' || opts.jackpot === true, rounds: opts.rounds == null ? 20 : Number(opts.rounds), cash: startCash },
      cash: {}, pos: {}, jail: {}, jcards: {}, bankrupt: {}, tradeRound: {},
      own: Array(40).fill(null), hs: Array(40).fill(0), mort: Array(40).fill(false), pot: 0,
      decks: { luck: shuffle([...DECKS.luck.keys()]), hall: shuffle([...DECKS.hall.keys()]) },
      turn: 0, round: 1, phase: 'roll', dice: [1, 1], rseq: 0, doubles: 0, again: false,
      buy: null, debt: null, auction: null, trades: [], tid: 0, card: null, moves: [], mseq: 0, log: [], seq: 0, finished: false, winner: null, worth: null, wakeAt: null,
    };
    for (const id of order) { st.cash[id] = startCash; st.pos[id] = 0; st.jcards[id] = []; }
    return schedule(st);
  },

  tick(prev, now = Date.now()) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const a = prev.auction;
    if (prev.phase === 'auction' && now >= a.ends) {
      const st = clone(prev); st.moves = []; endAuction(st); return schedule(st);
    }
    for (const t of prev.trades) if (isBot(t.to)) {
      return M.action(prev, t.to, { type: 'trade_answer', id: t.id, accept: botAnswersTrade(prev, t) });
    }
    if (prev.phase === 'auction') {
      const bots = alive(prev).filter(id => isBot(id));
      for (const b of shuffle(bots)) { const m = aiAction(prev, b); if (m) return M.action(prev, b, m); }
      return schedule(clone(prev));
    }
    const c = curOf(prev);
    const m = isBot(c) ? aiAction(prev, c) : null;
    if (m) return M.action(prev, c, m);
    return schedule(clone(prev));
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.bankrupt[pid]) throw new Error('You are out of the game.');
    const st = clone(prev); st.moves = []; const evStart = st.seq;
    const mine = curOf(st) === pid;
    const needTurn = (phase) => { if (!mine) throw new Error("It's not your turn."); if (st.phase !== phase) throw new Error('Not right now.'); };
    const sq = Number(a.sq);
    const manage = () => { if (st.phase === 'auction') throw new Error('Wait for the auction to end.'); if (!(sq >= 0 && sq < 40)) throw new Error('Pick a property.'); };

    switch (a.type) {
      case 'roll': needTurn('roll'); doRoll(st, pid); break;
      case 'jailpay':
        needTurn('roll');
        if (st.jail[pid] === undefined) throw new Error('You are not in the Holding Cells.');
        if (st.cash[pid] < JAIL_FEE) throw new Error('You cannot afford the $50 fine.');
        st.cash[pid] -= JAIL_FEE; if (st.opts.jackpot) st.pot += JAIL_FEE; delete st.jail[pid]; ev(st, { k: 'bail', pid }); break;
      case 'jailcard': {
        needTurn('roll');
        if (st.jail[pid] === undefined) throw new Error('You are not in the Holding Cells.');
        const d = st.jcards[pid].pop(); if (!d) throw new Error('You have no card.');
        st.decks[d].push(FREE_IDX[d]); delete st.jail[pid]; ev(st, { k: 'freecard', pid }); break;
      }
      case 'buy': {
        needTurn('buy');
        const b = BOARD[st.buy.sq];
        if (st.cash[pid] < b.p) throw new Error("You can't afford it — put it up for auction.");
        st.cash[pid] -= b.p; st.own[st.buy.sq] = pid; ev(st, { k: 'buy', pid, sq: st.buy.sq, amt: b.p }); st.buy = null; finishMove(st); break;
      }
      case 'auction': needTurn('buy'); startAuction(st, st.buy.sq); break;
      case 'bid': {
        if (st.phase !== 'auction') throw new Error('There is no auction.');
        const x = st.auction, amt = Math.floor(Number(a.amount));
        if (!(amt > x.bid) || amt < 10) throw new Error('Bid more than the current bid.');
        if (amt > st.cash[pid]) throw new Error("You don't have that much cash.");
        if (x.bidder === pid) throw new Error('You already have the top bid.');
        x.bid = amt; x.bidder = pid; x.ends = Math.max(x.ends, Date.now() + (hasHumans(st) ? 7000 : 1500));
        ev(st, { k: 'bid', pid, amt, sq: x.sq }); break;
      }
      case 'pay':
        needTurn('debt');
        if (st.cash[pid] < st.debt.amt) throw new Error('Raise more cash first: mortgage or sell houses.');
        settle(st, st.debt); st.debt = null; finishMove(st); break;
      case 'resign': {
        if (st.phase === 'auction') throw new Error('Wait for the auction to end.');
        const creditor = mine && st.debt ? (st.debt.each ? 'bank' : st.debt.to) : 'bank';
        if (mine) { st.debt = null; st.buy = null; }
        bankrupt(st, pid, creditor);
        break;
      }
      case 'end': needTurn('end'); nextTurn(st); break;
      case 'build':
        manage(); if (!canBuild(st, pid, sq)) throw new Error("You can't build there yet. Own the whole colour and build evenly.");
        st.cash[pid] -= HOUSE[BOARD[sq].g]; st.hs[sq] += 1; ev(st, { k: 'build', pid, sq, h: st.hs[sq] }); break;
      case 'sell':
        manage(); if (!canSell(st, pid, sq)) throw new Error('Sell houses evenly: start with the colour’s tallest.');
        st.cash[pid] += HOUSE[BOARD[sq].g] / 2; st.hs[sq] -= 1; ev(st, { k: 'sell', pid, sq, h: st.hs[sq] }); break;
      case 'mortgage':
        manage(); if (!canMortgage(st, pid, sq)) throw new Error('Sell the houses on that colour first.');
        st.mort[sq] = true; st.cash[pid] += BOARD[sq].p / 2; ev(st, { k: 'mortgage', pid, sq }); break;
      case 'unmortgage':
        manage(); if (!canUnmortgage(st, pid, sq)) throw new Error("You can't afford to lift that mortgage.");
        st.mort[sq] = false; st.cash[pid] -= unmortCost(sq); ev(st, { k: 'unmortgage', pid, sq }); break;
      case 'trade': {
        if (st.phase === 'auction') throw new Error('Wait for the auction to end.');
        const to = a.to;
        if (!st.order.includes(to) || to === pid || st.bankrupt[to]) throw new Error('Pick another player.');
        const t = { id: ++st.tid, from: pid, to, give: cleanOffer(a.give), get: cleanOffer(a.get) };
        if (!t.give.cash && !t.give.props.length && !t.get.cash && !t.get.props.length) throw new Error('Offer something first.');
        const problem = tradeProblem(st, t); if (problem) throw new Error(problem);
        st.trades = st.trades.filter(x => x.from !== pid).concat(t); st.tradeRound[pid] = st.round;
        ev(st, { k: 'offer', pid, to }); break;
      }
      case 'trade_cancel': st.trades = st.trades.filter(x => !(x.from === pid && (a.id == null || x.id === Number(a.id)))); break;
      case 'trade_answer': {
        const t = st.trades.find(x => x.id === Number(a.id));
        if (!t || t.to !== pid) throw new Error('That offer is gone.');
        st.trades = st.trades.filter(x => x !== t);
        if (!a.accept) { ev(st, { k: 'decline', pid, to: t.from }); break; }
        const problem = tradeProblem(st, t);
        if (problem) { ev(st, { k: 'decline', pid, to: t.from }); break; }
        applyTrade(st, t); ev(st, { k: 'deal', pid: t.from, to: t.to });
        st.trades = st.trades.filter(x => !x.give.props.concat(x.get.props).some(i => t.give.props.concat(t.get.props).includes(i)));
        break;
      }
      default: throw new Error('Unknown action.');
    }
    if (mine && !['bid', 'trade', 'trade_cancel', 'trade_answer'].includes(a.type)) st.readyAt = Math.max(prev.readyAt || 0, Date.now() + holdFor(st, a.type === 'roll' ? 'roll' : 'x', evStart));
    return schedule(st);
  },

  publicView(st) {
    const v = {
      game: 'landlord', order: st.order, bots: st.bots, current: st.finished ? null : curOf(st), phase: st.phase,
      board: BOARD.map(b => b.t === 'prop' ? { t: 'prop', n: b.n, g: b.g, p: b.p, r: b.r } : b.t === 'tram' || b.t === 'util' ? { t: b.t, n: b.n, p: b.p } : { t: b.t, n: b.n, amt: b.amt }),
      house: HOUSE, cash: st.cash, pos: st.pos, jail: st.jail, jcards: Object.fromEntries(Object.entries(st.jcards).map(([k, x]) => [k, x.length])),
      own: st.own, hs: st.hs, mort: st.mort, bankrupt: st.bankrupt, pot: st.pot, jackpot: st.opts.jackpot, rounds: st.opts.rounds, round: st.round,
      dice: st.dice, rseq: st.rseq, doubles: st.doubles, again: st.again, buy: st.buy, debt: st.debt, auction: st.auction ? { sq: st.auction.sq, bid: st.auction.bid, bidder: st.auction.bidder, ends: st.auction.ends } : null,
      trades: st.trades, log: st.log, card: st.card, moves: st.moves, mseq: st.mseq, seq: st.seq, hold: Math.max(0, (st.readyAt || 0) - Date.now()),
      worth: Object.fromEntries(st.order.map(id => [id, netWorth(st, id)])), finished: st.finished, winner: st.winner,
    };
    if (st.finished) {
      v.resultTitle = `${'Landlords'} of Marlow Bay`;
      v.resultNote = st.order.filter(id => !st.bankrupt[id]).length === 1 ? 'The last landlord standing' : 'Richest after the final round';
      v.results = [...st.order].map(id => ({ id, score: st.worth[id], label: st.bankrupt[id] ? 'Bankrupt' : `$${st.worth[id].toLocaleString('en-US')}`, win: id === st.winner })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = M.publicView(st);
    const can = {};
    if (!st.bankrupt[pid] && !st.finished) {
      for (const i of owned(st, pid)) can[i] = { b: canBuild(st, pid, i), s: canSell(st, pid, i), m: canMortgage(st, pid, i), u: canUnmortgage(st, pid, i), uc: st.mort[i] ? unmortCost(i) : 0 };
    }
    return { ...v, you: pid, can, myCards: (st.jcards[pid] || []).length };
  },
};
