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

## ⚡ Schätz-Duell (Energie-Arena)

In der Regie oben auf **„⚡ Schätz-Duell“** klicken. Alle Spieler- und Stream-Seiten schalten automatisch um, mit **„🎯 Quiz-Modus“** geht es zurück.

Jeder Spieler hat **Energie**. Wer sich bei einer Schätzfrage sicher ist, lädt mehr Energie in den **Energie-Kern** in der Mitte.

**Ablauf einer Runde**
1. **Neue Runde starten.** Die Pflicht-Ladungen werden automatisch abgezogen.
2. Alle tippen **geheim** eine Zahl. Optional läuft dabei ein Timer.
3. **Phase 1:** Jeder Spieler kann aussteigen, halten, mitziehen, erhöhen oder mit voller Ladung gehen.
4. **Hinweis 1** entschlüsseln, dann Phase 2. **Hinweis 2** entschlüsseln, dann Phase 3.
5. **Auflösen:** Wer am nächsten an der Lösung liegt und nicht ausgestiegen ist, bekommt die Energie aus dem Kern. Teilungen bei voller Ladung und bei Gleichstand werden automatisch berechnet.

- Die Regie rechnet alle Züge aus. Die Regie-Seite muss deshalb während des Spiels offen bleiben.
- Die Tipps sind bis zur Auflösung geheim. Nur die Regie sieht sie (Tabelle im Tab „⚡ Schätz-Duell“).
- Fragen stehen im Tab „⚡ Schätz-Duell“ oder in der Quiz-Datei unter `"poker"`. Das Anime-Quiz enthält schon 14 Fragen mit je 2 Hinweisen.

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
