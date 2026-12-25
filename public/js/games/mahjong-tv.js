// Mahjong — TV.
import { el, morph } from '../net.js';
import { CSS, tile, meldNode, logText, WIND, WIND_CH, CLAIM_LABEL, tileName } from './mahjong-common.js';

const css = CSS + `
.mjt { display: flex; gap: 34px; height: 100%; }
.mjt-table { width: 1130px; flex-shrink: 0; height: 100%; display: grid; grid-template-columns: 290px 550px 290px; grid-template-rows: 250px 1fr 250px; border-radius: 28px; background: radial-gradient(110% 100% at 50% 40%, #7a1d14 0%, #3a0b08 75%); box-shadow: inset 0 0 0 3px rgba(255,255,255,.07), inset 0 10px 40px rgba(0,0,0,.45); padding: 10px; box-sizing: border-box; position: relative; }
.mjt-seat { display: flex; flex-direction: column; gap: 6px; padding: 8px; min-width: 0; }
.mjt-seat.s0 { grid-column: 2; grid-row: 3; flex-direction: column-reverse; justify-content: flex-start; } .mjt-seat.s2 { grid-column: 2; grid-row: 1; }
.mjt-seat.s1 { grid-column: 3; grid-row: 2; } .mjt-seat.s3 { grid-column: 1; grid-row: 2; }
.mjt-plate { display: flex; align-items: center; gap: 10px; padding: 6px 12px; border-radius: 14px; background: rgba(255,255,255,.07); border: 2px solid transparent; font-weight: 700; font-size: 21px; white-space: nowrap; }
.mjt-plate.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.mjt-plate.dec { border-color: #7be0b0; }
.mjt-plate i { width: 16px; height: 16px; border-radius: 50%; flex-shrink: 0; }
.mjt-plate u { text-decoration: none; overflow: hidden; text-overflow: ellipsis; }
.mjt-plate .w { margin-left: auto; font-size: 15px; font-weight: 700; opacity: .85; display: flex; align-items: center; gap: 8px; }
.mjt-plate .dl { background: var(--gold); color: var(--ink); border-radius: 6px; padding: 0 6px; font-size: 13px; font-weight: 800; }
.mjt-line { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; min-height: 34px; }
.mjt-line .cnt { font-size: 14px; color: var(--mint); margin-left: 6px; }
.mjt-center { grid-column: 2; grid-row: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; }
.mjt-round { height: 30px; line-height: 30px; white-space: nowrap; font-family: var(--serif); font-size: 24px; font-weight: 700; color: var(--gold); }
.mjt-wall { font-size: 18px; line-height: 24px; height: 24px; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--mint); }
.mjt-last { height: 128px; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
.mjt-flash { font-family: var(--serif); font-size: 52px; font-weight: 800; color: #7be0b0; text-shadow: 0 4px 20px rgba(0,0,0,.6); animation: mjflash 1.2s ease-out both; }
@keyframes mjflash { 0% { transform: scale(.6); opacity: 0; } 20% { transform: scale(1.15); opacity: 1; } 100% { transform: scale(1); opacity: 1; } }
.mjt-side { flex: 1; display: flex; flex-direction: column; gap: 14px; justify-content: center; min-width: 0; }
.mjt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.mjt-status { font-family: var(--serif); font-size: 38px; font-weight: 700; line-height: 1.05; height: 2.1em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.mjt-sub { font-size: 18px; color: var(--mint); margin-top: 6px; height: 24px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mjt-sc { display: flex; align-items: center; gap: 10px; background: var(--panel); border-radius: 14px; padding: 8px 14px; font-weight: 700; font-size: 20px; }
.mjt-sc i { width: 16px; height: 16px; border-radius: 50%; }
.mjt-sc b { margin-left: auto; font-size: 26px; font-family: var(--serif); }
.mjt-res { grid-column: 1 / span 3; grid-row: 1 / span 3; padding: 14px 24px; display: flex; flex-direction: column; gap: 10px; justify-content: center; }
.mjt-res h2 { margin: 0; font-family: var(--serif); font-size: 40px; color: var(--gold); text-align: center; }
.mjt-items { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.mjt-items span { background: rgba(255,255,255,.1); border-radius: 999px; padding: 4px 14px; font-size: 19px; }
.mjt-items b { color: var(--gold); }
.mjt-rrow { display: flex; align-items: center; gap: 12px; background: rgba(0,0,0,.25); border-radius: 14px; padding: 8px 12px; }
.mjt-rrow.w { box-shadow: inset 0 0 0 3px var(--gold); }
.mjt-rrow .nm { width: 130px; font-weight: 700; font-size: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mjt-rrow .tl { display: flex; flex-wrap: wrap; gap: 2px; flex: 1; align-items: center; }
.mjt-rrow .pay { width: 80px; text-align: right; font-weight: 800; font-size: 24px; }
.mjt-table { background: radial-gradient(110% 100% at 50% 40%, #9a1f14 0%, #5a0d08 55%, #2a0604 100%); box-shadow: 0 0 0 4px #d9ae4a, 0 0 0 8px #3a0b08, 0 14px 30px rgba(0,0,0,.5), inset 0 0 0 3px rgba(255,220,140,.35), inset 0 0 90px rgba(0,0,0,.5); }
.mjt-table::before { content: ''; position: absolute; left: 22px; right: 22px; top: 22px; bottom: 22px; border: 2px solid rgba(230,196,106,.45); border-radius: 18px; pointer-events: none; }
.mjt-plate { background: linear-gradient(180deg, #4a0d08, #2e0705); border: 2px solid #b8913d; color: #f6e2b0; font-family: var(--serif); }
.mjt-plate.on { background: linear-gradient(180deg, #f8f3e5, #e6dcc0); color: #3a0b08; border-color: #fff; }
.mjt-plate .w { background: #d9ae4a; color: #3a0b08; border-radius: 999px; padding: 0 10px; font-weight: 800; }
.mjt-round { font-size: 30px; letter-spacing: 2px; padding: 0 28px; background: linear-gradient(180deg, #4a0d08, #2e0705); border: 2px solid #d9ae4a; border-radius: 6px; color: #f6e2b0; box-shadow: 0 4px 0 rgba(0,0,0,.4); }
.mjt-title { font-size: 40px; color: #e6c46a; text-shadow: 0 3px 0 #3a0b08; letter-spacing: 3px; }
.mjt-sc { background: linear-gradient(180deg, #4a0d08, #2e0705); border: 2px solid #b8913d; color: #f6e2b0; }
.mjt-sc b { color: #e6c46a; }
`;
function ensureCss() { if (!document.getElementById('mj-tv-css')) document.head.append(el('style', { id: 'mj-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, name = id => P.get(id)?.name || '?';
  const fresh = v.last && ctx.prev && ctx.prev.last?.seq !== v.last.seq;
  if (fresh) { if (v.last.kind === 'discard') ctx.sfx.flip(); else if (v.last.kind === 'claim' || v.last.kind === 'win') ctx.sfx.chime(); }
  const seatBy = id => v.seats.find(s => s.id === id);

  const seatNode = (s) => {
    const on = s.id === v.current, dec = v.deciding.includes(s.id);
    const lastD = v.lastDiscard && v.last && v.last.kind === 'discard' ? v.lastDiscard : null;
    const pond = el('div', { class: 'mj-row', style: { '--gap': '2px' } }, s.pond.map((k, i) => tile(k, { w: s.seat % 2 ? 36 : 40, cls: lastD && lastD.by === s.id && i === s.pond.length - 1 ? 'new gold' : '' })));
    return el('div', { class: `mjt-seat s${s.seat}` },
      el('div', { class: `mjt-plate${on ? ' on' : ''}${dec ? ' dec' : ''}` }, el('i', { style: { background: P.get(s.id)?.color || '#888' } }), el('u', {}, name(s.id)),
        el('span', { class: 'w' }, s.dealer ? el('span', { class: 'dl' }, 'DEALER') : null, `${WIND[s.wind]}`, el('b', {}, `${s.score > 0 ? '+' : ''}${s.score}`))),
      el('div', { class: 'mjt-line' }, s.melds.map(m => meldNode(m, 28)), el('span', { class: 'cnt' }, `${s.count} in hand`)),
      pond);
  };

  let status, sub = '';
  const lastLog = v.log[v.log.length - 1];
  if (v.phase === 'discard') { status = `${name(v.current)}'s turn`; sub = v.thinking ? 'Thinking…' : 'Choosing a discard on their phone'; }
  else if (v.phase === 'claim') {
    status = `${name(v.claimFrom)} discards`;
    sub = v.deciding.length ? `Waiting for ${v.deciding.map(name).join(' and ')}` : 'Anyone to claim?';
  } else if (v.finished) { status = 'Game over'; sub = ''; }
  else { status = v.result?.winner ? `${name(v.result.winner)} wins the hand` : 'Draw: nobody wins'; sub = 'Next hand coming up'; }

  let tableKids;
  if (v.phase === 'handEnd' || v.phase === 'done') {
    const r = v.result;
    tableKids = [el('div', { class: 'mjt-res' },
      el('h2', {}, r.winner ? `${name(r.winner)} ${r.how === 'tsumo' ? 'self-draws' : `wins off ${name(r.from)}`}` : 'Draw: the wall ran out'),
      r.winner ? el('div', { class: 'mjt-items' }, r.items.map(([n, f]) => el('span', {}, n, ' ', el('b', {}, `+${f}`))), el('span', {}, el('b', {}, `${r.faan} faan = ${r.pts} points`))) : null,
      v.order.map(id => { const h = r.reveal[id]; return el('div', { class: `mjt-rrow${id === r.winner ? ' w' : ''}` }, el('div', { class: 'nm' }, name(id)),
        el('div', { class: 'tl' }, h.melds.map(m => meldNode(m, 30)), h.hand.map(k => tile(k, { w: 30, cls: id === r.winner && k === r.tile ? 'gold' : '' }))),
        el('div', { class: 'pay', style: { color: r.payments[id] > 0 ? '#7be0b0' : r.payments[id] < 0 ? '#ff8f7a' : 'var(--mint)' } }, r.payments[id] ? `${r.payments[id] > 0 ? '+' : ''}${r.payments[id]}` : '0')); }),
      v.phase === 'handEnd' && v.nextAt ? el('div', { class: 'mjt-sub', style: { textAlign: 'center' } }, 'Next hand in ', el('b', { 'data-ends': String(v.nextAt), 'data-fmt': 's' }, ''), 's, or tap Next hand on a phone') : null)];
  } else {
    const ld = v.lastDiscard;
    const flash = v.last && v.last.kind === 'claim' ? `${name(v.last.by)}: ${v.last.claim[0].toUpperCase() + v.last.claim.slice(1)}!` : null;
    tableKids = [
      ...v.seats.map(seatNode),
      el('div', { class: 'mjt-center' },
        el('div', { class: 'mjt-round' }, `${WIND[v.roundWind]} round · hand ${v.handNo}/${v.handsTotal}`),
        el('div', { class: 'mjt-last' }, flash && v.phase !== 'claim' ? el('div', { class: 'mjt-flash', 'data-k': `f${v.last.seq}` }, flash)
          : ld && v.phase === 'claim' ? [tile(ld.tile, { w: 78, cls: 'new' }), el('div', { class: 'mjt-wall' }, `${tileName(ld.tile)} · ${name(ld.by)}`)] : null),
        el('div', { class: 'mjt-wall', style: v.phase === 'claim' && v.deciding.length ? null : { visibility: 'hidden' } }, 'Claim window ', el('b', { 'data-ends': String(v.claimUntil || 0), 'data-fmt': 's' }, ''), 's'),
        el('div', { class: 'mjt-wall' }, `Wall: ${v.wall} tiles left`),
        el('div', { class: 'mjt-wall' }, lastLog ? logText(lastLog, name) : ' '))];
  }
  morph(root, el('div', { class: 'mjt' },
    el('div', { class: 'mjt-table' }, tableKids),
    el('div', { class: 'mjt-side' },
      el('div', { class: 'mjt-title' }, 'Mahjong'),
      el('div', {}, el('div', { class: 'mjt-status' }, status), el('div', { class: 'mjt-sub' }, sub)),
      v.seats.map(s => el('div', { class: 'mjt-sc' }, el('i', { style: { background: P.get(s.id)?.color || '#888' } }), `${WIND_CH[s.wind]} ${name(s.id)}`, el('b', {}, `${s.score > 0 ? '+' : ''}${s.score}`))),
      el('div', {}, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')))));
}
export const resultsBehind = true;
