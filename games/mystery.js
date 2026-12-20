// Manor Mystery — a whodunit of deduction at a lighthouse manor. Server-authoritative rules.
// Hidden info (hands, which card was shown) only ever leaves through privateView.
'use strict';
const { rand, shuffle, clone, makeBots, isBot } = require('../lib/util');
const crypto = require('crypto');

const SUSPECTS = [
  { id: 'brack', name: 'Dr. Ottoline Brack', short: 'Dr. Brack', role: 'Ship’s physician', color: '#2f8f9d' },
  { id: 'thorne', name: 'Captain Silas Thorne', short: 'Capt. Thorne', role: 'Retired skipper', color: '#35508a' },
  { id: 'lowe', name: 'Madame Verity Lowe', short: 'Mme Lowe', role: 'Spirit medium', color: '#8a56b0' },
  { id: 'quill', name: 'Professor Anselm Quill', short: 'Prof. Quill', role: 'Tide scholar', color: '#c58a1f' },
  { id: 'marsh', name: 'Lady Isolde Marsh', short: 'Lady Marsh', role: 'Manor heiress', color: '#c2506b' },
  { id: 'rook', name: 'Barnaby Rook', short: 'B. Rook', role: 'Lamp keeper', color: '#4a8a56' },
];
const WEAPONS = [
  { id: 'harpoon', name: 'Harpoon', short: 'Harpoon' }, { id: 'spyglass', name: 'Brass Spyglass', short: 'Spyglass' },
  { id: 'rope', name: 'Mooring Rope', short: 'Rope' }, { id: 'lamp', name: 'Storm Lamp', short: 'Storm Lamp' },
  { id: 'hook', name: 'Boat Hook', short: 'Boat Hook' }, { id: 'barometer', name: 'Barometer', short: 'Barometer' },
];
const ROOM_DEFS = [
  { id: 'lantern', name: 'Lantern Room', r: 0, c: 0, sides: 'ES', passage: 'cellar' },
  { id: 'observatory', name: 'Observatory', r: 0, c: 1, sides: 'WES' },
  { id: 'library', name: 'Library', r: 0, c: 2, sides: 'WS', passage: 'boathouse' },
  { id: 'glasshouse', name: 'Glasshouse', r: 1, c: 0, sides: 'NES' },
  { id: 'hall', name: 'Great Hall', r: 1, c: 1, sides: 'NESW' },
  { id: 'galley', name: 'Galley', r: 1, c: 2, sides: 'NWS' },
  { id: 'boathouse', name: 'Boathouse', r: 2, c: 0, sides: 'NE', passage: 'library' },
  { id: 'chartroom', name: 'Chart Room', r: 2, c: 1, sides: 'NWE' },
  { id: 'cellar', name: 'Cellar', r: 2, c: 2, sides: 'NW', passage: 'lantern' },
];
const BW = 19, BH = 16;
const ROOMS = ROOM_DEFS.map(d => {
  const x = 1 + 6 * d.c, y = 1 + 5 * d.r, w = 5, h = 4;
  const doors = [...d.sides].map(s => s === 'N' ? { x: x + 2, y: y - 1 } : s === 'S' ? { x: x + 2, y: y + h } : s === 'W' ? { x: x - 1, y: y + 2 } : { x: x + w, y: y + 2 });
  return { id: d.id, name: d.name, x, y, w, h, doors, passage: d.passage || null };
});
const ROOM = Object.fromEntries(ROOMS.map(r => [r.id, r]));
const STARTS = [{ x: 6, y: 0 }, { x: 12, y: 0 }, { x: 18, y: 8 }, { x: 12, y: 15 }, { x: 6, y: 15 }, { x: 0, y: 8 }];
const BOARD = { w: BW, h: BH, rooms: ROOMS, starts: STARTS };
const CAST = { suspects: SUSPECTS, weapons: WEAPONS, rooms: ROOMS.map(r => ({ id: r.id, name: r.name, short: r.name })) };
const SUS_IDS = SUSPECTS.map(s => s.id), WEP_IDS = WEAPONS.map(s => s.id), ROOM_IDS = ROOMS.map(s => s.id);
const ALL = [...SUS_IDS, ...WEP_IDS, ...ROOM_IDS];

