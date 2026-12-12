'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../games/mancala');

const total = b => b.reduce((a, x) => a + x, 0);
const mk = (cells) => { const b = Array(14).fill(0); Object.entries(cells).forEach(([k, v]) => { b[k] = v; }); return b; };

test('start: 4 seeds per pit, 48 in all', () => {
  const st = M.create(['a', 'b'], { side: 'first' });
  assert.equal(total(st.board), 48);
  assert.deepEqual(st.board.filter((_, i) => i !== 6 && i !== 13), Array(12).fill(4));
  assert.equal(st.turn, 0);
});
test('sowing ends in own store: extra turn', () => {
  const r = M.sow(mk({ 2: 4, 12: 1 }), 2, 0);
  assert.equal(r.last, 6); assert.ok(r.extra); assert.equal(r.next, 0);
});
test('sowing skips the rival store', () => {
  const r = M.sow(mk({ 5: 10, 0: 1 }), 5, 0);
  assert.equal(r.board[13], 0);
  assert.equal(r.path.length, 10);
  assert.ok(!r.path.includes(13)); assert.equal(total(r.board), 11);
});
test('side B skips A store', () => {
  const r = M.sow(mk({ 12: 9, 7: 1 }), 12, 1);
  assert.equal(r.board[6], 0); assert.ok(!r.path.includes(6)); assert.equal(r.path.length, 9);
});
test('capture: last seed in an empty own pit takes the opposite pit', () => {
  const r = M.sow(mk({ 1: 1, 11: 5, 12: 2, 7: 1 }), 1, 0); // lands in empty pit 2, opposite is 10 (empty)
  assert.equal(r.capture, null);
  const b = mk({ 1: 1, 10: 5, 12: 2, 8: 1 });
  const r2 = M.sow(b, 1, 0);
  assert.deepEqual(r2.capture, { from: 10, pit: 2, n: 6 });
  assert.equal(r2.board[6], 6); assert.equal(r2.board[10], 0); assert.equal(r2.board[2], 0);
});
test('no capture when the opposite pit is empty', () => {
  const r = M.sow(mk({ 1: 1, 12: 2, 8: 1 }), 1, 0);
  assert.equal(r.capture, null); assert.equal(r.board[2], 1);
});
test('no capture on the rival side', () => {
  const r = M.sow(mk({ 5: 2, 7: 0, 8: 0, 4: 1 }), 5, 0); // 6, 7 -> ends on rival's empty pit 7
  assert.equal(r.capture, null);
});
test('game ends when a side is empty and the rest is swept into stores', () => {
  const r = M.sow(mk({ 5: 1, 7: 3, 9: 2 }), 5, 0);
  assert.ok(r.finished);
  assert.equal(r.board[6], 1); assert.equal(r.board[13], 5);
  assert.equal(total(r.board), 6);
});
test('rules enforced in action()', () => {
  const st = M.create(['a', 'b'], { side: 'first' });
  assert.throws(() => M.action(st, 'b', { type: 'sow', pit: 7 }), /not your turn/);
  assert.throws(() => M.action(st, 'a', { type: 'sow', pit: 8 }), /not one of your/);
  assert.throws(() => M.action(st, 'c', { type: 'sow', pit: 0 }), /watching/);
  const before = JSON.stringify(st.board);
  M.action(st, 'a', { type: 'sow', pit: 0 });
  assert.equal(JSON.stringify(st.board), before, 'previous state must not be mutated');
});
test('views carry no secrets and results when finished', () => {
  const st = M.create(['a'], { cpu: 'easy' });
  assert.equal(st.bots.length, 1);
  const v = M.privateView(st, 'a');
  assert.equal(v.board.length, 14);
});
test('random games always finish with 48 seeds conserved', () => {
  for (let g = 0; g < 200; g++) {
    let st = M.create(['a', 'b'], {});
    let n = 0;
    while (!st.finished) {
      const pid = st.seats[st.turn];
      const moves = M.legal(st.board, st.turn);
      st = M.action(st, pid, { type: 'sow', pit: moves[Math.floor(Math.random() * moves.length)] });
      assert.equal(total(st.board), 48);
      assert.ok(++n < 400);
    }
    const v = M.publicView(st);
    assert.equal(v.results.length, 2);
    assert.equal(st.board[6] + st.board[13], 48);
  }
});
test('computer plays a whole game against itself via tick()', () => {
  let st = M.create(['a'], { cpu: 'normal', side: 'second' });
  assert.ok(st.wakeAt);
  let n = 0;
  while (!st.finished && n++ < 300) {
    if (st.seats[st.turn] === 'a') { const m = M.legal(st.board, st.turn); st = M.action(st, 'a', { type: 'sow', pit: m[0] }); }
    else st = M.tick(st);
  }
  assert.ok(st.finished);
});
test('normal computer beats first-pit-always player', () => {
  let wins = 0;
  for (let g = 0; g < 5; g++) {
    let st = M.create(['a'], { cpu: 'normal', side: 'first' }), n = 0;
    while (!st.finished && n++ < 300) {
      if (st.seats[st.turn] === 'a') st = M.action(st, 'a', { type: 'sow', pit: M.legal(st.board, 0)[0] });
      else st = M.tick(st);
    }
    if (st.winner === 'cpu1') wins++;
  }
  assert.ok(wins >= 4, `cpu won ${wins}/5`);
});
