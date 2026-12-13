// Rules tests for Life Path. Run with: node --test tests/lifepath.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../games/lifepath');
const isBot = (id) => /^cpu\d+$/.test(id);
const json = (x) => JSON.stringify(x);
const clone = (x) => JSON.parse(JSON.stringify(x));
const act = (st, pid, mv) => { const snap = json(st); const out = G.action(st, pid, mv); assert.equal(json(st), snap, 'action mutated state'); return out; };
const cur = (st) => st.order[st.turn];

// pick a legal move for whoever must act (humans and bots alike)
function legal(st) {
  const id = cur(st), p = st.pl[id];
  switch (st.phase) {
    case 'spin': return { type: 'spin' };
    case 'fork': return { type: 'fork', i: Math.floor(Math.random() * SPopts(st, id)) };
    case 'career': return { type: 'pick', i: Math.floor(Math.random() * 2) };
    case 'house': return Math.random() < 0.3 ? { type: 'skip' } : { type: 'pick', i: Math.floor(Math.random() * 2) };
    case 'offer': return { type: Math.random() < 0.5 ? 'accept' : 'decline' };
    case 'invest': return Math.random() < 0.5 ? { type: 'number', n: 1 + Math.floor(Math.random() * 10) } : { type: 'skip' };
    case 'target': return { type: 'target', id: st.order.find(o => o !== id) };
  }
  throw new Error('bad phase ' + st.phase);
}
const SPopts = (st, id) => G.SP[st.pl[id].pos].opts.length;
function playOut(st, cap = 3000) {
  let n = 0;
  while (!st.finished && n++ < cap) {
    const id = cur(st);
    if (Math.random() < 0.15 && st.pl[id].loans < 3) st = act(st, id, { type: 'loan' });
    if (Math.random() < 0.1 && st.pl[id].loans > 0 && st.pl[id].cash >= 20000) st = act(st, id, { type: 'repay' });
    st = act(st, id, legal(st));
  }
  return { st, n };
}
const mk = (n = 3) => G.create(Array.from({ length: n }, (_, i) => 'p' + i), { bots: '0' });

test('metadata and board shape', () => {
  assert.equal(G.id, 'lifepath');
  assert.ok(G.help.length >= 3 && G.help.length <= 6);
  assert.ok(G.SP.length >= 60 && G.SP.length <= 90, 'about 60-90 spaces: ' + G.SP.length);
  // every space reaches the retirement space
  const seen = new Set(); const stack = [0];
  while (stack.length) { const i = stack.pop(); if (seen.has(i)) continue; seen.add(i); stack.push(...G.SP[i].next); }
  assert.equal(seen.size, G.SP.length, 'all spaces reachable');
  assert.equal(G.SP.filter(s => s.t === 'retire').length, 1);
  assert.ok(G.SP.filter(s => s.next.length > 1).length >= 3, 'forks');
  assert.throws(() => G.create([], {}));
  assert.throws(() => G.create(['a'], { bots: '0' }));
  const solo = G.create(['a'], {}); assert.equal(solo.order.length, 3);
});

test('random full games finish (2-6 players, with computers)', () => {
  for (const n of [2, 3, 4, 6]) for (let g = 0; g < 4; g++) {
    const humans = Array.from({ length: Math.min(n, 2) }, (_, i) => 'h' + i);
    let st = G.create(humans, { bots: String(n - humans.length) });
    const { st: end, n: steps } = playOut(st);
    assert.ok(end.finished, `game ${n}p did not finish in ${steps} steps`);
    const v = G.publicView(end);
    assert.equal(v.results.length, n);
    assert.ok(v.results.filter(r => r.win).length >= 1);
    assert.equal(v.results[0].score, Math.max(...v.results.map(r => r.score)));
  }
});

test('computer players finish a game through tick()', () => {
  let st = G.create(['a'], { bots: '2' });
  let guard = 0;
  while (!st.finished && guard++ < 4000) {
    if (isBot(cur(st))) st = G.tick(st, Date.now());
    else st = act(st, cur(st), legal(st));
  }
  assert.ok(st.finished);
});

// a fresh copy of the game module whose spinner always lands on `v`
function fixedSpin(v) {
  const util = require('../lib/util'), real = util.rand, path = require.resolve('../games/lifepath');
  util.rand = (n) => (n === 10 ? v - 1 : real(n));
  delete require.cache[path];
  const g = require('../games/lifepath');
  util.rand = real; delete require.cache[path];
  return g;
}

