// =====================================================================
//  Schätz-Duell – Anzeige (Spielerseite und Stream)
//  Aufbau: Spieler-Cams links und rechts in zwei Spalten, in der Mitte
//  Infoleiste, Frage, Hinweise & Antwort, letzte Aktion und Moderator-Cam.
//  Farben: Petrol & Orange. Keine Elemente überlappen sich.
// =====================================================================
import { escapeHtml, normalizePlayers, getPlayerCount, getTimerRemaining, formatNumberDe } from './shared.js';
import { normalizePoker, handSeats } from './poker-engine.js';

const PLAYER_COLORS = ['#e11d48', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#0d9488'];
export const playerColor = (slot) => PLAYER_COLORS[slot % PLAYER_COLORS.length];
const fmt = (n) => formatNumberDe(Number(n) || 0);
/** Kurze Zahl für kleine Kacheln: 3 Mrd., 1,5 Mio., sonst 12.345 */
const fmtShort = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  const a = Math.abs(n);
  if (a >= 1e9) return `${formatNumberDe(Math.round(n / 1e8) / 10)} Mrd.`;
  if (a >= 1e6) return `${formatNumberDe(Math.round(n / 1e5) / 10)} Mio.`;
  return formatNumberDe(n);
};

const STYLE = `
.pk-wrap { display:none; }
body.poker-mode .pk-wrap { display:grid; flex:1; min-height:0; container-type:size;
  --fr:#f4a259; --acc:#f8c58c; --card:rgba(2,13,16,.93); --tx:#f3efe8; --mut:#9fb7ba;
  --cw:360px;
  grid-template-columns:var(--cw) minmax(0, 1fr) var(--cw); gap:22px; color:var(--tx); }

/* Spieler-Spalten */
.pk-col { display:grid; grid-auto-rows:max-content; gap:12px; min-height:0; align-content:center; }
.pk-seat { position:relative; border-radius:14px; overflow:hidden; border:2px solid var(--fr); background:#020d10; aspect-ratio:16 / 9; }

.pk-seat.turn { border:3px solid #fbbf24; box-shadow:inset 0 0 0 2px rgba(251,191,36,.35); }
.pk-seat.winner { border:3px solid #10b981; box-shadow:inset 0 0 0 2px rgba(16,185,129,.35); }
.pk-seat.folded .pk-cam, .pk-seat.out .pk-cam { filter:grayscale(1) brightness(.55); }
.pk-cam { position:absolute; inset:0; background:#04161a; }
.pk-cam video, .pcam-box video { width:100%; height:100%; object-fit:cover; display:block; }
.pk-cam video.mirrored, .pcam-box video.mirrored { transform:scaleX(-1); }
.pk-cam .pk-cam-empty { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:clamp(28px, 5cqh, 60px); font-weight:900; color:rgba(255,255,255,.9);
  background:linear-gradient(160deg, color-mix(in srgb, var(--pc) 40%, #061f24), #030e11); }
.pk-cam.has-cam .pk-cam-empty { display:none; }
.pk-tr { position:absolute; top:8px; right:8px; left:8px; display:flex; flex-direction:column; align-items:flex-end; gap:5px; }
.pk-bot { position:absolute; left:8px; right:8px; bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:6px; }
.pk-b { font-size:clamp(11px, 1.45cqh, 15px); font-weight:800; padding:4px 10px; border-radius:999px; background:rgba(4,22,26,.9); border:1.5px solid var(--fr); white-space:nowrap; color:var(--tx); max-width:100%; overflow:hidden; text-overflow:ellipsis; }
.pk-b.risk { border-color:#10b981; color:#6ee7b7; } .pk-b.off { border-color:#52525b; color:#a1a1aa; }
.pk-b.turn { background:#fbbf24; border-color:#fbbf24; color:#1c1203; } .pk-b.allin { background:#dc2626; border-color:#dc2626; color:#fff; }
.pk-b.ok { border-color:#10b981; color:#6ee7b7; } .pk-b.won { background:#10b981; border-color:#10b981; color:#03241a; }
.pk-name { font-size:clamp(12px, 1.7cqh, 18px); font-weight:900; letter-spacing:.8px; text-transform:uppercase; padding:5px 13px; border-radius:999px; background:rgba(4,22,26,.92);
  border:1.5px solid var(--fr); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; flex:0 1 auto; }
.pk-bot .pk-b { flex:0 1 auto; } .pk-bot .pk-name { flex-shrink:1; } /* der Name kürzt sich zuerst, der Status bleibt möglichst lesbar */
.pk-seat.me .pk-name { border-color:#fbbf24; color:#fde68a; }
.pk-seat.free { border:2px dashed rgba(244,162,89,.45); background:repeating-linear-gradient(135deg, rgba(244,162,89,.05) 0 10px, transparent 10px 20px), rgba(4,22,26,.6); }
.pk-seat.free .pk-free { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; color:rgba(248,197,140,.55); font-weight:800; font-size:clamp(12px, 1.6cqh, 17px); letter-spacing:1.5px; text-transform:uppercase; }
.pk-seat.free .pk-free i { font-style:normal; font-size:clamp(22px, 3.6cqh, 40px); opacity:.6; }

/* Mitte */
.pk-mid { display:flex; flex-direction:column; gap:14px; min-height:0; min-width:0; }
.pk-dyn { display:flex; flex-direction:column; gap:14px; flex:none; }
.pk-card { background:var(--card); border:2px solid var(--fr); border-radius:16px; }
.pk-stats { display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); row-gap:10px; padding:12px 8px; }
.pk-stat { display:flex; align-items:center; gap:10px; padding:0 14px; border-left:1.5px solid rgba(244,162,89,.35); min-width:0; }
.pk-stat:first-child { border-left:none; }
.pk-ic { width:44px; height:44px; border-radius:50%; border:2px solid var(--fr); display:flex; align-items:center; justify-content:center; font-size:17px; font-weight:900; color:var(--acc); flex:none; }
.pk-stat small { display:block; font-size:12px; font-weight:800; letter-spacing:1.3px; color:var(--acc); text-transform:uppercase; white-space:nowrap; }
.pk-stat b { display:block; font-size:clamp(22px, 3cqh, 34px); font-weight:900; white-space:nowrap; }
.pk-stat em { font-style:normal; font-size:13px; color:var(--mut); margin-left:6px; font-weight:700; }
.pk-question { padding:20px 30px; text-align:center; font-size:clamp(22px, 3.6cqh, 40px); font-weight:900; line-height:1.25; }
.pk-unit { color:var(--acc); font-size:.65em; }
.pk-sec { display:flex; align-items:center; gap:14px; color:var(--acc); font-weight:900; letter-spacing:3px; font-size:15px; }
.pk-sec::before, .pk-sec::after { content:''; flex:1; height:2px; background:linear-gradient(90deg, transparent, var(--fr), transparent); }
.pk-rows { display:flex; flex-direction:column; gap:10px; }
.pk-row { display:grid; grid-template-columns:150px 1fr 150px; align-items:center; border-radius:14px; padding:12px 22px; min-height:60px; gap:12px; }
.pk-row .lbl { font-size:14px; font-weight:900; letter-spacing:1.4px; text-transform:uppercase; }
.pk-row .txt { font-size:clamp(16px, 2.3cqh, 23px); font-weight:800; text-align:center; }
.pk-row::after { content:''; } /* leere rechte Spalte, damit der Text genau mittig steht */
.pk-row.open { background:rgba(244,162,89,.1); border:2px solid var(--fr); } .pk-row.open .lbl { color:var(--fr); }
.pk-row.open.fresh { animation:pkFade .6s ease both; }
.pk-row.lock { background:var(--card); border:2px dashed #3f5d61; } .pk-row.lock .lbl, .pk-row.lock .txt { color:#6b8689; }
.pk-row.ans { background:rgba(16,185,129,.12); border:2px solid #10b981; } .pk-row.ans .lbl { color:#34d399; } .pk-row.ans .txt { font-size:clamp(20px, 3cqh, 32px); font-weight:900; }
@keyframes pkFade { from { opacity:0; } to { opacity:1; } }
.pk-act { align-self:center; width:min(100%, 640px); padding:10px 16px; }
.pk-act .top { display:grid; grid-template-columns:110px 1fr 110px; align-items:center; gap:10px; min-height:48px; text-align:center; }
.pk-act .top > .av { justify-self:start; } .pk-act .top > .pill { justify-self:end; }
.pk-feed { margin-top:8px; padding-top:8px; border-top:1.5px solid rgba(244,162,89,.3); display:flex; flex-direction:column; gap:4px; text-align:center; }
.pk-feed div { font-size:clamp(13px, 1.7cqh, 16px); font-weight:700; color:var(--mut); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pk-feed div b { display:inline; color:var(--tx); font-weight:800; font-size:inherit; text-transform:none; white-space:nowrap; }
.pk-act .av { width:42px; height:42px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:19px; flex:none; color:#fff; }
.pk-act .tx { flex:1; min-width:0; }
.pk-act small { display:block; font-size:12px; font-weight:800; letter-spacing:1.3px; color:var(--acc); text-transform:uppercase; }
.pk-act b { display:block; font-size:clamp(17px, 2.2cqh, 23px); font-weight:900; text-transform:uppercase; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pk-act .pill { background:var(--acc); color:#1c1203; font-weight:900; font-size:17px; padding:6px 16px; border-radius:999px; white-space:nowrap; }
.pk-act .top.fresh { animation:pkFade .5s ease both; }
.pk-host { flex:1; min-height:0; display:flex; justify-content:center; align-items:flex-end; }
body.cam-hidden .pk-host { display:none; }
.pk-host.tiny { visibility:hidden; }
#pokerView .pk-host .cam-dock { position:relative; top:auto; right:auto; width:auto; height:100%; max-width:100%; aspect-ratio:16 / 9; display:block; z-index:auto; }
#pokerView .pk-host .cam-frame { height:100%; border:3px solid var(--fr); border-radius:16px; box-shadow:none; }
#pokerView .pk-host .cam-label-box { position:absolute; left:50%; bottom:12px; transform:translateX(-50%); background:var(--fr); color:#1c1203; border:none; border-radius:999px; padding:6px 18px; font-size:14px; }

/* Kleine Kacheln (viele Spieler / kleiner Bildschirm): Zusatz-Infos ausblenden, Status in eine Zeile, damit nichts überlappt */
.pk-seat { container-type:inline-size; }
@container (max-width: 300px) {
  .pk-tr { flex-direction:row; flex-wrap:wrap; justify-content:flex-end; gap:4px; }
  .pk-tr .pk-b.opt { display:none; }
  .pk-b .tip { display:none; }
  .pk-bot .pk-b { max-width:60%; }
  .pk-b { font-size:11px; padding:3px 8px; }
  .pk-name { font-size:12px; padding:4px 10px; }
}
@container (max-width: 200px) {
  .pk-tr .pk-b:not(:first-child):not(.turn) { display:none; }
}
@media (max-width: 900px) {
  body.poker-mode .pk-wrap { display:flex; flex-direction:column; container-type:normal; gap:14px; }
  .pk-col { grid-template-rows:none; grid-template-columns:1fr 1fr; }
  .pk-left { order:2; } .pk-right { order:3; }
  .pk-seat { aspect-ratio:16 / 9; }
  .pk-stats { grid-template-columns:1fr 1fr; gap:10px; }
  .pk-stat:nth-child(3) { border-left:none; }
  .pk-row { grid-template-columns:1fr; text-align:center; }
  .pk-row::after { display:none; }
  .pk-host { display:none; }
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

/** Früher Chip-Symbol – Punkte werden nur als Zahl gezeigt. */
export function chipIcon() { return ''; }
export function chipStack() { return ''; }

function initial(name) {
  return escapeHtml(String(name || '?').trim().charAt(0).toUpperCase() || '?');
}

/** Moderator-Cam im Schätz-Duell in den Platz unten in der Mitte setzen (und danach zurück). */
export function placeHostCam(isPoker) {
  const dock = document.getElementById('camDock');
  if (!dock) return;
  const host = document.querySelector('#pokerView .pk-host');
  const target = isPoker && host ? host : document.body;
  if (dock.parentElement === target) return;
  if (target === document.body) document.body.insertBefore(dock, document.querySelector('.page-wrap'));
  else target.appendChild(dock);
  dock.querySelector('video')?.play?.().catch(() => {});
}

/** Text für die „Am Zug“-Box (im Schätz-Duell ausgeblendet, bleibt für die Kompatibilität). */
export function pokerTurnLabel(s) {
  const poker = normalizePoker(s.poker);
  const players = normalizePlayers(s.players, getPlayerCount());
  if (poker.stage === 'betting' && poker.turn !== null) return { sub: `PHASE ${poker.bettingRound}`, main: players[poker.turn]?.name || '—' };
  return { sub: 'SCHÄTZ-DUELL', main: poker.stage === 'answering' ? 'ALLE TIPPEN' : (poker.stage === 'showdown' ? 'AUFLÖSUNG' : '…') };
}

/** Breite der Spieler-Spalten so wählen, dass alle Cams (16:9) untereinander passen. */
function sizeColumns(root) {
  const rows = root._pkRows || 4;
  const h = root.clientHeight, w = root.clientWidth;
  if (!h || !w) return;
  const cw = Math.max(160, Math.floor(Math.min(w * (rows <= 3 && w > 1600 ? 0.27 : 0.21), ((h - (rows - 1) * 12) / rows) * 16 / 9)));
  root.style.setProperty('--cw', `${cw}px`);
  // Moderator-Cam ausblenden, wenn unten zu wenig Platz ist (z. B. auf kleinen Spieler-Bildschirmen)
  const host = root.querySelector('.pk-host');
  if (host) host.classList.toggle('tiny', host.clientHeight < 120);
}

/** Art der Aktion (auch für ältere Zustände ohne „kind“). */
function kindOf(a) {
  if (a.kind) return a.kind;
  const t = a.text || '';
  if (a.type === 'allin' || /All-in|volle|Ganze|alles/.test(t)) return 'allin';
  if (a.type === 'fold') return 'fold';
  if (a.type === 'check' || /checkt|hält$|wartet/.test(t)) return 'check';
  return a.type === 'raise' ? 'raise' : 'call';
}
const VERB = { raise: 'steigert auf', call: 'hält mit', check: 'wartet ab', fold: 'gibt auf', allin: 'riskiert alles' };

/**
 * Zeichnet das Schätz-Duell.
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
  const now = Date.now();

  // Gerüst nur einmal bauen, damit die Moderator-Cam an ihrem Platz bleibt
  if (!root.querySelector(':scope > .pk-mid')) {
    root.innerHTML = '<div class="pk-col pk-left"></div><div class="pk-mid"><div class="pk-dyn"></div><div class="pk-host"></div></div><div class="pk-col pk-right"></div>';
  }

  // Frisch aufgedeckte Hinweise und neue Aktionen nur einmal einblenden
  const seen = root._pkHintSeen && root._pkHintSeen.hand === poker.handNo ? root._pkHintSeen : { hand: poker.handNo, at: {}, first: !root._pkHintSeen };
  poker.hints.forEach((_, i) => { if (seen.at[i] === undefined) seen.at[i] = seen.first ? 0 : now; });
  seen.first = false;
  root._pkHintSeen = seen;
  const laKey = poker.lastAction ? `${poker.handNo}-${poker.lastAction.at}` : '';
  if (root._pkLaKey !== laKey) { root._pkLaSeen = root._pkLaKey === undefined ? 0 : now; root._pkLaKey = laKey; }
  const actFresh = root._pkLaSeen && now - root._pkLaSeen < 500;

  // ---------- Spieler (links und rechts) ----------
  const seated = players.map((p, i) => i);
  const n = Math.max(seated.length, 1);
  root._pkRows = Math.max(3, Math.ceil(n / 2));
  sizeColumns(root);
  if (!root._pkRO && window.ResizeObserver) { root._pkRO = new ResizeObserver(() => sizeColumns(root)); root._pkRO.observe(root); }
  const seatHtml = (i) => {
    const p = players[i];
    const inHand = seatsInHand.has(i);
    if (!p.claimed && !inHand) {
      return `<div class="pk-seat free" data-free="${i}"><div class="pk-free"><i>+</i>Freier Platz</div></div>`;
    }
    const isTurn = poker.stage === 'betting' && poker.turn === i;
    const folded = inHand && poker.folded[i];
    const isWinner = poker.stage === 'showdown' && won[i] > 0;
    const out = p.chips <= 0 && !inHand && poker.handNo > 0;
    const cls = ['pk-seat', isTurn ? 'turn' : '', folded ? 'folded' : '', isWinner ? 'winner' : '', out ? 'out' : '', ctx.mySlot === i ? 'me' : ''].join(' ');
    const top = [`<span class="pk-b">${fmt(p.chips)} Pkt</span>`];
    if (isTurn) top.push('<span class="pk-b turn">Am Zug</span>');
    if (inHand && poker.allIn[i] && !folded) top.push('<span class="pk-b allin">Alles riskiert</span>');
    if (isWinner) top.push(`<span class="pk-b won">+${fmt(won[i])} 🏆</span>`);
    if (poker.stage !== 'showdown' && !folded && inHand) {
      if (ctx.showGuesses && poker.streamGuesses[i] !== undefined) top.push(`<span class="pk-b opt">🔒 ${escapeHtml(fmtShort(poker.streamGuesses[i]))}</span>`);
      else if (ctx.mySlot === i && ctx.myGuess !== undefined && ctx.myGuess !== null) top.push(`<span class="pk-b opt">Dein Tipp: ${escapeHtml(fmtShort(ctx.myGuess))}</span>`);
    }
    let right = '';
    if (out) right = '<span class="pk-b off">Raus</span>';
    else if (inHand && folded) right = '<span class="pk-b off">Aufgegeben</span>';
    else if (inHand && poker.stage === 'answering') right = poker.answered[i] ? '<span class="pk-b ok">✓ Getippt</span>' : '<span class="pk-b off">Tippt …</span>';
    else if (inHand && poker.stage === 'showdown' && poker.revealed[i] !== undefined) {
      const d = dist[i];
      const distTxt = d !== null && d !== undefined ? (Number(d) === 0 ? 'exakt!' : `${escapeHtml(fmtShort(d))} daneben`) : '';
      right = `<span class="pk-b"><span class="tip">Tipp ${escapeHtml(fmtShort(poker.revealed[i]))}${distTxt ? ' · ' : ''}</span>${distTxt || `<span class="tip-only">Tipp ${escapeHtml(fmtShort(poker.revealed[i]))}</span>`}</span>`;
    } else if (inHand && Number(poker.contrib[i] || 0) > 0) right = `<span class="pk-b risk">Riskiert ${fmt(poker.contrib[i])}</span>`;
    return `<div class="${cls}" data-seat="${i}" style="--pc:${playerColor(i)};">
      <div class="pk-cam" data-cam-slot="${i}" data-mirror="1"><div class="pk-cam-empty">${initial(p.name)}</div></div>
      <div class="pk-tr">${top.join('')}</div>
      <div class="pk-bot"><span class="pk-name">${escapeHtml(p.name)}${ctx.mySlot === i ? ' (DU)' : ''}</span>${right}</div>
    </div>`;
  };
  // abwechselnd links und rechts, damit beide Seiten gleich voll sind
  root.querySelector('.pk-left').innerHTML = seated.filter((_, k) => k % 2 === 0).map(seatHtml).join('');
  root.querySelector('.pk-right').innerHTML = seated.filter((_, k) => k % 2 === 1).map(seatHtml).join('');

  // ---------- Mitte ----------
  const potAmount = poker.pot || (poker.stage === 'showdown' ? Object.values(won).reduce((a, b) => a + Number(b || 0), 0) : 0);
  const stats = `<div class="pk-card pk-stats">
    <div class="pk-stat"><div class="pk-ic">#</div><div><small>Runde</small><b>${poker.handNo || '–'}${poker.stage === 'betting' ? `<em>Phase ${poker.bettingRound}/${poker.totalRounds}</em>` : ''}</b></div></div>
    <div class="pk-stat"><div class="pk-ic">★</div><div><small>Zu gewinnen</small><b>${fmt(potAmount)}</b></div></div>
    <div class="pk-stat"><div class="pk-ic">↑</div><div><small>Mithalten ab</small><b>${poker.stage === 'betting' ? fmt(poker.currentBet) : '–'}</b></div></div>
    <div class="pk-stat"><div class="pk-ic">½</div><div><small>Pflichtpunkte</small><b>${fmt(poker.settings.smallBlind)} / ${fmt(poker.settings.bigBlind)}</b></div></div>
  </div>`;
  const question = `<div class="pk-card pk-question">${poker.question ? escapeHtml(poker.question) + (poker.unit ? ` <span class="pk-unit">(${escapeHtml(poker.unit)})</span>` : '') : 'Gleich geht’s los …'}</div>`;
  let rowsHtml = '';
  if (poker.stage !== 'idle') {
    for (let i = 0; i < totalHints; i++) {
      const h = poker.hints[i];
      const age = seen.at[i] ? now - seen.at[i] : Infinity;
      rowsHtml += h !== undefined
        ? `<div class="pk-row open${age < 600 ? ' fresh' : ''}"${age < 600 ? ` style="animation-delay:-${age}ms"` : ''}><span class="lbl">Hinweis ${i + 1}</span><span class="txt">${escapeHtml(h)}</span></div>`
        : `<div class="pk-row lock"><span class="lbl">Hinweis ${i + 1}</span><span class="txt">kommt nach Phase ${i + 1}</span></div>`;
    }
    rowsHtml += poker.stage === 'showdown' && poker.answer !== null
      ? `<div class="pk-row ans"><span class="lbl">Antwort</span><span class="txt">✔ ${escapeHtml(poker.answer)}${poker.unit ? ' ' + escapeHtml(poker.unit) : ''}</span></div>`
      : '<div class="pk-row lock"><span class="lbl">Antwort</span><span class="txt">wird am Ende aufgelöst</span></div>';
  }

  // Box mit der letzten Aktion bzw. dem aktuellen Stand
  const nameOf = (sl) => players[sl]?.name || `Platz ${Number(sl) + 1}`;
  const la = poker.lastAction;
  let act;
  if (poker.stage === 'betting' && la) {
    const k = kindOf(la);
    const amt = ((la.text || '').match(/(\d+)/) || [])[1];
    act = `<div class="top${actFresh ? ' fresh' : ''}"><div class="av" style="background:${playerColor(la.slot)}">${initial(nameOf(la.slot))}</div>
      <div class="tx"><small>${escapeHtml(nameOf(la.slot))}</small><b>${VERB[k]}</b></div>${amt && k !== 'fold' && k !== 'check' ? `<span class="pill">${fmt(amt)}</span>` : '<span></span>'}</div>`;
  } else {
    let small = 'Schätz-Duell', big = '', pill = '';
    if (poker.stage === 'idle') big = 'Gleich geht’s los';
    else if (poker.stage === 'answering') { big = 'Alle tippen geheim'; if (timerLeft !== null) pill = timerLeft === 0 ? 'Zeit!' : `⏱ ${timerLeft}s`; }
    else if (poker.stage === 'betting') { small = `Phase ${poker.bettingRound}`; big = poker.turn !== null ? `${nameOf(poker.turn)} ist dran` : ''; }
    else if (poker.stage === 'roundDone') {
      const unc = poker.uncontested !== null && poker.uncontested !== undefined;
      big = unc ? `${nameOf(poker.uncontested)} bleibt übrig` : (poker.bettingRound >= poker.totalRounds ? 'Gleich wird aufgelöst' : `Gleich kommt Hinweis ${poker.hints.length + 1}`);
    } else if (poker.stage === 'showdown') {
      const ws = Object.entries(won).filter(([, a]) => Number(a) > 0);
      small = 'Auflösung';
      big = ws.length ? `🏆 ${ws.map(([sl]) => nameOf(sl)).join(' & ')} ${ws.length > 1 ? 'teilen' : 'gewinnt'}` : 'Auflösung';
      if (ws.length) pill = `+${fmt(ws.reduce((t, [, a]) => t + Number(a), 0))}`;
    }
    act = `<div class="top"><span></span><div class="tx"><small>${escapeHtml(small)}</small><b>${escapeHtml(big)}</b></div>${pill ? `<span class="pill">${escapeHtml(pill)}</span>` : '<span></span>'}</div>`;
  }
  // Verlauf: die letzten Ereignisse dieser Runde (ohne das oberste)
  const feed = (poker.log || []).slice(poker.stage === 'betting' && la ? -4 : -3);
  if (poker.stage === 'betting' && la) feed.pop();
  const feedHtml = feed.reverse().map((t) => {
    const m = String(t).match(/^Platz (\d+) (.*)$/);
    return m ? `<div><b>${escapeHtml(nameOf(Number(m[1]) - 1))}</b> ${escapeHtml(m[2])}</div>` : `<div>${escapeHtml(String(t).replace(/Platz (\d+)/g, (x, d) => nameOf(Number(d) - 1)))}</div>`;
  }).join('');
  act = `<div class="pk-card pk-act">${act}${feedHtml ? `<div class="pk-feed">${feedHtml}</div>` : ''}</div>`;
  root.querySelector('.pk-dyn').innerHTML = stats + question + (rowsHtml ? `<div class="pk-sec">HINWEISE &amp; ANTWORT</div><div class="pk-rows">${rowsHtml}</div>` : '') + act;
  if (ctx.getStream) mountCams(root, ctx.getStream);
  requestAnimationFrame(() => sizeColumns(root));
}
