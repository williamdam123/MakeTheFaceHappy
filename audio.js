export class GameAudio {
  constructor() {
    this.context = null;
    this.master = 2.7;
    this.musicVolume = 0.5;
    this.effectsVolume = 0.5;
    this.musicTimer = null;
    this.musicStep = 0;
    this.output = null;
  }

  start() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.output = this.context.createDynamicsCompressor();
      this.output.threshold.value = -3;
      this.output.knee.value = 6;
      this.output.ratio.value = 4;
      this.output.attack.value = 0.004;
      this.output.release.value = 0.14;
      this.output.connect(this.context.destination);
    }
    if (this.context.state === "suspended") this.context.resume();
    if (!this.musicTimer) {
      this.musicTimer = window.setInterval(() => this.playMusicNote(), 125);
      this.playMusicNote();
    }
  }

  setMusicVolume(value) { this.musicVolume = Number(value); }
  setEffectsVolume(value) { this.effectsVolume = Number(value); }
  pauseMusic(paused) {
    if (this.context && this.context.state !== "closed") {
      if (paused) this.context.suspend();
      else if (this.context.state === "suspended") this.context.resume();
    }
  }

  tone(frequency, duration, type, volume, delay = 0) {
    if (!this.context || volume <= 0) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(Math.max(volume * this.master, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.output || this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  playMusicNote() {
    if (!this.context || this.context.state !== "running" || this.musicVolume === 0) return;
    const step = this.musicStep % 16;
    const bassNotes = [110, 110, 82.41, 82.41, 98, 98, 73.42, 73.42];
    const melody = { 0: 261.63, 3: 311.13, 6: 392, 7: 466.16, 10: 392, 12: 311.13, 14: 261.63 };
    if (step === 0 || step === 8) this.playKick();
    if (step === 4 || step === 12) this.playSnare();
    if (step % 2 === 0) {
      this.noiseBurst(0.026, this.musicVolume * 0.045, 7200);
      this.tone(bassNotes[step / 2], 0.19, "sawtooth", this.musicVolume * 0.09);
    }
    if (Object.prototype.hasOwnProperty.call(melody, step)) {
      this.tone(melody[step], 0.115, "square", this.musicVolume * 0.1);
    }
    this.musicStep = (step + 1) % 16;
  }

  playKick() {
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(132, now);
    oscillator.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    gain.gain.setValueAtTime(this.musicVolume * this.master * 0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    oscillator.connect(gain);
    gain.connect(this.output || this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.16);
  }

  playSnare() {
    this.noiseBurst(0.11, this.musicVolume * 0.19, 1100);
    this.tone(185, 0.085, "triangle", this.musicVolume * 0.14);
  }

  noiseBurst(duration, volume, frequency) {
    const sampleRate = this.context.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.context.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    source.buffer = buffer;
    filter.type = "highpass";
    filter.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(Math.max(volume * this.master, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output || this.context.destination);
    source.start(now);
    source.stop(now + duration);
  }

  shoot() {
    this.start();
    this.tone(195, 0.09, "square", this.effectsVolume * 0.4);
    this.tone(92, 0.08, "triangle", this.effectsVolume * 0.42, 0.015);
  }

  hit() {
    this.start();
    this.tone(520, 0.07, "sine", this.effectsVolume * 0.32);
  }

  takedown() {
    this.start();
    this.tone(660, 0.11, "triangle", this.effectsVolume * 0.32);
    this.tone(880, 0.17, "sine", this.effectsVolume * 0.28, 0.09);
  }

  damage() {
    this.start();
    this.tone(145, 0.19, "sawtooth", this.effectsVolume * 0.34);
  }

  roundUp() {
    this.start();
    [523, 659, 784].forEach((note, i) => this.tone(note, 0.24, "sine", this.effectsVolume * 0.3, i * 0.12));
  }
}
