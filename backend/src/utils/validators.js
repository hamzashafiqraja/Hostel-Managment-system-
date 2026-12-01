const { z } = require("zod");
const { HOSTEL_TYPES, ROOM_TYPES, COMPLAINT_CATEGORIES, COMPLAINT_STATUS } = require("../config/constants");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const phone = z.string().trim().regex(/^[+0-9\s-]{10,16}$/, "Enter a valid phone number");
const cnic = z.string().trim().regex(/^\d{5}-?\d{7}-?\d$/, "CNIC must be 13 digits (e.g. 82101-1234567-1)");
const password = z.string().min(8, "Password must be at least 8 characters").max(72).regex(/[A-Za-z]/, "Password needs a letter").regex(/\d/, "Password needs a number");
const money = z.coerce.number().min(0).max(10_000_000);
const optionalDate = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.date().optional());
const optStr = (n = 500) => z.string().trim().max(n).optional();

const location = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) });

const hostelFields = {
  name: z.string().trim().min(3).max(120),
  type: z.enum(HOSTEL_TYPES),
  address: z.string().trim().min(5).max(250),
  area: z.string().trim().min(2).max(80),
  phone,
  whatsapp: phone.optional().or(z.literal("")),
  email: z.string().email().optional().or(z.literal("")),
  description: optStr(3000),
  licenseInfo: optStr(200),
  location: location.optional(),
};

const studentProfile = z.object({
  university: optStr(120), department: optStr(120), studentId: optStr(40),
  guardianName: optStr(100), guardianPhone: phone.optional().or(z.literal("")), emergencyContact: optStr(60),
}).optional();

const register = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("student"),
    name: z.string().trim().min(2).max(100), email: z.string().trim().email(), phone, password,
    cnic: cnic.optional().or(z.literal("")), studentProfile,
  }),
  z.object({
    role: z.literal("owner"),
    name: z.string().trim().min(2).max(100), email: z.string().trim().email(), phone, password, cnic,
    hostel: z.object(hostelFields),
  }),
]);

const login = z.object({ email: z.string().trim().email(), password: z.string().min(1) });
const updateMe = z.object({ name: z.string().trim().min(2).max(100).optional(), phone: phone.optional(), studentProfile }).strict();
const changePassword = z.object({ currentPassword: z.string().min(1), newPassword: password });

const hostelUpdate = z.object({
  ...Object.fromEntries(Object.entries(hostelFields).map(([k, v]) => [k, v.optional()])),
  facilities: z.array(z.string().max(50)).max(60).optional(),
  nearbyInstitutions: z.array(z.object({ name: z.string().max(100), walkingMinutes: z.coerce.number().min(0).max(240) })).max(10).optional(),
  fees: z.object({ admissionFee: money, securityDeposit: money, messFee: money, electricity: money, laundry: money, other: money }).partial().optional(),
  rules: optStr(4000),
  emergencyContacts: z.array(z.object({ label: z.string().max(60), phone })).max(10).optional(),
  reservationHours: z.coerce.number().min(1).max(336).optional(),
}).strict();

const roomCreate = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  type: z.enum(ROOM_TYPES),
  bedCount: z.coerce.number().int().min(1).max(12),
  rentPerBed: money,
  bathroom: z.enum(["attached", "shared"]).default("shared"),
  hasAC: z.coerce.boolean().default(false),
  facilities: z.array(z.string().max(50)).max(30).default([]),
});
const roomUpdate = roomCreate.partial().extend({ status: z.enum(["active", "maintenance"]).optional() });

const bookingCreate = z.object({ bedId: objectId, message: optStr(1000), moveInDate: optionalDate, expectedCheckOut: optionalDate });
const bookingStatus = z.object({
  status: z.enum(["under_review", "accepted", "rejected", "awaiting_payment", "confirmed", "cancelled", "checked_in", "checked_out"]),
  note: optStr(500),
  checkIn: optionalDate,
  messSubscribed: z.coerce.boolean().optional(),
  deducted: z.coerce.number().min(0).optional(),
  settlementNote: optStr(500),
});
const admit = z.object({ studentEmail: z.string().email(), bedId: objectId, checkIn: optionalDate, expectedCheckOut: optionalDate, messSubscribed: z.coerce.boolean().optional() });

