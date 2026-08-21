// Controller principale: schermate, canvas loop, domande, badge.

// ---------- Configurazione di gioco ----------
// Tutti i valori numerici che regolano la difficoltà e il feeling del
// gioco sono qui, in un unico posto. Cambia questi numeri per ritoccare
// il bilanciamento senza dover toccare la logica altrove.
const CONFIG = {
  world: {
    colors: [
      "#FF6B6B",
      "#FFA94D",
      "#FFD43B",
      "#69DB7C",
      "#38D9A9",
      "#3BC9DB",
      "#4DABF7",
      "#748FFC",
      "#B197FC",
      "#F783AC",
    ],
    // conteggio totale animaletti del livello n: countBase * ((n-1)^2 + 1)
    countBase: 50,
    // dimensione di ogni ondata a schermo: min(count, (waveBase + n*waveStep) * waveMultiplier)
    waveBase: 24,
    waveStep: 8,
    waveMultiplier: 100,
    // velocità di caduta (px/s): speedBase + n*speedStep, poi variata a caso
    speedBase: 3,
    speedStep: 2,
    speedVarianceMin: 0.8, // moltiplicatore minimo applicato alla velocità
    speedVarianceMax: 1.3, // moltiplicatore massimo applicato alla velocità
    // raggio animaletto (px): max(radiusMin, radiusBase - n*radiusStep)
    radiusMin: 3,
    radiusBase: 7,
    radiusStep: 0.6,
  },

  spawn: {
    sideMarginFactor: 1.5, // margine laterale = radius * questo valore
    widthShrinkFactor: 3, // larghezza utile di spawn = rect.width - radius*questo valore
    heightSpreadFactor: 1.2, // altezza sopra lo schermo da cui parte l'ondata = rect.height * questo valore
    topOffset: 30, // offset extra sopra lo schermo
  },

  floor: {
    marginFromBottom: 50, // distanza della linea di pericolo dal fondo canvas (px)
  },

  streak: {
    maxCharge: 5, // corrette di fila per la carica massima
    announceLevels: [2, 3, 4, 5], // a queste serie appare l'annuncio "Serie x N!"
  },

  explosions: {
    particlesNormal: 12, // particelle per esplosione singola
    particlesMaxCharge: 8, // particelle per esplosione durante la carica massima
    deathDurationSec: 0.35, // durata animazione di scomparsa di un animaletto
    spikeCountMin: 5, // punte minime del corpo fuzzy
    spikeCountVariance: 3, // punte aggiuntive casuali (0..variance-1)
    particleSpeedMin: 60,
    particleSpeedRange: 160,
    particleRadiusMin: 2,
    particleRadiusRange: 4,
    particleLifeMinSec: 0.4,
    particleLifeRangeSec: 0.3,
    particleGravity: 200,
    particleDrag: 0.96,
    // stili di scomparsa: scelto a caso per ogni animaletto
    deathStyles: ["pop", "deflate"],
    // "deflate": si appiattisce, gli occhi crescono, il colore vira al grigio
    deflateGreyColor: "#9a9aa5",
    deflateEyeGrowth: 1.2, // quanto crescono in più gli occhi (moltiplicatore aggiuntivo)
    deflateSquashY: 0.85, // quanto si appiattisce in verticale (0..1)
    deflateWidenX: 0.15, // quanto si allarga in orizzontale mentre si appiattisce
    deflateFadeStart: 0.7, // frazione della durata a cui inizia la dissolvenza finale
  },

  megaray: {
    visualDurationSec: 0.6,
  },

  mix: {
    maxChargeBonus: 200, // punti bonus extra quando scatta lo strike in modalità Mix
  },

  sound: {
    maxDeathSoundsPerBatch: 16, // limite di suoni contemporanei per non creare un muro di rumore
    deathSoundStaggerMs: 18, // ritardo tra un suono e il successivo (effetto "raffica")
    popPitchMin: 0.85,
    popPitchMax: 1.25,
    sizzlePitchMin: 0.8,
    sizzlePitchMax: 1.3,
  },

  music: {
    srcUrl: null, // imposta qui l'URL/percorso di un file audio per attivare la musica di sottofondo
    volume: 0.35,
    normalRate: 1.0, // velocità di riproduzione normale
    dangerRate: 1.4, // velocità quando si è in pericolo
    dangerHeightFraction: 0.75, // il pericolo scatta quando l'animaletto più basso supera questa frazione dell'altezza schermo
    rateLerpSpeed: 2.5, // quanto rapidamente il tempo si adegua al target (più alto = più rapido)
  },

  timings: {
    wrongAnswerDelayMs: 300, // pausa prima della prossima domanda dopo un errore
    nextQuestionDelayMs: 380, // pausa prima della prossima domanda dopo una risposta corretta
    levelCompleteDelayMs: 550, // pausa prima di mostrare "livello completato"
    maxChargeAnimDurationMs: 700, // durata animazione "carica massima" prima dello spazzamento
    badgePopupDurationMs: 2500, // durata visualizzazione popup badge
    gameOverDelayMs: 400, // pausa prima di mostrare "game over"
  },
};

