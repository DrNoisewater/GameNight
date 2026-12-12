// Mahjong — Hong Kong style, simplified scoring (a small faan table). 4 seats; computer players fill empty seats.
'use strict';
const { rand, shuffle, makeBots, isBot } = require('../lib/util');

// Tiles are kinds 0-33: 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds (E S W N), 31-33 dragons (red, green, white).
const NAMES_W = ['East', 'South', 'West', 'North'];
const NAMES_D = ['Red', 'Green', 'White'];
const suitOf = k => (k < 27 ? Math.floor(k / 9) : 3);
const isWind = k => k >= 27 && k <= 30;
const isDragon = k => k >= 31;
const PTS = [0, 1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256];
const CLAIM_MS = 9000;
const RESERVE = 14;

function tileName(k) {
  if (k < 27) return `${(k % 9) + 1} ${['dots', 'bamboo', 'characters'][Math.floor(k / 9)]}`;
  return isWind(k) ? `${NAMES_W[k - 27]} wind` : `${NAMES_D[k - 31]} dragon`;
}
const countsOf = hand => { const c = Array(34).fill(0); for (const k of hand) c[k]++; return c; };
const sortHand = h => h.sort((a, b) => a - b);

// ---- hand shape -------------------------------------------------------------
function rec(c, n, acc, out, first) {
  if (n === 0) { if (c.every(x => x === 0)) { out.push(acc.slice()); return true; } return false; }
  const i = c.findIndex(x => x > 0);
  if (i < 0) return false;
  if (c[i] >= 3) {
    c[i] -= 3; acc.push({ t: 'p', k: i });
    const r = rec(c, n - 1, acc, out, first); acc.pop(); c[i] += 3; if (r && first) return true;
  }
  if (i < 27 && i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
    c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ t: 'c', k: i });
    const r = rec(c, n - 1, acc, out, first); acc.pop(); c[i]++; c[i + 1]++; c[i + 2]++; if (r && first) return true;
  }
  return false;
}
function decomps(c, nSets, first = false) {
  const res = [];
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2;
    const out = []; rec(c, nSets, [], out, first);
    c[p] += 2;
    for (const sets of out) { res.push({ pair: p, sets }); if (first) return res; }
  }
  return res;
}
const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
function isSevenPairs(c) { return c.reduce((a, x) => a + (x === 2 ? 1 : 0), 0) === 7 && c.every(x => x <= 2); }
function isOrphans(c) { return ORPHANS.every(k => c[k] >= 1) && ORPHANS.some(k => c[k] === 2) && c.reduce((a, x) => a + x, 0) === 14; }
function shapeWin(c, nMelds) {
  if (nMelds === 0 && (isSevenPairs(c) || isOrphans(c))) return true;
  return decomps(c, 4 - nMelds, true).length > 0;
}

