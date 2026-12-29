// Lobby tile art: an illustrated scene per game (TV and phone lobby), plus a plain "what it is" line.
//
// Each ART[id] is a function returning SVG markup for a 320x250 scene (viewBox 0 0 320 250, drawn with
// preserveAspectRatio "xMidYMid slice": the phone tile crops a little off the sides). The bottom ~85px sits under
// the name, so put the hero object in the top 165px, centred (keep key detail within x 30..290). Style: warm, soft-lit "toy photo" illustration: a surface
// that fills the frame (felt, wood, board, water...), objects shaded with gradients (light from the top left),
// soft drop shadows, a slight vignette. No text except what is printed on the game pieces themselves.
//
// The toolkit below keeps every scene consistent and small. Every <defs> id must be unique in the page, so use
// the `u` prefix the scene function is given (u('felt') -> 'pool-felt').
'use strict';

const r1 = (n) => Math.round(n * 10) / 10;
export const kit = {
  // Linear / radial gradient defs. stops: [[offset 0..1, colour, opacity?], ...]
  lin(id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) {
    return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  },
  rad(id, stops, cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy) {
    return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  },
  // Soft blur filter (use once per scene at most; old TVs are slow with many filters).
  blur(id, sd = 3) { return `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`; },
  // Soft elliptical contact shadow (gradient only, no filter).
  shadowDef(id) { return kit.rad(id, [[0, '#000', 0.55], [0.6, '#000', 0.25], [1, '#000', 0]]); },
  shadow(id, cx, cy, rx, ry) { return `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="url(#${id})"/>`; },
  // Dark vignette over the whole frame.
  vignetteDef(id, strength = 0.55) { return kit.rad(id, [[0.45, '#000', 0], [1, '#000', strength]], 0.5, 0.42, 0.75); },
  vignette(id) { return `<rect width="320" height="250" fill="url(#${id})"/>`; },
  // A glossy shaded ball. defs are added to `d` (an array) once per colour.
  ball(d, u, x, y, r, color, { stripe = false, num = null } = {}) {
    const g = u(`ball${color.replace('#', '')}`);
    if (!d.seen) d.seen = new Set();
    if (!d.seen.has(g)) { d.seen.add(g); d.push(kit.rad(g, [[0, '#ffffff'], [0.18, color], [0.75, shade(color, -0.35)], [1, shade(color, -0.6)]], 0.38, 0.32, 0.7, 0.3, 0.25)); }
    const w = u('ballw');
    if (!d.seen.has(w)) { d.seen.add(w); d.push(kit.rad(w, [[0, '#ffffff'], [0.3, '#f4efe4'], [0.8, '#bdb5a5'], [1, '#8d8678']], 0.38, 0.32, 0.7, 0.3, 0.25)); }
    let s = `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="url(#${stripe ? w : g})"/>`;
    if (stripe) s += `<path d="M${r1(x - r * 0.97)} ${r1(y - r * 0.38)}Q${r1(x)} ${r1(y - r * 0.52)} ${r1(x + r * 0.97)} ${r1(y - r * 0.38)}L${r1(x + r * 0.97)} ${r1(y + r * 0.38)}Q${r1(x)} ${r1(y + r * 0.28)} ${r1(x - r * 0.97)} ${r1(y + r * 0.38)}Z" fill="url(#${g})"/>`;
    if (num != null) s += `<circle cx="${r1(x - r * 0.08)}" cy="${r1(y - r * 0.05)}" r="${r1(r * 0.42)}" fill="#fffdf6"/><text x="${r1(x - r * 0.08)}" y="${r1(y + r * 0.13)}" font-size="${r1(r * 0.55)}" font-weight="800" font-family="Inter,Arial,sans-serif" text-anchor="middle" fill="#1a1a1a">${num}</text>`;
    s += `<ellipse cx="${r1(x - r * 0.35)}" cy="${r1(y - r * 0.42)}" rx="${r1(r * 0.28)}" ry="${r1(r * 0.17)}" fill="#fff" opacity=".75" transform="rotate(-30 ${r1(x - r * 0.35)} ${r1(y - r * 0.42)})"/>`;
    return s;
  },
};
// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour.
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('')}`;
}


// ---- Scene helpers --------------------------------------------------------------------------------------------
// kit.use(u) gives a per-scene context: it collects defs; build the whole body string first, then call k.wrap(body).
const FONT = 'Inter,Arial,sans-serif';
const SUIT = {
  h: '<path d="M0 .95C-1.2 0-1.1-.9-.5-.9-.2-.9 0-.7 0-.45 0-.7.2-.9.5-.9 1.1-.9 1.2 0 0 .95Z"/>',
  d: '<path d="M0-1 .7 0 0 1-.7 0Z"/>',
  s: '<path d="M0-1C.2-.5 1-.2 1 .3 1 .8.3.8.1.4.1.8.2.9.35 1L-.35 1C-.2.9-.1.8-.1.4-.3.8-1 .8-1 .3-1-.2-.2-.5 0-1Z"/>',
  c: '<circle cy="-.5" r=".42"/><circle cx="-.48" cy=".12" r=".42"/><circle cx=".48" cy=".12" r=".42"/><path d="M0 0 .22 1-.22 1Z"/>',
};
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
kit.use = (u) => {
  const d = []; d.seen = new Set();
  const once = (id, f) => { if (!d.seen.has(id)) { d.seen.add(id); d.push(f()); } return `url(#${id})`; };
  const k = {
    d, once,
    L: (n, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => once(u(n), () => kit.lin(u(n), stops, x1, y1, x2, y2)),
    R: (n, stops, cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy) => once(u(n), () => kit.rad(u(n), stops, cx, cy, r, fx, fy)),
    // light from top-left: lighter -> darker diagonal gradient of a colour
    g: (c, a = 0.3, b = -0.35) => once(u('g' + c.slice(1) + a + b), () => kit.lin(u('g' + c.slice(1) + a + b), [[0, shade(c, a)], [1, shade(c, b)]], 0, 0, 1, 1)),
    gv: (c, a = 0.3, b = -0.35) => once(u('v' + c.slice(1) + a + b), () => kit.lin(u('v' + c.slice(1) + a + b), [[0, shade(c, a)], [1, shade(c, b)]], 0, 0, 0, 1)),
    // glossy sphere-ish radial of a colour
    sp: (c) => once(u('s' + c.slice(1)), () => kit.rad(u('s' + c.slice(1)), [[0, shade(c, 0.75)], [0.25, shade(c, 0.1)], [0.8, shade(c, -0.35)], [1, shade(c, -0.55)]], 0.36, 0.3, 0.75, 0.3, 0.25)),
    sh: (x, y, rx, ry, o = 1) => { const id = once(u('sh'), () => kit.shadowDef(u('sh'))); return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${id}" opacity="${o}"/>`; },
    vig: (s = 0.55) => { const id = once(u('vig'), () => kit.vignetteDef(u('vig'), s)); return `<rect width="320" height="250" fill="${id}"/>`; },
    // full-frame backdrop: radial gradient (centre colour c0 -> edge c2)
    bg: (c0, c1, c2) => `<rect width="320" height="250" fill="${k.R('bg', [[0, c0], [0.65, c1], [1, c2]], 0.5, 0.4, 0.85)}"/>`,
    // wooden planks across the frame (horizontal boards)
    wood: (base = '#9a6a3c', n = 5, y0 = 0, y1 = 250) => {
      let s = `<rect y="${y0}" width="320" height="${y1 - y0}" fill="${k.gv(base, 0.1, -0.25)}"/>`; const h = (y1 - y0) / n;
      for (let i = 0; i < n; i++) { const y = y0 + i * h; s += `<rect y="${r1(y)}" width="320" height="${r1(h)}" fill="${i % 2 ? '#000' : '#fff'}" opacity=".05"/><path d="M0 ${r1(y)}H320" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/>`;
        for (let j = 0; j < 4; j++) s += `<path d="M${(j * 97 + i * 41) % 260 - 20} ${r1(y + h * (0.25 + 0.17 * j))}q60 -4 120 0t110 -2" fill="none" stroke="#000" stroke-opacity=".1" stroke-width="1.2"/>`; }
      return s;
    },
    box: (x, y, w, h, c, rx = 4, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}" fill="${k.g(c)}" ${extra}/>`,
    star: (x, y, R, rin, n, fill, extra = '') => { let p = ''; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? rin : R; p += `${i ? 'L' : 'M'}${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; } return `<path d="${p}Z" fill="${fill}" ${extra}/>`; },
    suit: (s, x, y, z, c) => `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(z)})" fill="${c || (s === 'h' || s === 'd' ? '#c8262f' : '#1a1a22')}">${SUIT[s]}</g>`,
    text: (t, x, y, size, fill, extra = '') => `<text x="${r1(x)}" y="${r1(y)}" font-size="${r1(size)}" font-weight="800" font-family="${FONT}" text-anchor="middle" fill="${fill}" ${extra}>${t}</text>`,
    // playing card centred at x,y. opts: r rank, s suit, back colour (face-down)
    card: (x, y, w, h, rot = 0, o = {}) => {
      let s = `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${rot})"><rect x="${r1(-w / 2 + 2)}" y="${r1(-h / 2 + 3)}" width="${w}" height="${h}" rx="${r1(w * 0.07)}" fill="#000" opacity=".3"/>`;
      if (o.back) {
        const id = u(`cb${o.back.slice(1)}${w}`), pat = once(u('cp' + o.back.slice(1)), () => `<pattern id="${u('cp' + o.back.slice(1))}" patternUnits="userSpaceOnUse" width="7" height="7"><path d="M0 3.5 3.5 0 7 3.5 3.5 7Z" fill="none" stroke="#fff" stroke-opacity=".4"/></pattern>`);
        once(id, () => `<g id="${id}"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r1(w * 0.07)}" fill="#f6f0e0"/><rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="${w - 6}" height="${h - 6}" rx="${r1(w * 0.05)}" fill="${k.g(o.back, 0.15, -0.3)}"/><rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="${w - 6}" height="${h - 6}" rx="${r1(w * 0.05)}" fill="${pat}"/></g>`);
        s += `<use xlink:href="#${id}"/>`;
      } else {
        const col = o.color || (o.s === 'h' || o.s === 'd' ? '#c8262f' : '#1a1a22');
        s += `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r1(w * 0.07)}" fill="${k.gv('#fbf6ea', 0.3, -0.08)}"/>`;
        if (o.r) s += k.text(o.r, -w / 2 + w * 0.2, -h / 2 + h * 0.2, w * 0.27, col) + k.suit(o.s, -w / 2 + w * 0.2, -h / 2 + h * 0.31, w * 0.1, col);
        if (o.s) s += k.suit(o.s, w * 0.04, h * 0.06, w * (o.big || 0.3), col);
      }
      return s + '</g>';
    },
    // 6-sided die (front face only + thickness). v = 1..6
    die: (x, y, s, v, rot = 0, c = '#f7f1e2', pip = '#1d1d22') => {
      const p = PIPS[v].map(([a, b]) => `<circle cx="${r1(a * s * 0.25)}" cy="${r1(b * s * 0.25)}" r="${r1(s * 0.075)}"/>`).join('');
      return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${rot})"><rect x="${r1(-s / 2 + 3)}" y="${r1(-s / 2 + 5)}" width="${s}" height="${s}" rx="${r1(s * 0.2)}" fill="#000" opacity=".3"/><rect x="${r1(-s / 2)}" y="${r1(-s / 2 + 3)}" width="${s}" height="${s}" rx="${r1(s * 0.2)}" fill="${shade(c, -0.35)}"/><rect x="${r1(-s / 2)}" y="${r1(-s / 2)}" width="${s}" height="${s}" rx="${r1(s * 0.2)}" fill="${k.g(c, 0.4, -0.15)}"/><g fill="${pip}">${p}</g></g>`;
    },
    // poker chip (top view with thickness)
    chip: (x, y, r, c, n = 1) => {
      let s = '';
      for (let i = 0; i < n; i++) { const yy = y - i * 4.5;
        s += `<ellipse cx="${r1(x)}" cy="${r1(yy + 4)}" rx="${r}" ry="${r1(r * 0.55)}" fill="${shade(c, -0.5)}"/><rect x="${r1(x - r)}" y="${r1(yy)}" width="${r * 2}" height="4" fill="${shade(c, -0.4)}"/><ellipse cx="${r1(x)}" cy="${r1(yy)}" rx="${r}" ry="${r1(r * 0.55)}" fill="${k.g(c, 0.25, -0.25)}"/><ellipse cx="${r1(x)}" cy="${r1(yy)}" rx="${r1(r * 0.82)}" ry="${r1(r * 0.45)}" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="5 6" opacity=".9"/><ellipse cx="${r1(x)}" cy="${r1(yy)}" rx="${r1(r * 0.5)}" ry="${r1(r * 0.27)}" fill="${shade(c, -0.15)}" stroke="#fff" stroke-opacity=".5"/>`; }
      return s;
    },
    // peg / pawn person
    pawn: (x, y, s, c) => `${k.sh(x + 4 * s, y + 1, 11 * s, 4 * s)}<g transform="translate(${r1(x)} ${r1(y)}) scale(${s})"><path d="M-9 0Q-9-4-5-6Q-3-18 0-22Q3-18 5-6Q9-4 9 0Z" fill="${k.g(c, 0.3, -0.4)}"/><circle cy="-26" r="6.5" fill="${k.sp(c)}"/></g>`,
    // letter tile
    letter: (x, y, s, ch, rot = 0, c = '#f1dfb0', ink = '#3a2a16') => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${rot})"><rect x="${r1(-s / 2 + 1.5)}" y="${r1(-s / 2 + 3)}" width="${s}" height="${s}" rx="${r1(s * 0.14)}" fill="#000" opacity=".3"/><rect x="${r1(-s / 2)}" y="${r1(-s / 2 + 2)}" width="${s}" height="${s}" rx="${r1(s * 0.14)}" fill="${shade(c, -0.35)}"/><rect x="${r1(-s / 2)}" y="${r1(-s / 2)}" width="${s}" height="${s}" rx="${r1(s * 0.14)}" fill="${k.g(c, 0.35, -0.12)}"/>${k.text(ch, 0, s * 0.3, s * 0.78, ink)}</g>`,
    wrap: (body) => `<defs>${d.join('')}</defs>${body}`,
  };
  return k;
};

// What each game is, in plain words (shown above the name).
export const KIND = {
  hearts: 'Dodge the hearts', spades: 'Bid tricks with a partner', crazyeights: 'Eights are wild', war: 'Higher card wins the pile',
  spoons: 'Grab a spoon, fast', doodle: 'Draw it, they guess it', oddoneout: 'Spot the bluffer', fibfinder: 'Fool friends with fakes',
  airhockey: 'Table hockey, real time', blackjack: 'Card game vs the dealer', cheat: 'Bluffing card game', checkers: 'Classic board game',
  chess: 'Classic strategy', chinesecheckers: 'Star-shaped marble race', connectfour: 'Four in a row', conquest: 'Conquer the map',
  cuppong: 'Throw it in the cups', darts: 'Pub darts', minigolf: '3D courses, phone putter', dominoes: 'Match the tiles', euchre: 'Trick-taking with partners',
  ginrummy: 'Two-player rummy', gofish: 'Ask for cards, collect sets', guessface: 'Guess the hidden face', hangman: 'Guess the word',
  hippos: 'Marble-gobbling frenzy', icebreak: 'Tap ice, save the critter', ladders: 'Climb ladders, ride slides', landlord: 'Buy property, charge rent',
  lifepath: 'Life-journey board game', mahjong: 'Classic tile game', mancala: 'Sow the seeds', memory: 'Flip and match pairs',
  mousetrap: 'Build the trap', mystery: 'Whodunit deduction', orchard: 'Beat the raven to the fruit', pawnrush: 'Card-driven race home',
  poker: 'Texas Hold’em poker', pool: '8-ball billiards', poprace: 'Pop the dice, race home', quizboard: 'Trivia board with buzzers',
  reflex: 'Do what it says, fast', seabattle: 'Hide your fleet, sink theirs', sleepydad: 'Sneak past the sleeper', snotgame: "Pull the goo, don't pop it",
  solitaire: 'Klondike race', spinsolve: 'Spin it, solve it', stacktower: "Pull blocks, don't topple it", stackwords: 'Stackable word tiles',
  sudokurace: 'Head-to-head sudoku', sweettrail: 'Candy-coloured trail race', tensteps: 'Ten-phase rummy', twentyq: 'Yes/no guessing game',
  wildcards: 'Match colours and numbers', wordhunt: 'Find words in a letter grid', wordtiles: 'Crossword board game', yacht: 'Five-dice scoring',
};

