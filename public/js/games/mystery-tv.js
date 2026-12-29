// Manor Mystery — TV: the manor board, who is where, and the public story of the case.
import { el, put, morph, dieFace } from '../net.js';
import { CSS, art, board, cardInfo, evText, initial } from './mystery-common.js';

const css = CSS + `
.mt { display: flex; gap: 26px; height: 100%; align-items: flex-start; }
.mt-side { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 14px; height: 100%; }
.mt-top { display: flex; align-items: baseline; gap: 14px; height: 44px; flex-shrink: 0; }
.mt-title { font-family: var(--serif); font-size: 36px; font-weight: 700; }
.mt-banner { background: var(--cream); color: var(--ink); border-radius: 22px; padding: 16px 22px; display: flex; align-items: center; gap: 16px; box-shadow: 0 5px 0 rgba(0,0,0,.22); height: 128px; box-sizing: border-box; flex-shrink: 0; }
.mt-banner .tx { font-size: 32px; font-weight: 700; line-height: 1.2; font-family: var(--serif); flex: 1; min-width: 0; height: 96px; overflow: hidden; display: flex; flex-direction: column; justify-content: center; }
.mt-banner .tx .ln { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.mt-banner .tx .ln.one { -webkit-line-clamp: 1; }
.mt-banner .tx small { display: block; font-size: 22px; font-weight: 500; color: var(--ink-soft); font-family: var(--sans); margin-top: 2px; line-height: 1.2; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.mt-dice { display: flex; gap: 12px; flex-shrink: 0; }
.mt-ps { display: flex; flex-direction: column; gap: 8px; }
.mt-p { display: flex; align-items: center; gap: 12px; background: var(--panel); border: 2px solid transparent; border-radius: 16px; padding: 7px 14px 7px 8px; }
.mt-p.on { background: var(--cream); color: var(--ink); border-color: var(--gold); }
.mt-p.out { opacity: .5; }
.mt-p .dot { width: 34px; height: 34px; border-radius: 50%; border: 2.5px solid #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; color: #101a16; font-family: var(--serif); font-size: 18px; flex-shrink: 0; }
.mt-p .nm { font-weight: 700; font-size: 26px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mt-p .nm small { font-weight: 500; font-size: 16px; color: var(--mint); margin-left: 8px; } .mt-p.on .nm small { color: var(--ink-soft); }
.mt-p .ct { font-size: 16px; color: var(--mint); white-space: nowrap; } .mt-p.on .ct { color: var(--ink-soft); }
.mt-case { background: var(--panel); border-radius: 18px; padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; box-shadow: inset 0 0 0 1px var(--line); }
.mt-case .hd { font-size: 14px; letter-spacing: 1.8px; font-weight: 700; color: var(--gold); text-transform: uppercase; }
.mt-trio { display: flex; gap: 10px; }
.mt-trio > div { flex: 1; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; background: rgba(0,0,0,.2); border-radius: 14px; padding: 8px 6px; font-size: 17px; font-weight: 600; line-height: 1.15; min-width: 0; }
.mt-res { font-size: 20px; line-height: 1.3; color: var(--cream); }
.mt-res b { color: var(--gold); }
.mt-feed { display: flex; flex-direction: column; gap: 10px; font-size: 22px; line-height: 1.25; color: var(--mint); overflow: hidden; min-height: 0; flex: 1; }
.mt-feed:empty::before { content: 'The story of the case will appear here.'; opacity: .6; }
.mt-feed div { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.mt-feed div:first-child { color: var(--cream); }
`;
function ensureCss() { if (!document.getElementById('my-tv-css')) document.head.append(el('style', { id: 'my-tv-css' }, css)); }

