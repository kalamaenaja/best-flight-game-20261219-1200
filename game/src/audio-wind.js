// Sound from physics, no samples: wind rush follows airspeed, the variometer
// beeps faster and higher in lift and groans in sink, stall buffet rattles,
// birds chirp inside a thermal, touchdown thumps.
export class WindAudio {
  constructor() { this.ctx = null; this.muted = false; this.beepT = 0; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
      this.windSrc = this.ctx.createBufferSource(); this.windSrc.buffer = buf; this.windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter(); this.windFilter.type = "bandpass"; this.windFilter.frequency.value = 600; this.windFilter.Q.value = 0.6;
      this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.ctx.destination);
      this.windSrc.start();
    } catch { this.ctx = null; }
  }
  beep(freq, dur, gain = 0.05, type = "sine") {
    if (!this.ctx || this.muted) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(); o.stop(this.ctx.currentTime + dur);
  }
  update(f, dt) {
    if (!this.ctx) return;
    const flying = f.state === "flying";
    const target = this.muted || !flying ? 0 : Math.min(0.34, 0.03 + f.speed / 190);
    this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    this.windFilter.frequency.setTargetAtTime(320 + f.speed * 17, this.ctx.currentTime, 0.1);
    if (!flying || this.muted) return;
    this.beepT -= dt;
    if (f.vario > 0.4 && this.beepT <= 0) {
      this.beep(620 + f.vario * 130, 0.09, 0.045);
      this.beepT = Math.max(0.16, 0.62 - f.vario * 0.09);
    } else if (f.vario < -2.6 && this.beepT <= 0) {
      this.beep(210, 0.22, 0.03, "triangle");
      this.beepT = 0.55;
    }
    if (f.stalled && Math.random() < dt * 7) this.beep(90 + Math.random() * 40, 0.07, 0.06, "square");
    if (f.thermal && Math.random() < dt * 0.7) this.beep(2400 + Math.random() * 900, 0.06, 0.012);
  }
  touchdown(hard) { this.beep(hard ? 70 : 120, 0.35, 0.12, "triangle"); if (!hard) setTimeout(() => this.beep(880, 0.16, 0.05), 240); }
}
