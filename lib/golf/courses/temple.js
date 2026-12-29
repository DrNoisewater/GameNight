// Lost Temple. Front 9: overgrown jungle ruins. Back 9: the torchlit tomb.
'use strict';
const { rect, circle, curve } = require('../shapes');

module.exports = {
  id: 'temple', name: 'Lost Temple', blurb: 'Jungle ruins above, a torchlit tomb below',
  areas: { front: 'The Ruins', back: 'The Tomb' },
  holes: [
    {
      id: 't01', name: 'Rolling Stone', par: 3, area: 'front',
      hint: 'Slip past the boulder. The stone serpent swallows a straight shot and spits it out by the cup.',
      tee: [0, 0], cup: [-3.0, -15.7], guide: [[-0.6, -5.4], [-3.2, -8.7], [-3.2, -12.4]],
      surfaces: [
        { id: 'lane', mat: 'felt', poly: rect(-1.3, 1.2, 1.3, -5.2) },
        { id: 'groove', mat: 'stone', poly: rect(-4.4, -6.35, 3.2, -7.65) },
        { id: 'court', mat: 'felt', poly: [[-2.4, -5.1], [2.2, -5.1], [3.2, -6.1], [3.2, -9], [-4.4, -9], [-4.4, -7.1]] },
        { id: 'mouth', mat: 'stone', poly: rect(1.45, -8.9, 2.55, -9.9) },
        { id: 'steps', mat: 'stone', poly: rect(-4.4, -8.9, -2, -12.8), shape: [{ t: 'ramp', from: [-3.2, -10.9], to: [-3.2, -12.1], rise: 0.35 }] },
        { id: 'green', mat: 'felt', y: 0.35, poly: circle(-3.1, -14.8, 2.6), shape: [{ t: 'hump', at: [-3.0, -15.7], r: 1.4, h: -0.05 }] },
      ],
      movers: [
        { id: 'boulder', kit: 'boulder', at: [-3.3, 0.58, -7], sound: 'knock', bounce: 0.5, parts: [{ sph: 0.58 }], motion: { t: 'roll', by: [5.6, 0, 0], r: 0.58, period: 5.4, hold: 0.12 } },
        { id: 'block', kit: 'risingblock', at: [-3.2, -0.42, -9.9], sound: 'knock', parts: [{ box: [0.42, 0.4, 0.2] }], motion: { t: 'slide', by: [0, 0.8, 0], period: 4.4, hold: 0.55 } },
      ],
      rails: [
        { id: 'serpent', entry: [2, 0, -9.6], r: 0.42, speed: 6, hidden: true, hold: 0.3,
          path: curve([[2, 0.1, -10.2], [3.2, 0.3, -11.4], [2.8, 0.5, -13.1], [1.2, 0.8, -14.0], [-0.35, 0.85, -14.2]]), exit: [-0.8, 0, -0.25], gain: 0.2 },
      ],
      hazards: [], killY: -1.2,
      decor: [
        // the landmark, the waterfall beside it and the far cliffs
        { k: 'pyramid', at: [0.6, -0.15, -41] },
        { k: 'falls', at: [-10.8, -0.3, -35], rotY: 0.2 },
        { k: 'cliff', at: [-30, 0, -44], rotY: 0.5, w: 20, h: 11, seed: 2 },
        { k: 'cliff', at: [-12, 0, -56], w: 22, h: 12, seed: 5 },
        { k: 'cliff', at: [20, 0, -55], w: 22, h: 10, seed: 7 },
        { k: 'cliff', at: [33, 0, -30], rotY: -0.9, w: 20, h: 8, seed: 9 },
        { k: 'pool', at: [-10.5, -18], rx: 3.6, rz: 8 },
        { k: 'pool', at: [-10, -7.5], rx: 2.8, rz: 3.8, seed: 4 },
        { k: 'pool', at: [10.5, -20], rx: 4, rz: 5, seed: 6 },
        // the serpent and the way up to the green
        { k: 'serpent', at: [2, 0, -9] },
        { k: 'guardian', at: [-3.5, -3.5], rotY: 0.35, h: 1.8 },
        { k: 'guardian', at: [3.7, -3.6], rotY: -0.35, h: 1.8, seed: 3 },
        { k: 'brazier', at: [-5.2, -9.5] },
        { k: 'brazier', at: [4.3, -8.4] },
        { k: 'brazier', at: [-6.2, -16.6], h: 1.1 },
        { k: 'brazier', at: [0.5, -17.4], h: 1.1 },
        { k: 'banner', at: [-5.2, -18.2], rotY: 0.2 },
        { k: 'banner', at: [-1.2, -18.4], rotY: -0.1 },
        { k: 'ruin_wall', at: [-3.2, -19.6], w: 3.4 },
        // ruins around
        { k: 'arch', at: [-8.4, -11.4], rotY: 0.9, seed: 2 },
        { k: 'arch', at: [6.6, -13.5], rotY: -0.7, w: 3, h: 3.2, seed: 6 },
        { k: 'column', at: [-6.4, -6.2], h: 2.2, seed: 1 },
        { k: 'column', at: [5.4, -6.4], h: 2.7, seed: 2 },
        { k: 'column', at: [5.9, -9.8], h: 1.3, seed: 3 },
        { k: 'column', at: [-7, -21], h: 3.2, broken: false, seed: 4 },
        { k: 'idol_head', at: [5.6, -3.0], rotY: -0.55, s: 0.9 },
        { k: 'fallen', at: [-4.8, -2.0], seed: 2 },
        { k: 'fallen', at: [4.2, -16.5], n: 5, r: 1.2, seed: 8 },
        // framing greenery
        { k: 'big_tree', at: [-8.6, -2.5], h: 5.6, seed: 1 },
        { k: 'big_tree', at: [9, -4], h: 6, seed: 2 },
        { k: 'big_tree', at: [9.5, -13], h: 7, seed: 3 },
        { k: 'big_tree', at: [13, -29], h: 8, seed: 5 },
        { k: 'bigleaf', at: [-3.6, -1.0], r: 0.95, seed: 3 },
        { k: 'bigleaf', at: [3.5, -0.9], r: 0.9, seed: 8 },
        { k: 'bigleaf', at: [-5.6, -4.4], r: 1.1, seed: 5 },
        { k: 'flowers', at: [2.5, -2.6], r: 0.34, seed: 2, color: '#f0382c' },
        { k: 'flowers', at: [-2.4, -1.8], r: 0.34, seed: 7 },
        { k: 'parrot', at: [-4.6, 3.2, -13], rotY: 0.4 },
        { k: 'parrot', at: [-3.4, 3.8, -15], rotY: 0.5, tilt: 0.2 },
        { k: 'parrot', at: [6.5, 4.2, -18], rotY: 2.7, color: '#ffb020' },
        { k: 'butterflies', at: [-6, 0, -16] },
        { k: 'butterflies', at: [4.5, 0, -5], seed: 4, n: 5 },
        { k: 'shaft', at: [-5, 0, -23], h: 10 },
        { k: 'shaft', at: [-2.2, 0, -26], h: 11, w: 1.6 },
        { k: 'shaft', at: [10, 0, -15], h: 9, w: 1.3 },
      ],
    },
  ],
};
