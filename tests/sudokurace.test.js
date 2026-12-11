// Sudoku Race + sudoku library tests. Run with: node --test tests/sudokurace.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sudoku = require('../lib/sudoku');
const SR = require('../games/sudokurace');

const open = (st) => { const s = JSON.parse(JSON.stringify(st)); s.startsAt = 0; s.endsAt = Date.now() + 3600e3; s.wakeAt = s.endsAt; return s; };
const empties = (st) => st.puzzle.map((d, i) => d ? -1 : i).filter(i => i >= 0);
const valid = (g) => {
  const ok = (cells) => new Set(cells.map(i => g[i])).size === 9 && cells.every(i => g[i] >= 1 && g[i] <= 9);
  for (let k = 0; k < 9; k++) {
    if (!ok(Array.from({ length: 9 }, (_, i) => k * 9 + i))) return false;
    if (!ok(Array.from({ length: 9 }, (_, i) => i * 9 + k))) return false;
    const r = Math.floor(k / 3) * 3, c = (k % 3) * 3;
    if (!ok(Array.from({ length: 9 }, (_, i) => (r + Math.floor(i / 3)) * 9 + c + (i % 3)))) return false;
  }
  return true;
};

test('sudoku: generator gives a unique, valid, fast puzzle at every difficulty', () => {
  const clues = {};
  for (const d of ['easy', 'medium', 'hard']) {
    let worst = 0, c = 0;
    for (let i = 0; i < 10; i++) {
      const t = Date.now(); const { puzzle, solution } = sudoku.generate(d); worst = Math.max(worst, Date.now() - t);
      assert.ok(valid(solution)); assert.equal(sudoku.solve(puzzle, 2).count, 1);
      puzzle.forEach((x, k) => x && assert.equal(x, solution[k]));
      c += puzzle.filter(Boolean).length;
    }
    assert.ok(worst < 300, `${d} took ${worst}ms`);
    clues[d] = c / 10;
  }
  assert.ok(clues.easy > clues.medium && clues.medium > clues.hard);
});

test('sudoku race: views hide the solution; TV never gets digits', () => {
  const st = open(SR.create(['a', 'b'], {}));
  const pub = JSON.stringify(SR.publicView(st));
  assert.ok(!pub.includes('"solution"') && !pub.includes('"puzzle"') && !pub.includes('"grid"'));
  assert.equal(SR.publicView(st).givens.length, 81);
  const priv = SR.privateView(st, 'a');
  assert.ok(priv.puzzle && priv.grid && !priv.solution);
  assert.ok(!SR.privateView(st, 'zz').puzzle, 'spectators get no grid');
});

test('sudoku race: immediate mode locks a wrong square for 5s, correct entries stick', () => {
  const st = open(SR.create(['a', 'b'], { mode: 'now' }));
  const [c] = empties(st), right = st.solution[c], wrong = right % 9 + 1;
  let n = SR.action(st, 'a', { type: 'set', cell: c, digit: wrong });
  assert.equal(n.feedback.a.result, 'wrong'); assert.equal(n.grids.a[c], 0);
  assert.ok(n.locks.a[c] > Date.now() + 4000);
  n = SR.action(n, 'a', { type: 'set', cell: c, digit: right });
  assert.equal(n.feedback.a.result, 'locked');
  n.locks.a[c] = Date.now() - 1;
  n = SR.action(n, 'a', { type: 'set', cell: c, digit: right });
  assert.equal(n.grids.a[c], right); assert.equal(SR.publicView(n).progress.a, 1); assert.equal(SR.publicView(n).progress.b, 0);
  assert.deepEqual(SR.publicView(n).fills[c], [0]);
  assert.equal(SR.action(n, 'a', { type: 'erase', cell: c }).feedback.a.result, 'kept');
  const given = st.puzzle.findIndex(Boolean);
  assert.equal(SR.action(st, 'a', { type: 'set', cell: given, digit: 1 }).feedback.a.result, 'given');
  assert.throws(() => SR.action(st, 'a', { type: 'check' }), /their own/);
  assert.throws(() => SR.action(st, 'zz', { type: 'set', cell: c, digit: 1 }), /watching/);
  assert.throws(() => SR.action(st, 'a', { type: 'set', cell: 99, digit: 1 }), /square/);
});

