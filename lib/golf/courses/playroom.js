// Giant's Playroom. You are toy-sized. Front 9: a child's bedroom on a sunny afternoon. Back 9: the kitchen.
'use strict';
const { rect, circle, deg, curve } = require('../shapes');

// Carriages of a toy train running round a ring: [half length, half height] each, nose to tail.
const train = (R, cars, gap = 0.1) => { let a = 0; return cars.map(([l, h], i) => { if (i) a += (cars[i - 1][0] + l + gap) / R; return { box: [0.24, h, l], at: [Math.cos(a) * R, h + 0.04, Math.sin(a) * R], rotY: -a }; }); };

module.exports = {
  id: 'playroom', name: "Giant's Playroom", blurb: 'Toy-sized in a giant bedroom and kitchen',
  areas: { front: 'The Bedroom', back: 'The Kitchen' },
  holes: [
    {
      id: 'g01', name: 'Loco Motion', par: 3, area: 'front',
      hint: 'Time the train, or bank off the right side into the marble run.',
      tee: [0, 0], cup: [7.5, -8.1], guide: [[0.1, -7.9], [4, -8]],
      surfaces: [
        { id: 'book', mat: 'wood', look: 'book', poly: rect(-1.3, -2.5, 1.3, -5.1), shape: [{ t: 'ridge', from: [-1.5, -3.8], to: [1.5, -3.8], r: 1.3, h: 0.26 }] },
        { id: 'lane', mat: 'felt', poly: [[-1.3, 1.2], [1.3, 1.2], [1.3, -9.4], [0.1, -9.4], [-1.3, -8.1]] },
        { id: 'chute', mat: 'wood', poly: rect(-2.3, -6.2, -1.2, -7.2) },
        { id: 'run', mat: 'felt', poly: rect(1.2, -6.8, 4.9, -9.4) },
        { id: 'green', mat: 'felt', poly: circle(7.2, -8.1, 3.3), shape: [{ t: 'hump', at: [7.5, -8.1], r: 1.4, h: -0.05 }] },
      ],
      gaps: [rect(-2.6, -6.45, -2.2, -6.95)], // the doorway into the marble tower; the tunnel always catches the ball before it
      movers: [
        { id: 'train', kit: 'train', at: [7.2, 0, -8.1], sound: 'knock', bounce: 0.4, parts: train(2.2, [[0.4, 0.3], [0.34, 0.22], [0.34, 0.22]]), motion: { t: 'spin', axis: 'y', period: 8 } },
      ],
      rails: [
        { id: 'marble', entry: [-1.85, 0, -6.7], r: 0.42, speed: 5.5,
          path: [[-2.7, 0.05, -6.8], [-2.7, 1.9, -6.9], ...curve([[-2.6, 1.95, -7.6], [-1.6, 1.8, -10.0], [1.2, 1.55, -10.9], [4.2, 1.25, -11.0], [6.0, 0.95, -10.4], [6.5, 0.75, -9.6]])], exit: [0.55, 0, 0.8], gain: 0.05 },
      ],
      hazards: [], killY: -1.2,
      decor: [
        { k: 'track', at: [7.2, 0, -8.1], r: 2.2 },
        // the landmark, and the far half of the room behind the hole
        { k: 'teddy', at: [1.7, -15.8], rotY: 0.02, s: 0.98 },
        { k: 'blocks', at: [-3.8, -13.2], s: 1.15, letters: 'ABC', rotY: 0.25 },
        { k: 'blocks', at: [9.4, -13.4], s: 1.0, letters: '123', rotY: -0.4, seed: 4 },
        { k: 'robot', at: [5.6, -13.6], s: 0.95, rotY: -0.3 },
        { k: 'toychest', at: [-8.6, -15.5], rotY: 0.55 },
        { k: 'bed', at: [20.5, -19.5] },
        { k: 'bookshelf', at: [9.8, -25.4] },
        { k: 'nightstand', at: [-10.5, -6.5], rotY: 1.0 },
        { k: 'picture', at: [6.0, 8.2, -26.7], seed: 1, s: 1.2 },
        { k: 'picture', at: [27.7, 8, 0], rotY: -1.5708, seed: 2, s: 1.6 },
        { k: 'bunting', at: [0, 0, 0], a: [3.6, 9.5, -26.4], b: [16, 9.5, -26.4], drop: 1.4 },
        { k: 'plane', at: [-4.2, 3.3, -15.0], rotY: -0.25, s: 1.1 },
        // close by
        { k: 'jackbox', at: [12.6, -10.4], s: 0.95, rotY: -0.7 },
        { k: 'beachball', at: [12.6, -5.4], r: 0.8 },
        { k: 'brickpile', at: [-4.2, -9.6], rotY: 0.5 },
        { k: 'duck', at: [-3.3, -3.6], s: 0.85, rotY: 1.0 },
        { k: 'spintop', at: [-3.0, -0.7], s: 0.85 },
        { k: 'xylophone', at: [3.3, -3.4], rotY: -0.9 },
        { k: 'dominoes', at: [2.3, 0.4], rotY: -0.45, n: 9, bend: 0.9 },
        { k: 'crayon_cup', at: [4.6, -13.0] },
        { k: 'blocks', at: [11.6, -1.4], s: 0.8, letters: 'PL', rotY: -0.5, seed: 2 },
        { k: 'blocks', at: [-4.6, 4.0], s: 0.9, letters: 'G', seed: 3 },
      ],
    },
  ],
};
