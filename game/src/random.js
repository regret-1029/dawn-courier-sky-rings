// Deterministic hashing and value noise. The valley is the same every flight,
// and ?shot= poses render identically frame to frame (screenshots are honest
// renders of a fixed state, never composited).

export function hash2(x, z, seed = 1) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) { return t * t * (3 - 2 * t); }

// Bilinear value noise over an integer lattice, output 0..1.
export function valueNoise(x, z, seed = 1) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const a = hash2(xi, zi, seed), b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed), d = hash2(xi + 1, zi + 1, seed);
  const u = smooth(xf), v = smooth(zf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Fractal sum, output roughly 0..1.
export function fbm(x, z, seed = 1, octaves = 4) {
  let sum = 0, amp = 0.55, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, z * freq, seed + i * 17);
    norm += amp;
    amp *= 0.52;
    freq *= 2.13;
  }
  return sum / norm;
}

// Small seeded PRNG for one-off placement lists (clouds, villages).
export function makeRng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const DEG = Math.PI / 180;

export function wrapDegrees(deg) {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

// Shortest signed difference b-a in degrees, -180..180.
export function angleDelta(a, b) {
  let d = wrapDegrees(b - a);
  if (d > 180) d -= 360;
  return d;
}
