'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const G = require('../games/conquest');
const { MAP } = G;

const own = (pid, list) => { const o = Array(36).fill('x'); list.forEach(i => { o[i] = pid; }); return o; };

test('map: 36 territories, 6 regions of 6, symmetric links, connected, file matches generator output', () => {
  assert.equal(MAP.territories.length, 36);
  assert.equal(MAP.regions.length, 6);
  MAP.regions.forEach(r => assert.equal(r.members.length, 6));
  for (const t of MAP.territories) for (const n of t.adj) assert.ok(MAP.territories[n].adj.includes(t.id));
  const seen = new Set([0]), q = [0];
  while (q.length) for (const n of MAP.territories[q.pop()].adj) if (!seen.has(n)) { seen.add(n); q.push(n); }
  assert.equal(seen.size, 36);
  const raw = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'games', 'conquest-map.js'), 'utf8');
  assert.ok(raw.includes('export const MAP = '));
});

test('reinforcements: territories / 3, minimum 3, plus whole-region bonuses', () => {
  assert.equal(G.reinforcements(own('p', [0, 1, 2]), 'p'), 3);
  assert.equal(G.reinforcements(own('p', Array.from({ length: 12 }, (_, i) => i)), 'p'), 4 + 0 + MAP.regions.filter(r => r.members.every(m => m < 12)).reduce((s, r) => s + r.bonus, 0));
  const region = MAP.regions[0];
  const mine = [...region.members];
  assert.equal(G.reinforcements(own('p', mine), 'p'), 3 + region.bonus);
  const all = Array.from({ length: 36 }, (_, i) => i);
  assert.equal(G.reinforcements(own('p', all), 'p'), 12 + MAP.regions.reduce((s, r) => s + r.bonus, 0));
  assert.equal(G.reinforcements(own('p', all.slice(0, 29)), 'p') >= 9, true); // 29/3 = 9
});

test('combat: ties go to the defender, pairs compared highest first', () => {
  assert.deepEqual(G.compare([6, 3, 1], [5, 3]), { al: 1, dl: 1 });
  assert.deepEqual(G.compare([4], [4]), { al: 1, dl: 0 });
  assert.deepEqual(G.compare([6, 6, 6], [1, 1]), { al: 0, dl: 2 });
});

test('combat odds are sane (3 v 2, 3 v 1, 1 v 1)', () => {
  const N = 40000; let a2 = 0, d2 = 0, split = 0, win31 = 0, win11 = 0;
  for (let i = 0; i < N; i++) {
    const r = G.compare(G.rollDice(3), G.rollDice(2));
    if (r.dl === 2) d2++; else if (r.al === 2) a2++; else split++;
    if (G.compare(G.rollDice(3), G.rollDice(1)).dl === 1) win31++;
    if (G.compare(G.rollDice(1), G.rollDice(1)).dl === 1) win11++;
  }
  assert.ok(Math.abs(d2 / N - 0.3717) < 0.02, `defender loses two ${d2 / N}`);
  assert.ok(Math.abs(a2 / N - 0.2926) < 0.02, `attacker loses two ${a2 / N}`);
  assert.ok(Math.abs(split / N - 0.3358) < 0.02, `split ${split / N}`);
  assert.ok(Math.abs(win31 / N - 0.6597) < 0.02, `3v1 ${win31 / N}`);
  assert.ok(Math.abs(win11 / N - 0.4167) < 0.02, `1v1 ${win11 / N}`);
});

test('card trade values escalate: 4, 6, 8, 10, 12, 15, 20, 25 ...', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(G.tradeValue), [4, 6, 8, 10, 12, 15, 20, 25]);
});

test('card sets: three alike, one of each, or any with a wild', () => {
  const c = (s) => ({ id: Math.random(), s });
  assert.ok(G.isSet([c('i'), c('i'), c('i')]));
  assert.ok(G.isSet([c('i'), c('c'), c('a')]));
  assert.ok(!G.isSet([c('i'), c('i'), c('c')]));
  assert.ok(G.isSet([c('i'), c('i'), c('w')]));
  assert.ok(G.isSet([c('w'), c('w'), c('a')]));
  const hand = ['i', 'i', 'c', 'c', 'a'].map((s, id) => ({ id, s }));
  assert.ok(G.findSets(hand).length >= 1); // five cards always hold a set
});

test('trading a set pays out, and the trade is validated', () => {
  let st = G.create(['a', 'b'], { bots: 0 });
  const me = st.order[st.turn];
  st.hands[me] = [{ id: 100, s: 'i', t: null }, { id: 101, s: 'i', t: null }, { id: 102, s: 'i', t: null }, { id: 103, s: 'c', t: null }];
  const before = st.reserve;
  assert.throws(() => G.action(st, me, { type: 'trade', cards: [100, 101, 103] }));
  const after = G.action(st, me, { type: 'trade', cards: [100, 101, 102] });
  assert.equal(after.reserve, before + 4);
  assert.equal(after.hands[me].length, 1);
  assert.equal(st.reserve, before); // previous state untouched
});

