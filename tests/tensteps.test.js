'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('../games/tensteps');
const R = require('../lib/tenstepsrules');
const K = (v, c, id) => ({ id, c, v });

test('tensteps: deck has 108 cards and ten phases', () => {
  const d = R.newDeck();
  assert.equal(d.length, 108); assert.equal(new Set(d.map(c => c.id)).size, 108);
  assert.equal(d.filter(R.isSkip).length, 4); assert.equal(d.filter(R.isWild).length, 8);
  assert.equal(R.PHASES.length, 10);
});
test('tensteps: groups, wilds, runs and hits', () => {
  const set = R.buildGroup([K(5, 'r', 1), K(5, 't', 2), K(0, 'w', 3)], { t: 'set', n: 3 });
  assert.equal(set.num, 5);
  assert.equal(R.buildGroup([K(5, 'r', 1), K(6, 't', 2), K(0, 'w', 3)], { t: 'set', n: 3 }), null);
  assert.equal(R.buildGroup([K(0, 'w', 1), K(0, 'w', 2), K(0, 'w', 3)], { t: 'set', n: 3 }), null, 'needs a natural');
  assert.equal(R.buildGroup([K(5, 'r', 1), K(5, 't', 2), K(0, 's', 3)], { t: 'set', n: 3 }), null, 'no skips');
  const run = R.buildGroup([K(5, 'r', 1), K(7, 't', 2), K(0, 'w', 3), K(8, 'a', 4)], { t: 'run', n: 4 });
  assert.equal(run.lo, 5); assert.deepEqual(run.cards.map(c => c.id), [1, 3, 2, 4]);
  assert.equal(R.buildGroup([K(5, 'r', 1), K(5, 't', 2), K(6, 'a', 3)], { t: 'run', n: 3 }), null);
  assert.equal(R.buildGroup([K(1, 'r', 1), K(12, 't', 2), K(0, 'w', 3)], { t: 'run', n: 3 }), null, 'no wrap');
  assert.deepEqual(R.hitEnds(K(9, 'r', 9), run), ['hi']);
  assert.deepEqual(R.hitEnds(K(4, 'r', 9), run), ['lo']);
  assert.deepEqual(R.hitEnds(K(6, 'r', 9), run), []);
  assert.deepEqual(R.hitEnds(K(0, 'w', 9), run), ['lo', 'hi']);
  assert.equal(R.addCard(run, K(4, 'r', 9), 'lo').lo, 4);
  const col = R.buildGroup([K(1, 'r', 1), K(7, 'r', 2), K(0, 'w', 3), K(9, 'r', 4)], { t: 'color', n: 4 });
  assert.deepEqual(R.hitEnds(K(3, 'r', 8), col), ['x']); assert.deepEqual(R.hitEnds(K(3, 't', 8), col), []);
});
test('tensteps: laydown finder', () => {
  const hand = [K(1, 'r', 1), K(1, 't', 2), K(1, 'v', 3), K(5, 'r', 4), K(6, 't', 5), K(7, 'v', 6), K(0, 'w', 7), K(9, 'a', 8), K(12, 'a', 9), K(2, 'a', 10)];
  const f = R.findLaydown(hand, R.PHASES[1]);
  assert.ok(f && f.length === 2);
  assert.equal(R.findLaydown(hand, R.PHASES[4]), null);
});
test('tensteps: laydown, hits, skips through action()', () => {
  let st = ts.create(['a', 'b'], { bots: 0 });
  const cur = st.order[st.turn], other = st.order.find(x => x !== cur);
  st.hands[cur] = [K(1, 'r', 201), K(1, 't', 202), K(1, 'v', 203), K(4, 'r', 204), K(4, 't', 205), K(4, 'v', 206), K(0, 's', 207), K(9, 'a', 208), K(3, 'a', 209), K(7, 'r', 210)];
  assert.throws(() => ts.action(st, other, { type: 'draw', from: 'deck' }), /not your turn/);
  assert.throws(() => ts.action(st, cur, { type: 'discard', card: 207, target: other }), /Draw first/);
  const snap = JSON.stringify(st);
  st = ts.action(st, cur, { type: 'draw', from: 'deck' });
  assert.equal(st.hands[cur].length, 11);
  assert.equal(JSON.stringify(ts.privateView(st, other).hand.map(c => c.id)) === JSON.stringify(ts.privateView(st, cur).hand.map(c => c.id)), false);
  assert.ok(ts.privateView(st, cur).hint, 'hint offered');
  assert.throws(() => ts.action(st, cur, { type: 'laydown', groups: [[201, 202, 204], [203, 205, 206]] }), /make/);
  st = ts.action(st, cur, { type: 'laydown', groups: [[201, 202, 203], [204, 205, 206]] });
  assert.equal(st.laid[cur], true); assert.equal(st.table.length, 2);
  st.hands[cur].push(K(4, 'a', 300), K(1, 'a', 301));
  st = ts.action(st, cur, { type: 'hit', card: 300, group: st.table[1].gid });
  assert.equal(st.table[1].cards.length, 4);
  assert.throws(() => ts.action(st, cur, { type: 'hit', card: 209, group: st.table[1].gid }), /fit/);
  assert.throws(() => ts.action(st, cur, { type: 'discard', card: 207 }), /who to skip/);
  st = ts.action(st, cur, { type: 'discard', card: 207, target: other });
  assert.equal(st.skipped[other], false, 'skip consumed in turn order');
  assert.equal(st.order[st.turn], cur, 'two players: the skipped one misses a turn');
  void snap;
});
test('tensteps: scoring and going out', () => {
  let st = ts.create(['a', 'b'], { bots: 0 });
  const cur = st.order[st.turn], other = st.order.find(x => x !== cur);
  st.laid[cur] = true; st.step = 'play';
  st.hands[cur] = [K(3, 'r', 201)];
  st.hands[other] = [K(11, 'r', 301), K(0, 'w', 302), K(2, 't', 303)];
  st.table = [{ gid: 1, owner: cur, t: 'set', num: 3, cards: [K(3, 't', 400), K(3, 'v', 401), K(3, 'a', 402)] }];
  st.gid = 1;
  st = ts.action(st, cur, { type: 'hit', card: 201, group: 1 });
  assert.equal(st.phase, 'scored');
  assert.equal(st.scores[other], 40); assert.equal(st.scores[cur], 0);
  assert.equal(st.step10[cur], 2); assert.equal(st.step10[other], 1);
});

