// =====================================================================
//  Schätz-Duell – Sounds (werden im Browser erzeugt, keine Audiodateien nötig)
// =====================================================================
import { normalizePoker } from './poker-engine.js';
import { getTimerRemaining } from './shared.js';
import { actionKind } from './poker-fx.js';

let ctx = null;
let noiseBuf = null;

function audio() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  if (!ctx) ctx = new C();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// Browser erlauben Ton erst nach einem Klick – beim ersten Klick freischalten
['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => audio(), { once: true, capture: true }));

function volume() {
  const v = parseInt(localStorage.getItem('quiz_local_volume') || '80', 10);
  const muted = localStorage.getItem('quiz_poker_sounds') === 'off';
  return muted ? 0 : (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 80) / 100;
}

function noise(c) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 1, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function out(c, gainValue) {
  const g = c.createGain();
  g.gain.value = gainValue * volume();
  g.connect(c.destination);
  return g;
}

/** Kurzer Sinus-Sweep (Grundbaustein für Energie-Sounds). */
function sweep(c, t, f0, f1, dur, type = 'sine', level = 0.3) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + Math.min(0.012, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out(c, level));
  o.start(t); o.stop(t + dur + 0.02);
}

/** Energie wird geladen: aufsteigende „Zap“-Impulse. */
function charge(count = 3, spacing = 0.06) {
  const c = audio(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  for (let i = 0; i < count; i++) {
    const t = t0 + i * spacing;
    const base = 520 + i * 70 + Math.random() * 40;
    sweep(c, t, base, base * 2.4, 0.09, 'sine', 0.22);
    sweep(c, t, base * 1.5, base * 3.2, 0.05, 'triangle', 0.07);
  }
}

/** Halten: zwei weiche, tiefe Digital-Blips. */
function hold() {
  const c = audio(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  [0, 0.12].forEach((d, i) => sweep(c, t0 + d, i ? 520 : 440, i ? 500 : 420, 0.09, 'square', 0.07));
}

/** Aussteigen: Energie fährt herunter. */
function powerDown() {
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.01;
  const o = c.createOscillator();
  const lp = c.createBiquadFilter();
  const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.55);
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2400, t);
  lp.frequency.exponentialRampToValueAtTime(200, t + 0.55);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  o.connect(lp); lp.connect(g); g.connect(out(c, 0.16));
  o.start(t); o.stop(t + 0.62);
}

/** Rauschen mit wanderndem Filter (Whoosh). */
function swoosh(dur = 0.35, from = 2400, to = 300, level = 0.5) {
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.01;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.4;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(out(c, level));
  src.start(t, 0, dur + 0.05);
}

/** Hinweis wird entschlüsselt: Daten-Zirpen, dann ein heller Akkord. */
function decrypt() {
  const c = audio(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  for (let i = 0; i < 9; i++) {
    const f = 900 + Math.random() * 1600;
    sweep(c, t0 + i * 0.035, f, f * 1.02, 0.03, 'square', 0.05);
  }
  tones([[880, 0.34, 0.14], [1318.5, 0.42, 0.3], [1760, 0.5, 0.35]], 'sine', 0.2);
}

/** Neue Runde: Energie fährt hoch. */
function powerUp() {
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.01;
  sweep(c, t, 110, 880, 0.7, 'sawtooth', 0.06);
  sweep(c, t, 220, 1760, 0.7, 'sine', 0.14);
  swoosh(0.7, 300, 3600, 0.25);
  tones([[1318.5, 0.68, 0.25]], 'triangle', 0.16);
}

/** Folge von Tönen: [[Frequenz, Start (s), Dauer (s)], …] */
function tones(list, type = 'triangle', level = 0.3) {
  const c = audio(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  list.forEach(([freq, start, dur]) => {
    const t = t0 + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out(c, level));
    o.start(t); o.stop(t + dur + 0.02);
  });
}

/** Volle Ladung: steigende Überladung, dann ein tiefer Schlag. */
function allIn() {
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.01;
  // Aufladen mit Flattern
  const o = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  const g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(90, t);
  o.frequency.exponentialRampToValueAtTime(900, t + 0.6);
  lfo.frequency.setValueAtTime(8, t);
  lfo.frequency.linearRampToValueAtTime(30, t + 0.6);
  lfoGain.gain.value = 0.5;
  lfo.connect(lfoGain); lfoGain.connect(g.gain);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.8, t + 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);
  o.connect(g); g.connect(out(c, 0.09));
  o.start(t); o.stop(t + 0.7); lfo.start(t); lfo.stop(t + 0.7);
  // Schlag + Entladung
  sweep(c, t + 0.62, 160, 38, 0.6, 'sine', 0.6);
  setTimeout(() => swoosh(0.5, 4000, 400, 0.35), 620);
  setTimeout(() => charge(8, 0.035), 680);
}