// ---- scoring ------------------------------------------------------------------
function faanFor(sets, pair, o) {
  const items = [];
  const all = sets.map(s => ({ t: s.t, k: s.k }));
  const tiles = [pair, pair];
  for (const s of all) { if (s.t === 'p') tiles.push(s.k); else tiles.push(s.k, s.k + 1, s.k + 2); }
  const seatK = 27 + o.seatWind, roundK = 27 + o.roundWind;
  const pungs = all.filter(s => s.t === 'p');
  const valuePair = isDragon(pair) || pair === seatK || pair === roundK;
  if (all.every(s => s.t === 'c') && !valuePair && !isWind(pair)) items.push(['Common hand (all chows)', 1]);
  if (pungs.length === 4) items.push(['All pungs', 3]);
  const suits = new Set(tiles.filter(k => k < 27).map(suitOf));
  const hasHonor = tiles.some(k => k >= 27);
  if (suits.size === 0) items.push(['All honours', 10]);
  else if (suits.size === 1) items.push([hasHonor ? 'Mixed one suit' : 'Pure one suit', hasHonor ? 3 : 7]);
  const dragonPungs = pungs.filter(s => isDragon(s.k));
  for (const s of dragonPungs) items.push([`${NAMES_D[s.k - 31]} dragon pung`, 1]);
  if (dragonPungs.length === 2 && isDragon(pair)) items.push(['Small three dragons', 3]);
  if (dragonPungs.length === 3) items.push(['Great three dragons', 5]);
  const windPungs = pungs.filter(s => isWind(s.k));
  if (pungs.some(s => s.k === seatK)) items.push(['Seat wind pung', 1]);
  if (pungs.some(s => s.k === roundK)) items.push(['Round wind pung', 1]);
  if (windPungs.length === 4) items.push(['Big four winds', 13]);
  else if (windPungs.length === 3 && isWind(pair)) items.push(['Small four winds', 6]);
  return items;
}
function extras(o, items) {
  if (!o.melds.some(m => m.open)) items.push(['Concealed hand', 1]);
  if (o.selfDraw) items.push(['Self-draw', 1]);
  if (o.afterKong) items.push(['Win on a kong draw', 1]);
  if (o.lastTile) items.push(['Last tile from the wall', 1]);
  return items;
}
// o: { c (concealed counts incl. winning tile), melds, selfDraw, seatWind, roundWind, afterKong, lastTile } -> { faan, items, pts } | null
function evaluate(o) {
  const c = o.c.slice(), nm = o.melds.length;
  const meldSets = o.melds.map(m => ({ t: m.type === 'chow' ? 'c' : 'p', k: m.type === 'chow' ? Math.min(...m.tiles) : m.tiles[0] }));
  let best = null;
  const consider = (items) => {
    const faan = Math.min(13, items.reduce((a, x) => a + x[1], 0));
    if (!best || faan > best.faan) best = { faan, items, pts: PTS[faan] };
  };
  if (nm === 0 && isOrphans(c)) consider(extras(o, [['Thirteen orphans', 13]]));
  if (nm === 0 && isSevenPairs(c)) {
    const items = [['Seven pairs', 4]];
    const ks = c.map((x, k) => x ? k : -1).filter(k => k >= 0);
    const suits = new Set(ks.filter(k => k < 27).map(suitOf));
    if (ks.every(k => k >= 27)) items.push(['All honours', 10]);
    else if (suits.size === 1) items.push([ks.some(k => k >= 27) ? 'Mixed one suit' : 'Pure one suit', ks.some(k => k >= 27) ? 3 : 7]);
    consider(extras(o, items));
  }
  for (const d of decomps(c, 4 - nm)) {
    const items = faanFor(meldSets.concat(d.sets), d.pair, o);
    consider(extras(o, items));
  }
  return best;
}
// What tiles would complete this concealed hand (13 - 3*melds tiles)? [{ k, ok }] ok = wins on a discard at the minimum faan.
function waitsFor(hand, melds, ctx) {
  const out = [];
  const c = countsOf(hand);
  for (let k = 0; k < 34; k++) {
    if (c[k] >= 4) continue;
    c[k]++;
    if (shapeWin(c, melds.length)) {
      const e = evaluate({ c, melds, selfDraw: false, seatWind: ctx.seatWind, roundWind: ctx.roundWind });
      const t = evaluate({ c, melds, selfDraw: true, seatWind: ctx.seatWind, roundWind: ctx.roundWind });
      out.push({ k, ok: !!e && e.faan >= ctx.minFaan, okSelf: !!t && t.faan >= ctx.minFaan });
    }
    c[k]--;
  }
  return out;
}

// ---- state helpers -----------------------------------------------------------
const seatWindOf = (st, seat) => (seat - st.dealer + 4) % 4;
const idAt = (st, seat) => st.order[seat];
function log(st, kind, by = null, extra = {}) { st.log = [...(st.log || []).slice(-7), { seq: st.seq, kind, by, ...extra }]; }
const drawable = st => Math.max(0, st.wall.length - RESERVE);

