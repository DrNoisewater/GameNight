// Shh! Grandpa's Napping: phone. Spin the colour spinner, then press the nightstand alarm.
import { el, put, sfx } from '../net.js';
import { addCss, keepScreen } from './arcade3d-common.js';
import { endScreen, nameOf, pillRow, vibrate, S as snd } from './suspense-common.js';

const COL = { red: '#e5484d', blue: '#3e7bfa', green: '#3fb868', yellow: '#f5c542' };
addCss('sdp-css', `
.sd-wheel { width: min(64vw, 260px); height: min(64vw, 260px); border-radius: 50%; border: 6px solid #fff; position: relative; background: conic-gradient(#e5484d 0 25%, #3e7bfa 25% 50%, #3fb868 50% 75%, #f5c542 75% 100%); box-shadow: 0 8px 24px rgba(0,0,0,.5); transition: transform 1.2s cubic-bezier(.1,.7,.2,1); }
.sd-wheel::after { content: ''; position: absolute; left: 50%; top: -22px; margin-left: -12px; border: 12px solid transparent; border-top: 28px solid var(--cream); }
.sd-wheel-hub { position: absolute; inset: 36%; border-radius: 50%; background: var(--cream); color: var(--ink); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 20px; }
.sd-alarm { width: min(70vw, 270px); height: min(70vw, 270px); border-radius: 50%; border: 0; background: radial-gradient(circle at 40% 30%, #ff7a73, #d9534f 60%, #a32a27); color: #fff; font-size: 30px; font-weight: 800; box-shadow: 0 10px 0 #7b1f1c, 0 16px 30px rgba(0,0,0,.5); touch-action: manipulation; }
.sd-alarm:active { transform: translateY(8px); box-shadow: 0 2px 0 #7b1f1c; }
.sd-need { display: flex; gap: 10px; }
.sd-need i { width: 30px; height: 30px; border-radius: 50%; background: rgba(255,255,255,.2); }
.sd-need i.on { background: var(--gold); }
`);

export function render(app, v, ctx) {
  const me = ctx.pid, mine = !v.finished && v.current === me;
  if (v.finished) return endScreen(app, v, ctx, "Grandpa's Napping", 'sleepydad');
  const bar = el('div', { class: 'bar' }, el('span', { class: 'eyebrow' }, "Grandpa's Napping"), el('span', { class: 'muted', style: { fontSize: '13px' } }, v.pos[me] != null ? `Space ${v.pos[me]} / ${v.fridge}` : 'Watching'));
  const K = keepScreen(app, 'sleepydad', bar, (box) => {
    const K = { rot: 0, last: 0 };
    K.st = el('div', { class: 'sp-st' }); K.pills = el('div'); K.main = el('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', width: '100%' } });
    box.append(el('div', { class: 'sp' }, K.st, K.main, K.pills));
    return K;
  });
  K.mine = mine;
  const phase = v.phase, busy = ctx.now() < v.busyUntil;
  put(K.st, el('b', {}, mine ? (phase === 'spin' ? 'Your turn: spin!' : `Press the alarm ${v.need - v.done} more`) : `${nameOf(ctx, v.current)} is ${phase === 'spin' ? 'spinning' : 'tiptoeing'}`),
    el('span', {}, mine ? 'Be quiet... grandpa could wake any time' : 'Shhh. Wait for your turn.'));
  if (mine && phase === 'spin') {
    if (!K.wheel) K.wheel = el('div', { class: 'sd-wheel' }, el('div', { class: 'sd-wheel-hub' }, 'SPIN'));
    const go = el('button', { class: 'btn wide sp-big', onclick: () => {
      if (K.busy) return; K.busy = true; K.rot += 1080 + Math.floor(Math.random() * 360); K.wheel.style.transform = `rotate(${K.rot}deg)`; sfx.rattle(); vibrate(30);
      setTimeout(() => ctx.act({ type: 'spin' }).catch(() => {}).then(() => { K.busy = false; }), 900);
    } }, 'Spin the spinner');
    put(K.main, K.wheel, go);
  } else if (mine && phase === 'press') {
    const btn = el('button', { class: 'sd-alarm', onclick: () => {
      const now = Date.now(); if (now - K.last < 260) return; K.last = now; snd.alarm(); vibrate(25);
      ctx.act({ type: 'press' }).catch(() => {});
    } }, 'Press!');
    put(K.main, el('div', { class: 'sd-need' }, Array.from({ length: v.need }, (_, i) => el('i', { class: i < v.done ? 'on' : '' }))), btn);
  } else {
    put(K.main, el('div', { class: 'sd-wheel', style: { opacity: .35, transform: 'none' } }, el('div', { class: 'sd-wheel-hub' }, v.spin ? v.spin.toUpperCase() : 'Zzz')));
  }
  put(K.pills, pillRow(v, ctx, id => v.pos[id]));
  if (mine && !K.was) vibrate(30);
  K.was = mine;
  if (v.event && v.event.type === 'wake' && v.event.seq !== K.wakeSeen) { if (K.wakeSeen != null) { snd.boing(); if (v.event.by === me) vibrate([80, 60, 120]); } K.wakeSeen = v.event.seq; }
}