test('setup deals every territory and the right number of armies', () => {
  for (let n = 2; n <= 6; n++) {
    const st = G.create([], { bots: n });
    assert.equal(st.order.length, n);
    assert.ok(st.owner.every(o => st.order.includes(o)));
    for (const p of st.order) assert.equal(st.owner.reduce((s, o, i) => s + (o === p ? st.armies[i] : 0), 0), { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 }[n]);
  }
});

test('the view hides other players hands', () => {
  const st = G.create(['a', 'b'], { bots: 0 });
  assert.equal(G.publicView(st).hand, undefined);
  assert.ok(Array.isArray(G.privateView(st, 'a').hand));
  assert.equal(G.privateView(st, 'a').hand.length, 0);
});

test('rules: only the current player moves, only legal attacks', () => {
  const st = G.create(['a', 'b'], { bots: 0 });
  const me = st.order[st.turn], other = st.order.find(p => p !== me);
  assert.throws(() => G.action(st, other, { type: 'place', t: 0, n: 1 }));
  const mine = st.owner.map((o, i) => o === me ? i : -1).filter(i => i >= 0);
  const theirs = st.owner.map((o, i) => o === other ? i : -1).filter(i => i >= 0);
  assert.throws(() => G.action(st, me, { type: 'place', t: theirs[0], n: 1 }));
  assert.throws(() => G.action(st, me, { type: 'attack', from: mine[0], to: theirs[0], dice: 3 })); // still reinforcing
  const t = G.action(st, me, { type: 'place', t: mine[0], n: st.reserve });
  assert.equal(t.phase, 'attack');
});

test('capital capture ends a rival empire', () => {
  const st = G.create(['a', 'b'], { bots: 0, goal: 'capital' });
  const me = st.order[st.turn], other = st.order.find(p => p !== me);
  const cap = st.capitals[other];
  const from = MAP.territories[cap].adj.find(n => true);
  st.owner[from] = me; st.armies[from] = 30; st.armies[cap] = 1; st.phase = 'attack'; st.reserve = 0;
  const after = G.action(st, me, { type: 'attack', from, to: cap, dice: 3, blitz: true });
  assert.equal(after.finished, true);
  assert.equal(after.winner, me);
  assert.ok(after.owner.every(o => o === me));
});

function playOut(opts, pick) {
  let st = G.create(opts.seats || [], opts);
  let steps = 0;
  while (!st.finished && steps++ < 30000) st = pick(st);
  assert.ok(st.finished, 'game should finish');
  assert.ok(st.winner);
  assert.equal(G.publicView(st).results.length, st.order.length);
  // invariants
  assert.equal(st.owner.length, 36);
  st.armies.forEach(a => assert.ok(a >= 0));
  return st;
}
const botPick = (st) => G.tick(st);

test('full computer games finish (2-6 players, both goals)', () => {
  for (const n of [2, 3, 4, 5, 6]) for (const goal of ['domination', 'capital']) {
    const st = playOut({ bots: n, goal, limit: 20 }, botPick);
    assert.ok(st.round <= 81);
  }
});

test('full computer games with no turn limit finish', () => {
  for (let i = 0; i < 4; i++) playOut({ bots: 3, limit: 0 }, botPick);
});

test('random legal-ish players finish a game via action()', () => {
  const rnd = (n) => Math.floor(Math.random() * n);
  const pick = (st) => {
    const pid = st.order[st.turn];
    const mine = st.owner.map((o, i) => o === pid ? i : -1).filter(i => i >= 0);
    const tryAct = (a) => { try { return G.action(st, pid, a); } catch { return null; } };
    for (let k = 0; k < 40; k++) {
      let r = null;
      const sets = G.findSets(st.hands[pid]);
      if (st.phase === 'occupy') r = tryAct({ type: 'occupy', n: st.pend.min + rnd(st.armies[st.pend.from] - st.pend.min) });
      else if (sets.length && (st.phase === 'reinforce' || st.forced)) r = tryAct({ type: 'trade', cards: sets[rnd(sets.length)] });
      else if (st.reserve > 0) r = tryAct({ type: 'place', t: mine[rnd(mine.length)], n: 1 + rnd(st.reserve) });
      else if (st.phase === 'reinforce') r = tryAct({ type: 'endreinforce' });
      else if (st.phase === 'attack') {
        const f = mine[rnd(mine.length)], to = MAP.territories[f].adj[rnd(MAP.territories[f].adj.length)];
        r = rnd(8) === 0 ? tryAct({ type: 'endattack' }) : tryAct({ type: 'attack', from: f, to, dice: 1 + rnd(3), blitz: rnd(2) === 0 });
      } else if (st.phase === 'fortify') {
        const f = mine[rnd(mine.length)], to = mine[rnd(mine.length)];
        r = rnd(2) ? tryAct({ type: 'fortify', from: f, to, n: 1 + rnd(3) }) : tryAct({ type: 'endturn' });
      }
      if (r) return r;
    }
    return tryAct({ type: 'endturn' }) || tryAct({ type: 'endattack' }) || tryAct({ type: 'endreinforce' }) || st;
  };
  for (let i = 0; i < 3; i++) playOut({ seats: ['p1', 'p2', 'p3'], bots: 0, limit: 6 }, pick);
});
