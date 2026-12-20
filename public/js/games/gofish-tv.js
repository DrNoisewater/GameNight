// Go Fish — TV: who asked whom, the pond, everyone's books.
import { el, put } from '../net.js';
import { ensureCardCss, cardNode } from './cards-common.js';

const css = `
.gft { display: flex; flex-direction: column; gap: 18px; height: 100%; position: relative; }
.gft-top { display: flex; align-items: baseline; gap: 14px; }
.gft-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.gft-mid { flex: 1; display: flex; align-items: center; justify-content: center; gap: 70px; }
.gft-pond { position: relative; width: 260px; height: 260px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #3f7f9a, #22506a 70%); box-shadow: inset 0 8px 30px rgba(0,0,0,.35), 0 0 0 10px rgba(0,0,0,.12); display: flex; align-items: center; justify-content: center; }
.gft-pond .pc-card { position: absolute; }
.gft-pond .n { position: absolute; bottom: -44px; left: 0; right: 0; text-align: center; color: var(--mint); font-size: 18px; }
.gft-say { max-width: 760px; display: flex; flex-direction: column; gap: 14px; }
.gft-bubble { background: var(--cream); color: var(--ink); border-radius: 26px; padding: 22px 28px; font-size: 32px; font-weight: 600; line-height: 1.25; position: relative; box-shadow: 0 12px 30px rgba(0,0,0,.3); }
.gft-bubble b { font-family: var(--serif); }
.gft-bubble.reply { align-self: flex-end; background: #22506a; color: #fff; font-family: var(--serif); font-size: 48px; font-weight: 700; padding: 16px 30px; animation: pop .35s ease .4s both; }
.gft-bubble.reply.good { background: var(--gold); color: var(--ink); }
.gft-book { align-self: flex-start; background: rgba(0,0,0,.25); border-radius: 999px; padding: 8px 18px; font-size: 20px; font-weight: 700; color: var(--gold); animation: pop .35s ease .7s both; }
.gft-ps { display: grid; gap: 12px; }
.gft-p { background: rgba(0,0,0,.2); border: 2px solid transparent; border-radius: 18px; padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.gft-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.gft-p .hd { display: flex; align-items: center; gap: 10px; }
.gft-p .nm { font-weight: 700; font-size: 19px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gft-p .ct { font-size: 14px; color: var(--mint); } .gft-p.on .ct { color: var(--ink-soft); }
.gft-books { display: flex; flex-wrap: wrap; gap: 4px; min-height: 30px; }
.gft-books span { background: var(--gold); color: var(--ink); font-weight: 800; font-size: 14px; border-radius: 6px; padding: 4px 8px; }
.gft-p.on .gft-books span { background: var(--ink); color: var(--cream); }
`;
function ensureCss() { ensureCardCss(); if (!document.getElementById('gf-tv-css')) document.head.append(el('style', { id: 'gf-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  const fresh = ev && ctx.prev && ctx.prev.seq !== v.seq;
  if (fresh) { if (ev.got) ctx.sfx.flip(); else ctx.sfx.splash(); if (ev.books?.length) setTimeout(() => ctx.sfx.chime(), 700); }
  const rn = (r) => v.rankName[r];

  let say = [];
  if (ev) {
    say.push(el('div', { class: 'gft-bubble' }, el('b', {}, name(ev.by)), `: “${name(ev.target)}, got any `, el('b', {}, rn(ev.rank)), '?”'));
    if (ev.got) say.push(el('div', { class: 'gft-bubble reply good' }, `Here’s ${ev.got}!`));
    else if (ev.lucky) say.push(el('div', { class: 'gft-bubble reply good' }, 'Go fish… caught one!'));
    else if (ev.drew === false) say.push(el('div', { class: 'gft-bubble reply' }, 'The pond is empty!'));
    else say.push(el('div', { class: 'gft-bubble reply' }, 'Go fish!'));
    if (ev.books?.length) say.push(el('div', { class: 'gft-book' }, `${name(ev.by)} made a book of ${ev.books.map(rn).join(' & ')}!`));
  } else say.push(el('div', { class: 'gft-bubble' }, el('b', {}, name(v.current)), ' goes first. Ask for a rank you hold!'));

  const n = v.order.length;
  const ps = el('div', { class: 'gft-ps', style: { gridTemplateColumns: `repeat(${Math.min(n, 6)}, minmax(0, 1fr))` } }, v.order.map(id => el('div', { class: `gft-p${id === v.current ? ' on' : ''}` },
    el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '16px', height: '16px' } }), el('span', { class: 'nm' }, name(id))),
    el('div', { class: 'ct' }, `${v.counts[id]} card${v.counts[id] === 1 ? '' : 's'} · ${v.books[id].length} book${v.books[id].length === 1 ? '' : 's'}`),
    el('div', { class: 'gft-books' }, v.books[id].map(r => el('span', {}, r)))))) ;

  put(root, el('div', { class: 'gft' },
    el('div', { class: 'gft-top' }, el('span', { class: 'eyebrow' }, 'Game Night'), el('span', { class: 'gft-title' }, 'Go Fish'),
      el('span', { class: 'muted', style: { fontSize: '18px', marginLeft: '16px' } }, v.current ? `${name(v.current)}'s turn` : ''),
      el('span', { class: 'chip', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'gft-mid' },
      el('div', { class: 'gft-pond' }, v.deck ? [cardNode(null, { w: 90, attrs: { style: { '--pc-w': '90px', transform: 'rotate(-14deg) translate(-16px, 4px)' } } }), cardNode(null, { w: 90, attrs: { style: { '--pc-w': '90px', transform: 'rotate(9deg) translate(14px, -4px)' } } }), cardNode(null, { w: 90 })] : null,
        el('div', { class: 'n' }, v.deck ? `${v.deck} in the pond` : 'The pond is empty')),
      el('div', { class: 'gft-say' }, say)),
    ps));
}
export const resultsBehind = true;
