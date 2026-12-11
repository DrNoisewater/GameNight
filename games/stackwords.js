// Stack Words — a stacking crossword tile game. Tiles can be placed on empty squares or stacked (up to 5 high)
// on top of existing letters to make new words. A word scores the sum of the stack heights of its letters.
'use strict';
const dict = require('../lib/dict');
const { shuffle, clone } = require('../lib/util');

const N = 11, CENTER = 5, RACK = 7, MAXH = 5, BINGO = 20;
const DIST = { A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1, '?': 2 };

function newBag() {
  const bag = []; let id = 1;
  for (const [l, n] of Object.entries(DIST)) for (let i = 0; i < n; i++) bag.push({ id: id++, l });
  return shuffle(bag);
}
function draw(st, pid) { const rack = st.racks[pid]; while (rack.length < RACK && st.bag.length) rack.push(st.bag.pop()); }
const top = (cell) => (cell ? cell.s[cell.s.length - 1] : null);

// placements: [{r, c, id, as}]
function evaluate(st, pid, placements) {
  const rack = st.racks[pid];
  if (!Array.isArray(placements) || !placements.length) return { ok: false, error: 'Place some tiles first.' };
  if (placements.length > RACK) return { ok: false, error: 'Too many tiles.' };
  const seenIds = new Set(), seenCells = new Set(), tiles = [];
  for (const p of placements) {
    const r = Number(p.r), c = Number(p.c);
    if (!(r >= 0 && r < N && c >= 0 && c < N)) return { ok: false, error: 'Off the board.' };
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
    const cell = st.board[r][c];
    if (cell && cell.s.length >= MAXH) return { ok: false, error: `Stacks are at most ${MAXH} high.` };
    if (cell && top(cell) === letter) return { ok: false, error: 'Stack a different letter on top.' };
    tiles.push({ r, c, l: letter, blank: t.l === '?', id: t.id, h: (cell ? cell.s.length : 0) + 1, over: !!cell });
  }
  const rows = new Set(tiles.map(t => t.r)), cols = new Set(tiles.map(t => t.c));
  if (rows.size > 1 && cols.size > 1) return { ok: false, error: 'Tiles must be in one row or one column.' };
  const dir = rows.size === 1 && tiles.length > 1 ? 'h' : cols.size === 1 && tiles.length > 1 ? 'v' : null;

  const at = (r, c) => {
    if (r < 0 || r >= N || c < 0 || c >= N) return null;
    const t = tiles.find(x => x.r === r && x.c === c);
    if (t) return { l: t.l, h: t.h, fresh: true };
    const b = st.board[r][c];
    return b ? { l: top(b), h: b.s.length, fresh: false } : null;
  };
  if (dir) {
    const fixed = dir === 'h' ? tiles[0].r : tiles[0].c;
    const span = tiles.map(t => dir === 'h' ? t.c : t.r);
    for (let i = Math.min(...span); i <= Math.max(...span); i++) {
      if (!(dir === 'h' ? at(fixed, i) : at(i, fixed))) return { ok: false, error: 'Tiles must be in one connected line.' };
    }
  }
  const firstMove = !st.board.some(row => row.some(Boolean));
  if (firstMove) {
    if (!tiles.some(t => t.r === CENTER && t.c === CENTER)) return { ok: false, error: 'The first word must cover the centre star.' };
    if (tiles.length < 2) return { ok: false, error: 'The first word needs at least two letters.' };
  } else {
    const touches = tiles.some(t => t.over || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => { const n = at(t.r + dr, t.c + dc); return n && !n.fresh; }));
    if (!touches) return { ok: false, error: 'Connect to tiles on the board, or stack on top of them.' };
  }
  function wordAt(r, c, d) {
    const [dr, dc] = d === 'h' ? [0, 1] : [1, 0];
    let sr = r, sc = c;
    while (at(sr - dr, sc - dc)) { sr -= dr; sc -= dc; }
    const cells = []; let rr = sr, cc = sc;
    while (at(rr, cc)) { cells.push({ r: rr, c: cc, ...at(rr, cc) }); rr += dr; cc += dc; }
    return cells;
  }
  const words = [];
  if (!dir) {
    for (const d of ['h', 'v']) { const w = wordAt(tiles[0].r, tiles[0].c, d); if (w.length > 1) words.push(w); }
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
    const pts = w.reduce((a, x) => a + x.h, 0);
    out.push({ word: text, points: pts }); total += pts;
  }
  const bingo = tiles.length === RACK;
  if (bingo) total += BINGO;
  return { ok: true, score: total, words: out, bingo, tiles };
}

function nextTurn(st) { st.turn = (st.turn + 1) % st.order.length; st.drafts = {}; }
function finish(st, outPid) {
  st.finished = true;
  let bonus = 0;
  for (const id of st.order) { const v = st.racks[id].length; if (id !== outPid) { st.scores[id] -= v; bonus += v; } }
  if (outPid) st.scores[outPid] += bonus;
  st.endNote = outPid ? 'Last tiles played. Leftover tiles cost one point each.' : 'Six turns in a row without a score. Game over.';
}

