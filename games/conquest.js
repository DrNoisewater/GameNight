// Conquest — a world-domination strategy game on an original map (36 territories, 6 regions).
// 2-6 players, computer players fill in. Reinforce, attack with dice, fortify once.
'use strict';
const fs = require('fs');
const path = require('path');
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

// The map lives in one generated file that the renderers import too (tools/conquest-mapgen.js).
const MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'games', 'conquest-map.js'), 'utf8').replace(/^[\s\S]*?export const MAP = /, '').replace(/;\s*$/, ''));
const T = MAP.territories, N = T.length;
const REGION = Object.fromEntries(MAP.regions.map(r => [r.id, r]));
const COLORS = ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7', '#fb923c'];
const START_ARMIES = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };
const TRADE = [4, 6, 8, 10, 12, 15];
const SYMS = ['i', 'c', 'a'];

// ---- Pure rules ------------------------------------------------------------
function reinforcements(owner, pid) {
  let n = 0;
  for (let i = 0; i < N; i++) if (owner[i] === pid) n++;
  let bonus = 0;
  for (const g of MAP.regions) if (g.members.every(m => owner[m] === pid)) bonus += g.bonus;
  return Math.max(3, Math.floor(n / 3)) + bonus;
}
function tradeValue(k) { return k < TRADE.length ? TRADE[k] : TRADE[TRADE.length - 1] + 5 * (k - TRADE.length + 1); }
function isSet(cards) {
  if (cards.length !== 3) return false;
  const wild = cards.filter(c => c.s === 'w').length;
  if (wild >= 1) return true;
  const kinds = new Set(cards.map(c => c.s));
  return kinds.size === 1 || kinds.size === 3;
}
function findSets(hand) {
  const out = [];
  for (let a = 0; a < hand.length; a++) for (let b = a + 1; b < hand.length; b++) for (let c = b + 1; c < hand.length; c++) {
    if (isSet([hand[a], hand[b], hand[c]])) out.push([hand[a].id, hand[b].id, hand[c].id]);
  }
  return out;
}
const rollDice = (n) => Array.from({ length: n }, () => rand(6) + 1).sort((a, b) => b - a);
// Compare sorted dice, ties go to the defender. Returns losses.
function compare(atk, def) {
  let al = 0, dl = 0;
  for (let i = 0; i < Math.min(atk.length, def.length); i++) { if (atk[i] > def[i]) dl++; else al++; }
  return { al, dl };
}
function connected(owner, pid, from, to) {
  if (from === to) return true;
  const seen = new Set([from]), q = [from];
  while (q.length) {
    const x = q.pop();
    for (const n of T[x].adj) if (owner[n] === pid && !seen.has(n)) { if (n === to) return true; seen.add(n); q.push(n); }
  }
  return false;
}
const countOf = (owner, pid) => owner.reduce((s, o) => s + (o === pid ? 1 : 0), 0);
const armiesOf = (st, pid) => st.owner.reduce((s, o, i) => s + (o === pid ? st.armies[i] : 0), 0);

function newDeck() {
  const d = T.map((t, i) => ({ id: i, s: SYMS[i % 3], t: i }));
  d.push({ id: N, s: 'w', t: null }, { id: N + 1, s: 'w', t: null });
  return shuffle(d);
}
function drawCard(st, pid) {
  if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = []; }
  const c = st.deck.pop();
  if (c) st.hands[pid].push(c);
}

// ---- State helpers ---------------------------------------------------------
const alive = (st) => st.order.filter(p => !st.out.includes(p));
const cur = (st) => st.order[st.turn];
function log(st, e) { st.seq++; e.seq = st.seq; st.log.push(e); if (st.log.length > 14) st.log.shift(); st.ev = e; return e; }
function delay(st, ms) { st.wakeAt = !st.finished && isBot(cur(st)) ? Date.now() + ms : null; }

