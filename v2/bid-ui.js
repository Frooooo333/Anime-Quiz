// =====================================================================
//  Zwischensequenz „Ich biete mehr“ – gemeinsame Logik und Anzeige
//  Zwei Teilnehmer überbieten sich mündlich, wie viele Begriffe sie zu
//  einer Kategorie nennen können. Sagt einer „Beweis es!“ (Buzzer), muss
//  der andere liefern, bevor die Zeit abläuft.
//  Zustand: bo3.game = 'bid', bo3.bid = { round, stage, category, hist, … }
//  Der Buzzer der Zwischensequenz dient als „Beweis es!“-Knopf.
// =====================================================================
import { escapeHtml, getTimerRemaining } from './shared.js';

const int = (v, d, min, max) => {
  const n = Math.floor(Number(v));
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : d));
};

export function normalizeBid(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const hist = Object.values(r.hist || {})
    .filter((h) => h && (h.slot === 0 || h.slot === 1) && Number(h.amount) > 0)
    .map((h) => ({ slot: h.slot, amount: Number(h.amount) }));
  const last = hist[hist.length - 1] || null;
  return {
    round: int(r.round, 1, 1, 99),
    stage: ['bid', 'prove', 'result'].includes(r.stage) ? r.stage : 'bid',
    category: String(r.category || ''),
    secs: int(r.secs, 30, 5, 300),
    winsNeeded: int(r.winsNeeded, 2, 1, 9),
    used: Object.values(r.used || {}).map(String),
    hist,
    amount: last ? last.amount : 0,
    bidder: last ? last.slot : null,
    count: int(r.count, 0, 0, 999),
    timer: r.timer || null,
    success: !!r.success,
    named: Object.values(r.named || {}).map(String)
  };
}

const CSS = `
.bid-stage { display:none; width:100%; max-width:860px; }
.bo3-overlay.is-bid .bid-stage { display:block; }
.bo3-overlay.is-bid #bo3Spot, .bo3-overlay.is-bid #bo3AnswerReveal, .bo3-overlay.is-bid #bo3OutcomeBanner,
.bo3-overlay.is-bid #bo3PlayerBuzzerStatus { display:none !important; }
.bo3-overlay.is-bid #bo3Badge { display:none; }
.bo3-overlay.is-bid .bid-stage, .bo3-overlay.is-bid .bo3-scores-strip { max-width:1180px; }
.bo3-overlay.is-bid .q-center { gap:clamp(12px, 2.4vh, 26px); }
.bo3-overlay.is-bid #bo3QuestionPrompt { font-size:clamp(28px, 6vh, 64px); line-height:1.15; }
.bo3-overlay.is-bid #bo3QuestionPrompt::before { content:'NENNE SO VIELE WIE MÖGLICH'; display:block; font-size:clamp(12px, 1.7vh, 18px); letter-spacing:2px; font-weight:900; color:#fbbf24; margin-bottom:8px; }
.bo3-overlay.is-bid .bo3-score-card { padding:clamp(10px, 2vh, 22px) 20px; display:grid; grid-template-columns:1fr; justify-items:center; text-align:center; gap:6px; align-content:start; }
.bo3-overlay.is-bid .guess-player { font-size:clamp(16px, 2.6vh, 28px); color:#fff; }
.bo3-overlay.is-bid .guess-text { font-size:clamp(14px, 2vh, 21px); }
.bo3-overlay.is-bid .guess-win-tag { font-size:clamp(12px, 1.6vh, 17px); }
.bo3-overlay.is-bid .guess-win-tag.leer { visibility:hidden; }
.bo3-overlay.is-bid #bo3PlayerBuzzerStage { background:none; border:none; box-shadow:none; padding:0; }
.bo3-overlay.is-bid #bo3PlayerBuzzerStage .buzzer-top-bar { justify-content:center; }
.bo3-overlay.is-bid #bo3PlayerBuzzBtn { min-width:min(440px, 74vw); padding:18px 24px; font-size:22px; border-radius:16px; }
.bid-box { --c:#f59e0b; --l:#fbbf24; --b:rgba(245,158,11,.1); background:var(--b); border:1.5px solid var(--c); border-radius:14px;
  padding:16px 22px 18px; text-align:center; box-sizing:border-box; }
.bid-box.doubt { --c:#facc15; --l:#fde047; --b:rgba(250,204,21,.12); }
.bid-box.win { --c:#10b981; --l:#34d399; --b:rgba(16,185,129,.1); }
.bid-box.lose { --c:#ef4444; --l:#fca5a5; --b:rgba(239,68,68,.1); }
.bid-lbl { font-size:clamp(13px, 2.2vh, 24px); font-weight:900; letter-spacing:1.4px; color:var(--l); text-transform:uppercase; }
.bid-num { font-size:clamp(56px, 15vh, 170px); font-weight:900; line-height:1.1; color:#fff; font-variant-numeric:tabular-nums; }
.bid-num.bid-word { font-size:clamp(34px, min(11vh, 8vw), 120px); }
.bid-num small { font-size:.5em; color:#a1a1aa; font-weight:800; }
.bid-txt { font-size:clamp(20px, 3.2vh, 34px); font-weight:800; color:#fff; margin-top:4px; }
.bid-hist { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; margin-top:12px; }
.bid-hist span { font-size:clamp(14px, 1.9vh, 20px); font-weight:800; color:#d4d4d8; background:#18181b; border:1px solid #3f3f46; border-radius:999px; padding:3px 12px; }
.bid-prove { display:grid; grid-template-columns:1fr auto; gap:14px; align-items:stretch; }
.bid-time { min-width:clamp(150px, 15vw, 290px); display:flex; flex-direction:column; justify-content:center; }
.bid-time.hurry { --c:#ef4444; --l:#fca5a5; --b:rgba(239,68,68,.14); }
.bid-bar { height:12px; border-radius:999px; background:#27272a; overflow:hidden; margin-top:8px; }
.bid-bar i { display:block; height:100%; background:#10b981; border-radius:999px; transition:width .25s ease; }
.bid-pop { animation:bidPop .35s ease-out; }
@keyframes bidPop { 0% { transform:scale(.8); } 60% { transform:scale(1.08); } 100% { transform:scale(1); } }
@media (max-width:700px) { .bo3-overlay.is-bid #bo3QuestionPrompt { font-size:27px; } .bid-prove { grid-template-columns:1fr; } .bid-num { font-size:52px; } .bid-txt { font-size:18px; } }
@media (prefers-reduced-motion: reduce) { .bid-pop { animation:none; } }
`;

