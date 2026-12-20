// Spin & Solve — spin the wheel, call letters, solve the hidden phrase. Everyone plays from a phone.
'use strict';
const { rand, shuffle, clone } = require('../lib/util');
const PUZZLES = require('../lib/spinsolve-puzzles');

// 24 wedges, clockwise from the top. Numbers are cash per letter.
const WEDGES = [2500, 300, 500, 450, 600, 700, 'BUST', 650, 'SKIP', 900, 500, 350, 600, 500, 400, 550, 800, 300, 'BUST', 700, 500, 900, 400, 'SKIP'];
const VOWELS = 'AEIOU';
const VOWEL_COST = 250;
const MIN_WIN = 1000;        // a round winner banks at least this
const SPIN_MS = 4200;        // how long the wheel turns
const ROUND_PAUSE_MS = 6000; // the solved board stays up this long
const COLS = 14, ROWS = 4;

const isLetter = (ch) => ch >= 'A' && ch <= 'Z';
const lettersOf = (s) => s.toUpperCase().replace(/[^A-Z]/g, '');

// Lay a phrase out on the board: greedy word wrap, rows centred.
function layout(text) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const rows = [];
  for (const w of words) {
    const last = rows[rows.length - 1];
    if (last && last.length + 1 + w.length <= COLS) rows[rows.length - 1] = `${last} ${w}`;
    else rows.push(w);
  }
  return rows;
}
const fits = (text) => { const r = layout(text); return r.length <= ROWS && r.every(x => x.length <= COLS); };

function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq, round: st.round }; }
const cur = (st) => st.order[st.turn];
function nextPlayer(st) { st.turn = (st.turn + 1) % st.order.length; st.phase = 'turn'; st.wedge = null; }
const hidden = (st, set) => [...new Set(lettersOf(st.puzzle.text))].filter(ch => set.includes(ch) && !st.used.includes(ch));
const consonantsLeft = (st) => hidden(st, 'BCDFGHJKLMNPQRSTVWXYZ').length;
const vowelsLeft = (st) => hidden(st, VOWELS).length;
const count = (st, ch) => lettersOf(st.puzzle.text).split('').filter(c => c === ch).length;

function startRound(st) {
  const pool = PUZZLES.filter((p, i) => !st.usedPuzzles.includes(i) && fits(p.text));
  const pick = pool.length ? pool[rand(pool.length)] : PUZZLES[rand(PUZZLES.length)];
  st.usedPuzzles.push(PUZZLES.indexOf(pick));
  st.puzzle = { cat: pick.cat, text: pick.text.toUpperCase() };
  st.used = [];
  st.bank = Object.fromEntries(st.order.map(id => [id, 0]));
  st.phase = 'turn'; st.wedge = null; st.wakeAt = null;
  st.turn = (st.round - 1) % st.order.length; // the first turn rotates each round
}

function winRound(st, pid, how) {
  const won = Math.max(st.bank[pid], MIN_WIN);
  st.total[pid] += won;
  st.roundWins.push({ round: st.round, id: pid, won });
  event(st, { kind: 'solved', by: pid, won, how, answer: st.puzzle.text });
  st.phase = 'roundover'; st.wedge = null;
  st.wakeAt = Date.now() + ROUND_PAUSE_MS;
}
function afterReveal(st, pid) { if (!consonantsLeft(st) && !vowelsLeft(st)) winRound(st, pid, 'revealed'); }

