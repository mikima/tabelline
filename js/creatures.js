// Animaletti (fuliggini) che cadono, atterrano, ed esplodono. Particelle per gli effetti.

class Creature {
  constructor(x, y, r, color, vy) {
    this.x = x;
    this.y = y;
    this.r = r;
    this.color = color;
    this.vy = vy;
    this.alive = true;
    this.dying = false;
    this.deathT = 0; // 0..1
    this.spikeCount = CONFIG.explosions.spikeCountMin + Math.floor(Math.random() * CONFIG.explosions.spikeCountVariance);
    this.spikeSeed = Math.random() * Math.PI * 2;
    const styles = CONFIG.explosions.deathStyles;
    this.deathStyle = styles[Math.floor(Math.random() * styles.length)];
  }

  update(dt) {
    if (this.dying) {
      this.deathT += dt / CONFIG.explosions.deathDurationSec;
      if (this.deathT >= 1) this.alive = false;
      return;
    }
    this.y += this.vy * dt;
  }

  startDeath() {
    this.dying = true;
    this.deathT = 0;
  }

  draw(ctx) {
    if (this.dying) {
      if (this.deathStyle === "deflate") {
        this.drawDeflate(ctx);
      } else {
        this.drawPop(ctx);
      }
      return;
    }
    drawBlob(ctx, this.x, this.y, this.r, this.color, this.spikeCount, this.spikeSeed);
  }

  // Stile "pop": si gonfia leggermente e sparisce in una dissolvenza rapida.
  drawPop(ctx) {
    const scale = 1 + this.deathT * 0.6;
    const alpha = 1 - this.deathT;
    ctx.save();
    ctx.globalAlpha = Math.max(alpha, 0);
    ctx.translate(this.x, this.y);
    ctx.scale(scale, scale);
    drawBlob(ctx, 0, 0, this.r, this.color, this.spikeCount, this.spikeSeed);
    ctx.restore();
  }

  // Stile "deflate": si appiattisce come se si sgonfiasse, gli occhi
  // crescono a dismisura e il colore vira al grigio prima di svanire.
  drawDeflate(ctx) {
    const ex = CONFIG.explosions;
    const t = this.deathT;
    const scaleX = 1 + t * ex.deflateWidenX;
    const scaleY = Math.max(0.05, 1 - t * ex.deflateSquashY);
    const eyeScale = 1 + t * ex.deflateEyeGrowth;
    const color = lerpColor(this.color, ex.deflateGreyColor, Math.min(1, t / ex.deflateFadeStart));
    const fadeT = Math.max(0, (t - ex.deflateFadeStart) / (1 - ex.deflateFadeStart));
    ctx.save();
    ctx.globalAlpha = Math.max(1 - fadeT, 0);
    ctx.translate(this.x, this.y);
    ctx.scale(scaleX, scaleY);
    drawBlob(ctx, 0, 0, this.r, color, this.spikeCount, this.spikeSeed, eyeScale);
    ctx.restore();
  }
}

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawBlob(ctx, x, y, r, color, spikeCount, spikeSeed, eyeScale) {
  eyeScale = eyeScale || 1;
  ctx.save();
  ctx.translate(x, y);

  // corpo fuzzy: cerchio + piccole punte intorno
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < spikeCount; i++) {
    const a0 = spikeSeed + (i / spikeCount) * Math.PI * 2;
    const a1 = spikeSeed + ((i + 0.5) / spikeCount) * Math.PI * 2;
    const rOuter = r * 1.18;
    if (i === 0) {
      ctx.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    }
    ctx.quadraticCurveTo(Math.cos(a1) * rOuter, Math.sin(a1) * rOuter, Math.cos(a0 + (Math.PI * 2) / spikeCount) * r, Math.sin(a0 + (Math.PI * 2) / spikeCount) * r);
  }
  ctx.closePath();
  ctx.fill();

  // occhi
  const eyeOffsetX = r * 0.32;
  const eyeOffsetY = -r * 0.05;
  const eyeR = r * 0.3 * eyeScale;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.fillStyle = "#ffffff";
    ctx.ellipse(side * eyeOffsetX, eyeOffsetY, eyeR, eyeR * 1.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = "#181018";
    ctx.arc(side * eyeOffsetX, eyeOffsetY + eyeR * 0.15, eyeR * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    const ex = CONFIG.explosions;
    const angle = Math.random() * Math.PI * 2;
    const speed = ex.particleSpeedMin + Math.random() * ex.particleSpeedRange;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.r = ex.particleRadiusMin + Math.random() * ex.particleRadiusRange;
    this.color = color;
    this.life = 0;
    this.maxLife = ex.particleLifeMinSec + Math.random() * ex.particleLifeRangeSec;
    this.alive = true;
  }

  update(dt) {
    this.life += dt;
    if (this.life >= this.maxLife) {
      this.alive = false;
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += CONFIG.explosions.particleGravity * dt;
    this.vx *= CONFIG.explosions.particleDrag;
  }

  draw(ctx) {
    const t = this.life / this.maxLife;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r * (1 - t * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function spawnExplosion(particles, creature, count) {
  const n = count || 10;
  for (let i = 0; i < n; i++) {
    particles.push(new Particle(creature.x, creature.y, creature.color));
  }
}
