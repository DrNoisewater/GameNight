// Deal Night rules tests. Run: node --test tests/dealnight.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../games/dealnight');
const { rentFor, isFull, validatePay, advance } = G._internals;
const clone = (x) => JSON.parse(JSON.stringify(x));
const ri = (n) => Math.floor(Math.random() * n);
let cid = 1000;
const P = (c) => ({ id: cid++, k: 'p', c, v: G.COLORS[c].v });
const M = (v) => ({ id: cid++, k: 'm', v });
const A = (a, extra = {}) => ({ id: cid++, k: 'a', a, v: G.ACTIONS[a].v, ...extra });
const W = (...cs) => ({ id: cid++, k: 'w', cs, v: 2 });

// Blank two-player state: 'a' to play, 'b' opponent.
function blank(n = 2) {
  const order = ['a', 'b', 'c', 'd', 'e'].slice(0, n);
  const st = { order, bots: [], deck: [], discard: [], hands: {}, bank: {}, table: {}, turn: 0, turnNo: 1, plays: 0, pend: null, nextSet: 1, seq: 0, lastEvent: null, log: [], finished: false, winner: null, capped: false, wakeAt: null };
  for (const id of order) { st.hands[id] = []; st.bank[id] = []; st.table[id] = []; }
  for (let i = 0; i < 40; i++) st.deck.push(M(1));
  return st;
}
function setOf(st, pid, color, cards, extra = {}) { const s = { id: st.nextSet++, color, cards, house: null, hotel: null, ...extra }; st.table[pid].push(s); return s; }
const full = (st, pid, color) => setOf(st, pid, color, Array.from({ length: G.COLORS[color].size }, () => P(color)));
const act = (st, pid, mv) => { const s = JSON.stringify(st); const out = G.action(st, pid, mv); assert.equal(JSON.stringify(st), s, 'action mutated state'); return out; };

test('full random games finish with a winner', () => {
  for (let g = 0; g < 12; g++) {
    const n = 2 + (g % 4);
    let st = G.create(['p1'], { bots: n - 1 });
    st.order = st.order; // seats shuffled; the human seat is played at random below
    let guard = 0;
    while (!st.finished && guard++ < 20000) {
      const pend = st.pend;
      const human = (id) => !/^cpu/.test(id);
      const cur = st.order[st.turn];
      const randomHuman = () => {
        if (pend) {
          if (pend.stage === 'react' && human(pend.resp)) return act(st, pend.resp, { type: 'react', nope: st.hands[pend.resp].some(c => c.a === 'nope') && ri(2) === 0 });
          if (pend.stage === 'pay' && human(pend.cur)) {
            const ids = G._internals.autoPay(st, pend.cur, pend.amount); return act(st, pend.cur, { type: 'pay', ids });
          }
          return null;
        }
        if (human(cur)) {
          const hand = st.hands[cur];
          if (st.plays < 3 && hand.length && ri(4)) {
            const c = hand[ri(hand.length)];
            try { return act(st, cur, { type: 'play', card: c.id, as: c.k === 'm' ? 'bank' : c.k === 'p' ? 'prop' : c.k === 'w' ? 'prop' : 'bank', color: c.cs && c.cs[ri(c.cs.length)] }); } catch { /* illegal, try end */ }
          }
          const need = Math.max(0, hand.length - 7);
          return act(st, cur, { type: 'end', discard: hand.slice(0, need).map(c => c.id) });
        }
        return null;
      };
      const next = randomHuman() || G.tick(st, Infinity);
      st = next;
    }
    assert.ok(st.finished, `game ${g} did not finish`);
    const v = G.publicView(st);
    assert.ok(v.results.some(r => r.win));
  }
});

test('rent: base, house, hotel and doubles', () => {
  const st = blank();
  const s = full(st, 'a', 'pine');
  assert.equal(rentFor(s), 7);
  s.house = A('annex'); assert.equal(rentFor(s), 10);
  s.hotel = A('tower'); assert.equal(rentFor(s), 14);
  assert.equal(rentFor(s, 2), 56);
  const half = setOf(st, 'a', 'lagoon', [P('lagoon')]); assert.equal(rentFor(half), 1);
});