test('payday: passing pays salary, landing adds a bonus, no career pays nothing', () => {
  const st0 = mk(2); const id = cur(st0);
  const payId = G.SP.findIndex(s => s.t === 'pay');
  const prevOf = G.SP.findIndex(s => s.next.includes(payId));
  const st = clone(st0); st.phase = 'spin'; st.pl[id].pos = prevOf; st.pl[id].career = { name: 'T', salary: 50000, bonus: 5000, mem: 0 };
  const cash0 = st.pl[id].cash;
  let after = fixedSpin(3).action(st, id, { type: 'spin' });
  assert.equal(after.last.pays.length >= 1 && after.last.pays[0].amt, 55000, 'salary and perk collected when passing');
  assert.ok(after.pl[id].cash >= cash0 + 55000);
  after = fixedSpin(1).action(st, id, { type: 'spin' });
  assert.equal(after.last.pays[0].amt, 65000, 'landing adds the $10,000 bonus');
  st.pl[id].career = null;
  after = fixedSpin(3).action(st, id, { type: 'spin' });
  assert.equal(after.last.pays.length, 0, 'no career, no salary');
});

test('fork choice: start asks for college or career, and the chosen road is followed', () => {
  for (const i of [0, 1]) {
    let st = mk(2); const id = cur(st);
    assert.equal(st.phase, 'fork');
    assert.throws(() => act(st, id, { type: 'spin' }), /Not time/);
    assert.throws(() => act(st, id, { type: 'fork', i: 5 }));
    assert.throws(() => act(st, st.order.find(x => x !== id), { type: 'fork', i }), /not your turn/);
    st = act(st, id, { type: 'fork', i });
    assert.equal(st.phase, 'spin'); assert.equal(cur(st), id);
    st = act(st, id, { type: 'spin' });
    const first = st.last.path[1];
    assert.equal(first, G.SP[0].next[i]);
  }
});

test('mid-board fork pauses the move, then continues on the chosen road', () => {
  let st = mk(2); const id = cur(st);
  const j = G.SP.findIndex((s, k) => k > 0 && s.next.length > 1);
  const before = G.SP.findIndex(s => s.next.includes(j));
  st.pl[id].pos = before; st.phase = 'spin'; st.pl[id].career = null;
  let guard = 0;
  while (guard++ < 40) {
    const s2 = act(clone(st), id, { type: 'spin' });
    if (s2.phase === 'fork') {
      assert.equal(s2.pl[id].pos, j);
      const rem = s2.pend.rem;
      const s3 = act(s2, id, { type: 'fork', i: 1 });
      assert.equal(s3.last.path[1], G.SP[j].next[1], 'followed road 1');
      assert.ok(rem >= 0);
      return;
    }
  }
  assert.fail('never reached the fork');
});

test('loans and repay: 20k chunks, 25k due at the end, auto-loans cover bills', () => {
  let st = mk(2); const id = cur(st);
  st = act(st, id, { type: 'fork', i: 1 });
  const cash0 = st.pl[id].cash;
  st = act(st, id, { type: 'loan' });
  assert.equal(st.pl[id].loans, 1); assert.equal(st.pl[id].cash, cash0 + 20000);
  st = act(st, id, { type: 'repay' });
  assert.equal(st.pl[id].loans, 0); assert.equal(st.pl[id].cash, cash0);
  assert.throws(() => act(st, id, { type: 'repay' }), /no loans/);
  st.pl[id].cash = 5000;
  st = clone(st); st.pl[id].loans = 1;
  assert.throws(() => act(st, id, { type: 'repay' }), /\$20,000/);
  for (let i = 1; i < 6; i++) st = act(st, id, { type: 'loan' });
  assert.throws(() => act(st, id, { type: 'loan' }), /will not lend/);
  // a bill larger than cash pushes the player into loans automatically
  st = mk(2); const id2 = cur(st); st.pl[id2].cash = 0; st.pl[id2].pos = G.SP.findIndex(s => s.ev === 'audit');
  st.phase = 'spin';
  const t = G.tally(Object.assign(clone(st), {}), id2);
  assert.equal(t.total, 0);
  st.pl[id2].loans = 2; st.pl[id2].cash = 30000;
  assert.equal(G.tally(st, id2).total, 30000 - 2 * 25000, 'each loan costs 25k at the end');
});

