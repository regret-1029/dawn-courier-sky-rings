// Deterministic screenshot poses (?shot=rings|takeoff|landing|title&seed=1).
// Each pose freezes a real game state — same renderer, same HUD — so the
// screenshots in the repo are honest renders anyone can reproduce.

import { WORLD } from './config.js';
import { wrapDegrees } from './random.js';

// Place the plane a fixed distance before a ring, aligned with its direction.
function beforeRing(game, ringIndex, distance, bank, speedKt) {
  const ring = game.rings[ringIndex];
  const p = game.plane;
  p.x = ring.x - ring.dirX * distance;
  p.y = ring.y - ring.dirY * distance;
  p.z = ring.z - ring.dirZ * distance;
  p.heading = wrapDegrees(Math.atan2(ring.dirX, -ring.dirZ) * 180 / Math.PI);
  p.pitch = 3;
  p.bank = bank;
  p.speed = speedKt / 1.944;
  p.verticalSpeed = 2.4;
  p.throttle = 0.78;
  p.gearDown = false;
  p.flaps = 0;
  p.onGround = false;
  p.propAngle = 0.7;
  game.nextRingIndex = ringIndex;
  game.rings.forEach((r, i) => { r.state = i < ringIndex ? 'passed' : 'waiting'; });
}

export function applyShotPose(game, shot) {
  const p = game.plane;
  game.elapsed = 96;
  game.score = 2450;
  game.combo = 3;
  game.comboTimer = 6;
  game.time = 12.4;               // fixed strobe / pulse phase
  if (shot === 'rings') {
    // Cover: chase view, gold ring dead ahead, river valley and peaks beyond.
    beforeRing(game, 1, 205, 13, 118);
    p.y -= 17; p.pitch = 5;
    game.message = 'Ring 2 of 6 — thread the gold ring, mind the crosswind';
  } else if (shot === 'takeoff') {
    p.x = 0; p.y = WORLD.fieldElevation + 2.2; p.z = -140;
    p.heading = 0; p.pitch = 2; p.bank = 0;
    p.speed = 56 / 1.944; p.verticalSpeed = 0;
    p.throttle = 1; p.gearDown = true; p.flaps = 1;
    p.onGround = true; p.propAngle = 1.9; p.fuel = 99;
    game.nextRingIndex = 0;
    game.elapsed = 9; game.score = 0; game.combo = 0;
    game.message = 'Full throttle — rotate at 58 kt, gear up when climbing';
  } else if (shot === 'landing') {
    // Final approach to runway 36, all rings delivered, PAPI in sight.
    game.rings.forEach((r) => { r.state = 'passed'; });
    game.nextRingIndex = game.rings.length;
    p.x = 74; p.y = WORLD.fieldElevation + 60; p.z = 1010;
    p.heading = 351; p.pitch = -3; p.bank = -9;
    p.speed = 68 / 1.944; p.verticalSpeed = -3.1;
    p.throttle = 0.34; p.gearDown = true; p.flaps = 2;
    p.onGround = false; p.propAngle = 2.6; p.fuel = 41;
    game.elapsed = 402; game.score = 5980; game.combo = 0;
    game.message = 'Final RWY 36 — two white, two red: you are on the glidepath';
  } else if (shot === 'title') {
    beforeRing(game, 0, 390, -14, 112);
    p.y -= 12;
    game.elapsed = 0; game.score = 0; game.combo = 0;
    game.message = '';
    game.screen = 'title';
  }
  return game;
}

export function shotFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  return ['rings', 'takeoff', 'landing', 'title'].includes(shot) ? shot : null;
}
