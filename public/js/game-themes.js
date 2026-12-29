// A look of its own for every game: backdrop, lettering, accent colour and panel tint, each drawn from the game itself
// (a smoky pool hall, a lighthouse manor at night, a naval plotting room, a candy trail...). Games in one family
// (the trick-taking card games, the solitaire-style ones) share a style but not a colour.
//
// applyGameTheme(id) sets CSS variables on <html> (and data-game="<id>"), and picks the game's sound voice.
// Every screen reads them: --felt-bg (the backdrop), --serif (display face), --gold / --gold-rgb / --gold-deep
// (accent), --on-accent (text on accent buttons), --mint (soft secondary text), --panel and --line (glass panels),
// --frame (the frame around the TV table), --theme-base (the backdrop's solid colour). Pass null to go back to the Game Night lobby look.
import { setSoundTheme } from './sounds.js';

// ---- pattern helpers (tiny SVG tiles; painted once on their own layer, so they cost nothing per frame) ----------
const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;
const glow = (x, y, c, r = '60%') => `radial-gradient(${r} ${r} at ${x} ${y}, ${c}, transparent 70%)`;
const PAT = {
  damask: (c) => svg(64, 64, `<g fill='none' stroke='${c}' stroke-width='1.2'><path d='M32 4c8 10 8 18 0 28-8-10-8-18 0-28zM32 32c8 10 8 18 0 28-8-10-8-18 0-28z'/><path d='M0 32h10M54 32h10M32 0v4M32 60v4'/><circle cx='0' cy='0' r='6'/><circle cx='64' cy='0' r='6'/><circle cx='0' cy='64' r='6'/><circle cx='64' cy='64' r='6'/></g>`),
  planks: (c) => `repeating-linear-gradient(90deg, transparent 0 118px, ${c} 118px 120px)`,
  grid: (c, s = 40) => `repeating-linear-gradient(0deg, ${c} 0 1px, transparent 1px ${s}px), repeating-linear-gradient(90deg, ${c} 0 1px, transparent 1px ${s}px)`,
  rings: (c) => svg(900, 900, `<g fill='none' stroke='${c}' stroke-width='1.5'>${[110, 220, 330, 440].map(r => `<circle cx='450' cy='450' r='${r}'/>`).join('')}<path d='M450 0v900M0 450h900'/></g>`),
  dots: (c, s = 28, r = 2) => svg(s, s, `<circle cx='${s / 2}' cy='${s / 2}' r='${r}' fill='${c}'/>`),
  holes: (c) => svg(120, 120, `<g fill='${c}'><circle cx='20' cy='24' r='9'/><circle cx='78' cy='14' r='5'/><circle cx='96' cy='70' r='12'/><circle cx='40' cy='88' r='6'/><circle cx='64' cy='48' r='3.5'/></g>`),
  stripes: (a, b, w = 26) => `repeating-linear-gradient(135deg, ${a} 0 ${w}px, ${b} ${w}px ${w * 2}px)`,
  check: (c, s = 46) => svg(s * 2, s * 2, `<rect width='${s}' height='${s}' fill='${c}'/><rect x='${s}' y='${s}' width='${s}' height='${s}' fill='${c}'/>`),
  stars: (c) => svg(160, 160, `<g fill='${c}'><path d='M30 20l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'/><circle cx='110' cy='40' r='1.6'/><circle cx='70' cy='110' r='1.2'/><circle cx='140' cy='130' r='2'/><circle cx='18' cy='140' r='1.3'/><path d='M120 90l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z'/></g>`),
  bubbles: (c) => svg(140, 180, `<g fill='none' stroke='${c}' stroke-width='1.5'><circle cx='30' cy='150' r='9'/><circle cx='44' cy='118' r='5'/><circle cx='36' cy='96' r='3'/><circle cx='110' cy='60' r='12'/><circle cx='100' cy='28' r='6'/></g>`),
  clouds: (c) => svg(420, 260, `<g fill='${c}'><ellipse cx='90' cy='70' rx='60' ry='20'/><ellipse cx='120' cy='56' rx='34' ry='22'/><ellipse cx='310' cy='190' rx='70' ry='18'/><ellipse cx='290' cy='176' rx='34' ry='20'/></g>`),
  lines: (c, s = 34) => `repeating-linear-gradient(0deg, ${c} 0 1.5px, transparent 1.5px ${s}px)`,
  diamonds: (c) => svg(40, 40, `<path d='M20 2l18 18-18 18L2 20z' fill='none' stroke='${c}' stroke-width='1'/>`),
  hexes: (c) => svg(56, 97, `<path d='M28 0l28 16v33L28 65 0 49V16zM28 65v32' fill='none' stroke='${c}' stroke-width='1.2'/>`),
  waves: (c) => svg(120, 40, `<path d='M0 20q15-12 30 0t30 0 30 0 30 0' fill='none' stroke='${c}' stroke-width='1.6'/>`),
  cubes: (c) => svg(70, 70, `<rect x='8' y='8' width='54' height='54' rx='10' fill='none' stroke='${c}' stroke-width='1.5'/>`),
  hearts: (c) => svg(90, 90, `<path d='M45 66C18 46 22 26 34 26c6 0 9 4 11 8 2-4 5-8 11-8 12 0 16 20-11 40z' fill='${c}'/>`),
  spades: (c) => svg(90, 90, `<path d='M45 20C70 42 66 58 54 58c-4 0-7-2-8-4l3 12H41l3-12c-1 2-4 4-8 4-12 0-16-16 9-38z' fill='${c}'/>`),
  clubs: (c) => svg(90, 90, `<g fill='${c}'><circle cx='45' cy='34' r='9'/><circle cx='35' cy='50' r='9'/><circle cx='55' cy='50' r='9'/><path d='M43 50h4l3 16H40z'/></g>`),
  qmarks: (c) => svg(120, 120, `<text x='20' y='50' font-size='38' font-family='Georgia' fill='${c}'>?</text><text x='80' y='108' font-size='26' font-family='Georgia' fill='${c}'>?</text>`),
  marquee: (c) => svg(40, 40, `<circle cx='20' cy='20' r='3.4' fill='${c}'/>`),
  cheese: (c) => svg(120, 120, `<g fill='${c}'><circle cx='20' cy='24' r='9'/><circle cx='78' cy='14' r='5'/><circle cx='96' cy='70' r='12'/><circle cx='40' cy='88' r='6'/></g>`),
  zzz: (c) => svg(180, 180, `<g fill='${c}' font-family='Georgia' font-weight='700'><text x='30' y='60' font-size='26'>z</text><text x='48' y='42' font-size='18'>z</text><text x='120' y='150' font-size='22'>z</text></g>`),
  flakes: (c) => svg(130, 130, `<g stroke='${c}' stroke-width='1.6' stroke-linecap='round'><path d='M30 18v24M18 30h24M22 22l16 16M38 22L22 38'/><path d='M98 84v18M89 93h18M92 87l12 12M104 87L92 99'/></g>`),
  drips: (c) => svg(160, 120, `<path d='M0 0h160v18c-10 0-10 30-20 30s-10-30-20-30-8 50-20 50-10-50-20-50-10 22-20 22-10-22-20-22-10 36-20 36S10 18 0 18z' fill='${c}'/>`),
  leaves: (c) => svg(120, 120, `<g fill='${c}'><path d='M20 40c10-20 30-20 34-16-4 14-20 22-34 16z'/><path d='M80 96c8-16 26-18 30-14-4 12-18 18-30 14z'/></g>`),
  candy: (c) => svg(120, 120, `<g fill='${c}'><circle cx='26' cy='30' r='11'/><rect x='70' y='70' width='34' height='14' rx='7'/></g>`),
  map: (c) => svg(260, 260, `<g fill='none' stroke='${c}' stroke-width='1.2'><path d='M20 60q40-30 80 0t80 10 70-20'/><path d='M0 180q50-20 90 10t100-10 70 20'/><circle cx='200' cy='120' r='24'/><path d='M200 92v56M172 120h56'/></g>`),
  lattice: (c) => svg(48, 48, `<path d='M0 24h48M24 0v48M0 0l48 48M48 0L0 48' fill='none' stroke='${c}' stroke-width='.8'/>`),
  plaid: (a, b) => `repeating-linear-gradient(0deg, ${a} 0 14px, transparent 14px 56px), repeating-linear-gradient(90deg, ${b} 0 14px, transparent 14px 56px)`,
  scribble: (c) => svg(200, 160, `<path d='M20 40c20-20 40 20 60 0s30-10 40 4M120 120c10-14 30 6 44-6' fill='none' stroke='${c}' stroke-width='2' stroke-linecap='round'/><path d='M150 30l14 14M164 30l-14 14' stroke='${c}' stroke-width='2'/>`),
  radio: (c) => `repeating-radial-gradient(circle at 50% 120%, ${c} 0 2px, transparent 2px 60px)`,
};

