'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../games/dominoes');

const count = st => st.order.reduce((a, i) => a + st.hands[i].length, 0) + st.boneyard.length + st.chain.length + (st.leftOut || 0);
const fix = (st, hands, chain = [], boneyard = []) => { // helper to stage a position
  const s = JSON.parse(JSON.stringify(st));
  s.order.forEach((id, i) => { s.hands[id] = hands[i].map(t => t.slice()); });
  s.chain = chain; s.boneyard = boneyard; s.mustOpen = null; s.passes = 0; s.turn = 0; s.phase = 'play'; s.leftOut = 0;
  return s;
};

test('setup: 28 tiles, hands dealt, highest double opens', () => {
  for (const [n, variant] of [[2, 'draw'], [3, 'draw'], [4, 'block'], [2, 'block']]) {
    const seats = ['a', 'b', 'c', 'd'].slice(0, n);
    const st = D.create(seats, { variant, bots: 0 });
    assert.equal(count(st), 28);
    assert.equal(st.hands[st.order[0]].length, n === 2 ? 7 : variant === 'draw' ? 5 : 6);
    const starter = st.order[st.turn];
    assert.ok(st.hands[starter].some(t => D.idOf(t) === st.mustOpen));
  }
});
test('one human is joined by a computer', () => {
  const st = D.create(['a'], {});
  assert.equal(st.order.length, 2); assert.equal(st.bots.length, 1);
  assert.throws(() => D.create(['a'], { bots: 0 }), /at least 2/);
});
test('plays must match an end and orient the tile', () => {
  let st = D.create(['a', 'b'], { variant: 'block', bots: 0 });
  st = fix(st, [[[1, 2], [3, 4], [6, 6]], [[2, 5], [0, 0]]], [[2, 3]]);
  const a = st.order[0];
  assert.throws(() => D.action(st, a, { type: 'play', tile: '6-6', end: 'left' }), /doesn.t match/);
  let s2 = D.action(st, a, { type: 'play', tile: '1-2', end: 'left' });
  assert.deepEqual(s2.chain, [[1, 2], [2, 3]]);
  assert.equal(s2.order[s2.turn], a, 'b is stuck so a goes again');
  s2 = D.action(st, a, { type: 'play', tile: '3-4', end: 'right' });
  assert.deepEqual(s2.chain, [[2, 3], [3, 4]]);
  assert.deepEqual(st.chain, [[2, 3]], 'input state untouched');
});
test('private view lists playable tiles and ends; hides other hands', () => {
  let st = D.create(['a', 'b'], { variant: 'draw', bots: 0 });
  st = fix(st, [[[1, 2], [2, 3], [6, 6]], [[2, 5], [0, 0]]], [[2, 3]], [[4, 4]]);
  const v = D.privateView(st, st.order[0]);
  assert.deepEqual(Object.keys(v.moves).sort(), ['1-2', '2-3']);
  assert.deepEqual(v.moves['2-3'], ['left', 'right']);
  assert.equal(v.hand.length, 3);
  assert.equal(JSON.stringify(D.publicView(st)).includes('"hands"'), false);
  assert.equal(v.counts[st.order[1]], 2);
});
test('draw game: must draw when stuck, cannot draw when able to play', () => {
  let st = D.create(['a', 'b'], { variant: 'draw', bots: 0 });
  const [a, b] = st.order;
  st = fix(st, [[[6, 6], [5, 5]], [[0, 0]]], [[1, 2]], [[3, 4], [1, 1]]);
  assert.ok(D.privateView(st, a).canDraw);
  let s2 = D.action(st, a, { type: 'draw' });
  assert.equal(s2.hands[a].length, 3);
  assert.ok(D.canPlay(s2.chain, s2.hands[a]));
  assert.throws(() => D.action(s2, a, { type: 'draw' }), /can play/);
  assert.equal(s2.order[s2.turn], a, 'still the same player');
  const blk = fix(D.create(['a', 'b'], { variant: 'block', bots: 0 }), [[[6, 6]], [[1, 1]]], [[1, 2]]);
  assert.throws(() => D.action(blk, blk.order[0], { type: 'draw' }), /block/);
});
test('stuck players are passed automatically; all blocked ends the round for the lowest hand', () => {
  let st = D.create(['a', 'b'], { variant: 'block', bots: 0, target: 100 });
  const [a, b] = st.order;
  st = fix(st, [[[1, 2], [6, 6]], [[5, 5], [4, 4], [6, 5]]], [[2, 3], [3, 2]]);
  // a plays 1-2 on the left -> ends are 1 and 2; b has nothing -> pass; a has only 6-6 -> pass: blocked
  const s2 = D.action(st, a, { type: 'play', tile: '1-2', end: 'left' });
  assert.equal(s2.phase, 'roundEnd');
  assert.equal(s2.roundResult.reason, 'blocked');
  assert.equal(s2.roundResult.winner, a);
  assert.equal(s2.scores[a], (5 + 5 + 4 + 4 + 6 + 5) - 12);
});
test('going out scores the pips left in the other hands; target ends the match', () => {
  let st = D.create(['a', 'b', 'c'], { variant: 'block', bots: 0, target: 50 });
  const [a, b, c] = st.order;
  st = fix(st, [[[2, 4]], [[6, 6], [5, 5]], [[1, 1]]], [[2, 3]]);
  const s2 = D.action(st, a, { type: 'play', tile: '2-4', end: 'left' });
  assert.equal(s2.roundResult.winner, a);
  assert.equal(s2.scores[a], 22 + 2);
  assert.equal(s2.phase, 'roundEnd');
  st = fix(st, [[[2, 4]], [[6, 6], [5, 5]], [[1, 1]]], [[2, 3]]); st.scores[a] = 30;
  const s3 = D.action(st, a, { type: 'play', tile: '2-4', end: 'left' });
  assert.ok(s3.finished); assert.equal(s3.winner, a);
  assert.equal(D.publicView(s3).results[0].id, a);
});
test('next round starts from the round winner', () => {
  let st = D.create(['a', 'b'], { variant: 'block', bots: 0 });
  const [a, b] = st.order;
  st = fix(st, [[[2, 4]], [[6, 6]]], [[2, 3]]);
  st = D.action(st, a, { type: 'play', tile: '2-4', end: 'left' });
  const n = D.action(st, b, { type: 'next' });
  assert.equal(n.phase, 'play'); assert.equal(n.round, 2); assert.equal(n.order[n.turn], a);
  assert.equal(count(n), 28);
});
test('random games finish, tiles conserved, in all variants', () => {
  for (const variant of ['draw', 'block']) for (const n of [2, 3, 4]) for (let g = 0; g < 20; g++) {
    const seats = ['a', 'b', 'c', 'd'].slice(0, n);
    let st = D.create(seats, { variant, bots: 0, target: 50 });
    let steps = 0;
    while (!st.finished) {
      assert.ok(++steps < 3000, 'game did not finish');
      assert.equal(count(st), 28);
      if (st.phase === 'roundEnd') { st = D.action(st, seats[0], { type: 'next' }); continue; }
      const id = st.order[st.turn], v = D.privateView(st, id);
      const ids = Object.keys(v.moves);
      if (ids.length) { const t = ids[Math.floor(Math.random() * ids.length)], e = v.moves[t]; st = D.action(st, id, { type: 'play', tile: t, end: e[Math.floor(Math.random() * e.length)] }); }
      else { assert.ok(v.canDraw, 'stuck player must be able to draw'); st = D.action(st, id, { type: 'draw' }); }
    }
    assert.ok(Math.max(...Object.values(st.scores)) >= 50);
  }
});
test('computers play whole matches via tick()', () => {
  for (const level of ['easy', 'normal', 'hard']) {
    let st = D.create(['a'], { bots: 2, cpu: level, target: 50, variant: 'draw' }), n = 0;
    while (!st.finished && n++ < 4000) {
      const id = st.order[st.turn];
      if (st.phase === 'roundEnd') st = D.tick(st);
      else if (id === 'a') { const v = D.privateView(st, 'a'), ids = Object.keys(v.moves); st = ids.length ? D.action(st, 'a', { type: 'play', tile: ids[0], end: v.moves[ids[0]][0] }) : D.action(st, 'a', { type: 'draw' }); }
      else st = D.tick(st);
    }
    assert.ok(st.finished, level);
  }
});
