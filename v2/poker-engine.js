// =====================================================================
//  Poker-Quiz – Spiellogik (reine Funktionen, ohne Datenbank)
//  Ablauf pro Hand:
//    Schätzfrage → alle tippen geheim → Setzrunde 1 → Hinweis 1 →
//    Setzrunde 2 → Hinweis 2 → Setzrunde 3 → Lösung zeigen →
//    letzte Setzrunde → Tipps aufdecken (Showdown)
//  Wer am nächsten an der Lösung liegt (und nicht ausgestiegen ist),
//  gewinnt den Pot. Mit Side-Pots für All-ins, Gleichstand = Teilung.
// =====================================================================

export const STAGES = ['idle', 'answering', 'betting', 'roundDone', 'showdown'];

const clone = (o) => JSON.parse(JSON.stringify(o ?? null));
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function asMap(raw) {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const m = {};
    raw.forEach((v, i) => { if (v !== null && v !== undefined) m[i] = v; });
    return m;
  }
  return { ...raw };
}

/** Normalisiert den Poker-Zustand aus der Datenbank. */
export function normalizePoker(raw) {
  const p = raw || {};
  return {
    settings: {
      startChips: num(p.settings?.startChips) || 1000,
      smallBlind: p.settings?.smallBlind !== undefined && p.settings?.smallBlind !== null && p.settings?.smallBlind !== '' ? Math.max(0, num(p.settings.smallBlind)) : 10, // 0 ist erlaubt
      bigBlind: num(p.settings?.bigBlind) || 20,
      showGuessesOnStream: !!p.settings?.showGuessesOnStream,
      answerSeconds: num(p.settings?.answerSeconds) || 0
    },
    handNo: num(p.handNo),
    stage: STAGES.includes(p.stage) ? p.stage : 'idle',
    bettingRound: num(p.bettingRound) || 0,
    totalRounds: num(p.totalRounds) || 3,
    qIndex: p.qIndex ?? null,
    question: p.question || '',
    unit: p.unit || '',
    hints: Array.isArray(p.hints) ? p.hints.filter((h) => h !== null && h !== undefined) : Object.values(p.hints || {}),
    answer: p.answer ?? null,
    dealer: p.dealer ?? null,
    sbSlot: p.sbSlot ?? null,
    bbSlot: p.bbSlot ?? null,
    pot: num(p.pot),
    contrib: asMap(p.contrib),
    bets: asMap(p.bets),
    currentBet: num(p.currentBet),
    minRaise: num(p.minRaise),
    turn: p.turn ?? null,
    acted: asMap(p.acted),
    folded: asMap(p.folded),
    allIn: asMap(p.allIn),
    inHand: asMap(p.inHand),
    answered: asMap(p.answered),
    revealed: asMap(p.revealed),
    streamGuesses: asMap(p.streamGuesses),
    result: p.result || null,
    lastAction: p.lastAction || null,
    log: Array.isArray(p.log) ? p.log : Object.values(p.log || {}),
    timer: p.timer || null,
    uncontested: p.uncontested ?? null
  };
}

/** Plätze in Sitzreihenfolge, die in der Hand sind. */
export function handSeats(poker, count) {
  const out = [];
  for (let i = 0; i < count; i++) if (poker.inHand[i]) out.push(i);
  return out;
}

function nextSeat(from, seats, predicate = () => true) {
  if (!seats.length) return null;
  const sorted = [...seats].sort((a, b) => a - b);
  for (let step = 1; step <= sorted.length; step++) {
    const idxFrom = sorted.findIndex((s) => s > from);
    const startIdx = idxFrom === -1 ? 0 : idxFrom;
    const cand = sorted[(startIdx + step - 1) % sorted.length];
    if (predicate(cand)) return cand;
  }
  return null;
}

function pay(poker, chips, slot, amount) {
  const have = num(chips[slot]);
  const paid = Math.max(0, Math.min(have, Math.floor(amount)));
  chips[slot] = have - paid;
  poker.bets[slot] = num(poker.bets[slot]) + paid;
  poker.contrib[slot] = num(poker.contrib[slot]) + paid;
  poker.pot += paid;
  if (chips[slot] === 0) poker.allIn[slot] = true;
  return paid;
}

function addLog(poker, text) {
  poker.log = [...(poker.log || []), text].slice(-14);
}

/** Wer darf in dieser Setzrunde noch handeln? */
export function canAct(poker, chips, slot) {
  return !!poker.inHand[slot] && !poker.folded[slot] && !poker.allIn[slot] && num(chips[slot]) > 0;
}

