// Conquest — phone: pinch/zoom map, tap your territory then a target, steppers, big dice.
import { el, put, sfx } from '../net.js';
import { ensureCss, createMap, diceRow, pairing, phaseLabel, logText, symNode, T, REGIONS } from './conquest-common.js';

const css = `
.cqp-st { flex-shrink: 0; display: flex; align-items: center; gap: 10px; padding: 3px 12px; border: 2px solid transparent; }
.cqp-st.me { border-color: var(--gold); }
.cqp-st i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }
.cqp-st > div { min-width: 0; flex: 1; }
.cqp-st b, .cqp-st small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cqp-st b { font-family: var(--serif); font-size: 17px; line-height: 21px; } .cqp-st small { color: var(--mint); font-size: 13px; line-height: 17px; }
.cqp-pl { flex-shrink: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; }
.cqp-pl span { display: flex; align-items: center; gap: 5px; min-width: 0; background: var(--panel); border-radius: 999px; padding: 2px 8px; font-size: 13px; font-weight: 600; border: 2px solid transparent; }
.cqp-pl span.on { border-color: var(--gold); } .cqp-pl span.out { opacity: .4; }
.cqp-pl i { width: 11px; height: 11px; border-radius: 50%; flex-shrink: 0; }
.cqp-pl b { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: inherit; }
.cqp-pl em { font-style: normal; flex-shrink: 0; }
.cqp-map { flex: 1 1 0; min-height: 110px; position: relative; margin: 6px 6px; }
.cqp-map > svg { position: absolute; left: 0; top: 0; }
.cqp-zoom { position: absolute; right: 2px; bottom: 2px; display: flex; gap: 4px; }
.cqp-zoom button { min-width: 40px; min-height: 36px; padding: 0 8px; border-radius: 10px; border: 2px solid #b08a3c; background: rgba(51,32,15,.92); color: #f1e2bd; font-weight: 800; font-size: 15px; }
.cqp-bat { position: absolute; left: 2px; top: 2px; max-width: 98%; display: flex; align-items: center; gap: 8px; padding: 4px 8px; pointer-events: none; font-size: 13px; font-weight: 700; }
.cqp-bat .cq-die { --d: 22px; border-width: 1px; } .cqp-bat .cq-dice { gap: 3px; }
.cqp-ctl { flex-shrink: 0; height: 178px; overflow: auto; padding: 6px 10px; display: flex; flex-direction: column; gap: 6px; }
.cqp-ctl.tall { height: 250px; }
.cqp-ctl > * { flex-shrink: 0; }
.cqp-ctl h4 { margin: 0; font-family: var(--serif); font-size: 15px; line-height: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cqp-ctl .hint { color: var(--mint); font-size: 14px; line-height: 18px; }
.cqp-ctl .btn { margin: 0; min-height: 40px; padding: 6px 8px; font-size: 15px; }
.cqp-step { display: flex; align-items: center; justify-content: center; gap: 8px; }
.cqp-step button { min-width: 52px; min-height: 42px; border-radius: 12px; border: 2px solid var(--line); font-size: 20px; font-weight: 800; }
.cqp-step output { min-width: 56px; text-align: center; font-family: var(--serif); font-size: 26px; font-weight: 800; }
.cqp-row { display: flex; gap: 8px; } .cqp-row > * { flex: 1; min-width: 0; }
.cqp-dice button { min-height: 40px; border-radius: 12px; border: 2px solid var(--line); font-weight: 700; font-size: 15px; }
.cqp-dice button.on { background: var(--gold); color: var(--ink); border-color: var(--gold); }
.cqp-hand { display: flex; flex-wrap: wrap; gap: 6px; }
.cqp-hand button { min-height: 40px; padding: 0 10px; border-radius: 12px; border: 2px solid var(--line); background: var(--panel); color: inherit; font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 6px; }
.cqp-hand button.on { border-color: var(--gold); background: rgba(255,211,107,.18); }
.cqp-st, .cqp-ctl, .cqp-bat { background: linear-gradient(180deg, #4a2e1a, #33200f); border: 2px solid #b08a3c; box-shadow: inset 0 0 0 2px rgba(0,0,0,.35), inset 0 2px 0 rgba(255,220,150,.2); color: #f1e2bd; border-radius: 8px; }
.cqp-pl span, .cqp-step button, .cqp-dice button { background: #33200f; color: #f1e2bd; border-color: #b08a3c; }
.cqp-ctl .hint, .cqp-st small { color: #d9bf84; }
.cqp-ctl h4 { letter-spacing: 1px; text-transform: uppercase; color: #e2be78; }
.cqp-go { flex-shrink: 0; display: flex; gap: 8px; } .cqp-go .btn { flex: 1; margin: 0; }
`;
const S = { map: null, parts: null, v: null, ctx: null, sel: null, tgt: null, n: 1, dice: 3, cards: [], showCards: false, battleSeq: undefined, phaseKey: '', lastSeq: -1, inspect: null, fitted: false };
const mySet = (v) => { const s = new Set(); v.owner.forEach((o, i) => { if (o === S.ctx.pid) s.add(i); }); return s; };
const adjEnemies = (v, f) => new Set(T[f].adj.filter(n => v.owner[n] !== S.ctx.pid));
function connected(v, from) {
  const me = S.ctx.pid, seen = new Set([from]), q = [from];
  while (q.length) { const x = q.pop(); for (const n of T[x].adj) if (v.owner[n] === me && !seen.has(n)) { seen.add(n); q.push(n); } }
  seen.delete(from); return seen;
}
const act = (a) => S.ctx.act(a).catch(() => {});
const stepper = (val, min, max, set) => el('div', { class: 'cqp-step' },
  [[-5, '−5'], [-1, '−'], null, [1, '+'], [5, '+5']].map(d => d ? el('button', { onclick: () => { sfx.tick(); set(Math.max(min, Math.min(max, val + d[0]))); } }, d[1]) : el('output', {}, String(val))));

