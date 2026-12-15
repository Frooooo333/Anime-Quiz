# Quiz Show v2 – Einrichtung (einmalig, ca. 5 Minuten)

Die alte Version (`index.html`, `regie.html`, `stream.html` im Hauptordner) bleibt **unverändert** und läuft weiter.
v2 speichert ihre Daten in eigenen Bereichen der Datenbank (`v2rooms`, `v2secrets`, `v2admins`).

## Schritt 1 – Anmeldung in Firebase aktivieren

1. Öffne die [Firebase-Konsole](https://console.firebase.google.com/) → Projekt **anime-quiz-4493d**.
2. Links **Build → Authentication** → **Sign-in method** (beim ersten Mal „Get started“ klicken).
3. **Anonymous** aktivieren → Speichern. *(Damit werden Spieler und Zuschauer automatisch angemeldet.)*
4. **Email/Password** aktivieren → Speichern. *(Damit meldet sich die Regie an.)*

## Schritt 2 – Datenbank-Regeln eintragen

> Nach jedem Update von v2 die Regeln erneut eintragen, falls sich `database.rules.json` geändert hat (zuletzt: Poker-Quiz & Spieler-Kameras).

1. Links **Build → Realtime Database** → Reiter **Rules**.
2. Den kompletten Inhalt von [`database.rules.json`](database.rules.json) hineinkopieren (alles ersetzen).
3. **Publish** klicken.

Die Regeln lassen den alten Bereich `rooms` absichtlich offen, damit die alte Version weiter funktioniert.
Wenn du die alte Version nicht mehr brauchst, ersetze die Zeile für `rooms` durch
`"rooms": { ".read": false, ".write": false }` – dann kann dort niemand mehr etwas lesen oder löschen.

## Schritt 3 – Regie-Konto anlegen

1. Öffne `https://frooooo333.github.io/Anime-Quiz/v2/regie.html`
2. E-Mail + Passwort eingeben → **Konto erstellen**.
3. Es erscheint **„Mich als ersten Admin eintragen“** → klicken. Fertig!

> ⚠️ Mach Schritt 3 direkt nach Schritt 2 – der Knopf „erster Admin“ funktioniert nur, solange es noch keinen Admin gibt.

Weitere Mods (z. B. Malcolm): Sie öffnen die Regie-Seite, erstellen ein Konto und schicken dir die angezeigte **ID**.
Du trägst sie in der Regie unter **⚙️ Show → 👮 Regie-Zugänge** ein.

## Links

| Wer | Link |
|---|---|
| Regie | `…/Anime-Quiz/v2/regie.html?room=DEIN-RAUM` |
| Spieler | `…/Anime-Quiz/v2/index.html?room=DEIN-RAUM` (Knopf „Spieler-Link kopieren“ in der Regie) |
| Stream (OBS) | `…/Anime-Quiz/v2/stream.html?room=DEIN-RAUM` |
| BO3-Teilnehmer | Knopf „BO3-Link kopieren“ in der Regie |

## Optional – TURN-Server für die Facecam

Wenn bei einzelnen Zuschauern die Facecam schwarz bleibt (oft im Handynetz oder Firmen-WLAN), hilft ein TURN-Server.
Kostenlose Zugangsdaten gibt es z. B. bei [metered.ca](https://www.metered.ca/tools/openrelay/).
Trage sie in `shared.js` bei `TURN_SERVERS` ein.
