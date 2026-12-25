// =====================================================================
//  Schätz-Duell – Animationen (Erhöhen, Mitziehen, Halten, Aussteigen,
//  Volle Ladung, Gewinn, neue Runde). Läuft als eigene Ebene über der
//  Arena, damit das Neu-Zeichnen der Ansicht die Animationen nicht unterbricht.
// =====================================================================
import { normalizePoker } from './poker-engine.js';
import { normalizePlayers } from './shared.js';

const CSS = `
.pkfx-layer { position:fixed; inset:0; pointer-events:none; z-index:90; overflow:hidden; }
.pkfx-abs { position:absolute; left:0; top:0; will-change:transform, opacity; }
.pkfx-orb { width:14px; height:14px; margin:-7px 0 0 -7px; border-radius:50%;
  background:radial-gradient(circle at 40% 35%, #fff 0 20%, #a5f3fc 45%, #22d3ee 70%, rgba(34,211,238,0) 100%);
  box-shadow:0 0 12px 3px rgba(34,211,238,.85), 0 0 26px 6px rgba(34,211,238,.35); }
.pkfx-orb.gold { background:radial-gradient(circle at 40% 35%, #fff 0 20%, #fde68a 45%, #f59e0b 70%, rgba(245,158,11,0) 100%);
  box-shadow:0 0 12px 3px rgba(251,191,36,.85), 0 0 26px 6px rgba(251,191,36,.35); }
.pkfx-label { transform:translate(-50%,-50%); font-weight:900; font-size:clamp(18px, 2.1vw, 34px); letter-spacing:2px; white-space:nowrap;
  padding:.3em .9em; border-radius:10px; color:#fff; text-transform:uppercase; border:1.5px solid rgba(255,255,255,.6);
  box-shadow:0 8px 24px rgba(0,0,0,.6); text-shadow:0 2px 4px rgba(0,0,0,.5); }
.pkfx-raise { background:linear-gradient(180deg,#f59e0b,#b45309); box-shadow:0 0 26px rgba(245,158,11,.6), 0 8px 24px rgba(0,0,0,.6); }
.pkfx-call  { background:linear-gradient(180deg,#06b6d4,#0e7490); box-shadow:0 0 26px rgba(34,211,238,.6), 0 8px 24px rgba(0,0,0,.6); }
.pkfx-check { background:linear-gradient(180deg,#3b82f6,#1e40af); }
.pkfx-fold  { background:linear-gradient(180deg,#475569,#1e293b); color:#e2e8f0; }
.pkfx-allin { background:linear-gradient(90deg,#f97316,#ef4444,#f97316); border-color:#fde68a; box-shadow:0 0 34px rgba(249,115,22,.8), 0 8px 24px rgba(0,0,0,.6); }
.pkfx-win   { background:linear-gradient(180deg,#34d399,#047857); border-color:#d1fae5; box-shadow:0 0 30px rgba(52,211,153,.7), 0 8px 24px rgba(0,0,0,.6); }
.pkfx-ring { width:20px; height:20px; border-radius:50%; border:3px solid #67e8f9; transform:translate(-50%,-50%); box-shadow:0 0 14px rgba(34,211,238,.7); }
.pkfx-ring.grey { border-color:#94a3b8; box-shadow:none; }
.pkfx-ring.amber { border-color:#fbbf24; box-shadow:0 0 14px rgba(251,191,36,.7); }
.pkfx-spark { width:4px; height:16px; margin:-8px 0 0 -2px; border-radius:3px; background:linear-gradient(180deg,#fff,#67e8f9); box-shadow:0 0 8px #22d3ee; }
.pkfx-confetti { width:8px; height:14px; border-radius:2px; }
.pkfx-banner { position:absolute; left:50%; top:42%; transform:translate(-50%,-50%); text-align:center; white-space:nowrap;
  font-weight:900; font-size:clamp(46px, 8.5vw, 140px); letter-spacing:6px; line-height:1;
  -webkit-text-stroke:3px #020617; paint-order:stroke fill; text-shadow:0 0 30px rgba(34,211,238,.45), 0 10px 0 rgba(0,0,0,.35); }
.pkfx-banner.allin { background:linear-gradient(180deg,#fff7ed,#fdba74 40%,#f97316 65%,#ef4444); -webkit-background-clip:text; background-clip:text; color:transparent;
  text-shadow:0 0 40px rgba(249,115,22,.55); }
.pkfx-banner.win { color:#6ee7b7; font-size:clamp(34px, 5.5vw, 96px); text-shadow:0 0 40px rgba(52,211,153,.55), 0 10px 0 rgba(0,0,0,.35); }
.pkfx-banner.round { color:#a5f3fc; font-size:clamp(30px, 4.5vw, 76px); }
.pkfx-banner small { display:block; font-size:.42em; letter-spacing:3px; color:#fff; -webkit-text-stroke:2px #020617; margin-top:.25em; }
.pkfx-flash { position:absolute; inset:0; background:radial-gradient(circle at 50% 45%, rgba(249,115,22,.42), rgba(0,0,0,0) 65%); }
.pkfx-flash.cyan { background:radial-gradient(circle at 50% 45%, rgba(34,211,238,.32), rgba(0,0,0,0) 65%); }
.pkfx-flash.green { background:radial-gradient(circle at 50% 45%, rgba(52,211,153,.35), rgba(0,0,0,0) 65%); }
@keyframes pkfxShake { 10%,90% { transform:translate(-2px,0); } 20%,80% { transform:translate(4px,1px); } 30%,50%,70% { transform:translate(-7px,-1px); } 40%,60% { transform:translate(7px,1px); } }
.pkfx-shake { animation:pkfxShake .55s cubic-bezier(.36,.07,.19,.97) both; }
@keyframes pkfxFlicker { 0%,100% { filter:none; } 20% { filter:brightness(.3); } 35% { filter:brightness(1.4); } 55% { filter:brightness(.4); } 75% { filter:brightness(1); } }
.pkfx-flicker { animation:pkfxFlicker .6s steps(1) both; }
`;

