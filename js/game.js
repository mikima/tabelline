// Controller principale: schermate, canvas loop, domande, badge.

const WORLD_COLORS = [
  "#FF6B6B", "#FFA94D", "#FFD43B", "#69DB7C", "#38D9A9",
  "#3BC9DB", "#4DABF7", "#748FFC", "#B197FC", "#F783AC"
];

const MAX_CHARGE = 7;
const STREAK_ANNOUNCE_LEVELS = [2, 3, 4, 5];

function getWorldConfig(n) {
  const count = 20 * ((n - 1) * (n - 1) + 1);
  return {
    table: n,
    color: WORLD_COLORS[(n - 1) % WORLD_COLORS.length],
    count,
    waveSize: Math.min(count, 12 + n * 4),
    speed: 20 + n * 4,
    radius: Math.max(6, 13 - n * 0.6)
  };
}

// ---------- DOM refs ----------

const screens = {
  home: document.getElementById("screen-home"),
  game: document.getElementById("screen-game"),
  stats: document.getElementById("screen-stats")
};
const worldGrid = document.getElementById("world-grid");
const btnStats = document.getElementById("btn-stats");
const btnStatsBack = document.getElementById("btn-stats-back");
const btnBack = document.getElementById("btn-back");
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const hudTable = document.getElementById("hud-table");
const hudRemaining = document.getElementById("hud-remaining");
const hudStreak = document.getElementById("hud-streak");
const questionText = document.getElementById("question-text");
const answerInput = document.getElementById("answer-input");
const levelCompleteOverlay = document.getElementById("level-complete-overlay");
const levelCompleteText = document.getElementById("level-complete-text");
const btnNextWorld = document.getElementById("btn-next-world");
const btnMap = document.getElementById("btn-map");
const statsTableWrap = document.getElementById("stats-table-wrap");
const badgesGrid = document.getElementById("badges-grid");
const badgePopup = document.getElementById("badge-popup");
const badgePopupIcon = document.getElementById("badge-popup-icon");
const badgePopupText = document.getElementById("badge-popup-text");
const streakAnnounceEl = document.getElementById("streak-announce");
const maxChargeEl = document.getElementById("maxcharge-announce");
const gameoverOverlay = document.getElementById("gameover-overlay");
const gameoverText = document.getElementById("gameover-text");
const btnRetry = document.getElementById("btn-retry");
const btnGameoverMap = document.getElementById("btn-gameover-map");
const btnReset = document.getElementById("btn-reset");
const resetConfirmOverlay = document.getElementById("reset-confirm-overlay");
const btnResetConfirm = document.getElementById("btn-reset-confirm");
const btnResetCancel = document.getElementById("btn-reset-cancel");

// ---------- Stato di gioco ----------

let currentWorld = 1;
let creatures = [];
let particles = [];
let streak = 0;
let questionAnswer = 0;
let questionStartTime = 0;
let answerLocked = false;
let floorY = 0;
let dpr = window.devicePixelRatio || 1;
let rafId = null;
let lastTime = null;
let megarayActive = false;
let megarayT = 0;
let badgeQueue = [];
let badgePopupBusy = false;
let gameActive = false;
let currentCfg = null;
let remainingToSpawn = 0;

function showScreen(name) {
  for (const key in screens) {
    screens[key].classList.toggle("active", key === name);
  }
}

// ---------- Home / mappa mondi ----------

function tierForCorrect(table) {
  if (Store.hasBadge(table, 100)) return "gold";
  if (Store.hasBadge(table, 50)) return "silver";
  if (Store.hasBadge(table, 10)) return "bronze";
  return null;
}

function renderWorldGrid() {
  worldGrid.innerHTML = "";
  for (let n = 1; n <= TOTAL_WORLDS; n++) {
    const unlocked = Store.isWorldUnlocked(n);
    const btn = document.createElement("button");
    btn.className = "world-tile";
    btn.disabled = !unlocked;
    btn.style.background = unlocked ? getWorldConfig(n).color : "";
    btn.innerHTML = unlocked
      ? `${n}<span class="wt-label">Tabellina</span>`
      : `🔒`;
    const tier = unlocked ? tierForCorrect(n) : null;
    if (tier) {
      const medal = { bronze: "🥉", silver: "🥈", gold: "🥇" }[tier];
      const star = document.createElement("span");
      star.className = "wt-stars";
      star.textContent = medal;
      btn.appendChild(star);
    }
    if (unlocked) {
      btn.addEventListener("click", () => startWorld(n));
    }
    worldGrid.appendChild(btn);
  }
}

