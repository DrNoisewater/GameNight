// Dominoes — TV.
import { el, morph, helpBox, statRow } from '../net.js';
import { CSS, tileSvg, lineNode, fitLine, logText } from './dominoes-common.js';

const css = CSS + `
.dmt { display: flex; gap: 40px; height: 100%; align-items: stretch; }
.dmt-main { width: 1090px; flex-shrink: 0; display: flex; flex-direction: column; gap: 16px; justify-content: center; }
.dmt-head { display: flex; align-items: baseline; gap: 18px; }
.dmt-title { font-family: var(--serif); font-size: 26px; font-weight: 700; color: var(--gold); }
.dmt-meta { font-size: 17px; color: var(--mint); }
.dmt-table { position: relative; height: 560px; border-radius: 26px; background: radial-gradient(120% 100% at 50% 0%, #3a332c 0%, #171310 70%); box-shadow: inset 0 0 0 3px rgba(255,255,255,.07), inset 0 10px 30px rgba(0,0,0,.45); display: flex; align-items: center; justify-content: center; padding: 24px 20px; box-sizing: border-box; }
.dmt-empty { font-family: var(--serif); font-size: 34px; color: var(--mint); text-align: center; line-height: 1.3; }
.dmt-status { font-family: var(--serif); font-size: 44px; font-weight: 700; line-height: 1.05; }
.dmt-sub { font-size: 19px; color: var(--mint); margin-top: 6px; min-height: 26px; }
.dmt-ends { display: flex; gap: 14px; align-items: center; font-size: 19px; color: var(--mint); }
.dmt-ends b { display: inline-block; width: 44px; height: 44px; line-height: 44px; text-align: center; border-radius: 12px; background: var(--cream); color: var(--ink); font-size: 26px; }
.dmt-side { flex: 1; display: flex; flex-direction: column; gap: 14px; justify-content: center; min-width: 0; }
.dmt-p { display: flex; align-items: center; gap: 14px; background: var(--panel); border: 2px solid transparent; border-radius: 18px; padding: 12px 18px; }
.dmt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.dmt-p i { width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; }
.dmt-p .nm { font-weight: 700; font-size: 23px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dmt-p .sub { font-size: 14px; color: var(--mint); } .dmt-p.on .sub { color: var(--ink-soft); }
.dmt-p .sc { margin-left: auto; font-size: 36px; font-weight: 800; font-family: var(--serif); }
.dmt-backs { display: flex; gap: 3px; margin-top: 4px; flex-wrap: wrap; }
.dmt-backs span { display: block; width: 14px; height: 28px; }
.dmt-res { width: 100%; display: flex; flex-direction: column; gap: 14px; }
.dmt-res h2 { margin: 0; font-family: var(--serif); font-size: 40px; color: var(--gold); text-align: center; }
.dmt-rrow { display: flex; align-items: center; gap: 16px; background: rgba(0,0,0,.25); border-radius: 16px; padding: 10px 16px; }
.dmt-rrow .nm { width: 190px; font-weight: 700; font-size: 22px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dmt-rrow .hand { display: flex; gap: 8px; flex-wrap: wrap; flex: 1; }
.dmt-rrow .hand span { display: block; width: 60px; height: 30px; }
.dmt-rrow .pp { font-size: 26px; font-weight: 800; width: 90px; text-align: right; }
.dmt-rrow.w { box-shadow: inset 0 0 0 3px var(--gold); }
.dmt-table { background: radial-gradient(120% 100% at 50% 0%, #3d423f 0%, #1a1d1c 75%); border: 14px solid #4a2c16; border-image: none; box-shadow: 0 0 0 3px #c9a24a, 0 0 0 6px #2a1608, 0 14px 30px rgba(0,0,0,.5), inset 0 0 0 2px rgba(0,0,0,.5), inset 0 10px 30px rgba(0,0,0,.5); }
.dmt-title { font-size: 38px; letter-spacing: 1px; color: var(--cream); text-shadow: 0 3px 0 rgba(0,0,0,.5); }
.dmt-p { background: linear-gradient(180deg, #4a2c16, #33200f); border: 2px solid #c9a24a; border-radius: 14px; color: #f3e6c8; box-shadow: 0 4px 0 rgba(0,0,0,.4); }
.dmt-p.on { background: linear-gradient(180deg, #fffdf4, #eadfc2); color: #2a1608; border-color: #fff; }
.dmt-p .sc { background: rgba(0,0,0,.35); border-radius: 10px; padding: 0 14px; color: #e6c46a; }
.dmt-p.on .sc { background: #1a1d1c; }
.dmt-p .sub { color: #d9c9a6; } .dmt-p.on .sub { color: #6b5a3a; }
.dmt-ends b { background: linear-gradient(180deg, #fffdf4, #eadfc2); border-radius: 8px; box-shadow: 0 3px 0 #a89b7c; font-family: var(--serif); }
`;
function ensureCss() { if (!document.getElementById('dm-tv-css')) document.head.append(el('style', { id: 'dm-tv-css' }, css)); }
const FIT = fitLine(28, 1040, 500, 96);

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const fresh = v.last && ctx.prev && ctx.prev.last?.seq !== v.last.seq;
  if (fresh) { if (v.last.type === 'play') ctx.sfx.flip(); else ctx.sfx.tick(); }
  const l = v.log[v.log.length - 1];
  if (fresh && l?.kind === 'pass') setTimeout(() => ctx.sfx.chime(false), 250);
  if (ctx.prev && ctx.prev.phase === 'play' && v.phase !== 'play') setTimeout(() => ctx.sfx.chime(!!v.roundResult?.winner), 350);

  const card = (id) => {
    const on = id === v.current, n = v.counts[id];
    return el('div', { class: `dmt-p${on ? ' on' : ''}` },
      el('i', { style: { background: P.get(id)?.color || '#888' } }),
      el('div', { style: { minWidth: 0 } }, el('div', { class: 'nm' }, name(id)),
        el('div', { class: 'sub' }, `${n} tile${n === 1 ? '' : 's'}${P.get(id)?.kind === 'cpu' ? ' · computer' : ''}`),
        el('div', { class: 'dmt-backs' }, Array.from({ length: Math.min(n, 14) }, () => el('span', { html: tileSvg(0, 0, true, true) })))),
      el('div', { class: 'sc' }, String(v.scores[id])));
  };

  let main, status, sub = '';
  if (v.phase === 'play') {
    status = `${name(v.current)}'s turn`;
    sub = v.thinking ? 'Thinking…' : 'Playing from their phone';
    const lastAt = v.last && v.last.type === 'play' ? v.last.at : null;
    main = v.chain.length
      ? lineNode(v.chain, { cols: FIT.cols, u: FIT.u, lastAt, marks: true })
      : el('div', { class: 'dmt-empty' }, `${name(v.current)} opens the round`, el('br'), el('small', { style: { fontSize: '22px' } }, 'highest double goes first'));
  } else {
    const r = v.roundResult;
    status = v.finished ? (v.winner ? `${name(v.winner)} wins the match!` : 'Match over') : r.winner ? `${name(r.winner)} takes the round` : 'Blocked round';
    sub = r.winner ? `+${r.points} points` : 'Nobody scores';
    main = el('div', { class: 'dmt-res' },
      el('h2', {}, r.winner ? `${name(r.winner)} · +${r.points}` : 'Blocked: no points'),
      v.order.map(id => el('div', { class: `dmt-rrow${id === r.winner ? ' w' : ''}` }, el('div', { class: 'nm' }, name(id)),
        el('div', { class: 'hand' }, r.hands[id].length ? r.hands[id].map(t => el('span', { html: tileSvg(t[0], t[1], false) })) : el('span', { style: { width: 'auto', color: 'var(--mint)', fontSize: '20px' } }, 'Went out')),
        el('div', { class: 'pp' }, `${r.left[id]}`))),
      !v.finished && v.nextAt ? el('div', { class: 'dmt-sub', style: { textAlign: 'center' } }, 'Next round in ', el('b', { 'data-ends': String(v.nextAt), 'data-fmt': 's' }, ''), 's, or tap Next round on a phone') : null);
  }
  const lastLog = v.log[v.log.length - 1];
  morph(root, el('div', { class: 'dmt' },
    el('div', { class: 'dmt-main' },
      el('div', { class: 'dmt-head' }, el('span', { class: 'dmt-title' }, 'Dominoes'), el('span', { class: 'dmt-meta' }, `Round ${v.round} · ${v.variant === 'draw' ? 'Draw game' : 'Block game'} · first to ${v.target}`)),
      el('div', { class: 'dmt-table' }, main),
      v.phase === 'play' && v.ends ? el('div', { class: 'dmt-ends' }, 'Open ends', el('b', {}, String(v.ends[0])), el('b', {}, String(v.ends[1])), lastLog ? el('span', { style: { marginLeft: 'auto', fontSize: '17px' } }, logText(lastLog, name)) : null) : el('div', { class: 'dmt-ends', style: { minHeight: '44px' } }, lastLog ? logText(lastLog, name) : '')),
    el('div', { class: 'dmt-side' },
      el('div', {}, el('div', { class: 'dmt-status' }, status), el('div', { class: 'dmt-sub' }, sub)),
      v.order.map(card),
      statRow(v.variant === 'draw' ? [[v.boneyard, 'In the boneyard'], [v.chain.length, 'On the table']] : [[v.chain.length, 'On the table'], [v.target, 'Target']]),
      v.order.length <= 2 ? helpBox((ctx.help || []).slice(1)) : null,   // lines 2-5 fit the side column; line 1 (the set) is the least useful
      el('div', {}, el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')))));
}
export const resultsBehind = true;
