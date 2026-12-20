// The valley itself: terrain height, the Sarn river, farm patchwork, villages,
// tree placement and clouds. Everything is a pure function of position, so
// physics, rendering and the minimap always agree about the ground.

import { WORLD } from './config.js';
import { clamp, fbm, hash2, lerp, makeRng, valueNoise } from './random.js';

// The river meanders north from the lake beyond the snowpeaks, past the field.
export function riverCenterX(z) {
  return 620 * Math.sin(z * 0.00042 + 0.7) + 260 * Math.sin(z * 0.00113);
}

export function distanceToRiver(x, z) {
  return Math.abs(x - riverCenterX(z));
}

// Flattened apron around the runway so takeoffs and landings have a home.
function airfieldBlend(x, z) {
  const dx = Math.max(0, Math.abs(x) - 130);
  const dz = z < WORLD.runwayNorthZ - 160 ? (WORLD.runwayNorthZ - 160) - z
    : z > WORLD.runwaySouthZ + 160 ? z - (WORLD.runwaySouthZ + 160) : 0;
  const d = Math.hypot(dx, dz);
  return clamp(d / 520, 0, 1);
}

// Terrain height in metres MSL. Rolling farmland in the valley bowl, forested
// foothills, then ridged snowpeaks closing the horizon on every side.
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z + 900);
  const bowl = clamp((r - 1750) / 2800, 0, 1);            // 0 in the bowl, 1 at the rim
  const rolling = fbm(x * 0.00045, z * 0.00045, 3, 4);    // broad hills
  const detail = fbm(x * 0.0022, z * 0.0022, 9, 3);       // field-scale bumps
  const ridgeRaw = 1 - Math.abs(2 * fbm(x * 0.00028, z * 0.00028, 21, 4) - 1);
  const ridge = ridgeRaw * ridgeRaw * ridgeRaw;
  let h = 14 + rolling * 68 + detail * 16;
  h += bowl * bowl * (170 + ridge * 560);
  // Carve the river channel where the valley is low.
  const rd = distanceToRiver(x, z);
  if (rd < 150 && bowl < 0.55) {
    const carve = clamp(1 - rd / 150, 0, 1);
    h = lerp(h, 6 + detail * 3, carve * carve * 0.92);
  }
  // The lake at the far north end of the valley.
  const lakeD = Math.hypot(x - riverCenterX(-6400), z + 6600);
  if (lakeD < 900) h = lerp(h, 4, clamp(1 - lakeD / 900, 0, 1) * 0.9);
  const blend = airfieldBlend(x, z);
  h = lerp(WORLD.fieldElevation, h, blend * blend * (3 - 2 * blend));
  // Approach corridor south of runway 36: low fields under the glidepath so
  // the threshold and PAPI lights stay in sight all the way down final.
  if (z > WORLD.runwaySouthZ && z < 2500) {
    const lateral = clamp((Math.abs(x) - 150) / 300, 0, 1);
    const along = clamp((2500 - z) / 700, 0, 1);
    const corridorFloor = WORLD.fieldElevation + (z - WORLD.runwaySouthZ) * 0.011;
    h = lerp(h, Math.min(h, corridorFloor + detail * 6), (1 - lateral) * along);
  }
  return h;
}

export function isOnRunway(x, z) {
  return Math.abs(x) <= WORLD.runwayHalfWidth + 4
    && z >= WORLD.runwayNorthZ && z <= WORLD.runwaySouthZ;
}

export function isWater(x, z) {
  return terrainHeight(x, z) < 9 && (distanceToRiver(x, z) < 52 || z < -5800);
}

// Surface classification for colouring one terrain quad. Returns an [r,g,b]
// from the route palette, shaded by slope and height, hazed by distance.
export function terrainColour(x, z, h, slope, palette, fogAmount) {
  let c;
  const rd = distanceToRiver(x, z);
  if (h < 9 && (rd < 54 || z < -5800)) {
    c = palette.water.slice();
    const sparkle = valueNoise(x * 0.05, z * 0.05, 31);
    if (sparkle > 0.82) c = c.map((v) => Math.min(255, v + 46));
  } else if (h > 430 + valueNoise(x * 0.001, z * 0.001, 41) * 90) {
    c = palette.snow.slice();
  } else if (h > 250 || slope > 0.62) {
    const t = clamp((h - 250) / 220, 0, 1);
    c = palette.rock.map((v, i) => lerp(v, palette.snow[i], t * 0.55));
  } else if (h > 120 || slope > 0.34) {
    c = palette.forest.slice();
    const n = valueNoise(x * 0.01, z * 0.01, 53);
    c = c.map((v) => v * (0.82 + n * 0.4));
  } else {
    // Farm patchwork: 220 m fields, each with its own crop colour and rows.
    const fu = x * 0.8 + z * 0.6, fv = -x * 0.6 + z * 0.8;
    const cellX = Math.floor(fu / 165), cellZ = Math.floor(fv / 165);
    const pick = hash2(cellX, cellZ, 77);
    if (pick < 0.42) c = palette.fieldA.slice();
    else if (pick < 0.72) c = palette.fieldB.slice();
    else if (pick < 0.88) c = palette.grass.slice();
    else c = palette.forest.slice();
    const rows = 0.965 + 0.045 * Math.sin((x + z) * 0.55);
    const n = 0.9 + valueNoise(x * 0.008, z * 0.008, 61) * 0.22;
    c = c.map((v) => v * rows * n);
    if (rd < 92) c = c.map((v, i) => lerp(v, [196, 178, 128][i], 0.45)); // sandy bank
    if (Math.abs(x) < 300 && z > -1250 && z < 750) c = palette.grass.map((v) => v * 1.02); // mown airfield
  }
  const shade = clamp(1.06 - slope * 0.55, 0.55, 1.12) * palette.ambient;
  const fog = parseHex(palette.fog);
  const out = c.map((v, i) => clamp(Math.round(lerp(v * shade, fog[i], fogAmount)), 0, 255));
  return `rgb(${out[0]},${out[1]},${out[2]})`;
}

