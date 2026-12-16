// =====================================================================
//  Duo-Modus – Team-Karten für Spielerseite und Stream
// =====================================================================
import { escapeHtml, normalizePlayers, normalizeDuo } from './shared.js';

const STYLE = `
.players-row.duo-row { grid-template-columns: repeat(var(--teams, 2), minmax(0, 1fr)); }
.duo-card { gap: 8px; }
.duo-card .duo-head { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
.duo-card .duo-name { font-size:15px; font-weight:900; letter-spacing:1.5px; text-transform:uppercase; color:#fbbf24; }
.duo-card .duo-members { display:grid; grid-template-columns: repeat(var(--m, 2), minmax(0, 1fr)); gap:8px; }
.duo-card .duo-member { min-width:0; }
.duo-card .duo-member .pcam-box { position:relative; margin-bottom:5px; }
.duo-card .duo-member-name { font-size:15px; font-weight:800; color:#f4f4f5; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.duo-card .duo-member.free .duo-member-name { color:#71717a; font-style:italic; }
.duo-card .duo-member.turn .duo-member-name::before { content:'▶ '; color:#34d399; }
.duo-card .duo-member.me .duo-member-name::after { content:' (DU)'; color:#67e8f9; font-size:12px; }
.duo-card .duo-member.elim { opacity:.4; filter:grayscale(1); }
.players-row.duo-row.pcams-on .pcam-box { aspect-ratio: 16 / 9; max-height: 26vh; }
.duo-tag { display:inline-block; font-size:10px; font-weight:900; letter-spacing:1px; padding:2px 7px; border-radius:6px;
  background:rgba(251,191,36,.15); border:1px solid #f59e0b; color:#fde68a; text-transform:uppercase; }
`;

export function injectDuoStyles() {
  if (document.getElementById('duo-ui-style')) return;
  const st = document.createElement('style');
  st.id = 'duo-ui-style';
  st.textContent = STYLE;
  document.head.appendChild(st);
}

/** Punkte eines Teams (die Partner haben im Duo-Modus immer gleich viele Punkte). */
export function teamScore(players, team) {
  return Math.max(...team.members.map((m) => Number(players[m]?.score ?? 0)));
}

/** Anzeige-Text für „wer ist dran“ im Duo-Modus. */
export function duoTurnLabel(state, slot) {
  const duo = normalizeDuo(state?.duo);
  if (!duo.enabled) return null;
  const t = duo.teams.findIndex((x) => x.members.includes(Number(slot)));
  if (t < 0) return null;
  const players = normalizePlayers(state.players);
  return `${duo.teams[t].name} (${duo.teams[t].members.map((m) => players[m]?.name || `SPIELER ${m + 1}`).join(' & ')})`;
}

/**
 * Baut die Team-Karten in die Spielerreihe.
 * opts: { activeIdx, mySlot, povSlot, buzzRank: {slot: rank}, showFree, pointsLabel }
 */
export function renderDuoRow(rowEl, state, opts = {}) {
  injectDuoStyles();
  const duo = normalizeDuo(state.duo);
  const players = normalizePlayers(state.players);
  rowEl.innerHTML = '';
  rowEl.classList.add('duo-row');
  rowEl.style.setProperty('--teams', String(duo.teams.length));
  duo.teams.forEach((team) => {
    const isTurn = team.members.includes(opts.activeIdx);
    const isMine = opts.mySlot !== null && opts.mySlot !== undefined && team.members.includes(opts.mySlot);
    const ranks = team.members.map((m) => opts.buzzRank?.[m]).filter(Boolean);
    const bestRank = ranks.length ? Math.min(...ranks) : null;
    const allElim = team.members.every((m) => players[m]?.eliminated);
    const card = document.createElement('div');
    card.className = 'player-card duo-card' + (isTurn ? ' active' : '') + (bestRank === 1 ? ' buzzed-first' : '') +
      (isMine ? ' mine' : '') + (allElim ? ' elim' : '');
    card.style.setProperty('--m', String(team.members.length));
    const members = team.members.map((m) => {
      const p = players[m] || {};
      const cls = ['duo-member', p.claimed ? '' : 'free', m === opts.activeIdx ? 'turn' : '', m === opts.mySlot ? 'me' : '', p.eliminated ? 'elim' : ''].join(' ');
      const label = p.claimed ? escapeHtml(p.name) : (opts.showFree === false ? '–' : `PLATZ ${m + 1} (FREI)`);
      return `<div class="${cls}">
        <div class="pcam-box" data-cam-slot="${m}"><div class="pcam-empty">${escapeHtml(String(p.name || '?').charAt(0).toUpperCase())}</div></div>
        <div class="duo-member-name">${label}</div>
      </div>`;
    }).join('');
    card.innerHTML = `
      <div class="duo-head">
        <span class="duo-name">🤝 ${escapeHtml(team.name)}</span>
        <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">
          ${bestRank ? `<span class="buzz-order-pill">#${bestRank} BUZZER</span>` : ''}
          ${isMine ? '<span class="du-pill">DEIN TEAM</span>' : ''}
          ${opts.povSlot !== null && opts.povSlot !== undefined && team.members.includes(opts.povSlot) ? '<span class="du-pill">SICHT</span>' : ''}
          ${isTurn ? '<span class="dran-pill">DRAN</span>' : ''}
          <span class="pts-pill">${teamScore(players, team)} ${opts.pointsLabel || 'PUNKTE'}</span>
        </div>
      </div>
      <div class="duo-members">${members}</div>`;
    rowEl.appendChild(card);
  });
}