export function activeSlots(poker, count) {
  return handSeats(poker, count).filter((s) => !poker.folded[s]);
}

/**
 * Neue Hand starten.
 * players: normalisierte Spielerliste (mit claimed, chips, eliminated)
 */
export function startHand(pokerRaw, playersChips, opts) {
  const { count, qIndex, question, unit, hintsCount, playersClaimed } = opts;
  const poker = normalizePoker(pokerRaw);
  const chips = [...playersChips];
  const seats = [];
  for (let i = 0; i < count; i++) {
    if (playersClaimed[i] && num(chips[i]) > 0) seats.push(i);
  }
  if (seats.length < 2) return { error: 'Mindestens 2 Spieler mit Punkten nötig.' };

  const prevDealer = poker.dealer ?? -1;
  const dealer = nextSeat(prevDealer, seats);
  const headsUp = seats.length === 2;
  const sbSlot = headsUp ? dealer : nextSeat(dealer, seats);
  const bbSlot = nextSeat(sbSlot, seats);

  const next = {
    ...poker,
    handNo: poker.handNo + 1,
    stage: 'answering',
    bettingRound: 0,
    totalRounds: Math.max(1, Math.min(3, (hintsCount ?? 2) + 1)), // höchstens 2 Hinweise
    qIndex,
    question,
    unit: unit || '',
    hints: [],
    answer: null,
    dealer,
    sbSlot,
    bbSlot,
    pot: 0,
    contrib: {},
    bets: {},
    currentBet: 0,
    minRaise: poker.settings.bigBlind,
    turn: null,
    acted: {},
    folded: {},
    allIn: {},
    inHand: Object.fromEntries(seats.map((s) => [s, true])),
    answered: {},
    revealed: {},
    streamGuesses: {},
    result: null,
    lastAction: null,
    log: [],
    timer: null
  };
  // v2: Pflichtpunkte werden erst abgezogen, wenn Phase 1 startet (nicht schon beim Tippen)
  addLog(next, `Runde ${next.handNo} gestartet`);
  return { poker: next, chips };
}

/** Nach dem Tippen: Setzrunde 1 beginnen. Wer nicht getippt hat, ist raus. */
export function beginBetting(pokerRaw, playersChips, count) {
  const poker = clone(normalizePoker(pokerRaw));
  const chips = [...playersChips];
  // Ohne einen einzigen Tipp würden alle aufgeben und die Punkte im Pool verschwinden
  if (!handSeats(poker, count).some((s) => poker.answered[s])) return { error: 'Noch hat niemand getippt – warten oder Runde abbrechen.' };
  handSeats(poker, count).forEach((s) => {
    if (!poker.answered[s]) {
      poker.folded[s] = true;
      addLog(poker, `Platz ${s + 1} hat nicht getippt und gibt auf`);
    }
  });
  // Pflichtpunkte jetzt abziehen – nur von Spielern, die getippt haben und noch dabei sind
  const sbPaid = !poker.folded[poker.sbSlot] && poker.inHand[poker.sbSlot] ? pay(poker, chips, poker.sbSlot, poker.settings.smallBlind) : 0;
  const bbPaid = !poker.folded[poker.bbSlot] && poker.inHand[poker.bbSlot] ? pay(poker, chips, poker.bbSlot, poker.settings.bigBlind) : 0;
  poker.currentBet = Math.max(sbPaid, bbPaid);
  if (sbPaid || bbPaid) addLog(poker, `Pflichtpunkte ${sbPaid}/${bbPaid}`);
  poker.stage = 'betting';
  poker.bettingRound = 1;
  poker.acted = {};
  poker.minRaise = poker.settings.bigBlind;
  // Erste Runde: links vom Big Blind beginnt
  poker.turn = nextSeat(poker.bbSlot, handSeats(poker, count), (s) => canAct(poker, chips, s));
  return finishIfNeeded(poker, chips, count);
}

function roundIsComplete(poker, chips, count) {
  const actors = handSeats(poker, count).filter((s) => canAct(poker, chips, s));
  if (!actors.length) return true;
  return actors.every((s) => poker.acted[s] && num(poker.bets[s]) === poker.currentBet);
}

