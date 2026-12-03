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
