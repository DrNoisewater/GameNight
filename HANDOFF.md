# Game Night: handoff notes

## Where things stand

There are 11 finished games, plus Mini Golf (in progress, see below). Each one has been played end to end in a headless browser (TV page plus phone pages), and the rules engines have been unit-simulated:

- Yacht
- Word Tiles
- Word Hunt
- Sea Battle
- Wild Cards
- Go Fish
- Texas Hold'em
- Checkers
- Chinese Checkers
- Chess
- Connect Four

## Architecture (read this first)

- `server.js` is a zero-dependency Node server. It handles rooms, join codes and QR codes, pushes live updates with SSE, and accepts moves as JSON POSTs.
- `games/<id>.js` holds the server-authoritative rules for each game. It exports:
  - `create(seats, options)`
  - `action(state, pid, move)` (must not mutate the previous state)
  - `publicView(state)` (what the TV sees) and `privateView(state, pid)` (what one player sees; this is how hidden hands work)
  - `tick(state, now)`, called when `state.wakeAt` is reached. Computer players and timers use it.
  - metadata: `name`, `blurb`, `help[]`, `minPlayers`, `maxPlayers`, and `setup` (`seatKinds`, `options` with `showIf`, `note` / `notes`)
- Finished games set `view.results = [{id, score, label?, win}]` plus an optional `resultTitle` / `resultNote`. The TV shell shows the game-over card from these.
- `public/js/games/<id>-tv.js` and `<id>-play.js` are the TV and phone renderers. Both export `render(root, view, ctx)`. TV renderers can also export `hotkey`, `onKey`, `canSteer`, `resultsBehind` and `ownResults`.
- Shared modules:
  - `net.js`: `el`, `put`, sounds, countdowns (`data-ends`), `setupPanel`, `playerMap`
  - `board-common.js`, `cards-common.js`, `wordtiles-common.js` and similar
- Local TV seats (keyboard and controllers) move between elements marked `data-nav` using spatial focus.
- New games need to be registered in three places: `GAME_ORDER` in `server.js`, `RENDERERS` (plus the imports) in `public/js/tv.js` and `public/js/play.js`, and `ICONS` in `tv.js`.

## Mini Golf (in progress)

Before touching courses, themes, obstacles or the 3D view, use the project skill `.claude/skills/minigolf-course` (how holes are written, built, checked and photographed).