const CONFETTI = ['#22d3ee', '#67e8f9', '#34d399', '#fbbf24', '#ffffff', '#3b82f6'];
const rand = (a, b) => a + Math.random() * (b - a);

function center(rect) {
  return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
}

/** Erkennt die Art der Aktion – auch bei älteren Zuständen ohne „kind“. */
function actionKind(a) {
  if (a.kind) return a.kind;
  const t = a.text || '';
  if (a.type === 'allin' || t.includes('All-in') || t.includes('volle')) return 'allin';
  if (a.type === 'fold') return 'fold';
  if (a.type === 'check' || t.includes('checkt') || t.includes('hält')) return 'check';
  return a.type === 'raise' ? 'raise' : 'call';
}
export { actionKind };

export function createPokerFx(rootOrGetter) {
  const getRoot = typeof rootOrGetter === 'function' ? rootOrGetter : () => rootOrGetter;
  if (!document.getElementById('pkfx-style')) {
    const st = document.createElement('style');
    st.id = 'pkfx-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const layer = document.createElement('div');
  layer.className = 'pkfx-layer';
  document.body.appendChild(layer);

  const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const root = () => getRoot() || document.body;
  const seatEl = (slot) => root().querySelector(`.pk-seat[data-seat="${slot}"]`);
  const seatPos = (slot) => center(seatEl(slot)?.getBoundingClientRect());
  const potPos = () => center((root().querySelector('.pk-core') || root().querySelector('.pk-felt'))?.getBoundingClientRect())
    || { x: innerWidth / 2, y: innerHeight / 2 };

  function spawn(cls, html = '') {
    const el = document.createElement('div');
    el.className = `pkfx-abs ${cls}`;
    el.innerHTML = html;
    layer.appendChild(el);
    return el;
  }
  function play(el, frames, opts) {
    const a = el.animate(frames, { fill: 'both', ...opts });
    a.onfinish = () => el.remove();
    return a;
  }

  function label(slot, text, kind) {
    const p = seatPos(slot);
    if (!p) return;
    const el = spawn(`pkfx-label pkfx-${kind}`, text);
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    play(el, [
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { transform: 'translate(-50%,-80%) scale(1.12)', opacity: 1, offset: 0.15 },
      { transform: 'translate(-50%,-90%) scale(1)', opacity: 1, offset: 0.75 },
      { transform: 'translate(-50%,-150%) scale(.9)', opacity: 0 }
    ], { duration: 1700, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }

  /** Energie-Kugeln fliegen in einem Bogen von A nach B. */
  function flyEnergy(from, to, n, delayStep = 45, gold = false) {
    if (!from || !to) return;
    for (let i = 0; i < n; i++) {
      const el = spawn(`pkfx-orb ${gold ? 'gold' : ''}`);
      const sx = from.x + rand(-18, 18), sy = from.y + rand(-12, 12);
      const ex = to.x + rand(-10, 10), ey = to.y + rand(-8, 8);
      const mx = (sx + ex) / 2 + rand(-60, 60), my = (sy + ey) / 2 + rand(-80, 30);
      play(el, [
        { transform: `translate(${sx}px,${sy}px) scale(.3)`, opacity: 0 },
        { transform: `translate(${sx}px,${sy}px) scale(1)`, opacity: 1, offset: 0.1 },
        { transform: `translate(${mx}px,${my}px) scale(1.25)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${ex}px,${ey}px) scale(.8)`, opacity: 1, offset: 0.9 },
        { transform: `translate(${ex}px,${ey}px) scale(1.8)`, opacity: 0 }
      ], { duration: 720, delay: i * delayStep, easing: 'cubic-bezier(.5,.05,.35,1)' });
    }
  }

  function ring(p, kind = '', delays = [0, 160], scale = 9) {
    if (!p) return;
    delays.forEach((delay) => {
      const el = spawn(`pkfx-ring ${kind}`);
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      play(el, [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 0.95 },
        { transform: `translate(-50%,-50%) scale(${scale})`, opacity: 0 }
      ], { duration: 700, delay, easing: 'ease-out' });
    });
  }

  /** Aussteigen: Platz flackert und Ring fällt in sich zusammen. */
  function powerDown(slot) {
    const p = seatPos(slot);
    const el = seatEl(slot);
    if (el) {
      el.classList.remove('pkfx-flicker');
      void el.offsetWidth;
      el.classList.add('pkfx-flicker');
      setTimeout(() => el.classList.remove('pkfx-flicker'), 700);
    }
    if (!p) return;
    const r = spawn('pkfx-ring grey');
    r.style.left = `${p.x}px`;
    r.style.top = `${p.y}px`;
    play(r, [
      { transform: 'translate(-50%,-50%) scale(7)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(4)', opacity: 0.8, offset: 0.3 },
      { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 }
    ], { duration: 650, easing: 'ease-in' });
  }

  function sparks(p, n = 18) {
    if (!p) return;
    for (let i = 0; i < n; i++) {
      const el = spawn('pkfx-spark');
      const ang = (i / n) * Math.PI * 2 + rand(-0.15, 0.15);
      const dist = rand(70, 170);
      const deg = (ang * 180) / Math.PI + 90;
      play(el, [
        { transform: `translate(${p.x}px,${p.y}px) rotate(${deg}deg) scale(1,.4)`, opacity: 1 },
        { transform: `translate(${p.x + Math.cos(ang) * dist}px,${p.y + Math.sin(ang) * dist}px) rotate(${deg}deg) scale(1,1)`, opacity: 0 }
      ], { duration: rand(450, 700), easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
  }

  function flash(kind = '') {
    const el = spawn(`pkfx-flash ${kind}`);
    el.style.inset = '0';
    el.style.position = 'absolute';
    play(el, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 900 });
  }

  function banner(html, cls, duration = 1900) {
    const el = document.createElement('div');
    el.className = `pkfx-banner ${cls}`;
    el.innerHTML = html;
    layer.appendChild(el);
    play(el, [
      { transform: 'translate(-50%,-50%) scale(2.4)', opacity: 0, filter: 'blur(8px)' },
      { transform: 'translate(-50%,-50%) scale(.96)', opacity: 1, filter: 'blur(0)', offset: 0.12 },
      { transform: 'translate(-50%,-50%) scale(1.04)', opacity: 1, offset: 0.22 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.8 },
      { transform: 'translate(-50%,-60%) scale(1.08)', opacity: 0 }
    ], { duration, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }

  function shake() {
    const r = root();
    r.classList.remove('pkfx-shake');
    void r.offsetWidth;
    r.classList.add('pkfx-shake');
    setTimeout(() => r.classList.remove('pkfx-shake'), 600);
  }

  function confetti(p, n = 46) {
    if (!p) return;
    for (let i = 0; i < n; i++) {
      const el = spawn('pkfx-confetti');
      el.style.background = CONFETTI[i % CONFETTI.length];
      const ang = rand(-Math.PI, 0), speed = rand(120, 320);
      const ex = p.x + Math.cos(ang) * speed, peak = p.y + Math.sin(ang) * speed;
      play(el, [
        { transform: `translate(${p.x}px,${p.y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${ex}px,${peak}px) rotate(${rand(180, 540)}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${ex + rand(-40, 40)}px,${peak + rand(220, 380)}px) rotate(${rand(540, 900)}deg)`, opacity: 0 }
      ], { duration: rand(1300, 2000), delay: rand(0, 160), easing: 'cubic-bezier(.2,.7,.4,1)' });
    }
  }

  /** Neue Runde: Schockwelle aus dem Kern, Energie-Impuls zu jedem Platz. */
  function newRound(seats) {
    const from = potPos();
    flash('cyan');
    ring(from, '', [0, 120, 240], 14);
    seats.forEach((s, k) => {
      setTimeout(() => {
        const to = seatPos(s);
        if (!to) return;
        flyEnergy(from, to, 3, 40);
        setTimeout(() => ring(to, '', [0], 5), 650);
      }, 200 + k * 110);
    });
  }

  function onAction(a) {
    const amount = ((a.text || '').match(/(\d+)/) || [])[1];
    const kind = actionKind(a);
    const from = seatPos(a.slot);
    if (kind === 'allin') {
      label(a.slot, `Volle Ladung${amount ? ` ${amount}` : ''}`, 'allin');
      banner('VOLLE LADUNG!', 'allin', 1800);
      flash('');
      shake();
      sparks(from, 22);
      flyEnergy(from, potPos(), 16, 28);
      setTimeout(() => ring(potPos(), 'amber', [0, 140], 8), 600);
    } else if (kind === 'fold') {
      label(a.slot, 'Steigt aus', 'fold');
      powerDown(a.slot);
    } else if (kind === 'check') {
      label(a.slot, 'Hält', 'check');
      ring(from);
    } else if (kind === 'raise') {
      label(a.slot, `Erhöht ${amount ? `→ ${amount}` : ''}`, 'raise');
      sparks(from, 12);
      flyEnergy(from, potPos(), 8);
    } else {
      label(a.slot, `Zieht mit${amount ? ` ${amount}` : ''}`, 'call');
      flyEnergy(from, potPos(), 4);
    }
  }

  function onShowdown(state, p) {
    const won = p.result?.won || {};
    const winners = Object.entries(won).filter(([, amt]) => Number(amt) > 0).map(([s, amt]) => [Number(s), Number(amt)]);
    if (!winners.length) return;
    const players = normalizePlayers(state.players);
    const pot = potPos();
    flash('green');
    sparks(pot, 24);
    winners.forEach(([s, amt], k) => {
      setTimeout(() => {
        flyEnergy(pot, seatPos(s), Math.min(18, 6 + Math.round(amt / 100)), 32, true);
        label(s, `+${amt} 🏆`, 'win');
        setTimeout(() => { confetti(seatPos(s)); ring(seatPos(s), '', [0, 150], 7); }, 650);
      }, 300 + k * 250);
    });
    const names = winners.map(([s]) => (players[s]?.name || `Platz ${s + 1}`));
    const total = winners.reduce((sum, [, amt]) => sum + amt, 0);
    const title = winners.length > 1 ? 'GETEILT!' : `${names[0]} GEWINNT!`;
    const sub = winners.length > 1 ? names.join(' & ') : `+${total} Energie`;
    const safe = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    setTimeout(() => banner(`🏆 ${safe(title)}<small>${safe(sub)}</small>`, 'win', 2600), 200);
  }

  let prev = null;
  return {
    update(state) {
      if (state?.mode !== 'poker' || reduce()) { prev = null; return; }
      const p = normalizePoker(state.poker);
      const snap = {
        handNo: p.handNo,
        stage: p.stage,
        hints: p.hints.length,
        actionKey: p.lastAction ? `${p.handNo}-${p.lastAction.at}` : '',
        action: p.lastAction
      };
      const before = prev;
      prev = snap;
      if (!before) return;
      // nach dem Neu-Zeichnen der Ansicht ausführen (Positionen der Plätze stimmen dann)
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (snap.handNo > before.handNo) {
          const seats = [...root().querySelectorAll('.pk-seat')]
            .filter((el) => !el.classList.contains('out'))
            .map((el) => Number(el.dataset.seat));
          newRound(seats);
        }
        if (snap.hints > before.hints && snap.handNo === before.handNo) {
          const hint = root().querySelectorAll('.pk-hint.open')[snap.hints - 1];
          const hp = center(hint?.getBoundingClientRect());
          sparks(hp, 14);
          ring(hp, '', [0], 7);
        }
        if (snap.actionKey && snap.actionKey !== before.actionKey && snap.action) onAction(snap.action);
        if (snap.stage === 'showdown' && before.stage !== 'showdown') onShowdown(state, p);
      }));
    }
  };
}
