// =====================================================================
//  Quiz Show v2 – gemeinsamer Code für index.html, stream.html, regie.html
// =====================================================================
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getDatabase, ref, onValue } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
import {
  getAuth, initializeAuth, browserSessionPersistence, signInAnonymously, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

// ---------------------------------------------------------------------
//  Konfiguration
// ---------------------------------------------------------------------
export const firebaseConfig = {
  apiKey: "AIzaSyAU7dtiAr9KDQmhdRH-cjR6tnDG8kLvTcw",
  authDomain: "anime-quiz-4493d.firebaseapp.com",
  databaseURL: "https://anime-quiz-4493d-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "anime-quiz-4493d",
  storageBucket: "anime-quiz-4493d.firebasestorage.app",
  messagingSenderId: "1015653686178",
  appId: "1:1015653686178:web:ea128fb2eca382e86ab0fb",
  measurementId: "G-6C1ME2PJK2"
};

// v2 nutzt eigene Bereiche in der Datenbank – die alte Version (rooms/) bleibt unberührt.
export const ROOMS_ROOT = 'v2rooms';
export const SECRETS_ROOT = 'v2secrets';
export const ADMINS_ROOT = 'v2admins';

// Optional: TURN-Server für die Facecam (hilft, wenn Zuschauer hinter strengen Firewalls/Handynetz sitzen).
// Kostenlose Zugangsdaten gibt es z. B. bei metered.ca ("Open Relay") – einfach hier eintragen.
const TURN_SERVERS = [
  // { urls: 'turn:global.relay.metered.ca:80', username: 'DEIN_NAME', credential: 'DEIN_PASSWORT' },
  // { urls: 'turn:global.relay.metered.ca:443?transport=tcp', username: 'DEIN_NAME', credential: 'DEIN_PASSWORT' },
];

export const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    ...TURN_SERVERS
  ]
};

export const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
// Spielerseite: eigene Anmeldung pro Tab (mehrere Spieler im selben Browser möglich).
// Regie & Stream: Anmeldung bleibt im Browser gespeichert.
export const PER_TAB_AUTH = !/\/(regie|stream)\.html$/i.test(location.pathname);
export const auth = PER_TAB_AUTH ? initializeAuth(app, { persistence: browserSessionPersistence }) : getAuth(app);

// Zeit-Abgleich mit dem Server (für Timer & faire Anzeige)
let serverOffsetMs = 0;
onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
  serverOffsetMs = Number(snap.val() || 0);
});
export function serverNow() {
  return Date.now() + serverOffsetMs;
}

function getOrCreateSessionId() {
  const key = 'quiz_client_session_id';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = 'sess_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
    sessionStorage.setItem(key, id);
  }
  return id;
}

/** Eindeutige ID pro Browser-Tab (für WebRTC-Verbindungen). */
export const tabSessionId = getOrCreateSessionId();

/**
 * Meldet Spieler/Zuschauer anonym an. Auf der Spielerseite gilt die Anmeldung pro Tab
 * (bleibt beim Neuladen erhalten); nach dem Schließen holt ein geheimer Platz-Schlüssel den Platz zurück.
 * Falls "Anonym" in Firebase noch nicht aktiviert ist, läuft die Seite trotzdem
 * (dann mit einer Tab-ID), solange die Datenbank-Regeln das erlauben.
 */
export async function ensureAnonAuth() {
  const existing = await new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (u) => { unsub(); resolve(u); });
  });
  if (existing) return existing.uid;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  } catch (err) {
    console.warn('[Quiz v2] Anonyme Anmeldung nicht möglich – bitte in Firebase aktivieren (siehe SETUP.md).', err?.code || err);
    return tabSessionId;
  }
}

// ---------------------------------------------------------------------
//  Hilfsfunktionen
// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
//  Spieleranzahl (2–10, in der Regie einstellbar)
// ---------------------------------------------------------------------
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
let currentPlayerCount = 4;
export function clampPlayerCount(n) {
  const v = parseInt(n, 10);
  if (!Number.isFinite(v)) return 4;
  return Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, v));
}
/** Wird bei jedem Raum-Update aufgerufen, damit alle Listen die richtige Länge haben. */
export function setPlayerCountFromState(state) {
  currentPlayerCount = clampPlayerCount(state?.playerCount ?? 4);
  return currentPlayerCount;
}
export function getPlayerCount() {
  return currentPlayerCount;
}
/** [0, 1, …, Spieleranzahl-1] */
export function playerSlots() {
  return Array.from({ length: currentPlayerCount }, (_, i) => i);
}

