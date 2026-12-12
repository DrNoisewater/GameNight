'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../games/solitaire');

const open = (st) => { const s = JSON.parse(JSON.stringify(st)); s.startsAt = 0; s.endsAt = null; s.wakeAt = null; return s; };
const act = (st, pid, a) => S.action(st, pid, a);

test('deal is deterministic by seed and every card appears once', () => {
  const a = S.deal(12345), b = S.deal(12345), c = S.deal(12346);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.tab, c.tab);
  const ids = [...a.tab.flatMap(col => col.map(x => x.c)), ...a.stock];
  assert.equal(new Set(ids).size, 52);
  assert.deepEqual(a.tab.map(col => col.length), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(a.tab.every(col => col.every((x, i) => x.up === (i === col.length - 1))));
  assert.equal(a.stock.length, 24);
});

test('all players share one shuffle; views hide face-down cards and the stock order', () => {
  const st = open(S.create(['a', 'b', 'c'], { seed: 99, draw: 3 }));
  assert.deepEqual(st.p.a.tab, st.p.b.tab);
  assert.equal(st.draw, 3);
  const v = S.privateView(st, 'a');
  assert.equal(v.me.stock, 24);
  assert.deepEqual(v.me.tab.map(c => c.down), [0, 1, 2, 3, 4, 5, 6]);
  assert.ok(v.me.tab.every(c => c.up.length === 1));
  assert.ok(!JSON.stringify(S.publicView(st)).includes('"hist"'));
  assert.equal(S.privateView(st, 'zz').me, undefined);
});

const T = (cards) => cards.map(c => ({ c, up: true }));
// card ids: suit*13 + rank-1; suits s0 h1 d2 c3
const id = (s, r) => s * 13 + r - 1;
function blank() {
  const ps = S.deal(1);
  ps.tab = [[], [], [], [], [], [], []]; ps.stock = []; ps.waste = []; ps.found = [0, 0, 0, 0];
  return ps;
}
function game(ps, draw = 1) {
  const st = open(S.create(['a', 'b'], { seed: 1, draw }));
  st.p.a = ps;
  return st;
}

test('legal and illegal tableau moves', () => {
  const ps = blank();
  ps.tab[0] = T([id(1, 7)]);           // 7 of hearts (red)
  ps.tab[1] = T([id(0, 6)]);           // 6 of spades (black)
  ps.tab[2] = T([id(1, 6)]);           // 6 of hearts (red)
  ps.tab[3] = T([id(0, 13), id(1, 12)]);
  let st = game(ps);
  assert.throws(() => act(st, 'a', { type: 'move', from: { pile: 'tab', col: 2, idx: 0 }, to: { pile: 'tab', col: 0 } }), /opposite colour/);
  st = act(st, 'a', { type: 'move', from: { pile: 'tab', col: 1, idx: 0 }, to: { pile: 'tab', col: 0 } });
  assert.equal(st.p.a.tab[0].length, 2);
  assert.equal(st.p.a.tab[1].length, 0);
  assert.throws(() => act(st, 'a', { type: 'move', from: { pile: 'tab', col: 0, idx: 0 }, to: { pile: 'tab', col: 4 } }), /King/);
  // a King run may go to an empty column, and the queen under it stays attached
  st = act(st, 'a', { type: 'move', from: { pile: 'tab', col: 3, idx: 0 }, to: { pile: 'tab', col: 4 } });
  assert.equal(st.p.a.tab[4].length, 2);
  assert.equal(st.p.a.moves, 2);
  assert.throws(() => act(st, 'a', { type: 'move', from: { pile: 'tab', col: 9, idx: 0 }, to: { pile: 'tab', col: 0 } }), /No such/);
});

test('face-down cards cannot move, and a face-down card flips when uncovered', () => {
  const ps = blank();
  ps.tab[0] = [{ c: id(2, 5), up: false }, { c: id(0, 3), up: true }];
  ps.tab[1] = T([id(1, 4)]);
  let st = game(ps);
  assert.throws(() => act(st, 'a', { type: 'move', from: { pile: 'tab', col: 0, idx: 0 }, to: { pile: 'tab', col: 1 } }), /face down/);
  st = act(st, 'a', { type: 'move', from: { pile: 'tab', col: 0, idx: 1 }, to: { pile: 'tab', col: 1 } });
  assert.equal(st.p.a.tab[0][0].up, true);
});

test('foundations: only the next card of the suit goes home; auto picks home first', () => {
  const ps = blank();
  ps.tab[0] = T([id(2, 2)]); ps.tab[1] = T([id(2, 1)]); ps.tab[2] = T([id(3, 3)]);
  let st = game(ps);
  assert.throws(() => act(st, 'a', { type: 'move', from: { pile: 'tab', col: 0, idx: 0 }, to: { pile: 'found' } }), /not next/);
  st = act(st, 'a', { type: 'auto', from: { pile: 'tab', col: 1, idx: 0 } });
  assert.equal(st.p.a.found[2], 1);
  st = act(st, 'a', { type: 'auto', from: { pile: 'tab', col: 0, idx: 0 } });
  assert.equal(st.p.a.found[2], 2);
  assert.throws(() => act(st, 'a', { type: 'auto', from: { pile: 'tab', col: 2, idx: 0 } }), /Nowhere/);
});

