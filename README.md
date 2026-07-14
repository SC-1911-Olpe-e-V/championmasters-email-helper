# Champion Masters — Email Helper

Lokales Tool zum Versenden von E-Mails aus HBS-Templates über Google SMTP (App-Passwort).

- **Backend:** NestJS (`/backend`) — lädt Templates, rendert HBS, versendet via nodemailer
- **Frontend:** Nuxt 4 (`/frontend`) — Template-Auswahl, dynamische Platzhalter-Felder, Senden

> Läuft rein lokal. Sensible Daten (App-Passwort) liegen in `backend/.env`.

## Voraussetzungen

- Node.js ≥ 20 (getestet mit Node 22)
- Ein Google-Konto mit **2-Faktor-Authentifizierung** und einem **App-Passwort**
  (erstellen unter <https://myaccount.google.com/apppasswords>)

## Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # bzw. die bereits vorhandene .env bearbeiten
```

Trage in `backend/.env` deine Werte ein:

```
SMTP_USER=deine-adresse@gmail.com
SMTP_PASS=dein-16-stelliges-app-passwort
MAIL_FROM="Champion Masters <deine-adresse@gmail.com>"
```

Starten:

```bash
npm run start:dev      # http://localhost:3001
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev            # http://localhost:3000
```

Öffne <http://localhost:3000>, wähle ein Template, fülle die Platzhalter und sende.

## Templates definieren

Ein Template besteht aus **zwei Dateien** in `backend/templates/`:

- `<name>.json` — Metadaten (Betreff + Platzhalter)
- `<name>.hbs` — der HTML-Body (Handlebars)

Beispiel `welcome.json`:

```jsonc
{
  "id": "welcome",                 // eindeutige ID (im Select / API)
  "name": "Willkommens-Mail",      // Anzeigename
  "template": "welcome.hbs",       // HBS-Datei im selben Ordner
  "subject": "Willkommen, {{firstName}}!",  // Platzhalter erlaubt
  "placeholders": [
    { "key": "firstName", "label": "Vorname",  "type": "text",     "required": true,  "default": "" },
    { "key": "message",   "label": "Nachricht", "type": "textarea", "required": false, "default": "Hi!" }
  ]
}
```

Platzhalter-`type`: `text` | `textarea` | `email` | `number` — steuert das Eingabefeld im Frontend.
Im HBS werden die Werte mit `{{key}}` eingesetzt; `{{#if key}}…{{/if}}` funktioniert wie üblich.

Neue Templates werden beim Neustart des Backends automatisch geladen und im Frontend angezeigt.

## API

| Methode | Pfad          | Beschreibung                                           |
| ------- | ------------- | ------------------------------------------------------ |
| `GET`   | `/templates`  | Alle Templates (id, name, subject, placeholders)       |
| `POST`  | `/mail/send`  | `{ templateId, to, placeholders }` → rendert & sendet  |

`to` darf **mehrere Empfänger** enthalten, getrennt durch Semikolon (`;`), z. B.
`"a@example.com; b@example.com"`. Jede Adresse wird einzeln validiert.

## Konfiguration

| Datei                | Variable            | Bedeutung                              |
| -------------------- | ------------------- | -------------------------------------- |
| `backend/.env`       | `SMTP_*`, `MAIL_FROM` | SMTP-Zugang & Absender                |
| `backend/.env`       | `PORT`              | Backend-Port (Standard 3001)           |
| `backend/.env`       | `CORS_ORIGIN`       | erlaubte Frontend-Origin (Std. :3000)  |
| `frontend/.env`      | `NUXT_PUBLIC_API_BASE` | Backend-URL fürs Frontend           |
