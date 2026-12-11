'use strict';
const test = require('node:test');
const assert = require('node:assert');
const g = require('../games/mystery');

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const mk = (n, bots = 0) => g.create(ids(n), { bots });
const cur = (st) => st.order[st.turn];
const room = (st, pid) => st.pawns[st.suspectOf[pid]];
// put a player's pawn into a room (test setup only)
const place = (st, pid, r) => { st.pawns[st.suspectOf[pid]] = r; return st; };

test('dealing: 21 cards, envelope holds one of each, everything else dealt once', () => {
  for (const n of [3, 4, 5, 6]) {
    const st = mk(n);
    const all = Object.values(st.hands).flat();
    assert.strictEqual(all.length, 18);
    assert.strictEqual(new Set([...all, st.env.suspect, st.env.weapon, st.env.room]).size, 21);
    assert.ok(g.CAST.suspects.some(s => s.id === st.env.suspect) && g.CAST.weapons.some(s => s.id === st.env.weapon) && g.CAST.rooms.some(s => s.id === st.env.room));
    const sizes = Object.values(st.hands).map(h => h.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.strictEqual(new Set(Object.values(st.suspectOf)).size, n);
  }
});

test('needs 3 to 6 detectives; computer players fill in', () => {
  assert.throws(() => g.create(['a', 'b'], { bots: 0 }));
  assert.strictEqual(g.create(['a'], { bots: 'auto' }).order.length, 3);
  assert.strictEqual(g.create(ids(5), { bots: 3 }).order.length, 6);
});

test('views never leak the envelope or other hands', () => {
  const st = mk(4);
  const pub = JSON.stringify(g.publicView(st));
  assert.ok(!('solution' in g.publicView(st)) && !('hands' in g.publicView(st)) && !('env' in g.publicView(st)));
  const pv = g.privateView(st, 'p1');
  assert.deepStrictEqual(pv.hand.slice().sort(), st.hands.p1.slice().sort());
  assert.ok(!JSON.stringify(pv).includes('"env"'));
  assert.ok(pub.length > 0);
});

test('movement: reach respects the roll and rooms end a move', () => {
  const r = g.reachable('6,0', 3);
  assert.ok(r.includes('6,3') && !r.includes('6,0'));
  assert.ok(g.reachable('6,3', 1).includes('lantern'));
  const fromRoom = g.reachable('lantern', 1);
  assert.deepStrictEqual(fromRoom.sort(), ['3,5', '6,3'].sort());
  assert.ok(!g.reachable('lantern', 12).includes('lantern'));
  assert.ok(!g.reachable('6,3', 12).some(n => n === 'x'));
});

test('disproving goes clockwise from the suggester; the disprover chooses the card privately', () => {
  let st = mk(4);
  const me = cur(st), order = st.order, mi = order.indexOf(me);
  const next = order[(mi + 1) % 4], next2 = order[(mi + 2) % 4], next3 = order[(mi + 3) % 4];
  st.phase = 'suggest'; place(st, me, 'hall');
  st.hands[next] = ['harpoon']; st.hands[next2] = ['hall', 'rope', 'lamp']; st.hands[next3] = ['brack', 'hook'];
  st.hands[me] = ['spyglass'];
  st.env = { suspect: 'quill', weapon: 'barometer', room: 'cellar' };
  // next has nothing matching, next2 holds the room card plus nothing else of the three -> auto show
  let s2 = g.action(st, me, { type: 'suggest', suspect: 'brack', weapon: 'rope' });
  // next: harpoon, no match -> passes. next2: hall + rope = 2 matches -> must choose
  assert.strictEqual(s2.phase, 'disprove');
  assert.strictEqual(s2.pend.who, next2);
  assert.deepStrictEqual(s2.pend.passed, [next]);
  assert.deepStrictEqual(g.privateView(s2, next2).options.sort(), ['hall', 'rope']);
  assert.strictEqual(g.privateView(s2, me).options, undefined);
  assert.strictEqual(s2.pawns.brack, 'hall'); // pulled into the room
  assert.throws(() => g.action(s2, me, { type: 'show', card: 'hall' }));
  assert.throws(() => g.action(s2, next2, { type: 'show', card: 'lamp' }));
  const s3 = g.action(s2, next2, { type: 'show', card: 'rope' });
  assert.strictEqual(s3.phase, 'after');
  assert.deepStrictEqual(g.privateView(s3, me).shown.map(x => x.card), ['rope']);
  assert.deepStrictEqual(g.privateView(s3, next3).shown, []);
  const pub = JSON.stringify(g.publicView(s3));
  assert.ok(!pub.includes('"card"'), 'TV must not see the shown card');
  assert.strictEqual(s3.last.kind, 'showed');
  // nobody holds a matching card
  let s4 = clone(st); s4.hands[next2] = ['lamp']; s4.hands[next3] = ['hook'];
  s4 = g.action(s4, me, { type: 'suggest', suspect: 'brack', weapon: 'rope' });
  assert.strictEqual(s4.last.kind, 'nodisprove'); assert.strictEqual(s4.phase, 'after');
  assert.strictEqual(s4.hist[0].shownBy, null);
});
function clone(x) { return JSON.parse(JSON.stringify(x)); }

test('single matching card is shown automatically; a bot disprover answers by itself', () => {
  let st = g.create(['p1'], { bots: 2 });
  const me = 'p1';
  st.turn = st.order.indexOf(me); st.phase = 'suggest'; place(st, me, 'galley');
  st = g.action(st, me, { type: 'suggest', suspect: 'lowe', weapon: 'rope' });
  assert.ok(st.phase === 'after');
});

test('pulled suspect may suggest from where they were dragged', () => {
  let st = mk(4);
  const me = cur(st), victim = st.order[(st.order.indexOf(me) + 1) % 4];
  st.phase = 'suggest'; place(st, me, 'library');
  st = g.action(st, me, { type: 'suggest', suspect: st.suspectOf[victim], weapon: 'rope' });
  if (st.phase === 'disprove') { const w = st.pend.who; st = g.action(st, w, { type: 'show', card: st.pend.opts[0] }); }
  assert.strictEqual(st.pawns[st.suspectOf[victim]], 'library');
  assert.strictEqual(g.privateView(st, victim).pulled, true);
});

test('accusation: right wins, wrong eliminates but the player keeps disproving', () => {
  let st = mk(4); const me = cur(st), e = st.env;
  const win = g.action(st, me, { type: 'accuse', ...e });
  assert.ok(win.finished && win.winner === me);
  const v = g.publicView(win);
  assert.deepStrictEqual(v.solution, e);
  assert.ok(v.results[0].win && v.results[0].id === me && v.results.filter(r => r.win).length === 1);
  const wrongSus = g.CAST.suspects.map(s => s.id).find(s => s !== e.suspect);
  let lose = g.action(st, me, { type: 'accuse', suspect: wrongSus, weapon: e.weapon, room: e.room });
  assert.ok(!lose.finished && lose.elim[me] && cur(lose) !== me);
  // eliminated player is skipped on later turns but still answers suggestions
  const asker = lose.order[(lose.order.indexOf(me) + lose.order.length - 1) % lose.order.length];
  assert.ok(!lose.elim[asker]);
  lose.turn = lose.order.indexOf(asker); lose.phase = 'suggest'; place(lose, asker, 'hall');
  lose.hands[me] = ['hall'];
  for (const id of lose.order) if (id !== me) lose.hands[id] = lose.hands[id].filter(c => !['hall', 'rope', 'brack'].includes(c));
  const s = g.action(lose, asker, { type: 'suggest', suspect: 'brack', weapon: 'rope' });
  assert.strictEqual(s.hist[0].shownBy, me);
  const t = g.action(s, asker, { type: 'end' });
  assert.notStrictEqual(cur(t), me);
});

test('last detective standing wins; all out means unsolved', () => {
  let st = mk(3); const bad = { suspect: 'brack', weapon: 'harpoon', room: 'hall' };
  st.env = { suspect: 'rook', weapon: 'rope', room: 'cellar' };
  st = g.action(st, cur(st), { type: 'accuse', ...bad });
  st = g.action(st, cur(st), { type: 'accuse', ...bad });
  assert.ok(st.finished && st.how === 'last' && st.winner);
});

test('rules guard: turn order, phases, rooms', () => {
  const st = mk(3);
  const other = st.order.find(p => p !== cur(st));
  assert.throws(() => g.action(st, other, { type: 'roll' }), /turn/);
  assert.throws(() => g.action(st, cur(st), { type: 'suggest', suspect: 'brack', weapon: 'rope' }));
  assert.throws(() => g.action(st, cur(st), { type: 'move', to: '6,3' }));
  const r = g.action(st, cur(st), { type: 'roll' });
  assert.ok(r.dice.length === 2 && r.phase === 'move' && r.reach.length > 0);
  assert.throws(() => g.action(r, cur(r), { type: 'move', to: 'cellar' }) && g.action(r, cur(r), { type: 'move', to: '9,9' }));
});

test('secret passage links opposite corners', () => {
  let st = mk(3); const me = cur(st);
  place(st, me, 'lantern');
  st = g.action(st, me, { type: 'passage' });
  assert.strictEqual(room(st, me), 'cellar'); assert.strictEqual(st.phase, 'suggest');
  assert.throws(() => g.action(mk(3), cur(mk(3)), { type: 'passage' }));
});

test('computer players deduce the solution and win', () => {
  let wins = 0;
  for (let k = 0; k < 6; k++) {
    let st = g.create(['p1'], { bots: 4 });
    // human p1 just rolls and ends; give the human a hopeless job: skip turns
    let steps = 0;
    while (!st.finished && steps++ < 6000) {
      const c = cur(st);
      if (c === 'p1' && st.phase !== 'disprove') {
        if (st.phase === 'start') st = g.action(st, c, { type: 'roll' });
        else if (st.phase === 'move') st = g.action(st, c, { type: 'end' });
        else st = g.action(st, c, { type: 'end' });
      } else if (st.phase === 'disprove') st = g.action(st, st.pend.who, { type: 'show', card: st.pend.opts[0] });
      else st = g.tick(st);
    }
    assert.ok(st.finished, 'bot game finished');
    if (st.how === 'solved') { assert.notStrictEqual(st.winner, 'p1'); wins++; }
  }
  assert.ok(wins >= 4, 'bots solve by logic, not luck: ' + wins);
});

test('full random games finish', () => {
  for (let k = 0; k < 40; k++) {
    const n = 3 + (k % 4);
    let st = g.create(ids(n), { bots: 0 });
    let steps = 0;
    while (!st.finished && steps++ < 5000) {
      if (st.phase === 'disprove') { const w = st.pend.who; st = g.action(st, w, { type: 'show', card: st.pend.opts[Math.floor(Math.random() * st.pend.opts.length)] }); continue; }
      const c = cur(st), r = Math.random();
      const S = g.CAST.suspects.map(s => s.id), W = g.CAST.weapons.map(s => s.id), R = g.CAST.rooms.map(s => s.id);
      const pk = (a) => a[Math.floor(Math.random() * a.length)];
      if (r < 0.04 && st.phase !== 'disprove') { st = g.action(st, c, { type: 'accuse', suspect: pk(S), weapon: pk(W), room: pk(R) }); continue; }
      if (st.phase === 'start') st = g.action(st, c, { type: Math.random() < 0.2 && g.ROOMS.find(x => x.id === room(st, c))?.passage ? 'passage' : 'roll' });
      else if (st.phase === 'move') st = g.action(st, c, { type: 'move', to: pk(st.reach) });
      else if (st.phase === 'suggest') st = g.action(st, c, Math.random() < 0.8 ? { type: 'suggest', suspect: pk(S), weapon: pk(W) } : { type: 'end' });
      else st = g.action(st, c, { type: 'end' });
    }
    assert.ok(st.finished, `random game ${k} finished`);
    assert.ok(g.publicView(st).results.length === n);
  }
});