function getWorldConfig(n) {
  const w = CONFIG.world;
  const count = w.countBase * ((n - 1) * (n - 1) + 1);
  return {
    table: n,
    color: w.colors[(n - 1) % w.colors.length],
    count,
    waveSize: Math.min(count, (w.waveBase + n * w.waveStep) * w.waveMultiplier),
    speed: w.speedBase + n * w.speedStep,
    radius: Math.max(w.radiusMin, w.radiusBase - n * w.radiusStep),
  };
}

// ---------- DOM refs ----------

const screens = {
  home: document.getElementById("screen-home"),
  game: document.getElementById("screen-game"),
  stats: document.getElementById("screen-stats"),
};
const worldGrid = document.getElementById("world-grid");
const btnMix = document.getElementById("btn-mix");
const btnStats = document.getElementById("btn-stats");
const btnStatsBack = document.getElementById("btn-stats-back");
const btnBack = document.getElementById("btn-back");
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const hudTable = document.getElementById("hud-table");
const hudRemaining = document.getElementById("hud-remaining");
const hudScoreEl = document.getElementById("hud-score");
const hudStreak = document.getElementById("hud-streak");
const questionText = document.getElementById("question-text");
const answerInput = document.getElementById("answer-input");
const btnVoice = document.getElementById("btn-voice");
const voiceStatusEl = document.getElementById("voice-status");
const levelCompleteOverlay = document.getElementById("level-complete-overlay");
const levelCompleteTitle = document.getElementById("level-complete-title");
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
let isMixMode = false;
let mixScore = 0;
let questionTable = 1;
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
  updateMixButtonLabel();
}

function updateMixButtonLabel() {
  const best = Store.getMixHighScore();
  btnMix.textContent = best > 0 ? `🎲 Modalità Mix — record: ${best}` : "🎲 Modalità Mix";
}