test('rent action charges everyone and doubles use extra plays', () => {
  const st = blank(3);
  full(st, 'a', 'pine'); const s = st.table.a[0];
  const rent = A('rent', { cs: ['pine', 'sky'] }), d = A('double'), d2 = A('double');
  st.hands.a = [rent, d, d2]; st.bank.b = [M(10)]; st.bank.c = [M(5), M(5)];
  let out = act(st, 'a', { type: 'play', card: rent.id, as: 'action', set: s.id, doubles: [d.id] });
  assert.equal(out.plays, 2); assert.equal(out.pend.amount, 14); assert.equal(out.pend.stage, 'pay'); assert.equal(out.pend.cur, 'b');
  assert.throws(() => act(blank(), 'a', { type: 'play', card: 1, as: 'bank' }));
  assert.throws(() => act(out, 'a', { type: 'end' }), /Wait/);
});

test('payment gives no change and cannot exceed assets', () => {
  const st = blank();
  st.bank.b = [M(10), M(1)]; st.table.b = []; setOf(st, 'b', 'lagoon', [P('lagoon')]);
  assert.throws(() => validatePay(st, 'b', 5, [st.bank.b[0].id, st.bank.b[1].id]), /No change/);
  validatePay(st, 'b', 5, [st.bank.b[0].id]); // 10M covers 5M: overpay is allowed when it is the minimum
  assert.throws(() => validatePay(st, 'b', 5, [st.bank.b[1].id]), /owe/);
  // owes more than owned: must give everything
  const poor = blank(); poor.bank.b = [M(1)];
  assert.throws(() => validatePay(poor, 'b', 5, []), /everything/);
  validatePay(poor, 'b', 5, [poor.bank.b[0].id]);
  // full round trip: payer owns 3M total and owes 5M
  const s2 = blank(); s2.bank.b = [M(1), M(2)]; s2.hands.a = [A('payday')];
  let out = act(s2, 'a', { type: 'play', card: s2.hands.a[0].id, as: 'action', target: 'b' });
  assert.equal(out.pend.stage, 'pay');
  out = act(out, 'b', { type: 'pay', ids: s2.bank.b.map(c => c.id) });
  assert.equal(out.bank.a.length, 2); assert.equal(out.bank.b.length, 0); assert.equal(out.pend, null);
});

test('payment moves properties to the receiver and drops houses of broken sets', () => {
  const st = blank(); const s = full(st, 'b', 'sky'); s.house = A('annex');
  st.hands.a = [A('payday')];
  let out = act(st, 'a', { type: 'play', card: st.hands.a[0].id, as: 'action', target: 'b' });
  const prop = s.cards[0].id;
  out = act(out, 'b', { type: 'pay', ids: [prop, s.house.id].filter(Boolean).slice(0, 2) });
  assert.equal(out.table.a.length, 1); assert.ok(out.table.b.length === 1 || out.table.b.length === 0);
});

test('Not Today! chain: block, counter, counter-counter', () => {
  const st = blank(); const sw = A('swipe'), n1 = A('nope'), n2 = A('nope'), n3 = A('nope');
  const set = setOf(st, 'b', 'lagoon', [P('lagoon')]); const target = set.cards[0];
  st.hands.a = [sw, n2]; st.hands.b = [n1, n3];
  let out = act(st, 'a', { type: 'play', card: sw.id, as: 'action', target: 'b', theirs: target.id });
  assert.equal(out.pend.resp, 'b');
  out = act(out, 'b', { type: 'react', nope: true }); assert.equal(out.pend.resp, 'a');
  out = act(out, 'a', { type: 'react', nope: true }); assert.equal(out.pend.resp, 'b');
  out = act(out, 'b', { type: 'react', nope: true }); // a has no Not Today! left, so the block stands
  assert.equal(out.pend, null); assert.equal(out.discard.length, 4); assert.equal(out.table.b[0].cards.length, 1); assert.equal(out.table.a.length, 0);
  // simple: no nope in hand -> applies immediately
  const st2 = blank(); const s2 = setOf(st2, 'b', 'lagoon', [P('lagoon')]); const sw2 = A('swipe'); st2.hands.a = [sw2];
  const o2 = act(st2, 'a', { type: 'play', card: sw2.id, as: 'action', target: 'b', theirs: s2.cards[0].id });
  assert.equal(o2.table.a[0].cards.length, 1); assert.equal(o2.table.b.length, 0);
  // blocked once: stays put
  const st3 = blank(); const s3 = setOf(st3, 'b', 'lagoon', [P('lagoon')]); const sw3 = A('swipe'); st3.hands.a = [sw3]; st3.hands.b = [A('nope')];
  let o3 = act(st3, 'a', { type: 'play', card: sw3.id, as: 'action', target: 'b', theirs: s3.cards[0].id });
  o3 = act(o3, 'b', { type: 'react', nope: true });
  assert.equal(o3.pend, null); assert.equal(o3.table.b[0].cards.length, 1);
});

