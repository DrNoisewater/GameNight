// Haunted Manor, back 9: inside the house, room by room. Looks come from tools/golf/kits/manor_rooms.py.
'use strict';
const { rect, circle, arc, deg, curve, lane } = require('../shapes');

module.exports = [
  {
    id: 'h10', name: 'Coat Check', par: 3, area: 'back', kit: 'manor_rooms',
    hint: 'Let the revolving door take the ball round for you.',
    tee: [0, 0], cup: [-9.4, -12.6], guide: [[0, -6.6], [-3, -7.4], [-9, -7.6]],
    surfaces: [
      { id: 'lobby', mat: 'felt', poly: rect(-1.2, 1.2, 1.2, -6) },
      { id: 'drum', mat: 'stone', poly: circle(0, -7.4, 1.9) },
      { id: 'cloak', mat: 'felt', poly: [[-1.4, -6.2], [-1.4, -8.6], [-7.9, -8.6], [-7.9, -10], [-10.6, -10], [-10.6, -7.6], [-9.2, -6.2]] },
      { id: 'green', mat: 'felt', poly: [[-7.9, -9.9], [-7.9, -13.4], [-8.7, -14.2], [-10.2, -14.2], [-11, -13.4], [-11, -9.9]], shape: [{ t: 'hump', at: [-9.4, -12.6], r: 1.1, h: -0.05 }] },
    ],
    movers: [
      { id: 'door', kit: 'revolvingdoor', at: [0, 0.62, -7.4], parts: [{ box: [1.72, 0.62, 0.05] }, { box: [0.05, 0.62, 1.72] }], bounce: 0.3, motion: { t: 'spin', axis: 'y', period: 7.5, dir: -1 } },
    ],
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h11', name: 'Suits You', par: 3, area: 'back', kit: 'manor_rooms',
    hint: 'The halberds fall one after another. Chase the gap.',
    tee: [0, 0], cup: [5.5, -15.4], guide: [[0, -19], [5.5, -19]],
    surfaces: [
      { id: 'corridor', mat: 'felt', look: 'carpet', poly: lane([[0, 1.2], [0, -19], [5.5, -19], [5.5, -14.2]], 2.3, 1), shape: [{ t: 'hump', at: [5.5, -15.4], r: 1.1, h: -0.05 }] },
    ],
    movers: [0, 1, 2, 3, 4].map((i) => ({ id: `halberd${i + 1}`, kit: 'halberd', at: [i % 2 ? 1.45 : -1.45, 0.85, -3.8 - i * 3.1], rotY: i % 2 ? deg(180) : 0, sound: 'iron', parts: [{ box: [0.05, 1.15, 0.05], at: [0, 1.15, 0] }, { box: [0.22, 0.26, 0.05], at: [0.12, 2.1, 0] }], motion: { t: 'gate', axis: 'z', angle: deg(-106), period: 3.6, hold: 0.4, phase: 1 - i * 0.16 } })),
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h12', name: 'Dinner Is Served', par: 3, area: 'back', kit: 'manor_rooms',
    hint: 'Mind the dishes. The cup is on the floor, back beside the table.',
    tee: [0, 0], cup: [-2.85, -9.6], guide: [[0.62, -5.5], [0, -14.2], [-2.7, -14.4]],
    surfaces: [
      { id: 'table', mat: 'wood', look: 'tablecloth', y: 1, poly: rect(-1.45, 1.4, 1.45, -12.4) },
      { id: 'floor', mat: 'felt', look: 'carpet', poly: [[-3.9, 1.4], [3.9, 1.4], [3.9, -14.4], [2.3, -16], [-2.3, -16], [-3.9, -14.4]], shape: [{ t: 'hump', at: [-2.85, -9.6], r: 1, h: -0.05 }] },
    ],
    walls: [{ path: [[-3.99, 1.4], [-3.99, -14.4]], h: 0.95 }, { path: [[3.99, 1.4], [3.99, -14.4]], h: 0.95 }],
    gaps: [rect(-1.7, 1.2, 1.7, -12.7)],
    movers: [
      { id: 'roast', kit: 'roast', at: [-0.55, 1.2, -3.4], parts: [{ cyl: [0.46, 0.2] }] },
      { id: 'candelabra', kit: 'candelabra', at: [0.75, 1.5, -5.9], parts: [{ cyl: [0.17, 0.5] }] },
      { id: 'cloche', kit: 'cloche', at: [-0.3, 1.02, -8.2], parts: [{ cyl: [0.52, 0.3], at: [0, 0.3, 0] }], sound: 'iron', motion: { t: 'slide', by: [0, 0.95, 0], period: 3.8, hold: 0.45 } },
      { id: 'diner1', kit: 'diningchair', at: [-2.35, 0.55, -11.2], rotY: deg(90), parts: [{ box: [0.34, 0.55, 0.34] }] },
      { id: 'diner2', kit: 'diningchair', at: [-2.35, 0.55, -7.9], rotY: deg(90), parts: [{ box: [0.34, 0.55, 0.34] }] },
      { id: 'cake', kit: 'cake', at: [0.7, 1.3, -10.6], parts: [{ cyl: [0.36, 0.3] }] },
    ],
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h13', name: 'Off the Shelf', par: 3, area: 'back', kit: 'manor_rooms',
    hint: 'One bookcase is not just a bookcase.',
    tee: [0, 0], cup: [5.4, 0], guide: [[0, -12], [5.4, -12]],
    surfaces: [
      { id: 'aisle', mat: 'felt', look: 'carpet', poly: lane([[0, 1.2], [0, -12], [5.4, -12], [5.4, 1.6]], 2.4, 1.4), shape: [{ t: 'hump', at: [5.4, 0], r: 1.2, h: -0.05 }] },
      { id: 'secret', mat: 'stone', poly: rect(1.15, -3.6, 4.25, -5.4) },
    ],
    movers: [
      { id: 'bookcase', kit: 'bookcase', at: [1.42, 0.95, -4.5], rotY: deg(90), parts: [{ box: [0.98, 0.95, 0.16] }], motion: { t: 'slide', by: [0, 0, 1.95], period: 5, hold: 0.35 } },
      { id: 'globe', kit: 'globe', at: [5.05, 0.5, -7.4], parts: [{ cyl: [0.36, 0.5] }] },
    ],
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h14', name: 'Rug Pull', par: 3, area: 'back', kit: 'manor_rooms',
    hint: 'The carpets creep. Only one of them is on your side.',
    tee: [0, 0], cup: [4.1, -12.9], guide: [[-3.4, -5.4], [-3.2, -12]],
    surfaces: [
      { id: 'start', mat: 'felt', poly: rect(-1.2, 1.2, 1.2, -2.4) },
      { id: 'hall', mat: 'stone', look: 'parquet', poly: rect(-5.3, -2.3, 5.3, -14.2), shape: [{ t: 'hump', at: [4.1, -12.9], r: 1.2, h: -0.05 }] },
    ],
    walls: [{ path: [[-1.4, -9.2], [5.2, -9.2]] }],
    zones: [
      { id: 'rug1', look: 'rug', poly: rect(-1.4, -3.4, 4, -5.8), push: [2.1, 0] },
      { id: 'rug2', look: 'rug', poly: rect(-4.7, -4.6, -2.3, -9.2), push: [0, -1.7] },
      { id: 'rug3', look: 'rug', poly: rect(-1.6, -10.4, 1.4, -13.6), push: [-1.5, 0] },
    ],
    movers: [
      { id: 'vase1', kit: 'vase', at: [-1.7, 0.45, -7.4], parts: [{ cyl: [0.28, 0.45] }] },
      { id: 'vase2', kit: 'vase', at: [2.4, 0.45, -11.3], parts: [{ cyl: [0.28, 0.45] }] },
    ],
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h15', name: 'Rubber Duckies', par: 2, area: 'back', kit: 'manor_rooms',
    hint: 'Two rows of ducks, one plughole. Wait for the gap.',
    tee: [0, 0], cup: [0, -10.6], guide: [],
    surfaces: [
      { id: 'tub', mat: 'felt', look: 'bathwater', poly: [...arc(0, -10, 2.3, 0, -180), ...arc(0, -0.2, 2.3, 180, 0)], shape: [{ t: 'hump', at: [0, -10.6], r: 2.4, h: -0.13 }, { t: 'hump', at: [0, -10.6], r: 1, h: -0.09 }] },
    ],
    movers: [
      ...[-1.2, 0.35].map((x, i) => ({ id: `duck${i + 1}`, kit: 'duck', at: [x - 0.35, 0.3, -4.3], rotY: deg(90), parts: [{ cyl: [0.29, 0.3] }], motion: { t: 'slide', by: [1.45, 0, 0], period: 4.8, bob: 0.05 }, look: { seed: i } })),
      ...[1.55, 0].map((x, i) => ({ id: `duck${i + 3}`, kit: 'duck', at: [x, 0.3, -7], rotY: deg(-90), parts: [{ cyl: [0.29, 0.3] }], motion: { t: 'slide', by: [-1.45, 0, 0], period: 4.2, bob: 0.05 }, look: { seed: i + 2 } })),
    ],
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h16', name: 'Moving Furniture', par: 3, area: 'back', kit: 'manor_rooms',
    hint: 'When it floats, roll under. When it drops, be somewhere else.',
    tee: [0, 0], cup: [4.4, -12.6], guide: [[0.9, -4.6], [0.6, -6.6], [-1.6, -9.4], [0.4, -12.4]],
    surfaces: [
      { id: 'room', mat: 'felt', look: 'carpet', poly: [[-1.2, 1.2], [1.2, 1.2], [1.2, -2], [6.2, -11.2], [5, -13.4], [2.4, -14.7], [0, -15.1], [-2.4, -14.9], [-5, -14.4], [-6.2, -12.4], [-6.2, -11.2], [-1.2, -2]], shape: [{ t: 'hump', at: [4.4, -12.6], r: 1.2, h: -0.05 }] },
    ],
    walls: [{ path: [[-3.05, -5.4], [-0.5, -5.4]], h: 0.8 }, { path: [[5.35, -9.6], [0.5, -10]], h: 0.8 }],
    movers: [
      { id: 'armchair', kit: 'armchair', at: [0.7, 0.55, -5.2], rotY: deg(12), parts: [{ box: [0.62, 0.55, 0.55] }], motion: { t: 'slide', by: [0, 0.95, 0], period: 4.2, hold: 0.55 } },
      { id: 'wardrobe', kit: 'wardrobe', at: [-2.6, 0.95, -8.3], rotY: deg(28), parts: [{ box: [0.75, 0.95, 0.4] }], motion: { t: 'slide', by: [0, 0.95, 0], period: 4.8, hold: 0.5, phase: 0.35 } },
      { id: 'piano', kit: 'piano', at: [1.2, 0.6, -7.7], rotY: deg(-14), parts: [{ box: [1.05, 0.6, 0.45] }], motion: { t: 'slide', by: [0, 0.95, 0], period: 5, hold: 0.5, phase: 0.7 } },
      { id: 'bed', kit: 'bed', at: [-0.5, 0.5, -11.6], rotY: deg(8), parts: [{ box: [1.05, 0.5, 0.7] }], motion: { t: 'slide', by: [0, 0.95, 0], period: 4.4, hold: 0.55, phase: 0.15 } },
    ],
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h17', name: 'Mirror, Mirror', par: 4, area: 'back', kit: 'manor_rooms',
    hint: 'Each mirror turns a quarter at a time. Bank off it when it faces your way.',
    tee: [0, 0], cup: [5.2, -17.2], guide: [[0, -6], [5.4, -6], [5.4, -11.6], [0, -11.6], [0, -17.2]],
    surfaces: [
      { id: 'hall', mat: 'stone', look: 'chequer', poly: lane([[0, 1.2], [0, -6], [5.4, -6], [5.4, -11.6], [0, -11.6], [0, -17.2], [6.6, -17.2]], 2.5, 0.02), shape: [{ t: 'hump', at: [5.2, -17.2], r: 1.2, h: -0.05 }] },
    ],
    movers: [
      { id: 'mirror1', kit: 'mirror', at: [0, 0.95, -6], rotY: deg(45), parts: [{ box: [1.15, 0.95, 0.07] }], bounce: 0.9, motion: { t: 'turn', axis: 'y', steps: 4, period: 12, hold: 0.62 } },
      { id: 'mirror2', kit: 'mirror', at: [5.4, 0.95, -11.6], rotY: deg(45), parts: [{ box: [1.15, 0.95, 0.07] }], bounce: 0.9, motion: { t: 'turn', axis: 'y', steps: 4, period: 12, hold: 0.62, phase: 0.125 } },
      { id: 'mirror3', kit: 'mirror', at: [0, 0.95, -17.2], rotY: deg(45), parts: [{ box: [1.15, 0.95, 0.07] }], bounce: 0.9, motion: { t: 'turn', axis: 'y', steps: 4, period: 12, hold: 0.62 } },
    ],
    hazards: [], killY: -1.2, decor: [],
  },
  {
    id: 'h18', name: 'The Attic', par: 3, area: 'back', kit: 'manor_rooms',
    hint: 'Along the beam, down the chimney, out of the fireplace.',
    tee: [0, 0], cup: [-2.4, -20.4], guide: [[0, -10.6], [0.6, -17.4]],
    surfaces: [
      { id: 'loft', mat: 'wood', y: 2.4, poly: rect(-1.4, 1.2, 1.4, -3) },
      { id: 'beam', mat: 'wood', y: 2.4, over: true, look: 'beam', poly: rect(-0.42, -2.9, 0.42, -9.9) },
      { id: 'hearth', mat: 'felt', look: 'carpet', poly: [[-3.6, -3], [3.6, -3], [3.6, -21], [2.4, -22.4], [-2.4, -22.4], [-3.6, -21]], shape: [{ t: 'hump', at: [-2.4, -20.4], r: 1.3, h: -0.05 }] },
    ],
    gaps: [rect(-0.8, -3.05, 0.8, -9.7)],
    walls: [{ path: [[-3.69, -3], [-3.69, -12.4]], h: 2.5 }, { path: [[3.69, -3], [3.69, -12.4]], h: 2.5 }, { path: [[-3.6, -17.4], [-1.2, -17.4]], h: 0.6 },
      { path: [[-0.75, -11.5], [-0.75, -10.25], [0.75, -10.25], [0.75, -11.5]], h: 2.3, hide: true }],
    movers: [
      { id: 'chair', kit: 'rockingchair', at: [-1.7, 0.5, -16.2], rotY: deg(20), parts: [{ box: [0.45, 0.5, 0.5] }], motion: { t: 'slide', by: [3.2, 0, 0], period: 4.6, hold: 0.3 } },
    ],
    rails: [
      { id: 'chimney', entry: [0, 2.4, -9.6], r: 0.5, speed: 7, hidden: true, hold: 0.3, path: curve([[0, 2.3, -10.4], [0, 1.4, -10.7], [0, 0.3, -10.9], [0, 0.12, -11.6]]), exit: [0.1, 0, -2.2], gain: 0.3 },
    ],
    hazards: [], killY: -1.2, decor: [],
  },
];
