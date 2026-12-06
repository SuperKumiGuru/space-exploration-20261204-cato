# Lantern Drift

[![best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/SuperKumiGuru/space-exploration-20261204-cato/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/SuperKumiGuru/space-exploration-20261204-cato/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

*A survey of the Ashveil Reach.* An original top-down space exploration game for the desktop
browser, entered in make.fun's "Make the best space exploration game" bounty.

![Surveying a system](screenshots/1-survey.jpg)

You fly the survey skiff **Moth** out from **Relay Tolla** into a procedurally generated sector
of star systems, asteroid belts, wrecks, nebula veils and paired wormholes. Every first scan
pays data, and the further from home a site is, the more it pays. You only keep that data once
you dock at Tolla to bank it, and the relay leaves when the mission clock runs out.

- **Fuel** is spent on burns and braking. You can refill at Tolla, from salvage, or by
  drifting slowly through a gas giant's haze once you have scanned its scoop lanes.
- **Days** tick down all the time. Ice worlds and living worlds stretch your life support.
- **Hull** takes damage from star coronas and belt rocks. If it breaks, you lose your unbanked data.
- **Discoveries change your next move.** A living or ocean world lifts the chart's fog, a
  wreck's nav log marks a rich site far away, a scanned wormhole can be flown through, and each
  of the three **Lantern shards** points to the next. All three together reveal the Lantern.
- **Endings:** wake the Lantern, get home in time, be left behind, breach your hull, or run
  dry and be stranded.

## Controls

| Input | Action |
| --- | --- |
| W / ↑ | Thrust (Shift to boost) |
| A / D, ← / → | Turn |
| S / ↓ | Retro brake |
| Space / E, or hold right mouse | Scan the locked or nearest site |
| Click a site | Lock it as your target (range, ETA, scan state) |
| Hold left mouse on empty space | Steer toward the pointer and burn |
| Mouse wheel | Zoom |
| C / Tab | Sector chart (time stops; click a site to lock it) |
| Esc / P | Pause · M mute · R new survey |

## Running it

```sh
node serve.ts              # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/game, out/screenshots, out/dossier.json
```

The game is plain static files under `game/` with no build step and no network requests. All
art is drawn on a canvas in code, and all sound is synthesised with Web Audio. `?seed=N` fixes
the sector, and `?shot=survey|chart|title|end&seed=7` stages the scenes in `screenshots/`
(see `shots.json`).

## Layout

- `game/src/world.js`: the rules and the fixed-step simulation
- `galaxy.js`: building the sector
- `ship.js`: the flight model
- `scanner.js`: discoveries and their effects
- `logbook.js`: the survey log
- `fog.js`: the chart's fog
- `audio.js`: the synthesised sound
- `input.js`: keyboard and mouse
- `autopilot.js`: the flier used for the screenshot scenes
- `render/`: the camera, backdrop, bodies, ship sprite, HUD and screens
- `main.ts`: hands the entry in. `vendor/makefun-game.ts` is make.fun's kit library, unchanged.

MIT licensed.
