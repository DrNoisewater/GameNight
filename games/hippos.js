// Marble Munchers: four hungry creatures around a round dish. Marbles roll in, in waves; each player's phone has a big
// CHOMP button (the server enforces a short cooldown, so mashing only helps so much). The TV runs the marble physics at
// 60 fps and reports each marble that gets eaten with a key only the TV knows; the server counts every marble once.
// Most marbles wins. Computer munchers fill the empty seats.
'use strict';
const crypto = require('crypto');
const { makeBots, isBot } = require('../lib/util');

const SEATS = 4;
const COOLDOWN_MS = 380;
const READY_MS = 4500, NEXT_WAVE_MS = 1800, WAVE_TIMEOUT_MS = 24000, END_GRACE_MS = 26000;
const CREATURES = ['Mossy', 'Plum', 'Bruno', 'Dottie'];

const wavesOf = (st) => Math.ceil(st.total / st.perWave);

function releaseWave(st, now) {
  const wave = st.wave + 1, released = Math.min(st.total, (wave + 1) * st.perWave);
  const st2 = { ...st, phase: 'play', wave, released, waveAt: now, nextWaveAt: null };
  st2.wakeAt = released >= st.total ? now + END_GRACE_MS : now + WAVE_TIMEOUT_MS;
  return st2;
}
function finish(st) {
  const top = Math.max(...st.order.map(id => st.eaten[id]));
  return { ...st, phase: 'over', finished: true, wakeAt: null, winners: st.order.filter(id => st.eaten[id] === top) };
}

module.exports = {
  id: 'hippos',
  name: 'Marble Munchers',
  category: 'action',
  blurb: 'Four hungry creatures, one dish of marbles. Mash CHOMP and gobble the most. Computer munchers fill empty seats.',
  help: [
    'Your phone has a big CHOMP button. Press it to stretch your creature\'s neck out and snap up marbles.',
    'After each chomp your creature needs a moment to recover (the button shows it), so mashing faster than that does nothing: time your bites.',
    'Marbles arrive in waves. The creature with the most marbles at the end wins.',
    'Fewer than four players? Computer munchers take the empty spots.',
  ],
  minPlayers: 1, maxPlayers: SEATS,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'marbles', label: 'Marbles', default: 24, choices: [{ value: 16, label: '16 (short)' }, { value: 24, label: '24' }, { value: 32, label: '32 (long)' }] },
      { id: 'cpu', label: 'Computer appetite', default: 'normal', choices: [{ value: 'easy', label: 'Small' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Greedy' }] },
    ],
    notes: { solo: 'You against three computer munchers.', multi: 'Empty seats are filled by computer munchers.' },
  },
  CREATURES, COOLDOWN_MS,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > SEATS) throw new Error('Marble Munchers is for 1 to 4 players.');
    const bots = makeBots(SEATS - seats.length, 'Computer').map((b, i) => ({ ...b, name: seats.length === SEATS - 1 ? 'Computer' : `Computer ${i + 1}` }));
    const order = [...seats, ...bots.map(b => b.id)];
    const total = [16, 24, 32].includes(Number(opts.marbles)) ? Number(opts.marbles) : 24;
    const now = Date.now();
    return {
      order, bots, level: ['easy', 'normal', 'hard'].includes(opts.cpu) ? opts.cpu : 'normal', total, perWave: 8, wave: -1, released: 0, eaten: Object.fromEntries(order.map(id => [id, 0])), eatenIds: [],
      cool: {}, chomps: [0, 0, 0, 0], simKey: crypto.randomBytes(8).toString('hex'), phase: 'ready', startAt: now + READY_MS, waveAt: 0, nextWaveAt: null,
      finished: false, winners: [], seq: 0, wakeAt: now + READY_MS,
    };
  },
  tick(prev, now = Date.now()) {
    if (prev.finished) return { ...prev, wakeAt: null };
    if (prev.phase === 'ready') return now >= prev.startAt ? releaseWave(prev, now) : { ...prev, wakeAt: prev.startAt };
    const last = prev.released >= prev.total;
    if (prev.nextWaveAt && now >= prev.nextWaveAt && !last) return releaseWave(prev, now);
    if (!last && now >= prev.waveAt + WAVE_TIMEOUT_MS) return releaseWave(prev, now); // a stuck marble must not stall the game
    if (last && now >= prev.waveAt + END_GRACE_MS) return finish(prev);
    return { ...prev, wakeAt: prev.nextWaveAt && !last ? prev.nextWaveAt : prev.waveAt + (last ? END_GRACE_MS : WAVE_TIMEOUT_MS) };
  },
  action(prev, pid, a) {
    if (prev.finished) throw new Error('The game is over.');
    if (a.type === 'chomp') {
      const idx = prev.order.indexOf(pid);
      if (idx < 0 || isBot(pid)) throw new Error("You're watching this game.");
      const now = Date.now();
      if (now < (prev.cool[pid] || 0)) return prev;            // still recovering: the press does nothing
      const chomps = prev.chomps.slice(); chomps[idx] += 1;
      return { ...prev, cool: { ...prev.cool, [pid]: now + COOLDOWN_MS }, chomps, seq: prev.seq + 1 };
    }
    if (a.type === 'eat') {
      // Only the TV knows simKey. Each marble number counts once; unknown, early or repeated reports are ignored.
      if (a.key !== prev.simKey || prev.phase !== 'play') return prev;
      const m = Number(a.marble), idx = Number(a.creature);
      if (!Number.isInteger(m) || m < 0 || m >= prev.released || prev.eatenIds.includes(m)) return prev;
      if (!Number.isInteger(idx) || idx < 0 || idx >= prev.order.length) return prev;
      const id = prev.order[idx];
      const st = { ...prev, eaten: { ...prev.eaten, [id]: prev.eaten[id] + 1 }, eatenIds: [...prev.eatenIds, m], seq: prev.seq + 1, lastEat: { by: id, marble: m, seq: prev.seq + 1 } };
      if (st.eatenIds.length >= st.total) return finish(st);
      if (st.eatenIds.length >= st.released) { st.nextWaveAt = Date.now() + NEXT_WAVE_MS; st.wakeAt = st.nextWaveAt; }
      return st;
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const v = {
      game: 'hippos', order: st.order, bots: st.bots, level: st.level, total: st.total, perWave: st.perWave, wave: st.wave, waves: wavesOf(st), released: st.released,
      eaten: st.eaten, eatenCount: st.eatenIds.length, chomps: st.chomps, phase: st.phase, startAt: st.startAt, cooldownMs: COOLDOWN_MS, simKey: st.simKey,
      names: CREATURES, finished: st.finished, winners: st.winners, seq: st.seq, current: null,
    };
    if (st.finished) {
      v.resultNote = `${st.eatenIds.length} of ${st.total} marbles eaten`;
      v.results = st.order.map(id => ({ id, win: st.winners.includes(id), score: st.eaten[id], label: `${st.eaten[id]} marbles` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    delete v.simKey;     // phones never see the TV's key
    return { ...v, you: pid, myIdx: st.order.indexOf(pid), myCool: st.cool[pid] || 0 };
  },
};
