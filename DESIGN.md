# Design — Dawn Courier: Sky Rings

## Fantasy

You are the dawn mail pilot for a river valley that wakes up under snowpeaks.
The job is simple to say and satisfying to fly: take off, thread the glowing
delivery rings in order, and land home before the fuel or the light runs out.
Every system exists to make that loop a series of small decisions — throttle
discipline in the climb, bank discipline in the turns, gear and flap timing
on final — rather than a sightseeing ride.

## Flight model (arcade-honest)

- **Energy**: thrust, quadratic drag (gear and flaps add more) and the gravity
  component along the flight path trade height for speed. Dive to gain speed,
  climb to spend it.
- **Lift and stall**: lift factor grows with speed squared; below the stall
  speed (≈52 kt clean, ≈41 kt with flaps) the nose drops, the airframe
  buffets and a warning sounds. Banked turns sink and turn rate follows
  `g·tan(bank)/speed`, so fast wide turns and slow tight turns both feel right.
- **Controls**: bank target ±62° with rate limiting, pitch with trim settle,
  throttle spool, three flap stages, retractable gear, wheel brakes and
  ground steering. Mouse-yoke steering mirrors the keyboard.
- **Weather**: a steady westerly crosswind per route plus position-based
  gusts; shear lift is strongest low near the ridges, worst on the dusk
  Snowpeak route. Fuel burns with throttle; running dry turns you into a
  glider who must still find the field.
- **Ground**: runway, field, water and belly arrivals are judged separately —
  sink rate, bank and gear state decide between a greased landing, damage,
  a ditch or a crash. The debrief grades sink, centreline and damage.

## Scoring

- Ring pass: 420 base + up to 580 for dead-centre accuracy, ×(1 + 0.25 per
  combo step) when rings are chained inside 26 seconds.
- Completion: time bonus against par, fuel-remaining bonus, landing grade
  up to 1,000. Crashes and belly landings end the sortie with what you earned.

## World and look

One deterministic valley (seeded value noise, no assets): a meandering river,
farm patchwork with crop rows, six villages with lit windows and mail towers,
pine forest on a hash lattice, a lake, and a snowpeak rim. The renderer is a
chase-camera projection over a terrain mesh that densifies near the plane and
hazes into the route palette — dawn gold, midday blue, dusk violet — with sun
halo, drifting cloud puffs, far-peak silhouettes, a marked runway with edge
lights, PAPI glidepath lights, windsock, tower beacon and hangars.

The Kestrel K-7 is layered vector art: cream-and-orange livery, spinning
three-blade prop disc, cabin glass, deflecting ailerons/elevator/flaps, gear
spats, red/green nav lights, double-flash strobe and a rising-sun tail mark.
Cockpit view swaps in the nose, glareshield and a lit six-pack panel.

## Instruments

Altitude (ft MSL), speed (kt) and heading (°) are always lit: tapes with
digital readouts and a red stall band, compass ribbon with heading bug,
attitude ball, throttle/fuel bars, gear/flap/brake lamps, AGL, vertical
speed, flight-path marker, next-ring guide arrow with distance and height
delta, and a route minimap with river, rings and home field.

## Sound

All WebAudio synthesis: twin-oscillator prop engine tracking RPM, band-passed
wind tracking airspeed, ring chimes that rise with the combo, stall beeper,
gear clunk, touchdown thud, radio squawk and a delivery fanfare. `M` mutes.

## Structure

One module per job (shell, renderer, aircraft, HUD, physics, world, config,
input, audio, screens, shots, random) so the source outline reads like the
design. Screenshot poses (`?shot=…&seed=1`) freeze real game states through
the same renderer and HUD — the repo screenshots are unedited browser renders.