// ---- movement graph: corridor cells "x,y" and rooms by id -------------------
const inRoom = (x, y) => ROOMS.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
const DOOR_OF = {};
for (const r of ROOMS) for (const d of r.doors) (DOOR_OF[`${d.x},${d.y}`] = DOOR_OF[`${d.x},${d.y}`] || []).push(r.id);
function neighbors(n) {
  if (ROOM[n]) return ROOM[n].doors.map(d => `${d.x},${d.y}`);
  const [x, y] = n.split(',').map(Number), out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const a = x + dx, b = y + dy;
    if (a >= 0 && b >= 0 && a < BW && b < BH && !inRoom(a, b)) out.push(`${a},${b}`);
  }
  return out.concat(DOOR_OF[n] || []);
}
// Steps from `from`; rooms end a move, so they are not expanded (except where you start).
function bfs(from, max) {
  const d = new Map([[from, 0]]), q = [from];
  while (q.length) {
    const n = q.shift(), dn = d.get(n);
    if (dn >= max || (ROOM[n] && n !== from)) continue;
    for (const m of neighbors(n)) if (!d.has(m)) { d.set(m, dn + 1); q.push(m); }
  }
  return d;
}
function reachable(pos, roll) { const d = bfs(pos, roll); d.delete(pos); return [...d.keys()]; }

// ---- helpers ---------------------------------------------------------------
const catOf = (c) => SUS_IDS.includes(c) ? SUS_IDS : WEP_IDS.includes(c) ? WEP_IDS : ROOM_IDS;
function ev(st, kind, data = {}) { st.seq += 1; st.last = { seq: st.seq, kind, ...data }; st.log.unshift(st.last); st.log = st.log.slice(0, 14); }
const posOf = (st, pid) => st.pawns[st.suspectOf[pid]];
const ctrlOf = (st, sus) => st.order.find(p => st.suspectOf[p] === sus) || null;
const active = (st) => st.order.filter(p => !st.elim[p]);

function nextTurn(st) {
  const n = st.order.length;
  for (let k = 1; k <= n; k++) { const i = (st.turn + k) % n; if (!st.elim[st.order[i]]) { st.turn = i; break; } }
  st.phase = 'start'; st.dice = null; st.reach = null;
}
function endGame(st, winner, how) { st.finished = true; st.winner = winner; st.how = how; st.phase = 'over'; st.pend = null; st.dice = null; st.reach = null; }

// ---- computer players' notebooks ------------------------------------------------
function seedKn(st, id) {
  const kn = { own: {}, neg: {}, clauses: [] };
  for (const c of st.hands[id]) kn.own[c] = id;
  kn.neg[id] = ALL.filter(c => !st.hands[id].includes(c));
  deduce(st, id, kn);
  return kn;
}
function deduce(st, id, kn = st.kn[id]) {
  let ch = true, guard = 0;
  while (ch && guard++ < 30) {
    ch = false;
    kn.clauses = kn.clauses.filter(cl => {
      const cs = cl.cs.filter(c => !(kn.neg[cl.who] || []).includes(c) && (kn.own[c] === undefined || kn.own[c] === cl.who));
      if (cs.some(c => kn.own[c] === cl.who) || !cs.length) return false;
      if (cs.length === 1) { kn.own[cs[0]] = cl.who; ch = true; return false; }
      cl.cs = cs; return true;
    });
    for (const p of st.order) {
      if (p === id) continue;
      const negp = kn.neg[p] || (kn.neg[p] = []);
      const mine = ALL.filter(c => kn.own[c] === p);
      if (mine.length === st.hands[p].length) { for (const c of ALL) if (kn.own[c] !== p && !negp.includes(c)) { negp.push(c); ch = true; } }
      else {
        const poss = ALL.filter(c => kn.own[c] === undefined && !negp.includes(c));
        if (poss.length && mine.length + poss.length === st.hands[p].length) { for (const c of poss) kn.own[c] = p; ch = true; }
      }
    }
  }
}
function cands(st, kn, cat) {
  const env = cat.filter(c => kn.own[c] === undefined && st.order.every(q => (kn.neg[q] || []).includes(c)));
  return env.length ? env : cat.filter(c => kn.own[c] === undefined);
}
function learn(st, p, disprover, card) {
  const cs = [p.suspect, p.weapon, p.room];
  for (const b of st.bots) {
    const kn = st.kn[b.id];
    for (const q of p.passed) { const a = kn.neg[q] || (kn.neg[q] = []); for (const c of cs) if (!a.includes(c)) a.push(c); }
    if (disprover) {
      if (b.id === p.by) kn.own[card] = disprover;
      else if (b.id !== disprover) kn.clauses.push({ who: disprover, cs: [...cs] });
    }
    deduce(st, b.id);
  }
}

