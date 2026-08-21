// Persistenza statistiche, badge e progressi in localStorage.

const STORAGE_KEY = "tabelline_land_v1";
const BADGE_THRESHOLDS = [10, 50, 100];
const TOTAL_WORLDS = 10;

function defaultState() {
  const tables = {};
  for (let t = 1; t <= TOTAL_WORLDS; t++) {
    tables[t] = { correct: 0, wrong: 0, totalTimeMs: 0, attempts: 0 };
  }
  return {
    unlockedWorld: 2, // la tabellina dell'1 è considerata già acquisita: si parte con 1 e 2 sbloccate
    tables,
    badges: [], // array di id tipo "t3_50"
    mixHighScore: 0
  };
}

const Store = {
  _state: null,

  load() {
    if (this._state) return this._state;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this._state = Object.assign(defaultState(), parsed);
        // assicura che tutte le tabelline esistano anche se lo schema cambia
        const def = defaultState();
        this._state.tables = Object.assign(def.tables, parsed.tables || {});
      } else {
        this._state = defaultState();
      }
    } catch (e) {
      this._state = defaultState();
    }
    return this._state;
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._state));
    } catch (e) {
      // storage non disponibile: ignora silenziosamente
    }
  },

  isWorldUnlocked(n) {
    return n <= this.load().unlockedWorld;
  },

  unlockNext(n) {
    const s = this.load();
    if (n === s.unlockedWorld && n < TOTAL_WORLDS) {
      s.unlockedWorld = n + 1;
      this.save();
      return true;
    }
    return false;
  },

  // Registra un tentativo e ritorna eventuali nuovi badge sbloccati (array di {id, table, threshold})
  recordAttempt(table, correct, timeMs) {
    const s = this.load();
    const t = s.tables[table];
    const beforeCorrect = t.correct;
    t.attempts += 1;
    t.totalTimeMs += timeMs;
    if (correct) t.correct += 1;
    else t.wrong += 1;
    this.save();

    const newBadges = [];
    if (correct) {
      for (const threshold of BADGE_THRESHOLDS) {
        if (beforeCorrect < threshold && t.correct >= threshold) {
          const id = `t${table}_${threshold}`;
          if (!s.badges.includes(id)) {
            s.badges.push(id);
            newBadges.push({ id, table, threshold });
          }
        }
      }
      if (newBadges.length) this.save();
    }
    return newBadges;
  },

  getStats(table) {
    return this.load().tables[table];
  },

  hasBadge(table, threshold) {
    return this.load().badges.includes(`t${table}_${threshold}`);
  },

  getMixHighScore() {
    return this.load().mixHighScore || 0;
  },

  // Registra il punteggio di fine sessione Mix; ritorna true se è un nuovo record
  recordMixScore(score) {
    const s = this.load();
    if (score > (s.mixHighScore || 0)) {
      s.mixHighScore = score;
      this.save();
      return true;
    }
    return false;
  },

  reset() {
    this._state = defaultState();
    this.save();
  }
};
