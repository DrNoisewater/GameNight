// Wild Cards — match the colour or the symbol, get rid of every card. Hands stay hidden on phones.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');

const COLORS = ['r', 'y', 'g', 'b'];
const COLOR_NAME = { r: 'Red', y: 'Yellow', g: 'Green', b: 'Blue' };
const POINTS = (c) => c.v === 'w' || c.v === 'w4' ? 50 : ['s', 'r', 'd2'].includes(c.v) ? 20 : Number(c.v);
const LAST_CARD_MS = 3200;

function newDeck() {
  const d = []; let id = 1;
  for (const c of COLORS) {
    d.push({ id: id++, c, v: '0' });
    for (let k = 0; k < 2; k++) {
      for (let n = 1; n <= 9; n++) d.push({ id: id++, c, v: String(n) });
      for (const v of ['s', 'r', 'd2']) d.push({ id: id++, c, v });
    }
  }
  for (let k = 0; k < 4; k++) { d.push({ id: id++, c: 'w', v: 'w' }); d.push({ id: id++, c: 'w', v: 'w4' }); }
  return shuffle(d);
}
const top = (st) => st.discard[st.discard.length - 1];
function canPlay(st, card) {
  if (st.pending > 0) return st.stack && (card.v === 'd2' && top(st).v === 'd2' || card.v === 'w4');
  if (card.c === 'w') return true;
  return card.c === st.color || card.v === top(st).v;
}
function drawCards(st, pid, n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (!st.deck.length) {
      const keep = st.discard.pop();
      st.deck = shuffle(st.discard); st.discard = [keep];
      if (!st.deck.length) break;
    }
    const c = st.deck.pop(); st.hands[pid].push(c); got.push(c);
  }
  return got;
}
const nextIdx = (st, from = st.turn, steps = 1) => ((from + st.dir * steps) % st.order.length + st.order.length) % st.order.length;
function advance(st, steps = 1) { st.turn = nextIdx(st, st.turn, steps); st.phase = 'play'; st.drawnId = null; }
function event(st, e) { st.seq += 1; st.lastEvent = { ...e, seq: st.seq }; st.log.unshift(st.lastEvent); st.log = st.log.slice(0, 10); }

function applyPlay(st, pid, card, chosen) {
  st.hands[pid] = st.hands[pid].filter(c => c.id !== card.id);
  st.discard.push(card);
  if (card.c !== 'w') st.color = card.c;
  const left = st.hands[pid].length;

  if (left === 0) {
    st.finished = true; st.winner = pid; st.phase = 'done';
    event(st, { kind: 'play', pid, card, color: st.color, win: true });
    return;
  }
  if (left === 1) st.lastCall = { pid, until: Date.now() + LAST_CARD_MS, called: false, caught: false };
  else if (st.lastCall?.pid === pid) st.lastCall = null;

  if (card.c === 'w') {
    if (chosen && COLORS.includes(chosen)) st.color = chosen;
    else { st.phase = 'color'; st.colorFor = card; return; } // the play event is announced once the colour is chosen
  }
  finishPlay(st, pid, card);
}
function finishPlay(st, pid, card) {
  st.phase = 'play'; st.colorFor = null;
  event(st, { kind: 'play', pid, card, color: st.color });
  const two = st.order.length === 2;
  switch (card.v) {
    case 's': advance(st, 2); break;
    case 'r': st.dir *= -1; advance(st, two ? 2 : 1); break;
    case 'd2': st.pending += 2; resolvePending(st); break;
    case 'w4': st.pending += 4; resolvePending(st); break;
    default: advance(st, 1);
  }
}
function resolvePending(st) {
  // Next player must take the penalty — unless stacking is on and they can stack.
  advance(st, 1);
  if (st.stack) {
    const pid = st.order[st.turn];
    if (st.hands[pid].some(c => canPlay(st, c))) return; // they may stack
  }
  takePending(st, true);
}
function takePending(st, played = false) {
  const pid = st.order[st.turn];
  const n = st.pending; st.pending = 0;
  drawCards(st, pid, n);
  event(st, { kind: 'penalty', pid, n, played });
  advance(st, 1);
}