// ---- core actions (mutate the state they are given) ---------------------------------
function doRoll(st, pid) {
  const dice = [1 + rand(6), 1 + rand(6)];
  st.pulled[pid] = false; st.dice = dice; st.phase = 'move';
  st.reach = reachable(posOf(st, pid), dice[0] + dice[1]);
  ev(st, 'roll', { by: pid, dice });
}
function doMove(st, pid, to) {
  st.pawns[st.suspectOf[pid]] = to; st.dice = null; st.reach = null;
  ev(st, 'move', { by: pid, to, room: !!ROOM[to] });
  if (ROOM[to]) st.phase = 'suggest'; else nextTurn(st);
}
function doPassage(st, pid) {
  const to = ROOM[posOf(st, pid)].passage;
  st.pawns[st.suspectOf[pid]] = to; st.pulled[pid] = false;
  ev(st, 'passage', { by: pid, to }); st.phase = 'suggest';
}
function finishSuggestion(st, disprover, card) {
  const p = st.pend;
  st.hist.push({ n: st.hist.length + 1, by: p.by, suspect: p.suspect, weapon: p.weapon, room: p.room, passed: [...p.passed], shownBy: disprover });
  if (disprover) { st.shown.push({ to: p.by, from: disprover, card, n: st.hist.length }); ev(st, 'showed', { by: disprover, to: p.by }); }
  else ev(st, 'nodisprove', { by: p.by });
  learn(st, p, disprover, card);
  st.pend = null; st.phase = 'after';
}
function botPick(st, id, to, m) {
  const earlier = st.shown.filter(s => s.from === id && s.to === to && m.includes(s.card));
  return earlier.length ? earlier[0].card : m[rand(m.length)];
}
function resolve(st) {
  const p = st.pend, n = st.order.length, bi = st.order.indexOf(p.by);
  while (p.step < n - 1) {
    const id = st.order[(bi + 1 + p.step) % n];
    const m = st.hands[id].filter(c => c === p.suspect || c === p.weapon || c === p.room);
    if (!m.length) { p.passed.push(id); ev(st, 'passed', { by: id }); p.step++; continue; }
    if (m.length === 1 || isBot(id)) { finishSuggestion(st, id, isBot(id) ? botPick(st, id, p.by, m) : m[0]); return; }
    p.who = id; p.opts = m; return;
  }
  finishSuggestion(st, null, null);
}
function doSuggest(st, pid, suspect, weapon) {
  const room = posOf(st, pid);
  if (st.pawns[suspect] !== room) {
    st.pawns[suspect] = room;
    const c = ctrlOf(st, suspect); if (c) st.pulled[c] = true;
  }
  st.pulled[pid] = false;
  ev(st, 'suggest', { by: pid, suspect, weapon, room });
  st.pend = { by: pid, suspect, weapon, room, step: 0, passed: [], who: null, opts: null };
  st.phase = 'disprove';
  resolve(st);
}
function doAccuse(st, pid, suspect, weapon, room) {
  const ok = st.env.suspect === suspect && st.env.weapon === weapon && st.env.room === room;
  ev(st, 'accuse', { by: pid, suspect, weapon, room, ok });
  if (ok) { endGame(st, pid, 'solved'); return; }
  st.elim[pid] = true;
  const left = active(st);
  if (left.length === 1) { endGame(st, left[0], 'last'); return; }
  if (!left.length) { endGame(st, null, 'none'); return; }
  nextTurn(st);
}
function doEnd(st) { ev(st, 'end', { by: st.order[st.turn] }); nextTurn(st); }

