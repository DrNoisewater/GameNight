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

- **Agreed with the user (2026-12-29):** two themed courses, Haunted Manor and Pirate Cove, 18 holes each; pick a course, then 9 or 18 holes; up to 4 players; rich 3D on the TV with minimal lag; phones as controllers. Front 9 and back 9 are different areas of the same world.
- **Done:** engine, rules, phone putter, keyboard/controller play, scoreboard, builder, and hole 1 of each course as a preview.
- **Next:** the user tries hole 1 on the real TV; then holes 2-9 of both courses, then 10-18 (indoor manor, treasure caves: these need a second look in each kit).
- **Open question:** what device runs the TV page (PC, mini PC, stick, TV browser). The 3D view lowers its own resolution if frames run slow, but this decides how much detail to add.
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