test('draw 1, draw 3, recycle, and undo', () => {
  const ps = blank();
  ps.stock = [id(0, 1), id(0, 2), id(0, 3), id(0, 4)]; // top is the last
  let st = game(ps, 3);
  st = act(st, 'a', { type: 'draw' });
  assert.deepEqual(st.p.a.waste, [id(0, 4), id(0, 3), id(0, 2)]);
  st = act(st, 'a', { type: 'draw' });
  assert.equal(st.p.a.stock.length, 0);
  st = act(st, 'a', { type: 'draw' }); // recycle
  assert.equal(st.p.a.waste.length, 0);
  assert.equal(st.p.a.stock[st.p.a.stock.length - 1], id(0, 4));
  const before = st.p.a.stock.length;
  st = act(st, 'a', { type: 'draw' });
  st = act(st, 'a', { type: 'undo' });
  assert.equal(st.p.a.stock.length, before);
  assert.throws(() => act(game(blank()), 'a', { type: 'draw' }), /Nothing to draw/);
});

test('watchers, bad actions and give up', () => {
  let st = game(blank());
  assert.throws(() => act(st, 'zz', { type: 'draw' }), /watching/);
  assert.throws(() => act(st, 'a', { type: 'nope' }), /Unknown/);
  assert.throws(() => act(st, 'a', { type: 'autofinish' }), /automatically/);
  st = act(st, 'a', { type: 'giveup' });
  assert.equal(st.finished, false);
  assert.throws(() => act(st, 'a', { type: 'draw' }), /finished/);
  st = act(st, 'b', { type: 'giveup' });
  assert.equal(st.finished, true);
  const v = S.publicView(st);
  assert.equal(v.results.length, 2);
  assert.throws(() => act(st, 'b', { type: 'draw' }), /over/);
});

// ---- a tiny solver, to prove a real deal can be won through action() ----
function solve(seed, drawN, limit = 60000) {
  const seen = new Set();
  let nodes = 0;
  const keyOf = (ps) => JSON.stringify([ps.tab.map(c => c.map(x => x.up ? x.c : -x.c - 1)), ps.stock, ps.waste, ps.found]);
  function dfs(ps, path) {
    if (S.home(ps) === 52) return path;
    if (++nodes > limit) return null;
    const k = keyOf(ps);
    if (seen.has(k)) return null;
    seen.add(k);
    const moves = S.legalMoves(ps).map(m => ({ type: 'move', ...m }));
    const rank = (m) => (m.to.pile === 'found' ? 0 : m.from.pile === 'tab' && m.from.idx === ps.tab[m.from.col].findIndex(x => x.up) && m.from.idx > 0 ? 1 : m.from.pile === 'waste' ? 2 : 3);
    moves.sort((x, y) => rank(x) - rank(y));
    if (ps.stock.length || ps.waste.length) moves.push({ type: 'draw' });
    for (const m of moves) {
      const next = JSON.parse(JSON.stringify(ps));
      if (m.type === 'draw') { if (next.stock.length) for (let i = 0; i < drawN && next.stock.length; i++) next.waste.push(next.stock.pop()); else { next.stock = next.waste.reverse(); next.waste = []; } }
      else { S.applyMove(next, m.from, m.to); }
      const r = dfs(next, [...path, m]);
      if (r) return r;
    }
    return null;
  }
  return dfs(S.deal(seed), []);
}

test('a solvable seed finishes through action() and ranks the winner', () => {
  let seed = 0, path = null;
  for (seed = 1; seed < 40 && !path; seed++) path = solve(seed, 1);
  seed--;
  assert.ok(path, 'found a solvable draw-1 seed');
  let st = open(S.create(['a', 'b'], { seed, draw: 1 }));
  for (const m of path) st = act(st, 'a', m);
  assert.equal(st.p.a.done, 'won');
  assert.equal(S.home(st.p.a), 52);
  assert.equal(st.finished, false, 'the other player is still playing');
  st = act(st, 'b', { type: 'giveup' });
  assert.equal(st.finished, true);
  const v = S.publicView(st);
  assert.equal(v.results[0].id, 'a');
  assert.equal(v.results[0].win, true);
  assert.equal(v.results[0].score, 52);
  assert.equal(v.results[1].win, false);
});

test('auto-finish clears a fully face-up layout', () => {
  const ps = blank();
  // columns of descending runs, all face up: Kings down to Aces split over 4 columns
  for (let s = 0; s < 4; s++) ps.tab[s] = T(Array.from({ length: 13 }, (_, i) => id(s, 13 - i)));
  let st = game(ps);
  assert.equal(S.privateView(st, 'a').me.canAuto, true);
  st = act(st, 'a', { type: 'autofinish' });
  assert.equal(st.p.a.done, 'won');
});

test('random legal play never breaks the rules and ends when everyone gives up', () => {
  let st = open(S.create(['a', 'b', 'c'], { seed: 7, draw: 3 }));
  for (let i = 0; i < 400 && !st.finished; i++) {
    for (const pid of st.order) {
      if (st.p[pid].done) continue;
      const ps = st.p[pid];
      const ms = S.legalMoves(ps);
      const pick = Math.random() < 0.7 && ms.length ? { type: 'move', ...ms[Math.floor(Math.random() * ms.length)] } : (ps.stock.length || ps.waste.length ? { type: 'draw' } : { type: 'giveup' });
      st = act(st, pid, pick);
    }
  }
  for (const pid of st.order) if (!st.p[pid].done) st = act(st, pid, { type: 'giveup' });
  assert.equal(st.finished, true);
  const v = S.publicView(st);
  assert.equal(v.results.length, 3);
  const tot = (p) => p.tab.reduce((n, c) => n + c.length, 0) + p.stock.length + p.waste.length + S.home(p);
  for (const pid of st.order) assert.equal(tot(st.p[pid]), 52);
});
