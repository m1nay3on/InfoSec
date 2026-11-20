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

## Consultation requests

The website submits consultation requests through the API. The public form writes to MongoDB, while the protected **Request inbox** requires an administrator sign-in. See [server/README.md](./server/README.md) to configure the API.

## Connect the frontend and backend

The client submits consultation requests to `POST /api/requests`. The Request inbox uses `GET /api/requests` and requires an administrator JWT for listing, editing, status changes, and deletion.

1. Configure and start MongoDB plus the API from `server/` as described in [server/README.md](./server/README.md).
2. Start the client from `client/` with `npm run dev`.
3. Open `http://localhost:5173/requests` and sign in with an administrator account created by `npm run create-admin -- admin@example.com`.

The client uses `VITE_API_URL` when set; otherwise it defaults to `http://localhost:3000/api`. You can set it in `client/.env.local`:

```text
VITE_API_URL=http://localhost:3000/api
```