// ---- Computer players ------------------------------------------------------------
function botChoose(st, pid) {
  const hand = st.hands[pid];
  const playable = hand.filter(c => canPlay(st, c));
  if (!playable.length) return null;
  const nextPid = st.order[nextIdx(st)];
  const nextLow = st.hands[nextPid].length <= 2;
  const score = (c) => {
    let s = 0;
    if (c.c === 'w') s -= hand.length > 2 ? 30 : -5;             // save wilds unless nearly out
    if (nextLow && ['s', 'd2', 'w4', 'r'].includes(c.v)) s += 40; // hurt a player who is close to winning
    if (c.c === st.color) s += 8;
    s += hand.filter(x => x.c === c.c).length * 2;                 // play from your longest colour
    s += ['s', 'r', 'd2'].includes(c.v) ? 4 : Number(c.v) / 3 || 0;
    return s + Math.random() * 3;
  };
  return playable.sort((a, b) => score(b) - score(a))[0];
}
function bestColor(hand) {
  const n = { r: 0, y: 0, g: 0, b: 0 };
  for (const c of hand) if (c.c !== 'w') n[c.c] += 1 + (Number(c.v) || 5) / 10;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
}
function schedule(st) {
  if (st.finished) { st.wakeAt = null; return; }
  if (st.lastCall && st.hands[st.lastCall.pid].length !== 1) st.lastCall = null; // no longer on one card (penalty, caught): nothing to call or catch
  const times = [];
  const cur = st.order[st.turn];
  if (isBot(cur)) { if (!st.botAt) st.botAt = Date.now() + 900 + rand(700); times.push(st.botAt); } else st.botAt = null;
  if (st.lastCall && !st.lastCall.called && !st.lastCall.caught) {
    times.push(st.lastCall.until);
    if (isBot(st.lastCall.pid) && !st.lastCall.botCallAt) st.lastCall.botCallAt = Date.now() + 500 + rand(1100) + (rand(10) === 0 ? 4000 : 0);
    if (!isBot(st.lastCall.pid) && st.order.some(isBot) && !st.lastCall.botCatchAt) st.lastCall.botCatchAt = Date.now() + 1900 + rand(2500);
    if (st.lastCall.botCallAt) times.push(st.lastCall.botCallAt);
    if (st.lastCall.botCatchAt) times.push(st.lastCall.botCatchAt);
  }
  st.wakeAt = times.length ? Math.min(...times) : null;
}

