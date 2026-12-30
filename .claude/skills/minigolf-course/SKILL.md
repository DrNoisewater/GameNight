---
name: minigolf-course
description: How to add or change holes, themed courses, obstacles and 3D scenery in Game Night's Mini Golf (haunted, pirate, playroom, temple, and any new theme). Use this whenever the work touches mini golf - designing holes, a new themed level or course, ramps, cannons, tunnels or moving traps, props and lighting, "make the graphics better", par or difficulty tuning, a hole that plays badly, rebuilding .bin/.webp world files, or TV lag in the 3D view - even if the user only names a theme ("let's do the space one next").
---

# Mini golf courses

One hole = one data entry. The same entry drives the ball physics (server), the obstacle motion (TV) and the Blender build (visuals), which is why what players see is exactly what the ball hits. Keep it that way: never fix a look by hand-placing geometry that disagrees with the data, or the ball will bounce off thin air.

```
lib/golf/courses/<course>.js   the holes: surfaces, obstacles, tunnels, decor      -> references/hole-format.md
tools/golf/kits/<course>.py    the look: textures, materials, light, props           -> references/art-kit.md
tools/golf/check.js            test-plays holes, estimates par, finds escapes and stuck balls
tools/golf/build.py            Blender: builds and lights one hole -> public/golf/<course>/<hole>.bin + .webp
tools/golf/build-all.sh        final builds for every hole that changed
tools/golf/look.sh             draft build + one sheet of pictures of a hole
tools/golf/shoot.js            photographs a built hole through the real TV view
tools/golf/play.js             robots play a real game and photograph the TV page (--tv old = the user's LG, Chromium 68)
tools/golf/bench.js            compares how much work a frame is, light and full version, hole by hole
tools/golf/cull.py             leaves out what the camera can never see (used by build.py)
public/js/golf/physics.js      ball + obstacle maths, shared by server, TV and tools
public/js/golf/stage.js        the 3D view: loading, shaders, camera, playback, quality control
public/js/games/minigolf-*.js  TV scoreboard and controls / phone putter;  games/minigolf.js  rules and turns
```

## Set up (once per container)

`pip install --break-system-packages bpy shapely pillow` (Blender as a Python module, ~430 MB, needs the Python version its wheel is built for). Node has no dependencies. The game itself never needs any of this: built files are committed.

## Adding holes to a course

1. **Plan the set on paper first.** Give each hole one idea a player would describe to a friend ("the one with the cannon"). Across nine holes, vary length, direction, trick and set piece; go gentle on holes 1-2, put the showpiece near the end. Offer a risky shortcut on about half of them: it is what makes people cheer.
2. **Write the data** (hole-format.md). Walls build themselves around the joined-up surfaces, so draw overlapping floor pieces and don't write walls by hand.
3. **Run `node tools/golf/check.js <course> [hole] [--svg out.svg]`** and fix what it flags. Aim for robots averaging within ~0.7 of par, under 2% of random shots leaving a dry hole, no shot over ~12 s, and every tunnel reachable but not a guaranteed ace. The SVG shows layout, resting spots and obstacle sweep.
4. **Dress it**: `decor` entries plus whatever `dress()` scatters by itself. Reuse the kit's props; add a new set piece per hole or so.
5. **Draft-build and look**: `python3 -W ignore tools/golf/build.py <course> <hole> --draft`, then `node tools/golf/shoot.js <course> <hole> <outDir> tee over cup card`, and actually view the pictures. The tee view matters most: it is what players stare at.
6. **Final build** with `tools/golf/build-all.sh <course>` (2-6 minutes per hole on 4 cores; run it in the background, one at a time since each uses every core), then commit the files in `public/golf/`.

The setup menu needs no edits: "Front 9", "Back 9" and "All 18" appear by themselves for a course once its 18 holes are built. Until then it plays the holes whose files exist.

**Building a whole nine? Follow `references/batch-recipe.md`**: order of work, how to share it out, the brief for the artists.

## Adding a new theme

1. Copy the shape of an existing course file, add it to `COURSES` in `lib/golf/index.js`. Split 18 holes into two areas (`front`, `back`) that feel like different places in one world, so nine holes still feel complete.
2. Write `tools/golf/kits/<course>.py` following art-kit.md. Settle the light first (sky, key light, ambient, exposure) on one plain hole; props can't rescue bad light.
3. Get one hole looking great and let the user try it on their TV before building the rest.

