// Sweet Trail — a colour-card race along a winding treat trail for 2-4 players.
// Draw a card and hop to the next square of that colour. Server-authoritative; returns NEW states.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const LAST = 63;
const COLOR_IDS = ['berry', 'orange', 'lemon', 'mint', 'sky', 'grape'];
const COLOR_NAMES = ['Berry', 'Orange', 'Lemon', 'Mint', 'Sky', 'Grape'];
const colorAt = (i) => (i >= 1 && i < LAST) ? (i - 1) % 6 : -1;
const SHORTCUTS = [{ at: 7, to: 19, name: 'Gummy Slide' }, { at: 24, to: 38, name: 'Licorice Bridge' }, { at: 43, to: 56, name: 'Rainbow Chute' }];
const STICKY = [{ at: 14, name: 'Toffee Puddle' }, { at: 31, name: 'Treacle Trap' }, { at: 49, name: 'Gooey Gum Pond' }];
const PICS = [{ id: 'cupcake', name: 'Cupcake Hill', at: 11 }, { id: 'sundae', name: 'Sundae Island', at: 27 }, { id: 'lolly', name: 'Sprinkle Meadow', at: 34 }, { id: 'cookie', name: 'Cookie Cabin', at: 46 }, { id: 'honey', name: 'Honeycomb Hollow', at: 53 }, { id: 'jelly', name: 'Jelly Peak', at: 59 }];

function newDeck() {
  const d = [];
  for (let c = 0; c < 6; c++) { for (let k = 0; k < 6; k++) d.push({ t: 'one', c }); for (let k = 0; k < 2; k++) d.push({ t: 'two', c }); }
  for (const p of PICS) d.push({ t: 'pic', pic: p.id });
  return shuffle(d);
}
// Where a card takes a pawn standing on `from` (before any special square).
function target(card, from) {
  if (card.t === 'pic') return PICS.find(p => p.id === card.pic).at;
  let need = card.t === 'two' ? 2 : 1;
  for (let i = from + 1; i < LAST; i++) if (colorAt(i) === card.c && --need === 0) return i;
  return LAST;
}
// Pacing (ms): the card flips (FLIP), the pawn hops square by square (HOP), a shortcut/puddle gets its moment, then the result is held.
const FLIP = 1300, HOP = 380, BACK = 1000, RIDE = 1700, STUCK = 1500, HOLD = 1700;
function hopsFor(from, landed) {
  if (landed <= from) return 0;
  const stride = Math.max(1, Math.ceil((landed - from) / 7)); let n = 0;
  for (let t = from + stride; t < landed; t += stride) n++;
  return n + 1;
}
const animFor = (from, landed, special, skipped) => FLIP + (landed < from ? BACK : hopsFor(from, landed) * HOP) + (special ? (special.kind === 'shortcut' ? RIDE : STUCK) : 0) + HOLD + (skipped ? 900 : 0);
function wake(st, delay) { const cur = st.order[st.turn]; st.wakeAt = !st.finished && isBot(cur) ? Date.now() + delay : null; }

module.exports = {
  id: 'sweettrail',
  name: 'Sweet Trail',
  blurb: 'Draw colour cards and hop along the candy trail to the Treat Palace.',
  help: [
    'Tap Draw a card. One colour: hop to the next square of that colour. Two colours: hop to the second one.',
    'A picture card whisks you straight to that treat spot, forwards or backwards!',
    'Slides and bridges carry you ahead. Sticky puddles make you miss your next turn.',
    'First to the Treat Palace wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'sticky', label: 'Sticky puddles', default: 'on', choices: [{ value: 'on', label: 'Miss a turn' }, { value: 'off', label: 'Just for fun (no penalty)' }] },
    ],
    note: 'No choices to make: draw a card and hop. Great for little ones.',
  },
  LAST, SHORTCUTS, STICKY, PICS, colorAt, target, newDeck,

  create(seats, opts = {}) {
    if (seats.length > 4) throw new Error('Sweet Trail is for up to 4 players.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 4 - seats.length);
    if (seats.length + nb < 2) throw new Error('Sweet Trail needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = { order, bots, pos: Object.fromEntries(order.map(id => [id, 0])), skip: {}, penalty: opts.sticky !== 'off', deck: newDeck(), turn: 0, last: null, seq: 0, finished: false, winner: null, wakeAt: null };
    wake(st, 1200);
    return st;
  },

  tick(prev) {
    const cur = prev.order[prev.turn];
    if (prev.finished || !isBot(cur)) return { ...prev, wakeAt: null };
    return module.exports.action(prev, cur, { type: 'draw' });
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type !== 'draw') throw new Error('Unknown action.');
    const st = clone(prev);
    if (!st.deck.length) st.deck = newDeck();
    const card = st.deck.pop();
    const from = st.pos[pid];
    const landed = target(card, from);
    let to = landed, special = null;
    if (landed < LAST) {
      const sc = SHORTCUTS.find(s => s.at === landed), sk = STICKY.find(s => s.at === landed);
      if (sc) { to = sc.to; special = { kind: 'shortcut', name: sc.name, from: sc.at, to: sc.to }; }
      else if (sk) { special = { kind: 'sticky', name: sk.name, at: sk.at }; if (st.penalty) st.skip[pid] = true; }
    }
    st.pos[pid] = to;
    st.seq++;
    st.last = { seq: st.seq, by: pid, card, from, landed, to, special, skipped: [] };
    const anim = animFor(from, landed, special, false);
    st.readyAt = Date.now() + anim;
    if (to >= LAST) { st.last.anim = anim; st.finished = true; st.winner = pid; st.wakeAt = null; return st; }
    // next player (skipping anyone stuck in a puddle, once)
    let guard = 0;
    do {
      st.turn = (st.turn + 1) % st.order.length;
      const nid = st.order[st.turn];
      if (st.skip[nid] && guard < st.order.length) { st.skip[nid] = false; st.last.skipped.push(nid); guard++; continue; }
      break;
    } while (true);
    st.last.anim = anim + (st.last.skipped.length ? 900 : 0);
    st.readyAt = Date.now() + st.last.anim;
    wake(st, st.last.anim + 600);
    return st;
  },

  publicView(st) {
    const v = {
      game: 'sweettrail', order: st.order, bots: st.bots, pos: st.pos, skip: st.skip,
      current: st.finished ? null : st.order[st.turn], last: st.last, seq: st.seq, finished: st.finished, winner: st.winner,
      thinking: !st.finished && isBot(st.order[st.turn]), left: st.deck.length, hold: Math.max(0, (st.readyAt || 0) - Date.now()),
    };
    if (st.finished) {
      v.resultNote = 'First to the Treat Palace!';
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: st.pos[id], label: id === st.winner ? 'Palace!' : `Square ${st.pos[id]}` })).sort((a, b) => (b.win - a.win) || (b.score - a.score));
    }
    return v;
  },
  privateView(st, pid) { return { ...module.exports.publicView(st), you: pid }; },
};
