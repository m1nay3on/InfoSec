# SecureStart

A business website concept for SecureStart, a cybersecurity consultancy for small businesses.

## Project structure

- `client/` — React 19 + Vite website and consultation-request demo.
- `server/` — Express API with MongoDB persistence and admin-only inbox management.

## Website pages

- `/` — Home
- `/services` — Combined services and about information (`/about` redirects here)
- `/requests` — Consultation request inbox
- `/login` — Client and administrator sign-in, plus client registration
- `/account` — Signed-in client profile
- `/my-requests` — Signed-in clients' request history, appointment schedule, and related quote summaries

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

## Run the API server

From the repository root, start the API with:

```powershell
npm run dev
```

The server requires MongoDB and a configured `server/.env` file. See [server setup](./server/README.md) for the initial configuration.

## Consultation requests

The website submits consultation requests through the API. The public form writes to MongoDB, while the protected **Request inbox** requires an administrator sign-in. See [server/README.md](./server/README.md) to configure the API.

Client accounts can be created from `/login`; administrators sign in through the same form and are sent to the protected request inbox. After an admin marks a request Contacted, they can prepare a checklist-based quote from the fixed rate card. The quote appears as a summary on the matching client request, where the client can download a branded PDF using an embedded, Arial-compatible font or accept or decline it. Admin accounts are created through the server CLI, not public sign-up. To create fictional client and admin sample accounts, run `npm run create-sample-accounts` from `server/`; choose passwords when prompted.

## Connect the frontend and backend

Public consultation requests use `POST /api/requests`. Signed-in clients can book appointments, view their own request history, and view/respond to quote summaries attached to requests through `POST /api/requests/client`, `GET /api/requests/mine`, and `/api/quotes/mine`. The Request inbox and quote creation require an administrator JWT.

1. Configure and start MongoDB plus the API from `server/` as described in [server/README.md](./server/README.md).
2. Start the client from `client/` with `npm run dev`.
3. Open `http://localhost:5173/requests` and sign in with an administrator account, or open `/login` for client sign-in and registration.

The client uses `VITE_API_URL` when set; otherwise it defaults to `http://localhost:3001/api`. You can set it in `client/.env.local`:

```text
VITE_API_URL=http://localhost:3001/api
```
