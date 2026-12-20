// The Kestrel K-7 mail plane, drawn as layered vector shapes from the chase
// camera: cream-and-orange livery, spinning prop disc, deflecting ailerons and
// flaps, gear struts, nav lights and a blinking strobe. Cockpit mode draws the
// nose, glareshield and lit instrument panel instead.

import { clamp, DEG } from './random.js';

function shape(ctx, points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.stroke(); }
}

function glowDot(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
}

// Chase view. `s` is the overall scale (wingspan ≈ 460*s px at 1280×720).
export function drawAircraft(ctx, width, height, plane, input, time, mode) {
  if (mode === 'cockpit') return drawCockpit(ctx, width, height, plane, time);
  const s = (mode === 'high' ? 0.72 : 1) * clamp(height / 720, 0.55, 1.5);
  const cx = width / 2 + Math.sin(plane.bank * DEG) * 26 * s;
  const cy = height * 0.585 - plane.pitch * 2.1 * s + Math.sin(time * 2.1) * 2.2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * DEG * 0.46);
  ctx.scale(s, s * (1 - Math.abs(plane.pitch) * 0.0022));

  const cream = '#f6ecd8', creamDark = '#e3d3b4', orange = '#e86a2a', orangeDark = '#c24f1c';
  const navy = '#274b63', glass = '#9fd4e8';
  const aileron = clamp(input.bank, -1, 1) * 9;      // px of deflection
  const elevator = clamp(input.pitch, -1, 1) * 7;
  const flapDrop = plane.flaps * 7;

  // Propeller disc at the nose (far end, peeking around the fuselage).
  ctx.save();
  ctx.translate(0, -58);
  ctx.fillStyle = 'rgba(220,232,242,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 58, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 58, 0, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = plane.propAngle + (i * Math.PI * 2) / 3;
    ctx.strokeStyle = 'rgba(52,44,40,0.55)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 54);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,90,0.8)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 50, Math.sin(a) * 46);
    ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 54);
    ctx.stroke();
  }
  ctx.restore();

  // Main wing (behind fuselage root, dihedral tips up).
  shape(ctx, [[-238, -18], [-44, -26], [44, -26], [238, -18], [226, 0], [40, -2], [-40, -2], [-226, 0]], cream, 'rgba(90,70,50,0.35)');
  shape(ctx, [[-238, -18], [-150, -21], [-148, -2], [-226, 0]], orange);            // left tip band
  shape(ctx, [[238, -18], [150, -21], [148, -2], [226, 0]], orange);              // right tip band
  shape(ctx, [[-150, -15], [-58, -22], [-56, -4], [-148, 2]], creamDark);        // shading
  shape(ctx, [[150, -15], [58, -22], [56, -4], [148, 2]], creamDark);
  // Flaps (inboard, drop with F) and ailerons (outboard, deflect with bank).
  shape(ctx, [[-118, 0], [-46, -3], [-46, 8 + flapDrop], [-116, 10 + flapDrop]], orangeDark);
  shape(ctx, [[118, 0], [46, -3], [46, 8 + flapDrop], [116, 10 + flapDrop]], orangeDark);
  shape(ctx, [[-224, -3], [-128, -2], [-126, 9 - aileron], [-220, 6 - aileron]], navy);
  shape(ctx, [[224, -3], [128, -2], [126, 9 + aileron], [220, 6 + aileron]], navy);
  // Wing walk stripes and fuel caps.
  ctx.fillStyle = 'rgba(39,75,99,0.5)';
  ctx.fillRect(-96, -14, 34, 5);
  ctx.fillRect(62, -14, 34, 5);

  // Landing gear: struts, spats and wheels when down.
  if (plane.gearDown) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#5a646e';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(side * 52, 6); ctx.lineTo(side * 66, 44); ctx.stroke();
      shape(ctx, [[side * 52, 30], [side * 82, 30], [side * 84, 52], [side * 50, 52]], orange);
      ctx.fillStyle = '#22262b';
      ctx.beginPath(); ctx.ellipse(side * 67, 56, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8d2da';
      ctx.beginPath(); ctx.arc(side * 67, 56, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#5a646e';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 2); ctx.stroke();
    ctx.fillStyle = '#22262b';
    ctx.beginPath(); ctx.ellipse(0, 6, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Fuselage: tapered body from tail (near, low) to nose (far, high).
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, creamDark);
  body.addColorStop(0.42, cream);
  body.addColorStop(0.58, '#fffaf0');
  body.addColorStop(1, creamDark);
  shape(ctx, [[-30, 34], [-34, -6], [-24, -44], [-11, -66], [11, -66], [24, -44], [34, -6], [30, 34], [14, 46], [-14, 46]], body, 'rgba(90,70,50,0.4)');
  // Cheatline stripes sweeping to the tail.
  shape(ctx, [[-33, 8], [-25, -38], [-17, -38], [-24, 16], [-30, 30]], orange);
  shape(ctx, [[33, 8], [25, -38], [17, -38], [24, 16], [30, 30]], orange);
  shape(ctx, [[-30, 30], [-24, 16], [24, 16], [30, 30], [14, 44], [-14, 44]], navy);
  // Cabin windows and windshield with sky reflection.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = -34 + i * 15;
      ctx.fillStyle = glass;
      ctx.strokeStyle = navy;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(side * (21 - i * 1.5), y, 6.5, 8.5, side * 0.24, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(side * (19 - i * 1.5), y - 3, 2.2, 3.4, side * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  shape(ctx, [[-15, -58], [15, -58], [19, -42], [-19, -42]], glass, navy);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  shape(ctx, [[-13, -57], [-3, -57], [-6, -43], [-16, -43]], 'rgba(255,255,255,0.5)');
  // Nose cowling and spinner.
  shape(ctx, [[-13, -64], [13, -64], [10, -78], [-10, -78]], orangeDark);
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.ellipse(0, -76, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
  // Exhaust stubs.
  ctx.fillStyle = '#4a423c';
  ctx.fillRect(-27, -34, 6, 12);
  ctx.fillRect(21, -34, 6, 12);

  // Tailplane with elevator deflection.
  shape(ctx, [[-104, 40], [-18, 30], [18, 30], [104, 40], [98, 54 + elevator * 0.4], [16, 46], [-16, 46], [-98, 54 - elevator * 0.4]], cream, 'rgba(90,70,50,0.35)');
  shape(ctx, [[-104, 40], [-66, 35], [-64, 50], [-98, 54]], orange);
  shape(ctx, [[104, 40], [66, 35], [64, 50], [98, 54]], orange);
  // Vertical fin: navy with a rising-sun courier mark and registration.
  shape(ctx, [[-7, 46], [-6, -6], [0, -30], [10, -24], [13, 20], [12, 46]], navy, 'rgba(20,36,50,0.6)');
  shape(ctx, [[-6, -2], [0, -28], [9, -22], [11, 2]], orange);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(2, 8, 8.5, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(2 + i * 5, 8);
    ctx.lineTo(2 + i * 7.5, -3 - Math.abs(i));
    ctx.stroke();
  }
  ctx.fillStyle = '#f6ecd8';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DC-07', 2, 34);
  // Rudder hinge line.
  ctx.strokeStyle = 'rgba(246,236,216,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(9, -18); ctx.lineTo(11, 42); ctx.stroke();

  // Nav lights: red left, green right, white tail, double-flash strobe.
  glowDot(ctx, -236, -9, 5, 'rgba(255,60,50,0.9)');
  glowDot(ctx, 236, -9, 5, 'rgba(60,255,140,0.9)');
  glowDot(ctx, 0, 48, 4, 'rgba(255,255,255,0.9)');
  const strobe = (time % 1.4) < 0.07 || ((time + 0.16) % 1.4) < 0.07;
  if (strobe) {
    glowDot(ctx, -236, -9, 8, 'rgba(255,255,255,0.95)');
    glowDot(ctx, 236, -9, 8, 'rgba(255,255,255,0.95)');
  }
  // Landing light beam when gear is down and low.
  if (plane.gearDown && !plane.onGround) {
    const beam = ctx.createLinearGradient(0, -40, 0, 190);
    beam.addColorStop(0, 'rgba(255,240,190,0.20)');
    beam.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-16, -38); ctx.lineTo(16, -38); ctx.lineTo(120, 200); ctx.lineTo(-120, 200);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Cockpit: nose, glareshield and a lit six-pack panel along the bottom.
function drawCockpit(ctx, width, height, plane, time) {
  const s = clamp(height / 720, 0.55, 1.5);
  ctx.save();
  // Nose cowling.
  const nose = ctx.createLinearGradient(0, height * 0.62, 0, height);
  nose.addColorStop(0, '#e86a2a');
  nose.addColorStop(1, '#9c3f14');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(width * 0.36, height);
  ctx.quadraticCurveTo(width * 0.43, height * 0.71, width * 0.5, height * 0.70);
  ctx.quadraticCurveTo(width * 0.57, height * 0.71, width * 0.64, height);
  ctx.closePath(); ctx.fill();
  // Prop arc flicker.
  ctx.strokeStyle = `rgba(240,248,255,${0.16 + Math.abs(Math.sin(plane.propAngle)) * 0.14})`;
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.63, width * 0.21, height * 0.30, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  // Glareshield and panel.
  ctx.fillStyle = '#1d232b';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.80);
  ctx.quadraticCurveTo(width / 2, height * 0.72, width, height * 0.80);
  ctx.lineTo(width, height);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.80);
  ctx.quadraticCurveTo(width / 2, height * 0.72, width, height * 0.80);
  ctx.stroke();
  // Lit gauges: airspeed, attitude, altimeter, heading, VSI, RPM.
  const gauges = [
    ['KT', Math.round(plane.speed * 1.944)], ['ATT', ''], ['FT', Math.round(plane.y * 3.281)],
    ['HDG', String(Math.round(plane.heading)).padStart(3, '0')],
    ['VSI', Math.round(plane.verticalSpeed * 197)], ['RPM', Math.round(plane.throttle * 24)],
  ];
  gauges.forEach(([label, value], i) => {
    const gx = width * (0.16 + i * 0.135);
    const gy = height * 0.895;
    const r = 44 * s;
    ctx.fillStyle = '#0d1117';
    ctx.strokeStyle = '#8a97a5';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (label === 'ATT') {
      ctx.save();
      ctx.beginPath(); ctx.arc(gx, gy, r - 4, 0, Math.PI * 2); ctx.clip();
      ctx.translate(gx, gy + plane.pitch * 1.1 * s);
      ctx.rotate(-plane.bank * DEG);
      ctx.fillStyle = '#3f7fbf'; ctx.fillRect(-r, -r * 1.6, r * 2, r * 1.6);
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(-r, 0, r * 2, r * 1.6);
      ctx.restore();
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx - r * 0.55, gy); ctx.lineTo(gx - r * 0.16, gy); ctx.lineTo(gx, gy + 5 * s);
      ctx.lineTo(gx + r * 0.16, gy); ctx.lineTo(gx + r * 0.55, gy);
      ctx.stroke();
    } else {
      const frac = label === 'KT' ? plane.speed / 100 : label === 'RPM' ? plane.throttle
        : label === 'VSI' ? 0.5 + clamp(plane.verticalSpeed / 16, -0.5, 0.5)
          : ((Number(value) || 0) % 1000) / 1000;
      const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.stroke();
      ctx.fillStyle = '#ffe9b0';
      ctx.font = `700 ${Math.round(15 * s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(value), gx, gy + r * 0.58);
    }
    ctx.fillStyle = '#9fb4c4';
    ctx.font = `600 ${Math.round(11 * s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, gx, gy - r * 0.52);
  });
  // Yoke.
  ctx.strokeStyle = '#39424d';
  ctx.lineWidth = 9 * s;
  ctx.beginPath();
  ctx.moveTo(width / 2, height);
  ctx.lineTo(width / 2 + Math.sin(plane.bank * DEG) * 30 * s, height * 0.90);
  ctx.stroke();
  ctx.restore();
}
