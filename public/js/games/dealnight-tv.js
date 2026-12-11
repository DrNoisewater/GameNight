// Deal Night — TV: every player's table, bank totals, the action announced big, and the reaction wait.
import { el, put } from '../net.js';
import { CSS, setTile, describe, waiting } from './dealnight-common.js';

const css = CSS + `
.dnt { display: flex; flex-direction: column; gap: 14px; height: 100%; }
.dnt-top { display: flex; align-items: center; gap: 16px; }
.dnt-title { font-family: var(--serif); font-size: 36px; font-weight: 700; }
.dnt-plays { display: inline-flex; gap: 6px; align-items: center; font-size: 18px; color: var(--mint); }
.dnt-plays i { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--gold); }
.dnt-plays i.on { background: var(--gold); }
.dnt-say { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 14px 28px; min-height: 120px; display: flex; flex-direction: column; justify-content: center; box-shadow: 0 10px 26px rgba(0,0,0,.3); animation: pop .35s ease; }
.dnt-say .big { font-family: var(--serif); font-size: 42px; font-weight: 700; line-height: 1.1; }
.dnt-say .sm { font-size: 20px; color: var(--ink-soft); margin-top: 2px; }
.dnt-say.alert { background: var(--gold); }
.dnt-wait { display: flex; align-items: center; gap: 14px; font-size: 24px; font-weight: 700; margin-top: 6px; color: #7a1d18; }
.dnt-wait .t { min-width: 56px; text-align: center; font-family: var(--serif); font-size: 28px; background: #7a1d18; color: #fff; border-radius: 999px; padding: 0 12px; }
.dnt-wait .dot { width: 16px; height: 16px; border-radius: 50%; background: #c4442a; animation: dnpulse 1s ease-in-out infinite; }
@keyframes dnpulse { 50% { transform: scale(1.5); opacity: .5; } }
.dnt-grid { flex: 1; display: grid; gap: 14px; min-height: 0; }
.dnt-p { background: var(--panel); border: 3px solid transparent; border-radius: 20px; padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; min-width: 0; min-height: 0; overflow: hidden; }
.dnt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.dnt-p.hot { border-color: #e4574a; box-shadow: 0 0 0 4px rgba(228,87,74,.35); }
.dnt-p .hd { display: flex; align-items: center; gap: 12px; }
.dnt-p .nm { font-weight: 800; font-size: 26px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dnt-p .badge { font-size: 18px; font-weight: 700; border-radius: 999px; padding: 4px 12px; background: rgba(255,255,255,.1); white-space: nowrap; }
.dnt-p.on .badge { background: rgba(0,0,0,.08); }
.dnt-p .badge.bank { background: var(--gold); color: var(--ink); font-size: 22px; }
.dnt-p .badge.goal { font-family: var(--serif); }
.dnt-sets { display: flex; flex-wrap: wrap; gap: 10px; align-content: flex-start; }
.dnt-empty { color: var(--mint); opacity: .7; font-size: 18px; }
.dnt-p.on .dnt-empty { color: var(--ink-soft); }
`;
function ensureCss() { if (!document.getElementById('dn-tv-css')) document.head.append(el('style', { id: 'dn-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, m = v.meta;
  const name = id => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  if (ev && ctx.prev && ctx.prev.seq !== v.seq) {
    const k = ev.kind;
    if (k === 'nope' || k === 'blocked') ctx.sfx.splash(); else if (k === 'win' || k === 'tookover') ctx.sfx.chime(); else if (k === 'paid' && ev.paid) ctx.sfx.tick(); else ctx.sfx.flip();
  }
  const say = describe(ev, name, m, null);
  const wait = waiting(v.pend, name, m, null);
  const n = v.order.length;
  const cols = n <= 2 ? 1 : n <= 4 ? 2 : 3;

  const panels = v.order.map(id => {
    const sets = v.table[id];
    const scale = n <= 2 ? 2.2 : n <= 4 ? 1.7 : 1.4;
    const hot = v.pend && ((v.pend.stage === 'pay' && v.pend.cur === id) || (v.pend.stage === 'react' && v.pend.resp === id));
    return el('div', { class: `dnt-p${id === v.current ? ' on' : ''}${hot ? ' hot' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '20px', height: '20px' } }), el('span', { class: 'nm' }, name(id)),
        el('span', { class: 'badge goal' }, `${v.full[id]}/${m.win} sets`),
        el('span', { class: 'badge' }, `${v.counts[id]} in hand`),
        el('span', { class: 'badge bank' }, `Bank ${v.bankTotal[id]}M`)),
      el('div', { class: 'dnt-sets' }, sets.length ? sets.map(s => setTile(s, m, { scale })) : el('span', { class: 'dnt-empty' }, 'No properties yet')));
  });

  const sayCls = `dnt-say${v.pend ? ' alert' : ''}`;
  put(root, el('div', { class: 'dnt' },
    el('div', { class: 'dnt-top' }, el('span', { class: 'dnt-title' }, 'Deal Night'),
      v.current ? el('span', { class: 'muted', style: { fontSize: '20px' } }, `${name(v.current)}'s turn`) : null,
      v.current ? el('span', { class: 'dnt-plays' }, Array.from({ length: v.maxPlays }, (_, i) => el('i', { class: i < v.plays ? 'on' : '' })), `${v.plays}/${v.maxPlays} played`) : null,
      el('span', { class: 'muted', style: { fontSize: '17px', marginLeft: 'auto' } }, `Deck ${v.deck} · Discard ${v.discard}`),
      el('span', { class: 'chip keyhint' }, 'Esc / Start to pause')),
    el('div', { class: sayCls }, el('div', { class: 'big' }, say ? say.big : 'Deal Night'), say && say.small ? el('div', { class: 'sm' }, say.small) : null,
      wait ? el('div', { class: 'dnt-wait' }, el('span', { class: 'dot' }), el('span', {}, wait.text), wait.ends ? el('span', { class: 't', 'data-ends': wait.ends, 'data-fmt': 's' }, '') : null) : null),
    el('div', { class: 'dnt-grid', style: { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridAutoRows: '1fr' } }, panels)));
}
export const resultsBehind = true;
