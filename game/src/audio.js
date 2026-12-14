/* Tiny Web Audio score: synthesized feedback only, with a mute-safe ambient drone. */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambient = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.18;
      this.master.connect(this.ctx.destination);
      this.startAmbient();
      return true;
    } catch { return false; }
  }

  startAmbient() {
    if (!this.ctx || this.ambient) return;
    const now = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;
    gain.connect(this.master);
    const low = this.ctx.createOscillator();
    const high = this.ctx.createOscillator();
    low.type = 'sine';
    high.type = 'triangle';
    low.frequency.value = 73.42;
    high.frequency.value = 146.83;
    low.detune.value = -6;
    high.detune.value = 4;
    low.connect(gain);
    high.connect(gain);
    low.start(now);
    high.start(now);
    this.ambient = { low, high, gain };
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.18, this.ctx.currentTime, 0.04);
  }

  tone(frequency, duration = 0.08, type = 'sine', volume = 0.2, delay = 0) {
    if (!this.ensure() || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  play(event) {
    if (!this.ensure() || this.muted) return;
    const notes = {
      select: [[360, 0.06, 'triangle', 0.13]],
      move: [[220, 0.07, 'sine', 0.1]],
      swing: [[125, 0.11, 'sawtooth', 0.15]],
      hit: [[180, 0.1, 'square', 0.16], [105, 0.14, 'sine', 0.11, 0.04]],
      crit: [[280, 0.08, 'square', 0.17], [420, 0.1, 'triangle', 0.16, 0.08], [620, 0.18, 'sine', 0.12, 0.16]],
      heal: [[540, 0.09, 'sine', 0.12], [720, 0.18, 'triangle', 0.1, 0.08]],
      death: [[210, 0.12, 'sawtooth', 0.13], [110, 0.28, 'sine', 0.12, 0.1]],
      victory: [[392, 0.13, 'triangle', 0.14], [523.25, 0.13, 'triangle', 0.14, 0.12], [659.25, 0.28, 'sine', 0.15, 0.24]],
      defeat: [[220, 0.2, 'sine', 0.12], [164.81, 0.3, 'triangle', 0.1, 0.18]]
    }[event] || [];
    for (const [frequency, duration, type, volume, delay] of notes) this.tone(frequency, duration, type, volume, delay || 0);
  }
}
