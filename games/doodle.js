// Doodle Dash: one player draws on their phone, the TV shows it live, everyone else types guesses.
'use strict';
const fs = require('fs');
const path = require('path');
const { rand, shuffle, clone } = require('../lib/util');

// ---- word bank (data/doodle-words.txt, sections [easy] [medium] [hard]) ----
function loadWords(file) {
  const bank = { easy: [], medium: [], hard: [] };
  let cur = null;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === '#') continue;
    const m = /^\[(easy|medium|hard)\]$/.exec(line);
    if (m) { cur = m[1]; continue; }
    if (!cur) throw new Error('doodle-words.txt: word before any [section]');
    if (!/^[a-z][a-z ]{1,28}$/.test(line)) throw new Error(`doodle-words.txt: bad word "${line}"`);
    bank[cur].push(line);
  }
  for (const k of Object.keys(bank)) if (bank[k].length < 10) throw new Error(`doodle-words.txt: section [${k}] is too short`);
  return bank;
}
const WORDS = loadWords(path.join(__dirname, '..', 'data', 'doodle-words.txt'));

// ---- limits ----
const CANVAS_W = 1000, CANVAS_H = 750;       // drawing coordinates (4:3)
const MAX_POINTS = 3000;                      // total points kept per drawing
const MAX_STROKES = 250;
const MAX_BATCH_POINTS = 600;                 // points in one request
const MAX_BATCH_SEGS = 20;
const PALETTE = 6;                            // colour indexes 0..5, 6 = eraser
const PICK_MS = 20000, REVEAL_MS = 7000;
const DIFF_MULT = { easy: 1, medium: 1.2, hard: 1.4 };
const LABELS = ['easy', 'medium', 'hard'];

// ---- guess matching ----
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
// Singular forms a word could be: "cakes" -> cake/cak, "boxes" -> box, "cherries" -> cherry.
function forms(w) {
  const f = new Set([w]);
  if (w.length > 3 && w.endsWith('s')) f.add(w.slice(0, -1));
  if (w.length > 4 && w.endsWith('es')) f.add(w.slice(0, -2));
  if (w.length > 4 && w.endsWith('ies')) f.add(w.slice(0, -3) + 'y');
  return f;
}
function sameWord(a, b) { const x = norm(a), y = norm(b); if (!x || !y) return false; const fy = forms(y); for (const v of forms(x)) if (fy.has(v)) return true; return false; }
function oneOff(a, b) {   // exactly one letter changed, added, dropped (or two letters swapped)
  const x = norm(a), y = norm(b);
  if (x.length < 4 || x === y) return false;
  if (Math.abs(x.length - y.length) > 1) return false;
  if (x.length === y.length) {
    let d = 0, first = -1;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { d++; if (first < 0) first = i; }
    if (d === 1) return true;
    return d === 2 && x[first] === y[first + 1] && x[first + 1] === y[first];
  }
  const [s, l] = x.length < y.length ? [x, y] : [y, x];
  let i = 0; while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
}

function pickChoices(used) {
  const out = [];
  for (const lvl of LABELS) {
    const fresh = WORDS[lvl].filter(w => !used.includes(w));
    const pool = fresh.length ? fresh : WORDS[lvl];
    out.push({ word: pool[rand(pool.length)], level: lvl });
  }
  return out;
}
const letterIdx = (w) => [...w].map((c, i) => c === ' ' ? -1 : i).filter(i => i >= 0);
const strokePoints = (strokes) => strokes.reduce((n, s) => n + s.p.length / 2, 0);

