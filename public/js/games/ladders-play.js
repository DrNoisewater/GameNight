// Ladders & Slides — phone: spin, then watch your pawn climb or slide; the Spin button waits until the TV has finished.
import { el } from '../net.js';
import { ensureCss, phoneLayout, nameOf, turnText, act, spinnerNode, sfx, playQueue, cancelTimeline, narrate, banner } from './kidsboard-common.js';
import { SEGS } from './ladders-common.js';

const CSS = `
[data-kbg=ld] .kb-pstatus { color: #fff; text-shadow: 0 3px 0 rgba(0,0,0,.22); }
[data-kbg=ld] .kb-bigbtn { background: linear-gradient(#ffb43a, #ff8a00); border: 4px solid #fff; border-radius: 999px; box-shadow: 0 8px 0 #b35c00; }
[data-kbg=ld] .kb-bigbtn:disabled { background: rgba(255,255,255,.2); border-color: rgba(255,255,255,.4); box-shadow: 0 8px 0 rgba(0,0,0,.2); color: rgba(255,255,255,.7); }
[data-kbg=ld] .kb-mini span { background: #fffbea; color: #5a3a1a; border-radius: 16px; } [data-kbg=ld] .kb-mini span.on { background: #ffd23f; border-color: #fff; } [data-kbg=ld] .kb-mini em { color: #7a5a1f; }
[data-kbg=ld] .kb-pban { border-radius: 14px; border: 4px solid #c98e4e; }
`;
export function render(app, v, ctx) { playQueue('ld-play', v, ctx, (view, before, animate) => draw(app, view, ctx, animate)); }

function draw(app, v, ctx, animate) {
  ensureCss('kb-css-ld-play', CSS);
  cancelTimeline();
  const me = ctx.pid, l = v.last, fresh = !!(animate && l);
  const mine = v.current === me && !v.finished && !fresh;
  const who = (id) => (id === me ? 'You' : nameOf(ctx, id));
  let status, sub = '', total = 0;
  if (fresh) { status = `${who(l.by)} ${l.by === me ? 'are' : 'is'} spinning...`; sub = 'Round and round...'; }
  else if (v.finished) { status = v.winner === me ? 'You won!' : `${nameOf(ctx, v.winner)} wins`; sub = 'Square 100!'; }
  else { status = turnText(v, ctx); sub = mine ? `You are on ${v.pos[me] || 'the start'}. Tap Spin!` : (v.thinking ? 'Thinking…' : `${nameOf(ctx, v.current)} is spinning`); }
  const sp = spinnerNode('ld-play', SEGS, l ? l.roll - 1 : null, v.seq, fresh, 220);
  if (fresh) {
    sfx.rattle();
    let t = 1900;
    narrate(app, [[t, `${who(l.by)} spun a ${l.roll}!`, l.bounced ? 'Too many for square 100' : `Moving to square ${l.landed}`]]);
    t += l.bounced ? 1100 : (l.landed - l.from) * 330;
    if (l.via) {
      const up = l.via === 'ladder';
      banner(app, up ? `Ladder! up to ${l.to}` : `Slide! down to ${l.to}`, up ? 'good' : 'bad', t + 100, 1500);
      narrate(app, [[t + 100, null, up ? 'Up the ladder!' : 'Whoosh! Down the slide!']]);
      t += 1700;
    } else if (l.bounced) banner(app, `Stay on ${l.from}`, 'gold', 1900, 1000);
    else banner(app, `Square ${l.landed}`, '', t, 900);
    total = Math.max(l.anim || 0, t + 1200);
  }
  phoneLayout(app, fresh ? { ...v, finished: false, current: l.by } : v, ctx, {
    cls: 'ld', title: 'Ladders & Slides', status, sub, visual: sp.node,
    button: v.finished && !fresh ? null : { label: mine ? 'Spin!' : 'Wait…', enabled: mine, onTap: () => act(ctx, { type: 'spin' }) },
    mini: v.order.map(id => ({ id, text: (fresh && l.by === id ? l.from : v.pos[id]) ? `sq ${fresh && l.by === id ? l.from : v.pos[id]}` : 'start' })),
  });
  return total;
}
