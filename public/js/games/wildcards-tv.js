// Wild Cards — TV table: discard pile, colour, direction, every player's hand size.
import { el, put } from '../net.js';
import { CSS, cardNode, HEX, NAME, label } from './wildcards-common.js';

const css = CSS + `
.wct { display: flex; flex-direction: column; height: 100%; gap: 16px; position: relative; }
.wct-top { display: flex; align-items: baseline; gap: 14px; }
.wct-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.wct-table { flex: 1; display: flex; align-items: center; justify-content: center; gap: 90px; position: relative; }
@keyframes wcspin { to { transform: rotate(360deg); } }
.wct-band { position: relative; height: 56px; border-radius: 28px; background: rgba(20,15,10,.55); border: 2px solid rgba(246,238,220,.14); overflow: hidden; flex-shrink: 0; }
.wct-flow { position: absolute; inset: 0; transition: transform .6s cubic-bezier(.5,0,.2,1); }
.wct-flow.ccw { transform: scaleX(-1); }
.wct-flow i { position: absolute; inset: 0; background: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='56' viewBox='0 0 64 56'><path d='M20 12L40 28L20 44' fill='none' stroke='%23e6b85c' stroke-width='7' stroke-linecap='round' stroke-linejoin='round'/></svg>") repeat-x 0 0; opacity: .75; animation: wcflow 1.6s linear infinite; }
@keyframes wcflow { to { background-position: 64px 0; } }
.wct-band span { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); background: #1b140e; border: 2px solid var(--gold); color: var(--cream); font-weight: 800; font-size: 20px; letter-spacing: 2px; padding: 4px 22px; border-radius: 999px; white-space: nowrap; }
.wct-pile { position: relative; width: 210px; height: 315px; }
.wct-pile .wc-card { position: absolute; left: 0; top: 0; }
.wct-glow { position: absolute; inset: -34px; border-radius: 44px; border: 14px solid #fff; box-shadow: 0 0 0 4px rgba(0,0,0,.5), inset 0 0 0 4px rgba(0,0,0,.35); transition: border-color .4s; }
.wct-top-card { animation: wcland .45s cubic-bezier(.2,1.3,.4,1); }
@keyframes wcland { from { transform: translateY(-140px) rotate(-30deg) scale(1.2); opacity: 0; } }
.wct-deck { position: relative; width: 150px; height: 225px; }
.wct-deck .wc-card { position: absolute; }
.wct-deck .n { position: absolute; bottom: -40px; left: 0; right: 0; text-align: center; color: var(--cream); font-size: 20px; font-weight: 700; }
.wct-color { position: absolute; bottom: -52px; background: #1b140e; padding: 4px 14px; border-radius: 999px; border: 1px solid rgba(246,238,220,.25); left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 18px; white-space: nowrap; }
.wct-color i { width: 18px; height: 18px; border-radius: 50%; }
.wct-players { display: grid; gap: 12px; }
.wct-p { position: relative; background: var(--panel); border: 2px solid transparent; border-radius: 18px; padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.wct-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.wct-p.next::after { content: 'NEXT'; position: absolute; top: -10px; right: 12px; background: var(--deep); color: var(--gold); font-size: 11px; font-weight: 800; letter-spacing: 1.5px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--gold); }
.wct-p .hd { display: flex; align-items: center; gap: 10px; }
.wct-p .nm { font-weight: 700; font-size: 19px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wct-p .ct { font-family: var(--serif); font-weight: 700; font-size: 26px; }
.wct-fan { display: flex; height: 52px; }
.wct-fan .wc-card { margin-right: -24px; box-shadow: 0 2px 6px rgba(0,0,0,.3); }
.wct-p .uno { position: absolute; inset: -4px; border-radius: 20px; box-shadow: 0 0 0 4px #e2553a; animation: wcpulse .6s ease-in-out infinite alternate; pointer-events: none; }
@keyframes wcpulse { to { box-shadow: 0 0 0 8px #e2553a55; } }
.wct-flash { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); z-index: 6; pointer-events: none; font-family: var(--serif); font-weight: 700; font-size: 120px; white-space: nowrap; background: rgba(20,15,10,.88); padding: 14px 44px 18px; border-radius: 28px; border: 3px solid currentColor; animation: wcflash 1.5s ease forwards; text-align: center; line-height: 1; }
.wct-flash small { display: block; font-size: 34px; margin-top: 8px; color: var(--cream); }
@keyframes wcflash { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 15% { transform: translate(-50%, -50%) scale(1.1); opacity: 1 } 75% { opacity: 1 } 100% { opacity: 0 } }
.wct-banner { text-align: center; font-size: 22px; color: var(--mint); min-height: 30px; }
.wct-banner b { color: var(--cream); }

.wct::before { content: ''; position: absolute; inset: -40px; z-index: 0; pointer-events: none; background: radial-gradient(circle at 0 0, rgba(214,47,58,.35), transparent 38%), radial-gradient(circle at 100% 0, rgba(36,103,214,.35), transparent 38%), radial-gradient(circle at 0 100%, rgba(31,157,85,.3), transparent 38%), radial-gradient(circle at 100% 100%, rgba(242,184,28,.3), transparent 38%); }
.wct > * { position: relative; z-index: 1; }
.wct > .wct-flash { position: absolute; }
.wct-title { letter-spacing: 1px; background: linear-gradient(90deg, #ff5a63, #ffd23c, #3fd27f, #4a8dff); -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-fill-color: transparent; }
.wct-band { background: #000; border: 3px solid #fff; height: 52px; }
.wct-band span { background: #fff; color: #111; border: 0; font-family: var(--serif); }
.wct-p { background: #15121c; border: 3px solid #3a3446; border-radius: 22px; }
.wct-p.on { background: #fff; color: #111; border-color: var(--gold); box-shadow: 0 0 0 4px rgba(255,220,60,.4); }
.wct-p.next::after { background: #111; color: #fff; border-color: #fff; }
.wct-color { background: #000; border: 2px solid #fff; font-family: var(--serif); letter-spacing: 1px; font-size: 22px; }
.wct-color i { border: 2px solid #fff; width: 22px; height: 22px; }
.wct-flash { background: #000; border: 6px solid currentColor; border-radius: 40px; transform-origin: center; }
.wct-banner { font-size: 24px; color: #fff; }
`;
function ensureCss() { if (!document.getElementById('wc-tv-css')) document.head.append(el('style', { id: 'wc-tv-css' }, css)); }