module.exports = {
  id: 'spinsolve',
  name: 'Spin & Solve',
  blurb: 'Spin the wheel, call letters and solve the hidden phrase.',
  help: [
    'On your turn: spin the wheel, buy a vowel for $250, or try to solve.',
    'After a spin, call a consonant. You earn the wedge value for every time it appears, and you keep your turn.',
    'A wrong letter, a wrong solve or a Skip passes the turn. Bust wipes out your cash for this round.',
    'Solve the puzzle to bank your round cash (at least $1,000). Most money after the last round wins.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'],
    options: [{ id: 'rounds', label: 'Rounds', default: 3, choices: [{ value: 3, label: '3' }, { value: 4, label: '4' }, { value: 5, label: '5' }] }],
    note: 'Everyone scans the QR code and plays from their phone browser. The TV shows the wheel and the board.',
  },
  WEDGES, VOWEL_COST, SPIN_MS, layout, fits, PUZZLES,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Spin & Solve needs at least one player.');
    const rounds = [3, 4, 5].includes(Number(opts.rounds)) ? Number(opts.rounds) : 3;
    const st = {
      order: shuffle([...seats]), rounds, round: 1, total: Object.fromEntries(seats.map(id => [id, 0])), roundWins: [],
      usedPuzzles: [], seq: 0, spinSeq: 0, lastEvent: null, spin: null, finished: false, wakeAt: null,
    };
    startRound(st);
    return st;
  },

  tick(prev) {
    if (prev.phase === 'spinning') {
      const st = clone(prev);
      const pid = cur(st), w = WEDGES[st.spin.idx];
      st.wakeAt = null;
      if (w === 'BUST') { st.bank[pid] = 0; event(st, { kind: 'bust', by: pid }); nextPlayer(st); }
      else if (w === 'SKIP') { event(st, { kind: 'skip', by: pid }); nextPlayer(st); }
      else { st.wedge = w; st.phase = 'letter'; event(st, { kind: 'spun', by: pid, value: w }); }
      return st;
    }
    if (prev.phase === 'roundover') {
      const st = clone(prev);
      st.wakeAt = null;
      if (st.round >= st.rounds) { st.finished = true; st.phase = 'done'; return st; }
      st.round += 1;
      startRound(st);
      event(st, { kind: 'round', by: cur(st) });
      return st;
    }
    return { ...prev, wakeAt: null };
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.phase === 'spinning') throw new Error('The wheel is still spinning.');
    if (prev.phase === 'roundover') throw new Error('Next round coming up…');
    if (cur(prev) !== pid) throw new Error("It's not your turn.");
    const st = clone(prev);
    const type = a && a.type;

    if (type === 'spin') {
      if (st.phase !== 'turn') throw new Error('Call a consonant first.');
      if (!consonantsLeft(st)) throw new Error('No consonants left — buy a vowel or solve.');
      const idx = rand(WEDGES.length);
      const from = st.spin ? st.spin.to : 0;
      const jitter = rand(11) - 5;                        // land anywhere inside the wedge
      const target = -(idx * 15 + jitter);
      const delta = ((from - target) % 360 + 360) % 360;  // extra turn to line up, always forwards
      const now = Date.now();
      st.spinSeq += 1;
      st.spin = { seq: st.spinSeq, idx, from, to: from - 360 * 4 - delta, at: now, ends: now + SPIN_MS };
      st.phase = 'spinning';
      st.wakeAt = now + SPIN_MS;
      return st;
    }

    if (type === 'letter') {
      if (st.phase !== 'letter') throw new Error('Spin the wheel first.');
      const ch = String(a.letter || '').toUpperCase();
      if (ch.length !== 1 || !isLetter(ch)) throw new Error('Pick a letter.');
      if (VOWELS.includes(ch)) throw new Error('Vowels have to be bought.');
      if (st.used.includes(ch)) throw new Error(`${ch} has already been called.`);
      st.used.push(ch);
      const n = count(st, ch), value = st.wedge;
      if (n) { st.bank[pid] += n * value; st.phase = 'turn'; st.wedge = null; event(st, { kind: 'letter', by: pid, letter: ch, n, value, earned: n * value }); afterReveal(st, pid); }
      else { event(st, { kind: 'letter', by: pid, letter: ch, n: 0, value }); nextPlayer(st); }
      return st;
    }

    if (type === 'vowel') {
      if (st.phase !== 'turn') throw new Error('Call a consonant first.');
      const ch = String(a.letter || '').toUpperCase();
      if (!VOWELS.includes(ch) || ch.length !== 1) throw new Error('Pick a vowel.');
      if (st.used.includes(ch)) throw new Error(`${ch} has already been called.`);
      if (st.bank[pid] < VOWEL_COST) throw new Error(`A vowel costs $${VOWEL_COST} of this round's cash.`);
      st.bank[pid] -= VOWEL_COST;
      st.used.push(ch);
      const n = count(st, ch);
      event(st, { kind: 'vowel', by: pid, letter: ch, n });
      if (n) afterReveal(st, pid); else nextPlayer(st);
      return st;
    }

    if (type === 'solve') {
      if (st.phase !== 'turn') throw new Error('Call a consonant first.');
      const guess = lettersOf(String(a.guess || ''));
      if (!guess) throw new Error('Type your answer.');
      if (guess === lettersOf(st.puzzle.text)) { st.used = [...new Set([...st.used, ...lettersOf(st.puzzle.text)])]; winRound(st, pid, 'solve'); }
      else { event(st, { kind: 'wrong', by: pid, guess: String(a.guess).toUpperCase().slice(0, 60) }); nextPlayer(st); }
      return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const show = st.phase === 'roundover' || st.finished;
    const rows = layout(st.puzzle.text);
    const top = Math.floor((ROWS - rows.length) / 2);
    const board = Array.from({ length: ROWS }, (_, r) => {
      const line = rows[r - top] || '';
      const pad = Math.floor((COLS - line.length) / 2);
      return Array.from({ length: COLS }, (_, c) => {
        const ch = line[c - pad];
        if (ch == null || ch === ' ') return null;              // no tile
        if (!isLetter(ch)) return ch;                            // punctuation is always shown
        return show || st.used.includes(ch) ? ch : '';           // '' = hidden letter
      });
    });
    const busy = st.phase === 'spinning' || st.phase === 'roundover' || st.finished;
    const v = {
      game: 'spinsolve', order: st.order, round: st.round, rounds: st.rounds, category: st.puzzle.cat, board, used: st.used,
      phase: st.phase, turnOf: st.finished ? null : cur(st), current: busy ? null : cur(st), wedge: st.wedge, spin: st.spin,
      bank: st.bank, total: st.total, roundWins: st.roundWins, lastEvent: st.lastEvent, seq: st.seq, finished: st.finished,
      canSpin: consonantsLeft(st) > 0, vowelsLeft: vowelsLeft(st) > 0, vowelCost: VOWEL_COST, wedges: WEDGES,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.total[id]));
      v.results = st.order.map(id => ({ id, score: st.total[id], win: st.total[id] === best, label: `$${st.total[id].toLocaleString('en-US')}` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { const v = module.exports.publicView(st); if (st.order.includes(pid)) v.you = pid; return v; },
};
