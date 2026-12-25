# Game Night: handoff notes

Short and current. Older notes: search `HANDOFF-HISTORY.md`.

## Where things stand

56 games on one TV page plus phones, live at the user's own server (Docker image from the release workflow on `main`).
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
