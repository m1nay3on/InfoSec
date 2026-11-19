# SecureStart

A business website concept for SecureStart, a cybersecurity consultancy for small businesses.

## Project structure

- `client/` — React 19 + Vite website and consultation-request demo.
- `server/` — Express API with MongoDB persistence and admin-only inbox management.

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

The client is not connected to the API yet. Its **Request inbox** still uses browser local storage and sample data; it is a public demo, not the protected server inbox. Do not enter real or sensitive client information there. See [server/README.md](./server/README.md) to set up the separate API.
