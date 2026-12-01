/**
 * Integration tests. They need a running MongoDB (default: mongodb://127.0.0.1:27017/mirpur_hostel_test).
 * Set TEST_MONGO_URI to point somewhere else. The test database is dropped at the start of the run.
 */
process.env.NODE_ENV = "test";
process.env.MONGO_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017/mirpur_hostel_test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.ADMIN_EMAIL = "admin@test.local";
process.env.ADMIN_PASSWORD = "AdminPass123";
process.env.ENABLE_CRON = "false";

const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const connectDB = require("../src/config/db");
const { ensureAdmin, ensureFacilities } = require("../src/utils/seedAdmin");
const { releaseExpiredReservations } = require("../src/services/availability.service");
const { Bed, Booking, Hostel } = require("../src/models");

const api = () => request(app);
let seq = 0;
const uniq = () => `${Date.now()}${++seq}`;
const jpg = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");

async function registerStudent(overrides = {}) {
  const n = uniq();
  const res = await api().post("/api/auth/register").send({ role: "student", name: `Student ${n}`, email: `s${n}@test.local`, phone: "03001234567", password: "Passw0rd123", studentProfile: { university: "MUST" }, ...overrides });
  expect(res.status).toBe(201);
  return { token: res.body.token, user: res.body.user, auth: { Authorization: `Bearer ${res.body.token}` } };
}

let admin, owner, hostelId, room, otherOwner;

beforeAll(async () => {
  await connectDB();
  await mongoose.connection.dropDatabase();
  await mongoose.syncIndexes();
  await ensureFacilities();
  await ensureAdmin();
  const login = await api().post("/api/auth/login").send({ email: "admin@test.local", password: "AdminPass123" });
  admin = { Authorization: `Bearer ${login.body.token}` };
});
afterAll(async () => { await mongoose.disconnect(); });

describe("authentication", () => {
  test("registers, logs in and reads profile; passwords are hashed", async () => {
    const s = await registerStudent({ email: "login@test.local" });
    const me = await api().get("/api/auth/me").set(s.auth);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("login@test.local");
    expect(me.body.user.passwordHash).toBeUndefined();
    const raw = await mongoose.connection.collection("users").findOne({ email: "login@test.local" });
    expect(raw.passwordHash).toMatch(/^\$2[aby]\$/);
    const login = await api().post("/api/auth/login").send({ email: "login@test.local", password: "Passw0rd123" });
    expect(login.status).toBe(200);
  });
  test("rejects duplicate email, weak password and wrong credentials", async () => {
    const dup = await api().post("/api/auth/register").send({ role: "student", name: "X Y", email: "login@test.local", phone: "03001234567", password: "Passw0rd123" });
    expect(dup.status).toBe(409);
    const weak = await api().post("/api/auth/register").send({ role: "student", name: "X Y", email: "weak@test.local", phone: "03001234567", password: "short" });
    expect(weak.status).toBe(400);
    const bad = await api().post("/api/auth/login").send({ email: "login@test.local", password: "nope-nope1" });
    expect(bad.status).toBe(401);
  });
  test("admin role cannot be self-registered", async () => {
    const res = await api().post("/api/auth/register").send({ role: "super_admin", name: "Evil Admin", email: "evil@test.local", phone: "03001234567", password: "Passw0rd123" });
    expect(res.status).toBe(400);
  });
});

