# Neon Raid

[Direkt spielen](https://neon-raid-arcade.vercel.app/) · Deutsch · Mobil und Desktop · ohne Werbung

Du startest mit einem von drei Spielstilen. Der Sammler lädt die Brücke an Bot-Toren auf. Der Draufgänger erhält für spätes Ausweichen acht Kontersalven. Beim Mechaniker kommen nach jeder Welle drei Bots dazu. Nach Welle 1, 3 und 5 wählst du eines von drei zufälligen Extras. Die Vorschau zeigt dir die nächste Spurverteilung.

- **Angriff** stoppt die Horde. Weiche roten Feldern aus. Ein gelungenes Manöver verdoppelt den Schaden der nächsten vier Angriffssalven.
- **Beute** bringt Bots, Münzen, Schutzschilde und Schnellfeuer. Vier Bots aus den Toren füllen die Anzeige und aktivieren den Feuerschub.
- **Brücke** verdoppelt oder verdreifacht kleine Teams. Pro Ladung kommen höchstens 12 oder 18 Bots dazu. Mit 99 Bots löst die Brücke einen EMP aus, der Gegner zurückstößt und ihnen 24 Prozent ihrer maximalen Lebenspunkte abzieht.

Ein Tipp steuert die gewählte Position an. Zum Verschieben kannst du überall auf dem Spielfeld ziehen. Beim Loslassen bleibt das Team stehen. Genau auf der Trennlinie erhalten beide Spuren je 58 Prozent der normalen Stärke. Am Desktop helfen die Pfeiltasten in halben Schritten, die Tasten 1–3 und P für Pause.

Nach fünf Wellen triffst du auf den Boss des Bezirks. Titan blockiert benachbarte Spuren, Vektor wechselt zwischen Mitte und Außenbahnen, Inferno feuert quer über die Brücke und Phantom tauscht bei halbem Leben Angriff und Brücke.

Nach dem Run verfallen Spielstil und Extras. In der Werkstatt kaufst du dauerhafte Verbesserungen, auch direkt nach einer Niederlage. Tippe auf die Levelanzeige, um eine Strecke erneut zu spielen. Abgeschlossene Level bringen bei Wiederholung 35 Prozent der regulären Münzen. Teamfarben öffnest du über das Shirt.

## Heute

Alle spielen am selben lokalen Kalendertag mit neun Bots, demselben Stil, denselben Wellen, Extras und demselben Boss. Zum Start gilt Doppelfokus, Schutzfeld, Zwillinge oder Turbo. Am 31.12. zündet jede vierte Angriffssalve das Silvesterfeuer. Versuche und Tagesrekord bleiben lokal, die Kampagne bleibt unverändert. Teile dein Ergebnis als Link zum Duell. Nach jeder Welle siehst du den Abstand zum gleichen Zwischenstand. Am Ende zählt die Gesamtpunktzahl. Mit „Revanche teilen“ schickst du deinen Lauf zurück. Der Link gilt auch noch am nächsten Tag für den ursprünglichen Lauf.

Schaden bringt anteilig bis zu 1.000 Punkte pro Welle und 2.000 beim Boss. Ein Sieg bringt weitere 1.000 Punkte. Jeder Bot im größten Team und jeder Bot im Ziel zählt 10 Punkte.

### Partyrunde

Unter „Heute“ → „Partyrunde“ zwei bis acht unterschiedliche Namen eingeben. Gebt das Handy weiter und tippt erst selbst auf „Ich bin bereit“. Alle spielen den Tageslauf vom Rundenstart, auch über Mitternacht. Der Abstand bezieht sich auf den ersten Platz. Die persönlichen Versuche und Rekorde bleiben unberührt.

Beim Appwechsel pausiert das Spiel. Nach einem Neuladen darf die aktuelle Person neu starten, damit ein technischer Abbruch keinen Versuch kostet. Abgeschlossene Läufe bleiben gewertet. Bei der Übergabe zeigt „Runde beenden“ nach Bestätigung das bisherige Ergebnis. „Nochmal“ startet mit dem letzten Platz und dem jetzt aktuellen Tageslauf. Namen bleiben auf diesem Gerät und werden beim Verlassen des Treppchens über „Zur Basis“ oder die Zurück-Taste gelöscht.

## Auf dem Handy

Die Seite einmal vollständig online laden. Der Service Worker speichert die benötigten Dateien für spätere Offline-Starts. Bei iOS im Teilen-Menü „Zum Home-Bildschirm“ wählen. Spielstände sind lokal an Browser und Gerät gebunden. Das Löschen der Websitedaten löscht auch den Spielstand.

## Entwicklung

Benötigt Node.js 22.12+ und einen Browser mit WebGL 2.

```sh
npm install
npm run dev
npm test
node scripts/play-daily.js  # 120 Tage mit drei Spielweisen und alternativen Routen bei Niederlagen
npm run build
npm run preview
```

Der Produktionsbuild erzeugt die statischen Dateien in `dist` samt Offline-Cache. Vercel nutzt die Konfiguration aus `vercel.json`. Es gibt kein Backend und keine benötigten App-Schlüssel.

| Datei | Aufgabe |
| --- | --- |
| `src/game.js` | Simulation, Zufallsverteilung, Fähigkeiten, Wirtschaft |
| `src/main.js` | Eingabe, Dialoge, Spielfluss und lokaler Spielstand |
| `src/party.js`, `src/party-ui.js` | Reihenfolge, Wertung und Dialoge der Partyrunde |
| `src/view.js` | 3D-Szene und Effekte mit Three.js |
| `src/models.js`, `src/sky.js` | Geometrien und Küstenpanorama |
| `src/sound.js` | Synthesizer für Spieleffekte |
| `test/game.test.js` | Reproduzierbare Tests der Spielregeln |

Modelle, Spielwelt und Töne entstehen im Code. Die Lizenzen für Three.js, Barlow und Barlow Condensed liegen in `public`.
