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

// ======================= Spider =======================
const SP = (opts = {}) => open(S.create(['a', 'b'], { game: 'spider', seed: 11, ...opts }));
function spBlank(suits = 1) {
  const ps = S.dealSpider(1, suits);
  ps.tab = Array.from({ length: 10 }, () => []); ps.stock = [];
  return ps;
}
function spGame(ps) { const st = SP(); st.p.a = ps; return st; }
const mv = (col, idx, to) => ({ type: 'move', from: { col, idx }, to: { col: to } });

test('spider deal sizes for 1, 2 and 4 suits', () => {
  for (const suits of [1, 2, 4]) {
    const ps = S.dealSpider(5, suits);
    assert.deepEqual(ps.tab.map(c => c.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    assert.equal(ps.stock.length, 50);
    assert.ok(ps.tab.every(col => col.every((x, i) => x.up === (i === col.length - 1))));
    const all = [...ps.tab.flatMap(c => c.map(x => x.c)), ...ps.stock];
    assert.equal(all.length, 104);
    assert.equal(new Set(all.map(c => Math.floor(c / 13))).size, suits);
    for (let c = 0; c < 52; c++) if (c < suits * 13) assert.equal(all.filter(x => x === c).length, 8 / suits);
  }
  assert.deepEqual(S.dealSpider(5, 2), S.dealSpider(5, 2));
  assert.notDeepEqual(S.dealSpider(5, 2).tab, S.dealSpider(6, 2).tab);
});

test('spider: same seed for every player, and views never leak face-down cards', () => {
  const st = SP({ suits: 4 });
  assert.equal(st.mode, 'spider');
  assert.deepEqual(st.p.a.tab, st.p.b.tab);
  const v = S.privateView(st, 'a');
  assert.deepEqual(v.me.tab.map(c => c.down), [5, 5, 5, 5, 4, 4, 4, 4, 4, 4]);
  assert.ok(v.me.tab.every(c => c.up.length === 1));
  assert.equal(v.me.deals, 5);
  const text = JSON.stringify(v);
  assert.ok(!text.includes('"hist"') && !text.includes('"stock":['));
  assert.ok(!JSON.stringify(S.publicView(st)).includes('"c":'));
  // the only card ids in the views are the 10 face-up tops
  const ups = v.me.tab.flatMap(c => c.up);
  assert.deepEqual(ups, st.p.a.tab.map(c => c[c.length - 1].c));
  assert.deepEqual(S.publicView(st).layout.tab.flatMap(c => c.up), ups);
  assert.equal(S.privateView(st, 'zz').me, undefined);
});

test('spider moves: any suit goes on the next rank up, but only one-suit runs move together', () => {
  const ps = spBlank(2);
  ps.tab[0] = T([id(0, 9)]);                      // 9 spades
  ps.tab[1] = T([id(1, 8)]);                      // 8 hearts
  ps.tab[2] = T([id(0, 8), id(0, 7)]);            // 8 spades, 7 spades (a run)
  ps.tab[3] = T([id(1, 8), id(0, 7)]);            // 8 hearts, 7 spades (mixed)
  ps.tab[4] = T([id(0, 5)]);
  let st = spGame(ps);
  st = act(st, 'a', mv(1, 0, 0));                  // 8 hearts onto 9 spades: different suit is fine
  assert.equal(st.p.a.tab[0].length, 2);
  assert.throws(() => act(st, 'a', mv(3, 0, 4)), /one suit/);   // mixed run cannot go as a group
  assert.throws(() => act(st, 'a', mv(4, 0, 0)), /next rank/);  // 5 on 8 is wrong
  assert.throws(() => act(st, 'a', mv(0, 1, 0)), /already/);
  st = act(st, 'a', mv(3, 1, 1));                  // loose 7 spades onto the (now empty) column is legal
  assert.equal(st.p.a.tab[1].length, 1);
  st = act(st, 'a', mv(2, 0, 9));                  // run of two to an empty column
  assert.equal(st.p.a.tab[9].length, 2);
  assert.throws(() => act(st, 'a', mv(9, 5, 0)), /No such card/);
  assert.throws(() => act(st, 'a', mv(0, 1, 12)), /No such column/);
  assert.equal(st.p.a.moves, 3);
});

test('spider: face-down cards cannot move and flip when uncovered', () => {
  const ps = spBlank();
  ps.tab[0] = [{ c: id(0, 5), up: false }, { c: id(0, 3), up: true }];
  ps.tab[1] = T([id(0, 4)]);
  let st = spGame(ps);
  assert.throws(() => act(st, 'a', mv(0, 0, 1)), /face down/);
  st = act(st, 'a', mv(0, 1, 1));
  assert.equal(st.p.a.tab[0][0].up, true);
});

test('spider: deal puts one card on every column, is blocked by an empty column, and runs out', () => {
  let st = SP();
  const before = S.privateView(st, 'a').me.tab.map(c => c.up.length);
  st = act(st, 'a', { type: 'deal' });
  assert.deepEqual(st.p.a.tab.map(c => c.length), [7, 7, 7, 7, 6, 6, 6, 6, 6, 6]);
  assert.equal(st.p.a.stock.length, 40);
  assert.deepEqual(S.privateView(st, 'a').me.tab.map(c => c.up.length), before.map(n => n + 1));
  assert.equal(S.privateView(st, 'a').me.deals, 4);
  const ps = spBlank();
  ps.stock = Array.from({ length: 10 }, () => id(0, 2));
  ps.tab[0] = T([id(0, 5)]); ps.tab[1] = T([id(0, 6)]); // the rest are empty
  const g = spGame(ps);
  assert.throws(() => act(g, 'a', { type: 'deal' }), /empty column/);
  assert.match(S.privateView(g, 'a').me.dealWhy, /empty column/);
  let s2 = SP();
  for (let i = 0; i < 5; i++) s2 = act(s2, 'a', { type: 'deal' });
  assert.equal(s2.p.a.stock.length, 0);
  assert.throws(() => act(s2, 'a', { type: 'deal' }), /No deals left/);
  // undo takes a deal back
  s2 = act(s2, 'a', { type: 'undo' });
  assert.equal(s2.p.a.stock.length, 10);
});

test('spider: a finished K to A run of one suit leaves the table, and 8 runs win', () => {
  const ps = spBlank();
  ps.tab[0] = [{ c: id(1, 2), up: false }, ...T(Array.from({ length: 12 }, (_, i) => id(0, 13 - i)))]; // K..2 spades
  ps.tab[1] = T([id(0, 1)]);
  let st = spGame(ps);
  // an Ace of another suit does not complete it
  st.p.a.tab[2] = T([id(1, 1)]);
  st = act(st, 'a', mv(2, 0, 0));
  assert.equal(st.p.a.runs, 0);
  st = act(st, 'a', mv(0, 13, 2));                 // put it back
  st = act(st, 'a', mv(1, 0, 0));                  // the spade ace completes the run
  assert.equal(st.p.a.runs, 1);
  assert.equal(st.p.a.tab[0].length, 1);
  assert.equal(st.p.a.tab[0][0].up, true, 'the card under the run turns up');
  assert.equal(S.publicView(st).players[0].runs, 1);
  // seven more runs wins the race
  const w = spBlank();
  w.runs = 7;
  w.tab[0] = T(Array.from({ length: 12 }, (_, i) => id(0, 13 - i)));
  w.tab[1] = T([id(0, 1)]);
  let g = spGame(w);
  g = act(g, 'a', mv(1, 0, 0));
  assert.equal(g.p.a.runs, 8);
  assert.equal(g.p.a.done, 'won');
  assert.equal(g.finished, false);
  g = act(g, 'b', { type: 'giveup' });
  assert.equal(g.finished, true);
  const r = S.publicView(g).results;
  assert.equal(r[0].id, 'a'); assert.equal(r[0].win, true); assert.equal(r[0].score, 8);
});

test('spider: a deal can complete a run, and tap auto-move prefers the same suit', () => {
  const ps = spBlank(2);
  ps.tab[0] = T(Array.from({ length: 12 }, (_, i) => id(0, 13 - i)));
  ps.stock = Array.from({ length: 10 }, () => id(1, 5)); ps.stock[9] = id(0, 1);
  for (let i = 1; i < 10; i++) ps.tab[i] = T([id(1, 9)]);
  let st = spGame(ps);
  st = act(st, 'a', { type: 'deal' });
  assert.equal(st.p.a.runs, 1);
  const q = spBlank(2);
  q.tab[0] = T([id(1, 8)]); q.tab[1] = T([id(0, 9)]); q.tab[2] = T([id(1, 9)]); q.tab[3] = T([id(0, 6)]);
  let t = spGame(q);
  t = act(t, 'a', { type: 'auto', from: { col: 0, idx: 0 } });
  assert.equal(t.p.a.tab[2].length, 2, 'same suit (hearts) chosen over spades');
  assert.throws(() => act(t, 'a', { type: 'auto', from: { col: 3, idx: 0 } }), /Nowhere/);
});

test('spider: undo restores the table, bad actions are refused', () => {
  const ps = spBlank();
  ps.tab[0] = T([id(0, 7)]); ps.tab[1] = T([id(0, 6)]);
  let st = spGame(ps);
  st = act(st, 'a', mv(1, 0, 0));
  assert.equal(st.p.a.tab[1].length, 0);
  st = act(st, 'a', { type: 'undo' });
  assert.equal(st.p.a.tab[1].length, 1);
  assert.throws(() => act(st, 'a', { type: 'undo' }), /Nothing to undo/);
  assert.throws(() => act(st, 'a', { type: 'draw' }), /Unknown/);
  assert.throws(() => act(st, 'zz', { type: 'deal' }), /watching/);
});

test('spider: random legal play (every suit count) stays consistent and ends', () => {
  for (const suits of [1, 2, 4]) {
    let st = open(S.create(['a', 'b'], { game: 'spider', suits, seed: 21 + suits }));
    st.endsAt = Date.now() + 60000;
    for (let i = 0; i < 1500; i++) {
      for (const pid of st.order) {
        if (st.p[pid].done) continue;
        const ps = st.p[pid];
        const ms = S.spiderLegalMoves(ps);
        let a;
        if (ms.length && Math.random() < 0.85) { const m = ms[Math.floor(Math.random() * ms.length)]; a = { type: 'move', ...m }; }
        else if (!S.spiderDealWhy(ps)) a = { type: 'deal' };
        else if (ms.length) a = { type: 'move', ...ms[0] };
        else continue; // stuck: wait for the clock
        st = act(st, pid, a);
        const cards = ps => ps.tab.reduce((n, c) => n + c.length, 0) + ps.stock.length + st.p[pid].runs * 13;
        assert.equal(cards(st.p[pid]), 104);
        const v = S.privateView(st, pid);
        assert.equal(v.me.tab.reduce((n, c) => n + c.down + c.up.length, 0), st.p[pid].tab.reduce((n, c) => n + c.length, 0));
      }
      if (st.finished) break;
    }
    st = S.tick(st, st.endsAt + 100);
    assert.equal(st.finished, true);
    const v = S.publicView(st);
    assert.equal(v.results.length, 2);
    assert.ok(v.results.every(r => r.score >= 0 && r.score <= 8));
  }
});

test('klondike stays the default and the setup lists both games', () => {
  const st = S.create(['a'], { seed: 3 });
  assert.equal(st.mode, 'klondike');
  assert.equal(st.p.a.tab.length, 7);
  assert.equal(S.publicView(st).mode, 'klondike');
  const o = S.setup.options.map(x => x.id);
  assert.deepEqual(o, ['game', 'suits', 'draw', 'time']);
  assert.equal(S.setup.options[0].default, 'klondike');
});