describe("hostel registration and verification", () => {
  const ownerPayload = (n) => ({
    role: "owner", name: `Owner ${n}`, email: `o${n}@test.local`, phone: "03111234567", password: "Passw0rd123", cnic: "82101-1234567-1",
    hostel: { name: `Test Hostel ${n}`, type: "boys", address: "Sector B, Mirpur AJK", area: "Sector B", phone: "03111234567", licenseInfo: "LIC-123", location: { lat: 33.1478, lng: 73.7517 } },
  });

  test("owner registers a hostel which is NOT public until verified", async () => {
    const res = await api().post("/api/auth/register").send(ownerPayload(uniq()));
    expect(res.status).toBe(201);
    hostelId = res.body.hostel._id;
    owner = { Authorization: `Bearer ${res.body.token}` };
    const list = await api().get("/api/hostels");
    expect(list.body.hostels.find((h) => h._id === hostelId)).toBeUndefined();
    const one = await api().get(`/api/hostels/${hostelId}`);
    expect(one.status).toBe(404);
    const mine = await api().get(`/api/hostels/${hostelId}`).set(owner);
    expect(mine.status).toBe(200);
  });

  test("verification cannot be requested or granted without documents", async () => {
    const sub = await api().post(`/api/hostels/${hostelId}/submit-verification`).set(owner);
    expect(sub.status).toBe(400);
    const grant = await api().patch(`/api/admin/hostels/${hostelId}/verification`).set(admin).send({ status: "verified" });
    expect(grant.status).toBe(400);
  });

  test("owner uploads documents + photo, submits; admin verifies; listing appears with careful wording", async () => {
    const bad = await api().post(`/api/hostels/${hostelId}/documents`).set(owner).field("docType", "owner_cnic").attach("file", Buffer.from("MZ"), { filename: "x.exe", contentType: "application/x-msdownload" });
    expect(bad.status).toBe(400);
    for (const docType of ["owner_cnic", "ownership_proof"]) {
      const r = await api().post(`/api/hostels/${hostelId}/documents`).set(owner).field("docType", docType).attach("file", jpg, { filename: "doc.jpg", contentType: "image/jpeg" });
      expect(r.status).toBe(201);
    }
    const img = await api().post(`/api/hostels/${hostelId}/images`).set(owner).field("category", "exterior").attach("images", jpg, { filename: "a.jpg", contentType: "image/jpeg" });
    expect(img.status).toBe(201);
    const sub = await api().post(`/api/hostels/${hostelId}/submit-verification`).set(owner);
    expect(sub.status).toBe(200);
    expect(sub.body.hostel.verificationStatus).toBe("pending");

    // official registration cannot be claimed without a licence document
    const claim = await api().patch(`/api/admin/hostels/${hostelId}/verification`).set(admin).send({ status: "verified", officialDocReviewed: true });
    expect(claim.status).toBe(400);
    const ok = await api().patch(`/api/admin/hostels/${hostelId}/verification`).set(admin).send({ status: "verified", note: "Documents checked" });
    expect(ok.status).toBe(200);

    const one = await api().get(`/api/hostels/${hostelId}`);
    expect(one.status).toBe(200);
    expect(one.body.hostel.verification.platformVerified).toBe(true);
    expect(one.body.hostel.verification.officialDocReviewed).toBe(false);
  });

  test("public hostel payload does not leak private owner data", async () => {
    const one = await api().get(`/api/hostels/${hostelId}`);
    const text = JSON.stringify(one.body);
    expect(text).not.toMatch(/82101-1234567-1|LIC-123|passwordHash|@test\.local/);
  });

  test("private documents are only readable by the owner and admins", async () => {
    const docs = await api().get(`/api/hostels/${hostelId}/documents`).set(owner);
    expect(docs.status).toBe(200);
    const id = docs.body.documents[0]._id;
    const anon = await api().get(`/api/documents/${id}/file`);
    expect(anon.status).toBe(401);
    const stu = await registerStudent();
    expect((await api().get(`/api/documents/${id}/file`).set(stu.auth)).status).toBe(403);
    expect((await api().get(`/api/documents/${id}/file`).set(owner)).status).toBe(200);
    expect((await api().get(`/api/documents/${id}/file`).set(admin)).status).toBe(200);
    expect((await api().get(`/uploads/${id}`)).status).toBe(404);
  });
});

describe("role permissions", () => {
  test("unauthenticated and wrong-role requests are rejected", async () => {
    const stu = await registerStudent();
    expect((await api().get("/api/owner/bookings")).status).toBe(401);
    expect((await api().get("/api/owner/bookings").set(stu.auth)).status).toBe(403);
    expect((await api().get("/api/admin/dashboard").set(owner)).status).toBe(403);
    expect((await api().get("/api/admin/dashboard").set(stu.auth)).status).toBe(403);
    expect((await api().get("/api/admin/dashboard").set(admin)).status).toBe(200);
    expect((await api().post("/api/bookings").set(owner).send({ bedId: "a".repeat(24) })).status).toBe(403);
  });
  test("another owner cannot edit this hostel or its rooms", async () => {
    const res = await api().post("/api/auth/register").send({ role: "owner", name: "Other Owner", email: `oo${uniq()}@test.local`, phone: "03111234567", password: "Passw0rd123", cnic: "82101-7654321-1", hostel: { name: "Other Hostel", type: "girls", address: "Sector C, Mirpur", area: "Sector C", phone: "03111234567" } });
    otherOwner = { Authorization: `Bearer ${res.body.token}` };
    expect((await api().put(`/api/hostels/${hostelId}`).set(otherOwner).send({ name: "Hijacked" })).status).toBe(403);
    expect((await api().post(`/api/hostels/${hostelId}/rooms`).set(otherOwner).send({ roomNumber: "1", type: "single", bedCount: 1, rentPerBed: 1000 })).status).toBe(403);
  });
});

