// =====================================================================
//  Poker-Quiz – Anzeige (gemeinsam für Spielerseite und Stream)
// =====================================================================
import { escapeHtml, normalizePlayers, getPlayerCount, getTimerRemaining } from './shared.js';
import { normalizePoker, handSeats } from './poker-engine.js';

const STYLE = `
.pk-wrap { display:none; flex-direction:column; gap:14px; }
.pk-wrap.visible { display:flex; }

/* ---------- Pokerchip (CSS statt Emoji) ---------- */
.chip-ico { display:inline-block; width:1em; height:1em; border-radius:50%; vertical-align:-0.15em; margin-right:.25em; flex:none;
  background:
    radial-gradient(circle at 50% 50%, var(--chip-c, #dc2626) 0 34%, #fff 35% 41%, var(--chip-c, #dc2626) 42% 100%);
  box-shadow: inset 0 0 0 .09em rgba(255,255,255,.85), inset 0 0 0 .16em var(--chip-c, #dc2626), 0 .06em .12em rgba(0,0,0,.6);
  position:relative; }
.chip-ico::after { content:''; position:absolute; inset:0; border-radius:50%;
  background: repeating-conic-gradient(rgba(255,255,255,.95) 0 12deg, transparent 12deg 45deg);
  -webkit-mask: radial-gradient(circle, transparent 0 62%, #000 63% 100%); mask: radial-gradient(circle, transparent 0 62%, #000 63% 100%); }
.chip-blue { --chip-c:#2563eb; } .chip-green { --chip-c:#16a34a; } .chip-black { --chip-c:#18181b; } .chip-gold { --chip-c:#ca8a04; } .chip-purple { --chip-c:#7c3aed; }
.chip-stack { display:inline-flex; flex-direction:column-reverse; align-items:center; margin-right:.35em; vertical-align:middle; }
.chip-stack .chip-ico { margin:0; margin-top:-.78em; }
.chip-stack .chip-ico:last-child { margin-top:0; }

/* ---------- Arena & Tisch ---------- */
.pk-banner { text-align:center; padding:12px 18px; border-radius:16px; color:#fef3c7;
  background: linear-gradient(180deg, #1c1917, #0c0a09); border:2px solid #a16207; box-shadow: 0 6px 18px rgba(0,0,0,.5); position:relative; }
.pk-hand { font-size:12px; font-weight:900; letter-spacing:3px; color:#fbbf24; text-transform:uppercase; }
.pk-hand .suits { color:#f4f4f5; letter-spacing:6px; }
.pk-hand .suits .red { color:#ef4444; }
.pk-question { font-size:26px; font-weight:900; margin-top:4px; line-height:1.25; color:#fff; }
.pk-unit { font-size:17px; color:#fde68a; }
.pk-timer { position:absolute; top:10px; right:14px; font-weight:900; font-size:17px; padding:5px 11px; border-radius:10px;
  background:rgba(8,47,73,.9); border:2px solid #22d3ee; color:#e0f2fe; }
.pk-timer.done { border-color:#ef4444; color:#fecaca; background:rgba(69,10,10,.9); }

.pk-wrap.visible { flex:1; min-height:0; }
.pk-arena { position:relative; width:100%; flex:1; min-height:340px; container-type:size; }
.pk-layer { position:absolute; inset:max(46px, 9cqh) max(92px, 8cqw); pointer-events:none;
  --sw: calc(min(20cqw, 64cqh, 320px) * var(--seat-scale, 1)); }
.pk-cams-on .pk-layer { inset: calc(var(--sw) * 0.33) calc(var(--sw) * 0.55); }
.pk-cams-on .pk-felt { gap:7px; width:58%; height:56%; }
.pk-cams-on .pk-hint { min-height:clamp(56px, 11cqh, 80px); width:clamp(120px, 10cqw, 160px); font-size:12px; padding:6px 14px; }
.pk-cams-on .pk-answer { font-size:21px; padding:4px 14px; }
.pk-layer > * { pointer-events:auto; }
.pk-felt { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:62%; height:58%;
  border-radius:50% / 50%; color:#f8fafc; text-align:center;
  background:
    radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.10), transparent 60%),
    repeating-radial-gradient(circle at 30% 30%, rgba(0,0,0,.035) 0 2px, transparent 2px 4px),
    radial-gradient(ellipse at center, #15803d 0%, #0f5f30 55%, #0a4423 100%);
  border: 16px solid #5b3a1e;
  box-shadow: inset 0 0 0 3px #a16207, inset 0 0 50px rgba(0,0,0,.6), 0 0 0 3px #2b1a0d, 0 18px 40px rgba(0,0,0,.65);
  display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; padding:20px 12%; }
.pk-felt::before { content:'♠ ♥ ♣ ♦'; position:absolute; bottom:14%; left:50%; transform:translateX(-50%);
  font-size:20px; letter-spacing:10px; color:rgba(255,255,255,.08); pointer-events:none; }
.pk-cards { display:flex; gap:10px; justify-content:center; flex-wrap:wrap; }
.pk-hint { width:170px; min-height:96px; border-radius:10px; padding:8px 18px; font-weight:800; font-size:13px; line-height:1.3;
  display:flex; align-items:center; justify-content:center; position:relative;
  background: repeating-linear-gradient(45deg, #b91c1c 0 6px, #991b1b 6px 12px); border:3px solid #fff; color:transparent;
  box-shadow: 0 6px 12px rgba(0,0,0,.45); }
.pk-hint::before { content:'?'; color:#fecaca; font-size:34px; font-weight:900; position:absolute; }
.pk-hint.open { background:#fffdf7; color:#18181b; border:2px solid #e7e5e4; animation: pkFlip .55s ease; }
.pk-hint.open::before { content:none; }
.pk-hint .corner { position:absolute; font-size:12px; font-weight:900; line-height:1; }
.pk-hint .corner.tl { top:5px; left:6px; } .pk-hint .corner.br { bottom:5px; right:6px; transform:rotate(180deg); }
.pk-hint .red { color:#dc2626; } .pk-hint .blk { color:#18181b; }
@keyframes pkFlip { from { transform: rotateY(90deg); } to { transform: rotateY(0); } }
.pk-pot { display:inline-flex; align-items:center; gap:6px; padding:6px 16px 6px 10px; border-radius:999px;
  background:rgba(0,0,0,.55); border:2px solid #facc15; font-size:22px; font-weight:900; color:#fde047; box-shadow:0 4px 10px rgba(0,0,0,.4); }
.pk-pot .chip-stack { font-size:22px; }
.pk-stage { font-size:13px; font-weight:800; color:#bbf7d0; text-shadow:0 1px 2px #000; }
.pk-answer { font-size:24px; font-weight:900; color:#fff; background:linear-gradient(180deg,#22c55e,#15803d);
  padding:6px 18px; border-radius:12px; box-shadow:0 0 24px rgba(34,197,94,.65); border:2px solid #bbf7d0; }

/* ---------- Plätze rund um den Tisch ---------- */
.pk-seat { position:absolute; transform:translate(-50%,-50%); width:clamp(140px, 14cqw, 200px); border-radius:16px; padding:9px 10px 10px;
  background: linear-gradient(180deg, #27272a, #111114); border:2px solid #3f3f46; color:#f4f4f5;
  box-shadow: 0 8px 18px rgba(0,0,0,.55); transition: box-shadow .2s, opacity .2s, border-color .2s; z-index:2; }
.pk-cams-on .pk-seat { width:var(--sw); aspect-ratio:16 / 9; padding:0; border-radius:10px; overflow:visible; background:#000;
  border:3px solid #a16207; box-shadow:0 0 0 1px #000, 0 10px 22px rgba(0,0,0,.6); }
.pk-cams-on .pk-cam { position:absolute; inset:0; margin:0; border:none; border-radius:7px; aspect-ratio:auto; }
.pk-cams-on .pk-cam .pk-cam-empty { font-size:calc(var(--sw) * 0.2); background:radial-gradient(circle, #27272a, #09090b); }
.pk-cams-on .pk-seat-body { position:absolute; left:0; right:0; bottom:0; padding:calc(var(--sw) * 0.025) calc(var(--sw) * 0.04);
  border-radius:0 0 7px 7px; background:linear-gradient(180deg, transparent, rgba(0,0,0,.55) 30%, rgba(0,0,0,.88)); z-index:2; }
.pk-cams-on .pk-seat-info { background:none; }
.pk-cams-on .pk-name { font-size:clamp(12px, calc(var(--sw) * 0.065), 19px); text-shadow:0 1px 3px #000; padding-right:0; }
.pk-cams-on .pk-chips { font-size:clamp(12px, calc(var(--sw) * 0.06), 18px); text-shadow:0 1px 3px #000; }
.pk-cams-on .pk-seat > .pk-badges { position:absolute; left:8px; right:8px; top:8px; margin:0; min-height:0; justify-content:flex-start; z-index:3; }
.pk-cams-on .pk-guess, .pk-cams-on .pk-won { margin-top:1px; font-size:clamp(11px, calc(var(--sw) * 0.05), 16px); text-shadow:0 1px 3px #000; }
.pk-cams-on .pk-seat.turn { border-color:#facc15; }
.pk-cams-on .pk-seat { display:flex; flex-direction:column; }
.pk-seat > .pk-cam { order:1; } .pk-seat > .pk-seat-body { order:2; } .pk-seat > .pk-badges { order:3; }
.pk-seat.winner { border-color:#fbbf24; }
.pk-cams-on .pk-seat.me { border-color:#22d3ee; }
.pk-seat-info { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.pk-seat-info .pk-chips { margin:0; }
.pk-seat.turn { border-color:#facc15; box-shadow:0 0 0 2px #facc15, 0 0 26px rgba(250,204,21,.65); animation: pkPulse 1.4s ease-in-out infinite; }
@keyframes pkPulse { 50% { box-shadow:0 0 0 2px #facc15, 0 0 40px rgba(250,204,21,.9); } }
.pk-seat.folded { opacity:.38; filter: grayscale(.7); }
.pk-seat.out { opacity:.22; }
.pk-seat { display:flex; flex-direction:column; }
.pk-seat > .pk-cam { order:1; } .pk-seat > .pk-seat-body { order:2; } .pk-seat > .pk-badges { order:3; }
.pk-seat.winner { border-color:#fbbf24; box-shadow:0 0 0 3px #fbbf24, 0 0 34px rgba(251,191,36,.85); }
.pk-seat.me .pk-name::after { content:' (DU)'; color:#67e8f9; font-size:12px; }
.pk-cam { position:relative; width:100%; aspect-ratio: 4 / 3; border-radius:10px; overflow:hidden; background:#0a0a0f;
  display:none; margin-bottom:7px; border:1px solid #52525b; }
.pk-cams-on .pk-cam { display:block; }
.pk-cam video, .pcam-box video { width:100%; height:100%; object-fit:cover; display:block; }
.pk-cam video.mirrored, .pcam-box video.mirrored { transform: scaleX(-1); }
.pk-cam .pk-cam-empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
  font-size:34px; font-weight:900; color:#52525b; }
.pk-cam.has-cam .pk-cam-empty { display:none; }
.pk-name { font-size:16px; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding-right:26px; }
.pk-chips { font-size:15px; font-weight:900; color:#fde047; margin-top:2px; display:flex; align-items:center; }
.pk-badges { display:flex; gap:4px; flex-wrap:wrap; margin-top:5px; min-height:18px; }
.pk-badge { font-size:10px; font-weight:900; padding:2px 7px; border-radius:999px; letter-spacing:.5px; background:#3f3f46; color:#e4e4e7; }
.pk-b-ok { background:#166534; color:#bbf7d0; } .pk-b-fold { background:#7f1d1d; color:#fecaca; }
.pk-b-allin { background:#dc2626; color:#fff7ed; } .pk-b-turn { background:#facc15; color:#422006; }
.pk-dealer { position:absolute; top:-10px; right:-10px; width:28px; height:28px; border-radius:50%; background:#fafafa; color:#111;
  font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center; border:3px solid #d4d4d8;
  box-shadow:0 3px 6px rgba(0,0,0,.6); z-index:3; }
.pk-blind { position:absolute; top:-9px; left:-9px; padding:2px 7px; border-radius:999px; font-size:10px; font-weight:900; z-index:3;
  border:2px solid #fff; box-shadow:0 3px 6px rgba(0,0,0,.5); }
.pk-blind.sb { background:#2563eb; color:#fff; } .pk-blind.bb { background:#ea580c; color:#fff; }
.pk-guess { margin-top:5px; font-size:13px; font-weight:800; color:#fef3c7; }
.pk-dist { display:inline-block; margin-left:6px; padding:1px 7px; border-radius:999px; background:rgba(0,0,0,.45); border:1px solid rgba(253,230,138,.35); color:#fde68a; white-space:nowrap; }
.pk-dist.exact { background:rgba(22,163,74,.55); border-color:#4ade80; color:#fff; }
.pk-won { margin-top:3px; font-size:16px; font-weight:900; color:#4ade80; display:flex; align-items:center; }
.pk-bet { position:absolute; transform:translate(-50%,-50%); z-index:1; display:flex; align-items:center; gap:4px;
  background:rgba(0,0,0,.6); color:#fde047; font-weight:900; font-size:14px; padding:3px 10px 3px 5px; border-radius:999px;
  border:1px solid rgba(250,204,21,.6); white-space:nowrap; }
.pk-bet .chip-stack { font-size:16px; }
.pk-last { text-align:center; font-size:15px; font-weight:800; color:#fde68a; min-height:20px; }

/* ---------- Kamera-Ansicht: Tisch oben, Kameras als Reihe unten ---------- */
.pk-arena.camrow { height:auto !important; display:flex; flex-direction:column; gap:14px; }
.pk-arena.camrow .pk-felt { position:relative; left:auto; top:auto; transform:none; width:min(1100px, 92%); height:auto; min-height:250px;
  margin:0 auto; padding:22px 9%; justify-content:center; border-radius:999px / 260px; }
.pk-arena.camrow .pk-camrow { display:grid; grid-template-columns:repeat(var(--seats, 4), minmax(0, 1fr)); gap:12px; width:100%; }
.pk-arena.camrow .pk-seat { position:relative; transform:none; left:auto; top:auto; width:auto; padding:8px 8px 10px; }
.pk-arena.camrow .pk-cam { aspect-ratio: 16 / 9; }
.pk-arena.camrow .pk-seat-info { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.pk-arena.camrow .pk-name { font-size:18px; }
.pk-arena.camrow .pk-chips { font-size:17px; margin:0; }
.pk-seat-bet { position:absolute; top:14px; left:14px; z-index:3; display:flex; align-items:center; gap:4px; background:rgba(0,0,0,.72);
  color:#fde047; font-weight:900; font-size:15px; padding:3px 10px 3px 5px; border-radius:999px; border:1px solid rgba(250,204,21,.7); }
.pk-seat-bet .chip-stack { font-size:16px; }
.pk-cams-on .pk-dealer { top:-12px; right:-12px; }
.pk-cams-on .pk-blind { top:-10px; left:-10px; }
.pk-arena.camrow .pk-blind { top:44px; right:14px; left:auto; }

/* Kleine Bildschirme: Plätze unter dem Tisch */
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

/** Pokerchip als HTML (statt Emoji, das auf älteren Windows-PCs als Viereck erscheint). */
export function chipIcon(color = '') {
  return `<span class="chip-ico ${color ? 'chip-' + color : ''}"></span>`;
}
export function chipStack(amount) {
  const n = amount >= 500 ? 4 : amount >= 200 ? 3 : amount >= 50 ? 2 : 1;
  const colors = ['', 'blue', 'green', 'black'];
  return `<span class="chip-stack">${Array.from({ length: n }, (_, i) => chipIcon(colors[i])).join('')}</span>`;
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

  const SUITS = [['♠', 'blk'], ['♥', 'red'], ['♣', 'blk'], ['♦', 'red']];
  const hintsHtml = Array.from({ length: totalHints }, (_, i) => {
    const h = poker.hints[i];
    const [suit, col] = SUITS[i % 4];
    return h !== undefined
      ? `<div class="pk-hint open"><span class="corner tl ${col}">${i + 1}<br>${suit}</span>${escapeHtml(h)}<span class="corner br ${col}">${i + 1}<br>${suit}</span></div>`
      : `<div class="pk-hint" title="Hinweis ${i + 1}"></div>`;
  }).join('');

  // Plätze, die am Tisch sitzen (angemeldet oder in der Hand)
  const seated = players.map((p, i) => i).filter((i) => players[i].claimed || seatsInHand.has(i));
  const n = Math.max(seated.length, 1);
  const camsOn = !!ctx.camsOn;
  // Positionen auf einer Ellipse innerhalb von .pk-layer (Start unten in der Mitte)
  // Mit Kameras: bei gerader Anzahl um einen halben Schritt drehen, damit oben in der Mitte (Hinweis-Karten) niemand sitzt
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
    if (folded) badges.push('<span class="pk-badge pk-b-fold">FOLD</span>');
    if (inHand && poker.allIn[i] && !folded) badges.push('<span class="pk-badge pk-b-allin">ALL-IN</span>');
    if (inHand && poker.stage === 'answering') badges.push(poker.answered[i] ? '<span class="pk-badge pk-b-ok">✓ GETIPPT</span>' : '<span class="pk-badge">TIPPT …</span>');
    if (out) badges.push('<span class="pk-badge pk-b-fold">PLEITE</span>');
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
      betsHtml += `<div class="pk-bet" style="left:${bp.x}%;top:${bp.y}%;">${chipStack(bet)}${bet}</div>`;
    }
    const dealerHtml = inHand && poker.dealer === i ? '<div class="pk-dealer">D</div>' : '';
    const blindHtml = inHand && poker.stage !== 'showdown'
      ? (poker.sbSlot === i ? '<div class="pk-blind sb">SB</div>' : (poker.bbSlot === i ? '<div class="pk-blind bb">BB</div>' : ''))
      : '';
    return `
      <div class="${cls}" data-seat="${i}" style="left:${sp.x}%;top:${sp.y}%;">
        ${dealerHtml}${blindHtml}
        <div class="pk-cam" data-cam-slot="${i}" data-mirror="1"><div class="pk-cam-empty">${initial(p.name)}</div></div>
        <div class="pk-badges">${badges.join('')}</div>
        <div class="pk-seat-body">
          <div class="pk-seat-info">
            <div class="pk-name">${escapeHtml(p.name)}</div>
            <div class="pk-chips">${chipIcon()}${p.chips}</div>
          </div>
          ${guessLine}
          ${isWinner ? `<div class="pk-won">+${won[i]} ${chipIcon('gold')} 🏆</div>` : ''}
        </div>
      </div>`;
  }).join('');

  const showAnswer = poker.stage === 'showdown' && poker.answer !== null;
  const potAmount = poker.pot || (poker.stage === 'showdown' ? Object.values(won).reduce((a, b) => a + Number(b || 0), 0) : 0);
  root.classList.toggle('pk-cams-on', camsOn);
  root.innerHTML = `
    <div class="pk-banner">
      ${timerLeft !== null ? `<div class="pk-timer ${timerLeft === 0 ? 'done' : ''}">${timerLeft === 0 ? '⏰ ZEIT!' : `⏱ ${timerLeft}s`}</div>` : ''}
      <div class="pk-hand"><span class="suits">♠<span class="red">♥</span>♣<span class="red">♦</span></span> Poker-Quiz${poker.handNo ? ` · Hand ${poker.handNo}` : ''}${poker.stage === 'betting' ? ` · Setzrunde ${poker.bettingRound}/${poker.totalRounds}` : ''}</div>
      <div class="pk-question">${poker.question ? escapeHtml(poker.question) + (poker.unit ? ` <span class="pk-unit">(${escapeHtml(poker.unit)})</span>` : '') : 'Gleich wird ausgeteilt …'}</div>
    </div>
    <div class="pk-arena">
      <div class="pk-felt">
        ${totalHints && poker.stage !== 'idle' ? `<div class="pk-cards">${hintsHtml}</div>` : ''}
        <div class="pk-pot">${chipStack(potAmount)}Pot: ${potAmount}</div>
        ${showAnswer ? `<div class="pk-answer">✔ Lösung: ${escapeHtml(poker.answer)}${poker.unit ? ' ' + escapeHtml(poker.unit) : ''}</div>` : ''}
        <div class="pk-stage">${escapeHtml(stageText(poker, players))}</div>
      </div>
      <div class="pk-layer" style="--seat-scale:${n > 6 ? 0.66 : (n > 4 ? 0.84 : 1)};">${betsHtml}</div>
      <div class="pk-layer pk-seats-mobile" style="--seat-scale:${n > 6 ? 0.66 : (n > 4 ? 0.84 : 1)};">${seatsHtml}</div>
    </div>
    <div class="pk-last">${poker.lastAction && poker.stage === 'betting' ? escapeHtml(`${players[poker.lastAction.slot]?.name || ''} ${poker.lastAction.text}`) : ''}</div>
  `;
  if (ctx.getStream) mountCams(root, ctx.getStream);
}