export function sanitizeRoom(raw) {
  return String(raw || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'default';
}

/** Macht Text sicher für innerHTML (verhindert eingeschleusten Code über Namen/Antworten). */
export function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Erlaubt nur harmlose Medien-Adressen (keine javascript:-Links). */
export function safeMediaUrl(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^\s*(javascript|vbscript):/i.test(s)) return '';
  return s;
}

// ---------------------------------------------------------------------
//  Antworten prüfen
// ---------------------------------------------------------------------
function stripOptionPrefix(val) {
  // "A) Naruto" / "B: Bleach" -> "Naruto" (aber NICHT "E. Coli")
  return String(val || '').replace(/^\s*[A-Fa-f][\):]\s+/, '');
}

/** Vereinheitlicht Text: klein, ä->ae, Akzente weg, Satzzeichen weg. */
export function foldText(val) {
  return String(val ?? '')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' und ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeText(val) {
  return foldText(stripOptionPrefix(val));
}

const LEADING_ARTICLES = /^(the|der|die|das|ein|eine|a|an) /;

function compactForm(val) {
  return normalizeText(val).replace(LEADING_ARTICLES, '').replace(/ /g, '');
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

function typoTolerance(len) {
  if (len <= 3) return 0;
  if (len <= 6) return 1;
  if (len <= 11) return 2;
  return 3;
}

/** Vergleicht eine getippte Antwort tolerant (Umlaute, Leerzeichen, kleine Tippfehler). */
export function isFuzzyMatch(candidate, answer) {
  const c = compactForm(candidate);
  const a = compactForm(answer);
  if (!c || !a) return false;
  if (c === a) return true;
  // reine Zahlen nie "ungefähr" gleich werten
  if (/^\d+$/.test(c) || /^\d+$/.test(a)) return false;
  return levenshtein(c, a) <= typoTolerance(a.length);
}

export function parseStrictNumber(val) {
  let s = String(val ?? '').trim().toLowerCase().replace(/[\s'’_]/g, '');
  if (!s) return null;
  let mult = 1;
  // Kurzschreibweisen: 2k = 2.000 · 2m = 2.000.000 · 2b = 2.000.000.000 (auch Mio/Mrd/Tsd/Tausend…)
  const suffix = s.match(/(milliarden|milliarde|mrd|bn|b|millionen|million|mio|m|tausend|tsd|k)\.?$/);
  if (suffix) {
    const w = suffix[1];
    mult = (w === 'b' || w === 'bn' || w.startsWith('mrd') || w.startsWith('milliard')) ? 1e9
      : ((w === 'm' || w.startsWith('mio') || w.startsWith('million')) ? 1e6 : 1e3);
    s = s.slice(0, s.length - suffix[0].length);
  }
  if (/^[+-]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.'); // 1.000.000 oder 1.234,5
  } else {
    s = s.replace(',', '.');
  }
  if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
  const num = Number(s) * mult;
  return Number.isFinite(num) ? num : null;
}

/** Zahl schön mit Punkten formatieren (2000000 → „2.000.000“). */
export function formatNumberDe(n) {
  return Number(n).toLocaleString('de-DE', { maximumFractionDigits: 3 });
}

export function areAnswersNumericOnly(answersList) {
  const valid = (answersList || []).map((a) => String(a || '').trim()).filter(Boolean);
  if (!valid.length) return false;
  return valid.every((a) => parseStrictNumber(a) !== null);
}

export function computeClosestNumericWinners(candidatesBySlot, answersList) {
  const targetNums = (answersList || []).map(parseStrictNumber).filter((n) => n !== null);
  const winners = {};
  playerSlots().forEach((i) => { winners[i] = false; });
  if (!targetNums.length) return winners;

  const diffs = {};
  let bestDiff = Infinity;
  for (let i = 0; i < currentPlayerCount; i++) {
    const pNum = parseStrictNumber(candidatesBySlot[i]);
    if (pNum === null) continue;
    let minForPlayer = Infinity;
    for (const t of targetNums) {
      const d = Math.abs(pNum - t);
      if (d < minForPlayer) minForPlayer = d;
    }
    diffs[i] = minForPlayer;
    if (minForPlayer < bestDiff) bestDiff = minForPlayer;
  }

  if (!Number.isFinite(bestDiff)) return winners;
  for (let i = 0; i < currentPlayerCount; i++) {
    if (diffs[i] !== undefined && Math.abs(diffs[i] - bestDiff) < 1e-9) {
      winners[i] = true;
    }
  }
  return winners;
}

/**
 * Prüft eine Antwort. Bei Schätzfragen gewinnt, wer am nächsten dran ist.
 * opts.strict = true -> nur exakter Vergleich (für Auswahl-Optionen A/B/C/D).
 */
export function isAnswerMatch(candidate, answersList, allCandidatesMap = null, slotIdx = null, opts = {}) {
  const normCand = normalizeText(candidate);
  if (!normCand) return false;
  const validAnswers = (answersList || []).map(String).filter((a) => normalizeText(a));
  if (!validAnswers.length) return false;

  if (areAnswersNumericOnly(answersList) && allCandidatesMap && slotIdx !== null) {
    const numWinners = computeClosestNumericWinners(allCandidatesMap, answersList);
    return !!numWinners[slotIdx];
  }

  if (validAnswers.some((ans) => normalizeText(ans) === normCand)) return true;
  if (opts.strict) return false;
  return validAnswers.some((ans) => isFuzzyMatch(candidate, ans));
}

// ---------------------------------------------------------------------
//  Zustand normalisieren
// ---------------------------------------------------------------------
export function normalizePlayers(rawPlayers, count = currentPlayerCount) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const p = Array.isArray(rawPlayers) ? rawPlayers[i] : rawPlayers?.[i] ?? rawPlayers?.[String(i)];
    out.push({
      name: p?.name ?? `SPIELER ${i + 1}`,
      score: Number(p?.score ?? 0),
      eliminated: !!p?.eliminated,
      claimed: !!p?.claimed,
      ownerId: p?.ownerId ?? null,
      kickedAt: Number(p?.kickedAt ?? 0),
      online: p?.online ?? null,
      chips: Number(p?.chips ?? 0)
    });
  }
  return out;
}

export function normalizeIntermissionPlayers(raw) {
  const out = [];
  for (let i = 0; i < 2; i++) {
    const p = Array.isArray(raw) ? raw[i] : raw?.[i] ?? raw?.[String(i)];
    out.push({
      name: p?.name ?? `BO3-SPIELER ${i + 1}`,
      score: Number(p?.score ?? 0),
      claimed: !!p?.claimed,
      ownerId: p?.ownerId ?? null
    });
  }
  return out;
}

export function normalizeBo3Questions(rawQs) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const item = Array.isArray(rawQs) ? rawQs[i] : rawQs?.[i] ?? rawQs?.[String(i)];
    out.push({
      question: item?.question ?? '',
      answer: item?.answer ?? '',
      points: Number(item?.points ?? 1)
    });
  }
  return out;
}

