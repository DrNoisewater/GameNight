// Word Hunt — find words in a shaken letter grid before the timer runs out. Everyone plays at once.
'use strict';
const dict = require('../lib/dict');
const { rand, clone } = require('../lib/util');

const WEIGHTS = { E: 12, A: 9, I: 8, O: 7.5, T: 8, N: 7, S: 7, R: 7, L: 5, H: 4, D: 4, U: 4, C: 3, M: 3, G: 3, P: 3, B: 2, F: 2, Y: 2, W: 2, K: 1, V: 1, X: 0.4, Z: 0.4, J: 0.4, Q: 0.5 };
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const POINTS = (len) => len <= 4 ? 1 : len === 5 ? 2 : len === 6 ? 3 : len === 7 ? 5 : 11;
// Race mode: only the first player to claim a word scores, so short words are worth a little more.
const RACE_POINTS = (len) => len <= 3 ? 1 : len === 4 ? 2 : len === 5 ? 3 : len === 6 ? 5 : len === 7 ? 8 : 12;
const bucket = (len) => Math.min(8, len); // TV columns: 8+, 7, 6 ... down to the minimum length
function possibleByLen(all) { const o = {}; for (const w of all) o[bucket(w.length)] = (o[bucket(w.length)] || 0) + 1; return o; }
function raceScores(st) { const s = Object.fromEntries(st.order.map(id => [id, 0])); for (const c of st.claims) s[c.by] += c.pts; return s; }

function pickLetter() {
  const total = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  let x = rand(Math.round(total * 100)) / 100;
  for (const [l, w] of Object.entries(WEIGHTS)) { if ((x -= w) < 0) return l; }
  return 'E';
}
function neighbours(i, n) {
  const r = Math.floor(i / n), c = i % n, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
  }
  return out;
}
const face = (l) => l === 'Q' ? 'QU' : l;

function solve(grid, n, minLen) {
  const found = new Set();
  const used = new Array(n * n).fill(false);
  function dfs(i, pre) {
    const w = pre + face(grid[i]).toLowerCase();
    if (!dict.isPrefix(w)) return;
    if (w.length >= minLen && dict.has(w)) found.add(w);
    used[i] = true;
    for (const j of neighbours(i, n)) if (!used[j]) dfs(j, w);
    used[i] = false;
  }
  for (let i = 0; i < n * n; i++) dfs(i, '');
  return [...found];
}

function makeGrid(n, minLen) {
  let best = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const g = Array.from({ length: n * n }, pickLetter);
    const vowels = g.filter(l => VOWELS.has(l)).length;
    const rare = g.filter(l => 'JQXZK'.includes(l)).length;
    if (vowels < Math.round(n * n * 0.28) || vowels > Math.round(n * n * 0.5) || rare > (n === 4 ? 1 : 2)) continue;
    const words = solve(g, n, minLen);
    if (!best || words.length > best.words.length) best = { g, words };
    if (words.length >= (n === 4 ? 60 : 140)) break;
  }
  return best;
}

// Find a path spelling `word` (lowercase) on the grid; returns indices or null.
function pathFor(grid, n, word) {
  const used = new Array(n * n).fill(false);
  function go(i, pos) {
    const f = face(grid[i]).toLowerCase();
    if (word.slice(pos, pos + f.length) !== f) return null;
    if (pos + f.length === word.length) return [i];
    used[i] = true;
    for (const j of neighbours(i, n)) if (!used[j]) { const p = go(j, pos + f.length); if (p) { used[i] = false; return [i, ...p]; } }
    used[i] = false;
    return null;
  }
  for (let i = 0; i < n * n; i++) { const p = go(i, 0); if (p) return p; }
  return null;
}

function finish(st) {
  st.finished = true; st.wakeAt = null;
  if (st.mode === 'race') {
    st.scores = raceScores(st);
    st.breakdown = Object.fromEntries(st.order.map(id => [id, st.claims.filter(c => c.by === id).map(c => ({ w: c.w, pts: c.pts, shared: false }))
      .sort((a, b) => b.pts - a.pts || b.w.length - a.w.length || a.w.localeCompare(b.w))]));
    const claimed = new Set(st.claims.map(c => c.w));
    st.missed = st.all.filter(w => !claimed.has(w)).sort((a, b) => b.length - a.length || a.localeCompare(b)).slice(0, 12);
    return;
  }
  const count = {};
  for (const id of st.order) for (const w of st.found[id]) count[w] = (count[w] || 0) + 1;
  const scores = {}, breakdown = {};
  for (const id of st.order) {
    let s = 0;
    breakdown[id] = st.found[id].map(w => {
      const shared = st.cancelShared && st.order.length > 1 && count[w] > 1;
      const pts = shared ? 0 : POINTS(w.length);
      s += pts;
      return { w, pts, shared };
    }).sort((a, b) => b.pts - a.pts || b.w.length - a.w.length || a.w.localeCompare(b.w));
    scores[id] = s;
  }
  st.scores = scores; st.breakdown = breakdown;
  const anyFound = new Set(Object.keys(count));
  st.missed = st.all.filter(w => !anyFound.has(w)).sort((a, b) => b.length - a.length || a.localeCompare(b)).slice(0, 12);
}

