// War — phone: one huge Flip button and a card count.
import { el, morph, sfx } from '../net.js';
import { CSS as CARD_CSS, cardNode } from './cards-common.js';

const css = CARD_CSS + `
.wp-counts { flex-shrink: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.wp-counts > div { background: var(--panel); border-radius: 18px; padding: 4px 10px; text-align: center; min-width: 0; }
.wp-counts > div.me { background: var(--cream); color: var(--ink); }
.wp-counts b { display: block; font-family: var(--serif); font-size: 38px; line-height: 1; }
.wp-counts span { display: block; font-size: 14px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wp-mid { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 180px; text-align: center; flex-shrink: 0; }
.wp-msg { font-family: var(--serif); font-size: 30px; font-weight: 700; line-height: 1.1; }
.wp-msg.war { color: #ff6a3d; animation: wpshake .35s linear infinite; font-size: 40px; }
@keyframes wpshake { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-3px) } 75% { transform: translateX(3px) } }
.wp-cards { display: flex; gap: 18px; align-items: center; justify-content: center; }
.wp-cards .who { display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 14px; font-weight: 700; }
.wp-cards .win .pc-card { box-shadow: 0 0 0 4px var(--gold), 0 0 24px rgba(230,184,92,.8); }
.wp-flip { flex: 1 1 0; min-height: 120px; max-height: 340px; margin: 0 0 8px; width: 100%; border-radius: 28px; border: 0; font-family: var(--serif); font-size: 64px; font-weight: 800; letter-spacing: 1px; background: linear-gradient(#f9cf6a, #e29b2b); color: #3a2205; box-shadow: 0 10px 0 #9a6310, 0 18px 30px rgba(0,0,0,.4); }
.wp-flip:active:not(:disabled) { transform: translateY(6px); box-shadow: 0 4px 0 #9a6310; }
.wp-flip:disabled { background: #3b4a42; color: var(--mint); box-shadow: 0 6px 0 #26332c; font-size: 30px; }
.wp-flip.war { background: linear-gradient(#ff8a5c, #e2401a); color: #fff; box-shadow: 0 10px 0 #8f2a10, 0 18px 30px rgba(0,0,0,.4); animation: wppulse .6s ease-in-out infinite alternate; }
@keyframes wppulse { to { transform: scale(1.03); } }
.wp-msg { flex-shrink: 0; }

.wp-counts > div { border-radius: 6px; border: 3px solid #2a2416; background: linear-gradient(#cdbd8b, #a89868); color: #2a2416; text-transform: uppercase; letter-spacing: 2px; box-shadow: 0 3px 0 rgba(0,0,0,.4); }
.wp-counts > div.me { background: linear-gradient(#f0dfa6, #d6c07a); outline: 3px solid var(--gold); }
.wp-msg { text-transform: uppercase; letter-spacing: 2px; }
.wp-flip { border-radius: 10px; letter-spacing: 6px; text-transform: uppercase; border: 5px solid #2a2416; background: repeating-linear-gradient(45deg, #e9cd8c 0 22px, #dcbc72 22px 44px); color: #2a2416; box-shadow: 0 10px 0 #5c4a1c, 0 18px 30px rgba(0,0,0,.4); }
.wp-flip:active:not(:disabled) { box-shadow: 0 4px 0 #5c4a1c; }
.wp-flip.war { background: repeating-linear-gradient(45deg, #e2401a 0 22px, #c2330f 22px 44px); }
.wp .pc-card.back { background: #e9dfc0; }
.wp .pc-card.back .bk { background: repeating-linear-gradient(45deg, #6b6a3a 0 8px, #5a5a30 8px 16px); box-shadow: inset 0 0 0 2px #e9cd8c; color: #e9cd8c; }
`;
function ensureCss() { if (!document.getElementById('war-play-css')) document.head.append(el('style', { id: 'war-play-css' }, css)); }
let lastRev = -1;

export function render(app, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'War'),
    v.quick && v.endsAt && !v.finished ? el('span', { class: 'muted', style: { fontSize: '13px' } }, 'Time left ', el('b', { 'data-ends': v.endsAt }, '5:00')) : el('span', { class: 'muted', style: { fontSize: '13px' } }, 'Full game'));
  const [a, b] = v.order;
  if (!v.order.includes(me)) {
    morph(app, header, el('div', { class: 'spect' }, "You're watching this game. Follow along on the TV."));
    return;
  }
  const you = me, them = a === me ? b : a;
  const counts = el('div', { class: 'wp-counts' },
    el('div', { class: 'me' }, el('span', {}, 'You'), el('b', {}, v.counts[you])),
    el('div', {}, el('span', {}, name(them)), el('b', {}, v.counts[them])));

  if (v.finished) {
    const tie = !v.winner, won = v.winner === me;
    morph(app, header,
      el('div', {}, el('h1', {}, tie ? 'It’s a tie!' : won ? 'You win!' : `${name(v.winner)} wins`), el('div', { class: 'sub' }, v.resultNote || '')),
      counts,
      el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'war', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
      el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games'));
    return;
  }

  const r = v.reveal;
  let mid;
  if (r) {
    const won = r.winner === me, tie = !r.winner;
    if (v.rev !== lastRev) { lastRev = v.rev; sfx.flip(); try { navigator.vibrate?.(tie ? [60, 40, 60] : won ? 80 : 30); } catch {} }
    mid = el('div', { class: 'wp-mid' },
      el('div', { class: 'wp-cards' }, [you, them].map(id => el('div', { class: `who${r.winner === id ? ' win' : ''}` }, cardNode(r.cards[id], { w: window.innerWidth >= 700 ? 170 : 100 }), id === you ? 'You' : name(id)))),
      el('div', { class: 'wp-msg' }, tie ? 'Same card! WAR!' : won ? 'You win these!' : `${name(them)} wins these`));
  } else {
    const warOn = v.wars > 0;
    const potN = v.potCount[a] + v.potCount[b];
    mid = el('div', { class: 'wp-mid' },
      warOn ? el('div', { class: 'wp-msg war' }, 'WAR!') : null,
      el('div', { class: 'wp-msg', style: warOn ? { fontSize: '22px' } : {} }, v.flipped[you] ? `Waiting for ${name(them)}…` : warOn ? `${potN} cards are in the pot. Flip to win them all!` : 'Tap Flip!'));
  }

  const flipBtn = el('button', { class: `wp-flip${v.wars > 0 && v.canFlip ? ' war' : ''}`, disabled: !v.canFlip, onclick: () => { sfx.flip(); ctx.act({ type: 'flip' }).catch(() => {}); } },
    v.canFlip ? (v.wars > 0 ? 'FLIP FOR WAR!' : 'FLIP!') : r ? 'Look at the TV!' : 'Waiting…');
  morph(app, el('div', { class: 'onescreen wp' }, header, counts, mid, flipBtn));
}