/** Buzzer-Liste säubern und nach SERVER-Zeit sortieren (fair, egal wie die PC-Uhr steht). */
export function normalizeBuzzList(seqRaw, labelPrefix = 'SPIELER') {
  const list = Array.isArray(seqRaw)
    ? seqRaw
    : (seqRaw && typeof seqRaw === 'object' ? Object.values(seqRaw) : []);
  return list
    .filter((item) => item && item.slot !== undefined && item.slot !== null)
    .map((item) => ({
      slot: Number(item.slot),
      name: String(item.name || `${labelPrefix} ${Number(item.slot) + 1}`),
      at: Number(item.at || 0),
      buzzId: item.buzzId || ''
    }))
    .sort((a, b) => (a.at - b.at) || String(a.buzzId).localeCompare(String(b.buzzId)));
}

/** "Letzter Buzz" wird aus der Liste abgeleitet (Spieler dürfen das Feld nicht selbst schreiben). */
export function deriveLastBuzz(sequence, rawLast) {
  let newest = null;
  sequence.forEach((item) => {
    if (!newest || item.at >= newest.at) newest = item;
  });
  const derived = newest
    ? { id: newest.buzzId || `b${newest.at}_${newest.slot}`, slot: newest.slot, name: newest.name, rank: sequence.length, at: newest.at }
    : null;
  if (rawLast && rawLast.id && (!derived || Number(rawLast.id) > derived.at)) return rawLast;
  return derived;
}

export function normalizeBuzzerState(rawBuzzer) {
  const sequence = normalizeBuzzList(rawBuzzer?.sequence, 'SPIELER');
  return {
    open: !!rawBuzzer?.open,
    sequence,
    lastBuzz: deriveLastBuzz(sequence, rawBuzzer?.lastBuzz || null),
    // Steal: nach falscher Antwort dürfen die anderen buzzern; wer falsch lag, ist gesperrt
    steal: !!rawBuzzer?.steal,
    stealFrom: Number.isInteger(rawBuzzer?.stealFrom) ? rawBuzzer.stealFrom : null,
    blocked: rawBuzzer?.blocked && typeof rawBuzzer.blocked === 'object' ? rawBuzzer.blocked : {}
  };
}

