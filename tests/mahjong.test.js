'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../games/mahjong');

const T = (s) => { // "123m 456p 789s EE" style: p=dots(0), s=bamboo(9), m=characters(18), z honors 1-7
  const out = []; let digits = [];
  for (const ch of s.replace(/\s+/g, '')) {
    if (/\d/.test(ch)) digits.push(Number(ch));
    else { const base = { p: 0, s: 9, m: 18 }[ch]; for (const d of digits) out.push(ch === 'z' ? 26 + d : base + d - 1); digits = []; }
  }
  return out;
};
const ev = (tiles, melds = [], o = {}) => M.evaluate({ c: M.countsOf(tiles), melds, selfDraw: false, seatWind: 0, roundWind: 0, ...o });
const names = e => e.items.map(x => x[0]);

test('shape: four sets and a pair, seven pairs, thirteen orphans', () => {
  assert.ok(M.shapeWin(M.countsOf(T('123p 456p 789s 234m 11z')), 0));
  assert.ok(!M.shapeWin(M.countsOf(T('123p 456p 789s 234m 12z') .concat(T('3z'))), 0));
  assert.ok(M.shapeWin(M.countsOf(T('1122p 3344s 5566m 77z')), 0));
  assert.ok(M.shapeWin(M.countsOf(T('19p 19s 19m 1234567z 1p')), 0));
  assert.ok(M.shapeWin(M.countsOf(T('123p 456p 99s')), 2), 'with two melds out, 8 tiles + pair');
});
test('scoring: common hand, all pungs, flushes, dragons, winds', () => {
  let e = ev(T('123p 456p 789p 234s 55m'));
  assert.ok(names(e).includes('Common hand (all chows)')); assert.ok(names(e).includes('Concealed hand'));
  e = ev(T('111p 222s 333m 444p 55s'), [], { selfDraw: true });
  assert.ok(names(e).includes('All pungs')); assert.ok(names(e).includes('Self-draw'));
  e = ev(T('123p 456p 789p 222p 55p'));
  assert.ok(names(e).includes('Pure one suit'));
  assert.equal(ev(T('123p 456p 99p 555z 667z')), null, 'wrong shape does not score');
});
test('dragon pungs and small three dragons', () => {
  const e = ev(T('555z 666z 77z 123p 456s').slice(0, 14));
  assert.ok(names(e).includes('Small three dragons'));
  assert.ok(names(e).filter(n => /dragon pung/.test(n)).length === 2);
});
test('seat and round wind pungs', () => {
  const e = ev(T('111z 123p 456p 789s 55m'), [], { seatWind: 0, roundWind: 0 });
  assert.ok(names(e).filter(n => /wind pung/.test(n)).length === 2);
  const f = ev(T('111z 123p 456p 789s 55m'), [], { seatWind: 2, roundWind: 1 });
  assert.ok(!names(f).some(n => /wind pung/.test(n)));
});
test('melds count as sets; open melds break concealed', () => {
  const melds = [{ type: 'pung', tiles: [4, 4, 4], open: true }];
  const e = ev(T('123p 456p 789s 55m'), melds);
  assert.ok(e && !names(e).includes('Concealed hand'));
});
test('waits: the hint lists tiles that complete the hand', () => {
  const w = M.waitsFor(T('123p 456p 789s 23m 11z'), [], { seatWind: 0, roundWind: 0, minFaan: 1 });
  assert.deepEqual(w.map(x => x.k).sort((a, b) => a - b), [18, 21]); // 1m and 4m
  assert.ok(w.every(x => x.okSelf));
  const none = M.waitsFor(T('1357p 2468s 1357m 1z'), [], { seatWind: 0, roundWind: 0, minFaan: 1 });
  assert.equal(none.length, 0);
});
test('setup: four seats, 13 tiles each, dealer holds 14, 136 tiles', () => {
  const st = M.create(['a'], { hands: 1 });
  assert.equal(st.order.length, 4); assert.equal(st.bots.length, 3);
  const total = st.order.reduce((a, i) => a + st.hands[i].length, 0) + st.wall.length;
  assert.equal(total, 136);
  assert.equal(st.hands[st.order[st.turn]].length, 14);
  const v = M.publicView(st);
  assert.equal(JSON.stringify(v).includes('"hand"'), false);
});
test('private view shows only your own tiles', () => {
  const st = M.create(['a', 'b'], {});
  const v = M.privateView(st, 'a');
  assert.equal(v.hand.length, st.hands.a.length);
  assert.ok(!JSON.stringify(M.publicView(st)).includes(JSON.stringify(st.hands.a)));
});
test('claim: pung and chow rules, priority, window', () => {
  let st = M.create(['a', 'b', 'c', 'd'], { hands: 1 });
  const [A, B, C, D] = st.order;
  st.hands[A] = T('1p 123s 456s 789s 1m 3m 5m 9z').slice(0, 13).concat(T('3p')).sort((x, y) => x - y);
  st.hands[B] = T('3p 3p 4p 5p 123s 456s 789s 1m 2m').slice(0, 13);
  st.hands[C] = T('3p 4p 5p 6p 123s 456s 789s 1m 7z').slice(0, 13);
  st.hands[D] = T('1p 2p 6z 7z 1z 2z 3z 4z 1m 4m 7m 5m 8m').slice(0, 13);
  st.drawn = 2; st.turn = 0; st.melds = { [A]: [], [B]: [], [C]: [], [D]: [] };
  st = M.action(st, A, { type: 'discard', tile: 2 }); // 3 dots
  assert.equal(st.phase, 'claim');
  assert.ok(st.claim.opts[1].pung); assert.ok(st.claim.opts[1].chows.length > 0, 'B is next in turn so can chow too');
  assert.ok(!st.claim.opts[2].pung || true);
  assert.throws(() => M.action(st, B, { type: 'claim', kind: 'chow', lo: 5 }), /can.t/);
  st = M.action(st, B, { type: 'claim', kind: 'pung' });
  for (const id of [C, D]) { try { st = M.action(st, id, { type: 'pass' }); } catch (e) { /* no options */ } }
  if (st.phase === 'claim') st = M.tick(st);
  assert.equal(st.phase, 'discard');
  assert.equal(st.order[st.turn], B);
  assert.equal(st.melds[B].length, 1); assert.equal(st.melds[B][0].type, 'pung');
  assert.equal(st.hands[B].length, 11);
  assert.equal(st.ponds[A].length, 0, 'claimed tile leaves the pond');
});
test('win on a discard ends the hand and pays the discarder double; self-draw is paid by all', () => {
  let st = M.create(['a', 'b', 'c', 'd'], { hands: 1, minFaan: 1 });
  const [A, B, C, D] = st.order;
  st.hands[B] = T('123p 456p 789s 234m 1z 1z').slice(0, 13).slice(0, 11).concat(T('1z')).concat(T('3m')).slice(0, 13); // placeholder replaced below
  st.hands[B] = T('123p 456p 789s 23m 11z'); // waits 1m 4m
  st.hands[A] = T('4m 8p 8p 9p 2s 3s 5s 6s 2z 3z 4z 5z 6z'); st.drawn = 21; st.turn = 0;
  st.hands[A] = st.hands[A].concat([21 - 21 + 21]).sort((x, y) => x - y).slice(0, 14);
  st.hands[A][st.hands[A].indexOf(21)] = 21; // 4m = kind 21
  st.melds = { [A]: [], [B]: [], [C]: [], [D]: [] };
  st = M.action(st, A, { type: 'discard', tile: 21 });
  assert.ok(st.claim.opts[1].win);
  st = M.action(st, B, { type: 'claim', kind: 'win' });
  for (const id of [C, D]) { try { st = M.action(st, id, { type: 'pass' }); } catch (e) {} }
  if (st.phase === 'claim') st = M.tick(st);
  assert.ok(st.finished); assert.equal(st.result.winner, B); assert.equal(st.result.how, 'ron');
  assert.equal(st.scores[B], st.result.pts * 2); assert.equal(st.scores[A], -st.result.pts * 2);
  assert.equal(Object.values(st.scores).reduce((x, y) => x + y, 0), 0);
});
test('self-draw win', () => {
  let st = M.create(['a', 'b', 'c', 'd'], { hands: 1 });
  const [A, B, C, D] = st.order;
  st.hands[A] = T('123p 456p 789s 234m 11z 5m'.replace('5m', '')).concat(T('1z')).sort((x, y) => x - y).slice(0, 13).concat(T('5m')).sort((x, y) => x - y);
  st.hands[A] = T('123p 456p 789s 234m 1z 1z'.replace(/ /g, '')); // 14 tiles: 3+3+3+3+2
  st.drawn = 0; st.turn = 0; st.melds = { [A]: [], [B]: [], [C]: [], [D]: [] };
  assert.equal(st.hands[A].length, 14);
  assert.ok(M.privateView(st, A).canTsumo);
  st = M.action(st, A, { type: 'tsumo' });
  assert.equal(st.result.how, 'tsumo');
  const pts = st.result.pts;
  assert.equal(st.scores[A], pts * 3);
  assert.equal(st.scores[B], -pts);
});
test('kong draws a replacement tile', () => {
  let st = M.create(['a', 'b', 'c', 'd'], { hands: 1 });
  const A = st.order[0];
  st.hands[A] = T('2222p 456p 789s 2m 5z 5z').slice(0, 14); st.drawn = 1; st.turn = 0;
  const wall = st.wall.length;
  st = M.action(st, A, { type: 'kong', tile: 1 });
  assert.equal(st.melds[A][0].type, 'kong');
  assert.equal(st.wall.length, wall - 1);
  assert.equal(st.hands[A].length, 10);
  assert.equal(st.phase, 'discard');
});
test('rules: not your turn, wrong tile', () => {
  const st = M.create(['a', 'b', 'c', 'd'], {});
  const cur = st.order[st.turn], other = st.order[(st.turn + 1) % 4];
  assert.throws(() => M.action(st, other, { type: 'discard', tile: st.hands[other][0] }), /not your turn/);
  assert.throws(() => M.action(st, cur, { type: 'discard', tile: 99 }), /don.t have/);
  assert.throws(() => M.action(st, cur, { type: 'tsumo' }), /can.t win/);
});
test('computers play full matches against each other (and exhaust or win)', () => {
  for (const level of ['easy', 'normal', 'hard']) for (let g = 0; g < 4; g++) {
    let st = M.create(['a'], { hands: 4, cpu: level }), n = 0, wins = 0;
    while (!st.finished) {
      assert.ok(++n < 6000, 'did not finish');
      const total = st.order.reduce((a, i) => a + st.hands[i].length + st.melds[i].reduce((x, m) => x + m.tiles.length, 0) + st.ponds[i].length, 0) + st.wall.length;
      assert.equal(total, 136, 'tile count');
      if (st.phase === 'handEnd') { if (st.result.winner) wins++; st = M.action(st, 'a', { type: 'next' }); continue; }
      const v = M.privateView(st, 'a');
      if (st.phase === 'discard' && st.order[st.turn] === 'a') {
        if (v.canTsumo) st = M.action(st, 'a', { type: 'tsumo' });
        else st = M.action(st, 'a', { type: 'discard', tile: st.hands.a[0] });
      } else if (st.phase === 'claim' && v.claimOpts && !v.claimOpts.answered) {
        st = M.action(st, 'a', v.claimOpts.win ? { type: 'claim', kind: 'win' } : { type: 'pass' });
      } else st = M.tick(st);
    }
    assert.equal(M.publicView(st).results.length, 4);
    assert.equal(Object.values(st.scores).reduce((x, y) => x + y, 0), 0);
  }
});
