// Sudoku Race — everyone gets the same puzzle; the first to fill the grid correctly wins.
// The TV never sees digits, only which players have filled which squares.
'use strict';
const { clone } = require('../lib/util');
const sudoku = require('../lib/sudoku');

const LOCK_MS = 5000;
const CHECK_COOLDOWN_MS = 8000;
const GET_READY_MS = 3500;

const progressOf = (st, id) => {
  let n = 0;
  const g = st.grids[id];
  for (let i = 0; i < 81; i++) if (!st.puzzle[i] && g[i]) n++;
  return n;
};
const solvedBy = (st, id) => st.grids[id].every((d, i) => d === st.solution[i]);
const total = (st) => st.puzzle.filter(d => !d).length;

function finish(st, now) {
  st.finished = true; st.wakeAt = null; st.endedAt = now;
  const fin = st.order.filter(id => st.finishedAt[id] != null).sort((a, b) => st.finishedAt[a] - st.finishedAt[b]);
  const rest = st.order.filter(id => st.finishedAt[id] == null).sort((a, b) => progressOf(st, b) - progressOf(st, a));
  st.ranking = [...fin, ...rest];
}

const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

module.exports = {
  id: 'sudokurace',
  name: 'Sudoku Race',
  blurb: 'Same sudoku for everyone. First to solve it wins.',
  help: [
    'Everyone gets the same sudoku on their phone. Fill every square so each row, column and 3 × 3 box holds 1 to 9 once.',
    'The TV never shows the numbers, only coloured dots for the squares each player has filled.',
    'Wrong entries lock that square for 5 seconds (or you check your grid when you choose, depending on the setting).',
    'First to finish the grid wins. Everyone else is ranked by finishing time, then by squares filled.',
  ],
  minPlayers: 1,
  maxPlayers: 8,
  setup: {
    seatKinds: ['phone'],
    options: [
      { id: 'difficulty', label: 'Puzzle', default: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] },
      { id: 'mode', label: 'Wrong entries', default: 'now', choices: [{ value: 'now', label: 'Show at once (5s lockout)' }, { value: 'check', label: 'Only when you check' }] },
      { id: 'ending', label: 'Game ends', default: 'first', choices: [{ value: 'first', label: 'When someone finishes' }, { value: 'all', label: 'When everyone finishes' }] },
      { id: 'time', label: 'Time limit', default: 1200, choices: [{ value: 600, label: '10 min' }, { value: 1200, label: '20 min' }, { value: 1800, label: '30 min' }, { value: 2700, label: '45 min' }] },
    ],
    note: 'Phones only. Everyone solves the same puzzle at the same time.',
  },

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Sudoku Race needs at least one player.');
    const difficulty = ['easy', 'medium', 'hard'].includes(opts.difficulty) ? opts.difficulty : 'medium';
    const { puzzle, solution } = sudoku.generate(difficulty);
    const now = Date.now();
    const st = {
      order: [...seats], difficulty, mode: opts.mode === 'check' ? 'check' : 'now', ending: opts.ending === 'all' ? 'all' : 'first',
      puzzle, solution, startsAt: now + GET_READY_MS, endsAt: now + GET_READY_MS + (opts.time || 1200) * 1000,
      grids: {}, locks: {}, feedback: {}, checks: {}, lastCheck: {}, finishedAt: {}, finished: false, ranking: null,
    };
    for (const id of seats) { st.grids[id] = puzzle.slice(); st.locks[id] = {}; st.feedback[id] = null; st.checks[id] = { seq: 0, wrong: [] }; st.lastCheck[id] = 0; st.finishedAt[id] = null; }
    st.wakeAt = st.endsAt;
    return st;
  },

  tick(prev, now) {
    if (prev.finished) return { ...prev, wakeAt: null };
    if (now >= prev.endsAt - 50) { const st = clone(prev); finish(st, now); return st; }
    return prev;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this race.");
    if (prev.finished) throw new Error('The race is over.');
    const now = Date.now();
    if (now < prev.startsAt) throw new Error('Get ready…');
    if (now > prev.endsAt) throw new Error('Time is up!');
    if (prev.finishedAt[pid] != null) throw new Error('You already finished!');
    const st = clone(prev);
    const g = st.grids[pid];
    const seq = (prev.feedback[pid]?.seq || 0) + 1;
    const fb = (result, extra = {}) => { st.feedback[pid] = { seq, result, ...extra }; return st; };
    for (const k of Object.keys(st.locks[pid])) if (st.locks[pid][k] <= now) delete st.locks[pid][k];

    if (a.type === 'check') {
      if (st.mode !== 'check') throw new Error('Mistakes show up on their own in this game.');
      if (now - st.lastCheck[pid] < CHECK_COOLDOWN_MS) throw new Error('Wait a few seconds before checking again.');
      st.lastCheck[pid] = now;
      const wrong = [];
      for (let i = 0; i < 81; i++) if (g[i] && g[i] !== st.solution[i]) wrong.push(i);
      st.checks[pid] = { seq: st.checks[pid].seq + 1, wrong };
      return fb(wrong.length ? 'wrongs' : 'allgood', { count: wrong.length });
    }

    if (a.type !== 'set' && a.type !== 'erase') throw new Error('Unknown action.');
    const cell = Number(a.cell);
    if (!Number.isInteger(cell) || cell < 0 || cell > 80) throw new Error('No such square.');
    if (st.puzzle[cell]) return fb('given', { cell });

    if (a.type === 'erase') {
      if (st.mode === 'now' && g[cell] === st.solution[cell]) return fb('kept', { cell });
      g[cell] = 0;
      st.checks[pid].wrong = st.checks[pid].wrong.filter(c => c !== cell);
      return fb('erased', { cell });
    }

    const digit = Number(a.digit);
    if (!Number.isInteger(digit) || digit < 1 || digit > 9) throw new Error('Digits are 1 to 9.');
    if (st.mode === 'now') {
      if (g[cell]) return fb('kept', { cell });
      if (st.locks[pid][cell]) return fb('locked', { cell });
      if (digit !== st.solution[cell]) { st.locks[pid][cell] = now + LOCK_MS; return fb('wrong', { cell, until: now + LOCK_MS }); }
    }
    g[cell] = digit;
    st.checks[pid].wrong = st.checks[pid].wrong.filter(c => c !== cell);
    fb('ok', { cell });
    if (solvedBy(st, pid)) {
      st.finishedAt[pid] = now;
      if (st.ending === 'first' || st.order.every(id => st.finishedAt[id] != null)) finish(st, now);
    }
    return st;
  },

  publicView(st) {
    const fills = Array.from({ length: 81 }, () => []);
    st.order.forEach((id, k) => { const g = st.grids[id]; for (let i = 0; i < 81; i++) if (!st.puzzle[i] && g[i]) fills[i].push(k); });
    const v = {
      game: 'sudokurace', order: st.order, difficulty: st.difficulty, mode: st.mode, ending: st.ending,
      startsAt: st.startsAt, endsAt: st.endsAt, finished: st.finished,
      givens: st.puzzle.map(d => d ? 1 : 0).join(''), fills, goal: total(st),
      progress: Object.fromEntries(st.order.map(id => [id, progressOf(st, id)])),
      finishedAt: st.finishedAt,
      finishOrder: st.order.filter(id => st.finishedAt[id] != null).sort((a, b) => st.finishedAt[a] - st.finishedAt[b]),
    };
    if (st.finished) {
      const first = v.finishOrder[0];
      v.results = st.ranking.map(id => ({
        id, score: st.finishedAt[id] != null ? total(st) : progressOf(st, id),
        label: st.finishedAt[id] != null ? `Solved ${mmss(st.finishedAt[id] - st.startsAt)}` : `${progressOf(st, id)}/${total(st)}`,
        win: id === first,
      }));
      v.resultTitle = first ? undefined : 'Time’s up!';
      v.resultNote = first ? null : 'Nobody solved it in time.';
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.order.includes(pid)) {
      v.you = pid; v.puzzle = st.puzzle; v.grid = st.grids[pid]; v.locks = st.locks[pid];
      v.feedback = st.feedback[pid]; v.wrong = st.checks[pid].wrong; v.checkSeq = st.checks[pid].seq;
      v.lastCheck = st.lastCheck[pid]; v.myFinish = st.finishedAt[pid];
      if (st.finished) v.solution = st.solution;
    }
    return v;
  },
};