function startTurn(st, now) {
  st.drawer = st.order[st.turn % st.order.length];
  st.phase = 'pick'; st.choices = pickChoices(st.used); st.word = null; st.level = null;
  st.strokes = []; st.ver += 1; st.guessed = {}; st.feed = []; st.close = {}; st.hints = []; st.endsAt = null; st.startAt = null; st.full = false;
  st.reveal = null; st.wakeAt = now + PICK_MS;
}
function beginDraw(st, now, i) {
  const c = st.choices[i];
  st.word = c.word; st.level = c.level; st.used.push(c.word); st.choices = null;
  st.phase = 'draw'; st.startAt = now; st.endsAt = now + st.duration * 1000;
  const idx = shuffle(letterIdx(c.word));
  const n = idx.length;
  st.hints = [];
  if (n >= 3) st.hints.push({ at: now + Math.round(st.duration * 500), i: idx[0] });
  if (n >= 5) st.hints.push({ at: now + Math.round(st.duration * 750), i: idx[1] });
  armTimer(st);
}
function armTimer(st) {
  const next = st.hints.filter(h => !h.shown).map(h => h.at);
  next.push(st.endsAt);
  st.wakeAt = Math.min(...next);
}
function maskOf(st, full) {
  return [...st.word].map((ch, i) => ch === ' ' ? ' ' : (full || st.hints.some(h => h.shown && h.i === i)) ? ch : '_');
}
function endTurn(st, now) {
  const got = Object.entries(st.guessed).sort((a, b) => a[1].at - b[1].at).map(([id, g]) => ({ id, pts: g.pts }));
  st.reveal = { word: st.word, got, drawerPts: st.drawerPts || 0 };
  st.phase = 'reveal'; st.wakeAt = now + REVEAL_MS; st.endsAt = null;
}
function nextTurn(st, now) {
  st.turn += 1;
  if (st.turn >= st.turns) { st.phase = 'done'; st.finished = true; st.wakeAt = null; st.word = null; return; }
  st.drawerPts = 0;
  startTurn(st, now);
}
const guessers = (st) => st.order.filter(id => id !== st.drawer);