btnStats.addEventListener("click", () => {
  renderStats();
  showScreen("stats");
});
btnStatsBack.addEventListener("click", () => {
  showScreen("home");
});
btnBack.addEventListener("click", () => {
  gameActive = false;
  stopLoop();
  levelCompleteOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  renderWorldGrid();
  showScreen("home");
});

// ---------- Canvas setup ----------

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  floorY = rect.height - 50;
}
window.addEventListener("resize", () => {
  if (screens.game.classList.contains("active")) resizeCanvas();
});

// ---------- Avvio mondo ----------

function startWorld(n) {
  currentWorld = n;
  currentCfg = getWorldConfig(n);
  creatures = [];
  particles = [];
  streak = 0;
  megarayActive = false;
  gameActive = true;
  levelCompleteOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  updateStreakHud();

  showScreen("game");
  resizeCanvas();

  remainingToSpawn = currentCfg.count;
  hudTable.textContent = `✖️ Tabellina del ${n}`;

  spawnWave(Math.min(remainingToSpawn, currentCfg.waveSize));
  updateRemainingHud();
  newQuestion();

  if (!rafId) {
    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }
}

function spawnWave(count) {
  const rect = canvas.getBoundingClientRect();
  const cfg = currentCfg;
  for (let i = 0; i < count; i++) {
    const x = cfg.radius * 1.5 + Math.random() * (rect.width - cfg.radius * 3);
    const y = -Math.random() * rect.height * 1.2 - 30;
    const vy = cfg.speed * (0.8 + Math.random() * 0.5);
    creatures.push(new Creature(x, y, cfg.radius, cfg.color, vy));
  }
  remainingToSpawn -= count;
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function updateRemainingHud() {
  const alive = creatures.filter(c => c.alive && !c.dying).length;
  hudRemaining.textContent = `👻 ${alive + remainingToSpawn}`;
}

// Da chiamare dopo aver marcato creature come "dying": prosegue con la
// prossima domanda, fa partire l'ondata successiva se quella a schermo è
// esaurita, oppure conclude il livello se non resta più nulla da far scendere.
function afterDestruction() {
  gameActive = true;
  updateRemainingHud();
  const aliveOnScreen = creatures.filter(c => c.alive && !c.dying).length;
  if (aliveOnScreen > 0) {
    setTimeout(newQuestion, 380);
    return;
  }
  if (remainingToSpawn > 0) {
    setTimeout(() => {
      spawnWave(Math.min(remainingToSpawn, currentCfg.waveSize));
      updateRemainingHud();
      newQuestion();
    }, 380);
    return;
  }
  answerInput.disabled = true;
  gameActive = false;
  setTimeout(showLevelComplete, 550);
}

function updateStreakHud() {
  hudStreak.textContent = `🔥 ${streak}/${MAX_CHARGE}`;
  hudStreak.classList.toggle("hot", streak > 0 && streak >= MAX_CHARGE - 2);
}

// ---------- Domande ----------

function newQuestion() {
  const a = 1 + Math.floor(Math.random() * 10);
  const b = currentWorld;
  questionAnswer = a * b;
  questionText.textContent = `${a} × ${b} = `;
  answerInput.value = "";
  answerLocked = false;
  answerInput.disabled = false;
  answerInput.focus();
  questionStartTime = performance.now();
}

answerInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") submitAnswer();
});

