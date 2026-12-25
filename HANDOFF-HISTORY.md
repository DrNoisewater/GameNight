# Game Night: history notes (search this, do not read it whole; current notes are in HANDOFF.md)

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

## Robustness pass (2026-12-20)

- Server: a malformed request path (e.g. `//[`) used to throw outside the handler's try and stop the whole server; bad JSON bodies are now a 400; a removed player's phone gets `gone` at once; idle rooms clear their wake timer and streams; SIGTERM exits at once (Docker stops no longer wait 10 s); the word list loads at start.
- Static files: kept in memory with ETag (reloads are 304s) and gzip for text (three.js 678 KB → 169 KB to the TV). Byte ranges still work for the keep-awake video.
- `room.game.key` is new on every start, including "Play again". Renderers get `ctx.gameKey` (TV and phone), and the TV also has `window.gnTv.gameKey`. Reset module-level UI state on it, not on seats or order.
- Phone renderers redraw through `ctx.rerender()`, never `render(last.app, last.v, last.ctx)`, so a late timer can't paint an old game over the current screen.
- Phones that can't reconnect check whether the table or seat is gone and say so, instead of "Reconnecting…" forever. The TV's 404 check is no longer pushed back by each retry.
- Rules: poker short all-in no longer re-opens raising (`hand.capped`, `legal().canRaise`), bot raise sizing in the big-blind option; Wild Cards can't catch a player who is no longer on one card, `penalty.played` marks a +2/+4 taken at once; Sea Battle shots must be integers.
- Still open: Hard computer opponents block the server while thinking (chess about 2.2 s, checkers and Connect Four about 1.5 s per move); a `worker_threads` search would fix it. No turn timers, so a player who walks away stalls poker, Wild Cards or Go Fish. The 44 games added since the first polish pass were not part of this review.

## Personality, smoothness and rule books (2026-12-16)

