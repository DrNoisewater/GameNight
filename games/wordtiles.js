// Word Tiles — crossword tile game for 1–4 players. Racks stay hidden on each player's own screen.
'use strict';
const dict = require('../lib/dict');
const { shuffle, clone } = require('../lib/util');

const N = 15, CENTER = 7, RACK = 7, BINGO = 50;
const DIST = { A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1, '?': 2 };
const VALUES = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10, '?': 0 };

// Premium squares, built from one quadrant (rows/cols 0..7) mirrored four ways.
// T = triple word, D = double word, t = triple letter, d = double letter, * = start.
const QUAD = [
  'T..d...T',
  '.D...t..',
  '..D...d.',
  'd..D...d',
  '....D...',
  '.t...t..',
  '..d...d.',
  'T..d...*',
];
const PREMIUM = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => {
  const rr = r > 7 ? 14 - r : r, cc = c > 7 ? 14 - c : c;
  const ch = QUAD[rr][cc];
  return ch === '*' ? 'D' : ch;
}).join(''));
PREMIUM[CENTER] = PREMIUM[CENTER].slice(0, CENTER) + '*' + PREMIUM[CENTER].slice(CENTER + 1);

function newBag() {
  const bag = []; let id = 1;
  for (const [l, n] of Object.entries(DIST)) for (let i = 0; i < n; i++) bag.push({ id: id++, l });
  return shuffle(bag);
}
function draw(st, pid) {
  const rack = st.racks[pid];
  while (rack.length < RACK && st.bag.length) rack.push(st.bag.pop());
}
const rackValue = (rack) => rack.reduce((a, t) => a + VALUES[t.l], 0);

// ---- Move evaluation --------------------------------------------------------
// placements: [{r, c, id, as}]  (as = chosen letter for a blank)
function evaluate(st, pid, placements) {
  const rack = st.racks[pid];
  if (!Array.isArray(placements) || !placements.length) return { ok: false, error: 'Place some tiles first.' };
  if (placements.length > RACK) return { ok: false, error: 'Too many tiles.' };
  const seenIds = new Set(), seenCells = new Set(), tiles = [];
  for (const p of placements) {
    const r = Number(p.r), c = Number(p.c);
    if (!(r >= 0 && r < N && c >= 0 && c < N)) return { ok: false, error: 'Off the board.' };
    if (st.board[r][c]) return { ok: false, error: 'That square is taken.' };
    const key = r * N + c;
    if (seenCells.has(key) || seenIds.has(p.id)) return { ok: false, error: 'Duplicate tile.' };
    seenCells.add(key); seenIds.add(p.id);
    const t = rack.find(x => x.id === p.id);
    if (!t) return { ok: false, error: 'That tile is not on your rack.' };
    let letter = t.l;
    if (t.l === '?') {
      letter = String(p.as || '').toUpperCase();
      if (!/^[A-Z]$/.test(letter)) return { ok: false, error: 'Pick a letter for the blank tile.', needsBlank: true };
    }
    tiles.push({ r, c, l: letter, blank: t.l === '?', id: t.id });
  }

  const rows = new Set(tiles.map(t => t.r)), cols = new Set(tiles.map(t => t.c));
  if (rows.size > 1 && cols.size > 1) return { ok: false, error: 'Tiles must be in one row or one column.' };
  let dir = rows.size === 1 && tiles.length > 1 ? 'h' : cols.size === 1 && tiles.length > 1 ? 'v' : null;

  const at = (r, c) => {
    if (r < 0 || r >= N || c < 0 || c >= N) return null;
    const t = tiles.find(x => x.r === r && x.c === c);
    if (t) return { l: t.l, blank: t.blank, fresh: true };
    const b = st.board[r][c];
    return b ? { l: b.l, blank: b.b, fresh: false } : null;
  };

  // Contiguity along the line
  if (dir) {
    const fixed = dir === 'h' ? tiles[0].r : tiles[0].c;
    const span = tiles.map(t => dir === 'h' ? t.c : t.r);
    const lo = Math.min(...span), hi = Math.max(...span);
    for (let i = lo; i <= hi; i++) {
      if (!(dir === 'h' ? at(fixed, i) : at(i, fixed))) return { ok: false, error: 'Tiles must be in one connected line.' };
    }
  }

  const firstMove = st.moves === 0 || !st.board.some(row => row.some(Boolean));
  if (firstMove) {
    if (!tiles.some(t => t.r === CENTER && t.c === CENTER)) return { ok: false, error: 'The first word must cover the centre star.' };
    if (tiles.length < 2) return { ok: false, error: 'The first word needs at least two letters.' };
  } else {
    const touches = tiles.some(t => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => {
      const n = at(t.r + dr, t.c + dc); return n && !n.fresh;
    }));
    if (!touches) return { ok: false, error: 'Your word must connect to tiles already on the board.' };
  }

  // Collect words
  function wordAt(r, c, d) {
    const [dr, dc] = d === 'h' ? [0, 1] : [1, 0];
    let sr = r, sc = c;
    while (at(sr - dr, sc - dc)) { sr -= dr; sc -= dc; }
    const cells = [];
    let rr = sr, cc = sc;
    while (at(rr, cc)) { cells.push({ r: rr, c: cc, ...at(rr, cc) }); rr += dr; cc += dc; }
    return cells;
  }
  const words = [];
  if (!dir) {
    // single tile: score whichever directions form words
    const t = tiles[0];
    for (const d of ['h', 'v']) { const w = wordAt(t.r, t.c, d); if (w.length > 1) words.push(w); }
    if (!words.length) return { ok: false, error: 'Make a word of at least two letters.' };
  } else {
    const main = wordAt(tiles[0].r, tiles[0].c, dir);
    if (main.length > 1) words.push(main);
    const cross = dir === 'h' ? 'v' : 'h';
    for (const t of tiles) { const w = wordAt(t.r, t.c, cross); if (w.length > 1) words.push(w); }
  }

  let total = 0; const out = [];
  for (const w of words) {
    const text = w.map(x => x.l).join('');
    if (!dict.has(text)) return { ok: false, error: `“${text}” isn't in the dictionary.`, bad: text, tiles };
    let sum = 0, mult = 1;
    for (const x of w) {
      let v = x.blank ? 0 : VALUES[x.l];
      if (x.fresh) {
        const p = PREMIUM[x.r][x.c];
        if (p === 'd') v *= 2; else if (p === 't') v *= 3;
        else if (p === 'D' || p === '*') mult *= 2; else if (p === 'T') mult *= 3;
      }
      sum += v;
    }
    out.push({ word: text, points: sum * mult });
    total += sum * mult;
  }
  const bingo = tiles.length === RACK;
  if (bingo) total += BINGO;
  return { ok: true, score: total, words: out, bingo, tiles };
}

