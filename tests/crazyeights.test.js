'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ce = require('../games/crazyeights');

const C = (r, s, id) => ({ id, r, s });
const clone = (x) => JSON.parse(JSON.stringify(x));
function table(opts = {}, seats = ['a', 'b']) {
  const st = ce.create(seats, { bots: 0, ...opts });
  return st;
}
function rig(st, hands, topCard, suit) {
  st.turn = 0;
  st.order.forEach((id, i) => { st.hands[id] = hands[i]; });
  st.discard = [topCard]; st.suit = suit || topCard.s; st.deck = [C('2', 'c', 900), C('3', 'c', 901), C('4', 'd', 902), C('9', 'h', 903)];
  st.drawn = false; st.stuck = 0; st.phase = 'play';
  return st;
}
const flat = (o) => JSON.stringify(o);

test('crazyeights: setup, deal sizes, decks, bots fill', () => {
  const st = ce.create(['a'], {});
  assert.equal(st.order.length, 3);
  assert.equal(st.order.filter(x => x.startsWith('cpu')).length, 2);
  assert.ok(Object.values(st.hands).every(h => h.length === 5));
  assert.notEqual(top(st).r, '8');
  assert.equal(ce.create(['a', 'b'], { bots: 0 }).hands.a.length, 7);
  const big = ce.create(['a', 'b'], { bots: 5 });
  assert.equal(big.decks, 2);
  assert.equal(new Set([...big.deck, ...big.discard, ...Object.values(big.hands).flat()].map(c => c.id)).size, 104);
  assert.throws(() => ce.create(['a'], { bots: 0 }), /at least 2/);
  assert.throws(() => ce.create([], {}));
});
function top(st) { return st.discard[st.discard.length - 1]; }

test('crazyeights: matching by suit, rank, and eights wild', () => {
  const st = rig(table(), [[C('5', 'h', 1), C('K', 'c', 2), C('8', 's', 3), C('9', 'd', 4)], [C('2', 'd', 5)]], C('K', 'h', 50));
  const [a] = st.order;
  assert.throws(() => ce.action(st, a, { type: 'play', id: 4 }), /doesn.t match/);
  assert.throws(() => ce.action(st, st.order[1], { type: 'play', id: 5 }), /not your turn/);
  assert.throws(() => ce.action(st, a, { type: 'play', id: 99 }), /not in your hand/);
  const s1 = ce.action(st, a, { type: 'play', id: 1 }); // suit match
  assert.equal(top(s1).id, 1);
  const s2 = ce.action(st, a, { type: 'play', id: 2 }); // rank match
  assert.equal(s2.suit, 'c');
  assert.throws(() => ce.action(st, a, { type: 'play', id: 3 }), /Pick a suit/);
  const s3 = ce.action(st, a, { type: 'play', id: 3, suit: 'd' });
  assert.equal(s3.suit, 'd');
  assert.equal(s3.turn, 1);
  // after the 8 the next player must match the named suit
  assert.ok(ce.canPlay(s3, C('2', 'd', 5)));
  assert.ok(!ce.canPlay(s3, C('2', 'h', 6)));
});

test('crazyeights: draw only when stuck; draw until you can; state not mutated', () => {
  const st = rig(table(), [[C('5', 's', 1), C('6', 's', 2)], [C('2', 'd', 5)]], C('K', 'h', 50));
  const snap = clone(st);
  const s1 = ce.action(st, st.order[0], { type: 'draw' });
  assert.deepEqual(st, snap, 'prev state untouched');
  // drew 9h from the end of rigged deck = playable immediately (hearts)
  assert.equal(s1.hands[st.order[0]].length, 3);
  assert.equal(s1.turn, 0);
  assert.throws(() => ce.action(s1, st.order[0], { type: 'draw' }), /can play/);
  const withPlay = rig(table(), [[C('5', 'h', 1)], [C('2', 'd', 5)]], C('K', 'h', 50));
  assert.throws(() => ce.action(withPlay, withPlay.order[0], { type: 'draw' }), /can play/);
  // deeper: need 3 draws
  const deep = rig(table(), [[C('5', 's', 1)], [C('2', 'd', 5)]], C('K', 'h', 50));
  deep.deck = [C('9', 'h', 903), C('4', 'd', 902), C('3', 'c', 901), C('2', 'c', 900)];
  const s2 = ce.action(deep, deep.order[0], { type: 'draw' });
  assert.equal(s2.hands[deep.order[0]].length, 5); // 4 from the pile: 2c, 3c, 4d, 9h
  assert.equal(s2.turn, 0);
});

test('crazyeights: one-card mode draws one then pass', () => {
  const st = rig(table({ draw: 'one' }), [[C('5', 's', 1)], [C('2', 'd', 5)]], C('K', 'h', 50));
  st.deck = [C('9', 'h', 903), C('4', 'd', 902)];
  const s1 = ce.action(st, st.order[0], { type: 'draw' });
  assert.equal(s1.turn, 1); // 4d does not fit: turn passes
  const st2 = rig(table({ draw: 'one' }), [[C('5', 's', 1)], [C('2', 'd', 5)]], C('K', 'h', 50));
  st2.deck = [C('4', 'd', 902), C('9', 'h', 903)];
  const s2 = ce.action(st2, st2.order[0], { type: 'draw' });
  assert.equal(s2.turn, 0);
  assert.equal(ce.privateView(s2, st2.order[0]).canPass, true);
  const s3 = ce.action(s2, st2.order[0], { type: 'pass' });
  assert.equal(s3.turn, 1);
  assert.throws(() => ce.action(st2, st2.order[0], { type: 'pass' }), /Draw a card first/);
});