function winFanfare() {
  tones([[523.25, 0, 0.16], [659.25, 0.13, 0.16], [783.99, 0.26, 0.16], [1046.5, 0.39, 0.5], [783.99, 0.6, 0.12], [1046.5, 0.72, 0.7]], 'triangle', 0.28);
  tones([[2093, 0.4, 0.2], [2637, 0.5, 0.2], [3136, 0.6, 0.3]], 'sine', 0.06);
  setTimeout(() => charge(10, 0.045), 450);
}

function yourTurn() {
  tones([[987.77, 0, 0.18], [1318.5, 0.12, 0.35]], 'sine', 0.3);
}

function tick(last) {
  tones([[last ? 1760 : 1200, 0, 0.06]], 'square', 0.06);
}

/** Zum Ausprobieren (z. B. in der Regie). */
export const pokerSfx = { charge, hold, powerDown, swoosh, decrypt, powerUp, allIn, winFanfare, yourTurn, tick,
  // alte Namen (Regie-Testknöpfe älterer Versionen)
  chips: charge, knock: hold, cardFlip: decrypt, shuffle: powerUp };

/**
 * Vergleicht den neuen Zustand mit dem vorherigen und spielt passende Sounds.
 * Beim ersten Aufruf wird nur der Ausgangszustand gemerkt (kein Ton beim Laden der Seite).
 */
export function createPokerSoundWatcher(opts = {}) {
  let prev = null;
  let lastTickSecond = null;
  return {
    update(state, mySlot = null) {
      if (state?.mode !== 'poker') { prev = null; return; }
      const p = normalizePoker(state.poker);
      const snap = {
        handNo: p.handNo,
        stage: p.stage,
        hints: p.hints.length,
        answer: p.answer !== null,
        actionKey: p.lastAction ? `${p.handNo}-${p.lastAction.at}` : '',
        action: p.lastAction,
        turn: p.turn,
        allIn: Object.keys(p.allIn).length
      };
      if (!prev) { prev = snap; return; }
      if (state.poker?.settings?.sounds === false) { prev = snap; return; }
      if (snap.handNo > prev.handNo) powerUp();
      if (snap.actionKey && snap.actionKey !== prev.actionKey && snap.action) {
        const kind = actionKind(snap.action);
        if (kind === 'allin') allIn();
        else if (kind === 'fold') powerDown();
        else if (kind === 'check') hold();
        else if (kind === 'raise') charge(6, 0.05);
        else charge(3);
      }
      if (snap.hints > prev.hints || (snap.answer && !prev.answer && snap.stage !== 'showdown')) decrypt();
      if (snap.stage === 'showdown' && prev.stage !== 'showdown') setTimeout(winFanfare, 250);
      if (opts.yourTurn && mySlot !== null && snap.stage === 'betting' && snap.turn === mySlot &&
          (prev.turn !== mySlot || prev.stage !== 'betting' || snap.actionKey !== prev.actionKey)) {
        setTimeout(yourTurn, 350);
      }
      prev = snap;
    },
    /** Jede Sekunde aufrufen: tickt in den letzten 5 Sekunden der Tipp-Zeit. */
    timerTick(state) {
      if (state?.mode !== 'poker') return;
      const p = normalizePoker(state.poker);
      if (p.stage !== 'answering' || !p.timer || state.poker?.settings?.sounds === false) { lastTickSecond = null; return; }
      const left = getTimerRemaining(p.timer);
      if (left === null || left > 5 || left === lastTickSecond) return;
      lastTickSecond = left;
      tick(left === 0);
    }
  };
}
