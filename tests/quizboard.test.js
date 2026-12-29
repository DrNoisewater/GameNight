'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const g = require('../games/quizboard');

const pick = (st) => { for (let c = 0; c < 6; c++) for (let r = 0; r < 5; r++) if (!st.board[c].clues[r].used) return { c, r }; };
const mk = (opts) => g.create(['p1', 'p2'], opts);
const startClue = (st) => { const p = pick(st); return g.action(st, st.chooser, { type: 'pick', ...p }); };
const jump = (st, t) => g.tick(st, t);

test('pace option and help line', () => {
  assert.equal(mk({}).pace, 'relaxed');
  assert.equal(mk({ pace: 'fast' }).pace, 'fast');
  assert.ok(g.help.includes('Tap BUZZ when it lights up. First in gets to answer.'));
  assert.equal(g.setup.options.find(o => o.id === 'pace').default, 'relaxed');
});
test('read time scales with clue length', () => {
  let st = startClue(mk({}));
  const a = st.ends - Date.now();
  assert.ok(a >= 3000 && a <= 8100);
});
test('early buzz gives a short lockout, not an answer', () => {
  let st = startClue(mk({}));
  st = g.action(st, 'p1', { type: 'buzz' });
  assert.equal(st.phase, 'read');
  assert.ok(st.early.p1 > Date.now());
  st = jump(st, st.ends);
  assert.equal(st.phase, 'buzz');
  st.early.p1 = Date.now() + 400;
  assert.throws(() => g.action(st, 'p1', { type: 'buzz' }), /Locked out/);
  st = g.action(st, 'p2', { type: 'buzz' });
  assert.equal(st.phase, 'answer');
  assert.equal(st.answerer, 'p2');
});
test('answers are locked right after winning the buzz', () => {
  let st = startClue(mk({}));
  st = jump(st, st.ends);
  st = g.action(st, 'p1', { type: 'buzz' });
  assert.ok(st.openAt > Date.now());
  assert.throws(() => g.action(st, 'p1', { type: 'answer', choice: 0 }), /unlock/);
  assert.throws(() => g.action(st, 'p2', { type: 'answer', choice: 0 }), /turn/);
  st.openAt = Date.now() - 1;
  const ok = st.board[st.clue.c].clues[st.clue.r].answer;
  const out = g.action(st, 'p1', { type: 'answer', choice: ok });
  assert.equal(out.phase, 'reveal');
  assert.ok(out.scores.p1 > 0);
  assert.ok(out.ends - Date.now() >= 5000);
});
test('wrong answer locks you out, others get a pause then buzz', () => {
  let st = startClue(mk({}));
  st = jump(st, st.ends);
  st = g.action(st, 'p1', { type: 'buzz' });
  st.openAt = Date.now() - 1;
  const wrong = (st.board[st.clue.c].clues[st.clue.r].answer + 1) % 4;
  st = g.action(st, 'p1', { type: 'answer', choice: wrong });
  assert.equal(st.phase, 'read'); assert.equal(st.reopen, true);
  assert.throws(() => g.action(st, 'p1', { type: 'buzz' }), /already/);
  st = jump(st, st.ends);
  assert.equal(st.phase, 'buzz');
  const pv = g.privateView(st, 'p2');
  assert.deepEqual(pv.locked, ['p1']);
});
test('a full solo game with computer players finishes', () => {
  let st = mk({ pace: 'fast', rounds: 1 }), t = Date.now(), guard = 0;
  while (!st.finished && guard++ < 5000) {
    if (st.phase === 'pick' && ['p1', 'p2'].includes(st.chooser)) st = g.action(st, st.chooser, { type: 'pick', ...pick(st) });
    else if (st.phase === 'wager' && st.phase) st = g.action(st, st.chooser, { type: 'wager', amount: 5 });
    else if (st.phase === 'fwager' && st.finalists.includes('p1') && !('p1' in st.final.wagers)) st = g.action(st, 'p1', { type: 'wager', amount: 0 });
    else { t = Math.max(t, st.wakeAt || t) + 50; st = g.tick(st, t); }
    // Never freeze: a human-less step must always have a wake time.
    if (!st.finished) assert.ok(st.wakeAt != null || ['pick', 'wager', 'fwager'].includes(st.phase) || st.phase === 'fanswer');
  }
  assert.ok(st.finished, 'game ended');
});
