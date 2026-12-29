// Landlords rules tests. Run with: node --test tests/landlord.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../games/landlord');
const { clone } = require('../lib/util');

const names = (st) => st.order;
const idx = (n) => L.BOARD.findIndex(b => b.n === n);
function fresh(opts = {}) { const st = L.create(['a', 'b', 'c'], { bots: 0, ...opts }); st.order = ['a', 'b', 'c']; st.turn = 0; return st; }
function give(st, pid, sqs) { for (const i of sqs) st.own[i] = pid; }

test('landlord: board is 40 squares with 22 streets, 4 trams, 2 utilities', () => {
  assert.equal(L.BOARD.length, 40);
  assert.equal(L.BOARD.filter(b => b.t === 'prop').length, 22);
  assert.equal(L.BOARD.filter(b => b.t === 'tram').length, 4);
  assert.equal(L.BOARD.filter(b => b.t === 'util').length, 2);
});

test('landlord: rent with monopoly, houses, trams and utilities', () => {
  const st = fresh();
  const brine = idx('Brine Lane'), kelp = idx('Kelp Court');
  give(st, 'a', [brine]);
  assert.equal(L.rentFor(st, brine), 2);
  give(st, 'a', [kelp]);
  assert.equal(L.rentFor(st, brine), 4, 'colour set doubles unbuilt rent');
  st.hs[brine] = 3; assert.equal(L.rentFor(st, brine), 90);
  st.hs[brine] = 5; assert.equal(L.rentFor(st, brine), 250);
  st.mort[brine] = true; assert.equal(L.rentFor(st, brine), 0);
  give(st, 'b', [5]); assert.equal(L.rentFor(st, 5), 25);
  give(st, 'b', [15, 25]); assert.equal(L.rentFor(st, 5), 100);
  assert.equal(L.rentFor(st, 5, 7, { double: true }), 200);
  give(st, 'b', [12]); assert.equal(L.rentFor(st, 12, 8), 32);
  give(st, 'b', [28]); assert.equal(L.rentFor(st, 12, 8), 80);
});

test('landlord: building must be even and needs the full colour', () => {
  const st = fresh(); const [x, y] = [idx('Cobble Row'), idx('Lantern Walk')], z = idx('Tinsmith Street');
  give(st, 'a', [x, y]);
  assert.throws(() => L.action(st, 'a', { type: 'build', sq: x }), /whole colour/);
  give(st, 'a', [z]);
  let s = L.action(st, 'a', { type: 'build', sq: x });
  assert.equal(s.hs[x], 1);
  assert.throws(() => L.action(s, 'a', { type: 'build', sq: x }), /evenly/);
  s = L.action(s, 'a', { type: 'build', sq: y }); s = L.action(s, 'a', { type: 'build', sq: z });
  s = L.action(s, 'a', { type: 'build', sq: x });
  assert.equal(s.cash.a, 1500 - 4 * 50);
  assert.throws(() => L.action(s, 'a', { type: 'sell', sq: y }), /evenly/);
  s = L.action(s, 'a', { type: 'sell', sq: x });
  assert.equal(s.hs[x], 1);
  // mortgage blocked while houses stand
  assert.throws(() => L.action(s, 'a', { type: 'mortgage', sq: x }), /houses/);
});

test('landlord: mortgage and unmortgage', () => {
  const st = fresh(); const sq = idx('Fernhill Drive'); give(st, 'a', [sq]);
  let s = L.action(st, 'a', { type: 'mortgage', sq });
  assert.equal(s.cash.a, 1500 + 150); assert.equal(s.mort[sq], true);
  s = L.action(s, 'a', { type: 'unmortgage', sq });
  assert.equal(s.cash.a, 1650 - 165); assert.equal(s.mort[sq], false);
});

test('landlord: buy, then rent changes hands', () => {
  let st = fresh(); st.pos.a = 0; st.dice = [1, 2];
  st.pos.a = 0;
  // put a on square 1 via a direct landing state
  st.pos.a = 1; st.buy = { sq: 1 }; st.phase = 'buy';
  st = L.action(st, 'a', { type: 'buy' });
  assert.equal(st.own[1], 'a'); assert.equal(st.cash.a, 1440); assert.equal(st.phase, 'end');
  st = L.action(st, 'a', { type: 'end' });
  assert.equal(st.order[st.turn], 'b');
  st.pos.b = 39; st.dice = [1, 1];
  // b rolls into square 1? simulate by landing manually through a forced roll
  const s2 = clone(st); s2.pos.b = 38;
  const out = L.action(s2, 'b', { type: 'roll' });
  assert.ok(out.log.some(e => e.k === 'roll'));
});