function randomGame(seats, bots) {
  let st = ts.create(seats, { bots });
  for (let i = 0; i < 60000 && !st.finished; i++) {
    if (st.phase === 'scored') { for (const id of seats) if (!st.ready[id]) { st = ts.action(st, id, { type: 'next' }); break; } if (st.phase === 'scored') st = ts.tick(st, Date.now()); continue; }
    const cur = st.order[st.turn];
    if (/^cpu/.test(cur)) { st = ts.tick(st, st.wakeAt + 1); continue; }
    // human: reuse the computer's reasoning through hints, otherwise random legal moves
    const pv = ts.privateView(st, cur);
    if (st.step === 'draw') st = ts.action(st, cur, { type: 'draw', from: Math.random() < 0.5 && pv.discardTop && pv.discardTop.c !== 's' ? 'discard' : 'deck' });
    else if (pv.hint) st = ts.action(st, cur, { type: 'laydown', groups: pv.hint });
    else {
      const hitId = pv.hits && Object.keys(pv.hits)[0];
      if (hitId && pv.hand.length > 1) st = ts.action(st, cur, { type: 'hit', card: Number(hitId), group: pv.hits[hitId][0].g, end: pv.hits[hitId][0].e[0] });
      else {
        const c = pv.hand[Math.floor(Math.random() * pv.hand.length)];
        const foes = st.order.filter(x => x !== cur && !st.skipped[x]);
        st = ts.action(st, cur, { type: 'discard', card: c.id, target: c.c === 's' ? foes[0] : undefined });
      }
    }
  }
  return st;
}
test('tensteps: random games finish (with and without computer players)', () => {
  for (const [seats, bots] of [[['a'], 'auto'], [['a', 'b'], 0], [['a', 'b', 'c'], 2]]) {
    const st = randomGame(seats, bots);
    assert.equal(st.finished, true);
    const v = ts.publicView(st);
    assert.equal(v.results.length, st.order.length);
    assert.ok(v.results.filter(r => r.win).length >= 1);
  }
});
