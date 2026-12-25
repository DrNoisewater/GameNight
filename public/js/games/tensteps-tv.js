// Ten Steps — TV: everyone's step, the laid groups, deck and discard.
import { el, morph } from '../net.js';
import { ensureCss } from './rummy-common.js';
import { CSS as TSCSS, tsCard, groupNode, groupTitle, NAME, stairs } from './tensteps-common.js';

const CSS = TSCSS + `
.tt { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.tt-top { display: flex; align-items: baseline; gap: 14px; }
.tt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.tt-row { flex: 1; display: flex; gap: 22px; min-height: 0; }
.tt-ps { width: 410px; display: flex; flex-direction: column; gap: 10px; }
.tt-p { flex: 1; min-height: 0; background: var(--panel); border: 3px solid transparent; border-radius: 18px; padding: 8px 16px; display: flex; flex-direction: column; justify-content: center; gap: 3px; }
.tt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.tt-p .hd { display: flex; align-items: center; gap: 10px; font-size: 25px; font-weight: 700; }
.tt-p .hd .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tt-p .hd .sc { font-family: var(--serif); font-size: 28px; }
.tt-p .st { font-size: 17px; color: var(--mint); } .tt-p.on .st { color: var(--ink-soft); }
.tt-p .st b { color: var(--gold); } .tt-p.on .st b { color: var(--gold-deep); }
.tt-p .lay { font-size: 15px; font-weight: 800; color: var(--ink); background: var(--mint); border-radius: 999px; padding: 1px 10px; }
.tt-p .sk { font-size: 15px; font-weight: 800; background: #c4442a; color: #fff; border-radius: 999px; padding: 1px 10px; }
.tt-main { flex: 1; display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.tt-mid { display: flex; gap: 26px; align-items: center; }
.tt-pile { display: flex; flex-direction: column; align-items: center; gap: 8px; font-size: 18px; font-weight: 700; color: var(--mint); }
.tt-say { flex: 1; background: var(--cream); color: var(--ink); border-radius: 22px; padding: 14px 24px; font-size: 28px; font-weight: 600; line-height: 1.25; }
.tt-say b { font-family: var(--serif); }
.tt-goal { margin-top: 4px; font-size: 20px; color: var(--mint); }
.tt-table { flex: 1; min-height: 0; background: rgba(0,0,0,.18); border-radius: 18px; padding: 14px 18px; display: flex; flex-wrap: wrap; gap: 12px 16px; align-content: flex-start; overflow: hidden; }
.tt-table .lbl { font-size: 15px; color: var(--mint); margin-bottom: 2px; white-space: nowrap; }
.tt-table .empty { margin: auto; font-size: 26px; color: var(--mint); opacity: .8; }
.tt-rv { display: flex; flex-direction: column; gap: 10px; }
.tt-rvr { display: flex; align-items: center; gap: 16px; background: var(--panel); border-radius: 16px; padding: 8px 18px; }
.tt-rvr .nm { width: 220px; font-size: 24px; font-weight: 700; }
.tt-rvr .pt { font-family: var(--serif); font-size: 30px; font-weight: 800; color: var(--gold); width: 110px; }
.tt-rvr .cs { display: flex; flex: 1; }
.tt-rvr .cs .ts-card + .ts-card { margin-left: -22px; }
.tt-title { color: #ffb27a; text-shadow: 0 3px 0 #1a0b3a, 0 5px 0 rgba(0,0,0,.3); letter-spacing: .02em; }
.tt-title::before { content: ''; display: inline-block; width: 38px; height: 32px; margin-right: 12px; background: #ff985c; clip-path: polygon(0 100%, 0 75%, 25% 75%, 25% 50%, 50% 50%, 50% 25%, 75% 25%, 75% 0, 100% 0, 100% 100%); }
.tt-p { background: linear-gradient(#4a2a8a, #321a66); border: 3px solid #1a0b3a; border-radius: 18px; box-shadow: 0 5px 0 #130829, inset 0 0 0 2px rgba(255,255,255,.12); justify-content: space-between; padding: 8px 14px 6px; gap: 2px; }
.tt-p.on { background: linear-gradient(#ffc080, #ff8f45); color: #2a0c00; border-color: #fff1d6; box-shadow: 0 0 0 4px rgba(255,152,92,.5), 0 5px 0 #130829; }
.tt-p .hd { font-family: var(--serif); font-weight: 400; } .tt-p .hd .sc { font-size: 32px; }
.tt-p.on .st { color: #5a2a08; } .tt-p.on .stairs i { background: rgba(60,20,0,.18); }
.tt-p.on .ts-stairs i { background: rgba(60,20,0,.18); } .tt-p.on .ts-stairs i.d { background: linear-gradient(#6a2fb8, #4a1f90); box-shadow: inset 0 2px 0 rgba(255,255,255,.3); }
.tt-p .lay { background: #ffd04a; } .tt-p .sk { background: #e0336a; }
.tt-say { border: 4px solid #1a0b3a; border-radius: 26px; background: #fff3dc; box-shadow: 0 5px 0 #130829; font-family: var(--serif); font-weight: 400; }
.tt-say b { color: #c4561c; }
.tt-table { background: repeating-linear-gradient(45deg, rgba(255,255,255,.035) 0 14px, transparent 14px 28px), #2a1658; border: 4px solid #1a0b3a; box-shadow: inset 0 0 0 3px rgba(255,152,92,.35), 0 5px 0 #130829; border-radius: 22px; }
.tt-table .lbl { font-family: var(--serif); letter-spacing: .03em; color: #ffcfa8; font-size: 17px; }
.tt-rvr { background: linear-gradient(#4a2a8a, #321a66); border: 3px solid #1a0b3a; box-shadow: 0 4px 0 #130829; }
.tt-rvr .nm, .tt-rvr .pt { font-family: var(--serif); font-weight: 400; } .tt-rvr .pt { color: #ffb27a; font-size: 34px; }
.tt-pile { font-family: var(--serif); font-weight: 400; color: #ffcfa8; letter-spacing: .03em; font-size: 20px; }
`;