function nextTurn(st) {
  st.turn = (st.turn + 1) % st.order.length;
  st.drafts = {};
}
function finish(st, outPid) {
  st.finished = true;
  const leftovers = {};
  let bonus = 0;
  for (const id of st.order) {
    const v = rackValue(st.racks[id]);
    leftovers[id] = v;
    if (id !== outPid) { st.scores[id] -= v; bonus += v; }
  }
  if (outPid) st.scores[outPid] += bonus;
  st.endNote = outPid ? 'Last tiles played — leftover tiles were subtracted' : 'Six turns in a row without a score — game over';
  st.leftovers = leftovers;
}

module.exports = {
  id: 'wordtiles',
  name: 'Word Tiles',
  blurb: 'Build crossing words on a board full of bonus squares.',
  help: ['Place tiles from your rack to make a word. The first word must cover the centre star.', 'Later words must connect to tiles already on the board, and every word you form must be real.', 'Coloured squares multiply letters or whole words. Use all 7 tiles for a 50-point bonus.', 'Can’t play? Swap tiles or pass. Most points when the tiles run out wins.'],
  minPlayers: 1,
  maxPlayers: 4,
  setup: { seatKinds: ['phone'], note: 'Racks stay private, so everyone plays from a phone (or /play on a PC).' },
  VALUES, PREMIUM, evaluate,

  create(seats) {
    if (!seats.length) throw new Error('Word Tiles needs at least one player.');
    if (seats.length > 4) throw new Error('Word Tiles is for up to 4 players.');
    const st = {
      order: [...seats], turn: 0, moves: 0, scoreless: 0,
      board: Array.from({ length: N }, () => Array(N).fill(null)),
      bag: newBag(), racks: {}, scores: {}, drafts: {}, previews: {},
      lastMove: null, log: [], finished: false, seq: 0,
    };
    for (const id of seats) { st.racks[id] = []; st.scores[id] = 0; draw(st, id); }
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const mine = prev.order[prev.turn] === pid;

    if (a.type === 'draft') {
      // Live preview of tiles being placed (shown ghosted on the TV).
      const st = { ...prev, drafts: { ...prev.drafts }, previews: { ...prev.previews } };
      const pl = Array.isArray(a.placements) ? a.placements.slice(0, RACK) : [];
      if (!pl.length) { delete st.drafts[pid]; delete st.previews[pid]; return st; }
      const ev = evaluate(prev, pid, pl);
      st.previews[pid] = { ok: ev.ok, score: ev.score || 0, words: ev.words || [], error: ev.error || null, bingo: !!ev.bingo };
      if (mine) st.drafts[pid] = (ev.tiles || []).map(t => ({ r: t.r, c: t.c, l: t.l, blank: t.blank }));
      return st;
    }

    if (!mine) throw new Error("It's not your turn.");
    const st = clone(prev);
    st.seq += 1;

    if (a.type === 'play') {
      const ev = evaluate(st, pid, a.placements);
      if (!ev.ok) throw new Error(ev.error);
      for (const t of ev.tiles) st.board[t.r][t.c] = { l: t.l, b: t.blank, by: pid, seq: st.seq };
      st.racks[pid] = st.racks[pid].filter(t => !ev.tiles.some(x => x.id === t.id));
      st.scores[pid] += ev.score;
      draw(st, pid);
      st.moves += 1; st.scoreless = 0;
      st.lastMove = { kind: 'play', pid, seq: st.seq, cells: ev.tiles.map(t => [t.r, t.c]), words: ev.words, score: ev.score, bingo: ev.bingo };
      st.log.unshift({ pid, text: ev.words.map(w => w.word).join(', '), score: ev.score, bingo: ev.bingo });
      st.log = st.log.slice(0, 8);
      delete st.previews[pid];
      if (!st.racks[pid].length && !st.bag.length) finish(st, pid);
      else nextTurn(st);
      return st;
    }

    if (a.type === 'swap') {
      const ids = Array.isArray(a.ids) ? a.ids : [];
      if (!ids.length) throw new Error('Pick tiles to swap.');
      if (st.bag.length < RACK) throw new Error('Swapping needs at least 7 tiles left in the bag.');
      const out = st.racks[pid].filter(t => ids.includes(t.id));
      if (out.length !== ids.length) throw new Error('Those tiles are not on your rack.');
      st.racks[pid] = st.racks[pid].filter(t => !ids.includes(t.id));
      draw(st, pid);
      st.bag.push(...out); shuffle(st.bag);
      st.scoreless += 1;
      st.lastMove = { kind: 'swap', pid, seq: st.seq, count: out.length };
      st.log.unshift({ pid, text: `swapped ${out.length} tile${out.length > 1 ? 's' : ''}`, score: 0 });
      st.log = st.log.slice(0, 8);
      delete st.previews[pid];
      if (st.scoreless >= 6) finish(st, null); else nextTurn(st);
      return st;
    }

    if (a.type === 'pass') {
      st.scoreless += 1;
      st.lastMove = { kind: 'pass', pid, seq: st.seq };
      st.log.unshift({ pid, text: 'passed', score: 0 });
      st.log = st.log.slice(0, 8);
      delete st.previews[pid];
      if (st.scoreless >= 6 || (st.order.length === 1 && st.scoreless >= 2)) finish(st, null); else nextTurn(st);
      return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const cur = st.finished ? null : st.order[st.turn];
    let results = null;
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best })).sort((a, b) => b.score - a.score);
    }
    return {
      game: 'wordtiles', premium: PREMIUM, values: VALUES,
      board: st.board.map(row => row.map(x => x && { l: x.l, b: x.b, seq: x.seq })),
      order: st.order, current: cur, scores: st.scores, bag: st.bag.length,
      rackCounts: Object.fromEntries(st.order.map(id => [id, st.racks[id].length])),
      draft: cur && st.drafts[cur] ? st.drafts[cur] : null,
      preview: cur && st.previews[cur] ? st.previews[cur] : null,
      lastMove: st.lastMove, log: st.log, scoreless: st.scoreless,
      finished: st.finished, results, resultNote: st.finished ? st.endNote : null,
    };
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.racks[pid]) { v.rack = st.racks[pid]; v.you = pid; v.myPreview = st.previews[pid] || null; }
    return v;
  },
};