// ---- Scenes ---------------------------------------------------------------------------------------------------
export const ART = {
  pool(u) {
    const d = [kit.rad(u('felt'), [[0, '#2f9a63'], [0.7, '#1b6d43'], [1, '#0e3f27']], 0.5, 0.35, 0.8),
      kit.lin(u('rail'), [[0, '#8a4f26'], [0.5, '#5e3216'], [1, '#3a1d0b']]), kit.lin(u('cue'), [[0, '#f3dfb0'], [0.75, '#d8b77a'], [0.76, '#2a1a10'], [1, '#14100c']], 0, 0, 1, 0),
      kit.shadowDef(u('sh')), kit.vignetteDef(u('vig'))];
    const cols = ['#f2c230', '#2a5bd7', '#d8342c', '#6a3fb3', '#f07f22', '#1f8a4a', '#8e1f2a', '#151515'];
    let balls = '', shadows = '';
    const R = 14.5, cx = 196, cy = 78, rows = [[1], [9, 2], [10, 8, 3], [11, 4, 14, 5]];
    rows.forEach((row, i) => row.forEach((n, j) => {
      const x = cx + i * R * 1.75, y = cy + (j - (row.length - 1) / 2) * R * 2.02;
      shadows += kit.shadow(u('sh'), x + 3, y + 7, R * 1.15, R * 0.55);
      balls += kit.ball(d, u, x, y, R, n === 8 ? '#151515' : cols[(n - 1) % 8], { stripe: n > 8, num: n });
    }));
    const cueBall = kit.ball(d, u, 92, 116, 14.5, '#f7f3e8'); // build every piece before joining the defs
    return `<defs>${d.join('')}</defs>
      <rect width="320" height="250" fill="url(#${u('felt')})"/>
      <path d="M0 0H320V18H0Z" fill="url(#${u('rail')})"/><path d="M0 18H320" stroke="#0b2f1d" stroke-width="3"/>
      <circle cx="300" cy="10" r="15" fill="#0a0a0a"/><circle cx="160" cy="6" r="12" fill="#0a0a0a"/>
      ${[40, 80, 120, 200, 240, 280].map(x => `<circle cx="${x}" cy="9" r="2" fill="#f2e7c8" opacity=".85"/>`).join('')}
      ${shadows}${balls}
      <g transform="rotate(-24 76 126)"><rect x="-150" y="122.5" width="210" height="8" rx="4" fill="url(#${u('cue')})"/><rect x="56" y="122.5" width="6" height="8" rx="2" fill="#f7f7f2"/><rect x="60" y="123" width="3.5" height="7" rx="1.5" fill="#3d6fa8"/></g>
      ${kit.shadow(u('sh'), 98, 128, 18, 8)}${cueBall}
      <path d="M108 110L178 85" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 5" opacity=".55"/>
      ${kit.vignette(u('vig'))}`;
  },
  chess(u) {
    const d = [kit.lin(u('bg'), [[0, '#2b1d14'], [1, '#120c08']]), kit.lin(u('lt'), [[0, '#f0dcb4'], [1, '#d9bd8a']]), kit.lin(u('dk'), [[0, '#8a5a34'], [1, '#5e3a1d']]),
      kit.lin(u('wp'), [[0, '#ffffff'], [0.5, '#efe7d6'], [1, '#b8ac94']], 0, 0, 1, 0), kit.lin(u('bp'), [[0, '#4a4a52'], [0.45, '#25252b'], [1, '#0d0d10']], 0, 0, 1, 0),
      kit.shadowDef(u('sh')), kit.vignetteDef(u('vig'), 0.6)];
    // board in perspective: rows shrink toward the top
    let sq = '';
    const top = 40, bot = 250, n = 8, yAt = (i) => top + (bot - top) * Math.pow(i / n, 1.25), xAt = (j, y) => { const w = 150 + (y - top) * 1.55; return 160 + (j / n - 0.5) * w * 2; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const y0 = yAt(i), y1 = yAt(i + 1);
      sq += `<path d="M${r1(xAt(j, y0))} ${r1(y0)}L${r1(xAt(j + 1, y0))} ${r1(y0)}L${r1(xAt(j + 1, y1))} ${r1(y1)}L${r1(xAt(j, y1))} ${r1(y1)}Z" fill="url(#${u((i + j) % 2 ? 'dk' : 'lt')})"/>`;
    }
    const king = (x, y, s, f) => `${kit.shadow(u('sh'), x + 6 * s, y + 2, 22 * s, 6 * s)}<g transform="translate(${x} ${y}) scale(${s})" fill="url(#${u(f)})">
      <path d="M-20 0h40l-3-8h-34z"/><path d="M-15 -8c3-10 6-22 6-38h18c0 16 3 28 6 38z"/><ellipse cx="0" cy="-46" rx="14" ry="5"/>
      <path d="M-11 -50c-4-8 0-16 11-17 11 1 15 9 11 17z"/><rect x="-2.5" y="-80" width="5" height="14" rx="1.5"/><rect x="-7" y="-75" width="14" height="4.5" rx="1.5"/></g>`;
    const pawn = (x, y, s, f) => `${kit.shadow(u('sh'), x + 5 * s, y + 2, 16 * s, 5 * s)}<g transform="translate(${x} ${y}) scale(${s})" fill="url(#${u(f)})">
      <path d="M-14 0h28l-2-6h-24z"/><path d="M-9 -6c2-8 4-14 4-22h10c0 8 2 14 4 22z"/><ellipse cx="0" cy="-28" rx="9" ry="3.5"/><circle cx="0" cy="-38" r="9"/></g>`;
    const knight = (x, y, s, f) => `${kit.shadow(u('sh'), x + 6 * s, y + 2, 20 * s, 6 * s)}<g transform="translate(${x} ${y}) scale(${s})" fill="url(#${u(f)})">
      <path d="M-18 0h36l-3-7h-30z"/><path d="M-13 -7c0-14 2-22 8-30-6 2-12 0-14-6l12-14c2-6 8-10 16-9 10 2 14 14 12 32-1 10-2 18 1 27z"/><circle cx="2" cy="-48" r="1.8" fill="#000" opacity=".5"/></g>`;
    return `<defs>${d.join('')}</defs><rect width="320" height="250" fill="url(#${u('bg')})"/>${sq}
      ${pawn(96, 118, 0.9, 'bp')}${knight(224, 128, 1.05, 'bp')}${king(152, 160, 1.3, 'wp')}${pawn(256, 186, 1.2, 'wp')}
      ${kit.vignette(u('vig'))}`;
  },
  airhockey(u) {
    const k = kit.use(u);
    const holes = k.once(u('holes'), () => `<pattern id="${u('holes')}" patternUnits="userSpaceOnUse" width="9" height="9"><circle cx="4.5" cy="4.5" r="0.9" fill="#0b3a5c" opacity=".55"/></pattern>`);
    const mallet = (x, y, c) => `${k.sh(x + 5, y + 8, 31, 12)}<circle cx="${x}" cy="${y}" r="27" fill="${shade(c, -0.5)}"/><circle cx="${x}" cy="${y - 2}" r="27" fill="${k.g(c, 0.35, -0.3)}"/><circle cx="${x}" cy="${y - 2}" r="19" fill="none" stroke="${shade(c, -0.4)}" stroke-width="2.5"/><circle cx="${x}" cy="${y - 4}" r="11" fill="${k.sp(c)}"/><ellipse cx="${x - 4}" cy="${y - 9}" rx="4" ry="2.5" fill="#fff" opacity=".7"/>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#5fc3ea'], [0.6, '#2b8fc4'], [1, '#14527f']], 0.5, 0.4, 0.85)}"/><rect width="320" height="250" fill="${holes}"/>
      <rect width="320" height="22" fill="${k.gv('#20242c', 0.2, -0.4)}"/><path d="M0 22H320" stroke="#000" stroke-opacity=".45" stroke-width="3"/>
      <path d="M118 0H202V22H118Z" fill="#05070a"/><path d="M118 22H202" stroke="#e03a3a" stroke-width="3"/>
      <path d="M0 112H320" stroke="#e8404a" stroke-width="4" opacity=".9"/><circle cx="160" cy="112" r="40" fill="none" stroke="#e8404a" stroke-width="3.5" opacity=".9"/><circle cx="160" cy="112" r="5" fill="#e8404a"/>
      <path d="M118 22A42 42 0 0 0 202 22" fill="none" stroke="#e8404a" stroke-width="3" opacity=".9"/>
      <path d="M198 98L236 70M205 106L244 82M192 90L222 62" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>
      ${mallet(110, 140, '#d8342c')}${mallet(226, 62, '#2a5bd7')}
      ${k.sh(190, 108, 17, 7)}<circle cx="187" cy="103" r="15" fill="#0d1218"/><circle cx="187" cy="101" r="15" fill="${k.g('#2c3340', 0.5, -0.3)}"/><circle cx="187" cy="101" r="10" fill="none" stroke="#e8c04a" stroke-width="2"/>
      ${k.vig(0.6)}`;
    return k.wrap(body);
  },
  blackjack(u) {
    const k = kit.use(u);
    const chips = (x, y, c, n) => k.chip(x, y, 22, c, n);
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#1f9a6a'], [0.6, '#0f6b48'], [1, '#063a28']], 0.5, 0.35, 0.85)}"/>
      <path d="M20 4Q160 128 300 4" fill="none" stroke="#e8c76a" stroke-width="3" opacity=".7"/><path d="M34 -6Q160 112 286 -6" fill="none" stroke="#e8c76a" stroke-width="1.4" opacity=".45"/>
      ${k.card(118, 44, 50, 70, -6, { back: '#2a4fa8' })}${k.card(148, 48, 50, 70, 2, { r: '7', s: 'd', big: 0.26 })}
      ${k.card(140, 122, 70, 98, -12, { r: 'A', s: 's', big: 0.42 })}${k.card(186, 118, 70, 98, 9, { r: 'K', s: 'h', big: 0.3 })}
      ${chips(60, 114, '#d8342c', 4)}${chips(60, 150, '#1f1f26', 3)}${chips(262, 128, '#2a5bd7', 5)}${chips(236, 156, '#e8b03a', 2)}
      ${k.vig(0.6)}`;
    return k.wrap(body);
  },
  cheat(u) {
    const k = kit.use(u);
    const pile = [[-4, 0], [5, -3], [-8, -6], [3, -9], [-2, -12], [8, -15]].map(([a, b], i) => k.card(88 + a * 1.6, 108 + b * 1.4, 64, 90, a * 2.2 + i * 3 - 6, { back: '#7a2a8a' })).join('');
    const fan = [-36, -12, 12, 36].map((a, i) => { const r = a * Math.PI / 180; return `<g transform="rotate(${a} 196 200)">${k.card(196, 122, 62, 88, 0, { r: ['J', 'Q', 'K', 'A'][i], s: ['c', 'h', 's', 'd'][i], big: 0.28 })}</g>`; }).join('');
    const eye = (x) => `<ellipse cx="${x}" cy="58" rx="12" ry="9" fill="#fffdf4"/><circle cx="${x + 5}" cy="59" r="5" fill="#1a1020"/><circle cx="${x + 7}" cy="57" r="1.6" fill="#fff"/><path d="M${x - 14} 45Q${x} ${x < 90 ? 54 : 42} ${x + 13} ${x < 90 ? 42 : 50}" fill="none" stroke="#2a1530" stroke-width="3.4" stroke-linecap="round"/>`;
    const body = `${k.wood('#4a2a3c', 6)}<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff', 0.22], [0.7, '#000', 0.1], [1, '#000', 0.5]], 0.5, 0.4, 0.8)}"/>
      ${k.sh(92, 164, 56, 14)}${pile}${eye(72)}${eye(106)}
      ${k.sh(200, 190, 70, 12)}${fan}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  checkers(u) {
    const k = kit.use(u);
    const top = 18, bot = 250, n = 8, yAt = (i) => top + (bot - top) * Math.pow(i / n, 1.08), xAt = (j, y) => 160 + (j / n - 0.5) * (118 + (y - top) * 0.6) * 2;
    let sq = '';
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const y0 = yAt(i), y1 = yAt(i + 1), dark = (i + j) % 2 === 1;
      sq += `<path d="M${r1(xAt(j, y0))} ${r1(y0)}L${r1(xAt(j + 1, y0))} ${r1(y0)}L${r1(xAt(j + 1, y1))} ${r1(y1)}L${r1(xAt(j, y1))} ${r1(y1)}Z" fill="${dark ? k.g('#a82a26', 0.15, -0.3) : k.g('#2a2220', 0.25, -0.3)}"/>`;
    }
    const pcs = [[0, 1, 0], [0, 5, 0], [1, 2, 0], [1, 6, 0], [2, 5, 0], [3, 2, 0], [3, 4, 1], [4, 3, 1, 1], [4, 7, 1], [5, 0, 1], [5, 4, 1]].map(([i, j, red, king]) => {
      const y0 = yAt(i), y1 = yAt(i + 1), ym = (y0 + y1) / 2, w = xAt(1, ym) - xAt(0, ym); return { x: (xAt(j, ym) + xAt(j + 1, ym)) / 2, y: ym + (y1 - y0) * 0.18, r: w * 0.44, red, king }; });
    const disc = (p) => { const c = p.red ? '#f1e6c8' : '#1c1c20', t = p.r * 0.34, rx = p.r, ry = p.r * 0.55;
      return k.sh(p.x + 3, p.y + 3, rx * 1.1, ry * 0.9) + `<ellipse cx="${r1(p.x)}" cy="${r1(p.y)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${shade(c, -0.55)}"/><rect x="${r1(p.x - rx)}" y="${r1(p.y - t)}" width="${r1(rx * 2)}" height="${r1(t)}" fill="${shade(c, -0.4)}"/><ellipse cx="${r1(p.x)}" cy="${r1(p.y - t)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${k.g(c, 0.35, -0.2)}"/><ellipse cx="${r1(p.x)}" cy="${r1(p.y - t)}" rx="${r1(rx * 0.72)}" ry="${r1(ry * 0.72)}" fill="none" stroke="${shade(c, -0.45)}" stroke-width="1.6"/><ellipse cx="${r1(p.x - rx * 0.3)}" cy="${r1(p.y - t - ry * 0.3)}" rx="${r1(rx * 0.25)}" ry="${r1(ry * 0.14)}" fill="#fff" opacity=".4"/>`; };
    const crown = (p) => { const x = p.x, y = p.y - p.r * 0.18, w = p.r * 0.7; return `<path d="M${r1(x - w)} ${r1(y)}L${r1(x - w)} ${r1(y - w * 0.9)}L${r1(x - w * 0.5)} ${r1(y - w * 0.4)}L${r1(x)} ${r1(y - w * 1.1)}L${r1(x + w * 0.5)} ${r1(y - w * 0.4)}L${r1(x + w)} ${r1(y - w * 0.9)}L${r1(x + w)} ${r1(y)}Z" fill="${k.g('#fff0a0', 0.2, -0.3)}" stroke="#7a5410" stroke-width="1"/>`; };
    const body = `<rect width="320" height="250" fill="${k.gv('#5a3418', 0.1, -0.5)}"/>${sq}
      ${pcs.map(p => disc(p) + (p.king ? disc({ ...p, y: p.y - p.r * 0.4 }) + crown({ ...p, y: p.y - p.r * 0.4 }) : '')).join('')}
      ${k.vig(0.6)}`;
    return k.wrap(body);
  },
  chinesecheckers(u) {
    const k = kit.use(u);
    const s = 10.4, cx = 160, cy = 80, pts = [];
    const P = (q, r) => [cx + s * (q + r / 2), cy + s * 0.866 * r];
    const tips = [[8, -4, -4], [4, 4, -8], [-4, 8, -4], [-8, 4, 4], [-4, -4, 8], [4, -8, 4]], vals = [[4, 0, -4], [0, 4, -4], [-4, 4, 0], [-4, 0, 4], [0, -4, 4], [4, -4, 0]];
    let poly = '';
    tips.forEach((t, i) => { [t, vals[i]].forEach((c, m) => { const [px, py] = P(c[0], c[2]); const f = m ? 1.04 : 1.1; poly += `${poly ? 'L' : 'M'}${r1(cx + (px - cx) * f)} ${r1(cy + (py - cy) * f)}`; }); });
    const cols = { x1: '#d8342c', x2: '#2a5bd7', y1: '#f2c230', y2: '#1f8a4a', z1: '#6a3fb3', z2: '#f4f0e4' };
    let holes = '', marbles = '';
    const mk = (c) => `<g id="${u('m' + c.slice(1))}"><circle r="4.8" fill="${k.sp(c)}"/><circle cx="-1.6" cy="-1.8" r="1.1" fill="#fff" opacity=".85"/></g>`;
    Object.values(cols).forEach(c => k.d.push(mk(c)));
    for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) { const z = -x - y; if (z < -8 || z > 8) continue;
      if (!((x >= -4 && y >= -4 && z >= -4) || (x <= 4 && y <= 4 && z <= 4))) continue;
      const [px, py] = P(x, z); let c = null;
      if (x >= 5) c = cols.x1; else if (x <= -5) c = cols.x2; else if (y >= 5) c = cols.y1; else if (y <= -5) c = cols.y2; else if (z >= 5) c = cols.z1; else if (z <= -5) c = cols.z2;
      holes += `M${r1(px - 3.6)} ${r1(py)}a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0-7.2 0`;
      if (c) marbles += `<use xlink:href="#${u('m' + c.slice(1))}" x="${r1(px)}" y="${r1(py)}"/>`;
    }
    holes = `<path d="${holes}" fill="#3a2008" opacity=".8"/>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#2a5a74'], [0.6, '#173a52'], [1, '#0a1b2b']], 0.5, 0.35, 0.85)}"/>
      <path d="${poly}Z" fill="#000" opacity=".4" transform="translate(4 7)"/><path d="${poly}Z" fill="${k.g('#e0a850', 0.2, -0.3)}" stroke="#8a5a1c" stroke-width="3" stroke-linejoin="round"/>
      ${holes}${marbles}${k.vig(0.55)}`;
    return k.wrap(body);
  },
  connectfour(u) {
    const k = kit.use(u);
    const cs = 25, gx = 160 - cs * 3.5, gy = 28;
    const grid = ['.......', '...Y...', '..YR...', '.YRRR..', 'RYRYYR.', 'YRYRRYR'].map(r => r.split(''));
    let cells = '';
    grid.forEach((row, i) => row.forEach((c, j) => { const x = gx + cs * (j + 0.5) + 0, y = gy + cs * (i + 0.5);
      if (c === '.') cells += `<circle cx="${x}" cy="${y}" r="9.6" fill="#caa86a"/><circle cx="${x}" cy="${y + 1.5}" r="9.6" fill="#7a5a28" opacity=".5"/><circle cx="${x}" cy="${y}" r="9.6" fill="${k.R('hole', [[0.6, '#e8cf94'], [1, '#6b4c20']], 0.5, 0.7, 0.6)}" opacity=".55"/>`;
      else cells += `<circle cx="${x}" cy="${y}" r="10" fill="${k.sp(c === 'R' ? '#d8302c' : '#f2c62a')}"/><circle cx="${x}" cy="${y}" r="6.4" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="1.5"/>`; }));
    const bw = cs * 7 + 14, bh = cs * 6 + 14;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#ffe9b8'], [0.7, '#f0b86a'], [1, '#a8602c']], 0.5, 0.3, 0.9)}"/>
      ${k.sh(165, gy + bh - 4, 100, 12)}<rect x="${gx - 7 + 5}" y="${gy - 7 + 6}" width="${bw}" height="${bh}" rx="10" fill="#000" opacity=".3"/>
      <rect x="${gx - 7}" y="${gy - 7}" width="${bw}" height="${bh}" rx="10" fill="${k.g('#2f6fe0', 0.35, -0.35)}"/><rect x="${gx - 3}" y="${gy - 3}" width="${bw - 8}" height="${bh - 8}" rx="7" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.5"/>
      ${cells}
      <circle cx="${gx + cs * 3.5}" cy="12" r="10" fill="${k.sp('#f2c62a')}"/><path d="M${gx + cs * 3.5} 24V30" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-dasharray="2 3"/>
      <path d="M${gx + cs * 1.5 - 4} ${gy + cs * 4.5 + 3}L${gx + cs * 4.5 + 4} ${gy + cs * 1.5 - 3}" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".0"/>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  conquest(u) {
    const k = kit.use(u);
    const land = [['M40 34Q72 18 112 30Q132 38 130 60Q122 78 102 82Q90 100 78 94Q66 76 50 68Q34 56 40 34Z', '#c8643a'], ['M96 106Q120 100 128 122Q126 146 110 160Q96 150 94 128Z', '#7aa04a'],
      ['M150 40Q172 26 198 32Q208 48 192 58Q174 62 160 58Z', '#6a5ab0'], ['M158 70Q184 64 204 78Q208 104 194 128Q178 144 168 128Q154 104 158 70Z', '#e0a838'],
      ['M206 34Q242 22 282 36Q298 56 286 78Q264 92 240 84Q214 78 210 56Z', '#3f9a90'], ['M242 114Q270 106 288 122Q286 142 262 148Q242 140 242 114Z', '#b04a6a']];
    const cyl = (x, y, c, n = 1) => { let s = ''; for (let i = 0; i < n; i++) { const yy = y - i * 6; s += `<ellipse cx="${x}" cy="${yy + 5}" rx="7" ry="3.2" fill="${shade(c, -0.5)}"/><rect x="${x - 7}" y="${yy}" width="14" height="5" fill="${k.g(c, 0.1, -0.4)}"/><ellipse cx="${x}" cy="${yy}" rx="7" ry="3.2" fill="${k.g(c, 0.5, -0.1)}"/>`; } return s; };
    const flag = (x, y, c) => `${k.sh(x + 3, y + 2, 9, 3)}<path d="M${x} ${y}V${y - 22}" stroke="#3a2a1a" stroke-width="2"/><path d="M${x} ${y - 22}h14l-4 5 4 5h-14z" fill="${c}"/>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3f90b8'], [0.65, '#1f5f8a'], [1, '#0b2a4a']], 0.5, 0.35, 0.85)}"/>
      ${[40, 80, 120].map(y => `<path d="M0 ${y}Q160 ${y - 14} 320 ${y}" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="1.5"/>`).join('')}
      ${land.map(([p, c]) => `<path d="${p}" fill="#000" opacity=".3" transform="translate(3 5)"/><path d="${p}" fill="${k.g(c, 0.3, -0.25)}" stroke="${shade(c, -0.55)}" stroke-width="1.6" stroke-linejoin="round"/>`).join('')}
      <path d="M82 40Q86 60 100 70M170 38L176 60M160 90L196 94M226 40Q236 62 262 66M250 124L270 138" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.3" stroke-dasharray="3 3"/>
      ${cyl(66, 52, '#d83a30', 3)}${cyl(100, 58, '#d83a30', 2)}${cyl(118, 126, '#2a5bd7', 2)}${cyl(176, 48, '#2a5bd7', 1)}${cyl(180, 100, '#f2c230', 2)}${cyl(248, 56, '#d83a30', 1)}${cyl(264, 70, '#1d1d22', 3)}${cyl(262, 130, '#f2c230', 2)}
      ${flag(222, 62, '#d83a30')}
      <path d="M130 66Q158 36 176 44" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="5 5" stroke-linecap="round" opacity=".8"/><path d="M174 38L184 46 172 52Z" fill="#fff" opacity=".85"/>
      ${k.die(60, 138, 30, 5, -14, '#d83a30', '#fff')}${k.die(96, 148, 30, 3, 12, '#f4efe4')}
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  cuppong(u) {
    const k = kit.use(u);
    const cup = (x, y) => `${k.sh(x + 5, y + 36, 21, 6)}<path d="M${x - 17} ${y}L${x - 12} ${y + 33}Q${x} ${y + 40} ${x + 12} ${y + 33}L${x + 17} ${y}Z" fill="${k.g('#e03a30', 0.25, -0.4)}"/><path d="M${x - 15} ${y + 14}L${x - 13.5} ${y + 22}Q${x} ${y + 28} ${x + 13.5} ${y + 22}L${x + 15} ${y + 14}Q${x} ${y + 20} ${x - 15} ${y + 14}Z" fill="#fff" opacity=".85"/><path d="M${x - 14} ${y + 2}L${x - 10} ${y + 30}" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round"/><ellipse cx="${x}" cy="${y}" rx="17" ry="6.5" fill="#f4a89c"/><ellipse cx="${x}" cy="${y + 1}" rx="14.5" ry="5" fill="#7a1612"/>`;
    let cups = '';
    [[4, 70, 76], [3, 70 + 22, 76], [2, 70 + 44, 76], [1, 70 + 66, 76]].forEach(([n, y]) => { for (let i = 0; i < n; i++) cups += cup(160 + (i - (n - 1) / 2) * 38, y); });
    const body = `${k.wood('#c89658', 6)}<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff', 0.25], [0.6, '#000', 0], [1, '#000', 0.5]], 0.5, 0.4, 0.8)}"/>
      ${cups}
      <path d="M40 150Q120 -10 176 34" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="2 6" stroke-linecap="round" opacity=".85"/>
      ${k.sh(205, 55, 8, 3, 0.8)}<circle cx="196" cy="26" r="9" fill="#000" opacity=".15" transform="translate(4 14)"/><circle cx="196" cy="26" r="10" fill="${k.sp('#f6f2e6')}"/>
      <path d="M170 22L156 24M168 32L152 36M172 14L160 12" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".6"/>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  minigolf(u) {
    const k = kit.use(u);
    const body = `<rect width="320" height="250" fill="${k.L('sky', [[0, '#1b2a5a'], [0.45, '#5a4a8a'], [0.7, '#e08a5a'], [1, '#e0a05a']])}"/>
      <circle cx="246" cy="52" r="24" fill="#ffe9b0"/><circle cx="246" cy="52" r="40" fill="#ffe9b0" opacity=".14"/>
      <path d="M0 150Q60 118 120 140T250 128T320 138V250H0Z" fill="#1c3a34"/>
      <path d="M24 146V96l14-16 14 16v14l16-22 18 22v38Z" fill="#141a2e"/><path d="M34 106h7v10h-7ZM62 118h8v11h-8Z" fill="#ffd27a"/>
      <path d="M-10 262L70 150Q98 118 150 132T262 132L330 178V262Z" fill="${k.gv('#2f9a5c', 0.25, -0.3)}"/>
      <path d="M-10 262L70 150Q98 118 150 132T262 132L330 178" fill="none" stroke="#8a5a30" stroke-width="9" stroke-linejoin="round"/>
      <path d="M-10 259L70 147Q98 115 150 129T262 129L330 175" fill="none" stroke="#d8a868" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="212" cy="172" rx="19" ry="7.5" fill="#07140d"/><path d="M212 172V62" stroke="#f6eedc" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M212 62Q236 60 262 78Q236 84 212 94Z" fill="${k.g('#e8452e', 0.25, -0.25)}"/>
      <path d="M118 208Q160 196 198 178" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="1 10" stroke-linecap="round" opacity=".9"/>
      ${k.sh(104, 224, 25, 7)}<circle cx="100" cy="208" r="18" fill="${k.sp('#f4f4ee')}"/>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  darts(u) {
    const k = kit.use(u);
    const cx = 148, cy = 88, R = 74, rot = -9;
    const arc = (r0, r1_, a0, a1) => { const p = (r, a) => `${r1(cx + r * Math.sin(a))} ${r1(cy - r * Math.cos(a))}`; return `M${p(r0, a0)}L${p(r1_, a0)}A${r1_} ${r1_} 0 0 1 ${p(r1_, a1)}L${p(r0, a1)}A${r0} ${r0} 0 0 0 ${p(r0, a0)}Z`; };
    let segs = '';
    const rings = [[40, 62, 0], [12, 34, 0], [62, 68, 1], [34, 40, 1]];
    for (let i = 0; i < 20; i++) { const a0 = (i * 18 - 9 + rot) * Math.PI / 180, a1 = a0 + 18 * Math.PI / 180, dk = i % 2 === 0;
      rings.forEach(([ra, rb, ring]) => { const c = ring ? (dk ? '#c8262f' : '#1f8a4a') : (dk ? '#1c1c20' : '#efe0b8'); segs += `<path d="${arc(ra, rb, a0, a1)}" fill="${c}"/>`; }); }
    const dart = (tx, ty, ang, fc) => `<g transform="translate(${tx} ${ty}) rotate(${ang}) scale(1.5)"><path d="M0 0L38 0" stroke="#000" stroke-opacity=".3" stroke-width="3" transform="translate(3 4)"/><path d="M0 0L9 0" stroke="#c8ccd2" stroke-width="2"/><rect x="9" y="-3" width="22" height="6" rx="3" fill="${k.gv('#c8ccd2', 0.5, -0.4)}"/><rect x="16" y="-3" width="2" height="6" fill="#000" opacity=".25"/><rect x="22" y="-3" width="2" height="6" fill="#000" opacity=".25"/><path d="M30 0L42 -3 56 -8 52 0 56 8 42 3Z" fill="${fc}"/><path d="M42 -3 56 -8 52 0Z" fill="#fff" opacity=".25"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#4a6a5a'], [0.6, '#2a4038'], [1, '#101a18']], 0.5, 0.35, 0.8)}"/>
      ${[40, 100, 160, 220].map(y => `<path d="M0 ${y}H320" stroke="#000" stroke-opacity=".18" stroke-width="2"/>`).join('')}
      ${k.sh(cx + 8, cy + 10, R + 6, R - 2)}<circle cx="${cx}" cy="${cy}" r="${R + 4}" fill="#16110e"/><circle cx="${cx}" cy="${cy}" r="${R + 4}" fill="none" stroke="#6a4020" stroke-width="3"/>
      ${segs}<circle cx="${cx}" cy="${cy}" r="12" fill="#1f8a4a"/><circle cx="${cx}" cy="${cy}" r="5.2" fill="#c8262f"/><circle cx="${cx - 1.5}" cy="${cy - 1.5}" r="1.6" fill="#fff" opacity=".6"/>
      ${[2, 5, 8, 11, 14, 17].map(i => { const a = (i * 18 + rot) * Math.PI / 180; return `<circle cx="${r1(cx + 70.5 * Math.sin(a))}" cy="${r1(cy - 70.5 * Math.cos(a))}" r="0"/>`; }).join('')}
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1.5"/>
      ${dart(cx + 2, cy - 38, -38, '#2a5bd7')}${dart(cx - 20, cy + 4, -32, '#d8342c')}${dart(cx + 24, cy - 8, -52, '#f2c230')}
      ${k.vig(0.6)}`;
    return k.wrap(body);
  },
  dominoes(u) {
    const k = kit.use(u);
    const half = (v, s) => (PIPS[v] || []).map(([a, b]) => `<circle cx="${r1(a * s * 0.24)}" cy="${r1(b * s * 0.24)}" r="${r1(s * 0.075)}"/>`).join('');
    const dom = (x, y, a, b, rot) => { const w = 66, h = 34;
      return `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-w / 2 + 3}" y="${-h / 2 + 5}" width="${w}" height="${h}" rx="5" fill="#000" opacity=".32"/><rect x="${-w / 2}" y="${-h / 2 + 3}" width="${w}" height="${h}" rx="5" fill="#b8ab8c"/><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5" fill="${k.g('#f6efdc', 0.35, -0.1)}"/><path d="M0 ${-h / 2 + 4}V${h / 2 - 4}" stroke="#7a7060" stroke-width="2"/><g fill="#1c1c22"><g transform="translate(${-w / 4} 0)">${half(a, 34)}</g><g transform="translate(${w / 4} 0)">${half(b, 34)}</g></g></g>`; };
    const ds = [[62, 46, 6, 4, 0], [128, 46, 4, 2, 0], [194, 46, 2, 5, 0], [243, 80, 5, 5, 90], [243, 146, 3, 5, 90], [86, 112, 1, 3, -18], [158, 122, 6, 6, 8], [124, 154, 0, 2, -34]];
    const body = `${k.wood('#c89a60', 5)}<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff', 0.25], [0.6, '#000', 0], [1, '#000', 0.5]], 0.5, 0.4, 0.8)}"/>
      ${ds.map(([x, y, a, b, r]) => dom(x, y, a, b, r)).join('')}${k.vig(0.5)}`;
    return k.wrap(body);
  },
  euchre(u) {
    const k = kit.use(u);
    const jack = (x, y, rot, s) => k.card(x, y, 64, 90, rot, { r: 'J', s, big: 0.0 }) + `<g transform="translate(${x} ${y}) rotate(${rot})">${k.text('J', 0, 4, 40, '#1a1a22')}${k.suit(s, 0, 24, 11, '#1a1a22')}<path d="M-12 -26L-14 -36 -6 -30 0 -40 6 -30 14 -36 12 -26Z" fill="${k.g('#f2c230', 0.3, -0.2)}"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3a5fa8'], [0.6, '#1f3a72'], [1, '#0c1a38']], 0.5, 0.35, 0.85)}"/>
      <circle cx="160" cy="90" r="88" fill="none" stroke="#e8c76a" stroke-width="2" opacity=".35"/>
      ${k.card(110, 104, 64, 90, -14, { r: 'A', s: 's', big: 0.36 })}${jack(210, 100, 12, 'c')}${k.card(160, 124, 64, 90, 2, { r: '9', s: 's', big: 0.34 })}${jack(160, 70, -3, 's')}
      <circle cx="262" cy="148" r="17" fill="#000" opacity=".3" transform="translate(3 4)"/><circle cx="262" cy="148" r="17" fill="${k.sp('#e8b03a')}"/>${k.suit('s', 262, 148, 8.5, '#1a1a22')}
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  ginrummy(u) {
    const k = kit.use(u);
    const row = (x0, y, rs, suits) => rs.map((r, i) => k.card(x0 + i * 40, y, 62, 88, 0, { r, s: suits[i], big: 0.3 })).join('');
    const stock = [0, 1, 2, 3, 4].map(i => k.card(262 - i * 1, 100 - i * 1.6, 62, 88, 2, { back: '#e0a838' })).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#9a2a4a'], [0.6, '#6a1a34'], [1, '#2e0a1a']], 0.5, 0.35, 0.85)}"/>
      ${row(76, 56, ['5', '6', '7'], ['h', 'h', 'h'])}${row(76, 124, ['8', '8', '8', '8'], ['s', 'h', 'd', 'c'])}
      ${stock}${k.card(262, 156, 62, 88, -8, { r: 'Q', s: 'd', big: 0.3 })}
      <path d="M60 100H210" stroke="#e8c76a" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="3 5"/>
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  gofish(u) {
    const k = kit.use(u);
    const fish = (x, y, s, c, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M-40 0Q-62 -26-58 -34-40 -26-30 -14L-34 0 -30 14Q-40 26-58 34-62 26-40 0Z" fill="${shade(c, -0.1)}" transform="translate(-6 0)"/><path d="M-30 0Q-22 -34 8 -36 36 -34 52 0 36 30 8 34-22 34-30 0Z" fill="${k.gv(c, 0.35, -0.3)}"/><path d="M-8 -34Q4 -52 22 -34Z" fill="${shade(c, -0.2)}"/><path d="M-6 20Q4 40 20 28Z" fill="${shade(c, -0.2)}"/><path d="M6 -30Q16 0 6 30" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4"/><circle cx="34" cy="-8" r="7" fill="#fff"/><circle cx="36" cy="-8" r="3.6" fill="#1a1a22"/><circle cx="37" cy="-9.5" r="1.2" fill="#fff"/><path d="M52 6Q46 12 40 8" fill="none" stroke="${shade(c, -0.55)}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="-4" cy="-18" rx="14" ry="6" fill="#fff" opacity=".25"/></g>`;
    const bub = [[48, 40, 7], [64, 70, 4], [262, 36, 8], [252, 64, 5], [278, 90, 4], [40, 110, 5], [270, 130, 6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".18" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/>`).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#5fd0e0'], [0.55, '#1f8fb8'], [1, '#0a3d66']], 0.5, 0.3, 0.9)}"/>
      <path d="M0 10Q60 24 120 8T240 12T320 6" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="3"/>${bub}
      ${[-30, -10, 10, 30].map((a, i) => `<g transform="rotate(${a} 160 215)">${k.card(160, 124, 58, 82, 0, { r: ['A', 'A', '7', '7'][i], s: ['s', 'h', 'd', 'c'][i], big: 0.3 })}</g>`).join('')}
      ${fish(120, 74, 0.95, '#f08a28')}${fish(236, 108, 0.6, '#3f8ae0', -1)}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  guessface(u) {
    const k = kit.use(u);
    const skins = ['#f3c9a0', '#d9a074', '#8a5a3a', '#f6d6b4'], hairs = ['#3a2412', '#d8a02c', '#c8452c', '#1c1c20', '#8a8a92', '#6a3f9a', '#2a7a52', '#e8e0d0'];
    const face = (x, y, i) => { const sk = skins[i % 4], hr = hairs[i % 8];
      return `<g transform="translate(${x} ${y})"><path d="M-17 4Q-19 -22 0 -24 19 -22 17 4Q16 24 0 26-16 24-17 4Z" fill="${k.g(sk, 0.2, -0.2)}"/><path d="M-19 2Q-22 -28 0 -28 22 -28 19 2Q14 -12 0 -12-14 -12-19 2Z" fill="${shade(hr, -0.1)}"/><circle cx="-7" cy="3" r="2.4" fill="#222"/><circle cx="7" cy="3" r="2.4" fill="#222"/><path d="M-6 14Q0 19 6 14" fill="none" stroke="#7a2a2a" stroke-width="2" stroke-linecap="round"/>${i % 3 === 0 ? '<path d="M-10 -1h20" stroke="#222" stroke-width="1.2"/><circle cx="-7" cy="3" r="5.2" fill="none" stroke="#222" stroke-width="1.2"/><circle cx="7" cy="3" r="5.2" fill="none" stroke="#222" stroke-width="1.2"/>' : ''}${i % 4 === 1 ? '<path d="M-8 10Q0 6 8 10L6 12Q0 10-6 12Z" fill="#3a2412"/>' : ''}</g>`; };
    const cw = 54, ch = 66, x0 = 160 - cw * 2 - 9, y0 = 22;
    let cells = '';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const x = x0 + c * (cw + 6) + cw / 2 + 3, y = y0 + r * (ch + 8) + ch / 2, i = r * 4 + c, down = [1, 4, 6].includes(i);
      if (down) cells += `<rect x="${x - cw / 2 + 2}" y="${y - ch / 2 + 6}" width="${cw}" height="${ch * 0.5}" rx="5" fill="#000" opacity=".3"/><rect x="${x - cw / 2}" y="${y - ch / 2 + 22}" width="${cw}" height="${ch - 22}" rx="6" fill="${k.gv('#e8453a', 0.2, -0.4)}"/><path d="M${x - cw / 2 + 4} ${y - ch / 2 + 26}H${x + cw / 2 - 4}" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`;
      else cells += `<rect x="${x - cw / 2 + 2}" y="${y - ch / 2 + 4}" width="${cw}" height="${ch}" rx="6" fill="#000" opacity=".3"/><rect x="${x - cw / 2}" y="${y - ch / 2}" width="${cw}" height="${ch}" rx="6" fill="${k.gv('#fffaf0', 0.2, -0.1)}" stroke="#2a5bd7" stroke-width="3"/>${face(x, y + 2, i)}`; }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#ffd98a'], [0.6, '#f0a24a'], [1, '#a8501e']], 0.5, 0.3, 0.9)}"/>
      <rect x="${x0 - 8}" y="${y0 - 8}" width="${cw * 4 + 18 + 8 + 4}" height="${ch * 2 + 8 + 20}" rx="12" fill="#000" opacity=".3" transform="translate(4 7)"/><rect x="${x0 - 8}" y="${y0 - 8}" width="${cw * 4 + 30}" height="${ch * 2 + 28}" rx="12" fill="${k.g('#2a5bd7', 0.3, -0.35)}"/>
      <rect x="${x0 - 2}" y="${y0 - 2}" width="${cw * 4 + 18}" height="${ch * 2 + 16}" rx="8" fill="#14306e"/>${cells}${k.vig(0.5)}`;
    return k.wrap(body);
  },
  hangman(u) {
    const k = kit.use(u);
    const bx = 160, by = 50, rx = 44, ry = 46;
    let stripes = ''; ['#e8453a', '#f6c445', '#e8453a', '#f6c445', '#e8453a'].forEach((c, i) => { const a = -50 + i * 25; stripes += `<path d="M${bx} ${by - ry}Q${bx + Math.sin(a * Math.PI / 180) * rx * 1.3} ${by} ${bx + Math.sin((a + 25) * Math.PI / 180) * rx * 0.5} ${by + ry}L${bx} ${by + ry}Z" fill="${c}" opacity="0"/>`; });
    const bal = `<ellipse cx="${bx}" cy="${by}" rx="${rx}" ry="${ry}" fill="url(#X)"/>`;
    const lift = k.R('ball', [[0, '#ff9a8a'], [0.45, '#e8453a'], [1, '#8a1c24']], 0.35, 0.3, 0.8);
    const bandc = ['#f6c445', '#fff4d8'];
    let bands = ''; [-30, 0, 30].forEach((o, i) => bands += `<path d="M${bx} ${by - ry}Q${bx + o * 2.4} ${by} ${bx + o * 0.6} ${by + ry - 4}" fill="none" stroke="${i === 1 ? '#f6c445' : '#fff4d8'}" stroke-width="${i === 1 ? 14 : 8}" opacity=".85"/>`);
    const rope = (x1, y1, x2, y2, cut) => cut ? `<path d="M${x1} ${y1}L${(x1 * 3 + x2) / 4} ${(y1 * 3 + y2) / 4 + 4}" stroke="#8a6a3a" stroke-width="2.4" stroke-linecap="round"/><path d="M${x2} ${y2}L${(x1 + x2 * 3) / 4} ${(y1 + y2 * 3) / 4 - 6}" stroke="#8a6a3a" stroke-width="2.4" stroke-linecap="round"/><path d="M${(x1 * 3 + x2) / 4 - 2} ${(y1 * 3 + y2) / 4 + 4}l4 4M${(x1 * 3 + x2) / 4 + 2} ${(y1 * 3 + y2) / 4 + 3}l-1 6" stroke="#8a6a3a" stroke-width="1.4"/>` : `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#7a5a2a" stroke-width="2.4"/>`;
    const tiles = ['', 'A', '', '', 'E'].map((c, i) => `<g transform="translate(${88 + i * 36} 150)"><rect x="-14" y="-3" width="28" height="28" rx="4" fill="#000" opacity=".25" transform="translate(2 3)"/>${c ? `<rect x="-14" y="-18" width="28" height="30" rx="4" fill="${k.g('#fff4d8', 0.2, -0.1)}"/>${k.text(c, 0, 6, 22, '#2a3a6a')}` : '<path d="M-14 14H14" stroke="#fff" stroke-width="4" stroke-linecap="round"/>'}</g>`).join('');
    const body = `<rect width="320" height="250" fill="${k.L('sky', [[0, '#3f8fd8'], [0.6, '#8ac8ee'], [1, '#f6e8c8']])}"/>
      ${[[50, 40, 1], [262, 70, 0.8], [224, 20, 0.6]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".9"><ellipse cx="0" cy="0" rx="28" ry="10"/><ellipse cx="-10" cy="-8" rx="14" ry="10"/><ellipse cx="10" cy="-6" rx="12" ry="9"/></g>`).join('')}
      <ellipse cx="${bx + 6}" cy="${by + 8}" rx="${rx}" ry="${ry}" fill="#000" opacity=".12"/>
      <ellipse cx="${bx}" cy="${by}" rx="${rx}" ry="${ry}" fill="${lift}"/>${bands}<ellipse cx="${bx - 18}" cy="${by - 26}" rx="11" ry="20" fill="#fff" opacity=".28" transform="rotate(25 ${bx - 18} ${by - 26})"/>
      <path d="M${bx - 10} ${by + ry - 2}h20l-3 8h-14z" fill="#8a1c24"/>
      ${rope(bx - 26, by + 36, bx - 16, 106, false)}${rope(bx + 26, by + 36, bx + 16, 100, true)}${rope(bx - 8, by + 44, bx - 6, 106, false)}${rope(bx + 8, by + 44, bx + 8, 106, true)}
      <g transform="translate(${bx - 3} 118) rotate(4)"><rect x="-22" y="-14" width="44" height="28" rx="5" fill="#000" opacity=".25" transform="translate(3 4)"/><rect x="-22" y="-14" width="44" height="28" rx="5" fill="${k.g('#b8803c', 0.3, -0.35)}"/><path d="M-22 -4H22M-22 6H22" stroke="#000" stroke-opacity=".2" stroke-width="2"/></g>
      <path d="M${bx + 36} 108l6 12" stroke="#7a5a2a" stroke-width="2" stroke-dasharray="3 3"/>${tiles}${k.vig(0.4)}`;
    return k.wrap(body);
  },
  hippos(u) {
    const k = kit.use(u);
    const hippo = (x, y, rot, c, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${k.sh(4, 8, 54, 34)}<rect x="-64" y="-14" width="52" height="28" rx="12" fill="${shade(c, -0.45)}"/><ellipse cx="-4" cy="0" rx="40" ry="34" fill="${k.g(c, 0.3, -0.35)}"/><ellipse cx="-16" cy="-30" rx="9" ry="7" fill="${shade(c, -0.1)}"/><ellipse cx="-16" cy="30" rx="9" ry="7" fill="${shade(c, -0.1)}"/><ellipse cx="16" cy="0" rx="26" ry="29" fill="${shade(c, -0.55)}"/><ellipse cx="20" cy="0" rx="21" ry="24" fill="#c83a4a"/><ellipse cx="26" cy="0" rx="12" ry="14" fill="#e86a7a"/><path d="M6 -22Q14 -10 6 0 14 10 6 22" fill="none" stroke="#fff" stroke-width="3" opacity=".8" stroke-dasharray="4 5"/><circle cx="-8" cy="-22" r="7" fill="#fff"/><circle cx="-6" cy="-22" r="3.4" fill="#1a1a22"/><circle cx="-8" cy="22" r="7" fill="#fff"/><circle cx="-6" cy="22" r="3.4" fill="#1a1a22"/><circle cx="-8" cy="-9" r="2.6" fill="${shade(c, -0.6)}"/><circle cx="-8" cy="9" r="2.6" fill="${shade(c, -0.6)}"/><ellipse cx="-20" cy="-14" rx="12" ry="5" fill="#fff" opacity=".25" transform="rotate(-20)"/></g>`;
    const mcols = ['#e8453a', '#f6c445', '#3f8ae0', '#3fb870', '#b05ad8', '#f58a2a', '#f4f0e4'];
    let marb = ''; for (let i = 0; i < 26; i++) { const a = i * 2.4, rr = 6 + (i * 13 % 26), x = 160 + Math.cos(a) * rr * 0.85, y = 90 + Math.sin(a) * rr * 0.9; marb += `<circle cx="${r1(x)}" cy="${r1(y)}" r="6" fill="${k.sp(mcols[i % 7])}"/>`; }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#ffe08a'], [0.6, '#f0a83a'], [1, '#a85a1c']], 0.5, 0.35, 0.9)}"/>
      ${hippo(66, 90, 0, '#3fb0a0', 0.9)}${hippo(254, 90, 180, '#e86a9a', 0.9)}${hippo(160, 28, 90, '#f58a2a', 0.66)}${hippo(160, 152, -90, '#8a6ad8', 0.66)}
      ${k.sh(163, 98, 42, 34)}<circle cx="160" cy="90" r="41" fill="${k.g('#e8e0cc', 0.35, -0.4)}"/><circle cx="160" cy="90" r="36" fill="${k.g('#9a8a6a', 0.0, -0.45)}"/>${marb}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  icebreak(u) {
    const k = kit.use(u);
    const cs = 33, x0 = 160 - cs * 2, y0 = 30;
    const hole = [[0, 3], [1, 0], [3, 2], [2, 1]];
    let ice = '';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = x0 + j * cs, y = y0 + i * cs;
      if (hole.some(h => h[0] === i && h[1] === j)) { ice += `<rect x="${x + 1}" y="${y + 1}" width="${cs - 2}" height="${cs - 2}" rx="3" fill="#0a2c4a"/><rect x="${x + 1}" y="${y + cs - 8}" width="${cs - 2}" height="7" fill="#2a7ab0" opacity=".5"/>`; continue; }
      ice += `<rect x="${x + 3}" y="${y + 4}" width="${cs - 2}" height="${cs - 2}" rx="5" fill="#0a2c4a" opacity=".35"/><rect x="${x + 1}" y="${y + 1}" width="${cs - 2}" height="${cs - 2}" rx="5" fill="${k.g('#bfeaff', 0.5, -0.2)}"/><path d="M${x + 5} ${y + cs - 6}L${x + 5} ${y + 6}L${x + cs - 8} ${y + 6}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.4" stroke-linecap="round"/><path d="M${x + 12} ${y + 14}l6 5M${x + 20} ${y + 10}l-4 8" stroke="#7ac0e8" stroke-width="1.2" opacity=".8"/>`; }
    const peng = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${k.sh(4, 2, 26, 8)}<ellipse cx="-11" cy="-1" rx="9" ry="4" fill="#f0902a"/><ellipse cx="11" cy="-1" rx="9" ry="4" fill="#f0902a"/><path d="M-20 -8Q-26 -44-8 -58-8 -66 0 -66T8 -58Q26 -44 20 -8Q10 0 0 0T-20 -8Z" fill="${k.gv('#3a4a7a', 0.2, -0.5)}"/><path d="M-12 -12Q-18 -40 0 -52 18 -40 12 -12Q0 -6 -12 -12Z" fill="#f6f2ea"/><path d="M-20 -36Q-30 -20 -22 -14L-16 -22Z" fill="#2a3560"/><path d="M20 -36Q30 -20 22 -14L16 -22Z" fill="#2a3560"/><ellipse cx="-4.5" cy="-56" rx="3.2" ry="4" fill="#fff"/><ellipse cx="4.5" cy="-56" rx="3.2" ry="4" fill="#fff"/><circle cx="-4" cy="-55.5" r="1.8" fill="#111"/><circle cx="5" cy="-55.5" r="1.8" fill="#111"/><path d="M-5 -49L5 -49 0 -43Z" fill="#f0902a"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#e6f6ff'], [0.55, '#8fc8ee'], [1, '#2a5a8a']], 0.5, 0.3, 0.9)}"/>
      <ellipse cx="60" cy="240" rx="120" ry="40" fill="#fff" opacity=".6"/><ellipse cx="280" cy="236" rx="110" ry="36" fill="#fff" opacity=".5"/>
      ${k.sh(168, y0 + cs * 4 + 8, 96, 12)}<rect x="${x0 - 8 + 4}" y="${y0 - 8 + 6}" width="${cs * 4 + 16}" height="${cs * 4 + 16}" rx="12" fill="#000" opacity=".3"/><rect x="${x0 - 8}" y="${y0 - 8}" width="${cs * 4 + 16}" height="${cs * 4 + 16}" rx="12" fill="${k.g('#e8453a', 0.3, -0.4)}"/><rect x="${x0 - 2}" y="${y0 - 2}" width="${cs * 4 + 4}" height="${cs * 4 + 4}" rx="6" fill="#0a2c4a"/>
      ${ice}${peng(160 + 6, y0 + cs + 14, 1.05)}
      <g transform="translate(262 128) rotate(32)"><rect x="-4" y="-6" width="8" height="64" rx="3" fill="${k.g('#c89050', 0.3, -0.3)}"/><rect x="-22" y="-28" width="44" height="26" rx="7" fill="${k.g('#f2c230', 0.35, -0.35)}"/><rect x="-22" y="-28" width="9" height="26" rx="4" fill="#d8342c"/><rect x="13" y="-28" width="9" height="26" rx="4" fill="#d8342c"/></g>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  ladders(u) {
    const k = kit.use(u);
    const cols = 5, rows = 4, cs = 40, x0 = 160 - cs * 2.5, y0 = 14;
    const pal = ['#f6c445', '#7ac4a0', '#f08a7a', '#8ab4ea', '#c8a0e0'];
    let sq = '';
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) sq += `<rect x="${x0 + j * cs}" y="${y0 + i * cs}" width="${cs}" height="${cs}" fill="${pal[(i * 2 + j) % 5]}"/><rect x="${x0 + j * cs}" y="${y0 + i * cs}" width="${cs}" height="${cs}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/>`;
    const lad = (xa, ya, xb, yb) => { const dx = xb - xa, dy = yb - ya, L = Math.hypot(dx, dy), nx = -dy / L * 7, ny = dx / L * 7; let r = '';
      for (let t = 0.1; t < 0.95; t += 0.14) r += `<path d="M${r1(xa + dx * t + nx)} ${r1(ya + dy * t + ny)}L${r1(xa + dx * t - nx)} ${r1(ya + dy * t - ny)}" stroke="#7a4a1c" stroke-width="3.4" stroke-linecap="round"/>`;
      return `<path d="M${r1(xa + nx + 3)} ${r1(ya + ny + 4)}L${r1(xb + nx + 3)} ${r1(yb + ny + 4)}M${r1(xa - nx + 3)} ${r1(ya - ny + 4)}L${r1(xb - nx + 3)} ${r1(yb - ny + 4)}" stroke="#000" stroke-opacity=".3" stroke-width="4" stroke-linecap="round"/>${r}<path d="M${r1(xa + nx)} ${r1(ya + ny)}L${r1(xb + nx)} ${r1(yb + ny)}M${r1(xa - nx)} ${r1(ya - ny)}L${r1(xb - nx)} ${r1(yb - ny)}" stroke="#c88a46" stroke-width="4.4" stroke-linecap="round"/>`; };
    const slide = `M${x0 + cs * 4.5} ${y0 + cs * 0.3}C${x0 + cs * 3.2} ${y0 + cs * 1.2} ${x0 + cs * 4.6} ${y0 + cs * 2.2} ${x0 + cs * 3.5} ${y0 + cs * 3.7}`;
    const body = `${k.wood('#b07840', 5)}<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff', 0.2], [0.6, '#000', 0], [1, '#000', 0.5]], 0.5, 0.4, 0.8)}"/>
      <rect x="${x0 - 7 + 4}" y="${y0 - 7 + 6}" width="${cs * cols + 14}" height="${cs * rows + 14}" rx="8" fill="#000" opacity=".35"/><rect x="${x0 - 7}" y="${y0 - 7}" width="${cs * cols + 14}" height="${cs * rows + 14}" rx="8" fill="${k.g('#d8342c', 0.2, -0.4)}"/>${sq}
      ${lad(x0 + cs * 0.5, y0 + cs * 3.7, x0 + cs * 2.2, y0 + cs * 0.4)}
      <path d="${slide}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="16" stroke-linecap="round" transform="translate(3 5)"/><path d="${slide}" fill="none" stroke="#e86a1c" stroke-width="15" stroke-linecap="round"/><path d="${slide}" fill="none" stroke="#ffb45a" stroke-width="6" stroke-linecap="round" transform="translate(-2 0)"/>
      ${k.pawn(x0 + cs * 1.5, y0 + cs * 2.9, 0.9, '#2a5bd7')}${k.pawn(x0 + cs * 3.3, y0 + cs * 1.4, 0.9, '#d8342c')}
      ${k.die(x0 + cs * 5 + 18, 128, 28, 4, 14)}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  landlord(u) {
    const k = kit.use(u);
    const S = 152, T = 26, cn = [['#8a4a2a', '#8ab4ea', '#e07ab0'], ['#f08a2a', '#d8342c', '#f6c445'], ['#2a9a5a', '#2a5bd7', '#8a4a2a'], ['#8ab4ea', '#e07ab0', '#f08a2a']];
    let ring = '';
    for (let side = 0; side < 4; side++) { ring += `<g transform="rotate(${side * 90})">`; for (let i = 0; i < 9; i++) { const x = -S / 2 + T + i * ((S - 2 * T) / 9), w = (S - 2 * T) / 9, c = cn[side][Math.floor(i / 3)];
      ring += `<rect x="${r1(x)}" y="${-S / 2}" width="${r1(w)}" height="${T}" fill="#e8f0d4" stroke="#5a6a4a" stroke-width="1"/>${i % 4 === 1 ? '' : `<rect x="${r1(x)}" y="${-S / 2}" width="${r1(w)}" height="8" fill="${c}" stroke="#333" stroke-width=".8"/>`}`;
      if (i === 2 || i === 6) ring += `<g transform="translate(${r1(x + w / 2)} ${-S / 2 + 18})"><path d="M-5 3V-3L0 -7 5 -3V3Z" fill="#2a9a3a" stroke="#0a3a10" stroke-width=".8"/></g>`; if (i === 4) ring += `<g transform="translate(${r1(x + w / 2)} ${-S / 2 + 18})"><rect x="-6" y="-5" width="12" height="9" fill="#d8342c" stroke="#5a0a0a" stroke-width=".8"/></g>`; }
      ring += `<rect x="${-S / 2}" y="${-S / 2}" width="${T}" height="${T}" fill="#f4e6b4" stroke="#5a6a4a"/></g>`; }
    const bill = (x, y, rot, c) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-26" y="-13" width="52" height="26" rx="2" fill="#000" opacity=".3" transform="translate(2 3)"/><rect x="-26" y="-13" width="52" height="26" rx="2" fill="${k.g(c, 0.3, -0.15)}"/><rect x="-22" y="-9" width="44" height="18" rx="1" fill="none" stroke="#fff" stroke-opacity=".6"/><circle r="6" fill="#fff" fill-opacity=".5"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#5a9a8a'], [0.6, '#2a5a52'], [1, '#0a2a28']], 0.5, 0.35, 0.85)}"/>
      <g transform="translate(160 94) rotate(-8)">${k.sh(6, S / 2 + 4, S * 0.65, 14)}<rect x="${-S / 2 - 6}" y="${-S / 2 - 6}" width="${S + 12}" height="${S + 12}" rx="6" fill="${k.g('#d8342c', 0.1, -0.5)}"/><rect x="${-S / 2}" y="${-S / 2}" width="${S}" height="${S}" fill="#cde6c4"/>${ring}
      <g transform="translate(0 4)"><rect x="-30" y="-10" width="60" height="40" fill="#f6ecd0" stroke="#5a4a2a" stroke-width="2"/><path d="M-38 -8L0 -40 38 -8Z" fill="#d8342c" stroke="#5a1a1a" stroke-width="2"/><rect x="-7" y="6" width="14" height="24" fill="#7a4a2a"/><rect x="14" y="0" width="12" height="12" fill="#8ab4ea" stroke="#333"/><rect x="-26" y="0" width="12" height="12" fill="#8ab4ea" stroke="#333"/></g></g></g>
      ${bill(248, 140, -14, '#8ac49a')}${bill(256, 124, 8, '#f0c8a0')}${bill(240, 132, 20, '#e8a0c0')}${k.die(70, 142, 28, 6, -12)}${k.die(100, 150, 28, 2, 16)}
      ${k.pawn(200, 110, 0.9, '#f2c230')}${k.vig(0.55)}`;
    return k.wrap(body);
  },
  lifepath(u) {
    const k = kit.use(u);
    const road = 'M-10 150C70 168 120 120 170 104S270 72 330 30';
    const house = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${k.sh(4, 2, 20, 6)}<rect x="-14" y="-18" width="28" height="18" fill="${k.g('#f6ecd0', 0.2, -0.2)}"/><path d="M-18 -17L0 -34 18 -17Z" fill="${k.g(c, 0.2, -0.35)}"/><rect x="-4" y="-12" width="8" height="12" fill="#7a4a2a"/><rect x="6" y="-14" width="6" height="6" fill="#8ab4ea"/></g>`;
    const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2" y="-8" width="4" height="9" fill="#6a4020"/><circle cy="-18" r="12" fill="${k.sp('#3f9a4a')}"/></g>`;
    let wedges = ''; ['#e8453a', '#f6c445', '#3fb870', '#3f8ae0', '#b05ad8', '#f58a2a'].forEach((c, i) => { const a0 = i * 60 * Math.PI / 180, a1 = (i + 1) * 60 * Math.PI / 180; wedges += `<path d="M0 0L${r1(Math.sin(a0) * 30)} ${r1(-Math.cos(a0) * 30)}A30 30 0 0 1 ${r1(Math.sin(a1) * 30)} ${r1(-Math.cos(a1) * 30)}Z" fill="${c}" stroke="#fff" stroke-width="1.4"/>`; });
    const car = `<g transform="translate(168 98) rotate(-18)">${k.sh(4, 12, 34, 7)}<rect x="-30" y="-8" width="60" height="18" rx="6" fill="${k.g('#2a9ad8', 0.3, -0.35)}"/><rect x="-18" y="-18" width="26" height="12" rx="4" fill="#bfe6fa"/><circle cx="-18" cy="11" r="7" fill="#222"/><circle cx="18" cy="11" r="7" fill="#222"/><circle cx="-18" cy="11" r="3" fill="#ccc"/><circle cx="18" cy="11" r="3" fill="#ccc"/><circle cx="-14" cy="-24" r="5.5" fill="${k.sp('#e07ab0')}"/><rect x="-18" y="-20" width="8" height="6" rx="2" fill="#e07ab0"/><circle cx="-2" cy="-24" r="5.5" fill="${k.sp('#2a5bd7')}"/><rect x="-6" y="-20" width="8" height="6" rx="2" fill="#2a5bd7"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#b8e08a'], [0.6, '#6aaa4a'], [1, '#2a5a2a']], 0.5, 0.3, 0.9)}"/>
      <path d="${road}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="30" transform="translate(3 6)"/><path d="${road}" fill="none" stroke="#e0d0a0" stroke-width="31"/><path d="${road}" fill="none" stroke="#9a8a6a" stroke-width="25"/><path d="${road}" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="9 8"/>
      ${tree(40, 76)}${tree(68, 60, 0.8)}${house(250, 112, '#d8342c')}${house(100, 108, '#f08a2a', 0.9)}${tree(222, 138, 0.9)}${tree(140, 40, 0.9)}${house(214, 40, '#8a4ac8', 0.8)}
      <g transform="translate(70 124)">${k.sh(3, 4, 36, 8)}<circle r="33" fill="#fff"/><circle r="31" fill="#2a2a32"/><g transform="rotate(10)">${wedges}</g><circle r="5" fill="#fff"/><path d="M0 0L-4 -26 0 -34 4 -26Z" fill="#2a2a32" stroke="#fff" stroke-width="1.4" transform="rotate(34)"/></g>
      ${car}${k.vig(0.5)}`;
    return k.wrap(body);
  },
  mahjong(u) {
    const k = kit.use(u);
    const mat = k.once(u('mat'), () => `<pattern id="${u('mat')}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#d9bd86"/><path d="M0 4H8M4 0V8" stroke="#a8884a" stroke-width="2" opacity=".6"/><path d="M0 0H4V4H0ZM4 4H8V8H4Z" fill="#fff" opacity=".12"/></pattern>`);
    const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="#fff" opacity=".85"/><circle cx="${x}" cy="${y}" r="${r * 0.3}" fill="${c}"/>`;
    const sym = { dots: () => dot(-7, -10, 7, '#2a5bd7') + dot(7, 0, 7, '#d8342c') + dot(-7, 10, 7, '#1f8a4a'), bam: () => [-9, 0, 9].map((x, i) => `<rect x="${x - 3}" y="-14" width="6" height="28" rx="3" fill="#1f8a4a"/><path d="M${x - 3} 0h6" stroke="#0a3a1a" stroke-width="1.4"/>${i === 1 ? '<circle cx="0" cy="-6" r="2.4" fill="#d8342c"/>' : ''}`).join(''),
      chr: () => `<path d="M-11 -12H11M-9 -2H9M-12 8H12M0 -16V16M-6 14L-12 20M6 14L12 20" stroke="#d8342c" stroke-width="3.6" stroke-linecap="round" fill="none"/>`, dragon: () => `<rect x="-12" y="-16" width="24" height="32" rx="3" fill="none" stroke="#d8342c" stroke-width="3.5"/><path d="M-6 -8H6M-6 0H6M-6 8H6" stroke="#d8342c" stroke-width="3"/>`,
      flower: () => `<g fill="#e07ab0">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-8" rx="5.5" ry="8" transform="rotate(${a})"/>`).join('')}</g><circle r="4" fill="#f6c445"/>`, bam2: () => [-8, 8].map(x => `<rect x="${x - 3}" y="-14" width="6" height="12" rx="3" fill="#1f8a4a"/><rect x="${x - 3}" y="2" width="6" height="12" rx="3" fill="#2a5bd7"/>`).join('') };
    const tile = (x, y, rot, t, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect x="-23" y="-26" width="48" height="62" rx="6" fill="#000" opacity=".32" transform="translate(4 6)"/><rect x="-23" y="-26" width="46" height="60" rx="6" fill="#1f7a4a"/><rect x="-23" y="-26" width="46" height="55" rx="6" fill="${k.g('#fbf4dc', 0.3, -0.15)}"/><rect x="-18" y="-21" width="36" height="45" rx="3" fill="none" stroke="#000" stroke-opacity=".08"/><g transform="translate(0 2)">${sym[t]()}</g></g>`;
    const body = `<rect width="320" height="250" fill="${mat}"/><rect width="320" height="250" fill="${k.R('bg', [[0.3, '#000', 0], [1, '#000', 0.5]], 0.5, 0.4, 0.8)}"/>
      ${tile(78, 48, -4, 'chr')}${tile(130, 46, 2, 'dots')}${tile(182, 48, -2, 'bam')}${tile(236, 50, 5, 'dragon')}
      ${tile(100, 120, 8, 'flower')}${tile(158, 124, -6, 'bam2')}${tile(214, 122, 12, 'chr', 1)}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  mancala(u) {
    const k = kit.use(u);
    const sc = ['#e8453a', '#3f8ae0', '#f6c445', '#3fb870', '#b05ad8', '#f4f0e4'];
    const pit = (x, y, rx, ry, n, seed) => { let s = `<ellipse cx="${x + 1}" cy="${y + 2}" rx="${rx}" ry="${ry}" fill="#f0c890" opacity=".5"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${k.R('pit', [[0, '#4a2a10'], [0.7, '#2a1408'], [1, '#6a4020']], 0.5, 0.65, 0.6)}"/>`;
      for (let i = 0; i < n; i++) { const a = (i + seed) * 2.1, rr = (i % 3) * 0.28 * rx, px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * ry / rx + 1; s += `<circle cx="${r1(px)}" cy="${r1(py)}" r="${r1(rx * 0.3)}" fill="${k.sp(sc[(i + seed) % 6])}"/>`; } return s; };
    let pits = ''; for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) pits += pit(76 + j * 34, 66 + i * 38, 14, 15, [4, 3, 5, 2, 4, 3, 1, 4, 5, 3, 2, 4][i * 6 + j], i * 6 + j);
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#5a8a9a'], [0.6, '#2a4a5a'], [1, '#0e1e28']], 0.5, 0.35, 0.85)}"/>
      ${k.sh(168, 128, 150, 18)}<g transform="rotate(-3 160 90)"><rect x="18" y="26" width="288" height="120" rx="24" fill="#000" opacity=".3" transform="translate(4 6)"/><rect x="18" y="26" width="288" height="120" rx="24" fill="${k.gv('#c8883c', 0.25, -0.4)}"/><path d="M30 38H294" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>
      <path d="M26 60Q40 50 54 60" fill="none" stroke="#000" stroke-opacity="0"/>${pit(40, 86, 16, 36, 7, 3)}${pit(284, 86, 16, 36, 9, 5)}${pits}</g>
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  memory(u) {
    const k = kit.use(u);
    const cw = 48, ch = 58, gx = 160 - (4 * cw + 3 * 8) / 2, gy = 12;
    const icon = (t) => t === 'star' ? k.star(0, 0, 17, 7.5, 5, '#f2b822', 'stroke="#a8740a" stroke-width="1.5" stroke-linejoin="round"') : '';
    let cells = '';
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = gx + j * (cw + 8) + cw / 2, y = gy + i * (ch + 8) + ch / 2, up = (i === 0 && j === 1) || (i === 1 && j === 2);
      if (up) cells += k.card(x, y, cw, ch, 0, {}).replace(/<\/g>$/, `<g transform="translate(0 2)">${icon('star')}</g></g>`);
      else cells += k.card(x, y, cw, ch, (i * 3 + j) % 3 === 1 ? 1.5 : 0, { back: ['#2a9aa8', '#d8506a', '#6a4ac8'][(i + j) % 3] }); }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#ffd0c0'], [0.6, '#e88a9a'], [1, '#7a2a5a']], 0.5, 0.3, 0.9)}"/>${cells}
      <circle cx="${gx + 1.5 * (cw + 8) + cw / 2}" cy="${gy + (ch + 8) * 0.5 + ch / 2}" r="0"/>${k.vig(0.5)}`;
    return k.wrap(body);
  },
  mousetrap(u) {
    const k = kit.use(u);
    const bars = [-20, -12, -4, 4, 12, 20].map(x => `<path d="M${x} 0Q${x * 1.15} -26 0 -44" fill="none" stroke="#c8ccd2" stroke-width="2.2"/>`).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff0b8'], [0.6, '#f0b868'], [1, '#a85a2a']], 0.5, 0.35, 0.9)}"/>
      <path d="M0 150Q160 134 320 150V250H0Z" fill="#000" opacity=".12"/>
      <rect x="150" y="14" width="10" height="132" rx="3" fill="${k.g('#3fb870', 0.3, -0.35)}"/><rect x="150" y="14" width="86" height="9" rx="3" fill="${k.g('#3fb870', 0.3, -0.35)}"/>
      <g transform="translate(46 0) rotate(14 30 60)"><rect x="-2" y="52" width="126" height="9" rx="3" fill="${k.g('#b05ad8', 0.3, -0.35)}"/><path d="M-2 50H124" stroke="#fff" stroke-opacity=".4" stroke-width="2"/></g>
      ${k.sh(128, 106, 14, 5)}<circle cx="46" cy="76" r="10" fill="${k.sp('#e8453a')}"/>
      <path d="M232 22V50" stroke="#8a6a3a" stroke-width="2.6"/><g transform="translate(232 112)">${k.sh(2, 6, 30, 7)}<path d="M-26 6Q-26 -44 0 -48 26 -44 26 6Z" fill="#fff" opacity=".06"/>${bars}<ellipse rx="26" ry="6" fill="none" stroke="#c8ccd2" stroke-width="3"/><circle cy="-46" r="4" fill="#c8ccd2"/></g>
      <g transform="translate(232 122)"><ellipse cy="14" rx="40" ry="9" fill="${k.g('#e8f0f8', 0.3, -0.3)}"/><ellipse cy="12" rx="34" ry="7" fill="#fff"/><path d="M-22 8L22 -4V12Z" fill="${k.g('#f6c445', 0.3, -0.3)}"/><path d="M-22 8L22 12V-4" fill="none" stroke="#a8760a" stroke-width="1.2"/><circle cx="4" cy="4" r="3" fill="#d89a1a"/><circle cx="-8" cy="8" r="2.4" fill="#d89a1a"/></g>
      <g transform="translate(150 150)">${k.sh(2, 8, 30, 6)}<path d="M-34 4Q-48 -8 -44 -20" fill="none" stroke="#e8a0b0" stroke-width="3" stroke-linecap="round"/><ellipse cx="-4" cy="-4" rx="26" ry="15" fill="${k.g('#a8aab4', 0.3, -0.3)}"/><ellipse cx="24" cy="-8" rx="13" ry="10" fill="${k.g('#b8bac4', 0.3, -0.3)}"/><circle cx="14" cy="-18" r="8" fill="#e8a0b0"/><circle cx="26" cy="-19" r="7" fill="#e8a0b0"/><circle cx="28" cy="-10" r="2.4" fill="#111"/><circle cx="35" cy="-6" r="2.6" fill="#e07090"/><path d="M34 -4L46 -8M34 -2L46 0" stroke="#fff" stroke-width="1"/></g>
      <g transform="translate(178 56)"><circle r="16" fill="#000" opacity=".25" transform="translate(2 3)"/>${Array.from({ length: 8 }, (_, i) => `<rect x="-3.5" y="-20" width="7" height="8" fill="#f58a2a" transform="rotate(${i * 45})"/>`).join('')}<circle r="15" fill="${k.sp('#f58a2a')}"/><circle r="5" fill="#6a3a0a"/></g><g transform="translate(106 142)">${k.sh(3, 14, 26, 5)}<path d="M-20 -16H20L15 14H-15Z" fill="${k.g('#3f8ae0', 0.3, -0.35)}"/><ellipse cy="-16" rx="20" ry="5" fill="#1a3a6a"/><path d="M-20 -16Q0 -52 20 -16" fill="none" stroke="#c8ccd2" stroke-width="2.4"/></g><path d="M126 120Q150 104 168 86" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="2 6" stroke-linecap="round" opacity=".8"/>${k.vig(0.5)}`;
    return k.wrap(body);
  },
  mystery(u) {
    const k = kit.use(u);
    const cx = 142, cy = 82, R = 56;
    const lens = `<clipPath id="${u('lens')}"><circle cx="${cx}" cy="${cy}" r="${R - 4}"/></clipPath><g clip-path="url(#${u('lens')})"><rect x="${cx - R}" y="${cy - R}" width="${R * 2}" height="${R * 2}" fill="${k.L('night', [[0, '#0e1a4a'], [0.7, '#3a5a9a'], [1, '#e8a860']])}"/><circle cx="${cx + 30}" cy="${cy - 30}" r="9" fill="#fff6d0"/>
      <path d="M${cx - 8} ${cy - 8}L${cx - R} ${cy - 30}V${cy + 10}Z" fill="#fff6a0" opacity=".45"/>
      <path d="M${cx - R} ${cy + 26}Q${cx - 20} ${cy + 16} ${cx + 10} ${cy + 26}T${cx + R} ${cy + 24}V${cy + R}H${cx - R}Z" fill="#14305a"/><path d="M${cx - 14} ${cy + 44}L${cx - 8} ${cy - 22}H${cx + 8}L${cx + 14} ${cy + 44}Z" fill="#f6f0e0"/><path d="M${cx - 12.5} ${cy + 26}L${cx - 11} ${cy + 14}H${cx + 11}L${cx + 12.5} ${cy + 26}Z" fill="#d8342c"/><path d="M${cx - 10} ${cy - 2}L${cx - 9} ${cy - 12}H${cx + 9}L${cx + 10} ${cy - 2}Z" fill="#d8342c"/><rect x="${cx - 8}" y="${cy - 32}" width="16" height="10" fill="#ffe680"/><path d="M${cx - 10} ${cy - 32}L${cx} ${cy - 42}L${cx + 10} ${cy - 32}Z" fill="#3a2a2a"/></g>`;
    const cand = `<g transform="translate(262 150)">${k.sh(4, 4, 24, 6)}<ellipse cy="-2" rx="22" ry="7" fill="${k.g('#e8b84a', 0.3, -0.4)}"/><path d="M-5 -2Q-8 -30 -3 -50H3Q8 -30 5 -2Z" fill="${k.gv('#e8b84a', 0.3, -0.4)}"/><ellipse cy="-52" rx="12" ry="4" fill="${k.g('#e8b84a', 0.4, -0.3)}"/><rect x="-5" y="-84" width="10" height="32" rx="2" fill="${k.gv('#f6f0dc', 0.2, -0.2)}"/><path d="M0 -112Q9 -98 0 -88 -9 -98 0 -112Z" fill="#ffb02a"/><path d="M0 -104Q4 -98 0 -92-4 -98 0 -104Z" fill="#fff0a0"/><circle cy="-98" r="34" fill="${k.R('glow', [[0, '#ffd070', 0.5], [1, '#ffd070', 0]])}"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#4a3a4a'], [0.6, '#241a2a'], [1, '#08060c']], 0.5, 0.35, 0.85)}"/>
      ${[30, 82, 134, 186, 238, 290].map(x => `<path d="M${x} 0V250" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`).join('')}
      <path d="M0 160H320" stroke="#000" stroke-opacity=".5" stroke-width="4"/>
      ${k.card(60, 130, 44, 62, -14, { back: '#6a3a9a' })}${k.card(74, 134, 44, 62, 8, { back: '#8a2a3a' })}${k.text('?', 76, 148, 34, '#fff', 'opacity=".75" transform="rotate(8 76 134)"')}
      <g transform="rotate(-45 ${cx} ${cy})"><rect x="${cx - 7}" y="${cy + R - 4}" width="14" height="58" rx="6" fill="${k.g('#5a3a24', 0.3, -0.5)}"/></g>
      ${k.sh(cx + 8, cy + R + 4, R, 8)}<circle cx="${cx}" cy="${cy}" r="${R + 6}" fill="${k.g('#e8b84a', 0.4, -0.5)}"/>${lens}<circle cx="${cx}" cy="${cy}" r="${R - 4}" fill="none" stroke="#7a5a1a" stroke-width="2"/>
      <path d="M${cx - 38} ${cy - 24}A46 46 0 0 1 ${cx - 16} ${cy - 44}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"/>
      ${cand}${k.vig(0.55)}`;
    return k.wrap(body);
  },
  orchard(u) {
    const k = kit.use(u);
    const tree = (x, c, fc, n, seed) => { let f = ''; for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, rr = 10 + (i * 11 % 24); f += `<circle cx="${r1(x + Math.cos(a) * rr)}" cy="${r1(62 + Math.sin(a) * rr * 0.8)}" r="5.2" fill="${k.sp(fc)}"/>`; }
      return `${k.sh(x + 6, 138, 40, 8)}<path d="M${x - 6} 138L${x - 4} 90H${x + 4}L${x + 6} 138Z" fill="${k.g('#7a4a2a', 0.1, -0.4)}"/><circle cx="${x}" cy="62" r="42" fill="${k.sp(c)}"/><circle cx="${x - 20}" cy="74" r="22" fill="${shade(c, -0.15)}" opacity=".7"/>${f}`; };
    const raven = `<g transform="translate(252 112)">${k.sh(2, 30, 32, 6)}<path d="M-28 -2Q-40 6 -44 22L-30 14Z" fill="#14141c"/><ellipse cx="-4" cy="6" rx="28" ry="22" fill="${k.g('#34344a', 0.3, -0.6)}"/><ellipse cx="-8" cy="8" rx="16" ry="11" fill="#14141c" opacity=".5" transform="rotate(-20)"/><circle cx="14" cy="-14" r="14" fill="${k.g('#34344a', 0.3, -0.6)}"/><path d="M24 -18L44 -10 24 -6Z" fill="#e8a838"/><circle cx="18" cy="-17" r="3.6" fill="#fff"/><circle cx="19" cy="-17" r="1.8" fill="#111"/><path d="M-4 22V32M6 22V32" stroke="#e8a838" stroke-width="2.6"/><ellipse cx="6" cy="-2" rx="6" ry="2.4" fill="#fff" opacity=".25" transform="rotate(-30 6 -2)"/></g>`;
    const basket = `<g transform="translate(62 142)">${k.sh(4, 14, 40, 8)}<circle cx="-14" cy="-10" r="8" fill="${k.sp('#d8342c')}"/><circle cx="4" cy="-12" r="8" fill="${k.sp('#f2c230')}"/><circle cx="-4" cy="-6" r="8" fill="${k.sp('#8a3a9a')}"/><circle cx="16" cy="-8" r="7" fill="${k.sp('#9ac43a')}"/><path d="M-32 -6H32L26 14Q0 20 -26 14Z" fill="${k.g('#c8883c', 0.3, -0.35)}"/><path d="M-30 2H30M-28 9H28" stroke="#5a3a1a" stroke-opacity=".5" stroke-width="2"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.L('sky', [[0, '#8ad0f0'], [0.38, '#e8f6fa'], [0.39, '#8ac84a'], [1, '#3a7a2a']])}"/>
      ${tree(74, '#3f9a4a', '#d8302c', 9, 1)}${tree(168, '#4aa44a', '#e8453a', 8, 3)}${tree(258, '#3a8a4a', '#6a2a8a', 8, 5)}${raven}${basket}
      <path d="M204 40L250 36" stroke="#fff" stroke-opacity=".0"/>${k.vig(0.45)}`;
    return k.wrap(body);
  },
  pawnrush(u) {
    const k = kit.use(u);
    const x0 = 52, y0 = 14, x1 = 268, y1 = 150, step = 17;
    const pos = []; for (let x = x0; x < x1; x += step) pos.push([x, y0]); for (let y = y0; y < y1; y += step) pos.push([x1, y]); for (let x = x1; x > x0; x -= step) pos.push([x, y1]); for (let y = y1; y > y0; y -= step) pos.push([x0, y]);
    const spots = pos.map(([x, y], i) => `<circle cx="${x + 8}" cy="${y + 8}" r="6.2" fill="${i % 8 === 0 ? ['#d8342c', '#2a5bd7', '#f2c230', '#1f8a4a'][(i / 8) % 4] : '#f6ecd4'}" stroke="#6a4a2a" stroke-width="1.2"/>`).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#ffe0a8'], [0.6, '#e8a05a'], [1, '#8a3a2a']], 0.5, 0.3, 0.9)}"/>
      <rect x="${x0 - 8 + 4}" y="${y0 - 8 + 6}" width="${x1 - x0 + 32}" height="${y1 - y0 + 32}" rx="14" fill="#000" opacity=".3"/><rect x="${x0 - 8}" y="${y0 - 8}" width="${x1 - x0 + 32}" height="${y1 - y0 + 32}" rx="14" fill="${k.g('#4a6ac8', 0.3, -0.4)}"/>${spots}
      <rect x="${x0 + 30}" y="${y0 + 30}" width="${x1 - x0 - 44}" height="${y1 - y0 - 44}" rx="10" fill="${k.g('#fff4d8', 0.2, -0.1)}"/>
      <rect x="${x0 + 44}" y="${y0 + 44}" width="50" height="40" rx="6" fill="#1f8a4a"/><rect x="${x1 - 78}" y="${y1 - 50}" width="50" height="40" rx="6" fill="#d8342c"/>
      
      ${k.pawn(x0 + 70, y0 + 82, 0.95, '#1f8a4a')}${k.pawn(106, 14 + 8 + 10, 0.9, '#2a5bd7')}${k.pawn(210, 40, 0.9, '#f2c230')}${k.pawn(x1 + 8, 100, 0.9, '#d8342c')}${k.pawn(150, y1 + 10, 0.9, '#b05ad8')}
      ${k.card(214, 112, 50, 70, -12, { r: '6', s: 'h', big: 0.3 })}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  poker(u) {
    const k = kit.use(u);
    const row = [['10', 'd'], ['J', 's'], ['Q', 'h'], ['K', 'c'], ['A', 'd']];
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#2a8aa0'], [0.6, '#145a70'], [1, '#062a38']], 0.5, 0.35, 0.85)}"/>
      <ellipse cx="160" cy="80" rx="150" ry="62" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
      ${row.map(([r, s], i) => i < 4 ? k.card(66 + i * 48, 50, 44, 62, 0, { r, s, big: 0.32 }) : k.card(66 + i * 48, 50, 44, 62, 0, { back: '#8a1c2a' })).join('')}
      ${k.card(132, 124, 62, 88, -10, { r: 'A', s: 's', big: 0.36 })}${k.card(176, 124, 62, 88, 8, { r: 'A', s: 'h', big: 0.36 })}
      ${k.chip(52, 142, 20, '#d8342c', 4)}${k.chip(88, 150, 20, '#1f1f26', 2)}${k.chip(262, 136, 20, '#2a5bd7', 5)}${k.chip(236, 150, 20, '#f2c230', 3)}
      ${k.vig(0.6)}`;
    return k.wrap(body);
  },
  poprace(u) {
    const k = kit.use(u);
    const cols = ['#d8342c', '#f2c230', '#1f8a4a', '#2a5bd7'];
    let track = ''; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, x = 160 + Math.cos(a) * 112, y = 106 + Math.sin(a) * 44; track += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="9" ry="4.6" fill="${cols[i % 4]}" stroke="#fff" stroke-opacity=".7" stroke-width="1.2" ${y < 106 ? '' : ''}/>`; }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff0c0'], [0.6, '#ffb84a'], [1, '#c8541c']], 0.5, 0.3, 0.9)}"/>
      ${k.sh(166, 146, 140, 20)}<ellipse cx="160" cy="116" rx="132" ry="54" fill="#000" opacity=".28" transform="translate(4 6)"/><ellipse cx="160" cy="112" rx="132" ry="54" fill="${k.gv('#2a9ad8', 0.3, -0.5)}"/><ellipse cx="160" cy="106" rx="132" ry="54" fill="${k.g('#4ab0e8', 0.4, -0.2)}"/><ellipse cx="160" cy="106" rx="122" ry="49" fill="#f4f0e4"/>${track}<ellipse cx="160" cy="106" rx="76" ry="30" fill="#2a9ad8" opacity=".5"/>
      <g transform="translate(160 96) scale(1.3) translate(-160 -96)"><ellipse cx="160" cy="96" rx="52" ry="20" fill="${k.gv('#e8453a', 0.2, -0.4)}"/>
      <g transform="translate(160 66)">${k.die(0, 14, 40, 5, -10)}</g>
      <path d="M108 96Q104 24 160 22T212 96Q160 108 108 96Z" fill="${k.R('glass', [[0, '#fff', 0.05], [0.7, '#cfeeff', 0.22], [1, '#fff', 0.55]], 0.4, 0.4, 0.7)}" stroke="#fff" stroke-opacity=".7" stroke-width="2.4"/><path d="M124 80Q122 44 146 34" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
      <ellipse cx="160" cy="97" rx="53" ry="18" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3"/></g>
      ${k.pawn(72, 122, 0.8, '#d8342c')}${k.pawn(236, 128, 0.8, '#f2c230')}${k.pawn(160, 154, 0.8, '#1f8a4a')}${k.pawn(262, 104, 0.7, '#2a5bd7')}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  quizboard(u) {
    const k = kit.use(u);
    const cw = 50, rh = 24, gx = 160 - cw * 2.5, gy = 14, heads = ['#e8453a', '#f6c445', '#3fb870', '#b05ad8', '#f58a2a'];
    let cells = '';
    for (let c = 0; c < 5; c++) { const x = gx + c * cw; cells += `<rect x="${x + 1}" y="${gy + 1}" width="${cw - 2}" height="${rh - 2}" fill="${k.gv(heads[c], 0.2, -0.35)}"/><path d="M${x + 10} ${gy + 10}H${x + cw - 10}M${x + 16} ${gy + 18}H${x + cw - 16}" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>`;
      for (let r = 1; r < 5; r++) { const used = (c === 1 && r === 2) || (c === 3 && r === 1) || (c === 3 && r === 2); const y = gy + r * rh;
        cells += `<rect x="${x + 1}" y="${y + 1}" width="${cw - 2}" height="${rh - 2}" fill="${k.gv('#2a56d8', 0.25, -0.35)}"/>${used ? '' : k.text('$' + r * 200, x + cw / 2, y + 17, 13, '#f6c445', 'stroke="#7a5410" stroke-width=".6"')}`; } }
    const buzz = (x, c) => `${k.sh(x + 3, 152, 20, 6)}<ellipse cx="${x}" cy="146" rx="19" ry="8" fill="${shade(c, -0.55)}"/><rect x="${x - 19}" y="136" width="38" height="10" fill="${shade(c, -0.4)}"/><ellipse cx="${x}" cy="136" rx="19" ry="8" fill="${k.g(c, 0.3, -0.2)}"/><ellipse cx="${x - 3}" cy="134" rx="9" ry="3.4" fill="#fff" opacity=".5"/>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#5a6ad8'], [0.55, '#23307a'], [1, '#080c28']], 0.5, 0.2, 0.9)}"/>
      <path d="M160 -10L40 250H280Z" fill="#fff" opacity=".07"/>
      <rect x="${gx - 6 + 3}" y="${gy - 6 + 5}" width="${cw * 5 + 12}" height="${rh * 5 + 12}" rx="6" fill="#000" opacity=".4"/><rect x="${gx - 6}" y="${gy - 6}" width="${cw * 5 + 12}" height="${rh * 5 + 12}" rx="6" fill="#0a0e2a"/>${cells}
      ${buzz(76, '#d8342c')}${buzz(138, '#f2c230')}${buzz(200, '#1f8a4a')}${buzz(262, '#3f8ae0')}${k.vig(0.5)}`;
    return k.wrap(body);
  },
  reflex(u) {
    const k = kit.use(u);
    let rays = ''; for (let i = 0; i < 16; i++) { const a0 = i * 22.5, a1 = a0 + 11; const p = (a) => `${r1(160 + Math.cos(a * Math.PI / 180) * 320)} ${r1(86 + Math.sin(a * Math.PI / 180) * 320)}`; rays += `<path d="M160 86L${p(a0)}L${p(a1)}Z"/>`; }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#a45ae8'], [0.6, '#5a2aa8'], [1, '#1c0a44']], 0.5, 0.35, 0.85)}"/><g fill="#fff" opacity=".07">${rays}</g>
      <g transform="translate(160 84) rotate(-10)">${k.sh(6, 56, 110, 14)}
      <rect x="-104" y="-44" width="212" height="94" rx="46" fill="#000" opacity=".3" transform="translate(5 8)"/><rect x="-104" y="-44" width="212" height="94" rx="46" fill="${k.g('#2a9ad8', 0.3, -0.45)}"/><rect x="-96" y="-38" width="196" height="40" rx="20" fill="#fff" opacity=".14"/>
      <circle cx="-62" cy="4" r="30" fill="#000" opacity=".3" transform="translate(2 4)"/><circle cx="-62" cy="4" r="30" fill="${k.sp('#e8453a')}"/><circle cx="-62" cy="4" r="22" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
      <rect x="-12" y="-82" width="10" height="46" rx="5" fill="${k.gv('#d8dce4', 0.4, -0.3)}" transform="rotate(-8 -7 -36)"/><circle cx="-12" cy="-84" r="13" fill="${k.sp('#f6c445')}"/>
      <rect x="-14" y="-20" width="34" height="46" rx="6" fill="#1a1a2a" opacity=".5"/><circle cx="3" cy="4" r="0"/>
      <g transform="translate(70 4)"><ellipse rx="26" ry="32" fill="${shade('#3fb870', -0.5)}"/>${[-22, -12, -2, 8, 18].map(y => `<ellipse cx="0" cy="${y}" rx="${26 - Math.abs(y) * 0.15}" ry="8" fill="${k.g('#3fb870', 0.4, -0.3)}" stroke="#0a3a1a" stroke-width="1.2"/>`).join('')}</g>
      <path d="M-4 -36Q-4 -52 -4 -52" stroke="#fff"/></g>
      <path d="M44 38Q30 56 44 78M30 30Q8 56 30 90" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/><path d="M276 126Q292 106 276 84M290 134Q314 106 290 72" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
      ${k.star(268, 30, 14, 6, 4, '#f6c445')}${k.star(60, 140, 11, 5, 4, '#f58a2a')}${k.vig(0.5)}`;
    return k.wrap(body);
  },
  seabattle(u) {
    const k = kit.use(u);
    const cs = 28, gx = 160 - cs * 4, gy = 12;
    const ship = (x, y, len, vert) => { const L = len * cs - 6, W = cs - 10; return `<g transform="translate(${x} ${y}) ${vert ? 'rotate(90)' : ''}"><path d="M${-L / 2 + 3} ${-W / 2 + 4}H${L / 2 - 8}L${L / 2 + 4} 4Q${L / 2 - 8} ${W / 2 + 4} ${-L / 2 + 3} ${W / 2 + 4}Z" fill="#000" opacity=".3"/><path d="M${-L / 2} ${-W / 2}H${L / 2 - 10}Q${L / 2} ${-W / 2 + 2} ${L / 2 + 2} 0Q${L / 2} ${W / 2 - 2} ${L / 2 - 10} ${W / 2}H${-L / 2}Z" fill="${k.gv('#a8b0bc', 0.45, -0.35)}"/><path d="M${-L / 2 + 4} 0H${L / 2 - 6}" stroke="#5a6270" stroke-width="1.2"/>${Array.from({ length: len - 1 }, (_, i) => `<circle cx="${-L / 2 + 10 + i * (L - 24) / Math.max(1, len - 2)}" cy="0" r="3.6" fill="${k.sp('#6a7280')}"/>`).join('')}<rect x="${-L / 2 + L * 0.4}" y="-4" width="8" height="8" rx="2" fill="#d8dce4" stroke="#5a6270"/></g>`; };
    const peg = (i, j, c) => `<circle cx="${gx + (j + 0.5) * cs + 1.5}" cy="${gy + (i + 0.5) * cs + 2.5}" r="6" fill="#000" opacity=".3"/><circle cx="${gx + (j + 0.5) * cs}" cy="${gy + (i + 0.5) * cs}" r="6" fill="${k.sp(c)}"/>`;
    let lines = ''; for (let i = 0; i <= 8; i++) lines += `<path d="M${gx + i * cs} ${gy}V${gy + cs * 5}" stroke="#fff" stroke-opacity=".28" stroke-width="1.4"/>`; for (let i = 0; i <= 5; i++) lines += `<path d="M${gx} ${gy + i * cs}H${gx + cs * 8}" stroke="#fff" stroke-opacity=".28" stroke-width="1.4"/>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#2a8ac8'], [0.6, '#124a8a'], [1, '#061c3a']], 0.5, 0.3, 0.9)}"/>
      <path d="M0 40Q40 30 80 40T160 40T240 40T320 40M0 120Q40 110 80 120T160 120T240 120T320 120" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="6"/>
      <rect x="${gx - 8 + 3}" y="${gy - 8 + 6}" width="${cs * 8 + 16}" height="${cs * 5 + 16}" rx="8" fill="#000" opacity=".35"/><rect x="${gx - 8}" y="${gy - 8}" width="${cs * 8 + 16}" height="${cs * 5 + 16}" rx="8" fill="${k.g('#7a8494', 0.3, -0.4)}"/><rect x="${gx}" y="${gy}" width="${cs * 8}" height="${cs * 5}" fill="${k.g('#1f78b8', 0.2, -0.3)}"/>${lines}
      ${ship(gx + cs * 2, gy + cs * 1.5, 4, false)}${ship(gx + cs * 6.5, gy + cs * 3, 3, true)}${ship(gx + cs * 5, gy + cs * 4.5, 2, false)}
      ${peg(1, 1, '#e8453a')}${peg(1, 3, '#e8453a')}${peg(3, 6, '#e8453a')}${peg(0, 5, '#f4f0e4')}${peg(2, 2, '#f4f0e4')}${peg(4, 1, '#f4f0e4')}${peg(2, 4, '#f4f0e4')}${peg(0, 7, '#f4f0e4')}
      <circle cx="${gx + cs * 3.5}" cy="${gy + cs * 1.5}" r="0"/>${k.vig(0.55)}`;
    return k.wrap(body);
  },
  sleepydad(u) {
    const k = kit.use(u);
    const Z = (x, y, s, o) => `<path d="M${x} ${y}h${12 * s}l${-12 * s} ${14 * s}h${12 * s}" fill="none" stroke="#fff" stroke-width="${2.6 * s}" stroke-linejoin="round" stroke-linecap="round" opacity="${o}"/>`;
    const body = `<rect width="320" height="250" fill="${k.L('wall', [[0, '#3a6a7a'], [1, '#1a3440']])}"/>
      <path d="M0 150H320V250H0Z" fill="${k.gv('#7a5030', 0.1, -0.5)}"/><path d="M0 150H320" stroke="#000" stroke-opacity=".4" stroke-width="3"/>${[40, 100, 160, 230, 290].map(x => `<path d="M${x} 150L${x * 1.5 - 80} 250" stroke="#000" stroke-opacity=".25" stroke-width="2"/>`).join('')}
      <path d="M200 60L330 0V250H200Z" fill="#ffe9a0" opacity=".14"/>
      <g transform="translate(252 20)">${k.sh(0, 128, 40, 8)}<rect x="-30" y="0" width="60" height="128" rx="6" fill="${k.g('#e8eef2', 0.3, -0.25)}"/><rect x="-24" y="6" width="48" height="112" fill="#fff6c8" opacity=".9"/><path d="M-24 40H24M-24 78H24" stroke="#c8a85a" stroke-width="3"/><circle cx="-12" cy="22" r="7" fill="#e8453a"/><rect x="2" y="48" width="18" height="24" rx="3" fill="#8ac4e8"/><path d="M-30 0V128L-52 140V12Z" fill="${k.g('#c8d0d8', 0.2, -0.3)}"/><rect x="-47" y="50" width="4" height="22" rx="2" fill="#7a8490"/></g>
      <path d="M222 148L170 250H330Z" fill="#ffe9a0" opacity=".16"/>
      <g transform="translate(86 14)">${k.sh(10, 138, 56, 10)}<path d="M-34 130V28Q-34 6 -10 4H46Q70 6 70 28V130Z" fill="${k.g('#9a2a3a', 0.25, -0.45)}"/><rect x="-46" y="70" width="26" height="62" rx="12" fill="${k.g('#9a2a3a', 0.25, -0.4)}"/>
      <path d="M-28 76H62V132H-28Z" fill="${k.g('#c8a05a', 0.2, -0.3)}"/><path d="M-28 90H62M-28 104H62M-28 118H62M0 76V132M30 76V132" stroke="#8a2a2a" stroke-opacity=".55" stroke-width="3"/>
      <path d="M-6 76L-14 52 48 52 54 76Z" fill="${k.g('#3a5aa8', 0.2, -0.4)}"/>
      <g transform="rotate(14 20 40)"><circle cx="20" cy="36" r="22" fill="${k.g('#f0c8a0', 0.25, -0.2)}"/><path d="M-1 30Q-6 12 20 10 46 12 41 30Q36 18 20 18T-1 30Z" fill="#f4f4f4"/><circle cx="1" cy="40" r="5" fill="#f4f4f4"/><circle cx="39" cy="40" r="5" fill="#f4f4f4"/><path d="M8 34h8M24 34h8" stroke="#2a2a2a" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="20" cy="50" rx="5" ry="6" fill="#7a2a2a"/><circle cx="20" cy="39" r="3.4" fill="#e8a888"/><path d="M4 34H17M23 34H36" stroke="#444" stroke-width="1" opacity="0"/></g>
      <ellipse cx="-6" cy="136" rx="14" ry="6" fill="#d8a0b0"/><ellipse cx="24" cy="138" rx="14" ry="6" fill="#d8a0b0"/></g>
      ${Z(168, 30, 1.2, 0.9)}${Z(188, 14, 0.9, 0.7)}${Z(204, 4, 0.6, 0.5)}
      <g transform="translate(184 110)"><g transform="rotate(-6)">${k.sh(4, 70, 22, 5)}<path d="M-9 10H9L12 46H-12Z" fill="${k.g('#4aa0d8', 0.3, -0.35)}"/><path d="M-9 44V68M9 44V68" stroke="#4aa0d8" stroke-width="7" stroke-linecap="round"/><ellipse cx="-9" cy="70" rx="5" ry="2.6" fill="#f0c8a0"/><ellipse cx="9" cy="70" rx="5" ry="2.6" fill="#f0c8a0"/><circle cy="0" r="12" fill="${k.g('#4a2a1a', 0.3, -0.3)}"/><path d="M-9 14L-20 30M9 14L20 24" stroke="#4aa0d8" stroke-width="6" stroke-linecap="round"/></g></g>
      <path d="M196 20Q210 10 218 22" fill="none" stroke="#fff" stroke-opacity="0"/>${k.vig(0.6)}`;
    return k.wrap(body);
  },
  snotgame(u) {
    const k = kit.use(u);
    const goo = (d, w) => `<path d="${d}" fill="none" stroke="#3a7a10" stroke-width="${w + 3}" stroke-linecap="round" opacity=".5" transform="translate(3 3)"/><path d="${d}" fill="none" stroke="#7ad42a" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#d8ff8a" stroke-width="${w * 0.28}" stroke-linecap="round" transform="translate(-${w * 0.18} 0)" opacity=".85"/>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#9a7ad8'], [0.6, '#5a3a9a'], [1, '#1c1038']], 0.5, 0.3, 0.9)}"/>
      <ellipse cx="160" cy="76" rx="118" ry="104" fill="#000" opacity=".25" transform="translate(5 8)"/><ellipse cx="160" cy="70" rx="118" ry="104" fill="${k.R('face', [[0, '#ffd8b8'], [0.7, '#f0a888'], [1, '#b8604a']], 0.4, 0.3, 0.8)}"/>
      <ellipse cx="110" cy="38" rx="28" ry="24" fill="#fff"/><circle cx="118" cy="42" r="11" fill="#2a1a10"/><circle cx="121" cy="38" r="3.6" fill="#fff"/><ellipse cx="214" cy="40" rx="22" ry="20" fill="#fff"/><circle cx="208" cy="44" r="9" fill="#2a1a10"/><circle cx="211" cy="40" r="3" fill="#fff"/>
      <path d="M78 14Q108 -2 134 14M190 16Q216 -2 242 20" fill="none" stroke="#6a3a1a" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="160" cy="92" rx="36" ry="32" fill="${k.sp('#f0a080')}"/><ellipse cx="144" cy="104" rx="10" ry="12" fill="#5a1a1a"/><ellipse cx="178" cy="104" rx="10" ry="12" fill="#5a1a1a"/>
      <path d="M100 140Q160 190 222 140" fill="none" stroke="#7a2a2a" stroke-width="5" stroke-linecap="round"/>
      ${goo('M144 112C128 140 134 170 128 196', 11)}${goo('M178 112C200 134 186 158 198 190', 11)}<circle cx="128" cy="200" r="8" fill="${k.sp('#7ad42a')}"/><circle cx="198" cy="194" r="7" fill="${k.sp('#7ad42a')}"/>
      <circle cx="244" cy="110" r="22" fill="#d8ff8a" fill-opacity=".35" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><ellipse cx="236" cy="102" rx="6" ry="3.4" fill="#fff" opacity=".8"/>
      <path d="M200 104Q222 112 224 114" fill="none" stroke="#7ad42a" stroke-width="7" stroke-linecap="round" opacity="0"/>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  solitaire(u) {
    const k = kit.use(u);
    const W = 34, H = 48, sp = 39, x0 = 160 - sp * 3, rk = ['K', 'Q', '9', 'J', '6', '10', '7'], su = ['s', 'h', 'd', 'c', 's', 'h', 'd'], su2 = ['d', 'c', 'h', 's', 'd', 'c', 'h'], rk2 = ['Q', 'J', '8', '10', '5', '9', '6'];
    let cols = '';
    for (let j = 0; j < 7; j++) { let y = 82 + 0;
      for (let i = 0; i < j; i++) { cols += k.card(x0 + j * sp, y + H / 2, W, H, 0, { back: '#2a5bd7' }); y += 5; }
      if (j > 2) { cols += k.card(x0 + j * sp, y + H / 2, W, H, 0, { r: rk2[j], s: su2[j], big: 0.34 }); y += 13; }
      cols += k.card(x0 + j * sp, y + H / 2, W, H, 0, { r: rk[j], s: su[j], big: 0.34 }); }
    const found = ['s', 'h', 'd', 'c'].map((s, i) => k.card(x0 + i * sp, 40, W, H, 0, { r: 'A', s, big: 0.34 })).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#2a9a7a'], [0.6, '#146a58'], [1, '#05302a']], 0.5, 0.35, 0.85)}"/>
      ${found}${k.card(x0 + 5 * sp, 40, W, H, 0, { back: '#d8342c' })}${k.card(x0 + 5 * sp + 1.5, 39, W, H, 0, { back: '#d8342c' })}${k.card(x0 + 6 * sp, 40, W, H, 0, { r: '3', s: 'c', big: 0.34 })}
      ${cols}${k.vig(0.55)}`;
    return k.wrap(body);
  },
  spinsolve(u) {
    const k = kit.use(u);
    const cx = 160, cy = 186, R = 104, cl = ['#e8453a', '#f6c445', '#3fb870', '#3f8ae0', '#b05ad8', '#f58a2a', '#f4f0e4', '#e07ab0', '#2a9ab0', '#8ac43a', '#d83a8a', '#6a7ae8'];
    let w = '', pegs = ''; cl.forEach((c, i) => { const a0 = (i * 30 - 15) * Math.PI / 180, a1 = a0 + Math.PI / 6, P = (r, a) => `${r1(cx + r * Math.sin(a))} ${r1(cy - r * Math.cos(a))}`;
      w += `<path d="M${cx} ${cy}L${P(R, a0)}A${R} ${R} 0 0 1 ${P(R, a1)}Z" fill="${c}" stroke="#fff" stroke-width="1.5"/>`; pegs += `<circle cx="${r1(cx + (R + 5) * Math.sin(a0))}" cy="${r1(cy - (R + 5) * Math.cos(a0))}" r="3.6" fill="#f6e8b0" stroke="#7a5a10"/>`; });
    let tiles = ''; const rows = [['', '', 'S', 'P', '', 'N', '', ''], ['W', 'H', 'E', 'E', 'L', '', '', 'S']];
    rows.forEach((row, i) => row.forEach((c, j) => { const x = 160 - 4 * 30 + j * 30 + 15, y = 28 + i * 32;
      tiles += `<rect x="${x - 13 + 1.5}" y="${y - 15 + 3}" width="26" height="28" rx="3" fill="#000" opacity=".35"/><rect x="${x - 13}" y="${y - 15}" width="26" height="28" rx="3" fill="${c ? k.gv('#fffaf0', 0.1, -0.1) : k.gv('#2a56d8', 0.1, -0.3)}"/>${c ? k.text(c, x, y + 6, 20, '#1a2a6a') : ''}`; }));
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#e86ab8'], [0.6, '#8a2a8a'], [1, '#2a0a3a']], 0.5, 0.35, 0.85)}"/>
      <rect x="${160 - 128}" y="${6}" width="256" height="82" rx="8" fill="#0a1450"/><rect x="${160 - 124}" y="9" width="248" height="74" rx="6" fill="${k.gv('#1a3a9a', 0.1, -0.3)}"/>${tiles}
      ${k.sh(cx + 4, cy + 4, R + 12, R + 6)}<circle cx="${cx}" cy="${cy}" r="${R + 10}" fill="${k.g('#e8c04a', 0.3, -0.45)}"/>${w}${pegs}<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="14" fill="${k.sp('#e8c04a')}"/>
      <path d="M${cx - 10} ${cy - R - 20}H${cx + 10}L${cx} ${cy - R + 4}Z" fill="${k.g('#e8453a', 0.3, -0.3)}" stroke="#fff" stroke-width="2"/>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  stacktower(u) {
    const k = kit.use(u);
    const woods = ['#d8a860', '#c89048', '#e0b872', '#b8803c', '#d09c58'];
    const bw = 36, bh = 17, x0 = 160 - bw * 1.5, rows = 8, yb = 152;
    let t = '';
    for (let r = 0; r < rows; r++) { const y = yb - (r + 1) * bh, odd = r % 2;
      for (let c = 0; c < 3; c++) { const col = woods[(r * 3 + c) % 5], x = x0 + c * bw;
        if (odd) { const out = r === 3 && c === 1 ? 16 : 0;
          if (out) t += `<path d="M${x + 2} ${y + 2}L${x + 8} ${y - 3}H${x + bw + 6}L${x + bw} ${y + 2}Z" fill="${shade(col, 0.2)}"/><rect x="${x + 6}" y="${y + 5}" width="${bw}" height="${bh}" rx="1" fill="#000" opacity=".3"/>`;
          t += `<rect x="${x + out * 0.4}" y="${y + out * 0.35}" width="${bw}" height="${bh}" rx="1.5" fill="${k.g(col, 0.25, -0.25)}" stroke="#000" stroke-opacity=".3" stroke-width="1"/><path d="M${x + out * 0.4 + 4} ${y + out * 0.35 + 5}h${bw - 14}M${x + out * 0.4 + 6} ${y + out * 0.35 + 10}h${bw - 18}" stroke="#7a4a1c" stroke-opacity=".3"/>`; }
        else if (c === 0) { t += `<rect x="${x0}" y="${y}" width="${bw * 3}" height="${bh}" rx="1.5" fill="${k.g(col, 0.25, -0.25)}" stroke="#000" stroke-opacity=".3"/><path d="M${x0 + 8} ${y + 5}H${x0 + 60}M${x0 + 30} ${y + 10}H${x0 + 82}" stroke="#7a4a1c" stroke-opacity=".3"/>`; } } }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#d8ecd0'], [0.6, '#8ab48a'], [1, '#3a5a3a']], 0.5, 0.3, 0.9)}"/>
      <path d="M0 150H320V250H0Z" fill="${k.gv('#a8743c', 0.1, -0.5)}"/><path d="M0 150H320" stroke="#000" stroke-opacity=".3" stroke-width="3"/>
      ${k.sh(165, 154, 74, 10)}<g transform="rotate(1.5 160 150)">${t}<path d="M${x0 - 2} ${yb - rows * bh}L${x0 + 8} ${yb - rows * bh - 6}H${x0 + bw * 3 + 8}L${x0 + bw * 3 + 2} ${yb - rows * bh}Z" fill="#f0d090"/></g>
      <g transform="translate(66 144) rotate(-8)">${k.sh(4, 12, 34, 5)}<rect x="-30" y="-8" width="60" height="18" rx="2" fill="${k.g('#c89048', 0.25, -0.3)}"/></g><g transform="translate(262 142) rotate(10)">${k.sh(4, 14, 34, 5)}<rect x="-24" y="-8" width="48" height="18" rx="2" fill="${k.g('#d8a860', 0.25, -0.3)}"/></g>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  stackwords(u) {
    const k = kit.use(u);
    const layers = [['W', 'O', 'R', 'D', 'S'], ['T', 'I', 'L', 'E'], ['A', 'B', 'C'], ['Q', 'Z']], cols = ['#f1dfb0', '#bfe6c8', '#f6c4d0', '#bcd8f6'], s = 40;
    let t = '';
    for (let i = 0; i < layers.length; i++) layers[i].forEach((ch, j) => { const n = layers[i].length, x = 160 + (j - (n - 1) / 2) * (s + 3), y = 140 - i * (s - 3) + (i % 2 ? 2 : 0);
      t += k.sh(x + 4, y + s / 2 + 4, s * 0.6, 5) + k.letter(x, y, s, ch, [-2, 1.5, -1, 2, -1.5][(i + j) % 5], cols[i]); });
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#9a7ad8'], [0.6, '#4a3a98'], [1, '#150a38']], 0.5, 0.3, 0.9)}"/>
      <path d="M0 158H320V250H0Z" fill="${k.gv('#3a2a6a', 0.1, -0.5)}"/><path d="M0 158H320" stroke="#fff" stroke-opacity=".15" stroke-width="2"/>${t}${k.vig(0.5)}`;
    return k.wrap(body);
  },
  sudokurace(u) {
    const k = kit.use(u);
    const cs = 17, gx = 160 - cs * 4.5, gy = 14;
    const nums = ['530070000', '600195000', '098000060', '800060003', '400803001', '700020006', '060000280', '000419005', '000080079'];
    let t = ''; nums.forEach((row, i) => row.split('').forEach((c, j) => { if (c !== '0') t += k.text(c, gx + (j + 0.5) * cs, gy + (i + 0.5) * cs + 5.5, 14, (i + j) % 3 === 0 ? '#2a5bd7' : '#1a1a22'); }));
    let lines = ''; for (let i = 0; i <= 9; i++) { const th = i % 3 === 0 ? 2.6 : 0.8; lines += `<path d="M${gx + i * cs} ${gy}V${gy + cs * 9}M${gx} ${gy + i * cs}H${gx + cs * 9}" stroke="#2a2a3a" stroke-width="${th}"/>`; }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3a8aa8'], [0.6, '#1a4a68'], [1, '#081a2a']], 0.5, 0.35, 0.85)}"/>
      <g transform="rotate(-3 160 86)"><rect x="${gx - 6 + 4}" y="${gy - 6 + 6}" width="${cs * 9 + 12}" height="${cs * 9 + 12}" fill="#000" opacity=".35"/><rect x="${gx - 6}" y="${gy - 6}" width="${cs * 9 + 12}" height="${cs * 9 + 12}" fill="${k.g('#fffaf0', 0.2, -0.1)}"/>
      <rect x="${gx + cs * 3}" y="${gy}" width="${cs * 3}" height="${cs * 3}" fill="#3f8ae0" opacity=".3"/><rect x="${gx + cs * 6}" y="${gy + cs * 6}" width="${cs * 3}" height="${cs * 3}" fill="#e8453a" opacity=".3"/><rect x="${gx}" y="${gy + cs * 3}" width="${cs * 3}" height="${cs * 3}" fill="#3f8ae0" opacity=".3"/>${lines}${t}</g>
      <g transform="translate(250 134) rotate(-35)">${k.sh(6, 14, 70, 5)}<rect x="-64" y="-5" width="104" height="10" rx="2" fill="${k.gv('#f6c445', 0.35, -0.3)}"/><path d="M40 -5L62 0 40 5Z" fill="#e8c898"/><path d="M54 -1.6L62 0 54 1.6Z" fill="#333"/><rect x="-64" y="-5" width="12" height="10" rx="2" fill="#e07ab0"/></g>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  sweettrail(u) {
    const k = kit.use(u);
    const cl = ['#e8453a', '#f58a2a', '#f6c445', '#3fb870', '#3f8ae0', '#b05ad8'];
    const bez = (t) => { const P = [[20, 150], [110, 170], [100, 70], [160, 100], [220, 130], [250, 50], [310, 40]]; const m = (1 - t); const [a, b, c, d] = P; return [0, 1].map(i => m * m * m * a[i] + 3 * m * m * t * b[i] + 3 * m * t * t * c[i] + t * t * t * d[i]); };
    let path = '', spots = ''; for (let i = 0; i <= 40; i++) { const [x, y] = bez(i / 40); path += `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`; if (i % 3 === 0 && i > 0 && i < 40) spots += `<circle cx="${r1(x)}" cy="${r1(y)}" r="8.4" fill="${k.sp(cl[(i / 3) % 6])}" stroke="#fff" stroke-opacity=".8" stroke-width="1.4"/>`; }
    const lolly = (x, y, c1, c2) => `<g transform="translate(${x} ${y}) rotate(-14)">${k.sh(6, 46, 20, 5)}<rect x="-2.5" y="8" width="5" height="40" rx="2.5" fill="#f4f0e4"/><circle r="19" fill="${c1}"/><path d="M0 0m0 0a3 3 0 0 1 6 0 6 6 0 0 1-12 0 9 9 0 0 1 18 0 12 12 0 0 1-24 0 15 15 0 0 1 30 0" fill="none" stroke="${c2}" stroke-width="4"/><ellipse cx="-7" cy="-9" rx="5" ry="3" fill="#fff" opacity=".6"/></g>`;
    const gum = (x, y, c) => `${k.sh(x + 3, y + 3, 11, 4)}<path d="M${x - 11} ${y + 3}Q${x - 11} ${y - 14} ${x} ${y - 14}T${x + 11} ${y + 3}Z" fill="${k.sp(c)}"/><path d="M${x - 11} ${y + 3}H${x + 11}" stroke="#fff" stroke-opacity=".4"/>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff0f4'], [0.6, '#ffb8d0'], [1, '#d8609a']], 0.5, 0.3, 0.9)}"/>
      <path d="M0 190Q80 150 160 180T320 170V250H0Z" fill="#fff" opacity=".7"/>
      <path d="${path}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" transform="translate(2 5)"/><path d="${path}" fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="#ffe0ec" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>${spots}
      ${lolly(58, 52, '#f58a2a', '#fff')}${lolly(272, 78, '#b05ad8', '#fff')}${gum(120, 56, '#3fb870')}${gum(140, 52, '#e8453a')}${gum(200, 156, '#f6c445')}${gum(222, 152, '#3f8ae0')}${gum(40, 130, '#e8453a')}
      ${k.pawn(156, 100, 0.8, '#2a5bd7')}${k.card(244, 124, 38, 52, 12, { back: '#f6c445' })}${k.card(262, 130, 38, 52, 22, { back: '#3f8ae0' })}
      ${k.vig(0.4)}`;
    return k.wrap(body);
  },
  tensteps(u) {
    const k = kit.use(u);
    const cl = ['#e8453a', '#f58a2a', '#f6c445', '#3fb870', '#3f8ae0', '#b05ad8'];
    let st = ''; for (let i = 0; i < 6; i++) { const x = 52 + i * 40, h = (i + 1) * 18, y = 160 - h;
      st += `<rect x="${x + 3}" y="${y + 4}" width="40" height="${h}" fill="#000" opacity=".25"/><rect x="${x}" y="${y}" width="40" height="${h}" fill="${k.gv(cl[i], 0.25, -0.35)}"/><path d="M${x} ${y}l8 -7h40l-8 7Z" fill="${shade(cl[i], 0.45)}"/><path d="M${x + 40} ${y}l8 -7V${y + h - 7}l-8 7Z" fill="${shade(cl[i], -0.5)}"/>${k.text(String(i + 1), x + 20, y + 15, 14, '#fff')}`; }
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3aa8a0'], [0.6, '#17606a'], [1, '#06262e']], 0.5, 0.35, 0.85)}"/>
      ${k.sh(168, 162, 130, 10)}${st}
      ${[-26, 0, 26].map((a, i) => `<g transform="rotate(${a} 96 108)">${k.card(96, 52, 58, 82, 0, { r: ['7', '8', '9'][i], s: 'h', big: 0.32 })}</g>`).join('')}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  twentyq(u) {
    const k = kit.use(u);
    const bubble = (x, y, rot, c, glyph) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M-32 -22H32Q42 -22 42 -12V14Q42 24 32 24H12L4 40 -4 24H-32Q-42 24-42 14V-12Q-42 -22-32 -22Z" fill="#000" opacity=".3" transform="translate(3 5)"/><path d="M-32 -22H32Q42 -22 42 -12V14Q42 24 32 24H12L4 40 -4 24H-32Q-42 24-42 14V-12Q-42 -22-32 -22Z" fill="${k.g(c, 0.3, -0.3)}"/>${glyph}</g>`;
    const bg = [[40, 36, 18], [284, 40, 16], [30, 110, 14], [290, 118, 20], [86, 150, 12], [236, 152, 14]].map(([x, y, s]) => k.text('?', x, y, s * 1.6, '#fff', 'opacity=".16"')).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#5a4ad8'], [0.55, '#2a1a78'], [1, '#0a0620']], 0.5, 0.35, 0.85)}"/>${bg}
      <circle cx="160" cy="84" r="78" fill="${k.R('halo', [[0, '#ffe08a', 0.5], [1, '#ffe08a', 0]])}"/>
      ${k.text('?', 166, 140, 170, '#000', 'opacity=".35"')}${k.text('?', 160, 134, 170, k.gv('#f6c445', 0.45, -0.35), 'stroke="#8a5a0a" stroke-width="2"')}
      ${bubble(62, 112, -10, '#3fb870', '<path d="M-16 0L-5 11 16 -10" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>')}
      ${bubble(258, 110, 10, '#e8453a', '<path d="M-12 -10L12 12M12 -10L-12 12" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>')}
      <g transform="translate(236 30)"><circle r="20" fill="#000" opacity=".3" transform="translate(2 4)"/><circle r="20" fill="${k.sp('#f6c445')}"/><circle r="15" fill="none" stroke="#8a5a0a" stroke-opacity=".5" stroke-width="1.6"/>${k.text('20', 0, 7, 19, '#5a3a06')}</g>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  wildcards(u) {
    const k = kit.use(u);
    const wc = (x, y, rot, c, n) => {
      const ink = c; return `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-33" y="-45" width="68" height="94" rx="9" fill="#000" opacity=".35" transform="translate(1 2)"/><rect x="-34" y="-47" width="68" height="94" rx="9" fill="#fbf8f0"/><rect x="-30" y="-43" width="60" height="86" rx="6" fill="${k.g(c, 0.25, -0.3)}"/><ellipse rx="22" ry="35" fill="#fbf8f0" transform="rotate(30)"/>${k.text(n, 0, 14, 40, ink, 'stroke="#000" stroke-opacity=".25" stroke-width="1"')}${k.text(n, -20, -26, 13, '#fff')}${k.text(n, 20, 38, 13, '#fff', 'transform="rotate(180 20 34)"')}</g>`; };
    const wild = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-33" y="-45" width="68" height="94" rx="9" fill="#000" opacity=".35" transform="translate(1 2)"/><rect x="-34" y="-47" width="68" height="94" rx="9" fill="#fbf8f0"/><rect x="-30" y="-43" width="60" height="86" rx="6" fill="#1a1a22"/><g transform="rotate(30)"><clipPath id="${u('wc')}"><ellipse rx="22" ry="35"/></clipPath><g clip-path="url(#${u('wc')})"><rect x="-24" y="-36" width="24" height="36" fill="#e8453a"/><rect x="0" y="-36" width="24" height="36" fill="#3f8ae0"/><rect x="-24" y="0" width="24" height="36" fill="#f6c445"/><rect x="0" y="0" width="24" height="36" fill="#3fb870"/></g><ellipse rx="22" ry="35" fill="none" stroke="#fbf8f0" stroke-width="3"/></g></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#6a7a98'], [0.6, '#2c3650'], [1, '#0c1018']], 0.5, 0.3, 0.85)}"/>
      <g transform="rotate(0)">${k.sh(160, 168, 130, 14)}${wc(78, 112, -30, '#e8453a', '7')}${wc(118, 98, -15, '#3f8ae0', '2')}${wild(160, 92, 0)}${wc(202, 98, 15, '#3fb870', '5')}${wc(242, 112, 30, '#f6b022', '9')}</g>
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  wordhunt(u) {
    const k = kit.use(u);
    const L = ['RODS', 'TWOA', 'ELRN', 'MIGB'], cs = 34, g = 5, gx = 150 - (cs * 4 + g * 3) / 2, gy = 16, path = [[1, 1], [1, 2], [2, 2], [2, 1]].length;
    const hl = new Set(['1,1', '1,2', '2,2', '2,3', '1,3']);
    let cubes = ''; L.forEach((row, i) => row.split('').forEach((c, j) => { const x = gx + j * (cs + g) + cs / 2, y = gy + i * (cs + g) + cs / 2, on = hl.has(`${i},${j}`);
      cubes += k.letter(x, y, cs, c, [-1.5, 1, 0.5, -1][(i + j) % 4], on ? '#9ae8a8' : '#f1dfb0'); }));
    const pts = [[1, 1], [1, 2], [2, 2], [2, 3], [1, 3]].map(([i, j]) => `${gx + j * (cs + g) + cs / 2} ${gy + i * (cs + g) + cs / 2}`).join('L');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#e8b84a'], [0.6, '#b8782a'], [1, '#4a2a0a']], 0.5, 0.35, 0.85)}"/>
      <rect x="${gx - 12 + 4}" y="${gy - 12 + 7}" width="${cs * 4 + g * 3 + 24}" height="${cs * 4 + g * 3 + 24}" rx="12" fill="#000" opacity=".35"/><rect x="${gx - 12}" y="${gy - 12}" width="${cs * 4 + g * 3 + 24}" height="${cs * 4 + g * 3 + 24}" rx="12" fill="${k.g('#3a2a1a', 0.3, -0.4)}"/><rect x="${gx - 5}" y="${gy - 5}" width="${cs * 4 + g * 3 + 10}" height="${cs * 4 + g * 3 + 10}" rx="7" fill="#1a1008"/>
      ${cubes}<path d="M${pts}" fill="none" stroke="#2a9a4a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>
      <g transform="translate(266 112)">${k.sh(3, 28, 30, 6)}<circle r="28" fill="#000" opacity=".3" transform="translate(3 4)"/><circle r="28" fill="${k.g('#d8dce4', 0.45, -0.3)}"/><circle r="22" fill="#fffaf0"/><rect x="-4" y="-34" width="8" height="8" rx="2" fill="#8a909c"/><path d="M0 0V-16M0 0L11 6" stroke="#e8453a" stroke-width="3" stroke-linecap="round"/><path d="M0 -22V-19M22 0H19M0 22V19M-22 0H-19" stroke="#333" stroke-width="2"/><circle r="2.6" fill="#333"/></g>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  wordtiles(u) {
    const k = kit.use(u);
    const cs = 22, cols = 9, rows = 7, gx = 160 - cs * cols / 2, gy = 8;
    const prem = { '0,0': 'T', '0,8': 'T', '6,0': 'T', '6,8': 'T', '1,1': 'D', '1,7': 'D', '5,1': 'D', '5,7': 'D', '3,4': 'S', '0,4': 'L', '6,4': 'L', '2,2': 'l', '4,6': 'l', '2,6': 'l', '4,2': 'l' };
    const pc = { T: '#d8342c', D: '#f08aa8', L: '#2a7ad8', l: '#8ac4f0', S: '#f08aa8' };
    let cells = ''; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const p = prem[`${i},${j}`];
      cells += `<rect x="${gx + j * cs}" y="${gy + i * cs}" width="${cs}" height="${cs}" fill="${p ? pc[p] : '#2a8a5a'}" stroke="#0a3a24" stroke-width="1"/>${p === 'S' ? k.star(gx + j * cs + cs / 2, gy + i * cs + cs / 2, 7, 3, 5, '#fff') : ''}`; }
    const placed = [[3, 2, 'P'], [3, 3, 'A'], [3, 4, 'R'], [3, 5, 'T'], [3, 6, 'Y'], [2, 4, 'T'], [4, 4, 'E'], [5, 4, 'E'], [5, 3, 'B'], [5, 5, 'E']];
    const tiles = placed.map(([i, j, c]) => { const x = gx + j * cs + cs / 2, y = gy + i * cs + cs / 2; return `<rect x="${x - 10 + 1}" y="${y - 10 + 2}" width="20" height="20" rx="3" fill="#000" opacity=".35"/><rect x="${x - 10}" y="${y - 10}" width="20" height="20" rx="3" fill="${k.g('#f6e2b0', 0.35, -0.2)}"/>${k.text(c, x - 1, y + 6, 15, '#3a2a16')}<text x="${x + 6.5}" y="${y + 8.5}" font-size="5.5" font-weight="700" font-family="${FONT}" text-anchor="middle" fill="#3a2a16">${'AEIOULNRST'.includes(c) ? 1 : 3}</text>`; }).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3a8a9a'], [0.6, '#1a4a5a'], [1, '#08202a']], 0.5, 0.35, 0.85)}"/>
      <g transform="rotate(-4 160 86)"><rect x="${gx - 7 + 4}" y="${gy - 7 + 7}" width="${cs * cols + 14}" height="${cs * rows + 14}" rx="6" fill="#000" opacity=".4"/><rect x="${gx - 7}" y="${gy - 7}" width="${cs * cols + 14}" height="${cs * rows + 14}" rx="6" fill="${k.g('#6a3a1a', 0.3, -0.4)}"/>${cells}${tiles}</g>
      <g transform="translate(160 158) rotate(-2)">${k.sh(4, 14, 100, 6)}<rect x="-100" y="-4" width="200" height="22" rx="5" fill="${k.g('#c8883c', 0.3, -0.35)}"/>${['W', 'O', 'R', 'D', 'S', 'Q', 'A'].map((c, i) => `<rect x="${-94 + i * 27}" y="-12" width="24" height="24" rx="3" fill="#000" opacity=".3" transform="translate(1 3)"/><rect x="${-94 + i * 27}" y="-12" width="24" height="24" rx="3" fill="${k.g('#f6e2b0', 0.35, -0.2)}"/>${k.text(c, -82 + i * 27, 6, 18, '#3a2a16')}`).join('')}</g>
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  yacht(u) {
    const k = kit.use(u);
    const body = `<rect width="320" height="250" fill="${k.L('sky', [[0, '#7ac8f0'], [0.2, '#d8f0fa'], [0.2001, '#2a8ac8'], [0.3, '#145a98']])}"/>
      <path d="M0 52Q80 46 160 52T320 52" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
      <g transform="translate(236 30)"><path d="M0 -22V14M0 -22L18 8H0Z" fill="#f4f0e4" stroke="#fff"/><path d="M-3 -12L-16 8H-3Z" fill="#e8d8c0"/><path d="M-20 14H22L16 22H-14Z" fill="#c8342c"/></g>
      ${k.wood('#b8884c', 5, 66, 250)}<rect y="66" width="320" height="184" fill="${k.R('bg', [[0, '#fff', 0.25], [0.6, '#000', 0], [1, '#000', 0.55]], 0.5, 0.3, 0.8)}"/>
      <g transform="translate(80 118) rotate(-9)"><rect x="-44" y="-52" width="88" height="106" fill="#000" opacity=".3" transform="translate(4 6)"/><rect x="-44" y="-52" width="88" height="106" fill="${k.g('#fffaf0', 0.2, -0.1)}"/><rect x="-44" y="-52" width="88" height="14" fill="#2a5bd7"/>${Array.from({ length: 7 }, (_, i) => `<path d="M-36 ${-26 + i * 11}H36" stroke="#2a2a3a" stroke-opacity=".5"/><rect x="14" y="${-32 + i * 11}" width="16" height="9" fill="none" stroke="#2a2a3a" stroke-opacity=".6"/>`).join('')}<path d="M10 -52V54" stroke="#e8453a" stroke-opacity=".6"/></g>
      ${k.die(150, 124, 40, 6, 14)}${k.die(196, 94, 40, 6, -18)}${k.die(228, 138, 40, 6, 26)}${k.die(168, 70, 38, 6, 8)}${k.die(256, 92, 38, 6, -8)}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  hearts(u) {
    const k = kit.use(u);
    const heart = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 40C-60 -4-44-44-18-44-6-44 0-34 0-26 0-34 6-44 18-44 44-44 60-4 0 40Z" fill="#000" opacity=".3" transform="translate(4 6)"/><path d="M0 40C-60 -4-44-44-18-44-6-44 0-34 0-26 0-34 6-44 18-44 44-44 60-4 0 40Z" fill="${k.sp(c)}"/><ellipse cx="-20" cy="-24" rx="11" ry="6" fill="#fff" opacity=".6" transform="rotate(-35 -20 -24)"/></g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#c23a52'], [0.6, '#7a1530'], [1, '#2a0612']], 0.5, 0.35, 0.85)}"/>
      ${k.card(88, 96, 62, 88, -14, { r: 'K', s: 'h', big: 0.34 })}${k.card(232, 96, 62, 88, 14, { r: '10', s: 'h', big: 0.34 })}
      ${k.card(160, 106, 66, 94, -2, { r: 'Q', s: 's', big: 0.3 })}
      ${heart(160, 52, 0.62, '#e0344c')}${heart(52, 40, 0.22, '#ff6a7e')}${heart(274, 38, 0.2, '#ff6a7e')}${heart(40, 146, 0.18, '#ff6a7e')}${heart(284, 142, 0.24, '#ff6a7e')}
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  spades(u) {
    const k = kit.use(u);
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3a5a98'], [0.6, '#16254a'], [1, '#060a1a']], 0.5, 0.35, 0.85)}"/>
      <circle cx="160" cy="90" r="86" fill="none" stroke="#e8c76a" stroke-width="2" opacity=".3"/>
      ${[-32, -11, 11, 32].map((a, i) => `<g transform="rotate(${a} 160 230)">${k.card(160, 106, 60, 86, 0, { r: ['J', 'Q', 'K', 'A'][i], s: 's', big: 0.3 })}</g>`).join('')}
      <g transform="translate(262 40)"><circle r="20" fill="#000" opacity=".3" transform="translate(2 4)"/><circle r="20" fill="${k.sp('#e8b03a')}"/><circle r="15" fill="none" stroke="#7a4a08" stroke-opacity=".5" stroke-width="1.6"/>${k.text('4', 0, 7, 20, '#4a2a04')}</g>
      <g transform="translate(58 40)"><circle r="20" fill="#000" opacity=".3" transform="translate(2 4)"/><circle r="20" fill="${k.sp('#d8342c')}"/><circle r="15" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/>${k.text('3', 0, 7, 20, '#fff')}</g>
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  crazyeights(u) {
    const k = kit.use(u);
    const eight = (x, y, rot, s) => k.card(x, y, 66, 94, rot, { r: '8', s, big: 0.34 });
    const wheel = [['h', '#d8342c', 0], ['d', '#e8a22a', 90], ['c', '#2f9a5a', 180], ['s', '#2a4fa8', 270]].map(([s, c, a]) => `<path d="M0 0L28 0A28 28 0 0 1 0 28Z" fill="${k.g(c, 0.25, -0.3)}" transform="rotate(${a})"/>`).join('');
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#6a4ad8'], [0.6, '#352078'], [1, '#100830']], 0.5, 0.35, 0.85)}"/>
      ${k.card(48, 150, 50, 70, -10, { back: '#e0a838' })}${k.card(60, 156, 50, 70, -4, { back: '#e0a838' })}
      ${eight(104, 92, -14, 'h')}${eight(216, 92, 14, 'c')}${eight(160, 76, -2, 'd')}
      <g transform="translate(160 138) scale(.9)"><circle r="32" fill="#000" opacity=".3" transform="translate(3 5)"/><circle r="32" fill="#f4efe2"/>${wheel}<circle r="6" fill="#f4efe2"/>${k.suit('h', 14, 14, 7, '#fff')}${k.suit('s', -14, 14, 7, '#fff')}${k.suit('c', -14, -14, 7, '#fff')}${k.suit('d', 14, -14, 7, '#fff')}</g>
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  war(u) {
    const k = kit.use(u);
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3a8a5a'], [0.6, '#1a5a38'], [1, '#07271a']], 0.5, 0.35, 0.85)}"/>
      ${k.card(262, 44, 48, 68, 8, { back: '#c23a3a' })}${k.card(58, 44, 48, 68, -8, { back: '#2a4fa8' })}
      <path d="M160 24L168 52 194 38 182 64 212 66 186 82 204 104 176 98 172 126 160 104 148 126 144 98 116 104 134 82 108 66 138 64 126 38 152 52Z" fill="${k.g('#f2c230', 0.4, -0.2)}" opacity=".95"/>
      ${k.card(100, 108, 72, 102, -12, { r: 'K', s: 'h', big: 0.4 })}${k.card(220, 108, 72, 102, 12, { r: 'A', s: 's', big: 0.4 })}
      ${k.text('=', 160, 94, 30, '#8a2a08')}
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  spoons(u) {
    const k = kit.use(u);
    const spoon = (x, y, rot, c) => `<g transform="translate(${x} ${y}) rotate(${rot})">${k.sh(4, 6, 40, 12)}<path d="M-6 -4H6L5 62Q0 66-5 62Z" fill="${k.gv(c, 0.5, -0.25)}"/><ellipse cx="0" cy="-12" rx="20" ry="27" fill="${k.g(c, 0.5, -0.4)}"/><ellipse cx="0" cy="-10" rx="14" ry="20" fill="${shade(c, -0.25)}" opacity=".55"/><ellipse cx="-7" cy="-20" rx="4" ry="9" fill="#fff" opacity=".6"/></g>`;
    const body = `${k.wood('#a8743c', 5)}<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff', 0.2], [0.6, '#000', 0.05], [1, '#000', 0.5]], 0.5, 0.35, 0.8)}"/>
      ${[0, 1, 2, 3].map(i => k.card(106 + i * 36, 50, 54, 76, (i - 1.5) * 7, { r: '9', s: ['h', 'd', 'c', 's'][i], big: 0.3 })).join('')}
      ${spoon(92, 118, -14, '#d8dde6')}${spoon(146, 126, 4, '#e8c76a')}${spoon(200, 126, -4, '#d8dde6')}${spoon(254, 118, 14, '#e8c76a')}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  doodle(u) {
    const k = kit.use(u);
    const crayon = (x, y, rot, c) => `<g transform="translate(${x} ${y}) rotate(${rot})">${k.sh(3, 4, 30, 6)}<rect x="-6" y="-34" width="12" height="52" rx="2" fill="${k.g(c, 0.3, -0.25)}"/><path d="M-6 -34L0 -50 6 -34Z" fill="${shade(c, -0.3)}"/><rect x="-6" y="-22" width="12" height="9" fill="#f4efe2" opacity=".8"/></g>`;
    const body = `${k.wood('#b8884c', 5)}<rect width="320" height="250" fill="${k.R('bg', [[0, '#fff', 0.2], [0.6, '#000', 0.05], [1, '#000', 0.5]], 0.5, 0.35, 0.8)}"/>
      <g transform="translate(150 98) rotate(-4)"><rect x="-96" y="-66" width="192" height="132" rx="8" fill="#000" opacity=".3" transform="translate(5 7)"/><rect x="-96" y="-66" width="192" height="132" rx="8" fill="#e8dcc0"/><rect x="-88" y="-58" width="176" height="116" rx="4" fill="${k.gv('#fffdf4', 0, -0.06)}"/>
        <circle cx="-30" cy="-6" r="28" fill="#ffd84a" stroke="#2a2a30" stroke-width="5"/><circle cx="-40" cy="-14" r="4" fill="#2a2a30"/><circle cx="-20" cy="-14" r="4" fill="#2a2a30"/><path d="M-46 2Q-30 20-14 2" fill="none" stroke="#2a2a30" stroke-width="5" stroke-linecap="round"/>
        <path d="M30 40Q40 -30 60 -34T76 30" fill="none" stroke="#e0344c" stroke-width="6" stroke-linecap="round"/><path d="M-76 44Q-40 30-4 44T60 46" fill="none" stroke="#2a5bd7" stroke-width="6" stroke-linecap="round"/></g>
      ${crayon(272, 146, 24, '#e0344c')}${crayon(44, 150, -20, '#2a5bd7')}${crayon(252, 190, 62, '#3fb870')}
      ${k.vig(0.5)}`;
    return k.wrap(body);
  },
  oddoneout(u) {
    const k = kit.use(u);
    const face = (x, y, s, c, odd) => `${k.sh(x + 4, y + 30 * s, 30 * s, 8 * s)}<g transform="translate(${x} ${y}) scale(${s})"><circle r="28" fill="${k.sp(c)}"/><circle cx="-10" cy="-5" r="4.5" fill="#fffdf4"/><circle cx="10" cy="-5" r="4.5" fill="#fffdf4"/><circle cx="${odd ? -8 : -10}" cy="-4" r="2.2" fill="#1a1020"/><circle cx="${odd ? 12 : 10}" cy="-4" r="2.2" fill="#1a1020"/>${odd ? '<path d="M-10 12Q0 6 10 12" fill="none" stroke="#1a1020" stroke-width="3" stroke-linecap="round"/>' : '<path d="M-9 10Q0 18 9 10" fill="none" stroke="#1a1020" stroke-width="3" stroke-linecap="round"/>'}</g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#3aa88a'], [0.6, '#16685a'], [1, '#062a26']], 0.5, 0.35, 0.85)}"/>
      <circle cx="160" cy="90" r="84" fill="${k.R('halo', [[0, '#fff', 0.2], [1, '#fff', 0]])}"/>
      ${face(62, 112, 0.95, '#4a8ae0')}${face(118, 76, 0.95, '#4a8ae0')}${face(202, 76, 0.95, '#4a8ae0')}${face(258, 112, 0.95, '#4a8ae0')}
      ${face(160, 118, 1.25, '#f08a28', true)}
      ${k.text('?', 160, 54, 40, '#ffe08a', 'opacity=".9"')}
      <circle cx="160" cy="118" r="44" fill="none" stroke="#ffe08a" stroke-width="3.5" stroke-dasharray="6 6" opacity=".8"/>
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
  fibfinder(u) {
    const k = kit.use(u);
    const note = (x, y, rot, c, glyph) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-38" y="-30" width="76" height="60" rx="4" fill="#000" opacity=".3" transform="translate(3 5)"/><rect x="-38" y="-30" width="76" height="60" rx="4" fill="${k.g(c, 0.1, -0.12)}"/><path d="M-26 -16H26M-26 -4H26M-26 8H10" stroke="#000" stroke-opacity=".2" stroke-width="3" stroke-linecap="round"/>${glyph || ''}</g>`;
    const body = `<rect width="320" height="250" fill="${k.R('bg', [[0, '#e86a8a'], [0.6, '#a82a58'], [1, '#3a0a22']], 0.5, 0.35, 0.85)}"/>
      ${note(62, 54, -8, '#f8e88a')}${note(262, 52, 8, '#f8e88a')}
      ${note(70, 140, 6, '#fff6c8', '<circle cx="24" cy="18" r="14" fill="#3fb870"/><path d="M17 18L22 24 31 12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>')}
      ${note(254, 140, -6, '#fff6c8', '<circle cx="24" cy="18" r="14" fill="#e8453a"/><path d="M18 12L30 24M30 12L18 24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>')}
      ${k.sh(164, 148, 52, 12)}<circle cx="160" cy="96" r="50" fill="${k.sp('#ffd07a')}"/>
      <path d="M142 70Q152 62 160 70M178 70Q188 62 198 70" fill="none" stroke="#5a2a10" stroke-width="3.5" stroke-linecap="round" transform="translate(-6 0)"/>
      <ellipse cx="142" cy="86" rx="9" ry="10" fill="#fffdf4"/><ellipse cx="180" cy="86" rx="9" ry="10" fill="#fffdf4"/><circle cx="146" cy="88" r="4.5" fill="#1a1020"/><circle cx="184" cy="88" r="4.5" fill="#1a1020"/>
      <path d="M156 98L232 118 158 118Z" fill="${k.g('#f08a28', 0.3, -0.25)}"/>
      <path d="M134 126Q158 142 182 124" fill="none" stroke="#5a2a10" stroke-width="4" stroke-linecap="round"/>
      ${k.vig(0.55)}`;
    return k.wrap(body);
  },
};

// Full markup for a tile's art (or '' if the game has none yet).
// Every copy gets its own ids: with the same drawing twice on a page (menu tile and rule book), colours are looked up in
// the first one, and come out empty while that one is hidden.
let copies = 0;
export function tileArt(id) {
  const f = ART[id];
  if (!f) return '';
  const n = ++copies, u = (s) => `${id}${n}-${s}`;
  try { return `<svg viewBox="0 0 320 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${f(u)}</svg>`; } catch (e) { console.error(e); return ''; }
}
