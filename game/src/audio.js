// Synthesised sound, no audio files: a puttering prop engine that follows the
// throttle, wind that follows airspeed, and little chimes for rings and radio.
// Created lazily on the first user gesture, as browsers require.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.windFilter = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch tracks RPM.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 520;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 62;
    const sub = ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 31;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    this.engineOsc.connect(engineFilter);
    sub.connect(subGain).connect(engineFilter);
    engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.engineSub = sub;

    // Wind: filtered noise, gain and brightness track airspeed.
    const noiseLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(this.windFilter).connect(this.windGain).connect(this.master);
    noise.start();
  }

  // Called every frame with the plane's state; cheap parameter ramps only.
  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = plane.engineOn ? 0.32 + plane.throttle * 0.68 : Math.min(0.3, plane.speed / 220);
    const freq = 46 + rpm * 96;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.08);
    this.engineSub.frequency.setTargetAtTime(freq / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying ? 0.05 + rpm * 0.11 : 0, t, 0.12);
    const wind = flying && !plane.onGround ? Math.min(0.16, plane.speed / 620) : plane.speed / 2400;
    this.windGain.gain.setTargetAtTime(wind, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 13, t, 0.15);
  }

  tone(freq, when, dur, type = 'sine', gain = 0.16) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, ctx.currentTime + when);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + when + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
    osc.connect(g).connect(this.master);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur + 0.05);
  }

  ringChime(combo) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, 0, 0.35, 'sine', 0.2);
    this.tone(base * 1.5, 0.07, 0.4, 'sine', 0.16);
    this.tone(base * 2, 0.14, 0.5, 'triangle', 0.12);
  }

  radioSquawk() { this.tone(1180, 0, 0.07, 'square', 0.05); this.tone(940, 0.09, 0.07, 'square', 0.05); }
  stallWarning() { this.tone(880, 0, 0.16, 'square', 0.07); }
  thud(hard) { this.tone(hard ? 58 : 74, 0, 0.32, 'sine', hard ? 0.4 : 0.24); }
  gearClunk() { this.tone(140, 0, 0.14, 'triangle', 0.2); this.tone(96, 0.1, 0.18, 'triangle', 0.18); }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.13, 0.55, 'triangle', 0.18));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