function dealHand(st) {
  const wall = [];
  for (let k = 0; k < 34; k++) for (let i = 0; i < 4; i++) wall.push(k);
  shuffle(wall);
  st.wall = wall; st.hands = {}; st.melds = {}; st.ponds = {}; st.claim = null; st.result = null; st.lastDiscard = null; st.last = null;
  for (const id of st.order) { st.hands[id] = sortHand(wall.splice(0, 13)); st.melds[id] = []; st.ponds[id] = []; }
  st.handNo++;
  st.turn = st.dealer; st.phase = 'discard';
  const t = wall.shift(); st.hands[idAt(st, st.turn)].push(t); sortHand(st.hands[idAt(st, st.turn)]);
  st.drawn = t; st.afterKong = false; st.lastTile = false;
  log(st, 'deal', idAt(st, st.dealer), { n: st.handNo });
}
function wake(st) {
  const now = Date.now();
  if (st.phase === 'claim') st.wakeAt = st.claim.until;
  else if (st.phase === 'handEnd') st.wakeAt = now + 40000;
  else if (st.phase === 'discard' && isBot(idAt(st, st.turn))) st.wakeAt = now + 1000 + rand(700);
  else st.wakeAt = null;
}
function winCtx(st, seat) { return { seatWind: seatWindOf(st, seat), roundWind: st.roundWind, minFaan: st.minFaan }; }
function tsumoEval(st, seat) {
  const id = idAt(st, seat);
  if (st.drawn == null) return null;
  const e = evaluate({ c: countsOf(st.hands[id]), melds: st.melds[id], selfDraw: true, seatWind: seatWindOf(st, seat), roundWind: st.roundWind, afterKong: st.afterKong, lastTile: st.lastTile });
  return e && shapeWin(countsOf(st.hands[id]), st.melds[id].length) && e.faan >= st.minFaan ? e : null;
}
function ronEval(st, seat, tile) {
  const id = idAt(st, seat);
  const c = countsOf(st.hands[id]); c[tile]++;
  if (!shapeWin(c, st.melds[id].length)) return null;
  const e = evaluate({ c, melds: st.melds[id], selfDraw: false, seatWind: seatWindOf(st, seat), roundWind: st.roundWind, lastTile: drawable(st) === 0 });
  return e && e.faan >= st.minFaan ? e : null;
}
function kongOptions(st, seat) {
  const id = idAt(st, seat), c = countsOf(st.hands[id]), out = [];
  if (drawable(st) <= 0) return out;
  for (let k = 0; k < 34; k++) {
    if (c[k] === 4) out.push(k);
    else if (c[k] >= 1 && st.melds[id].some(m => m.type === 'pung' && m.tiles[0] === k)) out.push(k);
  }
  return out;
}
function claimOptions(st, seat, tile, from) {
  const id = idAt(st, seat), c = countsOf(st.hands[id]);
  const o = { win: !!ronEval(st, seat, tile), pung: c[tile] >= 2, kong: c[tile] >= 3 && drawable(st) > 0, chows: [] };
  if (seat === (from + 1) % 4 && tile < 27) {
    for (let lo = tile - 2; lo <= tile; lo++) {
      if (lo < 0 || lo % 9 > 6 || suitOf(lo) !== suitOf(tile)) continue;
      const need = [lo, lo + 1, lo + 2].filter(k => k !== tile);
      if (need.every(k => c[k] > 0)) o.chows.push(lo);
    }
  }
  o.any = o.win || o.pung || o.kong || o.chows.length > 0;
  return o;
}