From the user's notes of 2026-12-15 (Pool laggy on the TV and hard to aim, every game looks the same green, same sounds everywhere, Manor passages dull, a game dropped after 30 minutes, rules on the TV).
- **Game drops:** Watchtower restarted the server on every release, wiping in-memory rooms mid-game. Now the image carries a pre-update hook (`tools/pre-update.sh` → `GET /api/busy`, localhost only) that makes Watchtower skip the update while anyone is playing; it needs `WATCHTOWER_LIFECYCLE_HOOKS=true` on the watchtower service (in `docker-compose.yml`; **the user must add it to their server's compose file once**). Screens also reopen a closed or silent SSE stream (`connect()` in `net.js`; server sends `event: ping` every 15 s).
- **Themes:** `public/js/game-themes.js` gives each of the 56 games a backdrop, display face, accent and panel tint drawn from the game itself; `applyGameTheme(id)` (called in `tv.js`/`play.js` render) sets CSS variables. New shared variables: `--gold-rgb`, `--on-accent`, `--mint-rgb`, `--shade-rgb`, `--deep`, `--theme-base`, `--frame`. Use them instead of literal colours in game CSS (canvas/SVG attributes can't use them). 13 static display fonts in `public/fonts` (the old-TV shim now keeps single-weight @font-face rules). The TV backdrop is on `#table::before` (own layer; hidden under 3D scenes via `html.a3-live`).
- **Sounds:** `public/js/sounds.js`: a library of synthesized sounds (`sfx.play(name)`) and a voice per game mapping the six classic calls (tick/flip/rattle/boom/splash/chime) to fitting sounds. Pool uses cue/clack/rail/pocket; Manor uses passage/steps.
- **Rule books:** game master (or TV) action `{type:'rules', game}` opens `rulebook.js` on the TV as a two-page booklet in the game's theme; phones' game sheet always opens now (Start, "Show the rules on the TV", read here); the phone "?" sheet shows the same booklet.
- **Manor Mystery:** oak floor, keyhole portals, hidden tunnels; taking a passage lights the tunnel, runs a glow through it and swirls the pawn in.
- **TV smoothness (3D):** smart TVs (UA or old-TV build) always get the low tier, even if they report WebGL 2. Low tier: no MSAA, basic shadows, starts at 80% resolution. A governor in `arcade3d-common.js` lowers resolution / shadow refresh when frames run slow and raises them again. `tv.html?fps=1` shows fps, scale and tier. Phones' live aim can ask the server to echo to other phones (`ctx.live(d, {echo:true})`), so the TV no longer re-posts every aim message (Pool, Darts).
- **Pool phone aim:** relative drag anywhere (grab behind the cue ball to swing the cue), tap a ball to aim at it, magnifier moves to the clearest corner.
- Not verified on the real LG CX: frame rate after these changes, fonts on webOS, the Watchtower hook (needs the compose change).
- **Per-game UI pass (2026-12-16):** boards, cards, pieces and panels redrawn in each game's theme for all card, casino, party, word, board and family games (e.g. Poker burgundy felt and clay chips, Blackjack printed arc, Crazy Eights diner, War stencil, Spoons gingham, Chess walnut, Sea Battle radar). Buttons take a shape per font (`--btn-radius/--btn-font/--btn-track`). Fixes found on the way: Solitaire and Spoons shared the style id `sp-tv-css` (now `sol-tv-css`); Orchard's bird is now 'Raven'. Not seen: most mid-game moments (WAR flash, Black Lady chip, euchre bowers, poker flop, blackjack payout, Pawn Rush BUMP, Spoons loser), most phone views (Life Path, Landlord least checked).
- **3D action games pass (2026-12-16):** all 11 got themed scenes and phone controls (Pool hall wood panelling and brass, Darts brick/cork/chalkboards, Beer Pong party wall, Air Hockey neon grid, Twist & Tap toy stickers + confetti rug, Tumble Tower den, Marble Munchers pond, Ice Breaker snow + igloo, Cheese Chase gingham/blueprint workshop, Grandpa moonlit quilt, Goo Grab slime wall). Per-game CSS overrides of shared `.a3-*` classes must be scoped (`[data-game="<id>"]` or a wrapper class like `gt-ice` in `suspense-common.js`) or they leak into other games. Only extra cheap meshes/canvas textures, no new lights. Not seen on the LG: frame rate, Ice Breaker brightness. Follow-up fixes done: Pool wall props lowered into view, Twist & Tap scores moved left, Grandpa quilt sides plain (box face materials), Ice Breaker softer.
- **Mid-game check (2026-12-16):** seen and fine: War flash, Black Lady, Poker flop, Blackjack payout, Spoons reveal, Life Path and Landlords phones, Conquest TV names. Fixed: Euchre phone hand in a sticky dock (was below the fold), Poker folded seat dims with filter, Pawn Rush computer colour no longer matches a person's, Spoons side seats inside the cloth, Landlords phone header fits, Conquest battle dice above the fold. Still unseen: Euchre bower highlight, Pawn Rush bump animation, Spoons game-over, Life Path/Landlords end screens. Cosmetic left: Landlords TV tokens cover some bottom-row street names.

## Screen jumps pass (2026-12-15)

The user reported the screen moving around (Landlords' right side, menus) and the Connect Four board vanishing between moves on the LG TV.
- Cause on the TV: the old-browser shim (`public/js/legacy/shim.js`) faked aspect-ratio and flex gap one frame late, so every redraw first painted boards with zero-height cells and panels without spacing. It now runs in the MutationObserver callback, before paint.
- Phones: `body.my-turn` used to add top padding, so the screen moved 14px each turn. In a game the padding is now always there (`body.in-game`).
- Per game: status lines and lines that come and go now keep a fixed height (Landlords TV and the games listed by the sweep).
- 20 Questions ("You guess"): any typed guess can be sent (it used to need an exact name from the hidden list); the server matches loosely (a/the, plurals, case).
- `tools/jumps.cjs [game ...]` finds jumps automatically (random taps on phones, reports blocks that move while their content stays the same).

## Graphics and feel overhaul (2026-12-13, in progress on claude/laughing-pascal-vhsaju)

From the user's notes of 2026-12-12: 3D games look rough and their phone controls are confusing; players must see the action on their own phone (TV is for everyone else); Life and other board games move too fast; game master must be able to quit any game; `[object HTMLElement]` text showed in 20 Questions.
- Done (shared): game master ☰ menu on phones in every game (end / restart); `el()`/`put()` flatten nested lists (the `[object …]` bug); live lane `POST /api/rooms/:code/live` + `ctx.live` / `ctx.onLive` for positions and aim (no game-state round trip); 3D kit rewrite in `arcade3d-common.js` (see its header: `look`, `mat`, `tex`, `roundedBox`, `room`, `director`, `tween`/`wait`/`S.queue`, `caption`, `miniCanvas`, `smoother`, `nudgeRow`; two quality tiers, `?gfx=low|high`).
- `tools/shot.cjs <game>` screenshots the TV and phones (about 20 s).
- Rebuilt (all done 2026-12-13): Pool (was Pool Hall), Air Hockey, Beer Pong (was Cup Pong), Darts, Tumble Tower, Marble Munchers, Cheese Chase, Twist & Tap, Ice Breaker, Grandpa's Napping, Goo Grab; paced: Life Path, Landlords, Ladders & Slides, Sweet Trail, Pawn Rush, Orchard Harvest (`view.hold` = ms the TV still needs; phones delay "YOUR TURN" by it). Call Bluff is now Cheat.
- Lobby tiles: illustrated scenes for all 48 games in `public/js/tile-art.js` (+ `KIND` one-liners); `node tools/tile-preview.cjs out.png` renders a contact sheet. No trademarked names: traditional names only where one exists.
- TV renderers can export `resultsDelay` (ms or fn(view)) so the final animation plays before the game-over card.
- Not verified on real hardware: touch gestures, phone sensors (Twist & Tap), frame rate on the LG CX low tier, Chromium 68 rendering of the new SVG tiles.
- Open: Pool has no legal-break rule or called pocket for the 8; Beer Pong slingshot strength may need tuning on real phones; Ice Breaker low tier ice looks greyish.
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
- Built and registered since then (2026-12-11 and 12), each with its own tests in `tests/<id>.test.js`: Solitaire Race, Life Path, Landlords (Monopoly-style), Pop Race, Sweet Trail, Ladders & Slides, Orchard Harvest, Blackjack, Call Bluff (BS), Memory Match, Conquest (Risk-style), Hangman, 20 Questions, Who's That? (Guess Who-style), Stack Words (Upwords-style), Gin Rummy, Ten Steps (Phase 10-style), Euchre, Manor Mystery (Clue-style), Pool Hall, Air Hockey, Darts. Every game can be played by 1 player, against the computer or solo.
- 20 Questions solo defaults to the computer guessing what you think of (3 rounds, like the 90s toy); setup option "Playing alone" can switch to you guessing what the computer picked. The guesser is `lib/twentyq-ai.js`: it weighs every bank thing by how well it fits the answers (a wrong answer slows it but does not rule things out) and asks the question that splits the rest best. Questions: 23 in `lib/twentyq-traits.js` plus 51 in `lib/twentyq-more.js` (yes/sometimes lists, `@Category` = whole category). The phone groups them by topic. In a simulation it finds 100% of bank things with honest answers (about 9 questions) and 99% when 1 answer in 10 is wrong. Things outside the bank stump it; you can type what it was, but it does not learn yet.
- 3D: three.js r162 is vendored at `public/vendor/three.module.min.js`. It is the last version with WebGL 1, which the old LG TV needs. The shared kit is `public/js/games/arcade3d-common.js`, and its header explains how to use it. Turn-based physics runs on the server (`lib/pool-physics.js`); real-time physics runs on the TV. Not yet measured on the real TV: if it is slow, turn off antialias or shadows in `renderer()`.
- Also built (2026-12-12): Mancala, Dominoes, Mahjong, Cup Pong, Twist & Tap (Bop It-style), Tumble Tower (Jenga-style), Marble Munchers (Hippos-style), Ice Breaker, Shh! Grandpa's Napping, Goo Grab, Cheese Chase (Mouse Trap-style). That covers every game on the user's list: 48 in all, with Deal Night still to come from the user's own code.
- Registering a game: add it to `GAME_ORDER` (+ `DEFAULT_CATEGORY` unless the game sets `category`) in server.js, add its imports and `RENDERERS` entries in tv.js and play.js, and add an icon in icons.js.
- Known to fix in the visual pass:
  - Conquest: territory names are small on the TV, and the phone's last-battle dice can fall below the fold.
  - Landlords: a player in jail with less than $50 after the third failed roll stays put.
  - Deal Night: no Not Today! pause unless someone holds one (moot until the user's code arrives).
- After that: a full visual consistency pass over every game on the real TV and phones, and measure phone-to-TV delay on the LG.

## Not done yet

- **Spider Solitaire (2026-12-14):** a mode of Solitaire Race (setup option `game` = spider, `suits` 1/2/4). Same deal for everyone, standard rules, tap a card to pick up its run, tap a column to drop. Setup panel only supports `showIf.maxSeats`, so the options say "(Spider only)" / "(Klondike only)"; a `showIf` on another option's value would be nicer. Not tried on a real phone.

- **UI review of all 56 games (2026-12-14):** every game was screenshotted on TV and phone (start, mid-game, and end where reachable) and polished. Notable fixes: stuck "0" start countdown in Solitaire, Word Hunt and Sudoku Race (re-arm the reveal timer on every render); Spades/Euchre said "tie" when a team won; Fib Finder, Landlords and Solitaire phones had lost the ☰/? buttons (play.js now floats them top right on any screen without a `.bar`); late joiners got "Server error" (now a friendly 400 via `userError`). Not seen end to end: game-over of Air Hockey, Pool, Chinese Checkers, Conquest, Manor Mystery, Hearts, Euchre, Gin Rummy, Spin & Solve, Quiz Board (all use the shared game-over cards, which were checked elsewhere). `tools/shot.cjs` brings phones to the front before shooting (blank shots under load).

- **Added 2026-12-14, 8 new games** (each with tests in `tests/<id>.test.js`): Hearts, Spades (teams, nil, bags, ends at target or when a team sinks to -200), Crazy Eights, War (kids; quick 5-minute default), Spoons (real time; early grab costs a letter), Doodle Dash (draw on phone, 2+ players, words in `data/doodle-words.txt`), Odd One Out (hidden-role word game, bank in `data/oddoneout-words.txt`), Fib Finder (bluffing trivia, 164 facts in `data/fibfinder-bank.txt`, checked by hand). Hearts/Spades share `lib/tricks.js` and `hearts-common.js`. Not yet seen in a browser: Doodle real finger drawing, Hearts play screen, Odd One Out tally/guess/reveal screens, Fib Finder typing screens after its last layout change, Spoons reveal/game-over.

- **Deal Night:** the user's Monopoly Deal clone is to be integrated. The user will provide the code. `dealnight` is already in `GAME_ORDER` and has an icon in `tv.js`.
- **Modern theme (Dec 2026):** dark midnight-green table, no wood frame, Plus Jakarta Sans for headings and Inter for text, both served from `public/fonts` so the app works offline (the display face sits in `--serif` so every game picks it up), flat amber buttons, dark glass lobby cards. All colours live in `:root` in `theme.css`; boards and pieces keep their own colours.
- **Polish pass:** the first visual pass is done (Dec 2026): richer felt and wood, shared `--panel` glass style used by all games, new buttons and chips, a 4-column TV lobby with icon badges, a 2-column phone game grid (icons now live in `public/js/icons.js`), one header style everywhere (TV and phones show just the game name, no "Game Night ·" prefix), and a quieter "Esc / Start to pause" hint (`.chip.keyhint`). Still open:
  - Sidebars now use `helpBox(ctx.help)` (dark `.ibox-list`; the light setup-panel list from `helpBlock` is `.help-list`) and `statRow()` from `net.js`; TV renderers get the game's `help[]` as `ctx.help`. Chess shows the rules only for its first 10 moves, then the move list takes the space.
- **Polish pass (done 2026-12-10):** 4-column lobby, help text on all games (TV setup + phone "?" sheet), consistent eyebrows, turn indicators on TV and phone, offline fonts, poker banner fix. Rules tests in `tests/` (`node --test tests/`, run in CI). Fixed: Sea Battle shot stats, Go Fish leaked fished rank, poker odd-chip order. Still open from the old list:
  - Real gamepads have not been tested on hardware.
  - Nothing has a turn timer. Consider an optional one for poker and Word Tiles.
  - The Docker image has not been built here because there is no Docker daemon in this environment.
- Browser (Playwright) walk-through tests still live outside the repo.
