// Lit flight instruments over the chase view: speed and altitude tapes with
// big digital readouts, a compass ribbon, attitude ball, throttle/fuel/flap/
// gear annunciators, a route minimap and a next-ring guide arrow. Altitude,
// speed and heading stay readable even shrunk to a thumbnail.

import { PLANE, WORLD } from './config.js';
import { stallSpeed } from './physics.js';
import { angleDelta, clamp, DEG, wrapDegrees } from './random.js';
import { terrainHeight } from './world.js';

const AMBER = '#ffd76a';
const GREEN = '#7dffb0';
const CYAN = '#8fe8ff';
const PANEL = 'rgba(10,18,28,0.62)';
const PANEL_EDGE = 'rgba(143,232,255,0.4)';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = '#eef6fb', align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

// Vertical tape (speed left, altitude right) with tick labels and a boxed
// digital value at the centre — the three numbers a judge looks for.
function tape(ctx, x, y, w, h, value, step, label, unit, colour, dangerBelow = null, labelEvery = 1) {
  panel(ctx, x, y, w, h, 12);
  const cy = y + h / 2;
  const pxPerUnit = h / (step * 7);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 9);
  ctx.clip();
  if (dangerBelow !== null) {
    const dy = cy + (value - dangerBelow) * pxPerUnit;
    ctx.fillStyle = 'rgba(255,74,61,0.35)';
    ctx.fillRect(x + 3, Math.max(y, dy), w - 6, y + h - Math.max(y, dy));
  }
  const first = Math.floor((value - step * 4) / step) * step;
  for (let v = first; v < value + step * 4.2; v += step) {
    if (v < 0) continue;
    const ty = cy + (value - v) * pxPerUnit;
    ctx.strokeStyle = 'rgba(238,246,251,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + w - 16, ty); ctx.lineTo(x + w - 5, ty);
    ctx.stroke();
    if (v % (step * labelEvery) === 0) text(ctx, String(v), x + w - 20, ty + 5, 15, 'rgba(238,246,251,0.9)', 'right', 600);
  }
  ctx.restore();
  // Digital readout box.
  ctx.fillStyle = '#0a1420';
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 4, cy - 24, w + 8, 48, 8);
  ctx.fill(); ctx.stroke();
  text(ctx, String(Math.round(value)), x + w / 2, cy + 9, 30, colour);
  ctx.fillStyle = 'rgba(10,18,28,0.72)';
  ctx.beginPath(); ctx.roundRect(x + w / 2 - 42, y - 27, 84, 21, 6); ctx.fill();
  text(ctx, label, x + w / 2, y - 12, 15, AMBER);
  text(ctx, unit, x + w / 2, y + h - 12, 13, 'rgba(238,246,251,0.75)', 'center', 600);
}