// ---- computer players ----------------------------------------------------------
function tileValue(c, k, st, seat) {
  let v = 0;
  const n = c[k];
  v += (n - 1) * 4;
  if (k < 27) {
    const r = k % 9, base = k - r;
    if (r > 0) v += c[k - 1] * 2.2;
    if (r < 8) v += c[k + 1] * 2.2;
    if (r > 1) v += c[k - 2] * 1.1;
    if (r < 7) v += c[k + 2] * 1.1;
    if (r === 0 || r === 8) v -= 0.6;
  } else if (n === 1) v -= 1.5;
  if (n >= 2 && (isDragon(k) || k === 27 + seatWindOf(st, seat) || k === 27 + st.roundWind)) v += 3;
  return v;
}
function botDiscard(st, seat, level) {
  const id = idAt(st, seat), hand = st.hands[id], c = countsOf(hand);
  const nm = st.melds[id].length;
  if (level !== 'easy') { // keep a ready hand if one discard gets there
    const ctx = winCtx(st, seat);
    let bestK = null, bestW = 0;
    for (const k of new Set(hand)) {
      const h = hand.slice(); h.splice(h.indexOf(k), 1);
      const w = waitsFor(h, st.melds[id], ctx).filter(x => x.ok);
      const left = w.reduce((a, x) => a + (4 - c[x.k] + (x.k === k ? 1 : 0)), 0);
      if (left > bestW) { bestW = left; bestK = k; }
    }
    if (bestK != null) return bestK;
  }
  if (level === 'easy' && rand(100) < 40) return hand[rand(hand.length)];
  const seen = Array(34).fill(0);
  for (const pid of st.order) for (const k of st.ponds[pid]) seen[k]++;
  let best = hand[0], bv = Infinity;
  for (const k of new Set(hand)) {
    let v = tileValue(c, k, st, seat) + Math.random() * 0.8;
    if (level === 'hard') v -= seen[k] * 0.7; // already thrown: safer to discard
    if (v < bv) { bv = v; best = k; }
  }
  return best;
}
function botClaim(st, seat, o, tile, level) {
  if (o.win) return { a: 'win' };
  const id = idAt(st, seat), c = countsOf(st.hands[id]);
  const valuable = isDragon(tile) || tile === 27 + seatWindOf(st, seat) || tile === 27 + st.roundWind;
  if (o.kong && valuable && level !== 'easy') return { a: 'kong' };
  if (o.pung && (valuable || (level !== 'easy' && rand(100) < 30))) return { a: 'pung' };
  if (o.chows.length && level !== 'easy' && st.melds[id].length < 2 && rand(100) < 22) return { a: 'chow', lo: o.chows[rand(o.chows.length)] };
  return { a: 'pass' };
}

// ---- flow --------------------------------------------------------------------------
function endHand(st, winSeat, how, fromSeat, e, tile) {
  const payments = Object.fromEntries(st.order.map(i => [i, 0]));
  const reveal = Object.fromEntries(st.order.map(i => [i, { hand: st.hands[i].slice(), melds: st.melds[i] }]));
  let winner = null;
  if (winSeat != null) {
    winner = idAt(st, winSeat);
    const pts = e.pts;
    if (how === 'tsumo') { for (const i of st.order) if (i !== winner) { payments[i] -= pts; payments[winner] += pts; } }
    else { payments[idAt(st, fromSeat)] -= pts * 2; payments[winner] += pts * 2; }
  }
  for (const i of st.order) st.scores[i] += payments[i];
  st.result = { winner, how, from: fromSeat != null ? idAt(st, fromSeat) : null, items: e ? e.items : [], faan: e ? e.faan : 0, pts: e ? e.pts : 0, tile: tile ?? null, payments, reveal, hand: st.handNo };
  st.winSeat = winSeat;
  st.claim = null; st.drawn = null;
  st.last = { seq: st.seq, kind: 'win', by: winner, how };
  log(st, winner ? 'win' : 'draw', winner, { how });
  if (st.handNo >= st.handsTotal) { st.phase = 'done'; st.finished = true; }
  else st.phase = 'handEnd';
}
function drawFor(st, seat) {
  if (drawable(st) <= 0) { endHand(st, null, 'draw', null, null); return; }
  const id = idAt(st, seat), t = st.wall.shift();
  st.hands[id].push(t); sortHand(st.hands[id]);
  st.turn = seat; st.phase = 'discard'; st.drawn = t; st.afterKong = false; st.lastTile = drawable(st) === 0; st.claim = null;
}
function startClaim(st, from, tile) {
  const opts = {}, ans = {};
  let human = false;
  for (let s = 0; s < 4; s++) {
    if (s === from) continue;
    const o = claimOptions(st, s, tile, from);
    if (!o.any) continue;
    opts[s] = o;
    if (isBot(idAt(st, s))) ans[s] = botClaim(st, s, o, tile, st.level); else { ans[s] = null; human = true; }
  }
  st.phase = 'claim';
  st.claim = { from, tile, opts, ans, until: Date.now() + (human ? CLAIM_MS : 900) };
}
function resolveClaim(st) {
  const cl = st.claim, from = cl.from, tile = cl.tile;
  const order = [1, 2, 3].map(d => (from + d) % 4);
  const pick = (fn) => order.find(s => cl.ans[s] && fn(cl.ans[s]));
  let s = pick(a => a.a === 'win');
  if (s != null) {
    const e = ronEval(st, s, tile);
    const id = idAt(st, s); st.hands[id].push(tile); sortHand(st.hands[id]); st.ponds[idAt(st, from)].pop();
    endHand(st, s, 'ron', from, e, tile); return;
  }
  s = pick(a => a.a === 'kong' || a.a === 'pung');
  if (s == null) s = pick(a => a.a === 'chow');
  if (s == null) { drawFor(st, (from + 1) % 4); return; }
  const id = idAt(st, s), a = cl.ans[s], h = st.hands[id];
  const take = (k, n) => { for (let i = 0; i < n; i++) h.splice(h.indexOf(k), 1); };
  st.ponds[idAt(st, from)].pop();
  st.last = { seq: st.seq, kind: 'claim', claim: a.a, by: id, tile, from: idAt(st, from) };
  st.claim = null; st.turn = s; st.afterKong = false; st.lastTile = false;
  if (a.a === 'pung') { take(tile, 2); st.melds[id].push({ type: 'pung', tiles: [tile, tile, tile], open: true, from: idAt(st, from) }); st.drawn = null; st.phase = 'discard'; }
  else if (a.a === 'chow') { const lo = a.lo; [lo, lo + 1, lo + 2].filter(k => k !== tile).forEach(k => take(k, 1));
    st.melds[id].push({ type: 'chow', tiles: [lo, lo + 1, lo + 2], open: true, from: idAt(st, from), claimed: tile }); st.drawn = null; st.phase = 'discard'; }
  else { take(tile, 3); st.melds[id].push({ type: 'kong', tiles: [tile, tile, tile, tile], open: true, from: idAt(st, from) }); kongDraw(st, s); }
  log(st, a.a, id, { tile });
}
function kongDraw(st, seat) {
  const id = idAt(st, seat), t = st.wall.pop();
  st.hands[id].push(t); sortHand(st.hands[id]);
  st.drawn = t; st.afterKong = true; st.phase = 'discard'; st.turn = seat; st.lastTile = false;
}
function newSt(extraSt) { return JSON.parse(JSON.stringify(extraSt)); }
function nextHand(st) {
  const w = st.winSeat;
  if (w != null && w !== st.dealer) { st.dealer = (st.dealer + 1) % 4; st.rotations++; if (st.rotations % 4 === 0) st.roundWind = (st.roundWind + 1) % 4; }
  dealHand(st);
}

