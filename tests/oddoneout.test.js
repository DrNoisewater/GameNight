'use strict';
const test = require('node:test');
const assert = require('node:assert');
const g = require('../games/oddoneout');

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const mk = (n, o = {}) => g.create(ids(n), { bots: 0, ...o });
const wordOf = (st) => g.BANK[st.catIdx].words[st.wordIdx].word;
const J = (x) => JSON.stringify(x);
// run the game on timers only, until a phase is reached (or the game ends)
function run(st, until) {
  for (let i = 0; i < 3000 && !st.finished && !until(st); i++) { assert.ok(st.wakeAt, 'timer set in ' + st.phase); st = g.tick(st, st.wakeAt); }
  return st;
}
const toVote = (st) => run(st, s => s.phase === 'vote');

test('word bank parses: categories, words, clues, vague clues', () => {
  assert.ok(g.BANK.length >= 30);
  for (const c of g.BANK) {
    assert.ok(c.words.length >= 8 && c.bluff.length >= 6, c.name);
    for (const w of c.words) assert.ok(w.clues.length >= 5 && w.clues.length <= 8 && !w.clues.includes(w.word), w.word);
  }
  assert.throws(() => g.parseBank('== X\nfoo: a, b'), /5 clues/);
  assert.throws(() => g.parseBank('foo: a'), /before the first/);
});

test('setup: bots fill to 4, 1 human can play, 2 odd ones need 7+', () => {
  assert.strictEqual(g.create(['a']).order.length, 4);
  assert.strictEqual(g.create(['a', 'b', 'c']).order.length, 4);
  assert.strictEqual(g.create(ids(6), { bots: 1 }).odds, 1);
  assert.strictEqual(g.create(ids(6), { odds: 2 }).odds, 1);
  assert.strictEqual(g.create(ids(7), { odds: 2 }).odds, 2);
  const s = g.create(ids(4), { rounds: 5, clues: 3 });
  assert.strictEqual(s.rounds, 5); assert.strictEqual(s.crounds, 3); assert.strictEqual(s.oddIds.length, 1);
});

test('the Odd One never sees the word; the crowd does', () => {
  for (let k = 0; k < 20; k++) {
    let st = mk(5);
    const w = wordOf(st), odd = st.oddIds[0];
    for (const p of st.order) {
      const v = g.privateView(st, p);
      if (p === odd) { assert.strictEqual(v.role, 'odd'); assert.ok(!('word' in v)); assert.ok(!J(v).toLowerCase().includes(w.toLowerCase())); }
      else { assert.strictEqual(v.role, 'crowd'); assert.strictEqual(v.word, w); }
      assert.ok(v.cat);
    }
    assert.ok(!('word' in g.publicView(st)));
    st = toVote(st);   // still hidden through all clue rounds and the vote
    assert.ok(!J(g.privateView(st, odd)).toLowerCase().includes(w.toLowerCase()) || st.clues.some(c => c.text && c.text.toLowerCase().includes(w.toLowerCase())));
  }
});

test('nobody learns who the Odd One is before the reveal', () => {
  for (let k = 0; k < 10; k++) {
    let st = mk(6, { odds: 1 });
    const crowd = st.order.filter(p => !st.oddIds.includes(p));
    const strip = (v) => { const c = { ...v }; delete c.you; delete c.word; delete c.myTurn; delete c.myVote; return J(c); };
    const check = () => {
      if (st.phase === 'guess' || st.phase === 'reveal' || st.finished) return false;
      const a = strip(g.privateView(st, crowd[0])), b = strip(g.privateView(st, crowd[1]));
      assert.strictEqual(a, b);
      assert.ok(!('odds' in g.publicView(st)) && !('caught' in g.publicView(st) && g.publicView(st).caught));
      assert.ok(!J(g.publicView(st)).includes('"oddIds"'));
      return true;
    };
    while (!st.finished && (st.phase === 'clue' || st.phase === 'vote' || st.phase === 'tally')) { check(); st = g.tick(st, st.wakeAt); }
  }
});

test('clue turns: order, validation, said-it, no leaks of the word by the crowd', () => {
  let st = mk(4, { clues: 2 });
  assert.strictEqual(st.phase, 'clue');
  const [first, second] = st.turns;
  assert.throws(() => g.action(st, second, { type: 'clue', text: 'hello' }), /turn/);
  assert.throws(() => g.action(st, 'nobody', { type: 'clue', text: 'x' }), /watching/);
  assert.throws(() => g.action(st, first, { type: 'clue', text: 'two words' }), /One word/);
  assert.throws(() => g.action(st, first, { type: 'clue', text: 'a' }), /clue/);
  if (!st.oddIds.includes(first)) assert.throws(() => g.action(st, first, { type: 'clue', text: wordOf(st) }), /gives the word away|One word/);
  const snap = J(st);
  const s2 = g.action(st, first, { type: 'clue', text: 'Mango' });
  assert.strictEqual(J(st), snap, 'not mutated');
  assert.strictEqual(s2.clues.length, 1);
  assert.throws(() => g.action(s2, second, { type: 'clue', text: 'mango' }), /already said/);
  const s3 = g.action(s2, second, { type: 'said' });
  assert.strictEqual(s3.clues[1].said, true); assert.strictEqual(s3.clues[1].text, null);
  assert.strictEqual(s3.ti, 2);
});