function submitAnswer() {
  if (answerLocked || !gameActive) return;
  const raw = answerInput.value.trim();
  if (raw === "") return;
  const value = parseInt(raw, 10);
  if (Number.isNaN(value)) return;

  const elapsed = performance.now() - questionStartTime;
  answerLocked = true;

  if (value === questionAnswer) {
    streak += 1;
    updateStreakHud();
    const newBadges = Store.recordAttempt(currentWorld, true, elapsed);
    Sound.correct();
    flashInput(true);
    queueBadges(newBadges);

    if (streak === MAX_CHARGE) {
      triggerMaxCharge();
      return;
    }

    if (STREAK_ANNOUNCE_LEVELS.includes(streak)) announceStreak(streak);
    destroyLowest(Math.min(questionAnswer, creatures.filter(c => c.alive && !c.dying).length));
    afterDestruction();
  } else {
    streak = 0;
    updateStreakHud();
    Store.recordAttempt(currentWorld, false, elapsed);
    Sound.wrong();
    flashInput(false);
    setTimeout(newQuestion, 300);
  }
}

function flashInput(correct) {
  answerInput.classList.remove("shake", "correct-flash");
  void answerInput.offsetWidth; // restart animazione
  answerInput.classList.add(correct ? "correct-flash" : "shake");
}

function destroyLowest(count) {
  if (count <= 0) return;
  const targets = creatures
    .filter(c => c.alive && !c.dying)
    .sort((a, b) => b.y - a.y)
    .slice(0, count);
  for (const c of targets) {
    c.startDeath();
    spawnExplosion(particles, c, 12);
  }
}

function announceStreak(n) {
  streakAnnounceEl.textContent = `🔥 Serie x${n}!`;
  streakAnnounceEl.classList.remove("hidden", "pop");
  void streakAnnounceEl.offsetWidth; // restart animazione
  streakAnnounceEl.classList.add("pop");
}

function triggerMaxCharge() {
  gameActive = false;
  answerInput.disabled = true;
  Sound.megaray();
  maxChargeEl.classList.remove("hidden", "pop");
  void maxChargeEl.offsetWidth; // restart animazione
  maxChargeEl.classList.add("pop");

  setTimeout(() => {
    maxChargeEl.classList.add("hidden");
    megarayActive = true;
    megarayT = 0;
    const targets = creatures.filter(c => c.alive && !c.dying);
    for (const c of targets) {
      c.startDeath();
      spawnExplosion(particles, c, 8);
    }
    streak = 0;
    updateStreakHud();
    afterDestruction();
  }, 700);
}

// ---------- Badge popup ----------

function queueBadges(newBadges) {
  if (!newBadges || !newBadges.length) return;
  badgeQueue.push(...newBadges);
  processBadgeQueue();
}

function processBadgeQueue() {
  if (badgePopupBusy || badgeQueue.length === 0) return;
  badgePopupBusy = true;
  const b = badgeQueue.shift();
  const tier = { 10: "bronze", 50: "silver", 100: "gold" }[b.threshold];
  const medal = { bronze: "🥉", silver: "🥈", gold: "🥇" }[tier];
  badgePopupIcon.className = `badge-popup-icon ${tier}`;
  badgePopupIcon.textContent = medal;
  badgePopupText.textContent = `Badge sbloccato!\n${b.threshold}× corrette — Tabellina del ${b.table}`;
  badgePopupText.style.whiteSpace = "pre-line";
  badgePopup.classList.remove("hidden");
  Sound.badge();

  setTimeout(() => {
    badgePopup.classList.add("hidden");
    badgePopupBusy = false;
    processBadgeQueue();
  }, 2500);
}

// ---------- Livello completato ----------

function showLevelComplete() {
  const wasLast = currentWorld >= TOTAL_WORLDS;
  Store.unlockNext(currentWorld);

  if (wasLast) {
    levelCompleteText.textContent = `Hai completato la tabellina del ${currentWorld}! Hai finito tutti i mondi disponibili, sei un campione! 🏆`;
    btnNextWorld.classList.add("hidden");
  } else {
    levelCompleteText.textContent = `Hai completato la tabellina del ${currentWorld}! Il prossimo mondo è ora sbloccato.`;
    btnNextWorld.classList.remove("hidden");
  }
  levelCompleteOverlay.classList.remove("hidden");
}

btnNextWorld.addEventListener("click", () => {
  levelCompleteOverlay.classList.add("hidden");
  startWorld(currentWorld + 1);
});
btnMap.addEventListener("click", () => {
  levelCompleteOverlay.classList.add("hidden");
  gameActive = false;
  stopLoop();
  renderWorldGrid();
  showScreen("home");
});

// ---------- Game over ----------

