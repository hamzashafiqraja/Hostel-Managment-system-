# API reference

Base URL: `http://localhost:5000/api` (development). Send `Authorization: Bearer <token>` for protected routes. All bodies are JSON unless a route accepts a file (multipart/form-data). Errors return `{ "message": "...", "details": [...] }` with a suitable HTTP status (400 validation, 401 not signed in, 403 wrong role, 404, 409 conflict such as a taken seat, 501 online payments not enabled).

This table is generated from `backend/src/routes/index.js`.

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | public |
| POST | `/api/auth/register` | public |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/logout` | any signed-in user |
| GET | `/api/auth/me` | any signed-in user |
| PUT | `/api/auth/me` | any signed-in user |
| POST | `/api/auth/me/avatar` | any signed-in user |
| PUT | `/api/auth/password` | any signed-in user |
| GET | `/api/hostels` | public (optional sign-in) |
| GET | `/api/hostels/map` | public |
| GET | `/api/hostels/compare` | public |
| GET | `/api/facilities` | public |
| GET | `/api/announcements/public` | public |
| GET | `/api/hostels/mine/profile` | owner, reception |
| POST | `/api/hostels/:id/submit-verification` | owner |
| POST | `/api/hostels/:id/images` | owner |
| DELETE | `/api/hostels/:id/images/:imageId` | owner |
| GET | `/api/hostels/:id/documents` | owner, super_admin |
| POST | `/api/hostels/:id/documents` | owner |
| DELETE | `/api/hostels/:id/documents/:docId` | owner |
| GET | `/api/documents/:docId/file` | owner, super_admin |
| PUT | `/api/hostels/:id` | owner |
| DELETE | `/api/hostels/:id` | owner, super_admin |
| GET | `/api/hostels/:id` | public (optional sign-in) |
| GET | `/api/hostels/:id/rooms` | public (optional sign-in) |
| GET | `/api/hostels/:id/reviews` | public (optional sign-in) |
| GET | `/api/hostels/:id/mess` | public (optional sign-in) |
| PUT | `/api/hostels/:id/mess` | owner |
| POST | `/api/hostels/:id/reviews` | student |
| POST | `/api/hostels/:id/rooms` | owner |
| PUT | `/api/rooms/:id` | owner |
| DELETE | `/api/rooms/:id` | owner |
| POST | `/api/rooms/:id/images` | owner |
| DELETE | `/api/rooms/:id/images/:imageId` | owner |
| PATCH | `/api/beds/:id` | owner |
| GET | `/api/favorites` | any signed-in user |
| POST | `/api/favorites/:id` | any signed-in user |
| DELETE | `/api/favorites/:id` | any signed-in user |
| POST | `/api/bookings` | student |
| GET | `/api/bookings/my` | student |
| GET | `/api/owner/bookings` | owner |
| GET | `/api/bookings/:id` | any signed-in user |
| PATCH | `/api/bookings/:id/status` | student, owner, super_admin |
| GET | `/api/owner/residents` | owner, reception |
| GET | `/api/owner/residents/export` | owner |
| POST | `/api/owner/residents/admit` | owner |
| GET | `/api/owner/residents/:id` | owner |
| PATCH | `/api/owner/residents/:id` | owner |
| GET | `/api/residents/me` | student |
| POST | `/api/residents/me/checkout-request` | student |
| PATCH | `/api/residents/me/mess` | student |
| GET | `/api/owner/invoices` | owner |
| POST | `/api/owner/invoices/generate` | owner |
| POST | `/api/owner/invoices` | owner |
| PATCH | `/api/owner/invoices/:id/void` | owner |
| GET | `/api/invoices/my` | student |
| POST | `/api/payments` | student, owner |
| GET | `/api/payments/my` | student |
| GET | `/api/owner/payments` | owner |
| PATCH | `/api/payments/:id/decision` | owner |
| GET | `/api/payments/:id/receipt` | any signed-in user |
| GET | `/api/owner/reports/financial` | owner |
| GET | `/api/owner/reports/occupancy` | owner |
| GET | `/api/mess/my` | student |
| POST | `/api/complaints` | student |
| GET | `/api/complaints` | student, owner, super_admin |
| PATCH | `/api/complaints/:id/status` | owner, super_admin |
| GET | `/api/visitors` | owner, reception |
| POST | `/api/visitors` | owner, reception |
| PATCH | `/api/visitors/:id` | owner, reception |
| GET | `/api/owner/staff` | owner |
| POST | `/api/owner/staff` | owner |
| PATCH | `/api/owner/staff/:id/toggle` | owner |
| DELETE | `/api/owner/staff/:id` | owner |
| GET | `/api/owner/reviews` | owner |
| PATCH | `/api/reviews/:id/respond` | owner |
| POST | `/api/reviews/:id/report` | owner |
| GET | `/api/notifications` | any signed-in user |
| PATCH | `/api/notifications/read-all` | any signed-in user |
| PATCH | `/api/notifications/:id/read` | any signed-in user |
| GET | `/api/announcements` | any signed-in user |
| POST | `/api/announcements` | owner, super_admin |
| DELETE | `/api/announcements/:id` | owner, super_admin |
| GET | `/api/admin/dashboard` | super_admin |
| GET | `/api/admin/hostels` | super_admin |
| GET | `/api/admin/hostels/:id` | super_admin |
| PATCH | `/api/admin/hostels/:id/verification` | super_admin |
| PATCH | `/api/admin/hostels/:id/featured` | super_admin |
| PATCH | `/api/admin/documents/:id` | super_admin |
| GET | `/api/admin/users` | super_admin |
| PATCH | `/api/admin/users/:id/toggle` | super_admin |
| GET | `/api/admin/bookings` | super_admin |
| GET | `/api/admin/logs` | super_admin |
| GET | `/api/admin/reviews/reported` | super_admin |
| PATCH | `/api/admin/reviews/:id` | super_admin |
| GET | `/api/admin/facilities` | super_admin |
| POST | `/api/admin/facilities` | super_admin |
| PATCH | `/api/admin/facilities/:id/toggle` | super_admin |
| DELETE | `/api/admin/facilities/:id` | super_admin |

## Key behaviours

**Search** `GET /api/hostels` query parameters: `q, area, type (boys|girls|coed), minPrice, maxPrice, roomType, ac (true|false), minSeats, availableOnly, attachedBathroom, wifi, mess, parking, laundry, security, facilities (comma list of keys), nearUni (max walking minutes), verifiedOnly, featured, sort (price_asc|price_desc|seats|newest|popular), page, limit`.

**Booking** `POST /api/bookings {bedId, message?, moveInDate?}` atomically holds the seat. Status flow: `pending -> under_review -> accepted -> awaiting_payment -> confirmed -> checked_in -> checked_out`, with `rejected` and `cancelled` as exits. Change status with `PATCH /api/bookings/:id/status {status, note?, checkIn?, messSubscribed?, deducted?, settlementNote?}`.

**Payments** Students may only submit `bank_transfer` claims (status `pending`). Owners record `cash` / `bank_transfer` (status `verified`, receipt issued) or verify a claim with `PATCH /api/payments/:id/decision {decision: verified|rejected}`. `method: "online"` returns 501 until a gateway is integrated.

**Receipts** `GET /api/payments/:id/receipt` returns a PDF, only for verified payments.

**Private documents** are never served statically. Use `GET /api/documents/:docId/file` (owner of the hostel or admin).
