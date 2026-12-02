# SecureStart API

This Express API stores consultation requests and administrator accounts in MongoDB. The React client in `../client` submits public requests and uses administrator JWT authentication for inbox management.

## Setup

Requires Node.js 20+ and a running MongoDB instance. From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Set a private, random `JWT_SECRET` of at least 32 characters in `.env`. The example Mongo URI uses the database name `securestart`; MongoDB creates the database and collections when the first record is saved. Set `MONGODB_URI` to your own MongoDB connection string to use a hosted instance.

### Booking confirmation email

Client and admin booking emails use Gmail SMTP. Enable 2-Step Verification on the sender's Google account, create a Google App Password, and set `SMTP_PASSWORD` in `server/.env` to that app password (not the Gmail account password). The defaults in `.env.example` use `smtp.gmail.com` on port `465` with TLS. `SMTP_USER` and `SMTP_FROM_EMAIL` should be the authenticated Gmail address; `ADMIN_NOTIFICATION_EMAIL` defaults to the sender address. Do not commit `.env` or share the app password.

When SMTP credentials are absent, bookings still save and the API reports that email is not configured. If delivery fails, the booking remains confirmed and the client sees a notice; the server logs the failed recipient role. Booking emails include a responsive, table-based HTML layout and a plain-text alternative, with appointment time shown in Asia/Manila.

Initialize the required collections and indexes at any time with:

```powershell
npm run db:init
```

To create fictional client and admin sign-in samples, run:

```powershell
npm run create-sample-accounts
npm run db:seed
```

Enter separate passwords when prompted. They are stored as bcrypt hashes and are never committed. The sample admin is `admin@securestart.demo`; the sample client is `mongodb-modeling-demo@example.com`. The seed command reuses an active admin, creates one clearly labeled demo requester and consultation request, and adds two appointments and two follow-up notes. It is safe to rerun.

The API also initializes them automatically at startup. The database uses `admins` for administrator accounts (unique email index), `users` for requester profiles (unique email index), and `consultationrequests` for inbox entries (newest-first and per-user indexes). Each request references its requester through `userId`; the contact fields on the request are retained as a submission-time snapshot. Appointments reference the related consultation request through `consultationRequestId`; `createdBy` records an admin-created appointment and `bookedBy` records a client-created appointment. Quotes store the request/client relationship, checklist, findings, fixed-rate line items, pricing totals, validity, and client response status. Follow-up notes retain their admin creator through `createdBy`. Deleting a consultation request also removes its appointments and follow-up notes. Database initialization links existing requests to users, too. Deleting a request also deletes its quotes. Static service and rate-card choices do not need a separate collection.

Create the first admin interactively, then start the API:

```powershell
npm run create-admin -- admin@example.com
npm start
```

The admin password must be at least 12 characters. Admin credentials are stored as bcrypt hashes. Do not commit `.env` or use the example secret in a deployed environment.

## API

The default server listens on port `3001`; `CORS_ORIGIN` defaults to `http://localhost:5173`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/appointments/availability?date=YYYY-MM-DD` | Public | List hourly client booking slots and whether each is available in Asia/Manila time |
| `POST` | `/api/auth/login` | Public, rate-limited | Sign in a client or admin and return a role-scoped 8-hour JWT |
| `POST` | `/api/auth/client/register` | Public, rate-limited | Create a client profile; the password needs 12 characters, a number, and a symbol, up to 72 UTF-8 bytes |
| `POST` | `/api/auth/client/login` | Public, rate-limited | Exchange client email/password for an 8-hour JWT |
| `GET` | `/api/auth/client/me` | Client | Return the signed-in client profile |
| `POST` | `/api/requests` | Public, rate-limited | Submit a consultation request |
| `POST` | `/api/requests/client` | Client, rate-limited | Submit a request and book an available one-hour appointment |
| `GET` | `/api/requests/mine` | Client | List only the signed-in client's requests and appointments |
| `GET` | `/api/requests/:requestId/quotes` | Admin | List quotes for a request |
| `POST` | `/api/requests/:requestId/quotes` | Admin | Create and send a checklist-based quote; request must be Contacted |
| `GET` | `/api/quotes/mine` | Client | List only the signed-in client's quotes |
| `PATCH` | `/api/quotes/:quoteId/response` | Client | Accept or decline the client's unexpired quote |
| `GET` | `/api/requests?page=1&limit=25` | Admin | List requests, newest first |
| `PATCH` | `/api/requests/:id` | Admin | Update request details or status |
| `DELETE` | `/api/requests/:id` | Admin | Delete a request |
| `GET` | `/api/requests/:requestId/appointments` | Admin | List appointments for a request |
| `POST` | `/api/requests/:requestId/appointments` | Admin | Schedule an appointment |
| `PATCH` | `/api/requests/:requestId/appointments/:appointmentId` | Admin | Update appointment details or status |
| `DELETE` | `/api/requests/:requestId/appointments/:appointmentId` | Admin | Delete an appointment |
| `GET` | `/api/requests/:requestId/follow-up-notes` | Admin | List follow-up notes for a request |
| `POST` | `/api/requests/:requestId/follow-up-notes` | Admin | Add a follow-up note |

Send the login token on inbox calls as `Authorization: Bearer <token>`. Only active admin records can access the inbox and create quotes; quote creation is only available after a request is marked Contacted. Client accounts use a separate JWT role and can only access their profile, their own requests, and quotes attached to their own account. Quote prices are resolved server-side from `shared/quote-catalog.mjs`; submitted prices are never trusted. Phase 1 totals include discounts and tax, while Phase 2 prices are optional and excluded from the total. Clients can accept or decline a quote until it expires. Quotes are delivered in-app as a summary on the matching client request; email sending is not configured. Client appointment submissions require an available one-hour time in the future, Monday–Saturday from 9:00 AM to 3:00 PM in `Asia/Manila` (appointments end by 4:00 PM); overlapping active appointments are rejected. Fetch date-specific availability from `/api/appointments/availability?date=YYYY-MM-DD` before booking. Admin accounts are created through the server CLI, not public sign-up. Public consultation submissions cannot set the inbox status or database identifiers.

Appointments require `scheduledAt` as a date-time string; optional fields are `durationMinutes` (15–480, defaults to 60), `status` (`Scheduled`, `Completed`, `Cancelled`, or `No-show`), `location`, and an HTTP(S) `meetingLink`. Follow-up notes are created with a `body` string (1–4000 characters) and are retained as timestamped records.

## Validation

Run the API's focused validation tests with `npm test`. The React client calls the public submission endpoint and authenticated inbox endpoints.
