'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../games/memory');

function board(seats = ['a', 'b']) {
  const st = M.create(seats, { size: '4x4', bots: 0 });
  st.order = seats; st.turn = 0;
  st.layout = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7];
  return st;
}
const flip = (st, pid, cell) => M.action(st, pid, { type: 'flip', cell });

test('metadata and sizes', () => {
  assert.equal(M.id, 'memory'); assert.equal(M.category, 'cards');
  for (const [s, n] of [['4x4', 16], ['6x4', 24], ['6x5', 30], ['6x6', 36]]) {
    const st = M.create(['a'], { size: s });
    assert.equal(st.layout.length, n);
    const counts = {}; st.layout.forEach(v => { counts[v] = (counts[v] || 0) + 1; });
    assert.ok(Object.values(counts).every(c => c === 2) && Object.keys(counts).length === n / 2);
  }
  assert.equal(M.create(['a'], {}).order.length, 2, 'solo player gets a computer opponent by default');
});

test('the public view never reveals face-down cards', () => {
  let st = board();
  assert.ok(M.publicView(st).cells.every(c => c === null));
  st = flip(st, 'a', 3);
  const v = M.publicView(st);
  assert.equal(v.cells[3], 1); assert.equal(v.cells.filter(c => c !== null).length, 1);
  assert.equal(JSON.stringify(v).includes('layout'), false);
});

test('turn rules', () => {
  const st = board();
  assert.throws(() => flip(st, 'b', 0), /not your turn/);
  assert.throws(() => flip(st, 'a', 99), /grid/);
  const s1 = flip(st, 'a', 0);
  assert.throws(() => flip(s1, 'a', 0), /face up/);
  assert.equal(st.flipped.length, 0, 'no mutation');
});

test('a match is kept and the same player goes again', () => {
  let st = board();
  st = flip(st, 'a', 0); st = flip(st, 'a', 1);
  assert.equal(st.phase, 'show');
  assert.throws(() => flip(st, 'a', 2), /turn back/);
  st = M.tick(st);
  assert.equal(st.scores.a, 1); assert.equal(st.order[st.turn], 'a'); assert.equal(st.phase, 'pick');
  assert.equal(M.publicView(st).owner[0], 'a');
  assert.throws(() => flip(st, 'a', 0), /taken/);
});

test('a miss flips back and passes the turn', () => {
  let st = board();
  st = flip(st, 'a', 0); st = flip(st, 'a', 2);
  st = M.tick(st);
  assert.equal(st.scores.a, 0); assert.equal(st.order[st.turn], 'b');
  assert.ok(M.publicView(st).cells.every(c => c === null));
});

test('finishing: most pairs wins, ties share', () => {
  let st = board();
  for (let p = 0; p < 8; p++) { st = flip(st, 'a', 2 * p); st = flip(st, 'a', 2 * p + 1); st = M.tick(st); }
  assert.equal(st.finished, true);
  const v = M.publicView(st);
  assert.equal(v.results[0].id, 'a'); assert.equal(v.results[0].score, 8); assert.ok(v.results[0].win && !v.results[1].win);
});

test('a stalled human forfeits the turn on tick', () => {
  let st = board();
  st = flip(st, 'a', 0);
  st = M.tick(st);
  assert.equal(st.order[st.turn], 'b'); assert.deepEqual(st.flipped, []);
});

test('full games with a human acting randomly and computer players finish', () => {
  for (let g = 0; g < 40; g++) {
    const size = ['4x4', '6x4', '6x5', '6x6'][g % 4], level = ['easy', 'normal', 'hard'][g % 3];
    let st = M.create(['a'], { size, cpu: level, bots: 1 + (g % 3), theme: 'shapes' });
    let guard = 0;
    while (!st.finished && guard++ < 5000) {
      const cur = st.order[st.turn];
      if (st.phase === 'pick' && cur === 'a') {
        const hid = st.matched.map((m, i) => (m == null && !st.flipped.includes(i) ? i : -1)).filter(i => i >= 0);
        st = flip(st, 'a', hid[Math.floor(Math.random() * hid.length)]);
      } else st = M.tick(st);
    }
    assert.ok(st.finished);
    assert.equal(st.order.reduce((s, id) => s + st.scores[id], 0), st.layout.length / 2);
  }
});

test('sharp computers beat forgetful ones', () => {
  let sharp = 0, dull = 0;
  for (let g = 0; g < 40; g++) {
    let st = M.create(['a'], { size: '6x6', bots: 0, cpu: 'hard' });
    st = JSON.parse(JSON.stringify(st).replace(/"a"/g, '"cpu1"'));
    let st2 = M.create(['a'], { size: '6x6', bots: 0, cpu: 'easy' });
    st2 = JSON.parse(JSON.stringify(st2).replace(/"a"/g, '"cpu1"'));
    let n = 0; while (!st.finished && n++ < 3000) st = M.tick(st); sharp += st.tries.cpu1;
    n = 0; while (!st2.finished && n++ < 3000) st2 = M.tick(st2); dull += st2.tries.cpu1;
  }
  assert.ok(sharp < dull, `sharp ${sharp} < forgetful ${dull}`);
});
