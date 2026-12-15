// =====================================================================
//  Poker-Quiz – Anzeige (gemeinsam für Spielerseite und Stream)
// =====================================================================
import { escapeHtml, normalizePlayers, getPlayerCount, getTimerRemaining } from './shared.js';
import { normalizePoker, handSeats } from './poker-engine.js';

const STYLE = `
.pk-wrap { display:none; flex-direction:column; gap:16px; }
.pk-wrap.visible { display:flex; }
.pk-table {
  position:relative; border-radius:28px; padding:22px 26px;
  background: radial-gradient(ellipse at center, #0f5132 0%, #0b3d26 55%, #072a1a 100%);
  border: 4px solid #a16207; box-shadow: inset 0 0 40px rgba(0,0,0,.55), 0 10px 30px rgba(0,0,0,.45);
  color:#f8fafc; text-align:center;
}
.pk-hand { font-size:12px; font-weight:900; letter-spacing:2px; color:#fde68a; text-transform:uppercase; }
.pk-question { font-size:28px; font-weight:900; margin:8px 0 12px; line-height:1.25; }
.pk-hints { display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-bottom:12px; }
.pk-hint { min-width:180px; max-width:420px; padding:10px 14px; border-radius:12px; font-weight:800; font-size:15px;
  background:rgba(255,255,255,.08); border:2px dashed rgba(253,230,138,.45); color:#fde68a; }
.pk-hint.open { background:#fefce8; color:#1c1917; border:2px solid #facc15; animation: pkFlip .5s ease; }
@keyframes pkFlip { from { transform: rotateY(90deg); } to { transform: rotateY(0); } }
.pk-pot { display:inline-flex; align-items:center; gap:10px; padding:8px 18px; border-radius:999px;
  background:rgba(0,0,0,.45); border:2px solid #facc15; font-size:22px; font-weight:900; color:#fde047; }
.pk-stage { margin-top:10px; font-size:14px; font-weight:800; color:#bbf7d0; min-height:20px; }
.pk-answer { margin-top:12px; font-size:26px; font-weight:900; color:#fff; background:#16a34a; display:inline-block;
  padding:8px 20px; border-radius:14px; box-shadow:0 0 24px rgba(34,197,94,.6); }
.pk-timer { position:absolute; top:14px; right:18px; font-weight:900; font-size:18px; padding:6px 12px; border-radius:10px;
  background:rgba(8,47,73,.85); border:2px solid #22d3ee; color:#e0f2fe; }
.pk-timer.done { border-color:#ef4444; color:#fecaca; background:rgba(69,10,10,.9); }
.pk-seats { display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 230px)); gap:12px; justify-content:center; }
.pk-seat { position:relative; border-radius:16px; padding:10px; background:rgba(12,12,18,.95); border:2px solid #27272a;
  color:#f4f4f5; transition: transform .2s, box-shadow .2s, opacity .2s; overflow:hidden; }
.pk-seat.turn { border-color:#facc15; box-shadow:0 0 22px rgba(250,204,21,.55); transform: translateY(-3px); }
.pk-seat.folded { opacity:.4; }
.pk-seat.out { opacity:.25; }
.pk-seat.winner { border-color:#22c55e; box-shadow:0 0 26px rgba(34,197,94,.7); }
.pk-seat.me { outline:2px solid #a855f7; outline-offset:2px; }
.pk-cam { position:relative; width:100%; aspect-ratio: 4 / 3; border-radius:10px; overflow:hidden; background:#0a0a0f;
  display:none; margin-bottom:8px; border:1px solid #3f3f46; }
.pk-cams-on .pk-cam { display:block; }
.pk-cam video, .pcam-box video { width:100%; height:100%; object-fit:cover; display:block; }
.pk-cam video.mirrored, .pcam-box video.mirrored { transform: scaleX(-1); }
.pk-cam .pk-cam-empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
  font-size:34px; font-weight:900; color:#52525b; }
.pk-cam.has-cam .pk-cam-empty { display:none; }
.pk-name { font-size:17px; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pk-chips { font-size:15px; font-weight:800; color:#fde047; margin-top:2px; }
.pk-badges { display:flex; gap:4px; flex-wrap:wrap; margin-top:6px; min-height:20px; }
.pk-badge { font-size:10px; font-weight:900; padding:2px 7px; border-radius:999px; letter-spacing:.5px; }
.pk-b-d { background:#f4f4f5; color:#111; }
.pk-b-sb { background:#38bdf8; color:#082f49; }
.pk-b-bb { background:#f97316; color:#431407; }
.pk-b-ok { background:#166534; color:#bbf7d0; }
.pk-b-fold { background:#7f1d1d; color:#fecaca; }
.pk-b-allin { background:#a21caf; color:#fae8ff; }
.pk-b-turn { background:#facc15; color:#422006; }
.pk-bet { position:absolute; top:8px; right:8px; background:#facc15; color:#422006; font-weight:900; font-size:12px;
  padding:3px 9px; border-radius:999px; box-shadow:0 2px 6px rgba(0,0,0,.4); z-index:2; }
.pk-guess { margin-top:6px; font-size:14px; font-weight:800; color:#e9d5ff; }
.pk-won { margin-top:4px; font-size:16px; font-weight:900; color:#4ade80; }
.pk-last { text-align:center; font-size:15px; font-weight:800; color:#fde68a; min-height:20px; }
.pk-log { font-size:12px; color:#a1a1aa; text-align:center; }
.pcam-box { display:none; width:100%; aspect-ratio: 4 / 3; border-radius:10px; overflow:hidden; background:#0a0a0f;
  margin-bottom:8px; border:1px solid #3f3f46; position:relative; }
.pcams-on .pcam-box { display:block; }
.pcam-box .pcam-empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:30px; font-weight:900; color:#3f3f46; }
.pcam-box.has-cam .pcam-empty { display:none; }
`;

