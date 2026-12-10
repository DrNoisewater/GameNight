// Quiz Board — a category grid of trivia clues. Buzz in on your phone (or controller),
// then pick from four answers, so nobody has to host. Daily doubles and a final wager round.
'use strict';
const { rand, shuffle, makeBots, isBot } = require('../lib/util');
const fs = require('fs');
const path = require('path');

// The question bank is a plain-text file so it is easy to edit; see the notes at its top.
function loadBank(file) {
  const bank = { categories: [], finals: [] };
  let cat = null, finals = false;
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || (line.startsWith('#') && !line.startsWith('## '))) return;
    const where = `${path.basename(file)} line ${i + 1}`;
    if (line.startsWith('## ')) {
      const name = line.slice(3).trim();
      finals = /^final round$/i.test(name);
      cat = finals ? null : { name, levels: [[], [], [], [], []] };
      if (cat) bank.categories.push(cat);
      return;
    }
    const f = line.split('|').map(x => x.trim());
    if (finals) {
      if (f.length !== 6 || f.some(x => !x)) throw new Error(`${where}: a final needs category | question | right | wrong | wrong | wrong`);
      bank.finals.push(f);
      return;
    }
    const level = Number(f[0]);
    if (!cat || f.length !== 6 || !(level >= 1 && level <= 5) || f.some(x => !x)) throw new Error(`${where}: expected level (1-5) | question | right | wrong | wrong | wrong`);
    cat.levels[level - 1].push(f.slice(1));
  });
  for (const c of bank.categories) {
    const gap = c.levels.findIndex(l => !l.length);
    if (gap >= 0) throw new Error(`Quiz bank: "${c.name}" has no level ${gap + 1} clue.`);
  }
  if (bank.categories.length < 12 || !bank.finals.length) throw new Error('Quiz bank needs at least 12 categories and one final.');
  return bank;
}
const BANK = loadBank(path.join(__dirname, '..', 'data', 'quiz-bank.txt'));

const ROWS = 5, COLS = 6;
const READ_MIN = 1800, READ_PER_CHAR = 40, READ_MAX = 5500; // buzzers stay locked while the clue is read
const BUZZ_MS = 7000, ANSWER_MS = 10000, REVEAL_MS = 3800, WAGER_MS = 20000;
const FINAL_WAGER_MS = 30000, FINAL_ANSWER_MS = 30000, FINAL_REVEAL_MS = 9000;
const SKILL = { easy: { buzz: .35, acc: .5 }, normal: { buzz: .55, acc: .68 }, hard: { buzz: .75, acc: .85 } };

function makeChoices(right, wrong) {
  const choices = shuffle([right, ...wrong]);
  return { choices, answer: choices.indexOf(right) };
}
function makeBoard(cats, round) {
  const board = cats.map(c => ({
    name: c.name,
    clues: c.levels.map((options, r) => {
      const [q, right, ...wrong] = options[rand(options.length)];
      return { q, v: (r + 1) * 100 * round, used: false, dd: false, ...makeChoices(right, wrong) };
    }),
  }));
  // Daily doubles hide in the harder rows: one in round 1, two in round 2 (in different categories).
  const cols = shuffle([...Array(COLS).keys()]).slice(0, round);
  for (const c of cols) board[c].clues[2 + rand(3)].dd = true;
  return board;
}
const now = () => Date.now();
const readTime = (q) => Math.min(READ_MAX, READ_MIN + q.length * READ_PER_CHAR);
const clueAt = (st) => st.board[st.clue.c].clues[st.clue.r];
const left = (st) => st.board.reduce((n, c) => n + c.clues.filter(x => !x.used).length, 0);
const topValue = (st) => ROWS * 100 * st.round;
const humans = (st) => st.order.filter(id => !isBot(id));

function setWake(st) {
  const times = [st.ends, st.botAt].filter(t => t != null);
  st.wakeAt = st.finished || !times.length ? null : Math.min(...times);
  return st;
}