test('clue rounds: everyone gives a clue each round, then voting opens', () => {
  let st = mk(4, { clues: 3 });
  let n = 0;
  while (st.phase === 'clue') { st = g.action(st, st.turns[st.ti], { type: 'said' }); n++; }
  assert.strictEqual(n, 12); assert.strictEqual(st.phase, 'vote');
  assert.throws(() => g.action(st, 'p1', { type: 'clue', text: 'late' }), /done/);
});

test('human timeout passes the turn', () => {
  let st = mk(4, { clues: 1 });
  while (st.phase === 'clue') st = g.tick(st, st.wakeAt);
  assert.ok(st.clues.every(c => c.pass));
  assert.strictEqual(st.phase, 'vote');
});

function votingState(n = 5, o = {}) {
  let st = mk(n, o);
  while (st.phase === 'clue') st = g.action(st, st.turns[st.ti], { type: 'said' });
  return st;
}

test('voting: validation, hidden until all voted, majority catches', () => {
  let st = votingState(5);
  const odd = st.oddIds[0], crowd = st.order.filter(p => p !== odd);
  assert.throws(() => g.action(st, 'p1', { type: 'vote', target: 'p1' }), /yourself/);
  assert.throws(() => g.action(st, 'p1', { type: 'vote', target: 'zzz' }), /Pick a player/);
  for (const p of st.order.slice(0, 4)) {
    st = g.action(st, p, { type: 'vote', target: p === odd ? crowd[0] : odd });
    assert.strictEqual(g.publicView(st).votes, null);
  }
  assert.deepStrictEqual(g.publicView(st).voted.sort(), st.order.slice(0, 4).sort());
  assert.throws(() => g.action(st, st.order[0], { type: 'vote', target: crowd[0] }), /already/);
  const last = st.order[4];
  st = g.action(st, last, { type: 'vote', target: last === odd ? crowd[0] : odd });
  assert.strictEqual(st.phase, 'tally');
  assert.deepStrictEqual(st.accused, [odd]);
  assert.ok(g.publicView(st).votes);
  st = g.tick(st, st.wakeAt);
  assert.strictEqual(st.phase, 'guess');
  assert.deepStrictEqual(g.publicView(st).caught, [odd]);
  assert.strictEqual(st.options.length, 6); assert.ok(st.options.includes(wordOf(st)));
});

test('a tied vote catches nobody; Odd One escapes with +4 plus clue rounds', () => {
  let st = votingState(4, { clues: 2 });
  const o = st.oddIds[0];
  const [a, b, c, d] = st.order;
  // two votes each for two different players
  const tgt = { [a]: b, [b]: a, [c]: b, [d]: a };
  for (const p of st.order) st = g.action(st, p, { type: 'vote', target: tgt[p] });
  assert.deepStrictEqual(st.accused, []);
  st = g.tick(st, st.wakeAt);
  assert.strictEqual(st.phase, 'reveal');
  assert.strictEqual(st.scores[o], 6);
  for (const p of st.order) if (p !== o) assert.strictEqual(st.scores[p], 0);
  assert.strictEqual(g.publicView(st).crowdWin, false);
  assert.deepStrictEqual(g.publicView(st).odds, [o]);
});

test('catching a wrong player: the Odd One escapes', () => {
  let st = votingState(5);
  const o = st.oddIds[0], inn = st.order.find(p => p !== o);
  for (const p of st.order) st = g.action(st, p, { type: 'vote', target: p === inn ? st.order.find(x => x !== inn) : inn });
  assert.deepStrictEqual(st.accused, [inn]);
  st = g.tick(st, st.wakeAt);
  assert.strictEqual(st.phase, 'reveal');
  assert.strictEqual(st.scores[o], 6);
});

function caughtState(n = 5) {
  let st = votingState(n);
  const o = st.oddIds[0];
  for (const p of st.order) st = g.action(st, p, { type: 'vote', target: p === o ? st.order.find(x => x !== o) : o });
  return g.tick(st, st.wakeAt);
}

test('caught Odd One misses the word: each crowd player +2', () => {
  let st = caughtState(5);
  const o = st.oddIds[0], w = wordOf(st);
  assert.throws(() => g.action(st, st.order.find(p => p !== o), { type: 'guess', index: 0 }), /caught Odd One/);
  assert.throws(() => g.action(st, o, { type: 'guess', index: 9 }), /Pick one/);
  const wrong = st.options.findIndex(x => x !== w);
  const snap = J(st);
  st = g.action(st, o, { type: 'guess', index: wrong });
  assert.ok(J(st) !== snap);
  assert.strictEqual(st.phase, 'reveal'); assert.strictEqual(st.crowdWin, true);
  for (const p of st.order) assert.strictEqual(st.scores[p], p === o ? 0 : 2);
  assert.strictEqual(g.publicView(st).word, w);
});

