# Liga Kampung — Street Soccer Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/aiao8237e7/best-soccer-game-26/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/aiao8237e7/best-soccer-game-26/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Five-a-side street soccer from Yogyakarta: Merapi FC (red) vs Segara FC
(blue), one 90-minute match (3 real minutes) on a walled kampung pitch,
played with keyboard and mouse in a desktop browser. No network, no build
step — open `game/index.html` from any static server and play.

## How to play

- **WASD / arrows** — move the gold-ringed player (auto-switches to the
  Merapi player nearest the ball)
- **SPACE** — hold to charge a shot, release to shoot (aim up/down with
  W/S); without the ball, SPACE calls for a pass
- **X** — pass to the best-placed teammate
- **Click** — shoot towards the mouse
- **SHIFT** — sprint (drains stamina, shown under the player)
- **P** — pause, **R** — restart, **M** — mute

## What is in the game

- A complete match: kickoff, goals with a crowd celebration, full time
  with a result screen and match stats (shots, possession)
- Passing, pressing, shooting with rising shots, stamina, and a goalkeeper
  who cuts angles, rushes loose balls and parries driven shots
- A living crowd around the pitch that jumps when a goal goes in,
  advertising boards, and synthesized WebAudio (kick thump, whistle,
  crowd cheer) — no audio files
- Two difficulties on the title screen: Amateur and Pro (sharper AI)

## Files

- `game/` — the playable game as static files (`index.html` +
  `src/*.js`, one job per file: config, RNG, audio, input, physics, AI,
  rendering, screens, game loop)
- `game/src/main.js` — also accepts `?shot=title|kickoff|attack|goal|fulltime`
  to stage a scene, and `?demo=1&autostart=1` for AI-vs-AI play
- `screenshots/` — 4 real renders of the game's own code
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand it in locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
