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
  "bo3": [ { "question": "…", "answer": "…", "points": 1 } ]
}
```

- `mode`: `"single"` (ein Spieler ist dran) oder `"all"` (alle antworten). Bei reinen Zahlen gewinnt, wer am nächsten dran ist.
- `mediaType`: `"image"` oder `"video"` (wird verpixelt) mit `mediaSrc`.
- Maximal 6 Kategorien mit je bis zu 6 Fragen.
- ⚠️ Exportierte Dateien enthalten die Lösungen, also nicht öffentlich teilen. Die Dateien im Ordner `quizzes/` sind öffentlich einsehbar. Wenn die Spieler die Lösungen auf keinen Fall vorher sehen sollen, importiere dein Quiz lieber aus einer Datei auf deinem PC.
