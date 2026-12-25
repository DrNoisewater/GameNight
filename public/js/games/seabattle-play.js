// Sea Battle — phone: place your fleet in secret, then pick targets.
import { el, sfx, put } from '../net.js';
import { CSS, board, fleetStatus, coord } from './seabattle-common.js';

const FLEET = [
  { id: 'carrier', name: 'Carrier', len: 5 }, { id: 'battleship', name: 'Battleship', len: 4 },
  { id: 'cruiser', name: 'Cruiser', len: 3 }, { id: 'submarine', name: 'Submarine', len: 3 }, { id: 'destroyer', name: 'Destroyer', len: 2 },
];
const css = CSS + `
.sbp-fit { flex: 1 1 0; min-height: 0; container-type: size; display: flex; align-items: center; justify-content: center; }
.sbp-fit > .sb-wrap { width: min(100cqw - 12px, 100cqh - 10px); flex-shrink: 0; --sb-lfs: 11px; --sb-gap: 2px; }
.sbp-tray { flex-shrink: 0; display: flex; gap: 5px; }
.sbp-shipbtn { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; border: 2px solid transparent; background: var(--panel); color: var(--cream); border-radius: 12px; padding: 3px 0; font-size: 13px; font-weight: 600; min-height: 44px; flex: 1 0 auto; }
.sbp-shipbtn i { display: flex; gap: 2px; } .sbp-shipbtn i b { width: 7px; height: 7px; border-radius: 2px; background: #8b979c; }
.sbp-shipbtn.on { border-color: var(--gold); background: rgba(230,184,92,.18); }
.sbp-shipbtn.done { opacity: .6; } .sbp-shipbtn.done span::after { content: ' \\2713'; color: var(--mint); }
.sbp-row { flex-shrink: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.sbp-row .btn { padding: 4px 2px; margin: 0; font-size: 14px; min-height: 42px; min-width: 0; white-space: nowrap; }
.sbp-go { flex-shrink: 0; display: flex; gap: 8px; }
.sbp-go .btn { flex: 1; margin: 0; min-height: 46px; padding-top: 8px; padding-bottom: 8px; font-size: 18px; }
.sbp-says { flex-shrink: 0; text-align: center; }
.sbp-place .sb-board { touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.sbp-says .sub { font-size: 13px; line-height: 17px; height: 34px; overflow: hidden; margin: 0; }
.sbp-shipbtn { background: #062119; border-color: rgba(90,255,200,.3); font-family: var(--sans); }
.sbp-shipbtn.on { border-color: #5affc8; background: rgba(90,255,200,.14); }
.sbp-res { position: fixed; left: 12px; right: 12px; top: 64px; z-index: 60; pointer-events: none; text-align: center; border-radius: 18px; padding: 16px 12px; font-family: var(--serif); font-weight: 700; font-size: 34px; line-height: 1.1; color: #fff; box-shadow: 0 10px 30px rgba(0,0,0,.45); animation: sbres 2.2s ease forwards; }
.sbp-res small { display: block; font-size: 16px; font-family: inherit; font-weight: 600; margin-top: 4px; opacity: .9; }
.sbp-res.miss { background: #3d6f86; } .sbp-res.hit { background: #e2553a; } .sbp-res.sunk { background: #b8281c; } .sbp-res.in { background: #7a2a1c; }
@keyframes sbres { 0% { transform: translateY(-30px) scale(.8); opacity: 0 } 12% { transform: none; opacity: 1 } 75% { opacity: 1 } 100% { opacity: 0; transform: translateY(-10px) } }
.sbp-status { flex-shrink: 0; font-family: var(--serif); letter-spacing: 1px; text-transform: uppercase; text-align: center; font-size: 19px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; height: 28px; line-height: 28px; }
.sbp-low { flex-shrink: 0; display: flex; align-items: center; gap: 14px; }
.sbp-mini { width: 118px; flex-shrink: 0; margin-left: 4px; --sb-gap: 1px; }
.sbp-mini .sb-wrap { display: block; } .sbp-mini .sb-cols, .sbp-mini .sb-rows { display: none; }
.sbp-mini .sb-board { border-radius: 6px; } .sbp-mini .sb-cell { border-radius: 2px !important; }
.sbp-foe { flex: 1; min-width: 0; font-size: 13px; }
.sbp-foe b.t { display: block; color: var(--mint); margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sbp-foe .sb-fleet { display: block; --sb-pip: 10px; --sb-ffs: 13px; }
.sbp-foe .sb-ship { flex-direction: row; justify-content: space-between; line-height: 18px; }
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
const redraw = () => last?.ctx.rerender();

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid, playing = v.order.includes(me);
  const foe = v.order.find(id => id !== me);
  if (S.game !== ctx.gameKey) { S.game = ctx.gameKey; S.ships.clear(); S.sel = 'carrier'; S.horiz = true; S.target = null; S.seenSeq = null; S.phase = null; }
  if (v.phase === 'place' && S.phase && S.phase !== 'place') { S.ships.clear(); S.sel = 'carrier'; S.target = null; S.seenSeq = null; }
  S.phase = v.phase;
  if (playing && v.myFleet?.length && !S.ships.size && v.ready[me]) for (const s of v.myFleet) S.ships.set(s.id, s.cells);

  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Sea Battle'), el('span', { class: 'muted', style: { fontSize: '13px' } }, foe ? `vs ${name(foe)}` : ''));

  // Shot result: big short-lived banner on both phones (never blocks taps)
  const ls = v.lastShot;
  let freshShot = false;
  if (!ls && S.seenSeq === null) S.seenSeq = 0;
  if (ls && S.seenSeq !== ls.seq) {
    const firstLook = S.seenSeq === null; S.seenSeq = ls.seq; freshShot = !firstLook;
    if (!firstLook && playing && (ls.by === me || ls.by === foe)) {
      const mine = ls.by === me;
      const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
      let cls, text, sub = null;
      if (mine) {
        cls = ls.result;
        text = ls.result === 'miss' ? 'MISS' : ls.result === 'hit' ? 'HIT!' : `You sank their ${ls.ship}!`;
        sub = coord(ls.at);
        if (ls.result === 'miss') { sfx.splash(); buzz(30); } else { sfx.boom(); buzz(ls.result === 'sunk' ? [80, 40, 80, 40, 200] : [90]); if (ls.result === 'sunk') setTimeout(() => sfx.boom(), 350); }
      } else if (ls.result !== 'miss') {
        cls = 'in';
        const hitShip = (S.ships.size && [...S.ships].find(([, cs]) => cs.includes(ls.at))?.[0]);
        const nm = ls.result === 'sunk' ? ls.ship : FLEET.find(f => f.id === hitShip)?.name;
        text = ls.result === 'sunk' ? `Your ${nm} was sunk` : (nm ? `Your ${nm} was hit` : 'Your ship was hit');
        sub = coord(ls.at);
        sfx.boom(); buzz([80, 40, 120]);
        document.body.append(el('div', { class: 'sbp-hitflash' })); setTimeout(() => document.querySelectorAll('.sbp-hitflash').forEach(n => n.remove()), 800);
      }
      if (cls) {
        document.querySelectorAll('.sbp-res').forEach(n => n.remove());
        const n = el('div', { class: `sbp-res ${cls}` }, text, sub ? el('small', {}, sub) : null);
        document.body.append(n); setTimeout(() => n.remove(), 2300);
      }
    }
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
  const status = myTurn ? (S.target != null ? `Target ${coord(S.target)}` : 'Your turn — pick a target') : `${name(v.current)} is aiming…`;
  const myShips = [...S.ships].map(([id, cells]) => ({ cells, sunk: (v.sunk[me] || []).some(x => x.id === id) }));
  put(app, el('div', { class: 'onescreen' }, header,
    el('div', { class: 'sbp-status' }, status),
    el('div', { class: 'sbp-fit' }, board({ shots: v.shots[me], ships: enemySunk, sel: S.target, last: ls && ls.by === me ? ls.at : null, fresh: freshShot, onCell: myTurn ? (i) => { sfx.tick(); S.target = i; redraw(); } : null })),
    el('div', { class: 'sbp-go' }, el('button', { class: 'btn', disabled: !myTurn || S.target == null, onclick: () => {
      const at = S.target; S.target = null; sfx.flip();
      ctx.act({ type: 'fire', at }).catch(() => {});
    } }, myTurn ? (S.target != null ? `Fire at ${coord(S.target)}!` : 'Pick a square') : 'Waiting…')),
    el('div', { class: 'sbp-low' },
      el('div', { class: 'sbp-mini', 'aria-label': 'Your fleet' }, board({ shots: v.shots[foe], ships: myShips, last: ls && ls.by === foe ? ls.at : null, fresh: freshShot })),
      el('div', { class: 'sbp-foe' }, el('b', { class: 't' }, `${name(foe)}'s ships:`), fleetStatus(v.status[foe])))));
}

