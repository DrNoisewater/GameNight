// Fib Finder — a bluffing trivia game. A strange-but-true fact appears with a blank. Everyone writes a fake
// answer to fool the others, then everyone picks the answer they think is real. Finding the truth is worth
// 1000, and every player fooled by your fib is worth 500 to you. The last round counts double.
'use strict';
const fs = require('fs');
const path = require('path');
const { rand, shuffle, makeBots, isBot } = require('../lib/util');

// ---- The fact bank ----------------------------------------------------------
// Plain text, format notes at the top of data/fibfinder-bank.txt. Strict: any bad line stops the server.
function loadBank(file, { min = 150 } = {}) {
  const facts = [];
  const seen = new Set();
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const where = `${path.basename(file)} line ${i + 1}`;
    const f = line.split('|').map(x => x.trim());
    if (f.length !== 6 || f.some(x => !x)) throw new Error(`${where}: expected fact | answer | spelling ; spelling | fib | fib | fib`);
    const [q, answer, acc, ...fibs] = f;
    if (q.split('___').length !== 2) throw new Error(`${where}: the fact needs exactly one ___ blank.`);
    if (seen.has(q.toLowerCase())) throw new Error(`${where}: this fact is already in the bank.`);
    seen.add(q.toLowerCase());
    const accept = acc.split(';').map(x => x.trim()).filter(Boolean);
    if (accept.length < 1 || accept.length > 2) throw new Error(`${where}: give 1 or 2 accepted spellings, separated by ;`);
    for (const t of [answer, ...accept, ...fibs]) if (t.length > MAX_LEN) throw new Error(`${where}: "${t}" is longer than ${MAX_LEN} characters.`);
    const all = [answer, ...accept].map(norm);
    const fn = fibs.map(norm);
    if (new Set(fn).size !== 3) throw new Error(`${where}: the three house fibs must be different.`);
    for (const x of fn) {
      if (all.includes(x)) throw new Error(`${where}: a house fib matches the true answer.`);
      if (!x) throw new Error(`${where}: a house fib has no letters or digits.`);
    }
    facts.push({ q, answer, accept, fibs });
  });
  if (facts.length < min) throw new Error(`Fib bank needs at least ${min} facts (it has ${facts.length}).`);
  return facts;
}

// Compare answers loosely: case, accents, punctuation, thousands commas and a leading "the/a/an" don't matter.
function norm(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/&/g, ' and ')
    .replace(/[^a-z0-9.]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(the|a|an) /, '');
}
// Does a typed fib give the real answer away? True when it equals the answer (or an accepted spelling),
// or contains it as whole words ("43 years" for 43, "a giraffe" for giraffe).
function givesAwayTruth(text, fact) {
  const n = norm(text);
  return [fact.answer, ...fact.accept].some(a => {
    const na = norm(a);
    if (!na) return false;
    return n === na || ` ${n} `.includes(` ${na} `);
  });
}
// Make a typed fib look like the real answer's style (so capital letters don't give anyone away).
function cleanFib(text, fact) {
  let t = String(text).replace(/\s+/g, ' ').trim();
  const a = fact.answer;
  if (t && /[a-z]/i.test(t[0]) && /[a-z]/i.test(a[0])) {
    const aLower = a[0] === a[0].toLowerCase();
    const allCaps = t.length > 1 && t === t.toUpperCase();
    const properLater = /^[A-Z][a-z]*[A-Z]/.test(t);
    if (aLower && !allCaps && !properLater && !/^[A-Z][a-z]+(\s+[A-Z])/.test(t) && !/^I\b/.test(t)) t = t[0].toLowerCase() + t.slice(1);
    else if (!aLower) t = t[0].toUpperCase() + t.slice(1);
  }
  return t;
}
const MAX_LEN = 40;
const BANK = loadBank(path.join(__dirname, '..', 'data', 'fibfinder-bank.txt'));

// ---- Timing and scoring -----------------------------------------------------
const VOTE_MS = 30000;
const REVEAL_LEAD_MS = 2200, REVEAL_STEP_MS = 4600, TRUTH_HOLD_MS = 6500;
const TRUTH_POINTS = 1000, FOOL_POINTS = 500;
const MIN_PLAYERS_TOTAL = 3;
const MIN_OPTIONS = 4;

