'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const gin = require('../games/ginrummy');
const G = require('../lib/ginutil');

const C = (r, s, id) => ({ id, r, s });
const mk = (list, base = 100) => list.map(([r, s], i) => C(r, s, base + i));
const js = (x) => JSON.stringify(x);

test('ginrummy: meld finder, deadwood and layoff fit', () => {
  const h = mk([['7', 'h'], ['8', 'h'], ['9', 'h'], ['9', 's'], ['9', 'c'], ['K', 'd'], ['A', 's'], ['2', 's'], ['3', 's'], ['J', 'c']]);
  const a = G.arrange(h);
  assert.equal(a.dw, 35);
  assert.equal(a.melds.length, 2);
  const run = { type: 'run', cards: mk([['4', 'h'], ['5', 'h'], ['6', 'h']], 200) };
  assert.ok(G.fits(C('7', 'h', 1), run) && G.fits(C('3', 'h', 2), run));
  assert.ok(!G.fits(C('8', 'h', 3), run) && !G.fits(C('7', 's', 4), run));
  const set = { type: 'set', cards: mk([['Q', 'h'], ['Q', 's'], ['Q', 'c']], 300) };
  assert.ok(G.fits(C('Q', 'd', 5), set));
  assert.equal(G.pts(C('A', 's', 1)), 1); assert.equal(G.pts(C('K', 's', 1)), 10);
  // ace is low only: Q K A is not a run
  assert.equal(G.arrange(mk([['Q', 's'], ['K', 's'], ['A', 's']])).melds.length, 0);
});

function setup() {
  const st = gin.create(['a', 'b'], {});
  return st;
}
function force(st, over) { return { ...JSON.parse(js(st)), ...over }; }

test('ginrummy: knock, undercut and gin scoring', () => {
  let st = setup();
  const [p, q] = st.order;
  // p holds 3 melds + 1 deadwood (3) and a spare card; q has deadwood 20ish
  st.hands[p] = mk([['2', 'h'], ['3', 'h'], ['4', 'h'], ['7', 's'], ['7', 'd'], ['7', 'c'], ['9', 's'], ['9', 'd'], ['9', 'c'], ['3', 'c'], ['K', 'c']]);
  st.hands[q] = mk([['A', 'h'], ['5', 'd'], ['8', 'c'], ['J', 'd'], ['Q', 'h'], ['2', 's'], ['6', 's'], ['K', 'd'], ['10', 'c'], ['4', 'c']], 300);
  st.turn = p; st.phase = 'discard'; st.takenId = null; st.stock = st.stock.slice(0, 20);
  // knocking with too much deadwood is refused
  assert.throws(() => gin.action(st, p, { type: 'knock', card: 100 }), /10 or less/);
  const before = js(st);
  let n = gin.action(st, p, { type: 'knock', card: st.hands[p][10].id }); // throw K, keep deadwood 3
  assert.equal(js(st), before, 'action must not mutate');
  assert.equal(n.phase, 'layoff');
  assert.equal(n.knock.dw, 3);
  // q cannot act out of turn, p cannot lay off
  assert.throws(() => gin.action(n, p, { type: 'done' }), /not your turn/);
  n = gin.action(n, q, { type: 'done' });
  assert.equal(n.phase, 'scored');
  assert.equal(n.result.kind, 'knock');
  assert.equal(n.scores[p], G.deadwood(st.hands[q]) - 3);

  // undercut: q has less deadwood than the knocker
  st = setup();
  st.hands[p] = mk([['2', 'h'], ['3', 'h'], ['4', 'h'], ['7', 's'], ['7', 'd'], ['7', 'c'], ['9', 's'], ['9', 'd'], ['9', 'c'], ['K', 'c'], ['Q', 'c']]);
  st.hands[q] = mk([['A', 'h'], ['A', 'd'], ['A', 'c'], ['5', 'd'], ['5', 'c'], ['5', 's'], ['8', 'c'], ['8', 'h'], ['8', 's'], ['4', 'c']], 300);
  st.turn = p; st.phase = 'discard'; st.takenId = null; st.stock = st.stock.slice(0, 20);
  n = gin.action(st, p, { type: 'knock', card: st.hands[p][10].id }); // knock with K=10
  n = gin.action(n, q, { type: 'done' });
  assert.equal(n.result.kind, 'undercut');
  assert.equal(n.result.by, q);
  assert.equal(n.scores[q], 25 + 10 - 4);

  // gin: no layoff phase, 25 + opponent deadwood
  st = setup();
  st.hands[p] = mk([['2', 'h'], ['3', 'h'], ['4', 'h'], ['7', 's'], ['7', 'd'], ['7', 'c'], ['9', 's'], ['9', 'd'], ['9', 'c'], ['9', 'h'], ['K', 'c']]);
  st.hands[q] = mk([['A', 'h'], ['5', 'd'], ['8', 'c'], ['Q', 'd'], ['K', 'h'], ['2', 's'], ['6', 's'], ['K', 'd'], ['10', 'c'], ['4', 'c']], 300);
  st.turn = p; st.phase = 'discard'; st.takenId = null; st.stock = st.stock.slice(0, 20);
  assert.throws(() => gin.action(st, p, { type: 'knock', card: 100 }), /10 or less/);
  st.hands[p][10].id = 111;
  n = gin.action(st, p, { type: 'knock', card: 111 });
  assert.equal(n.knock.gin, true);
  assert.equal(n.result.kind, 'gin');
  assert.equal(n.scores[p], 25 + G.deadwood(st.hands[q]));
});