test('crazyeights: empty draw pile reshuffles the discards', () => {
  const st = rig(table(), [[C('5', 's', 1)], [C('2', 'd', 5)]], C('K', 'h', 50));
  st.deck = []; st.discard = [C('3', 'c', 70), C('4', 'c', 71), C('Q', 'h', 72), C('K', 'h', 50)];
  const s1 = ce.action(st, st.order[0], { type: 'draw' });
  assert.ok(s1.hands[st.order[0]].length > 1);
  assert.equal(top(s1).id, 50);
});

test('crazyeights: scoring a round, single round ends the game', () => {
  const st = rig(table({ target: 0 }), [[C('5', 'h', 1)], [C('8', 's', 5), C('K', 'c', 6), C('A', 'd', 7), C('7', 'c', 8)]], C('K', 'h', 50));
  const s1 = ce.action(st, st.order[0], { type: 'play', id: 1 });
  assert.equal(s1.finished, true);
  assert.equal(s1.scores[st.order[0]], 50 + 10 + 1 + 7);
  const v = ce.publicView(s1);
  assert.equal(v.results[0].id, st.order[0]);
  assert.ok(v.results[0].win && !v.results[1].win);
  assert.throws(() => ce.action(s1, st.order[1], { type: 'draw' }), /over/);
});

test('crazyeights: multi-round game goes to the target', () => {
  const st = rig(table({ target: 100 }), [[C('5', 'h', 1)], [C('8', 's', 5), C('K', 'c', 6)]], C('K', 'h', 50));
  const s1 = ce.action(st, st.order[0], { type: 'play', id: 1 });
  assert.equal(s1.finished, false);
  assert.equal(s1.phase, 'roundend');
  assert.equal(s1.scores[st.order[0]], 60);
  assert.ok(s1.wakeAt > Date.now());
  assert.throws(() => ce.action(s1, st.order[0], { type: 'draw' }), /Next round/);
  const s2 = ce.tick(s1, s1.nextAt + 50);
  assert.equal(s2.round, 2);
  assert.equal(s2.phase, 'play');
  assert.equal(s2.hands[st.order[0]].length, 7);
  assert.equal(s2.scores[st.order[0]], 60);
});

test('crazyeights: hidden hands stay hidden', () => {
  const st = table({}, ['a', 'b']);
  const pub = flat(ce.publicView(st));
  const mine = ce.privateView(st, 'a');
  const theirs = ce.privateView(st, 'b');
  for (const c of st.hands.b) {
    if (st.hands.a.some(x => x.id === c.id)) continue;
    assert.ok(!flat(mine).includes(`"id":${c.id},`), 'other hand in my view');
    assert.ok(!pub.includes(`"id":${c.id},`), 'hand in public view');
  }
  assert.equal(mine.hand.length, 7);
  assert.equal(theirs.hand.length, 7);
  assert.equal(mine.hands, undefined);
  assert.equal(ce.publicView(st).hand, undefined);
  assert.equal(ce.publicView(st).deck > 0, true);
  assert.ok(!('deckCards' in ce.publicView(st)));
});

test('crazyeights: bots keep eights until stuck and name their best suit', () => {
  const st = rig(ce.create(['a'], { bots: 1 }), [[], []], C('K', 'h', 50));
  st.order = ['cpu1', 'a']; st.hands = { cpu1: [C('8', 's', 1), C('5', 'h', 2), C('9', 'd', 3)], a: [C('2', 'c', 9)] };
  st.turn = 0; st.botAt = 1; st.wakeAt = 1;
  const s1 = ce.tick(st, Date.now() + 5000);
  assert.equal(top(s1).id, 2, 'played the non-eight');
  // only eights playable: plays 8 and picks the suit it holds most
  const st2 = clone(st);
  st2.hands.cpu1 = [C('8', 's', 1), C('5', 'c', 2), C('9', 'c', 3), C('3', 'd', 4)];
  st2.discard = [C('K', 'h', 50)]; st2.suit = 'h'; st2.botAt = 1;
  const s2 = ce.tick(st2, Date.now() + 5000);
  assert.equal(top(s2).id, 1);
  assert.equal(s2.suit, 'c');
});

test('crazyeights: whole games with bots and random legal moves finish', () => {
  for (const cfg of [{ seats: ['a', 'b'], opts: { target: 100 } }, { seats: ['a'], opts: { bots: 2, target: 0, draw: 'one' } }, { seats: ['a', 'b'], opts: { bots: 5, target: 100 } }]) {
    let st = ce.create(cfg.seats, { bots: 0, ...cfg.opts });
    let steps = 0;
    while (!st.finished && steps++ < 20000) {
      if (st.phase === 'roundend') { st = ce.tick(st, st.nextAt + 10); continue; }
      const cur = st.order[st.turn];
      if (cur.startsWith('cpu')) { st = ce.tick(st, Date.now() + 10000); continue; }
      const pv = ce.privateView(st, cur);
      if (pv.playable.length) {
        const id = pv.playable[Math.floor(Math.random() * pv.playable.length)];
        st = ce.action(st, cur, { type: 'play', id, suit: 'h' });
      } else if (pv.canDraw) st = ce.action(st, cur, { type: 'draw' });
      else if (pv.canPass) st = ce.action(st, cur, { type: 'pass' });
      else assert.fail('no legal move');
      assert.equal(new Set([...st.deck, ...st.discard, ...Object.values(st.hands).flat()].map(c => c.id)).size, st.decks * 52);
    }
    assert.ok(st.finished, 'game finished');
    const v = ce.publicView(st);
    assert.ok(v.results.some(r => r.win));
  }
});
