# Game Night

A pack of tabletop games you play on your TV. The TV shows the board, and players join with their phones, a keyboard and mouse, or game controllers.

## The games

| Game | Players | Plays like | Computer opponent | Who can play from the TV |
|---|---|---|---|---|
| **Yacht** | 1–8 | Five-dice scorecard game | — | Keyboard, mouse, controller |
| **Word Tiles** | 1–4 | Crossword tile game on a bonus-square board | — | Phones only (racks are secret) |
| **Word Hunt** | 1–8 | Find words in a letter grid against the clock | — | Keyboard (type words) |
| **Sea Battle** | 1–2 | Hidden fleets, call your shots | Easy / Normal / Hard | Phones only (fleets are secret) |
| **Wild Cards** | 1–8 | Match colour or symbol, with action cards | Fills empty seats | Phones only (hands are secret) |
| **Checkers** | 1–2 | American rules, forced captures, kings | Easy / Normal / Hard | Keyboard, mouse, controller |
| **Go Fish** | 1–6 | Ask for ranks and collect books of four | Fills empty seats | Phones only (hands are secret) |
| **Texas Hold'em** | 1–8 | No-limit poker with side pots and rising blinds | Fills empty seats | Phones only (hole cards are secret) |
| **Chinese Checkers** | 1–6 | Race your marbles across the star | Fills the star | Keyboard, mouse, controller |
| **Connect Four** | 1–2 | Drop discs and get four in a row | Easy / Normal / Hard | Keyboard, mouse, controller |
| **Spin & Solve** | 1–6 | Spin a wheel, call letters, solve the hidden phrase | — | Phones only (everyone scans the QR code) |
| **Chess** | 1–2 | Full rules, including castling, en passant and promotion | Easy / Normal / Hard | Keyboard, mouse, controller |
| **Mini Golf** | 1–4 | 3D themed courses with moving traps; your phone is the putter | — | Keyboard, controller |

For a game with secret hands, someone sitting at a separate PC can open `/play` in a browser there. That counts as their own screen.

**Step-by-step setup for Portainer and the LG webOS TV app: see [TV-SETUP.md](TV-SETUP.md).**

## Run it on the home server (Docker / Portainer)

1. Copy `docker-compose.yml` to the server (or point a Portainer stack at this repo).
2. In it, set `PUBLIC_URL` to the address phones will use, for example `http://192.168.1.50:8080`. The QR code on the TV points there.
3. Start it with `docker compose up -d`.

## Automatic releases and updates

- Every push to `main` is checked by GitHub (syntax check + the server must start). If it passes, GitHub builds a new Docker image, publishes it as `ghcr.io/drnoisewater/gamenight:latest`, and creates a release named `v1.0.N`.
- The `watchtower` service in `docker-compose.yml` checks for a new image every 5 minutes, pulls it and restarts Game Night. Nothing to do on the server.
- To check which version is running, open `http://<server>:8080/api/version`.
- To start a new minor/major line, change `VERSION` (e.g. `1.1`). The last number counts up by itself.
- If the server can't pull the image, open the package on GitHub (Packages → gamenight → Package settings) and set its visibility to Public.

There is no `npm install` step, because the server has zero dependencies.

Running without Docker works too: `node server.js` (Node 18+). Use `PORT=9000 node server.js` to change the port.

## Play

| Who | What they open | How they play |
|---|---|---|
| **TV** | `http://<server>:8080` | Shows the lobby, boards and scores (`/tv.html` if your TV isn't recognised) |
| **Phone players** | Scan the QR code on the TV, or open the same address and type the 4-letter code | Their phone is their controller |
| **Anyone, on their own** | The same address, then **Play on your own** | The whole game is on that screen, no TV needed; the computer plays the others |
| **Someone at a separate PC** | `/play.html` in a browser on that PC | Mouse, or the keyboard shortcuts in each game |
| **Keyboard player on the TV machine** | On the TV lobby, click **+ Add a keyboard & mouse player** | Click the board, or use arrows + Enter, with Esc to pause |
| **Controller players** | Plug the controller into the machine showing the TV page, then press **A** in the lobby | D-pad moves, A selects, Start pauses |

Pick a game from the TV or from any phone. Games with choices (difficulty, timer, who's playing) open a setup panel first.

The TV remembers its table code, so refreshing keeps everyone in. Phones reconnect by themselves after a screen lock or a Wi-Fi drop.

## How it's built

- `server.js` handles rooms, join codes and QR codes. It pushes live updates with Server-Sent Events, and players send moves as small JSON POSTs.
- `games/*.js` holds the rules for each game. They run on the server, so nobody can cheat by editing a page. Each game exports:
  - `create(seats, options)`
  - `action(state, player, move)`
  - `publicView` (what the TV sees) and `privateView` (what one player sees), which is how hands and racks stay hidden
  - optionally `tick` for computer players and timers
- `public/js/games/<game>-tv.js` draws the TV view, and `<game>-play.js` draws the phone view.
- Adding a game means three files: rules, TV view and phone view.
- Mini Golf's 3D worlds are built ahead of time with Blender (`tools/golf/`) and shipped as ready-made files in `public/golf/`, so the server and the TV need nothing extra. Any browser with WebGL shows them; televisions get a lighter version by themselves. The how-to for adding holes and themes is `.claude/skills/minigolf-course/`.

## Credits

- The word list comes from SCOWL / hunspell en_US (permissive licence, see `data/LICENSE-SCOWL.txt`). It was filtered to remove abbreviations and slurs.
- 3D drawing uses [three.js](https://threejs.org) (MIT, `public/vendor/three.module.min.js`).
- The QR code encoder in `vendor/qrcode` is from `qrcode-terminal` (Apache-2.0).
