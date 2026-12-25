// =====================================================================
//  Schätz-Duell – Anzeige als TV-Quizshow-Bühne (Spielerseite und Stream)
//  Spieler stehen nebeneinander an Pulten, in der Mitte der Punkte-Pool.
// =====================================================================
import { escapeHtml, normalizePlayers, getPlayerCount, getTimerRemaining } from './shared.js';
import { normalizePoker, handSeats } from './poker-engine.js';

const PLAYER_COLORS = ['#f43f5e', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#14b8a6'];
export const playerColor = (slot) => PLAYER_COLORS[slot % PLAYER_COLORS.length];

const STYLE = `
.pk-wrap { display:none; flex-direction:column; gap:12px; }
.pk-wrap.visible { display:flex; flex:1; min-height:0; }

/* ---------- Punkte-Symbol (Stern, CSS statt Emoji) ---------- */
.chip-ico { display:inline-block; width:.95em; height:.95em; vertical-align:-0.12em; margin-right:.25em; flex:none;
  background:linear-gradient(180deg, #fde68a, #f59e0b);
  clip-path:polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }
.chip-gold { background:linear-gradient(180deg, #fff7d6, #fbbf24); }
.chip-stack { display:inline-flex; align-items:center; vertical-align:middle; }

/* ---------- Frage oben ---------- */
.pk-banner { text-align:center; padding:12px 18px 14px; border-radius:14px; color:#f8fafc; position:relative; flex:none;
  background:linear-gradient(180deg, rgba(22,24,38,.97), rgba(12,13,22,.97)); border:1px solid rgba(255,255,255,.12);
  box-shadow:0 10px 30px rgba(0,0,0,.5); }
.pk-hand { display:flex; justify-content:center; align-items:center; gap:10px; flex-wrap:wrap; font-size:12px; font-weight:900; letter-spacing:2.5px; text-transform:uppercase; color:#94a3b8; }
.pk-hand .tag { background:#fbbf24; color:#1c1203; padding:2px 10px; border-radius:6px; letter-spacing:1.5px; }
.pk-question { font-size:26px; font-weight:900; margin-top:6px; line-height:1.25; color:#fff; }
.pk-unit { font-size:17px; color:#fcd34d; }
.pk-timer { position:absolute; top:10px; right:14px; font-weight:900; font-size:17px; padding:5px 11px; border-radius:10px;
  background:rgba(30,27,10,.9); border:1.5px solid #fbbf24; color:#fef3c7; }
.pk-timer.done { border-color:#ef4444; color:#fecaca; background:rgba(69,10,10,.9); }

/* ---------- Bühne ---------- */
.pk-arena { position:relative; flex:1; min-height:0; display:flex; flex-direction:column; gap:14px; }
.pk-center { flex:1; min-height:0; display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); align-items:center; gap:22px; padding:0 2%; }
.pk-side { display:flex; flex-direction:column; gap:10px; align-items:stretch; }
.pk-side.left { align-items:flex-end; } .pk-side.right { align-items:flex-start; }

/* Hinweise als Tafeln */
.pk-hint { width:min(100%, 340px); min-height:84px; border-radius:12px; padding:10px 16px; position:relative;
  display:flex; flex-direction:column; justify-content:center; gap:4px; text-align:left;
  background:rgba(255,255,255,.03); border:1.5px dashed rgba(255,255,255,.16); color:#64748b; }
.pk-hint .pk-hint-no { font-size:11px; font-weight:900; letter-spacing:1.6px; text-transform:uppercase; color:#94a3b8; }
.pk-hint .pk-hint-lock { font-size:14px; font-weight:800; color:#475569; }
.pk-hint.open { background:linear-gradient(180deg, rgba(251,191,36,.12), rgba(251,191,36,.04)); border:1.5px solid #fbbf24; color:#fff;
  box-shadow:0 0 24px rgba(251,191,36,.15); }
.pk-hint.open .pk-hint-no { color:#fcd34d; }
.pk-hint .pk-hint-text { font-size:16px; font-weight:800; color:#fff; line-height:1.3; }
.pk-hint.open.fresh { animation:pkReveal .7s cubic-bezier(.2,.9,.3,1.2) both; }
@keyframes pkReveal { 0% { transform:scale(.85) rotateX(70deg); opacity:0; } 100% { transform:none; opacity:1; } }

/* Pool in der Mitte */
.pk-pool { display:flex; flex-direction:column; align-items:center; gap:10px; min-width:300px; }
.pk-pot { position:relative; display:flex; flex-direction:column; align-items:center; padding:14px 34px 12px; border-radius:18px;
  background:radial-gradient(ellipse at 50% 0%, rgba(251,191,36,.22), rgba(251,191,36,0) 70%), linear-gradient(180deg, #1b1a28, #0e0e18);
  border:2px solid #fbbf24; box-shadow:0 0 0 5px rgba(251,191,36,.08), 0 0 40px rgba(251,191,36,.22), 0 14px 30px rgba(0,0,0,.55); }
.pk-pot small { font-size:11px; font-weight:900; letter-spacing:2.5px; color:#fcd34d; }
.pk-pot .pk-core { font-size:54px; font-weight:900; color:#fff; line-height:1.05; display:flex; align-items:center; font-variant-numeric:tabular-nums;
  text-shadow:0 0 22px rgba(251,191,36,.45); }
.pk-pot .pk-core .chip-ico { width:.6em; height:.6em; margin-right:.15em; }
.pk-pot.bump { animation:pkBump .5s ease; }
@keyframes pkBump { 40% { transform:scale(1.08); } }

/* Fortschritt: Phase – Hinweis – Phase – … – Auflösung */
.pk-track { display:flex; align-items:center; gap:0; }
.pk-step { display:flex; flex-direction:column; align-items:center; gap:4px; min-width:64px; }
.pk-step i { width:14px; height:14px; border-radius:50%; background:#1e2235; border:2px solid #3b4160; display:block; }
.pk-step span { font-size:10px; font-weight:900; letter-spacing:1px; color:#64748b; text-transform:uppercase; white-space:nowrap; }
.pk-step.done i { background:#fbbf24; border-color:#fbbf24; }
.pk-step.done span { color:#cbd5e1; }
.pk-step.now i { background:#fff; border-color:#fbbf24; box-shadow:0 0 0 4px rgba(251,191,36,.25), 0 0 14px #fbbf24; }
.pk-step.now span { color:#fcd34d; }
.pk-track-line { width:22px; height:2px; background:#3b4160; margin-bottom:16px; }
.pk-track-line.done { background:#fbbf24; }
.pk-stage { font-size:14px; font-weight:800; color:#e2e8f0; text-align:center; }

/* Lösung – gleiches Design wie der ANTWORT-Kasten im Quiz */
.pk-answer { background:rgba(16,185,129,.1); border:1.5px solid #10b981; border-radius:12px; padding:10px 24px; text-align:center; }
.pk-answer .pk-ans-label { font-size:11px; font-weight:900; letter-spacing:1.4px; color:#34d399; margin-bottom:4px; text-transform:uppercase; }
.pk-answer .pk-ans-line { font-size:22px; font-weight:800; color:#fff; }

/* ---------- Pulte der Spieler ---------- */
.pk-podiums { flex:none; display:grid; grid-template-columns:repeat(var(--n, 4), minmax(0, var(--pw, 260px))); justify-content:center; gap:14px; align-items:end; padding-top:26px; }
.pk-seat { --pc:#3b82f6; position:relative; display:flex; flex-direction:column; transition:transform .25s, opacity .25s, filter .25s; }
.pk-seat::before { content:''; position:absolute; left:10%; right:10%; top:-60px; height:120px; pointer-events:none; opacity:0; transition:opacity .3s;
  background:radial-gradient(ellipse at 50% 100%, rgba(255,240,200,.35), rgba(255,240,200,0) 70%); }
.pk-seat.turn { transform:translateY(-10px); }
.pk-seat.turn::before { opacity:1; }
.pk-seat.folded { opacity:.42; filter:grayscale(.85); }
.pk-seat.out { opacity:.25; filter:grayscale(1); }
.pk-cam { position:relative; width:100%; aspect-ratio:16 / 9; border-radius:12px 12px 0 0; overflow:hidden; background:#07080f; display:none;
  border:2px solid var(--pc); border-bottom:none; }
.pk-cams-on .pk-cam { display:block; }
.pk-cam video, .pcam-box video { width:100%; height:100%; object-fit:cover; display:block; }
.pk-cam video.mirrored, .pcam-box video.mirrored { transform:scaleX(-1); }
.pk-cam .pk-cam-empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:40px; font-weight:900; color:#334155;
  background:radial-gradient(circle, #151827, #07080f); }
.pk-cam.has-cam .pk-cam-empty { display:none; }
.pk-plate { position:relative; border-radius:12px; padding:12px 12px 10px; color:#f8fafc;
  background:linear-gradient(180deg, #1d2033 0%, #12141f 100%); border:2px solid var(--pc);
  box-shadow:0 10px 24px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.08); }
.pk-cams-on .pk-plate { border-radius:0 0 12px 12px; border-top:none; }
.pk-plate::before { content:''; position:absolute; left:0; right:0; top:0; height:5px; border-radius:10px 10px 0 0; background:var(--pc); box-shadow:0 0 14px var(--pc); }
.pk-cams-on .pk-plate::before { border-radius:0; }
.pk-avatar { width:46px; height:46px; border-radius:50%; flex:none; display:flex; align-items:center; justify-content:center; font-size:22px; font-weight:900; color:#fff;
  background:var(--pc); box-shadow:0 0 0 3px rgba(255,255,255,.12), 0 0 18px var(--pc); }
.pk-cams-on .pk-avatar { display:none; }
.pk-plate-top { display:flex; align-items:center; gap:10px; margin-top:2px; }
.pk-plate-names { min-width:0; flex:1; }
.pk-name { font-size:18px; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#fff; }
.pk-seat.me .pk-name::after { content:' (DU)'; color:#fcd34d; font-size:12px; }
.pk-chips { font-size:20px; font-weight:900; color:#fde68a; display:flex; align-items:center; font-variant-numeric:tabular-nums; }
.pk-meter { height:6px; border-radius:6px; background:rgba(255,255,255,.07); margin-top:8px; overflow:hidden; }
.pk-meter > i { display:block; height:100%; border-radius:6px; background:var(--pc); }
.pk-badges { display:flex; gap:4px; flex-wrap:wrap; margin-top:8px; min-height:20px; }
.pk-badge { font-size:10px; font-weight:900; padding:3px 8px; border-radius:6px; letter-spacing:.6px; background:rgba(255,255,255,.08); color:#cbd5e1; }
.pk-b-ok { background:rgba(16,185,129,.2); color:#6ee7b7; } .pk-b-fold { background:rgba(100,116,139,.3); color:#cbd5e1; }
.pk-b-allin { background:#ef4444; color:#fff; } .pk-b-turn { background:#fbbf24; color:#1c1203; }
.pk-b-out { background:rgba(239,68,68,.2); color:#fca5a5; }
.pk-b-blind { background:rgba(255,255,255,.1); color:#e2e8f0; }
.pk-guess { margin-top:6px; font-size:13px; font-weight:800; color:#e2e8f0; }
.pk-dist { display:inline-block; margin-left:6px; padding:1px 7px; border-radius:6px; background:rgba(255,255,255,.08); color:#cbd5e1; white-space:nowrap; }
.pk-dist.exact { background:rgba(16,185,129,.3); color:#fff; }
.pk-won { margin-top:4px; font-size:17px; font-weight:900; color:#34d399; display:flex; align-items:center; }
.pk-seat.winner .pk-plate { border-color:#fbbf24; box-shadow:0 0 0 3px rgba(251,191,36,.35), 0 0 34px rgba(251,191,36,.45), 0 10px 24px rgba(0,0,0,.55); }
/* gesetzte Punkte schweben über dem Pult */
.pk-bet { position:absolute; left:50%; top:-14px; transform:translate(-50%,-100%); z-index:3; display:flex; align-items:center;
  background:#fbbf24; color:#1c1203; font-weight:900; font-size:15px; padding:3px 12px; border-radius:999px; white-space:nowrap;
  box-shadow:0 4px 12px rgba(0,0,0,.45), 0 0 16px rgba(251,191,36,.4); }
.pk-bet .chip-ico { background:#1c1203; }
.pk-cams-on .pk-bet { top:8px; transform:translate(-50%,0); }
.pk-last { text-align:center; font-size:15px; font-weight:800; color:#fcd34d; min-height:20px; flex:none; }

@media (max-width: 900px) {
  .pk-center { grid-template-columns:1fr; }
  .pk-side.left, .pk-side.right { align-items:stretch; }
  .pk-hint { width:100%; }
  .pk-pool { min-width:0; }
  .pk-podiums { grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); }
  .pk-track { flex-wrap:wrap; justify-content:center; }
}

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

/** Punkte-Symbol als HTML (statt Emoji, das auf älteren Windows-PCs als Viereck erscheint). */
export function chipIcon(color = '') {
  return `<span class="chip-ico ${color ? 'chip-' + color : ''}"></span>`;
}
export function chipStack() {
  return `<span class="chip-stack">${chipIcon()}</span>`;
}

function initial(name) {
  return escapeHtml(String(name || '?').trim().charAt(0).toUpperCase() || '?');
}

function stageText(poker, players) {
  const nameOf = (s) => players[s]?.name || `Platz ${s + 1}`;
  switch (poker.stage) {
    case 'idle': return 'Gleich geht’s los …';
    case 'answering': return '✍️ Alle tippen jetzt geheim ihre Schätzung!';
    case 'betting': return poker.turn !== null ? `${nameOf(poker.turn)} ist dran` : `Phase ${poker.bettingRound}`;
    case 'roundDone':
      if (poker.uncontested !== null && poker.uncontested !== undefined) return `Alle anderen sind ausgestiegen – ${nameOf(poker.uncontested)} bekommt den Pool`;
      return poker.bettingRound >= poker.totalRounds ? '🏁 Gleich wird aufgelöst …' : `💡 Gleich kommt Hinweis ${poker.hints.length + 1} …`;
    case 'showdown': return '🏆 Auflösung!';
    default: return '';
  }
}

/** Text für die „Am Zug“-Box im Schätz-Duell. */
export function pokerTurnLabel(s) {
  const poker = normalizePoker(s.poker);
  const players = normalizePlayers(s.players, getPlayerCount());
  if (poker.stage === 'betting' && poker.turn !== null) return { sub: `PHASE ${poker.bettingRound}`, main: players[poker.turn]?.name || '—' };
  if (poker.stage === 'answering') return { sub: 'SCHÄTZ-DUELL', main: 'ALLE TIPPEN' };
  if (poker.stage === 'roundDone') return { sub: 'SCHÄTZ-DUELL', main: 'HINWEIS …' };
  if (poker.stage === 'showdown') return { sub: 'SCHÄTZ-DUELL', main: 'AUFLÖSUNG' };
  return { sub: 'SCHÄTZ-DUELL', main: 'GLEICH GEHT’S LOS' };
}

/** Fortschrittsleiste: Tippen → Phase 1 → Hinweis 1 → Phase 2 → … → Auflösung */
function trackHtml(poker, totalHints) {
  const steps = [{ k: 'tip', t: 'Tippen' }];
  for (let r = 1; r <= poker.totalRounds; r++) {
    steps.push({ k: `p${r}`, t: `Phase ${r}` });
    if (r <= totalHints) steps.push({ k: `h${r}`, t: `Hinweis ${r}` });
  }
  steps.push({ k: 'end', t: 'Auflösung' });
  let cur = -1;
  if (poker.stage === 'answering') cur = 0;
  else if (poker.stage === 'betting') cur = steps.findIndex((s) => s.k === `p${poker.bettingRound}`);
  else if (poker.stage === 'roundDone') {
    const done = poker.uncontested !== null && poker.uncontested !== undefined;
    cur = done || poker.bettingRound >= poker.totalRounds ? steps.length - 1 : steps.findIndex((s) => s.k === `h${poker.bettingRound}`);
    if (!done && poker.bettingRound < poker.totalRounds) cur -= 0.5;
  } else if (poker.stage === 'showdown') cur = steps.length;
  return `<div class="pk-track">${steps.map((s, i) => {
    const cls = i < cur ? 'done' : (i === cur ? 'now' : '');
    return `${i ? `<div class="pk-track-line ${i <= cur ? 'done' : ''}"></div>` : ''}<div class="pk-step ${cls}"><i></i><span>${s.t}</span></div>`;
  }).join('')}</div>`;
}

/**
 * Zeichnet das Schätz-Duell als Quizshow-Bühne.
 * ctx: { mySlot, camsOn, getStream(slot), showGuesses, myGuess }
 */
export function renderPokerView(root, s, ctx = {}) {
  const poker = normalizePoker(s.poker);
  const count = getPlayerCount();
  const players = normalizePlayers(s.players, count);
  const seatsInHand = new Set(handSeats(poker, count));
  const totalHints = Math.max(0, poker.totalRounds - 1);
  const won = poker.result?.won || {};
  const dist = poker.result?.dist || {};
  const timerLeft = poker.stage === 'answering' ? getTimerRemaining(poker.timer) : null;

  // Frisch aufgedeckte Hinweise nur einmal animieren (auch wenn die Ansicht zwischendurch neu gezeichnet wird)
  const seen = root._pkHintSeen && root._pkHintSeen.hand === poker.handNo ? root._pkHintSeen : { hand: poker.handNo, at: {}, first: !root._pkHintSeen };
  const now = Date.now();
  poker.hints.forEach((_, i) => { if (seen.at[i] === undefined) seen.at[i] = seen.first ? 0 : now; });
  seen.first = false;
  root._pkHintSeen = seen;
  const hintHtml = (i) => {
    const h = poker.hints[i];
    const age = seen.at[i] ? now - seen.at[i] : Infinity;
    return h !== undefined
      ? `<div class="pk-hint open${age < 700 ? ' fresh' : ''}"${age < 700 ? ` style="animation-delay:-${age}ms"` : ''}><span class="pk-hint-no">Hinweis ${i + 1}</span><span class="pk-hint-text">${escapeHtml(h)}</span></div>`
      : `<div class="pk-hint"><span class="pk-hint-no">Hinweis ${i + 1}</span><span class="pk-hint-lock">kommt nach Phase ${i + 1}</span></div>`;
  };
  const showHints = totalHints && poker.stage !== 'idle';
  const leftIdx = [], rightIdx = [];
  for (let i = 0; i < totalHints; i++) (i % 2 === 0 ? leftIdx : rightIdx).push(i);

  // Pulte (angemeldet oder in der Runde)
  const seated = players.map((p, i) => i).filter((i) => players[i].claimed || seatsInHand.has(i));
  const n = Math.max(seated.length, 1);
  const camsOn = !!ctx.camsOn;
  const maxPts = Math.max(1, ...seated.map((i) => Number(players[i].chips) || 0));

  const seatsHtml = seated.map((i) => {
    const p = players[i];
    const inHand = seatsInHand.has(i);
    const isTurn = poker.stage === 'betting' && poker.turn === i;
    const folded = inHand && poker.folded[i];
    const isWinner = poker.stage === 'showdown' && won[i] > 0;
    const out = p.chips <= 0 && !inHand && poker.handNo > 0;
    const cls = ['pk-seat', isTurn ? 'turn' : '', folded ? 'folded' : '', isWinner ? 'winner' : '', out ? 'out' : '', ctx.mySlot === i ? 'me' : ''].join(' ');
    const badges = [];
    if (isTurn) badges.push('<span class="pk-badge pk-b-turn">AM ZUG</span>');
    if (folded) badges.push('<span class="pk-badge pk-b-fold">AUSGESTIEGEN</span>');
    if (inHand && poker.allIn[i] && !folded) badges.push('<span class="pk-badge pk-b-allin">AUFS GANZE</span>');
    if (inHand && poker.stage === 'answering') badges.push(poker.answered[i] ? '<span class="pk-badge pk-b-ok">✓ GETIPPT</span>' : '<span class="pk-badge">TIPPT …</span>');
    if (inHand && ['answering', 'betting', 'roundDone'].includes(poker.stage)) {
      if (poker.sbSlot === i) badges.push('<span class="pk-badge pk-b-blind">½ GRUNDEINSATZ</span>');
      else if (poker.bbSlot === i) badges.push('<span class="pk-badge pk-b-blind">GRUNDEINSATZ</span>');
    }
    if (out) badges.push('<span class="pk-badge pk-b-out">KEINE PUNKTE</span>');
    let guessLine = '';
    if (poker.stage === 'showdown' && poker.revealed[i] !== undefined) {
      const d = dist[i];
      const distHtml = d !== null && d !== undefined && !folded
        ? (Number(d) === 0 ? '<span class="pk-dist exact">🎯 Exakt!</span>' : `<span class="pk-dist">${escapeHtml(String(d))} daneben</span>`)
        : '';
      guessLine = `<div class="pk-guess">Tipp: ${escapeHtml(poker.revealed[i])}${distHtml}</div>`;
    } else if (ctx.showGuesses && poker.streamGuesses[i] !== undefined && inHand) {
      guessLine = `<div class="pk-guess">🔒 ${escapeHtml(poker.streamGuesses[i])}</div>`;
    } else if (ctx.myGuess !== undefined && ctx.mySlot === i && inHand && ctx.myGuess !== null) {
      guessLine = `<div class="pk-guess">Dein Tipp: ${escapeHtml(ctx.myGuess)} 🔒</div>`;
    }
    const bet = Number(poker.bets[i] || 0);
    const betHtml = bet > 0 && poker.stage !== 'showdown' ? `<div class="pk-bet">${chipIcon()}${bet}</div>` : '';
    const pct = Math.max(0, Math.min(100, Math.round(((Number(p.chips) || 0) / maxPts) * 100)));
    return `
      <div class="${cls}" data-seat="${i}" style="--pc:${playerColor(i)};">
        ${betHtml}
        <div class="pk-cam" data-cam-slot="${i}" data-mirror="1"><div class="pk-cam-empty">${initial(p.name)}</div></div>
        <div class="pk-plate">
          <div class="pk-plate-top">
            <div class="pk-avatar">${initial(p.name)}</div>
            <div class="pk-plate-names">
              <div class="pk-name">${escapeHtml(p.name)}</div>
              <div class="pk-chips">${chipIcon()}${p.chips}</div>
            </div>
          </div>
          <div class="pk-meter"><i style="width:${pct}%"></i></div>
          <div class="pk-badges">${badges.join('')}</div>
          ${guessLine}
          ${isWinner ? `<div class="pk-won">+${won[i]} ${chipIcon('gold')} 🏆</div>` : ''}
        </div>
      </div>`;
  }).join('');

  const showAnswer = poker.stage === 'showdown' && poker.answer !== null;
  const potAmount = poker.pot || (poker.stage === 'showdown' ? Object.values(won).reduce((a, b) => a + Number(b || 0), 0) : 0);
  const bump = root._pkLastPot !== undefined && root._pkLastPot !== potAmount;
  root._pkLastPot = potAmount;
  const pw = camsOn ? (n <= 3 ? 400 : n <= 5 ? 320 : 260) : (n <= 4 ? 280 : 230);
  root.classList.toggle('pk-cams-on', camsOn);
  root.innerHTML = `
    <div class="pk-banner">
      ${timerLeft !== null ? `<div class="pk-timer ${timerLeft === 0 ? 'done' : ''}">${timerLeft === 0 ? '⏰ ZEIT!' : `⏱ ${timerLeft}s`}</div>` : ''}
      <div class="pk-hand"><span class="tag">Schätz-Duell</span>${poker.handNo ? `<span>Runde ${poker.handNo}</span>` : ''}${poker.stage === 'betting' ? `<span>Phase ${poker.bettingRound} von ${poker.totalRounds}</span>` : ''}</div>
      <div class="pk-question">${poker.question ? escapeHtml(poker.question) + (poker.unit ? ` <span class="pk-unit">(${escapeHtml(poker.unit)})</span>` : '') : 'Gleich geht’s los …'}</div>
    </div>
    <div class="pk-arena">
      <div class="pk-center">
        <div class="pk-side left">${showHints ? leftIdx.map(hintHtml).join('') : ''}</div>
        <div class="pk-pool">
          <div class="pk-pot ${bump ? 'bump' : ''}"><small>PUNKTE-POOL</small><div class="pk-core">${chipIcon()}${potAmount}</div></div>
          ${showAnswer
            ? `<div class="pk-answer"><div class="pk-ans-label">Antwort</div><div class="pk-ans-line">✔ ${escapeHtml(poker.answer)}${poker.unit ? ' ' + escapeHtml(poker.unit) : ''}</div></div>`
            : `${poker.stage !== 'idle' ? trackHtml(poker, totalHints) : ''}<div class="pk-stage">${escapeHtml(stageText(poker, players))}</div>`}
        </div>
        <div class="pk-side right">${showHints ? rightIdx.map(hintHtml).join('') : ''}</div>
      </div>
      <div class="pk-podiums" style="--n:${n};--pw:${pw}px;">${seatsHtml}</div>
    </div>
    <div class="pk-last">${poker.lastAction && poker.stage === 'betting' ? escapeHtml(`${players[poker.lastAction.slot]?.name || ''} ${poker.lastAction.text}`) : ''}</div>
  `;
  if (ctx.getStream) mountCams(root, ctx.getStream);
}
