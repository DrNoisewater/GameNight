// Gin Rummy — TV: stock and discard, scores, and the reveal of both hands at the knock.
import { el, morph } from '../net.js';
import { ensureCss, cardNode, meldRow, fmtCard } from './rummy-common.js';
import { resultText } from './ginrummy-play.js';

const CSS = `
.gt { display: flex; flex-direction: column; gap: 16px; height: 100%; }
.gt-top { display: flex; align-items: baseline; gap: 16px; }
.gt-title { font-family: var(--serif); font-size: 40px; font-weight: 700; }
.gt-row { flex: 1; display: flex; gap: 24px; align-items: stretch; min-height: 0; }
.gt-p { width: 400px; background: var(--panel); border: 3px solid transparent; border-radius: 22px; padding: 22px; display: flex; flex-direction: column; gap: 10px; align-items: center; }
.gt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.gt-p .nm { font-size: 30px; font-weight: 700; display: flex; align-items: center; gap: 10px; max-width: 100%; }
.gt-p .nm span.t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gt-p .big { font-family: var(--serif); font-size: 120px; font-weight: 800; line-height: 1; }
.gt-p .sm { font-size: 20px; color: var(--mint); } .gt-p.on .sm { color: var(--ink-soft); }
.gt-p .fan { display: flex; margin-top: auto; padding-top: 10px; width: 204px; flex-shrink: 0; justify-content: flex-start; }
.gt-p .fan .pc-card + .pc-card { margin-left: -50px; }
.gt-center { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; }
.gt-piles { display: flex; gap: 60px; align-items: flex-end; }
.gt-pile { display: flex; flex-direction: column; align-items: center; gap: 12px; font-size: 24px; font-weight: 700; color: var(--mint); }
.gt-pile .st { position: relative; }
.gt-pile .st .pc-card + .pc-card { position: absolute; top: -4px; left: 4px; }
.gt-say { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 0 28px; font-size: 30px; font-weight: 600; text-align: center; width: 620px; box-sizing: border-box; height: 112px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.gt-say .sy { line-height: 1.2; max-height: 2.4em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.gt-say b { font-family: var(--serif); }
.gt-rv { flex: 1; display: flex; flex-direction: column; gap: 14px; min-height: 0; }
.gt-banner { background: var(--gold); color: var(--ink); border-radius: 20px; padding: 14px 26px; font-size: 32px; font-weight: 700; display: flex; align-items: center; gap: 20px; }
.gt-banner .cd { margin-left: auto; font-size: 22px; font-weight: 600; }
.gt-hr { flex: 1; display: flex; align-items: center; gap: 24px; background: var(--panel); border-radius: 20px; padding: 14px 24px; min-height: 0; }
.gt-hr.win { box-shadow: inset 0 0 0 4px var(--gold); }
.gt-hr .who { width: 230px; display: flex; flex-direction: column; gap: 4px; flex-shrink: 0; }
.gt-hr .who .nm { font-size: 28px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gt-hr .who .dw { font-size: 22px; color: var(--mint); }
.gt-hr .who .dl { font-family: var(--serif); font-size: 52px; font-weight: 800; color: var(--gold); }
.gt-hr .rc-melds { flex: 1; align-items: center; }
.gt-title { color: #fff3da; text-shadow: 0 0 6px #7ff2e6, 0 0 16px #2fd5c6, 0 0 30px rgba(47,213,198,.6); letter-spacing: .03em; }
.gt-p { position: relative; background: radial-gradient(ellipse at 50% 30%, #1d5f5e, #0b2c2e 75%); border: 4px solid #cdb27a; border-radius: 44px; box-shadow: 0 0 0 4px #0a1a1b, 0 0 0 6px rgba(205,178,122,.5), 0 14px 28px rgba(0,0,0,.5), inset 0 0 40px rgba(0,0,0,.4); }
.gt-p.on { background: radial-gradient(ellipse at 50% 30%, #fffaf0, #efe2c4 80%); color: #08302f; border-color: #fff3c4; box-shadow: 0 0 0 4px #0a1a1b, 0 0 0 7px rgba(var(--gold-rgb), .55), 0 14px 28px rgba(0,0,0,.5); }
.gt-p .nm { font-family: var(--serif); font-weight: 400; font-size: 32px; }
.gt-p .big { color: #fff3da; font-weight: 400; text-shadow: 0 0 10px rgba(127,242,230,.55); } .gt-p.on .big { color: #0b4a48; text-shadow: none; }
.gt-p .sm { letter-spacing: .06em; text-transform: uppercase; font-size: 17px; font-weight: 700; }
.gt-piles { padding: 30px 72px 18px; border-radius: 150px; background: radial-gradient(ellipse at 50% 30%, #1f6664, #0b2c2e 75%); box-shadow: 0 0 0 6px #b9955a, 0 0 0 9px #1a1008, 0 16px 30px rgba(0,0,0,.55), inset 0 0 40px rgba(0,0,0,.45); }
.gt-pile { color: #f3e9d2; font-family: var(--serif); font-weight: 400; letter-spacing: .04em; }
.gt .pc-card.back { background: #f6edd6; }
.gt .pc-card.back .bk { background: repeating-linear-gradient(45deg, #0f5f5c 0 5px, #137a76 5px 10px); box-shadow: inset 0 0 0 2px #f3e9d2; font-size: 0; }
.gt .pc-card.back .bk::after { content: '♪'; font-size: calc(var(--pc-w) * .4); color: #f3e9d2; }
.gt-say { background: #fbf4e2; border: 4px double #b9955a; border-radius: 18px; }
.gt-say b { color: #0f5f5c; }
.gt-banner { background: #04191a; color: #fff3da; border: 3px solid #7ff2e6; box-shadow: 0 0 14px rgba(127,242,230,.5), inset 0 0 14px rgba(127,242,230,.25); text-shadow: 0 0 8px rgba(127,242,230,.7); font-family: var(--serif); font-weight: 400; }
.gt-hr { background: radial-gradient(ellipse at 20% 50%, #164f4e, #0a2527 80%); box-shadow: inset 0 0 0 2px rgba(205,178,122,.45); border-radius: 30px; }
.gt-hr.win { box-shadow: inset 0 0 0 4px var(--gold), 0 0 18px rgba(var(--gold-rgb), .35); }
.gt-hr .who .nm { font-family: var(--serif); font-weight: 400; }
.gt-hr .who .dl { color: #fff3da; font-weight: 400; text-shadow: 0 0 10px rgba(127,242,230,.55); }
.gt-neon { align-self: flex-start; display: inline-block; font-family: var(--serif); font-size: 22px; letter-spacing: 3px; text-transform: uppercase; color: #eafffb; padding: 2px 14px; border-radius: 12px; border: 2px solid #7ff2e6; text-shadow: 0 0 5px #7ff2e6, 0 0 12px #2fd5c6; box-shadow: 0 0 8px rgba(127,242,230,.6), inset 0 0 8px rgba(127,242,230,.35); white-space: nowrap; }
.gt-neon b { font-weight: 400; font-size: 1.3em; margin-left: 6px; color: #ffd9a8; text-shadow: 0 0 5px #ff9a4a, 0 0 12px #ff7a2a; }
`;

