// Sea Battle — phone: place your fleet in secret, then pick targets.
import { el, sfx, put } from '../net.js';
import { CSS, board, fleetStatus, coord } from './seabattle-common.js';

const FLEET = [
  { id: 'carrier', name: 'Carrier', len: 5 }, { id: 'battleship', name: 'Battleship', len: 4 },
  { id: 'cruiser', name: 'Cruiser', len: 3 }, { id: 'submarine', name: 'Submarine', len: 3 }, { id: 'destroyer', name: 'Destroyer', len: 2 },
];
const css = CSS + `
.sbp-shipbtns { display: flex; flex-wrap: wrap; gap: 6px; }
.sbp-shipbtn { display: inline-flex; align-items: center; gap: 6px; border: 2px solid transparent; background: var(--panel); color: var(--cream); border-radius: 12px; padding: 8px 10px; font-size: 14px; font-weight: 600; min-height: 44px; }
.sbp-shipbtn i { display: flex; gap: 2px; } .sbp-shipbtn i b { width: 9px; height: 9px; border-radius: 2px; background: #8b979c; }
.sbp-shipbtn.on { border-color: var(--gold); background: rgba(230,184,92,.18); }
.sbp-shipbtn.done { opacity: .55; }
.sbp-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.sbp-row .btn { padding: 12px 6px; font-size: 15px; }
.sbp-status { font-family: var(--serif); font-size: 26px; font-weight: 700; }
.sbp-mini { --sb-lfs: 10px; --sb-gap: 2px; --sb-pip: 8px; --sb-ffs: 12px; }
.sbp-hitflash { position: fixed; inset: 0; pointer-events: none; z-index: 50; animation: sbred .7s ease-out forwards; }
@keyframes sbred { from { background: rgba(226,85,58,.55) } to { background: rgba(226,85,58,0) } }
`;
function ensureCss() { if (!document.getElementById('sb-play-css')) document.head.append(el('style', { id: 'sb-play-css' }, css)); }

const S = { ships: new Map(), sel: 'carrier', horiz: true, target: null, game: null, seenSeq: null };
let last = null;

