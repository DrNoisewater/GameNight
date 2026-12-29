// Pirate Cove. Front 9: sunset docks, beach and shipwreck. Back 9: the treasure caves.
'use strict';
const { rect, circle, deg } = require('../shapes');

module.exports = {
  id: 'pirate', name: 'Pirate Cove', blurb: 'Sunset docks, a shipwreck and a cave of gold',
  areas: { front: 'The Cove', back: 'The Treasure Caves' },
  holes: [
    {
      id: 'p01', name: 'Gangplank', par: 3, area: 'front',
      hint: 'Roll into the cannon for a flying start, or dodge the boom and brave the bridge.',
      tee: [0, 0], cup: [8.3, -12.7], guide: [[0.2, -10.6], [2.2, -11.4], [5, -11.4]],
      surfaces: [
        { id: 'trap', mat: 'sand', poly: circle(6.7, -10.3, 0.75, 20) },
        { id: 'dock', mat: 'felt', poly: rect(-1.3, 1.2, 1.3, -9), shape: [{ t: 'ridge', from: [-1.4, -3.6], to: [1.4, -3.6], r: 1.1, h: 0.2 }] },
        { id: 'deck', mat: 'felt', poly: [[-2.6, -8.7], [1.9, -8.7], [1.9, -13], [-3.4, -13], [-3.4, -9.5]] },
        { id: 'bridge', mat: 'wood', poly: rect(1.8, -10.65, 5.2, -12.15), shape: [{ t: 'ridge', from: [3.5, -10], to: [3.5, -13], r: 1.6, h: 0.3 }] },
        { id: 'green', mat: 'felt', poly: circle(7.4, -12.1, 2.7), shape: [{ t: 'hump', at: [8.3, -12.7], r: 1.5, h: -0.05 }] },
      ],
      gaps: [rect(2.15, -9.5, 4.65, -13.5)],
      movers: [
        { id: 'boom', kit: 'boom', at: [0.9, 0.26, -13.9], sound: 'knock', parts: [{ box: [0.13, 0.13, 1.5], at: [0, 0, 1.6] }], motion: { t: 'swing', axis: 'y', angle: deg(34), mid: deg(4), period: 4.2 } },
      ],
      rails: [
        { id: 'cannon', entry: [-2.55, 0, -12.2], r: 0.45, speed: 2.5, hidden: true, hold: 0.9, path: [[-2.5, 0.5, -12.3], [-1.9, 0.95, -12.3]], exit: [5.0, 9.3, 0.02] },
      ],
      hazards: [{ type: 'water', y: -0.75 }], killY: -2,
    },
  ],
};
