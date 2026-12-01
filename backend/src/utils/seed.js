/**
 * Seeds the database with DEMO data so the app can be tested immediately.
 *
 *   npm run seed
 *
 * - Creates the facility catalogue and the super admin (from ADMIN_EMAIL / ADMIN_PASSWORD).
 * - Replaces any previous demo records (everything flagged isDemo) with a fresh set.
 * - Demo hostels are labelled "Demo listing" in the UI and are NEVER shown as Platform Verified.
 * - Coordinates and photos are illustrative placeholders, not real buildings.
 */
const bcrypt = require("bcryptjs");
const env = require("../config/env");
const connectDB = require("../config/db");
const M = require("../models");
const { ensureAdmin, ensureFacilities } = require("./seedAdmin");
const { ROLES } = require("../config/constants");

const DEMO_PASSWORD = "Demo12345";

const hostelsData = [
  { name: "Al-Noor Boys Hostel (Demo)", type: "boys", area: "Sector B", address: "Street 4, Sector B, Mirpur AJK", lat: 33.1521, lng: 73.7458, desc: "A quiet, study-friendly boys hostel with a generator, daily cleaning and a mess serving three meals a day.", fac: ["wifi", "mess", "geyser", "hot_water", "cctv", "security_guard", "generator_ups", "drinking_water", "daily_cleaning", "study_room", "parking", "bed_mattress", "wardrobe", "study_table", "fans", "reception", "first_aid"], fees: { admissionFee: 3000, securityDeposit: 8000, messFee: 7500, electricity: 0, laundry: 1000, other: 0 }, near: [{ name: "Mirpur University of Science and Technology", walkingMinutes: 12 }], rooms: [["101", "single", 1, 12000, "attached", false], ["102", "double", 2, 8000, "shared", false], ["201", "triple", 3, 6000, "shared", false], ["202", "triple", 3, 6000, "shared", false]], featured: true },
  { name: "Kashmir Scholars Hostel (Demo)", type: "boys", area: "Kotli Road", address: "Near Kotli Road, Mirpur AJK", lat: 33.1432, lng: 73.7549, desc: "Budget-friendly shared rooms close to the main road with easy transport to the city.", fac: ["wifi", "mess", "fans", "shared_bathroom", "drinking_water", "laundry", "common_room", "bed_mattress", "furniture", "security_guard"], fees: { admissionFee: 2000, securityDeposit: 5000, messFee: 6500, electricity: 0, laundry: 800, other: 0 }, near: [{ name: "Government Degree College (demo distance)", walkingMinutes: 8 }], rooms: [["A1", "shared", 4, 4500, "shared", false], ["A2", "shared", 4, 4500, "shared", false], ["B1", "triple", 3, 5500, "shared", false]], featured: false },
  { name: "Zainab Girls Hostel (Demo)", type: "girls", area: "Sector C", address: "House 12, Sector C, Mirpur AJK", lat: 33.1559, lng: 73.7396, desc: "Secure girls hostel with a female warden, CCTV, and 24/7 reception. Visitors by approval only.", fac: ["wifi", "mess", "geyser", "hot_water", "cctv", "security_guard", "reception", "attached_bathroom", "air_conditioning", "study_room", "daily_cleaning", "electricity_backup", "drinking_water", "fire_safety", "first_aid", "wardrobe", "study_table", "bed_mattress", "fans", "laundry"], fees: { admissionFee: 4000, securityDeposit: 10000, messFee: 8500, electricity: 0, laundry: 0, other: 0 }, near: [{ name: "Mirpur University of Science and Technology", walkingMinutes: 18 }, { name: "Mirpur Medical College", walkingMinutes: 10 }], rooms: [["G1", "single", 1, 14000, "attached", true], ["G2", "double", 2, 10000, "attached", true], ["G3", "triple", 3, 7500, "shared", false]], featured: true },
  { name: "Mangla View Hostel (Demo)", type: "boys", area: "Allama Iqbal Road", address: "Allama Iqbal Road, Mirpur AJK", lat: 33.1469, lng: 73.7612, desc: "Modern rooms with attached bathrooms, rooftop common area and parking for bikes.", fac: ["wifi", "attached_bathroom", "parking", "cctv", "common_room", "geyser", "hot_water", "generator_ups", "daily_cleaning", "bed_mattress", "wardrobe", "study_table", "fans", "kitchen"], fees: { admissionFee: 2500, securityDeposit: 7000, messFee: 0, electricity: 1500, laundry: 0, other: 500 }, near: [{ name: "Mirpur University of Science and Technology", walkingMinutes: 25 }], rooms: [["1", "double", 2, 9000, "attached", false], ["2", "double", 2, 9000, "attached", false], ["3", "single", 1, 13000, "attached", true]], featured: false },
  { name: "Green Valley Co-ed Residence (Demo)", type: "coed", area: "Sector F", address: "Plot 7, Sector F, Mirpur AJK", lat: 33.1387, lng: 73.7441, desc: "Separate wings for men and women with common study space. Demo record for a co-education residence where legally permitted.", fac: ["wifi", "reception", "cctv", "security_guard", "study_room", "common_room", "laundry", "drinking_water", "fans", "bed_mattress"], fees: { admissionFee: 3500, securityDeposit: 6000, messFee: 7000, electricity: 0, laundry: 600, other: 0 }, near: [{ name: "Mirpur Medical College", walkingMinutes: 15 }], rooms: [["W1", "double", 2, 7500, "shared", false], ["W2", "triple", 3, 6200, "shared", false]], featured: false },
  { name: "Pine Hill Hostel (Demo)", type: "girls", area: "Chaksawari Road", address: "Chaksawari Road, Mirpur AJK", lat: 33.1604, lng: 73.7517, desc: "Affordable girls hostel with warm rooms in winter (heaters and geysers) and a homely mess.", fac: ["room_heater", "geyser", "hot_water", "mess", "wifi", "cctv", "security_guard", "shared_bathroom", "laundry", "fans", "bed_mattress", "wardrobe"], fees: { admissionFee: 2000, securityDeposit: 5000, messFee: 6800, electricity: 0, laundry: 0, other: 0 }, near: [{ name: "Government Degree College (demo distance)", walkingMinutes: 20 }], rooms: [["P1", "shared", 4, 4800, "shared", false], ["P2", "triple", 3, 5800, "shared", false]], featured: false },
];