export function render(root, v, ctx) {
  ensureCss();
  const P = ctx.players, cast = v.cast;
  const nm = id => P.get(id)?.name || '?';
  const colors = new Map(v.order.map(id => [id, P.get(id)?.color || '#999']));
  const ev = v.last, fresh = ev && ctx.prev && ctx.prev.seq !== v.seq;
  if (fresh) {
    const k = ev.kind;
    if (k === 'roll') ctx.sfx.rattle(); else if (k === 'passage') ctx.sfx.play('passage'); else if (k === 'move') ctx.sfx.play('steps'); else if (k === 'suggest') ctx.sfx.flip();
    else if (k === 'showed' || k === 'passed') ctx.sfx.flip(); else if (k === 'accuse') ev.ok ? ctx.sfx.chime() : ctx.sfx.boom();
  }

  const cell = 52;
  const bd = board(v, cell, { colors, reach: v.phase === 'move' ? v.reach : [], pick: null });

  // banner: what is happening now
  const cur = v.current;
  let line = '', sub = '';
  if (v.finished) { line = 'Case closed!'; }
  else if (v.phase === 'disprove') { const p = v.pend; line = p.who ? `${nm(p.who)} is choosing a card to show ${nm(p.by)}` : `${nm(p.by)} is waiting for an answer`; }
  else if (v.phase === 'start') { line = `${nm(cur)}'s turn`; sub = 'Roll the dice, or take a secret passage'; }
  else if (v.phase === 'move') { line = `${nm(cur)} rolled ${v.dice[0] + v.dice[1]}`; sub = 'Choose where to go'; }
  else if (v.phase === 'suggest') { line = `${nm(cur)} is in the ${cardInfo(cast, v.pawns[v.suspectOf[cur]]).name}`; sub = 'Time for a suggestion?'; }
  else { line = `${nm(cur)} has finished questioning`; sub = 'Accuse, or end the turn'; }
  if (ev && ev.kind === 'accuse' && !ev.ok && !v.finished) { sub = evText(ev, nm, cast); }
  const banner = el('div', { class: 'mt-banner' },
    el('div', { class: 'tx' }, el('div', { class: `ln${sub ? ' one' : ''}` }, line), sub ? el('small', {}, sub) : null),
    v.dice ? el('div', { class: 'mt-dice' }, v.dice.map(d => el('div', { class: 'die my-die' }, dieFace(d)))) : null);

  const ps = el('div', { class: 'mt-ps' }, v.order.map(id => {
    const s = v.suspectOf[id];
    return el('div', { class: `mt-p${id === cur ? ' on' : ''}${v.elim[id] ? ' out' : ''}` },
      el('span', { class: 'dot', style: { background: colors.get(id) } }, initial(cast, s)),
      el('span', { class: 'nm' }, nm(id), el('small', {}, cardInfo(cast, s).short)),
      el('span', { class: 'ct' }, v.elim[id] ? 'out (still disproves)' : `${v.counts[id]} cards`));
  }));

  // the latest suggestion, live or finished
  let caseBox = null;
  const s = v.pend || v.hist[v.hist.length - 1];
  if (s && !v.finished) {
    let res;
    if (v.pend) {
      res = [...v.pend.passed.map(id => el('div', {}, el('b', {}, nm(id)), ' has no matching card.')),
        v.pend.who ? el('div', {}, el('b', {}, nm(v.pend.who)), ' is thinking…') : null];
    } else {
      res = [...s.passed.map(id => el('div', {}, el('b', {}, nm(id)), ' has no matching card.')),
        s.shownBy ? el('div', {}, el('b', {}, nm(s.shownBy)), ` showed ${nm(s.by)} a card.`) : el('div', {}, 'Nobody could disprove it.')];
    }
    const t = (id) => el('div', {}, art(cast, id, 44), cardInfo(cast, id).name);
    caseBox = el('div', { class: 'mt-case' }, el('div', { class: 'hd' }, `${nm(s.by)}'s suggestion`),
      el('div', { class: 'mt-trio' }, t(s.suspect), t(s.weapon), t(s.room)), el('div', { class: 'mt-res' }, res));
  }
  if (v.finished) {
    const t = (id) => el('div', {}, art(cast, id, 44), cardInfo(cast, id).name);
    caseBox = el('div', { class: 'mt-case' }, el('div', { class: 'hd' }, 'The case file'), el('div', { class: 'mt-trio' }, t(v.solution.suspect), t(v.solution.weapon), t(v.solution.room)));
  }

  const feed = el('div', { class: 'mt-feed' }, v.log.filter(e => e.kind !== 'end').slice(0, 8).map(e => el('div', {}, evText(e, nm, cast))));

  const side = [el('div', { class: 'mt-top' }, el('span', { class: 'mt-title' }, 'Manor Mystery'), el('span', { class: 'chip keyhint', style: { marginLeft: 'auto' } }, 'Esc / Start to pause')),
    banner, ps, caseBox, feed];
  // The board stays where it is (its pawns glide); only the story beside it is patched.
  const mt = root.querySelector('.mt');
  if (mt && mt.firstChild === bd) morph(mt.lastChild, side);
  else put(root, el('div', { class: 'mt' }, bd, el('div', { class: 'mt-side' }, side)));
}
export const resultsBehind = true;