function startTurn(st) {
  const pid = cur(st);
  st.phase = 'reinforce'; st.conquered = false; st.forced = false; st.pend = null; st.atkCount = 0;
  st.reserve = reinforcements(st.owner, pid);
  st.fortified = false;
}
function nextTurn(st) {
  let i = st.turn;
  do { i = (i + 1) % st.order.length; if (i <= st.turn) st.round++; st.turn = i; } while (st.out.includes(st.order[i]));
  if (st.limit && st.round > st.limit) return endByLimit(st, 'Turn limit reached');
  if (st.round > 80) return endByLimit(st, 'Turn limit reached');
  startTurn(st);
  log(st, { k: 'turn', by: cur(st) });
}
function standings(st) {
  return st.order.map(id => ({ id, lands: countOf(st.owner, id), armies: armiesOf(st, id), out: st.out.includes(id) }));
}
function endByLimit(st, title) {
  const s = standings(st).filter(x => !x.out).sort((a, b) => b.lands - a.lands || b.armies - a.armies);
  finish(st, s[0].id, title, `${s[0].lands} territories held`);
}
function finish(st, winner, title, note) {
  st.finished = true; st.winner = winner; st.resultTitle = title; st.resultNote = note; st.phase = 'over'; st.wakeAt = null; st.pend = null;
  log(st, { k: 'win', by: winner });
}
function eliminate(st, victim, by, takeLands) {
  st.out.push(victim);
  if (takeLands) for (let i = 0; i < N; i++) if (st.owner[i] === victim) st.owner[i] = by;
  st.hands[by].push(...st.hands[victim]); st.hands[victim] = [];
  if (st.hands[by].length >= 6) st.forced = true;
  log(st, { k: 'out', by, who: victim });
}
function checkWin(st, pid) {
  if (alive(st).length === 1) { finish(st, pid, st.goal === 'capital' && st.capitalWin ? 'Capital captured' : 'World domination', st.goal === 'capital' && st.capitalWin ? 'The last empire standing' : 'Every rival has fallen'); return true; }
  return false;
}