export function injectPokerStyles() {
  if (document.getElementById('pokerStyles')) return;
  const st = document.createElement('style');
  st.id = 'pokerStyles';
  st.textContent = STYLE;
  document.head.appendChild(st);
}

// Dauerhafte <video>-Elemente pro Platz, damit das Bild beim Neuzeichnen nicht flackert
const camVideos = new Map();
export function camVideoFor(slot, stream, mirrored = true) {
  if (!stream) {
    camVideos.delete(slot);
    return null;
  }
  let v = camVideos.get(slot);
  if (!v) {
    v = document.createElement('video');
    v.autoplay = true;
    v.muted = true;
    v.playsInline = true;
    camVideos.set(slot, v);
  }
  v.classList.toggle('mirrored', mirrored);
  if (v.srcObject !== stream) v.srcObject = stream;
  if (v.paused) v.play().catch(() => {});
  return v;
}

/** Hängt die Kamera-Videos in alle Elemente mit [data-cam-slot] innerhalb root ein. */
export function mountCams(root, getStream) {
  root.querySelectorAll('[data-cam-slot]').forEach((box) => {
    const slot = Number(box.dataset.camSlot);
    const stream = getStream(slot);
    const v = camVideoFor(slot, stream, box.dataset.mirror !== '0');
    const old = box.querySelector('video');
    if (old && old !== v) old.remove();
    if (v) {
      if (v.parentElement !== box) box.prepend(v);
      if (v.paused) v.play().catch(() => {});
      box.classList.add('has-cam');
    } else {
      box.classList.remove('has-cam');
    }
  });
}

function initial(name) {
  return escapeHtml(String(name || '?').trim().charAt(0).toUpperCase() || '?');
}