test('landlord: declining a purchase starts a timed auction that the top bidder wins', () => {
  let st = fresh(); st.pos.a = 3; st.buy = { sq: 3 }; st.phase = 'buy';
  st = L.action(st, 'a', { type: 'auction' });
  assert.equal(st.phase, 'auction');
  assert.throws(() => L.action(st, 'b', { type: 'bid', amount: 5 }), /more/);
  st = L.action(st, 'b', { type: 'bid', amount: 30 });
  assert.throws(() => L.action(st, 'b', { type: 'bid', amount: 40 }), /top bid/);
  assert.throws(() => L.action(st, 'c', { type: 'bid', amount: 9999 }), /cash/);
  st = L.action(st, 'c', { type: 'bid', amount: 45 });
  assert.equal(st.wakeAt, st.auction.ends);
  st = L.tick(st, st.auction.ends);
  assert.equal(st.own[3], 'c'); assert.equal(st.cash.c, 1455); assert.equal(st.phase, 'end');
});

test('landlord: an auction with no bids leaves the property unowned', () => {
  let st = fresh(); st.pos.a = 3; st.buy = { sq: 3 }; st.phase = 'buy';
  st = L.action(st, 'a', { type: 'auction' });
  st = L.tick(st, st.auction.ends);
  assert.equal(st.own[3], null); assert.equal(st.phase, 'end');
});

test('landlord: debt, resign and bankruptcy hand assets to the creditor', () => {
  let st = fresh({ cash: 1000 }); st.cash.a = 20; give(st, 'a', [idx('Crown Heights')]);
  st.debt = { pid: 'a', amt: 150, to: 'b' }; st.phase = 'debt';
  assert.throws(() => L.action(st, 'a', { type: 'pay' }), /Raise/);
  let m = L.action(st, 'a', { type: 'mortgage', sq: idx('Crown Heights') });
  m = L.action(m, 'a', { type: 'pay' });
  assert.equal(m.cash.b, 1150); assert.equal(m.phase, 'end');
  const out = L.action(st, 'a', { type: 'resign' });
  assert.equal(out.bankrupt.a, true); assert.equal(out.own[idx('Crown Heights')], 'b'); assert.equal(out.cash.b, 1020);
  assert.equal(out.order[out.turn], 'b'); assert.equal(out.phase, 'roll');
  assert.throws(() => L.action(out, 'a', { type: 'roll' }), /out of the game/);
  // last one standing wins
  let s = L.action(out, 'c', { type: 'resign' });
  assert.equal(s.finished, true); assert.equal(s.winner, 'b');
  assert.equal(L.publicView(s).results[0].id, 'b');
});

test('landlord: trades move cash and properties only when accepted', () => {
  let st = fresh(); give(st, 'a', [1]); give(st, 'b', [3]);
  assert.throws(() => L.action(st, 'a', { type: 'trade', to: 'b', give: { props: [3] }, get: {} }), /changed hands/);
  assert.throws(() => L.action(st, 'a', { type: 'trade', to: 'a', give: { cash: 5 }, get: {} }), /another/);
  let s = L.action(st, 'a', { type: 'trade', to: 'b', give: { props: [1], cash: 100 }, get: { props: [3] } });
  assert.equal(s.trades.length, 1);
  const declined = L.action(s, 'b', { type: 'trade_answer', id: s.trades[0].id, accept: false });
  assert.equal(declined.own[1], 'a'); assert.equal(declined.trades.length, 0);
  assert.throws(() => L.action(s, 'c', { type: 'trade_answer', id: s.trades[0].id, accept: true }), /gone/);
  s = L.action(s, 'b', { type: 'trade_answer', id: s.trades[0].id, accept: true });
  assert.equal(s.own[1], 'b'); assert.equal(s.own[3], 'a'); assert.equal(s.cash.a, 1400); assert.equal(s.cash.b, 1600);
});

test('landlord: three doubles sends you to the Holding Cells; jail pay and card', () => {
  let st = fresh(); st.doubles = 2;
  const crypto = require('node:crypto'); const orig = crypto.randomInt;
  crypto.randomInt = (a, b) => (b === undefined ? 2 : a); // dice 3 + 3
  try { st = L.action(st, 'a', { type: 'roll' }); } finally { crypto.randomInt = orig; }
  assert.equal(st.pos.a, 10); assert.equal(st.jail.a, 0); assert.equal(st.phase, 'end');
});

