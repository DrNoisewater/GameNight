// Dominoes — phone.
import { el, put, sfx } from '../net.js';
import { CSS, tileSvg, lineNode, fitLine, logText } from './dominoes-common.js';

const css = CSS + `
.dmp-vs { flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.dmp-vs span { display: flex; align-items: center; gap: 8px; font-weight: 600; background: var(--panel); border-radius: 999px; padding: 3px 12px; border: 2px solid transparent; min-width: 0; font-size: 14px; }
.dmp-vs span.on { border-color: var(--gold); }
.dmp-vs i { width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; }
.dmp-vs u { text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dmp-vs em { font-style: normal; margin-left: auto; font-weight: 800; }
.dmp-table { background: radial-gradient(120% 100% at 50% 0%, #3a332c 0%, #171310 70%); border-radius: 18px; padding: 4px; display: flex; justify-content: center; align-items: center; flex: 1 1 0; min-height: 0; overflow: hidden; box-shadow: inset 0 0 0 2px rgba(255,255,255,.07); }
.dmp-status { font-family: var(--serif); font-size: 26px; font-weight: 700; text-align: center; line-height: 1.2; height: 1.2em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dmp-says { flex-shrink: 0; }
.dmp-slot { flex-shrink: 0; min-height: 46px; display: flex; flex-direction: column; gap: 8px; }
.dmp-slot .btn { min-height: 46px; margin: 0; padding-top: 8px; padding-bottom: 8px; }
.dmp-sub { font-size: 14px; color: var(--mint); text-align: center; height: 20px; line-height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dmp-hand { flex-shrink: 0; display: grid; grid-template-columns: repeat(var(--dm-cols, 7), minmax(0, 1fr)); gap: 6px 5px; padding: 12px 2px 2px; }
.dmp-act { display: flex; gap: 10px; }
.dmp-table { background: radial-gradient(120% 100% at 50% 0%, #3d423f 0%, #1a1d1c 75%); border: 6px solid #4a2c16; box-shadow: 0 0 0 2px #c9a24a, inset 0 0 0 2px rgba(0,0,0,.5); }
.dmp-vs span { background: linear-gradient(180deg, #4a2c16, #33200f); border-color: #c9a24a; color: #f3e6c8; }
.dmp-vs span.on { background: linear-gradient(180deg, #fffdf4, #eadfc2); color: #2a1608; border-color: #fff; }
.dmp-act .btn { flex: 1; min-width: 0; white-space: nowrap; font-size: 15px; }
.dmp-res { flex: 1 1 0; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 8px; }
.dmp-res .row { flex-shrink: 0; background: var(--panel); border-radius: 14px; padding: 8px 12px; }
.dmp-go { flex-shrink: 0; display: flex; gap: 8px; } .dmp-go .btn { flex: 1; margin: 0; min-height: 46px; }
.dmp-res .hd { display: flex; justify-content: space-between; font-weight: 700; }
.dmp-res .h { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 6px; }
.dmp-res .h span { display: block; width: 44px; height: 22px; }
`;
function ensureCss() { if (!document.getElementById('dm-play-css')) document.head.append(el('style', { id: 'dm-play-css' }, css)); }
const S = { sel: null, gid: null, seq: -1, box: null };

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players, me = ctx.pid;
  const name = id => P.get(id)?.name || '?';
  if (S.gid !== v.gid || S.seq !== v.seq) { S.sel = null; if (S.seq >= 0 && v.last && v.last.by !== me && S.gid === v.gid) { try { navigator.vibrate?.(20); } catch {} } S.gid = v.gid; S.seq = v.seq; }
  const mine = v.current === me, seated = v.order.includes(me);
  const moves = v.moves || {};
  const idOf = t => `${t[0]}-${t[1]}`;
  if (S.sel && !moves[S.sel]) S.sel = null;
  const act = (a) => { S.sel = null; ctx.act(a).catch(() => {}); };
  const lastLog = v.log[v.log.length - 1];
  let status, sub = '';
  if (v.phase !== 'play') {
    const r = v.roundResult;
    status = v.finished ? (v.winner === me ? 'You won the match!' : `${name(v.winner)} wins the match`) : r.winner === me ? 'You won the round!' : r.winner ? `${name(r.winner)} takes the round` : 'Blocked round';
    sub = r.winner ? `+${r.points} points` : 'Nobody scores';
  } else if (mine) {
    status = 'Your turn';
    sub = v.mustOpen ? `Open with the ${v.mustOpen.replace('-', ' | ')}` : v.canDraw ? 'Nothing fits: draw from the boneyard' : S.sel ? '' : 'Tap a glowing tile';
  } else status = v.thinking ? `${name(v.current)} is thinking…` : `${name(v.current)}'s turn`;
  if (!sub && !mine && lastLog) sub = logText(lastLog, name);

  const playBtns = [];
  if (mine && S.sel) {
    const o = moves[S.sel], [L, R] = v.ends || [];
    if (o.includes('start')) playBtns.push(el('button', { class: 'btn', onclick: () => { sfx.flip(); act({ type: 'play', tile: S.sel, end: 'start' }); } }, 'Play tile'));
    else {
      if (o.includes('left')) playBtns.push(el('button', { class: 'btn', onclick: () => { sfx.flip(); act({ type: 'play', tile: S.sel, end: 'left' }); } }, `◀ Left end (${L})`));
      if (o.includes('right')) playBtns.push(el('button', { class: 'btn', onclick: () => { sfx.flip(); act({ type: 'play', tile: S.sel, end: 'right' }); } }, `Right end (${R}) ▶`));
    }
  }
  const hand = (v.hand || []).map(t => {
    const id = idOf(t), ok = !!moves[id], sel = S.sel === id;
    return el('button', { class: `dm-hand-tile ${mine ? (ok ? 'ok' : 'no') : ''}${sel ? ' sel' : ''}`, 'aria-label': `Tile ${t[0]} ${t[1]}`, html: tileSvg(t[0], t[1], true),
      onclick: () => { if (!mine || !ok) return; sfx.tick(); S.sel = sel ? null : id; render(app, v, ctx); } });
  });
  const extras = v.finished ? [
    el('button', { class: 'btn', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'dominoes', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
    el('button', { class: 'btn ghost', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')] : [];
  const [bw, bh] = S.box || [Math.min(innerWidth, 700) - 52, Math.max(70, innerHeight - 500)];
  const fit = fitLine(Math.max(8, v.chain.length), bw, bh, 34);
  const body = v.phase === 'play' ? [
    el('div', { class: 'dmp-table' }, v.chain.length ? lineNode(v.chain, { cols: fit.cols, u: fit.u, lastAt: v.last?.type === 'play' ? v.last.at : null, marks: true }) : el('div', { class: 'muted', style: { alignSelf: 'center' } }, 'No tiles played yet')),
    el('div', { class: 'dmp-says' }, el('div', { class: 'dmp-status' }, status), el('div', { class: 'dmp-sub' }, sub)),
    el('div', { class: 'dmp-slot' },
      mine && v.canDraw ? el('button', { class: 'btn wide', onclick: () => { sfx.tick(); act({ type: 'draw' }); } }, `Draw from boneyard (${v.boneyard})`) : null,
      playBtns.length ? el('div', { class: 'dmp-act' }, playBtns) : null),
  ] : [
    el('div', { class: 'dmp-says' }, el('div', { class: 'dmp-status' }, status), el('div', { class: 'dmp-sub' }, sub)),
    el('div', { class: 'dmp-res' }, v.order.map(id => el('div', { class: 'row' }, el('div', { class: 'hd' }, el('span', {}, id === me ? 'You' : name(id)), el('span', {}, `${v.roundResult.left[id]} pips`)),
      el('div', { class: 'h' }, v.roundResult.hands[id].map(t => el('span', { html: tileSvg(t[0], t[1], false) })))))),
    !v.finished && seated ? el('div', { class: 'dmp-go' }, el('button', { class: 'btn', onclick: () => { sfx.tick(); act({ type: 'next' }); } }, 'Next round')) : null,
  ];
  const n = hand.length, short = innerHeight < 600;
  put(app, el('div', { class: 'onescreen' },
    el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Dominoes'), el('span', { class: 'muted', style: { fontSize: '13px' } }, `Round ${v.round} · to ${v.target}`)),
    el('div', { class: 'dmp-vs' }, v.order.map(id => el('span', { class: id === v.current ? 'on' : '' }, el('i', { style: { background: P.get(id)?.color || '#888' } }), el('u', {}, id === me ? 'You' : name(id)), el('em', {}, `${v.scores[id]}`)))),
    body, seated && v.phase === 'play' ? el('div', { class: 'dmp-hand', style: { '--dm-cols': n > 18 ? 10 : n > 8 ? 9 : short ? 8 : 7 } }, hand) : null,
    extras.length ? el('div', { class: 'dmp-go' }, extras) : null));
  // size the line to the space that is left for the table
  const table = app.querySelector('.dmp-table');
  if (table && table.clientHeight) {
    const box = [table.clientWidth - 12, table.clientHeight - 12];
    if (!S.box || Math.abs(box[0] - S.box[0]) > 2 || Math.abs(box[1] - S.box[1]) > 2) { S.box = box; render(app, v, ctx); }
  }
}
