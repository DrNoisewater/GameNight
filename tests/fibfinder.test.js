'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const F = require('../games/fibfinder');

const bigT = () => Date.now() + 1e9;
// Push the game forward by ticking at its next wake time until a phase is reached.
function advance(st, phase, guard = 500) {
  let t = Date.now();
  while (st.phase !== phase && !st.finished && guard-- > 0) { t = Math.max(t, st.wakeAt || t) + 50; st = F.tick(st, t); }
  return st;
}
const fresh = (seats = ['a', 'b', 'c'], opts = {}) => F.create(seats, opts);
// Everyone writes a different fib, so there are no merges.
function writeAll(st, ids = st.order.filter(i => !/^cpu/.test(i))) {
  ids.forEach(id => { st = F.action(st, id, { type: 'fib', text: `Fake ${id} ${['pip', 'zonk', 'quill', 'mango'][Math.floor(Math.random() * 4)]}` }); });
  return st;
}
const truthIdx = (st) => st.options.findIndex(o => o.kind === 'truth');

test('bank is valid: 150+ facts, one blank each, answers and fibs differ', () => {
  assert.ok(F.BANK.length >= 150);
  const seen = new Set();
  for (const f of F.BANK) {
    assert.equal(f.q.split('___').length, 2, f.q);
    assert.ok(f.accept.length >= 1 && f.accept.length <= 2, f.q);
    assert.equal(f.fibs.length, 3);
    assert.ok(!seen.has(f.q)); seen.add(f.q);
    for (const x of f.fibs) assert.ok(!F.givesAwayTruth(x, f), `house fib "${x}" matches the truth in: ${f.q}`);
    assert.equal(new Set(f.fibs.map(F.norm)).size, 3, f.q);
  }
});

test('malformed bank files are refused with a helpful message', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-'));
  const bad = (text, re) => { const p = path.join(tmp, 'b.txt'); fs.writeFileSync(p, text); assert.throws(() => F.loadBank(p, { min: 1 }), re); };
  bad('No blank here | x | y | a | b | c\n', /exactly one ___/);
  bad('A ___ B ___ | x | y | a | b | c\n', /exactly one ___/);
  bad('A ___ | x | y | a | b\n', /expected fact/);
  bad('A ___ | x | y;z;w | a | b | c\n', /1 or 2 accepted/);
  bad('A ___ | x | y | a | a | c\n', /different/);
  bad('A ___ | x | y | X | b | c\n', /matches the true answer/);
  bad('A ___ | x | y | a | b | c\nA ___ | q | r | d | e | f\n', /already in the bank/);
  fs.writeFileSync(path.join(tmp, 'c.txt'), 'A ___ | x | y | a | b | c\n');
  assert.throws(() => F.loadBank(path.join(tmp, 'c.txt')), /at least 150/);
});

test('create: bots fill to three players; 1 human is playable; options clamp', () => {
  let st = fresh(['a']);
  assert.deepEqual(st.order, ['a', 'cpu1', 'cpu2']); assert.equal(st.bots.length, 2);
  assert.equal(fresh(['a', 'b']).bots.length, 1);
  assert.equal(fresh(['a', 'b', 'c']).bots.length, 0);
  assert.equal(fresh(['a', 'b', 'c']).rounds, 7);
  assert.equal(fresh(['a'], { rounds: 10, writeSecs: 90 }).rounds, 10);
  assert.equal(fresh(['a'], { rounds: 99 }).rounds, 7);
  assert.equal(fresh(['a'], { writeSecs: 45 }).writeMs, 45000);
  assert.throws(() => F.create([]), /1 to 8/);
  assert.throws(() => F.create(['1', '2', '3', '4', '5', '6', '7', '8', '9']), /1 to 8/);
  assert.equal(new Set(fresh(['a'], { rounds: 10 }).facts.map(f => f.q)).size, 10, 'no repeated facts');
});

