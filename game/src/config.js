// Dawn Courier: Sky Rings — route definitions, palettes and flight constants.
// One clear job: the data every other module reads (no logic beyond lookups).

export const WORLD = {
  runwayHalfWidth: 22,          // metres; runway 36/18 at the origin, heading north
  runwayNorthZ: -820,           // threshold 36 end (far, -Z is north)
  runwaySouthZ: 380,            // threshold 18 end, where every sortie starts
  fieldElevation: 12,           // metres MSL of the flattened airfield
  ceiling: 1150,                // soft service ceiling, metres
  ringRadius: 34,               // metres; generous for a courier prop plane
  gravity: 9.81,
};

export const PLANE = {
  name: 'Kestrel K-7',
  registration: 'DC-07',
  maxThrustAccel: 7.2,          // m/s^2 at full throttle, sea level
  cruiseSpeed: 62,              // m/s (~120 kt)
  maxSpeed: 96,                 // m/s, drag wall
  stallSpeedClean: 27,          // m/s (~52 kt)
  stallSpeedFlaps: 21,
  rotateSpeed: 30,
  gearDrag: 0.55,
  flapLift: 0.34,
  fuelCapacity: 100,            // percent, burned by throttle
  fuelBurnPerSecond: 0.16,      // at full throttle; a sortie is ~8-12 minutes
};

// Each route is a courier loop out of Kestrel Field: take off north, thread the
// glowing mail rings in order, come home and land for the debrief score.
// Ring: [x, y, z] in metres (x east, y up, z south). Palettes drive sky, fog,
// sun and terrain tint so the three routes read as three different hours.
export const ROUTES = [
  {
    id: 'dawn-valley',
    name: '1 · Dawn Valley',
    subtitle: 'First mail over the river farms',
    difficulty: 'Gentle',
    wind: 1.2,                  // m/s crosswind base
    shear: 0.25,                // gust strength 0..1
    fuel: 100,
    parSeconds: 300,
    palette: {
      skyTop: '#2e5f9e', skyMid: '#7fb2dd', horizon: '#ffd9a3', fog: '#f2cf9f',
      sun: '#fff3c4', sunGlow: 'rgba(255,196,96,0.55)', sunAzimuth: 0.62, sunHeight: 0.30,
      cloud: 'rgba(255,244,226,0.92)', cloudShade: 'rgba(214,178,150,0.55)',
      grass: [96, 150, 74], fieldA: [132, 172, 78], fieldB: [196, 168, 84],
      forest: [52, 102, 62], rock: [128, 116, 104], snow: [246, 248, 252],
      water: [64, 140, 176], ambient: 1.0,
    },
    rings: [
      [120, 210, -1500], [520, 260, -2350], [980, 300, -3200],
      [760, 250, -4150], [180, 290, -4700], [-420, 240, -3900],
    ],
  },
  {
    id: 'river-mail',
    name: '2 · River Mail Run',
    subtitle: 'Follow the Sarn river to the lake villages',
    difficulty: 'Breezy',
    wind: 3.4,
    shear: 0.55,
    fuel: 92,
    parSeconds: 390,
    palette: {
      skyTop: '#1f6fb4', skyMid: '#63b6e8', horizon: '#cfeef7', fog: '#c4e2ea',
      sun: '#ffffff', sunGlow: 'rgba(255,244,200,0.45)', sunAzimuth: -0.35, sunHeight: 0.72,
      cloud: 'rgba(255,255,255,0.95)', cloudShade: 'rgba(170,196,220,0.5)',
      grass: [74, 158, 80], fieldA: [116, 186, 84], fieldB: [214, 190, 96],
      forest: [38, 110, 66], rock: [122, 112, 100], snow: [248, 250, 253],
      water: [38, 132, 188], ambient: 1.08,
    },
    rings: [
      [-260, 190, -1400], [-720, 240, -2250], [-560, 320, -3300],
      [60, 280, -4050], [700, 340, -4600], [1250, 300, -3800],
      [1050, 240, -2700], [420, 210, -1750],
    ],
  },
  {
    id: 'snowpeak-courier',
    name: '3 · Snowpeak Courier',
    subtitle: 'Dusk delivery through the high shear pass',
    difficulty: 'Demanding',
    wind: 5.6,
    shear: 1.0,
    fuel: 84,
    parSeconds: 480,
    palette: {
      skyTop: '#2b2a5e', skyMid: '#7a5a9e', horizon: '#ff9e64', fog: '#d99a7a',
      sun: '#ffd9a8', sunGlow: 'rgba(255,140,70,0.6)', sunAzimuth: 0.95, sunHeight: 0.13,
      cloud: 'rgba(255,214,190,0.9)', cloudShade: 'rgba(120,90,140,0.55)',
      grass: [84, 124, 78], fieldA: [110, 140, 76], fieldB: [172, 138, 82],
      forest: [40, 84, 62], rock: [110, 100, 104], snow: [250, 240, 248],
      water: [72, 110, 168], ambient: 0.92,
    },
    rings: [
      [300, 300, -1600], [900, 430, -2500], [1500, 560, -3500],
      [1100, 640, -4600], [300, 580, -5300], [-600, 620, -5000],
      [-1300, 520, -4100], [-1500, 400, -3000], [-900, 300, -2000],
      [-300, 240, -1250],
    ],
  },
];

export const CONTROLS_HELP = [
  ['W / S or Shift / Ctrl', 'Throttle up / down'],
  ['Mouse move (hold button)', 'Steer: bank and pitch'],
  ['A / D or ← / →', 'Bank left / right'],
  ['↑ / ↓', 'Pitch up / down'],
  ['Mouse wheel', 'Throttle'],
  ['F', 'Flaps (3 stages)'],
  ['G', 'Landing gear'],
  ['B (hold)', 'Wheel brakes'],
  ['C', 'Camera: chase / cockpit / wing'],
  ['P or Esc', 'Pause'],
  ['H', 'Help'],
  ['R', 'Restart sortie'],
  ['M', 'Mute sound'],
  ['1 / 2 / 3', 'Pick route on the title screen'],
  ['Enter', 'Take off / confirm'],
];

export function routeByIndex(i) {
  return ROUTES[Math.max(0, Math.min(ROUTES.length - 1, i))];
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