// ---- computer player turn: one step per tick -----------------------------------------------
function botStep(st) {
  const cur = st.order[st.turn], kn = st.kn[cur], pos = posOf(st, cur);
  const cs = cands(st, kn, SUS_IDS), cw = cands(st, kn, WEP_IDS), cr = cands(st, kn, ROOM_IDS);
  const solved = cs.length === 1 && cw.length === 1 && cr.length === 1;
  const pick = (a) => a[rand(a.length)];
  if (solved && ['start', 'suggest', 'after', 'move'].includes(st.phase)) return doAccuse(st, cur, cs[0], cw[0], cr[0]);
  if (st.phase === 'start') {
    const room = ROOM[pos];
    if (room && st.pulled[cur] && cr.includes(pos)) return doSuggest(st, cur, pick(cs), pick(cw));
    if (room && room.passage && cr.includes(room.passage) && rand(10) < 6) return doPassage(st, cur);
    return doRoll(st, cur);
  }
  if (st.phase === 'move') {
    const targets = cr.length === 1 && (cs.length > 1 || cw.length > 1) ? ROOM_IDS : cr;
    const dist = targets.map(t => bfs(t, 99));
    let best = [], bs = 1e9;
    for (const n of st.reach) {
      const s = ROOM[n] ? (targets.includes(n) ? 0 : 3) : Math.min(...dist.map(d => d.get(n) ?? 99));
      if (s < bs) { bs = s; best = [n]; } else if (s === bs) best.push(n);
    }
    return best.length ? doMove(st, cur, pick(best)) : doEnd(st);
  }
  if (st.phase === 'suggest') return doSuggest(st, cur, pick(cs), pick(cw));
  return doEnd(st);
}
function schedule(st) {
  st.wakeAt = null;
  if (st.finished || st.phase === 'disprove') return;
  if (isBot(st.order[st.turn])) st.wakeAt = Date.now() + 1200 + rand(500);
}

