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

// What each game is, in plain words (shown above the name).
export const KIND = {
  airhockey: 'Table hockey, real time', blackjack: 'Card game vs the dealer', cheat: 'Bluffing card game', checkers: 'Classic board game',
  chess: 'Classic strategy', chinesecheckers: 'Marble-hopping star race', connectfour: 'Four in a row', conquest: 'World-domination strategy',
  cuppong: 'Throw it in the cups', darts: 'Pub darts', dominoes: 'Match the tiles', euchre: 'Trick-taking with partners',
  ginrummy: 'Two-player rummy', gofish: 'Ask for cards, collect sets', guessface: 'Guess the hidden face', hangman: 'Guess the word, letter by letter',
  hippos: 'Marble-gobbling frenzy', icebreak: "Tap out ice, don't drop the critter", ladders: 'Climb ladders, ride slides', landlord: 'Buy property, charge rent',
  lifepath: 'Life-journey board game', mahjong: 'Classic tile game', mancala: 'Sow the seeds', memory: 'Flip and match pairs',
  mousetrap: 'Build the trap, catch the mouse', mystery: 'Whodunit deduction', orchard: 'Pick the fruit before the raven', pawnrush: 'Card-driven race home',
  poker: 'Texas Hold’em poker', pool: '8-ball billiards', poprace: 'Pop the dice, race home', quizboard: 'Trivia board with buzzers',
  reflex: 'Do what it says, fast', seabattle: 'Hide your fleet, sink theirs', sleepydad: 'Sneak past the sleeper', snotgame: "Pull the goo, don't pop it",
  solitaire: 'Klondike race', spinsolve: 'Spin the wheel, solve the puzzle', stacktower: "Pull blocks, don't topple it", stackwords: 'Stackable word tiles',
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
};

// Full markup for a tile's art (or '' if the game has none yet).
export function tileArt(id) {
  const f = ART[id];
  if (!f) return '';
  const u = (s) => `${id}-${s}`;
  try { return `<svg viewBox="0 0 320 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${f(u)}</svg>`; } catch (e) { console.error(e); return ''; }
}