export function render(root, v, ctx) {
  ensureCss('ts-tv-css', CSS);
  const P = ctx.players, name = (id) => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  if (ev && ctx.prev && ctx.prev.seq !== v.seq) {
    if (ev.kind === 'laydown' || ev.kind === 'out') ctx.sfx.chime();
    else if (ev.kind === 'discard' && ev.target) ctx.sfx.splash();
    else ctx.sfx.flip();
  }
  const head = el('div', { class: 'tt-top' }, el('span', { class: 'tt-title' }, 'Ten Steps'),
    el('span', { class: 'muted', style: { fontSize: '20px', marginLeft: '12px' } }, `Hand ${v.handNo}${v.current ? ` · ${name(v.current)}'s turn` : ''}`),
    el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause'));
  const players = el('div', { class: 'tt-ps' }, v.order.map(id => el('div', { class: `tt-p${id === v.current ? ' on' : ''}` },
    el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '18px', height: '18px', flexShrink: 0 } }), el('span', { class: 'nm' }, name(id)), el('span', { class: 'sc' }, String(v.scores[id]))),
    stairs(v.stepNo[id], { h: 34, color: P.get(id)?.color }),
    el('div', { class: 'st' }, el('b', {}, `Step ${Math.min(10, v.stepNo[id])}`), ` · ${v.phaseText[Math.min(9, v.stepNo[id] - 1)]}`),
    el("div", { class: "st" }, `${v.counts[id]} card${v.counts[id] === 1 ? "" : "s"} `, v.laid[id] ? el('span', { class: 'lay' }, 'laid down') : null, ' ', v.skipped[id] ? el('span', { class: 'sk' }, 'skipped') : null))));

  if (v.phase === 'scored' && v.result) {
    const res = v.result;
    morph(root, el('div', { class: 'tt' }, head, el('div', { class: 'tt-row' }, players, el('div', { class: 'tt-main' },
      el('div', { class: 'tt-say', style: { flex: '0 0 auto' } }, el('b', {}, name(res.out)), ' went out!', v.nextAt ? [' Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's'] : null),
      el('div', { class: 'tt-rv', style: { flex: 1, justifyContent: 'center' } }, v.order.map(id => el('div', { class: 'tt-rvr' }, el('span', { class: 'nm' }, name(id)),
        el('span', { class: 'pt' }, `+${res.pts[id]}`), el('div', { class: 'cs' }, res.hands[id].map(c => tsCard(c, { w: 50 }))),
        el('span', { class: 'st', style: { color: 'var(--mint)', fontSize: '18px' } }, res.advanced[id] ? 'moves up' : 'stays'))))))));
    return;
  }
  let say;
  if (!ev || ev.kind === 'deal') say = [el('b', {}, name(v.current)), ' goes first.'];
  else if (ev.kind === 'draw') say = [el('b', {}, name(ev.by)), ev.from === 'discard' ? ' takes the top discard.' : ' draws from the deck.'];
  else if (ev.kind === 'laydown') say = [el('b', {}, name(ev.by)), ' lays down their step!'];
  else if (ev.kind === 'hit') say = [el('b', {}, name(ev.by)), ' hits a group.'];
  else if (ev.kind === 'skipped') say = [el('b', {}, name(ev.who)), ' misses a turn.'];
  else if (ev.kind === 'discard') say = ev.target ? [el('b', {}, name(ev.by)), ' plays a skip on ', el('b', {}, name(ev.target)), '!'] : [el('b', {}, name(ev.by)), ' discards.'];
  else say = '';
  const top = v.discardTop;
  const mid = el('div', { class: 'tt-mid' },
    el('div', { class: 'tt-pile' }, tsCard({ c: 'b', v: 0 }, { w: 84 }), `Deck · ${v.deck}`),
    el('div', { class: 'tt-pile' }, top ? tsCard(top, { w: 84 }) : el('div', { style: { width: '84px', height: '118px' } }), 'Discard'),
    el('div', { class: 'tt-say' }, say));
  const table = el('div', { class: 'tt-table' }, v.table.length ? v.table.map(g => el('div', {}, el('div', { class: 'lbl' }, `${name(g.owner)} · ${groupTitle(g)}`), groupNode(g, { w: 54, ov: 28 }))) : el('div', { class: 'empty' }, 'Laid-down groups appear here'));
  morph(root, el('div', { class: 'tt' }, head, el('div', { class: 'tt-row' }, players, el('div', { class: 'tt-main' }, mid, table))));
}
export const resultsBehind = true;
void NAME;