describe("rooms and live availability", () => {
  test("creates a room with beds and derives availability from beds", async () => {
    const res = await api().post(`/api/hostels/${hostelId}/rooms`).set(owner).send({ roomNumber: "101", type: "triple", bedCount: 3, rentPerBed: 6000, bathroom: "attached", hasAC: false });
    expect(res.status).toBe(201);
    room = res.body.room;
    expect(await Bed.countDocuments({ room: room._id })).toBe(3);
    const one = await api().get(`/api/hostels/${hostelId}`);
    expect(one.body.hostel.stats.availableBeds).toBe(3);
    expect(one.body.hostel.stats.minRent).toBe(6000);
    const dup = await api().post(`/api/hostels/${hostelId}/rooms`).set(owner).send({ roomNumber: "101", type: "single", bedCount: 1, rentPerBed: 5000 });
    expect(dup.status).toBe(409);
  });
  test("public rooms endpoint hides occupant details", async () => {
    const res = await api().get(`/api/hostels/${hostelId}/rooms`);
    expect(res.body.rooms[0].beds[0].status).toBeUndefined();
    expect(res.body.rooms[0].beds[0].occupant).toBeUndefined();
    expect(res.body.rooms[0].availableBeds).toBe(3);
  });
  test("search filters work", async () => {
    expect((await api().get("/api/hostels?q=Test Hostel")).body.total).toBeGreaterThan(0);
    expect((await api().get("/api/hostels?maxPrice=1000")).body.total).toBe(0);
    expect((await api().get("/api/hostels?minPrice=5000&maxPrice=7000&roomType=triple")).body.total).toBe(1);
    expect((await api().get("/api/hostels?type=girls")).body.total).toBe(0);
    expect((await api().get("/api/hostels?verifiedOnly=true&availableOnly=true")).body.total).toBe(1);
  });
});