// ---- Computer player -------------------------------------------------------
function frac(st, pid, region) { const m = REGION[region].members; return m.filter(i => st.owner[i] === pid).length / m.length; }
function attackValue(st, pid, e) {
  const g = REGION[T[e].region];
  const mine = g.members.filter(i => st.owner[i] === pid).length;
  let v = 1 + 3 * (mine / g.members.length);
  if (mine === g.members.length - 1) v += 5;                       // completes a region
  const o = st.owner[e];
  if (g.members.every(i => st.owner[i] === o)) v += 4;              // breaks a rival's bonus
  if (st.goal === 'capital' && st.capitals[o] === e) v += 9;
  const enemyLands = countOf(st.owner, o);
  if (enemyLands <= 2) v += 3;                                       // can finish them
  return v + 1.5 / Math.max(1, st.armies[e]);
}
function enemyNeighbors(st, pid, t) { return T[t].adj.filter(n => st.owner[n] !== pid); }
function placeScore(st, pid, t) {
  const en = enemyNeighbors(st, pid, t);
  if (!en.length) return -1;
  let best = 0, threat = 0;
  for (const e of en) { best = Math.max(best, attackValue(st, pid, e)); threat = Math.max(threat, st.armies[e]); }
  let s = best + 0.25 * st.armies[t];
  const g = REGION[T[t].region];
  if (g.members.every(i => st.owner[i] === pid)) s += 2 + threat * 0.3;
  if (st.goal === 'capital' && st.capitals[pid] === t) s += 2 + threat * 0.4;
  return s;
}
function botMove(st) {
  const pid = cur(st), hand = st.hands[pid];
  const mine = []; for (let i = 0; i < N; i++) if (st.owner[i] === pid) mine.push(i);
  if (st.phase === 'occupy') {
    const { from, to, min } = st.pend, a = st.armies[from] - 1; // a = armies that may move
    const hot = enemyNeighbors(st, pid, from).length > 0, hotTo = enemyNeighbors(st, pid, to).length > 0;
    let n = a;
    if (hot && hotTo) n = Math.ceil(a / 2); else if (hot) n = Math.max(min, Math.floor(a / 3)); else if (!hotTo) n = min;
    return { type: 'occupy', n: Math.max(min, Math.min(a, n)) };
  }
  const sets = findSets(hand);
  if (sets.length && (st.phase === 'reinforce' || st.forced)) {
    let best = null, bs = -Infinity;
    for (const s of sets) {
      const cards = s.map(id => hand.find(c => c.id === id));
      const sc = cards.filter(c => c.t != null && st.owner[c.t] === pid).length * 3 - cards.filter(c => c.s === 'w').length * 2;
      if (sc > bs) { bs = sc; best = s; }
    }
    return { type: 'trade', cards: best };
  }
  if (st.reserve > 0) {
    let best = mine[0], bs = -2;
    for (const t of mine) { const s = placeScore(st, pid, t) + rand(100) / 10000; if (s > bs) { bs = s; best = t; } }
    let n = st.reserve;
    // spread a big pile over a second border territory
    if (n >= 10) n = Math.ceil(n * 0.65);
    return { type: 'place', t: best, n };
  }
  if (st.phase === 'reinforce') return { type: 'endreinforce' };
  if (st.phase === 'attack') {
    if (st.atkCount >= 10) return { type: 'endattack' };
    let best = null, bs = -Infinity;
    for (const f of mine) {
      const a = st.armies[f] - 1; if (a < 1) continue;
      for (const e of enemyNeighbors(st, pid, f)) {
        const d = st.armies[e];
        if (!(a >= d + 1 || (a >= 2 && d === 1))) continue;
        const s = attackValue(st, pid, e) + (a - d) * 0.35 - (d >= 5 ? 1 : 0);
        if (s > bs) { bs = s; best = { type: 'attack', from: f, to: e, dice: 3, blitz: true }; }
      }
    }
    return best || { type: 'endattack' };
  }
  if (st.phase === 'fortify') {
    let from = -1, fa = 1;
    for (const t of mine) if (!enemyNeighbors(st, pid, t).length && st.armies[t] > fa) { fa = st.armies[t]; from = t; }
    if (from >= 0) {
      let to = -1, ts = -1;
      for (const t of mine) { if (t === from) continue; const s = placeScore(st, pid, t); if (s > ts && connected(st.owner, pid, from, t)) { ts = s; to = t; } }
      if (to >= 0) return { type: 'fortify', from, to, n: fa - 1 };
    }
    return { type: 'endturn' };
  }
  return { type: 'endturn' };
}