/** Prüft: nur noch einer übrig? Runde vorbei? Sonst nächster Spieler. */
function finishIfNeeded(poker, chips, count) {
  const alive = activeSlots(poker, count);
  if (alive.length === 1) {
    // Alle anderen ausgestiegen – Gewinner bekommt den Pot ohne Showdown
    poker.stage = 'roundDone';
    poker.turn = null;
    poker.uncontested = alive[0];
    return { poker, chips };
  }
  const actors = alive.filter((s) => canAct(poker, chips, s));
  // Höchstens einer kann noch setzen und muss nichts mehr ausgleichen → keine Setzrunde nötig
  const needsAction = actors.filter((s) => !poker.acted[s] || num(poker.bets[s]) < poker.currentBet);
  if (actors.length <= 1 && needsAction.length === 0) {
    poker.stage = 'roundDone';
    poker.turn = null;
    return { poker, chips };
  }
  if (roundIsComplete(poker, chips, count)) {
    poker.stage = 'roundDone';
    poker.turn = null;
    return { poker, chips };
  }
  if (poker.turn === null || !canAct(poker, chips, poker.turn) || (poker.acted[poker.turn] && num(poker.bets[poker.turn]) === poker.currentBet)) {
    poker.turn = nextSeat(poker.turn ?? poker.dealer, handSeats(poker, count),
      (s) => canAct(poker, chips, s) && (!poker.acted[s] || num(poker.bets[s]) < poker.currentBet));
  }
  return { poker, chips };
}

/** Optionen für den Spieler, der dran ist (für die Knöpfe). */
export function actionOptions(pokerRaw, playersChips, slot) {
  const poker = normalizePoker(pokerRaw);
  const myChips = num(playersChips[slot]);
  const myBet = num(poker.bets[slot]);
  const toCall = Math.max(0, poker.currentBet - myBet);
  const minRaiseTo = poker.currentBet + Math.max(poker.minRaise, poker.settings.bigBlind);
  const maxTo = myBet + myChips;
  return {
    canCheck: toCall === 0,
    toCall: Math.min(toCall, myChips),
    callIsAllIn: toCall >= myChips,
    canRaise: maxTo > poker.currentBet && myChips > toCall,
    minRaiseTo: Math.min(minRaiseTo, maxTo),
    maxTo,
    myChips,
    myBet
  };
}

/**
 * Aktion ausführen. action = { type: 'fold'|'check'|'call'|'raise'|'allin', amount? (Gesamteinsatz "erhöhen auf") }
 */
export function applyAction(pokerRaw, playersChips, count, slot, action) {
  const poker = clone(normalizePoker(pokerRaw));
  const chips = [...playersChips];
  if (poker.stage !== 'betting') return { error: 'Gerade keine Einsatzphase.' };
  if (poker.turn !== slot) return { error: 'Nicht am Zug.' };
  if (!canAct(poker, chips, slot)) return { error: 'Spieler kann nicht handeln.' };

  const myBet = num(poker.bets[slot]);
  const toCall = Math.max(0, poker.currentBet - myBet);
  const type = action?.type;
  let text = '';

  if (type === 'fold') {
    poker.folded[slot] = true;
    text = 'gibt auf';
  } else if (type === 'check') {
    if (toCall > 0) return { error: `Abwarten nicht möglich – ${toCall} zum Mithalten.` };
    text = 'wartet ab';
  } else if (type === 'call') {
    if (toCall === 0) {
      text = 'wartet ab';
    } else {
      const paid = pay(poker, chips, slot, toCall);
      text = poker.allIn[slot] ? `riskiert alles (${paid})` : `hält mit (${paid})`;
    }
  } else if (type === 'raise' || type === 'allin') {
    const maxTo = myBet + num(chips[slot]);
    let target = type === 'allin' ? maxTo : Math.floor(num(action.amount));
    if (target > maxTo) target = maxTo;
    const minTo = poker.currentBet + Math.max(poker.minRaise, poker.settings.bigBlind);
    if (target <= poker.currentBet) {
      // "All-in", das nicht einmal zum Mitgehen reicht
      if (type === 'allin') {
        const paid = pay(poker, chips, slot, target - myBet);
        text = `riskiert alles (${paid})`;
      } else {
        return { error: `Steigern muss über ${poker.currentBet} gehen.` };
      }
    } else {
      if (target < minTo && target < maxTo) return { error: `Mindestens auf ${minTo} steigern (oder alles riskieren).` };
      const raiseSize = target - poker.currentBet;
      pay(poker, chips, slot, target - myBet);
      if (raiseSize >= poker.minRaise) poker.minRaise = raiseSize;
      poker.currentBet = target;
      // Alle anderen müssen erneut handeln
      poker.acted = {};
      text = poker.allIn[slot] ? `riskiert alles: ${target}` : `steigert auf ${target}`;
    }
  } else {
    return { error: 'Unbekannte Aktion.' };
  }

  poker.acted[slot] = true;
  const kind = type === 'fold' ? 'fold' : (poker.allIn[slot] ? 'allin' : ((type === 'check' || (type === 'call' && toCall === 0)) ? 'check' : (type === 'call' ? 'call' : 'raise')));
  poker.lastAction = { slot, type, kind, text, at: Date.now() };
  addLog(poker, `Platz ${slot + 1} ${text}`);
  poker.turn = slot;
  const res = finishIfNeeded(poker, chips, count);
  if (res.poker.stage === 'betting') {
    res.poker.turn = nextSeat(slot, handSeats(res.poker, count),
      (s) => canAct(res.poker, chips, s) && (!res.poker.acted[s] || num(res.poker.bets[s]) < res.poker.currentBet));
    if (res.poker.turn === null) res.poker.stage = 'roundDone';
  }
  return res;
}

