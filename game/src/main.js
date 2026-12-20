// Dawn Courier: Sky Rings — game shell. Owns the state machine (title, flying,
// paused, help, debrief), the fixed-step loop, scoring, particles and radio
// messages, and wires input, physics, rendering, HUD and audio together.

import { drawAircraft } from './aircraft.js';
import { FlightAudio } from './audio.js';
import { formatClock, routeByIndex, WORLD } from './config.js';
import { drawHud } from './hud.js';
import { PilotInput } from './input.js';
import { createPlane, gradeLanding, ringPassAccuracy, stepFlight } from './physics.js';
import { clamp } from './random.js';
import { renderScene } from './render.js';
import { drawDebrief, drawHelp, drawPaused, drawTitle, routeCardRects } from './screens.js';
import { applyShotPose, shotFromQuery } from './shots.js';
import { buildClouds, buildHouses, buildRings } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new PilotInput(canvas);
const audio = new FlightAudio();
const houses = buildHouses();
const clouds = buildClouds();
const shot = shotFromQuery();

const game = {
  screen: 'title',            // title | flying | paused | help | debrief
  routeIndex: 0,
  route: routeByIndex(0),
  plane: null,
  rings: [],
  nextRingIndex: 0,
  score: 0,
  ringScore: 0,
  combo: 0,
  comboTimer: 0,
  elapsed: 0,
  time: 0,
  cameraMode: 'chase',        // chase | cockpit | high
  message: '',
  messageTimer: 0,
  warning: '',
  particles: [],
  debrief: null,
  finished: false,
  stallBeepTimer: 0,
  lowFuelWarned: false,
};

function resetSortie(routeIndex) {
  game.routeIndex = routeIndex;
  game.route = routeByIndex(routeIndex);
  game.plane = createPlane(game.route);
  game.rings = buildRings(game.route);
  game.nextRingIndex = 0;
  game.score = 0;
  game.ringScore = 0;
  game.combo = 0;
  game.comboTimer = 0;
  game.elapsed = 0;
  game.particles = [];
  game.debrief = null;
  game.finished = false;
  game.lowFuelWarned = false;
  say(`Kestrel Field tower: cleared for takeoff RWY 36, ${game.rings.length} rings on the ${game.route.name.split('· ')[1]} run`);
}

function say(message, seconds = 5) {
  game.message = message;
  game.messageTimer = seconds;
  if (statusEl) statusEl.textContent = message;
}

function burst(x, y, z, colour, count = 26, speed = 9) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const up = Math.random() * 0.9;
    game.particles.push({
      x, y, z,
      vx: Math.cos(a) * speed * Math.random(),
      vy: up * speed,
      vz: Math.sin(a) * speed * Math.random(),
      life: 1, colour, size: 1.6 + Math.random() * 2.2,
    });
  }
}

function startFlying() {
  audio.ensureStarted();
  resetSortie(game.routeIndex);
  game.screen = 'flying';
  audio.radioSquawk();
}

function finishSortie(title, subtitle, success, landing) {
  if (game.finished) return;
  game.finished = true;
  const ringsPassed = game.rings.filter((r) => r.state === 'passed').length;
  const timeBonus = success ? Math.max(0, Math.round((game.route.parSeconds - game.elapsed) * 6)) : 0;
  const fuelBonus = success ? Math.round(game.plane.fuel * 4) : 0;
  game.score += timeBonus + fuelBonus + (landing ? landing.score : 0);
  game.debrief = {
    title, subtitle, success, landing,
    ringsPassed, ringsTotal: game.rings.length,
    ringScore: game.ringScore, timeBonus: timeBonus + fuelBonus,
  };
  game.screen = 'debrief';
  if (success) audio.fanfare();
}

function handleFlightEvents(events) {
  const p = game.plane;
  for (const event of events) {
    if (event === 'rotate') say('Rotate — positive climb, gear up with G');
    else if (event === 'liftoff') say('Airborne. Follow the gold arrow to ring 1');
    else if (event === 'engine-out') { say('Engine silent — you are a glider now. Find the field!'); audio.radioSquawk(); }
    else if (event === 'touchdown') {
      audio.thud(false);
      burst(p.x, p.y, p.z, 'rgba(240,240,235,0.9)', 18, 5);
      if (game.nextRingIndex >= game.rings.length) {
        finishSortie('MAIL DELIVERED', 'Every ring threaded and home for breakfast.', true, gradeLanding(p));
      } else if (game.elapsed > 20) {
        say('Touchdown. Roll out, then take off again to finish the route');
      }
    } else if (event === 'hard-landing') {
      audio.thud(true);
      burst(p.x, p.y, p.z, 'rgba(220,210,190,0.95)', 30, 8);
      say('Hard arrival — the mail felt that. Check the gear and go around next time');
      if (game.nextRingIndex >= game.rings.length) {
        finishSortie('HOME, ROUGHLY', 'Delivered, with a bounce the village will talk about.', true, gradeLanding(p));
      }
    } else if (event === 'field-landing') {
      audio.thud(true);
      say('Off-field landing. Throttle up and climb back to the route');
    } else if (event === 'belly-landing') {
      audio.thud(true);
      burst(p.x, p.y, p.z, 'rgba(255,190,90,0.95)', 40, 10);
      finishSortie('BELLY LANDING', 'Gear was up. The Kestrel needs a new underside.', false, gradeLanding(p));
    } else if (event === 'crash') {
      audio.thud(true);
      burst(p.x, p.y + 2, p.z, 'rgba(255,150,80,0.95)', 60, 13);
      finishSortie('CRASHED', 'Too steep, too fast, or too much bank at the ground.', false, null);
    } else if (event === 'ditch') {
      audio.thud(true);
      burst(p.x, p.y + 2, p.z, 'rgba(190,230,255,0.95)', 60, 12);
      finishSortie('DITCHED IN THE SARN', 'The mail is soggy, but you swam ashore.', false, null);
    }
  }
}

