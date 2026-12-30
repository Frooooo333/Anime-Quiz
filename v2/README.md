# Quiz Show v2

Neue Version der Quiz-Show mit Quiz-Bibliothek (Anime, Allgemeinwissen, Fußball), Sicherheit und Bugfixes.
**Vor der ersten Nutzung: [SETUP.md](SETUP.md) durchgehen.**

## Neu in v2

**Sicherheit**
- Regie-Anmeldung mit E-Mail und Passwort statt Klartext-Code im Quelltext, dazu Mods freischalten.
- Datenbank-Regeln: Spieler können nur ihre eigenen Antworten, Buzzer und ihren eigenen Platz schreiben. Punkte, Titel und fremde Plätze können sie nicht ändern.
- **Lösungen sind geheim.** Sie liegen in einem Bereich, den nur die Regie lesen kann. Spieler bekommen sie erst bei der Auflösung.
- Schutz gegen eingeschleusten Code über Spielernamen und Antworten.

**Bugfixes**
- Faire Buzzer: Die Reihenfolge richtet sich nach der Server-Zeit, nicht nach der PC-Uhr der Spieler.
- Plätze bleiben nach Neuladen oder in einem neuen Tab erhalten. Die Regie sieht 🟢 online / ⚫ offline.
- Antworten werden tolerant geprüft: Umlaute (Müller = Mueller), Groß/Klein, Leerzeichen und kleine Tippfehler. Mehrere richtige Antworten pro Frage sind möglich.
- Zahlen wie „600 Mio“, „1.000.000“ oder „2,5“ werden bei Schätzfragen erkannt.
- Behoben: Die Stream-Ansicht stürzte ab, sobald im BO3 gebuzzert wurde.
- Behoben: „💡 Antwort & Video zeigen“ in der Regie hatte keine Wirkung.
- Behoben: BO3-Namen und -Punkte ließen sich in der Regie nicht ändern.
- Behoben: Nach „#1 Buzzer falsch“ konnten doppelte Einträge entstehen.
- Eine falsche Buzzer-Antwort verrät die Lösung nicht mehr an den nächsten Buzzer.
- Hinweis, wenn ein Raum (noch) nicht existiert.

**Features**
- 📚 Quiz-Bibliothek in der Regie: ein Quiz mit einem Klick laden. Dazu Export und Import als Datei.
- ⏱ Countdown-Timer pro Frage. Er läuft für alle gleich, und nach Ablauf nimmt der Server keine Antworten mehr an.
- ✅/❌ Wahr-Falsch-Vorlage im Fragen-Editor.
- Medien komprimiert (ca. 50 MB statt ca. 180 MB) mit sauberen Dateinamen in `media/anime/`.
- Gemeinsamer Code in `shared.js`, damit Änderungen nur an einer Stelle nötig sind.

## ⚡ Schätz-Duell

In der Regie oben auf **„⚡ Schätz-Duell“** klicken. Alle Spieler- und Stream-Seiten schalten automatisch um, mit **„🎯 Quiz-Modus“** geht es zurück.

Die Spieler-Cams stehen links und rechts, in der Mitte stehen Frage, Hinweise und Antwort, unten die Moderator-Cam. Jeder Spieler hat **Punkte** und riskiert einen Teil davon, wenn er sich bei seiner Schätzung sicher ist.

**Ablauf einer Runde**
1. **Neue Runde starten.**
2. Alle tippen **geheim** eine Zahl. Optional läuft dabei ein Timer.
3. **Phase 1:** Beim Start werden die Pflichtpunkte abgezogen (nur von Spielern, die getippt haben). Jeder Spieler kann aufgeben, abwarten, mithalten, steigern oder alles riskieren.
4. **Hinweis 1** aufdecken, dann Phase 2. **Hinweis 2** aufdecken, dann Phase 3.
5. **Lösung zeigen:** Alle sehen die richtige Antwort, die Tipps bleiben geheim. Danach kommt die **letzte Phase**.
6. **Tipps aufdecken:** Wer am nächsten an der Lösung liegt und nicht aufgegeben hat, bekommt alle riskierten Punkte („Zu gewinnen“). Teilungen werden automatisch berechnet.

- Die Regie rechnet alle Züge aus. Die Regie-Seite muss deshalb während des Spiels offen bleiben.
- Haben alle anderen aufgegeben, kann direkt aufgelöst werden. Haben alle bis auf höchstens einen alles riskiert, entfällt die letzte Phase.
- Die Tipps sind bis zum Aufdecken geheim. Nur die Regie sieht sie (Tabelle im Tab „⚡ Schätz-Duell“).
- Fragen stehen im Tab „⚡ Schätz-Duell“ oder in der Quiz-Datei unter `"poker"`.
- Punkte lassen sich in der Regie jederzeit von Hand vergeben (−100/−10/+10/+100 oder direkt eintippen).
- „🏆 Sieger-Animation (Endstand)“ zeigt das Podest nach Punkten, „🙈 Sieger ausblenden“ blendet es im Stream und bei den Spielern wieder aus.