## Sharing the work out

These jobs split cleanly because each has its own files: one artist per theme (kit file + `decor`), one person on hole layouts and physics, one on phone/scoreboard. Hand an artist `references/art-kit.md` as their brief plus: the layout in words, the mood, a must-have list, and where the camera stands. Layouts, physics and final judgement on the pictures stay with the lead.

## Keeping the TV smooth

The look is rich because the work happens at build time. Hold these lines and it stays smooth on weak boxes:
- No live lights, shadow maps or full-screen effects. Light is baked; soft shadows under balls and obstacles are a few lines of shader; glows are sprites.
- The TV page runs in the television's own browser, so per hole: under 60k points, ~20 draw calls, ~1 MB. `build.py --stats` checks the first two in seconds and names the costliest props; the build leaves out anything the camera can never see (`cull.py`).
- The TV never simulates a shot. The server sends the whole path once and the TV plays it back by the server's clock, so a network hiccup can't make the ball stutter or disagree with an obstacle.
- Phones get no 3D and no ball path. Aiming goes through `/live`, at most one small message in flight, straight to the TV.
- `stage.js` has a light version of the shaders (`LITE`) that TVs, sticks and weak machines get by themselves; `?golf=full` / `?golf=lite` forces one. When frames run slow it lowers sharpness first, then settles on a steady 30 a second, and remembers. Anything new in a shader needs a cheap LITE path.
- The user's TV is an LG CX (Chromium 68), which gets the page through `sh tools/build-legacy.sh`. three.js is the shared r162 in `public/vendor`, the last with WebGL 1. Shaders must also compile there (GLSL 1: loops with constant bounds, no `textureLod`), and picture colours go through `lin()`. After changing `stage.js` or the TV page run `node tools/golf/play.js haunted --tv old`.
- Nothing may be created or compiled mid-shot: shaders are readied behind the loading notice and effects come from a small reused pool.

## Lessons already paid for

- Glowing parts are left out of the light bake, otherwise a lantern's own glass blocks its lamp. Pair every glow with `m.light` (baked) and usually `m.halo` (live).
- Key light must come from behind the player's shoulder. Light from the far side looks great on paper and turns every obstacle into a black shape.
- A tunnel's exit point must be *inside* the walls of the surface it feeds, or the ball drops outside.
- When a tunnel or cannon mouth is raised (coffin, barrel), set the last path point at that mouth's height and just past the wall; the ball then drops onto the green naturally.
- Give tunnels `gain` so a harder putt comes out faster; a fixed exit speed made every entry a hole-in-one.
- Where a ramp meets a higher surface, finish the ramp exactly where the next surface starts: a ledge over 0.05 blocks the ball.
- Water needs land to end well below the waves (kit's `keep` test ~0.5 under the sea level), or the shoreline shows torn triangles. Shore foam and shallows come from the light map's alpha, which build.py writes only when `world()['water']` is set.
- `ISLANDS` and `FINE` in the pirate kit are sized for hole p01; make them per hole (read them from the hole's data) before building p02.
- Obstacles that sweep over resting balls are fine (they get nudged), but a sweep that pins balls against a wall makes long shots; check.js reports it.
- Keep a land square until *all* of it is under water (test its highest corner, see `edge` in temple.py); testing the middle leaves torn banks where the ground is steep.
- When a tunnel's mouth is an opening in the course edge, add a small `gaps` doorway narrower than the catch circle, so the ball doesn't pass through a wall.
- A hidden tunnel with more than 4 path points makes the camera glide ahead and wait at the exit, looking from the last `guide` point towards the cup. Keep that line of sight clear of tall props.
- Check the felt from the tee picture under the course's own light: warm sun pushes a normal green to neon. It should be the calmest thing on screen, with the ball the brightest.
- Read `references/course-plan.md` before designing a hole: the 72 holes, each with a trick used only once, and what makes each set play differently. Ask the user before each batch.
- Each nine follows a difficulty curve (easy start, breather at 6, hardest at 8, fair show-piece at 9); the target numbers are in HANDOFF.md. Run `check.js` on the whole nine and compare the averages against par hole by hole.
