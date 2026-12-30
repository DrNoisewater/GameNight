# Artist guide: mini golf theme kits

This is the brief to hand to whoever dresses a course (a Sonnet helper works well). Run everything from the repo root; `<shots>` is any scratch folder outside the repo.

We bake gorgeous, light-filled worlds in Blender and show them on a TV browser. You model with Python code, no external assets.

Read first (in this order): `tools/golf/kitlib.py` (your modelling toolkit: Mesh primitives, noise, textures), `tools/golf/kits/haunted.py` (land-based example) `tools/golf/kits/pirate.py` (sea-based example, with water, islands and a dock), `tools/golf/kits/temple.py` (jungle with pools and a waterfall) or `tools/golf/kits/playroom.py` (indoors: a room with windows and no ceiling, toys): all have TEXTURES, MATERIALS, style, world, terrain, PROPS, dress, your course file in `lib/golf/courses/`. Skim the Python after "theme: land, props" in `tools/golf/build.py` only if you need it.

Loop:
  python3 -W ignore tools/golf/build.py <course> <hole> --draft 2>&1 | grep -E "^\[|Error|error|!!|line"      (~15-25 s)
  node tools/golf/shoot.js <course> <hole> <shots> tee over cup card      (~7 s; also custom cameras x,y,z,lx,ly,lz and @seconds for obstacle timing)
Then LOOK at the PNGs with the Read tool. Judge like an art director: strong silhouettes, clear focal points, layered depth (foreground / course / midground set pieces / far skyline), rich but readable, no empty flat areas, nothing that looks like a bare primitive. Plan several props per build; aim for 8-14 build/look rounds in total.

Rules
- Coordinates: x right, y up, -z away from the tee. Ball radius 0.1, lanes ~2.6 wide, course walls 0.3 high, a person would be ~2.5 tall. Props are built around their own origin, standing on y=0, facing +z.
- The player's camera is low (1.5 above the ball, 2.9 behind it, looking along the shot) and also flies over the hole. Tall props must never stand between that camera and the ball: keep anything taller than 0.6 at least 1.5 from the course edge on the near side (behind the tee and along the approach), taller things further out / behind the cup / on the far side of corners. Never put props on the playing surface.
- Obstacles ("movers" in the course file) must match the collision parts given there: same size and position around the origin, small decorative overhang only. They're lit in their resting pose.
- Playing surfaces must stay clearly readable: ball, cup, walls and obstacles need contrast.
- Lamps: `m.light(...)` is baked and free, so use plenty for pools of warm light; add `m.halo(...)` on each visible flame. Materials with glow=True don't cast light by themselves.
- **Budget for the whole hole: 55k points on the TV (60k is the ceiling), at most 16 draw groups** (one per material, so reuse materials and vary tints; aim for 10-12 materials), 5-8 textures of 512 px. The TV page runs in the television's own weak browser, so this is a hard limit, not a hint. A good split: set pieces 20k, scattered scenery and skyline 20k, land 8k, walls and movers 5k.
- `python3 -W ignore tools/golf/build.py <course> <hole> --stats` says in seconds what the hole costs and which props cost most, after leaving out what the camera can never see. Run it often; bake only when it is under budget. Cheap tricks: fewer segments on round things (6 for thin tubes, 10-12 for big ones), texture detail instead of modelled detail, tufts of 2-3 blades, far things as simple shapes, one good clump instead of five thin ones.
- Use tint variation, grime, bevels, slight random tilts, `sway` on foliage/cloth/rope so the wind moves them. Particle kinds available: fireflies, embers, smoke, dust, spray, wisps (via m.emitter(kind, pos, ...) or world()['live']).
- Props are functions `name(m, **options)`, listed in PROPS, reusable across the 9 outdoor holes of this course (and themes to come): give them sensible size/seed/tint options and a one-line docstring. Put general scattering (grass tufts, pebbles, fences, trees...) in `dress(m, ctx)` using ctx.dist/ctx.ground/ctx.free so ANY hole gets a rich world automatically; hole-specific set pieces go in that hole's `decor` list in the course file: {k:'prop', at:[x,z] or [x,y,z], rotY, s, ...options}.
- You own only your kit file and the `decor` list (and mover `look` options) of your course file. Don't change gameplay data, kitlib.py, build.py, stage.js or anything else: if something there limits you or is broken, tell me in the report (small additive helpers belong in your own kit).
- Keep code tidy and commented: it is the reference for future courses. No trademarked characters or logos. Don't commit or push; stop only processes you started. Finish with a draft build in place (I do the final bake).
Report back in under 25 lines: prop list with key options, what the hole looks like, final stats line, anything uncertain or limiting.

## What the first two kits taught us
- **Reuse before modelling.** List the PROPS of the course's kit first; most holes need new `decor` entries, not new props.
- Light is stored per vertex on props, so a large face with few vertices, or one partly buried in another, bakes black or blotchy. Split big faces (see `panel()` in haunted.py) and don't sink corners into walls.
- `world()['live']['exposure']` sets overall brightness; judge it from the tee picture, on a TV across a room, not on a monitor.
- One landmark visible from the tee (the manor, the galleon) does more for a hole than twenty small props. Move it with `decor` so every hole sees it from a new side.
- Foliage and fences eat the vertex budget fastest. If a hole is over, thin those before touching set pieces.

## Signs and symbols

Carvings, flags and emblems use invented or everyday shapes (moons, stars, spirals, skulls, anchors). Never runes or rune-like
zigzags and forks: several are hate symbols, and two zigzags side by side read as one at once.

## Two worked examples of a whole course

- `kits/haunted.py`: outdoors. Each hole names a `scene.mood` (sky, lights, ground, wall look) and counts for `dress()`; one hero landmark per hole.
- `kits/manor_rooms.py`: indoors. Each hole names a `scene.room`, its wallpaper, floor, carpet and what to `hang` on which wall. Walls are one-sided so
  the camera can stand behind them. A saturated carpet under a coloured ambient light turns garish: pick a greyer tint than you want to see.