const hexCache = new Map();
export function parseHex(hex) {
  if (!hexCache.has(hex)) {
    hexCache.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  }
  return hexCache.get(hex);
}

// Villages: fixed hamlets of gabled houses with lit windows at dusk. Each house
// is an axis-aligned box the renderer projects; roofs get the accent colour.
export const VILLAGES = [
  { x: 420, z: -1250, name: 'Millbrook', houses: 14 },
  { x: -560, z: -2100, name: 'Sarnford', houses: 18 },
  { x: 900, z: -3300, name: 'High Pasture', houses: 10 },
  { x: -240, z: -4300, name: 'Lakehead', houses: 16 },
  { x: 1500, z: -1900, name: 'Eastfold', houses: 9 },
  { x: -1350, z: -3400, name: 'Pine Hollow', houses: 11 },
];

export function buildHouses() {
  const houses = [];
  const rng = makeRng(20261220);
  for (const v of VILLAGES) {
    for (let i = 0; i < v.houses; i++) {
      const a = rng() * Math.PI * 2;
      const d = 24 + rng() * 150;
      const x = v.x + Math.cos(a) * d;
      const z = v.z + Math.sin(a) * d;
      houses.push({
        x, z, y: terrainHeight(x, z),
        w: 11 + rng() * 9, d: 13 + rng() * 10, h: 7 + rng() * 6,
        roof: ['#a8432f', '#7a4a35', '#54606e', '#8c5a2e'][Math.floor(rng() * 4)],
        wall: ['#e8dcc4', '#dcc7a8', '#cdbb9e', '#e2d4bd'][Math.floor(rng() * 4)],
        lit: rng() > 0.35,
      });
    }
    // One church / mail tower per village: the landmark you navigate by.
    houses.push({
      x: v.x, z: v.z, y: terrainHeight(v.x, v.z),
      w: 12, d: 12, h: 34, roof: '#3e5a74', wall: '#efe6d2', lit: true, tower: true,
    });
  }
  return houses;
}

// Trees live on a 85 m lattice; a hash decides which cells grow a pine, so the
// forest is stable without storing thousands of objects.
export function treeAt(cellX, cellZ) {
  const roll = hash2(cellX, cellZ, 101);
  if (roll > 0.42) return null;
  const x = cellX * 85 + hash2(cellX, cellZ, 102) * 60;
  const z = cellZ * 85 + hash2(cellX, cellZ, 103) * 60;
  const y = terrainHeight(x, z);
  if (y < 12 || y > 330) return null;
  if (distanceToRiver(x, z) < 70) return null;
  if (Math.abs(x) < 190 && z > WORLD.runwayNorthZ - 240 && z < WORLD.runwaySouthZ + 240) return null;
  return { x, y, z, h: 13 + hash2(cellX, cellZ, 104) * 13, tone: hash2(cellX, cellZ, 105) };
}

// Clouds: soft billboard puffs drifting slowly east, denser near the peaks.
export function buildClouds() {
  const rng = makeRng(777);
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: (rng() - 0.5) * 13000,
      y: 780 + rng() * 480,
      z: -7000 + rng() * 9500,
      r: 130 + rng() * 260,
      puffs: 4 + Math.floor(rng() * 4),
      seed: Math.floor(rng() * 100000),
    });
  }
  return clouds;
}

// Turn a route's ring list into objects with a facing direction (the direction
// of travel from the previous point), which the pass test and renderer share.
export function buildRings(route) {
  let prev = [0, 120, WORLD.runwaySouthZ];
  return route.rings.map(([x, y, z], i) => {
    const dx = x - prev[0], dy = y - prev[1], dz = z - prev[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const ring = {
      index: i, x, y, z,
      dirX: dx / len, dirY: dy / len, dirZ: dz / len,
      state: 'waiting', // waiting | next | passed | missed-flash handled by timer
      accuracy: 0,
    };
    prev = [x, y, z];
    return ring;
  });
}
