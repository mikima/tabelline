// Input vocale in italiano: tieni premuto SPAZIO, pronuncia un numero (0-100),
// rilascia per inviarlo. Usa la Web Speech API nativa del browser (nessun
// servizio esterno configurato da noi qui): supportata in modo affidabile
// solo su Chrome/Edge desktop e Android — su altri browser VoiceInput.supported
// è false e la modalità resta disattivata, si continua a digitare come prima.

const ITALIAN_UNITS = ["zero", "uno", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove"];
const ITALIAN_TEENS = ["dieci", "undici", "dodici", "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove"];
const ITALIAN_TENS = [null, null, "venti", "trenta", "quaranta", "cinquanta", "sessanta", "settanta", "ottanta", "novanta"];

function numberToItalianWords(n) {
  if (n === 100) return "cento";
  if (n < 10) return ITALIAN_UNITS[n];
  if (n < 20) return ITALIAN_TEENS[n - 10];
  const tensDigit = Math.floor(n / 10);
  const unit = n % 10;
  const tensWord = ITALIAN_TENS[tensDigit];
  if (unit === 0) return tensWord;
  // "venti" + "uno" -> "ventuno", "venti" + "otto" -> "ventotto": si elide la vocale finale
  if (unit === 1 || unit === 8) return tensWord.slice(0, -1) + ITALIAN_UNITS[unit];
  return tensWord + ITALIAN_UNITS[unit];
}

const ITALIAN_NUMBER_WORDS = {};
for (let n = 0; n <= 100; n++) {
  ITALIAN_NUMBER_WORDS[numberToItalianWords(n)] = n;
}

function normalizeItalian(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // rimuove accenti (es. "ventitré" -> "ventitre")
    .replace(/[^a-z\s]/g, "")
    .trim();
}

// Prova a interpretare una trascrizione come numero: prima come cifre dirette
// (l'ASR a volte trascrive "18" invece di "diciotto"), poi come parola intera,
// poi cercando una singola parola-numero dentro una frase più lunga.
function parseSpokenNumber(transcript) {
  const clean = transcript.trim();
  const digitMatch = clean.match(/\d+/);
  if (digitMatch) {
    const v = parseInt(digitMatch[0], 10);
    if (v >= 0 && v <= 100) return v;
  }
  const norm = normalizeItalian(clean);
  if (Object.prototype.hasOwnProperty.call(ITALIAN_NUMBER_WORDS, norm)) {
    return ITALIAN_NUMBER_WORDS[norm];
  }
  for (const token of norm.split(/\s+/)) {
    if (Object.prototype.hasOwnProperty.call(ITALIAN_NUMBER_WORDS, token)) {
      return ITALIAN_NUMBER_WORDS[token];
    }
  }
  return null;
}

// Nessun toggle o modalità da attivare: il pulsante microfono è sempre lì
// vicino al campo di risposta, si tiene premuto per parlare, e coesiste con
// la digitazione normale (entrambi finiscono nello stesso answerInput).
const VoiceInput = {
  supported: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
  listening: false,
  _recognition: null,
  onResult: null, // (numeroOrNull) => void, impostata da game.js
  onListeningChange: null, // (bool) => void, impostata da game.js
  onError: null, // (stringaErrore) => void, impostata da game.js

  _ensureRecognition() {
    if (this._recognition || !this.supported) return this._recognition;
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new Ctor();
    r.lang = "it-IT";
    r.interimResults = false;
    r.maxAlternatives = 3;
    r.continuous = false;
    r.onresult = (e) => {
      const alternatives = e.results[0];
      let value = null;
      for (let i = 0; i < alternatives.length; i++) {
        value = parseSpokenNumber(alternatives[i].transcript);
        if (value != null) break;
      }
      if (this.onResult) this.onResult(value);
    };
    r.onerror = (e) => {
      this._setListening(false);
      if (this.onError) this.onError(e.error);
    };
    r.onend = () => this._setListening(false);
    this._recognition = r;
    return r;
  },

  _setListening(v) {
    this.listening = v;
    if (this.onListeningChange) this.onListeningChange(v);
  },

  start() {
    if (!this.supported || this.listening) return;
    const r = this._ensureRecognition();
    if (!r) return;
    try {
      r.start();
      this._setListening(true);
    } catch (e) {
      // già in ascolto o stato non valido: ignora
    }
  },

  stop() {
    if (!this._recognition || !this.listening) return;
    try {
      this._recognition.stop();
    } catch (e) {}
  }
};