test('you cannot submit the real answer (or something containing it); you are told to try again', () => {
  const st = fresh(['a', 'b', 'c']);
  const f = st.fact;
  assert.throws(() => F.action(st, 'a', { type: 'fib', text: f.answer }), /real answer/);
  assert.throws(() => F.action(st, 'a', { type: 'fib', text: '  ' + f.answer.toUpperCase() + '!! ' }), /real answer/);
  assert.throws(() => F.action(st, 'a', { type: 'fib', text: f.accept[0] }), /real answer/);
  assert.throws(() => F.action(st, 'a', { type: 'fib', text: `about ${f.answer} or so` }), /real answer/);
  assert.throws(() => F.action(st, 'a', { type: 'fib', text: '' }), /Type a fib/);
  assert.throws(() => F.action(st, 'a', { type: 'fib', text: 'x'.repeat(41) }), /40/);
  assert.equal(st.fibs.a, undefined, 'a refused fib leaves the state alone');
  const ok = F.action(st, 'a', { type: 'fib', text: 'Zzyzx Moonbeam' });
  assert.ok(ok.fibs.a);
  assert.throws(() => F.action(ok, 'a', { type: 'fib', text: 'another' }), /locked/);
  assert.throws(() => F.action(st, 'zed', { type: 'fib', text: 'hi' }), /watching/);
});

test('fibs stay anonymous: nothing reveals text, authors or the truth before the reveal', () => {
  let st = fresh(['a', 'b', 'c']);
  st = F.action(st, 'a', { type: 'fib', text: 'Secret alpha' });
  const pub1 = JSON.stringify(F.publicView(st));
  assert.ok(!pub1.includes('Secret alpha'), 'write phase: no fib text in the public view');
  assert.ok(!JSON.stringify(F.privateView(st, 'b')).includes('Secret alpha'));
  assert.ok(JSON.stringify(F.privateView(st, 'a')).toLowerCase().includes('secret alpha'), 'you can see your own');
  assert.deepEqual(F.publicView(st).wrote, ['a']);
  st = F.action(st, 'b', { type: 'fib', text: 'Secret beta' }); st = F.action(st, 'c', { type: 'fib', text: 'Secret gamma' });
  assert.equal(st.phase, 'vote');
  for (const view of [F.publicView(st), F.privateView(st, 'a'), F.privateView(st, 'b')]) {
    assert.equal(view.options.length, 4);
    for (const o of view.options) assert.deepEqual(Object.keys(o), ['text', 'shown'], 'only text and shown before reveal');
    assert.equal(view.answer, null);
  }
  const s = JSON.stringify(F.privateView(st, 'b').options);
  assert.ok(!/"authors"|"kind"|"voters"/.test(s));
  assert.deepEqual(F.privateView(st, 'a').mine.length, 1);
  assert.ok(!('myFib' in F.publicView(st)));
});

test('you cannot pick your own fib; picks lock; bad picks are refused', () => {
  let st = writeAll(fresh(['a', 'b', 'c']));
  assert.equal(st.phase, 'vote');
  const myA = F.privateView(st, 'a').mine[0];
  assert.throws(() => F.action(st, 'a', { type: 'vote', choice: myA }), /your own/);
  assert.throws(() => F.action(st, 'a', { type: 'vote', choice: 99 }), /Pick one/);
  assert.throws(() => F.action(st, 'a', { type: 'vote', choice: -1 }), /Pick one/);
  const other = truthIdx(st);
  const s2 = F.action(st, 'a', { type: 'vote', choice: other });
  assert.equal(s2.votes.a, other);
  assert.equal(st.votes.a, undefined, 'previous state is not mutated');
  assert.throws(() => F.action(s2, 'a', { type: 'vote', choice: other }), /locked/);
  assert.throws(() => F.action(fresh(['a', 'b', 'c']), 'a', { type: 'vote', choice: 0 }), /not time/);
});

test('identical fibs merge into one option with both authors', () => {
  let st = fresh(['a', 'b', 'c']);
  st = F.action(st, 'a', { type: 'fib', text: 'Seventeen' }); st = F.action(st, 'b', { type: 'fib', text: ' seventeen. ' });
  st = F.action(st, 'c', { type: 'fib', text: 'Different one' });
  const merged = st.options.filter(o => o.authors.length === 2);
  assert.equal(merged.length, 1);
  assert.equal(st.options.length, 4, 'truth + 2 fibs + 1 house fib');
});

