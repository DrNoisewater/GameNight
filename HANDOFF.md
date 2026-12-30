# Game Night: handoff notes

Short and current. Older notes: search `HANDOFF-HISTORY.md`.

## Where things stand

57 games on one TV page plus phones, live at the user's own server (Docker image from the release workflow on `main`).
Every game can be played by 1 player except the party games that need 2 or 3. Main TV: LG OLED65CX (webOS 5, **Chromium 68**).

## How it fits together

- `server.js`: zero-dependency Node server. Rooms, join codes, live updates (SSE), moves as JSON POSTs.
- `games/<id>.js`: the rules. `create(seats, options)`, `action(state, pid, move)` (never changes the old state),
  `tick(state, now)` when `state.wakeAt` is reached, `publicView(state)`, `privateView(state, pid)`, `help[]`, `setup`.
  - `slowTick: true`: the computer's thinking runs on a worker thread (`lib/brain-worker.js`), so it can't hold up the server.
  - `delta(before, after, action)`: for many small steps a second (Doodle Dash strokes): only the new bit goes to the
    other screens over the live lane instead of the whole game. The screen checks `base`/`ver` (see `LivePaper`).
  - Finished games set `view.results = [{id, score, label?, win}]`.
- `public/js/games/<id>-tv.js` / `-play.js`: `render(root, view, ctx)`. Buttons for the game master only carry `data-host`.
- `net.js`: `el`, `put`, **`morph`** (update in place, read its comment before using it), sounds, countdowns (`data-ends`).
- `play.js`: a phone screen inside `.onescreen` gets a column exactly as tall as what can be seen, so nothing scrolls.
- New game: `GAME_ORDER` (+ category) in server.js, `RENDERERS` + imports in tv.js and play.js, an icon in icons.js,
  art in tile-art.js, a voice in sounds.js, a look in game-themes.js.
- Game master: `room.hostId`; TV can always start and end games.

## Mini Golf (being built, hole by hole)

Four 3D courses of 18: Haunted Manor, Pirate Cove, Giant's Playroom, Lost Temple. **Haunted Manor is complete: 18 holes** (par 27 + 27), released 29 December 2026; the
other three have their first hole. Haunted 1-9 use `kits/haunted.py` (graveyard, `scene.mood`), 10-18 `kits/manor_rooms.py` (rooms, `scene.room`).
**Use the project skill `.claude/skills/minigolf-course`**: `references/course-plan.md` plans all 72 holes, `references/batch-recipe.md` says how to build nine.
- **Next: the 51 missing holes, in a new session** (user, 29 December 2026: "we will build everything in a new session"). Start from `main`; the
  repository's default branch is an old one. Ask once at the start whether to run through all batches or still ask before each.
- **Agreed with the user (29 December 2026):** every hole unique, each course its own personality, a gentle difficulty curve
  over each nine, pick a course and 9 or 18 holes, up to 4 players. Built in batches, and **ask before each batch**.
- Order: Haunted Manor (done) · **ask** · Pirate front · Playroom front · Temple front · their back nines. Pirate's Gangplank
  is too hard for hole 1: it moves to 5 and the course gets a gentle opener.
- The setup menu offers front 9, back 9 or 18 only for finished courses; the others play the holes they have.
- The server works out a whole shot at once and sends the path; the TV plays it back by the server's clock. Aiming uses `POST /live`.
- Light is baked into the files with Blender (`tools/golf/`). `stage.js` has a light version (`LITE`) that TVs get by themselves and
  works with WebGL 1 and 2. `?golf=full|lite` and `?webgl=1` on tv.html force one. Under 60k points a hole.
- `node tools/golf/play.js [course] [--tv old] [--webgl1]`: robots play a real game and photograph the TV (`--holes front|back --shots 80 --each 1` for a whole nine). Fine in Chromium 68
  (29 December 2026); not yet tried on the real LG.