function triggerGameOver() {
  gameActive = false;
  answerInput.disabled = true;
  Sound.wrong();
  setTimeout(showGameOver, 400);
}

function showGameOver() {
  gameoverText.textContent = `Un animaletto ha toccato il fondo nella tabellina del ${currentWorld}! Riprova.`;
  gameoverOverlay.classList.remove("hidden");
}

btnRetry.addEventListener("click", () => {
  gameoverOverlay.classList.add("hidden");
  startWorld(currentWorld);
});
btnGameoverMap.addEventListener("click", () => {
  gameoverOverlay.classList.add("hidden");
  gameActive = false;
  stopLoop();
  renderWorldGrid();
  showScreen("home");
});

// ---------- Loop di rendering ----------

function loop(timestamp) {
  rafId = requestAnimationFrame(loop);
  if (lastTime == null) lastTime = timestamp;
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  const rect = canvas.getBoundingClientRect();

  for (const c of creatures) c.update(dt);

  if (gameActive) {
    for (const c of creatures) {
      if (c.alive && !c.dying && c.y + c.r >= floorY) {
        triggerGameOver();
        break;
      }
    }
  }

  creatures = creatures.filter(c => c.alive);

  for (const p of particles) p.update(dt);
  particles = particles.filter(p => p.alive);

  ctx.clearRect(0, 0, rect.width, rect.height);

  // linea di pericolo: toccarla è game over
  ctx.fillStyle = "rgba(255,92,92,0.12)";
  ctx.fillRect(0, floorY, rect.width, rect.height - floorY);
  ctx.fillStyle = "rgba(255,92,92,0.6)";
  ctx.fillRect(0, floorY, rect.width, 2);

  for (const c of creatures) c.draw(ctx);
  for (const p of particles) p.draw(ctx);

  if (megarayActive) {
    megarayT += dt;
    const alpha = Math.max(0, 1 - megarayT / 0.6);
    if (alpha <= 0) {
      megarayActive = false;
    } else {
      ctx.save();
      ctx.globalAlpha = alpha * 0.8;
      const grad = ctx.createLinearGradient(0, 0, rect.width, 0);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.5, "rgba(255, 244, 179, 0.9)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, rect.width, rect.height);
      ctx.restore();
    }
  }
}

// ---------- Statistiche ----------

function renderStats() {
  let html = `<table class="stats-table"><thead><tr>
    <th>Tabellina</th><th>Corrette</th><th>Sbagliate</th><th>Tempo medio</th>
  </tr></thead><tbody>`;
  for (let t = 1; t <= TOTAL_WORLDS; t++) {
    const s = Store.getStats(t);
    const avg = s.attempts > 0 ? (s.totalTimeMs / s.attempts / 1000).toFixed(1) + " s" : "—";
    html += `<tr><td>${t}</td><td>${s.correct}</td><td>${s.wrong}</td><td>${avg}</td></tr>`;
  }
  html += `</tbody></table>`;
  statsTableWrap.innerHTML = html;

  badgesGrid.innerHTML = "";
  for (let t = 1; t <= TOTAL_WORLDS; t++) {
    for (const threshold of BADGE_THRESHOLDS) {
      const tier = { 10: "bronze", 50: "silver", 100: "gold" }[threshold];
      const medal = { bronze: "🥉", silver: "🥈", gold: "🥇" }[tier];
      const unlocked = Store.hasBadge(t, threshold);
      const item = document.createElement("div");
      item.className = "badge-item" + (unlocked ? "" : " locked");
      item.innerHTML = `
        <div class="badge-icon ${tier}">${medal}</div>
        <div class="badge-label">Tab. ${t}<br>${threshold}×</div>
      `;
      badgesGrid.appendChild(item);
    }
  }
}

// ---------- Reset progressi ----------

btnReset.addEventListener("click", () => {
  resetConfirmOverlay.classList.remove("hidden");
});
btnResetCancel.addEventListener("click", () => {
  resetConfirmOverlay.classList.add("hidden");
});
btnResetConfirm.addEventListener("click", () => {
  Store.reset();
  resetConfirmOverlay.classList.add("hidden");
  renderStats();
  renderWorldGrid();
});

// ---------- Init ----------

renderWorldGrid();
showScreen("home");
