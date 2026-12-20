// Flight model: pitch, bank, throttle, flaps, gear, stall, wind shear, ground
// handling and the ring pass test. Arcade-honest: energy trades height for
// speed, banked turns cost lift, and a slow dirty wing drops out of the sky.

import { PLANE, WORLD } from './config.js';
import { clamp, DEG, wrapDegrees } from './random.js';
import { isOnRunway, isWater, terrainHeight } from './world.js';

export function createPlane(route) {
  return {
    x: 0, y: WORLD.fieldElevation + 2.2, z: WORLD.runwaySouthZ - 60,
    heading: 0,               // degrees, 0 = north, clockwise
    pitch: 0,                 // degrees, + nose up
    bank: 0,                  // degrees, + right wing down
    speed: 0,                 // m/s along the flight path
    verticalSpeed: 0,         // m/s, derived each step
    throttle: 0,              // 0..1
    flaps: 0,                 // 0, 1, 2 stages
    gearDown: true,
    brakes: false,
    fuel: route.fuel,
    engineOn: true,
    onGround: true,
    stalled: false,
    damage: 0,                // 0..100; hard arrivals add up
    propAngle: 0,
    groundRoll: 0,            // metres rolled this landing, for scoring
    touchdownSink: 0,
    airborneTime: 0,
  };
}

export function stallSpeed(plane) {
  return plane.flaps > 0 ? PLANE.stallSpeedFlaps : PLANE.stallSpeedClean;
}

export function forwardVector(plane) {
  const h = plane.heading * DEG;
  return { x: Math.sin(h), z: -Math.cos(h) };
}

