// Chase-camera 3D renderer on plain canvas: gradient sky and sun, a projected
// terrain mesh (valley, river, farm patchwork, snowpeaks), the runway with its
// markings and lights, glowing mail rings, villages, pines and drifting clouds.
// No libraries, no images — every pixel is drawn from the world functions.

import { WORLD } from './config.js';
import { clamp, DEG, hash2, lerp } from './random.js';
import { terrainColour, terrainHeight, treeAt } from './world.js';

// Camera basis from the plane: yaw follows heading, pitch follows loosely so
// the horizon breathes instead of locking, roll is applied to the whole scene.
export function makeCamera(plane, mode, width, height) {
  const yaw = plane.heading * DEG;
  const fwd = { x: Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: Math.cos(yaw), z: Math.sin(yaw) };
  let back = 27, up = 8.2, pitchDeg = plane.pitch * 0.42 - 2.5;
  if (mode === 'cockpit') { back = -2.5; up = 2.6; pitchDeg = plane.pitch * 0.92 - 1; }
  if (mode === 'high') { back = 44; up = 17; pitchDeg = plane.pitch * 0.3 - 7; }
  const cam = {
    x: plane.x - fwd.x * back,
    y: plane.y + up,
    z: plane.z - fwd.z * back,
    fwd, right,
    pitch: pitchDeg * DEG,
    focal: height * 0.98,
    cx: width / 2, cy: height / 2,
    roll: plane.bank * DEG * (mode === 'cockpit' ? 0.92 : 0.58),
  };
  cam.project = (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const camX = dx * right.x + dz * right.z;
    const camZ = dx * fwd.x + dz * fwd.z;
    const cosP = Math.cos(cam.pitch), sinP = Math.sin(cam.pitch);
    const z2 = camZ * cosP + dy * sinP;
    if (z2 < 1.6) return null;
    const y2 = dy * cosP - camZ * sinP;
    return {
      x: cam.cx + (camX / z2) * cam.focal,
      y: cam.cy - (y2 / z2) * cam.focal,
      depth: z2,
      scale: cam.focal / z2,
    };
  };
  return cam;
}

// Camera-space point (before perspective divide) for near-plane clipping, so
// the runway under the camera still draws instead of vanishing whole.
function camSpace(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const camX = dx * cam.right.x + dz * cam.right.z;
  const camZ = dx * cam.fwd.x + dz * cam.fwd.z;
  const cosP = Math.cos(cam.pitch), sinP = Math.sin(cam.pitch);
  return { x: camX, y: dy * cosP - camZ * sinP, z: camZ * cosP + dy * sinP };
}
function screenPoint(cam, p) {
  return { x: cam.cx + (p.x / p.z) * cam.focal, y: cam.cy - (p.y / p.z) * cam.focal, depth: p.z, scale: cam.focal / p.z };
}
function clipNear(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    if (a.z >= 2) out.push(a);
    if ((a.z >= 2) !== (b.z >= 2)) {
      const t = (2 - a.z) / (b.z - a.z);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 2 });
    }
  }
  return out;
}
function fillWorldPoly(ctx, cam, worldPts, fill) {
  const clipped = clipNear(worldPts.map(([x, y, z]) => camSpace(cam, x, y, z)));
  if (clipped.length >= 3) poly(ctx, clipped.map((p) => screenPoint(cam, p)), fill);
}
function drawWorldLine(ctx, cam, x1, y1, z1, x2, y2, z2, colour, widthM) {
  let a = camSpace(cam, x1, y1, z1), b = camSpace(cam, x2, y2, z2);
  if (a.z < 2 && b.z < 2) return;
  if (a.z < 2 || b.z < 2) {
    const t = (2 - a.z) / (b.z - a.z);
    const mid = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 2 };
    if (a.z < 2) a = mid; else b = mid;
  }
  const p1 = screenPoint(cam, a), p2 = screenPoint(cam, b);
  ctx.strokeStyle = colour;
  ctx.lineWidth = clamp(((p1.scale + p2.scale) / 2) * widthM, 1, 30);
  ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, cam, plane, palette, width, height) {
  const grad = ctx.createLinearGradient(0, -height * 0.4, 0, height * 0.72);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(1, palette.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(-width * 0.35, -height * 0.45, width * 1.7, height * 1.25);

  // Sun disc with a soft halo, placed by azimuth relative to the nose.
  const sunBearing = palette.sunAzimuth; // radians east of north, fixed per route
  const rel = Math.atan2(Math.sin(sunBearing - plane.heading * DEG), Math.cos(sunBearing - plane.heading * DEG));
  if (Math.abs(rel) < 1.25) {
    const sx = cam.cx + Math.tan(rel) * cam.focal;
    const horizonY = cam.cy + Math.tan(cam.pitch) * cam.focal;
    const sy = horizonY - Math.tan(palette.sunHeight) * cam.focal;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, height * 0.42);
    glow.addColorStop(0, palette.sunGlow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - height * 0.42, sy - height * 0.42, height * 0.84, height * 0.84);
    ctx.beginPath();
    ctx.arc(sx, sy, height * 0.035, 0, Math.PI * 2);
    ctx.fillStyle = palette.sun;
    ctx.fill();
  }
  // Distant birds, a courier's company.
  ctx.strokeStyle = 'rgba(40,50,70,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const bx = width * (0.18 + i * 0.045) + Math.sin(performance.now() * 0.0002 + i) * 8;
    const by = height * (0.16 + (i % 3) * 0.03);
    const flap = Math.sin(performance.now() * 0.006 + i * 1.7) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - 7, by + flap);
    ctx.quadraticCurveTo(bx, by - 3, bx, by);
    ctx.quadraticCurveTo(bx, by - 3, bx + 7, by + flap);
    ctx.stroke();
  }
}

