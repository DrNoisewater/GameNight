// Dominoes — double-six set, block or draw, rounds played to a target score. 2-4 players, computer players fill seats.
'use strict';
const { rand, shuffle, makeBots, isBot } = require('../lib/util');

const idOf = t => `${t[0]}-${t[1]}`;
const pips = t => t[0] + t[1];
const sumPips = h => h.reduce((a, t) => a + pips(t), 0);
function fullSet() { const s = []; for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) s.push([a, b]); return s; }
function ends(chain) { return chain.length ? [chain[0][0], chain[chain.length - 1][1]] : null; }
function options(chain, t) {
  if (!chain.length) return ['start'];
  const [L, R] = ends(chain), o = [];
  if (t[0] === L || t[1] === L) o.push('left');
  if (t[0] === R || t[1] === R) o.push('right');
  return o;
}
const canPlay = (chain, hand) => hand.some(t => options(chain, t).length);
function handSize(variant, n) { return n === 2 ? 7 : variant === 'draw' ? 5 : 6; }

function log(st, kind, by = null, n = 0) { st.log = [...(st.log || []).slice(-5), { seq: st.seq, kind, by, n }]; }

function dealRound(st, starterId) {
  const set = shuffle(fullSet()), n = st.order.length, k = handSize(st.variant, n);
  st.hands = {};
  for (const id of st.order) st.hands[id] = set.splice(0, k).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  st.boneyard = st.variant === 'draw' ? set : [];
  st.leftOut = st.variant === 'draw' ? 0 : set.length;
  st.chain = []; st.passes = 0; st.phase = 'play'; st.roundResult = null; st.last = null;
  st.mustOpen = null;
  if (!starterId) { // first round: highest double, otherwise highest tile
    let best = null, who = null;
    for (const id of st.order) for (const t of st.hands[id]) {
      const key = (t[0] === t[1] ? 100 : 0) + pips(t) * 1 + t[1] / 10;
      if (best == null || key > best) { best = key; who = id; st.mustOpen = idOf(t); }
    }
    starterId = who;
  }
  st.turn = st.order.indexOf(starterId);
  st.round++;
  log(st, 'lead', starterId, st.round);
}

function wake(st) {
  if (st.phase === 'roundEnd') { st.wakeAt = Date.now() + 25000; return; }
  const cur = st.order[st.turn];
  st.wakeAt = st.phase === 'play' && isBot(cur) ? Date.now() + 1100 + rand(600) : null;
}

function endRound(st, winner, reason) {
  const hands = {}, left = {};
  for (const id of st.order) { hands[id] = st.hands[id].map(t => t.slice()); left[id] = sumPips(st.hands[id]); }
  let points = 0;
  if (reason === 'out') points = st.order.filter(i => i !== winner).reduce((a, i) => a + left[i], 0);
  else {
    const min = Math.min(...st.order.map(i => left[i]));
    const low = st.order.filter(i => left[i] === min);
    if (low.length === 1) { winner = low[0]; points = st.order.filter(i => i !== winner).reduce((a, i) => a + left[i], 0) - min; } else winner = null;
  }
  if (winner) st.scores[winner] += points;
  st.roundResult = { round: st.round, winner, points, reason, hands, left };
  st.starterNext = winner;
  if (winner && st.scores[winner] >= st.target) { st.phase = 'done'; st.finished = true; st.winner = winner; }
  else st.phase = 'roundEnd';
  log(st, winner ? 'win' : 'blocked', winner, points);
}

// Move on to the next player who can act, passing anyone who is stuck. Ends the round if everyone is blocked.
function advance(st) {
  const n = st.order.length;
  for (let guard = 0; guard < n + 1; guard++) {
    st.turn = (st.turn + 1) % n;
    const id = st.order[st.turn], hand = st.hands[id];
    if (canPlay(st.chain, hand) || (st.variant === 'draw' && st.boneyard.length)) return;
    st.passes++;
    log(st, 'pass', id);
    if (st.passes >= n) { endRound(st, null, 'blocked'); return; }
  }
}

