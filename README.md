# SecureStart

A frontend-only business website concept for SecureStart, a cybersecurity consultancy for small businesses.

## Project structure

- `client/` — React 19 + Vite website and consultation-request demo.
- `server/` — Reserved for a future Express and MongoDB backend; no server is implemented.

## Website pages

- `/` — Home
- `/services` — Services and how the process works
- `/about` — About SecureStart
- `/requests` — Consultation request inbox

The navigation uses separate page URLs. The browser back and forward buttons work between pages.

## Run the frontend

```powershell
cd client
npm install
npm run dev
```

To create a production build:

```powershell
npm run build
```

## Consultation request demo

Open **Request inbox** in the top navigation to create, read, update, and delete sample consultation requests. The demo uses browser local storage and is not connected to a database. Do not enter real or sensitive client information.