const menu = [
  ["Paratha, omelette, tea", "Chicken karahi, roti, salad", "Daal chawal, raita"],
  ["Halwa puri, chana", "Aloo gosht, roti", "Mixed vegetables, roti"],
  ["Paratha, anda, chai", "Chicken pulao, raita", "Keema matar, roti"],
  ["Daliya, tea", "Daal mash, roti, salad", "Chicken handi, naan"],
  ["Paratha, omelette, tea", "Biryani, raita", "Aloo palak, roti"],
  ["Halwa puri, chana", "Chapli kabab, roti", "Daal chawal, kheer"],
  ["Pancakes, tea", "Special: Chicken qorma, naan", "Soup, sandwiches"],
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function wipeDemo() {
  const demoHostels = await M.Hostel.find({ isDemo: true }).select("_id");
  const hostelIds = demoHostels.map((h) => h._id);
  const demoUsers = await M.User.find({ isDemo: true }).select("_id");
  const userIds = demoUsers.map((u) => u._id);
  const byHostel = { hostel: { $in: hostelIds } };
  await Promise.all([
    M.Room.deleteMany(byHostel), M.Bed.deleteMany(byHostel), M.Booking.deleteMany(byHostel), M.Resident.deleteMany(byHostel),
    M.FeeInvoice.deleteMany(byHostel), M.Payment.deleteMany(byHostel), M.MessMenu.deleteMany(byHostel), M.Complaint.deleteMany(byHostel),
    M.Visitor.deleteMany(byHostel), M.Review.deleteMany(byHostel), M.Announcement.deleteMany(byHostel), M.Staff.deleteMany(byHostel),
    M.VerificationDocument.deleteMany(byHostel), M.Notification.deleteMany({ user: { $in: userIds } }), M.Hostel.deleteMany({ isDemo: true }),
    M.Booking.deleteMany({ student: { $in: userIds } }), M.Announcement.deleteMany({ isDemo: true }),
  ]);
  await M.User.deleteMany({ isDemo: true });
}

async function run() {
  await connectDB();
  await ensureFacilities();
  await ensureAdmin();
  await wipeDemo();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // Demo students (also used as residents / reviewers)
  const studentNames = ["Ali Raza", "Usman Tariq", "Hamza Khalid", "Bilal Ahmed", "Ayesha Siddiqui", "Fatima Noor", "Hira Imtiaz", "Sana Malik"];
  const students = [];
  for (let i = 0; i < studentNames.length; i++) {
    students.push(await M.User.create({
      name: studentNames[i], email: i === 0 ? "student@demo.mirpur-hostels.test" : `student${i + 1}@demo.mirpur-hostels.test`, phone: `030000000${String(i).padStart(2, "0")}`,
      role: ROLES.STUDENT, passwordHash, isDemo: true,
      studentProfile: { university: "Mirpur University of Science and Technology", department: ["Computer Science", "Software Engineering", "Civil Engineering", "BBA"][i % 4], studentId: `DEMO-${100 + i}`, guardianName: "Demo Guardian", guardianPhone: "03001112233", emergencyContact: "03001112233" },
    }));
  }

  const owners = [];
  let studentCursor = 0;
  for (let i = 0; i < hostelsData.length; i++) {
    const d = hostelsData[i];
    const owner = await M.User.create({
      name: `Demo Owner ${i + 1}`, email: i === 0 ? "owner@demo.mirpur-hostels.test" : `owner${i + 1}@demo.mirpur-hostels.test`, phone: `0310000000${i}`, role: ROLES.OWNER, passwordHash, isDemo: true,
    });
    owners.push(owner);
    const hostel = await M.Hostel.create({
      owner: owner._id, name: d.name, slug: slug(d.name), description: `${d.desc} This is a demo listing created for testing.`, type: d.type, address: d.address, area: d.area,
      location: { lat: d.lat, lng: d.lng }, phone: `0580000000${i}`, whatsapp: `9230000000${i}`, email: `hostel${i + 1}@demo.mirpur-hostels.test`,
      images: [{ url: `/demo/hostel-${(i % 6) + 1}-exterior.svg`, category: "exterior" }, { url: `/demo/hostel-${(i % 6) + 1}-room.svg`, category: "room" }, { url: `/demo/hostel-${(i % 6) + 1}-common.svg`, category: "common" }],
      facilities: d.fac, nearbyInstitutions: d.near, fees: d.fees, isFeatured: d.featured, isDemo: true, verificationStatus: "not_submitted", reservationHours: 72,
      rules: "1. Gate closes at 10:30 pm.\n2. Visitors only at reception during visiting hours.\n3. Keep rooms and common areas clean.\n4. No smoking or loud music.\n5. Monthly fee is due by the 10th.",
      emergencyContacts: [{ label: "Warden (demo)", phone: "03100000000" }, { label: "Rescue 1122", phone: "1122" }, { label: "Police", phone: "15" }, { label: "Nearest hospital (demo)", phone: "0582000000" }],
      views: 20 + i * 13,
    });
    // rooms + beds
    for (const [roomNumber, type, bedCount, rentPerBed, bathroom, hasAC] of d.rooms) {
      const room = await M.Room.create({ hostel: hostel._id, roomNumber, type, bedCount, rentPerBed, bathroom, hasAC, facilities: ["fans", "bed_mattress"], images: [{ url: `/demo/hostel-${(i % 6) + 1}-room.svg` }] });
      await M.Bed.insertMany(Array.from({ length: bedCount }, (_, k) => ({ hostel: hostel._id, room: room._id, label: `B${k + 1}` })));
    }
    // mess menu
    if (d.fac.includes("mess")) await M.MessMenu.insertMany(menu.map((m, day) => ({ hostel: hostel._id, dayOfWeek: day, breakfast: m[0], lunch: m[1], dinner: m[2], timings: { breakfast: "7:30-9:00", lunch: "1:00-2:30", dinner: "8:00-9:30" } })));
    await M.Announcement.create({ hostel: hostel._id, scope: "hostel", title: "Welcome to the new semester", body: "Fee invoices for the month are generated on the 1st. Please pay by the 10th and keep your receipts.", createdBy: owner._id });

    // Admit demo residents to the first hostels so occupancy, fees and reviews have real data
    if (i < 3) {
      const room = await M.Room.findOne({ hostel: hostel._id, bedCount: { $gte: 2 } });
      const beds = await M.Bed.find({ room: room._id }).sort({ label: 1 });
      const take = Math.min(2, beds.length);
      for (let k = 0; k < take && studentCursor < students.length - 2; k++, studentCursor++) {
        const st = students[studentCursor];
        const booking = await M.Booking.create({ student: st._id, hostel: hostel._id, room: room._id, bed: beds[k]._id, status: "checked_in", history: [{ status: "checked_in", byRole: "seed", note: "Demo admission" }] });
        await M.Bed.updateOne({ _id: beds[k]._id }, { status: "occupied", currentBooking: booking._id });
        const resident = await M.Resident.create({ user: st._id, hostel: hostel._id, room: room._id, bed: beds[k]._id, booking: booking._id, checkIn: new Date(Date.now() - 60 * 864e5), monthlyRent: room.rentPerBed, securityDeposit: d.fees.securityDeposit, messSubscribed: d.fac.includes("mess") });
        const period = new Date().toISOString().slice(0, 7);
        const items = [{ label: "Monthly room rent", amount: room.rentPerBed }];
        const inv = await M.FeeInvoice.create({ invoiceNo: `INV-DEMO-${i}${k}`, hostel: hostel._id, student: st._id, resident: resident._id, kind: "monthly", period, items, total: room.rentPerBed, dueDate: new Date(Date.now() + 7 * 864e5), paidAmount: k === 0 ? room.rentPerBed : 0, status: k === 0 ? "paid" : "unpaid" });
        if (k === 0) await M.Payment.create({ receiptNo: `RCP-DEMO-${i}${k}`, invoice: inv._id, hostel: hostel._id, student: st._id, amount: room.rentPerBed, method: "cash", status: "verified", verifiedBy: owner._id, verifiedAt: new Date(), recordedBy: owner._id });
        await M.Review.create({ hostel: hostel._id, student: st._id, ratings: { cleanliness: 4 + (k % 2), security: 4, food: 3 + (i % 3), facilities: 4, staff: 5, value: 4 }, overall: 4.1, comment: k === 0 ? "Clean rooms and a helpful warden. (Demo review)" : "Good value for money. Wi-Fi could be faster. (Demo review)" });
      }
      const agg = await M.Review.aggregate([{ $match: { hostel: hostel._id } }, { $group: { _id: null, avg: { $avg: "$overall" }, n: { $sum: 1 } } }]);
      if (agg[0]) await M.Hostel.updateOne({ _id: hostel._id }, { ratingAvg: Math.round(agg[0].avg * 10) / 10, ratingCount: agg[0].n });
    }
  }

  // Reception demo account for the first hostel
  const first = await M.Hostel.findOne({ owner: owners[0]._id });
  const rec = await M.User.create({ name: "Demo Reception", email: "reception@demo.mirpur-hostels.test", phone: "03120000000", role: ROLES.RECEPTION, hostel: first._id, passwordHash, isDemo: true });
  await M.Staff.create({ user: rec._id, hostel: first._id, createdBy: owners[0]._id });

  const admin = await M.User.findOne({ role: ROLES.ADMIN });
  await M.Announcement.create({ scope: "platform", title: "Demo mode", body: "Hostels marked \"Demo listing\" are sample records for testing and are not real or verified.", createdBy: admin?._id, isAd: false });

  console.log("\nDemo data created.\n");
  console.log("Super admin :", env.ADMIN_EMAIL || "(not configured)", "/ your ADMIN_PASSWORD");
  console.log("Owner       : owner@demo.mirpur-hostels.test /", DEMO_PASSWORD);
  console.log("Student     : student@demo.mirpur-hostels.test /", DEMO_PASSWORD, "(a resident of Al-Noor Boys Hostel)");
  console.log("Student 2   : student7@demo.mirpur-hostels.test /", DEMO_PASSWORD, "(not a resident - try booking)");
  console.log("Reception   : reception@demo.mirpur-hostels.test /", DEMO_PASSWORD, "\n");
  process.exit(0);
}

run().catch((e) => { console.error(e); process.exit(1); });
