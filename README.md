# Mannschaftskasse

Web-App für die Mannschaftskasse: Strafen, Getränke, Zahlungen, Kassenbuch und Monatsbericht als PDF.

Adresse: https://teamtaler.org

- Läuft im Browser und lässt sich auf dem Handy zum Startbildschirm hinzufügen.
- Kein Konto, kein Server: Alle Daten bleiben im Browser auf dem jeweiligen Gerät (IndexedDB).
- Dieses Repository enthält nur den Programmcode, keine Kassendaten.
- Sicherung: Unter „Verwaltung“ eine Sicherungsdatei (.json) herunterladen und woanders aufbewahren.
- Übernahme aus der bisherigen PC-App: Datei `Daten/mannschaftskasse.sqlite` unter „Verwaltung › Sicherung oder PC-Daten übernehmen“ auswählen.

Nach Änderungen an den Dateien in `sw.js` die `VERSION` erhöhen, damit installierte Apps das Update laden.

Verwendete Bibliotheken (im Ordner `vendor/`, mit Lizenzen): jsPDF, jsPDF-AutoTable, sql.js.

Symbole im Strafenkatalog: [Uicons by Flaticon](https://www.flaticon.com/uicons) (Auswahl als Schriftdatei in `vendor/uicons/`). Die Flaticon-Lizenz verlangt eine Nennung; sie steht in der App unter „Verwaltung“ und hier.

Schrift: [Inter](https://rsms.me/inter/) (SIL Open Font License 1.1, siehe `vendor/LICENSE-inter.txt`), als Auswahl in `vendor/inter/`.

## Optionaler Strafe-melden-Link

Unter „Verwaltung › Strafe-melden-Link“ entsteht ein kurzer Link für die WhatsApp-Gruppe (`/m/#…`, ältere Links über `melden.html` gehen weiter). Mitspieler wählen einmal, wer sie sind, und melden dann Strafe und Spieler, ohne App und ohne Sync-Code. Die Meldungen erscheinen in der Übersicht unter „Neue Meldungen“, wo der Kassenwart Doppeltes streicht und den Rest bucht. Funktioniert auch ohne Cloud-Synchronisation. Hinter dem # steht nur ein Geheimnis aus 22 Zeichen (128 Bit); Server-Kennung und Schlüssel werden daraus abgeleitet, der Server sieht das Geheimnis nie.

- Vornamen, Strafen und Meldungen werden mit AES-GCM verschlüsselt. Der Schlüssel steckt nur im Link hinter dem `#`. Beträge und Kontostände werden nie übertragen.
- Lesen und Bestätigen der Meldungen geht nur mit dem Besitzer-Schlüssel, der in den Kassendaten liegt (`meta.reportLink`).
- Server-Teil: Tabellen `mk_report_link`, `mk_report` und Funktionen `mk_rl_*` in `supabase-setup.sql`.

## Optionale Cloud-Synchronisation

Standardmäßig bleiben alle Daten auf dem Gerät. Wer die Kasse auf mehreren Handys nutzen will, kann unter „Verwaltung › Cloud-Synchronisation“ die Synchronisation einschalten.

- Die Daten werden auf dem Gerät mit AES-GCM verschlüsselt. Der Server speichert nur unlesbaren Text. Schlüssel und Zugang stecken im Sync-Code, der nie hochgeladen wird.
- Server: ein kostenloses [Supabase](https://supabase.com)-Projekt ist voreingestellt (`DEFAULT_SERVER` in `sync.js`), man muss nur „Einschalten“ tippen. Wer einen eigenen Server will: `supabase-setup.sql` im SQL-Editor ausführen und „Project URL“ sowie „publishable key“ in der App unter „Eigenen Server verwenden“ eintragen.
- Weitere Geräte verbinden sich über „Gerät hinzufügen“ → Sync-Code.
- Gleichzeitige Änderungen auf zwei Geräten werden zusammengeführt: Das spätere Gerät holt den neuen Stand und wendet seine Änderungen erneut an.
