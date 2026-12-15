// =====================================================================
//  Poker-Quiz – Sounds (werden im Browser erzeugt, keine Audiodateien nötig)
// =====================================================================
import { normalizePoker } from './poker-engine.js';
import { getTimerRemaining } from './shared.js';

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

/** Ein Chip-Klicken (Keramik-Chip auf Chip). */
function chipClick(c, t, strength = 1) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 3200 + Math.random() * 1800;
  bp.Q.value = 6;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9 * strength, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  src.connect(bp); bp.connect(g); g.connect(out(c, 0.55));
  src.start(t, Math.random() * 0.5, 0.06);
  // heller "Klang" darüber
  const o = c.createOscillator();
  const og = c.createGain();
  o.type = 'sine';
  o.frequency.value = 2600 + Math.random() * 900;
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.12 * strength, t + 0.003);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(og); og.connect(out(c, 0.5));
  o.start(t); o.stop(t + 0.08);
}

function chips(count = 3, spacing = 0.055) {
  const c = audio(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  for (let i = 0; i < count; i++) chipClick(c, t0 + i * spacing * (0.8 + Math.random() * 0.4), 0.7 + Math.random() * 0.3);
}

function knock(times = 2) {
  const c = audio(); if (!c) return;
  const t0 = c.currentTime + 0.01;
  for (let i = 0; i < times; i++) {
    const t = t0 + i * 0.13;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(out(c, 0.7));
    o.start(t); o.stop(t + 0.14);
  }
}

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

function cardFlip() {
  const c = audio(); if (!c) return;
  [0, 0.07].forEach((d, i) => {
    const t = c.currentTime + 0.01 + d;
    const src = c.createBufferSource();
    src.buffer = noise(c);
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = i ? 2500 : 1400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(i ? 0.6 : 1, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (i ? 0.05 : 0.08));
    src.connect(f); f.connect(g); g.connect(out(c, 0.5));
    src.start(t, Math.random() * 0.5, 0.1);
  });
  // kleiner "Ta-da"-Ton für den Hinweis
  tones([[880, 0.12, 0.1], [1318.5, 0.22, 0.25]], 'triangle', 0.22);
}

function shuffle() {
  const c = audio(); if (!c) return;
  for (let i = 0; i < 7; i++) {
    const t = c.currentTime + 0.02 + i * 0.07;
    const src = c.createBufferSource();
    src.buffer = noise(c);
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1800 + Math.random() * 1200;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(f); f.connect(g); g.connect(out(c, 0.45));
    src.start(t, Math.random() * 0.5, 0.06);
  }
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

function allIn() {
  const c = audio(); if (!c) return;
  // Trommelwirbel
  for (let i = 0; i < 14; i++) {
    const t = c.currentTime + 0.01 + i * 0.045;
    const src = c.createBufferSource();
    src.buffer = noise(c);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900;
    f.Q.value = 0.8;
    const g = c.createGain();
    const lvl = 0.25 + (i / 14) * 0.75;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(lvl, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(f); f.connect(g); g.connect(out(c, 0.55));
    src.start(t, Math.random() * 0.5, 0.06);
  }
  // Chip-Lawine + tiefer Akkord
  setTimeout(() => chips(9, 0.035), 600);
  tones([[110, 0.62, 0.9], [164.8, 0.62, 0.9], [220, 0.62, 0.9]], 'sawtooth', 0.09);
}

function winFanfare() {
  tones([[523.25, 0, 0.16], [659.25, 0.14, 0.16], [783.99, 0.28, 0.16], [1046.5, 0.42, 0.5], [783.99, 0.62, 0.12], [1046.5, 0.74, 0.7]], 'triangle', 0.3);
  setTimeout(() => chips(12, 0.04), 450);
}

function yourTurn() {
  tones([[987.77, 0, 0.18], [1318.5, 0.12, 0.35]], 'sine', 0.3);
}

function tick(last) {
  tones([[last ? 1760 : 1200, 0, 0.06]], 'square', 0.06);
}

/** Zum Ausprobieren (z. B. in der Regie). */
export const pokerSfx = { chips, knock, swoosh, cardFlip, shuffle, allIn, winFanfare, yourTurn, tick };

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
        actionKey: p.lastAction ? `${p.handNo}-${p.lastAction.at}` : '',
        action: p.lastAction,
        turn: p.turn,
        allIn: Object.keys(p.allIn).length
      };
      if (!prev) { prev = snap; return; }
      if (state.poker?.settings?.sounds === false) { prev = snap; return; }
      if (snap.handNo > prev.handNo) shuffle();
      if (snap.actionKey && snap.actionKey !== prev.actionKey && snap.action) {
        const a = snap.action;
        const isAllIn = a.type === 'allin' || (a.text || '').includes('All-in');
        if (isAllIn) allIn();
        else if (a.type === 'fold') swoosh();
        else if (a.type === 'check' || (a.type === 'call' && (a.text || '').includes('checkt'))) knock(2);
        else if (a.type === 'raise') chips(6, 0.05);
        else if (a.type === 'call') chips(3);
      }
      if (snap.hints > prev.hints) cardFlip();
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