btnMix.addEventListener("click", () => startMix());
btnStats.addEventListener("click", () => {
  renderStats();
  showScreen("stats");
});
btnStatsBack.addEventListener("click", () => {
  showScreen("home");
});
btnBack.addEventListener("click", () => {
  if (isMixMode) Store.recordMixScore(mixScore);
  isMixMode = false;
  gameActive = false;
  stopLoop();
  Music.stop();
  VoiceInput.stop();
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
  floorY = rect.height - CONFIG.floor.marginFromBottom;
}
window.addEventListener("resize", () => {
  if (screens.game.classList.contains("active")) resizeCanvas();
});

// ---------- Avvio mondo ----------

function startWorld(n) {
  isMixMode = false;
  currentWorld = n;
  beginLevel(getWorldConfig(n), `✖️ Tabellina del ${n}`);
}

// Modalità Mix: propone moltiplicazioni pescate da tutte le tabelline
// sbloccate finora invece che da una sola. Difficoltà/aspetto presi dal
// mondo più avanzato già sbloccato.
function startMix() {
  isMixMode = true;
  currentWorld = Store.load().unlockedWorld;
  beginLevel(getWorldConfig(currentWorld), "🎲 Modalità Mix");
}

function beginLevel(cfg, hudText) {
  currentCfg = cfg;
  creatures = [];
  particles = [];
  streak = 0;
  mixScore = 0;
  megarayActive = false;
  gameActive = true;
  levelCompleteOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  updateStreakHud();
  hudRemaining.classList.toggle("hidden", isMixMode);
  hudScoreEl.classList.toggle("hidden", !isMixMode);
  updateScoreHud();

  showScreen("game");
  resizeCanvas();

  remainingToSpawn = cfg.count;
  hudTable.textContent = hudText;

  spawnWave(Math.min(remainingToSpawn, cfg.waveSize));
  updateRemainingHud();
  newQuestion();

  if (CONFIG.music.srcUrl && !Music.el) {
    Music.load(CONFIG.music.srcUrl, CONFIG.music.volume);
  }
  Music.play();

  if (!rafId) {
    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }
}

function spawnWave(count) {
  const rect = canvas.getBoundingClientRect();
  const cfg = currentCfg;
  const sp = CONFIG.spawn;
  const w = CONFIG.world;
  const unlockedWorld = Store.load().unlockedWorld;
  for (let i = 0; i < count; i++) {
    const x =
      cfg.radius * sp.sideMarginFactor +
      Math.random() * (rect.width - cfg.radius * sp.widthShrinkFactor);
    const y =
      -Math.random() * rect.height * sp.heightSpreadFactor - sp.topOffset;
    const vy =
      cfg.speed *
      (w.speedVarianceMin +
        Math.random() * (w.speedVarianceMax - w.speedVarianceMin));
    // in modalità Mix ogni animaletto ha un colore a caso tra quelli delle tabelline sbloccate
    const color = isMixMode
      ? w.colors[Math.floor(Math.random() * unlockedWorld) % w.colors.length]
      : cfg.color;
    creatures.push(new Creature(x, y, cfg.radius, color, vy));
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
  const alive = creatures.filter((c) => c.alive && !c.dying).length;
  hudRemaining.textContent = `👻 ${alive + remainingToSpawn}`;
}

function updateScoreHud() {
  hudScoreEl.textContent = `🏆 ${mixScore}`;
}

// Da chiamare dopo aver marcato creature come "dying": prosegue con la
// prossima domanda, fa partire l'ondata successiva se quella a schermo è
// esaurita. In modalità Mix non si conclude mai: si ricarica un nuovo lotto
// all'infinito, finché non si tocca il fondo. Nelle tabelline normali,
// invece, esaurito tutto si conclude il livello.
function afterDestruction() {
  gameActive = true;
  updateRemainingHud();
  const aliveOnScreen = creatures.filter((c) => c.alive && !c.dying).length;
  if (aliveOnScreen > 0) {
    setTimeout(newQuestion, CONFIG.timings.nextQuestionDelayMs);
    return;
  }
  if (remainingToSpawn > 0) {
    spawnWave(Math.min(remainingToSpawn, currentCfg.waveSize));
    updateRemainingHud();
    newQuestion();
    return;
  }
  if (isMixMode) {
    remainingToSpawn = currentCfg.count;
    spawnWave(Math.min(remainingToSpawn, currentCfg.waveSize));
    updateRemainingHud();
    newQuestion();
    return;
  }
  answerInput.disabled = true;
  gameActive = false;
  setTimeout(showLevelComplete, CONFIG.timings.levelCompleteDelayMs);
}

function updateStreakHud() {
  hudStreak.textContent = `🔥 ${streak}/${CONFIG.streak.maxCharge}`;
  hudStreak.classList.toggle(
    "hot",
    streak > 0 && streak >= CONFIG.streak.maxCharge - 2,
  );
}

// ---------- Domande ----------

function newQuestion() {
  const a = 1 + Math.floor(Math.random() * 10);
  const b = isMixMode
    ? 1 + Math.floor(Math.random() * Store.load().unlockedWorld)
    : currentWorld;
  questionTable = b;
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

// ---------- Input vocale ----------
// Il pulsante microfono coesiste con la digitazione: non c'è nessun
// interruttore di modalità, si tiene premuto per parlare o si digita, a scelta.

if (!VoiceInput.supported) {
  btnVoice.disabled = true;
  btnVoice.title = "Riconoscimento vocale non supportato in questo browser";
}

VoiceInput.onListeningChange = (isListening) => {
  btnVoice.classList.toggle("listening", isListening);
  voiceStatusEl.classList.toggle("hidden", !isListening);
};

VoiceInput.onResult = (value) => {
  if (!gameActive || answerLocked) return;
  if (value == null) {
    flashInput(false); // "non ho capito": stesso feedback visivo di una risposta errata, senza contare come tentativo
    return;
  }
  answerInput.value = String(value);
  submitAnswer();
};

VoiceInput.onError = () => {
  if (gameActive && !answerLocked) flashInput(false);
};

function startVoiceInput(e) {
  e.preventDefault();
  if (!gameActive || answerLocked) return;
  VoiceInput.start();
}
function stopVoiceInput(e) {
  e.preventDefault();
  VoiceInput.stop();
}

btnVoice.addEventListener("pointerdown", startVoiceInput);
btnVoice.addEventListener("pointerup", stopVoiceInput);
btnVoice.addEventListener("pointerleave", stopVoiceInput);
btnVoice.addEventListener("pointercancel", stopVoiceInput);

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
    const newBadges = Store.recordAttempt(questionTable, true, elapsed);
    Sound.correct();
    flashInput(true);
    queueBadges(newBadges);

    if (isMixMode) {
      mixScore += questionAnswer;
      updateScoreHud();
    }

    if (streak === CONFIG.streak.maxCharge) {
      if (isMixMode) {
        mixScore += CONFIG.mix.maxChargeBonus;
        updateScoreHud();
      }
      triggerMaxCharge();
      return;
    }

    if (CONFIG.streak.announceLevels.includes(streak)) announceStreak(streak);
    destroyLowest(
      Math.min(
        questionAnswer,
        creatures.filter((c) => c.alive && !c.dying).length,
      ),
    );
    afterDestruction();
  } else {
    streak = 0;
    updateStreakHud();
    Store.recordAttempt(questionTable, false, elapsed);
    Sound.wrong();
    flashInput(false);
    setTimeout(newQuestion, CONFIG.timings.wrongAnswerDelayMs);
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
    .filter((c) => c.alive && !c.dying)
    .sort((a, b) => b.y - a.y)
    .slice(0, count);
  for (const c of targets) {
    c.startDeath();
    spawnExplosion(particles, c, CONFIG.explosions.particlesNormal);
  }
  playDeathSounds(targets);
}

// Suona un "pop" o uno "sfrigolio" per ogni animaletto distrutto, a seconda
// del suo stile di scomparsa. Sfalsati nel tempo per un effetto a raffica,
// e limitati in numero per non creare un muro di rumore quando ne muoiono tanti insieme.
function playDeathSounds(targets) {
  const s = CONFIG.sound;
  const pool = targets.slice().sort(() => Math.random() - 0.5);
  const chosen = pool.slice(0, s.maxDeathSoundsPerBatch);
  chosen.forEach((c, i) => {
    setTimeout(() => {
      if (c.deathStyle === "deflate") {
        Sound.sizzle(
          s.sizzlePitchMin +
            Math.random() * (s.sizzlePitchMax - s.sizzlePitchMin),
        );
      } else {
        Sound.pop(
          s.popPitchMin + Math.random() * (s.popPitchMax - s.popPitchMin),
        );
      }
    }, i * s.deathSoundStaggerMs);
  });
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
    const targets = creatures.filter((c) => c.alive && !c.dying);
    for (const c of targets) {
      c.startDeath();
      spawnExplosion(particles, c, CONFIG.explosions.particlesMaxCharge);
    }
    playDeathSounds(targets);
    // Lo strike è un bonus "gratis": non deve ridurre il conteggio del
    // livello, che scende solo per risultati di moltiplicazioni corrette.
    // Rimettiamo in coda quanti ne abbiamo appena spazzati via, così
    // dovranno comunque essere sconfitti a suon di risposte giuste.
    remainingToSpawn += targets.length;
    streak = 0;
    updateStreakHud();
    afterDestruction();
  }, CONFIG.timings.maxChargeAnimDurationMs);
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
  }, CONFIG.timings.badgePopupDurationMs);
}