const nowMs = () => Date.now();
const mult = (st) => (st.round === st.rounds ? 2 : 1);
const humansOf = (st) => st.order.filter(id => !isBot(id));

function setWake(st) {
  const times = [st.ends, ...Object.values(st.botAt || {})].filter(t => t != null);
  st.wakeAt = st.finished || !times.length ? null : Math.min(...times);
  return st;
}

// ---- Round flow -------------------------------------------------------------
function toWrite(st, t) {
  st.round += 1;
  st.fact = st.facts[st.round - 1];
  st.phase = 'write'; st.ends = t + st.writeMs;
  st.fibs = {}; st.votes = {}; st.options = []; st.optGains = []; st.revealOrder = []; st.revealIdx = 0;
  // Each computer player uses its own house fib (never the same one twice).
  const pool = shuffle([...st.fact.fibs]);
  st.botFibs = {};
  st.bots.forEach((b, i) => { if (pool[i]) st.botFibs[b.id] = pool[i]; });
  st.botAt = {};
  for (const b of st.bots) st.botAt[b.id] = t + 3500 + rand(Math.max(2000, Math.min(14000, Math.round(st.writeMs * 0.45))));
  st.event = { kind: 'round', seq: ++st.seq };
  return setWake(st);
}
function speedUpBots(st, t) {
  for (const id of Object.keys(st.botAt)) {
    const at = t + 800 + rand(900);
    if (st.botAt[id] > at) st.botAt[id] = at;
  }
}
function toVote(st, t) {
  const fact = st.fact;
  const byNorm = new Map();
  const options = [];
  const add = (text, kind, author) => {
    const k = norm(text);
    if (byNorm.has(k)) {
      const o = byNorm.get(k);
      if (author && !o.authors.includes(author)) o.authors.push(author);
      return;
    }
    const o = { text, kind, authors: author ? [author] : [], voters: [] };
    byNorm.set(k, o); options.push(o);
  };
  add(fact.answer, 'truth', null);
  for (const id of st.order) if (st.fibs[id]) add(st.fibs[id], 'fib', id);
  for (const h of shuffle([...fact.fibs])) { if (options.length >= MIN_OPTIONS) break; add(h, 'house', null); }
  shuffle(options);
  st.options = options;
  st.phase = 'vote'; st.ends = t + VOTE_MS; st.botAt = {};
  for (const b of st.bots) st.botAt[b.id] = t + 2200 + rand(9000);
  st.event = { kind: 'vote', seq: ++st.seq };
  if (humansOf(st).every(id => id in st.votes)) speedUpBots(st, t);
  return setWake(st);
}
function toReveal(st, t) {
  // Work out who earns what, option by option. Scores are added as each option is revealed.
  const m = mult(st);
  st.options.forEach(o => { o.voters = []; });
  for (const [id, i] of Object.entries(st.votes)) st.options[i].voters.push(id);
  st.optGains = st.options.map(o => {
    const g = {};
    if (o.kind === 'truth') for (const id of o.voters) g[id] = (g[id] || 0) + TRUTH_POINTS * m;
    else for (const a of o.authors) if (o.voters.length) g[a] = (g[a] || 0) + FOOL_POINTS * m * o.voters.length;
    return g;
  });
  const tIdx = st.options.findIndex(o => o.kind === 'truth');
  st.revealOrder = [...st.options.keys()].filter(i => i !== tIdx).concat(tIdx);
  st.revealIdx = 0;
  st.phase = 'reveal'; st.botAt = {}; st.ends = t + REVEAL_LEAD_MS;
  st.event = { kind: 'reveal', seq: ++st.seq };
  return setWake(st);
}
function revealNext(st, t) {
  const i = st.revealOrder[st.revealIdx];
  st.revealIdx += 1;
  for (const [id, pts] of Object.entries(st.optGains[i])) st.scores[id] += pts;
  const o = st.options[i];
  const gained = Object.values(st.optGains[i]).some(x => x > 0);
  st.event = { kind: o.kind === 'truth' ? 'truth' : o.voters.length ? 'fooled' : 'nofool', option: i, gained, seq: ++st.seq };
  st.ends = t + (st.revealIdx >= st.revealOrder.length ? TRUTH_HOLD_MS : REVEAL_STEP_MS);
  return setWake(st);
}
function finish(st) {
  st.phase = 'done'; st.finished = true; st.ends = null; st.botAt = {};
  return setWake(st);
}

