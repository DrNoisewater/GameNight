// Odd One Out: a hidden-role word game. Everyone sees the same secret word except the Odd One,
// who only knows the category. Clue rounds, a vote, and a last-chance guess. Server-authoritative.
// Hidden info (the word, who the Odd One is) only leaves through privateView / the reveal.
'use strict';
const fs = require('fs');
const path = require('path');
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/\s+/g, ' ').trim();
const squash = (s) => norm(s).replace(/[ -]/g, '');

// ---- word bank ----------------------------------------------------------------------------
function parseBank(text) {
  const cats = [];
  let cur = null;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line[0] === '#') return;
    const bad = (m) => { throw new Error(`oddoneout-words.txt line ${i + 1}: ${m}`); };
    if (line.startsWith('==')) { cur = { name: line.slice(2).trim(), bluff: [], words: [] }; if (!cur.name) bad('missing category name'); cats.push(cur); return; }
    if (!cur) bad('text before the first == category');
    if (line[0] === '~') { cur.bluff = line.slice(1).split(',').map(norm).filter(Boolean); return; }
    const k = line.indexOf(':');
    if (k < 1) bad('expected "word: clue, clue"');
    const word = line.slice(0, k).trim();
    const seen = new Set([norm(word)]), clues = [];
    for (const c of line.slice(k + 1).split(',').map(norm)) if (c && !seen.has(c)) { seen.add(c); clues.push(c); }
    if (clues.length < 5) bad(`"${word}" needs at least 5 clues`);
    cur.words.push({ word, clues: clues.slice(0, 8) });
  });
  for (const c of cats) {
    if (c.words.length < 8) throw new Error(`oddoneout-words.txt: category "${c.name}" needs at least 8 words`);
    if (c.bluff.length < 6) throw new Error(`oddoneout-words.txt: category "${c.name}" needs at least 6 vague clues (~ line)`);
  }
  if (cats.length < 8) throw new Error('oddoneout-words.txt: needs at least 8 categories');
  return cats;
}
const BANK = parseBank(fs.readFileSync(path.join(__dirname, '..', 'data', 'oddoneout-words.txt'), 'utf8'));

// ---- timings (ms) ---------------------------------------------------------------------------
const CLUE_MS = 75000, VOTE_MS = 90000, GUESS_MS = 45000, REVEAL_MS = 16000;
const botDelay = () => 800 + rand(800);
const tallyMs = (n) => Math.min(11000, 3500 + 900 * n);

const catOf = (st) => BANK[st.catIdx];
const wordOf = (st) => catOf(st).words[st.wordIdx];
const clueTexts = (st) => st.clues.filter(c => c.text).map(c => norm(c.text));