describe("booking engine", () => {
  let beds;
  beforeAll(async () => { beds = await Bed.find({ room: room._id }).sort({ label: 1 }); });

  test("concurrent requests for the same seat: exactly one wins", async () => {
    const students = await Promise.all(Array.from({ length: 6 }, () => registerStudent()));
    const results = await Promise.all(students.map((s) => api().post("/api/bookings").set(s.auth).send({ bedId: String(beds[0]._id) })));
    const codes = results.map((r) => r.status).sort();
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(5);
    expect(await Booking.countDocuments({ bed: beds[0]._id, active: true })).toBe(1);
    const bed = await Bed.findById(beds[0]._id);
    expect(bed.status).toBe("reserved");
    const win = results.find((r) => r.status === 201);
    expect(win.body.booking.status).toBe("pending");
    // cancel by the winner to free the seat for the following tests
    const winner = students[results.indexOf(win)];
    const cancel = await api().patch(`/api/bookings/${win.body.booking._id}/status`).set(winner.auth).send({ status: "cancelled" });
    expect(cancel.status).toBe(200);
    expect((await Bed.findById(beds[0]._id)).status).toBe("available");
  });

  test("a student cannot hold two active applications", async () => {
    const s = await registerStudent();
    expect((await api().post("/api/bookings").set(s.auth).send({ bedId: String(beds[1]._id) })).status).toBe(201);
    const second = await api().post("/api/bookings").set(s.auth).send({ bedId: String(beds[2]._id) });
    expect(second.status).toBe(409);
    expect((await Bed.findById(beds[2]._id)).status).toBe("available");
    const mine = await api().get("/api/bookings/my").set(s.auth);
    await api().patch(`/api/bookings/${mine.body.bookings[0]._id}/status`).set(s.auth).send({ status: "cancelled" });
  });

  test("student cannot accept their own booking or touch someone else's", async () => {
    const a = await registerStudent(), b = await registerStudent();
    const created = await api().post("/api/bookings").set(a.auth).send({ bedId: String(beds[0]._id) });
    const id = created.body.booking._id;
    expect((await api().patch(`/api/bookings/${id}/status`).set(a.auth).send({ status: "accepted" })).status).toBe(403);
    expect((await api().patch(`/api/bookings/${id}/status`).set(b.auth).send({ status: "cancelled" })).status).toBe(403);
    expect((await api().patch(`/api/bookings/${id}/status`).set(otherOwner).send({ status: "accepted" })).status).toBe(403);
    await api().patch(`/api/bookings/${id}/status`).set(a.auth).send({ status: "cancelled" });
  });

  test("expired holds are released automatically", async () => {
    const s = await registerStudent();
    const created = await api().post("/api/bookings").set(s.auth).send({ bedId: String(beds[1]._id) });
    await Booking.updateOne({ _id: created.body.booking._id }, { reservedUntil: new Date(Date.now() - 1000) });
    await Bed.updateOne({ _id: beds[1]._id }, { reservedUntil: new Date(Date.now() - 1000) });
    await releaseExpiredReservations(true);
    expect((await Bed.findById(beds[1]._id)).status).toBe("available");
    expect((await Booking.findById(created.body.booking._id)).status).toBe("cancelled");
  });

  describe("full lifecycle: apply -> accept -> pay -> confirm -> check-in -> fees -> check-out", () => {
    let student, bookingId, invoiceId, paymentId, residentId;

    test("owner reviews and accepts; illegal transitions are refused", async () => {
      student = await registerStudent();
      const created = await api().post("/api/bookings").set(student.auth).send({ bedId: String(beds[0]._id), message: "Hello" });
      bookingId = created.body.booking._id;
      expect((await api().patch(`/api/bookings/${bookingId}/status`).set(owner).send({ status: "checked_in" })).status).toBe(409);
      expect((await api().patch(`/api/bookings/${bookingId}/status`).set(owner).send({ status: "under_review" })).status).toBe(200);
      expect((await api().patch(`/api/bookings/${bookingId}/status`).set(owner).send({ status: "accepted" })).status).toBe(200);
      const notes = await api().get("/api/notifications").set(student.auth);
      expect(notes.body.notifications.some((n) => n.type === "booking_accepted")).toBe(true);
    });

    test("cannot confirm before the admission invoice is paid", async () => {
      const aw = await api().patch(`/api/bookings/${bookingId}/status`).set(owner).send({ status: "awaiting_payment" });
      expect(aw.status).toBe(200);
      invoiceId = aw.body.booking.initialInvoice._id;
      expect(aw.body.booking.initialInvoice.total).toBe(6000);
      expect((await api().patch(`/api/bookings/${bookingId}/status`).set(owner).send({ status: "confirmed" })).status).toBe(409);
    });

    test("student payment claim stays pending and does not count as paid", async () => {
      const online = await api().post("/api/payments").set(student.auth).send({ invoiceId, amount: 6000, method: "online" });
      expect(online.status).toBe(501);
      const cash = await api().post("/api/payments").set(student.auth).send({ invoiceId, amount: 6000, method: "cash" });
      expect(cash.status).toBe(400);
      const p = await api().post("/api/payments").set(student.auth).send({ invoiceId, amount: 6000, method: "bank_transfer", reference: "TXN123" });
      expect(p.status).toBe(201);
      expect(p.body.payment.status).toBe("pending");
      paymentId = p.body.payment._id;
      const my = await api().get("/api/invoices/my").set(student.auth);
      expect(my.body.invoices[0].paidAmount).toBe(0);
      expect((await api().get(`/api/payments/${paymentId}/receipt`).set(student.auth)).status).toBe(409);
      expect((await api().patch(`/api/payments/${paymentId}/decision`).set(student.auth).send({ decision: "verified" })).status).toBe(403);
      expect((await api().patch(`/api/payments/${paymentId}/decision`).set(otherOwner).send({ decision: "verified" })).status).toBe(403);
    });

    test("owner verifies -> invoice paid -> booking auto-confirmed; receipt PDF available", async () => {
      const ok = await api().patch(`/api/payments/${paymentId}/decision`).set(owner).send({ decision: "verified" });
      expect(ok.status).toBe(200);
      expect(ok.body.payment.receiptNo).toMatch(/^RCP-/);
      const b = await api().get(`/api/bookings/${bookingId}`).set(student.auth);
      expect(b.body.booking.status).toBe("confirmed");
      const pdf = await api().get(`/api/payments/${paymentId}/receipt`).set(student.auth).buffer().parse((res, cb) => { const d = []; res.on("data", (c) => d.push(c)); res.on("end", () => cb(null, Buffer.concat(d))); });
      expect(pdf.status).toBe(200);
      expect(pdf.headers["content-type"]).toMatch(/pdf/);
      expect(pdf.body.slice(0, 4).toString()).toBe("%PDF");
      const over = await api().post("/api/payments").set(owner).send({ invoiceId, amount: 10, method: "cash" });
      expect(over.status).toBe(400);
    });

    test("check-in creates a resident and marks the seat occupied", async () => {
      const ci = await api().patch(`/api/bookings/${bookingId}/status`).set(owner).send({ status: "checked_in", messSubscribed: true });
      expect(ci.status).toBe(200);
      expect((await Bed.findById(beds[0]._id)).status).toBe("occupied");
      const res = await api().get("/api/owner/residents").set(owner);
      expect(res.body.residents).toHaveLength(1);
      residentId = res.body.residents[0]._id;
      const stat = (await api().get(`/api/hostels/${hostelId}`)).body.hostel.stats;
      expect(stat.availableBeds).toBe(2);
    });

    test("monthly invoices are generated once per period; cash payment is recorded and verified by the owner", async () => {
      await Hostel.updateOne({ _id: hostelId }, { "fees.messFee": 4000 });
      const g1 = await api().post("/api/owner/invoices/generate").set(owner).send({ period: "2026-12", electricity: 500 });
      expect(g1.status).toBe(201);
      expect(g1.body.created).toBe(1);
      const g2 = await api().post("/api/owner/invoices/generate").set(owner).send({ period: "2026-12" });
      expect(g2.body.created).toBe(0);
      expect(g2.body.skipped).toBe(1);
      const inv = (await api().get("/api/owner/invoices?period=2026-12").set(owner)).body.invoices[0];
      expect(inv.total).toBe(6000 + 4000 + 500);
      const part = await api().post("/api/payments").set(owner).send({ invoiceId: inv._id, amount: 5000, method: "cash" });
      expect(part.status).toBe(201);
      expect(part.body.payment.status).toBe("verified");
      const after = (await api().get("/api/invoices/my").set(student.auth)).body.invoices.find((i) => i._id === inv._id);
      expect(after.status).toBe("partial");
      expect(after.paidAmount).toBe(5000);
    });

    test("complaints: only residents submit, owner responds, student is notified", async () => {
      const outsider = await registerStudent();
      expect((await api().post("/api/complaints").set(outsider.auth).field("title", "No water").field("description", "Tap is dry").field("category", "water")).status).toBe(403);
      const c = await api().post("/api/complaints").set(student.auth).field("title", "No hot water").field("description", "Geyser is broken").field("category", "geyser");
      expect(c.status).toBe(201);
      const upd = await api().patch(`/api/complaints/${c.body.complaint._id}/status`).set(owner).send({ status: "in_progress", response: "Plumber coming tomorrow" });
      expect(upd.status).toBe(200);
      expect((await api().patch(`/api/complaints/${c.body.complaint._id}/status`).set(otherOwner).send({ status: "resolved" })).status).toBe(403);
      const notes = await api().get("/api/notifications").set(student.auth);
      expect(notes.body.notifications.some((n) => n.type === "complaint_update")).toBe(true);
    });

    test("reception staff: limited access and visitor registration", async () => {
      const mk = await api().post("/api/owner/staff").set(owner).send({ name: "Reception One", email: `rec${uniq()}@test.local`, phone: "03211234567", password: "Passw0rd123" });
      expect(mk.status).toBe(201);
      const login = await api().post("/api/auth/login").send({ email: mk.body.staff.user.email, password: "Passw0rd123" });
      const rec = { Authorization: `Bearer ${login.body.token}` };
      expect((await api().get("/api/owner/invoices").set(rec)).status).toBe(403);
      expect((await api().get("/api/owner/staff").set(rec)).status).toBe(403);
      const res = await api().get("/api/owner/residents").set(rec);
      expect(res.status).toBe(200);
      expect(res.body.residents[0].user.phone).toBeUndefined();
      const v = await api().post("/api/visitors").set(rec).send({ name: "Visitor Khan", phone: "03331234567", purpose: "Family visit", residentId });
      expect(v.status).toBe(201);
      expect((await api().patch(`/api/visitors/${v.body.visitor._id}`).set(rec).send({ status: "checked_out" })).status).toBe(409);
      expect((await api().patch(`/api/visitors/${v.body.visitor._id}`).set(rec).send({ status: "approved" })).status).toBe(200);
      expect((await api().patch(`/api/visitors/${v.body.visitor._id}`).set(rec).send({ status: "checked_out" })).status).toBe(200);
      expect((await api().get("/api/visitors").set(rec)).body.visitors).toHaveLength(1);
    });

    test("reviews: only residents, ratings recomputed, owner responds", async () => {
      const outsider = await registerStudent();
      const body = { ratings: { cleanliness: 5, security: 4, food: 4, facilities: 5, staff: 5, value: 4 }, comment: "Great" };
      expect((await api().post(`/api/hostels/${hostelId}/reviews`).set(outsider.auth).send(body)).status).toBe(403);
      expect((await api().post(`/api/hostels/${hostelId}/reviews`).set(student.auth).send(body)).status).toBe(201);
      const h = (await api().get(`/api/hostels/${hostelId}`)).body.hostel;
      expect(h.rating.count).toBe(1);
      expect(h.rating.avg).toBeCloseTo(4.5, 1);
      const rev = await api().get("/api/owner/reviews").set(owner);
      expect((await api().patch(`/api/reviews/${rev.body.reviews[0]._id}/respond`).set(owner).send({ message: "Thank you!" })).status).toBe(200);
    });

    test("check-out frees the seat and settles the deposit", async () => {
      const out = await api().patch(`/api/bookings/${bookingId}/status`).set(owner).send({ status: "checked_out", deducted: 0 });
      expect(out.status).toBe(200);
      expect((await Bed.findById(beds[0]._id)).status).toBe("available");
      expect((await api().get("/api/owner/residents").set(owner)).body.residents).toHaveLength(0);
      expect((await api().get(`/api/hostels/${hostelId}`)).body.hostel.stats.availableBeds).toBe(3);
      // student can now apply again
      const again = await api().post("/api/bookings").set(student.auth).send({ bedId: String(beds[0]._id) });
      expect(again.status).toBe(201);
    });
  });
});

