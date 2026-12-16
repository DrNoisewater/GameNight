// Conquest — phone: pinch/zoom map, tap your territory then a target, steppers, big dice.
import { el, put, sfx } from '../net.js';
import { ensureCss, createMap, diceRow, pairing, phaseLabel, logText, symNode, T, REGIONS } from './conquest-common.js';

const css = `
.cqp { display: flex; flex-direction: column; gap: 8px; padding-bottom: 24px; }
.cqp-st { display: flex; align-items: center; gap: 10px; background: var(--panel); border-radius: 14px; padding: 8px 12px; border: 2px solid transparent; }
.cqp-st.me { border-color: var(--gold); }
.cqp-st i { width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; }
.cqp-st b { font-family: var(--serif); font-size: 19px; } .cqp-st small { display: block; color: var(--mint); font-size: 13px; }
.cqp-pl { display: flex; gap: 6px; overflow-x: auto; }
.cqp-pl span { display: flex; align-items: center; gap: 6px; background: var(--panel); border-radius: 999px; padding: 4px 10px; font-size: 13px; font-weight: 600; white-space: nowrap; border: 2px solid transparent; }
.cqp-pl span.on { border-color: var(--gold); } .cqp-pl span.out { opacity: .4; }
.cqp-pl i { width: 12px; height: 12px; border-radius: 50%; }
.cqp-chips { display: flex; gap: 6px; overflow-x: auto; }
.cqp-chips button { flex-shrink: 0; min-height: 44px; min-width: 44px; padding: 0 12px; border-radius: 12px; border: 2px solid var(--line); background: var(--panel); color: inherit; font-weight: 700; font-size: 14px; white-space: nowrap; display: flex; align-items: center; gap: 6px; }
.cqp-chips i { width: 12px; height: 12px; border-radius: 3px; }
.cqp-map { height: 240px; flex-shrink: 0; }
.cqp-ctl { background: var(--panel); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.cqp-ctl h4 { margin: 0; font-family: var(--serif); font-size: 19px; }
.cqp-ctl .hint { color: var(--mint); font-size: 14px; }
.cqp-step { display: flex; align-items: center; justify-content: center; gap: 8px; }
.cqp-step button { min-width: 56px; min-height: 52px; border-radius: 12px; border: 2px solid var(--line); background: var(--panel); color: inherit; font-size: 22px; font-weight: 800; }
.cqp-step output { min-width: 64px; text-align: center; font-family: var(--serif); font-size: 34px; font-weight: 800; }
.cqp-row { display: flex; gap: 8px; } .cqp-row > * { flex: 1; }
.cqp-dice button { min-height: 48px; border-radius: 12px; border: 2px solid var(--line); background: var(--panel); color: inherit; font-weight: 700; font-size: 16px; }
.cqp-dice button.on { background: var(--gold); color: var(--ink); border-color: var(--gold); }
.cqp-bat { background: var(--panel); border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 8px; align-items: center; }
.cqp-bat .cq-die { --d: 40px; } .cqp-bat { padding: 8px 10px; gap: 4px; } .cqp-bat .t { font-size: 14px; } .cqp-bat .vs { gap: 14px; flex-wrap: nowrap; }
.cqp-bat .t { font-weight: 700; text-align: center; }
.cqp-bat .vs { display: flex; gap: 20px; justify-content: center; flex-wrap: wrap; }
.cqp-hand { display: flex; flex-wrap: wrap; gap: 6px; }
.cqp-hand button { min-height: 48px; padding: 0 10px; border-radius: 12px; border: 2px solid var(--line); background: var(--panel); color: inherit; font-weight: 600; font-size: 13px; display: flex; align-items: center; gap: 6px; }
.cqp-hand button.on { border-color: var(--gold); background: rgba(255,211,107,.18); }
.cqp-log { font-size: 13px; color: var(--mint); display: flex; flex-direction: column; gap: 2px; }
.cqp-st, .cqp-ctl, .cqp-bat { background: linear-gradient(180deg, #4a2e1a, #33200f); border: 2px solid #b08a3c; box-shadow: inset 0 0 0 2px rgba(0,0,0,.35), inset 0 2px 0 rgba(255,220,150,.2), 0 3px 0 rgba(0,0,0,.4); color: #f1e2bd; border-radius: 8px; }
.cqp-pl span, .cqp-chips button, .cqp-step button, .cqp-dice button { background: #33200f; color: #f1e2bd; border-color: #b08a3c; }
.cqp-ctl .hint, .cqp-st small { color: #d9bf84; }
.cqp-ctl h4 { letter-spacing: 2px; text-transform: uppercase; color: #e2be78; }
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
  [[-5, '−5'], [-1, '−'], null, [1, '+'], [5, '+5']].map(d => d ? el('button', { onclick: () => { set(Math.max(min, Math.min(max, val + d[0]))); } }, d[1]) : el('output', {}, String(val))));

function pick(t) {
  const v = S.v; if (!v) return;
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
  const pl = el('div', { class: 'cqp-pl' }, v.stand.map(s => el('span', { class: `${s.id === v.current ? 'on' : ''}${s.out ? ' out' : ''}` }, el('i', { style: { background: v.colors[s.id] } }), `${s.id === me ? 'You' : name(s.id)} ${s.lands}`)));
  const chips = el('div', { class: 'cqp-chips' },
    el('button', { onclick: () => S.map.world() }, 'World'),
    REGIONS.map(g => el('button', { onclick: () => S.map.view(g.members, 22) }, el('i', { style: { background: g.tint } }), g.name)),
    el('button', { onclick: () => S.map.zoomBy(1 / 1.4), 'aria-label': 'Zoom in' }, '+'), el('button', { onclick: () => S.map.zoomBy(1.4), 'aria-label': 'Zoom out' }, '−'));

  const ctl = [];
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
        el('div', { class: 'hint' }, 'Blitz rolls until you win or run out of spare armies.'));
    } else ctl.push(el('div', { class: 'hint' }, S.sel != null ? `Tap a highlighted enemy territory to attack from ${T[S.sel].name}.` : 'Tap one of your territories with 2+ armies, then a neighbour to attack.'));
    ctl.push(el('button', { class: 'btn ghost wide', onclick: () => { S.sel = S.tgt = null; act({ type: 'endattack' }); } }, v.conquered ? 'Done attacking (card earned)' : 'Done attacking'));
  } else if (v.phase === 'fortify') {
    if (S.sel != null && S.tgt != null) {
      const max = v.armies[S.sel] - 1, n = Math.max(1, Math.min(S.n, max));
      ctl.push(el('h4', {}, `${T[S.sel].name} → ${T[S.tgt].name}`), stepper(n, 1, max, (x) => { S.n = x; ctx.rerender(); }),
        el('button', { class: 'btn wide', onclick: () => act({ type: 'fortify', from: S.sel, to: S.tgt, n }) }, `Move ${n} and end turn`));
    } else ctl.push(el('div', { class: 'hint' }, S.sel != null ? 'Tap a highlighted territory to move armies there.' : 'Optional: move armies once between connected territories of yours.'));
    ctl.push(el('button', { class: 'btn ghost wide', onclick: () => act({ type: 'endturn' }) }, 'End turn'));
  }
  // cards
  if (seated && !v.finished && hand.length) {
    const valid = S.cards.length === 3 && sets.some(s => s.every(id => S.cards.includes(id)));
    ctl.push(el('button', { class: 'btn ghost wide', onclick: () => { S.showCards = !S.showCards; ctx.rerender(); } }, `Cards (${hand.length})${canTrade ? ' · set ready' : ''}`));
    if (S.showCards || needTrade) ctl.push(el('div', { class: 'cqp-hand' }, hand.map(cardBtn)), el('div', { class: 'cqp-row' },
      el('button', { class: 'btn ghost', disabled: !canTrade, onclick: () => { S.cards = sets[0].slice(); ctx.rerender(); } }, 'Pick a set'),
      el('button', { class: 'btn', disabled: !(valid && canTrade), onclick: () => { const c = S.cards.slice(); S.cards = []; sfx.chime(); act({ type: 'trade', cards: c }); } }, `Trade for ${v.nextTrade}`)));
  }

  // battle card
  let bat = null;
  if (b) {
    const pr = pairing(b);
    bat = el('div', { class: 'cqp-bat' }, el('div', { class: 't' }, `${name(b.by)}: ${T[b.from].name} → ${T[b.to].name}`),
      el('div', { class: 'vs' }, diceRow(b.atk, 'atk', fresh, pr.la), diceRow(b.dfn, 'def', fresh, pr.ld)),
      el('div', { class: 't' }, `${b.blitz ? `Blitz · ${b.rolls} rolls · ` : ''}attacker −${b.al} · defender −${b.dl}${b.captured ? ' · captured!' : ''}`));
  }
  const extras = v.finished ? [el('div', { class: 'cqp-bat' }, el('b', {}, v.resultTitle || ''), el('div', { class: 'hint' }, v.resultNote || '')),
    el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'conquest', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];

  const mapBox = S.mapBox || (S.mapBox = el('div', { class: 'cqp-map' }, S.map.svg));
  const ctlBox = el('div', { class: 'cqp-ctl' }, ctl.flat(2));
  const parts = [el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Conquest'), el('span', { class: 'muted', style: { fontSize: '13px' } }, seated ? 'Pinch to zoom · drag to pan' : 'Watching')), head, pl, chips, mapBox, bat, ctl.length ? ctlBox : null, ...extras,
    el('div', { class: 'cqp-log' }, v.log.filter(e => e.k !== 'turn').slice(-3).map(e => el('div', {}, logText(e, name))))];
  // keep the map element in place between renders so a pinch is not interrupted
  if (S.wrap && S.wrap.parentNode === app) {
    const keep = S.wrap; const kids = parts.slice(0, 0);
    const old = [...keep.children]; const mi = old.indexOf(mapBox);
    const before = parts.slice(0, parts.indexOf(mapBox)), after = parts.slice(parts.indexOf(mapBox) + 1).filter(Boolean);
    while (keep.firstChild !== mapBox && keep.firstChild) keep.removeChild(keep.firstChild);
    while (mapBox.nextSibling) keep.removeChild(mapBox.nextSibling);
    before.forEach(n => n && keep.insertBefore(n, mapBox)); after.forEach(n => keep.append(n)); void kids; void mi;
  } else { S.wrap = el('div', { class: 'cqp' }, parts.filter(Boolean)); put(app, S.wrap); }
  if (!S.fitted) { S.fitted = true; requestAnimationFrame(() => { S.map.relayout(); S.map.world(); }); }
}