// ---------- Livello completato ----------

// La modalità Mix è infinita e non passa mai da qui: finisce solo con un
// game over (vedi sotto), dove si registra il punteggio.
function showLevelComplete() {
  levelCompleteTitle.textContent = "🎉 Mondo completato!";
  const wasLast = currentWorld >= TOTAL_WORLDS;
  Store.unlockNext(currentWorld);

  if (wasLast) {
    levelCompleteText.textContent = `Hai completato la tabellina del ${currentWorld}! Hai finito tutti i mondi disponibili, sei un campione! 🏆`;
    btnNextWorld.classList.add("hidden");
  } else {
    levelCompleteText.textContent = `Hai completato la tabellina del ${currentWorld}! Il prossimo mondo è ora sbloccato.`;
    btnNextWorld.textContent = "Prossimo mondo →";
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
  isMixMode = false;
  gameActive = false;
  stopLoop();
  Music.stop();
  VoiceInput.stop();
  renderWorldGrid();
  showScreen("home");
});

// ---------- Game over ----------

function triggerGameOver() {
  gameActive = false;
  answerInput.disabled = true;
  Sound.wrong();
  setTimeout(showGameOver, CONFIG.timings.gameOverDelayMs);
}

function showGameOver() {
  if (isMixMode) {
    const isRecord = Store.recordMixScore(mixScore);
    gameoverText.textContent = isRecord
      ? `Un animaletto ha toccato il fondo! Nuovo record: ${mixScore} 🏆`
      : `Un animaletto ha toccato il fondo! Punteggio: ${mixScore} (record: ${Store.getMixHighScore()})`;
  } else {
    gameoverText.textContent = `Un animaletto ha toccato il fondo nella tabellina del ${currentWorld}! Riprova.`;
  }
  gameoverOverlay.classList.remove("hidden");
}

btnRetry.addEventListener("click", () => {
  gameoverOverlay.classList.add("hidden");
  if (isMixMode) {
    startMix();
  } else {
    startWorld(currentWorld);
  }
});
btnGameoverMap.addEventListener("click", () => {
  gameoverOverlay.classList.add("hidden");
  isMixMode = false;
  gameActive = false;
  stopLoop();
  Music.stop();
  VoiceInput.stop();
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

  creatures = creatures.filter((c) => c.alive);

  let lowestY = -Infinity;
  for (const c of creatures) {
    if (c.alive && !c.dying && c.y > lowestY) lowestY = c.y;
  }
  const dangerY = rect.height * CONFIG.music.dangerHeightFraction;
  Music.setTargetRate(
    lowestY >= dangerY ? CONFIG.music.dangerRate : CONFIG.music.normalRate,
  );
  Music.update(dt, CONFIG.music.rateLerpSpeed);

  for (const p of particles) p.update(dt);
  particles = particles.filter((p) => p.alive);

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
    const alpha = Math.max(0, 1 - megarayT / CONFIG.megaray.visualDurationSec);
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
    const avg =
      s.attempts > 0
        ? (s.totalTimeMs / s.attempts / 1000).toFixed(1) + " s"
        : "—";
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
