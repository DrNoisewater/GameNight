# Game Night: handoff notes

## Where things stand

There are 11 working games. Each one has been played end to end in a headless browser (TV page plus phone pages), and the rules engines have been unit-simulated:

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

## Not done yet

- **Deal Night:** the user's Monopoly Deal clone is to be integrated. The user will provide the code. `dealnight` is already in `GAME_ORDER` and has an icon in `tv.js`.
- **Quiz board:** a Jeopardy-style quiz was requested. The plan was a category grid on the TV, buzzing in on phones, multiple-choice answers so no host is needed, daily doubles, a final-round wager, and an original question bank. Use an original name, not "Jeopardy".
- **Done:** polish pass 1 (2026-12-10: lobby, help text, turn indicators, rules tests) and polish pass 2 (2026-12-20: server hardening, tables saved across restarts, mid-game joining, reconnect fixes, per-game fixes). Details are in git history.
- **Still open:**
  - Hard computer opponents block the single-threaded server while they think: chess about 2.2 s per move, checkers and Connect Four about 1.5 s. Every other table waits during that time. A `worker_threads` search would fix this; it is left alone for now because it changes how `tick` works.
  - Nothing has a turn timer. If a player walks away mid-turn in poker, Wild Cards or Go Fish, the game waits for them. Consider an optional timer with an automatic move.
  - Real gamepads have not been tested on hardware.
  - The Docker image has not been built here because there is no Docker daemon in this environment. The new `state` volume and the save on SIGTERM have only been tested with `node server.js`.
  - Browser (Playwright) walk-through tests still live outside the repo.

## Shell contract added in pass 2

- `room.game.key` changes on every start, including "Play again". Renderers get `ctx.gameKey` (TV and phone), and the TV also has `window.gnTv.gameKey`. Use it to reset module-level UI state for each game.
- Phone renderers redraw through `ctx.rerender()`, never `render(last.app, last.v, last.ctx)`. That way a late timer can't paint an old game over the current screen.
- Tables are written to `state/rooms.json` (`STATE_FILE`) on SIGTERM/SIGINT and loaded once at start. A saved game that the current rules can't read is dropped, and the table is kept.
