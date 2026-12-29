// Sea Battle — TV: both oceans, shot announcements.
import { el, morph } from '../net.js';
import { CSS, board, fleetStatus, coord } from './seabattle-common.js';

const css = CSS + `
.sbt { display: flex; flex-direction: column; gap: 12px; height: 100%; padding-bottom: 12px; box-sizing: border-box; }
.sbt-top { display: flex; align-items: baseline; gap: 14px; }
.sbt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.sbt-banner { font-family: var(--serif); font-size: 34px; font-weight: 700; text-align: center; min-height: 44px; line-height: 44px; }
.sbt-seas { display: flex; gap: 40px; justify-content: center; flex: 1; }
.sbt-sea { width: 590px; align-self: flex-start; display: flex; flex-direction: column; gap: 10px; padding: 14px 16px; border-radius: 24px; background: rgba(2,24,18,.7); border: 3px solid rgba(90,255,200,.25); transition: border-color .3s; --sb-lfs: 20px; --sb-pip: 16px; --sb-ffs: 18px; --sb-gap: 4px; }
.sbt-sea.aim { border-color: var(--gold); background: rgba(2,24,18,.85); }
.sbt-sea .hd { color: #5affc8; letter-spacing: 2px; text-transform: uppercase; text-shadow: 0 0 8px rgba(90,255,200,.45); }
.sbt-title { letter-spacing: 4px; color: #5affc8; text-shadow: 0 0 14px rgba(90,255,200,.5); }
.sbt-banner { letter-spacing: 3px; text-transform: uppercase; }
.sbt-ready span { border: 1px solid rgba(90,255,200,.4); font-family: var(--serif); }
.sbt-sea .hd { display: flex; align-items: center; gap: 10px; font-size: 26px; font-weight: 700; }
.sbt-sea .hd small { margin-left: auto; font-size: 20px; color: var(--mint); font-weight: 500; }
.sbt-sea .sb-peg.h { inset: 4%; } .sbt-sea .sb-peg.m { inset: 14%; }
.sbt-sea .sb-cell.hit { background: #2a1510; }
.sbt-flash { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); font-family: var(--serif); font-weight: 700; font-size: 150px; letter-spacing: 4px; pointer-events: none; z-index: 6; animation: sbflash 1.6s ease forwards; text-shadow: 0 10px 40px rgba(0,0,0,.5); white-space: nowrap; }
.sbt-flash.hit, .sbt-flash.sunk { color: #ff8a2a; text-shadow: 0 0 30px #ff5a1a, 0 10px 40px rgba(0,0,0,.5); }
.sbt-flash.miss { color: #cfe6ee; font-size: 110px; }
.sbt-flash small { display: block; font-size: 40px; text-align: center; letter-spacing: 1px; color: var(--cream); }
@keyframes sbflash { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 15% { transform: translate(-50%, -50%) scale(1.08); opacity: 1 } 70% { opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0 } }
.sbt-ready { display: flex; gap: 14px; justify-content: center; }
.sbt-ready span { background: var(--panel); border-radius: 999px; padding: 10px 18px; font-size: 18px; font-weight: 600; }
.sbt-ready span.ok { background: var(--cream); color: var(--ink); }
`;
let flash = null;
function ensureCss() { if (!document.getElementById('sb-tv-css')) document.head.append(el('style', { id: 'sb-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const [a, b] = v.order;
  const ls = v.lastShot;
  const fresh = ls && ctx.prev && ctx.prev.lastShot?.seq !== ls.seq;
  if (fresh) {
    if (ls.result === 'miss') ctx.sfx.splash(); else ctx.sfx.boom();
    if (ls.result === 'sunk') setTimeout(() => ctx.sfx.boom(), 350);
  }

  // Each sea shows one player's fleet area, marked with the opponent's shots.
  const sea = (owner) => {
    const shooter = owner === a ? b : a;
    const sunkShips = (v.sunk[owner] || []).map(s => ({ cells: s.cells, sunk: true }));
    const revealed = v.finished ? v.fleets[owner].map(s => ({ cells: s.cells, sunk: sunkShips.some(x => x.cells[0] === s.cells[0]) })) : sunkShips;
    const aim = v.current === shooter;
    return el('div', { class: `sbt-sea${aim ? ' aim' : ''}` },
      el('div', { class: 'hd' }, el('span', { class: 'swatch', style: { background: P.get(owner)?.color, width: '16px', height: '16px' } }), `${name(owner)}'s fleet`,
        el('small', {}, v.phase === 'battle' || v.finished ? `${v.stats[shooter].hits} hit${v.stats[shooter].hits === 1 ? "" : "s"} · ${v.stats[shooter].shots - v.stats[shooter].hits} miss${v.stats[shooter].shots - v.stats[shooter].hits === 1 ? "" : "es"}` : (v.ready[owner] ? 'Ready' : 'Placing ships…'))),
      board({ shots: v.shots[shooter], ships: revealed, last: ls && ls.by === shooter ? ls.at : null, fresh: !!fresh }),
      fleetStatus(v.status[owner]));
  };

  let banner;
  if (v.phase === 'place') banner = 'Admirals, place your fleets!';
  else if (v.finished) banner = `${name(v.winner)} sank the whole fleet!`;
  else if (ls && fresh) banner = `${name(ls.by)} fired at ${coord(ls.at)} — ${ls.result === 'miss' ? 'miss' : ls.result === 'hit' ? 'hit!' : `sank the ${ls.ship}!`}`;
  else banner = `${name(v.current)} is taking aim…`;

  const children = [
    el('div', { class: 'sbt-top' }, el('span', { class: 'sbt-title' }, 'Sea Battle'),
      el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    el('div', { class: 'sbt-banner' }, banner),
  ];
  children.push(el('div', { class: 'sbt-seas' }, sea(a), sea(b)));
  if (fresh) flash = ls.seq;
  if (ls && flash === ls.seq) children.push(el('div', { 'data-k': `f${ls.seq}`, class: `sbt-flash ${ls.result}` }, ls.result === 'miss' ? 'MISS' : ls.result === 'hit' ? 'HIT!' : 'SUNK!', ls.result === 'sunk' ? el('small', {}, `${name(v.order.find(x => x !== ls.by))}'s ${ls.ship}`) : null));
  morph(root, el('div', { class: 'sbt', style: { position: 'relative' } }, children));
}