function stageText(poker, players) {
  const nameOf = (s) => players[s]?.name || `Platz ${s + 1}`;
  switch (poker.stage) {
    case 'idle': return 'Warte auf die nächste Hand …';
    case 'answering': return '✍️ Alle tippen jetzt geheim ihre Schätzung!';
    case 'betting': return poker.turn !== null ? `🎲 Setzrunde ${poker.bettingRound} – ${nameOf(poker.turn)} ist dran` : `🎲 Setzrunde ${poker.bettingRound}`;
    case 'roundDone':
      if (poker.uncontested !== null && poker.uncontested !== undefined) return `🏳️ Alle anderen sind ausgestiegen – ${nameOf(poker.uncontested)} gewinnt den Pot`;
      return poker.bettingRound >= poker.totalRounds ? '🏁 Gleich wird aufgelöst …' : `💡 Gleich kommt Hinweis ${poker.hints.length + 1} …`;
    case 'showdown': return '🏆 Auflösung!';
    default: return '';
  }
}

/**
 * Zeichnet die Poker-Ansicht.
 * ctx: { mySlot, camsOn, getStream(slot), showGuesses, mirrorMine }
 */
/** Text für die „Am Zug“-Box im Poker-Modus. */
export function pokerTurnLabel(s) {
  const poker = normalizePoker(s.poker);
  const players = normalizePlayers(s.players, getPlayerCount());
  if (poker.stage === 'betting' && poker.turn !== null) return { sub: `SETZRUNDE ${poker.bettingRound}`, main: players[poker.turn]?.name || '—' };
  if (poker.stage === 'answering') return { sub: 'POKER-QUIZ', main: 'ALLE TIPPEN' };
  if (poker.stage === 'roundDone') return { sub: 'POKER-QUIZ', main: 'HINWEIS …' };
  if (poker.stage === 'showdown') return { sub: 'POKER-QUIZ', main: 'AUFLÖSUNG' };
  return { sub: 'POKER-QUIZ', main: 'GLEICH GEHT’S LOS' };
}