module.exports = {
  id: 'mystery',
  name: 'Manor Mystery',
  blurb: 'A whodunit at the lighthouse manor. Question your rivals and crack the case.',
  help: [
    'A crime was committed at Gullwing Light: one suspect, one weapon, one room. Their three cards are sealed in the case file.',
    'Every other card is dealt out to the detectives. Keep your cards secret.',
    'On your turn roll and walk to a room (or take a secret passage between corner rooms). In a room, make a suggestion: name a suspect and a weapon. The suspect is pulled into the room.',
    'Going round the table, the first detective holding any of the three named cards must secretly show you one of them. The TV only says who showed.',
    'Your phone notebook ticks off your cards and the ones shown to you. Mark the rest yourself.',
    'When you are sure, make an accusation. Right and you win. Wrong and you are out of the chase, though you still have to disprove others.',
  ],
  minPlayers: 1, maxPlayers: 6,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [{ id: 'bots', label: 'Computer players', default: 'auto', choices: [{ value: 'auto', label: 'Fill to 3' }, { value: 0, label: 'None' }, { value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }, { value: 4, label: '4' }] }],
    note: 'Cards are secret, so everyone plays from a phone (or /play on a PC). 3 to 6 detectives.',
  },
  CAST, BOARD, ALL, ROOMS, reachable, bfs,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Manor Mystery needs at least one player.');
    let nb = opts.bots === 'auto' || opts.bots == null ? Math.max(0, 3 - seats.length) : Number(opts.bots);
    nb = Math.max(0, Math.min(nb, 6 - seats.length));
    if (seats.length + nb < 3) throw new Error('Manor Mystery needs 3 to 6 detectives — add computer players.');
    const bots = makeBots(nb, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const sus = shuffle([...SUS_IDS]);
    const suspectOf = Object.fromEntries(order.map((id, i) => [id, sus[i]]));
    const pawns = Object.fromEntries(SUS_IDS.map((s, i) => [s, `${STARTS[i].x},${STARTS[i].y}`]));
    const env = { suspect: SUS_IDS[rand(6)], weapon: WEP_IDS[rand(6)], room: ROOM_IDS[rand(9)] };
    const rest = shuffle(ALL.filter(c => c !== env.suspect && c !== env.weapon && c !== env.room));
    const hands = Object.fromEntries(order.map(id => [id, []]));
    rest.forEach((c, i) => hands[order[i % order.length]].push(c));
    const st = { gid: crypto.randomBytes(4).toString('hex'), order, bots, suspectOf, pawns, hands, env, turn: 0, phase: 'start', dice: null, reach: null,
      pulled: {}, elim: {}, pend: null, hist: [], shown: [], kn: {}, log: [], last: null, seq: 0, finished: false, winner: null, how: null, wakeAt: null };
    for (const b of bots) st.kn[b.id] = seedKn(st, b.id);
    schedule(st);
    return st;
  },
  tick(prev) {
    if (prev.finished || !isBot(prev.order[prev.turn]) || prev.phase === 'disprove') return { ...prev, wakeAt: null };
    const st = clone(prev);
    botStep(st);
    schedule(st);
    return st;
  },
  action(prev, pid, a) {
    if (!prev.order.includes(pid)) throw new Error("You're watching this game.");
    if (prev.finished) throw new Error('The game is over.');
    const st = clone(prev);
    if (a.type === 'show') {
      const p = st.pend;
      if (!p || p.who !== pid) throw new Error('Nobody needs a card from you right now.');
      if (!p.opts.includes(a.card)) throw new Error('Pick one of the matching cards.');
      finishSuggestion(st, pid, a.card);
      schedule(st); return st;
    }
    if (st.order[st.turn] !== pid) throw new Error("It's not your turn.");
    if (st.phase === 'disprove') throw new Error('Wait for the suggestion to be answered.');
    const ph = st.phase, pos = posOf(st, pid);
    if (a.type === 'roll') {
      if (ph !== 'start') throw new Error("You can't roll now.");
      doRoll(st, pid);
    } else if (a.type === 'move') {
      if (ph !== 'move' || !st.reach.includes(a.to)) throw new Error("You can't get there with this roll.");
      doMove(st, pid, a.to);
    } else if (a.type === 'passage') {
      if (ph !== 'start' || !ROOM[pos] || !ROOM[pos].passage) throw new Error('There is no secret passage here.');
      doPassage(st, pid);
    } else if (a.type === 'suggest') {
      if (!ROOM[pos] || !(ph === 'suggest' || (ph === 'start' && st.pulled[pid]))) throw new Error("You can't make a suggestion now.");
      if (!SUS_IDS.includes(a.suspect) || !WEP_IDS.includes(a.weapon)) throw new Error('Pick a suspect and a weapon.');
      doSuggest(st, pid, a.suspect, a.weapon);
    } else if (a.type === 'accuse') {
      if (!['start', 'move', 'suggest', 'after'].includes(ph)) throw new Error("You can't accuse now.");
      if (!SUS_IDS.includes(a.suspect) || !WEP_IDS.includes(a.weapon) || !ROOM_IDS.includes(a.room)) throw new Error('Name a suspect, a weapon and a room.');
      doAccuse(st, pid, a.suspect, a.weapon, a.room);
    } else if (a.type === 'end') {
      if (!['move', 'suggest', 'after'].includes(ph)) throw new Error("You can't end your turn yet.");
      doEnd(st);
    } else throw new Error('Unknown action.');
    schedule(st);
    return st;
  },
  publicView(st) {
    const p = st.pend;
    const v = {
      game: 'mystery', gid: st.gid, order: st.order, bots: st.bots, suspectOf: st.suspectOf, pawns: st.pawns,
      current: st.finished ? null : st.order[st.turn], phase: st.phase, dice: st.dice, reach: st.reach, elim: st.elim,
      counts: Object.fromEntries(st.order.map(id => [id, st.hands[id].length])),
      pend: p ? { by: p.by, suspect: p.suspect, weapon: p.weapon, room: p.room, passed: p.passed, who: p.who } : null,
      hist: st.hist, log: st.log, last: st.last, seq: st.seq, finished: st.finished, cast: CAST, board: BOARD,
    };
    if (st.finished) {
      v.solution = st.env;
      const nm = (arr, id) => arr.find(x => x.id === id).name;
      v.resultNote = `It was ${nm(SUSPECTS, st.env.suspect)} in the ${nm(ROOMS, st.env.room)} with the ${nm(WEAPONS, st.env.weapon)}.`;
      if (!st.winner) v.resultTitle = 'Case unsolved';
      else if (st.how === 'last') v.resultNote = 'The last detective standing takes the case. ' + v.resultNote;
      v.results = st.order.map(id => ({ id, score: id === st.winner ? 1 : 0, win: id === st.winner,
        label: id === st.winner ? 'Cracked the case' : st.elim[id] ? 'Wrong accusation' : 'Still guessing' }))
        .sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = module.exports.publicView(st);
    if (st.hands[pid]) {
      v.you = pid; v.mySuspect = st.suspectOf[pid];
      v.hand = [...st.hands[pid]].sort((a, b) => ALL.indexOf(a) - ALL.indexOf(b));
      v.shown = st.shown.filter(s => s.to === pid).map(s => ({ n: s.n, from: s.from, card: s.card }));
      v.pulled = !!st.pulled[pid];
      if (st.pend && st.pend.who === pid) v.options = st.pend.opts;
    }
    return v;
  },
};