function cellsFor(anchor, len, horiz) {
  let r = Math.floor(anchor / 10), c = anchor % 10;
  if (horiz) c = Math.min(c, 10 - len); else r = Math.min(r, 10 - len);
  return Array.from({ length: len }, (_, k) => horiz ? r * 10 + c + k : (r + k) * 10 + c);
}
function overlaps(id, cells) { for (const [k, cs] of S.ships) if (k !== id && cs.some(i => cells.includes(i))) return true; return false; }
function randomize() {
  for (;;) {
    S.ships.clear(); let ok = true;
    for (const f of FLEET) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const h = Math.random() < 0.5, cells = cellsFor(Math.floor(Math.random() * 100), f.len, h);
        if (!overlaps(f.id, cells)) { S.ships.set(f.id, cells); placed = true; }
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return;
  }
}
const redraw = () => last && render(last.app, last.v, last.ctx);

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me);
  const foe = v.order.find(id => id !== me);
  if (S.game !== ctx.room.game?.seats?.join() + v.order.join()) { S.game = ctx.room.game?.seats?.join() + v.order.join(); S.ships.clear(); S.sel = 'carrier'; S.target = null; }
  if (playing && v.myFleet?.length && !S.ships.size) for (const s of v.myFleet) S.ships.set(s.id, s.cells);

  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Sea Battle'), el('span', { class: 'muted', style: { fontSize: '13px' } }, foe ? `vs ${name(foe)}` : ''));

  // Got shot? flash + buzz
  const ls = v.lastShot;
  if (ls && S.seenSeq !== ls.seq) {
    const firstLook = S.seenSeq === null; S.seenSeq = ls.seq;
    if (!firstLook && ls.by !== me && ls.result !== 'miss' && playing) { try { navigator.vibrate?.([80, 40, 120]); } catch {} document.body.append(Object.assign(el('div', { class: 'sbp-hitflash' }), {})); setTimeout(() => document.querySelector('.sbp-hitflash')?.remove(), 800); }
    if (!firstLook && ls.by === me) { ls.result === 'miss' ? sfx.splash() : sfx.boom(); }
    S.target = null;
  }

  if (!playing) {
    put(app, header, el('div', { class: 'spect' }, `You're watching ${v.order.map(name).join(' vs ')}. Follow the battle on the TV.`));
    return;
  }

  if (v.finished) {
    const won = v.winner === me;
    const myShips = (v.fleets[me] || []).map(s => ({ cells: s.cells, sunk: (v.sunk[me] || []).some(x => x.id === s.id) }));
    put(app, header,
      el('div', {}, el('h1', {}, won ? 'Victory!' : 'Your fleet is sunk'), el('div', { class: 'sub' }, `${v.stats[me].hits} hits from ${v.stats[me].shots} shots.`)),
      el('label', {}, `${name(foe)}'s fleet`),
      board({ shots: v.shots[me], ships: (v.fleets[foe] || []).map(s => ({ cells: s.cells, sunk: (v.sunk[foe] || []).some(x => x.id === s.id) })) }),
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'seabattle', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  if (v.phase === 'place') return renderPlacement(app, v, ctx, header, name);

  // Battle
  const myTurn = v.current === me;
  const enemySunk = (v.sunk[foe] || []).map(s => ({ cells: s.cells, sunk: true }));
  const status = myTurn ? (S.target != null ? `Target ${coord(S.target)}` : 'Your turn — pick a target') : `${name(v.current)} is aiming at you…`;
  const myShips = [...S.ships].map(([id, cells]) => ({ cells, sunk: (v.sunk[me] || []).some(x => x.id === id) }));
  put(app, header,
    el('div', { class: 'sbp-status' }, status),
    el('label', { style: { marginBottom: '-8px' } }, `${name(foe)}'s waters`),
    board({ shots: v.shots[me], ships: enemySunk, sel: S.target, last: ls && ls.by === me ? ls.at : null, onCell: myTurn ? (i) => { S.target = i; redraw(); } : null }),
    el('button', { class: 'btn wide', style: { height: '58px', fontSize: '19px' }, disabled: !myTurn || S.target == null, onclick: () => {
      const at = S.target; S.target = null;
      ctx.act({ type: 'fire', at }).catch(() => {});
    } }, myTurn ? (S.target != null ? `Fire at ${coord(S.target)}!` : 'Pick a square') : 'Waiting…'),
    fleetStatus(v.status[foe]),
    el('div', { class: 'panel sbp-mini' }, el('label', {}, 'Your fleet'),
      board({ shots: v.shots[foe], ships: myShips, last: ls && ls.by === foe ? ls.at : null })));
}

function renderPlacement(app, v, ctx, header, name) {
  const ready = v.ready[ctx.pid];
  const allPlaced = FLEET.every(f => S.ships.has(f.id));
  const selShip = FLEET.find(f => f.id === S.sel);
  const ships = [...S.ships].map(([id, cells]) => ({ cells }));
  const shipOf = (i) => [...S.ships].find(([, cs]) => cs.includes(i))?.[0];
  const onCell = ready ? null : (i) => {
    const hitId = shipOf(i);
    if (hitId && hitId !== S.sel) { S.sel = hitId; S.horiz = S.ships.get(hitId)[1] - S.ships.get(hitId)[0] === 1; redraw(); return; }
    if (!selShip) return;
    const cells = cellsFor(i, selShip.len, S.horiz);
    if (overlaps(selShip.id, cells)) { ctx.toast('Ships can’t overlap'); return; }
    S.ships.set(selShip.id, cells);
    const next = FLEET.find(f => !S.ships.has(f.id));
    S.sel = next ? next.id : null;
    try { navigator.vibrate?.(8); } catch {}
    redraw();
  };
  const selCells = S.sel && S.ships.get(S.sel);
  put(app, header,
    el('div', {}, el('h1', {}, ready ? 'Fleet ready' : 'Place your fleet'),
      el('div', { class: 'sub' }, ready ? `Waiting for ${v.order.filter(id => !v.ready[id]).map(name).join(', ') || 'everyone'}…` : selShip ? `Tap the board to place your ${selShip.name}. Tap a placed ship to move it.` : 'All ships placed. Tap a ship to move it, or press Ready.')),
    board({ ships, ghost: selCells ? { cells: selCells } : null, onCell }),
    ready ? null : el('div', { class: 'sbp-shipbtns' }, FLEET.map(f => el('button', {
      class: `sbp-shipbtn${S.sel === f.id ? ' on' : ''}${S.ships.has(f.id) ? ' done' : ''}`, onclick: () => { S.sel = f.id; redraw(); },
    }, el('i', {}, Array.from({ length: f.len }, () => el('b'))), f.name))),
    ready
      ? el('button', { class: 'btn ghost wide', onclick: () => ctx.act({ type: 'unready' }).catch(() => {}) }, 'Change my fleet')
      : el('div', { class: 'sbp-row' },
          el('button', { class: 'btn ghost', onclick: () => {
            S.horiz = !S.horiz;
            if (selCells) { const c = cellsFor(Math.min(...selCells), selShip.len, S.horiz); if (!overlaps(selShip.id, c)) S.ships.set(selShip.id, c); else { S.horiz = !S.horiz; ctx.toast('No room to turn here'); } }
            redraw();
          } }, S.horiz ? 'Turn ↕' : 'Turn ↔'),
          el('button', { class: 'btn ghost', onclick: () => { randomize(); S.sel = null; redraw(); } }, 'Shuffle'),
          el('button', { class: 'btn ghost', onclick: () => { S.ships.clear(); S.sel = 'carrier'; redraw(); } }, 'Clear')),
    ready ? null : el('button', { class: 'btn wide', style: { height: '56px' }, disabled: !allPlaced, onclick: () => {
      ctx.act({ type: 'place', ready: true, ships: [...S.ships].map(([id, cells]) => ({ id, cells })) }).catch(() => {});
    } }, allPlaced ? 'Ready for battle' : `${FLEET.length - S.ships.size} ship${FLEET.length - S.ships.size === 1 ? '' : 's'} to place`));
}