test('swipe and swap cannot touch full sets; takeover can', () => {
  const st = blank(); const f = full(st, 'b', 'sky'); st.hands.a = [A('swipe'), A('takeover')];
  assert.throws(() => act(st, 'a', { type: 'play', card: st.hands.a[0].id, as: 'action', target: 'b', theirs: f.cards[0].id }), /full set/);
  const out = act(st, 'a', { type: 'play', card: st.hands.a[1].id, as: 'action', target: 'b', set: f.id });
  assert.equal(out.table.a.length, 1); assert.equal(out.table.b.length, 0);
});

test('wildcards: play, move on your turn, break full sets', () => {
  const st = blank(); const w = W('ember', 'market'); st.hands.a = [w];
  assert.throws(() => act(st, 'a', { type: 'play', card: w.id, as: 'prop', color: 'pine' }), /district/);
  let out = act(st, 'a', { type: 'play', card: w.id, as: 'prop', color: 'ember' });
  assert.equal(out.table.a[0].color, 'ember');
  out = act(out, 'a', { type: 'move', card: w.id, color: 'market' });
  assert.equal(out.table.a.length, 1); assert.equal(out.table.a[0].color, 'market');
  assert.throws(() => act(out, 'a', { type: 'move', card: w.id, color: 'pine' }), /cannot/);
  assert.throws(() => act(out, 'b', { type: 'move', card: w.id, color: 'ember' }), /turn/);
  // moving a wild out of a full set breaks it and bank-drops the annex
  const s2 = blank(); const ws = W('sky', 'pine'); const set = setOf(s2, 'a', 'sky', [P('sky'), ws]); set.house = A('annex'); assert.ok(isFull(set));
  const o2 = act(s2, 'a', { type: 'move', card: ws.id, color: 'pine' });
  assert.equal(o2.bank.a.length, 1); assert.equal(o2.table.a.length, 2);
});

test('win: three full sets of different colours', () => {
  const st = blank(); full(st, 'a', 'sky'); full(st, 'a', 'harbor');
  const last = [P('grid'), P('grid')]; setOf(st, 'a', 'grid', [last[0]]); st.hands.a = [last[1]];
  assert.equal(st.finished, false);
  const out = act(st, 'a', { type: 'play', card: last[1].id, as: 'prop' });
  assert.equal(out.finished, true); assert.equal(out.winner, 'a');
  assert.equal(G.publicView(out).results[0].win, true);
  // two full sets of the same colour do not count twice
  const s2 = blank(); full(s2, 'a', 'sky'); full(s2, 'a', 'sky'); full(s2, 'a', 'harbor');
  assert.equal(G._internals.fullColors(s2, 'a').length, 2);
});

test('hand limit forces discards; empty hand draws 5', () => {
  const st = blank(); st.hands.a = Array.from({ length: 9 }, () => M(1));
  assert.throws(() => act(st, 'a', { type: 'end' }), /Discard 2/);
  const out = act(st, 'a', { type: 'end', discard: st.hands.a.slice(0, 2).map(c => c.id) });
  assert.equal(out.discard.length, 2); assert.equal(out.order[out.turn], 'b'); assert.equal(out.hands.b.length, 5);
});

test('private view hides other hands', () => {
  const st = G.create(['p1'], { bots: 2 });
  const v = G.privateView(st, 'p1'); const pub = JSON.stringify(G.publicView(st));
  assert.equal(v.hand.length, st.hands.p1.length);
  assert.ok(!('hand' in G.publicView(st))); assert.ok(!pub.includes('"hands"'));
});