let prevDir = null;
export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  const fresh = ev && ctx.prev && ctx.prev.seq !== v.seq;
  let flash = null;
  if (fresh) {
    if (ev.kind === 'play') {
      ctx.sfx.flip();
      const c = ev.card;
      const col = ev.color ? HEX[ev.color] : '#fffaf0';
      if (ev.win) { flash = [`${name(ev.pid)} wins!`, '#e6b85c', 'Out of cards']; }
      else if (c.v === 's') flash = ['SKIP!', HEX[c.c], `${name(v.order[(v.order.indexOf(ev.pid) + v.dir + v.order.length) % v.order.length])} misses a turn`];
      else if (c.v === 'r') flash = ['REVERSE!', HEX[c.c], v.dir === 1 ? 'Back to clockwise' : 'Now going the other way'];
      else if (c.v === 'd2') flash = ['+2', HEX[c.c], null];
      else if (c.v === 'w4') flash = ['+4', col, ev.color ? `Colour is now ${NAME[ev.color]}` : 'Choosing a colour…'];
      else if (c.v === 'w') flash = ev.color ? ['WILD', col, `Colour is now ${NAME[ev.color]}`] : null;
    } else if (ev.kind === 'penalty') { if (ev.played) ctx.sfx.flip(); flash = [`+${ev.n}`, '#e2553a', `${name(ev.pid)} draws ${ev.n}`]; ctx.sfx.rattle(); }
    else if (ev.kind === 'call') { flash = ['LAST CARD!', '#e6b85c', name(ev.pid)]; ctx.sfx.chime(); }
    else if (ev.kind === 'caught') { flash = ['CAUGHT!', '#e2553a', `${name(ev.by)} caught ${name(ev.pid)} · +2 cards`]; ctx.sfx.chime(false); }
    else if (ev.kind === 'draw') ctx.sfx.flip();
  }

  const top = v.top;
  const under = (v.under || []).map((c, i) => cardNode(c, { w: 210, attrs: { style: { '--wc-w': '210px', transform: `rotate(${(i - 1.5) * 9 + (c.id % 7) - 3}deg) translate(${(c.id % 5) * 3 - 6}px, ${(c.id % 3) * 3}px)` } } }));
  const topNode = cardNode(top, { w: 210, cls: fresh && (ev.kind === 'play' || (ev.kind === 'penalty' && ev.played)) ? 'wct-top-card' : '', attrs: { style: { '--wc-w': '210px', transform: `rotate(${(top.id % 9) - 4}deg)` } } });

  const cur = v.current;
  const nextId = cur ? v.order[(v.order.indexOf(cur) + v.dir + v.order.length) % v.order.length] : null;
  const n = v.order.length;
  const players = el('div', { class: 'wct-players', style: { gridTemplateColumns: `repeat(${Math.min(n, 4)}, minmax(0, 1fr))` } }, v.order.map(id => {
    const c = v.counts[id];
    return el('div', { class: `wct-p${id === cur ? ' on' : ''}${id === nextId && n > 2 ? ' next' : ''}` },
      v.lastCall?.pid === id ? el('span', { class: 'uno' }) : null,
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '16px', height: '16px' } }),
        el('span', { class: 'nm' }, name(id)), el('span', { class: 'ct' }, c)),
      el('div', { class: 'wct-fan' }, Array.from({ length: Math.min(c, 14) }, () => cardNode(null, { w: 34 }))));
  }));

  let banner;
  if (v.finished) banner = el('span', {}, el('b', {}, name(v.winner)), ' played their last card!');
  else if (v.phase === 'color') banner = el('span', {}, el('b', {}, name(cur)), ' is choosing a colour…');
  else if (v.pending) banner = el('span', {}, el('b', {}, name(cur)), ` must stack or draw ${v.pending}`);
  else banner = el('span', {}, el('b', {}, name(cur)), "'s turn");

  const old = prevDir === null ? v.dir : prevDir;
  prevDir = v.dir;
  const flow = el('div', { class: `wct-flow${old === -1 ? ' ccw' : ''}` }, el('i'));
  if (old !== v.dir) requestAnimationFrame(() => requestAnimationFrame(() => flow.classList.toggle('ccw', v.dir === -1)));
  const band = el('div', { class: 'wct-band' }, flow, el('span', {}, v.dir === 1 ? 'PLAY DIRECTION  \u2192' : '\u2190  PLAY DIRECTION'));

  put(root, el('div', { class: 'wct' },
    el('div', { class: 'wct-top' }, el('span', { class: 'wct-title' }, 'Wild Cards'),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'wct-banner' }, banner),
    el('div', { class: 'wct-table' },
      el('div', { class: 'wct-deck' }, cardNode(null, { w: 150, attrs: { style: { '--wc-w': '150px', transform: 'translate(-6px, -6px)' } } }), cardNode(null, { w: 150, attrs: { style: { '--wc-w': '150px', transform: 'translate(-3px, -3px)' } } }), cardNode(null, { w: 150 }),
        el('div', { class: 'n' }, `${v.deck} to draw`)),
      el('div', { class: 'wct-pile' },
        el('div', { class: 'wct-glow', style: { borderColor: HEX[v.color] || '#fff' } }),
        under, topNode,
        el('div', { class: 'wct-color' }, el('i', { style: { background: HEX[v.color] } }), `${NAME[v.color] || ''}`))),
    band,
    players,
    flash ? el('div', { class: 'wct-flash', style: { color: flash[1] } }, flash[0], flash[2] ? el('small', {}, flash[2]) : null) : null));
}
