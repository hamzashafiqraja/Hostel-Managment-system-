# Mirpur Hostel Management System

A full-stack hostel directory, booking and management platform for Mirpur, Azad Jammu & Kashmir.

- **Frontend:** React 18 + Vite, Tailwind CSS, React Router, Axios, Recharts, Leaflet / OpenStreetMap
- **Backend:** Node.js, Express, REST API, JWT, bcrypt, zod validation, PDFKit receipts
- **Database:** MongoDB with Mongoose (18 collections)
- **Integrations:** Cloudinary (images), SMTP email (Nodemailer). Both are optional, see "What needs credentials".

Roles: **Super admin**, **Hostel owner / warden**, **Student / resident**, **Reception staff**, and **visitors** (no account needed to browse).

## Quick start (local)

Requirements: Node.js 18+ and a MongoDB server (local install or a free MongoDB Atlas cluster).

```bash
# 1. Backend
cd backend
cp .env.example .env          # then edit MONGO_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run seed                  # demo data + facility catalogue + super admin
npm run dev                   # API on http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env          # leave VITE_API_URL empty in development
npm install
npm run dev                   # app on http://localhost:5173
```

Open http://localhost:5173.

### Demo accounts (created by `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Super admin | the `ADMIN_EMAIL` you set | the `ADMIN_PASSWORD` you set |
| Owner | owner@demo.mirpur-hostels.test | Demo12345 |
| Student (current resident) | student@demo.mirpur-hostels.test | Demo12345 |
| Student (not a resident, try booking) | student7@demo.mirpur-hostels.test | Demo12345 |
| Reception | reception@demo.mirpur-hostels.test | Demo12345 |

Demo hostels are flagged `isDemo`. The UI labels them **Demo listing** and never shows them as Platform verified. Their photos are illustrations and their map pins are approximate. Re-running `npm run seed` replaces only demo records. **Delete demo data before a real launch** (or simply do not run the seed in production; the server itself only creates the admin and facility catalogue).

### Creating the first admin

The admin is created on server start from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` (only if no user with that email exists). It cannot be created through the public API. Change the password after first login (Profile -> Change password) and remove `ADMIN_PASSWORD` from the environment afterwards if you wish.

## Tests

```bash
cd backend
npm test
```

The tests are integration tests (Jest + Supertest) and **need a running MongoDB**. They use the database `mirpur_hostel_test` on `mongodb://127.0.0.1:27017` (override with `TEST_MONGO_URI`) and **drop it at the start of each run**, so never point it at real data. They cover registration/login, password hashing, role permissions, hostel registration and admin verification, private document access, room/bed creation, live availability, search filters, a concurrent double-booking test (6 students racing for one seat: exactly one wins), seat-hold expiry, the full booking lifecycle, payment verification rules, receipts, complaints, reception limits, reviews, check-out, reports and error handling.

Frontend: `npm run build` in `frontend/` must succeed (it does).

## How the important rules are enforced

| Requirement | Implementation |
|---|---|
| Seats are never typed in by hand | Every bed is a `Bed` document. Availability is counted from beds (`availability.service.js`). |
| No double booking | A seat is claimed with one atomic `findOneAndUpdate({_id, status:"available"})`; losers get HTTP 409. Backed by two partial unique indexes on `Booking` (one active booking per bed and per student). |
| Seat holds | A new application holds the seat for `PENDING_HOLD_HOURS` (48 h). Acceptance extends it to the hostel's hold period (default 72 h). A cron job releases expired holds and cancels those applications. |
| Payments are never faked | Students can only submit bank-transfer claims, which stay `pending`. Only the owner (or a future verified gateway callback) can mark a payment `verified`. Receipts exist only for verified payments. Booking auto-confirms only when the admission invoice is fully paid by verified payments. |
| No false "official" claims | Badge text is "Platform verified". The extra statement about an official registration document appears only when an admin ticks it **and** a registration document exists. |
| Privacy | CNIC and documents are never in public APIs. Documents are stored privately (Cloudinary `authenticated` type, or `backend/uploads/private`) and streamed only to the owning owner and admins. Reception sees names and rooms only. The public rooms API hides who occupies a bed. |
| Audit trail | Important admin/owner actions are written to `ActivityLog` and shown at Admin -> Activity log. |

Design choices worth knowing: one hostel per owner account; a student can hold one active booking at a time; JWT is sent as a Bearer token and kept in `localStorage` (logout discards it; tokens expire after `JWT_EXPIRES_IN`).

## What needs credentials (and what happens without them)

| Service | Variables | Without them |
|---|---|---|
| MongoDB | `MONGO_URI` | Required. |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | The server logs "local disk" and stores images in `backend/uploads` (fine for development; use Cloudinary or a persistent disk in production, because many hosts wipe local files). |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | In-app notifications still work. Each notification records `emailStatus: skipped_not_configured`. No email is claimed as sent. |
| SMS | not implemented | Only WhatsApp/phone links are provided. The `notify()` service (`notification.service.js`) is the single place to add an SMS provider. |
| Online payments | not implemented | The API answers 501 for `method: "online"`. Cash and bank-transfer flows work. Add a gateway webhook that calls `decidePayment`-style verification. |
| Maps | none | OpenStreetMap tiles need no key. |

The footer contact details and the sample testimonials on the landing page are placeholders, clearly labelled. Replace them before launch.

## Project structure

```
backend/      Express API: src/{config,models,controllers,routes,middleware,services,jobs,utils}, tests/
frontend/     React app: src/{api,components,context,hooks,pages,utils}, public/demo (demo illustrations)
database/     Schema notes (database/SCHEMA.md)
documentation/  API.md (generated from the routes), DEPLOYMENT.md
```

## Production build

```bash
cd frontend && npm run build      # outputs frontend/dist
cd backend  && npm start          # NODE_ENV=production
```

See `documentation/DEPLOYMENT.md` for Vercel + Render + MongoDB Atlas + Cloudinary.

## Known limitations

- Online payment gateway, SMS, and push notifications are not built (see table above).
- The automated tests cover the backend. The frontend was smoke-tested in a headless browser (all public, student, owner and admin pages load; a student applied for a seat and the owner saw the application), but it has no automated component tests.
- Hostel "registration" is the owner signing up. Legal compliance for co-education hostels and any official licensing is the operator's responsibility.
- Reception accounts see the owner-style visitor page; their permission set is fixed (visitors, resident names, announcements).