// ---- computer players -----------------------------------------------------------------------
const pickOne = (a) => a[rand(a.length)];
function crowdClue(st) {
  const w = wordOf(st), used = new Set(clueTexts(st));
  const free = w.clues.map((c, i) => ({ c, i })).filter(x => !used.has(x.c));
  const mid = free.filter(x => x.i >= 1 && x.i <= w.clues.length - 2);   // not the most obvious one, not the most obscure
  return pickOne(mid.length ? mid : free.length ? free : [{ c: w.clues[w.clues.length - 1] }]).c;
}
function oddClue(st) {
  const cat = catOf(st), used = new Set(clueTexts(st));
  const bluff = () => { const f = cat.bluff.filter(b => !used.has(b)); return pickOne(f.length ? f : cat.bluff); };
  if (!used.size || rand(100) < 40) return bluff();
  // Which words in this category do the earlier clues point at? Echo a clue from the best fit.
  const fits = cat.words.map(w => ({ w, n: w.clues.filter(c => used.has(c)).length })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  if (!fits.length) return bluff();
  const top = fits.slice(0, 2), pool = [];
  for (const f of top) f.w.clues.forEach((c, i) => { if (!used.has(c) && i >= 1) pool.push(c); });
  return pool.length ? pickOne(pool) : bluff();
}
// How well does a clue fit the real word? (crowd bots judging others)
function clueFit(st, text) {
  const cat = catOf(st), w = wordOf(st), c = norm(text);
  if (w.clues.includes(c)) return 2;
  if (cat.bluff.includes(c)) return 0.4;
  if (cat.words.some(o => o !== w && o.clues.includes(c))) return 0.6;
  return 1;
}
function botVote(st, me) {
  const isOdd = st.oddIds.includes(me), cat = catOf(st);
  const others = st.order.filter(p => p !== me);
  const mine = (p) => st.clues.filter(c => c.by === p);
  const score = {};
  for (const p of others) {
    const cs = mine(p);
    let s;
    if (!isOdd) {
      const typed = cs.filter(c => c.text), pass = cs.filter(c => c.pass).length;
      s = typed.length ? typed.reduce((a, c) => a + clueFit(st, c.text), 0) / typed.length : 1;
      s -= 0.5 * pass;
    } else {
      // The Odd One trusts players whose clues agree with other people's clues.
      let agree = 0;
      for (const c of cs.filter(x => x.text)) {
        const t = norm(c.text);
        for (const o of st.clues) if (o.by !== p && o.text) {
          const u = norm(o.text);
          if (u === t || cat.words.some(w => w.clues.includes(t) && w.clues.includes(u))) agree += 1;
        }
      }
      s = agree / Math.max(1, cs.length);
    }
    score[p] = s - Math.random() * (isOdd ? 1.2 : 1.7);   // lowest score = most suspicious
  }
  return others.reduce((a, b) => (score[b] < score[a] ? b : a));
}
function botGuess(st) {
  const all = st.clues.filter(c => c.text && c.by !== st.guessQ[0]).map(c => norm(c.text));   // the guesser ignores their own clues
  const sc = st.options.map(o => {
    const w = catOf(st).words.find(x => x.word === o);
    return (w ? all.reduce((a, c) => a + (w.clues.includes(c) ? 2 : 0), 0) : 0) + Math.random() * 3;
  });
  if (rand(100) < 60) return rand(st.options.length);   // sometimes it just can't tell
  return sc.indexOf(Math.max(...sc));
}

// ---- round flow -----------------------------------------------------------------------------
function startRound(st, now) {
  const freeCats = BANK.map((_, i) => i).filter(i => !st.usedCats.includes(i));
  st.catIdx = pickOne(freeCats.length ? freeCats : BANK.map((_, i) => i));
  st.usedCats.push(st.catIdx);
  st.wordIdx = rand(catOf(st).words.length);
  let cand = st.order.filter(p => !st.oddUsed.includes(p));
  if (cand.length < st.odds) { st.oddUsed = []; cand = [...st.order]; }
  st.oddIds = shuffle(cand).slice(0, st.odds);
  st.oddUsed.push(...st.oddIds);
  st.turns = shuffle([...st.order]);
  st.ti = 0; st.cr = 0; st.clues = []; st.votes = {}; st.accused = []; st.guessQ = []; st.options = []; st.guesses = {};
  st.delta = {}; st.outcome = null; st.phase = 'clue'; st.last = { kind: 'round', seq: st.seq };
  setTurn(st, now);
}
function setTurn(st, now) {
  const p = st.turns[st.ti];
  if (isBot(p)) { st.deadline = null; st.wakeAt = now + botDelay(); }
  else { st.deadline = now + CLUE_MS; st.wakeAt = st.deadline; }
}
function addClue(st, by, c) {
  st.clues.push({ cr: st.cr, by, text: c.text || null, said: !!c.said, pass: !!c.pass });
  st.last = { kind: c.pass ? 'pass' : 'clue', pid: by, seq: st.seq };
  st.ti += 1;
}
function afterClue(st, now) {
  if (st.ti >= st.turns.length) { st.ti = 0; st.cr += 1; }
  if (st.cr >= st.crounds) { enterVote(st, now); return; }
  setTurn(st, now);
}
function enterVote(st, now) {
  st.phase = 'vote'; st.votes = {}; st.deadline = now + VOTE_MS; st.last = { kind: 'vote-open', seq: st.seq };
  scheduleVote(st, now);
}
function scheduleVote(st, now) {
  const pending = st.order.some(p => isBot(p) && !(p in st.votes));
  st.wakeAt = pending ? Math.min(st.deadline, now + botDelay()) : st.deadline;
}
function enterTally(st, now) {
  const counts = {};
  for (const t of Object.values(st.votes)) if (t) counts[t] = (counts[t] || 0) + 1;
  const ranked = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const k = st.odds;
  let accused = [];
  if (ranked.length) {
    const cut = counts[ranked[Math.min(k, ranked.length) - 1]];
    const next = ranked[k] != null ? counts[ranked[k]] : null;
    accused = next === cut ? ranked.filter(p => counts[p] > cut) : ranked.slice(0, k);   // a tie at the cut-off catches nobody there
  }
  st.accused = accused;
  st.phase = 'tally'; st.deadline = null; st.last = { kind: 'tally', seq: st.seq };
  st.wakeAt = now + tallyMs(st.order.length);
}
function afterTally(st, now) {
  st.guessQ = st.accused.filter(p => st.oddIds.includes(p));
  if (!st.guessQ.length) { finishRound(st, now); return; }
  const w = wordOf(st);
  const others = shuffle(catOf(st).words.filter(x => x !== w)).slice(0, 5).map(x => x.word);
  st.options = shuffle([w.word, ...others]);
  st.phase = 'guess'; st.last = { kind: 'caught', seq: st.seq };
  setGuesser(st, now);
}
function setGuesser(st, now) {
  const p = st.guessQ[0];
  if (isBot(p)) { st.deadline = null; st.wakeAt = now + 1500 + rand(900); }
  else { st.deadline = now + GUESS_MS; st.wakeAt = st.deadline; }
}
function resolveGuess(st, pid, idx, now) {
  const ok = idx != null && st.options[idx] === wordOf(st).word;
  st.guesses[pid] = { pick: idx != null ? st.options[idx] : null, ok };
  st.guessQ.shift();
  st.last = { kind: ok ? 'guess-right' : 'guess-wrong', pid, seq: st.seq };
  if (st.guessQ.length) setGuesser(st, now); else finishRound(st, now);
}
function finishRound(st, now) {
  const delta = Object.fromEntries(st.order.map(p => [p, 0]));
  let allBeaten = true;
  for (const o of st.oddIds) {
    const caught = st.accused.includes(o), g = st.guesses[o];
    if (!caught || (g && g.ok)) { delta[o] += 4 + st.crounds; allBeaten = false; }
  }
  if (allBeaten) for (const p of st.order) if (!st.oddIds.includes(p)) delta[p] += 2;
  for (const p of st.order) st.scores[p] += delta[p];
  st.delta = delta; st.crowdWin = allBeaten;
  st.phase = 'reveal'; st.deadline = null; st.last = { kind: 'reveal', seq: st.seq };
  st.results.push({ cat: catOf(st).name, word: wordOf(st).word, odds: [...st.oddIds], crowdWin: allBeaten });
  st.wakeAt = now + REVEAL_MS;
}
function advance(st, now) {
  st.wakeAt = null; st.round += 1;
  if (st.round >= st.rounds) { st.finished = true; st.phase = 'done'; st.last = { kind: 'done', seq: st.seq }; }
  else startRound(st, now);
}

function cleanClue(raw) {
  const t = String(raw || '').trim().replace(/\s+/g, ' ');
  if (t.length < 2) throw new Error('Type a clue (one word).');
  if (/\s/.test(t)) throw new Error('One word only, please.');
  if (!/^[\p{L}\p{N}'’-]+$/u.test(t)) throw new Error('Use letters only, please.');
  return t.slice(0, 20);
}

module.exports = {
  id: 'oddoneout',
  name: 'Odd One Out',
  category: 'party',
  blurb: 'Everyone knows the secret word except one player. Give clues, then vote out the bluffer.',
  help: [
    'Everyone sees the same secret word on their phone, except the Odd One, who only sees the category.',
    'In turn, give a one-word clue (type it, or say it out loud and tap "Said it"). Be clear enough for friends, vague enough to fool the bluffer.',
    'Then everyone votes for who they think the Odd One is. A tie catches nobody.',
    'A caught Odd One gets one last guess at the word from six choices. A right guess steals the win.',
    'Crowd wins: +2 each. Odd One escapes or guesses right: +4, plus 1 for every clue round survived.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'rounds', label: 'Rounds', default: 3, choices: [{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 7, label: '7' }] },
      { id: 'clues', label: 'Clue rounds', default: 2, choices: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'odds', label: 'Odd Ones', default: 1, choices: [{ value: 1, label: '1' }, { value: 2, label: '2 (7+ players)' }] },
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 4' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }] },
    ],
    note: 'Secret words are on phones, so everyone plays from a phone. 4 to 8 players; computer players fill empty seats, so one person can play alone.',
  },
  BANK, parseBank,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Odd One Out needs at least one player.');
    if (seats.length > 8) throw new Error('Odd One Out takes up to 8 players.');
    const want = opts.bots === 'auto' || opts.bots == null ? 0 : Number(opts.bots) || 0;
    const nb = Math.max(0, Math.min(8 - seats.length, Math.max(4 - seats.length, want)));
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const rounds = [3, 5, 7].includes(Number(opts.rounds)) ? Number(opts.rounds) : 3;
    const crounds = [1, 2, 3].includes(Number(opts.clues)) ? Number(opts.clues) : 2;
    const odds = Number(opts.odds) === 2 && order.length >= 7 ? 2 : 1;
    const st = { order, bots, scores: Object.fromEntries(order.map(p => [p, 0])), rounds, crounds, odds, round: 0, usedCats: [], oddUsed: [], results: [],
      phase: 'clue', finished: false, seq: 0, last: null, wakeAt: null, deadline: null };
    startRound(st, Date.now());
    return st;
  },

  tick(prev, now = Date.now()) {
    if (prev.finished || !prev.wakeAt) return { ...prev, wakeAt: null };
    const st = clone(prev); st.wakeAt = null; st.seq += 1;
    if (st.phase === 'clue') {
      const p = st.turns[st.ti];
      addClue(st, p, isBot(p) ? { text: st.oddIds.includes(p) ? oddClue(st) : crowdClue(st) } : { pass: true });
      afterClue(st, now);
    } else if (st.phase === 'vote') {
      if (now >= st.deadline) { for (const p of st.order) if (!(p in st.votes)) st.votes[p] = null; enterTally(st, now); }
      else {
        const b = st.order.find(p => isBot(p) && !(p in st.votes));
        if (b) { st.votes[b] = botVote(st, b); st.last = { kind: 'voted', pid: b, seq: st.seq }; }
        if (st.order.every(p => p in st.votes)) enterTally(st, now); else scheduleVote(st, now);
      }
    } else if (st.phase === 'tally') afterTally(st, now);
    else if (st.phase === 'guess') {
      const p = st.guessQ[0];
      resolveGuess(st, p, isBot(p) ? botGuess(st) : null, now);
    } else if (st.phase === 'reveal') advance(st, now);
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev), now = Date.now();
    st.seq += 1;
    if (a.type === 'clue' || a.type === 'said') {
      if (st.phase !== 'clue') throw new Error('Clues are done.');
      if (st.turns[st.ti] !== pid) throw new Error('Wait for your turn.');
      if (a.type === 'said') addClue(st, pid, { said: true });
      else {
        const text = cleanClue(a.text);
        if (!st.oddIds.includes(pid)) {
          const w = squash(wordOf(st).word), c = squash(text);
          if (c === w || (c.length >= 4 && (w.includes(c) || c.includes(w)))) throw new Error('That gives the word away. Try another clue.');
        }
        if (clueTexts(st).includes(norm(text))) throw new Error('Someone already said that. Try another clue.');
        addClue(st, pid, { text });
      }
      afterClue(st, now);
      return st;
    }
    if (a.type === 'vote') {
      if (st.phase !== 'vote') throw new Error('Not voting yet.');
      if (pid in st.votes) throw new Error('You already voted.');
      if (!st.order.includes(a.target)) throw new Error('Pick a player.');
      if (a.target === pid) throw new Error("You can't vote for yourself.");
      st.votes[pid] = a.target; st.last = { kind: 'voted', pid, seq: st.seq };
      if (st.order.every(p => p in st.votes)) enterTally(st, now); else scheduleVote(st, now);
      return st;
    }
    if (a.type === 'guess') {
      if (st.phase !== 'guess') throw new Error('Not now.');
      if (st.guessQ[0] !== pid) throw new Error('Only the caught Odd One guesses.');
      const i = Number(a.index);
      if (!Number.isInteger(i) || i < 0 || i >= st.options.length) throw new Error('Pick one of the words.');
      resolveGuess(st, pid, i, now);
      return st;
    }
    if (a.type === 'next') {
      if (st.phase !== 'reveal') throw new Error('Not yet.');
      advance(st, now);
      return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const showGuess = st.phase === 'guess' || st.phase === 'reveal' || st.finished;
    const reveal = st.phase === 'reveal' || st.finished;
    const last = st.results[st.results.length - 1];
    const v = {
      game: 'oddoneout', order: st.order, bots: st.bots, phase: st.phase, round: st.round, rounds: st.rounds, crounds: st.crounds, cr: st.cr, nOdd: st.odds,
      turns: st.turns, ti: st.ti, cat: catOf(st).name, clues: st.clues, scores: st.scores, deadline: st.deadline,
      current: st.finished ? null : st.phase === 'clue' ? st.turns[st.ti] : st.phase === 'guess' ? st.guessQ[0] : null,
      voted: Object.keys(st.votes || {}),
      votes: st.phase === 'tally' || showGuess ? st.votes : null, accused: st.phase === 'tally' || showGuess ? st.accused : null,
      caught: showGuess ? st.accused.filter(p => st.oddIds.includes(p)) : null,
      options: st.phase === 'guess' || reveal ? st.options : null, guessQ: st.phase === 'guess' ? st.guessQ : null, guesses: showGuess ? st.guesses : null,
      last: st.last, seq: st.seq, finished: st.finished, history: st.results.slice(0, st.finished ? undefined : -1).slice(-7),
    };
    if (reveal && last) { v.word = last.word; v.odds = last.odds; v.crowdWin = last.crowdWin; v.delta = st.delta; }
    if (st.finished) {
      const best = Math.max(...st.order.map(p => st.scores[p]));
      v.results = st.order.map(p => ({ id: p, score: st.scores[p], win: st.scores[p] === best })).sort((a, b) => b.score - a.score);
      v.resultNote = `${st.rounds} rounds of bluffing`;
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    if (st.order.includes(pid) && !st.finished) {
      const odd = st.oddIds.includes(pid);
      v.role = odd ? 'odd' : 'crowd';
      if (!odd) v.word = wordOf(st).word;
      v.myVote = (st.votes || {})[pid] === undefined ? undefined : st.votes[pid];
      v.myTurn = st.phase === 'clue' && st.turns[st.ti] === pid;
    }
    return v;
  },
};
