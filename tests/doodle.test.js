'use strict';
const test = require('node:test');
const assert = require('node:assert');
const g = require('../games/doodle');

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const act = (st, pid, a) => g.action(st, pid, a);
const seg = (id, n, c = 0, w = 0) => ({ id, c, w, p: Array.from({ length: n * 2 }, (_, i) => (i * 7) % 900) });

function startDraw(st, i = 0) { return act(st, st.drawer, { type: 'pick', index: i }); }
const allText = (v) => JSON.stringify(v).toLowerCase();

test('word bank loads with three levels', () => {
  for (const k of ['easy', 'medium', 'hard']) assert.ok(g.WORDS[k].length >= 60, k);
  const total = g.WORDS.easy.length + g.WORDS.medium.length + g.WORDS.hard.length;
  assert.ok(total >= 250);
});

test('create: needs 2 to 8 players, options', () => {
  assert.throws(() => g.create(['p1'], {}), /2 to 8/);
  assert.throws(() => g.create(ids(9), {}), /2 to 8/);
  const st = g.create(ids(3), { time: '120', rounds: '2' });
  assert.equal(st.duration, 120); assert.equal(st.turns, 6);
  assert.equal(g.create(ids(2), {}).duration, 80);
  assert.equal(g.create(ids(2), { time: '5' }).duration, 80);
});

test('word choice is private to the drawer; word never in public/guesser views before reveal', () => {
  let st = g.create(ids(3), {});
  const words = st.choices.map(c => c.word);
  assert.equal(words.length, 3);
  assert.deepEqual(st.choices.map(c => c.level), ['easy', 'medium', 'hard']);
  const dv = g.privateView(st, st.drawer);
  assert.equal(dv.choices.length, 3);
  for (const id of ids(3).filter(i => i !== st.drawer)) {
    const s = allText(g.privateView(st, id));
    for (const w of words) assert.ok(!s.includes(`"${w}"`), `choice ${w} leaked`);
    assert.equal(g.privateView(st, id).choices, undefined);
  }
  for (const w of words) assert.ok(!allText(g.publicView(st)).includes(`"${w}"`));
  st = startDraw(st, 2);
  const word = st.word;
  assert.equal(word, words[2]);
  const pub = g.publicView(st);
  assert.ok(!allText(pub).includes(word));
  assert.equal(pub.mask.length, word.length);
  assert.ok(pub.mask.every((c, i) => word[i] === ' ' ? c === ' ' : c === '_'));
  for (const id of ids(3).filter(i => i !== st.drawer)) {
    const pv = g.privateView(st, id);
    assert.ok(!allText(pv).includes(word)); assert.equal(pv.word, undefined);
  }
  assert.equal(g.privateView(st, st.drawer).word, word);
  assert.throws(() => act(st, st.drawer, { type: 'pick', index: 0 }), /already/);
});

test('only the drawer picks, draws; drawer cannot guess', () => {
  let st = g.create(ids(3), {});
  const other = ids(3).find(i => i !== st.drawer);
  assert.throws(() => act(st, other, { type: 'pick', index: 0 }), /drawer/);
  assert.throws(() => act(st, other, { type: 'guess', text: 'cat' }), /Wait/);
  st = startDraw(st);
  assert.throws(() => act(st, other, { type: 'draw', segs: [seg(1, 3)] }), /not drawing/);
  assert.throws(() => act(st, st.drawer, { type: 'guess', text: 'cat' }), /drawing/);
  assert.throws(() => act(st, 'zed', { type: 'guess', text: 'cat' }), /watching/);
});

test('correct guess: case, spaces and plural insensitive; later guesses score less; drawer scores', () => {
  let st = g.create(ids(3), { time: '80' });
  st = startDraw(st, 1);
  const word = st.word;
  const [a, b] = ids(3).filter(i => i !== st.drawer);
  const t0 = st.startAt;
  const real = Date.now;
  try {
    Date.now = () => t0 + 5000;
    st = act(st, a, { type: 'guess', text: ' ' + word.toUpperCase().replace(/ /g, '  ') + 's ' });
    Date.now = () => t0 + 60000;
    st = act(st, b, { type: 'guess', text: word });
  } finally { Date.now = real; }
  assert.ok(st.guessed[a].pts > st.guessed[b].pts);
  assert.ok(st.guessed[b].pts >= 100);
  assert.equal(st.scores[st.drawer], Math.round(st.guessed[a].pts * 0.4) + Math.round(st.guessed[b].pts * 0.4));
  assert.equal(st.phase, 'reveal');           // everyone guessed
  assert.equal(g.publicView(st).reveal.word, word);
});

