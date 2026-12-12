'use strict';
// Word Hunt: Race mode (first to claim a word scores it) plus a classic-mode sanity check.
const test = require('node:test');
const assert = require('node:assert/strict');
const WH = require('../games/wordhunt');

const open = (st) => { const s = JSON.parse(JSON.stringify(st)); s.startsAt = 0; s.endsAt = Date.now() + 3600e3; s.wakeAt = s.endsAt; return s; };
const act = (st, pid, a) => WH.action(st, pid, a);
const word = (st, pid, w) => act(st, pid, { type: 'word', word: w });
function raceGame(seats = ['a', 'b', 'c']) {
  const st = open(WH.create(seats, { mode: 'race', size: 4 }));
  st.grid = ['Q', 'I', 'T', 'S', 'A', 'E', 'N', 'O', 'R', 'D', 'L', 'E', 'M', 'P', 'U', 'S'];
  st.all = WH.solve(st.grid, 4, st.minLen);
  return st;
}

test('race: setup defaults to Race and create honours the mode', () => {
  const mode = WH.setup.options.find(o => o.id === 'mode');
  assert.equal(mode.default, 'race');
  assert.deepEqual(mode.choices.map(c => c.value), ['race', 'classic']);
  assert.equal(WH.create(['a'], { mode: 'race' }).mode, 'race');
  assert.equal(WH.create(['a'], { mode: 'classic' }).mode, 'classic');
  assert.equal(WH.create(['a'], { mode: 'race', minlen: 2 }).minLen, 2);
});

test('race: the first claim wins and later players are told who has it', () => {
  let st = raceGame();
  st = word(st, 'a', 'quit');
  assert.equal(st.feedback.a.result, 'ok');
  assert.deepEqual(st.claims.map(c => [c.w, c.by]), [['quit', 'a']]);
  const n = word(st, 'b', 'quit');
  assert.equal(n.feedback.b.result, 'taken');
  assert.equal(n.feedback.b.by, 'a');
  assert.equal(n.claims.length, 1, 'no second claim');
  assert.equal(n.found.b.length, 0);
});

test('race: a duplicate by the same player is rejected, invalid words are not claimed', () => {
  let st = raceGame();
  st = word(st, 'a', 'quit');
  assert.equal(word(st, 'a', 'quit').feedback.a.result, 'dupe');
  assert.equal(word(st, 'b', 'zzzz').feedback.b.result, 'nopath');
  assert.equal(word(st, 'b', 'it').feedback.b.result, 'short');
  const bad = act(st, 'b', { type: 'word', path: [0, 1] }); // QUI is not in the dictionary
  assert.equal(bad.feedback.b.result, 'bad');
  assert.equal(act(st, 'b', { type: 'word', path: [4, 5, 6] }).feedback.b.result, 'bad', 'AEN is not a word');
  assert.equal(st.claims.length, 1);
});

test('race: points scale with word length and go to the claimer only', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9].map(WH.RACE_POINTS), [1, 1, 2, 3, 5, 8, 12, 12]);
  let st = raceGame();
  st = word(st, 'a', 'quit');   // 4 -> 2
  st = word(st, 'b', 'quits');  // 5 -> 3
  st = word(st, 'c', 'quit');   // taken
  st = word(st, 'c', 'tied');   // 4 -> 2
  const v = WH.publicView(st);
  assert.equal(v.mode, 'race');
  assert.deepEqual(v.live, { a: 2, b: 3, c: 2 });
  assert.equal(v.claims.length, 3);
  assert.ok(v.possible[5] >= 1 && v.possible[4] >= 1, 'per-length possible counts are published');
  assert.ok(!('all' in v), 'the answer list stays on the server');
});

test('race: a minimum length of 2 allows two-letter words', () => {
  let st = open(WH.create(['a', 'b'], { mode: 'race', size: 4, minlen: 2 }));
  st.grid = ['T', 'O', 'N', 'E', 'A', 'S', 'R', 'D', 'L', 'I', 'M', 'P', 'U', 'C', 'K', 'H'];
  st = word(st, 'a', 'to');
  assert.equal(st.feedback.a.result, 'ok'); assert.equal(st.feedback.a.points, 1);
  assert.equal(word(st, 'b', 'to').feedback.b.result, 'taken');
});

test('race: a full game ends on the timer and the scores add up', () => {
  const seats = ['a', 'b', 'c'];
  let st = open(WH.create(seats, { mode: 'race', size: 4, time: 120 }));
  const words = [...st.all];
  // players race over the same words; every word is claimed exactly once
  let i = 0;
  for (const w of words.slice(0, 30)) { for (const id of seats) { st = word(st, id, w); if (st.claims.some(c => c.w === w && c.by === id)) break; } i++; }
  assert.equal(st.claims.length, i);
  assert.equal(new Set(st.claims.map(c => c.w)).size, st.claims.length, 'every word claimed at most once');
  assert.equal(WH.tick(st, Date.now()), st, 'tick before the end changes nothing');
  st.endsAt = Date.now() - 1;
  const f = WH.tick(st, Date.now());
  assert.equal(f.finished, true);
  const v = WH.publicView(f);
  const total = f.claims.reduce((a, c) => a + c.pts, 0);
  assert.equal(Object.values(v.scores).reduce((a, b) => a + b, 0), total);
  for (const id of seats) assert.equal(v.breakdown[id].reduce((a, x) => a + x.pts, 0), v.scores[id]);
  assert.ok(v.breakdown.a.every(x => !x.shared));
  assert.equal(v.results[0].score, Math.max(...Object.values(v.scores)));
  assert.throws(() => word(f, 'a', words[40] || 'the'), /Time is up/);
});

test('race: the game also ends when everyone is done, and spectators are refused', () => {
  let st = open(WH.create(['a', 'b'], { mode: 'race' }));
  st = act(st, 'a', { type: 'done' }); assert.equal(st.finished, false);
  st = act(st, 'b', { type: 'done' }); assert.equal(st.finished, true);
  assert.throws(() => act(open(WH.create(['a'], { mode: 'race' })), 'zed', { type: 'word', word: 'the' }));
});

test('classic mode still cancels words found by more than one player', () => {
  let st = open(WH.create(['a', 'b'], { mode: 'classic', size: 4, shared: 'cancel' }));
  st.grid = ['T', 'H', 'E', 'S', 'A', 'N', 'O', 'W', 'R', 'D', 'L', 'E', 'M', 'P', 'U', 'S'];
  st.all = ['the', 'now'];
  st = word(st, 'a', 'the'); st = word(st, 'b', 'the');
  assert.equal(st.feedback.b.result, 'ok', 'classic lets both find it');
  st = word(st, 'a', 'now');
  st.endsAt = 1;
  const f = WH.tick(st, Date.now());
  assert.equal(f.scores.a, 1); assert.equal(f.scores.b, 0);
  assert.equal(WH.publicView(f).mode, 'classic');
  assert.ok(!('claims' in WH.publicView(f)));
});
