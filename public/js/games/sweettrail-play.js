// Sweet Trail — phone: draw a card, watch it flip, see where you hop. The button waits until the TV has finished.
import { el } from '../net.js';
import { ensureCss, phoneLayout, nameOf, turnText, act, sfx, playQueue, cancelTimeline, narrate, banner } from './kidsboard-common.js';
import { cardSvg, cardText, LAST } from './sweettrail-common.js';

const CSS = `[data-kbg=st] .kb-pstatus { color: #fff; text-shadow: 0 3px 0 #b52a78; }
[data-kbg=st] .kb-bigbtn { background: radial-gradient(circle at 30% 22%, #ffa6d4, #ec3d95 70%); border: 4px solid #fff; border-radius: 999px; box-shadow: 0 8px 0 #a3206a; }
[data-kbg=st] .kb-bigbtn:disabled { background: rgba(255,255,255,.2); border-color: rgba(255,255,255,.4); box-shadow: 0 8px 0 rgba(0,0,0,.2); color: rgba(255,255,255,.7); }
[data-kbg=st] .kb-mini span { background: #fff; color: #7a2c63; } [data-kbg=st] .kb-mini span.on { background: #ffd0e8; border-color: #f0449a; } [data-kbg=st] .kb-mini em { color: #b2488a; }
[data-kbg=st] .kb-pban { border-radius: 30px; }
.stp-card { animation: stpflip .8s ease-out; } @keyframes stpflip { 0% { transform: rotateY(90deg) scale(.6); opacity: 0; } 100% { transform: none; opacity: 1; } }`;

export function render(app, v, ctx) { playQueue('st-play', v, ctx, (view, before, animate) => draw(app, view, ctx, animate)); }

function draw(app, v, ctx, animate) {
  ensureCss('kb-css-st-play', CSS);
  cancelTimeline();
  const me = ctx.pid, l = v.last, fresh = !!(animate && l);
  const mine = v.current === me && !v.finished && !fresh;
  const who = (id) => (id === me ? 'You' : nameOf(ctx, id));
  let status, sub = '', total = 0;
  if (fresh) { status = `${who(l.by)} ${l.by === me ? 'draw' : 'draws'} a card...`; sub = 'Flip!'; }
  else if (v.finished) { status = v.winner === me ? 'You won!' : `${nameOf(ctx, v.winner)} wins`; sub = v.winner === me ? 'Welcome to the Treat Palace!' : 'Great hopping!'; }
  else { status = turnText(v, ctx); sub = mine ? (v.skip[me] ? '' : 'Tap to draw a card') : (v.thinking ? 'Thinking…' : 'Wait for your turn'); }
  if (fresh) {
    sfx.flip();
    narrate(app, [[800, `${who(l.by)} drew ${cardText(l.card)}`, l.card.t === 'pic' ? 'Zip straight to the picture!' : l.card.t === 'two' ? 'Hop to the 2nd square of that colour' : 'Hop to the next square of that colour']]);
    let t = 1300 + (l.landed < l.from ? 1000 : Math.min(8, Math.max(1, l.landed - l.from)) * 380);
    if (l.special?.kind === 'shortcut') { banner(app, `${l.special.name}! Zoom ahead`, 'good', t, 1400); t += 1700; }
    else if (l.special?.kind === 'sticky') { banner(app, `Stuck in the ${l.special.name}!`, 'bad', t, 1300); t += 1500; }
    else if (l.to >= LAST) banner(app, 'The Treat Palace!', 'good', t, 1500);
    else banner(app, `Square ${l.to}`, '', t, 900);
    total = Math.max(l.anim || 0, t + 1500);
  } else if (l && !v.finished) {
    const who2 = l.by === me ? 'You' : nameOf(ctx, l.by);
    if (l.special?.kind === 'sticky') sub = `${who2} stuck in the ${l.special.name}!`;
    else if (l.special?.kind === 'shortcut') sub = `${who2} zoomed down the ${l.special.name}!`;
    else if (mine) sub = 'Tap to draw a card';
  }
  const visual = el('div', { class: fresh ? 'stp-card' : '', style: { width: '100%', textAlign: 'center' } }, cardSvg(l?.card, 130), el('div', { style: { textAlign: 'center', fontWeight: '800', marginTop: '6px', height: '22px', lineHeight: '22px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, l ? cardText(l.card) : ''));
  phoneLayout(app, fresh ? { ...v, finished: false, current: l.by } : v, ctx, {
    cls: 'st', title: 'Sweet Trail', status, sub, visual,
    button: v.finished && !fresh ? null : { label: mine ? 'Draw a card!' : 'Wait…', enabled: mine, onTap: () => act(ctx, { type: 'draw' }) },
    mini: v.order.map(id => ({ id, text: v.pos[id] >= LAST ? 'Palace!' : v.skip[id] ? 'stuck' : `sq ${v.pos[id]}` })),
  });
  return total;
}
