# SecureStart API

This Express API stores consultation requests and administrator accounts in MongoDB. The React client in `../client` submits public requests and uses administrator JWT authentication for inbox management.

## Setup

Requires Node.js 20+ and a running MongoDB instance. From this directory:

```powershell
npm install
Copy-Item .env.example .env
```

Set a private, random `JWT_SECRET` of at least 32 characters in `.env`. The example Mongo URI uses the database name `securestart`; MongoDB creates the database and collections when the first record is saved. Set `MONGODB_URI` to your own MongoDB connection string to use a hosted instance.

Initialize the required collections and indexes at any time with:

```powershell
npm run db:init
```

To populate the database with fictional sample documents for MongoDB Data Modeling, create an admin first and run:

```powershell
npm run create-admin -- admin@example.com
npm run db:seed
```

The seed command reuses an active admin, creates one clearly labeled demo requester and consultation request, and adds two appointments and two follow-up notes. It is safe to rerun and does not create demo admin credentials. The sample requester uses `mongodb-modeling-demo@example.com`.

The API also initializes them automatically at startup. The database uses `admins` for administrator accounts (unique email index), `users` for requester profiles (unique email index), and `consultationrequests` for inbox entries (newest-first and per-user indexes). Each request references its requester through `userId`; the contact fields on the request are retained as a submission-time snapshot. The `appointments` and `followupnotes` collections each reference the related consultation request through `consultationRequestId` and record the administrator who created the record through `createdBy`. Deleting a consultation request also removes its appointments and follow-up notes. Database initialization links existing requests to users, too. Static service choices do not need a separate collection.

Create the first admin interactively, then start the API:

```powershell
npm run create-admin -- admin@example.com
npm start
```

The admin password must be at least 12 characters. Admin credentials are stored as bcrypt hashes. Do not commit `.env` or use the example secret in a deployed environment.

## API

The default server listens on port `3000`; `CORS_ORIGIN` defaults to `http://localhost:5173`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/login` | Public, rate-limited | Exchange admin email/password for an 8-hour JWT |
| `POST` | `/api/requests` | Public, rate-limited | Submit a consultation request |
| `GET` | `/api/requests?page=1&limit=25` | Admin | List requests, newest first |
| `PATCH` | `/api/requests/:id` | Admin | Update request details or status |
| `DELETE` | `/api/requests/:id` | Admin | Delete a request |
| `GET` | `/api/requests/:requestId/appointments` | Admin | List appointments for a request |
| `POST` | `/api/requests/:requestId/appointments` | Admin | Schedule an appointment |
| `PATCH` | `/api/requests/:requestId/appointments/:appointmentId` | Admin | Update appointment details or status |
| `DELETE` | `/api/requests/:requestId/appointments/:appointmentId` | Admin | Delete an appointment |
| `GET` | `/api/requests/:requestId/follow-up-notes` | Admin | List follow-up notes for a request |
| `POST` | `/api/requests/:requestId/follow-up-notes` | Admin | Add a follow-up note |

Send the login token on inbox calls as `Authorization: Bearer <token>`. Only active admin records can authenticate, and all list/update/delete operations require that admin authorization. Public submissions cannot set the inbox status or database identifiers.

Appointments require `scheduledAt` as a date-time string; optional fields are `durationMinutes` (15–480, defaults to 60), `status` (`Scheduled`, `Completed`, `Cancelled`, or `No-show`), `location`, and an HTTP(S) `meetingLink`. Follow-up notes are created with a `body` string (1–4000 characters) and are retained as timestamped records.

## Validation

Run the API's focused validation tests with `npm test`. The React client calls the public submission endpoint and authenticated inbox endpoints.
