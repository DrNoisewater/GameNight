# Game Night: handoff notes

## Where things stand

There are 13 working games. Each one has been played end to end in a headless browser (TV page plus phone pages), and the rules engines have been unit-simulated:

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
- Quiz Board (added Dec 2026: category grid on the TV, buzz on phones, four-choice answers, daily doubles, final wager round. Questions live in `data/quiz-bank.txt` (30 categories, 2+ clues per level, 25 finals; one clue per level is picked at random each game; format notes at the top of the file; the server refuses to start if the file is malformed). TV renderers can export `onIntent(source, k, view, ctx)` to claim a button press before focus handling; Quiz Board uses it for controller buzzing. Keyboard and controller seats on the TV have not been tried in a browser yet.)
- Spin & Solve (wheel + word puzzle; original name, puzzle bank in `lib/spinsolve-puzzles.js`)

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

## Game master

- `room.hostId` (server.js `hostOf`) is the one phone allowed to `start`/`lobby`; the TV always can. Until someone claims it, anyone can. You claim it with the join checkbox (`host: true`) or the `host` action; the game master or the TV can hand it over (`{type:'host', target}`) and can remove players.
- On phones, buttons tagged `data-host` (Play again / Back to games in every `*-play.js`) are swapped for a "waiting for the game master" note in `play.js` render. New games should tag theirs the same way.

## Keeping the TV awake, rejoining, colours

- `keepTvAwake()` in `tv.js`: Wake Lock where available; on webOS (inside the TV app) answers `com.webos.service.tvpower/power` screensaver requests with `ack:false`; and a silent looping 64px video (`public/media/keepawake.mp4`; the server now serves byte ranges). Not yet confirmed on the real CX.
- Rejoin: joining with the same name as a phone player who isn't connected gives that seat back (game master included), even mid-game. The TV pause screen shows the QR and table code. Phones guard the Back gesture, and "Leave table" asks first. `/play` and `/tv` now resolve (they used to 404).
- Lobby colours: `paintSides()` in `net.js` sets `--c4-side-*` / `--ck-side-*`, so Connect Four discs and checkers use the players' colours. Chinese Checkers swaps `v.colors` client-side for humans. Chess keeps white and black.

## LG webOS TV app

