// Orchard Harvest — shared art (spinner wedges, fruit).
export const FRUIT_COL = [['#e63946', '#a3202d'], ['#9ccc3c', '#5f8a14'], ['#8e44ad', '#5b2478'], ['#ff9f1c', '#b86a00']];
const BIRD = '<path d="M-8 6Q-26 -2 -30 14Q-14 12 -6 14Z" fill="#2c2840" stroke="#14101f" stroke-width="2.500" stroke-linejoin="round"/><ellipse cx="0" cy="4" rx="17" ry="13" fill="#3a3550" stroke="#14101f" stroke-width="3"/><path d="M-6 2Q-14 -10 -22 -2Q-12 10 -6 2Z" fill="#5a5575" stroke="#14101f" stroke-width="2.500"/><circle cx="12" cy="-8" r="9" fill="#3a3550" stroke="#14101f" stroke-width="3"/><path d="M19-11L31-5 19-3Z" fill="#ffb703" stroke="#b37a00" stroke-width="2" stroke-linejoin="round"/><circle cx="14" cy="-10" r="3.500" fill="#fff"/><circle cx="15" cy="-10" r="1.800" fill="#111"/>';
const DOG = '<ellipse cx="0" cy="2" rx="17" ry="15" fill="#d9a066" stroke="#7a4a1f" stroke-width="3"/><path d="M-14-8Q-24 4-17 16Q-8 8-8-6Z" fill="#8a5a2b" stroke="#5a3318" stroke-width="2.5"/><path d="M14-8Q24 4 17 16Q8 8 8-6Z" fill="#8a5a2b" stroke="#5a3318" stroke-width="2.5"/><circle cx="-6" cy="-2" r="2.6" fill="#222"/><circle cx="6" cy="-2" r="2.6" fill="#222"/><ellipse cx="0" cy="7" rx="6" ry="4.5" fill="#222"/>';
const SPILL = '<path d="M-20-6H12L8 16H-16Z" transform="rotate(-28)" fill="#c98b4a" stroke="#7a4a1f" stroke-width="3" stroke-linejoin="round"/><circle cx="18" cy="12" r="6" fill="#e63946" stroke="#a3202d" stroke-width="2"/><circle cx="26" cy="2" r="6" fill="#e63946" stroke="#a3202d" stroke-width="2"/><circle cx="10" cy="22" r="6" fill="#e63946" stroke="#a3202d" stroke-width="2"/>';
export const SEGS = [
  { fill: '#ef476f', label: '1' }, { fill: '#ff9f1c', label: '2' }, { fill: '#f2c200', label: '3' }, { fill: '#2fbf71', label: '4' },
  { fill: '#4a90d9', label: 'Raven', icon: `<g transform="scale(.8) translate(0 -14)">${BIRD}</g>` },
  { fill: '#a9744a', label: 'Dog', icon: `<g transform="scale(.8) translate(0 -14)">${DOG}</g>` },
  { fill: '#8e44ad', label: 'Spill', icon: `<g transform="scale(.7) translate(0 -14)">${SPILL}</g>` },
];
export const fruitSvg = (i, x, y, r, cls = '', delay = '') => {
  const [c, d] = FRUIT_COL[i % 4];
  return `<g class="${cls}" style="${delay ? `--kb-d:${delay};` : ''}"><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${d}" stroke-width="3"/><ellipse cx="${x - r * .35}" cy="${y - r * .4}" rx="${r * .28}" ry="${r * .18}" fill="#fff" opacity=".55"/><path d="M${x} ${y - r}q${r * .5}-${r * .6} ${r * .9}-${r * .5}q-${r * .3} ${r * .6}-${r * .9} ${r * .5}z" fill="#3aa655" stroke="#1f6b33" stroke-width="2"/></g>`;
};
export const kindText = (l, name) => {
  if (!l) return '';
  if (l.kind === 'pick') return l.delta ? `${name} picked ${l.delta} fruit` : `${name} picked nothing`;
  if (l.kind === 'spill') return l.delta ? `Oh no! ${name}'s basket spilled (${-l.delta} back)` : `${name} spilled an empty basket`;
  return l.delta ? `${l.kind === 'bird' ? 'The raven' : 'The dog'} grabbed ${-l.delta} of ${name}'s fruit!` : `${l.kind === 'bird' ? 'The raven' : 'The dog'} came by but the basket was empty`;
};