// ---- the themes ----------------------------------------------------------------------------------------------
// font: display face. accent: [r,g,b]. deep: darker accent. on: text on accent. soft: secondary text tint.
// tint: [r,g,b] for glass panels. base: backdrop colour. layers: backdrop layers (top first). frame: TV frame colour.
const T = (font, accent, deep, on, soft, tint, base, layers, frame) => ({ font, accent, deep, on, soft, tint, base, layers, frame });
const DARK = '#170f08', LIGHT_ON = '#fffaf0';
const THEMES = {
  // -- billiards, pub and party tables --
  pool: T('Alfa Slab One', [255, 176, 72], '#b36a14', DARK, '#d8bfa0', [255, 200, 140], '#1a0f0a',
    [glow('50%', '-10%', 'rgba(255,190,110,.42)', '70%'), glow('15%', '110%', 'rgba(120,40,20,.35)'), PAT.planks('rgba(0,0,0,.28)'), 'linear-gradient(180deg, #3a2014, #1a0d07)'], '#0e0704'),
  minigolf: T('Lilita One', [255, 206, 92], '#b98a1c', DARK, '#bfe3c6', [150, 230, 170], '#0f2a1c',
    [glow('78%', '-5%', 'rgba(255,214,120,.34)', '60%'), glow('10%', '110%', 'rgba(60,190,110,.30)'), PAT.scribble('rgba(255,255,255,.03)'), 'linear-gradient(180deg, #17503a, #0b2217)'], '#0a1a12'),
  darts: T('Permanent Marker', [240, 236, 222], '#b9b3a1', '#1d1d1b', '#c9c4b6', [255, 255, 255], '#1c201f',
    [glow('80%', '10%', 'rgba(255,200,120,.18)'), PAT.scribble('rgba(255,255,255,.05)'), 'radial-gradient(120% 90% at 50% 40%, #2d3432, #141817)'], '#2a1a0e'),
  cuppong: T('Lilita One', [255, 74, 74], '#b3202a', LIGHT_ON, '#b9c8ff', [140, 170, 255], '#101a3d',
    [glow('20%', '0%', 'rgba(255,60,80,.35)'), glow('85%', '100%', 'rgba(60,120,255,.35)'), PAT.dots('rgba(255,255,255,.06)', 34, 3), '#0f1838'], '#080c1f'),
  airhockey: T('Bungee', [64, 236, 255], '#1593b8', '#04121a', '#9fd8ff', [80, 200, 255], '#050a1a',
    [glow('0%', '50%', 'rgba(255,40,180,.32)'), glow('100%', '50%', 'rgba(40,220,255,.32)'), PAT.grid('rgba(80,200,255,.07)', 48), '#050916'], '#02040c'),
  reflex: T('Bungee', [255, 230, 40], '#c79a00', '#1a1300', '#f6b4ff', [220, 120, 255], '#1a0636',
    [glow('80%', '0%', 'rgba(255,230,40,.25)'), glow('10%', '100%', 'rgba(255,40,200,.3)'), PAT.stripes('rgba(255,255,255,.03)', 'transparent', 40), '#1a0636'], '#0c021a'),
  // -- dice --
  yacht: T('DM Serif Display', [255, 255, 255], '#c9d5e8', '#0f2342', '#a9c1e6', [170, 200, 255], '#0f2342',
    [glow('50%', '-20%', 'rgba(255,255,255,.18)', '80%'), PAT.waves('rgba(255,255,255,.05)'), 'linear-gradient(180deg, #17345f, #0b1a33)'], '#e9e3d3'),
  poprace: T('Fredoka', [255, 214, 0], '#c79c00', '#2a1a00', '#ffc4f0', [255, 140, 230], '#4a0d6b',
    [glow('50%', '50%', 'rgba(255,255,255,.16)', '45%'), PAT.dots('rgba(255,255,255,.08)', 42, 9), 'linear-gradient(160deg, #6d1aa1, #2e0647)'], '#22022f'),
  // -- casino and card rooms --
  poker: T('Abril Fatface', [232, 196, 110], '#a0782a', DARK, '#e6b9b9', [255, 170, 170], '#2a0a10',
    [glow('50%', '50%', 'rgba(255,120,120,.12)', '70%'), PAT.diamonds('rgba(232,196,110,.08)'), 'linear-gradient(180deg, #4a1220, #1c060b)'], '#120306'),
  blackjack: T('Abril Fatface', [244, 206, 116], '#a8802c', DARK, '#b7c4ef', [150, 170, 255], '#0b1236',
    [glow('50%', '0%', 'rgba(244,206,116,.2)', '75%'), PAT.lattice('rgba(244,206,116,.06)'), 'linear-gradient(180deg, #16215a, #070b24)'], '#05071a'),
  hearts: T('DM Serif Display', [255, 128, 150], '#b8405a', '#2a0610', '#f2b8c6', [255, 150, 175], '#3a0b1c',
    [glow('50%', '10%', 'rgba(255,120,150,.2)', '70%'), PAT.hearts('rgba(255,140,170,.06)'), 'linear-gradient(180deg, #57122b, #26050f)'], '#17030a'),
  spades: T('DM Serif Display', [200, 220, 255], '#7d93bd', '#0b1020', '#aab6cc', [190, 210, 255], '#0d1018',
    [glow('50%', '0%', 'rgba(170,200,255,.14)', '70%'), PAT.spades('rgba(200,220,255,.05)'), 'linear-gradient(180deg, #1c2130, #08090e)'], '#050609'),
  euchre: T('DM Serif Display', [255, 196, 120], '#b06d22', DARK, '#e3c2a6', [255, 190, 150], '#2a140c',
    [PAT.plaid('rgba(160,40,30,.16)', 'rgba(20,10,5,.22)'), glow('50%', '30%', 'rgba(255,200,140,.18)', '70%'), 'linear-gradient(180deg, #3e1f12, #1d0d06)'], '#130803'),
  ginrummy: T('DM Serif Display', [120, 222, 214], '#2f9a92', '#05201e', '#b5d6d2', [140, 230, 220], '#0b2226',
    [glow('70%', '10%', 'rgba(255,210,150,.14)'), PAT.clubs('rgba(140,230,220,.05)'), 'linear-gradient(180deg, #123339, #061416)'], '#040c0e'),
  tensteps: T('Lilita One', [255, 152, 92], '#c4561c', '#240c00', '#d8c2ff', [190, 160, 255], '#241446',
    [glow('50%', '110%', 'rgba(255,150,90,.25)'), 'repeating-linear-gradient(0deg, transparent 0 70px, rgba(255,255,255,.03) 70px 140px)', 'linear-gradient(180deg, #34205f, #140a2a)'], '#0c061a'),
  crazyeights: T('Lilita One', [255, 180, 40], '#c47a00', '#241400', '#ffd3a8', [255, 190, 120], '#3a1a06',
    [glow('85%', '0%', 'rgba(255,180,40,.25)'), PAT.stripes('rgba(255,255,255,.025)', 'transparent', 30), 'linear-gradient(180deg, #5a2a0a, #200c02)'], '#140700'),
  wildcards: T('Lilita One', [255, 220, 60], '#c79a00', '#1c1400', '#ffd0d0', [255, 140, 140], '#1a0d12',
    [glow('0%', '0%', 'rgba(255,60,60,.3)', '55%'), glow('100%', '0%', 'rgba(60,130,255,.3)', '55%'), glow('0%', '100%', 'rgba(40,200,90,.25)', '55%'), glow('100%', '100%', 'rgba(255,210,40,.25)', '55%'), '#140a0e'], '#0a0507'),
  war: T('Black Ops One', [233, 205, 140], '#9e8344', '#1d1608', '#d8c8a0', [230, 210, 160], '#2a2416',
    [glow('50%', '120%', 'rgba(255,110,40,.3)', '80%'), PAT.stripes('rgba(0,0,0,.12)', 'transparent', 18), 'linear-gradient(180deg, #4a3f26, #1c170c)'], '#120f07'),
  cheat: T('Anton', [255, 70, 90], '#b0192f', LIGHT_ON, '#c9b6d6', [210, 170, 255], '#120a18',
    [glow('50%', '-10%', 'rgba(255,255,255,.12)', '45%'), glow('50%', '110%', 'rgba(255,50,80,.18)'), '#110914'], '#070409'),
  gofish: T('Fredoka', [255, 196, 70], '#c98a00', '#231800', '#a6e3ff', [120, 210, 255], '#05375c',
    [PAT.bubbles('rgba(200,240,255,.12)'), glow('50%', '-10%', 'rgba(140,230,255,.35)', '80%'), 'linear-gradient(180deg, #0b5f92, #032642)'], '#021827'),
  spoons: T('Lilita One', [255, 92, 92], '#c02828', LIGHT_ON, '#ffd6d6', [255, 170, 170], '#3b0f12',
    [PAT.check('rgba(255,255,255,.045)', 40), glow('50%', '40%', 'rgba(255,255,255,.1)', '70%'), 'linear-gradient(180deg, #6a1a1f, #2a0709)'], '#170305'),
  solitaire: T('DM Serif Display', [255, 216, 130], '#b8892a', DARK, '#b9c8f0', [150, 180, 255], '#0f1d4a',
    [glow('50%', '40%', 'rgba(120,160,255,.2)', '75%'), PAT.dots('rgba(255,255,255,.035)', 6, 0.8), 'linear-gradient(180deg, #19307a, #0a1433)'], '#060b1f'),
  memory: T('Fredoka', [255, 140, 200], '#c2467f', '#2a0618', '#e0d0ff', [210, 180, 255], '#2b1a5c',
    [PAT.stars('rgba(255,255,255,.08)'), glow('50%', '0%', 'rgba(255,160,220,.25)', '75%'), 'linear-gradient(180deg, #3d2685, #1c0f3d)'], '#0f0824'),
  // -- board games --
  chess: T('Cinzel', [236, 214, 170], '#a88a54', '#1a120a', '#cdb79a', [255, 230, 190], '#1e140d',
    [glow('50%', '0%', 'rgba(255,220,170,.18)', '75%'), PAT.planks('rgba(0,0,0,.18)'), 'linear-gradient(180deg, #3a2618, #140d08)'], '#0b0704'),
  checkers: T('Alfa Slab One', [255, 90, 70], '#b9261a', LIGHT_ON, '#e6c0b8', [255, 170, 160], '#1a0c0b',
    [PAT.check('rgba(160,20,20,.16)', 56), glow('50%', '30%', 'rgba(255,220,200,.1)', '75%'), 'linear-gradient(180deg, #2a1312, #0d0606)'], '#070303'),
  chinesecheckers: T('Marcellus', [140, 220, 255], '#3a8fbf', '#04131c', '#bcd0f0', [170, 200, 255], '#0b1130',
    [PAT.stars('rgba(200,220,255,.09)'), glow('50%', '50%', 'rgba(140,200,255,.18)', '60%'), 'linear-gradient(180deg, #16205a, #060a1f)'], '#03050f'),
  connectfour: T('Lilita One', [255, 214, 51], '#c49b00', '#1d1600', '#b9ccff', [130, 160, 255], '#0b2a8a',
    [PAT.dots('rgba(0,0,0,.22)', 70, 24), glow('50%', '0%', 'rgba(255,255,255,.16)', '80%'), 'linear-gradient(180deg, #1646c9, #0a2370)'], '#061444'),
  mancala: T('Marcellus', [240, 168, 70], '#a76418', DARK, '#e2c39e', [255, 200, 150], '#2e1709',
    [PAT.stripes('rgba(255,170,60,.05)', 'transparent', 10), glow('50%', '50%', 'rgba(255,180,100,.16)', '70%'), 'linear-gradient(180deg, #4a260f, #1d0d04)'], '#130802'),
  dominoes: T('Lilita One', [255, 255, 255], '#c7c2b4', '#121212', '#c8c8c8', [255, 255, 255], '#121212',
    [PAT.dots('rgba(255,255,255,.07)', 36, 3.2), glow('50%', '20%', 'rgba(255,200,120,.12)', '75%'), 'linear-gradient(180deg, #24201c, #0a0908)'], '#e8e1d0'),
  mahjong: T('Marcellus', [242, 196, 92], '#a8781c', '#240a04', '#e6b8a8', [255, 180, 160], '#3a0b08',
    [PAT.lattice('rgba(242,196,92,.07)'), glow('50%', '30%', 'rgba(255,150,100,.16)', '75%'), 'linear-gradient(180deg, #5e1410, #250504)'], '#150201'),
  mystery: T('Playfair Display', [230, 196, 120], '#9c7a35', '#1a0c10', '#d4b8c2', [230, 180, 200], '#1c0b14',
    ['linear-gradient(115deg, transparent 30%, rgba(255,236,180,.07) 42%, rgba(255,236,180,.1) 46%, transparent 58%)', PAT.damask('rgba(230,196,120,.07)'), glow('50%', '110%', 'rgba(80,20,40,.6)', '80%'), 'linear-gradient(180deg, #2e1222, #12060c)'], '#0a0306'),
  conquest: T('Cinzel', [226, 190, 120], '#a07d38', '#1a1306', '#d2c2a2', [230, 210, 170], '#1d1a14',
    [PAT.map('rgba(226,190,120,.07)'), glow('50%', '50%', 'rgba(255,210,150,.12)', '65%'), 'linear-gradient(180deg, #2d281e, #0f0d09)'], '#3a2a14'),
  seabattle: T('Black Ops One', [90, 255, 200], '#1fa87e', '#03140f', '#8fd8c6', [110, 240, 210], '#031a22',
    [PAT.rings('rgba(90,255,200,.07)'), PAT.grid('rgba(90,255,200,.05)', 50), glow('50%', '50%', 'rgba(20,120,140,.35)', '70%'), '#02121a'], '#010a0e'),
  landlord: T('Alfa Slab One', [255, 210, 90], '#c08f1a', '#1c1400', '#b7d0e8', [170, 200, 240], '#0d2540',
    [PAT.waves('rgba(255,255,255,.04)'), glow('80%', '0%', 'rgba(255,210,90,.18)', '60%'), 'linear-gradient(180deg, #164070, #08182c)'], '#041020'),
  lifepath: T('Fredoka', [255, 160, 90], '#d0601c', '#2a1000', '#cbe6ff', [170, 215, 255], '#1d4f87',
    [PAT.clouds('rgba(255,255,255,.09)'), glow('85%', '5%', 'rgba(255,220,120,.35)', '40%'), 'linear-gradient(180deg, #2a6fb6, #143a66)'], '#0b2442'),
  ladders: T('Fredoka', [255, 210, 60], '#cf9400', '#241800', '#d7f0ff', [180, 225, 255], '#2a7fc9',
    [PAT.clouds('rgba(255,255,255,.12)'), glow('15%', '5%', 'rgba(255,240,150,.4)', '35%'), 'linear-gradient(180deg, #3d9be0, #1a5c9c)'], '#0e3d6b'),
  sweettrail: T('Fredoka', [255, 120, 190], '#d1408d', LIGHT_ON, '#ffe0f0', [255, 190, 225], '#7a2c63',
    [PAT.candy('rgba(255,255,255,.08)'), PAT.stripes('rgba(255,255,255,.04)', 'transparent', 22), 'linear-gradient(180deg, #b44a92, #5a1c4a)'], '#3d0e31'),
  pawnrush: T('Lilita One', [255, 230, 200], '#c9a47c', '#3a0a0a', '#ffc9c0', [255, 180, 170], '#7a1518',
    [PAT.dots('rgba(255,255,255,.06)', 30, 2.5), glow('50%', '50%', 'rgba(255,255,255,.12)', '60%'), 'linear-gradient(180deg, #a51f24, #4a0a0c)'], '#2e0506'),
  orchard: T('Fredoka', [255, 90, 70], '#c8321f', LIGHT_ON, '#e8f4c8', [220, 240, 180], '#3d6a2a',
    [PAT.leaves('rgba(255,255,255,.07)'), glow('80%', '0%', 'rgba(255,240,150,.45)', '45%'), 'linear-gradient(180deg, #7fb8e8 0%, #6aa64a 46%, #3b6a26 100%)'], '#25451a'),
  // -- words and puzzles --
  wordtiles: T('Zilla Slab', [242, 210, 150], '#b08a4a', '#24160a', '#e0c9a8', [255, 220, 170], '#3a2414',
    [PAT.grid('rgba(0,0,0,.12)', 44), glow('50%', '20%', 'rgba(255,220,160,.16)', '75%'), 'linear-gradient(180deg, #5a3a20, #24140a)'], '#170c05'),
  stackwords: T('Zilla Slab', [255, 196, 90], '#c98a1a', '#240c00', '#e2c4f0', [220, 180, 255], '#2c0f3d',
    [PAT.cubes('rgba(255,255,255,.04)'), glow('50%', '0%', 'rgba(255,196,90,.18)', '75%'), 'linear-gradient(180deg, #46195e, #1a0624)'], '#0f0316'),
  wordhunt: T('Zilla Slab', [255, 140, 60], '#c4571a', '#220a00', '#bcd4ea', [170, 210, 240], '#122a3d',
    [PAT.cubes('rgba(255,255,255,.05)'), glow('50%', '50%', 'rgba(120,180,240,.14)', '65%'), 'linear-gradient(180deg, #1d4060, #0a1824)'], '#051018'),
  sudokurace: T('Zilla Slab', [120, 200, 255], '#2a7fc0', '#04121d', '#b8c8da', [170, 200, 240], '#101c2e',
    [PAT.grid('rgba(120,200,255,.08)', 36), PAT.grid('rgba(120,200,255,.06)', 108), 'linear-gradient(180deg, #182a44, #0a1220)'], '#060b14'),
  hangman: T('Fredoka', [255, 120, 120], '#c83c3c', LIGHT_ON, '#ffe2c8', [255, 210, 190], '#3c3f8f',
    [PAT.clouds('rgba(255,255,255,.08)'), glow('50%', '110%', 'rgba(255,160,100,.45)', '80%'), 'linear-gradient(180deg, #2d3478, #7b4f9a 70%, #d9826a)'], '#1a1d4a'),
  spinsolve: T('Anton', [255, 214, 70], '#c99a10', '#1d1300', '#e7c6ff', [220, 170, 255], '#2a0848',
    [PAT.marquee('rgba(255,220,120,.08)'), 'linear-gradient(100deg, transparent 20%, rgba(255,255,255,.06) 30%, transparent 40%, transparent 60%, rgba(255,255,255,.06) 70%, transparent 80%)', glow('50%', '110%', 'rgba(255,90,200,.3)', '80%'), 'linear-gradient(180deg, #3d0d6b, #160329)'], '#0c0118'),
  quizboard: T('Anton', [255, 206, 64], '#c49210', '#140e00', '#aebfff', [140, 160, 255], '#06128a',
    [glow('50%', '-10%', 'rgba(140,170,255,.4)', '75%'), PAT.marquee('rgba(255,255,255,.05)'), 'linear-gradient(180deg, #0a1fb0, #030a4d)'], '#020631'),
  twentyq: T('Lilita One', [110, 240, 230], '#1fa89c', '#03201e', '#c3c6f5', [170, 175, 255], '#191a4a',
    [PAT.qmarks('rgba(110,240,230,.07)'), glow('50%', '50%', 'rgba(110,240,230,.12)', '60%'), 'linear-gradient(180deg, #24266a, #0c0c2a)'], '#06061a'),
  // -- party --
  doodle: T('Permanent Marker', [255, 236, 90], '#c9b000', '#1d1a00', '#c6d4ee', [190, 210, 255], '#1a2238',
    [PAT.lines('rgba(140,180,255,.09)', 38), 'linear-gradient(90deg, transparent 90px, rgba(255,110,110,.18) 90px 92px, transparent 92px)', PAT.scribble('rgba(255,255,255,.05)'), '#161d30'], '#0c1020'),
  oddoneout: T('Anton', [255, 76, 76], '#b8202a', LIGHT_ON, '#d6c2c2', [255, 190, 190], '#160a0c',
    [glow('50%', '-15%', 'rgba(255,255,255,.18)', '40%'), PAT.diamonds('rgba(255,80,80,.05)'), 'linear-gradient(180deg, #22100f, #090404)'], '#050202'),
  fibfinder: T('Abril Fatface', [255, 226, 60], '#c4a400', '#1a1600', '#d8d8d0', [255, 255, 220], '#141414',
    [PAT.lines('rgba(255,255,255,.035)', 14), glow('50%', '0%', 'rgba(255,226,60,.15)', '70%'), '#161616'], '#0a0a0a'),
  guessface: T('Lilita One', [255, 150, 60], '#cc5f10', '#240e00', '#bde8e2', [150, 230, 220], '#0f3a40',
    [PAT.dots('rgba(255,255,255,.05)', 24, 2), glow('50%', '50%', 'rgba(255,170,90,.15)', '65%'), 'linear-gradient(180deg, #17565e, #082226)'], '#041416'),
  // -- action and kids (3D games cover most of the TV; these set the HUD lettering, the accents and the phone) --
  hippos: T('Fredoka', [255, 150, 40], '#d0680a', '#231000', '#b6f2ec', [140, 240, 230], '#0a6b74',
    [PAT.bubbles('rgba(255,255,255,.1)'), glow('50%', '0%', 'rgba(255,240,150,.25)', '70%'), 'linear-gradient(180deg, #13a3a8, #075159)'], '#033237'),
  icebreak: T('Fredoka', [90, 200, 255], '#1f86c0', '#04182a', '#e0f4ff', [200, 235, 255], '#5f9ccc',
    [PAT.flakes('rgba(255,255,255,.18)'), glow('50%', '0%', 'rgba(255,255,255,.4)', '80%'), 'linear-gradient(180deg, #8cc6ec, #3b78ab)'], '#24527a'),
  mousetrap: T('Fredoka', [255, 205, 50], '#d09800', '#261a00', '#ffe8b8', [255, 220, 150], '#6b3a10',
    [PAT.cheese('rgba(0,0,0,.12)'), glow('50%', '20%', 'rgba(255,220,100,.25)', '75%'), 'linear-gradient(180deg, #c78a20, #6b3a10)'], '#3d1f06'),
  sleepydad: T('Fredoka', [255, 200, 110], '#c98a28', '#2a1800', '#c8c6f0', [190, 185, 255], '#141640',
    [PAT.zzz('rgba(200,200,255,.08)'), glow('85%', '15%', 'rgba(255,200,110,.32)', '40%'), 'linear-gradient(180deg, #1e2160, #0a0b26)'], '#05061a'),
  snotgame: T('Fredoka', [190, 255, 60], '#7fbf00', '#152600', '#e6d2ff', [200, 255, 140], '#3a1460',
    [PAT.drips('rgba(170,255,60,.16)'), glow('50%', '110%', 'rgba(170,255,60,.25)', '70%'), 'linear-gradient(180deg, #4e1c80, #1e0634)'], '#12021f'),
  stacktower: T('Alfa Slab One', [255, 196, 120], '#b8752a', DARK, '#e8d2b4', [255, 220, 180], '#3a2516',
    [PAT.stripes('rgba(0,0,0,.06)', 'transparent', 60), glow('50%', '0%', 'rgba(255,220,170,.25)', '75%'), 'linear-gradient(180deg, #5e3f26, #24160b)'], '#150c05'),
};