// ---- Phase transitions ------------------------------------------------------
function toPick(st) {
  st.phase = 'pick'; st.clue = null; st.answerer = null; st.locked = []; st.pick = null; st.wager = null;
  st.ends = null; st.botAt = isBot(st.chooser) ? now() + 1400 : null;
  return setWake(st);
}
function toRead(st) {
  st.phase = 'read'; st.ends = now() + readTime(clueAt(st).q); st.botAt = null;
  return setWake(st);
}
function toBuzz(st) {
  st.phase = 'buzz'; st.answerer = null; st.ends = now() + BUZZ_MS;
  // Each computer player still in decides whether (and how fast) it buzzes.
  const sk = SKILL[st.level] || SKILL.normal;
  const plans = st.order.filter(id => isBot(id) && !st.locked.includes(id) && Math.random() < sk.buzz - st.clue.r * 0.04)
    .map(id => ({ id, at: now() + 900 + rand(4200) }));
  plans.sort((a, b) => a.at - b.at);
  st.botBuzz = plans[0] || null;
  st.botAt = st.botBuzz ? st.botBuzz.at : null;
  return setWake(st);
}
function toAnswer(st, pid) {
  st.phase = 'answer'; st.answerer = pid; st.ends = now() + ANSWER_MS; st.botBuzz = null;
  st.botAt = isBot(pid) ? now() + 1500 + rand(2500) : null;
  return setWake(st);
}
function toReveal(st, outcome) {
  clueAt(st).used = true;
  st.phase = 'reveal'; st.outcome = outcome; st.ends = now() + REVEAL_MS; st.botAt = null; st.answerer = null;
  return setWake(st);
}
function afterReveal(st) {
  if (left(st) > 0) return toPick(st);
  if (st.round < st.rounds) {
    st.round += 1;
    st.board = makeBoard(st.cats2, st.round);
    // Whoever is trailing picks first in the next round.
    st.chooser = [...st.order].sort((a, b) => st.scores[a] - st.scores[b])[0];
    st.event = { kind: 'round', round: st.round, seq: ++st.seq };
    return toPick(st);
  }
  return toFinal(st);
}
function toFinal(st) {
  st.finalists = st.order.filter(id => st.scores[id] > 0);
  if (!st.finalists.length) return finish(st, 'Nobody finished in the black, so there is no final round.');
  const [cat, q, right, ...wrong] = BANK.finals[rand(BANK.finals.length)];
  st.final = { cat, q, ...makeChoices(right, wrong), wagers: {}, answers: {} };
  st.phase = 'fwager'; st.ends = now() + FINAL_WAGER_MS;
  for (const id of st.finalists) if (isBot(id)) st.final.wagers[id] = botWager(st, id, st.scores[id]);
  st.botAt = null;
  if (st.finalists.every(id => id in st.final.wagers)) return toFinalAnswer(st);
  return setWake(st);
}
function toFinalAnswer(st) {
  for (const id of st.finalists) if (!(id in st.final.wagers)) st.final.wagers[id] = 0;
  st.phase = 'fanswer'; st.ends = now() + FINAL_ANSWER_MS;
  for (const id of st.finalists) if (isBot(id)) st.final.answers[id] = botChoice(st, id, st.final.answer, 3);
  if (st.finalists.every(id => id in st.final.answers)) return toFinalReveal(st);
  return setWake(st);
}
function toFinalReveal(st) {
  const f = st.final;
  f.results = st.finalists.map(id => {
    const ok = f.answers[id] === f.answer, w = f.wagers[id] || 0;
    st.scores[id] += ok ? w : -w;
    return { id, choice: f.answers[id] ?? null, wager: w, ok };
  });
  st.phase = 'freveal'; st.ends = now() + FINAL_REVEAL_MS;
  return setWake(st);
}
function finish(st, note) {
  st.phase = 'done'; st.finished = true; st.ends = null; st.botAt = null; st.note = note || null;
  return setWake(st);
}

// ---- Scoring ----------------------------------------------------------------
function judge(st, pid, choice) {
  const clue = clueAt(st);
  const ok = choice === clue.answer;
  const worth = st.wager != null ? st.wager : clue.v;
  st.scores[pid] += ok ? worth : -worth;
  st.event = { kind: ok ? 'right' : 'wrong', id: pid, delta: ok ? worth : -worth, choice, seq: ++st.seq };
  if (ok) { st.chooser = pid; return toReveal(st, { id: pid, ok: true, choice, delta: worth }); }
  if (st.wager != null) return toReveal(st, { id: pid, ok: false, choice, delta: -worth });
  st.locked = [...st.locked, pid];
  st.lastWrong = { id: pid, choice };
  // Anyone left to buzz?
  if (st.order.some(id => !st.locked.includes(id))) return toBuzz(st);
  return toReveal(st, { id: null, ok: false });
}

// ---- Computer players -------------------------------------------------------
function botChoice(st, id, answer, row) {
  const sk = SKILL[st.level] || SKILL.normal;
  if (Math.random() < sk.acc - row * 0.06) return answer;
  const wrong = [0, 1, 2, 3].filter(i => i !== answer);
  return wrong[rand(wrong.length)];
}
function botWager(st, id, max) {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(max, Math.round((max * (0.25 + Math.random() * 0.5)) / 100) * 100));
}
function botPick(st) {
  // Work down a random category from the top.
  const open = [];
  st.board.forEach((c, ci) => c.clues.forEach((x, r) => { if (!x.used) open.push({ c: ci, r }); }));
  open.sort((a, b) => a.r - b.r);
  const low = open.filter(o => o.r === open[0].r);
  return low[rand(low.length)];
}

