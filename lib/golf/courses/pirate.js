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
      decor: [
        // the set pieces of the hole
        { k: 'galleon', at: [-1.5, -0.75, -25], rotY: 0.2 },
        { k: 'cannon', at: [-2.55, 0, -12.2] },
        { k: 'broken_mast', at: [0.9, -0.75, -13.9] },
        // home beach and dock
        { k: 'lantern_post', at: [-3.1, -0.75, -3.0], h: 2.0 }, { k: 'lantern_post', at: [1.72, -0.75, -5.6], h: 2.0, rotY: 3.1416 },
        { k: 'lantern_post', at: [-1.72, -0.75, -7.6], h: 2.0 }, { k: 'lantern_post', at: [-3.85, -0.75, -13.4], h: 2.3 },
        { k: 'rowboat', at: [-2.45, -0.72, -4.2], rotY: 1.45 },
        { k: 'barrel', at: [-2.7, 3.7] }, { k: 'barrel', at: [-3.25, 4.0], s: 0.85 }, { k: 'crate', at: [-3.3, 3.2], rotY: 0.4 }, { k: 'coil', at: [-2.0, 3.6] },
        { k: 'signpost', at: [2.5, 3.0], rotY: -0.25 }, { k: 'anchor', at: [3.7, 3.3], rotY: -0.5, s: 0.9 }, { k: 'net', at: [4.8, 4.6], rotY: -0.7 },
        { k: 'starfish', at: [1.9, 4.0] }, { k: 'parrot', at: [2.4, -0.75, -2.6], h: 1.45, rotY: -0.5 },
        { k: 'palm_clump', at: [-5.6, 3.9], seed: 3, h: 3.6 }, { k: 'palm_clump', at: [6.3, 4.4], seed: 8, h: 3.3 },
        // the islet: all tall things behind and right of the cup
        { k: 'palm_clump', at: [11.6, -14.9], seed: 5, h: 3.6 }, { k: 'palm', at: [8.2, -16.4], h: 2.9, lean: -0.8, seed: 12 }, { k: 'palm', at: [11.7, -10.4], h: 3.0, lean: 1.1, seed: 21 },
        { k: 'chest', at: [10.2, -15.4], rotY: -0.5, s: 1.15 }, { k: 'rock', at: [11.9, -12.6], r: 0.55, seed: 4 }, { k: 'cannonballs', at: [6.2, -15.6] },
        { k: 'barrel', at: [11.0, -13.9], lying: true, rotY: 0.8 }, { k: 'bush', at: [6.9, -15.5], r: 0.45, flower: '#ff4a6a' },
        // the right-hand coast: a little landing with huts
        { k: 'hut', at: [19.2, -9.5], rotY: -0.9, seed: 3, s: 1.1 }, { k: 'hut', at: [20.5, -4], rotY: -1.3, seed: 8, wall: '#c8d0c0', roof: '#3e7488' },
        { k: 'rowboat', at: [15.6, -0.6, -7.5], rotY: 0.5, tint: '#3e8aa0' }, { k: 'barrel', at: [17.4, -8.2] }, { k: 'crate', at: [17.8, -7.3], s: 0.75 },
        { k: 'palm_clump', at: [18, -13], seed: 11, h: 4.2 }, { k: 'palm', at: [18.4, -0.5], seed: 14, h: 3.8 },
        // bunting over the far side of the deck
        { k: 'bunting', at: [0, 0, 0], a: [-3.85, 1.45, -13.4], b: [0.9, 2.15, -13.9], drop: 0.45 },
        // the far skyline
        { k: 'lighthouse', at: [31, -38], h: 8 }, { k: 'village', at: [-24, 0.4, -29], rotY: 0.6 },
        { k: 'rock_stack', at: [13, -0.75, -36], h: 6, seed: 2 }, { k: 'rock_stack', at: [16.5, -0.75, -33], h: 3.2, r: 1.2, seed: 5 },
        { k: 'sea_arch', at: [-15, -0.75, -45], rotY: 0.3 }, { k: 'rock_stack', at: [-12.5, -0.75, -16], h: 3.0, r: 1.0, seed: 9 },
        { k: 'far_island', at: [8, -0.75, -82], r: 9, seed: 2 }, { k: 'far_island', at: [55, -0.75, -72], r: 8, seed: 7 }, { k: 'far_island', at: [-55, -0.75, -70], r: 11, seed: 4 },
        { k: 'far_ship', at: [26, -0.75, -62], s: 1.3, rotY: 0.3 },
        { k: 'gull', at: [-4, 4.2, -16], s: 0.9, rotY: 1.9 }, { k: 'gull', at: [5.5, 5.0, -24], rotY: -1.2, bank: -0.3 }, { k: 'gull', at: [11, 4.0, -30], rotY: 1.2, flap: 0.1 }, { k: 'gull', at: [-11, 6.5, -32], s: 1.2, rotY: 0.8 },
      ],
    },
  ],
};