test('ginrummy: layoffs reduce the opponent deadwood', () => {
  const st = setup();
  const [p, q] = st.order;
  st.hands[p] = mk([['2', 'h'], ['3', 'h'], ['4', 'h'], ['7', 's'], ['7', 'd'], ['7', 'c'], ['9', 's'], ['9', 'd'], ['9', 'c'], ['3', 'c'], ['K', 'c']]);
  st.hands[q] = mk([['5', 'h'], ['7', 'h'], ['Q', 'h'], ['J', 'd'], ['Q', 'd'], ['2', 's'], ['6', 's'], ['K', 'd'], ['10', 'c'], ['4', 'c']], 300);
  st.turn = p; st.phase = 'discard'; st.takenId = null; st.stock = st.stock.slice(0, 20);
  let n = gin.action(st, p, { type: 'knock', card: st.hands[p][10].id });
  const view = gin.privateView(n, q);
  assert.ok(view.layoffs.length >= 2); // 5h (run 2-4h) and 7h (set of sevens)
  assert.throws(() => gin.action(n, q, { type: 'layoff', card: 300, meld: 1 }), /fit/);
  const idx = n.knock.melds.findIndex(m => m.type === 'run');
  n = gin.action(n, q, { type: 'layoff', card: 300, meld: idx });
  assert.equal(n.hands[q].length, 9);
  assert.ok(gin.publicView(n).reveal.laid.includes(300));
  n = gin.action(n, q, { type: 'layoffAll' });
  assert.ok(n.hands[q].every(c => c.id !== 301));
});

test('ginrummy: upcard stage, stock-only draw, no throw-back', () => {
  let st = setup();
  const first = st.turn, second = st.order.find(x => x !== first);
  st = gin.action(st, first, { type: 'pass' });
  assert.equal(st.turn, second);
  st = gin.action(st, second, { type: 'pass' });
  assert.equal(st.turn, first); assert.equal(st.phase, 'draw'); assert.equal(st.stockOnly, true);
  assert.throws(() => gin.action(st, first, { type: 'drawDiscard' }), /stock/);
  st = gin.action(st, first, { type: 'drawStock' });
  assert.equal(st.hands[first].length, 11);
  st = gin.action(st, first, { type: 'discard', card: st.hands[first][0].id });
  st = gin.action(st, second, { type: 'drawDiscard' });
  assert.throws(() => gin.action(st, second, { type: 'discard', card: st.takenId }), /throw back/);
  const pv = gin.privateView(st, first);
  assert.equal(pv.hand.length, 10); assert.equal(pv.discardTop.length >= 1, true);
  assert.equal(pv.hands, undefined); // the opponent's hand never leaks
});

function randomGame(seats) {
  let st = gin.create(seats, {});
  for (let i = 0; i < 20000 && !st.finished; i++) {
    const cur = st.phase === 'scored' ? null : st.turn;
    if (st.phase === 'scored') {
      for (const id of seats) if (!st.ready[id]) { st = gin.action(st, id, { type: 'next' }); break; }
      if (st.phase === 'scored' && st.order.every(id => id.startsWith('cpu') || st.ready[id])) st = gin.tick(st, Date.now());
      else if (st.phase === 'scored' && !seats.length) st = gin.tick(st, Date.now());
      continue;
    }
    if (cur.startsWith('cpu')) { assert.ok(st.wakeAt, 'bot turn needs a wakeAt'); st = gin.tick(st, st.wakeAt + 1); continue; }
    const pv = gin.privateView(st, cur);
    const r = (n) => Math.floor(Math.random() * n);
    let a;
    if (st.phase === 'upcard') a = { type: r(2) ? 'take' : 'pass' };
    else if (st.phase === 'draw') a = { type: st.stockOnly || r(2) ? 'drawStock' : 'drawDiscard' };
    else if (st.phase === 'discard') {
      const ok = pv.hand.filter(c => c.id !== st.takenId);
      const bd = pv.hand.find(c => c.id === pv.suggest);
      a = pv.after[pv.suggest] <= 10 && r(2) ? { type: 'knock', card: pv.suggest } : { type: 'discard', card: (bd && r(2) ? bd : ok[r(ok.length)]).id };
    } else if (st.phase === 'layoff') a = r(2) ? { type: 'layoffAll' } : { type: 'done' };
    st = gin.action(st, cur, a);
    for (const id of seats) assert.equal(st.hands[id].length <= 11, true, 'hand size sane');
  }
  return st;
}
test('ginrummy: random games against the computer and between two people finish', () => {
  for (const seats of [['a'], ['a', 'b'], ['a']]) {
    const st = randomGame(seats);
    assert.equal(st.finished, true);
    const v = gin.publicView(st);
    assert.equal(v.results.length, 2);
    assert.equal(v.results.filter(r => r.win).length, 1);
    assert.ok(Math.max(...st.order.map(id => st.scores[id])) >= 100);
  }
});