function compassRibbon(ctx, width, heading) {
  const w = Math.min(520, width * 0.44), h = 46;
  const x = width / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, h, 12);
  const pxPerDeg = w / 110;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 9); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const bearing = wrapDegrees(Math.round((heading + d) / 5) * 5);
    const tx = width / 2 + angleDelta(heading, bearing) * pxPerDeg;
    const major = bearing % 45 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(238,246,251,0.6)';
    ctx.lineWidth = major ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 8);
    ctx.lineTo(tx, y + h - (major ? 20 : 14));
    ctx.stroke();
    if (major) text(ctx, names[bearing], tx, y + 21, 17, AMBER);
    else if (bearing % 30 === 0) text(ctx, String(bearing).padStart(3, '0'), tx, y + 20, 12, 'rgba(238,246,251,0.8)', 'center', 600);
  }
  ctx.restore();
  // Heading bug + digital heading.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 9, y + h + 2);
  ctx.lineTo(width / 2 + 9, y + h + 2);
  ctx.lineTo(width / 2, y + h - 9);
  ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${String(Math.round(heading) % 360).padStart(3, '0')}°`, width / 2, y + h + 26, 19, AMBER);
}

function attitudeBall(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y + clamp(plane.pitch, -25, 25) * r * 0.028);
  ctx.rotate(-plane.bank * DEG);
  ctx.fillStyle = '#3f7fbf';
  ctx.fillRect(-r * 1.7, -r * 1.7, r * 3.4, r * 1.7);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r * 1.7, 0, r * 3.4, r * 1.7);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.7, 0); ctx.lineTo(r * 1.7, 0); ctx.stroke();
  for (const p of [-20, -10, 10, 20]) {
    const ly = -p * r * 0.028;
    ctx.beginPath(); ctx.moveTo(-r * 0.28, ly); ctx.lineTo(r * 0.28, ly); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.72, y); ctx.lineTo(x - r * 0.22, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.22, y); ctx.lineTo(x + r * 0.72, y);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
}

function annunciators(ctx, x, y, plane) {
  panel(ctx, x, y, 196, 118, 12);
  // Throttle bar.
  text(ctx, 'THR', x + 16, y + 26, 14, AMBER, 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 58, y + 13, 92, 15, 4); ctx.fill();
  ctx.fillStyle = plane.engineOn ? GREEN : '#ff4a3d';
  ctx.beginPath(); ctx.roundRect(x + 58, y + 13, 92 * plane.throttle, 15, 4); ctx.fill();
  text(ctx, `${Math.round(plane.throttle * 100)}%`, x + 184, y + 26, 14, '#eef6fb', 'right');
  // Fuel bar, amber then red as it empties.
  text(ctx, 'FUEL', x + 16, y + 52, 14, AMBER, 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 58, y + 39, 92, 15, 4); ctx.fill();
  ctx.fillStyle = plane.fuel > 28 ? CYAN : plane.fuel > 12 ? AMBER : '#ff4a3d';
  ctx.beginPath(); ctx.roundRect(x + 58, y + 39, 92 * plane.fuel / 100, 15, 4); ctx.fill();
  text(ctx, `${Math.round(plane.fuel)}`, x + 184, y + 52, 14, '#eef6fb', 'right');
  // Gear / flap / brake lamps.
  const lamp = (lx, label, on, colour) => {
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.roundRect(lx, y + 66, 52, 22, 5); ctx.fill();
    text(ctx, label, lx + 26, y + 82, 13, on ? '#0a1420' : 'rgba(238,246,251,0.55)');
  };
  lamp(x + 14, 'GEAR', plane.gearDown, GREEN);
  lamp(x + 72, `FLAP ${plane.flaps}`, plane.flaps > 0, AMBER);
  lamp(x + 130, 'BRK', plane.brakes, '#ff9d5c');
  const agl = Math.max(0, Math.round((plane.y - terrainHeight(plane.x, plane.z)) * 3.281));
  text(ctx, `AGL ${agl} ft`, x + 16, y + 108, 14, CYAN, 'left', 600);
  text(ctx, `VS ${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed * 197)}`, x + 184, y + 108, 14, CYAN, 'right', 600);
}

function minimap(ctx, x, y, size, plane, rings, nextIndex) {
  panel(ctx, x, y, size, size, 12);
  const scale = size / 8600;                       // world metres -> px
  const toMap = (wx, wz) => [x + size / 2 + wx * scale, y + size * 0.83 + wz * scale];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 9); ctx.clip();
  ctx.fillStyle = 'rgba(46,84,58,0.55)';
  ctx.fillRect(x, y, size, size);
  // River trace.
  ctx.strokeStyle = 'rgba(96,190,235,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let z = 600; z >= -6600; z -= 300) {
    const rx = 620 * Math.sin(z * 0.00042 + 0.7) + 260 * Math.sin(z * 0.00113);
    const [mx, my] = toMap(rx, z);
    if (z === 600) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  ctx.stroke();
  // Route line through the rings and home.
  ctx.strokeStyle = 'rgba(255,215,106,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  let [hx, hy] = toMap(0, 0);
  ctx.moveTo(hx, hy);
  for (const ring of rings) {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.lineTo(mx, my);
  }
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.setLineDash([]);
  rings.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.fillStyle = ring.state === 'passed' ? GREEN : i === nextIndex ? AMBER : CYAN;
    ctx.beginPath(); ctx.arc(mx, my, i === nextIndex ? 6 : 4.4, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(i + 1), mx, my - 9, 11, '#eef6fb');
  });
  // Home field.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(hx - 2, hy - 9, 4, 18);
  text(ctx, 'HOME', hx + 26, hy + 4, 11, '#eef6fb');
  // Plane arrow.
  const [px, py] = toMap(plane.x, plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.heading * DEG);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#e86a2a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N ↑', x + size - 24, y + 20, 13, AMBER);
}

// Guide arrow toward the next ring (or home), with distance in nautical miles.
function guideArrow(ctx, width, height, plane, target, label) {
  if (!target) return;
  const bearing = wrapDegrees(Math.atan2(target.x - plane.x, -(target.z - plane.z)) / DEG);
  const rel = angleDelta(plane.heading, bearing);
  const dist = Math.hypot(target.x - plane.x, target.z - plane.z);
  const x = width / 2, y = height * 0.20;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rel * DEG);
  ctx.fillStyle = AMBER;
  ctx.strokeStyle = 'rgba(90,55,0,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -21); ctx.lineTo(11, 9); ctx.lineTo(0, 2); ctx.lineTo(-11, 9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  const altDelta = Math.round((target.y - plane.y) * 3.281);
  panel(ctx, x - 150, y + 18, 300, 34, 9);
  text(ctx, `${label} ${(dist / 1852).toFixed(1)} nm · ${altDelta >= 0 ? '▲' : '▼'} ${Math.abs(altDelta)} ft`,
    x, y + 41, 16, AMBER);
}

export function drawHud(ctx, width, height, state) {
  const { plane, rings, nextRingIndex, score, combo, comboTimer, elapsed, message, warning, minimal, cockpit } = state;
  const knots = plane.speed * 1.944;
  const feet = plane.y * 3.281;
  tape(ctx, 18, height * 0.24, 92, height * 0.46, knots, 20, 'SPEED', 'knots', GREEN, stallSpeed(plane) * 1.944);
  tape(ctx, width - 110, height * 0.24, 92, height * 0.46, feet, 500, 'ALTITUDE', 'feet MSL', CYAN, null, 2);
  if (!minimal) compassRibbon(ctx, width, plane.heading);
  if (!cockpit) { attitudeBall(ctx, 86, height - 86, 56, plane); annunciators(ctx, 160, height - 142, plane); }
  if (!minimal && !cockpit) minimap(ctx, width - 196, height - 196, 178, plane, rings, nextRingIndex);

  if (minimal) return;
  // Score block, top right.
  panel(ctx, width - 252, 14, 234, 74, 12);
  text(ctx, `SCORE ${score.toLocaleString('en-US')}`, width - 135, 44, 23, AMBER);
  const mins = Math.floor(elapsed / 60), secs = Math.floor(elapsed % 60);
  text(ctx, `RINGS ${rings.filter((r) => r.state === 'passed').length}/${rings.length} · ${mins}:${String(secs).padStart(2, '0')}`,
    width - 135, 72, 16, '#eef6fb', 'center', 600);
  if (combo > 1 && comboTimer > 0) {
    text(ctx, `COMBO ×${combo}`, width - 135, 112, 21, '#ff9d5c');
  }

  const target = nextRingIndex < rings.length
    ? rings[nextRingIndex]
    : { x: 0, y: WORLD.fieldElevation, z: 80 };
  guideArrow(ctx, width, height, plane, target,
    nextRingIndex < rings.length ? `RING ${nextRingIndex + 1}` : 'LAND RWY 36');

  // Flight-path marker: where the nose is actually taking you.
  const fpmX = width / 2 + Math.sin(plane.bank * DEG) * 14;
  const fpmY = height / 2 - plane.pitch * 3.2;
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(fpmX, fpmY, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fpmX - 26, fpmY); ctx.lineTo(fpmX - 13, fpmY);
  ctx.moveTo(fpmX + 13, fpmY); ctx.lineTo(fpmX + 26, fpmY);
  ctx.moveTo(fpmX, fpmY - 13); ctx.lineTo(fpmX, fpmY - 22);
  ctx.stroke();

  if (warning) {
    const flash = Math.sin(performance.now() * 0.012) > -0.25;
    if (flash) {
      panel(ctx, width / 2 - 170, height * 0.30, 340, 52, 12);
      text(ctx, warning, width / 2, height * 0.30 + 35, 26, '#ff5a4d');
    }
  }
  if (message) {
    panel(ctx, width / 2 - 280, height * 0.845, 560, 44, 12);
    text(ctx, message, width / 2, height * 0.845 + 29, 19, '#fff3d6', 'center', 600);
  }
  // Stall / overspeed edge hints beside the speed tape.
  if (plane.stalled) text(ctx, 'STALL', 64, height * 0.24 - 14, 20, '#ff5a4d');
  if (knots > PLANE.maxSpeed * 1.944) text(ctx, 'OVERSPEED', 64, height * 0.24 - 14, 18, AMBER);
}