export function normalizeBo3State(rawBo3) {
  const cleanSeq = normalizeBuzzList(rawBo3?.buzzerSequence, 'BO3-SPIELER');
  return {
    game: rawBo3?.game === 'bid' ? 'bid' : 'bo3', // welches Spiel läuft: BO3-Quiz oder „Ich biete mehr“
    active: !!rawBo3?.active,
    finished: !!rawBo3?.finished,
    pausedNormalQuiz: !!rawBo3?.pausedNormalQuiz,
    questionIndex: Math.max(0, Math.min(2, Number(rawBo3?.questionIndex ?? 0))),
    buzzerOpen: !!rawBo3?.buzzerOpen,
    buzzerSequence: cleanSeq,
    lastBuzz: deriveLastBuzz(cleanSeq, rawBo3?.lastBuzz || null),
    attemptedSlots: rawBo3?.attemptedSlots && typeof rawBo3.attemptedSlots === 'object' ? rawBo3.attemptedSlots : {},
    lastOutcomeText: rawBo3?.lastOutcomeText || '',
    revealAnswer: rawBo3?.revealAnswer ? String(rawBo3.revealAnswer) : '',
    winnerSound: rawBo3?.winnerSound || '',
    winnerTrigger: rawBo3?.winnerTrigger || null,
    questions: normalizeBo3Questions(rawBo3?.questions)
  };
}

export function getActivePlayersForAllPlay(currentState) {
  const players = normalizePlayers(currentState?.players);
  const claimedActive = players
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => p.claimed && !p.eliminated);
  if (claimedActive.length > 0) return claimedActive;
  return players
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => !p.eliminated);
}

export function haveAllPlayersAnswered(modalObj, currentState) {
  if (!modalObj) return false;
  const targets = getActivePlayersForAllPlay(currentState);
  if (!targets.length) return false;
  const lockedPicks = modalObj.lockedPicks || {};
  const lockedGuesses = modalObj.lockedGuesses || {};
  const picks = modalObj.picks || {};
  const guesses = modalObj.guesses || {};
  const duo = normalizeDuo(currentState?.duo);
  const answered = (idx) => String(guesses[idx] || picks[idx] || '').trim().length > 0 || !!(lockedGuesses[idx] || lockedPicks[idx]);
  // Duo-Modus: ein Spieler gilt als fertig, sobald sein Team geantwortet hat
  return targets.every(({ idx }) => teamMates(duo, idx).some(answered));
}

// ---------------------------------------------------------------------
//  Duo-Modus (Zweier-Teams im normalen Quiz)
// ---------------------------------------------------------------------
/** Standard-Teams: Platz 1+2, 3+4, … (bei ungerader Zahl spielt der letzte allein). */
export function defaultDuoTeams(count = getPlayerCount()) {
  const teams = [];
  for (let i = 0; i < count; i += 2) {
    teams.push({ name: `TEAM ${teams.length + 1}`, members: i + 1 < count ? [i, i + 1] : [i] });
  }
  return teams;
}

/** Liefert { enabled, teams:[{name, members:[slot,…]}] } – jeder Platz steckt in genau einem Team. */
export function normalizeDuo(raw, count = getPlayerCount()) {
  const enabled = !!raw?.enabled;
  const rawTeams = Array.isArray(raw?.teams) ? raw.teams : Object.values(raw?.teams || {});
  const seen = new Set();
  let teams = rawTeams.filter(Boolean).map((t, i) => {
    const mem = (Array.isArray(t.members) ? t.members : Object.values(t.members || {}))
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 0 && n < count && !seen.has(n) && seen.add(n));
    return { name: String(t.name || `TEAM ${i + 1}`).slice(0, 30), members: mem.slice(0, 2) };
  }).filter((t) => t.members.length);
  if (!rawTeams.length) return { enabled, teams: defaultDuoTeams(count) };
  // Plätze ohne Team (z. B. nach Erhöhen der Spielerzahl) automatisch zu Duos zusammenfassen:
  // zuerst Einzel-Teams auffüllen, dann die übrigen paarweise.
  const free = [];
  for (let i = 0; i < count; i++) if (!teams.some((t) => t.members.includes(i))) free.push(i);
  teams.forEach((t) => { if (t.members.length === 1 && free.length) t.members.push(free.shift()); });
  while (free.length) {
    teams.push({ name: `TEAM ${teams.length + 1}`, members: free.splice(0, 2) });
  }
  // zwei übrig gebliebene Einzel-Teams ebenfalls zusammenlegen
  let solos = teams.filter((t) => t.members.length === 1);
  while (solos.length >= 2) {
    solos[0].members.push(solos[1].members[0]);
    teams = teams.filter((t) => t !== solos[1]);
    solos = teams.filter((t) => t.members.length === 1);
  }
  teams = teams.slice(0, count);
  return { enabled, teams };
}

