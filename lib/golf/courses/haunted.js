// Haunted Manor. Front 9: moonlit graveyard and gardens. The back 9, inside the manor, is in haunted-back.js.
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
      hazards: [], killY: -1.2,
      scene: {
        mood: 'harvest', graves: 0, trees: 5, pumpkins: 4, candles: 3, bushes: 8, rocks: 4, mushrooms: 0, pebbles: 10, leaves: 50, railings: 'wood', posts: false,
        skyline: 30, moon: { az: 0.085, el: 0.13, size: 0.085 }, tufts: [60, 26, 6],
      },
      decor: [
        { k: 'scarecrow', at: [-0.15, -12.45], s: 0.98 },
        // the harvest: rows of pumpkins either side and behind the cup
        { k: 'field', at: [-4.9, -8.6], rotY: 1.5708, w: 5.4, rows: 3, gap: 0.85, seed: 3 }, { k: 'field', at: [4.9, -8.4], rotY: 1.5708, w: 5.4, rows: 3, gap: 0.85, seed: 5 },
        { k: 'field', at: [-3.6, -13.4], rotY: 0.35, w: 3.4, rows: 2, gap: 0.8, seed: 8 }, { k: 'field', at: [3.5, -13.3], rotY: -0.35, w: 3.4, rows: 2, gap: 0.8, seed: 11 },
        { k: 'field', at: [-3.0, -0.9], rotY: 0.2, w: 2.2, rows: 2, gap: 0.7, seed: 13, sizes: [0.4, 0.9] }, { k: 'field', at: [3.0, -0.9], rotY: -0.2, w: 2.2, rows: 2, gap: 0.7, seed: 17, sizes: [0.4, 0.9] },
        { k: 'haybale', at: [-2.2, -12.2], rotY: 0.4, stack: 3 }, { k: 'haybale', at: [1.55, -12.3], rotY: -0.3, stack: 2, seed: 4 }, { k: 'haybale', at: [-2.5, -2.9], rotY: 1.2, seed: 7 },
        { k: 'crate', at: [1.35, -11.9], rotY: 0.5 }, { k: 'crate', at: [2.55, -2.6], rotY: -0.4, seed: 3 }, { k: 'crate', at: [-3.9, -5.9], rotY: 0.2, seed: 6 }, { k: 'wheelbarrow', at: [3.9, -5.2], rotY: 3.6 },
        { k: 'lampstake', at: [-1.75, -1.9] }, { k: 'lampstake', at: [1.75, -3.2], rotY: 3.1416 }, { k: 'lampstake', at: [-3.55, -7.2], h: 1.15 }, { k: 'lampstake', at: [3.55, -10.1], h: 1.15, rotY: 3.1416 },
        { k: 'pumpkin', at: [-0.85, -12.1], s: 1.5, seed: 4, rotY: 0.3 }, { k: 'pumpkin', at: [0.75, -12.05], s: 1.15, seed: 12, rotY: -0.3 },
      ],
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
      hazards: [], killY: -1.2,
      scene: { mood: 'belfry', graves: 0.35, trees: 6, pumpkins: 1, candles: 3, bushes: 8, rocks: 8, leaves: 30, railings: false, posts: true, skyline: 40, moon: { az: -0.02, el: 0.12, size: 0.06 } },
      decor: [
        { k: 'belltower', at: [0, 0, -9.6] },
        // what is left of the chapel
        { k: 'ruinwall', at: [-4.3, -10.4], rotY: 0.15, w: 3.2, h: 1.2, seed: 2 }, { k: 'ruinwall', at: [-3.4, -13.6], rotY: 1.35, w: 2.2, h: 1.5, seed: 5 },
        { k: 'ruinwall', at: [3.9, -10.9], rotY: -0.1, w: 2.4, h: 0.9, seed: 8 }, { k: 'ruinwall', at: [2.4, -19.0], rotY: 0.05, w: 3.0, h: 1.3, seed: 11 }, { k: 'ruinwall', at: [7.6, -19.3], rotY: -0.4, w: 2.6, h: 1.0, seed: 14 }, { k: 'rubble', at: [5.2, -18.6], seed: 12 },
        { k: 'rubble', at: [-2.8, -8.0], seed: 1 }, { k: 'rubble', at: [2.8, -8.6], seed: 3 }, { k: 'rubble', at: [-2.5, -11.8], seed: 6 }, { k: 'rubble', at: [2.9, -11.7], seed: 9 },
        { k: 'lantern', at: [-1.95, -3.0] }, { k: 'lantern', at: [3.2, -12.4], rotY: 3.1416 }, { k: 'lantern', at: [8.7, -15.4], rotY: 3.1416 },
        { k: 'tree', at: [-4.8, -5.5], seed: 21, h: 3.4, crows: 2 }, { k: 'tree', at: [4.6, -6.6], seed: 33, h: 3.2, crows: 1 },
      ],
    },
    {
      id: 'h04', name: 'Crooked Mile', par: 3, area: 'front',
      hint: 'Nothing moves here. The corners do the work.',
      tee: [0, 0], cup: [-3.6, -20.2], guide: [[0, -4.6], [3.9, -8.5], [-0.2, -12.6], [-0.2, -15.4], [-3.6, -18.4]],
      surfaces: [{ id: 'lane', mat: 'felt', poly: lane([[0, 1.2], [0, -4.6], [3.9, -8.5], [-0.2, -12.6], [-0.2, -15], [-3.6, -18.4], [-3.6, -21.5]], 2.4, 0.8), shape: [{ t: 'hump', at: [-3.6, -20.2], r: 1.2, h: -0.05 }] }],
      movers: [{ id: 'root', kit: 'stump', at: [1.7, 0.25, -10.1], parts: [{ cyl: [0.3, 0.25] }] }],
      hazards: [], killY: -1.2,
      scene: {
        mood: 'forest', graves: 0, trees: 0, pumpkins: 0, candles: 0, bushes: 22, rocks: 12, mushrooms: 14, pebbles: 10, leaves: 60, railings: false, posts: false, roots: true,
        skyline: 70, moon: { az: 0.1, el: 0.16, size: 0.05 }, tufts: [80, 40, 10],
        scatter: [{ k: 'pine', n: 60, d: [4.5, 11], r: 0.55, s: [0.8, 1.35], back: true }, { k: 'eyes', n: 16, d: [1.6, 5.5], r: 0.3, turn: false, back: true }],
      },
      decor: [
        // the great hollow tree beyond the cup
        { k: 'bigtree', at: [-3.7, -24.1], h: 7.6, r: 1.45, hollow: true, seed: 3 },
        // faces leaning in from both sides
        { k: 'bigtree', at: [-3.6, -8.2], rotY: 0.55, h: 4.6, r: 0.5, lean: 0.28, seed: 7 }, { k: 'bigtree', at: [4.4, -3.0], rotY: -0.6, h: 4.3, r: 0.45, lean: -0.3, seed: 11 },
        { k: 'bigtree', at: [7.2, -12.2], rotY: -0.5, h: 5.0, r: 0.55, lean: -0.22, seed: 15 }, { k: 'bigtree', at: [-4.4, -14.6], rotY: 0.6, h: 4.8, r: 0.52, lean: 0.25, seed: 19 },
        { k: 'bigtree', at: [2.9, -17.6], rotY: -0.45, h: 4.5, r: 0.48, lean: -0.25, seed: 23 }, { k: 'bigtree', at: [-7.4, -21.5], rotY: 0.5, h: 5.2, r: 0.55, lean: 0.2, seed: 27 },
        { k: 'bigtree', at: [0.9, -23.6], rotY: -0.25, h: 5.0, r: 0.5, lean: -0.15, seed: 31 },
        // lanterns at the four bends
        { k: 'lantern', at: [-2.05, -5.0] }, { k: 'lantern', at: [6.0, -8.6], rotY: 3.1416 }, { k: 'lantern', at: [-2.35, -12.8] }, { k: 'lantern', at: [-5.8, -18.4] },
        { k: 'shroomring', at: [2.6, -4.2], seed: 2 }, { k: 'shroomring', at: [-2.8, -2.2], seed: 4, r: 0.6 }, { k: 'shroomring', at: [2.5, -13.9], seed: 6, r: 0.65 }, { k: 'shroomring', at: [-1.1, -19.9], seed: 8 }, { k: 'shroomring', at: [4.6, -11.3], seed: 9, r: 0.4, n: 7 },
      ],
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
        { id: 'grave-good', entry: [-4.7, 0, -9.85], open: rect(-5.15, -9.1, -4.25, -10.6), r: 0.75, max: 4.5, speed: 7, hidden: true, hold: 0.5, path: curve([[-4.7, -0.8, -9.85], [-3, -1.4, -12], [1, -1.4, -14.4], [4, -1, -14.6], [5.4, 0.25, -14.2]]), exit: [1.1, 1.2, 0.5], gain: 0.12 },
        { id: 'grave-bad', entry: [6.5, 0, -10], open: rect(6.05, -9.25, 6.95, -10.75), r: 0.75, max: 5.5, speed: 7, hidden: true, hold: 0.5, path: curve([[6.9, -0.8, -9.7], [5, -1.4, -6], [3, -1.4, -2], [2, -0.6, 0.4], [0.9, 0.25, 0.6]]), exit: [-0.9, 1.2, -0.7], gain: 0.05 },
      ],
      hazards: [], killY: -1.2,
      scene: { mood: 'digger', graves: 0.45, trees: 6, pumpkins: 2, candles: 4, bushes: 8, rocks: 8, mushrooms: 6, leaves: 45, posts: true, skyline: 44, moon: { az: -0.2, el: 0.13, size: 0.055 } },
      decor: [
        // the two open graves, their stones and what the diggers left
        { k: 'gravepit', at: [-4.7, 0, -9.85], seed: 2 }, { k: 'gravepit', at: [6.5, 0, -10], seed: 5 },
        { k: 'wordstone', word: 'GOOD', at: [-4.7, -11.6], seed: 3 }, { k: 'wordstone', word: 'OOPS', at: [6.5, -7.92], seed: 8, h: 0.62 },
        { k: 'spoil', at: [-6.9, -11.4], seed: 2, shovels: 2 }, { k: 'spoil', at: [9.0, -10.4], seed: 6, rotY: 1.2 },
        // the hands that throw the ball back
        { k: 'skelhand', at: [4.62, -13.83], rotY: 0.45, seed: 1 }, { k: 'skelhand', at: [1.86, 0.62], rotY: 3.1416, seed: 2 },
        // the yard behind: angel, shed, cart
        { k: 'bigangel', at: [-0.1, -13.3], s: 1.05 }, { k: 'shed', at: [2.95, -14.6], rotY: -0.2 }, { k: 'gravecart', at: [-3.2, -13.4], rotY: 0.35 },
        { k: 'coffin', at: [-2.2, -14.9], rotY: 1.2 }, { k: 'coffin', at: [-3.0, -7.0], rotY: 1.75, lidoff: true }, { k: 'spoil', at: [2.9, -7.0], seed: 9, shovels: 1 },
        { k: 'lantern', at: [-1.95, -3.0] }, { k: 'lantern', at: [2.05, -6.4], rotY: 3.1416 }, { k: 'lantern', at: [-6.8, -8.4] }, { k: 'lantern', at: [10.2, -15.6], rotY: 3.1416 },
        { k: 'opengrave', at: [-3.6, -3.4], rotY: 0.4 }, { k: 'wheelbarrow', at: [3.4, -3.8], rotY: 2.6 },
      ],
    },
    {
      id: 'h06', name: 'Full Moon', par: 2, area: 'front',
      hint: 'The moon has pull. Give the ball a gentle push and let it fall.',
      tee: [0, 0], cup: [1.3, -10.2], guide: [[0, -5]],
      surfaces: [
        { id: 'moon', mat: 'felt', look: 'moon', poly: circle(0.4, -9.6, 4.1), shape: [{ t: 'hump', at: [1.3, -10.2], r: 4.6, h: -0.36 }, { t: 'hump', at: [1.3, -10.2], r: 1.3, h: -0.12 }, { t: 'hump', at: [-1.5, -8], r: 0.75, h: -0.07 }, { t: 'hump', at: [-0.6, -11.7], r: 0.9, h: -0.08 }, { t: 'hump', at: [2.6, -7.5], r: 0.7, h: -0.06 }] },
        { id: 'lane', mat: 'felt', poly: rect(-1.2, 1.2, 1.2, -6.4), shape: [{ t: 'ramp', from: [0, -2.4], to: [0, -4.4], rise: 0.0 }] },
      ],
      wallH: 0.55, movers: [], hazards: [], killY: -1.5,
      scene: { mood: 'moon', moon: false, sunk: 0.75, graves: 0, trees: 0, pumpkins: 0, candles: 0, bushes: 0, rocks: 14, mushrooms: 0, pebbles: 40, leaves: 0, railings: false, posts: false, skyline: 36, tufts: [20, 10, 6], fine: 2.2,
        scatter: [{ k: 'moonshard', n: 34, d: [0.5, 3.6], r: 0.45 }] },
      decor: [
        { k: 'moonlight', at: [0.4, 0, -9.6], r: 4.6 },
        // the ring of standing stones, and the great one behind the cup
        { k: 'moonstone', at: [0.9, -15.7], h: 3.7 },
        { k: 'standing', at: [6.57, -8.95], rotY: -1.01, h: 1.9, seed: 2 },
        { k: 'standing', at: [6.15, -11.92], rotY: -0.71, h: 2.5, seed: 5 },
        { k: 'standing', at: [4.39, -14.35], rotY: -0.42, h: 2.1, seed: 8 },
        { k: 'standing', at: [-1.92, -15.35], rotY: 0.23, h: 2.3, seed: 11 },
        { k: 'standing', at: [-4.35, -13.59], rotY: 0.52, h: 2.8, seed: 14 },
        { k: 'standing', at: [-5.62, -11.10], rotY: 0.80, h: 2.0, seed: 17 },
        { k: 'standing', at: [-5.71, -8.52], rotY: 1.05, h: 1.7, seed: 20 },
      ],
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
      hazards: [], killY: -1.2,
      scene: { mood: 'spider', graves: 0, trees: 8, pumpkins: 0, candles: 0, bushes: 18, rocks: 10, mushrooms: 10, leaves: 24, railings: false, posts: true, skyline: 50, moon: { az: -0.02, el: 0.14, size: 0.065 },
        scatter: [{ k: 'websheet', n: 8, d: [1.6, 4.5], r: 0.7, back: true, turn: false }, { k: 'eggsacs', n: 6, d: [0.7, 3], r: 0.45 }, { k: 'eyes', n: 6, d: [2, 6], r: 0.3, turn: false, back: true }] },
      decor: [
        // the great web strung between two dead trees, hung with her larder
        { k: 'orbweb', at: [-0.35, -14.7], r: 2.4 },
        { k: 'glowlamp', at: [1.2, 3.2, -7.2], color: '#d0b0ff', power: 40 }, { k: 'glowlamp', at: [4.6, 2.4, -8.6], color: '#90ff90', power: 24 }, { k: 'glowlamp', at: [-0.4, 2.5, -13.4], color: '#b0b8ff', power: 24 },
        { k: 'websheet', at: [-5.4, -19.4], rotY: 0.9, seed: 14, s: 1.3 }, { k: 'eggsacs', at: [-4.9, -17.0], seed: 6 }, { k: 'tree', at: [-5.8, -22.0], seed: 85, h: 4.0 }, { k: 'cocoon', at: [-5.0, -21.8], h: 2.8, drop: 1.0, seed: 7 }, { k: 'eggsacs', at: [-1.9, -22.0], seed: 8 }, { k: 'websheet', at: [1.0, -21.3], rotY: -0.4, seed: 15, s: 1.2 },
        { k: 'tree', at: [-3.2, -14.8], seed: 41, h: 4.6 }, { k: 'tree', at: [2.55, -14.95], seed: 52, h: 4.4 },
        { k: 'cocoon', at: [-2.3, -14.45], h: 3.4, drop: 1.6, seed: 1 }, { k: 'cocoon', at: [1.75, -14.4], h: 3.2, drop: 1.1, seed: 2 }, { k: 'cocoon', at: [-1.5, -14.3], h: 1.9, drop: 0.7, seed: 3 },
        { k: 'tree', at: [-3.9, -7.0], seed: 63, h: 3.6 }, { k: 'cocoon', at: [-3.1, -6.7], h: 2.5, drop: 0.9, seed: 4 },
        { k: 'tree', at: [8.6, -9.0], seed: 74, h: 3.8 }, { k: 'cocoon', at: [7.9, -8.8], h: 2.6, drop: 1.0, seed: 5 },
        { k: 'flatweb', at: [5.2, 0, -13.9] },
        { k: 'eggsacs', at: [-2.2, -13.9], seed: 1 }, { k: 'eggsacs', at: [1.3, -14.1], seed: 2 }, { k: 'eggsacs', at: [-2.3, -2.4], seed: 3 }, { k: 'eggsacs', at: [7.4, -12.6], seed: 4 },
        { k: 'websheet', at: [-2.6, -4.6], rotY: 0.5, seed: 9 }, { k: 'websheet', at: [7.7, -15.6], rotY: -0.7, seed: 11 },
        { k: 'lantern', at: [-1.95, -2.2] }, { k: 'lantern', at: [6.9, -6.8], rotY: 3.1416 }, { k: 'lantern', at: [-5.1, -18.6] },
      ],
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
      movers: [], hazards: [{ type: 'water', y: -0.42 }], killY: -1.2,
      scene: { mood: 'bog', water: -0.42, islands: [[-4.6, -3.2, 1.2], [4.6, -6.2, 0.9], [-4.4, -12.6, 1.4], [9.6, -17.8, 1.4]], graves: 0, trees: 0, pumpkins: 0, candles: 0, bushes: 8, rocks: 8, mushrooms: 8, pebbles: 0, leaves: 0, railings: false, posts: false, path: false, skyline: 50, tufts: [44, 24, 8], moon: { az: -0.18, el: 0.13, size: 0.06 },
        scatter: [{ k: 'lilypads', n: 18, d: [0.5, 5], r: 0.8, wet: true }, { k: 'reeds', n: 20, d: [0.5, 5], r: 0.45, wet: true, s: [0.7, 1.1] }] },
      decor: [
        // the witch's hut across the water
        { k: 'stilthut', at: [3.7, -0.35, -22.8], rotY: 0.08, s: 1.15 },
        // the wisps that pull to the right
        { k: 'wisp', at: [1.3, -0.42, -5.0], seed: 1, s: 1.5 }, { k: 'wisp', at: [1.75, -0.42, -6.3], seed: 2, s: 1.5 }, { k: 'wisp', at: [1.35, -0.42, -7.6], seed: 3, s: 1.5 }, { k: 'wisp', at: [1.9, -0.42, -8.8], seed: 4, s: 1.5 }, { k: 'wisp', at: [1.45, -0.42, -9.9], seed: 5, s: 1.5 },
        { k: 'pilings', at: [0, 0, 0], a: [0, -4.1], b: [0, -10.5], seed: 1 }, { k: 'pilings', at: [0, 0, 0], a: [1.5, -12.83], b: [4.3, -15.66], seed: 2, step: 1.3 },
        { k: 'ropewalk', at: [0, -0.3, 0], pts: [[-2.2, -11.2], [-2.6, -12.4], [-2.1, -13.7], [-0.8, -14.7]], seed: 7 },
        { k: 'ropewalk', at: [0, -0.3, 0], pts: [[7.9, -16.0], [8.4, -17.4], [8.0, -19.0], [6.7, -20.2]], seed: 17 },
        { k: 'rowboat', at: [-2.7, -0.34, -7.2], rotY: 0.9, s: 1.15 },
        { k: 'tree', at: [-4.7, -0.5, -8.9], seed: 91, h: 3.4, crows: 1 }, { k: 'tree', at: [4.7, -0.3, -6.2], seed: 17, h: 3.2 }, { k: 'tree', at: [-4.5, -0.3, -3.2], seed: 29, h: 3.0, lantern: true },
        { k: 'tree', at: [-4.5, -0.3, -12.7], seed: 37, h: 3.8, crows: 2 }, { k: 'tree', at: [7.6, -0.6, -11.2], seed: 43, h: 3.5 }, { k: 'tree', at: [9.7, -0.3, -17.8], seed: 47, h: 3.2 }, { k: 'tree', at: [-1.6, -0.6, -20.4], seed: 53, h: 3.6 }, { k: 'tree', at: [8.2, -0.6, -24.0], seed: 59, h: 4.0 },
        { k: 'lantern', at: [-1.75, -1.6] }, { k: 'lantern', at: [-1.6, -12.9] }, { k: 'lantern', at: [7.7, -19.0], rotY: 3.1416 },
        { k: 'reeds', at: [1.8, -0.5, -2.8], seed: 3, n: 20 }, { k: 'reeds', at: [-1.9, -0.5, -4.6], seed: 5, n: 20 }, { k: 'reeds', at: [2.2, -0.5, -17.6], seed: 8, n: 24, h: 1.2 }, { k: 'lilypads', at: [-1.7, -0.42, -6.0], seed: 4, n: 6 }, { k: 'lilypads', at: [2.6, -0.42, -10.4], seed: 9, n: 7 },
      ],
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
      hazards: [], killY: -1.2,
      scene: {
        mood: 'door', graves: 0.35, trees: 5, pumpkins: 2, candles: 2, bushes: 12, rocks: 5, mushrooms: 4, leaves: 60, path: false, skyline: 34,
        indoor: [-7.7, -22, 7.8, -12.25], hall: [-3.45, -21.6, 7.5, -12.45, 0.47],
      },
      decor: [
        { k: 'facade', at: [0, 0, -12.45] },
        { k: 'hallback', at: [0, 0, 0] }, { k: 'chandelier', at: [1.9, 3.7, -16.9] },
        { k: 'glowlamp', at: [4.8, 3.0, -18.2], color: '#ffc880', power: 36 }, { k: 'glowlamp', at: [0, 3.0, -15.2], color: '#ffb070', power: 18 },
        // where the gargoyles sit
        { k: 'plinth', at: [-2.78, -0.16, -11], h: 1.21 }, { k: 'plinth', at: [2.78, -0.16, -11], h: 1.21 },
        { k: 'lantern', at: [-2.75, -6.0] }, { k: 'lantern', at: [2.75, -6.0], rotY: 3.1416 }, { k: 'lantern', at: [-1.95, -1.2] },
        { k: 'pumpkin', at: [-2.65, -7.6], s: 1.2, seed: 4, rotY: 0.4 }, { k: 'pumpkin', at: [2.7, -8.2], s: 1.0, seed: 7, rotY: -0.4 }, { k: 'pumpkin', at: [-2.7, -9.3], s: 0.8, seed: 12, rotY: 0.3 },
        { k: 'pumpkin', at: [3.2, -11.9], s: 1.3, seed: 15, rotY: -0.3 }, { k: 'candles', at: [-3.2, -11.8], seed: 2 }, { k: 'angel', at: [-4.6, -10.4], s: 2.0 }, { k: 'angel', at: [4.7, -10.0], s: 2.0 },
      ],
    },
    ...require('./haunted-back'),
  ],
};
