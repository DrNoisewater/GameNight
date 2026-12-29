// Crazy Eights — phone: your private hand, a suit picker for eights, draw / pass.
import { el, morph, sfx } from '../net.js';
import { CSS as CARD_CSS, cardNode, suitSvg, fitHand, handW, rivals, RIVALS_CSS, SUIT_NAME } from './cards-common.js';

const css = CARD_CSS + RIVALS_CSS + `
.cep-top { flex-shrink: 0; display: flex; align-items: center; gap: 12px; }
.cep-top .info { flex: 1; min-width: 0; }
.cep-status { font-family: var(--serif); font-size: 24px; font-weight: 700; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cep-sub { white-space: nowrap; overflow: hidden; height: 24px; font-size: 15px; margin-top: 2px; display: flex; align-items: center; gap: 6px; }
.cep-sub .s { width: 20px; height: 20px; display: inline-block; background: #fffaf0; border-radius: 50%; padding: 2px; box-sizing: content-box; }
.cep-mid { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; justify-content: center; }
.cep-hand .slot { cursor: pointer; }
.cep-hand .pc-card { transition: filter .15s; }
.cep-hand .pc-card.dim { filter: saturate(.35) brightness(.72); }
.cep-hand .slot .ok { transform: translateY(-6px); }
.cep-hand .slot .sel { transform: translateY(-12px); }
.cep-hand .pc-card.new { animation: pop .35s ease; }
.cep-act { flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; min-height: 92px; justify-content: flex-end; }
.cep-act .cep-ph { visibility: hidden; }
.cep-btns { display: flex; gap: 8px; } .cep-btns .btn { flex: 1; min-width: 0; }
.cep-big { height: 43px; flex-shrink: 0; font-size: 18px !important; padding-top: 0 !important; padding-bottom: 0 !important; white-space: nowrap; }
.cep-pick { flex-shrink: 0; background: #c2321f; border: 3px solid #fff7e0; border-radius: 16px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
.cep-pick .t { display: flex; align-items: center; justify-content: space-between; font-weight: 800; font-size: 16px; color: var(--cream); padding: 0 4px; }
.cep-pick .t button { background: none; border: 1px solid rgba(246,238,220,.4); color: var(--cream); border-radius: 999px; font-size: 13px; padding: 5px 12px; min-height: 36px; }
.cep-suits { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.cep-suits button { min-height: 70px; border: 3px solid #c2321f; border-radius: 50%; background: #fffaf0; color: var(--ink); font-size: 13px; font-weight: 800; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; box-shadow: 0 3px 0 rgba(0,0,0,.35); padding: 0; }
.cep-suits button .s { width: 24px; height: 24px; display: block; }
.cep-suits button b { font-size: 15px; color: #c2321f; font-family: var(--serif); }
.cep-foot { flex-shrink: 0; font-size: 13px; line-height: 16px; text-align: center; color: var(--mint); }
.cep .rv > div { background: #fff3d6; color: var(--ink); } .cep .rv > div.on { background: #ffd36b; box-shadow: 0 0 0 2px #c2321f; }
.cep-top { background: #fff3d6; color: var(--ink); border: 3px solid #c2321f; border-radius: 14px; padding: 8px 12px; box-shadow: inset 0 0 0 3px #fff3d6, inset 0 0 0 5px rgba(194,50,31,.5); }
.cep-top .pc-card { box-shadow: 0 3px 8px rgba(0,0,0,.35); }
.cep-status { color: #c2321f; }
.cep-sub { color: #7a1d10; font-weight: 700; }
.cep .pc-card.back { background: #fff7e0; }
.cep .pc-card.back .bk { background: repeating-linear-gradient(45deg, #c2321f 0 8px, #a82a19 8px 16px); box-shadow: inset 0 0 0 2px #fff3d6; color: #fff3d6; }
`;
function ensureCss() { if (!document.getElementById('ce-play-css')) document.head.append(el('style', { id: 'ce-play-css' }, css)); }
const SUIT_COL = { s: '#2b2118', c: '#2b2118', h: '#c4442a', d: '#c4442a' };
const S = { sel: null, picking: null, seen: new Set(), round: null };
let last = null;
const redraw = () => { if (last) { render(last.app, last.v, last.ctx); last.ctx.shell?.(); } };

