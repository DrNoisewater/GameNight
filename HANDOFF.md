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
- **Polish pass (done 2026-12-10):** 4-column lobby, help text on all games (TV setup + phone "?" sheet), consistent eyebrows, turn indicators on TV and phone, offline fonts, poker banner fix. Rules tests in `tests/` (`node --test tests/`, run in CI). Fixed: Sea Battle shot stats, Go Fish leaked fished rank, poker odd-chip order. Still open from the old list:
  - The TV lobby now has 11 cards in a 3-column grid, so it overflows. Switch to 4 columns with smaller cards, or make the grid scroll or page.
  - `help` text exists on the new games only. Add it to all games and show it in the setup panel and on phones.
  - Phone header eyebrows are inconsistent: some say "Game Night · X", some just "X".
  - Real gamepads have not been tested on hardware.
  - Nothing has a turn timer. Consider an optional one for poker and Word Tiles.
  - The Docker image has not been built here because there is no Docker daemon in this environment.
- Browser (Playwright) walk-through tests still live outside the repo.
