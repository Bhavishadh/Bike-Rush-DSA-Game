/**
 * Procedural Web Audio API sound engine for realistic motorcycle RPM growl,
 * nitro jet boost, near-miss whoosh, countdown tones, and crash impacts.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineGain = null;
    this.oscPrimary = null;
    this.oscSub = null;
    this.oscHarmonic = null;
    this.engineFilter = null;
    this.nitroGain = null;
    this.nitroNoise = null;
    this.enabled = true;
    this.volume = 0.7;
    this.running = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setSettings({ masterVolume, engineAudio }) {
    if (typeof masterVolume === "number") this.volume = masterVolume;
    if (typeof engineAudio === "boolean") this.enabled = engineAudio;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.04);
    }
  }

  startEngine() {
    if (!this.ensureContext() || this.running) return;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 320;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.12;

    this.oscPrimary = this.ctx.createOscillator();
    this.oscPrimary.type = "sawtooth";
    this.oscPrimary.frequency.value = 55;

    this.oscSub = this.ctx.createOscillator();
    this.oscSub.type = "triangle";
    this.oscSub.frequency.value = 27.5;

    this.oscHarmonic = this.ctx.createOscillator();
    this.oscHarmonic.type = "square";
    this.oscHarmonic.frequency.value = 110;

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.value = 0.22;

    this.oscPrimary.connect(this.engineFilter);
    this.oscSub.connect(this.engineFilter);
    this.oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(this.engineFilter);

    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    // Filtered noise for nitro jet turbine
    const bufferSize = this.ctx.sampleRate * 1.5;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.nitroNoise = this.ctx.createBufferSource();
    this.nitroNoise.buffer = noiseBuffer;
    this.nitroNoise.loop = true;

    const nitroFilter = this.ctx.createBiquadFilter();
    nitroFilter.type = "bandpass";
    nitroFilter.frequency.value = 950;
    nitroFilter.Q.value = 1.2;

    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0.0;

    this.nitroNoise.connect(nitroFilter);
    nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);

    this.oscPrimary.start();
    this.oscSub.start();
    this.oscHarmonic.start();
    this.nitroNoise.start();
    this.running = true;
  }

  updateEngine(speedKmh, maxSpeedKmh, isNitro, isPaused) {
    if (!this.running || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (isPaused || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const ratio = Math.min(1.15, Math.max(0, speedKmh / Math.max(1, maxSpeedKmh)));
    // Simulated 6-speed transmission sawtooth RPM curve
    const gearFloat = Math.min(5.99, ratio * 6);
    const gearFrac = gearFloat - Math.floor(gearFloat);
    const rpmFactor = 0.35 + ratio * 0.45 + gearFrac * 0.38 + (isNitro ? 0.16 : 0);

    const baseFreq = 46 + rpmFactor * 145;
    this.oscPrimary.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
    this.oscHarmonic.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.04);

    this.engineFilter.frequency.setTargetAtTime(280 + rpmFactor * 1250, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.11 + ratio * 0.11, now, 0.05);
    this.nitroGain.gain.setTargetAtTime(isNitro ? 0.16 : 0.0, now, 0.06);
  }

  stopEngine() {
    if (!this.running) return;
    try {
      this.oscPrimary?.stop();
      this.oscSub?.stop();
      this.oscHarmonic?.stop();
      this.nitroNoise?.stop();
    } catch {
      // Ignore already stopped nodes
    }
    this.running = false;
  }

  playCountdownBeep(isGo = false) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGo ? "sawtooth" : "sine";
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.42 : 0.22));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.44 : 0.24));
  }

  playNearMiss() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playCrash(fatal = false) {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const dur = fatal ? 0.65 : 0.3;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(fatal ? 1100 : 750, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(fatal ? 0.45 : 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  playUiClick() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}
