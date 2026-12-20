// 20 Questions — shared look: answer colours and labels.
import { el } from '../net.js';

export const ANS_LABEL = { yes: 'Yes', no: 'No', sometimes: 'Sometimes', unknown: 'Not sure' };
export const ANS_COLOR = { yes: '#2f9d68', no: '#d2563c', sometimes: '#e0a52b', unknown: '#7d8b94' };
export const STARTERS = ['Is it alive?', 'Can you hold it in one hand?', 'Is it bigger than a person?', 'Is it found indoors?', 'Can you eat it?', 'Is it man-made?', 'Does it have wheels?', 'Is it something you wear?', 'Is it used every day?', 'Is it found outside?', 'Does it make a sound?', 'Is it soft?'];

export const CSS = `
.tq-dots { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
.tq-dot { aspect-ratio: 1; border-radius: 50%; background: rgba(255,255,255,.08); box-shadow: inset 0 0 0 2px rgba(255,255,255,.1); display: flex; align-items: center; justify-content: center; font-weight: 800; color: rgba(255,255,255,.35); font-size: 20px; }
.tq-dot.on { color: #fff; box-shadow: none; }
/* personality: 20 lamps that go out; lit = questions left */
.tq-dot { background: radial-gradient(circle at 40% 35%, #fff6c0, #ffc84a 55%, #b8741a); box-shadow: 0 0 14px rgba(255,200,74,.55), inset 0 -3px 4px rgba(120,60,0,.4); color: rgba(60,30,0,.6); border: 3px solid #8a5a1a; font-family: var(--serif); }
.tq-dot.on { background: #0c0d2e; box-shadow: inset 0 3px 6px rgba(0,0,0,.6); border: 3px solid var(--lc, #555); color: var(--lc, #aaa); }
.tq-ans { display: inline-block; border-radius: 8px; padding: 3px 11px; font-weight: 800; font-size: 14px; letter-spacing: .5px; color: #fff; }
`;

export function ansTag(a) { return el('span', { class: 'tq-ans', style: { background: ANS_COLOR[a] } }, ANS_LABEL[a]); }

export function dots(v) {
  // one dot per counted question, coloured by its answer
  const counted = v.log.filter(e => e.n != null);
  return el('div', { class: 'tq-dots' }, Array.from({ length: v.max }, (_, i) => {
    const e = counted[i];
    return el('div', { class: `tq-dot${e ? ' on' : ''}`, style: e ? { '--lc': e.guess ? '#c27ac2' : ANS_COLOR[e.ans] } : null }, i + 1);
  }));
}
