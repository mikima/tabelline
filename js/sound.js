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
  },

  // Blip percussivo e corto, usato dagli animaletti che spariscono con lo stile "pop".
  pop(pitch) {
    try {
      const p = pitch || 1;
      this._tone(620 * p, 0.07, "square", 0, 0.05);
      this._tone(310 * p, 0.05, "square", 0.03, 0.03);
    } catch (e) {}
  },

  _noiseBuffer(ctx, duration) {
    const size = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  },

  // Sfrigolio breve (rumore filtrato), usato dagli animaletti che spariscono con lo stile "deflate".
  sizzle(pitch) {
    try {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const p = pitch || 1;
      const duration = 0.16;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(ctx, duration);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 2600 * p;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = 0.12;
      const t0 = ctx.currentTime;
      gain.gain.setValueAtTime(gain.gain.value, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    } catch (e) {}
  }
};

// Musica di sottofondo in loop, con tempo che accelera quando aumenta il
// pericolo. Finché CONFIG.music.srcUrl è vuoto, tutti i metodi non fanno
// nulla: basta impostare l'URL di un file audio per attivarla, senza
// toccare nient'altro.
const Music = {
  el: null,
  targetRate: 1,
  currentRate: 1,

  load(url, volume) {
    if (!url) return;
    this.el = new Audio(url);
    this.el.loop = true;
    this.el.volume = volume != null ? volume : 0.35;
    this.el.preload = "auto";
  },

  play() {
    if (!this.el) return;
    const p = this.el.play();
    if (p && p.catch) p.catch(() => {}); // autoplay bloccato finché l'utente non interagisce: ignora
  },

  stop() {
    if (!this.el) return;
    this.el.pause();
    this.el.currentTime = 0;
  },

  setTargetRate(rate) {
    this.targetRate = rate;
  },

  // Da chiamare ogni frame: avvicina gradualmente il playbackRate al target.
  update(dt, lerpSpeed) {
    if (!this.el) return;
    const speed = lerpSpeed || 2.5;
    this.currentRate += (this.targetRate - this.currentRate) * Math.min(1, speed * dt);
    this.el.playbackRate = this.currentRate;
  }
};