describe("reports, admin and logging", () => {
  test("financial and occupancy reports", async () => {
    const f = await api().get("/api/owner/reports/financial").set(owner);
    expect(f.status).toBe(200);
    expect(f.body.monthly.reduce((a, m) => a + m.collected, 0)).toBe(11000);
    const o = await api().get("/api/owner/reports/occupancy?format=csv").set(owner);
    expect(o.headers["content-type"]).toMatch(/csv/);
  });
  test("admin dashboard counts and activity log", async () => {
    const d = await api().get("/api/admin/dashboard").set(admin);
    expect(d.body.totals.hostels).toBe(2);
    expect(d.body.totals.verified).toBe(1);
    expect(d.body.totals.totalSeats).toBe(3);
    const logs = await api().get("/api/admin/logs").set(admin);
    expect(logs.body.logs.some((l) => l.action === "admin.verification.verified")).toBe(true);
  });
  test("suspending a hostel hides it from the public", async () => {
    await api().patch(`/api/admin/hostels/${hostelId}/verification`).set(admin).send({ status: "suspended", note: "Test" });
    expect((await api().get(`/api/hostels/${hostelId}`)).status).toBe(404);
    expect((await api().get("/api/hostels")).body.hostels.find((h) => h._id === hostelId)).toBeUndefined();
    await api().patch(`/api/admin/hostels/${hostelId}/verification`).set(admin).send({ status: "verified" });
  });
  test("unknown routes and bad ids return clean errors", async () => {
    expect((await api().get("/api/nope")).status).toBe(404);
    expect((await api().get("/api/hostels/not-an-id-at-all-xx")).status).toBe(404);
    expect((await api().patch("/api/bookings/123/status").set(owner).send({ status: "accepted" })).status).toBe(400);
  });
});