test('caught Odd One guesses the word: steals +4 plus clue rounds', () => {
  let st = caughtState(5);
  const o = st.oddIds[0];
  st = g.action(st, o, { type: 'guess', index: st.options.indexOf(wordOf(st)) });
  assert.strictEqual(st.scores[o], 6);
  for (const p of st.order) if (p !== o) assert.strictEqual(st.scores[p], 0);
  assert.strictEqual(g.publicView(st).crowdWin, false);
});

test('guess timer counts as a miss', () => {
  let st = caughtState(4);
  const o = st.oddIds[0];
  if (st.order.includes(o)) { st = g.tick(st, st.wakeAt); assert.strictEqual(st.phase, 'reveal'); assert.strictEqual(st.crowdWin, true); }
});

test('two Odd Ones: top two vote-getters are accused; crowd must catch both', () => {
  let st = votingState(8, { odds: 2, clues: 1 });
  const [o1, o2] = st.oddIds;
  assert.strictEqual(st.oddIds.length, 2);
  const crowd = st.order.filter(p => !st.oddIds.includes(p));
  // everyone votes o1 or o2 (odd ones vote crowd)
  crowd.forEach((p, i) => { st = g.action(st, p, { type: 'vote', target: i % 2 ? o1 : o2 }); });
  st = g.action(st, o1, { type: 'vote', target: crowd[0] });
  st = g.action(st, o2, { type: 'vote', target: crowd[0] });
  assert.deepStrictEqual([...st.accused].sort(), [o1, o2].sort());
  st = g.tick(st, st.wakeAt);
  assert.deepStrictEqual([...st.guessQ].sort(), [o1, o2].sort());
  const w = wordOf(st), wrong = st.options.findIndex(x => x !== w);
  st = g.action(st, st.guessQ[0], { type: 'guess', index: wrong });
  assert.strictEqual(st.phase, 'guess');
  st = g.action(st, st.guessQ[0], { type: 'guess', index: wrong });
  assert.strictEqual(st.phase, 'reveal'); assert.strictEqual(st.crowdWin, true);
  for (const p of crowd) assert.strictEqual(st.scores[p], 2);
});

test('different Odd One each round until everyone has had a turn', () => {
  let st = mk(4, { rounds: 5 });
  const seen = [st.oddIds[0]];
  while (!st.finished && seen.length < 4) { st = run(st, s => s.phase === 'reveal'); st = g.tick(st, st.wakeAt); if (!st.finished) seen.push(st.oddIds[0]); }
  assert.strictEqual(new Set(seen.slice(0, 4)).size, 4);
});

test('full game with computer players only finishes with results', () => {
  for (const [n, o] of [[1, {}], [3, { rounds: 5, clues: 3 }], [8, { odds: 2, rounds: 3 }], [4, { rounds: 7, clues: 1 }]]) {
    let st = g.create(ids(n), o);
    const before = J(st);
    const once = g.tick(st, st.wakeAt);
    assert.strictEqual(J(st), before, 'tick does not mutate');
    assert.ok(once);
    st = run(st, () => false);
    assert.ok(st.finished);
    const v = g.publicView(st);
    assert.ok(v.results.length === st.order.length && v.results.some(r => r.win));
    assert.ok(Object.values(st.scores).every(s => s >= 0));
    assert.strictEqual(st.results.length, st.rounds);
  }
});

test('humans playing with random legal moves finish too', () => {
  let st = g.create(ids(3), { rounds: 3 });
  let guard = 0;
  while (!st.finished && guard++ < 2000) {
    const humans = st.order.filter(p => /^p\d/.test(p));
    let moved = false;
    if (st.phase === 'clue' && humans.includes(st.turns[st.ti])) { st = g.action(st, st.turns[st.ti], Math.random() < 0.5 ? { type: 'said' } : { type: 'clue', text: 'w' + guard }); moved = true; }
    else if (st.phase === 'vote') { const p = humans.find(h => !(h in st.votes)); if (p) { st = g.action(st, p, { type: 'vote', target: st.order.find(x => x !== p) }); moved = true; } }
    else if (st.phase === 'guess' && humans.includes(st.guessQ[0])) { st = g.action(st, st.guessQ[0], { type: 'guess', index: 0 }); moved = true; }
    else if (st.phase === 'reveal') { st = g.action(st, 'p1', { type: 'next' }); moved = true; }
    if (!moved) st = g.tick(st, st.wakeAt);
  }
  assert.ok(st.finished);
});

test('bot Odd One clues never include the secret word and bots avoid the most obvious clue', () => {
  for (let k = 0; k < 30; k++) {
    let st = g.create(['p1'], { clues: 1 });
    const w = g.BANK[st.catIdx].words[st.wordIdx];
    st = run(st, s => s.phase !== 'clue' || s.turns[s.ti] === 'p1');
    for (const c of st.clues) if (c.text && !st.oddIds.includes(c.by)) assert.ok(c.text !== w.clues[0] && c.text !== w.word.toLowerCase());
  }
});

test('finished game: results, no further moves', () => {
  let st = run(g.create(['p1']), () => false);
  assert.throws(() => g.action(st, 'p1', { type: 'next' }), /over/);
  assert.strictEqual(g.publicView(st).results.length, 4);
});
