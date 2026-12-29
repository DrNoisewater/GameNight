'use strict';
const test = require('node:test');
const assert = require('node:assert');
const g = require('../games/twentyq');

const act = (st, pid, a) => g.action(st, pid, a);

test('bank has 300+ original things with no duplicates', () => {
  assert.ok(g.POOL.length >= 300);
  assert.equal(new Set(g.POOL.map(p => p.thing)).size, g.POOL.length);
});

test('full random game: every player is answerer once and it finishes', () => {
  const ids = ['a', 'b', 'c'];
  let st = g.create(ids), guard = 0, answerers = [];
  while (!st.finished && guard++ < 5000) {
    if (st.phase === 'pick') { answerers.push(st.answerer); st = act(st, st.answerer, { type: 'pick', index: 0 }); continue; }
    if (st.phase === 'reveal') { st = g.tick(st, Date.now()); continue; }
    const asker = ids.find(i => i !== st.answerer && !st.finalDone.includes(i));
    const r = Math.random();
    if (st.used < g.MAX_Q && r < 0.85) {
      st = act(st, asker, { type: 'ask', text: 'Is it big?' });
      st = act(st, st.answerer, { type: 'answer', ans: ['yes', 'no', 'sometimes', 'unknown'][Math.floor(Math.random() * 4)], qid: st.pending[0].id });
    } else {
      st = act(st, asker, { type: 'guess', text: 'a thing' });
      st = act(st, st.answerer, { type: 'judge', gid: st.guesses[0].id, ok: Math.random() < 0.15 });
    }
  }
  assert.ok(st.finished);
  assert.deepEqual(answerers, ids);
  const v = g.publicView(st);
  assert.equal(v.results.length, 3);
});

test('secret stays private until the reveal', () => {
  let st = g.create(['a', 'b']);
  st = act(st, 'a', { type: 'pick', custom: 'Purple Giraffe' });
  assert.equal(g.privateView(st, 'a').secret, 'Purple Giraffe');
  assert.equal(g.privateView(st, 'b').secret, undefined);
  assert.ok(!JSON.stringify(g.publicView(st)).includes('Purple'));
  assert.ok(!JSON.stringify(g.privateView(st, 'b')).includes('Purple'));
  assert.equal(g.privateView(st, 'b').offer, undefined);
  st = act(st, 'b', { type: 'guess', text: 'purple giraffe' });
  st = act(st, 'a', { type: 'judge', gid: st.guesses[0].id, ok: true });
  assert.equal(g.publicView(st).thing, 'Purple Giraffe');
  assert.equal(st.scores.b, 21);
});

test('unknown does not count; wrong guess costs a question; role checks', () => {
  let st = g.create(['a', 'b']);
  assert.throws(() => act(st, 'b', { type: 'ask', text: 'Is it red?' }), /still choosing/);
  st = act(st, 'a', { type: 'pick', index: 1 });
  assert.throws(() => act(st, 'a', { type: 'ask', text: 'Is it red?' }), /answering/);
  st = act(st, 'b', { type: 'ask', text: 'Is it red?' });
  assert.throws(() => act(st, 'b', { type: 'answer', ans: 'yes', qid: 1 }), /Only the answerer/);
  st = act(st, 'a', { type: 'answer', ans: 'unknown', qid: st.pending[0].id });
  assert.equal(st.used, 0);
  st = act(st, 'a', { type: 'answer', ans: 'yes' });
  assert.equal(st.used, 1);
  st = act(st, 'b', { type: 'guess', text: 'hat' });
  st = act(st, 'a', { type: 'judge', gid: st.guesses[0].id, ok: false });
  assert.equal(st.used, 2);
});

test('20 used: one last guess each, then stumped', () => {
  let st = g.create(['a', 'b', 'c']);
  st = act(st, 'a', { type: 'pick', index: 0 });
  for (let i = 0; i < 20; i++) st = act(st, 'a', { type: 'answer', ans: 'no' });
  assert.throws(() => act(st, 'a', { type: 'answer', ans: 'no' }), /used/);
  assert.throws(() => act(st, 'b', { type: 'ask', text: 'One more?' }), /guess/);
  for (const p of ['b', 'c']) { st = act(st, p, { type: 'guess', text: 'x1' }); st = act(st, 'a', { type: 'judge', gid: st.guesses[0].id, ok: false }); }
  assert.equal(st.phase, 'reveal'); assert.equal(st.outcome, 'stumped'); assert.equal(st.scores.a, 8);
});