module.exports = {
  id: 'doodle',
  name: 'Doodle Dash',
  category: 'party',
  blurb: 'Draw on your phone, the TV shows it, everyone else guesses fast.',
  help: [
    'Each turn one player draws a secret word on their phone. Pick one of three words: harder ones are worth more.',
    'Everyone else types guesses on their phone. The faster you get it, the more points you score.',
    'The drawer scores too when people guess. No letters or numbers in your drawing!',
    'Letter hints appear as the time runs down. Everyone gets the same number of turns to draw.',
  ],
  minPlayers: 2, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'],
    options: [
      { id: 'time', label: 'Time to draw', default: '80', choices: [{ value: '60', label: '60 seconds' }, { value: '80', label: '80 seconds' }, { value: '120', label: '2 minutes' }] },
      { id: 'rounds', label: 'Turns each', default: '1', choices: [{ value: '1', label: 'Draw once' }, { value: '2', label: 'Draw twice' }] },
    ],
    note: 'Everyone plays on their phone: one draws, the rest guess. Needs 2 to 8 players.',
  },
  CANVAS_W, CANVAS_H, MAX_POINTS, MAX_STROKES, MAX_BATCH_POINTS, WORDS, sameWord, oneOff, norm,

  create(seats, opts = {}) {
    if (seats.length < 2 || seats.length > 8) throw new Error('Doodle Dash is for 2 to 8 players.');
    const duration = [60, 80, 120].includes(Number(opts.time)) ? Number(opts.time) : 80;
    const rounds = Number(opts.rounds) === 2 ? 2 : 1;
    const st = {
      order: [...seats], duration, rounds, turn: 0, turns: seats.length * rounds,
      scores: Object.fromEntries(seats.map(id => [id, 0])), used: [], ver: 0, seq: 0, drawerPts: 0,
      finished: false, last: null, wakeAt: null,
    };
    startTurn(st, Date.now());
    return st;
  },

  tick(prev, now) {
    if (prev.finished || prev.wakeAt == null || now < prev.wakeAt) return prev;
    const st = clone(prev);
    if (st.phase === 'pick') { beginDraw(st, now, 1); st.seq += 1; st.last = { kind: 'auto', seq: st.seq }; return st; }
    if (st.phase === 'draw') {
      for (const h of st.hints) if (!h.shown && now >= h.at) { h.shown = true; st.seq += 1; st.last = { kind: 'hint', seq: st.seq }; }
      if (now >= st.endsAt) { st.seq += 1; st.last = { kind: 'timeup', seq: st.seq }; endTurn(st, now); } else armTimer(st);
      return st;
    }
    if (st.phase === 'reveal') { nextTurn(st, now); st.seq += 1; st.last = { kind: 'turn', seq: st.seq }; return st; }
    st.wakeAt = null; return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev);
    const now = Date.now();
    a = a || {};

    if (a.type === 'pick') {
      if (st.phase !== 'pick') throw new Error('The word is already chosen.');
      if (pid !== st.drawer) throw new Error("Only the drawer picks the word.");
      const i = Number(a.index);
      if (!Number.isInteger(i) || i < 0 || i > 2) throw new Error('Pick one of the three words.');
      beginDraw(st, now, i); st.seq += 1; st.last = { kind: 'start', seq: st.seq };
      return st;
    }

    if (a.type === 'next') {
      if (st.phase !== 'reveal') throw new Error('Not yet.');
      nextTurn(st, now); st.seq += 1; st.last = { kind: 'turn', seq: st.seq };
      return st;
    }

    if (a.type === 'draw' || a.type === 'undo' || a.type === 'clear') {
      if (pid !== st.drawer) throw new Error("You're not drawing right now.");
      if (st.phase !== 'draw') throw new Error(st.phase === 'pick' ? 'Pick a word first.' : 'Time is up.');
      if (a.type === 'undo') { st.strokes.pop(); st.ver += 1; st.full = strokePoints(st.strokes) >= MAX_POINTS; return st; }
      if (a.type === 'clear') { st.strokes = []; st.ver += 1; st.full = false; return st; }
      const segs = Array.isArray(a.segs) ? a.segs : [];
      if (!segs.length) throw new Error('Nothing to draw.');
      if (segs.length > MAX_BATCH_SEGS) throw new Error('Too much at once.');
      let batch = 0, room = MAX_POINTS - strokePoints(st.strokes), added = 0;
      for (const s of segs) {
        const id = Math.trunc(Number(s && s.id));
        const c = Math.trunc(Number(s && s.c)), w = Math.trunc(Number(s && s.w));
        if (!Number.isFinite(id) || !(c >= 0 && c <= PALETTE) || !(w === 0 || w === 1)) throw new Error('That stroke was not understood.');
        const raw = Array.isArray(s.p) ? s.p : [];
        const pts = [];
        for (let i = 0; i + 1 < raw.length; i += 2) {
          if (batch >= MAX_BATCH_POINTS) break;
          const x = Math.round(Number(raw[i])), y = Math.round(Number(raw[i + 1]));
          if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('That stroke was not understood.');
          if (room <= 0) break;
          pts.push(Math.min(CANVAS_W, Math.max(0, x)), Math.min(CANVAS_H, Math.max(0, y)));
          batch++; room--;
        }
        if (!pts.length) continue;
        let tgt = st.strokes.length && st.strokes[st.strokes.length - 1].id === id ? st.strokes[st.strokes.length - 1] : null;
        if (!tgt) {
          if (st.strokes.length >= MAX_STROKES) { st.full = true; continue; }
          tgt = { id, c, w, p: [] }; st.strokes.push(tgt);
        }
        tgt.p.push(...pts); added += pts.length / 2;
      }
      if (room <= 0) st.full = true;
      if (!added) { if (st.full) throw new Error('Out of ink! Undo or clear to keep drawing.'); return prev; }
      st.ver += 1;
      return st;
    }

    if (a.type === 'guess') {
      if (st.phase !== 'draw') throw new Error(st.phase === 'pick' ? 'Wait for the drawer to pick a word.' : 'Round is over.');
      if (pid === st.drawer) throw new Error("You're drawing, so no guessing!");
      if (st.guessed[pid]) throw new Error('You already got it. Hush!');
      const text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!text) throw new Error('Type a guess first.');
      st.seq += 1;
      if (sameWord(text, st.word)) {
        const total = st.endsAt - st.startAt;
        const left = Math.max(0, st.endsAt - now);
        const pts = Math.round((100 + 300 * left / total) * DIFF_MULT[st.level]);
        const dp = Math.round(pts * 0.4);
        st.guessed[pid] = { at: now, pts };
        st.scores[pid] += pts; st.scores[st.drawer] += dp; st.drawerPts = (st.drawerPts || 0) + dp;
        st.feed.push({ pid, ok: true, n: st.seq });
        st.last = { kind: 'got', pid, seq: st.seq };
        if (guessers(st).every(id => st.guessed[id])) endTurn(st, now);
      } else {
        const close = oneOff(text, st.word) || [...forms(norm(text))].some(f => oneOff(f, st.word));
        st.feed.push({ pid, text, n: st.seq });
        if (close) st.close[pid] = { n: st.seq, text };
        st.last = { kind: 'guess', pid, seq: st.seq };
      }
      if (st.feed.length > 40) st.feed = st.feed.slice(-40);
      return st;
    }
    throw new Error('Unknown action.');
  },

  // Pen strokes go out as just the new points (see server.js), so the picture is live everywhere without resending the
  // whole game. base/ver let a screen tell whether it already has them.
  delta(before, after, a) {
    if (a.type !== 'draw') return null;
    const last = before.strokes.length - 1, segs = [];
    for (let i = Math.max(0, last); i < after.strokes.length; i++) {
      const s = after.strokes[i], had = i <= last ? before.strokes[i].p.length : 0;
      if (s.p.length > had) segs.push({ i, id: s.id, c: s.c, w: s.w, p: s.p.slice(had) });
    }
    return { turn: after.turn, base: before.ver, ver: after.ver, segs };
  },

  publicView(st) {
    const showWord = (st.phase === 'reveal' || st.finished) && st.word;
    const v = {
      game: 'doodle', order: st.order, phase: st.phase, turn: st.turn, turns: st.turns, rounds: st.rounds,
      round: Math.floor(st.turn / st.order.length) + 1, drawer: st.drawer, scores: st.scores, duration: st.duration,
      strokes: st.phase === 'pick' ? [] : st.strokes, ver: st.ver, full: !!st.full,
      canvas: { w: CANVAS_W, h: CANVAS_H },
      endsAt: st.phase === 'draw' ? st.endsAt : null, nextAt: st.phase === 'reveal' ? st.wakeAt : st.phase === 'pick' ? st.wakeAt : null,
      mask: st.phase === 'draw' ? maskOf(st, false) : showWord ? maskOf(st, true) : null,
      level: st.phase === 'draw' || showWord ? st.level : null,
      got: Object.keys(st.guessed || {}), feed: st.feed || [], last: st.last, seq: st.seq,
      reveal: st.phase === 'reveal' || st.finished ? st.reveal : null, finished: st.finished,
      current: st.finished ? null : st.drawer,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best })).sort((a, b) => b.score - a.score);
      v.resultNote = 'Everyone has had their turn to draw';
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    const mine = st.guessed && st.guessed[pid];
    if (st.phase === 'pick' && pid === st.drawer) v.choices = st.choices.map(c => ({ word: c.word, level: c.level }));
    if (st.phase === 'draw' && (pid === st.drawer || mine)) { v.word = st.word; v.level = st.level; }
    if (mine) v.myPts = mine.pts;
    if (st.close && st.close[pid]) v.close = st.close[pid];
    if (st.phase === 'draw' && pid === st.drawer) v.drawerPts = st.drawerPts || 0;
    return v;
  },
};