// ---- Computer players -------------------------------------------------------
function botVote(st, id) {
  const truth = st.options.findIndex(o => o.kind === 'truth');
  const others = st.options.map((o, i) => i).filter(i => i !== truth && !st.options[i].authors.includes(id));
  if (!others.length || Math.random() < st.acc[id]) return truth;
  return others[rand(others.length)];
}

// ---- Actions ----------------------------------------------------------------
function submitFib(st, pid, text, t) {
  if (st.phase !== 'write') throw new Error('It is not time to write a fib.');
  if (pid in st.fibs) throw new Error('Your fib is already locked in.');
  const raw = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (!raw) throw new Error('Type a fib first.');
  if (raw.length > MAX_LEN) throw new Error(`Keep it to ${MAX_LEN} characters or fewer.`);
  if (!/[a-z0-9]/i.test(raw)) throw new Error('Use some letters or numbers in your fib.');
  if (givesAwayTruth(raw, st.fact)) throw new Error('Oops, that is the real answer! Try a different fib.');
  st.fibs[pid] = cleanFib(raw, st.fact);
  st.event = { kind: 'fib', id: pid, seq: ++st.seq };
  if (st.order.every(id => id in st.fibs || (isBot(id) && st.botAt[id] != null && false))) return toVote(st, t);
  if (humansOf(st).every(id => id in st.fibs)) speedUpBots(st, t);
  return setWake(st);
}
function submitVote(st, pid, choice, t) {
  if (st.phase !== 'vote') throw new Error('It is not time to pick an answer.');
  if (pid in st.votes) throw new Error('Your pick is locked in.');
  const c = Number(choice);
  if (!Number.isInteger(c) || c < 0 || c >= st.options.length) throw new Error('Pick one of the answers.');
  if (st.options[c].authors.includes(pid)) throw new Error('That one is your own fib! Pick a different answer.');
  st.votes[pid] = c;
  st.event = { kind: 'pick', id: pid, seq: ++st.seq };
  if (st.order.every(id => id in st.votes)) return toReveal(st, t);
  if (humansOf(st).every(id => id in st.votes)) speedUpBots(st, t);
  return setWake(st);
}

function revealedSet(st) { return new Set(st.revealOrder.slice(0, st.revealIdx)); }