module.exports = {
  id: 'mahjong',
  name: 'Mahjong',
  category: 'dice',
  blurb: 'Hong Kong style tiles: draw, discard, claim and race to a winning hand of four sets and a pair.',
  help: [
    'Four seats; computer players fill any empty ones. Each hand you draw a tile and discard one.',
    'A winning hand is four sets (chows 3-4-5 in one suit, pungs of three alike, kongs of four) plus a pair.',
    'When someone discards, you get a short window to claim it: Win, Pung, Kong, or Chow (only from the player before you).',
    'You need a few faan (points) to win. The faan table is small: self-draw, concealed hand, all chows, all pungs, one-suit hands, dragons and winds.',
    'Self-draw: the other three pay. Winning on a discard: the player who threw it pays double.',
    'Tap Hint on your phone to highlight the tiles that complete your hand.',
  ],
  minPlayers: 1, maxPlayers: 4,
  setup: {
    seatKinds: ['phone'], cpu: true,
    options: [
      { id: 'hands', label: 'Length', default: 4, choices: [{ value: 1, label: 'One hand' }, { value: 4, label: 'East round (4 hands)' }, { value: 8, label: 'Two rounds (8 hands)' }] },
      { id: 'minFaan', label: 'Faan needed to win', default: 1, choices: [{ value: 1, label: '1 (easy)' }, { value: 2, label: '2' }, { value: 3, label: '3 (classic)' }] },
      { id: 'cpu', label: 'Computer strength', default: 'normal', choices: [{ value: 'easy', label: 'Easy' }, { value: 'normal', label: 'Normal' }, { value: 'hard', label: 'Hard' }] },
    ],
    note: 'Hands stay secret, so everyone plays from a phone. Empty seats are filled by computer players.',
  },
  evaluate, waitsFor, shapeWin, countsOf, tileName, claimOptions,

  create(seats, opts = {}) {
    if (!seats.length) throw new Error('Mahjong needs at least one player.');
    if (seats.length > 4) throw new Error('Mahjong is for up to 4 players.');
    const bots = makeBots(4 - seats.length, null);
    const order = shuffle([...seats, ...bots.map(b => b.id)]);
    const st = {
      gid: rand(1e9), order, bots, level: opts.cpu || 'normal', handsTotal: Number(opts.hands) || 4, minFaan: Number(opts.minFaan) || 1,
      scores: Object.fromEntries(order.map(i => [i, 0])), dealer: 0, roundWind: 0, rotations: 0, handNo: 0, seq: 0, finished: false, log: [], winSeat: null,
    };
    dealHand(st); wake(st);
    return st;
  },
  tick(prev) {
    const st = newSt(prev); st.seq++;
    if (st.finished) { st.wakeAt = null; return st; }
    if (st.phase === 'handEnd') { nextHand(st); wake(st); return st; }
    if (st.phase === 'claim') { resolveClaim(st); wake(st); return st; }
    const seat = st.turn, id = idAt(st, seat);
    if (st.phase !== 'discard' || !isBot(id)) { st.wakeAt = null; return st; }
    const e = tsumoEval(st, seat);
    if (e) { endHand(st, seat, 'tsumo', null, e, st.drawn); wake(st); return st; }
    if (st.level !== 'easy') {
      const ks = kongOptions(st, seat).filter(k => countsOf(st.hands[id])[k] === 4 || rand(100) < 50);
      if (ks.length && rand(100) < 70) return module.exports.action(prev, id, { type: 'kong', tile: ks[0] });
    }
    return module.exports.action(prev, id, { type: 'discard', tile: botDiscard(st, seat, st.level) });
  },
  action(prev, pid, a) {
    const seat = prev.order.indexOf(pid);
    if (seat < 0) throw new Error("You're watching this game.");
    const st = newSt(prev); st.seq++;
    if (a.type === 'next') {
      if (prev.phase !== 'handEnd') throw new Error('The hand is still going.');
      nextHand(st); wake(st); return st;
    }
    if (prev.finished) throw new Error('The game is over.');
    if (a.type === 'claim' || a.type === 'pass') {
      if (prev.phase !== 'claim') throw new Error('Nothing to claim right now.');
      const o = st.claim.opts[seat];
      if (!o || st.claim.ans[seat] !== null) { if (a.type === 'pass') return prev; throw new Error('You can’t claim that tile.'); }
      if (a.type === 'pass') st.claim.ans[seat] = { a: 'pass' };
      else {
        const k = a.kind;
        if (k === 'win' && o.win) st.claim.ans[seat] = { a: 'win' };
        else if (k === 'pung' && o.pung) st.claim.ans[seat] = { a: 'pung' };
        else if (k === 'kong' && o.kong) st.claim.ans[seat] = { a: 'kong' };
        else if (k === 'chow' && o.chows.includes(Number(a.lo))) st.claim.ans[seat] = { a: 'chow', lo: Number(a.lo) };
        else throw new Error('You can’t do that with this tile.');
      }
      if (Object.values(st.claim.ans).every(x => x !== null)) resolveClaim(st);
      wake(st); return st;
    }
    if (prev.phase !== 'discard') throw new Error(prev.phase === 'claim' ? 'Wait: a tile is being claimed.' : 'Not now.');
    if (prev.turn !== seat) throw new Error("It's not your turn.");
    const h = st.hands[pid];
    if (a.type === 'tsumo') {
      const e = tsumoEval(st, seat);
      if (!e) throw new Error('This hand can’t win yet.');
      endHand(st, seat, 'tsumo', null, e, st.drawn); wake(st); return st;
    }
    if (a.type === 'kong') {
      const k = Number(a.tile);
      if (!kongOptions(st, seat).includes(k)) throw new Error('You can’t make a kong with that.');
      const c = countsOf(h);
      if (c[k] === 4) { for (let i = 0; i < 4; i++) h.splice(h.indexOf(k), 1); st.melds[pid].push({ type: 'kong', tiles: [k, k, k, k], open: false }); }
      else { h.splice(h.indexOf(k), 1); const m = st.melds[pid].find(x => x.type === 'pung' && x.tiles[0] === k); m.type = 'kong'; m.tiles = [k, k, k, k]; }
      st.last = { seq: st.seq, kind: 'claim', claim: 'kong', by: pid, tile: k, from: null };
      log(st, 'kong', pid, { tile: k });
      kongDraw(st, seat); wake(st); return st;
    }
    if (a.type === 'discard') {
      const k = Number(a.tile), i = h.indexOf(k);
      if (i < 0) throw new Error('You don’t have that tile.');
      h.splice(i, 1);
      st.ponds[pid].push(k);
      st.lastDiscard = { tile: k, by: pid, seq: st.seq };
      st.last = { seq: st.seq, kind: 'discard', by: pid, tile: k };
      st.drawn = null; st.afterKong = false;
      startClaim(st, seat, k);
      wake(st); return st;
    }
    throw new Error('Unknown action.');
  },
  publicView(st) {
    const seats = st.order.map((id, s) => ({
      id, seat: s, wind: seatWindOf(st, s), count: st.hands[id].length, melds: st.melds[id], pond: st.ponds[id], score: st.scores[id], dealer: s === st.dealer,
    }));
    const v = {
      game: 'mahjong', gid: st.gid, order: st.order, bots: st.bots, seats, roundWind: st.roundWind, handNo: st.handNo, handsTotal: st.handsTotal, minFaan: st.minFaan,
      phase: st.phase, current: st.phase === 'discard' ? st.order[st.turn] : null, wall: drawable(st), lastDiscard: st.lastDiscard, last: st.last, log: st.log,
      scores: st.scores, result: st.result, finished: st.finished, seq: st.seq,
      deciding: st.phase === 'claim' ? Object.entries(st.claim.ans).filter(([, x]) => x === null).map(([s]) => st.order[s]) : [],
      claimFrom: st.phase === 'claim' ? st.order[st.claim.from] : null, claimUntil: st.phase === 'claim' ? st.claim.until : null,
      nextAt: st.phase === 'handEnd' ? st.wakeAt : null, thinking: st.phase === 'discard' && isBot(st.order[st.turn]),
    };
    if (st.finished) {
      const best = Math.max(...st.order.map(i => st.scores[i]));
      v.resultNote = `${st.handsTotal} hand${st.handsTotal === 1 ? '' : 's'} played`;
      v.results = st.order.map(id => ({ id, score: st.scores[id], win: st.scores[id] === best, label: `${st.scores[id] > 0 ? '+' : ''}${st.scores[id]}` })).sort((a, b) => b.score - a.score);
    }
    return v;
  },
  privateView(st, pid) {
    const v = { ...module.exports.publicView(st), you: pid };
    const seat = st.order.indexOf(pid);
    if (seat < 0) return v;
    const hand = st.hands[pid];
    v.hand = hand; v.drawn = st.turn === seat && st.phase === 'discard' ? st.drawn : null; v.mySeat = seat;
    const ctx = winCtx(st, seat), melds = st.melds[pid];
    v.hint = { waits: null, discards: null };
    if (st.phase === 'discard' && st.turn === seat) {
      const e = tsumoEval(st, seat);
      v.canTsumo = !!e; v.tsumo = e; v.kongs = kongOptions(st, seat);
      const d = {};
      for (const k of new Set(hand)) { const h = hand.slice(); h.splice(h.indexOf(k), 1); const w = waitsFor(h, melds, ctx); if (w.length) d[k] = w; }
      v.hint.discards = d;
    } else if (st.phase !== 'handEnd' && st.phase !== 'done' && hand.length % 3 === 1) v.hint.waits = waitsFor(hand, melds, ctx);
    if (st.phase === 'claim' && st.claim.opts[seat]) {
      const o = st.claim.opts[seat];
      v.claimOpts = { ...o, answered: st.claim.ans[seat] !== null, tile: st.claim.tile };
      if (o.win) v.claimOpts.eval = ronEval(st, seat, st.claim.tile);
    }
    return v;
  },
};