test('house fibs top up to at least 4 options, only when needed', () => {
  let st = fresh(['a', 'b', 'c']);
  st = F.action(st, 'a', { type: 'fib', text: 'Purple walrus' });
  st = F.tick(st, st.ends + 100);
  assert.equal(st.phase, 'vote');
  assert.equal(st.options.length, 4);
  assert.equal(st.options.filter(o => o.kind === 'house').length, 2);
  st = writeAll(fresh(['a', 'b', 'c']));
  assert.equal(st.options.length, 4);
  assert.equal(st.options.filter(o => o.kind === 'house').length, 0);
  st = writeAll(fresh(['a', 'b', 'c', 'd', 'e']));
  assert.equal(st.options.length, 6);
  assert.equal(st.options.filter(o => o.kind === 'house').length, 0);
  st = writeAll(fresh(['a', 'b', 'c', 'd']));
  assert.equal(st.options.length, 5);
  // only one human with two bots: bot fibs are different house fibs, and one leftover tops up if needed
  st = fresh(['a']);
  assert.equal(new Set(Object.values(st.botFibs)).size, 2);
  assert.ok(Object.values(st.botFibs).every(x => st.fact.fibs.includes(x)));
});

test('scoring: 1000 for the truth, 500 per player fooled, nothing for non-voters', () => {
  let st = writeAll(fresh(['a', 'b', 'c', 'd']));
  const t = truthIdx(st);
  const ownIdx = (id) => st.options.findIndex(o => o.authors.includes(id));
  // a finds the truth; b and c both pick a's fib; d picks b's fib
  st = F.action(st, 'a', { type: 'vote', choice: t });
  st = F.action(st, 'b', { type: 'vote', choice: ownIdx('a') });
  st = F.action(st, 'c', { type: 'vote', choice: ownIdx('a') });
  st = F.action(st, 'd', { type: 'vote', choice: ownIdx('b') });
  assert.equal(st.phase, 'reveal');
  assert.deepEqual(st.scores, { a: 0, b: 0, c: 0, d: 0 }, 'points arrive during the reveal');
  st = advance(st, 'write');
  assert.equal(st.scores.a, 1000 + 1000, 'truth + fooled b and c');
  assert.equal(st.scores.b, 500);
  assert.equal(st.scores.c, 0);
  assert.equal(st.scores.d, 0);
});

test('scoring: the final round counts double', () => {
  let st = fresh(['a', 'b', 'c'], { rounds: 5 });
  let last = null;
  for (let r = 1; r <= 5; r++) {
    assert.equal(st.round, r); assert.equal(F.publicView(st).mult, r === 5 ? 2 : 1);
    st = writeAll(st);
    const t = truthIdx(st);
    const own = (id) => st.options.findIndex(o => o.authors.includes(id));
    st = F.action(st, 'a', { type: 'vote', choice: t });
    st = F.action(st, 'b', { type: 'vote', choice: own('c') }); // c fools b
    st = F.action(st, 'c', { type: 'vote', choice: t });
    const before = { ...st.scores };
    st = r < 5 ? advance(st, 'write') : advance(st, 'done');
    const m = r === 5 ? 2 : 1;
    assert.equal(st.scores.a - before.a, 1000 * m);
    assert.equal(st.scores.c - before.c, 1000 * m + 500 * m);
    assert.equal(st.scores.b - before.b, 0);
    last = st;
  }
  assert.ok(last.finished);
  assert.equal(last.scores.c, 4 * 1500 + 3000);
});

test('reveal goes one option at a time, truth last, and only revealed options show authors', () => {
  let st = writeAll(fresh(['a', 'b', 'c']));
  const t = truthIdx(st);
  for (const id of ['a', 'b', 'c']) st = F.action(st, id, { type: 'vote', choice: id === 'a' ? t : (st.options.findIndex((o, i) => i !== t && !o.authors.includes(id))) });
  assert.equal(st.phase, 'reveal');
  let view = F.publicView(st);
  assert.ok(view.options.every(o => !o.shown && !('authors' in o)));
  assert.equal(view.total, 4);
  const order = [];
  let guard = 50;
  while (st.phase === 'reveal' && st.revealIdx < st.revealOrder.length && guard--) {
    st = F.tick(st, st.wakeAt + 50);
    view = F.publicView(st);
    const shown = view.options.filter(o => o.shown);
    assert.equal(shown.length, st.revealIdx);
    order.push(view.current);
  }
  assert.equal(order[order.length - 1], t, 'the truth is revealed last');
  assert.equal(F.publicView(st).answer, st.fact.answer);
  assert.equal(order.length, 4);
});

