'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const MG = require('../games/minigolf');

let sd = 1;
const seed = (n) => { sd = n >>> 0; }, rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
const copy = (x) => JSON.parse(JSON.stringify(x));
const act = (s, id, a) => copy(MG.action(s, id, a)); // through JSON, as the server's save file does

test('full rounds: stroke limit, turn order, lowest score wins, phones never get the ball path', () => {
  const [haunted, pirate] = MG.setup.options[0].choices.map(c => c.value);
  const length = MG.setup.options[1].default;
  for (const [seats, course] of [[['a'], haunted], [['a', 'b', 'c', 'd'], pirate]]) {
    seed(1250 + seats.length);
    let st = copy(MG.create(seats, { course, length })), now = Date.now();
    for (let steps = 0; !st.finished; steps++) {
      assert.ok(steps < 1500, 'mini golf did not finish');
      const v = MG.publicView(st);
      for (const id of seats) assert.ok(v.balls[id].strokes <= v.maxStrokes, 'too many strokes');
      const other = seats.find(id => id !== st.current);
      if (st.phase === 'aim') {
        if (other) assert.throws(() => act(st, other, { type: 'putt', a: 0, p: 0.5 }), /turn/);
        assert.throws(() => act(st, st.current, { type: 'putt', a: 'x', p: 0.5 }), /try again/i);
        st = act(st, st.current, { type: 'putt', a: v.aim + (rnd() - 0.5) * 0.5, p: 0.2 + rnd() * 0.7 });
        assert.throws(() => act(st, st.current, { type: 'putt', a: 0, p: 0.5 }), /stop/, 'no putting while the ball rolls');
        const pv = MG.privateView(st, seats[0]);
        assert.ok(!JSON.stringify(pv).includes('"path"') && pv.shot.result === null, 'phones must not get the ball path');
      } else {
        assert.ok(st.wakeAt, `stuck in ${st.phase}`);
        now = Math.max(now + 1, st.wakeAt);
        st = copy(MG.tick(st, now));
      }
    }
    const v = MG.publicView(st);
    assert.deepEqual(v.results.map(r => r.id).sort(), [...seats].sort());
    for (const id of seats) {
      assert.ok(st.scores[id].every(n => n >= 1 && n <= v.maxStrokes), 'every hole has a score');
      assert.equal(v.results.find(r => r.id === id).score, st.scores[id].reduce((a, b) => a + b, 0));
    }
    const scores = v.results.map(r => r.score);
    assert.deepEqual(scores, [...scores].sort((a, b) => a - b), 'lowest first');
    for (const r of v.results) assert.equal(r.win, r.score === scores[0]);
  }
});

test('a hole layout is served for every hole of every course, and nothing else', () => {
  for (const c of MG.setup.options[0].choices) assert.ok(MG.data([c.value, '0']).tee, c.value);
  assert.equal(MG.data(['haunted', '99']), null);
  assert.equal(MG.data(['nope', '0']), null);
});
