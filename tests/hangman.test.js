'use strict';
const test = require('node:test');
const assert = require('node:assert');
const g = require('../games/hangman');

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const act = (st, pid, a) => g.action(st, pid, a);
const throws = (fn, re) => assert.throws(fn, re);

function playOut(st, ids) {
  let guard = 0;
  while (!st.finished && guard++ < 3000) {
    if (st.phase === 'setup') { st = act(st, st.setter, { type: 'secret', word: 'Random Test', category: 'Test' }); continue; }
    if (st.phase === 'reveal') { st = g.tick(st, Date.now()); continue; }
    const guessers = ids.filter(i => i !== st.setter);
    const pid = st.mode === 'turns' ? st.turnPid : guessers[guessers.length - 1];
    const tried = [...st.guessed, ...st.wrong];
    const free = 'ETAOINSHRDLUCMWFGYPBVKJXQZ'.split('').filter(l => !tried.includes(l));
    st = act(st, pid, { type: 'letter', letter: free[Math.floor(Math.random() * free.length)] });
  }
  return st;
}

test('computer-picked game finishes (turns and race)', () => {
  for (const mode of ['turns', 'race']) {
    const p = ids(3);
    const st = playOut(g.create(p, { source: 'computer', mode, rounds: '3' }), p);
    assert.ok(st.finished);
    assert.equal(st.history.length, 3);
    const v = g.publicView(st);
    assert.ok(v.results.length === 3 && v.results.some(r => r.win));
  }
});

test('players-pick game: each player picks once and the secret stays hidden', () => {
  const p = ids(3);
  let st = g.create(p, { source: 'players', mode: 'turns' });
  assert.equal(st.phase, 'setup'); assert.equal(st.rounds, 3);
  assert.equal(g.privateView(st, 'p2').secret, undefined);
  throws(() => act(st, 'p2', { type: 'secret', word: 'hello' }), /Only the word-picker/);
  st = act(st, 'p1', { type: 'secret', word: 'Hot Cocoa', category: 'Drinks' });
  assert.equal(g.privateView(st, 'p1').secret, 'HOT COCOA');
  assert.equal(g.privateView(st, 'p2').secret, undefined);
  assert.ok(!JSON.stringify(g.publicView(st)).includes('COCOA'));
  assert.ok(g.publicView(st).slots.every(s => s.sep || s.c === ''));
  const done = playOut(st, p);
  assert.ok(done.finished); assert.equal(done.history.length, 3);
});

test('letters, turns, lives and solving', () => {
  let st = g.create(['a', 'b'], { source: 'computer', mode: 'turns' });
  st.secret = 'KITE'; st.category = 'Toys'; st.turnPid = 'a';
  throws(() => act(st, 'b', { type: 'letter', letter: 'K' }), /not your turn/);
  st = act(st, 'a', { type: 'letter', letter: 'K' });
  assert.equal(st.turnPid, 'a', 'a hit keeps the turn');
  assert.equal(st.scores.a, 1);
  throws(() => act(st, 'a', { type: 'letter', letter: 'K' }), /already/);
  st = act(st, 'a', { type: 'letter', letter: 'Z' });
  assert.equal(st.lives, g.MAX_LIVES - 1); assert.equal(st.turnPid, 'b');
  st = act(st, 'b', { type: 'solve', word: 'kite!' });
  assert.equal(st.phase, 'reveal'); assert.equal(st.outcome, 'won'); assert.equal(st.solver, 'b');
  assert.equal(st.scores.b, 3 + 3);
});

test('seven wrong guesses lose the round; a wrong solve costs a rope', () => {
  let st = g.create(['a'], { source: 'computer', mode: 'race' });
  st.secret = 'KITE';
  st = act(st, 'a', { type: 'solve', word: 'kiss' });
  assert.equal(st.lives, g.MAX_LIVES - 1);
  for (const l of 'ZQXJVB') st = act(st, 'a', { type: 'letter', letter: l });
  assert.equal(st.phase, 'reveal'); assert.equal(st.outcome, 'lost');
  assert.equal(g.publicView(st).revealWord, 'KITE');
});

test('setter cannot guess; input validation', () => {
  let st = g.create(['a', 'b'], { source: 'players' });
  throws(() => act(st, st.setter, { type: 'secret', word: '12' }), /3 to 28/);
  st = act(st, st.setter, { type: 'secret', word: 'sun', category: 'x' });
  throws(() => act(st, 'a', { type: 'letter', letter: 'S' }), /picked/);
  throws(() => act(st, 'nobody', { type: 'letter', letter: 'S' }), /watching/);
});