const cellOf = (boardEl, e) => {
  const r = boardEl.getBoundingClientRect();
  const c = Math.floor((e.clientX - r.left) / r.width * 10), row = Math.floor((e.clientY - r.top) / r.height * 10);
  return Math.max(0, Math.min(9, row)) * 10 + Math.max(0, Math.min(9, c));
};
const isHoriz = (cells) => cells.length > 1 && cells[1] - cells[0] === 1;
function paint(boardEl, ghost, bad, lift) {
  boardEl.querySelectorAll('.ghost').forEach(n => n.classList.remove('ghost', 'bad'));
  boardEl.querySelectorAll('.lift').forEach(n => n.classList.remove('lift'));
  const cs = boardEl.querySelectorAll('.sb-cell');
  (lift || []).forEach(i => cs[i]?.classList.add('lift'));
  (ghost || []).forEach(i => { cs[i]?.classList.add('ghost'); if (bad) cs[i]?.classList.add('bad'); });
}

function renderPlacement(app, v, ctx, header, name) {
  const ready = v.ready[ctx.pid];
  const allPlaced = FLEET.every(f => S.ships.has(f.id));
  const selShip = FLEET.find(f => f.id === S.sel);
  const ships = [...S.ships].map(([id, cells]) => ({ cells }));
  const shipOf = (i) => [...S.ships].find(([, cs]) => cs.includes(i))?.[0];
  const selPlaced = !!(S.sel && S.ships.has(S.sel));
  const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
  const nextUnplaced = () => FLEET.find(f => !S.ships.has(f.id))?.id || null;

  const rotate = () => {
    if (!selShip) return;
    if (!selPlaced) { S.horiz = !S.horiz; redraw(); return; }
    const cur = S.ships.get(S.sel), h = !isHoriz(cur);
    const c = cellsFor(cur[0], selShip.len, h);
    if (overlaps(selShip.id, c)) { ctx.toast('No room to turn here'); buzz(40); return; }
    S.ships.set(selShip.id, c); S.horiz = h; buzz(8); redraw();
  };
  const remove = (id) => { S.ships.delete(id); S.sel = id; sfx.tick(); buzz(25); redraw(); };

  // Pointer handling on the board: tap-to-place, drag to move, tap placed ship to select/rotate, hold to remove.
  let drag = null;
  const attach = (boardEl) => {
    if (ready) return;
    boardEl.addEventListener('contextmenu', e => e.preventDefault());
    boardEl.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      const i = cellOf(boardEl, e), hit = shipOf(i);
      try { boardEl.setPointerCapture(e.pointerId); } catch {}
      if (hit) {
        const cs = S.ships.get(hit);
        drag = { id: hit, off: cs.indexOf(i), horiz: isHoriz(cs), start: i, moved: false, wasSel: S.sel === hit, cells: null, bad: false };
        drag.timer = setTimeout(() => { if (drag && !drag.moved) { const id = drag.id; drag = null; remove(id); } }, 550);
      } else if (selShip) {
        drag = { id: selShip.id, off: 0, horiz: selPlaced ? isHoriz(S.ships.get(S.sel)) : S.horiz, start: i, moved: true, placing: true, cells: null, bad: false };
        update(i);
      } else drag = null;
    });
    const update = (i) => {
      if (!drag) return;
      const len = FLEET.find(f => f.id === drag.id).len;
      const r = Math.floor(i / 10), c = i % 10;
      const anchor = drag.horiz ? r * 10 + Math.max(0, c - drag.off) : Math.max(0, r - drag.off) * 10 + c;
      drag.cells = cellsFor(anchor, len, drag.horiz);
      drag.bad = overlaps(drag.id, drag.cells);
      paint(boardEl, drag.cells, drag.bad, S.ships.get(drag.id));
    };
    boardEl.addEventListener('pointermove', (e) => {
      if (!drag) return;
      e.preventDefault();
      const i = cellOf(boardEl, e);
      if (!drag.moved) { if (i === drag.start) return; drag.moved = true; clearTimeout(drag.timer); S.sel = drag.id; }
      update(i);
    });
    const end = (e, cancel) => {
      if (!drag) return;
      const d = drag; drag = null; clearTimeout(d.timer);
      try { boardEl.releasePointerCapture(e.pointerId); } catch {}
      if (cancel) { redraw(); return; }
      if (d.moved && d.cells) {
        if (d.bad) { ctx.toast('Ships can’t overlap'); buzz(40); redraw(); return; }
        const wasPlaced = S.ships.has(d.id);
        S.ships.set(d.id, d.cells); sfx.flip(); buzz(8);
        S.sel = wasPlaced ? d.id : nextUnplaced();
        if (!wasPlaced && S.sel) S.horiz = d.horiz;
        redraw(); return;
      }
      // plain tap on a placed ship: select it; tap again rotates it in place
      S.sel = d.id;
      if (d.wasSel) { rotate(); return; }
      redraw();
    };
    boardEl.addEventListener('pointerup', (e) => end(e, false));
    boardEl.addEventListener('pointercancel', (e) => end(e, true));
  };

  const selCells = selPlaced ? S.ships.get(S.sel) : null;
  const bd = board({ ships, picked: selCells });
  attach(bd.querySelector('.sb-board'));
  const left = FLEET.length - S.ships.size;
  put(app, el('div', { class: 'onescreen sbp-place' }, header,
    el('div', { class: 'sbp-says' },
      el('div', { class: 'sbp-status' }, ready ? 'Fleet ready' : 'Place your fleet'),
      el('div', { class: 'sub' }, ready ? `Waiting for ${v.order.filter(id => !v.ready[id]).map(name).join(', ') || 'everyone'}…`
        : selShip && !selPlaced ? `Tap or drag on the board to place your ${selShip.name}.`
        : selPlaced ? `${selShip.name} selected: drag to move, tap to turn, hold to remove.`
        : 'All ships placed. Tap Ready, or tap a ship to adjust it.')),
    el('div', { class: 'sbp-fit' }, bd),
    ready ? null : el('div', { class: 'sbp-tray' }, FLEET.map(f => el('button', {
      class: `sbp-shipbtn${S.sel === f.id ? ' on' : ''}${S.ships.has(f.id) ? ' done' : ''}`, onclick: () => { sfx.tick(); S.sel = S.sel === f.id ? null : f.id; redraw(); },
    }, el('i', {}, Array.from({ length: f.len }, () => el('b'))), el('span', {}, f.id === 'submarine' ? 'Sub' : f.name)))),
    ready ? null : el('div', { class: 'sbp-row' },
      el('button', { class: 'btn ghost', disabled: !selShip, 'aria-label': 'Rotate', onclick: rotate }, (selPlaced ? isHoriz(S.ships.get(S.sel)) : S.horiz) ? 'Turn ↕' : 'Turn ↔'),
      el('button', { class: 'btn ghost', disabled: !selPlaced, onclick: () => remove(S.sel) }, 'Remove'),
      el('button', { class: 'btn ghost', onclick: () => { sfx.rattle(); randomize(); S.sel = null; buzz(10); redraw(); } }, 'Shuffle'),
      el('button', { class: 'btn ghost', onclick: () => { S.ships.clear(); S.sel = 'carrier'; S.horiz = true; redraw(); } }, 'Clear')),
    el('div', { class: 'sbp-go' }, ready
      ? el('button', { class: 'btn ghost', onclick: () => ctx.act({ type: 'unready' }).catch(() => {}) }, 'Change my fleet')
      : el('button', { class: 'btn', disabled: !allPlaced, onclick: () => {
        sfx.chime(true);
        ctx.act({ type: 'place', ready: true, ships: [...S.ships].map(([id, cells]) => ({ id, cells })) }).catch(() => {});
      } }, allPlaced ? 'Ready for battle' : `${left} ship${left === 1 ? '' : 's'} left to place`))));
}