export function render(root, v, ctx) {
  ensureCss('gin-tv-css', CSS);
  const P = ctx.players;
  const name = (id) => P.get(id)?.name || '?';
  const ev = v.lastEvent;
  const fresh = ev && ctx.prev && ctx.prev.seq !== v.seq;
  if (fresh) {
    if (ev.kind === 'draw' || ev.kind === 'discard' || ev.kind === 'deal') ctx.sfx.flip(); 
    else if (ev.kind === 'knock' || ev.kind === 'gin') ctx.sfx.chime();
    else if (ev.kind === 'layoff') ctx.sfx.flip();
    else if (ev.kind === 'score') (v.result?.kind === 'draw' ? ctx.sfx.splash() : ctx.sfx.chime());
  }
  const showReveal = !!v.reveal && (v.phase === 'layoff' || v.phase === 'scored');
  const top = v.discardTop[v.discardTop.length - 1];
  const head = el('div', { class: 'gt-top' }, el('span', { class: 'gt-title' }, 'Gin Rummy'),
    el('span', { class: 'muted', style: { fontSize: '20px', marginLeft: '12px' } }, `Hand ${v.handNo} · first to ${v.target}${v.current ? ` · ${name(v.current)}'s turn` : ''}`),
    el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause'));

  if (showReveal) {
    const r = v.result;
    const by = v.reveal.by;
    const banner = el('div', { class: 'gt-banner' },
      el('span', {}, v.phase === 'layoff' ? `${name(by)} ${v.reveal.gin ? 'went gin' : 'knocked'}: ${name(v.current)} may lay off` : resultText(v, name)),
      v.nextAt ? el('span', { class: 'cd' }, 'Next hand in ', el('span', { 'data-ends': v.nextAt, 'data-fmt': 's' }, ''), 's') : null);
    const rows = [by, v.order.find(i => i !== by)].map(id => el('div', { class: `gt-hr${r && r.by === id && r.kind !== 'draw' ? ' win' : ''}` },
      el('div', { class: 'who' }, el('span', { class: 'nm' }, name(id)), id === by ? el('span', { class: 'dw' }, v.reveal.gin ? 'Went gin' : 'Knocked') : null, el('span', { class: 'gt-neon' }, 'Deadwood', el('b', {}, String(v.reveal.dw[id]))),
        el('span', { class: 'dl' }, r && r.delta[id] ? `+${r.delta[id]}` : String(v.scores[id])),
        r && r.delta[id] ? el('span', { class: 'dw' }, `Total ${v.scores[id]}`) : el('span', { class: 'dw' }, 'Score')),
      meldRow(v.reveal.hands[id], { w: 96, laid: v.reveal.laid })));
    morph(root, el('div', { class: 'gt' }, head, el('div', { class: 'gt-rv' }, banner, rows)));
    return;
  }

  const players = v.order.map(id => el('div', { class: `gt-p${id === v.current ? ' on' : ''}` },
    el('div', { class: 'nm' }, el('span', { class: 'swatch', style: { background: P.get(id)?.color, width: '22px', height: '22px', flexShrink: 0 } }), el('span', { class: 't' }, name(id))),
    el('div', { class: 'big' }, String(v.scores[id])),
    el('div', { class: 'sm' }, `${v.wins[id]} hand${v.wins[id] === 1 ? '' : 's'} won${v.dealer === id ? ' · dealer' : ''}`),
    el('div', { class: 'fan' }, Array.from({ length: Math.min(v.counts[id], 11) }, () => cardNode(null, { w: 64 })))));

  let say;
  if (!ev || ev.kind === 'deal') say = `${name(v.current)}${v.phase === 'upcard' ? ' may take the first card' : ' goes first'}.`;
  else if (ev.kind === 'pass') say = [el('b', {}, name(ev.by)), ' passes.'];
  else if (ev.kind === 'draw') say = [el('b', {}, name(ev.by)), ev.from === 'discard' ? ` takes the ${fmtCard(ev.card)}.` : ' draws from the stock.'];
  else if (ev.kind === 'discard') say = [el('b', {}, name(ev.by)), ` discards the ${fmtCard(ev.card)}.`];
  else say = '';
  const piles = el('div', { class: 'gt-piles' },
    el('div', { class: 'gt-pile' }, el('div', { class: 'st' }, v.stock ? [cardNode(null, { w: 140 }), v.stock > 1 ? cardNode(null, { w: 140 }) : null] : el('div', { style: { width: '140px', height: '196px' } })), `Stock · ${v.stock}`),
    el('div', { class: 'gt-pile' }, top ? cardNode(top, { w: 140 }) : el('div', { style: { width: '140px', height: '196px' } }), 'Discard'));
  morph(root, el('div', { class: 'gt' }, head,
    el('div', { class: 'gt-row' }, players[0], el('div', { class: 'gt-center' }, piles, el('div', { class: 'gt-say', style: say ? {} : { visibility: 'hidden' } }, el('div', { class: 'sy' }, say || ' '))), players[1])));
}
export const resultsBehind = true;