test('end scoring: house, kids, memories, partner, retirement bonus, loans', () => {
  const st = mk(3); const [a, b] = st.order;
  Object.assign(st.pl[a], { cash: 100000, house: { name: 'H', cost: 1, sale: 150000 }, kids: 2, mem: 3, partner: true, retireRank: 1, loans: 2 });
  const t = G.tally(st, a);
  assert.equal(t.total, 100000 + 150000 + 2 * 20000 + 3 * 15000 + 10000 + 100000 - 2 * 25000);
  assert.deepEqual(t.lines.map(l => l.k), ['cash', 'house', 'kids', 'mem', 'partner', 'retire', 'loans']);
  Object.assign(st.pl[b], { cash: 1000, retireRank: 2 });
  assert.equal(G.tally(st, b).total, 1000 + 70000);
});

test('final results: richest wins and breakdown is public', () => {
  let { st } = playOut(mk(3));
  const v = G.publicView(st);
  assert.ok(v.finished && v.tally);
  for (const id of st.order) {
    assert.ok(st.pl[id].retired);
    assert.equal(v.tally[id].total, v.tally[id].lines.reduce((x, l) => x + l.amt, 0));
  }
  const winner = v.results.find(r => r.win);
  assert.equal(winner.score, Math.max(...st.order.map(id => v.tally[id].total)));
  assert.throws(() => act(st, st.order[0], { type: 'spin' }), /over/);
  const ranks = st.order.map(id => st.pl[id].retireRank).sort();
  assert.deepEqual(ranks, [1, 2, 3]);
});

test('house, career, offers and lucky stake choices', () => {
  let st = mk(2); const id = cur(st), p = st.pl[id];
  st = clone(st); st.phase = 'career'; st.pend = { cards: [{ name: 'A', salary: 40000, bonus: 0, mem: 1 }, { name: 'B', salary: 90000, bonus: 0, mem: 0 }] };
  const c = act(st, id, { type: 'pick', i: 0 });
  assert.equal(c.pl[id].career.name, 'A'); assert.equal(c.pl[id].mem, 1); assert.notEqual(cur(c), id);
  st = clone(st); st.phase = 'house'; st.pend = { cards: [{ name: 'X', cost: 60000, sale: 90000 }, { name: 'Y', cost: 40000, sale: 50000 }] };
  const h = act(st, id, { type: 'pick', i: 0 });
  assert.equal(h.pl[id].house.name, 'X'); assert.equal(h.pl[id].loans, 3, '$10k cash + 3 loans covers $60k'); assert.equal(h.pl[id].cash, 10000 + 60000 - 60000);
  st = clone(st); st.phase = 'invest'; st.pend = { key: 'stocktip' };
  const iv = act(st, id, { type: 'number', n: 7 });
  assert.equal(iv.pl[id].invest, 7);
  assert.throws(() => act(st, id, { type: 'number', n: 11 }));
  void p;
});

test('pacing: the next computer turn waits for the spin, the walk and the event card', () => {
  const st0 = mk(2); const id = cur(st0);
  const st = clone(st0); st.phase = 'spin'; st.pl[id].pos = G.SP.findIndex(s => s.t === 'pay');
  const bots = st.order.filter(isBot);
  const nextBot = st.order.find(x => x !== id && isBot(x));
  const t0 = Date.now();
  const after = fixedSpin(4).action(st, id, { type: 'spin' });
  const { SPIN_MS, STEP_MS, CARD_READ } = G.PACE;
  const steps = after.last.path.length - 1;
  assert.ok(steps >= 1);
  assert.ok(after.last.anim >= SPIN_MS + steps * STEP_MS, 'animation time covers wheel and every hop');
  assert.ok(after.readyAt - t0 >= after.last.anim, 'turn handoff is after the animation');
  if (after.card && after.card.seq) assert.ok(after.card.hold >= CARD_READ, 'event cards are held long enough to read');
  const v = G.publicView(after);
  assert.ok(v.hold > 0 && v.choiceIn > 0 && v.choiceIn <= v.hold + 5, 'phones are told when to unlock');
  if (isBot(cur(after))) assert.ok(after.wakeAt >= after.choiceAt + 2000, 'a computer player waits before acting');
  void bots; void nextBot;
});
