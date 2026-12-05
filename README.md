
# ChatSpace

ChatSpace ist eine moderne Web-Chat-Anwendung mit HTML, CSS, JavaScript und Supabase.

## Funktionen

- Registrierung und Anmeldung
- Benutzerprofile und Benutzernamen
- Öffentliche Foren
- Private Einzel-Chats
- Echtzeit-Nachrichten über Supabase Realtime
- Responsive Design für Desktop und Smartphone
- Geschützte Datenbankzugriffe über Row Level Security

## Projektstruktur

```text
chatspace/
├── index.html
├── styles.css
├── app.js
├── supabase-config.js
├── README.md
├── assets/
│   ├── logo.svg
│   └── favicon.svg
└── database/
    └── schema.sql
```

## Voraussetzungen

- Ein Supabase-Projekt
- Ein GitHub-Konto
- Ein GitHub-Repository
- Ein Browser

## Supabase einrichten

1. Öffne dein Supabase-Projekt.
2. Öffne den SQL Editor.
3. Öffne die Datei `database/schema.sql`.
4. Kopiere den SQL-Code in den Editor.
5. Führe das SQL aus.

Die Datei ergänzt die Datenbank um die Funktion zum sicheren Erstellen privater Chats.

Die übrigen Tabellen und RLS-Regeln müssen bereits eingerichtet sein.

## Supabase-Konfiguration

In `supabase-config.js` stehen die Projekt-URL und der Publishable Key.

Diese Werte müssen zu deinem Supabase-Projekt passen.

Verwende niemals einen Secret Key oder Service-Role-Key im Browser.

## Auth-Einstellungen

Öffne in Supabase:

Authentication → URL Configuration

Trage deine spätere GitHub-Pages-Adresse als Site URL ein.

Beispiel:

`https://DEIN-GITHUB-NAME.github.io/chatspace/`

Ergänze die passende Adresse unter Redirect URLs.

Wenn E-Mail-Bestätigung aktiviert ist, müssen neue Benutzer ihre E-Mail-Adresse bestätigen.

## GitHub veröffentlichen

1. Erstelle ein privates Repository mit dem Namen `chatspace`.
2. Lade alle Projektdateien hoch.
3. Öffne Settings → Pages.
4. Wähle als Source `Deploy from a branch`.
5. Wähle den Branch `main`.
6. Wähle als Ordner `/ (root)`.
7. Speichere die Einstellungen.

GitHub Pages stellt die Website anschließend bereit.

Hinweis: Ein privates Repository bedeutet nicht automatisch, dass die veröffentlichte Website privat ist. Prüfe die GitHub-Pages-Sichtbarkeit und die Einstellungen deines Tarifs.

## Sicherheit

- Supabase Row Level Security muss für alle relevanten Tabellen aktiviert sein.
- Private Nachrichten dürfen ausschließlich für Mitglieder einer Unterhaltung lesbar sein.
- Die Erstellung privater Chats erfolgt über eine Datenbankfunktion.
- Der Browser erhält niemals einen Service-Role-Key.

Die Nachrichten sind durch Datenbankberechtigungen geschützt, aber nicht Ende-zu-Ende-verschlüsselt.

Vor einem öffentlichen Start sollten zusätzlich Moderation, Spam-Schutz, Datenschutzinformationen und Wiederherstellung vergessener Passwörter eingerichtet werden.

## Technologie

- HTML5
- CSS3
- JavaScript
- Supabase Auth
- Supabase PostgreSQL
- Supabase Realtime
- GitHub Pages
