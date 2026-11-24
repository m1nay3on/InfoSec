# SecureStart — AI Project Context

Use this document as a starting point when assisting with this repository. Verify implementation details in the source files before making changes; the code is authoritative if this document becomes stale.

## Project overview

SecureStart is a small-business cybersecurity consultancy website. It has a React/Vite frontend, an Express API, and MongoDB persistence. Current workflows include public consultation requests, client/admin sign-in, an admin request inbox, appointments, follow-up notes, and checklist-based quotes that clients can accept or decline.

## Repository map

- `client/src/App.jsx` — Single-file React application: browser-history routing, navigation, auth/session state, landing and combined services/about page, admin inbox, consultation form, client account, and client request history.
- `client/src/styles.css` — Global and component styles, responsive layouts, and shared design tokens.
- `client/src/main.jsx` — React entry point; mounts `App` and imports the stylesheet.
- `client/index.html` — Vite HTML shell, metadata, and fonts.
- `server/src/index.js` — Loads configuration, connects to MongoDB, initializes collections/indexes, and starts Express.
- `server/src/app.js` — Express middleware, health endpoint, route mounting, and error handling.
- `server/src/routes/` — Authentication, consultation requests, appointments, and follow-up-note API routes.
- `server/src/models/` — Mongoose models for admins, users, requests, appointments, and notes.
- `shared/quote-catalog.mjs` — Single source of truth for quote checklist items, fixed rate card, priorities, and service recommendations.
- `server/src/middleware/` — Role-specific JWT authentication (`admin-auth.js`, `client-auth.js`).
- `server/src/services/users.js` — Finds or creates requester profiles by normalized email.
- `server/src/validation.js` — Request, appointment, and follow-up-note validation.
- `server/test/` — Node test-runner tests for access control, auth validation, model relationships, and request validation.
- `README.md`, `server/README.md` — Setup, scripts, and endpoint documentation.

## Stack and commands

- Node.js 20+ (ES modules).
- Frontend: React 19 and Vite 6.
- Backend: Express 4, Mongoose 8, MongoDB, bcryptjs, JWT, Helmet, CORS, and express-rate-limit.

From the repository root, `npm run dev` starts the API using `npm --prefix server run dev`. The MongoDB service and `server/.env` must already be configured.

Run the frontend separately:

```powershell
cd client
npm install
npm run dev
```

Build the frontend with `npm run build` from `client/`.

Run API tests with `npm test` from `server/`.

The API defaults to `http://localhost:3000/api`; the client uses `VITE_API_URL` if set, otherwise it uses that default. Set `CORS_ORIGIN` in `server/.env` to the exact browser origin used by Vite (for example `http://localhost:5173`). Vite may choose another port if its default is occupied.

Required server configuration:

- `MONGODB_URI`
- `JWT_SECRET` (at least 32 characters)
- Optional `PORT` (defaults to `3000`)
- Optional `CORS_ORIGIN` (defaults to `http://localhost:5173`)

Never put real credentials, secrets, or `.env` values in source control or generated documentation.

## Frontend behavior

`App.jsx` implements lightweight client-side routing with `window.history.pushState` and `popstate`; there is no routing library. Current paths:

- `/` — Public landing page; this remains the default entry page.
- `/services` — Combined service descriptions, process, company, and team information; `/about` redirects here for compatibility.
- `/login` — One sign-in form for admins and clients; client registration is available here.
- `/account` — Signed-in client profile.
- `/my-requests` — Signed-in client request history, request details/status, appointment schedule, and related quote summaries with accept/decline actions.
- `/requests` — Admin-only consultation request inbox. A request must be `Contacted` before quote creation. Admin sign-out is in the top navigation; the API independently enforces admin authorization.

Authenticated clients' **Get a free consultation** and **Talk with our team** actions open the existing request modal. Admins do not see a consultation CTA. A guest is sent to `/login` instead. On a successful login, admins go to `/requests`, while clients go to `/account`.

Session state is stored in browser `sessionStorage`:

- `securestart-admin-token`
- `securestart-client-token`
- `securestart-client-profile`

Admin and client sessions have distinct keys and JWT roles. Do not treat frontend route guards or hidden links as access control; authorization belongs in API middleware.

## API and data model

The API mounts `/api/auth`, `/api/requests`, and `/api/quotes`; `GET /api/health` returns `{ "status": "ok" }`.

### Authentication

- `POST /api/auth/login` — Authenticates either an active admin or a client by normalized email and password; responds with a role-scoped 8-hour JWT.
- `POST /api/auth/client/register` — Creates a client account and returns a client JWT. Passwords must be at least 12 characters and no more than 72 UTF-8 bytes.
- `POST /api/auth/client/login` — Client-only login endpoint retained alongside the unified login.
- `GET /api/auth/client/me` — Returns the profile associated with a client JWT.
- Auth routes are rate-limited. Passwords are stored as bcrypt hashes; `User.passwordHash` is excluded from normal queries by default.
- Admin registration is not public. Admins are created by local CLI scripts (`npm run create-admin -- admin@example.com` or the sample account script).