const LOBBY = null; // the lobby keeps theme.css's own values
const VARS = ['--veil', '--bar-ink', '--btn-radius', '--btn-font', '--btn-track', '--mint-rgb', '--shade-rgb', '--deep', '--felt-bg', '--serif', '--gold', '--gold-rgb', '--gold-deep', '--on-accent', '--mint', '--panel', '--line', '--frame', '--theme-base'];

export function themeOf(id) { return THEMES[id] || LOBBY; }

let current;
// Phones only: how much to darken a bright backdrop so white text can be read on it (0 to 1). Those games get white headings too.
const VEIL = { icebreak: .8, hippos: .55, orchard: .78, ladders: .7, mousetrap: .62, sweettrail: .45, lifepath: .45, gofish: .35, spoons: 0, hangman: 0, guessface: 0, memory: 0 };

export function applyGameTheme(id) {
  if (id === current) return;
  current = id;
  setSoundTheme(id || 'lobby');
  const root = document.documentElement, th = id && THEMES[id];
  const meta = document.querySelector('meta[name="theme-color"]'); // phone browser bar takes the game's colour
  if (meta) { meta.dataset.orig = meta.dataset.orig || meta.content; meta.content = th ? th.base : meta.dataset.orig; }
  if (!th) { VARS.forEach(v => root.style.removeProperty(v)); delete root.dataset.game; return; }
  const [r, g, b] = th.accent, [tr, tg, tb] = th.tint;
  root.dataset.game = id;
  root.style.setProperty('--felt-bg', th.layers.join(', '));
  root.style.setProperty('--theme-base', th.base);
  root.style.setProperty('--serif', `'${th.font}', 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif`);
  root.style.setProperty('--gold', `rgb(${r},${g},${b})`);
  root.style.setProperty('--gold-rgb', `${r},${g},${b}`);
  root.style.setProperty('--gold-deep', th.deep);
  root.style.setProperty('--on-accent', th.on);
  root.style.setProperty('--mint', th.soft);
  root.style.setProperty('--panel', `linear-gradient(180deg, rgba(${tr},${tg},${tb},.11), rgba(${tr},${tg},${tb},.045))`);
  root.style.setProperty('--line', `rgba(${tr},${tg},${tb},.13)`);
  root.style.setProperty('--frame', th.frame);
  // Buttons follow the game's character: pills for the toy-box games, hard corners for arcade and military, classic for the rest.
  const BTN = { Fredoka: ['999px', 1], 'Lilita One': ['999px', 1], Bungee: ['6px', 1], 'Black Ops One': ['4px', 1], Anton: ['8px', 1, '.04em'], 'Alfa Slab One': ['10px', 1], 'Permanent Marker': ['16px 6px 18px 8px', 1] };
  const [rad, face, track] = BTN[th.font] || ['10px', 0];
  root.style.setProperty('--btn-radius', rad);
  if (face) root.style.setProperty('--btn-font', `'${th.font}', 'Inter', sans-serif`); else root.style.removeProperty('--btn-font');
  if (track) root.style.setProperty('--btn-track', track); else root.style.removeProperty('--btn-track');
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), [br, bg, bb] = hex(th.base), mix = (k) => [br, bg, bb].map(c => Math.round(c * k));
  root.style.setProperty('--mint-rgb', hex(th.soft).join(','));
  root.style.setProperty('--shade-rgb', mix(0.45).join(','));
  if (id in VEIL) {
    const c = `rgba(${mix(0.45).join(',')},${VEIL[id]})`;
    root.style.setProperty('--veil', `linear-gradient(${c}, ${c})`); root.style.setProperty('--bar-ink', '#fff');
  } else { root.style.removeProperty('--veil'); root.style.removeProperty('--bar-ink'); }
  root.style.setProperty('--deep', `rgb(${mix(0.7).join(',')})`);
}