- No swing-the-phone control: browsers allow motion sensors only on https, and the game runs on plain http at home.
- **Next idea, Windows app (asked for, not started):** the user's main PC has a GTX 1080 Ti, wired like the server, and its picture
  reaches the TV only through Moonlight (Sunshine on the PC). Plan: a thin Electron window showing the server's TV page full
  screen, an "Ultra" look with its own richer world files, and maybe the server inside it. The server stays in Docker.

## Who is who, and playing alone

- `/` sorts devices by itself: TVs go to `tv.html`, phones and tablets to `play.html`; only a computer gets the choice. A phone that opens
  `tv.html` is sent to `play.html`.
- "Play on your own" (`play.html?solo`, `public/js/solo.js`) opens a private table on that device, no TV and no code. Games whose board is only
  on the TV are listed in `PICTURE` there and show the TV page small, in a frame (tap = full size); `ENGINE` games need the TV page
  running unseen for their physics. **A new game that needs the TV to be played must be added to one of the two lists.**
- Set height by `--vh`, never `100vh`/`100dvh`, in phone screens: with the picture showing there is less room.

## The old TV browser (Chromium 68): what we learned

- It loads `/js/legacy/tv.js`, built by `sh tools/build-legacy.sh` (not in git; the Docker build makes it). `shim.js` there
  adds missing features. Rebuild after every change you want to see on it.
- **Two-position gradient stops** (`red 0 10px`) are unknown to it and the whole background is dropped: 54 backgrounds in about
  45 games were missing. The shim writes them out now. Styles set from JS go through `setProperty` in `el()` for the same reason.
- **Garbled Checkers** was a paint bug: with `#stage` scaled by a transform, whole rows were not painted after a move at
  1920x1080. `fit()` uses `zoom` there instead. Not visible at 1600x900, so test at 1920x1080.
- The shim's layout pass looks only at elements that were just added, reads everything first and writes afterwards. Flex gap =
  the page's own margin + the gap (a side with an `auto` margin is left alone).
- Still avoid: `:is/:where/:has`, container queries, conic-gradient, individual translate/rotate/scale properties.
- Something that starts out zero wide (`scaleX(0)`) may never be painted again. Slide a cover off instead (Mini Golf's power bar).
- Endless animations only on opacity/transform. A pulsing box-shadow repaints the TV forever.
- `prevView` in tv.js is the view last *shown*. Slow TVs skip views; comparing with the last *received* one lost sounds.

## Checking by machine

- `tools/lab.cjs [games] --tv old|new --device iphone|small|ipad|ipadland|ipadsafari`: plays games by itself and reports phone scrolling, cut-off
  text, jumps, ms per TV draw and errors, with screenshots. How to get Chromium 68 is at the top of the file.
- `tools/oldtv-diff.cjs [games]`: same table on the old and a modern browser, lists what sits in a different place.
- `node --test tests/`: rules tests (GitHub runs them too).

## Decisions

- `fitNames()` (net.js) runs after every draw on TV and phones: text set to end in "…" shrinks a little first (down to 70%).
- Bright backdrops get a dark veil on phones only (`VEIL` in game-themes.js) so white text can be read; headings there are white.
- Pop-up messages: one at a time; at the top on phones during a game, so they never cover the main button.
- Phones: everything on one screen, no scrolling during play (user's rule). The end screen may scroll.
- Sound: phones play the player's own taps, the TV plays what happens in the game. When a browser holds sound back, the TV says so.
- Pages with a text box never take it out of the page during an update: that closes the iPad's keyboard.
- Deal Night (card game): the user will supply the code. Don't build a Monopoly Deal-style game.
- `/js/tile-art.js` gives every copy of a drawing its own ids; two copies with the same ids lose their colours when one is hidden.

## Not checked yet

- Nothing from the big pass of 24 December 2026 has been tried on the real LG, a real iPhone or a real iPad. Sounds were measured, not heard.
- By eye not seen: most end screens, Mahjong claims, Chess promotion, Gin Rummy lay-offs, poker showdown, hands of 20+ cards.
- Small targets on small phones: Sea Battle squares (about 25px), Chinese Checkers holes until you tap Zoom in, Stack Words board (about 220px, no zoom).
