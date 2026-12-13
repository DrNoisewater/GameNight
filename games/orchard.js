// Orchard Harvest — spin, pick fruit into your basket, empty your tree first (or work together).
// Server-authoritative; every function returns a NEW state.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

// Spinner wedges: 0-3 pick 1-4, 4 bird, 5 dog, 6 spill
const WEDGES = ['pick1', 'pick2', 'pick3', 'pick4', 'bird', 'dog', 'spill'];
const FRUIT = 10, TEAM_FRUIT = 12, TEAM_SPINS = 28;
// Pacing (ms): the wheel spins (SPIN), the fruit moves one piece at a time (PER fruit), then the result is held (HOLD).
const SPIN = 1900, PER = 450, MOVE0 = 700, HOLD = 1800;
function wake(st, delay) { const cur = st.order[st.turn]; st.wakeAt = !st.finished && isBot(cur) ? Date.now() + delay : null; }
const keyOf = (st, pid) => st.coop ? 'team' : pid;

// Pure rule for one spin.
function apply(tree, basket, wedge) {
  const w = WEDGES[wedge];
  if (w.startsWith('pick')) { const got = Math.min(Number(w.slice(4)), tree); return { tree: tree - got, basket: basket + got, delta: got, kind: 'pick' }; }
  if (w === 'spill') return { tree: tree + basket, basket: 0, delta: -basket, kind: 'spill' };
  const back = Math.min(2, basket);
  return { tree: tree + back, basket: basket - back, delta: -back, kind: w };
}

module.exports = {
  id: 'orchard',
  name: 'Orchard Harvest',
  blurb: 'Spin and pick fruit from your tree, but watch out for the bird, the dog and the spill!',
  help: [
    'Tap Spin! The number tells you how many fruit to pick from your tree into your basket.',
    'Bird or dog: put 2 fruit from your basket back on the tree. Spill: the whole basket goes back!',
    'Be the first to empty your tree. In team mode you all share one tree and beat the sunset together.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'mode', label: 'Game', default: 'race', choices: [{ value: 'race', label: 'Race: your own tree' }, { value: 'coop', label: 'Team: one shared tree' }] },
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3 (race)' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
    ],
    note: 'Team mode: pick all the fruit before the sun sets (28 spins).',
  },
  WEDGES, FRUIT, TEAM_FRUIT, TEAM_SPINS, apply,

  create(seats, opts = {}) {
    if (seats.length > 4) throw new Error('Orchard Harvest is for up to 4 players.');
    const coop = opts.mode === 'coop';
    let nb = opts.bots === 'auto' || opts.bots == null ? (coop ? 0 : Math.max(0, 3 - seats.length)) : Number(opts.bots);
    nb = Math.min(nb, 4 - seats.length);
    if (!coop && seats.length + nb < 2) throw new Error('Orchard Harvest needs at least 2 players — add a computer player.');
    if (!seats.length && !nb) throw new Error('Orchard Harvest needs a player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const keys = coop ? ['team'] : order;
    const st = { order, bots, coop, tree: {}, basket: {}, turn: 0, spins: 0, last: null, seq: 0, finished: false, winner: null, lost: false, wakeAt: null };
    for (const k of keys) { st.tree[k] = coop ? TEAM_FRUIT : FRUIT; st.basket[k] = 0; }
    wake(st, 1200);
    return st;
  },

  tick(prev) {
    const cur = prev.order[prev.turn];
    if (prev.finished || !isBot(cur)) return { ...prev, wakeAt: null };
    return module.exports.action(prev, cur, { type: 'spin' });
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'spin') throw new Error('Unknown action.');
    const st = clone(prev), k = keyOf(st, pid);
    const wedge = rand(WEDGES.length);
    const r = apply(st.tree[k], st.basket[k], wedge);
    st.tree[k] = r.tree; st.basket[k] = r.basket; st.spins++;
    st.seq++;
    const anim = SPIN + MOVE0 + Math.min(3000, Math.abs(r.delta) * PER) + HOLD;
    st.last = { seq: st.seq, by: pid, key: k, wedge, kind: r.kind, delta: r.delta, anim };
    st.readyAt = Date.now() + anim;
    if (r.tree === 0) { st.finished = true; st.winner = pid; st.wakeAt = null; return st; }
    if (st.coop && st.spins >= TEAM_SPINS) { st.finished = true; st.lost = true; st.winner = null; st.wakeAt = null; return st; }
    st.turn = (st.turn + 1) % st.order.length;
    wake(st, anim + 700);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'orchard', order: st.order, bots: st.bots, coop: st.coop, tree: st.tree, basket: st.basket, fruit: st.coop ? TEAM_FRUIT : FRUIT,
      spins: st.spins, maxSpins: st.coop ? TEAM_SPINS : null,
      current: st.finished ? null : st.order[st.turn], last: st.last, seq: st.seq, finished: st.finished, winner: st.winner, lost: st.lost,
      thinking: !st.finished && isBot(st.order[st.turn]), hold: Math.max(0, (st.readyAt || 0) - Date.now()),
    };
    if (st.finished) {
      if (st.coop) {
        v.resultTitle = st.lost ? 'The sun set first' : 'Harvest complete!';
        v.resultNote = st.lost ? `${st.tree.team} fruit were left on the tree` : `You picked the whole tree in ${st.spins} spins`;
        v.results = st.order.map(id => ({ id, win: !st.lost, score: st.lost ? 0 : 1, label: st.lost ? 'Try again' : 'Team win' }));
      } else {
        v.resultNote = 'The tree is empty!';
        v.results = st.order.map(id => ({ id, win: id === st.winner, score: FRUIT - st.tree[id], label: id === st.winner ? 'Tree empty' : `${st.tree[id]} left` })).sort((a, b) => (b.win - a.win) || (b.score - a.score));
      }
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
