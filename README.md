# Dawn Courier: Sky Rings

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/regret-1029/dawn-courier-sky-rings/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/regret-1029/dawn-courier-sky-rings/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A complete, original flight game that runs offline in a desktop browser from
static files — no build step, no libraries, no network requests. You fly the
**Kestrel K-7** mail plane out of Kestrel Field at dawn, thread the glowing
delivery rings over the Sarn river valley, and bring her home to runway 36.

![Threading the gold ring over the valley](screenshots/1-rings.jpg)

## The sortie

1. **Take off** north on runway 36 — full throttle, rotate at 58 kt, gear up.
2. **Deliver the mail**: fly through each gold ring in order. Dead-centre
   passes and quick chains score more; the guide arrow, light pillar and
   minimap keep the next ring findable across the valley.
3. **Manage the aeroplane**: throttle trades height for speed, banked turns
   sink, flaps lower the stall speed but add drag, gear must be down to land,
   fuel burns with throttle, and wind shear near the ridges shoves you around.
4. **Land home** on runway 36 — PAPI lights show the glidepath (two white,
   two red), and the debrief grades your sink rate, centreline and damage.

## Three routes, three hours

| Route | Rings | Conditions |
| --- | --- | --- |
| 1 · Dawn Valley | 6 | Gentle crosswind, first light over the farm patchwork |
| 2 · River Mail Run | 8 | Breezy midday, following the Sarn to the lake villages |
| 3 · Snowpeak Courier | 10 | Dusk, strong shear in the high pass, tighter fuel |

## Controls

- **W / S** or **Shift / Ctrl** — throttle · **mouse wheel** also works
- **Hold mouse and move** — steer (bank and pitch like a yoke)
- **A / D** or **← / →** — bank · **↑ / ↓** — pitch
- **F** flaps (3 stages) · **G** landing gear · **B** wheel brakes
- **C** camera (chase / cockpit / high chase) · **P** pause · **H** help
- **R** restart · **M** mute · **1 / 2 / 3** pick route · **Enter** take off

The HUD keeps altitude (ft), speed (kt) and heading (°) lit at all times,
with speed/altitude tapes, a compass ribbon, attitude ball, throttle and
fuel bars, gear/flap lamps, vertical speed, AGL and a route minimap.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server. Screenshots reproduce exactly
with `?shot=rings|takeoff|landing|title&seed=1`.

## How it's built

Pure canvas 2D with a hand-rolled chase-camera 3D projection: a projected
terrain mesh (valley, river, farm fields, villages, pine forest, snowpeaks),
a marked and lit runway, glowing rings, drifting clouds and a layered vector
aircraft with spinning prop, deflecting controls and nav lights. Sound is
synthesised with WebAudio — engine, wind, ring chimes and radio squawks — so
there are no asset files at all. See [DESIGN.md](DESIGN.md) for the flight
model and scoring.

| File | Job |
| --- | --- |
| `game/src/main.js` | Game shell: state machine, loop, scoring, particles |
| `game/src/render.js` | Sky, terrain mesh, runway, rings, villages, clouds |
| `game/src/aircraft.js` | The Kestrel K-7, chase and cockpit views |
| `game/src/hud.js` | Lit instruments: tapes, compass, attitude, minimap |
| `game/src/physics.js` | Flight model: lift, stall, shear, ground handling |
| `game/src/world.js` | Terrain height, river, villages, trees, rings |
| `game/src/config.js` | Routes, palettes, aircraft constants |
| `game/src/input.js` | Keyboard and mouse pilot input |
| `game/src/audio.js` | Synthesised engine, wind and chimes |
| `game/src/screens.js` | Title, help, pause, debrief overlays |
| `game/src/shots.js` | Deterministic screenshot poses |
| `game/src/random.js` | Seeded hashing and value noise |

MIT licensed — see [LICENSE](LICENSE).
