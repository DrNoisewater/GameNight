'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sp = require('../games/spoons');

const C = (r, s, id) => ({ id, r, s });
const quad = (r, base) => ['s', 'h', 'd', 'c'].map((s, i) => C(r, s, base + i));
function started(seats = ['a', 'b', 'c'], opts = { bots: 0 }) {
  let st = sp.create(seats, opts);
  st = sp.tick(st, st.startsAt);
  return st;
}
// Give every player a dull hand (no sets) so a test can put a set where it wants one.
function dull(st) {
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  let id = 1000;
  st.ring.forEach((p, i) => { st.hands[p] = [ranks[i * 4 % 13], ranks[(i * 4 + 1) % 13], ranks[(i * 4 + 2) % 13], ranks[(i * 4 + 3) % 13]].map(r => C(r, 's', id++)); st.queue[p] = []; });
  for (const id2 of st.ring) st.sched[id2] = { pass: null, grab: null };
  return st;
}
function deepFreeze(o) { if (o && typeof o === 'object') { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; }

test('spoons: setup fills to at least 3 players, 4 cards each, no starting set, spoons = players - 1', () => {
  const st = sp.create(['a'], {});
  assert.equal(st.order.length, 4);
  assert.equal(sp.create(['a'], { bots: 0 }).order.length, 3);
  assert.equal(sp.create(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], {}).order.length, 8);
  for (let i = 0; i < 30; i++) {
    const s = sp.create(['a', 'b', 'c'], { bots: 'auto' });
    assert.ok(s.ring.every(p => s.hands[p].length === 4 && !sp.hasSet(s.hands[p])));
    assert.equal(s.spoons, s.ring.length - 1);
  }
  assert.equal(sp.create(['a'], { short: 'short' }).limit, 3);
});

test('spoons: passing moves a card to the left; needs a fifth card; queue is capped', () => {
  let st = dull(started());
  const [d, n1, n2] = st.ring;
  assert.throws(() => sp.action(st, d, { type: 'pass', card: st.hands[d][0].id }), /Wait for a card/);
  st.hands[d].push(C('K', 'h', 900));
  const card = st.hands[d][1];
  const after = sp.action(st, d, { type: 'pass', card: card.id });
  assert.equal(after.hands[d].length, 4);
  assert.equal(st.hands[d].length, 5);                       // previous state untouched
  assert.equal(after.hands[n1].length, 5);                   // the next player drew it straight away
  assert.ok(after.hands[n1].some(c => c.id === card.id));
  assert.equal(after.queue[n1].length, 0);
  assert.throws(() => sp.action(after, d, { type: 'pass', card: 999999 }), /Wait for a card/);
  // a full queue blocks the pass
  const s2 = deepClone(after);
  s2.queue[n2] = [C('2', 'h', 910), C('3', 'h', 911), C('4', 'h', 912)];
  assert.throws(() => sp.action(s2, n1, { type: 'pass', card: s2.hands[n1][0].id }), /queue is full/);
  // the last player in the ring passes to the discards
  const last = st.ring[st.ring.length - 1];
  const s3 = deepClone(after); s3.hands[last].push(C('A', 'd', 920));
  const s4 = sp.action(s3, last, { type: 'pass', card: 920 });
  assert.equal(s4.waste.length, 1);
});
function deepClone(x) { return JSON.parse(JSON.stringify(x)); }

test('spoons: grab ordering: set grabs first, then anyone; the last left gets the letter', () => {
  let st = dull(started());
  const [p1, p2, p3] = st.ring;
  st.hands[p1] = quad('7', 100);
  st = sp.action(st, p1, { type: 'grab' });
  assert.deepEqual(st.grabbed, [p1]);
  assert.equal(st.spoons, 1);
  assert.equal(sp.publicView(st).open, true);
  assert.throws(() => sp.action(st, p1, { type: 'grab' }), /already/);
  st = sp.action(st, p3, { type: 'grab' });               // no set needed once a spoon is gone
  assert.deepEqual(st.grabbed, [p1, p3]);
  assert.equal(st.phase, 'reveal');
  assert.equal(st.roundResult.loser, p2);
  assert.equal(st.letters[p2], 1);
  assert.equal(st.letters[p1], 0);
  assert.throws(() => sp.action(st, p2, { type: 'grab' }), /next round/);
});

test('spoons: grabbing early without four of a kind costs a letter, and a short lock stops mashing', () => {
  let st = dull(started());
  const [p1, p2] = st.ring;
  const t = Date.now();
  const s1 = sp.action(st, p2, { type: 'grab' }, t);
  assert.equal(s1.letters[p2], 1);
  assert.equal(s1.spoons, st.spoons);
  assert.deepEqual(s1.grabbed, []);
  assert.equal(s1.lastEvent.kind, 'early');
  assert.throws(() => sp.action(s1, p2, { type: 'grab' }, t + 300), /Too eager/);
  assert.equal(s1.letters[p2], 1);
  const s2 = sp.action(s1, p2, { type: 'grab' }, t + 2000);
  assert.equal(s2.letters[p2], 2);
  // with a real set it is fine
  s1.hands[p1] = quad('9', 200);
  assert.equal(sp.action(s1, p1, { type: 'grab' }, t).grabbed[0], p1);
});