/** Nächsten Hinweis aufdecken und neue Setzrunde starten. */
export function revealHintAndContinue(pokerRaw, playersChips, count, hintText) {
  const poker = clone(normalizePoker(pokerRaw));
  const chips = [...playersChips];
  if (poker.stage !== 'roundDone') return { error: 'Die Phase läuft noch.' };
  if (poker.uncontested !== undefined && poker.uncontested !== null) return { error: 'Nur noch ein Spieler übrig – direkt auflösen.' };
  if (poker.bettingRound >= poker.totalRounds) return { error: 'Alle Hinweise sind schon aufgedeckt – jetzt auflösen.' };
  poker.hints = [...poker.hints, hintText];
  poker.bettingRound += 1;
  poker.bets = {};
  poker.currentBet = 0;
  poker.minRaise = poker.settings.bigBlind;
  poker.acted = {};
  poker.stage = 'betting';
  poker.turn = nextSeat(poker.dealer, handSeats(poker, count), (s) => canAct(poker, chips, s));
  addLog(poker, `Hinweis ${poker.hints.length} aufgedeckt`);
  return finishIfNeeded(poker, chips, count);
}

/** Lösung zeigen (Tipps bleiben geheim) und die letzte Setzrunde starten. */
export function revealAnswerAndContinue(pokerRaw, playersChips, count, answer) {
  const poker = clone(normalizePoker(pokerRaw));
  const chips = [...playersChips];
  if (poker.stage !== 'roundDone') return { error: 'Die Phase läuft noch.' };
  if (poker.uncontested !== null) return { error: 'Nur noch ein Spieler übrig – direkt auflösen.' };
  if (poker.bettingRound < poker.totalRounds) return { error: 'Erst alle Hinweise aufdecken.' };
  if (poker.answer !== null) return { error: 'Die Lösung ist schon zu sehen – jetzt Tipps aufdecken.' };
  poker.answer = String(answer);
  poker.bettingRound = poker.totalRounds + 1;
  poker.bets = {};
  poker.currentBet = 0;
  poker.minRaise = poker.settings.bigBlind;
  poker.acted = {};
  addLog(poker, `Lösung gezeigt: ${answer}`);
  // Kann höchstens noch einer setzen (Rest hat alles riskiert), entfällt die letzte Setzrunde
  if (activeSlots(poker, count).filter((s) => canAct(poker, chips, s)).length <= 1) {
    poker.stage = 'roundDone';
    poker.turn = null;
    return { poker, chips };
  }
  poker.stage = 'betting';
  poker.turn = nextSeat(poker.dealer, handSeats(poker, count), (s) => canAct(poker, chips, s));
  return finishIfNeeded(poker, chips, count);
}

/**
 * Pots berechnen (Haupt- und Side-Pots) aus den Einsätzen.
 * Gibt [{ amount, eligible:[slots] }] zurück.
 */
export function buildPots(poker, count) {
  const seats = handSeats(poker, count);
  const levels = [...new Set(seats.map((s) => num(poker.contrib[s])).filter((v) => v > 0))].sort((a, b) => a - b);
  const pots = [];
  let prev = 0;
  levels.forEach((lvl) => {
    let amount = 0;
    seats.forEach((s) => {
      const c = num(poker.contrib[s]);
      amount += Math.max(0, Math.min(c, lvl) - prev);
    });
    const eligible = seats.filter((s) => !poker.folded[s] && num(poker.contrib[s]) >= lvl);
    if (amount > 0) pots.push({ amount, eligible });
    prev = lvl;
  });
  // Pots ohne berechtigte Spieler (alle ausgestiegen) gehen an den vorherigen Pot
  for (let i = pots.length - 1; i > 0; i--) {
    if (!pots[i].eligible.length) {
      pots[i - 1].amount += pots[i].amount;
      pots.splice(i, 1);
    }
  }
  return pots;
}