export function renderPokerView(root, s, ctx = {}) {
  const poker = normalizePoker(s.poker);
  const count = getPlayerCount();
  const players = normalizePlayers(s.players, count);
  const seatsInHand = new Set(handSeats(poker, count));
  const totalHints = Math.max(0, poker.totalRounds - 1);
  const won = poker.result?.won || {};
  const dist = poker.result?.dist || {};
  const timerLeft = poker.stage === 'answering' ? getTimerRemaining(poker.timer) : null;

  const hintsHtml = Array.from({ length: totalHints }, (_, i) => {
    const h = poker.hints[i];
    return h !== undefined
      ? `<div class="pk-hint open">💡 ${escapeHtml(h)}</div>`
      : `<div class="pk-hint">💡 Hinweis ${i + 1}</div>`;
  }).join('');

  const seatsHtml = players.map((p, i) => {
    const inHand = seatsInHand.has(i);
    if (!p.claimed && !inHand) return '';
    const isTurn = poker.stage === 'betting' && poker.turn === i;
    const folded = inHand && poker.folded[i];
    const isWinner = poker.stage === 'showdown' && won[i] > 0;
    const out = p.chips <= 0 && !inHand && poker.handNo > 0;
    const cls = ['pk-seat', isTurn ? 'turn' : '', folded ? 'folded' : '', isWinner ? 'winner' : '', out ? 'out' : '', ctx.mySlot === i ? 'me' : ''].join(' ');
    const badges = [];
    if (inHand && poker.dealer === i) badges.push('<span class="pk-badge pk-b-d">D</span>');
    if (inHand && poker.sbSlot === i && poker.stage !== 'showdown') badges.push('<span class="pk-badge pk-b-sb">SB</span>');
    if (inHand && poker.bbSlot === i && poker.stage !== 'showdown') badges.push('<span class="pk-badge pk-b-bb">BB</span>');
    if (isTurn) badges.push('<span class="pk-badge pk-b-turn">AM ZUG</span>');
    if (folded) badges.push('<span class="pk-badge pk-b-fold">RAUS</span>');
    if (inHand && poker.allIn[i] && !folded) badges.push('<span class="pk-badge pk-b-allin">ALL-IN</span>');
    if (inHand && poker.stage === 'answering') badges.push(poker.answered[i] ? '<span class="pk-badge pk-b-ok">✓ GETIPPT</span>' : '<span class="pk-badge">⏳ TIPPT …</span>');
    if (out) badges.push('<span class="pk-badge pk-b-fold">PLEITE</span>');
    const bet = Number(poker.bets[i] || 0);
    let guessLine = '';
    if (poker.stage === 'showdown' && poker.revealed[i] !== undefined) {
      const d = dist[i];
      guessLine = `<div class="pk-guess">Tipp: ${escapeHtml(poker.revealed[i])}${d !== null && d !== undefined && !folded ? ` · Δ ${escapeHtml(String(d))}` : ''}</div>`;
    } else if (ctx.showGuesses && poker.streamGuesses[i] !== undefined && inHand) {
      guessLine = `<div class="pk-guess">🔒 ${escapeHtml(poker.streamGuesses[i])}</div>`;
    } else if (ctx.myGuess !== undefined && ctx.mySlot === i && inHand && ctx.myGuess !== null) {
      guessLine = `<div class="pk-guess">Dein Tipp: ${escapeHtml(ctx.myGuess)} 🔒</div>`;
    }
    return `
      <div class="${cls}" data-seat="${i}">
        ${bet > 0 && poker.stage !== 'showdown' ? `<div class="pk-bet">🪙 ${bet}</div>` : ''}
        <div class="pk-cam" data-cam-slot="${i}" data-mirror="1"><div class="pk-cam-empty">${initial(p.name)}</div></div>
        <div class="pk-name">${escapeHtml(p.name)}</div>
        <div class="pk-chips">🪙 ${p.chips}</div>
        <div class="pk-badges">${badges.join('')}</div>
        ${guessLine}
        ${isWinner ? `<div class="pk-won">+${won[i]} 🏆</div>` : ''}
      </div>`;
  }).join('');

  const showAnswer = poker.stage === 'showdown' && poker.answer !== null;
  root.classList.toggle('pk-cams-on', !!ctx.camsOn);
  root.innerHTML = `
    <div class="pk-table">
      ${timerLeft !== null ? `<div class="pk-timer ${timerLeft === 0 ? 'done' : ''}">${timerLeft === 0 ? '⏰ ZEIT!' : `⏱ ${timerLeft}s`}</div>` : ''}
      <div class="pk-hand">🃏 Poker-Quiz${poker.handNo ? ` · Hand ${poker.handNo}` : ''}${poker.stage === 'betting' ? ` · Setzrunde ${poker.bettingRound}/${poker.totalRounds}` : ''}</div>
      <div class="pk-question">${poker.question ? escapeHtml(poker.question) + (poker.unit ? ` <span style="font-size:18px;color:#bbf7d0;">(${escapeHtml(poker.unit)})</span>` : '') : 'Gleich geht’s los …'}</div>
      ${totalHints && poker.stage !== 'idle' ? `<div class="pk-hints">${hintsHtml}</div>` : ''}
      <div class="pk-pot">🪙 Pot: ${poker.pot || (poker.stage === 'showdown' ? Object.values(won).reduce((a, b) => a + Number(b || 0), 0) : 0)}</div>
      ${showAnswer ? `<div><div class="pk-answer">✔ Lösung: ${escapeHtml(poker.answer)}${poker.unit ? ' ' + escapeHtml(poker.unit) : ''}</div></div>` : ''}
      <div class="pk-stage">${escapeHtml(stageText(poker, players))}</div>
    </div>
    <div class="pk-last">${poker.lastAction && poker.stage === 'betting' ? escapeHtml(`${players[poker.lastAction.slot]?.name || ''} ${poker.lastAction.text}`) : ''}</div>
    <div class="pk-seats">${seatsHtml}</div>
  `;
  if (ctx.getStream) mountCams(root, ctx.getStream);
}