// Far snowpeak silhouette behind the terrain mesh, so the horizon always has
// a recognisable mountain rim even where the mesh fades into haze.
function drawFarPeaks(ctx, cam, plane, palette) {
  const points = [];
  for (let i = 0; i <= 56; i++) {
    const bearing = plane.heading * DEG + (i / 56 - 0.5) * 2.1;
    const x = plane.x + Math.sin(bearing) * 6800;
    const z = plane.z - Math.cos(bearing) * 6800;
    const h = Math.max(terrainHeight(x, z), 260 + hash2(i, 7, 5) * 420);
    const p = cam.project(x, h, z);
    if (p) points.push(p);
  }
  if (points.length < 3) return;
  const horizonY = cam.cy + Math.tan(cam.pitch) * cam.focal + 26;
  ctx.beginPath();
  ctx.moveTo(points[0].x, horizonY);
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.lineTo(points[points.length - 1].x, horizonY);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, cam.cy - 190, 0, horizonY);
  grad.addColorStop(0, palette.fog);
  grad.addColorStop(0.45, '#7490b4');
  grad.addColorStop(1, palette.fog);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.globalAlpha = 1;
}

const ROW_DISTANCES = [9, 15, 23, 34, 50, 72, 102, 142, 196, 268, 362, 484, 642, 848, 1115, 1460, 1900, 2460, 3170, 4080, 5250, 6750];
const COLS = 45;

function drawTerrain(ctx, cam, palette) {
  const rows = ROW_DISTANCES.map((d) => {
    const halfWidth = d * 1.28 + 30;
    const verts = [];
    for (let c = 0; c <= COLS; c++) {
      const lat = (c / COLS - 0.5) * 2 * halfWidth;
      const x = cam.x + cam.fwd.x * d + cam.right.x * lat;
      const z = cam.z + cam.fwd.z * d + cam.right.z * lat;
      const y = terrainHeight(x, z);
      verts.push({ x, y, z, p: cam.project(x, y, z) });
    }
    return { d, verts };
  });
  for (let r = rows.length - 2; r >= 0; r--) {
    const near = rows[r], far = rows[r + 1];
    const fog = clamp((near.d - 1500) / 5600, 0, 0.74);
    for (let c = 0; c < COLS; c++) {
      const a = near.verts[c], b = near.verts[c + 1], d2 = far.verts[c + 1], e = far.verts[c];
      if (!a.p || !b.p || !d2.p || !e.p) continue;
      const midX = (a.x + d2.x) / 2, midZ = (a.z + d2.z) / 2;
      const midY = (a.y + b.y + d2.y + e.y) / 4;
      const span = Math.max(12, far.d - near.d);
      const slope = clamp(Math.abs(e.y - a.y) / span + Math.abs(b.y - a.y) / span, 0, 1.4);
      poly(ctx, [a.p, b.p, d2.p, e.p], terrainColour(midX, midZ, midY, slope, palette, fog));
    }
  }
}