/**
 * Auflösung. guesses: { slot: Zahl } (geheime Tipps), answer: Zahl.
 * Gibt neuen Zustand + Chips + Ergebnis zurück.
 */
export function showdown(pokerRaw, playersChips, count, guesses, answer, parseNumber) {
  const poker = clone(normalizePoker(pokerRaw));
  const chips = [...playersChips];
  const target = parseNumber(answer);
  const alive = activeSlots(poker, count);
  const dist = {};
  alive.forEach((s) => {
    const g = parseNumber(guesses?.[s]);
    dist[s] = g === null || target === null ? Infinity : Math.abs(g - target);
  });

  const won = {};
  if (alive.length === 0) {
    // Alle haben aufgegeben (z. B. von der Regie rausgenommen): Punkte zurück statt verloren
    handSeats(poker, count).forEach((s) => { if (num(poker.contrib[s]) > 0) won[s] = num(poker.contrib[s]); });
  } else if (alive.length === 1) {
    won[alive[0]] = poker.pot;
  } else {
    buildPots(poker, count).forEach((pot) => {
      const elig = pot.eligible.length ? pot.eligible : alive;
      let best = Infinity;
      elig.forEach((s) => { if (dist[s] < best) best = dist[s]; });
      let winners = elig.filter((s) => Math.abs(dist[s] - best) < 1e-9);
      if (!winners.length) winners = elig;
      const share = Math.floor(pot.amount / winners.length);
      let rest = pot.amount - share * winners.length;
      // Rest-Chips an den ersten Gewinner links vom Dealer
      const ordered = [...winners].sort((a, b) => ((a - poker.dealer + count) % count) - ((b - poker.dealer + count) % count));
      ordered.forEach((s) => {
        won[s] = num(won[s]) + share + (rest > 0 ? 1 : 0);
        if (rest > 0) rest -= 1;
      });
    });
  }
  Object.entries(won).forEach(([s, amt]) => { chips[s] = num(chips[s]) + amt; });

  const revealed = {};
  handSeats(poker, count).forEach((s) => {
    if (guesses?.[s] !== undefined && guesses?.[s] !== null) revealed[s] = String(guesses[s]);
  });

  poker.stage = 'showdown';
  poker.turn = null;
  poker.answer = String(answer);
  poker.revealed = revealed;
  poker.result = { won, dist: Object.fromEntries(Object.entries(dist).map(([k, v]) => [k, Number.isFinite(v) ? v : null])) };
  poker.pot = 0;
  poker.bets = {};
  poker.uncontested = null;
  const names = Object.keys(won).map((s) => `Platz ${Number(s) + 1} (+${won[s]})`).join(', ');
  addLog(poker, `Lösung ${answer} → ${names}`);
  return { poker, chips, won };
}

/** Hand abbrechen: alle Einsätze zurück. */
export function cancelHand(pokerRaw, playersChips, count) {
  const poker = clone(normalizePoker(pokerRaw));
  const chips = [...playersChips];
  for (let i = 0; i < count; i++) {
    chips[i] = num(chips[i]) + num(poker.contrib[i]);
  }
  poker.stage = 'idle';
  poker.answer = null;
  poker.pot = 0;
  poker.contrib = {};
  poker.bets = {};
  poker.turn = null;
  poker.currentBet = 0;
  poker.inHand = {};
  poker.answered = {};
  poker.uncontested = null;
  addLog(poker, 'Runde abgebrochen – Punkte zurück');
  return { poker, chips };
}

/** Regie: Spieler zwangsweise aussteigen lassen (z. B. wenn er nicht reagiert). */
export function forceFold(pokerRaw, playersChips, count, slot) {
  const poker = clone(normalizePoker(pokerRaw));
  const chips = [...playersChips];
  if (!poker.inHand[slot] || poker.folded[slot]) return { error: 'Spieler ist nicht (mehr) in der Runde.' };
  const wasTurn = poker.turn === slot;
  poker.folded[slot] = true;
  addLog(poker, `Platz ${slot + 1} wurde von der Regie rausgenommen`);
  if (poker.stage !== 'betting') return { poker, chips };
  const res = finishIfNeeded(poker, chips, count);
  if (res.poker.stage === 'betting' && wasTurn) {
    res.poker.turn = nextSeat(slot, handSeats(res.poker, count),
      (s) => canAct(res.poker, chips, s) && (!res.poker.acted[s] || num(res.poker.bets[s]) < res.poker.currentBet));
    if (res.poker.turn === null) res.poker.stage = 'roundDone';
  }
  return res;
}