test('sudoku race: check mode stores mistakes and reports them only on check', () => {
  const st = open(SR.create(['a'], { mode: 'check', ending: 'all' }));
  const [c] = empties(st), wrong = st.solution[c] % 9 + 1;
  let n = SR.action(st, 'a', { type: 'set', cell: c, digit: wrong });
  assert.equal(n.grids.a[c], wrong); assert.deepEqual(SR.privateView(n, 'a').wrong, []);
  n = SR.action(n, 'a', { type: 'check' });
  assert.deepEqual(SR.privateView(n, 'a').wrong, [c]);
  assert.throws(() => SR.action(n, 'a', { type: 'check' }), /Wait/);
  n = SR.action(n, 'a', { type: 'erase', cell: c });
  assert.equal(n.grids.a[c], 0); assert.deepEqual(n.checks.a.wrong, []);
});

test('sudoku race: full game, finishing order and first-finisher ending', () => {
  for (const ending of ['first', 'all']) {
    for (const mode of ['now', 'check']) {
      let st = open(SR.create(['a', 'b', 'c'], { ending, mode, difficulty: 'easy' }));
      const cells = empties(st);
      const fill = (s, pid) => { for (const c of cells) { if (s.finished || s.finishedAt[pid] != null) break; s = SR.action(s, pid, { type: 'set', cell: c, digit: st.solution[c] }); } return s; };
      // c fills half, then b finishes, then a finishes
      for (const c of cells.slice(0, 20)) st = SR.action(st, 'c', { type: 'set', cell: c, digit: st.solution[c] });
      st = fill(st, 'b');
      assert.equal(st.finishedAt.b != null, true);
      if (ending === 'first') {
        assert.ok(st.finished); assert.throws(() => SR.action(st, 'a', { type: 'set', cell: cells[0], digit: 1 }), /over/);
      } else {
        assert.ok(!st.finished); assert.throws(() => SR.action(st, 'b', { type: 'set', cell: cells[0], digit: 1 }), /already/);
        st.finishedAt.b -= 1000; st = fill(st, 'a'); assert.ok(!st.finished);
        st = fill(st, 'c'); assert.ok(st.finished);
      }
      const v = SR.publicView(st);
      assert.equal(v.results[0].id, 'b'); assert.ok(v.results[0].win); assert.equal(v.results.filter(r => r.win).length, 1);
      if (ending === 'first') assert.deepEqual(v.results.map(r => r.id), ['b', 'c', 'a']);
      assert.ok(SR.privateView(st, 'a').solution, 'solution revealed after the end');
    }
  }
});

test('sudoku race: time limit ends the game ranked by progress', () => {
  let st = open(SR.create(['a', 'b'], {}));
  const cells = empties(st);
  for (const c of cells.slice(0, 3)) st = SR.action(st, 'b', { type: 'set', cell: c, digit: st.solution[c] });
  assert.equal(SR.tick(st, Date.now()), st, 'not yet');
  const s = JSON.parse(JSON.stringify(st)); s.endsAt = Date.now() - 100;
  const done = SR.tick(s, Date.now());
  assert.ok(done.finished); const v = SR.publicView(done);
  assert.deepEqual(v.results.map(r => r.id), ['b', 'a']); assert.ok(!v.results[0].win); assert.equal(v.resultTitle, 'Time’s up!');
});

test('sudoku race: random legal moves finish a game', () => {
  let st = open(SR.create(['a', 'b'], { mode: 'check', ending: 'all' }));
  const cells = empties(st); let guard = 0;
  while (!st.finished && guard++ < 5000) {
    const pid = st.order[guard % 2];
    if (st.finishedAt[pid] != null) continue;
    const c = cells[Math.floor(Math.random() * cells.length)];
    const d = Math.random() < 0.3 ? 1 + Math.floor(Math.random() * 9) : st.solution[c];
    st = SR.action(st, pid, { type: 'set', cell: c, digit: d });
    if (st.grids[pid].every(Boolean) && !st.finishedAt[pid]) for (const k of cells) if (st.grids[pid][k] !== st.solution[k]) st = SR.action(st, pid, { type: 'set', cell: k, digit: st.solution[k] });
  }
  assert.ok(st.finished);
});
