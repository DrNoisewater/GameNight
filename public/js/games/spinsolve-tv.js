// Spin & Solve — TV: the wheel, the board, and everyone's cash.
import { el, morph } from '../net.js';
import { CSS, boardNode, usedNode, wheelNode, animateWheel, money, wedgeLabel, message } from './spinsolve-common.js';

const css = CSS + `
.sst { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.sst-top { display: flex; align-items: baseline; gap: 14px; }
.sst-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.sst-mid { flex: 1; display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.6fr); gap: 36px; align-items: center; min-height: 0; }
.sst-wheel { width: min(100%, 52vh); aspect-ratio: 1; margin: 0 auto; --ss-pw: 22px; }
.sst-right { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.sst-right .ss-cat { font-size: 30px; color: var(--gold); }
.sst-right { --ss-font: clamp(18px, 3.2vw, 46px); }
.sst-say { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 8px 24px; font-size: 28px; line-height: 1.2; font-weight: 600; text-align: center; height: 112px; box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column; justify-content: center; box-shadow: 0 10px 26px rgba(0,0,0,.3); }
.sst-say b { font-family: var(--serif); }
.sst-say.big { background: var(--gold); font-size: 34px; }
.sst-say .then { display: block; font-size: 20px; font-weight: 500; margin-top: 4px; opacity: .8; }
.sst-right .ss-board { width: min(100%, 86vh); margin: 0 auto; box-sizing: border-box; }
.sst-say.bad { background: #2b2118; color: var(--cream); }
.sst-ps { display: grid; gap: 12px; }
.sst-p { background: rgba(0,0,0,.2); border: 2px solid transparent; border-radius: 18px; padding: 10px 16px; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.sst-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.sst-p .hd { display: flex; align-items: center; gap: 10px; }
.sst-p .nm { font-weight: 700; font-size: 19px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sst-p .rb { font-family: var(--serif); font-size: 30px; font-weight: 800; }
.sst-p .tt { font-size: 14px; color: var(--mint); } .sst-p.on .tt { color: var(--ink-soft); }
.sst-title { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; letter-spacing: 3px; text-transform: uppercase; color: #ffe9a0; text-shadow: 0 3px 0 #8a1c2a; }
.sst-say { background: linear-gradient(#fff, #e3e9f8); color: #0b1f6e; border: 3px solid #e6b85c; border-radius: 14px; }
.sst-say.big { background: linear-gradient(#ffe9a0, #e6b85c); }
.sst-p { background: linear-gradient(#0d2a8c, #08195a); border: 2px solid #e6b85c; border-radius: 12px; }
.sst-p .rb { font-family: 'Anton', var(--serif), sans-serif; font-weight: 400; color: #ffe9a0; letter-spacing: 1px; }
.sst-p.on { background: linear-gradient(#ffe9a0, #e6b85c); border-color: #fff; color: #08195a; }
.sst-p.on .rb { color: #08195a; }
`;
function ensureCss() { if (!document.getElementById('ss-tv-css')) document.head.append(el('style', { id: 'ss-tv-css' }, css)); }

let lastEvSeq = null;
export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  if (v.lastEvent && v.lastEvent.seq !== lastEvSeq) {
    if (lastEvSeq !== null) { const k = v.lastEvent.kind; if (k === 'bust') ctx.sfx.boom(); else if (k === 'solved' || (k === 'letter' && v.lastEvent.n)) ctx.sfx.chime(); else if (k === 'vowel' && v.lastEvent.n) ctx.sfx.flip(); }
    lastEvSeq = v.lastEvent.seq;
  }
  const msg = message(v, name);
  const n = v.order.length;
  const ps = el('div', { class: 'sst-ps', style: { gridTemplateColumns: `repeat(${Math.min(n, 6)}, minmax(0, 1fr))` } }, v.order.map(id => el('div', { class: `sst-p${id === v.turnOf ? ' on' : ''}` },
    el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '16px', height: '16px' } }), el('span', { class: 'nm' }, name(id))),
    el('div', { class: 'rb' }, money(v.bank[id])),
    el('div', { class: 'tt' }, `Banked ${money(v.total[id])}`))));

  morph(root, el('div', { class: 'sst' },
    el('div', { class: 'sst-top' }, el('span', { class: 'eyebrow' }, 'Game Night'), el('span', { class: 'sst-title' }, 'Spin & Solve'),
      el('span', { class: 'muted', style: { fontSize: '18px', marginLeft: '16px' } }, `Round ${v.round} of ${v.rounds}${v.wedge ? ` · playing for ${wedgeLabel(v.wedge)}` : ''}`),
      el('span', { class: 'chip', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'sst-mid' },
      el('div', { class: 'ss-wheelwrap sst-wheel' }, el('div', { class: 'ss-pointer' }), wheelNode(v.wedges, 'ss-tv-wheel')),
      el('div', { class: 'sst-right' },
        el('div', { class: 'ss-cat' }, v.category),
        boardNode(v),
        el('div', { class: `sst-say${msg[0].c ? ' ' + msg[0].c : ''}` }, el('div', {}, msg[0].t), msg[1] ? el('span', { class: 'then' }, msg[1].t) : null),
        usedNode(v))),
    ps));
  animateWheel('ss-tv-wheel', v.spin, ctx.now, () => ctx.sfx.tick());
}
export const resultsBehind = true;