test('spoons: letters build up, spelling the word puts you out, last one standing wins', () => {
  let st = dull(started());
  const [p1, p2, p3] = st.ring;
  st.letters[p3] = 5;
  st.hands[p1] = quad('5', 300);
  st = sp.action(st, p1, { type: 'grab' });
  st = sp.action(st, p2, { type: 'grab' });
  assert.equal(st.roundResult.loser, p3);
  assert.deepEqual(st.roundResult.outNow, [p3]);
  assert.ok(st.out[p3]);
  assert.equal(st.finished, false);
  assert.equal(sp.publicView(st).letters[p3], 6);
  // next round only has two players and one spoon
  st = sp.tick(st, st.revealEnds);
  assert.equal(st.phase, 'play');
  assert.deepEqual(st.ring.slice().sort(), [p1, p2].sort());
  assert.equal(st.spoons, 1);
  assert.throws(() => sp.action(st, p3, { type: 'grab' }), /out of this game/);
  // p2 is on the last-but-one letter; losing ends the game
  dull(st);
  const [q1, q2] = st.ring;
  st.letters[q2] = 5;
  st.hands[q1] = quad('K', 400);
  st = sp.action(st, q1, { type: 'grab' });
  assert.equal(st.finished, true);
  const v = sp.publicView(st);
  assert.equal(v.results.find(r => r.win).id, q1);
  assert.equal(v.results.length, 3);
  assert.equal(v.results[0].id, q1);
  assert.equal(v.results[2].id, p3);
  assert.equal(v.results[1].id, q2);
});

test('spoons: short game puts you out at three letters (S, P, O)', () => {
  let st = sp.create(['a', 'b', 'c'], { bots: 0, short: 'short' });
  st = sp.tick(st, st.startsAt); dull(st);
  const [p1, p2, p3] = st.ring;
  st.letters[p3] = 2; st.hands[p2] = quad('3', 500);
  st = sp.action(st, p2, { type: 'grab' });
  st = sp.action(st, p1, { type: 'grab' });
  assert.deepEqual(st.roundResult.outNow, [p3]);
  assert.equal(sp.publicView(st).word, 'SPO');
});

test('spoons: hidden info stays hidden, and actions never mutate the previous state', () => {
  let st = started();
  dull(st);
  const [p1, p2] = st.ring;
  st.hands[p1] = quad('J', 600);
  const pub = JSON.stringify(sp.publicView(st));
  assert.ok(!/"hands?"|"queue"|"pile"|"waste"|"r":/.test(pub), 'public view must have no cards');
  const priv = sp.privateView(st, p1);
  assert.equal(priv.hand.length, 4);
  assert.equal(priv.set, 'J');
  const other = JSON.stringify(sp.privateView(st, p2));
  assert.ok(!other.includes('"id":600'), 'other player must not see your cards');
  assert.equal(sp.privateView(st, p2).set, null);
  assert.equal(sp.privateView(st, 'nobody').hand, undefined);
  const frozen = deepFreeze(deepClone(st));
  sp.action(frozen, p1, { type: 'grab' });
  sp.tick(frozen, frozen.wakeAt);
  assert.throws(() => sp.action(frozen, 'zed', { type: 'grab' }), /watching/);
});

test('spoons: bots grab 0.5 to 2 seconds after the first spoon goes', () => {
  for (let k = 0; k < 20; k++) {
    let st = dull(started(['a'], {}));
    const human = 'a';
    st.hands[human] = quad('8', 700);
    const t0 = 1e12;
    st = sp.action(st, human, { type: 'grab' }, t0);
    const due = st.ring.filter(id => id !== human).map(id => st.sched[id].grab - t0);
    assert.ok(due.length >= 3);
    for (const d of due) assert.ok(d >= 500 && d <= 2000, `bot reaction ${d}`);
  }
});

function playOut(opts) {
  let st = sp.create(['a'], opts);
  let now = Date.now(), steps = 0, rounds = 0;
  while (!st.finished && steps++ < 60000) {
    now = Math.max(now, st.wakeAt);
    st = sp.tick(st, now);
    if (st.phase !== 'play') continue;
    // the human plays like a quick bot
    const me = 'a';
    if (!st.ring.includes(me) || st.grabbed.includes(me)) continue;
    if (sp.hasSet(st.hands[me]) || st.grabbed.length) { now += 300; st = sp.action(st, me, { type: 'grab' }, now); continue; }
    if (st.hands[me].length === 5) { try { st = sp.action(st, me, { type: 'pass', card: sp.choosePass(st, me).id }, now); } catch (e) { /* queue full */ } }
  }
  return st;
}
test('spoons: a full bot game finishes with a single winner (short and full, every skill)', () => {
  for (const opts of [{ short: 'short', skill: 'hard' }, { short: 'short', skill: 'normal' }, { short: 'short', skill: 'easy', bots: 3 }, { skill: 'normal', bots: 2 }]) {
    const st = playOut(opts);
    assert.equal(st.finished, true, JSON.stringify(opts));
    const v = sp.publicView(st);
    assert.equal(v.results.filter(r => r.win).length, 1);
    assert.equal(st.wakeAt, null);
    assert.ok(v.results.every(r => typeof r.score === 'number'));
  }
});