module.exports = {
  id: 'wildcards',
  name: 'Wild Cards',
  blurb: 'Match the colour or the symbol. Hands stay hidden on phones.',
  help: [
    'Play a card that matches the top card’s colour or symbol, or play a wild and pick a colour.',
    'No match? Draw a card. If it fits you may play it.',
    'Skip misses a turn, Reverse turns the order, +2 and +4 make the next player draw.',
    'Down to one card? Hit “Last card!” If someone catches you first, you draw 2.',
    'First to empty their hand wins.',
  ],
  minPlayers: 1,
  maxPlayers: 8,
  setup: {
    seatKinds: ['phone'],
    cpu: true,
    options: [
      { id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }] },
      { id: 'stack', label: 'Draw cards (+2 / +4)', default: 'off', choices: [{ value: 'off', label: 'Take them' }, { value: 'on', label: 'Can be stacked' }] },
    ],
    note: 'When you’re down to one card, hit “Last card!” before someone catches you.',
  },
  COLOR_NAME, canPlay,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Wild Cards needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.min(nb, 8 - seats.length);
    if (seats.length + nb < 2) throw new Error('Wild Cards needs at least 2 players — add a computer player.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = {
      order, bots, deck: newDeck(), discard: [], hands: {}, color: null, dir: 1, turn: 0, pending: 0, stack: opts.stack === 'on',
      phase: 'play', drawnId: null, colorFor: null, lastCall: null, lastEvent: null, log: [], seq: 0, finished: false, winner: null, botAt: null, wakeAt: null,
    };
    for (const id of order) { st.hands[id] = []; drawCards(st, id, 7); }
    let first;
    do { first = st.deck.pop(); if (first.c === 'w' || isNaN(Number(first.v))) st.deck.unshift(first); } while (first.c === 'w' || isNaN(Number(first.v)));
    st.discard.push(first); st.color = first.c;
    schedule(st);
    return st;
  },

  tick(prev, now) {
    const st = clone(prev);
    const lc = st.lastCall;
    if (lc && !lc.called && !lc.caught) {
      if (st.hands[lc.pid].length !== 1) st.lastCall = null;
      else if (lc.botCallAt && now >= lc.botCallAt - 20) { lc.called = true; event(st, { kind: 'call', pid: lc.pid }); }
      else if (lc.botCatchAt && now >= lc.botCatchAt - 20 && now < lc.until) {
        lc.caught = true; drawCards(st, lc.pid, 2);
        const by = st.order.find(isBot);
        event(st, { kind: 'caught', pid: lc.pid, by });
      } else if (now >= lc.until - 20) st.lastCall = null;
    }
    const cur = st.order[st.turn];
    if (!st.finished && isBot(cur) && st.botAt && now >= st.botAt - 20) {
      st.botAt = null;
      if (st.phase === 'color') { st.color = bestColor(st.hands[cur]); finishPlay(st, cur, st.colorFor); }
      else if (st.pending > 0 && !st.hands[cur].some(c => canPlay(st, c))) takePending(st);
      else {
        let card = botChoose(st, cur);
        if (!card && st.pending === 0) {
          const [got] = drawCards(st, cur, 1);
          event(st, { kind: 'draw', pid: cur, n: 1 });
          if (got && canPlay(st, got)) card = got; else advance(st, 1);
        }
        if (card) applyPlay(st, cur, card, card.c === 'w' ? bestColor(st.hands[cur].filter(c => c.id !== card.id)) : null);
      }
    }
    schedule(st);
    return st;
  },

  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev);

    // Calls can happen out of turn
    if (a.type === 'call') {
      if (st.lastCall?.pid !== pid || st.lastCall.called || st.lastCall.caught) throw new Error('Nothing to call right now.');
      st.lastCall.called = true; event(st, { kind: 'call', pid }); schedule(st); return st;
    }
    if (a.type === 'catch') {
      const lc = st.lastCall;
      if (!lc || lc.pid === pid || lc.called || lc.caught || Date.now() > lc.until || st.hands[lc.pid].length !== 1) throw new Error('Too late!');
      lc.caught = true; drawCards(st, lc.pid, 2); event(st, { kind: 'caught', pid: lc.pid, by: pid }); schedule(st); return st;
    }

    if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
    if (a.type === 'color') {
      if (st.phase !== 'color') throw new Error('No colour to choose.');
      if (!COLORS.includes(a.color)) throw new Error('Pick a colour.');
      st.color = a.color; finishPlay(st, pid, st.colorFor); schedule(st); return st;
    }
    if (st.phase === 'color') throw new Error('Choose a colour first.');

    if (a.type === 'play') {
      const card = st.hands[pid].find(c => c.id === a.id);
      if (!card) throw new Error('That card is not in your hand.');
      if (st.phase === 'drawn' && card.id !== st.drawnId) throw new Error('You can only play the card you just drew.');
      if (!canPlay(st, card)) throw new Error(st.pending ? `Stack a draw card or take ${st.pending}.` : 'That card doesn’t match.');
      applyPlay(st, pid, card, a.color);
      schedule(st); return st;
    }
    if (a.type === 'draw') {
      if (st.phase === 'drawn') throw new Error('Play the card you drew, or keep it.');
      if (st.pending > 0) { takePending(st); schedule(st); return st; }
      const [got] = drawCards(st, pid, 1);
      event(st, { kind: 'draw', pid, n: 1 });
      if (got && canPlay(st, got)) { st.phase = 'drawn'; st.drawnId = got.id; }
      else advance(st, 1);
      schedule(st); return st;
    }
    if (a.type === 'keep') {
      if (st.phase !== 'drawn') throw new Error('Nothing to keep.');
      advance(st, 1); schedule(st); return st;
    }
    throw new Error('Unknown action.');
  },

  publicView(st) {
    const v = {
      game: 'wildcards', order: st.order, bots: st.bots, current: st.finished ? null : st.order[st.turn],
      top: top(st), under: st.discard.slice(-4, -1), color: st.color, dir: st.dir, deck: st.deck.length, pending: st.pending,
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])), phase: st.phase,
      lastCall: st.lastCall && !st.lastCall.caught && !st.lastCall.called ? { pid: st.lastCall.pid, until: st.lastCall.until } : null,
      lastEvent: st.lastEvent, finished: st.finished, winner: st.winner, seq: st.seq,
    };
    if (st.finished) {
      const pts = st.order.reduce((a, id) => a + st.hands[id].reduce((s, c) => s + POINTS(c), 0), 0);
      v.results = st.order.map(id => ({ id, win: id === st.winner, score: id === st.winner ? pts : -st.hands[id].length,
        label: id === st.winner ? `+${pts} pts` : `${st.hands[id].length} card${st.hands[id].length === 1 ? '' : 's'} left` }))
        .sort((a, b) => b.score - a.score);
    }
    return v;
  },

  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.hands[pid]) {
      const order = { r: 0, y: 1, g: 2, b: 3, w: 4 };
      v.you = pid;
      v.hand = [...st.hands[pid]].sort((a, b) => order[a.c] - order[b.c] || String(a.v).localeCompare(String(b.v), undefined, { numeric: true }));
      const mine = st.order[st.turn] === pid && !st.finished;
      v.playable = mine && st.phase !== 'color' ? st.hands[pid].filter(c => canPlay(st, c) && (st.phase !== 'drawn' || c.id === st.drawnId)).map(c => c.id) : [];
      v.drawnId = mine && st.phase === 'drawn' ? st.drawnId : null;
      v.mustColor = mine && st.phase === 'color';
    }
    return v;
  },
};