const residentUpdate = z.object({ messSubscribed: z.boolean().optional(), notes: optStr(1000), expectedCheckOut: optionalDate, monthlyRent: money.optional() }).strict();
const checkoutRequest = z.object({ note: optStr(500) });

const generateInvoices = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  dueDay: z.coerce.number().int().min(1).max(28).default(10),
  electricity: money.optional(), laundry: money.optional(), other: money.optional(), otherLabel: optStr(60),
});
const customInvoice = z.object({
  studentId: objectId, dueDate: z.coerce.date(),
  items: z.array(z.object({ label: z.string().min(1).max(80), amount: z.coerce.number().positive().max(10_000_000) })).min(1).max(15),
});
const paymentCreate = z.object({
  invoiceId: objectId, amount: z.coerce.number().positive().max(10_000_000), method: z.enum(["cash", "bank_transfer", "online"]),
  reference: optStr(80), note: optStr(300), paidAt: optionalDate,
});
const paymentDecision = z.object({ decision: z.enum(["verified", "rejected"]), note: optStr(300) });

const messWeek = z.object({
  days: z.array(z.object({ dayOfWeek: z.coerce.number().int().min(0).max(6), breakfast: optStr(300), lunch: optStr(300), dinner: optStr(300) })).min(1).max(7),
});

const complaintCreate = z.object({
  title: z.string().trim().min(3).max(150), description: z.string().trim().min(5).max(2000),
  category: z.enum(COMPLAINT_CATEGORIES), kind: z.enum(["complaint", "maintenance", "feedback"]).default("complaint"),
});
const complaintStatus = z.object({ status: z.enum(COMPLAINT_STATUS).optional(), response: optStr(1000) }).refine((v) => v.status || v.response, "Provide a status or a response");

const visitorCreate = z.object({
  name: z.string().trim().min(2).max(100), phone, cnic: cnic.optional().or(z.literal("")),
  purpose: z.string().trim().min(2).max(200), residentId: objectId.optional(),
});
const visitorUpdate = z.object({ status: z.enum(["approved", "rejected", "checked_out"]) });

const staffCreate = z.object({ name: z.string().trim().min(2).max(100), email: z.string().email(), phone, password });

const rating = z.coerce.number().int().min(1).max(5);
const reviewCreate = z.object({
  ratings: z.object({ cleanliness: rating, security: rating, food: rating, facilities: rating, staff: rating, value: rating }),
  comment: optStr(1500),
});

const announcementCreate = z.object({ title: z.string().trim().min(3).max(150), body: z.string().trim().min(3).max(3000), isEmergency: z.boolean().optional(), isAd: z.boolean().optional(), link: optStr(300), expiresAt: optionalDate });

const verificationDecision = z.object({
  status: z.enum(["pending", "verified", "rejected", "suspended"]), note: optStr(500), officialDocReviewed: z.boolean().optional(),
});
const docDecision = z.object({ status: z.enum(["accepted", "rejected"]), reviewNote: optStr(300) });
const facilityCreate = z.object({ key: z.string().trim().regex(/^[a-z0-9_]{2,40}$/, "Use lowercase letters, numbers and underscores"), label: z.string().trim().min(2).max(60), category: optStr(30) });

module.exports = {
  objectId, register, login, updateMe, changePassword, hostelUpdate, roomCreate, roomUpdate, bookingCreate, bookingStatus, admit,
  residentUpdate, checkoutRequest, generateInvoices, customInvoice, paymentCreate, paymentDecision, messWeek, complaintCreate,
  complaintStatus, visitorCreate, visitorUpdate, staffCreate, reviewCreate, announcementCreate, verificationDecision, docDecision, facilityCreate,
};