// One physics step. `input` carries pilot intent (-1..1 axes + throttle rate);
// `env` carries route wind/shear and elapsed time. Returns event strings the
// game shell turns into sound, score and messages ('rotate', 'touchdown', …).
export function stepFlight(plane, input, env, dt) {
  const events = [];
  const wasOnGround = plane.onGround;
  const groundY = terrainHeight(plane.x, plane.z);
  const heightAboveGround = plane.y - groundY;

  // --- Controls -----------------------------------------------------------
  plane.throttle = clamp(plane.throttle + input.throttleRate * dt, 0, 1);
  if (input.throttleSet !== null && input.throttleSet !== undefined) {
    plane.throttle = clamp(input.throttleSet, 0, 1);
  }
  const controlAuthority = clamp(plane.speed / 34, 0, 1.15);
  const targetBank = clamp(input.bank * 62, -68, 68);
  const bankRate = plane.onGround ? 90 : 95;
  plane.bank += clamp(targetBank - plane.bank, -bankRate * dt, bankRate * dt);
  if (plane.onGround) plane.bank *= Math.max(0, 1 - dt * 6);

  const pitchInput = input.pitch * (plane.onGround ? 0.35 : 1);
  plane.pitch += pitchInput * 34 * controlAuthority * dt;
  // The wing wants to settle: pitch eases toward the trimmed climb angle.
  const trim = clamp((plane.throttle - 0.42) * 9 - plane.flaps * 1.6, -6, 8);
  if (!plane.onGround && Math.abs(input.pitch) < 0.05) {
    plane.pitch += clamp(trim - plane.pitch, -7 * dt, 7 * dt);
  }
  plane.pitch = clamp(plane.pitch, -34, 30);

  // --- Engine, fuel, drag ---------------------------------------------------
  if (plane.fuel <= 0 && plane.engineOn) {
    plane.engineOn = false;
    events.push('engine-out');
  }
  if (plane.engineOn) {
    plane.fuel = Math.max(0, plane.fuel - PLANE.fuelBurnPerSecond * (0.25 + plane.throttle) * dt);
  }
  const thrust = plane.engineOn ? plane.throttle * PLANE.maxThrustAccel : 0;
  const dragK = 0.00082 + (plane.gearDown ? 0.00028 : 0) + plane.flaps * 0.00042;
  const drag = dragK * plane.speed * plane.speed;
  const gravityAlongPath = WORLD.gravity * Math.sin(plane.pitch * DEG);
  plane.speed += (thrust - drag - (plane.onGround ? 0 : gravityAlongPath)) * dt;
  if (plane.onGround) {
    plane.speed -= plane.speed * 0.012 * dt * 10;              // rolling resistance
    if (plane.brakes) plane.speed = Math.max(0, plane.speed - 6.5 * dt);
  }
  plane.speed = clamp(plane.speed, 0, PLANE.maxSpeed + 22);

  // --- Lift, stall, turn ----------------------------------------------------
  const stall = stallSpeed(plane);
  plane.stalled = !plane.onGround && plane.speed < stall;
  if (plane.stalled) {
    plane.pitch = Math.max(-26, plane.pitch - 26 * dt);       // nose drops
    if (Math.random() < dt * 0.7) events.push('stall-buffet');
  }
  const liftFactor = clamp((plane.speed / (stall * 1.55)) ** 2, 0, 1.25)
    * (1 + plane.flaps * PLANE.flapLift * 0.5);
  const bankRad = plane.bank * DEG;
  if (!plane.onGround && plane.speed > 8) {
    const turnRate = (WORLD.gravity * Math.tan(clamp(bankRad, -1.15, 1.15))) / Math.max(plane.speed, 18);
    plane.heading = wrapDegrees(plane.heading + turnRate / DEG * dt * clamp(liftFactor, 0.25, 1));
  }

  // --- Wind and shear -------------------------------------------------------
  // Crosswind from the west plus position-based gusts; the Snowpeak pass
  // (route shear 1.0) shoves the plane around near the ridges.
  const gust = Math.sin(env.time * 0.9 + plane.x * 0.004) * Math.sin(env.time * 0.53 + plane.z * 0.003);
  const shearLift = gust * env.shear * (heightAboveGround < 260 ? 3.4 : 1.4);
  const windX = env.wind + gust * env.shear * 2.2;

  // --- Integrate position ---------------------------------------------------
  const fwd = forwardVector(plane);
  const climbAngle = plane.pitch * DEG * clamp(liftFactor, 0, 1.1);
  let vy = plane.speed * Math.sin(climbAngle);
  if (!plane.onGround) {
    vy -= WORLD.gravity * Math.max(0, 1 - liftFactor) * 0.85;  // sink when slow
    vy -= Math.abs(Math.sin(bankRad)) * 2.6;                    // banked turns sink
    vy += shearLift;
  }
  plane.verticalSpeed = plane.onGround ? 0 : vy;
  plane.x += (fwd.x * plane.speed * Math.cos(climbAngle) + (plane.onGround ? 0 : windX)) * dt;
  plane.z += fwd.z * plane.speed * Math.cos(climbAngle) * dt;
  plane.y += vy * dt;
  if (plane.y > WORLD.ceiling) plane.y = WORLD.ceiling;
  plane.propAngle += dt * (plane.engineOn ? 14 + plane.throttle * 46 : Math.max(0, plane.speed * 0.35));

  // --- Ground contact ---------------------------------------------------------
  const gearHeight = plane.gearDown ? 2.2 : 1.1;
  const floorY = terrainHeight(plane.x, plane.z) + gearHeight;
  if (plane.y <= floorY) {
    const sink = -plane.verticalSpeed;
    const onRunway = isOnRunway(plane.x, plane.z);
    if (!wasOnGround) {
      plane.touchdownSink = sink;
      plane.groundRoll = 0;
      if (isWater(plane.x, plane.z)) events.push('ditch');
      else if (!plane.gearDown && plane.speed > 12) events.push('belly-landing');
      else if (sink > 7.5 || Math.abs(plane.bank) > 26) events.push('crash');
      else if (sink > 4.2) { plane.damage += 18; events.push('hard-landing'); }
      else if (onRunway) events.push('touchdown');
      else { plane.damage += 10; events.push('field-landing'); }
    }
    plane.y = floorY;
    plane.onGround = true;
    plane.pitch += clamp(0 - plane.pitch, -40 * dt, 40 * dt);
    plane.groundRoll += plane.speed * dt;
    // Steering on the ground: rudder at speed, nosewheel when slow.
    plane.heading = wrapDegrees(plane.heading + input.bank * clamp(plane.speed, 0, 26) * 0.55 * dt);
    if (plane.speed < 0.4 && plane.throttle < 0.05) plane.speed = 0;
  } else {
    if (wasOnGround && plane.speed > PLANE.rotateSpeed * 0.8) events.push('liftoff');
    plane.onGround = false;
    plane.airborneTime += dt;
  }

  // Rotation: pulling up at speed on the runway leaves the ground cleanly.
  if (plane.onGround && plane.speed >= PLANE.rotateSpeed && input.pitch > 0.25) {
    plane.y += 0.6;
    plane.onGround = false;
    plane.pitch = Math.max(plane.pitch, 7);
    events.push('rotate');
  }
  return events;
}

// Ring pass test: the plane crosses the ring's plane within its radius.
// Returns accuracy 0..1 (1 = dead centre) or -1 for no pass this step.
export function ringPassAccuracy(plane, prev, ring) {
  const side = (p) => (p.x - ring.x) * ring.dirX + (p.y - ring.y) * ring.dirY + (p.z - ring.z) * ring.dirZ;
  const a = side(prev), b = side(plane);
  if (a === 0 || Math.sign(a) === Math.sign(b)) return -1;
  const t = a / (a - b);
  const cx = prev.x + (plane.x - prev.x) * t;
  const cy = prev.y + (plane.y - prev.y) * t;
  const cz = prev.z + (plane.z - prev.z) * t;
  const dist = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
  if (dist > 34) return -1;
  return clamp(1 - dist / 34, 0, 1);
}

// Landing grade for the debrief: sink rate, centreline, speed and damage.
export function gradeLanding(plane) {
  const sink = plane.touchdownSink;
  const centreline = Math.abs(plane.x);
  let score = 1000;
  score -= Math.max(0, sink - 0.8) * 130;
  score -= centreline * 9;
  score -= plane.damage * 6;
  if (!plane.gearDown) score -= 420;
  score = Math.max(0, Math.round(score));
  const grade = score >= 880 ? 'Greased it' : score >= 700 ? 'Smooth arrival'
    : score >= 480 ? 'Firm but fair' : score >= 240 ? 'The mail felt that' : 'Walked away';
  return { score, grade, sink, centreline };
}