### MongoDB collections and relationships

- `admins` — Admin email, bcrypt password hash, active flag.
- `users` — Client/requester name, company, unique normalized email, optional bcrypt password hash.
- `consultationrequests` — Request contact snapshot, service, message, status, timestamps, and required `userId` reference.
- `appointments` — Appointment fields, required request reference, and either an admin `createdBy` or client `bookedBy` reference.
- `quotes` — Request/client-linked quote snapshots, checklist, findings, fixed-rate line items, pricing totals, validity, and response status.
- `followupnotes` — Note body, required request reference, and required admin creator reference.

Database initialization creates indexes and links older unassociated requests to user profiles. The user relationship helper upserts profiles by email; public request submission may create/update a requester profile before creating a request.

### Consultation requests

- `POST /api/requests` — Public, rate-limited submission. Status and database IDs are not accepted as client input.
- `POST /api/requests/client` — Client-authenticated, rate-limited request and one-hour appointment booking. Enforces future Monday–Saturday slots from 9 AM through 3 PM in `Asia/Manila`, and rejects overlaps.
- `GET /api/requests/mine` — Client-authenticated history for the authenticated `userId` only, including request-linked appointments.
- `GET /api/requests?page=1&limit=25` — Admin-only listing; page is positive, limit is 1–100.
- `PATCH /api/requests/:id` — Admin-only partial update; supports request fields and status.
- `DELETE /api/requests/:id` — Admin-only deletion; also deletes related appointments, follow-up notes, and quotes.
- `GET /api/requests/:requestId/quotes` and `POST /api/requests/:requestId/quotes` — Admin-only quote list/create. Creation requires request status `Contacted`.
- `GET /api/quotes/mine` — Client-only list for authenticated client ownership.
- `PATCH /api/quotes/:quoteId/response` — Client accepts or declines their unexpired quote.
- Allowed service values: `Security assessment`, `Team awareness`, `Incident readiness`, `Not sure yet`.
- Allowed request statuses: `New`, `Contacted`, `Scheduled`.

### Service quotes

- The admin inbox has no consultation CTA; sign-out is in the top navigation.
- A request must be marked `Contacted` before the admin can prepare a quote.
- All 21 checklist controls require `Y`, `P`, `N`, or `U`. `N` is Critical for A2/C1/C2/F1 and High for other controls; `P` is Medium; `U` is Uncertain and recommends SA-01. `Y` items are omitted.
- Critical/High findings recommend Phase 1 services; Medium findings recommend optional Phase 2 services. Admins can adjust phases and quantities before sending.
- The fixed rate card and recommendation mappings live in `shared/quote-catalog.mjs`. The API recalculates item prices and totals from that catalog rather than trusting browser-supplied prices.
- Per-user and per-device quantities must match the employee/device counts. Currency, validity, tax, and discount are provided by the admin.
- Phase 1 total is subtotal minus discount plus tax; Phase 2 is priced separately and excluded. Clients see each concise quote summary on its matching request in `/my-requests`, can download a branded PDF with aligned pricing columns and an embedded OFL-licensed Arimo font (Arial-compatible), and may accept or decline before expiry.
- Quote delivery is in-app to the client's request history; no email-sending integration is configured. The former `/my-quotes` path redirects to the account.

### Appointments and follow-up notes

Both use nested routes under `/api/requests/:requestId/...` and require an admin JWT. Client bookings use a separate authenticated endpoint and associate appointments through `bookedBy`; client history does not expose admin-only join links.

- Appointments: admin list, create, update, and delete. Duration is 15–480 minutes; status is `Scheduled`, `Completed`, `Cancelled`, or `No-show`. Client-created bookings are one hour and must fit within Monday–Saturday, 9 AM–4 PM in `Asia/Manila`; the latest start is 3 PM.
- Follow-up notes: list and create. Body length is 1–4000 characters; there are currently no update/delete note endpoints.

## Authentication and authorization invariants

- The API is the security boundary. Protect every private endpoint with the appropriate middleware and verify role and resource ownership in the backend.
- Admin-only operations use `requireAdmin`; client identity is established by `requireClient`.
- Client tokens must not grant access to the request inbox or admin nested routes.
- Never create public admin-signup functionality.
- Do not return password hashes in API responses.
- Use explicit validation and errors; avoid silently allowing invalid fields.

## Change and validation guidance

- Read the existing implementation and tests before editing; follow local naming, formatting, component, and API patterns.
- Keep changes scoped and preserve current routes and UX unless the request explicitly changes them.
- For backend behavior, add focused tests under `server/test/` and run `npm test` from `server/`.
- For frontend changes, run `npm run build` from `client/`; verify responsive behavior and important interactions when practical.
- Do not commit generated secrets, local `.env`, or temporary test accounts. The `client/dist/` directory may contain generated build assets; inspect Git status and follow existing repository tracking before changing or reverting any generated files.