module.exports = {
  id: 'wordhunt',
  name: 'Word Hunt',
  blurb: 'Shake the letter grid and find words before time runs out.',
  help: ['Find words by linking touching letters — across, down or diagonally.', 'Each letter can be used once per word. Words need at least 3 letters (4 on the big grid).', 'Longer words score more. Words everyone finds may score nothing.', 'Race mode: the first player to enter a word gets the points for it, and nobody else can claim it. Classic mode: everyone hunts on their own and words found twice may score nothing.', 'Most points when the timer ends wins.'],
  minPlayers: 1,
  maxPlayers: 8,
  setup: {
    seatKinds: ['phone', 'keyboard'],
    options: [
      { id: 'mode', label: 'Scoring', default: 'race', choices: [{ value: 'race', label: 'Race (first to find it scores)' }, { value: 'classic', label: 'Classic' }] },
      { id: 'size', label: 'Grid', default: 4, choices: [{ value: 4, label: '4 × 4' }, { value: 5, label: '5 × 5 (big)' }] },
      { id: 'time', label: 'Timer', default: 180, choices: [{ value: 120, label: '2 min' }, { value: 180, label: '3 min' }, { value: 240, label: '4 min' }] },
      { id: 'minlen', label: 'Shortest word', default: 'auto', choices: [{ value: 'auto', label: 'Standard (3, or 4 on the big grid)' }, { value: 2, label: '2 letters' }, { value: 3, label: '3 letters' }, { value: 4, label: '4 letters' }] },
      { id: 'shared', label: 'Classic only: words more than one player found', default: 'cancel', choices: [{ value: 'cancel', label: 'Score nothing' }, { value: 'keep', label: 'Still count' }] },
    ],
    note: 'Everyone hunts at the same time. Swipe across letters on your phone, or type on a keyboard.',
  },
  POINTS, RACE_POINTS, solve, pathFor,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Word Hunt needs at least one player.');
    const n = opts.size === 5 ? 5 : 4;
    const mode = opts.mode === 'race' ? 'race' : 'classic'; // the setup screen defaults to Race
    const minLen = [2, 3, 4].includes(Number(opts.minlen)) ? Number(opts.minlen) : n === 5 ? 4 : 3;
    const { g, words } = makeGrid(n, minLen);
    const now = Date.now();
    const st = {
      order: [...seats], n, minLen, mode, claims: [], grid: g, all: words, cancelShared: opts.shared !== 'keep',
      startsAt: now + 3500, endsAt: now + 3500 + (opts.time || 180) * 1000,
      found: {}, feedback: {}, done: {}, finished: false,
    };
    for (const id of seats) { st.found[id] = []; st.feedback[id] = null; st.done[id] = false; }
    st.wakeAt = st.endsAt;
    return st;
  },

  tick(prev, now) {
    if (prev.finished) return { ...prev, wakeAt: null };
    if (now >= prev.endsAt - 50) { const st = clone(prev); finish(st); return st; }
    return prev;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this round.");
    if (prev.finished) throw new Error('Time is up!');
    const now = Date.now();
    if (now < prev.startsAt) throw new Error('Get ready…');
    if (now > prev.endsAt) throw new Error('Time is up!');
    const st = clone(prev);

    if (a.type === 'done') {
      st.done[pid] = !st.done[pid];
      if (st.order.every(id => st.done[id])) finish(st);
      return st;
    }
    if (a.type !== 'word') throw new Error('Unknown action.');

    let word = '', path = null;
    if (Array.isArray(a.path) && a.path.length) {
      path = a.path.map(Number);
      const ok = path.every((i, k) => i >= 0 && i < st.n * st.n && path.indexOf(i) === k && (k === 0 || neighbours(path[k - 1], st.n).includes(i)));
      if (!ok) throw new Error('Letters must touch.');
      word = path.map(i => face(st.grid[i])).join('').toLowerCase();
    } else {
      word = String(a.word || '').toLowerCase().replace(/[^a-z]/g, '');
      path = pathFor(st.grid, st.n, word);
    }
    const seq = (prev.feedback[pid]?.seq || 0) + 1;
    const fb = (result, extra = {}) => { st.feedback[pid] = { seq, word, result, ...extra }; return st; };
    if (word.length < st.minLen) return fb('short');
    if (!path) return fb('nopath');
    if (st.found[pid].includes(word)) return fb('dupe');
    if (!dict.has(word)) return fb('bad', { path });
    if (st.mode === 'race') {
      const taken = st.claims.find(c => c.w === word);
      if (taken) return fb('taken', { by: taken.by, path });
      const pts = RACE_POINTS(word.length);
      st.claims.push({ w: word, by: pid, pts });
      st.found[pid].push(word);
      return fb('ok', { points: pts, path });
    }
    st.found[pid].push(word);
    return fb('ok', { points: POINTS(word.length), path });
  },

  publicView(st) {
    const v = {
      game: 'wordhunt', n: st.n, grid: st.grid.map(face), minLen: st.minLen, order: st.order, current: null,
      startsAt: st.startsAt, endsAt: st.endsAt, total: st.all.length,
      counts: Object.fromEntries(st.order.map(id => [id, st.found[id].length])),
      done: st.done, finished: st.finished, mode: st.mode,
    };
    if (st.mode === 'race') {
      v.claims = st.claims; v.possible = possibleByLen(st.all); v.live = raceScores(st);
    }
    if (st.finished) {
      v.breakdown = st.breakdown; v.scores = st.scores; v.missed = st.missed;
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best && best > 0 })).sort((a, b) => b.score - a.score);
      if (st.order.length === 1) v.results[0].win = true;
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.found[pid]) { v.you = pid; v.mine = st.found[pid]; v.feedback = st.feedback[pid]; v.myDone = st.done[pid]; }
    return v;
  },
};
