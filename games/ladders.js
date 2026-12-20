// Ladders & Slides — spin, climb the ladders, whoosh down the slides, reach 100.
// Server-authoritative; every function returns a NEW state.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const LADDERS = { 4: 25, 9: 31, 21: 42, 28: 56, 51: 67, 63: 81, 71: 91 };
const SLIDES = { 16: 6, 47: 26, 49: 30, 62: 18, 74: 53, 89: 69, 95: 75, 99: 78 };
const END = 100;
// Pacing (ms): the TV spins the wheel (SPIN), the pawn hops square by square (HOP), the ladder/slide ride (RIDE), then the result is held (HOLD).
const SPIN = 1900, HOP = 330, RIDE = 1700, BOUNCE = 1200, HOLD = 1600;
const animFor = (r, from) => SPIN + (r.bounced ? BOUNCE : (r.landed - from) * HOP + (r.via ? RIDE : 0)) + HOLD;
function wake(st, delay) { const cur = st.order[st.turn]; st.wakeAt = !st.finished && isBot(cur) ? Date.now() + delay : null; }

// Pure rule: where does a pawn on `from` end up after spinning `roll`?
function step(from, roll, exact) {
  let landed = from + roll, bounced = false;
  if (landed > END) { if (exact) { landed = from; bounced = true; } else landed = END; }
  let to = landed, via = null;
  if (!bounced) {
    if (LADDERS[landed]) { to = LADDERS[landed]; via = 'ladder'; }
    else if (SLIDES[landed]) { to = SLIDES[landed]; via = 'slide'; }
  }
  return { landed, to, via, bounced };
}

module.exports = {
  id: 'ladders',
  name: 'Ladders & Slides',
  blurb: 'Spin the wheel, climb ladders, slide down slides, and race to square 100.',
  help: [
    'Tap Spin! and move your pawn that many squares.',
    'Land at the bottom of a ladder and climb up. Land at the top of a slide and whoosh down!',
    'Reach square 100 to win. By default you need the exact number to land on it.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'exact', label: 'Finishing', default: 'exact', choices: [{ value: 'exact', label: 'Exact spin to finish' }, { value: 'any', label: 'Any spin finishes' }] },
      { id: 'six', label: 'Spin a 6', default: 'plain', choices: [{ value: 'plain', label: 'Nothing special' }, { value: 'extra', label: 'Spin again' }] },
    ],
  },
  LADDERS, SLIDES, END, step,

  create(seats, opts = {}) {
    if (seats.length > 4) throw new Error('Ladders & Slides is for up to 4 players.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 4 - seats.length);
    if (seats.length + nb < 2) throw new Error('Ladders & Slides needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { order, bots, pos: Object.fromEntries(order.map(id => [id, 0])), exact: opts.exact !== 'any', extra: opts.six === 'extra', turn: 0, last: null, seq: 0, finished: false, winner: null, wakeAt: null };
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
    const st = clone(prev);
    const roll = rand(6) + 1, from = st.pos[pid];
    const r = step(from, roll, st.exact);
    st.pos[pid] = r.to;
    st.seq++;
    const again = st.extra && roll === 6 && r.to < END;
    const anim = animFor(r, from);
    st.last = { seq: st.seq, by: pid, roll, from, landed: r.landed, to: r.to, via: r.via, bounced: r.bounced, again, anim };
    st.readyAt = Date.now() + anim;
    if (r.to >= END) { st.finished = true; st.winner = pid; st.wakeAt = null; return st; }
    if (!again) st.turn = (st.turn + 1) % st.order.length;
    wake(st, anim + 700);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'ladders', order: st.order, bots: st.bots, pos: st.pos, exact: st.exact, ladders: LADDERS, slides: SLIDES,
      current: st.finished ? null : st.order[st.turn], last: st.last, seq: st.seq, finished: st.finished, winner: st.winner,
      thinking: !st.finished && isBot(st.order[st.turn]), hold: Math.max(0, (st.readyAt || 0) - Date.now()),
    };
    if (st.finished) {
      v.resultNote = 'Square 100!';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: st.pos[id], label: id === st.winner ? 'Square 100' : `Square ${st.pos[id]}` })).sort((a, b) => (b.win - a.win) || (b.score - a.score));
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
