# Building a batch of nine: the recipe that worked for Haunted Manor

Work from an up-to-date `main` (the repository's default branch is an old one). About half a day of waiting is baking, so overlap the steps.

1. **Install** Blender as a Python module (SKILL.md, "Set up").
2. **Lead: lay out all nine holes** from `course-plan.md` as data, no scenery. `node tools/golf/check.js <course>` runs them side by side; tune
   until each average is within ~0.7 of par and follows the curve. Movers without a model show as red boxes, so holes can be built and seen at once.
   New physics (a new kind of motion or surface) is the lead's job, and goes in `physics.js` + `build.py` + `hole-format.md` before the artists start.
3. **Artists: two at a time, 4-5 holes each**, one kit file per artist (a course may have two kits: `kit: 'name'` on a hole). The second artist on a
   kit starts when the first is done. Give each the brief below, then per hole: hero piece, colours, moods, movers with their half sizes, where the
   camera must not be blocked.
4. **Lead: look at every sheet.** Typical fixes: too dim for a TV (raise `exposure`), a floor colour that turns garish, symbols (see art-kit.md).
5. **Final bake**: `tools/golf/build-all.sh <course> [hole]`, one at a time, 2-6 minutes a hole, in the background. A `.final` file marks a finished one.
   Commit only holes with a `.final`: the menu offers every hole whose files exist, so a committed draft would go live. Unbuilt holes stay hidden, so
   merging halfway is safe.
6. **Robots**: `sh tools/build-legacy.sh`, then `node tools/golf/play.js <course> --tv old --holes front --shots 80 --each 1 --out <dir>` (about 4 minutes a nine),
   and look at the pictures.
7. Tick the holes in `course-plan.md`, update HANDOFF.md, show the pictures, ask to merge.

If the Docker step of the checks fails with "429 Too Many Requests", it is the registry of the Node base image being busy: re-run the failed job.

## The artists' brief (adapt the names)

> Read `references/art-kit.md`, then `hole-format.md`, then your kit file. Do not commit, push, switch branches or touch files you don't own.
> The holes' gameplay is finished: never change tee, cup, surfaces, rails, zones, walls or movers' position, parts and motion. You add prop functions in your
> kit, `decor` lists, `scene` options and movers' `look`.
>
> **Goal:** someone flicking through the holes can name each one at a glance. Every hole gets ONE hero piece that fills a good part of the tee picture, its own
> colour of light and its own ground recipe. The same general scatter on two holes is a failure.
>
> - Rails marked `hidden` swallow the ball: you model what it goes into and comes out of (`entry`, last `path` point).
> - Big flat faces need `panel()`/subdivision or they bake black. Don't sink corners into other solids.
> - Only front faces are drawn: walls that face into a room never block the camera behind them. The camera stands 2.9 behind the ball and 1.5 above it,
>   looking wherever the player aims, plus an opening fly-over.
> - Give the sky all its colours and a moon or sun, or it shows white.
> - Under 57k points (aim for 35-50k) and at most 16 draw groups, movers included. Reuse materials with tints.
> - `tools/golf/look.sh <course> <hole> <dir> [camera at the hero]` builds a draft and makes one sheet (under a minute); `build.py ... --stats` answers budget
>   questions in seconds. Three or four rounds a hole. Never run a full build. Judge it as seen on a TV across a room.
> - Keep code compact and commented. No product or brand names.
> - Report in under 30 lines: per hole the hero, look and points/draw groups; props added with their options; anything uncertain.