function play(card, suit) {
  S.sel = null; S.picking = null;
  sfx.flip();
  last.ctx.act({ type: 'play', id: card.id, suit }).catch(() => {});
}

export function render(app, v, ctx) {
  ensureCss();
  last = { app, v, ctx };
  const P = ctx.players;
  const name = id => P.get(id)?.name || '?';
  const me = ctx.pid;
  const key = v.order.join() + ':' + v.round;
  if (S.round !== key) { S.round = key; S.seen = new Set(); S.sel = null; S.picking = null; }
  const header = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, 'Crazy Eights'), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.target ? `Round ${v.round} · to ${v.target}` : `${v.deck} in deck`));
  const others = rivals(v.order.filter(id => id !== me).map(id => ({ name: name(id), color: P.get(id)?.color, n: v.counts[id], on: id === v.current })));

  if (!v.order.includes(me)) {
    morph(app, header, others, el('div', { class: 'spect' }, "You're watching this game. Follow along on the TV."));
    return;
  }
  const rr = v.roundResult;
  if (v.finished || v.phase === 'roundend') {
    const won = rr && rr.winner === me;
    const best = v.finished ? Math.max(...v.order.map(id => v.scores[id])) : null;
    const champ = v.finished && v.scores[me] === best && (v.target || won);
    morph(app, header,
      el('div', {}, el('h1', {}, v.finished ? (champ ? 'You won the game!' : 'Game over') : won ? 'You won the round!' : `${name(rr.winner)} won the round`),
        el('div', { class: 'sub' }, rr ? (won ? `+${rr.points} points` : `You had ${v.counts[me]} card${v.counts[me] === 1 ? '' : 's'} left.`) : '')),
      el('div', { class: 'panel' }, [...v.order].sort((a, b) => v.scores[b] - v.scores[a]).map((id, i) => el('div', { class: 'prow' }, el('b', { style: { width: '20px' } }, i + 1),
        el('span', { class: 'swatch', style: { background: P.get(id)?.color } }), el('span', {}, name(id)), el('b', { style: { marginLeft: 'auto' } }, `${v.scores[id]} pts`)))),
      v.finished ? [
        el('button', { class: 'btn wide', 'data-host': '', onclick: () => ctx.act({ type: 'start', game: 'crazyeights', seats: ctx.room.game.seats, options: ctx.room.game.options }).catch(() => {}) }, 'Play again'),
        el('button', { class: 'btn ghost wide', 'data-host': '', onclick: () => ctx.act({ type: 'lobby' }).catch(() => {}) }, 'Back to games')]
        : el('div', { class: 'muted', style: { textAlign: 'center' } }, 'Next round starting…'));
    return;
  }

  const mine = v.current === me;
  const playable = new Set(v.playable || []);
  if (S.sel && !v.hand.some(c => c.id === S.sel)) S.sel = null;
  if (S.picking && !v.hand.some(c => c.id === S.picking)) S.picking = null;
  const firstLook = !S.seen.size;
  const fresh = new Set(v.hand.filter(c => !S.seen.has(c.id)).map(c => c.id));
  v.hand.forEach(c => S.seen.add(c.id));
  if (mine && ctx.prev && ctx.prev.current !== me) { try { navigator.vibrate?.([40, 30, 40]); } catch {} }

  const pickCard = S.picking ? v.hand.find(c => c.id === S.picking) : null;
  const cnt = s => v.hand.filter(h => h.s === s && h.r !== '8').length;
  const picker = pickCard ? el('div', { class: 'cep-pick' },
    el('div', { class: 't' }, el('span', {}, 'Wild! Pick the next suit'), el('button', { onclick: () => { S.picking = null; S.sel = null; redraw(); } }, 'Cancel')),
    el('div', { class: 'cep-suits' }, ['s', 'h', 'd', 'c'].map(s => el('button', { 'aria-label': `${SUIT_NAME[s]}, ${cnt(s)} in hand`, onclick: () => play(pickCard, s) },
      el('span', { class: 's' }, suitSvg(s, SUIT_COL[s])), el('span', {}, SUIT_NAME[s]), el('b', {}, cnt(s)))))) : null;

  let status;
  if (mine) status = v.canPass ? 'Play it or pass' : playable.size ? 'Your turn' : 'No match: draw';
  else status = `${name(v.current)}'s turn`;
  const sub = el('span', { class: 'cep-sub' }, 'Play', el('span', { class: 's' }, suitSvg(v.suit, SUIT_COL[v.suit])), SUIT_NAME[v.suit], v.counts[me] === 1 ? ' · one card left!' : '');

  const picking = !!pickCard;
  const hw = handW(v.hand.length > 20 ? 50 : 58);
  const hand = fitHand(v.hand.map(c => {
    const ok = playable.has(c.id);
    const cls = [mine && !picking ? (ok ? 'ok' : 'dim') : '', S.sel === c.id ? 'sel' : '', !firstLook && fresh.has(c.id) ? 'new' : ''].join(' ');
    const node = cardNode(c, { w: hw, small: true, cls });
    return el('div', { class: 'slot', role: 'button', tabindex: '0', 'aria-label': `${c.r} of ${SUIT_NAME[c.s]}`, onclick: () => {
      if (!mine || picking) return;
      if (!ok) { ctx.toast(`Needs ${SUIT_NAME[v.suit]}, a ${v.top.r}, or an 8`); return; }
      if (S.sel === c.id) { if (c.r === '8') { S.picking = c.id; redraw(); } else play(c); return; }
      S.sel = c.id; sfx.tick(); redraw();
    } }, node);
  }), { w: hw, one: 6, max: 10, cls: 'cep-hand' });

  const selCard = S.sel && v.hand.find(c => c.id === S.sel);
  const buttons = [];
  const showAct = mine && !picking;
  {
    if (selCard && showAct) buttons.push(el('button', { class: 'btn wide cep-big', onclick: () => { if (selCard.r === '8') { S.picking = selCard.id; redraw(); } else play(selCard); } }, selCard.r === '8' ? 'Play the 8 and pick a suit' : `Play ${selCard.r} of ${SUIT_NAME[selCard.s]}`));
    else buttons.push(el('div', { class: 'cep-ph cep-big btn wide', 'aria-hidden': 'true' }));
    buttons.push(el('div', { class: 'cep-btns' + (showAct ? '' : ' cep-ph') },
      v.canPass ? el('button', { class: 'btn ghost cep-big', onclick: () => { S.sel = null; ctx.act({ type: 'pass' }).catch(() => {}); } }, 'Pass')
        : el('button', { class: `btn ${v.canDraw ? '' : 'ghost'} cep-big`, disabled: !v.canDraw, onclick: () => { S.sel = null; ctx.act({ type: 'draw' }).catch(() => {}); } }, v.drawMode === 'one' ? 'Draw a card' : 'Draw cards'),
      el('button', { class: 'btn ghost cep-big', disabled: !selCard, onclick: () => { S.sel = null; redraw(); } }, 'Deselect')));
  }

  morph(app, el('div', { class: 'onescreen cep' }, header,
    el('div', { class: 'cep-top' }, cardNode(v.top, { w: 48 }), el('div', { class: 'info' }, el('div', { class: 'cep-status' }, status), sub)),
    others, el('div', { class: 'cep-mid' }, picker), hand, el('div', { class: 'cep-act' }, picking ? null : buttons),
    el('div', { class: 'cep-foot' }, `${v.hand.length} card${v.hand.length === 1 ? '' : 's'} · tap twice to play · ${v.deck} in deck`)));
}