module.exports = {
  id: 'fibfinder',
  name: 'Fib Finder',
  category: 'party',
  blurb: 'Write a fake answer to a strange-but-true fact, then spot the real one. Fool your friends for points.',
  help: [
    'A strange-but-true fact appears with a blank in it. Type a made-up answer that could fool the others.',
    'Then every answer is shown, the real one hidden among the fibs. Pick the one you think is true (not your own).',
    'Finding the truth earns 1000 points. Every player who falls for your fib earns you 500.',
    'If you type the real answer by accident, you will be asked to try again. The last round counts double.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'writeSecs', label: 'Time to write a fib', default: 60, choices: [{ value: 45, label: '45 seconds' }, { value: 60, label: '60 seconds' }, { value: 90, label: '90 seconds' }] },
      { id: 'rounds', label: 'Rounds', default: 7, choices: [{ value: 5, label: '5 rounds' }, { value: 7, label: '7 rounds' }, { value: 10, label: '10 rounds' }] },
    ],
    note: 'Play on your phones. With fewer than 3 players, computer players join in. The last round counts double.',
  },
  BANK, loadBank, norm, givesAwayTruth, TRUTH_POINTS, FOOL_POINTS,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 8) throw new Error('Fib Finder is for 1 to 8 players.');
    const bots = makeBots(Math.max(0, MIN_PLAYERS_TOTAL - seats.length));
    const order = [...seats, ...bots.map(b => b.id)];
    const rounds = [5, 7, 10].includes(Number(opts.rounds)) ? Number(opts.rounds) : 7;
    const secs = [45, 60, 90].includes(Number(opts.writeSecs)) ? Number(opts.writeSecs) : 60;
    const st = {
      order, bots, rounds, round: 0, writeMs: secs * 1000,
      facts: shuffle([...BANK]).slice(0, rounds),
      scores: Object.fromEntries(order.map(id => [id, 0])),
      acc: Object.fromEntries(bots.map(b => [b.id, 0.4 + rand(16) / 100])),
      fact: null, phase: 'write', ends: null, botAt: {}, fibs: {}, votes: {}, options: [], optGains: [],
      revealOrder: [], revealIdx: 0, botFibs: {}, event: null, seq: 0, finished: false, wakeAt: null,
    };
    return toWrite(st, nowMs());
  },

  tick(prev, t) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = JSON.parse(JSON.stringify(prev));
    const due = (x) => x != null && t >= x - 30;
    switch (st.phase) {
      case 'write': {
        for (const id of Object.keys(st.botAt)) {
          if (!due(st.botAt[id])) continue;
          delete st.botAt[id];
          if (st.botFibs[id] && !(id in st.fibs)) { st.fibs[id] = st.botFibs[id]; st.event = { kind: 'fib', id, seq: ++st.seq }; }
        }
        const allIn = st.order.every(id => id in st.fibs || (isBot(id) && !st.botFibs[id]));
        if (allIn || due(st.ends)) return toVote(st, t);
        break;
      }
      case 'vote': {
        for (const id of Object.keys(st.botAt)) {
          if (!due(st.botAt[id])) continue;
          delete st.botAt[id];
          if (!(id in st.votes)) { st.votes[id] = botVote(st, id); st.event = { kind: 'pick', id, seq: ++st.seq }; }
        }
        if (st.order.every(id => id in st.votes) || due(st.ends)) return toReveal(st, t);
        break;
      }
      case 'reveal':
        if (due(st.ends)) {
          if (st.revealIdx < st.revealOrder.length) return revealNext(st, t);
          if (st.round < st.rounds) return toWrite(st, t);
          return finish(st);
        }
        break;
    }
    return setWake(st);
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid) || isBot(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = JSON.parse(JSON.stringify(prev));
    const t = nowMs();
    switch (a && a.type) {
      case 'fib': return submitFib(st, pid, a.text, t);
      case 'vote': return submitVote(st, pid, a.choice, t);
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const rev = revealedSet(st);
    const reveal = st.phase === 'reveal' || st.phase === 'done';
    // Scores shown so far (points arrive one option at a time during the reveal).
    const gainSoFar = {};
    if (st.phase === 'reveal') for (const i of rev) for (const [id, p] of Object.entries(st.optGains[i] || {})) gainSoFar[id] = (gainSoFar[id] || 0) + p;
    const v = {
      game: 'fibfinder', phase: st.phase, round: st.round, rounds: st.rounds, mult: mult(st), order: st.order, bots: st.bots,
      scores: st.scores, ends: st.ends, event: st.event, seq: st.seq, finished: st.finished,
      q: st.fact ? st.fact.q : null, writeMs: st.writeMs, voteMs: VOTE_MS,
      wrote: st.order.filter(id => id in st.fibs), voted: st.phase === 'vote' || reveal ? st.order.filter(id => id in st.votes) : [],
      options: null, revealIdx: reveal ? st.revealIdx : 0, total: st.revealOrder.length, roundGain: gainSoFar,
      current: null, answer: null,
    };
    if (st.phase === 'vote' || reveal) {
      v.options = st.options.map((o, i) => {
        const shown = reveal && rev.has(i);
        // Before an option is revealed it is just text: no author, no votes, and nothing says which is true.
        return shown ? { text: o.text, shown: true, kind: o.kind, authors: o.authors, voters: o.voters, gains: st.optGains[i] }
          : { text: o.text, shown: false };
      });
      if (reveal && st.revealIdx > 0) v.current = st.revealOrder[st.revealIdx - 1];
      if (reveal && rev.has(st.options.findIndex(o => o.kind === 'truth'))) v.answer = st.fact.answer;
    }
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.resultNote = `${st.rounds} rounds of fibbing`;
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best && best > 0 }))
        .sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    if (pid in st.fibs) v.myFib = st.fibs[pid];
    if (st.phase === 'vote') {
      v.mine = st.options.map((o, i) => (o.authors.includes(pid) ? i : -1)).filter(i => i >= 0);
      if (pid in st.votes) v.myVote = st.votes[pid];
    }
    if (st.phase === 'reveal' || st.phase === 'done') {
      if (pid in st.votes) v.myVote = st.votes[pid];
      v.mine = st.options.map((o, i) => (o.authors.includes(pid) ? i : -1)).filter(i => i >= 0);
    }
    return v;
  },
};