/**
 * Antworten pro Platz für die Auswertung. Im Duo-Modus bekommt jeder Platz die Antwort
 * seines Teams (die des Partners, der geantwortet hat) – so punkten beide gemeinsam.
 */
export function buildAnswerCandidates(modalObj, currentState) {
  const picks = modalObj?.picks || {};
  const guesses = modalObj?.guesses || {};
  const own = (i) => String(guesses[i] || picks[i] || '').trim();
  const duo = normalizeDuo(currentState?.duo);
  const out = {};
  for (let i = 0; i < getPlayerCount(); i++) {
    const who = teamMates(duo, i).find((m) => own(m));
    out[i] = who === undefined ? '' : own(who);
  }
  return out;
}

/** Index des Teams eines Platzes (oder -1). */
export function teamIndexOf(duo, slot) {
  if (!duo?.enabled) return -1;
  return duo.teams.findIndex((t) => t.members.includes(Number(slot)));
}

/** Alle Plätze im Team des Platzes (ohne Duo-Modus nur der Platz selbst). */
export function teamMates(duo, slot) {
  const t = teamIndexOf(duo, slot);
  return t >= 0 ? [...duo.teams[t].members] : [Number(slot)];
}

/** Antworten der offenen Frage – erst sichtbar, wenn die Regie sie freigibt. */
export function getRevealedAnswers(modalObj) {
  const raw = modalObj?.answers;
  const list = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.values(raw) : []);
  return list.map((a) => String(a || '').trim()).filter(Boolean);
}

// ---------------------------------------------------------------------
//  Countdown-Timer
// ---------------------------------------------------------------------
/** Liefert die Restsekunden eines laufenden Timers (oder null). */
export function getTimerRemaining(timerObj) {
  if (!timerObj || !timerObj.endsAt) return null;
  const msLeft = Number(timerObj.endsAt) - serverNow();
  return Math.max(0, Math.ceil(msLeft / 1000));
}


// ---------------------------------------------------------------------
//  v2: Update-Hinweis – neue Version auf GitHub erkennen und frisch laden
// ---------------------------------------------------------------------
export const BUILD = '20261230205545';
const APP_FILES = ['index.html', 'regie.html', 'stream.html', 'shared.js', 'poker-engine.js', 'poker-ui.js', 'bid-ui.js', 'bid-solutions.js',
  'poker-sounds.js', 'poker-fx.js', 'playercams.js', 'duo-ui.js'];

async function freshReload() {
  // Browser-Cache für alle Dateien erneuern, dann neu laden
  await Promise.all(APP_FILES.map((f) => fetch(f, { cache: 'reload' }).catch(() => {})));
  location.reload();
}

/**
 * Prüft jede Minute version.json. opts.auto = Funktion, die true liefert, wenn die Seite
 * jetzt still neu laden darf (Stream); sonst erscheint ein Knopf.
 */
export function startUpdateWatcher(opts = {}) {
  if (BUILD === 'dev' || !/^https?:/.test(location.protocol)) return;
  let shown = false;
  const check = async () => {
    try {
      const res = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const { build } = await res.json();
      if (!build || build === BUILD) return;
      if (typeof opts.auto === 'function') {
        let last = 0;
        try { last = Number(sessionStorage.getItem('quiz_v2_autoreload') || 0); } catch {}
        if (opts.auto() && Date.now() - last > 5 * 60 * 1000) {
          try { sessionStorage.setItem('quiz_v2_autoreload', String(Date.now())); } catch {}
          freshReload();
        }
        return;
      }
      if (shown) return;
      shown = true;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = '🔄 Neue Version verfügbar – jetzt laden';
      b.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;padding:12px 18px;border-radius:12px;border:2px solid #fde68a;' +
        'background:#f59e0b;color:#1c1207;font:900 14px system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.5);';
      b.addEventListener('click', () => { b.textContent = '⏳ Lade neue Version…'; freshReload(); });
      document.body.appendChild(b);
    } catch { /* offline – später nochmal */ }
  };
  setTimeout(check, 5000);
  setInterval(check, 60000);
}