test('bots: fibs are house fibs used once; their picks lean 40-55% truthful, never their own', () => {
  let truthPicks = 0, total = 0;
  for (let g = 0; g < 60; g++) {
    let st = fresh(['a']);
    const fibsUsed = Object.values(st.botFibs);
    st = F.action(st, 'a', { type: 'fib', text: 'Human fib ' + 'abcdefghij'[g % 10] + 'xyz' });
    st = advance(st, 'vote');
    assert.equal(st.phase, 'vote');
    const house = st.options.filter(o => o.authors.some(x => /^cpu/.test(x)));
    assert.equal(house.length, 2); assert.deepEqual(house.map(o => o.text).sort(), [...fibsUsed].sort());
    st = F.action(st, 'a', { type: 'vote', choice: truthIdx(st) });
    st = advance(st, 'reveal');
    for (const id of ['cpu1', 'cpu2']) {
      const i = st.votes[id];
      assert.ok(i >= 0 && !st.options[i].authors.includes(id), 'bots never pick their own fib');
      total++; if (st.options[i].kind === 'truth') truthPicks++;
    }
  }
  const rate = truthPicks / total;
  assert.ok(rate > 0.3 && rate < 0.65, `bot truth rate ${rate}`);
});

test('a full game with 1 human and two bots finishes', () => {
  let st = fresh(['a'], { rounds: 5, writeSecs: 45 });
  let guard = 2000, n = 0;
  while (!st.finished && guard--) {
    if (st.phase === 'write' && !('a' in st.fibs)) st = F.action(st, 'a', { type: 'fib', text: 'Human fib ' + 'abcdefghij'[n++ % 10] + 'xyz' });
    else if (st.phase === 'vote' && !('a' in st.votes)) { const own = F.privateView(st, 'a').mine; st = F.action(st, 'a', { type: 'vote', choice: st.options.findIndex((o, i) => !own.includes(i)) }); }
    else st = F.tick(st, Math.max(Date.now(), st.wakeAt || 0) + 50);
  }
  assert.ok(st.finished, 'game over');
  assert.equal(st.round, 5);
  const v = F.publicView(st);
  assert.equal(v.results.length, 3);
  assert.ok(v.results[0].score >= v.results[1].score);
  assert.ok(v.results.some(r => r.win));
  assert.throws(() => F.action(st, 'a', { type: 'fib', text: 'late' }), /over/);
});

test('timers: a silent table still moves on; late writers and voters just score nothing', () => {
  let st = fresh(['a', 'b', 'c']);
  st = F.tick(st, st.ends + 100);
  assert.equal(st.phase, 'vote');
  assert.equal(st.options.length, 4, 'truth plus 3 house fibs');
  st = F.tick(st, st.ends + 100);
  assert.equal(st.phase, 'reveal');
  st = advance(st, 'write');
  assert.deepEqual(st.scores, { a: 0, b: 0, c: 0 });
  assert.equal(st.round, 2);
});

test('state is never mutated by action or tick', () => {
  const st = fresh(['a', 'b', 'c']);
  const snap = JSON.stringify(st);
  F.action(st, 'a', { type: 'fib', text: 'Mutation check' });
  F.tick(st, st.ends + 100);
  assert.equal(JSON.stringify(st), snap);
});

test('typed fibs copy the real answer\'s capital letters so they do not give themselves away', () => {
  const find = (re) => F.BANK.find(f => re.test(f.answer));
  const lower = find(/^[a-z]/), upper = find(/^[A-Z]/);
  const mk = (f) => ({ ...fresh(['a', 'b', 'c']), fact: f });
  const s1 = F.action({ ...mk(lower), phase: 'write', fibs: {}, botAt: {}, order: ['a', 'b', 'c'], bots: [] }, 'a', { type: 'fib', text: 'Zebra stripes' });
  assert.equal(s1.fibs.a, 'zebra stripes');
  const s2 = F.action({ ...mk(upper), phase: 'write', fibs: {}, botAt: {}, order: ['a', 'b', 'c'], bots: [] }, 'a', { type: 'fib', text: 'zebra stripes' });
  assert.equal(s2.fibs.a, 'Zebra stripes');
});