function injectCss() {
  if (document.getElementById('bidStyles')) return;
  const st = document.createElement('style');
  st.id = 'bidStyles';
  st.textContent = CSS;
  document.head.appendChild(st);
}

const nameOf = (players, slot) => players[slot]?.name || `Spieler ${slot + 1}`;
const timeText = (left) => (left === 0 ? 'ZEIT!' : String(left));

/** Hat der Gegner „Beweis es!“ gedrückt? Liefert dessen Platz oder null. */
export function doubtSlot(bo3, bid) {
  const b = bo3.buzzerSequence[0];
  return b && bid.bidder !== null && b.slot !== bid.bidder ? b.slot : null;
}

function stageHtml(bid, players, doubt) {
  const bidder = bid.bidder === null ? '' : escapeHtml(nameOf(players, bid.bidder));
  const other = bid.bidder === null ? '' : escapeHtml(nameOf(players, 1 - bid.bidder));
  if (bid.stage === 'result') {
    const winner = bid.success ? bidder : other;
    return `<div class="bid-box ${bid.success ? 'win' : 'lose'} bid-pop"><div class="bid-lbl">${bid.success ? 'Geschafft' : 'Nicht geschafft'}</div>
      <div class="bid-num">${bid.count} <small>/ ${bid.amount}</small></div><div class="bid-txt">Punkt für ${winner}</div></div>`;
  }
  if (bid.stage === 'prove') {
    const left = getTimerRemaining(bid.timer);
    const pct = Math.min(100, Math.round((bid.count / Math.max(1, bid.amount)) * 100));
    return `<div class="bid-prove"><div class="bid-box win"><div class="bid-lbl">${bidder} muss liefern</div>
      <div class="bid-num">${bid.count} <small>/ ${bid.amount}</small></div><div class="bid-bar"><i style="width:${pct}%"></i></div></div>
      <div class="bid-box bid-time" data-bid-time><div class="bid-lbl">Zeit</div><div class="bid-num" data-bid-left>${left === null ? '–' : timeText(left)}</div></div></div>`;
  }
  if (bid.bidder === null) {
    return '<div class="bid-box"><div class="bid-lbl">Wer bietet zuerst?</div><div class="bid-txt">Wie viele könnt ihr nennen?</div></div>';
  }
  const hist = bid.hist.length > 1
    ? `<div class="bid-hist">${bid.hist.slice(-7, -1).map((h) => `<span>${escapeHtml(nameOf(players, h.slot))}: ${h.amount}</span>`).join('')}</div>` : '';
  if (doubt !== null) {
    return `<div class="bid-box doubt bid-pop"><div class="bid-lbl">${other} sagt</div><div class="bid-num bid-word">BEWEIS ES!</div>
      <div class="bid-txt">${bidder} muss ${bid.amount} nennen</div></div>`;
  }
  return `<div class="bid-box bid-pop"><div class="bid-lbl">${bidder} bietet</div><div class="bid-num">${bid.amount}</div>${hist}</div>`;
}

let tickTimer = null;
let current = null;
let lastTick = '';

/**
 * Zeichnet die Runde in das vorhandene Zwischensequenz-Fenster.
 * opts: { mySlot, onTick(left) } – onTick nur für den Stream (Ton in den letzten Sekunden)
 */
