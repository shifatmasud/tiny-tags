class TinySoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur = 0.055, peak = 0.028, type = 'sine', delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  tap() { this.tone(440, 0.044, 0.026, 'sine', 0); }
  chapter(pitch) { this.tone(pitch || 523.25, 0.06, 0.024, 'sine', 0); }
  select() { this.tone(523.25, 0.06, 0.03, 'sine', 0); this.tone(659.25, 0.075, 0.024, 'sine', 0.038); }
  deselect() { this.tone(440, 0.055, 0.024, 'sine', 0); this.tone(329.63, 0.065, 0.02, 'sine', 0.03); }
  copy() { this.tone(587.33, 0.065, 0.032, 'sine', 0); this.tone(880, 0.1, 0.026, 'sine', 0.05); }
  open() { this.tone(392, 0.055, 0.024, 'sine', 0); this.tone(523.25, 0.085, 0.022, 'sine', 0.04); }
  close() { this.tone(440, 0.05, 0.022, 'sine', 0); this.tone(349.23, 0.075, 0.018, 'sine', 0.035); }
}

export const Sound = new TinySoundEngine();