function pickTile(st, id, level) {
  const hand = st.hands[id], chain = st.chain;
  const mv = [];
  for (const t of hand) for (const e of options(chain, t)) mv.push({ t, e });
  if (!mv.length) return null;
  if (st.mustOpen) { const m = mv.find(x => idOf(x.t) === st.mustOpen); if (m) return m; }
  if (level === 'easy') return mv[rand(mv.length)];
  let best = null, bestSc = -Infinity;
  for (const m of mv) {
    const e = ends(chain);
    let L = e ? e[0] : null, R = e ? e[1] : null;
    const other = m.e === 'left' ? (m.t[0] === L ? m.t[1] : m.t[0]) : m.e === 'right' ? (m.t[0] === R ? m.t[1] : m.t[0]) : null;
    let nl = L, nr = R;
    if (m.e === 'left') nl = other; else if (m.e === 'right') nr = other; else { nl = m.t[0]; nr = m.t[1]; }
    const rest = hand.filter(x => x !== m.t);
    const have = v => rest.filter(x => x[0] === v || x[1] === v).length;
    let sc = pips(m.t) + (m.t[0] === m.t[1] ? 3 : 0) + (have(nl) + have(nr)) * 2.5;
    if (level === 'hard') {
      // avoid leaving ends the rest of the table is likely to hold, favour ends we can answer
      const seen = {}; chain.forEach(t => { seen[t[0]] = (seen[t[0]] || 0) + 1; seen[t[1]] = (seen[t[1]] || 0) + 1; });
      hand.forEach(t => { seen[t[0]] = (seen[t[0]] || 0) + 1; seen[t[1]] = (seen[t[1]] || 0) + 1; });
      sc += (7 - (seen[nl] || 0) / 2) * 0.4 + (7 - (seen[nr] || 0) / 2) * 0.4 + (nl === nr ? 1.5 : 0);
    }
    sc += Math.random() * 0.5;
    if (sc > bestSc) { bestSc = sc; best = m; }
  }
  return best;
}

