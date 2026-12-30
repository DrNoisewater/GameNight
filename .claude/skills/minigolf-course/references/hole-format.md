# Hole format (`lib/golf/courses/<course>.js`)

Plan coordinates are `[x, z]`: x right, **-z away from the tee**, y up. Ball radius 0.1, cup radius 0.2, walls 0.3 high, a normal lane 2.6 wide, holes 12-28 long. Angles in the data are radians (`deg()` helps); shot angle 0 points to -z and grows clockwise. A full-power putt rolls about 25-30 units on felt.

```js
{
  id: 'h01',                 // course letter + two digits; file name of the built world
  name, par, hint,           // hint: one line that hints at the trick
  area: 'front',             // key into course.areas
  tee: [0, 0], cup: [x, z],  // both must lie on a surface
  guide: [[x, z], ...],      // corner points of the normal route: sets the starting aim, camera and the robot golfer
  surfaces: [ ... ], gaps: [ ... ], walls: [ ... ], movers: [ ... ], rails: [ ... ], zones: [ ... ],
  hazards: [{ type: 'water', y: -0.75, poly? }],   // touching it = +1 stroke, replay from the same spot
  killY: -1.5,               // falling below this = out of bounds, same penalty
  wallH: 0.3,                // optional, whole hole
  kit: 'manor_rooms',        // optional: another look file than the course's own (tools/golf/kits/<kit>.py), e.g. indoors
  decor: [{ k: 'lantern', at: [x, z] | [x, y, z], rotY, s, ...prop options }],
}
```

**surfaces** `{ id, mat, poly, y?, shape?, look? }` (`look`: a different style from the kit's `surfaces` for the same physics, e.g. a wooden ramp drawn as a book) - overlap neighbours by ~0.1. Earlier entries win where two overlap at the same height (put a sand patch before the green it sits in, and a ramp before the flat piece it rises from, or a dark seam shows). `mat`: felt, wood, stone, sand (very slow), mud, ice (very slippery). Helpers in `lib/golf/shapes.js`: `rect(x0,z0,x1,z1)`, `circle(cx,cz,r)`, `arc(...)`, `curve(points)`, `lane(points, width, cut)` (a bent lane whose corners are cut at 45°; the bigger `cut`, the easier the corner carries a ball round). Cut a corner at 45° to make a bank shot.

**shape** (heights add up): `{t:'ramp', from, to, rise, ease?:'lin'}`, `{t:'hump', at, r, h}` (h < 0 = bowl; a shallow one round the cup makes putting kinder), `{t:'ridge', from, to, r, h}` (a roll across the lane). Slopes steeper than ~1 in 6 roll balls back. A crest at speed launches the ball: that is a jump.

**gaps** polygons where no wall is built: bridges without sides, jump ledges, drop-offs. A gap above a lower surface gets a riser automatically so balls below can't slip under (drawn with the upper surface's `skirt` look if it has one: a tablecloth). `over: true` on a surface = a thin beam or bridge that balls can roll beneath, no riser.

**walls** `{ path: [[x,z],...], closed?, h?, bounce?, hide? }` only for free-standing walls inside the play area. Taller than 0.7 they get the kit's `tall` look; `hide: true` = not drawn, because a prop stands there (a chimney).

**movers** obstacles, still or moving: `{ id, kit, at: [x,y,z], rotY?, parts, motion?, bounce?, sound?, look? }`
- `parts` is what the ball hits, around the origin: `{box:[hx,hy,hz] (half sizes), at?}`, `{cyl:[r, halfHeight], at?}`, `{sph:r, at?}`. Any part may add `rotY` (carriages of a train on a `spin` ring: see `train()` in playroom.js). The kit's prop must match it.
- `motion`: `spin {axis, period, dir?}` · `swing {axis, angle, mid?, period}` (pendulum) · `gate {axis, angle, period, hold}` (opens, waits, closes) · `slide {by:[x,y,z], period, hold?}` · `roll {by, r, period, hold?}` (a slide that turns like a boulder of radius r) · `turn {axis, steps, period, hold}` (a step at a time round the circle, resting `hold` of each step); any may add `phase` (0..1) and `bob`. Periods of 3-5 s feel fair.
- `sound`: knock, iron, ghost.

**rails** tunnels, cannons, pipes: `{ id, entry:[x,y,z], r, path:[[x,y,z],...], speed, hidden?, hold?, exit:[vx,vy,vz], gain? }`. The ball enters within `r` of `entry`, follows `path`, waits `hold` seconds, leaves with `exit` velocity (times `1 + gain * entry speed`). To land a cannon ball dx away and dy down after T seconds: `vx = dx/T`, `vy = 6*T - dy/T` (gravity is 12). `max`: a faster ball skips over. `open: poly` cuts a real hole in the ground (an open grave) and the ball drops in anywhere inside it (keep `r` as big as the hole). Naming a rail `cannon` gives it the boom and smoke.

**zones** `{ poly, push:[ax, az], look? }` conveyors, wind, currents, boost pads (felt slows the ball by ~1.2, so a push of 3 is brisk; 1.5-2 carries a resting ball along). With a `look`, the zone is drawn as a carpet that visibly creeps the way it pushes (material flag `flow`).