test('correct guesses are hidden from others; near-miss is private', () => {
  let st = g.create(ids(4), {});
  st = startDraw(st, 0);
  const word = st.word;
  const [a, b] = ids(4).filter(i => i !== st.drawer);
  st = act(st, a, { type: 'guess', text: word });
  const v = g.publicView(st);
  assert.deepEqual(v.got, [a]);
  assert.ok(v.feed.some(f => f.pid === a && f.ok && f.text === undefined));
  assert.ok(!allText(v).includes(word));
  assert.ok(!allText(g.privateView(st, b)).includes(word));
  assert.equal(g.privateView(st, a).word, word);           // the finder may know
  assert.throws(() => act(st, a, { type: 'guess', text: 'again' }), /already/);
  const near = word.length >= 4 ? word.slice(0, -1) + (word.endsWith('x') ? 'z' : 'x') : null;
  if (near) {
    st = act(st, b, { type: 'guess', text: near });
    assert.ok(g.privateView(st, b).close);
    assert.equal(g.privateView(st, a).close, undefined);
    assert.equal(g.publicView(st).close, undefined);
  }
  assert.ok(g.oneOff('house', 'hause')); assert.ok(g.oneOff('house', 'hous')); assert.ok(g.oneOff('house', 'huose'));
  assert.ok(!g.oneOff('house', 'mouse2x')); assert.ok(!g.oneOff('cat', 'cut'));
});

test('hints appear at 50% and 75% of the time; time up ends the turn', () => {
  let st = g.create(ids(2), { time: '60' });
  st = act(st, st.drawer, { type: 'pick', index: 2 });
  const word = st.word, t0 = st.startAt;
  assert.equal(st.wakeAt, t0 + 30000);
  assert.equal(g.tick(st, t0 + 1000), st);
  st = g.tick(st, t0 + 30001);
  let m = g.publicView(st).mask;
  assert.equal(m.filter(c => c !== '_' && c !== ' ').length, 1);
  assert.equal(st.wakeAt, t0 + 45000);
  st = g.tick(st, t0 + 45001);
  m = g.publicView(st).mask;
  assert.equal(m.filter(c => c !== '_' && c !== ' ').length, word.replace(/ /g, '').length >= 5 ? 2 : 1);
  m.forEach((c, i) => { if (c !== '_') assert.equal(c, word[i]); });
  st = g.tick(st, t0 + 60001);
  assert.equal(st.phase, 'reveal');
  assert.equal(g.publicView(st).reveal.word, word);
});

