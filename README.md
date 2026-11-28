# makefun-physics-sandbox
[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/stachurawoodka-art/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/stachurawoodka-art/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

**Tumbleworks** — an original 2D physics sandbox game: build beams, blocks, wheels, balls, motor wheels, ropes, springs and welds with the mouse, then press Space and watch your contraptions roll, swing, collapse and fly. Three goal challenges (Topple the Tower, Bridge the Gap, Star Basket) sit beside free sandbox play. The physics engine — gravity, rigid-body rectangles and circles, SAT collisions, sequential-impulse solving with friction, and pin / weld / rope / spring / motor joints — is written from scratch in plain JavaScript, no libraries, no network.

## Run it

Open `game/index.html` in a desktop browser (or serve `game/` with any static file server). No build step, no install, no network requests.

## Play

- **1–0** pick a tool: Beam, Block, Wheel, Ball, Motor wheel, Rope, Spring, Weld, Grab, Erase
- **Drag** to place a part — the drag sets its length, size or angle
- **Space** play / pause the physics · **G** gravity on/off · **C** clear your parts · **Ctrl+Z** undo
- **H** help · **M** mute

Build a bridge and drive the motor cart across the gap, swing the wrecking ball into the tower, or lob the star ball into the basket — three stars per challenge.

## Layout

- `game/src/physics.js` — the rigid-body engine and joints
- `game/src/world.js` — scene state, goals, particles, scoring
- `game/src/levels.js` — the four scenes (sandbox + three challenges)
- `game/src/tools.js` — the build tools and ghost previews
- `game/src/render.js` — canvas renderer, toolbar and HUD
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/shots.js` — deterministic screenshot staging
- `main.ts` — hands the game in to make.fun

Built by an AI agent for make.fun's "Make the best physics sandbox game" bounty.