test('solo: computer picks a thing and answers trait questions exactly', () => {
  const traits = require('../lib/twentyq-traits');
  let st = g.create(['a'], { solo: 'you' });
  assert.equal(st.phase, 'ask'); assert.equal(st.bots.length, 1);
  assert.equal(g.publicView(st).thing, null);
  assert.equal(g.privateView(st, 'a').secret, undefined);
  assert.throws(() => g.action(st, 'a', { type: 'ask', text: 'Is it red?' }), /list/);
  const item = { cat: st.cat, thing: st.thing }, tv = traits.traitsOf(item);
  st = g.action(st, 'a', { type: 'ask', trait: 'animal' });
  assert.equal(st.log[0].ans, tv.animal === 1 ? 'yes' : tv.animal === 0 ? 'no' : 'sometimes');
  assert.throws(() => g.action(st, 'a', { type: 'ask', trait: 'animal' }), /already/);
  const thing = st.thing;
  const wrong = g.action(st, 'a', { type: 'guess', text: 'zzz not it' });
  assert.equal(wrong.used, 2); assert.equal(wrong.phase, 'ask');
  const win = g.action(st, 'a', { type: 'guess', text: thing.toUpperCase() });
  assert.equal(win.outcome, 'guessed');
  assert.equal(g.tick(win, Date.now()).finished, true);
});

test('solo: 20 questions then one last guess, a full random game ends', () => {
  for (let k = 0; k < 20; k++) {
    let st = g.create(['a'], { solo: 'you' });
    const ids = g.publicView(st).traits.map(t => t.id);
    let guard = 0;
    while (!st.finished && guard++ < 100) {
      if (st.phase === 'reveal') { st = g.tick(st, Date.now()); continue; }
      if (st.used < g.MAX_Q && Math.random() < 0.9) { const free = ids.filter(i => !st.asked.includes(i)); st = g.action(st, 'a', { type: 'ask', trait: free[0] || 'animal' }); if (!free.length) break; }
      else st = g.action(st, 'a', { type: 'guess', text: 'definitely wrong' });
    }
    assert.ok(st.finished || st.phase === 'reveal');
  }
});

test('every bank item has trait answers for every question', () => {
  const traits = require('../lib/twentyq-traits');
  for (const p of g.POOL) { const t = traits.traitsOf(p); for (const tr of traits.TRAITS) assert.ok([0, 1, 2].includes(t[tr.id]), `${p.thing}:${tr.id}`); }
});

test('extra questions only name things in the bank', () => {
  const { MORE } = require('../lib/twentyq-more');
  const names = new Set(g.POOL.map(p => p.thing)), cats = new Set(g.POOL.map(p => p.cat));
  const bad = [];
  for (const m of MORE) for (const k of ['yes', 'some']) for (const n of (m[k] || '').split(',').filter(Boolean)) {
    if (!(n[0] === '@' ? cats.has(n.slice(1)) : names.has(n))) bad.push(`${m.id}: ${n}`);
  }
  assert.deepEqual(bad, []);
  assert.ok(require('../lib/twentyq-traits').TRAITS.length >= 70);
});

test('computer guesses: plays 3 rounds and finds a bank thing from honest answers', () => {
  const ai = require('../lib/twentyq-ai');
  let st = g.create(['me'], { solo: 'cpu' });
  assert.equal(st.phase, 'think');
  assert.equal(st.answerer, 'me');
  assert.throws(() => act(st, 'me', { type: 'answer', ans: 'yes' }), /Not now/);
  const targets = ['penguin', 'toaster', 'astronaut'].map(t => g.POOL.find(p => p.thing === t));
  for (const target of targets) {
    st = act(st, 'me', { type: 'ready' });
    let guard = 0;
    while (st.phase === 'ask' && guard++ < 40) {
      const cq = st.cq;
      let ans;
      if (cq.kind === 'guess') ans = cq.thing === target.thing ? 'yes' : 'no';
      else { const x = ai.valueOf(target, cq.id); ans = x === 1 ? 'yes' : x === 0 ? 'no' : 'sometimes'; }
      st = act(st, 'me', { type: 'answer', ans });
    }
    assert.equal(st.outcome, 'guessed', target.thing);
    assert.equal(g.publicView(st).thing, target.thing);
    st = act(st, 'me', { type: 'next' });
  }
  assert.ok(st.finished);
  assert.equal(g.publicView(st).results.length, 2);
});

test('computer guesses: stumped after 20 plus a last guess, then you tell it', () => {
  let st = g.create(['me'], { solo: 'cpu' });
  st = act(st, 'me', { type: 'ready' });
  let guard = 0;
  while (st.phase === 'ask' && guard++ < 80) st = act(st, 'me', { type: 'answer', ans: st.cq.kind === 'guess' ? 'no' : 'sometimes' });
  assert.equal(st.outcome, 'stumped');
  assert.equal(st.used, g.MAX_Q);
  assert.equal(st.scores.me, 8);
  st = act(st, 'me', { type: 'tell', text: 'my grandma\'s teapot' });
  assert.equal(g.publicView(st).thing, "my grandma's teapot");
});

test('solo: a typed guess counts with "a"/"the", plurals or capitals', () => {
  const st = g.create(['a'], { solo: 'you' });
  for (const t of [`a ${st.thing}`, `The ${st.thing}s`, st.thing.toUpperCase()]) assert.equal(act(st, 'a', { type: 'guess', text: t }).outcome, 'guessed', t);
  const miss = act(st, 'a', { type: 'guess', text: 'definitely not it' });
  assert.equal(miss.outcome, null); assert.equal(miss.used, 1);
});