// ---- Module ----------------------------------------------------------------
module.exports = {
  id: 'conquest',
  name: 'Conquest',
  category: 'board',
  blurb: 'Raise armies, roll the dice and conquer the whole map. Computer players fill empty seats.',
  help: [
    'Each turn: collect reinforcements (territories ÷ 3, at least 3, plus a bonus for every whole region you hold), place them, attack, then make one fortify move.',
    'To attack, pick one of your territories with 2+ armies, then a neighbouring enemy territory. You roll up to 3 dice, the defender up to 2. Higher dice win, ties go to the defender.',
    'Capture at least one territory in a turn to earn a card. Trade 3 matching or 3 different cards for bonus armies. Take over a rival and you take their cards.',
    'Win by conquering every territory, or by capturing a rival capital if that option is on. If a turn limit is set, most territories wins.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }, { value: 5, label: '5' }] },
      { id: 'goal', label: 'How to win', default: 'domination', choices: [{ value: 'domination', label: 'Conquer the world' }, { value: 'capital', label: 'Capital capture' }] },
      { id: 'limit', label: 'Turn limit', default: 20, choices: [{ value: 12, label: '12 rounds' }, { value: 20, label: '20 rounds' }, { value: 30, label: '30 rounds' }, { value: 0, label: 'No limit' }] },
    ],
    note: 'At the turn limit the player holding the most territories wins. Capital capture: take an enemy capital and that empire falls.',
  },
  MAP, reinforcements, tradeValue, isSet, findSets, compare, rollDice, connected,

  create(seats, opts = {}) {
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 6 - seats.length);
    const total = seats.length + nb;
    if (total < 2) throw new Error('Conquest needs at least 2 players: add a computer player.');
    if (total > 6) throw new Error('Conquest is for up to 6 players.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const owner = Array(N).fill(null), armies = Array(N).fill(1);
    const deal = shuffle(Array.from({ length: N }, (_, i) => i));
    deal.forEach((t, k) => { owner[t] = order[k % total]; });
    for (const pid of order) {
      const mine = []; for (let i = 0; i < N; i++) if (owner[i] === pid) mine.push(i);
      for (let extra = START_ARMIES[total] - mine.length; extra > 0; extra--) armies[mine[rand(mine.length)]]++;
    }
    const goal = opts.goal === 'capital' ? 'capital' : 'domination';
    const capitals = {};
    if (goal === 'capital') for (const pid of order) { const m = []; for (let i = 0; i < N; i++) if (owner[i] === pid) m.push(i); capitals[pid] = m[rand(m.length)]; }
    const st = {
      order, bots, colors: Object.fromEntries(order.map((p, i) => [p, COLORS[i]])), owner, armies, turn: 0, phase: 'reinforce', reserve: 0,
      round: 1, limit: Number(opts.limit ?? 20), goal, capitals, capitalWin: false,
      hands: Object.fromEntries(order.map(p => [p, []])), deck: newDeck(), discard: [], trades: 0,
      conquered: false, forced: false, pend: null, atkCount: 0, fortified: false,
      battle: null, ev: null, log: [], seq: 0, out: [], finished: false, winner: null, wakeAt: null,
    };
    startTurn(st);
    log(st, { k: 'turn', by: cur(st) });
    delay(st, 1500);
    return st;
  },

  tick(prev) {
    if (prev.finished || !isBot(cur(prev))) return { ...prev, wakeAt: null };
    return module.exports.action(prev, cur(prev), botMove(prev));
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    if (cur(prev) !== pid) throw new Error("It's not your turn.");
    const st = clone(prev);
    const owned = (t) => Number.isInteger(t) && t >= 0 && t < N && st.owner[t] === pid;
    let pace = 250;
    switch (a.type) {
      case 'place': {
        if (!(st.phase === 'reinforce' || (st.phase === 'attack' && st.reserve > 0))) throw new Error('You can only place armies while reinforcing.');
        if (st.phase === 'reinforce' && st.hands[pid].length >= 5) throw new Error('Trade in cards first: you hold 5 or more.');
        if (!owned(a.t)) throw new Error('Pick one of your own territories.');
        const n = Math.floor(Number(a.n));
        if (!(n >= 1 && n <= st.reserve)) throw new Error(`You have ${st.reserve} armies to place.`);
        st.armies[a.t] += n; st.reserve -= n;
        st.ev = { seq: ++st.seq, k: 'place', by: pid, t: a.t, n };
        // Nothing left to place and no set to trade: move on automatically.
        if (st.reserve === 0 && st.phase === 'reinforce' && !findSets(st.hands[pid]).length) st.phase = 'attack';
        pace = 220; break;
      }
      case 'trade': {
        if (!(st.phase === 'reinforce' || (st.phase === 'attack' && st.forced))) throw new Error('You can only trade cards while reinforcing.');
        const ids = Array.isArray(a.cards) ? a.cards.map(Number) : [];
        if (new Set(ids).size !== 3) throw new Error('Pick three cards.');
        const cards = ids.map(id => st.hands[pid].find(c => c.id === id));
        if (cards.some(c => !c)) throw new Error("You don't hold those cards.");
        if (!isSet(cards)) throw new Error('That is not a set: three of a kind, or one of each.');
        const value = tradeValue(st.trades++);
        st.hands[pid] = st.hands[pid].filter(c => !ids.includes(c.id));
        st.discard.push(...cards);
        st.reserve += value;
        const match = cards.find(c => c.t != null && st.owner[c.t] === pid);
        if (match) st.armies[match.t] += 2;
        if (st.hands[pid].length < 5) st.forced = false;
        log(st, { k: 'trade', by: pid, n: value, bonusT: match ? match.t : null });
        pace = 350; break;
      }
      case 'endreinforce': {
        if (st.phase !== 'reinforce') throw new Error('Not the reinforce phase.');
        if (st.reserve > 0) throw new Error(`Place your ${st.reserve} remaining armies first.`);
        if (st.hands[pid].length >= 5) throw new Error('Trade in cards first: you hold 5 or more.');
        st.phase = 'attack'; pace = 200; break;
      }
      case 'attack': {
        if (st.phase !== 'attack') throw new Error('You can only attack in the attack phase.');
        if (st.reserve > 0) throw new Error('Place your new armies first.');
        if (st.forced) throw new Error('Trade in cards first: you hold 5 or more.');
        const { from, to } = a;
        if (!owned(from)) throw new Error('Attack from one of your own territories.');
        if (!Number.isInteger(to) || to < 0 || to >= N || st.owner[to] === pid) throw new Error('Pick an enemy territory to attack.');
        if (!T[from].adj.includes(to)) throw new Error('Those territories do not touch.');
        if (st.armies[from] < 2) throw new Error('You need at least 2 armies to attack.');
        const defender = st.owner[to];
        let al = 0, dl = 0, rolls = 0, ad = [], dd = [], used = 0;
        do {
          const dice = Math.max(1, Math.min(3, Math.floor(Number(a.dice)) || 3, st.armies[from] - 1));
          used = a.blitz ? Math.min(3, st.armies[from] - 1) : dice;
          ad = rollDice(used); dd = rollDice(Math.min(2, st.armies[to]));
          const r = compare(ad, dd);
          st.armies[from] -= r.al; st.armies[to] -= r.dl; al += r.al; dl += r.dl; rolls++;
        } while (a.blitz && st.armies[from] > 1 && st.armies[to] > 0);
        st.atkCount++;
        const captured = st.armies[to] <= 0;
        st.battle = { seq: st.seq + 1, by: pid, def: defender, from, to, atk: ad, dfn: dd, al, dl, rolls, blitz: !!a.blitz, captured };
        log(st, { k: 'atk', by: pid, def: defender, from, to, al, dl, cap: captured, blitz: !!a.blitz, rolls });
        st.battle.seq = st.seq;
        if (captured) {
          st.owner[to] = pid; st.armies[to] = 0; st.conquered = true;
          const min = Math.max(1, Math.min(used, st.armies[from] - 1));
          st.pend = { from, to, min };
          if (!st.owner.includes(defender)) eliminate(st, defender, pid, false);
          else if (st.goal === 'capital' && st.capitals[defender] === to) { st.capitalWin = true; eliminate(st, defender, pid, true); }
          if (checkWin(st, pid)) { st.armies[to] = min; st.armies[from] -= min; st.pend = null; return st; }
          st.phase = 'occupy';
        }
        pace = a.blitz ? 500 : 600; break;
      }
      case 'occupy': {
        if (st.phase !== 'occupy' || !st.pend) throw new Error('Nothing to move in.');
        const { from, to, min } = st.pend, max = st.armies[from] - 1;
        const n = Math.floor(Number(a.n));
        if (!(n >= min && n <= max)) throw new Error(`Move between ${min} and ${max} armies in.`);
        st.armies[from] -= n; st.armies[to] += n;
        st.pend = null; st.phase = 'attack';
        st.ev = { seq: ++st.seq, k: 'occupy', by: pid, from, to, n };
        pace = 150; break;
      }
      case 'endattack': {
        if (st.phase !== 'attack') throw new Error('Not the attack phase.');
        if (st.reserve > 0 || st.forced) throw new Error('Finish trading and placing first.');
        if (st.conquered) { drawCard(st, pid); st.conquered = false; log(st, { k: 'card', by: pid }); }
        st.phase = 'fortify'; pace = 150; break;
      }
      case 'fortify': {
        if (st.phase !== 'fortify' && st.phase !== 'attack') throw new Error('You cannot fortify now.');
        if (st.phase === 'attack' && (st.reserve > 0 || st.forced)) throw new Error('Finish trading and placing first.');
        const { from, to } = a, n = Math.floor(Number(a.n));
        if (!owned(from) || !owned(to) || from === to) throw new Error('Pick two of your own territories.');
        if (!connected(st.owner, pid, from, to)) throw new Error('There is no path of your own territories between them.');
        if (!(n >= 1 && n <= st.armies[from] - 1)) throw new Error('Move at least 1 army and leave 1 behind.');
        if (st.phase === 'attack' && st.conquered) { drawCard(st, pid); st.conquered = false; log(st, { k: 'card', by: pid }); }
        st.armies[from] -= n; st.armies[to] += n;
        log(st, { k: 'fort', by: pid, from, to, n });
        nextTurn(st); pace = 300; break;
      }
      case 'endturn': {
        if (st.phase !== 'fortify' && st.phase !== 'attack') throw new Error('Finish your reinforcements and attacks first.');
        if (st.phase === 'attack' && (st.reserve > 0 || st.forced)) throw new Error('Finish trading and placing first.');
        if (st.conquered) { drawCard(st, pid); st.conquered = false; log(st, { k: 'card', by: pid }); }
        nextTurn(st); pace = 500; break;
      }
      default: throw new Error('Unknown action.');
    }
    delay(st, st.phase === 'reinforce' && a.type !== 'place' && a.type !== 'trade' ? 500 : pace);
    return st;
  },

  publicView(st) {
    const me = st.order[st.turn];
    const v = {
      game: 'conquest', order: st.order, bots: st.bots, colors: st.colors, owner: st.owner, armies: st.armies,
      current: st.finished ? null : me, phase: st.phase, reserve: st.reserve, round: st.round, limit: st.limit, goal: st.goal,
      capitals: st.goal === 'capital' ? st.capitals : null, out: st.out, pend: st.pend, forced: st.forced, conquered: st.conquered,
      cards: Object.fromEntries(st.order.map(p => [p, st.hands[p].length])), nextTrade: tradeValue(st.trades),
      stand: standings(st).map(s => ({ ...s, income: s.out ? 0 : reinforcements(st.owner, s.id) })),
      battle: st.battle, ev: st.ev, log: st.log, seq: st.seq, finished: st.finished, winner: st.winner,
      thinking: !st.finished && isBot(me),
    };
    if (st.finished) {
      v.resultTitle = st.resultTitle; v.resultNote = st.resultNote;
      v.results = standings(st).sort((a, b) => (b.id === st.winner) - (a.id === st.winner) || b.lands - a.lands || b.armies - a.armies)
        .map(s => ({ id: s.id, win: s.id === st.winner, score: s.lands, label: s.out ? 'Eliminated' : `${s.lands} lands · ${s.armies} armies` }));
    }
    return v;
  },
  privateView(st, pid) {
    const v = { ...module.exports.publicView(st), you: pid };
    const hand = st.hands[pid];
    if (hand) {
      v.hand = [...hand].sort((x, y) => (x.s < y.s ? -1 : x.s > y.s ? 1 : x.id - y.id));
      v.sets = findSets(hand);
    }
    return v;
  },
  botMove,
};
