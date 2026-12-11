'use strict';
const test = require('node:test');
const assert = require('node:assert');
const g = require('../games/guessface');
const act = (st, pid, a) => g.action(st, pid, a);

test('24 distinct faces; every quick trait splits the set', () => {
  assert.equal(g.FACES.length, 24);
  assert.equal(new Set(g.FACES.map(f => JSON.stringify({ ...f, bg: 0, name: 0 }))).size, 24);
  for (const t of g.TRAITS) { const n = g.FACES.filter(t.fn).length; assert.ok(n >= 3 && n <= 20, `${t.id}:${n}`); }
});

test('random full game finishes; secrets hidden until the end', () => {
  for (let k = 0; k < 20; k++) {
    let st = g.create(['a', 'b']), guard = 0;
    const [x, y] = st.order;
    assert.notEqual(st.secret[x], st.secret[y]);
    assert.equal(g.privateView(st, 'a').secret, st.secret.a);
    assert.equal(g.publicView(st).secrets, undefined);
    assert.ok(!('secret' in g.publicView(st)));
    assert.equal(g.privateView(st, 'b').secret, st.secret.b);
    while (!st.finished && guard++ < 200) {
      const p = st.order[st.turn], o = p === 'a' ? 'b' : 'a', r = Math.random();
      if (r < 0.4) st = act(st, p, { type: 'quick', trait: g.TRAITS[Math.floor(Math.random() * g.TRAITS.length)].id });
      else if (r < 0.7) { st = act(st, p, { type: 'ask', text: 'Is it nice?' }); st = act(st, o, { type: 'answer', ans: 'yes' }); }
      else if (r < 0.75) st = act(st, p, { type: 'guess', face: Math.floor(Math.random() * 24) });
      else st = act(st, p, { type: 'flip', down: Array.from({ length: 24 }, () => Math.random() < 0.3) });
    }
    assert.ok(st.finished);
    const v = g.publicView(st);
    assert.ok(v.secrets && v.results.filter(r => r.win).length === 1);
  }
});

test('quick questions are answered honestly; turn rules', () => {
  let st = g.create(['a', 'b']);
  const p = st.order[0], o = st.order[1];
  assert.throws(() => act(st, o, { type: 'quick', trait: 'glasses' }), /not your turn/);
  st = act(st, p, { type: 'quick', trait: 'glasses' });
  assert.equal(st.log[0].ans, g.FACES[st.secret[o]].glasses !== 'none' ? 'yes' : 'no');
  assert.equal(st.order[st.turn], o);
  st = act(st, o, { type: 'ask', text: 'Do they look happy?' });
  assert.throws(() => act(st, o, { type: 'answer', ans: 'yes' }), /rival/);
  assert.throws(() => act(st, o, { type: 'guess', face: 1 }), /Waiting/);
  st = act(st, p, { type: 'answer', ans: 'no' });
  assert.equal(st.order[st.turn], p);
});

test('right guess wins, wrong guess loses', () => {
  let st = g.create(['a', 'b']); const p = st.order[0], o = st.order[1];
  const w = act(st, p, { type: 'guess', face: st.secret[o] });
  assert.equal(w.winner, p);
  const l = act(st, p, { type: 'guess', face: (st.secret[o] + 1) % 24 });
  assert.equal(l.winner, o);
  assert.throws(() => act(w, o, { type: 'quick', trait: 'hat' }), /over/);
});

test('solo: the computer asks quick questions and eventually guesses', () => {
  for (let k = 0; k < 10; k++) {
    let st = g.create(['a']), guard = 0;
    assert.equal(st.order.length, 2); assert.ok(st.bots.length === 1);
    while (!st.finished && guard++ < 100) {
      const p = st.order[st.turn];
      if (p === 'a') {
        assert.throws(() => act(st, 'a', { type: 'ask', text: 'Is it nice?' }), /human/);
        st = act(st, 'a', { type: 'quick', trait: g.TRAITS[guard % g.TRAITS.length].id });
      } else {
        assert.ok(st.wakeAt);
        st = g.tick(st, Date.now());
      }
    }
    assert.ok(st.finished, 'computer should finish within 100 steps');
    assert.ok(g.publicView(st).secrets);
  }
});