// ---- Actions ----------------------------------------------------------------
function pickClue(st, c, r) {
  const clue = st.board[c]?.clues[r];
  if (!clue) throw new Error('Pick a clue on the board.');
  if (clue.used) throw new Error('That clue is gone already.');
  st.clue = { c, r }; st.locked = []; st.lastWrong = null; st.outcome = null; st.wager = null;
  st.event = { kind: clue.dd ? 'dd' : 'pick', c, r, id: st.chooser, seq: ++st.seq };
  if (clue.dd) {
    st.phase = 'wager'; st.ends = now() + WAGER_MS;
    st.botAt = isBot(st.chooser) ? now() + 2200 : null;
    return setWake(st);
  }
  return toRead(st);
}
function maxWager(st, id) { return Math.max(st.scores[id], topValue(st)); }
function setDdWager(st, amount) {
  const max = maxWager(st, st.chooser);
  const w = Math.round(Number(amount));
  if (!(w >= 5 && w <= max)) throw new Error(`Wager between 5 and ${max}.`);
  st.wager = w;
  st.phase = 'ddread'; st.ends = now() + readTime(clueAt(st).q); st.botAt = null;
  return setWake(st);
}

module.exports = {
  id: 'quizboard',
  name: 'Quiz Board',
  blurb: 'Pick a category, buzz in first and choose the right answer. Daily doubles and a final wager.',
  help: [
    'Whoever has control picks a clue from the board. Harder clues are worth more.',
    'Once the clue has been read, buzzers open: hit Buzz on your phone (or A on a controller) to answer first.',
    'Pick one of four answers. Right adds the points and gives you control; wrong takes them away and lets the others buzz.',
    'Daily doubles are hidden on the board: wager what you like. In the final round everyone with points bets secretly.',
  ],
  minPlayers: 1, maxPlayers: 8,
  setup: {
    seatKinds: ['phone', 'keyboard', 'gamepad'], cpu: true,
    options: [
      { id: 'rounds', label: 'Length', default: 1, choices: [{ value: 1, label: 'One board' }, { value: 2, label: 'Two boards' }] },
      { id: 'cpu', label: 'Computer strength', default: 'normal', showIf: { maxSeats: 1 }, choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
    ],
    notes: { solo: 'Playing alone? Two computer players join you.', multi: 'Phones are the best buzzers. Players on this screen buzz with Space (keyboard) or A (controller).' },
  },
  makeBoard, BANK, loadBank,

  create(seats, opts = {}) {
    if (seats.length < 1 || seats.length > 8) throw new Error('Quiz Board is for 1 to 8 players.');
    const bots = seats.length === 1 ? makeBots(2) : [];
    const order = [...seats, ...bots.map(b => b.id)];
    const rounds = Number(opts.rounds) === 2 ? 2 : 1;
    const cats = shuffle([...BANK.categories]);
    const st = {
      order, bots, level: opts.cpu || 'normal', rounds, round: 1,
      board: makeBoard(cats.slice(0, COLS), 1), cats2: cats.slice(COLS, COLS * 2),
      scores: Object.fromEntries(order.map(id => [id, 0])),
      chooser: seats[rand(seats.length)], clue: null, locked: [], answerer: null, wager: null,
      outcome: null, lastWrong: null, final: null, finalists: [], event: null, seq: 0, finished: false,
      phase: 'pick', ends: null, botAt: null, botBuzz: null,
    };
    return toPick(st);
  },

  tick(prev, t) {
    if (prev.finished) return { ...prev, wakeAt: null };
    const st = JSON.parse(JSON.stringify(prev));
    const due = (x) => x != null && t >= x - 30;
    switch (st.phase) {
      case 'pick': if (isBot(st.chooser) && due(st.botAt)) { const p = botPick(st); return pickClue(st, p.c, p.r); } break;
      case 'read': if (due(st.ends)) return toBuzz(st); break;
      case 'buzz':
        if (st.botBuzz && due(st.botBuzz.at)) { st.event = { kind: 'buzz', id: st.botBuzz.id, seq: ++st.seq }; return toAnswer(st, st.botBuzz.id); }
        if (due(st.ends)) { st.event = { kind: 'timeout', seq: ++st.seq }; return toReveal(st, { id: null, ok: false }); }
        break;
      case 'answer':
        if (isBot(st.answerer) && due(st.botAt)) return judge(st, st.answerer, botChoice(st, st.answerer, clueAt(st).answer, st.clue.r));
        if (due(st.ends)) return judge(st, st.answerer, -1);
        break;
      case 'wager':
        if (isBot(st.chooser) && due(st.botAt)) return setDdWager(st, Math.max(5, botWager(st, st.chooser, maxWager(st, st.chooser))));
        if (due(st.ends)) return setDdWager(st, 5);
        break;
      case 'ddread': if (due(st.ends)) return toAnswer(st, st.chooser); break;
      case 'reveal': if (due(st.ends)) return afterReveal(st); break;
      case 'fwager': if (due(st.ends)) return toFinalAnswer(st); break;
      case 'fanswer': if (due(st.ends)) return toFinalReveal(st); break;
      case 'freveal': if (due(st.ends)) return finish(st); break;
    }
    return setWake(st);
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = JSON.parse(JSON.stringify(prev));
    switch (a.type) {
      case 'pick':
        if (st.phase !== 'pick') throw new Error('Not time to pick a clue.');
        if (st.chooser !== pid) throw new Error('It’s not your pick.');
        return pickClue(st, Number(a.c), Number(a.r));
      case 'buzz':
        if (st.phase === 'read' || st.phase === 'ddread') throw new Error('Too soon! Wait for the buzzers to open.');
        if (st.phase !== 'buzz') throw new Error('Buzzers are closed.');
        if (st.locked.includes(pid)) throw new Error('You already had a go at this one.');
        st.event = { kind: 'buzz', id: pid, seq: ++st.seq };
        return toAnswer(st, pid);
      case 'answer': {
        if (st.phase !== 'answer' || st.answerer !== pid) throw new Error('It’s not your turn to answer.');
        const c = Number(a.choice);
        if (!(c >= 0 && c < 4)) throw new Error('Pick an answer.');
        return judge(st, pid, c);
      }
      case 'wager':
        if (st.phase === 'wager') {
          if (st.chooser !== pid) throw new Error('It’s not your daily double.');
          return setDdWager(st, a.amount);
        }
        if (st.phase === 'fwager') {
          if (!st.finalists.includes(pid)) throw new Error('You need points to play the final round.');
          const w = Math.round(Number(a.amount));
          if (!(w >= 0 && w <= st.scores[pid])) throw new Error(`Wager between 0 and ${st.scores[pid]}.`);
          st.final.wagers[pid] = w;
          if (st.finalists.every(id => id in st.final.wagers)) return toFinalAnswer(st);
          return setWake(st);
        }
        throw new Error('Not time to wager.');
      case 'final': {
        if (st.phase !== 'fanswer') throw new Error('Not time to answer.');
        if (!st.finalists.includes(pid)) throw new Error('You’re sitting out the final round.');
        if (pid in st.final.answers) throw new Error('Your answer is locked in.');
        const c = Number(a.choice);
        if (!(c >= 0 && c < 4)) throw new Error('Pick an answer.');
        st.final.answers[pid] = c;
        if (st.finalists.every(id => id in st.final.answers)) return toFinalReveal(st);
        return setWake(st);
      }
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const showChoices = ['answer', 'reveal'].includes(st.phase);
    const v = {
      game: 'quizboard', phase: st.phase, round: st.round, rounds: st.rounds, order: st.order, bots: st.bots,
      scores: st.scores, chooser: st.chooser, answerer: st.answerer, locked: st.locked, ends: st.ends,
      wager: st.wager, event: st.event, seq: st.seq, finished: st.finished, lastWrong: st.lastWrong,
      current: ['pick', 'wager'].includes(st.phase) ? st.chooser : st.phase === 'answer' ? st.answerer : null,
      board: st.board.map(c => ({ name: c.name, clues: c.clues.map(x => ({ v: x.v, used: x.used })) })),
      clue: null, final: null,
    };
    if (st.clue) {
      const x = clueAt(st);
      v.clue = { c: st.clue.c, r: st.clue.r, cat: st.board[st.clue.c].name, v: x.v, dd: x.dd,
        q: st.phase === 'wager' ? null : x.q, choices: showChoices ? x.choices : null,
        answer: st.phase === 'reveal' ? x.answer : null, outcome: st.phase === 'reveal' ? st.outcome : null };
    }
    if (st.final) {
      const f = st.final, open = st.phase !== 'fwager';
      v.final = { cat: f.cat, q: open ? f.q : null, choices: open ? f.choices : null, finalists: st.finalists,
        wagered: Object.keys(f.wagers), answered: Object.keys(f.answers),
        answer: f.results ? f.answer : null, results: f.results || null };
    }
    if (st.finished) {
      const best = Math.max(...st.order.map(id => st.scores[id]));
      v.resultNote = st.note || 'Final scores';
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best && best > 0 }))
        .sort((a, b) => b.score - a.score);
      if (best <= 0) v.resultTitle = 'Nobody wins this time';
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    v.you = pid;
    if (st.final && st.final.wagers[pid] != null) v.myWager = st.final.wagers[pid];
    if (st.final && st.final.answers[pid] != null) v.myAnswer = st.final.answers[pid];
    return v;
  },
};
