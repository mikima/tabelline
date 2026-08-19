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
    this.spikeCount = 5 + Math.floor(Math.random() * 3);
    this.spikeSeed = Math.random() * Math.PI * 2;
  }

  update(dt) {
    if (this.dying) {
      this.deathT += dt / 0.35;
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
      const scale = 1 + this.deathT * 0.6;
      const alpha = 1 - this.deathT;
      ctx.save();
      ctx.globalAlpha = Math.max(alpha, 0);
      ctx.translate(this.x, this.y);
      ctx.scale(scale, scale);
      drawBlob(ctx, 0, 0, this.r, this.color, this.spikeCount, this.spikeSeed);
      ctx.restore();
      return;
    }
    drawBlob(ctx, this.x, this.y, this.r, this.color, this.spikeCount, this.spikeSeed);
  }
}

function drawBlob(ctx, x, y, r, color, spikeCount, spikeSeed) {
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
  const eyeR = r * 0.3;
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
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 160;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.r = 2 + Math.random() * 4;
    this.color = color;
    this.life = 0;
    this.maxLife = 0.4 + Math.random() * 0.3;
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
    this.vy += 200 * dt;
    this.vx *= 0.96;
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
