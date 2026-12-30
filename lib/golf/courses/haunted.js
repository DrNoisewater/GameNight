// Haunted Manor. Front 9: moonlit graveyard and gardens. Back 9: inside the manor.
'use strict';
const { rect, circle, arc, deg, curve, lane } = require('../shapes');

module.exports = {
  id: 'haunted', name: 'Haunted Manor', blurb: 'Moonlit graves outside, restless rooms inside',
  areas: { front: 'The Graveyard', back: 'The Manor' },
  holes: [
    {
      id: 'h01', name: 'Graveyard Shift', par: 3, area: 'front',
      hint: 'The crypt is a shortcut, if you can beat the gate.',
      tee: [0, 0], cup: [-9.9, -14.3], guide: [[-0.2, -9.7], [-9.3, -9.5], [-9.6, -11.6]],
      surfaces: [
        { id: 'lane', mat: 'felt', poly: [[-1.3, 1.2], [1.3, 1.2], [1.3, -9.4], [-0.2, -10.9], [-1.3, -10.9]], shape: [{ t: 'ridge', from: [-1.4, -2.3], to: [1.4, -2.3], r: 1.1, h: 0.13 }] },
        { id: 'ramp', mat: 'felt', poly: rect(-11, -10.7, -8.2, -12.3), shape: [{ t: 'ramp', from: [-9.6, -10.7], to: [-9.6, -11.6], rise: 0.3 }] },
        { id: 'cross', mat: 'felt', poly: [[-1.2, -8.2], [-1.2, -10.9], [-11, -10.9], [-11, -9.7], [-9.5, -8.2]] },
        { id: 'porch', mat: 'stone', poly: rect(-1.2, -10.8, -0.4, -11.8) },
        { id: 'green', mat: 'felt', y: 0.3, poly: circle(-9.6, -14.1, 2.5), shape: [{ t: 'hump', at: [-9.9, -14.3], r: 1.4, h: -0.05 }] },
      ],
      movers: [
        { id: 'grave1', kit: 'gravestone', at: [0.55, 0.42, -4.4], rotY: deg(8), parts: [{ box: [0.34, 0.42, 0.11] }] },
        { id: 'grave2', kit: 'gravecross', at: [-0.72, 0.42, -6.5], rotY: deg(-12), parts: [{ box: [0.3, 0.42, 0.1] }] },
        { id: 'gate', kit: 'cryptgate', at: [-1.2, 0.5, -10.86], sound: 'iron', parts: [{ box: [0.38, 0.45, 0.05], at: [0.4, 0, 0] }], motion: { t: 'gate', axis: 'y', angle: deg(-105), period: 4.6, hold: 0.5 } },
        { id: 'ghost', kit: 'ghost', at: [-4.9, 0.55, -8.75], sound: 'ghost', parts: [{ cyl: [0.36, 0.55] }], motion: { t: 'slide', by: [0, 0, -1.6], period: 3.6, bob: 0.06 } },
      ],
      rails: [
        { id: 'crypt', entry: [-0.8, 0, -11.5], r: 0.42, speed: 6, hidden: true, hold: 0.5,
          path: curve([[-0.8, 0, -12.2], [-2.4, -0.6, -13.6], [-5, -0.6, -14.4], [-6.5, 0.66, -14.3], [-7.42, 0.66, -14.3]]), exit: [-1.2, 0, 0.04], gain: 0.42 },
      ],
      hazards: [], killY: -1.2,
      decor: [
        // set pieces
        { k: 'crypt', at: [-0.8, 0, -10.95] },
        { k: 'sarcophagus', at: [-7.12, 0, -14.3] },
        { k: 'manor', at: [-14, -46], rotY: 0.2 },
        // lamps
        { k: 'lantern', at: [1.95, -3.2], rotY: deg(180) }, { k: 'lantern', at: [-1.95, -5.8] }, { k: 'lantern', at: [2.1, -9.9], rotY: deg(180) },
        { k: 'lantern', at: [-5.6, -11.9], rotY: deg(90) }, { k: 'lantern', at: [-12.1, -9.2] }, { k: 'lantern', at: [-6.6, -16.8], rotY: deg(180) },
        // framing the view from the tee
        { k: 'tree', at: [-4.6, -3.2], seed: 4, h: 3.3, lantern: true, crows: 1, face: true }, { k: 'tree', at: [5.3, -7.6], seed: 9, h: 3.6, crows: 2 }, { k: 'tree', at: [-13.6, -15.2], seed: 15, h: 3.8, lantern: true },
        { k: 'pumpkin', at: [2.45, -0.55], s: 0.8, seed: 2, rotY: -0.3 }, { k: 'pumpkin', at: [2.75, -0.3], s: 0.5, seed: 9, face: false, light: 0 }, { k: 'candles', at: [3.2, -2.3], seed: 5 },
        { k: 'opengrave', at: [-3.7, -5.6], rotY: 0.35 }, { k: 'wheelbarrow', at: [3.3, -5.0], rotY: deg(205) },
      ],
    },
    {
      id: 'h02', name: 'Pumpkin Patch', par: 2, area: 'front',
      hint: 'Bounce off the pumpkins. They bounce back harder.',
      tee: [0, 0], cup: [0, -9.3], guide: [[0.5, -5.2]],
      surfaces: [
        { id: 'patch', mat: 'felt', poly: [[-1.2, 1.2], [1.2, 1.2], [1.2, -1.6], [3, -4.2], ...arc(0, -8.2, 3, 0, -180), [-3, -4.2], [-1.2, -1.6]], shape: [{ t: 'hump', at: [0, -9.3], r: 2.9, h: -0.16 }, { t: 'hump', at: [0, -9.3], r: 1.1, h: -0.13 }] },
      ],
      movers: [
        { id: 'pumpkin1', kit: 'bumperpumpkin', at: [-0.55, 0.34, -5.2], bounce: 1.2, parts: [{ cyl: [0.42, 0.34] }], look: { s: 1.1, seed: 3 } },
        { id: 'pumpkin2', kit: 'bumperpumpkin', at: [-1.75, 0.3, -6.3], bounce: 1.2, parts: [{ cyl: [0.36, 0.3] }], look: { s: 0.95, seed: 8 } },
        { id: 'pumpkin3', kit: 'bumperpumpkin', at: [1.5, 0.3, -7.2], bounce: 1.2, parts: [{ cyl: [0.36, 0.3] }], look: { s: 0.95, seed: 5 } },
        { id: 'pumpkin4', kit: 'bumperpumpkin', at: [-1.5, 0.26, -8.7], bounce: 1.1, parts: [{ cyl: [0.29, 0.26] }], look: { s: 0.75, seed: 11 } },
      ],
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h03', name: 'For Whom the Bell Swings', par: 3, area: 'front',
      hint: 'Roll through the tower while the bell is out of the way.',
      tee: [0, 0], cup: [6.7, -14.5], guide: [[0, -14.9], [4.6, -15]],
      surfaces: [
        { id: 'up', mat: 'felt', poly: rect(-1.3, 1.2, 1.3, -8.1), shape: [{ t: 'ramp', from: [0, -5.6], to: [0, -7.9], rise: 0.36 }] },
        { id: 'tower', mat: 'stone', y: 0.36, poly: rect(-0.85, -8, 0.85, -11.1) },
        { id: 'green', mat: 'felt', y: 0.36, poly: [[-1.3, -11], [1.3, -11], [1.3, -13.4], [5.6, -13.4], [7.2, -13.9], [7.9, -15.4], [7.2, -16.9], [5.6, -17.4], [4.2, -16.4], [0, -16.4], [-1.3, -15.1]], shape: [{ t: 'ramp', from: [0, -11.5], to: [0, -13.2], rise: -0.36 }, { t: 'hump', at: [6.7, -14.5], r: 1.1, h: -0.05 }] },
      ],
      movers: [
        { id: 'bell', kit: 'bell', at: [0, 2.96, -9.6], sound: 'iron', parts: [{ cyl: [0.5, 0.4], at: [0, -2.1, 0] }], motion: { t: 'swing', axis: 'z', angle: deg(29), period: 3 } },
      ],
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h04', name: 'Crooked Mile', par: 3, area: 'front',
      hint: 'Nothing moves here. The corners do the work.',
      tee: [0, 0], cup: [-3.6, -20.2], guide: [[0, -4.6], [3.9, -8.5], [-0.2, -12.6], [-0.2, -15.4], [-3.6, -18.4]],
      surfaces: [{ id: 'lane', mat: 'felt', poly: lane([[0, 1.2], [0, -4.6], [3.9, -8.5], [-0.2, -12.6], [-0.2, -15], [-3.6, -18.4], [-3.6, -21.5]], 2.4, 0.8), shape: [{ t: 'hump', at: [-3.6, -20.2], r: 1.2, h: -0.05 }] }],
      movers: [{ id: 'root', kit: 'stump', at: [1.7, 0.25, -10.1], parts: [{ cyl: [0.3, 0.25] }] }],
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h05', name: 'Grave Mistake', par: 3, area: 'front',
      hint: 'Two open graves. One is a shortcut. One is a mistake.',
      tee: [0, 0], cup: [7.4, -15.9], guide: [[0, -9.6], [6.6, -10]],
      surfaces: [
        { id: 'lane', mat: 'felt', poly: rect(-1.3, 1.2, 1.3, -8.6) },
        { id: 'bar', mat: 'felt', poly: [[-6, -8.5], [7.9, -8.5], [7.9, -12.4], [5.3, -12.4], [5.3, -11.2], [0.9, -11.2], [0, -10.7], [-0.9, -11.2], [-6, -11.2]] },
        { id: 'green', mat: 'felt', poly: circle(7.2, -15, 2.4), shape: [{ t: 'hump', at: [7.4, -15.9], r: 1.3, h: -0.05 }] },
        { id: 'neck', mat: 'felt', poly: rect(5.3, -12.3, 7.9, -13.4) },
      ],
      movers: [{ id: 'stone', kit: 'gravestone', at: [3.1, 0.42, -9.1], rotY: deg(80), parts: [{ box: [0.34, 0.42, 0.11] }] }],
      rails: [
        { id: 'grave-good', entry: [-4.7, 0, -9.85], r: 0.42, max: 4.5, speed: 7, hidden: true, hold: 0.5, path: curve([[-4.7, -0.8, -9.85], [-3, -1.4, -12], [1, -1.4, -14.4], [4, -1, -14.6], [5.4, 0.25, -14.2]]), exit: [1.1, 1.2, 0.5], gain: 0.12 },
        { id: 'grave-bad', entry: [6.5, 0, -10], r: 0.5, max: 6, speed: 7, hidden: true, hold: 0.5, path: curve([[6.9, -0.8, -9.7], [5, -1.4, -6], [3, -1.4, -2], [2, -0.6, 0.4], [0.9, 0.25, 0.6]]), exit: [-0.9, 1.2, -0.7], gain: 0.05 },
      ],
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h06', name: 'Full Moon', par: 2, area: 'front',
      hint: 'The moon has pull. Give the ball a gentle push and let it fall.',
      tee: [0, 0], cup: [1.3, -10.2], guide: [[0, -5]],
      surfaces: [
        { id: 'moon', mat: 'felt', look: 'moon', poly: circle(0.4, -9.6, 4.1), shape: [{ t: 'hump', at: [1.3, -10.2], r: 4.6, h: -0.36 }, { t: 'hump', at: [1.3, -10.2], r: 1.3, h: -0.12 }, { t: 'hump', at: [-1.5, -8], r: 0.75, h: -0.07 }, { t: 'hump', at: [-0.6, -11.7], r: 0.9, h: -0.08 }, { t: 'hump', at: [2.6, -7.5], r: 0.7, h: -0.06 }] },
        { id: 'lane', mat: 'felt', poly: rect(-1.2, 1.2, 1.2, -6.4), shape: [{ t: 'ramp', from: [0, -2.4], to: [0, -4.4], rise: 0.0 }] },
      ],
      wallH: 0.55, movers: [], hazards: [], killY: -1.5, decor: [],
    },
    {
      id: 'h07', name: 'Itsy Bitsy', par: 4, area: 'front',
      hint: 'She will not bite. She will kick. Slip between her feet.',
      tee: [0, 0], cup: [-2.6, -19.6], guide: [[0, -6.4], [2.6, -9.8], [5.2, -13.4], [4.8, -17.6], [-1.4, -17.8]],
      surfaces: [
        { id: 'in', mat: 'felt', poly: rect(-1.3, 1.2, 1.3, -8.4) },
        { id: 'den', mat: 'felt', poly: circle(2.6, -9.8, 3.3) },
        { id: 'web', mat: 'mud', look: 'web', poly: rect(3.9, -12.9, 6.5, -14.9) },
        { id: 'out', mat: 'felt', poly: [[3.9, -11], [6.5, -11], [6.5, -17.6], [5, -19.1], [2.4, -19.1], [2.4, -16.4], [3.9, -16.4]] },
        { id: 'green', mat: 'felt', poly: [[2.5, -16.4], [2.5, -19.1], [0.4, -19.1], [-0.9, -21], [-3, -21.3], [-4.3, -20.1], [-4.3, -17.7], [-3, -16.4]], shape: [{ t: 'hump', at: [-2.6, -19.6], r: 1.2, h: -0.05 }] },
      ],
      movers: [
        { id: 'spider', kit: 'spider', at: [2.6, 0, -9.8], parts: Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4, r = i % 2 ? 1.55 : 2.35; return { cyl: [0.13, 0.5], at: [+(r * Math.cos(a)).toFixed(3), 0.5, +(r * Math.sin(a)).toFixed(3)] }; }), motion: { t: 'spin', axis: 'y', period: 5.2, dir: 1 } },
      ],
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h08', name: 'Bog Standard', par: 4, area: 'front',
      hint: 'The lights in the bog pull to one side. Aim against them.',
      tee: [0, 0], cup: [5.9, -18.6], guide: [[0, -12.6], [5.4, -17.4]],
      surfaces: [
        { id: 'start', mat: 'felt', poly: rect(-1.3, 1.2, 1.3, -4) },
        { id: 'boards', mat: 'wood', poly: rect(-0.72, -3.9, 0.72, -10.7) },
        { id: 'island', mat: 'felt', poly: circle(0, -12.4, 2) },
        { id: 'boards2', mat: 'wood', poly: [[0.95, -13.35], [2, -12.3], [4.85, -15.15], [3.8, -16.2]] },
        { id: 'green', mat: 'felt', poly: circle(5.6, -17.6, 2.3), shape: [{ t: 'hump', at: [5.9, -18.6], r: 1.2, h: -0.05 }] },
      ],
      gaps: [rect(-0.9, -4.05, 0.9, -10.4), [[1.1, -13.8], [2.2, -12.1], [5.1, -15], [3.9, -16.5]]],
      zones: [{ id: 'wisp', poly: rect(-0.7, -4.6, 0.7, -10), push: [0.6, 0] }],
      movers: [], hazards: [{ type: 'water', y: -0.42 }], killY: -1.2, decor: [],
    },
    {
      id: 'h09', name: 'The Front Door', par: 3, area: 'front',
      hint: 'The gargoyles take turns. So should you.',
      tee: [0, 0], cup: [5, -19.2], guide: [[0, -17.6]],
      surfaces: [
        { id: 'path', mat: 'felt', poly: [[-1.3, 1.2], [1.3, 1.2], [1.3, -4.4], [2.2, -5.6], [2.2, -6.3], [-2.2, -6.3], [-2.2, -5.6], [-1.3, -4.4]] },
        { id: 'steps', mat: 'stone', poly: rect(-2.2, -6.2, 2.2, -12.2), shape: [{ t: 'ramp', from: [0, -6.4], to: [0, -7.6], rise: 0.26 }, { t: 'ramp', from: [0, -8.6], to: [0, -9.8], rise: 0.26 }] },
        { id: 'door', mat: 'stone', y: 0.52, poly: rect(-0.75, -12.1, 0.75, -14.1) },
        { id: 'hall', mat: 'felt', y: 0.52, look: 'carpet', poly: [[-1.4, -14], [1.4, -14], [1.4, -16], [5.2, -16.4], [6.3, -17.6], [6.3, -19.4], [5.2, -20.6], [2.4, -20.2], [0.2, -19.4], [-1.4, -17.8]], shape: [{ t: 'hump', at: [5, -19.2], r: 1.1, h: -0.05 }] },
      ],
      movers: [
        { id: 'gargoyle1', kit: 'gargoyle', at: [-2.75, 1.55, -11], rotY: 0, parts: [{ box: [0.55, 0.5, 0.42] }], motion: { t: 'slide', by: [2.05, -0.62, 0], period: 3.5, hold: 0.45 } },
        { id: 'gargoyle2', kit: 'gargoyle', at: [2.75, 1.55, -11], rotY: deg(180), parts: [{ box: [0.55, 0.5, 0.42] }], motion: { t: 'slide', by: [-2.05, -0.62, 0], period: 3.5, hold: 0.45, phase: 0.5 } },
      ],
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h10', name: 'Coat Check', par: 3, area: 'back',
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
      id: 'h11', name: 'Suits You', par: 3, area: 'back',
      hint: 'The halberds fall one after another. Chase the gap.',
      tee: [0, 0], cup: [5.5, -15.4], guide: [[0, -19], [5.5, -19]],
      surfaces: [
        { id: 'corridor', mat: 'felt', look: 'carpet', poly: lane([[0, 1.2], [0, -19], [5.5, -19], [5.5, -14.2]], 2.3, 1), shape: [{ t: 'hump', at: [5.5, -15.4], r: 1.1, h: -0.05 }] },
      ],
      movers: [0, 1, 2, 3, 4].map((i) => ({ id: `halberd${i + 1}`, kit: 'halberd', at: [i % 2 ? 1.45 : -1.45, 0.85, -3.8 - i * 3.1], rotY: i % 2 ? deg(180) : 0, sound: 'iron', parts: [{ box: [0.05, 1.15, 0.05], at: [0, 1.15, 0] }, { box: [0.22, 0.26, 0.05], at: [0.12, 2.1, 0] }], motion: { t: 'gate', axis: 'z', angle: deg(-106), period: 3.6, hold: 0.4, phase: 1 - i * 0.16 } })),
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h12', name: 'Dinner Is Served', par: 3, area: 'back',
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
      id: 'h13', name: 'Off the Shelf', par: 3, area: 'back',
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
      id: 'h14', name: 'Rug Pull', par: 3, area: 'back',
      hint: 'The carpets creep. Only one of them is on your side.',
      tee: [0, 0], cup: [4.1, -12.9], guide: [[-3.4, -5.4], [-3.2, -12]],
      surfaces: [
        { id: 'start', mat: 'felt', poly: rect(-1.2, 1.2, 1.2, -2.4) },
        { id: 'hall', mat: 'stone', look: 'parquet', poly: rect(-5.3, -2.3, 5.3, -14.2), shape: [{ t: 'hump', at: [4.1, -12.9], r: 1.2, h: -0.05 }] },
      ],
      walls: [{ path: [[-1.4, -9.2], [5.2, -9.2]] }],
      zones: [
        { id: 'rug1', poly: rect(-1.4, -3.4, 4, -5.8), push: [2.1, 0] },
        { id: 'rug2', poly: rect(-4.7, -4.6, -2.3, -9.2), push: [0, -1.7] },
        { id: 'rug3', poly: rect(-1.6, -10.4, 1.4, -13.6), push: [-1.5, 0] },
      ],
      movers: [
        { id: 'vase1', kit: 'vase', at: [-1.7, 0.45, -7.4], parts: [{ cyl: [0.28, 0.45] }] },
        { id: 'vase2', kit: 'vase', at: [2.4, 0.45, -11.3], parts: [{ cyl: [0.28, 0.45] }] },
      ],
      hazards: [], killY: -1.2, decor: [],
    },
    {
      id: 'h15', name: 'Rubber Duckies', par: 2, area: 'back',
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
      id: 'h16', name: 'Moving Furniture', par: 3, area: 'back',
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
      id: 'h17', name: 'Mirror, Mirror', par: 4, area: 'back',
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
      id: 'h18', name: 'The Attic', par: 3, area: 'back',
      hint: 'Along the beam, down the chimney, out of the fireplace.',
      tee: [0, 0], cup: [-2.4, -20.4], guide: [[0, -10.6], [0.6, -17.4]],
      surfaces: [
        { id: 'loft', mat: 'wood', y: 2.4, over: true, poly: rect(-1.4, 1.2, 1.4, -3) },
        { id: 'beam', mat: 'wood', y: 2.4, over: true, look: 'beam', poly: rect(-0.42, -2.9, 0.42, -9.9) },
        { id: 'hearth', mat: 'felt', look: 'carpet', poly: [[-3.6, -3], [3.6, -3], [3.6, -21], [2.4, -22.4], [-2.4, -22.4], [-3.6, -21]], shape: [{ t: 'hump', at: [-2.4, -20.4], r: 1.3, h: -0.05 }] },
      ],
      gaps: [rect(-0.8, -3.05, 0.8, -9.7)],
      walls: [{ path: [[-3.69, -3], [-3.69, -12.4]], h: 2.5 }, { path: [[3.69, -3], [3.69, -12.4]], h: 2.5 }, { path: [[-3.6, -17.4], [-1.2, -17.4]], h: 0.6 }],
      movers: [
        { id: 'chair', kit: 'rockingchair', at: [-1.7, 0.5, -16.2], rotY: deg(20), parts: [{ box: [0.45, 0.5, 0.5] }], motion: { t: 'slide', by: [3.2, 0, 0], period: 4.6, hold: 0.3 } },
      ],
      rails: [
        { id: 'chimney', entry: [0, 2.4, -9.6], r: 0.5, speed: 7, hidden: true, hold: 0.3, path: curve([[0, 2.3, -10.4], [0, 1.4, -10.7], [0, 0.3, -10.9], [0, 0.12, -11.6]]), exit: [0.1, 0, -2.2], gain: 0.3 },
      ],
      hazards: [], killY: -1.2, decor: [],
    },
  ],
};