export function renderBidOverlay(bo3, rawBid, players, opts = {}) {
  injectCss();
  const bid = normalizeBid(rawBid);
  const doubt = doubtSlot(bo3, bid);
  document.getElementById('bo3QCounter').textContent = `📈 ICH BIETE MEHR • RUNDE ${bid.round}`;
  document.getElementById('bo3QPtsBox').textContent = bid.winsNeeded === 1 ? '1 SIEG REICHT' : `BIS ${bid.winsNeeded} SIEGE`;
  document.getElementById('bo3QuestionPrompt').textContent = bid.category || 'Gleich kommt die Kategorie …';

  document.getElementById('bo3ScoresStrip').innerHTML = players.map((p, i) => {
    let tag = '';
    if (bid.stage === 'prove' && bid.bidder === i) tag = 'LIEFERT';
    else if (bid.stage === 'bid' && doubt === i) tag = 'ZWEIFELT';
    else if (bid.stage === 'bid' && bid.bidder === i) tag = `BIETET ${bid.amount}`;
    else if (bid.stage === 'result' && bid.bidder !== null && (bid.success ? bid.bidder : 1 - bid.bidder) === i) tag = '+1';
    return `<div class="bo3-score-card ${tag ? 'buzzed' : ''}"><div>
      <div class="guess-player">${escapeHtml(p.name)}${opts.mySlot === i ? ' • DU' : ''}</div>
      <div class="guess-text">${p.score} ${Number(p.score) === 1 ? 'PUNKT' : 'PUNKTE'}</div></div>
      <span class="guess-win-tag${tag ? '' : ' leer'}">${tag || '·'}</span></div>`;
  }).join('');

  // Nur neu zeichnen, wenn sich wirklich etwas geändert hat (sonst starten die Animationen neu)
  const stage = document.getElementById('bidStage');
  const key = JSON.stringify([bid.stage, bid.hist, bid.count, bid.success, bid.timer, doubt, players.map((p) => p.name)]);
  if (stage.dataset.key !== key) {
    stage.dataset.key = key;
    stage.innerHTML = stageHtml(bid, players, doubt);
  }

  current = { bid, onTick: opts.onTick };
  if (!tickTimer) tickTimer = setInterval(updateTime, 200);
  updateTime();
  return { bid, doubt };
}

function updateTime() {
  const box = document.querySelector('[data-bid-time]');
  if (!box || !current || current.bid.stage !== 'prove') return;
  const left = getTimerRemaining(current.bid.timer);
  if (left === null) return;
  box.querySelector('[data-bid-left]').textContent = timeText(left);
  box.classList.toggle('hurry', left <= 5);
  const k = `${current.bid.timer.endsAt}-${left}`;
  if (k !== lastTick) {
    lastTick = k;
    if (left <= 5) current.onTick?.(left);
  }
}

/** Text und Zustand für den Knopf auf der Teilnehmer-Seite. */
export function bidButtonState(bo3, bid, players, mySlot) {
  const doubt = doubtSlot(bo3, bid);
  const mine = bid.bidder === mySlot;
  if (bid.stage === 'result') return { text: '✔ RUNDE VORBEI', disabled: true };
  if (bid.stage === 'prove' || doubt !== null) {
    return mine
      ? { text: bid.stage === 'prove' ? '🎤 ZÄHL AUF!' : '🎤 DU MUSST LIEFERN!', disabled: true, myTurn: true }
      : { text: `⏳ ${nameOf(players, bid.bidder)} muss liefern`, disabled: true };
  }
  if (bid.bidder === null) return { text: '🎤 SAG DEIN GEBOT', disabled: true };
  if (mine) return { text: `⏳ Dein Gebot: ${bid.amount}`, disabled: true };
  return { text: '🤨 BEWEIS ES! (SPACE)', disabled: !bo3.buzzerOpen };
}

export const DEFAULT_BID_CATEGORIES = [
  'Mitglieder der Akatsuki (Naruto)', 'Teufelsfrüchte aus One Piece', 'Captains der Gotei 13 (Bleach)', 'Charaktere mit weißen Haaren',
  'Figuren aus Dragon Ball', 'Anime mit mehr als 100 Folgen', 'Pokémon der 1. Generation', 'Schwertkämpfer aus Anime',
  'Jutsus aus Naruto', 'Inseln aus One Piece', 'Titanen aus Attack on Titan', 'Hashira und Dämonen aus Demon Slayer',
  'Charaktere aus Jujutsu Kaisen', 'Schüler der U.A. aus My Hero Academia', 'Jäger aus Hunter x Hunter', 'Sport-Anime',
  'Anime-Filme', 'Anime mit nur einer Staffel', 'Lehrer und Mentoren aus Anime', 'Böse Brüder und Schwestern aus Anime',
  'Anime-Figuren mit Brille', 'Mitglieder der Strohhutbande und ihre Verbündeten', 'Isekai-Anime', 'Anime-Tiere und Maskottchen'
];