function checkRingPass(prev) {
  if (game.nextRingIndex >= game.rings.length) return;
  const ring = game.rings[game.nextRingIndex];
  const accuracy = ringPassAccuracy(game.plane, prev, ring);
  if (accuracy < 0) return;
  ring.state = 'passed';
  ring.accuracy = accuracy;
  game.combo = game.comboTimer > 0 ? game.combo + 1 : 1;
  game.comboTimer = 26;
  const points = Math.round((420 + accuracy * 580) * (1 + (game.combo - 1) * 0.25));
  game.score += points;
  game.ringScore += points;
  audio.ringChime(game.combo);
  burst(ring.x, ring.y, ring.z, accuracy > 0.8 ? 'rgba(255,215,106,0.95)' : 'rgba(143,232,255,0.95)', 42, 13);
  game.nextRingIndex += 1;
  if (game.nextRingIndex >= game.rings.length) {
    say(`Last ring! +${points}. Now bring her home — land on RWY 36`);
    audio.radioSquawk();
  } else {
    const verdict = accuracy > 0.85 ? 'Dead centre!' : accuracy > 0.55 ? 'Clean through' : 'Clipped the edge';
    say(`${verdict} +${points}${game.combo > 1 ? ` · combo ×${game.combo}` : ''} — ring ${game.nextRingIndex + 1} ahead`);
  }
}

function updateWarnings(dt) {
  const p = game.plane;
  const agl = p.y - (WORLD.fieldElevation);
  if (p.stalled) {
    game.warning = '⚠ STALL — nose down, add power';
    game.stallBeepTimer -= dt;
    if (game.stallBeepTimer <= 0) { audio.stallWarning(); game.stallBeepTimer = 0.85; }
  } else if (!p.engineOn && !p.onGround) {
    game.warning = '⚠ ENGINE OUT — glide to the field';
  } else if (!p.gearDown && !p.onGround && p.verticalSpeed < -2 && agl < 130 && game.nextRingIndex >= game.rings.length) {
    game.warning = '⚠ GEAR UP — press G before landing';
  } else if (p.fuel < 14 && p.engineOn) {
    game.warning = '⚠ LOW FUEL';
    if (!game.lowFuelWarned) { game.lowFuelWarned = true; say('Fuel low — the tower suggests landing soon'); }
  } else {
    game.warning = '';
  }
}

function stepGame(dt) {
  const p = game.plane;
  const pilot = input.sample(p);
  p.brakes = pilot.brakes;
  const prev = { x: p.x, y: p.y, z: p.z };
  const events = stepFlight(p, pilot, { wind: game.route.wind, shear: game.route.shear, time: game.time }, dt);
  handleFlightEvents(events);
  checkRingPass(prev);
  if (!p.onGround || p.speed > 2) game.elapsed += dt;
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 0;
  }
  if (game.messageTimer > 0) {
    game.messageTimer -= dt;
    if (game.messageTimer <= 0) game.message = '';
  }
  updateWarnings(dt);
  // Exhaust puffs at high throttle, wingtip vapour in hard turns.
  if (p.engineOn && p.throttle > 0.55 && Math.random() < dt * 22) {
    game.particles.push({
      x: p.x, y: p.y - 0.6, z: p.z, vx: 0, vy: 0.6, vz: 0,
      life: 0.55, colour: 'rgba(230,235,240,0.7)', size: 1.1,
    });
  }
  if (Math.abs(p.bank) > 44 && !p.onGround && Math.random() < dt * 30) {
    game.particles.push({
      x: p.x, y: p.y, z: p.z, vx: 0, vy: -0.4, vz: 0,
      life: 0.7, colour: 'rgba(255,255,255,0.85)', size: 1.4,
    });
  }
  for (const pt of game.particles) {
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || 0) * dt;
    pt.z += (pt.vz || 0) * dt;
    pt.life -= dt * 0.85;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
  audio.update(p, game.screen === 'flying');
}

