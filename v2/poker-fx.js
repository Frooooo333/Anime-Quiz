// =====================================================================
//  Poker-Quiz – Animationen (Raise, Mitgehen, Check, Fold, All-in, Gewinn, Austeilen)
//  Läuft als eigene Ebene über dem Tisch, damit das Neu-Zeichnen der Ansicht
//  die Animationen nicht unterbricht.
// =====================================================================
import { normalizePoker } from './poker-engine.js';
import { normalizePlayers } from './shared.js';
import { chipIcon } from './poker-ui.js';

const CSS = `
.pkfx-layer { position:fixed; inset:0; pointer-events:none; z-index:90; overflow:hidden; }
.pkfx-abs { position:absolute; left:0; top:0; will-change:transform, opacity; }
.pkfx-chip { font-size:26px; line-height:1; filter:drop-shadow(0 3px 3px rgba(0,0,0,.6)); }
.pkfx-chip .chip-ico { margin:0; }
.pkfx-label { transform:translate(-50%,-50%); font-weight:900; font-size:clamp(20px, 2.4vw, 40px); letter-spacing:2px; white-space:nowrap;
  padding:.25em .8em; border-radius:999px; color:#fff; border:3px solid rgba(255,255,255,.85); text-transform:uppercase;
  box-shadow:0 8px 24px rgba(0,0,0,.6); text-shadow:0 2px 4px rgba(0,0,0,.5); }
.pkfx-raise { background:linear-gradient(180deg,#f59e0b,#c2410c); }
.pkfx-call  { background:linear-gradient(180deg,#22c55e,#15803d); }
.pkfx-check { background:linear-gradient(180deg,#3b82f6,#1d4ed8); }
.pkfx-fold  { background:linear-gradient(180deg,#52525b,#27272a); color:#e4e4e7; }
.pkfx-allin { background:linear-gradient(180deg,#ef4444,#7f1d1d); border-color:#fde047; }
.pkfx-win   { background:linear-gradient(180deg,#fde047,#ca8a04); color:#422006; border-color:#fff7cc; text-shadow:none; }
.pkfx-card { width:46px; height:66px; border-radius:7px; border:3px solid #fff; box-shadow:0 4px 10px rgba(0,0,0,.55);
  background:repeating-linear-gradient(45deg,#b91c1c 0 5px,#991b1b 5px 10px); }
.pkfx-ring { width:20px; height:20px; border-radius:50%; border:4px solid #93c5fd; transform:translate(-50%,-50%); }
.pkfx-confetti { width:10px; height:14px; border-radius:2px; }
.pkfx-banner { position:absolute; left:50%; top:42%; transform:translate(-50%,-50%); text-align:center; white-space:nowrap;
  font-weight:900; font-size:clamp(48px, 9vw, 150px); letter-spacing:6px; line-height:1;
  -webkit-text-stroke:3px #000; paint-order:stroke fill; text-shadow:0 0 30px rgba(0,0,0,.7), 0 10px 0 rgba(0,0,0,.35); }
.pkfx-banner.allin { color:#fde047; background:linear-gradient(180deg,#fff7cc,#facc15 45%,#ef4444); -webkit-background-clip:text; background-clip:text; color:transparent; }
.pkfx-banner.win { color:#fde047; font-size:clamp(34px, 5.5vw, 96px); }
.pkfx-banner small { display:block; font-size:.42em; letter-spacing:3px; color:#fff; -webkit-text-stroke:2px #000; margin-top:.25em; }
.pkfx-flash { position:absolute; inset:0; background:radial-gradient(circle at 50% 45%, rgba(239,68,68,.45), rgba(0,0,0,0) 65%); }
.pkfx-flash.gold { background:radial-gradient(circle at 50% 45%, rgba(250,204,21,.38), rgba(0,0,0,0) 65%); }
@keyframes pkfxShake { 10%,90% { transform:translate(-2px,0); } 20%,80% { transform:translate(4px,1px); } 30%,50%,70% { transform:translate(-7px,-1px); } 40%,60% { transform:translate(7px,1px); } }
.pkfx-shake { animation:pkfxShake .55s cubic-bezier(.36,.07,.19,.97) both; }
`;

