// Zero-asset Procedural WebAudio Engine & Adaptive 168 BPM Breakbeat/Synth Loop.
// Modulates snow-carve edge crunch, wind rush, rail resonance, combo chimes, and Frenzy synth filter!

export class ProceduralAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicEnabled = true;
    this.started = false;
    this.stepTimer = 0;
    this.beatIdx = 0;
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this._setupContinuousLoops();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.started = true;
  }

  setMuted(muted) {
    this.enabled = !muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0, this.ctx.currentTime, 0.05);
    }
  }

  _setupContinuousLoops() {
    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.55;
    this.masterGain.connect(ctx.destination);

    // 1. Noise buffer for snow carve & high-altitude wind
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + white * 0.18) * 1.6));
    }

    const snowSrc = ctx.createBufferSource();
    snowSrc.buffer = noiseBuf;
    snowSrc.loop = true;

    this.snowFilter = ctx.createBiquadFilter();
    this.snowFilter.type = 'bandpass';
    this.snowFilter.frequency.value = 950;
    this.snowFilter.Q.value = 1.1;

    this.snowGain = ctx.createGain();
    this.snowGain.gain.value = 0.0;

    snowSrc.connect(this.snowFilter);
    this.snowFilter.connect(this.snowGain);
    this.snowGain.connect(this.masterGain);
    snowSrc.start();

    // 2. Rail metallic hum oscillator
    this.railOsc = ctx.createOscillator();
    this.railOsc.type = 'sawtooth';
    this.railOsc.frequency.value = 210;
    this.railFilter = ctx.createBiquadFilter();
    this.railFilter.type = 'bandpass';
    this.railFilter.frequency.value = 1400;
    this.railFilter.Q.value = 5.5;
    this.railGain = ctx.createGain();
    this.railGain.gain.value = 0.0;
    this.railOsc.connect(this.railFilter);
    this.railFilter.connect(this.railGain);
    this.railGain.connect(this.masterGain);
    this.railOsc.start();
  }

  update(game, dt, isPlaying) {
    if (!this.started || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    if (!isPlaying || game.gameOver) {
      this.snowGain.gain.setTargetAtTime(0.0, now, 0.08);
      this.railGain.gain.setTargetAtTime(0.0, now, 0.05);
      return;
    }

    const r = game.rider;
    const speedNorm = Math.min(1.4, r.vs / 42.0);

    // Modulate snow carve vs high-air wind rush
    if (r.state === 'ground') {
      const carveIntensity = Math.min(1, Math.abs(r.vu) / 16.0);
      this.snowFilter.frequency.setTargetAtTime(750 + carveIntensity * 1450 + speedNorm * 350, now, 0.05);
      this.snowGain.gain.setTargetAtTime(0.08 + carveIntensity * 0.16 + (r.boosting ? 0.08 : 0), now, 0.05);
    } else if (r.state === 'air') {
      this.snowFilter.frequency.setTargetAtTime(r.wingsOpen ? 1350 : 520, now, 0.08);
      this.snowGain.gain.setTargetAtTime(r.wingsOpen ? 0.14 : 0.045, now, 0.08);
    } else {
      this.snowGain.gain.setTargetAtTime(0.02, now, 0.05);
    }

    // Rail metallic sing
    if (r.state === 'rail') {
      this.railOsc.frequency.setTargetAtTime(185 + r.vs * 2.8, now, 0.04);
      this.railGain.gain.setTargetAtTime(0.09, now, 0.03);
    } else {
      this.railGain.gain.setTargetAtTime(0.0, now, 0.04);
    }

    // Adaptive 168 BPM Arcade Drum-and-Bass / Synth Pulse (16th note = 0.0893s)
    if (this.musicEnabled) {
      this.stepTimer += dt;
      const stepSec = 60 / 168 / 4;
      while (this.stepTimer >= stepSec) {
        this.stepTimer -= stepSec;
        this._triggerBeatStep(this.beatIdx, r.boosting || game.tricks.frenzyTimer > 0, game.tricks.comboMult);
        this.beatIdx = (this.beatIdx + 1) % 16;
      }
    }
  }

  _triggerBeatStep(step, highOctane, comboMult) {
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Breakbeat Kick on 0 & 10
    if (step === 0 || step === 10) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(135, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.09);
      g.gain.setValueAtTime(highOctane ? 0.22 : 0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.12);
    }

    // Snare snap on 4 & 12
    if (step === 4 || step === 12) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.06);
      g.gain.setValueAtTime(highOctane ? 0.14 : 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    }

    // Driving bassline / arpeggio opens up dynamically with Combo & Overdrive!
    const notes = [110, 110, 130.81, 146.83, 164.81, 146.83, 130.81, 196.0];
    if (step % 2 === 0 && (highOctane || comboMult >= 3 || step % 4 === 0)) {
      const osc = ctx.createOscillator();
      osc.type = highOctane ? 'sawtooth' : 'triangle';
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = highOctane ? 1850 : 620 + Math.min(800, comboMult * 55);

      const g = ctx.createGain();
      const f = notes[(step >> 1) % notes.length] * (highOctane && step % 4 === 2 ? 2 : 1);
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(highOctane ? 0.095 : 0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  playEvent(ev, comboMult = 1) {
    if (!this.started || !this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;

    if (ev.type === 'launch') {
      this._tone(260, 540, 0.14, 'sine', 0.18, t);
    } else if (ev.type === 'land') {
      if (ev.grade === 'STOMPED!') {
        this._tone(120, 48, 0.16, 'sine', 0.28, t);
        const pitch = 440 * Math.pow(1.06, Math.min(12, comboMult));
        this._tone(pitch, pitch * 1.5, 0.18, 'triangle', 0.18, t + 0.02);
      } else if (ev.points > 0) {
        this._tone(330, 440, 0.12, 'triangle', 0.14, t);
      }
    } else if (ev.type === 'shard') {
      this._tone(880, 1320, 0.08, 'sine', 0.09, t);
    } else if (ev.type === 'boostPad' || ev.type === 'wingsOpen') {
      this._tone(220, 660, 0.22, 'sawtooth', 0.14, t);
    } else if (ev.type === 'skyHoop') {
      this._tone(523.25, 1046.5, 0.24, 'triangle', 0.22, t);
    } else if (ev.type === 'breakerStart' || ev.type === 'breakerLetter') {
      this._tone(392, 784, 0.26, 'sawtooth', 0.18, t);
      this._tone(587.33, 1174.66, 0.28, 'triangle', 0.16, t + 0.06);
    } else if (ev.type === 'bail') {
      this._tone(160, 52, 0.28, 'sawtooth', 0.22, t);
    } else if (ev.type === 'reshred') {
      this._tone(330, 660, 0.15, 'triangle', 0.18, t);
    }
  }

  _tone(f0, f1, dur, type, vol, startTime) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), startTime + dur);
    g.gain.setValueAtTime(vol, startTime);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }
}
