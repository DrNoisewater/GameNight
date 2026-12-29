// Haunted Manor. Front 9: moonlit graveyard and gardens. Back 9: inside the manor.
'use strict';
const { rect, circle, deg, curve } = require('../shapes');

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
        { id: 'cross', mat: 'felt', poly: [[-1.2, -8.2], [-1.2, -10.9], [-11, -10.9], [-11, -9.7], [-9.5, -8.2]] },
        { id: 'porch', mat: 'stone', poly: rect(-1.2, -10.8, -0.4, -11.8) },
        { id: 'ramp', mat: 'felt', poly: rect(-11, -10.7, -8.2, -12.3), shape: [{ t: 'ramp', from: [-9.6, -10.7], to: [-9.6, -11.6], rise: 0.3 }] },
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
          path: curve([[-0.8, 0, -12.2], [-2.4, -0.6, -13.6], [-5, -0.6, -14.4], [-6.6, 0.42, -14.3], [-7.45, 0.42, -14.3]]), exit: [-1.2, 0, 0.04], gain: 0.42 },
      ],
      hazards: [], killY: -1.2,
      decor: [
        { k: 'lantern', at: [1.9, -5.5], rotY: deg(180) }, { k: 'lantern', at: [-2, -11.6] }, { k: 'lantern', at: [-12, -8.6] }, { k: 'gravestone', at: [-3.2, 0.3, -5.2], rotY: 0.3 },
      ],
    },
  ],
};
