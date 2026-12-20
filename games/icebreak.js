// Ice Breaker: knock blocks out of an icy frame without dropping the little penguin-ish critter in the middle.
// The server decides what falls: a block stays if a chain of blocks joins it to the frame. Fewer than two
// blocks under the critter and it drops - whoever knocked the last block loses.
'use strict';
const { rand } = require('../lib/util');
const S = require('../lib/suspense');

const R = 6, C = 6, CRIT = [14, 15, 20, 21]; // critter stands on the 4 middle blocks
const edge = (i) => { const r = Math.floor(i / C), c = i % C; return r === 0 || c === 0 || r === R - 1 || c === C - 1; };
const nbrs = (i) => { const r = Math.floor(i / C), c = i % C, o = []; if (r > 0) o.push(i - C); if (r < R - 1) o.push(i + C); if (c > 0) o.push(i - 1); if (c < C - 1) o.push(i + 1); return o; };

// Blocks that still hang on after `grid` loses a block: connected (through blocks) to a frame-held edge block.
function held(grid) {
  const seen = new Array(R * C).fill(false), q = [];
  for (let i = 0; i < R * C; i++) if (grid[i] && edge(i)) { seen[i] = true; q.push(i); }
  while (q.length) for (const j of nbrs(q.pop())) if (grid[j] && !seen[j]) { seen[j] = true; q.push(j); }
  return seen;
}
function knockOut(grid, i) {
  const g = grid.slice(); g[i] = false;
  const h = held(g), fell = [];
  for (let k = 0; k < R * C; k++) if (g[k] && !h[k]) { g[k] = false; fell.push(k); }
  return { grid: g, fell };
}
const critterDrops = (grid) => CRIT.filter(i => grid[i]).length < 2;
// How long the TV needs to play a turn (hammer, block flying, chain falls, a nervous wobble), then the ending.
const PLAY_MS = 3800, CHAIN_MS = 300, END_MS = 8200;

function bot(st) {
  const opts = [];
  for (let i = 0; i < R * C; i++) if (st.grid[i]) opts.push(i);
  const safe = opts.filter(i => !critterDrops(knockOut(st.grid, i).grid));
  const pool = safe.length ? safe : opts;
  return { type: 'knock', i: pool[rand(pool.length)] };
}

const game = {
  id: 'icebreak', name: 'Ice Breaker', category: 'action',
  blurb: 'Knock out ice blocks one by one. Whoever makes the little critter fall loses!',
  help: [
    'On your turn, slide your finger over the ice on your phone to aim, then press SMASH to knock that block out.',
    'Blocks that lose their grip on the frame fall too, so one tap can shake loose a whole chain.',
    'The critter stands on the four middle blocks. When it has lost its footing and drops, the player who knocked the last block loses.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: S.setup('One player plays against a computer. Add computer players if you like.', 'Take turns knocking out blocks.'),
  R, C, CRIT, held, knockOut, critterDrops, PLAY_MS, END_MS,

  create(seats, opts = {}) {
    const { order, bots } = S.roster(seats, opts);
    const st = { order, bots, turn: 0, grid: new Array(R * C).fill(true), last: null, finished: false, ending: false, loser: null, seq: 0, busyUntil: 0, wakeAt: null };
    return S.pace(st, 600);
  },
  tick(prev, now) {
    if (prev.ending) return { ...prev, ending: false, finished: true, wakeAt: null, busyUntil: 0 };
    return S.makeTick(() => game, bot)(prev, now);
  },
  action(prev, pid, a) {
    S.checkTurn(prev, pid);
    if (a.type !== 'knock') throw new Error('Unknown action.');
    const i = Number(a.i);
    if (!Number.isInteger(i) || i < 0 || i >= R * C || !prev.grid[i]) throw new Error('Pick a block that is still there.');
    const { grid, fell } = knockOut(prev.grid, i);
    const st = { ...prev, grid, seq: prev.seq + 1 };
    const drop = critterDrops(grid);
    st.last = { i, fell, by: pid, critter: drop, seq: st.seq };
    // The last block gives way: the TV plays the whole fall first ("ending"), then tick() shows the results card.
    if (drop) { st.ending = true; st.loser = pid; st.busyUntil = Date.now() + END_MS + fell.length * CHAIN_MS; st.wakeAt = st.busyUntil; return st; }
    st.turn = (prev.turn + 1) % prev.order.length;
    return S.pace(st, PLAY_MS + fell.length * CHAIN_MS, 1500);
  },
  publicView(st) {
    const v = { game: 'icebreak', rows: R, cols: C, critter: CRIT, order: st.order, bots: st.bots, grid: st.grid, current: st.finished || st.ending ? null : st.order[st.turn], last: st.last, finished: st.finished, ending: !!st.ending, loser: st.loser, seq: st.seq, busyUntil: st.busyUntil, left: st.grid.filter(Boolean).length, steady: CRIT.filter(i => st.grid[i]).length };
    if (st.finished) {
      v.resultTitle = 'The critter fell!'; v.resultNote = 'The player who dropped it loses';
      v.results = st.order.map(id => ({ id, win: id !== st.loser, score: id === st.loser ? 0 : 1, label: id === st.loser ? 'Dropped it' : 'Safe' })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) { return { ...game.publicView(st), you: pid }; },
};
module.exports = game;