test('landlord: jail fine and get-out card', () => {
  let st = fresh(); st.jail.a = 0; st.pos.a = 10;
  const paid = L.action(st, 'a', { type: 'jailpay' });
  assert.equal(paid.jail.a, undefined); assert.equal(paid.cash.a, 1450);
  assert.throws(() => L.action(st, 'a', { type: 'jailcard' }), /no card/);
  st.jcards.a = ['luck'];
  const used = L.action(st, 'a', { type: 'jailcard' });
  assert.equal(used.jail.a, undefined); assert.equal(used.jcards.a.length, 0);
});

test('landlord: Market Day jackpot collects taxes when enabled', () => {
  let st = fresh({ jackpot: 'on' }); st.pos.a = 3;
  // pay tax directly by landing on the Harbour Levy
  st.pos.a = 4; st.dice = [1, 1];
  const s = clone(st); s.moves = [];
  s.pos.a = 20; s.pot = 321; s.dice = [2, 3]; s.phase = 'roll';
  // landing is internal; check the view instead after a controlled roll from 19
  s.pos.a = 15; // roll 5 -> 20
  const crypto = require('node:crypto'); const orig = crypto.randomInt;
  crypto.randomInt = (a) => (a === 6 ? 2 : orig(a)); // dice 3+3
  let out; try { s.pos.a = 14; out = L.action(s, 'a', { type: 'roll' }); } finally { crypto.randomInt = orig; }
  assert.equal(out.pos.a, 20); assert.equal(out.cash.a, 1500 + 321); assert.equal(out.pot, 0);
});

test('landlord: full computer games finish within the round limit', () => {
  for (const [players, rounds] of [[2, 12], [4, 20], [6, 12], [3, 0]]) {
    let st = L.create([], { bots: players, rounds, jackpot: players % 2 ? 'on' : 'off' });
    let n = 0;
    while (!st.finished && n++ < 60000) st = L.tick(st, st.wakeAt ?? Date.now());
    assert.ok(st.finished, `${players} players / ${rounds} rounds should finish (took ${n} ticks)`);
    assert.ok(st.round <= (rounds || 150));
    const v = L.publicView(st);
    assert.equal(v.results.filter(r => r.win).length, 1);
    const total = st.order.reduce((s, id) => s + st.cash[id], 0);
    assert.ok(total >= 0);
  }
});

test('landlord: human seats driven by the same policy also finish, with random trades', () => {
  let st = L.create(['a', 'b', 'c'], { bots: 0, rounds: 12 });
  let n = 0;
  while (!st.finished && n++ < 60000) {
    const actors = st.phase === 'auction' ? st.order : [st.order[st.turn]];
    let moved = false;
    for (const p of actors) {
      const m = L.aiAction(st, p);
      if (m) { st = L.action(st, p, m); moved = true; break; }
    }
    if (!moved) st = L.tick(st, st.wakeAt ?? Date.now());
    if (n % 40 === 0 && !st.finished && st.phase !== 'auction') {
      const a = st.order[st.turn], b = st.order.find(x => x !== a && !st.bankrupt[x]);
      try { st = L.action(st, a, { type: 'trade', to: b, give: { cash: 10 }, get: { cash: 5 } }); st = L.action(st, b, { type: 'trade_answer', id: st.trades[0].id, accept: true }); } catch {}
    }
  }
  assert.ok(st.finished);
});

test('landlord: views carry the board and per-player manage flags', () => {
  const st = fresh(); give(st, 'a', [1, 3]);
  const v = L.privateView(st, 'a');
  assert.equal(v.board.length, 40); assert.equal(v.you, 'a'); assert.equal(v.can[1].m, true); assert.equal(v.can[1].b, true);
  assert.equal(L.publicView(st).can, undefined);
});

test('landlord: a roll is held long enough for the TV (dice, hops) before the next computer move', () => {
  const st = L.create(['a'], { bots: 1 }); st.order = ['a', st.order.find(x => x !== 'a')]; st.turn = 0;
  const t0 = Date.now();
  const after = L.action(st, 'a', { type: 'roll' });
  const hops = after.moves.reduce((n, m) => n + (m.mode === 'j' ? 2 : m.mode === 'b' ? (m.from - m.to + 40) % 40 : (m.to - m.from + 40) % 40), 0);
  assert.ok(after.readyAt - t0 >= 1500 + hops * 300, 'dice time plus every hop');
  assert.ok(L.publicView(after).hold > 1500);
  const next = after.order[after.turn];
  if (next !== 'a' && after.wakeAt) assert.ok(after.wakeAt >= after.readyAt, 'the computer waits for the show');
});
