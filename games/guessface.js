// Who's That? — two players each secretly get one of 24 generated faces. Ask yes/no questions, flip faces down, guess to win.
'use strict';
const { shuffle, makeBots, isBot } = require('../lib/util');

const N = 24;
const NAMES = ['Ada', 'Bo', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jun', 'Kit', 'Lou', 'Mina', 'Ned', 'Opal', 'Pip', 'Quin', 'Rae', 'Sol', 'Tess', 'Uma', 'Vic', 'Wren', 'Zed'];
const HAIR = ['none', 'short', 'long', 'curly', 'bun', 'spiky'];
const HC = ['black', 'brown', 'blond', 'red', 'gray'];
const EYES = ['brown', 'blue', 'green'];
const GLASSES = ['none', 'round', 'square'];
const HATS = ['none', 'cap', 'beanie', 'top'];
const FACIAL = ['none', 'moustache', 'beard'];
const MOUTH = ['smile', 'grin', 'flat', 'open'];

// Deterministic generator so the same 24 faces appear every game (and on every device).
// Each trait is dealt from a fixed quota so quick questions always split the board usefully.
const spread = (pairs) => pairs.flatMap(([v, n]) => Array(n).fill(v));
function makeFaces() {
  for (let seed = 1; seed < 5000; seed++) {
    let s = seed * 7919 + 11;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const hair = mix(spread([['none', 4], ['short', 6], ['long', 5], ['curly', 4], ['bun', 2], ['spiky', 3]]));
    const hcs = mix(spread([['black', 5], ['brown', 5], ['blond', 4], ['red', 3], ['gray', 3]]));
    const glasses = mix(spread([['none', 16], ['round', 4], ['square', 4]]));
    const hats = mix(spread([['none', 17], ['cap', 3], ['beanie', 2], ['top', 2]]));
    const facial = mix(spread([['none', 17], ['moustache', 4], ['beard', 3]]));
    const eyes = mix(spread([['brown', 10], ['blue', 7], ['green', 7]]));
    const mouth = mix(spread([['smile', 9], ['grin', 5], ['flat', 5], ['open', 5]]));
    const skin = mix(spread([[0, 5], [1, 5], [2, 5], [3, 5], [4, 4]]));
    const freckles = mix(spread([[true, 6], [false, 18]]));
    const earring = mix(spread([[true, 5], [false, 19]]));
    let k = 0;
    const faces = hair.map((h, i) => ({
      skin: skin[i], hair: h, hc: h === 'none' ? 'none' : hcs[k++], eyes: eyes[i], glasses: glasses[i], hat: hats[i],
      facial: facial[i], mouth: mouth[i], freckles: freckles[i], earring: earring[i], bg: i % 6,
    }));
    if (faces.some(f => f.hat !== 'none' && (f.hair === 'bun' || f.hair === 'spiky'))) continue;
    const keys = ['skin', 'hair', 'hc', 'eyes', 'glasses', 'hat', 'facial', 'mouth', 'freckles', 'earring'];
    let ok = true;
    for (let i = 0; i < N && ok; i++) for (let j = i + 1; j < N; j++) {
      if (keys.filter(x => faces[i][x] !== faces[j][x]).length < 3) { ok = false; break; }
    }
    if (!ok) continue;
    faces.forEach((f, i) => { f.name = NAMES[i]; });
    return faces;
  }
  throw new Error('Could not build the face set.');
}
const FACES = makeFaces();

const TRAITS = [
  { id: 'glasses', label: 'Wears glasses', fn: f => f.glasses !== 'none' },
  { id: 'hat', label: 'Wears a hat', fn: f => f.hat !== 'none' },
  { id: 'facial', label: 'Has a beard or moustache', fn: f => f.facial !== 'none' },
  { id: 'bald', label: 'Is bald', fn: f => f.hair === 'none' },
  { id: 'long', label: 'Has long hair', fn: f => f.hair === 'long' },
  { id: 'curly', label: 'Has curly hair', fn: f => f.hair === 'curly' },
  { id: 'black', label: 'Has black hair', fn: f => f.hc === 'black' },
  { id: 'brown', label: 'Has brown hair', fn: f => f.hc === 'brown' },
  { id: 'blond', label: 'Has blond hair', fn: f => f.hc === 'blond' },
  { id: 'red', label: 'Has red hair', fn: f => f.hc === 'red' },
  { id: 'gray', label: 'Has gray hair', fn: f => f.hc === 'gray' },
  { id: 'blue', label: 'Has blue eyes', fn: f => f.eyes === 'blue' },
  { id: 'green', label: 'Has green eyes', fn: f => f.eyes === 'green' },
  { id: 'smile', label: 'Is smiling', fn: f => f.mouth === 'smile' || f.mouth === 'grin' },
  { id: 'open', label: 'Has an open mouth', fn: f => f.mouth === 'open' },
  { id: 'freckles', label: 'Has freckles', fn: f => f.freckles },
  { id: 'earring', label: 'Wears an earring', fn: f => f.earring },
  { id: 'dark', label: 'Has a darker skin tone', fn: f => f.skin >= 3 },
];
const TRAIT = Object.fromEntries(TRAITS.map(t => [t.id, t]));

function schedule(st) { st.wakeAt = !st.finished && isBot(st.order[st.turn]) && st.phase === 'ask' ? Date.now() + 1800 : null; }
const other = (st, pid) => st.order.find(x => x !== pid);

module.exports = {
  id: 'guessface',
  name: "Who's That?",
  category: 'party',
  blurb: 'Each of you hides a secret face. Ask questions, flip down faces, and name your rival’s face first.',
  help: [
    'You each secretly get one of the 24 faces. Your goal: work out which face your rival has.',
    'On your turn, ask one yes/no question: tap a quick question for an instant honest answer, or type your own for your rival to answer.',
    'Flip down faces on your board that your rival cannot be. Tap a face to flip it.',
    'Ready? Make a guess on your turn. Right and you win. Wrong and you lose.',
  ],
  minPlayers: 1, maxPlayers: 2,
  setup: { seatKinds: ['phone'], note: 'Pick two players to play each other (each needs a phone), or one player to take on the computer.' },
  FACES, TRAITS, N,

  create(seats) {
    if (seats.length < 1 || seats.length > 2) throw new Error("Who's That? is for 1 or 2 players.");
    const bots = seats.length === 1 ? makeBots(1, 'Computer') : [];
    const all = [...seats, ...bots.map(b => b.id)];
    const [a, b] = shuffle([...Array(N).keys()]);
    const first = shuffle([...all]);
    const st = {
      order: first, bots, secret: { [all[0]]: a, [all[1]]: b },
      down: { [all[0]]: Array(N).fill(false), [all[1]]: Array(N).fill(false) },
      botCand: bots.length ? [...Array(N).keys()] : null, botUsed: [],
      turn: 0, phase: 'ask', pending: null, log: [], last: null, seq: 0, finished: false, winner: null, loser: null, guessed: null, wakeAt: null,
    };
    schedule(st);
    return st;
  },

  tick(prev) {
    if (prev.finished || !isBot(prev.order[prev.turn]) || prev.phase !== 'ask') return { ...prev, wakeAt: null };
    const st = JSON.parse(JSON.stringify(prev));
    const bot = st.order[st.turn], human = other(st, bot);
    st.seq += 1;
    // down-flips for the computer's board: mirror its candidate list
    st.down[bot] = Array.from({ length: N }, (_, i) => !st.botCand.includes(i));
    if (st.botCand.length <= 1) {
      const f = st.botCand[0] ?? 0, right = f === st.secret[human];
      st.guessed = f; st.finished = true; st.winner = right ? bot : human; st.loser = right ? human : bot;
      st.last = { kind: right ? 'win' : 'miss', pid: bot, face: f, seq: st.seq }; st.wakeAt = null;
      return st;
    }
    // choose the unused trait that splits the candidates closest to half
    let best = null, bd = 1e9;
    for (const t of TRAITS) {
      if (st.botUsed.includes(t.id)) continue;
      const yes = st.botCand.filter(i => t.fn(FACES[i])).length;
      const d = Math.abs(yes - st.botCand.length / 2);
      if (yes > 0 && yes < st.botCand.length && d < bd) { bd = d; best = t; }
    }
    if (!best) { // nothing left that splits: guess one of the candidates
      const f = st.botCand[0], right = f === st.secret[human];
      st.guessed = f; st.finished = true; st.winner = right ? bot : human; st.loser = right ? human : bot;
      st.last = { kind: right ? 'win' : 'miss', pid: bot, face: f, seq: st.seq }; st.wakeAt = null;
      return st;
    }
    const yes = best.fn(FACES[st.secret[human]]);
    st.botUsed.push(best.id);
    st.botCand = st.botCand.filter(i => best.fn(FACES[i]) === yes);
    st.down[bot] = Array.from({ length: N }, (_, i) => !st.botCand.includes(i));
    st.log.push({ by: bot, text: `${best.label}?`, ans: yes ? 'yes' : 'no', auto: true, trait: best.id });
    st.last = { kind: 'answer', pid: bot, ans: yes ? 'yes' : 'no', seq: st.seq };
    st.turn = (st.turn + 1) % 2;
    schedule(st);
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = JSON.parse(JSON.stringify(prev));
    const cur = st.order[st.turn], opp = other(st, pid);

    if (a.type === 'flip') {
      // flip faces down/up on your own board; allowed any time (it is your notes)
      if (!Array.isArray(a.down) || a.down.length !== N) throw new Error('Bad board.');
      st.down[pid] = a.down.map(Boolean);
      return st;
    }
    st.seq += 1;
    if (a.type === 'quick' || a.type === 'ask') {
      if (cur !== pid) throw new Error("It's not your turn.");
      if (st.phase !== 'ask') throw new Error('Waiting for an answer.');
      if (a.type === 'quick') {
        const t = TRAIT[a.trait];
        if (!t) throw new Error('Pick a quick question.');
        const ans = t.fn(FACES[st.secret[opp]]) ? 'yes' : 'no';
        st.log.push({ by: pid, text: `${t.label}?`, ans, auto: true, trait: t.id });
        st.last = { kind: 'answer', pid, ans, seq: st.seq };
        st.turn = (st.turn + 1) % 2;
        schedule(st);
      } else {
        if (st.bots.length) throw new Error('Typed questions need a human opponent. Use the quick questions against the computer.');
        const text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 100);
        if (text.length < 3) throw new Error('Type your question.');
        st.pending = { by: pid, text }; st.phase = 'answer';
        st.last = { kind: 'ask', pid, seq: st.seq };
      }
      return st;
    }
    if (a.type === 'answer') {
      if (st.phase !== 'answer' || !st.pending) throw new Error('Nothing to answer.');
      if (pid === st.pending.by) throw new Error('Your rival answers this one.');
      if (a.ans !== 'yes' && a.ans !== 'no') throw new Error('Answer Yes or No.');
      st.log.push({ by: st.pending.by, text: st.pending.text, ans: a.ans, auto: false });
      st.last = { kind: 'answer', pid: st.pending.by, ans: a.ans, seq: st.seq };
      st.pending = null; st.phase = 'ask'; st.turn = (st.turn + 1) % 2; schedule(st);
      return st;
    }
    if (a.type === 'guess') {
      if (cur !== pid) throw new Error("It's not your turn.");
      if (st.phase !== 'ask') throw new Error('Waiting for an answer first.');
      const f = Number(a.face);
      if (!(f >= 0 && f < N)) throw new Error('Pick a face.');
      st.guessed = f; st.finished = true;
      const right = f === st.secret[opp];
      st.winner = right ? pid : opp; st.loser = right ? opp : pid;
      st.last = { kind: right ? 'win' : 'miss', pid, face: f, seq: st.seq }; st.wakeAt = null;
      return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const v = {
      game: 'guessface', order: st.order, bots: st.bots, solo: st.bots.length > 0, faces: FACES, traits: TRAITS.map(t => ({ id: t.id, label: t.label })),
      current: st.finished ? null : st.phase === 'answer' ? other(st, st.pending.by) : st.order[st.turn],
      turnPid: st.finished ? null : st.order[st.turn], phase: st.phase, pending: st.pending, log: st.log.slice(-12), qCount: st.log.length,
      remaining: Object.fromEntries(st.order.map(id => [id, st.down[id].filter(x => !x).length])),
      last: st.last, finished: st.finished, winner: st.winner, seq: st.seq,
    };
    if (st.finished) {
      v.secrets = st.secret; v.guessed = st.guessed;
      v.results = st.order.map(id => ({ id, score: id === st.winner ? 1 : 0, win: id === st.winner, label: id === st.winner ? 'Winner' : '—' })).sort((a, b) => b.score - a.score);
      v.resultNote = st.winner === st.loser ? '' : `${FACES[st.guessed].name} was ${st.last.kind === 'win' ? 'right!' : 'the wrong face'}`;
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.order.includes(pid)) { v.you = pid; v.secret = st.secret[pid]; v.down = st.down[pid]; }
    return v;
  },
};
