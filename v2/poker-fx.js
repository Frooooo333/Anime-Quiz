// =====================================================================
//  Schätz-Duell – Hilfen für Aktionen (keine Overlay-Animationen mehr)
// =====================================================================

/** Erkennt die Art der Aktion – auch bei älteren Zuständen ohne „kind“. */
function actionKind(a) {
  if (a.kind) return a.kind;
  const t = a.text || '';
  if (a.type === 'allin' || t.includes('All-in') || t.includes('volle') || t.includes('Ganze') || t.includes('alles')) return 'allin';
  if (a.type === 'fold') return 'fold';
  if (a.type === 'check' || t.includes('checkt') || t.includes('wartet')) return 'check';
  return a.type === 'raise' ? 'raise' : 'call';
}
export { actionKind };

/**
 * Früher flogen hier Effekte über die Ansicht. Damit sich nichts mehr überlappt,
 * zeigt die Ansicht selbst alles an ihrem festen Platz (Aktion im Spieler-Kasten,
 * Gewinner in der Mitte). Die Funktion bleibt, damit Stream und Spielerseite
 * unverändert weiterlaufen.
 */
export function createPokerFx() {
  return { update() {} };
}
