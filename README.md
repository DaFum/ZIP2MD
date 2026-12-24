# ZIP2MD

**100 % clientseitige ZIP-zu-Markdown Konvertierung.**

ZIP2MD ist eine moderne Web-App, mit der Sie eine ZIP-Datei im Browser entpacken, Dateien filtern und alle ausgewählten Inhalte als strukturiertes Markdown-Dokument exportieren können. Alle Verarbeitung erfolgt lokal — es werden keine Daten an einen Server gesendet.

## Features

- **Drag & Drop Upload** für ZIP-Dateien
- **Interaktiver Dateibaum** mit Checkboxen (einzeln & pro Ordner)
- **Automatische Binär-Erkennung** (Bilder, PDFs, Archive, Null-Byte-Prüfung)
- **Smart-Ignore-Filter** (node_modules, .git, dist, Lockfiles, etc.)
- **Konfigurierbare Filter** (Dateiname, Max. Dateigröße)
- **Markdown-Generierung** mit:
  - Optionalem Header (Archivname, Dateianzahl, Zeitstempel)
  - ASCII-Verzeichnisbaum
  - Automatischem Sprach-Erkennung für Code-Blocks
  - Sichere Code-Fence-Logik (4 Backticks bei eingebetteten ``` )
- **Live-Telemetrie** (Dateien, Größe, Zeilen, LLM-Token-Schätzung)
- **Doppelansicht** (Raw Markdown & gerenderte Vorschau)
- **Copy & Download** als .md-Datei
- **Beispiel-ZIP** zum sofortigen Testen
- **Dark Developer Theme** (Obsidian/Smaragdgrün)
- **Responsiv** mit Mobile-Tabs

## Single-File-Version

`zip2md.html` ist ein vollständig eigenständiges Build: Alle Styles, Scripts und Bibliotheken (JSZip, marked, DOMPurify) sind inline eingebettet. Die Datei funktioniert **offline** — einfach im Browser öffnen, keine Netzwerkzugriffe, keine weiteren Dateien nötig. (System-Schriften anstelle von Webfonts.)

`zip2md.html` wird aus den Quellen **generiert** und nicht manuell editiert. Nach jeder Änderung an `index.html`, `css/` oder `js/`:

```bash
node scripts/build-single-file.js          # zip2md.html neu generieren
node scripts/build-single-file.js --check  # Sync prüfen (Exit 1 bei veraltetem Stand, für CI geeignet)
```

Das Skript benötigt keine Dependencies und keinen Netzwerkzugriff; die Bibliotheken sind in `vendor/` gepinnt (Details: `vendor/README.md`).

## Verwendung

1. Öffnen Sie `index.html` im Browser (kein Server oder Build-Schritt nötig) oder nutzen Sie die Single-File-Version `zip2md.html`
2. Laden Sie eine ZIP-Datei per Drag & Drop oder klicken Sie auf „Beispiel-ZIP"
3. Filtern Sie Dateien im linken Dateibaum
4. Passen Sie die Markdown-Optionen in der Toolbar an
5. Kopieren oder laden Sie das generierte Markdown herunter

## Technik

- **Reines HTML/CSS/JavaScript** — kein Framework, kein Build-Schritt
- [JSZip](https://stuk.github.io/jszip/) für clientseitige ZIP-Verarbeitung
- [Marked](https://marked.js.org/) für Markdown-Rendering
- Inter/Font via Google Fonts

## Projektstruktur

```
zip2md/
├── index.html          # Haupt-HTML
├── css/
│   └── styles.css      # Dark Theme Styles
├── js/
│   ├── utils.js        # Hilfsfunktionen (Formatierung, Erkennung, etc.)
│   ├── zip-handler.js  # ZIP-Extraktion & Binär-Erkennung
│   ├── markdown-generator.js  # Markdown-Generierung
│   ├── file-tree.js    # Interaktiver Dateibaum
│   └── app.js          # Haupt-Anwendungslogik
└── README.md
```

## Datenschutz

Alle Verarbeitung erfolgt **100 % lokal im Browser**. Es werden keine Dateien hochgeladen, keine Tracking-Cookies gesetzt und keine externe API aufgerufen (abgesehen vom initialen Laden der CDN-Bibliotheken).

Die HTML-Vorschau wird mit **DOMPurify** gesäubert: Skripte und aktive Inhalte werden entfernt, und eine Tag-/Attribut-Blockliste verhindert das Nachladen von Ressourcen (Bilder, iframes, Styles, `src`-Attribute) — die Offline-Guarantee gilt auch für die Vorschau.

## Lizenz

MIT
