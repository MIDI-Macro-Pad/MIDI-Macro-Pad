# MIDI Macro Pad

Chrome-Extension (Manifest V3), die einen angeschlossenen **MIDI-Controller**
(Pad-Controller, MIDI-Keyboard o. Ä.) über die [Web-MIDI-API](https://developer.mozilla.org/de/docs/Web/API/Web_MIDI_API)
nutzt, um jedem Pad/jeder Taste eine Aktion zuzuweisen:

- 📝 **Text einfügen** – tippt einen gespeicherten Textbaustein an der aktuellen Cursor-Position ein
- ⌨️ **Tastenkombination senden** – löst eine frei definierte Tastenkombination in der aktiven Web-App aus

Perfekt z. B. für Streaming-Decks, Textbausteine (Signaturen, Standardantworten)
oder Shortcuts in Web-Apps wie Notion, Google Docs, Gmail oder Slack.

## ⚠️ Wichtige Einschränkung

Tastenkombinationen werden als **synthetische JavaScript-KeyboardEvents**
an die Seite gesendet. Das funktioniert zuverlässig bei Web-Apps, die selbst
per JavaScript auf Tastendrücke reagieren (Notion, Gmail, Google Docs, Slack,
Trello, Figma, viele Web-Editoren …).

Es funktioniert **nicht** für:
- native Browser-Shortcuts (neuer Tab, Speichern-Dialog, Adressleiste …)
- System-/OS-Shortcuts (Cmd+Tab, Lautstärke, Fenster wechseln …)

Das ist eine Sicherheitsgrenze von Chrome selbst — kein Add-on kann echte,
vertrauenswürdige Tastendrücke außerhalb der Webseite simulieren.

## Funktionsweise

1. Die Extension öffnet eine **MIDI-Konsole** als eigenen Tab. Dieser Tab muss
   offen bleiben (kann aber in den Hintergrund gelegt/gepinnt werden), damit
   MIDI-Signale erkannt werden — Chrome-Erweiterungen können die Web-MIDI-API
   nur in einer echten, geöffneten Seite nutzen, nicht im unsichtbaren
   Hintergrund-Service-Worker.
2. In der Konsole klickst du auf **„+ Neue Zuordnung“**, drückst die
   gewünschte Taste an deinem Controller (wird automatisch erkannt) und
   wählst dann die Aktion: Text oder Tastenkombination.
3. Danach reicht ein Tastendruck am Controller — der Text wird eingefügt
   bzw. die Tastenkombination im gerade aktiven Browser-Tab ausgelöst.

## Installation (unpacked / Entwicklermodus)

1. Repository klonen oder als ZIP herunterladen und entpacken.
2. In Chrome zu `chrome://extensions` navigieren.
3. Oben rechts **„Entwicklermodus“** aktivieren.
4. **„Entpackte Erweiterung laden“** klicken und den Projektordner auswählen.
5. Auf das Extension-Icon klicken → **„MIDI-Konsole öffnen“**.
6. Beim ersten Öffnen fragt Chrome nach der Berechtigung für MIDI-Zugriff — erlauben.
7. MIDI-Controller anschließen (falls noch nicht geschehen) und die Seite neu laden.

## Projektstruktur

```
midi-macro-pad/
├── manifest.json
├── background.js     # Tab-Tracking + Ausführen der Aktion im aktiven Tab
├── popup.html/css/js # Kurzübersicht + Konsole öffnen
├── console.html/css/js # Hauptseite: MIDI-Verbindung, Learn-Mode, Mapping-Verwaltung
└── icons/
```

## Berechtigungen

- `storage` – Zuordnungen lokal speichern
- `tabs` – herausfinden, welcher Tab gerade aktiv ist
- `scripting` – Text/Tasten in den aktiven Tab einfügen
- `host_permissions: <all_urls>` – damit die Aktionen auf jeder Website funktionieren

Alle Daten bleiben lokal im Browser. Es gibt keinen Server und keine
Datenübertragung nach außen.

## Ideen für Erweiterungen

- Unterstützung für Control-Change-Nachrichten (Drehregler/Fader)
- Mehrere Profile (z. B. je nach Website unterschiedliche Belegung)
- Import/Export von Zuordnungen als JSON

Pull Requests willkommen!

## Lizenz

MIT – siehe [LICENSE](LICENSE).