## ⚔️ Zwischensequenz: BO3-Quiz oder „Ich biete mehr“

Im Tab **„⚔️ Zwischensequenz“** oben das Spiel wählen. Beide Spiele nutzen denselben Link und dieselben 2 Plätze, umschalten geht auch mittendrin.

**Ich biete mehr**
1. **Starten.** Die erste Kategorie erscheint.
2. Die beiden bieten laut, wie viele Begriffe sie nennen können. Die Regie trägt die Gebote ein (+1, +2, +5 oder Zahl).
3. Der Gegner drückt **„Beweis es!“** (oder die Leertaste). Die Regie klickt **„▶ Zeit starten“**.
4. Für jeden richtigen Begriff **„＋1 genannt“** klicken. Ist das Gebot erreicht, gibt es automatisch den Punkt. Sonst **„✖ Nicht geschafft“**, dann bekommt der Gegner den Punkt.
   Unter den Knöpfen stehen die **möglichen Lösungen** (nur in der Regie): Anklicken oder tippen + Enter hakt ab und zählt mit. „✏️ Liste bearbeiten“ ändert die Liste oder legt für eigene Kategorien eine an.
5. **„⏭ Nächste Runde“** bzw. am Ende **„🏆 Sieger zeigen“**.

Kategorien, Zeit und nötige Siege stehen in der Karte darunter.

## 👥 Spieleranzahl & 📷 Spieler-Kameras

- **Spieleranzahl:** Im Tab „👥 Teilnehmer“ stellst du 2–10 Plätze ein. Das gilt für Quiz und Schätz-Duell.
- **Anzeige:** Unter „⚙️ Show → Spieler-Anzeige“ wählst du **Nur Namen** oder **Mit Spieler-Kameras**.
- Mit Kameras klickt jeder Spieler auf seiner Seite auf **„📷 Kamera an“**, und das Bild erscheint im Stream und, wenn eingeschaltet, bei den anderen Spielern.
- Für OBS gibt es zwei feste Links: `stream.html?room=RAUM&cams=1` (immer mit Kameras) und `stream.html?room=RAUM&cams=0` (immer nur Namen).

## Eigenes Quiz erstellen

Am einfachsten geht es so: In der Regie die **„Leere Vorlage“** laden, alles im Editor ausfüllen und dann **„Aktuelles Brett exportieren“** wählen.
Die Datei kannst du jederzeit wieder importieren. Wenn sie fest in der Bibliothek erscheinen soll, lege sie in `quizzes/` ab und trage sie in `quizzes/index.json` ein.

Format (Auszug):

```json
{
  "title": "FUSSBALL QUIZ",
  "round": "RUNDE 1",
  "categories": [
    {
      "name": "LEGENDEN",
      "questions": [
        { "points": 10, "question": "Spitzname von Franz Beckenbauer?", "answers": ["Der Kaiser", "Kaiser"], "timer": 20 },
        { "points": 20, "question": "Rückennummer von Maradona?", "options": ["7", "9", "10", "11"], "answers": ["10"] },
        { "points": 30, "mode": "all", "question": "Wie viele WM-Tore schoss Klose?", "answers": ["16"] },
        { "points": 50, "question": "Welcher Anime?", "answers": ["Naruto"], "audioSrc": "media/anime/zitat-naruto.mp3", "answerVideoSrc": "media/anime/loesung-naruto.mp4" }
      ]
    }
  ],
  "bo3": [ { "question": "…", "answer": "…", "points": 1 } ],
  "poker": [
    { "question": "Wie viele Folgen hat Death Note?", "answer": "37", "unit": "Folgen", "hints": ["Weniger als 50.", "Es ist eine Primzahl."] }
  ]
}
```

- `mode`: `"single"` (ein Spieler ist dran) oder `"all"` (alle antworten). Bei reinen Zahlen gewinnt, wer am nächsten dran ist.
- `mediaType`: `"image"` oder `"video"` (wird verpixelt) mit `mediaSrc`.
- Maximal 6 Kategorien mit je bis zu 6 Fragen.
- ⚠️ Exportierte Dateien enthalten die Lösungen, also nicht öffentlich teilen. Die Dateien im Ordner `quizzes/` sind öffentlich einsehbar. Wenn die Spieler die Lösungen auf keinen Fall vorher sehen sollen, importiere dein Quiz lieber aus einer Datei auf deinem PC.
