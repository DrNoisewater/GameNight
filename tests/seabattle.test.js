'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sb = require('../games/seabattle');

const ships = (fleet) => fleet.map(f => ({ id: f.id, cells: f.cells }));
const row = (r, len) => Array.from({ length: len }, (_, k) => r * 10 + k);
const goodFleet = () => sb.FLEET.map((f, r) => ({ id: f.id, cells: row(r * 2, f.len) }));

test('seabattle: placement validation', () => {
  const st = sb.create(['a', 'b']);
  const ok = goodFleet();
  assert.doesNotThrow(() => sb.action(st, 'a', { type: 'place', ships: ok }));
  const bad = (mut, re) => { const f = goodFleet(); mut(f); assert.throws(() => sb.action(st, 'a', { type: 'place', ships: f }), re); };
  bad(f => { f[0].cells = [0, 1, 2, 3, 14]; }, /straight/);
  bad(f => { f[0].cells = [8, 9, 10, 11, 12]; }, /straight/);          // wraps a row
  bad(f => { f[1].cells = row(0, 4); }, /overlap/);
  bad(f => { f[2].cells = [20, 21]; }, /straight/);                    // wrong length
  bad(f => { f[2].cells = [20, 21, 21]; }, /straight/);
  bad(f => { f.pop(); }, /straight/);
  assert.throws(() => sb.action(st, 'a', { type: 'place', ships: 'x' }));
  assert.throws(() => sb.action(st, 'z', { type: 'place', ships: ok }), /watching/);
});

test('seabattle: vertical ships and hidden fleets', () => {
  const st = sb.create(['a', 'b']);
  const f = goodFleet(); f[0].cells = [0, 10, 20, 30, 40]; f[1].cells = [1, 11, 21, 31]; f[2].cells = [2, 12, 22]; f[3].cells = [3, 13, 23]; f[4].cells = [4, 14];
  const s2 = sb.action(st, 'a', { type: 'place', ships: f });
  assert.equal(sb.privateView(s2, 'a').myFleet.length, 5);
  assert.equal(sb.privateView(s2, 'b').myFleet.length, 0);
  assert.equal(sb.publicView(s2).myFleet, undefined);
});

test('seabattle: full random game finishes', () => {
  for (const players of [['a', 'b'], ['a']]) {
    let st = sb.create(players, { cpu: 'normal' });
    for (const p of players) st = sb.action(st, p, { type: 'place', ships: goodFleet() });
    assert.equal(st.phase, 'battle');
    for (let n = 0; n < 500 && !st.finished; n++) {
      const cur = st.order[st.turn];
      if (cur.startsWith && st.bots.some(b => b.id === cur)) { st = sb.tick(st); continue; }
      const open = st.shots[cur].map((x, i) => x ? -1 : i).filter(i => i >= 0);
      st = sb.action(st, cur, { type: 'fire', at: open[Math.floor(Math.random() * open.length)] });
    }
    assert.ok(st.finished && st.winner);
    assert.throws(() => sb.action(st, 'a', { type: 'fire', at: 0 }), /over/);
  }
});

test('seabattle: turn order and sunk announcement', () => {
  let st = sb.create(['a', 'b']);
  st = sb.action(st, 'a', { type: 'place', ships: goodFleet() });
  st = sb.action(st, 'b', { type: 'place', ships: goodFleet() });
  const first = st.order[st.turn], second = st.order[1 - st.turn];
  assert.throws(() => sb.action(st, second, { type: 'fire', at: 0 }), /not your turn/);
  st = sb.action(st, first, { type: 'fire', at: 80 });            // destroyer at row 8, cell 80
  assert.equal(st.lastShot.result, 'hit');
  st = sb.action(st, second, { type: 'fire', at: 99 });
  st = sb.action(st, first, { type: 'fire', at: 81 });
  assert.equal(st.lastShot.result, 'sunk');
  assert.equal(st.lastShot.ship, 'Destroyer');
});
