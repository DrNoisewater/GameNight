// Sea Battle — TV: both oceans, shot announcements.
import { el, put } from '../net.js';
import { CSS, board, fleetStatus, coord } from './seabattle-common.js';

const css = CSS + `
.sbt { display: flex; flex-direction: column; gap: 12px; height: 100%; padding-bottom: 12px; box-sizing: border-box; }
.sbt-top { display: flex; align-items: baseline; gap: 14px; }
.sbt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.sbt-banner { font-family: var(--serif); font-size: 34px; font-weight: 700; text-align: center; min-height: 44px; line-height: 44px; }
.sbt-seas { display: flex; gap: 40px; justify-content: center; flex: 1; }
.sbt-sea { width: 590px; align-self: flex-start; display: flex; flex-direction: column; gap: 10px; padding: 14px 16px; border-radius: 24px; background: rgba(0,0,0,.16); border: 3px solid transparent; transition: border-color .3s; --sb-lfs: 20px; --sb-pip: 16px; --sb-ffs: 18px; --sb-gap: 4px; }
.sbt-sea.aim { border-color: var(--gold); background: rgba(0,0,0,.24); }
.sbt-sea .hd { display: flex; align-items: center; gap: 10px; font-size: 26px; font-weight: 700; }
.sbt-sea .hd small { margin-left: auto; font-size: 20px; color: var(--mint); font-weight: 500; }
.sbt-sea .sb-peg { inset: 20%; } .sbt-sea .sb-peg.m { opacity: 1; background: #fff; inset: 30%; } .sbt-sea .sb-peg.h { box-shadow: 0 0 0 3px #ffd9a0, 0 0 16px #f08a3a; }
.sbt-sea .sb-cell.hit { background: #6b3a30; }
.sbt-flash { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); font-family: var(--serif); font-weight: 700; font-size: 150px; letter-spacing: 4px; pointer-events: none; z-index: 6; animation: sbflash 1.6s ease forwards; text-shadow: 0 10px 40px rgba(0,0,0,.5); white-space: nowrap; }
.sbt-flash.hit, .sbt-flash.sunk { color: #f6a33a; }
.sbt-flash.miss { color: #cfe6ee; font-size: 110px; }
.sbt-flash small { display: block; font-size: 40px; text-align: center; letter-spacing: 1px; color: var(--cream); }
@keyframes sbflash { 0% { transform: translate(-50%, -50%) scale(.4); opacity: 0 } 15% { transform: translate(-50%, -50%) scale(1.08); opacity: 1 } 70% { opacity: 1 } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0 } }
.sbt-ready { display: flex; gap: 14px; justify-content: center; }
.sbt-ready span { background: var(--panel); border-radius: 999px; padding: 10px 18px; font-size: 18px; font-weight: 600; }
.sbt-ready span.ok { background: var(--cream); color: var(--ink); }
`;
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
      board({ shots: v.shots[shooter], ships: revealed, last: ls && ls.by === shooter ? ls.at : null }),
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
  if (fresh) children.push(el('div', { class: `sbt-flash ${ls.result}` }, ls.result === 'miss' ? 'MISS' : ls.result === 'hit' ? 'HIT!' : 'SUNK!', ls.result === 'sunk' ? el('small', {}, `${name(v.order.find(x => x !== ls.by))}'s ${ls.ship}`) : null));
  put(root, el('div', { class: 'sbt', style: { position: 'relative' } }, children));
}
