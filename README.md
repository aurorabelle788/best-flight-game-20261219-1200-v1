[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/aurorabelle788/best-flight-game-20261219-1200-v1/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/aurorabelle788/best-flight-game-20261219-1200-v1/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Dawnpost Skies

A dawn archipelago mail-runner flight game, built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200).

You fly the little red-and-cream prop plane *Postie* between island airstrips:
take off at first light, thread the glowing mail rings over the harbour town,
deliver the sack to the far island, then bring her home through dusk and land
on the lit runway at night. Fuel burns, airframes bend, and every landing is
graded — grease it or bend it.

## Play

Serve the `game/` folder with any static server and open `index.html`
(`node serve.ts` from the repo root works too). No network, no libraries:
plain canvas 2D with a hand-rolled software-3D heightfield renderer.

## Controls

- **Shift / Ctrl** (or **W / S**) — throttle up / down
- **Arrow keys / A D** — pitch and roll (bank to turn)
- **Mouse** — hold and move to steer, wheel for throttle
- **F** flaps · **G** gear · **B** brake · **C** camera (chase / cockpit)
- **P** pause · **H** help · **R** restart sortie · **M** mute

## Missions

1. **First Light** — take off from Gullwing Strip, climb through the dawn ring.
2. **Harbour Post** — thread three rings over the lit harbour town.
3. **The Far Sack** — deliver mail to Ember Isle and land gently (watch sink rate).
4. **Dusk Run** — refuel, then race the sunset through the canyon gates.
5. **Night Mail** — come home in the dark and land on the runway lights.

Stall too slow, sink too fast, or arrive sideways and the airframe takes
damage; run the tanks dry and you glide. Score rewards smooth rings, gentle
touchdowns and fuel left in the tanks.

## Tech notes

Source is split by job under `game/src/`: `terrain.js` (heightfield islands),
`render-sky.js`, `aircraft.js`, `cockpit.js` (lit gauges), `flight-model.js`,
`missions.js`, `weather.js`, `audio.js` (WebAudio engine/wind), `input.js`,
`hud.js`, `shots.js` (deterministic screenshot scenes) and `main.js`.