module.exports = {
  id: 'stackwords',
  name: 'Stack Words',
  category: 'words',
  blurb: 'Build crossing words, then stack new letters on top of old ones. Taller stacks score more.',
  help: [
    'Place tiles from your rack to make words. The first word covers the centre star.',
    'You can also place a tile on top of a letter already on the board, as long as it is a different letter. Stacks go up to 5 high.',
    'Every word you form must be real. Each word scores the sum of the stack heights of its letters, so tall stacks are worth a lot.',
    'Use all 7 tiles for a 20-point bonus. Can’t play? Swap tiles or pass. Most points wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: { seatKinds: ['phone'], note: 'Racks stay private, so everyone plays from a phone.' },
  N, MAXH, evaluate,

  create(seats) {
    if (!seats.length || seats.length > 4) throw new Error('Stack Words is for 1 to 4 players.');
    const st = {
      order: [...seats], turn: 0, moves: 0, scoreless: 0, board: Array.from({ length: N }, () => Array(N).fill(null)),
      bag: newBag(), racks: {}, scores: {}, drafts: {}, previews: {}, lastMove: null, log: [], finished: false, seq: 0,
    };
    for (const id of seats) { st.racks[id] = []; st.scores[id] = 0; draw(st, id); }
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const mine = prev.order[prev.turn] === pid;
    if (a.type === 'draft') {
      const st = { ...prev, drafts: { ...prev.drafts }, previews: { ...prev.previews } };
      const pl = Array.isArray(a.placements) ? a.placements.slice(0, RACK) : [];
      if (!pl.length) { delete st.drafts[pid]; delete st.previews[pid]; return st; }
      const ev = evaluate(prev, pid, pl);
      st.previews[pid] = { ok: ev.ok, score: ev.score || 0, words: ev.words || [], error: ev.error || null, bingo: !!ev.bingo };
      if (mine) st.drafts[pid] = (ev.tiles || []).map(t => ({ r: t.r, c: t.c, l: t.l, h: t.h }));
      return st;
    }
    if (!mine) throw new Error("It's not your turn.");
    const st = clone(prev);
    st.seq += 1;
    if (a.type === 'play') {
      const ev = evaluate(st, pid, a.placements);
      if (!ev.ok) throw new Error(ev.error);
      for (const t of ev.tiles) {
        const cell = st.board[t.r][t.c] || { s: '', by: [] };
        cell.s += t.l; cell.by.push(pid); st.board[t.r][t.c] = cell;
      }
      st.racks[pid] = st.racks[pid].filter(t => !ev.tiles.some(x => x.id === t.id));
      st.scores[pid] += ev.score;
      draw(st, pid);
      st.moves += 1; st.scoreless = 0;
      st.lastMove = { kind: 'play', pid, seq: st.seq, cells: ev.tiles.map(t => [t.r, t.c]), words: ev.words, score: ev.score, bingo: ev.bingo, stacked: ev.tiles.filter(t => t.over).length };
      st.log.unshift({ pid, text: ev.words.map(w => w.word).join(', '), score: ev.score });
      st.log = st.log.slice(0, 8);
      delete st.previews[pid];
      if (!st.racks[pid].length && !st.bag.length) finish(st, pid); else nextTurn(st);
      return st;
    }
    if (a.type === 'swap') {
      const ids = Array.isArray(a.ids) ? a.ids : [];
      if (!ids.length) throw new Error('Pick tiles to swap.');
      if (st.bag.length < RACK) throw new Error('Swapping needs at least 7 tiles left in the bag.');
      const out = st.racks[pid].filter(t => ids.includes(t.id));
      if (out.length !== ids.length) throw new Error('Those tiles are not on your rack.');
      st.racks[pid] = st.racks[pid].filter(t => !ids.includes(t.id));
      draw(st, pid); st.bag.push(...out); shuffle(st.bag);
      st.scoreless += 1;
      st.lastMove = { kind: 'swap', pid, seq: st.seq, count: out.length };
      st.log.unshift({ pid, text: `swapped ${out.length}`, score: 0 }); st.log = st.log.slice(0, 8);
      delete st.previews[pid];
      if (st.scoreless >= 6) finish(st, null); else nextTurn(st);
      return st;
    }
    if (a.type === 'pass') {
      st.scoreless += 1;
      st.lastMove = { kind: 'pass', pid, seq: st.seq };
      st.log.unshift({ pid, text: 'passed', score: 0 }); st.log = st.log.slice(0, 8);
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
    let tallest = 0;
    for (const row of st.board) for (const c of row) if (c && c.s.length > tallest) tallest = c.s.length;
    return {
      game: 'stackwords', n: N, center: CENTER, maxH: MAXH,
      board: st.board.map(row => row.map(x => x && { s: x.s, h: x.s.length })),
      order: st.order, current: cur, scores: st.scores, bag: st.bag.length, tallest,
      rackCounts: Object.fromEntries(st.order.map(id => [id, st.racks[id].length])),
      draft: cur && st.drafts[cur] ? st.drafts[cur] : null, preview: cur && st.previews[cur] ? st.previews[cur] : null,
      lastMove: st.lastMove, log: st.log, scoreless: st.scoreless, finished: st.finished, results, resultNote: st.finished ? st.endNote : null,
    };
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.racks[pid]) { v.rack = st.racks[pid]; v.you = pid; v.myPreview = st.previews[pid] || null; }
    return v;
  },
};
