// Keyboard and mouse pilot input. Held keys give continuous axes; discrete
// presses (flaps, gear, pause…) are queued as actions for the game shell.
// Mouse steering: hold the button and move — offset from screen centre banks
// and pitches, the way a yoke would. Wheel works the throttle.

import { clamp } from './random.js';

export class PilotInput {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.actions = [];
    this.mouseDown = false;
    this.mouseX = 0.5;   // 0..1 across the canvas
    this.mouseY = 0.5;
    this.wheelThrottle = null;
    this.anyGesture = false;

    window.addEventListener('keydown', (e) => {
      this.anyGesture = true;
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (!e.repeat) {
        const action = {
          f: 'flaps', g: 'gear', c: 'camera', p: 'pause', escape: 'pause',
          h: 'help', r: 'restart', m: 'mute', enter: 'confirm',
          1: 'route1', 2: 'route2', 3: 'route3',
        }[key];
        if (action) this.actions.push(action);
      }
      this.keys.add(key);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });

    canvas.addEventListener('pointerdown', (e) => {
      this.anyGesture = true;
      this.mouseDown = true;
      this.updateMouse(e);
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => this.updateMouse(e));
    canvas.addEventListener('pointerup', () => { this.mouseDown = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.anyGesture = true;
      this.wheelDelta = (this.wheelDelta || 0) - Math.sign(e.deltaY) * 0.07;
    }, { passive: false });
  }

  updateMouse(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    this.mouseY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
  }

  has(...keys) { return keys.some((k) => this.keys.has(k)); }

  drainActions() {
    const out = this.actions;
    this.actions = [];
    return out;
  }

  // Continuous intent for the flight model, sampled once per physics step.
  sample(plane) {
    let bank = 0, pitch = 0, throttleRate = 0;
    if (this.has('a', 'arrowleft')) bank -= 1;
    if (this.has('d', 'arrowright')) bank += 1;
    if (this.has('arrowup')) pitch += 1;
    if (this.has('arrowdown')) pitch -= 1;
    if (this.has('w', 'shift')) throttleRate += 0.55;
    if (this.has('s', 'control')) throttleRate -= 0.55;
    if (this.mouseDown) {
      bank += clamp((this.mouseX - 0.5) * 2.6, -1, 1);
      pitch += clamp((0.5 - this.mouseY) * 2.6, -1, 1);
    }
    let throttleSet = null;
    if (this.wheelDelta) {
      throttleSet = clamp(plane.throttle + this.wheelDelta, 0, 1);
      this.wheelDelta = 0;
    }
    return {
      bank: clamp(bank, -1, 1),
      pitch: clamp(pitch, -1, 1),
      throttleRate,
      throttleSet,
      brakes: this.has('b', ' '),
    };
  }
}