- **Agreed with the user (2026-12-29):** four themed courses, Haunted Manor, Pirate Cove, Giant's Playroom and Lost Temple, 18 holes each; pick a course, then 9 or 18 holes; up to 4 players; rich 3D on the TV with minimal lag; phones as controllers. Front 9 and back 9 are different areas of one world. One hole per course first, so the look can be judged before the rest is built.
- **Done:** engine, rules, phone putter, keyboard/controller play, scoreboard, builder, and hole 1 of each of the four courses as a preview.
- **Next: the other 68 holes, in batches. The user asked (2026-12-29) to be asked before EACH batch, and for a gentle difficulty curve over each nine, like a real course.** One batch = one theme's nine:
  1. Haunted Manor 2-9 · 2. Pirate Cove front · 3. Giant's Playroom 2-9 · 4. Lost Temple 2-9 · 5-8. the back nines (indoor manor, treasure caves, kitchen, tomb: each needs a second look in its kit).
  - **Curve for every nine** (what `check.js` robots should average against par): 1 warm-up and 2 gentle (about 0.5 under), 3-4 medium (0.2 under), 5 tricky (level), 6 breather that can be aced, 7 hard (0.3 over), 8 the hardest (0.5 over), 9 a show-piece that is fair and exciting (level). Back nines sit about 0.2 higher. Par 2-4, about 27 a nine.
  - **Haunted front nine:** 1 Graveyard Shift (built, par 3) · 2 Pumpkin Patch (par 2, bank round pumpkins) · 3 For Whom the Bell Swings (par 3, swinging chapel bell) · 4 Crooked Mile (par 3, winding path over a low bridge) · 5 Grave Mistake (par 3, two open graves: one tunnel helps, one doesn't) · 6 Full Moon (par 2, moon-shaped bowl that gathers the ball) · 7 Itsy Bitsy (par 4, giant spider with turning legs) · 8 Bog Bridge (par 4, narrow bridge over the swamp, swinging lanterns) · 9 The Front Door (par 3, up the manor steps through a door that opens and shuts).
  - Pirate Cove's Gangplank (robots 3.46, no aces) is too hard for hole 1: move it to 5 and give the course a gentle opener in batch 2.
  - `games/minigolf.js` offers "Front 9" only when every course has 9 holes. Make that per course in batch 1, so a finished nine is playable straight away.
- **The TV page runs in the television's own browser** (user's answer; brand and year not known). So every hole must stay under 60k points (`build.py --stats`), and `stage.js` has a light version of the picture (`LITE`) that TVs get by themselves. `?golf=full` or `?golf=lite` on the TV page's address forces one. It adapts sharpness first, then drops to a steady 30 pictures a second. Not yet tried on the real TV.
- **The user also has a main PC with a GTX 1080 Ti** and asked about using it for the TV. The server can stay in Docker; the PC only has to show the TV page (HDMI, or streamed with Sunshine/Moonlight). A PC gets the full version automatically, up to 4K.
- **Windows app (asked for 2026-12-29, not started):** an app for that PC giving a richer, smoother picture. PC and server are both wired. The PC's picture can only reach the TV through Moonlight (user, 2026-12-29), so Sunshine runs on the PC, no HDMI. Plan put to the user:
  1. *Game Night TV app*: a thin Electron window that opens the server's TV page full screen with the graphics card forced on, finds or remembers the server's address, and starts on the chosen screen. The page comes from the server, so games update with the server and the app itself rarely needs an update. That matters because Windows shows a warning for unsigned installers and electron-updater expects signed updates.
  2. *Ultra look*: a third level next to light and full in `stage.js`, with its own richer build per hole (more scenery, sharper baked light) plus reflections, glow and real shadows from moving things. Never sent to TVs.
  3. *Optional*: the server inside the app, so the PC can host without Docker (`server.js` has no dependencies, so it can run as is).
- **Decisions:** the server simulates the whole shot at once and sends the path, so the TV can't stutter or disagree; aiming uses `POST /live` straight to the TV without touching game state; no swing-the-phone control, because browsers only allow motion sensors on https and the game runs on plain http at home.
- `server.js` gained: `/live`, `GET /api/game/<id>/...` (a game's `data()`), and long caching for files requested with `?v=`. `tv.js` gained optional renderer hooks `live`, `leave`, `onPad`.

## Not done yet

- **Deal Night:** the user's Monopoly Deal clone is to be integrated. The user will provide the code. `dealnight` is already in `GAME_ORDER` and has an icon in `tv.js`.
- **Quiz board:** a Jeopardy-style quiz was requested. The plan was a category grid on the TV, buzzing in on phones, multiple-choice answers so no host is needed, daily doubles, a final-round wager, and an original question bank. Use an original name, not "Jeopardy".
- **Polish pass (done 2026-12-10):** 4-column lobby, help text on all games (TV setup + phone "?" sheet), consistent eyebrows, turn indicators on TV and phone, offline fonts, poker banner fix. Rules tests in `tests/` (`node --test tests/`, run in CI). Fixed: Sea Battle shot stats, Go Fish leaked fished rank, poker odd-chip order. Still open from the old list:
  - Real gamepads have not been tested on hardware.
  - Nothing has a turn timer. Consider an optional one for poker and Word Tiles.
  - The Docker image has not been built here because there is no Docker daemon in this environment.
- Browser (Playwright) walk-through tests still live outside the repo.