- `webos/app/` is a small ES5 launcher (`com.gamenight.tv`). It probes the server with an image request (a fetch from a `file://` app would be blocked by CORS), then does `location.replace(server + '/tv.html')`. The server address is saved in localStorage; press OK during the 3-second countdown to change it.
- Rebuild: `cd webos && npx -p @webos-tools/cli ares-package -o ../public/webos app`, then rename the output to `public/webos/gamenight-tv.ipk`, which the server serves at `/webos/gamenight-tv.ipk`.
- `tv.js` maps the webOS Back key (keyCode 461) to pause in a game, and to back elsewhere.
- **Old-TV compatibility build** (the user's main TV is an LG OLED65CX: webOS 5, Chromium 68). `tv.html` and `play.html` test for `?.`/`??` support; browsers without it load `/js/legacy/{tv,play}.js` instead of the ES modules.
  - Built by `tools/build-legacy.sh` (esbuild, target chrome68). It runs in the Dockerfile's first stage and in CI; the output is gitignored.
  - `public/js/legacy/shim.js` polyfills the missing APIs (replaceChildren, flat, ...). It rewrites every stylesheet: `inset`, `min()`/`max()`/`clamp()` (evaluated against the fixed TV viewport), `:focus-visible`, and drops the @font-face variable fonts, which old Chromium spaces wrongly. A small layout pass fakes `aspect-ratio` and flex `gap` with inline sizes and margins.
  - Tested with a real Chromium 68 build (from the Chromium snapshot bucket, revision 561732) driven over CDP: the lobby and all 13 games render, and Spin & Solve plays. Not yet tried on the real TV.
  - New CSS in game renderers is fine as long as it sticks to features the shim handles. Avoid `:is()`/`:where()`/`:has()`, individual `translate:`/`rotate:` properties and container queries, or add them to the shim.

## Notes batch of 2026-12-11 (from the user's game-night notes)

Status of each item. Done in the first batch unless marked "queued".
- Shared: the game list is sent once per connection (`{type:'games'}`), not with every update. The TV gets its update first, update streams have Nagle off, and the TV draws bursts of updates once per frame. That was for "slight lag on the TV".
- Lobby: games are grouped by kind. `GROUPS` and `DEFAULT_CATEGORY` live in server.js, and a game can set `category` itself. Sections show on both the TV and phones, and the TV list scrolls to follow focus.
- iPhone sound: `unlockAudio` in net.js now runs on every tap until audio is running. It plays a silent sample and sets `navigator.audioSession.type = 'playback'`, so the silent switch doesn't mute it.
- Fixes, one helper per game: Yacht (names cut off, clearer list of what's left, dice randomness test), Sea Battle (new fleet placement, TV clipping, cell borders, clearer hit/sink on phone), Wild Cards (card redesign, colour picker keeps the hand visible, direction arrows above the cards), Quiz Board (buzz and answer kept apart, clearer states, slower pace).
- New in batch 1: Word Hunt "Race" scoring (the first to find a word scores; TV columns by word length), Sudoku Race (the TV shows colours, never digits), Pawn Rush (card-driven race home), Life Path (life-journey board). A stand-in Deal Night was built and then taken out (2026-12-11): the user has a finished Monopoly Deal-style game and will supply the code. Don't build any Monopoly Deal-style game.
- Queued, roughly in this order. Each needs an original name and look (no trademarked names):
  - Board: Trouble-style pop-dice race, Candy-style colour-card race, snakes-and-ladders style, Mancala, a property-trading board game, a deduction mystery game (Clue-style), a world-conquest game (Risk-style).
  - Cards: Blackjack, Gin Rummy, Solitaire (solo, or a race), Euchre, a phase-based rummy game (Phase 10-style), BS / Cheat, a memory match game.
  - Words & party: Hangman, 20 Questions, Guess-the-face (Guess Who-style), a stacking word board (Upwords-style).
  - Dice & tiles: Dominoes, Mahjong, a fruit-picking spinner game for kids (Hi Ho! Cherry-O style).
  - Action & skill (3D, three.js would need vendoring for offline use): pool, air hockey, cup pong, darts, a "do the action" reflex game (Bop It-style), tower-pull stacking (Jenga-style), hungry hippos-style marble grab, ice-tapping (Don't Break the Ice-style), a Don't Wake Daddy-style game, a Gooey Louie-style game, a Mouse Trap-style game.
  - After that: a full visual consistency pass over every game, using the screenshots the user sent, and measuring phone-to-TV delay on the real LG TV.

## Not done yet

- **Deal Night:** the user's Monopoly Deal clone is to be integrated. The user will provide the code. `dealnight` is already in `GAME_ORDER` and has an icon in `tv.js`.
- **Modern theme (Dec 2026):** dark midnight-green table, no wood frame, Plus Jakarta Sans for headings and Inter for text, both served from `public/fonts` so the app works offline (the display face sits in `--serif` so every game picks it up), flat amber buttons, dark glass lobby cards. All colours live in `:root` in `theme.css`; boards and pieces keep their own colours.
- **Polish pass:** the first visual pass is done (Dec 2026): richer felt and wood, shared `--panel` glass style used by all games, new buttons and chips, a 4-column TV lobby with icon badges, a 2-column phone game grid (icons now live in `public/js/icons.js`), one header style everywhere (TV and phones show just the game name, no "Game Night ·" prefix), and a quieter "Esc / Start to pause" hint (`.chip.keyhint`). Still open:
  - Sidebars now use `helpBox(ctx.help)` (dark `.ibox-list`; the light setup-panel list from `helpBlock` is `.help-list`) and `statRow()` from `net.js`; TV renderers get the game's `help[]` as `ctx.help`. Chess shows the rules only for its first 10 moves, then the move list takes the space.
- **Polish pass (done 2026-12-10):** 4-column lobby, help text on all games (TV setup + phone "?" sheet), consistent eyebrows, turn indicators on TV and phone, offline fonts, poker banner fix. Rules tests in `tests/` (`node --test tests/`, run in CI). Fixed: Sea Battle shot stats, Go Fish leaked fished rank, poker odd-chip order. Still open from the old list:
  - Real gamepads have not been tested on hardware.
  - Nothing has a turn timer. Consider an optional one for poker and Word Tiles.
  - The Docker image has not been built here because there is no Docker daemon in this environment.
- Browser (Playwright) walk-through tests still live outside the repo.