function pick(t) {
  const v = S.v; if (!v) return;
  sfx.tick();
  const me = S.ctx.pid, mine = v.current === me && !v.finished, own = v.owner[t] === me;
  S.inspect = t;
  if (mine) {
    if (v.phase === 'reinforce' || (v.phase === 'attack' && v.reserve > 0)) { if (own) { S.sel = t; S.n = Math.max(1, Math.min(S.n, v.reserve)); } }
    else if (v.phase === 'attack') {
      if (own && v.armies[t] >= 2) { S.sel = t; S.tgt = null; S.map.view([t, ...T[t].adj], 24); }
      else if (!own && S.sel != null && T[S.sel].adj.includes(t)) { S.tgt = t; S.dice = Math.min(3, v.armies[S.sel] - 1); }
    } else if (v.phase === 'fortify') {
      if (S.sel != null && own && t !== S.sel && connected(v, S.sel).has(t)) { S.tgt = t; S.n = Math.max(1, Math.min(S.n, v.armies[S.sel] - 1)); }
      else if (own && v.armies[t] >= 2) { S.sel = t; S.tgt = null; S.n = v.armies[t] - 1; }
    }
  }
  S.ctx.rerender();
}

export function render(app, v, ctx) {
  ensureCss(css, 'cq-play-css');
  S.v = v; S.ctx = ctx;
  if (!S.map) S.map = createMap({ mode: 'phone', onPick: pick });
  if (v.seq < S.lastSeq) { S.sel = S.tgt = null; S.battleSeq = undefined; S.fitted = false; }
  S.lastSeq = v.seq;
  const P = ctx.players, name = id => P.get(id)?.name || '?', me = ctx.pid;
  const seated = v.order.includes(me), mine = v.current === me && !v.finished;
  const key = `${v.current}|${v.phase}|${v.round}`;
  if (key !== S.phaseKey) { S.phaseKey = key; if (!(v.phase === 'occupy')) { S.sel = null; S.tgt = null; } S.cards = []; S.n = 1; if (mine && v.phase === 'reinforce') S.n = v.reserve; }
  if (S.sel != null && (v.owner[S.sel] !== me || (v.phase === 'attack' && !v.reserve && v.armies[S.sel] < 2 && v.phase !== 'fortify'))) { S.sel = null; S.tgt = null; }
  if (S.tgt != null && v.phase === 'attack' && v.owner[S.tgt] === me) S.tgt = null;
  const b = v.battle, fresh = S.battleSeq !== undefined && b && b.seq !== S.battleSeq;
  if (fresh) {
    S.map.arrow(b.from, b.to, v.colors[b.by]);
    if (b.al) S.map.float(b.from, `−${b.al}`, 'loss'); if (b.dl) S.map.float(b.to, `−${b.dl}`, 'loss', -30);
    sfx.rattle(); if (b.captured) setTimeout(() => sfx.chime(), 450);
    if (b.by !== me) { try { navigator.vibrate && navigator.vibrate(20); } catch (_) {} }
  }
  S.battleSeq = b ? b.seq : (S.battleSeq === undefined ? null : S.battleSeq);

  // map highlighting
  const ui = { sel: S.sel, targets: null, valid: null, quiet: S.battleSeq == null };
  if (mine) {
    if (v.phase === 'reinforce' || (v.phase === 'attack' && v.reserve > 0)) ui.valid = mySet(v);
    else if (v.phase === 'attack' && S.sel != null) { ui.targets = adjEnemies(v, S.sel); if (S.tgt != null) ui.targets = new Set([S.tgt]); }
    else if (v.phase === 'attack') { ui.valid = new Set([...mySet(v)].filter(i => v.armies[i] >= 2 && adjEnemies(v, i).size)); }
    else if (v.phase === 'fortify') { if (S.sel != null) ui.targets = connected(v, S.sel); else ui.valid = new Set([...mySet(v)].filter(i => v.armies[i] >= 2)); }
    else if (v.phase === 'occupy') { ui.sel = v.pend.to; ui.targets = new Set([v.pend.from]); }
  }
  S.map.update(v, ui);

  // status
  const mc = v.colors[v.current];
  let st1, st2;
  if (v.finished) { st1 = v.winner === me ? 'You conquered the world!' : `${name(v.winner)} wins`; st2 = v.resultTitle; }
  else if (mine) { st1 = 'Your turn'; st2 = phaseLabel(v); }
  else { st1 = `${name(v.current)}${v.thinking ? ' is playing…' : "'s turn"}`; st2 = phaseLabel(v); }
  const head = el('div', { class: `cqp-st${mine ? ' me' : ''}` }, el('i', { style: { background: mc || '#888' } }), el('div', {}, el('b', {}, st1), el('small', {}, `${st2 || ''} · Round ${v.round}${v.limit ? '/' + v.limit : ''}`)));
  const pl = el('div', { class: 'cqp-pl' }, v.stand.map(s => el('span', { class: `${s.id === v.current ? 'on' : ''}${s.out ? ' out' : ''}` }, el('i', { style: { background: v.colors[s.id] } }), el('b', {}, s.id === me ? 'You' : name(s.id)), el('em', {}, String(s.lands)))));
  const zoom = el('div', { class: 'cqp-zoom' },
    el('button', { onclick: () => S.map.world() }, 'World'),
    el('button', { onclick: () => S.map.zoomBy(1 / 1.4), 'aria-label': 'Zoom in' }, '+'), el('button', { onclick: () => S.map.zoomBy(1.4), 'aria-label': 'Zoom out' }, '−'));

  const ctl = [], foot = [];
  const hand = v.hand || [], sets = v.sets || [];
  const cardBtn = (c) => el('button', { class: S.cards.includes(c.id) ? 'on' : '', onclick: () => { const i = S.cards.indexOf(c.id); if (i >= 0) S.cards.splice(i, 1); else if (S.cards.length < 3) S.cards.push(c.id); ctx.rerender(); } }, symNode(c.s, 20), c.t != null ? T[c.t].name : 'Wild');
  const needTrade = mine && (v.phase === 'reinforce' && hand.length >= 5 || v.forced);
  const canTrade = mine && sets.length && (v.phase === 'reinforce' || v.forced);
  if (!seated) ctl.push(el('div', { class: 'hint' }, 'You are watching. Pinch the map to zoom.'));
  else if (v.finished) { /* buttons below */ }
  else if (!mine) {
    const t = S.inspect;
    ctl.push(el('div', { class: 'hint' }, t != null ? `${T[t].name} · ${name(v.owner[t])} · ${v.armies[t]} armies` : `Waiting for ${name(v.current)}. Tap a territory to inspect it.`));
  } else if (v.phase === 'occupy') {
    const { from, to, min } = v.pend, max = v.armies[from] - 1;
    const n = Math.max(min, Math.min(max, S.n < min || S.n > max ? max : S.n));
    ctl.push(el('h4', {}, `Captured ${T[to].name}!`), el('div', { class: 'hint' }, `Move armies in from ${T[from].name} (${min}–${max}).`), stepper(n, min, max, (x) => { S.n = x; ctx.rerender(); }),
      el('button', { class: 'btn wide', onclick: () => { S.n = 1; act({ type: 'occupy', n }); } }, `Move ${n} in`));
  } else if (v.phase === 'reinforce' || (v.phase === 'attack' && v.reserve > 0)) {
    if (needTrade) ctl.push(el('div', { class: 'hint', style: { color: 'var(--gold)' } }, 'You hold 5+ cards: trade a set first.'));
    if (v.reserve > 0 && !needTrade) {
      const n = Math.max(1, Math.min(S.n || 1, v.reserve));
      ctl.push(el('h4', {}, S.sel != null ? `Place on ${T[S.sel].name}` : `${v.reserve} armies to place`), S.sel == null ? el('div', { class: 'hint' }, 'Tap one of your territories.') : [
        stepper(n, 1, v.reserve, (x) => { S.n = x; ctx.rerender(); }),
        el('div', { class: 'cqp-row' }, el('button', { class: 'btn ghost', onclick: () => { S.n = v.reserve; ctx.rerender(); } }, 'All'),
          el('button', { class: 'btn', onclick: () => { sfx.tick(); const left = v.reserve - n; S.n = Math.max(1, left); act({ type: 'place', t: S.sel, n }); } }, `Place ${n}`))]);
    } else if (!needTrade && v.phase === 'reinforce') ctl.push(el('button', { class: 'btn wide', onclick: () => act({ type: 'endreinforce' }) }, 'Start attacking'));
  } else if (v.phase === 'attack') {
    if (S.sel != null && S.tgt != null) {
      const f = S.sel, t = S.tgt, maxd = Math.min(3, v.armies[f] - 1), d = Math.min(S.dice, maxd);
      ctl.push(el('h4', {}, `${T[f].name} (${v.armies[f]}) → ${T[t].name} (${v.armies[t]})`),
        el('div', { class: 'cqp-row cqp-dice' }, [1, 2, 3].map(x => el('button', { class: d === x ? 'on' : '', disabled: x > maxd, onclick: () => { S.dice = x; ctx.rerender(); } }, `${x} ${x === 1 ? 'die' : 'dice'}`))),
        el('div', { class: 'cqp-row' },
          el('button', { class: 'btn', onclick: () => act({ type: 'attack', from: f, to: t, dice: d, blitz: false }) }, 'Roll'),
          el('button', { class: 'btn', onclick: () => act({ type: 'attack', from: f, to: t, dice: 3, blitz: true }) }, 'Blitz')),
        );
    } else ctl.push(el('div', { class: 'hint' }, S.sel != null ? `Tap a highlighted enemy territory to attack from ${T[S.sel].name}.` : 'Tap one of your territories with 2+ armies, then a neighbour to attack.'));
    foot.push(el('button', { class: 'btn ghost', onclick: () => { sfx.tick(); S.sel = S.tgt = null; act({ type: 'endattack' }); } }, v.conquered ? 'Done (card earned)' : 'Done attacking'));
  } else if (v.phase === 'fortify') {
    if (S.sel != null && S.tgt != null) {
      const max = v.armies[S.sel] - 1, n = Math.max(1, Math.min(S.n, max));
      ctl.push(el('h4', {}, `${T[S.sel].name} → ${T[S.tgt].name}`), stepper(n, 1, max, (x) => { S.n = x; ctx.rerender(); }),
        el('button', { class: 'btn wide', onclick: () => act({ type: 'fortify', from: S.sel, to: S.tgt, n }) }, `Move ${n} and end turn`));
    } else ctl.push(el('div', { class: 'hint' }, S.sel != null ? 'Tap a highlighted territory to move armies there.' : 'Optional: move armies once between connected territories of yours.'));
    foot.push(el('button', { class: 'btn ghost', onclick: () => { sfx.tick(); act({ type: 'endturn' }); } }, 'End turn'));
  }
  // cards
  if (seated && !v.finished && hand.length) {
    const valid = S.cards.length === 3 && sets.some(s => s.every(id => S.cards.includes(id)));
    foot.push(el('button', { class: 'btn ghost', onclick: () => { sfx.tick(); S.showCards = !S.showCards; ctx.rerender(); } }, `Cards (${hand.length})${canTrade ? ' ✓' : ''}`));
    if (S.showCards || needTrade) ctl.push(el('div', { class: 'cqp-hand' }, hand.map(cardBtn)), el('div', { class: 'cqp-row' },
      el('button', { class: 'btn ghost', disabled: !canTrade, onclick: () => { S.cards = sets[0].slice(); ctx.rerender(); } }, 'Pick a set'),
      el('button', { class: 'btn', disabled: !(valid && canTrade), onclick: () => { const c = S.cards.slice(); S.cards = []; sfx.chime(); act({ type: 'trade', cards: c }); } }, `Trade for ${v.nextTrade}`)));
  }

  // battle card, laid over the map
  let bat = null;
  if (b) {
    const pr = pairing(b);
    bat = el('div', { class: 'cqp-bat' }, diceRow(b.atk, 'atk', fresh, pr.la), diceRow(b.dfn, 'def', fresh, pr.ld),
      el('span', {}, b.captured ? 'Captured!' : `−${b.al} / −${b.dl}`));
  }
  if (foot.length) ctl.push(el('div', { class: 'cqp-row' }, foot));
  const extras = v.finished ? [el('div', { class: 'cqp-ctl', style: { height: 'auto' } }, el('b', {}, v.resultTitle || ''), el('div', { class: 'hint' }, v.resultNote || '')),
    el('div', { class: 'cqp-go' }, el('button', { class: 'btn', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'conquest', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'))] : [];

  const mapBox = S.mapBox || (S.mapBox = el('div', { class: 'cqp-map' }, S.map.svg));
  while (S.map.svg.nextSibling) S.map.svg.nextSibling.remove();
  mapBox.append(zoom); if (bat) mapBox.append(bat);
  const ctlBox = !v.finished && ctl.length ? el('div', { class: `cqp-ctl${needTrade || S.showCards && hand.length ? ' tall' : ''}` }, ctl.flat(2)) : null;
  const parts = [el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Conquest'), el('span', { class: 'muted', style: { fontSize: '13px' } }, seated ? 'Pinch to zoom' : 'Watching')), head, pl, mapBox, ctlBox, ...extras].filter(Boolean);
  // keep the map element in place between renders so a pinch is not interrupted
  if (S.wrap && S.wrap.parentNode === app) {
    const keep = S.wrap, at = parts.indexOf(mapBox);
    while (keep.firstChild !== mapBox && keep.firstChild) keep.removeChild(keep.firstChild);
    while (mapBox.nextSibling) keep.removeChild(mapBox.nextSibling);
    parts.slice(0, at).forEach(n => keep.insertBefore(n, mapBox)); parts.slice(at + 1).forEach(n => keep.append(n));
  } else { S.wrap = el('div', { class: 'onescreen' }, parts); put(app, S.wrap); }
  if (!S.fitted) { S.fitted = true; requestAnimationFrame(() => { S.map.relayout(); S.map.world(); }); }
}
