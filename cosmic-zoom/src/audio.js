/**
 * CosmicAudioEngine - Procedural Web Audio Synthesizer
 * Zero external audio files required, ultra-low latency, tailored for WebXR Meta Quest 3.
 */

class CosmicAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.isMuted = false;
    this.currentStage = 0;

    // Ambient nodes
    this.ambientOsc1 = null;
    this.ambientOsc2 = null;
    this.ambientFilter = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      this.ctx = new AudioContextClass();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.35, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
      this.ambientGain.connect(this.masterGain);

      this.setupAmbientDrone();
      this.initialized = true;
    } catch (e) {
      console.warn('AudioContext initialization failed:', e);
    }
  }

  ensureContext() {
    if (!this.initialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setupAmbientDrone() {
    // Continuous background ambient drone disabled as requested.
    // Preserves crisp audio performance and silences background noise while keeping all interactive sound effects.
    this.stopAmbientDrone();
  }

  stopAmbientDrone() {
    if (this.ambientOsc1) {
      try { this.ambientOsc1.stop(); this.ambientOsc1.disconnect(); } catch (e) {}
      this.ambientOsc1 = null;
    }
    if (this.ambientOsc2) {
      try { this.ambientOsc2.stop(); this.ambientOsc2.disconnect(); } catch (e) {}
      this.ambientOsc2 = null;
    }
    if (this.ambientFilter) {
      try { this.ambientFilter.disconnect(); } catch (e) {}
      this.ambientFilter = null;
    }
    if (this.ambientGain && this.ctx) {
      try { this.ambientGain.gain.setValueAtTime(0.0, this.ctx.currentTime); } catch (e) {}
    }
  }

  updateStageAmbient(stageIndex) {
    this.currentStage = stageIndex;
    // Ambient drone disabled; return early so no audio background is produced
    if (!this.ctx || !this.ambientFilter || !this.ambientOsc1) return;
  }

  playPinch(pitch = 1.0) {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(580 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(240 * pitch, t + 0.08);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.09);
  }

  playZoom(speed = 1.0) {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, t);
    osc.frequency.exponentialRampToValueAtTime(320 * Math.max(0.5, speed), t + 0.35);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(1400, t + 0.35);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.42);
  }

  playClick() {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.04);

    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.05);
  }

  playChirp(type = 'happy') {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;

    const notes = type === 'happy' ? [523.25, 659.25, 783.99, 1046.5] :
                  type === 'curious' ? [440, 554.37, 659.25] :
                  type === 'excited' ? [659.25, 880, 1174.66, 1318.51] :
                  [392, 440, 523.25];

    notes.forEach((freq, idx) => {
      const start = t + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.05, start + 0.05);

      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.055);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + 0.06);
    });
  }

  playQuantumHit(collapsed = false) {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = collapsed ? 'sine' : 'triangle';
    const freq = collapsed ? 320 : (600 + Math.random() * 400);
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.7, t + 0.06);

    gain.gain.setValueAtTime(collapsed ? 0.22 : 0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.07);
  }

  playOrbitalShift() {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(1200, t + 0.28);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.32);
  }

  playHeartbeat() {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;

    // Lub (low deep pulse)
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(65, t);
    osc1.frequency.exponentialRampToValueAtTime(35, t + 0.12);
    gain1.gain.setValueAtTime(0.35, t);
    gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc1.connect(gain1);
    gain1.connect(this.masterGain);
    osc1.start(t);
    osc1.stop(t + 0.14);

    // Dub (slightly higher pulse shortly after)
    const t2 = t + 0.18;
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(80, t2);
    osc2.frequency.exponentialRampToValueAtTime(40, t2 + 0.1);
    gain2.gain.setValueAtTime(0.25, t2);
    gain2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.11);
    osc2.connect(gain2);
    gain2.connect(this.masterGain);
    osc2.start(t2);
    osc2.stop(t2 + 0.12);
  }

  playSuccess() {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C major 9th
    chord.forEach((freq, idx) => {
      const start = t + idx * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  // --- Quantum QCD & Confinement Audio Synthesizers ---

  startGluonTension() {
    if (!this.ensurePlayable()) return;
    if (this.gluonOsc) return;

    try {
      const t = this.ctx.currentTime;
      this.gluonOsc = this.ctx.createOscillator();
      this.gluonOsc.type = 'sawtooth';
      this.gluonOsc.frequency.setValueAtTime(140, t);

      this.gluonFilter = this.ctx.createBiquadFilter();
      this.gluonFilter.type = 'lowpass';
      this.gluonFilter.frequency.setValueAtTime(320, t);
      this.gluonFilter.Q.setValueAtTime(4.0, t);

      this.gluonGain = this.ctx.createGain();
      this.gluonGain.gain.setValueAtTime(0.01, t);
      this.gluonGain.gain.linearRampToValueAtTime(0.08, t + 0.05);

      this.gluonOsc.connect(this.gluonFilter);
      this.gluonFilter.connect(this.gluonGain);
      this.gluonGain.connect(this.masterGain);

      this.gluonOsc.start(t);
    } catch (e) {
      console.warn('startGluonTension error:', e);
    }
  }

  updateGluonTension(tension01) {
    if (!this.ensurePlayable() || !this.gluonOsc || !this.gluonFilter) return;
    try {
      const t = this.ctx.currentTime;
      const clamped = Math.max(0, Math.min(1, tension01));
      // Frequency ramps up from 140Hz to 680Hz as tension builds
      const freq = 140 + clamped * 540;
      this.gluonOsc.frequency.setTargetAtTime(freq, t, 0.03);
      this.gluonFilter.frequency.setTargetAtTime(320 + clamped * 1200, t, 0.03);
      if (this.gluonGain) {
        this.gluonGain.gain.setTargetAtTime(0.05 + clamped * 0.16, t, 0.03);
      }
    } catch (e) {}
  }

  stopGluonTension() {
    if (!this.gluonOsc) return;
    try {
      const t = this.ctx?.currentTime || 0;
      if (this.gluonGain && this.ctx) {
        this.gluonGain.gain.linearRampToValueAtTime(0.001, t + 0.08);
      }
      setTimeout(() => {
        if (this.gluonOsc) {
          try { this.gluonOsc.stop(); } catch (e) {}
          this.gluonOsc = null;
          this.gluonFilter = null;
          this.gluonGain = null;
        }
      }, 90);
    } catch (e) {
      this.gluonOsc = null;
    }
  }

  playGluonSnap() {
    if (!this.ensurePlayable()) return;
    this.stopGluonTension();
    const t = this.ctx.currentTime;

    // High energy snap crackle
    const snapOsc = this.ctx.createOscillator();
    const snapGain = this.ctx.createGain();
    snapOsc.type = 'sawtooth';
    snapOsc.frequency.setValueAtTime(1400, t);
    snapOsc.frequency.exponentialRampToValueAtTime(180, t + 0.12);

    snapGain.gain.setValueAtTime(0.4, t);
    snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    snapOsc.connect(snapGain);
    snapGain.connect(this.masterGain);
    snapOsc.start(t);
    snapOsc.stop(t + 0.15);

    // Deep sub-bass energy detonation
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(95, t);
    subOsc.frequency.exponentialRampToValueAtTime(32, t + 0.4);

    subGain.gain.setValueAtTime(0.5, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(t);
    subOsc.stop(t + 0.48);
  }

  playMesonBorn() {
    if (!this.ensurePlayable()) return;
    const t = this.ctx.currentTime;
    // Harmonic celestial triad (E=mc^2 birth chime)
    const freqs = [659.25, 830.61, 987.77, 1318.51];
    freqs.forEach((f, i) => {
      const start = t + i * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * 1.02, start + 0.4);

      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  }

  playElasticSnap() {
    if (!this.ensurePlayable()) return;
    this.stopGluonTension();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.12);

    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  toggleMute() {
    this.ensureContext();
    this.isMuted = !this.isMuted;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.35, this.ctx.currentTime);
    }
    return this.isMuted;
  }

  ensurePlayable() {
    if (this.isMuted) return false;
    this.ensureContext();
    return this.initialized && this.ctx && this.ctx.state === 'running';
  }
}

export const audio = new CosmicAudioEngine();