function handleActions() {
  for (const action of input.drainActions()) {
    if (input.anyGesture) audio.ensureStarted();
    if (action.startsWith('route')) {
      const idx = Number(action.slice(5)) - 1;
      if (game.screen === 'title' || game.screen === 'debrief') {
        game.routeIndex = idx;
        resetSortie(idx);
        game.screen = 'title';
      }
    } else if (action === 'confirm') {
      if (game.screen === 'title' || game.screen === 'debrief') startFlying();
      else if (game.screen === 'help') game.screen = game.helpReturn || 'flying';
    } else if (action === 'pause') {
      if (game.screen === 'flying') game.screen = 'paused';
      else if (game.screen === 'paused') game.screen = 'flying';
    } else if (action === 'help') {
      if (game.screen === 'help') game.screen = game.helpReturn || 'title';
      else { game.helpReturn = game.screen; game.screen = 'help'; }
    } else if (action === 'restart') {
      if (game.screen !== 'title') startFlying();
    } else if (action === 'mute') {
      say(audio.toggleMute() ? 'Sound muted (M)' : 'Sound on (M)', 2);
    } else if (game.screen === 'flying') {
      const p = game.plane;
      if (action === 'flaps') {
        p.flaps = (p.flaps + 1) % 3;
        say(p.flaps === 0 ? 'Flaps up' : `Flaps ${p.flaps} — stall speed down, drag up`, 2.4);
      } else if (action === 'gear') {
        if (!p.onGround) {
          p.gearDown = !p.gearDown;
          audio.gearClunk();
          say(p.gearDown ? 'Gear down and locked' : 'Gear up', 2.4);
        }
      } else if (action === 'camera') {
        game.cameraMode = game.cameraMode === 'chase' ? 'cockpit' : game.cameraMode === 'cockpit' ? 'high' : 'chase';
        say(`Camera: ${game.cameraMode}`, 2);
      }
    }
  }
}

// Clicking a route card on the title screen selects and launches it.
canvas.addEventListener('click', (e) => {
  if (game.screen !== 'title') return;
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  routeCardRects(canvas.clientWidth, canvas.clientHeight).forEach((r, i) => {
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
      game.routeIndex = i;
      startFlying();
    }
  });
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}
window.addEventListener('resize', resize);
resize();

resetSortie(0);
if (shot) {
  // Screenshot pose: freeze the state, render it forever, never simulate.
  applyShotPose(game, shot);
  if (shot !== 'title') game.screen = 'flying';
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const dpr = canvas.width / Math.max(1, width);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  handleActions();
  if (!shot) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (game.screen === 'flying') {
      accumulator += dt;
      while (accumulator >= STEP) {
        game.time += STEP;
        stepGame(STEP);
        accumulator -= STEP;
        if (game.screen !== 'flying') { accumulator = 0; break; }
      }
    } else if (game.screen === 'title') {
      // Idle attract flight behind the title: a gentle banked circuit.
      game.time += dt;
      const p = game.plane;
      p.heading = (p.heading + dt * 4.5) % 360;
      p.bank += ((-16) - p.bank) * dt;
      p.x += Math.sin(p.heading * Math.PI / 180) * 34 * dt;
      p.z += -Math.cos(p.heading * Math.PI / 180) * 34 * dt;
      p.y += (240 - p.y) * dt * 0.4;
      p.speed = 54; p.throttle = 0.72; p.gearDown = false; p.onGround = false;
      p.propAngle += dt * 38;
      p.verticalSpeed = 1.2;
    } else {
      game.time += dt * 0.25;
    }
  }

  const p = game.plane;
  const buffet = p.stalled ? 3.2 : game.route.shear * (p.onGround ? 0 : 0.7);
  const shakeX = shot ? 0 : Math.sin(game.time * 31) * buffet * 0.5;
  const shakeY = shot ? 0 : Math.cos(game.time * 37) * buffet * 0.5;
  renderScene(ctx, width, height, {
    plane: p, route: game.route, rings: game.rings,
    nextRingIndex: game.nextRingIndex, houses, clouds,
    particles: game.particles, time: game.time,
    cameraMode: game.cameraMode, shakeX, shakeY,
  });
  drawAircraft(ctx, width, height, p, input.sample(p), game.time, game.cameraMode);
  if (game.screen !== 'title') {
    drawHud(ctx, width, height, {
      plane: p, rings: game.rings, nextRingIndex: game.nextRingIndex,
      score: game.score, combo: game.combo, comboTimer: game.comboTimer,
      elapsed: game.elapsed, message: game.message, warning: game.warning, cockpit: game.cameraMode === 'cockpit',
    });
  } else {
    // Title still shows the instruments lit, low-key behind the menu.
    drawHud(ctx, width, height, {
      plane: p, rings: game.rings, nextRingIndex: game.nextRingIndex,
      score: game.score, combo: 0, comboTimer: 0,
      elapsed: game.elapsed, message: '', warning: '', minimal: true,
    });
    drawTitle(ctx, width, height, game);
  }
  if (game.screen === 'help') drawHelp(ctx, width, height);
  if (game.screen === 'paused') drawPaused(ctx, width, height);
  if (game.screen === 'debrief') drawDebrief(ctx, width, height, game);
}
requestAnimationFrame(frame);

// Small handle for automated checks and curious pilots in the console.
window.dawnCourier = { game, startFlying, formatClock };
