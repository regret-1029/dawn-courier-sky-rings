// Title, help, pause and debrief overlays, drawn over the live 3D scene so the
// valley and the Kestrel stay in frame behind every menu.

import { CONTROLS_HELP, formatClock, ROUTES } from './config.js';
import { clamp } from './random.js';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(9,17,28,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = '#eef6fb', align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

// Route cards are clickable; main.js hit-tests the same rectangles.
export function routeCardRects(width, height) {
  const cardW = Math.min(300, width * 0.26);
  const gap = 18;
  const total = cardW * 3 + gap * 2;
  const x0 = width / 2 - total / 2;
  const y = height * 0.60;
  return ROUTES.map((_, i) => ({ x: x0 + i * (cardW + gap), y, w: cardW, h: 118 }));
}

export function drawTitle(ctx, width, height, game) {
  // Soft top scrim so the title reads against any sky.
  const scrim = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  scrim.addColorStop(0, 'rgba(8,16,30,0.55)');
  scrim.addColorStop(1, 'rgba(8,16,30,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height * 0.62);

  text(ctx, 'DAWN COURIER', width / 2, height * 0.145, clamp(width * 0.062, 40, 84), '#fff3d6');
  text(ctx, '· SKY RINGS ·', width / 2, height * 0.145 + 44, 26, '#ffd76a');
  text(ctx, 'Fly the mail over the Sarn valley. Thread every gold ring,',
    width / 2, height * 0.145 + 84, 20, '#eef6fb', 'center', 600);
  text(ctx, 'mind your fuel and the shear — then grease the landing home.',
    width / 2, height * 0.145 + 112, 20, '#eef6fb', 'center', 600);

  const rects = routeCardRects(width, height);
  ROUTES.forEach((route, i) => {
    const r = rects[i];
    const selected = i === game.routeIndex;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 14);
    ctx.fillStyle = selected ? 'rgba(255,196,64,0.92)' : 'rgba(9,17,28,0.72)';
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff3d6' : 'rgba(143,232,255,0.45)';
    ctx.lineWidth = selected ? 3 : 1.6;
    ctx.stroke();
    const ink = selected ? '#33230a' : '#eef6fb';
    const sub = selected ? '#5c4312' : '#b9cddd';
    text(ctx, route.name, r.x + r.w / 2, r.y + 36, 22, ink);
    text(ctx, route.subtitle, r.x + r.w / 2, r.y + 62, 14.5, sub, 'center', 600);
    text(ctx, `${route.rings.length} rings · ${route.difficulty} · par ${formatClock(route.parSeconds)}`,
      r.x + r.w / 2, r.y + 90, 15, sub, 'center', 600);
  });

  const pulse = 0.72 + Math.sin(performance.now() * 0.004) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click a route to take off', width / 2, height * 0.60 + 162, 23, '#ffd76a');
  ctx.globalAlpha = 1;
  text(ctx, 'W/S throttle · mouse or A/D bank · ↑/↓ pitch · F flaps · G gear · H help',
    width / 2, height - 26, 16.5, 'rgba(238,246,251,0.92)', 'center', 600);
}

export function drawHelp(ctx, width, height) {
  const w = Math.min(640, width * 0.72);
  const h = 86 + CONTROLS_HELP.length * 30;
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  text(ctx, 'HOW TO FLY THE KESTREL K-7', width / 2, y + 44, 25, '#ffd76a');
  CONTROLS_HELP.forEach(([key, what], i) => {
    const ly = y + 84 + i * 30;
    text(ctx, key, x + w * 0.44, ly, 17, '#8fe8ff', 'right', 700);
    text(ctx, what, x + w * 0.48, ly, 17, '#eef6fb', 'left', 600);
  });
  text(ctx, 'Stall below ~52 kt clean · gear down to land · rings score more dead-centre',
    width / 2, y + h - 20, 15, '#ffd76a', 'center', 600);
}

export function drawPaused(ctx, width, height) {
  ctx.fillStyle = 'rgba(8,14,24,0.45)';
  ctx.fillRect(0, 0, width, height);
  panel(ctx, width / 2 - 240, height / 2 - 110, 480, 220);
  text(ctx, 'PAUSED', width / 2, height / 2 - 48, 40, '#ffd76a');
  text(ctx, 'P / Esc — resume', width / 2, height / 2 + 2, 20, '#eef6fb', 'center', 600);
  text(ctx, 'R — restart sortie      H — help', width / 2, height / 2 + 38, 20, '#eef6fb', 'center', 600);
  text(ctx, 'M — mute      C — camera', width / 2, height / 2 + 74, 20, '#eef6fb', 'center', 600);
}

// End-of-sortie debrief: score breakdown and the landing grade.
export function drawDebrief(ctx, width, height, game) {
  ctx.fillStyle = 'rgba(8,14,24,0.42)';
  ctx.fillRect(0, 0, width, height);
  const w = Math.min(620, width * 0.74), h = 430;
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h);
  const d = game.debrief;
  text(ctx, d.title, width / 2, y + 56, 34, d.success ? '#7dffb0' : '#ff9d5c');
  text(ctx, d.subtitle, width / 2, y + 90, 18, '#b9cddd', 'center', 600);
  const rows = [
    ['Rings delivered', `${d.ringsPassed} / ${d.ringsTotal}`],
    ['Ring score', d.ringScore.toLocaleString('en-US')],
    ['Time', `${formatClock(game.elapsed)}  (par ${formatClock(game.route.parSeconds)})`],
    ['Time bonus', d.timeBonus.toLocaleString('en-US')],
    ['Fuel remaining', `${Math.round(game.plane.fuel)}%`],
    ['Landing', d.landing ? `${d.landing.grade} · ${d.landing.score} pts` : '—'],
  ];
  rows.forEach(([label, value], i) => {
    const ly = y + 140 + i * 36;
    text(ctx, label, x + 56, ly, 19, '#b9cddd', 'left', 600);
    text(ctx, value, x + w - 56, ly, 19, '#eef6fb', 'right', 700);
  });
  ctx.strokeStyle = 'rgba(255,215,106,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x + 48, y + 140 + rows.length * 36 - 18); ctx.lineTo(x + w - 48, y + 140 + rows.length * 36 - 18); ctx.stroke();
  text(ctx, 'TOTAL', x + 56, y + h - 66, 23, '#ffd76a', 'left');
  text(ctx, game.score.toLocaleString('en-US'), x + w - 56, y + h - 66, 30, '#ffd76a', 'right');
  const pulse = 0.72 + Math.sin(performance.now() * 0.004) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER — fly again · 1/2/3 — change route', width / 2, y + h - 24, 17, '#eef6fb', 'center', 600);
  ctx.globalAlpha = 1;
}
