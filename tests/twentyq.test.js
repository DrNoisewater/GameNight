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
  let st = g.create(['a']);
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
    let st = g.create(['a']);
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
