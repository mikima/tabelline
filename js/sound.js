// Piccoli effetti sonori generati via WebAudio, nessun asset esterno.

const Sound = {
  ctx: null,

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  },

  _tone(freq, duration, type, startDelay, gainVal) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.value = gainVal != null ? gainVal : 0.08;
    osc.connect(gain).connect(ctx.destination);
    const t0 = ctx.currentTime + (startDelay || 0);
    gain.gain.setValueAtTime(gain.gain.value, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  },

  correct() {
    try {
      this._tone(523.25, 0.12, "triangle", 0);
      this._tone(783.99, 0.16, "triangle", 0.08);
    } catch (e) {}
  },

  wrong() {
    try {
      this._tone(160, 0.25, "sawtooth", 0, 0.06);
    } catch (e) {}
  },

  megaray() {
    try {
      this._tone(90, 0.5, "sawtooth", 0, 0.1);
      this._tone(1200, 0.4, "square", 0.05, 0.04);
    } catch (e) {}
  },

  badge() {
    try {
      this._tone(523.25, 0.1, "triangle", 0);
      this._tone(659.25, 0.1, "triangle", 0.1);
      this._tone(987.77, 0.25, "triangle", 0.2);
    } catch (e) {}
  }
};
