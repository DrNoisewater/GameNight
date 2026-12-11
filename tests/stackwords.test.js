'use strict';
const test = require('node:test');
const assert = require('node:assert');
const g = require('../games/stackwords');
const dict = require('../lib/dict');

const rackOf = (st, pid, letters) => { // give pid a rack with these letters
  st.racks[pid] = letters.split('').map((l, i) => ({ id: 900 + i, l }));
};
const place = (st, pid, word, r, c, dir) => word.split('').map((_, i) => ({ r: dir === 'h' ? r : r + i, c: dir === 'h' ? c + i : c, id: 900 + i }));

test('first word, stacking and scoring by height', () => {
  let st = g.create(['a', 'b']);
  rackOf(st, 'a', 'CATXXXX');
  assert.throws(() => g.action(st, 'a', { type: 'play', placements: place(st, 'a', 'CAT', 0, 0, 'h') }), /star/);
  st = g.action(st, 'a', { type: 'play', placements: place(st, 'a', 'CAT', 5, 4, 'h') });
  assert.equal(st.scores.a, 3);
  rackOf(st, 'b', 'OXXXXXX');
  // stack O on A: COT (heights 1,2,1 = 4)
  st = g.action(st, 'b', { type: 'play', placements: [{ r: 5, c: 5, id: 900 }] });
  assert.equal(st.scores.b, 4);
  assert.equal(st.board[5][5].s, 'AO');
  assert.equal(g.publicView(st).board[5][5].h, 2);
  rackOf(st, 'a', 'OXXXXXX');
  assert.throws(() => g.action(st, 'a', { type: 'play', placements: [{ r: 5, c: 5, id: 900 }] }), /different/);
});

test('stacks cap at 5 and must connect', () => {
  const st = g.create(['a']);
  st.board[5][5] = { s: 'ABCDE', by: [] };
  rackOf(st, 'a', 'XXXXXXX');
  const ev = g.evaluate(st, 'a', [{ r: 5, c: 5, id: 900 }]);
  assert.equal(ev.ok, false); assert.match(ev.error, /5 high/);
});

test('private racks stay private', () => {
  const st = g.create(['a', 'b']);
  assert.equal(g.publicView(st).rack, undefined);
  assert.equal(g.privateView(st, 'a').rack.length, 7);
  assert.ok(!JSON.stringify(g.privateView(st, 'a')).includes(JSON.stringify(st.racks.b)));
});

test('bot-free random game finishes with passes and swaps', () => {
  let st = g.create(['a', 'b', 'c']), guard = 0;
  while (!st.finished && guard++ < 500) {
    const p = st.order[st.turn];
    // try a simple 2-letter play from the dictionary on the first move; otherwise pass/swap
    if (st.moves === 0) {
      const w = ['AT', 'IT', 'IN', 'ON', 'TO', 'NO', 'SO', 'AN', 'AS', 'OR', 'UP', 'US'].find(x => x.split('').every(l => st.racks[p].some(t => t.l === l)) && x[0] !== x[1]);
      if (w) {
        const used = []; const pl = w.split('').map((l, i) => { const t = st.racks[p].find(x => x.l === l && !used.includes(x.id)); used.push(t.id); return { r: 5, c: 5 + i, id: t.id }; });
        try { st = g.action(st, p, { type: 'play', placements: pl }); continue; } catch (_) { /* fall through */ }
      }
    }
    st = g.action(st, p, Math.random() < 0.5 ? { type: 'pass' } : { type: 'swap', ids: [st.racks[p][0].id] });
  }
  assert.ok(st.finished);
  assert.ok(g.publicView(st).results.length === 3);
  assert.ok(dict.size > 1000);
});