const CONFETTI = ['#facc15', '#22c55e', '#ef4444', '#3b82f6', '#f97316', '#ffffff', '#a3e635'];
const CHIP_COLORS = ['', 'chip-blue', 'chip-green', 'chip-black', 'chip-gold'];
const rand = (a, b) => a + Math.random() * (b - a);

function center(rect) {
  return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
}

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
  const seatPos = (slot) => center(root().querySelector(`.pk-seat[data-seat="${slot}"]`)?.getBoundingClientRect());
  const potPos = () => center((root().querySelector('.pk-pot') || root().querySelector('.pk-felt'))?.getBoundingClientRect())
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
      { transform: 'translate(-50%,-80%) scale(1.15)', opacity: 1, offset: 0.15 },
      { transform: 'translate(-50%,-90%) scale(1)', opacity: 1, offset: 0.75 },
      { transform: 'translate(-50%,-150%) scale(.9)', opacity: 0 }
    ], { duration: 1700, easing: 'cubic-bezier(.2,.9,.3,1)' });
  }

  function flyChips(from, to, n, delayStep = 45) {
    if (!from || !to) return;
    for (let i = 0; i < n; i++) {
      const el = spawn('pkfx-chip', chipIcon(CHIP_COLORS[i % CHIP_COLORS.length]));
      const sx = from.x + rand(-18, 18), sy = from.y + rand(-12, 12);
      const ex = to.x + rand(-16, 16), ey = to.y + rand(-8, 8);
      const mx = (sx + ex) / 2 + rand(-40, 40), my = Math.min(sy, ey) - rand(40, 110);
      play(el, [
        { transform: `translate(${sx}px,${sy}px) scale(.6) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${sx}px,${sy}px) scale(1) rotate(0deg)`, opacity: 1, offset: 0.08 },
        { transform: `translate(${mx}px,${my}px) scale(1.15) rotate(200deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${ex}px,${ey}px) scale(.85) rotate(360deg)`, opacity: 1, offset: 0.92 },
        { transform: `translate(${ex}px,${ey}px) scale(.7) rotate(360deg)`, opacity: 0 }
      ], { duration: 750, delay: i * delayStep, easing: 'cubic-bezier(.45,.05,.4,1)' });
    }
  }

  function foldCards(slot) {
    const from = seatPos(slot);
    const to = potPos();
    if (!from) return;
    [0, 1].forEach((i) => {
      const el = spawn('pkfx-card');
      const sx = from.x - 23 + i * 14, sy = from.y - 33;
      const ex = to.x - 23 + rand(-30, 30), ey = to.y - 33 + rand(-20, 20);
      play(el, [
        { transform: `translate(${sx}px,${sy}px) rotate(${i ? 8 : -8}deg)`, opacity: 1 },
        { transform: `translate(${ex}px,${ey}px) rotate(${rand(160, 260)}deg) scale(.7)`, opacity: 0 }
      ], { duration: 700, delay: i * 90, easing: 'cubic-bezier(.3,.6,.4,1)' });
    });
  }

  function ring(slot) {
    const p = seatPos(slot);
    if (!p) return;
    [0, 160].forEach((delay) => {
      const el = spawn('pkfx-ring');
      el.style.left = `${p.x}px`;
      el.style.top = `${p.y}px`;
      play(el, [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 0.9 },
        { transform: 'translate(-50%,-50%) scale(9)', opacity: 0 }
      ], { duration: 650, delay, easing: 'ease-out' });
    });
  }

  function flash(gold = false) {
    const el = spawn(`pkfx-flash ${gold ? 'gold' : ''}`);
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
      { transform: 'translate(-50%,-50%) scale(3) rotate(-6deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(.95) rotate(-3deg)', opacity: 1, offset: 0.12 },
      { transform: 'translate(-50%,-50%) scale(1.05) rotate(-3deg)', opacity: 1, offset: 0.22 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(-3deg)', opacity: 1, offset: 0.8 },
      { transform: 'translate(-50%,-60%) scale(1.1) rotate(-3deg)', opacity: 0 }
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

  function deal(seats) {
    const from = potPos();
    seats.forEach((s, k) => {
      const to = seatPos(s);
      if (!to) return;
      [0, 1].forEach((i) => {
        const el = spawn('pkfx-card');
        play(el, [
          { transform: `translate(${from.x - 23}px,${from.y - 33}px) rotate(0deg) scale(.6)`, opacity: 0 },
          { transform: `translate(${from.x - 23}px,${from.y - 33}px) rotate(0deg) scale(.8)`, opacity: 1, offset: 0.1 },
          { transform: `translate(${to.x - 23 + i * 12}px,${to.y - 33}px) rotate(${i ? 10 : -10}deg) scale(1)`, opacity: 1, offset: 0.85 },
          { transform: `translate(${to.x - 23 + i * 12}px,${to.y - 33}px) rotate(${i ? 10 : -10}deg) scale(1)`, opacity: 0 }
        ], { duration: 650, delay: (i * seats.length + k) * 90, easing: 'cubic-bezier(.3,.7,.3,1)' });
      });
    });
  }

  function onAction(a) {
    const amount = ((a.text || '').match(/(\d+)/) || [])[1];
    const isAllIn = a.type === 'allin' || (a.text || '').includes('All-in');
    const from = seatPos(a.slot);
    if (isAllIn) {
      label(a.slot, `All-in${amount ? ` ${amount}` : ''}`, 'allin');
      banner('ALL-IN!', 'allin', 1700);
      flash(false);
      shake();
      flyChips(from, potPos(), 14, 30);
    } else if (a.type === 'fold') {
      label(a.slot, 'Fold', 'fold');
      foldCards(a.slot);
    } else if (a.type === 'check' || (a.type === 'call' && (a.text || '').includes('checkt'))) {
      label(a.slot, 'Check', 'check');
      ring(a.slot);
    } else if (a.type === 'raise') {
      label(a.slot, `Raise ${amount ? `→ ${amount}` : ''}`, 'raise');
      flyChips(from, potPos(), 7);
    } else if (a.type === 'call') {
      label(a.slot, `Call${amount ? ` ${amount}` : ''}`, 'call');
      flyChips(from, potPos(), 4);
    }
  }

  function onShowdown(state, p) {
    const won = p.result?.won || {};
    const winners = Object.entries(won).filter(([, amt]) => Number(amt) > 0).map(([s, amt]) => [Number(s), Number(amt)]);
    if (!winners.length) return;
    const players = normalizePlayers(state.players);
    const pot = potPos();
    flash(true);
    winners.forEach(([s, amt], k) => {
      setTimeout(() => {
        flyChips(pot, seatPos(s), Math.min(16, 6 + Math.round(amt / 100)), 35);
        label(s, `+${amt} 🏆`, 'win');
        setTimeout(() => confetti(seatPos(s)), 550);
      }, 300 + k * 250);
    });
    const names = winners.map(([s]) => (players[s]?.name || `Platz ${s + 1}`));
    const total = winners.reduce((sum, [, amt]) => sum + amt, 0);
    const title = winners.length > 1 ? 'SPLIT POT!' : `${names[0]} GEWINNT!`;
    const sub = winners.length > 1 ? names.join(' & ') : `+${total} Chips`;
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
          deal(seats);
        }
        if (snap.actionKey && snap.actionKey !== before.actionKey && snap.action) onAction(snap.action);
        if (snap.stage === 'showdown' && before.stage !== 'showdown') onShowdown(state, p);
      }));
    }
  };
}