module.exports = {
  id: 'dominoes',
  name: 'Dominoes',
  category: 'dice',
  blurb: 'Match the ends of the line, empty your hand first and score round by round to a target.',
  help: [
    '2 players get 7 tiles, more get 5 (Draw) or 6 (Block). The highest double starts.',
    'Play a tile that matches a number at either end of the line.',
    'Can’t play? Draw game: take from the boneyard until you can. Block game: you pass.',
    'Empty your hand to win the round and score the dots left in the other hands.',
    'If nobody can move, the fewest dots wins and scores the difference. First to the target wins.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'variant', label: 'Game', default: 'draw', choices: [{ value: 'draw', label: 'Draw (boneyard)' }, { value: 'block', label: 'Block (no drawing)' }] },
      { id: 'target', label: 'Play to', default: 100, choices: [{ value: 50, label: '50' }, { value: 100, label: '100' }, { value: 150, label: '150' }] },
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 2' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'cpu', label: 'Computer strength', default: 'normal', choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
    ],
    note: 'Hands stay secret, so everyone plays from a phone.',
  },
  options, canPlay, idOf,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Dominoes needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 2 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 4 - seats.length);
    if (seats.length + nb < 2) throw new Error('Dominoes needs at least 2 players: add a computer player.');
    if (seats.length > 4) throw new Error('Dominoes is for up to 4 players.');
    const bots = makeBots(nb, nb === 1 ? 'Computer' : null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = {
      gid: rand(1e9), variant: opts.variant === 'block' ? 'block' : 'draw', target: Number(opts.target) || 100, level: opts.cpu || 'normal',
      order, bots, scores: Object.fromEntries(order.map(i => [i, 0])), round: 0, seq: 0, finished: false, winner: null, log: [],
    };
    dealRound(st, null);
    wake(st);
    return st;
  },
  tick(prev) {
    const st = JSON.parse(JSON.stringify(prev));
    if (st.phase === 'roundEnd') { st.seq++; dealRound(st, st.starterNext || st.order[(st.round) % st.order.length]); wake(st); return st; }
    const id = st.order[st.turn];
    if (st.finished || st.phase !== 'play' || !isBot(id)) { st.wakeAt = null; return st; }
    const m = pickTile(st, id, st.level);
    return module.exports.action(prev, id, m ? { type: 'play', tile: idOf(m.t), end: m.e === 'start' ? 'right' : m.e } : { type: 'draw' });
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (a.type === 'next') {
      if (prev.phase !== 'roundEnd') throw new Error('The round is still going.');
      const st = JSON.parse(JSON.stringify(prev)); st.seq++;
      dealRound(st, st.starterNext || st.order[st.round % st.order.length]); wake(st); return st;
    }
    if (prev.finished || prev.phase !== 'play') throw new Error('The game is over.');
    if (prev.order[prev.turn] !== pid) throw new Error("It's not your turn.");
    const st = JSON.parse(JSON.stringify(prev)); st.seq++;
    const hand = st.hands[pid];
    if (a.type === 'draw') {
      if (st.variant !== 'draw') throw new Error('No drawing in a block game.');
      if (canPlay(st.chain, hand)) throw new Error('You have a tile you can play.');
      if (!st.boneyard.length) throw new Error('The boneyard is empty.');
      const t = st.boneyard.pop(); hand.push(t); hand.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      st.last = { seq: st.seq, by: pid, type: 'draw' };
      log(st, 'draw', pid);
      if (!canPlay(st.chain, hand) && !st.boneyard.length) {
        st.passes++;
        log(st, 'pass', pid);
        if (st.passes >= st.order.length) endRound(st, null, 'blocked'); else advance(st);
      }
      wake(st); return st;
    }
    if (a.type !== 'play') throw new Error('Unknown action.');
    const idx = hand.findIndex(t => idOf(t) === a.tile);
    if (idx < 0) throw new Error('You don’t have that tile.');
    const t = hand[idx], opts = options(st.chain, t);
    if (st.mustOpen && !st.chain.length && idOf(t) !== st.mustOpen) throw new Error(`Open with the ${st.mustOpen.replace('-', '|')}.`);
    let end = a.end;
    if (!st.chain.length) end = 'start';
    else if (!opts.length) throw new Error('That tile doesn’t match either end.');
    else if (!opts.includes(end)) { if (opts.length === 1 && !end) end = opts[0]; else throw new Error(`That tile doesn’t fit the ${end || 'chosen'} end.`); }
    hand.splice(idx, 1);
    if (end === 'start') st.chain.push(t.slice());
    else if (end === 'left') { const L = st.chain[0][0]; st.chain.unshift(t[1] === L ? [t[0], t[1]] : [t[1], t[0]]); }
    else { const R = st.chain[st.chain.length - 1][1]; st.chain.push(t[0] === R ? [t[0], t[1]] : [t[1], t[0]]); }
    st.passes = 0; st.mustOpen = null;
    st.last = { seq: st.seq, by: pid, type: 'play', tile: idOf(t), end, at: end === 'left' ? 0 : st.chain.length - 1 };
    if (!hand.length) endRound(st, pid, 'out'); else advance(st);
    wake(st);
    return st;
  },
  publicView(st) {
    const v = {
      game: 'dominoes', gid: st.gid, variant: st.variant, target: st.target, order: st.order, bots: st.bots, scores: st.scores, round: st.round,
      phase: st.phase, current: st.phase === 'play' ? st.order[st.turn] : null, chain: st.chain, ends: ends(st.chain),
      counts: Object.fromEntries(st.order.map(i => [i, st.hands[i].length])), boneyard: st.boneyard.length, last: st.last, log: st.log,
      roundResult: st.roundResult, finished: st.finished, winner: st.winner, seq: st.seq,
      thinking: st.phase === 'play' && isBot(st.order[st.turn]), nextAt: st.phase === 'roundEnd' ? st.wakeAt : null,
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(i => st.scores[i]));
      v.resultNote = `First to ${st.target}`;
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: id === st.winner || (!st.winner && st.scores[id] === best), label: `${st.scores[id]} points` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = { ...module.exports.publicView(st), you: pid };
    if (st.hands[pid]) {
      const hand = st.hands[pid];
      v.hand = hand;
      v.moves = {};
      if (st.phase === 'play' && st.order[st.turn] === pid) for (const t of hand) { const o = options(st.chain, t); if (o.length && !(st.mustOpen && !st.chain.length && idOf(t) !== st.mustOpen)) v.moves[idOf(t)] = o; }
      v.canDraw = st.phase === 'play' && st.order[st.turn] === pid && st.variant === 'draw' && !canPlay(st.chain, hand) && st.boneyard.length > 0;
      v.mustOpen = st.mustOpen && !st.chain.length && st.order[st.turn] === pid ? st.mustOpen : null;
    }
    return v;
  },
};
