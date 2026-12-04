# Mannschaftskasse

Web-App für die Mannschaftskasse: Strafen, Getränke, Zahlungen, Kassenbuch und Monatsbericht als PDF.

- Läuft im Browser und lässt sich auf dem Handy zum Startbildschirm hinzufügen.
- Kein Konto, kein Server: Alle Daten bleiben im Browser auf dem jeweiligen Gerät (IndexedDB).
- Dieses Repository enthält nur den Programmcode, keine Kassendaten.
- Sicherung: Unter „Verwaltung“ eine Sicherungsdatei (.json) herunterladen und woanders aufbewahren.
- Übernahme aus der bisherigen PC-App: Datei `Daten/mannschaftskasse.sqlite` unter „Verwaltung › Sicherung oder PC-Daten übernehmen“ auswählen.

Nach Änderungen an den Dateien in `sw.js` die `VERSION` erhöhen, damit installierte Apps das Update laden.

Verwendete Bibliotheken (im Ordner `vendor/`, mit Lizenzen): jsPDF, jsPDF-AutoTable, sql.js.

Symbole im Strafenkatalog: [Uicons by Flaticon](https://www.flaticon.com/uicons) (Auswahl als Schriftdatei in `vendor/uicons/`). Die Flaticon-Lizenz verlangt eine Nennung; sie steht in der App unter „Verwaltung“ und hier.

## Optionale Cloud-Synchronisation

Standardmäßig bleiben alle Daten auf dem Gerät. Wer die Kasse auf mehreren Handys nutzen will, kann unter „Verwaltung › Cloud-Synchronisation“ die Synchronisation einschalten.

- Die Daten werden auf dem Gerät mit AES-GCM verschlüsselt. Der Server speichert nur unlesbaren Text. Schlüssel und Zugang stecken im Sync-Code, der nie hochgeladen wird.
- Server: ein kostenloses [Supabase](https://supabase.com)-Projekt ist voreingestellt (`DEFAULT_SERVER` in `sync.js`), man muss nur „Einschalten“ tippen. Wer einen eigenen Server will: `supabase-setup.sql` im SQL-Editor ausführen und „Project URL“ sowie „publishable key“ in der App unter „Eigenen Server verwenden“ eintragen.
- Weitere Geräte verbinden sich über „Gerät hinzufügen“ → Sync-Code.
- Gleichzeitige Änderungen auf zwei Geräten werden zusammengeführt: Das spätere Gerät holt den neuen Stand und wendet seine Änderungen erneut an.

## Push-Benachrichtigungen (optional)

Unter Verwaltung › Benachrichtigungen lassen sich Erinnerungen für den Kassenwart einschalten: Monatsabrechnung, offene Beträge, Sicherung, Geburtstage, Sonderkassen und eigene Erinnerungen, jeweils mit Zeitpunkt und Wiederholung. Sie kommen nur auf die eigenen Geräte, nicht an die Spieler. Auf dem iPhone funktioniert das ab iOS 16.4, wenn die Kasse über „Zum Home-Bildschirm“ als App geöffnet wird.

Die App berechnet die nächsten Termine (120 Tage) selbst und legt nur Zeitpunkt, Titel und Text auf dem Server ab. Kassendaten werden nicht übertragen. Bei jedem Öffnen der App werden die Termine aktualisiert. Server-Teil: `supabase-push.sql` und die Edge Function in `supabase/functions/mk-push-send`. Läuft im kostenlosen Supabase-Plan.
