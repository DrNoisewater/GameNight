// Pop Race — phone.
import { el } from '../net.js';
import { ensureCss, svgNode, phoneLayout, fit, nameOf, turnText, act, colorOf, DARK, COLORS, miniPawn, sfx } from './kidsboard-common.js';

const PIPS = { 1: [[0, 0]], 2: [[-22, -22], [22, 22]], 3: [[-22, -22], [0, 0], [22, 22]], 4: [[-22, -22], [22, -22], [-22, 22], [22, 22]], 5: [[-22, -22], [22, -22], [0, 0], [-22, 22], [22, 22]], 6: [[-22, -24], [22, -24], [-22, 0], [22, 0], [-22, 24], [22, 24]] };
const CSS = `[data-kbg=popr] .kb-pstatus { color: #fff; text-shadow: 2px 2px 0 #ff2d95; }
[data-kbg=popr] .kb-bigbtn { background: linear-gradient(#ffa21f, #ff5a00); border: 4px solid #ffd600; border-radius: 999px; box-shadow: inset 0 8px 0 rgba(255,255,255,.28), 0 8px 0 #8a2d00; font-size: 44px; }
[data-kbg=popr] .kb-bigbtn:disabled { background: rgba(255,255,255,.14); border-color: rgba(255,255,255,.3); box-shadow: none; }
[data-kbg=popr] .kb-mini span { background: linear-gradient(#8e3bd4, #5a1590); } [data-kbg=popr] .kb-mini span.on { background: #ffc400; color: #2a1a00; border-color: #ff2d95; } [data-kbg=popr] .kb-mini span.on em { color: #6b4a00; }
.prp-die { animation: prpt .6s ease-out; } @keyframes prpt { 0% { transform: scale(.4) rotate(-40deg); } 60% { transform: scale(1.15) rotate(8deg); } 100% { transform: none; } }
.prp-tray { display: flex; justify-content: center; gap: 6px; margin-bottom: 4px; }
.prp-tray > * { position: relative; box-sizing: border-box; font-family: inherit; flex: 1 1 0; max-width: 110px; min-width: 0; display: flex; flex-direction: column; align-items: center; background: #2a0640; border: 2px solid #ff2d95; border-radius: 10px 10px 22px 22px; padding: 2px 0 4px; font-size: 13px; font-weight: 800; color: #ffd600; white-space: nowrap; }
.prp-tray svg { height: 36px; width: auto; }
.prp-tray b { position: absolute; left: 7px; top: 2px; color: #fff; }
.prp-tray > button.can { background: #ffc400; border-color: #fff; color: #2a1a00; box-shadow: 0 4px 0 #ff2d95; } .prp-tray > button.can b { color: #2a1a00; }`;
const dieSvg = (val, color) => svgNode(`<svg viewBox="-70 -70 140 140" width="130" height="130"><circle r="66" fill="#ff2d95" stroke="#ffd600" stroke-width="4"/><circle r="60" fill="#cdeeff" stroke="${color}" stroke-width="5"/><path d="M-42-38A58 58 0 0 1-14-56" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><g class="prp-die"><rect x="-44" y="-44" width="88" height="88" rx="20" fill="#fff" stroke="#d6c9a3" stroke-width="4"/>${val ? PIPS[val].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8.5" fill="#2b1b12"/>`).join('') : '<text y="16" text-anchor="middle" font-size="48" font-weight="800" fill="#2b1b12">?</text>'}</g></svg>`);
let seen = null;

export function render(app, v, ctx) {
  ensureCss('kb-css-pr-play', CSS);
  const me = ctx.pid, mine = v.current === me && !v.finished;
  const l = v.last;
  if (l && seen !== l.seq) { if (seen !== null && l.roll) sfx.tick(); seen = l.seq; }
  let status, sub = '';
  if (v.finished) status = v.winner === me ? 'You won!' : `${nameOf(ctx, v.winner)} wins`;
  else if (mine) status = v.phase === 'move' ? 'Choose a pawn' : 'Your turn!';
  else status = turnText(v, ctx);
  if (mine && v.phase === 'roll') sub = v.tries > 0 ? 'Try again: you need a 6 to start' : 'Tap POP! to roll the dome';
  else if (!mine && !v.finished && l) sub = l.none ? `${nameOf(ctx, l.by)} rolled ${l.roll}: no move` : l.bump ? `${nameOf(ctx, l.by)} bumped ${nameOf(ctx, l.bump.pid)}!` : '';
  if (v.finished && me !== v.winner) sub = 'Well raced!';
  const idx = Math.max(0, v.order.indexOf(me));
  // My four pawns. When there is a choice to make, the ones that can move light up and are tapped here.
  const tray = v.pawns[me] ? el('div', { class: 'prp-tray' }, v.pawns[me].map((p, i) => {
    const m = mine && v.phase === 'move' ? v.legal.find(x => x.pawn === i) : null;
    const where = p < 0 ? 'Home' : p >= 40 ? 'Safe!' : `${40 - p} to lane`;
    const todo = !m ? '' : m.bump ? 'BUMP!' : m.home ? 'Bring out' : m.finish ? 'To lane' : `Go ${v.roll}`;
    return el(m ? 'button' : 'div', { class: m ? 'can' : '', 'aria-label': `Pawn ${i + 1}: ${where}${todo ? ', ' + todo : ''}`,
      onclick: m ? () => { try { navigator.vibrate?.(30); } catch (_) {} sfx.play('pawnStep'); act(ctx, { type: 'move', pawn: i }); } : null },
      el('span', { html: miniPawn(COLORS[idx], DARK[idx]) }), el('b', {}, i + 1), el('span', {}, todo || where));
  })) : null;
  phoneLayout(app, v, ctx, {
    cls: 'popr', title: 'Pop Race', status, sub,
    visual: fit(dieSvg(v.roll || (l && l.roll), colorOf(v, me))),
    extra: tray,
    button: v.finished ? null : { label: mine && v.phase === 'roll' ? 'POP!' : mine ? 'Tap a pawn' : 'Wait…', enabled: mine && v.phase === 'roll', onTap: () => { sfx.play('popper'); act(ctx, { type: 'roll' }); } },
    mini: v.order.map(id => ({ id, text: `${v.pawns[id].filter(p => p >= 40).length}/4` })),
  });
}