function drawRunway(ctx, cam, plane, palette, time) {
  const y = WORLD.fieldElevation + 0.35;
  const hw = WORLD.runwayHalfWidth;
  fillWorldPoly(ctx, cam, [
    [-hw, y, WORLD.runwaySouthZ], [hw, y, WORLD.runwaySouthZ],
    [hw, y, WORLD.runwayNorthZ], [-hw, y, WORLD.runwayNorthZ],
  ], '#3c4149');
  for (let i = 1; i < 4; i++) {
    const x = -hw + (i * hw * 2) / 4;
    drawWorldLine(ctx, cam, x, y + 0.05, WORLD.runwaySouthZ, x, y + 0.05, WORLD.runwayNorthZ, 'rgba(255,255,255,0.05)', 2);
  }
  const line = (x1, z1, x2, z2, colour, widthM) =>
    drawWorldLine(ctx, cam, x1, y + 0.1, z1, x2, y + 0.1, z2, colour, widthM);
  line(-hw + 1.2, WORLD.runwaySouthZ, -hw + 1.2, WORLD.runwayNorthZ, 'rgba(245,248,250,0.92)', 0.8);
  line(hw - 1.2, WORLD.runwaySouthZ, hw - 1.2, WORLD.runwayNorthZ, 'rgba(245,248,250,0.92)', 0.8);
  // Centreline dashes, threshold piano keys and touchdown-zone bars.
  for (let z = WORLD.runwaySouthZ - 40; z > WORLD.runwayNorthZ + 30; z -= 72) {
    line(0, z, 0, z - 36, 'rgba(250,252,255,0.95)', 1.1);
  }
  for (const endZ of [WORLD.runwayNorthZ + 14, WORLD.runwaySouthZ - 14]) {
    for (let i = 0; i < 6; i++) {
      const x = -15 + i * 6;
      line(x, endZ, x, endZ + (endZ < 0 ? 34 : -34), 'rgba(250,252,255,0.95)', 2.2);
    }
  }
  for (const dz of [-560, -500, 120, 180]) {
    line(-8, dz, -8, dz - 26, 'rgba(250,252,255,0.85)', 2.6);
    line(8, dz, 8, dz - 26, 'rgba(250,252,255,0.85)', 2.6);
  }
  // Runway numbers, readable on approach.
  for (const [label, z, flip] of [['36', WORLD.runwaySouthZ - 78, false], ['18', WORLD.runwayNorthZ + 78, true]]) {
    const p = cam.project(0, y + 0.2, z);
    if (p && p.depth < 1500) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(flip ? Math.PI : 0);
      ctx.font = `700 ${clamp(p.scale * 17, 6, 92)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(250,252,255,0.92)';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
  }
  // Edge lights and PAPI glidepath lights, lit like a real field at dawn.
  for (let z = WORLD.runwaySouthZ; z >= WORLD.runwayNorthZ; z -= 100) {
    for (const x of [-hw - 3, hw + 3]) {
      const p = cam.project(x, y + 1, z);
      if (!p || p.depth > 2600) continue;
      const r = clamp(p.scale * 1.5, 1.2, 6);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      glow.addColorStop(0, 'rgba(255,214,120,0.95)');
      glow.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI: two white, two red when on the glidepath to runway 36.
  const glide = plane.y - WORLD.fieldElevation;
  const distToThreshold = Math.max(1, plane.z - 80);
  const angle = Math.atan2(glide, distToThreshold) / DEG;
  for (let i = 0; i < 4; i++) {
    const p = cam.project(-hw - 12 - i * 5, y + 1.4, 80);
    if (!p) continue;
    const white = angle > 2.2 + i * 0.55;
    ctx.fillStyle = white ? '#ffffff' : '#ff4a3d';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.7, 1.6, 7), 0, Math.PI * 2); ctx.fill();
  }
  drawAirfieldBuildings(ctx, cam, time, palette);
}

function box(ctx, cam, x, y, z, w, h, d, wall, roof) {
  const c = [
    [x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2],
  ];
  const base = c.map(([cx, cz]) => cam.project(cx, y, cz));
  const top = c.map(([cx, cz]) => cam.project(cx, y + h, cz));
  if (base.some((p) => !p) || top.some((p) => !p)) return;
  const shades = [0.78, 0.92, 1, 0.86];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(ctx, [base[i], base[j], top[j], top[i]], shadeHex(wall, shades[i]));
  }
  const ridgeY = y + h + Math.min(w, d) * 0.42;
  const r1 = cam.project(x, ridgeY, z - d / 2);
  const r2 = cam.project(x, ridgeY, z + d / 2);
  if (r1 && r2) {
    poly(ctx, [top[0], top[1], r1], shadeHex(roof, 0.8));
    poly(ctx, [top[3], r2, top[2]], shadeHex(roof, 1.05));
    poly(ctx, [top[0], r1, r2, top[3]], shadeHex(roof, 0.94));
    poly(ctx, [top[1], top[2], r2, r1], shadeHex(roof, 1.12));
  }
}

export function shadeHex(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((n & 255) * factor), 0, 255);
  return `rgb(${r},${g},${b})`;
}

function drawAirfieldBuildings(ctx, cam, time) {
  const y = WORLD.fieldElevation;
  box(ctx, cam, 128, y, -60, 54, 15, 34, '#b9c2c9', '#5d6d7a');       // hangar
  box(ctx, cam, 124, y, 70, 40, 11, 26, '#cfc4ae', '#8c5a2e');        // mail shed
  box(ctx, cam, -128, y, -430, 20, 30, 20, '#efe6d2', '#3e5a74');     // tower
  box(ctx, cam, -118, y, -300, 34, 9, 22, '#e2d4bd', '#a8432f');      // terminal hut
  // Rotating beacon on the tower.
  const beacon = cam.project(-128, y + 38, -430);
  if (beacon) {
    const sweep = Math.sin(time * 2.4);
    ctx.strokeStyle = `rgba(120,255,170,${0.35 + Math.abs(sweep) * 0.5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(beacon.x, beacon.y);
    ctx.lineTo(beacon.x + sweep * 44, beacon.y - 4);
    ctx.stroke();
    ctx.fillStyle = '#b6ffd2';
    ctx.beginPath(); ctx.arc(beacon.x, beacon.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Windsock, streaming with the crosswind.
  const poleBase = cam.project(46, y, -420);
  const poleTop = cam.project(46, y + 13, -420);
  if (poleBase && poleTop) {
    ctx.strokeStyle = '#e8edf2';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(poleBase.x, poleBase.y); ctx.lineTo(poleTop.x, poleTop.y); ctx.stroke();
    const flutter = Math.sin(time * 7) * 3;
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath();
    ctx.moveTo(poleTop.x, poleTop.y);
    ctx.lineTo(poleTop.x + clamp(poleTop.scale * 11, 8, 44), poleTop.y + 4 + flutter);
    ctx.lineTo(poleTop.x, poleTop.y + clamp(poleTop.scale * 3, 3, 12));
    ctx.closePath(); ctx.fill();
  }
}

function drawVillagesAndTrees(ctx, cam, plane, houses, palette, time) {
  const items = [];
  for (const house of houses) {
    const d = Math.hypot(house.x - plane.x, house.z - plane.z);
    if (d < 3400) items.push({ kind: 'house', d, house });
  }
  const cell = 85;
  const range = 21;
  const cx = Math.floor(plane.x / cell), cz = Math.floor(plane.z / cell);
  for (let i = -range; i <= range; i++) {
    for (let j = -range; j <= range; j++) {
      const tree = treeAt(cx + i, cz + j);
      if (!tree) continue;
      const d = Math.hypot(tree.x - plane.x, tree.z - plane.z);
      if (d < 1900) items.push({ kind: 'tree', d, tree });
    }
  }
  items.sort((a, b) => b.d - a.d);
  for (const item of items) {
    if (item.kind === 'house') {
      const h = item.house;
      box(ctx, cam, h.x, h.y, h.z, h.w, h.h, h.d, h.wall, h.roof);
      if (h.lit && item.d < 1500) {
        const p = cam.project(h.x, h.y + h.h * 0.55, h.z);
        if (p) {
          ctx.fillStyle = 'rgba(255,205,110,0.95)';
          const s = clamp(p.scale * 2.4, 1.4, 7);
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
          ctx.fillRect(p.x + s, p.y - s / 2, s * 0.8, s * 0.8);
        }
      }
      if (h.tower) {
        const spire = cam.project(h.x, h.y + h.h + 13, h.z);
        const eave = cam.project(h.x, h.y + h.h, h.z);
        if (spire && eave) {
          ctx.fillStyle = '#2f4a63';
          ctx.beginPath();
          ctx.moveTo(eave.x - clamp(eave.scale * 7, 3, 30), eave.y);
          ctx.lineTo(spire.x, spire.y);
          ctx.lineTo(eave.x + clamp(eave.scale * 7, 3, 30), eave.y);
          ctx.closePath(); ctx.fill();
        }
      }
    } else {
      const t = item.tree;
      const base = cam.project(t.x, t.y, t.z);
      const tip = cam.project(t.x, t.y + t.h, t.z);
      if (!base || !tip) continue;
      const w = clamp(base.scale * t.h * 0.34, 1.5, 60);
      const tone = 0.8 + t.tone * 0.45;
      const green = palette.forest.map((v) => Math.round(v * tone));
      ctx.fillStyle = `rgb(${green[0]},${green[1]},${green[2]})`;
      for (let layer = 0; layer < 3; layer++) {
        const ly = lerp(base.y, tip.y, layer / 3);
        const lw = w * (1 - layer * 0.26);
        const topY = lerp(base.y, tip.y, (layer + 1.15) / 3);
        ctx.beginPath();
        ctx.moveTo(base.x - lw, ly);
        ctx.lineTo(base.x, topY);
        ctx.lineTo(base.x + lw, ly);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawClouds(ctx, cam, clouds, palette, time) {
  const sorted = clouds
    .map((c) => ({ c, p: cam.project(c.x + Math.sin(time * 0.01 + c.seed) * 60, c.y, c.z) }))
    .filter((e) => e.p && e.p.depth > 650 && e.p.depth < 9500)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of sorted) {
    const r = c.r * p.scale;
    if (r < 6) continue;
    ctx.globalAlpha = clamp(1.02 - p.depth / 8500, 0.22, 0.8);
    for (let i = 0; i < c.puffs; i++) {
      const ox = (hash2(c.seed, i, 3) - 0.5) * r * 1.7;
      const oy = (hash2(c.seed, i, 4) - 0.5) * r * 0.42;
      const pr = r * (0.42 + hash2(c.seed, i, 5) * 0.4);
      ctx.fillStyle = palette.cloudShade;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy + pr * 0.22, pr, pr * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = palette.cloud;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, pr, pr * 0.46, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawRings(ctx, cam, rings, nextIndex, time) {
  const ordered = rings
    .map((ring) => ({ ring, p: cam.project(ring.x, ring.y, ring.z) }))
    .filter((e) => e.p)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { ring, p } of ordered) {
    const isNext = ring.index === nextIndex;
    const passed = ring.state === 'passed';
    if (passed && p.depth > 700) continue;
    // Basis vectors spanning the ring's plane.
    const dir = { x: ring.dirX, y: ring.dirY, z: ring.dirZ };
    let u = { x: -dir.z, y: 0, z: dir.x };
    const ul = Math.hypot(u.x, u.z) || 1;
    u = { x: u.x / ul, y: 0, z: u.z / ul };
    const v = {
      x: dir.y * u.z - dir.z * u.y,
      y: dir.z * u.x - dir.x * u.z,
      z: dir.x * u.y - dir.y * u.x,
    };
    const points = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const pt = cam.project(
        ring.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * WORLD.ringRadius,
        ring.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * WORLD.ringRadius,
        ring.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * WORLD.ringRadius,
      );
      if (pt) points.push(pt);
    }
    if (points.length < 8) continue;
    const pulse = isNext ? 0.82 + Math.sin(time * 4.2) * 0.18 : 1;
    const colour = passed ? 'rgba(94,255,160,' : isNext ? 'rgba(255,196,64,' : 'rgba(96,220,255,';
    const width = clamp(p.scale * (isNext ? 3.4 : 2.2), 2, 17) * pulse;
    const trace = (alpha, w) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (const pt of points) ctx.lineTo(pt.x, pt.y);
      ctx.closePath();
      ctx.strokeStyle = `${colour}${alpha})`;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    trace(isNext ? 0.30 : 0.16, width * 3.1);   // glow
    trace(passed ? 0.55 : 0.96, width);          // core
    trace(0.9, Math.max(1.2, width * 0.32));     // hot centre line
    // Beacon lights around the rim.
    for (let i = 0; i < points.length; i += 6) {
      ctx.fillStyle = isNext ? '#fff2c8' : '#dff6ff';
      ctx.beginPath();
      ctx.arc(points[i].x, points[i].y, clamp(width * 0.42, 1.4, 6), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext) {
      // Light pillar so the next ring is findable across the valley.
      const top = cam.project(ring.x, ring.y + 260, ring.z);
      if (top) {
        const grad = ctx.createLinearGradient(p.x, p.y, top.x, top.y);
        grad.addColorStop(0, 'rgba(255,196,64,0.5)');
        grad.addColorStop(1, 'rgba(255,196,64,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = clamp(p.scale * 5, 2, 22);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      }
      // A little mail envelope bobbing in the centre: this is the delivery.
      const bob = Math.sin(time * 2.6) * clamp(p.scale * 3, 1, 9);
      const s = clamp(p.scale * 9, 5, 42);
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.rotate(Math.sin(time * 1.8) * 0.08);
      ctx.fillStyle = '#fff7e0';
      ctx.strokeStyle = '#c98a2d';
      ctx.lineWidth = Math.max(1, s * 0.07);
      ctx.fillRect(-s, -s * 0.62, s * 2, s * 1.24);
      ctx.strokeRect(-s, -s * 0.62, s * 2, s * 1.24);
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.62); ctx.lineTo(0, s * 0.18); ctx.lineTo(s, -s * 0.62);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawParticles(ctx, cam, particles) {
  for (const pt of particles) {
    const p = cam.project(pt.x, pt.y, pt.z);
    if (!p) continue;
    ctx.globalAlpha = clamp(pt.life, 0, 1) * 0.75;
    ctx.fillStyle = pt.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(p.scale * pt.size, 1, 30), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Full scene pass. The aircraft and HUD are drawn by their own modules on top.
export function renderScene(ctx, width, height, state) {
  const { plane, route, rings, nextRingIndex, houses, clouds, particles, time, cameraMode } = state;
  const palette = route.palette;
  const cam = makeCamera(plane, cameraMode, width, height);
  ctx.save();
  // Roll the whole world opposite the bank; shake adds shear buffet.
  ctx.translate(cam.cx + (state.shakeX || 0), cam.cy + (state.shakeY || 0));
  ctx.rotate(-cam.roll);
  ctx.translate(-cam.cx, -cam.cy);
  drawSky(ctx, cam, plane, palette, width, height);
  drawFarPeaks(ctx, cam, plane, palette);
  drawTerrain(ctx, cam, palette);
  drawRunway(ctx, cam, plane, palette, time);
  drawVillagesAndTrees(ctx, cam, plane, houses, palette, time);
  // Aircraft ground shadow, a soft ellipse that shrinks as you climb.
  const groundY = terrainHeight(plane.x, plane.z);
  const shadow = cam.project(plane.x + 14, groundY + 0.4, plane.z + 8);
  if (shadow && plane.y - groundY < 420) {
    const r = clamp(shadow.scale * 13, 4, 120);
    ctx.fillStyle = `rgba(20,34,24,${clamp(0.42 - (plane.y - groundY) / 1100, 0.05, 0.42)})`;
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawRings(ctx, cam, rings, nextRingIndex, time);
  drawClouds(ctx, cam, clouds, palette, time);
  drawParticles(ctx, cam, particles);
  ctx.restore();
  // Gentle vignette for the dawn-photo feel.
  const vig = ctx.createRadialGradient(cam.cx, cam.cy, height * 0.42, cam.cx, cam.cy, height * 0.95);
  vig.addColorStop(0, 'rgba(10,16,30,0)');
  vig.addColorStop(1, 'rgba(10,16,30,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  return cam;
}