test('stroke limits and batching', () => {
  let st = g.create(ids(2), {}); st = startDraw(st);
  const d = st.drawer;
  st = act(st, d, { type: 'draw', segs: [seg(1, 50, 2, 1)] });
  st = act(st, d, { type: 'draw', segs: [seg(1, 20, 2, 1)] });          // continues stroke 1
  assert.equal(st.strokes.length, 1); assert.equal(st.strokes[0].p.length, 140);
  const before = JSON.stringify(st);
  assert.throws(() => act(st, d, { type: 'draw', segs: [{ id: 2, c: 99, w: 0, p: [1, 2] }] }), /understood/);
  assert.throws(() => act(st, d, { type: 'draw', segs: [{ id: 2, c: 1, w: 5, p: [1, 2] }] }), /understood/);
  assert.throws(() => act(st, d, { type: 'draw', segs: [{ id: 2, c: 1, w: 0, p: ['x', 2] }] }), /understood/);
  assert.throws(() => act(st, d, { type: 'draw', segs: [] }), /Nothing/);
  assert.equal(JSON.stringify(st), before);                               // not mutated
  // out of range coordinates are clamped
  let s2 = act(st, d, { type: 'draw', segs: [{ id: 5, c: 1, w: 0, p: [-50, 99999, 3.6, 4.4] }] });
  assert.deepEqual(s2.strokes[1].p, [0, g.CANVAS_H, 4, 4]);
  // one request is capped in points
  const big = startDraw(g.create(ids(2), {}));
  const r = act(big, big.drawer, { type: 'draw', segs: [seg(1, 400), seg(2, 400)] });
  assert.equal(r.strokes.reduce((n, s) => n + s.p.length / 2, 0), g.MAX_BATCH_POINTS);
  assert.throws(() => act(big, big.drawer, { type: 'draw', segs: Array.from({ length: 30 }, (_, i) => seg(i, 1)) }), /Too much/);
  // total points cap
  let cap = big;
  for (let i = 0; i < 12; i++) { try { cap = act(cap, cap.drawer, { type: 'draw', segs: [seg(100 + i, 500)] }); } catch (e) { assert.match(e.message, /Out of ink/); } }
  assert.ok(cap.strokes.reduce((n, s) => n + s.p.length / 2, 0) <= g.MAX_POINTS);
  assert.throws(() => act(cap, cap.drawer, { type: 'draw', segs: [seg(999, 5)] }), /Out of ink/);
  const undone = act(cap, cap.drawer, { type: 'undo' });
  assert.equal(undone.strokes.length, cap.strokes.length - 1);
  assert.equal(act(cap, cap.drawer, { type: 'clear' }).strokes.length, 0);
  // request body size stays small: a full batch as JSON
  assert.ok(JSON.stringify({ type: 'draw', segs: [seg(1, 400), seg(2, 200)] }).length < 20000);
  // view stays small
  assert.ok(JSON.stringify(g.publicView(cap)).length < 40000);
});

test('turn order: everyone draws once per round; game ends with results', () => {
  for (const [n, rounds] of [[2, 1], [3, 2], [5, 1]]) {
    const p = ids(n);
    let st = g.create(p, { rounds: String(rounds) });
    const drawers = [];
    let guard = 0;
    while (!st.finished && guard++ < 200) {
      assert.equal(st.phase, 'pick');
      drawers.push(st.drawer);
      st = startDraw(st, guard % 3);
      const word = st.word;
      for (const id of p.filter(i => i !== st.drawer)) st = act(st, id, { type: 'guess', text: 'wrong ' + id });
      for (const id of p.filter(i => i !== st.drawer)) st = act(st, id, { type: 'guess', text: word });
      assert.equal(st.phase, 'reveal');
      st = g.tick(st, st.wakeAt);
    }
    assert.ok(st.finished);
    assert.equal(drawers.length, n * rounds);
    assert.deepEqual(drawers.slice(0, n), p);
    for (const id of p) assert.equal(drawers.filter(d => d === id).length, rounds);
    assert.equal(new Set(st.used).size, st.used.length);       // no repeated words
    const v = g.publicView(st);
    assert.equal(v.results.length, n); assert.ok(v.results.some(r => r.win));
    assert.throws(() => act(st, 'p1', { type: 'guess', text: 'x' }), /over/);
  }
});

test('pick timeout auto-picks the medium word; reveal moves on by itself', () => {
  let st = g.create(ids(2), {});
  const med = st.choices[1].word;
  assert.equal(g.tick(st, st.wakeAt - 1), st);
  st = g.tick(st, st.wakeAt);
  assert.equal(st.phase, 'draw'); assert.equal(st.word, med);
  st = g.tick(st, st.endsAt);
  assert.equal(st.phase, 'reveal');
  st = g.tick(st, st.wakeAt);
  assert.equal(st.phase, 'pick'); assert.equal(st.drawer, 'p2');
});

test('actions do not mutate previous state', () => {
  let st = g.create(ids(3), {});
  const snap = JSON.stringify(st);
  startDraw(st); assert.equal(JSON.stringify(st), snap);
  st = startDraw(st);
  const s2 = JSON.stringify(st);
  const other = ids(3).find(i => i !== st.drawer);
  act(st, other, { type: 'guess', text: 'nope' });
  act(st, other, { type: 'guess', text: st.word });
  act(st, st.drawer, { type: 'draw', segs: [seg(1, 10)] });
  g.tick(st, st.endsAt);
  assert.equal(JSON.stringify(st), s2);
});
