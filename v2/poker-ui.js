// =====================================================================
//  Schätz-Duell (früher Poker-Quiz) – Anzeige, gemeinsam für Spielerseite und Stream
// =====================================================================
import { escapeHtml, normalizePlayers, getPlayerCount, getTimerRemaining } from './shared.js';
import { normalizePoker, handSeats } from './poker-engine.js';

const STYLE = `
.pk-wrap { display:none; flex-direction:column; gap:14px; }
.pk-wrap.visible { display:flex; }

/* ---------- Energie-Symbol (Blitz in Sechseck, CSS statt Emoji) ---------- */
.chip-ico { display:inline-block; width:1em; height:1.1em; vertical-align:-0.18em; margin-right:.28em; flex:none; position:relative;
  background:linear-gradient(180deg, #67e8f9, #0891b2);
  clip-path:polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  filter:drop-shadow(0 0 .18em rgba(34,211,238,.8)); }
.chip-ico::after { content:''; position:absolute; inset:18% 26%; background:#ecfeff;
  clip-path:polygon(62% 0, 8% 58%, 44% 58%, 30% 100%, 92% 38%, 54% 38%); }
.chip-gold { background:linear-gradient(180deg, #fde68a, #f59e0b); filter:drop-shadow(0 0 .18em rgba(251,191,36,.8)); }
.chip-gold::after { background:#fffbeb; }
.chip-stack { display:inline-flex; align-items:center; margin-right:.1em; vertical-align:middle; }

/* ---------- Kopfzeile mit Frage ---------- */
.pk-banner { text-align:center; padding:12px 18px; border-radius:16px; color:#e0f2fe; position:relative; overflow:hidden;
  background:linear-gradient(180deg, rgba(8,20,44,.96), rgba(4,10,24,.96)); border:1.5px solid rgba(34,211,238,.55);
  box-shadow:0 0 0 1px rgba(0,0,0,.6), 0 0 28px rgba(34,211,238,.14), 0 8px 22px rgba(0,0,0,.5); }
.pk-banner::before { content:''; position:absolute; left:0; right:0; top:0; height:2px;
  background:linear-gradient(90deg, transparent, #22d3ee, #fbbf24, #22d3ee, transparent); opacity:.9; }
.pk-hand { font-size:12px; font-weight:900; letter-spacing:3px; color:#67e8f9; text-transform:uppercase; display:flex; justify-content:center; align-items:center; gap:8px; flex-wrap:wrap; }
.pk-hand .sep { color:#1e4a6b; }
.pk-hand .phase { color:#fbbf24; }
.pk-question { font-size:26px; font-weight:900; margin-top:4px; line-height:1.25; color:#fff; }
.pk-unit { font-size:17px; color:#a5f3fc; }
.pk-timer { position:absolute; top:10px; right:14px; font-weight:900; font-size:17px; padding:5px 11px; border-radius:10px;
  background:rgba(8,47,73,.9); border:1.5px solid #22d3ee; color:#e0f2fe; }
.pk-timer.done { border-color:#ef4444; color:#fecaca; background:rgba(69,10,10,.9); }

/* ---------- Arena ---------- */
.pk-wrap.visible { flex:1; min-height:0; }
.pk-arena { position:relative; width:100%; flex:1; min-height:340px; container-type:size; }
.pk-layer { position:absolute; inset:max(46px, 9cqh) max(92px, 8cqw); pointer-events:none;
  --sw: calc(min(20cqw, 64cqh, 320px) * var(--seat-scale, 1)); }
.pk-cams-on .pk-layer { inset: calc(var(--sw) * 0.33) calc(var(--sw) * 0.55); }
.pk-cams-on .pk-felt { gap:7px; width:58%; height:56%; }
.pk-cams-on .pk-hint { min-height:clamp(56px, 11cqh, 80px); width:clamp(120px, 11cqw, 170px); font-size:12px; padding:8px 12px; }
.pk-cams-on .pk-answer .pk-ans-line { font-size:19px; }
.pk-layer > * { pointer-events:auto; }

/* Plattform in der Mitte (Hologramm-Ring statt Tisch) */
.pk-felt { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:62%; height:58%;
  border-radius:50% / 50%; color:#e0f2fe; text-align:center; overflow:visible;
  background:
    radial-gradient(ellipse at 50% 50%, rgba(34,211,238,.16) 0%, rgba(34,211,238,.04) 38%, transparent 62%),
    radial-gradient(ellipse at center, rgba(10,24,52,.92) 0%, rgba(5,12,30,.95) 70%, rgba(3,7,18,.97) 100%);
  border:2px solid rgba(34,211,238,.6);
  box-shadow: 0 0 0 6px rgba(34,211,238,.06), 0 0 0 7px rgba(34,211,238,.22), inset 0 0 40px rgba(34,211,238,.18), 0 0 46px rgba(34,211,238,.18), 0 18px 40px rgba(0,0,0,.6);
  display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:20px 12%; }
.pk-felt::before { content:''; position:absolute; inset:9%; border-radius:50%; pointer-events:none;
  border:1px dashed rgba(34,211,238,.22); }
.pk-felt::after { content:''; position:absolute; inset:0; border-radius:50%; pointer-events:none; opacity:.5;
  background:
    repeating-linear-gradient(0deg, rgba(34,211,238,.06) 0 1px, transparent 1px 26px),
    repeating-linear-gradient(90deg, rgba(34,211,238,.06) 0 1px, transparent 1px 26px);
  -webkit-mask:radial-gradient(ellipse at center, #000 0 45%, transparent 72%); mask:radial-gradient(ellipse at center, #000 0 45%, transparent 72%); }
.pk-felt > * { position:relative; z-index:1; }
@keyframes pkSpin { to { transform:rotate(360deg); } }

/* Hinweis-Kapseln */
.pk-cards { display:flex; gap:10px; justify-content:center; flex-wrap:wrap; }
.pk-hint { width:180px; min-height:88px; border-radius:12px; padding:10px 14px 8px; font-weight:800; font-size:13px; line-height:1.3;
  display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; position:relative; overflow:hidden;
  background:linear-gradient(180deg, rgba(15,30,60,.95), rgba(7,15,34,.95)); border:1.5px dashed rgba(103,232,249,.4); color:#64748b;
  box-shadow:0 6px 14px rgba(0,0,0,.45); }
.pk-hint .pk-hint-no { font-size:10px; font-weight:900; letter-spacing:1.6px; color:#67e8f9; text-transform:uppercase; }
.pk-hint .pk-hint-lock { font-size:22px; font-weight:900; color:#334e68; letter-spacing:6px; }
.pk-hint::after { content:''; position:absolute; left:0; right:0; height:40%; top:-40%; pointer-events:none;
  background:linear-gradient(180deg, transparent, rgba(103,232,249,.14), transparent); animation:pkScan 2.6s linear infinite; }
@keyframes pkScan { to { top:100%; } }
.pk-hint.open { background:linear-gradient(180deg, rgba(8,47,73,.95), rgba(6,26,46,.95)); border:1.5px solid #22d3ee; color:#f0f9ff;
  box-shadow:0 0 22px rgba(34,211,238,.35), 0 6px 14px rgba(0,0,0,.45); }
.pk-hint.open.fresh { animation:pkDecrypt .7s ease both; }
.pk-hint.open::after { display:none; }
.pk-hint .pk-hint-text { font-size:14px; font-weight:800; color:#fff; }
@keyframes pkDecrypt { 0% { transform:scale(.92); filter:brightness(2.2) blur(2px); } 60% { filter:brightness(1.3) blur(0); } 100% { transform:scale(1); filter:none; } }

/* Energie-Kern (statt Pot) */
.pk-pot { display:inline-flex; align-items:center; gap:12px; padding:6px 18px 6px 8px; border-radius:999px;
  background:rgba(3,10,24,.75); border:1.5px solid rgba(34,211,238,.55); box-shadow:0 0 20px rgba(34,211,238,.2); }
.pk-core { width:44px; height:44px; border-radius:50%; flex:none; position:relative;
  background:radial-gradient(circle at 40% 35%, #ffffff 0 12%, #a5f3fc 26%, #22d3ee 48%, #0e7490 72%, #083344 100%);
  box-shadow:0 0 calc(10px + var(--core-lvl, 0) * 26px) rgba(34,211,238,calc(.45 + var(--core-lvl, 0) * .5)), inset 0 0 8px rgba(255,255,255,.5);
  animation:pkCore 2.2s ease-in-out infinite; }
.pk-core::before { content:''; position:absolute; inset:-7px; border-radius:50%; border:1.5px solid rgba(103,232,249,.5);
  border-top-color:transparent; border-bottom-color:transparent; animation:pkSpin 3s linear infinite; }
@keyframes pkCore { 50% { transform:scale(1.07); filter:brightness(1.2); } }
.pk-pot-txt { display:flex; flex-direction:column; align-items:flex-start; line-height:1.05; }
.pk-pot-txt small { font-size:10px; font-weight:900; letter-spacing:1.6px; color:#67e8f9; }
.pk-pot-txt b { font-size:24px; font-weight:900; color:#fff; display:flex; align-items:center; }
.pk-stage { font-size:13px; font-weight:800; color:#bae6fd; text-shadow:0 1px 2px #000; }

/* Lösung – gleiches Design wie der ANTWORT-Kasten im Quiz */
.pk-answer { background:rgba(16,185,129,.1); border:1.5px solid #10b981; border-radius:12px; padding:10px 22px; text-align:center; }
.pk-answer .pk-ans-label { font-size:11px; font-weight:900; letter-spacing:1.4px; color:#34d399; margin-bottom:4px; text-transform:uppercase; }
.pk-answer .pk-ans-line { font-size:22px; font-weight:800; color:#fff; }

/* ---------- Plätze rund um die Plattform ---------- */
.pk-seat { position:absolute; transform:translate(-50%,-50%); width:clamp(140px, 14cqw, 200px); border-radius:14px; padding:9px 10px 10px;
  background:linear-gradient(180deg, rgba(12,26,52,.96), rgba(5,12,28,.96)); border:1.5px solid rgba(34,211,238,.35); color:#e0f2fe;
  box-shadow:0 8px 18px rgba(0,0,0,.55); transition: box-shadow .2s, opacity .2s, border-color .2s; z-index:2; }
.pk-cams-on .pk-seat { width:var(--sw); aspect-ratio:16 / 9; padding:0; border-radius:12px; overflow:visible; background:#000;
  border:2px solid rgba(34,211,238,.6); box-shadow:0 0 0 1px #000, 0 0 18px rgba(34,211,238,.18), 0 10px 22px rgba(0,0,0,.6); }
.pk-cams-on .pk-cam { position:absolute; inset:0; margin:0; border:none; border-radius:10px; aspect-ratio:auto; }
.pk-cams-on .pk-cam .pk-cam-empty { font-size:calc(var(--sw) * 0.2); background:radial-gradient(circle, #0f2342, #030712); }
.pk-cams-on .pk-seat-body { position:absolute; left:0; right:0; bottom:0; padding:calc(var(--sw) * 0.025) calc(var(--sw) * 0.04);
  border-radius:0 0 10px 10px; background:linear-gradient(180deg, transparent, rgba(2,8,20,.6) 30%, rgba(2,8,20,.9)); z-index:2; }
.pk-cams-on .pk-seat-info { background:none; }
.pk-cams-on .pk-name { font-size:clamp(12px, calc(var(--sw) * 0.065), 19px); text-shadow:0 1px 3px #000; padding-right:0; }
.pk-cams-on .pk-chips { font-size:clamp(12px, calc(var(--sw) * 0.06), 18px); text-shadow:0 1px 3px #000; }
.pk-cams-on .pk-seat > .pk-badges { position:absolute; left:8px; right:8px; top:8px; margin:0; min-height:0; justify-content:flex-start; z-index:3; }
.pk-cams-on .pk-guess, .pk-cams-on .pk-won { margin-top:1px; font-size:clamp(11px, calc(var(--sw) * 0.05), 16px); text-shadow:0 1px 3px #000; }
.pk-seat { display:flex; flex-direction:column; }
.pk-seat > .pk-cam { order:1; } .pk-seat > .pk-seat-body { order:2; } .pk-seat > .pk-badges { order:3; }
.pk-seat-info { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.pk-seat-info .pk-chips { margin:0; }
.pk-seat.turn { border-color:#fbbf24; box-shadow:0 0 0 2px #fbbf24, 0 0 26px rgba(251,191,36,.55); animation: pkPulse 1.4s ease-in-out infinite; }
@keyframes pkPulse { 50% { box-shadow:0 0 0 2px #fbbf24, 0 0 40px rgba(251,191,36,.85); } }
.pk-seat.folded { opacity:.4; filter:grayscale(.8) brightness(.8); }
.pk-seat.out { opacity:.22; }
.pk-seat.winner { border-color:#34d399; box-shadow:0 0 0 3px #34d399, 0 0 34px rgba(52,211,153,.75); }
.pk-cams-on .pk-seat.me { border-color:#67e8f9; }
.pk-seat.me .pk-name::after { content:' (DU)'; color:#67e8f9; font-size:12px; }
.pk-cam { position:relative; width:100%; aspect-ratio: 4 / 3; border-radius:10px; overflow:hidden; background:#030712;
  display:none; margin-bottom:7px; border:1px solid rgba(34,211,238,.25); }
.pk-cams-on .pk-cam { display:block; }
.pk-cam video, .pcam-box video { width:100%; height:100%; object-fit:cover; display:block; }
.pk-cam video.mirrored, .pcam-box video.mirrored { transform: scaleX(-1); }
.pk-cam .pk-cam-empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
  font-size:34px; font-weight:900; color:#1e3a5f; }
.pk-cam.has-cam .pk-cam-empty { display:none; }
.pk-name { font-size:16px; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding-right:6px; color:#fff; }
.pk-chips { font-size:15px; font-weight:900; color:#a5f3fc; margin-top:2px; display:flex; align-items:center; white-space:nowrap; }
.pk-ebar { height:4px; border-radius:4px; background:rgba(34,211,238,.12); margin-top:6px; overflow:hidden; }
.pk-ebar > i { display:block; height:100%; border-radius:4px; background:linear-gradient(90deg, #0891b2, #67e8f9); box-shadow:0 0 8px #22d3ee; }
.pk-cams-on .pk-ebar { margin-top:3px; height:3px; }
.pk-badges { display:flex; gap:4px; flex-wrap:wrap; margin-top:5px; min-height:18px; }
.pk-badge { font-size:10px; font-weight:900; padding:2px 7px; border-radius:6px; letter-spacing:.6px; background:rgba(30,58,95,.9); color:#cbd5e1; border:1px solid rgba(148,163,184,.25); }
.pk-b-ok { background:rgba(6,95,70,.9); color:#a7f3d0; border-color:#10b981; } .pk-b-fold { background:rgba(51,65,85,.95); color:#cbd5e1; }
.pk-b-allin { background:linear-gradient(90deg, #f97316, #ef4444); color:#fff; border-color:#fdba74; } .pk-b-turn { background:#fbbf24; color:#422006; border-color:#fde68a; }
.pk-b-out { background:rgba(127,29,29,.9); color:#fecaca; border-color:#f87171; }
.pk-blind { position:absolute; top:-10px; left:-8px; padding:2px 8px; border-radius:6px; font-size:10px; font-weight:900; z-index:3; letter-spacing:.5px;
  border:1px solid rgba(255,255,255,.5); box-shadow:0 3px 6px rgba(0,0,0,.5); background:#0e7490; color:#ecfeff; }
.pk-blind.bb { background:#0369a1; }
.pk-guess { margin-top:5px; font-size:13px; font-weight:800; color:#e0f2fe; }
.pk-dist { display:inline-block; margin-left:6px; padding:1px 7px; border-radius:6px; background:rgba(2,8,20,.6); border:1px solid rgba(103,232,249,.35); color:#a5f3fc; white-space:nowrap; }
.pk-dist.exact { background:rgba(6,95,70,.75); border-color:#34d399; color:#fff; }
.pk-won { margin-top:3px; font-size:16px; font-weight:900; color:#34d399; display:flex; align-items:center; }
.pk-bet { position:absolute; transform:translate(-50%,-50%); z-index:1; display:flex; align-items:center; gap:2px;
  background:rgba(3,10,24,.85); color:#a5f3fc; font-weight:900; font-size:14px; padding:3px 10px 3px 7px; border-radius:8px;
  border:1px solid rgba(34,211,238,.6); white-space:nowrap; box-shadow:0 0 12px rgba(34,211,238,.25); }
.pk-last { text-align:center; font-size:15px; font-weight:800; color:#a5f3fc; min-height:20px; }

/* ---------- Kamera-Ansicht: Plattform oben, Kameras als Reihe unten ---------- */
.pk-arena.camrow { height:auto !important; display:flex; flex-direction:column; gap:14px; }
.pk-arena.camrow .pk-felt { position:relative; left:auto; top:auto; transform:none; width:min(1100px, 92%); height:auto; min-height:250px;
  margin:0 auto; padding:22px 9%; justify-content:center; border-radius:999px / 260px; }
.pk-arena.camrow .pk-camrow { display:grid; grid-template-columns:repeat(var(--seats, 4), minmax(0, 1fr)); gap:12px; width:100%; }
.pk-arena.camrow .pk-seat { position:relative; transform:none; left:auto; top:auto; width:auto; padding:8px 8px 10px; }
.pk-arena.camrow .pk-cam { aspect-ratio: 16 / 9; }
.pk-cams-on .pk-blind { top:-10px; left:-10px; }

/* Kleine Bildschirme: Plätze unter der Plattform */
@media (max-width: 900px) {
  .pk-arena, .pk-cams-on .pk-arena { height:auto; display:flex; flex-direction:column; gap:12px; container-type:normal; flex:none; }
  .pk-cams-on .pk-seat { width:auto !important; }
  .pk-cams-on .pk-seat > .pk-badges { position:static; }
  .pk-felt { position:relative; left:auto; top:auto; transform:none; width:100%; height:auto; min-height:220px; border-radius:40px; padding:18px; }
  .pk-seats-mobile { display:grid !important; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px; }
  .pk-seat { position:relative; transform:none; left:auto !important; top:auto !important; width:auto !important; }
  .pk-bet { display:none; }
  .pk-layer { position:static; inset:auto; }
  .pk-arena.camrow .pk-camrow { grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); }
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

/** Energie-Symbol als HTML (statt Emoji, das auf älteren Windows-PCs als Viereck erscheint). */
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
    case 'idle': return 'Warte auf die nächste Runde …';
    case 'answering': return '✍️ Alle tippen jetzt geheim ihre Schätzung!';
    case 'betting': return poker.turn !== null ? `⚡ Phase ${poker.bettingRound} – ${nameOf(poker.turn)} ist dran` : `⚡ Phase ${poker.bettingRound}`;
    case 'roundDone':
      if (poker.uncontested !== null && poker.uncontested !== undefined) return `Alle anderen sind ausgestiegen – ${nameOf(poker.uncontested)} holt sich den Kern`;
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

/**
 * Zeichnet das Schätz-Duell (Energie-Arena).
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
  const hintsHtml = Array.from({ length: totalHints }, (_, i) => {
    const h = poker.hints[i];
    const age = seen.at[i] ? now - seen.at[i] : Infinity;
    return h !== undefined
      ? `<div class="pk-hint open${age < 700 ? ' fresh' : ''}"${age < 700 ? ` style="animation-delay:-${age}ms"` : ''}><span class="pk-hint-no">Hinweis ${i + 1}</span><span class="pk-hint-text">${escapeHtml(h)}</span></div>`
      : `<div class="pk-hint" title="Hinweis ${i + 1}"><span class="pk-hint-no">Hinweis ${i + 1}</span><span class="pk-hint-lock">• • •</span></div>`;
  }).join('');

  // Plätze in der Arena (angemeldet oder in der Runde)
  const seated = players.map((p, i) => i).filter((i) => players[i].claimed || seatsInHand.has(i));
  const n = Math.max(seated.length, 1);
  const camsOn = !!ctx.camsOn;
  const totalEnergy = Math.max(1, seated.reduce((sum, i) => sum + Math.max(0, Number(players[i].chips) || 0), 0) + Number(poker.pot || 0));
  const maxEnergy = Math.max(1, ...seated.map((i) => Number(players[i].chips) || 0));
  // Positionen auf einer Ellipse (Start unten in der Mitte)
  // Mit Kameras: bei gerader Anzahl um einen halben Schritt drehen, damit oben in der Mitte (Hinweise) niemand sitzt
  const startAng = Math.PI / 2 + (camsOn && n % 2 === 0 ? Math.PI / n : 0);
  const pos = (k, r = 1) => {
    const ang = startAng + (k * 2 * Math.PI) / n;
    return { x: 50 + 50 * r * Math.cos(ang), y: 50 + 50 * r * Math.sin(ang) };
  };

  let betsHtml = '';
  const seatsHtml = seated.map((i, k) => {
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
    if (inHand && poker.allIn[i] && !folded) badges.push('<span class="pk-badge pk-b-allin">VOLLE LADUNG</span>');
    if (inHand && poker.stage === 'answering') badges.push(poker.answered[i] ? '<span class="pk-badge pk-b-ok">✓ GETIPPT</span>' : '<span class="pk-badge">TIPPT …</span>');
    if (out) badges.push('<span class="pk-badge pk-b-out">KEINE ENERGIE</span>');
    let guessLine = '';
    if (poker.stage === 'showdown' && poker.revealed[i] !== undefined) {
      const d = dist[i];
      const distHtml = d !== null && d !== undefined && !folded
        ? (Number(d) === 0 ? '<span class="pk-dist exact">🎯 Exakt!</span>' : `<span class="pk-dist">🎯 ${escapeHtml(String(d))} daneben</span>`)
        : '';
      guessLine = `<div class="pk-guess">Tipp: ${escapeHtml(poker.revealed[i])}${distHtml}</div>`;
    } else if (ctx.showGuesses && poker.streamGuesses[i] !== undefined && inHand) {
      guessLine = `<div class="pk-guess">🔒 ${escapeHtml(poker.streamGuesses[i])}</div>`;
    } else if (ctx.myGuess !== undefined && ctx.mySlot === i && inHand && ctx.myGuess !== null) {
      guessLine = `<div class="pk-guess">Dein Tipp: ${escapeHtml(ctx.myGuess)} 🔒</div>`;
    }
    const sp = pos(k);
    const bet = Number(poker.bets[i] || 0);
    if (bet > 0 && poker.stage !== 'showdown') {
      const bp = pos(k, camsOn ? 0.6 : 0.55);
      betsHtml += `<div class="pk-bet" style="left:${bp.x}%;top:${bp.y}%;">${chipIcon()}${bet}</div>`;
    }
    const blindHtml = inHand && poker.stage !== 'showdown'
      ? (poker.sbSlot === i ? '<div class="pk-blind sb">½ PFLICHT</div>' : (poker.bbSlot === i ? '<div class="pk-blind bb">PFLICHT</div>' : ''))
      : '';
    const pct = Math.max(0, Math.min(100, Math.round(((Number(p.chips) || 0) / maxEnergy) * 100)));
    return `
      <div class="${cls}" data-seat="${i}" style="left:${sp.x}%;top:${sp.y}%;">
        ${blindHtml}
        <div class="pk-cam" data-cam-slot="${i}" data-mirror="1"><div class="pk-cam-empty">${initial(p.name)}</div></div>
        <div class="pk-badges">${badges.join('')}</div>
        <div class="pk-seat-body">
          <div class="pk-seat-info">
            <div class="pk-name">${escapeHtml(p.name)}</div>
            <div class="pk-chips">${chipIcon()}${p.chips}</div>
          </div>
          <div class="pk-ebar"><i style="width:${pct}%"></i></div>
          ${guessLine}
          ${isWinner ? `<div class="pk-won">+${won[i]} ${chipIcon('gold')} 🏆</div>` : ''}
        </div>
      </div>`;
  }).join('');

  const showAnswer = poker.stage === 'showdown' && poker.answer !== null;
  const potAmount = poker.pot || (poker.stage === 'showdown' ? Object.values(won).reduce((a, b) => a + Number(b || 0), 0) : 0);
  const coreLvl = Math.min(1, potAmount / (totalEnergy * 0.6)).toFixed(2);
  const handLine = [
    '⚡ Schätz-Duell',
    poker.handNo ? `Runde ${poker.handNo}` : '',
    poker.stage === 'betting' ? `<span class="phase">Phase ${poker.bettingRound}/${poker.totalRounds}</span>` : ''
  ].filter(Boolean).join('<span class="sep">◆</span>');
  root.classList.toggle('pk-cams-on', camsOn);
  root.innerHTML = `
    <div class="pk-banner">
      ${timerLeft !== null ? `<div class="pk-timer ${timerLeft === 0 ? 'done' : ''}">${timerLeft === 0 ? '⏰ ZEIT!' : `⏱ ${timerLeft}s`}</div>` : ''}
      <div class="pk-hand">${handLine}</div>
      <div class="pk-question">${poker.question ? escapeHtml(poker.question) + (poker.unit ? ` <span class="pk-unit">(${escapeHtml(poker.unit)})</span>` : '') : 'Gleich geht’s los …'}</div>
    </div>
    <div class="pk-arena">
      <div class="pk-felt">
        ${totalHints && poker.stage !== 'idle' ? `<div class="pk-cards">${hintsHtml}</div>` : ''}
        <div class="pk-pot" style="--core-lvl:${coreLvl};"><div class="pk-core"></div><div class="pk-pot-txt"><small>ENERGIE-KERN</small><b>${chipIcon()}${potAmount}</b></div></div>
        ${showAnswer ? `<div class="pk-answer"><div class="pk-ans-label">Antwort</div><div class="pk-ans-line">✔ ${escapeHtml(poker.answer)}${poker.unit ? ' ' + escapeHtml(poker.unit) : ''}</div></div>` : ''}
        <div class="pk-stage">${escapeHtml(stageText(poker, players))}</div>
      </div>
      <div class="pk-layer" style="--seat-scale:${n > 6 ? 0.66 : (n > 4 ? 0.84 : 1)};">${betsHtml}</div>
      <div class="pk-layer pk-seats-mobile" style="--seat-scale:${n > 6 ? 0.66 : (n > 4 ? 0.84 : 1)};">${seatsHtml}</div>
    </div>
    <div class="pk-last">${poker.lastAction && poker.stage === 'betting' ? escapeHtml(`${players[poker.lastAction.slot]?.name || ''} ${poker.lastAction.text}`) : ''}</div>
  `;
  if (ctx.getStream) mountCams(root, ctx.getStream);
}
