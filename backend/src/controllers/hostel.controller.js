const { Hostel, Room, Bed, User, VerificationDocument, HostelFacility, Booking } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const { computeHostelStats } = require("../services/availability.service");
const { saveImage, deleteImage, saveDocument, localDocPath, signedDocUrl } = require("../utils/storage");
const logActivity = require("../utils/activityLogger");
const { notify } = require("../services/notification.service");
const { ROLES } = require("../config/constants");
const fs = require("fs");

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bool = (v) => v === "true" || v === "1" || v === true;

function serialize(h, stats, owner) {
  const o = h.toObject ? h.toObject({ virtuals: false }) : h;
  const s = stats || {};
  return {
    _id: o._id, slug: o.slug, name: o.name, description: o.description, type: o.type, address: o.address, area: o.area,
    location: o.location, phone: o.phone, whatsapp: o.whatsapp, email: o.email, images: (o.images || []).map(({ url, category }) => ({ url, category })),
    facilities: o.facilities, nearbyInstitutions: o.nearbyInstitutions, fees: o.fees, rules: o.rules, emergencyContacts: o.emergencyContacts,
    verification: {
      status: o.verificationStatus,
      platformVerified: o.verificationStatus === "verified" && !o.isDemo,
      officialDocReviewed: !!o.officialDocReviewed && o.verificationStatus === "verified",
      isDemo: !!o.isDemo,
    },
    rating: { avg: o.ratingAvg, count: o.ratingCount }, isFeatured: o.isFeatured, createdAt: o.createdAt,
    owner: owner ? { name: owner.name } : undefined,
    stats: { totalBeds: s.totalBeds || 0, availableBeds: s.availableBeds || 0, occupiedBeds: s.occupiedBeds || 0, minRent: s.minRent ?? null, maxRent: s.maxRent ?? null, roomTypes: s.roomTypes || [], hasAC: !!s.hasAC, hasAttached: !!s.hasAttached },
  };
}

exports.list = asyncHandler(async (req, res) => {
  const q = req.query;
  const and = [Hostel.publicFilter()];
  if (q.q) { const r = new RegExp(esc(String(q.q).slice(0, 60)), "i"); and.push({ $or: [{ name: r }, { address: r }, { area: r }] }); }
  if (q.area) and.push({ area: new RegExp(esc(String(q.area)), "i") });
  if (q.type && ["boys", "girls", "coed"].includes(q.type)) and.push({ type: q.type });
  if (bool(q.verifiedOnly)) and.push({ verificationStatus: "verified", isDemo: false });
  if (bool(q.featured)) and.push({ isFeatured: true });
  const facs = new Set(String(q.facilities || "").split(",").filter(Boolean));
  if (bool(q.wifi)) facs.add("wifi");
  if (bool(q.mess)) facs.add("mess");
  if (bool(q.parking)) facs.add("parking");
  if (bool(q.laundry)) facs.add("laundry");
  if (facs.size) and.push({ facilities: { $all: [...facs] } });
  if (bool(q.security)) and.push({ facilities: { $in: ["cctv", "security_guard"] } });
  if (q.nearUni) and.push({ nearbyInstitutions: { $elemMatch: { walkingMinutes: { $lte: Number(q.nearUni) } } } });

  let hostels = await Hostel.find({ $and: and }).populate("owner", "name").limit(500);
  const stats = await computeHostelStats(hostels.map((h) => h._id));
  let rows = hostels.map((h) => ({ h, s: stats.get(String(h._id)) }));

  const minP = q.minPrice !== undefined && q.minPrice !== "" ? Number(q.minPrice) : null;
  const maxP = q.maxPrice !== undefined && q.maxPrice !== "" ? Number(q.maxPrice) : null;
  if (minP !== null || maxP !== null) rows = rows.filter(({ s }) => s.rooms.some((r) => (minP === null || r.rent >= minP) && (maxP === null || r.rent <= maxP)));
  if (q.roomType) rows = rows.filter(({ s }) => s.rooms.some((r) => r.type === q.roomType && (!bool(q.availableOnly) || r.available > 0)));
  if (q.ac === "true") rows = rows.filter(({ s }) => s.hasAC);
  if (q.ac === "false") rows = rows.filter(({ s }) => s.rooms.some((r) => !r.hasAC));
  if (bool(q.attachedBathroom)) rows = rows.filter(({ s }) => s.hasAttached);
  if (bool(q.availableOnly)) rows = rows.filter(({ s }) => s.availableBeds > 0);
  if (q.minSeats) rows = rows.filter(({ s }) => s.availableBeds >= Number(q.minSeats));

  const sorters = {
    price_asc: (a, b) => (a.s.minRent ?? Infinity) - (b.s.minRent ?? Infinity),
    price_desc: (a, b) => (b.s.maxRent ?? -1) - (a.s.maxRent ?? -1),
    seats: (a, b) => b.s.availableBeds - a.s.availableBeds,
    newest: (a, b) => b.h.createdAt - a.h.createdAt,
    popular: (a, b) => b.h.views + b.h.ratingCount * 5 - (a.h.views + a.h.ratingCount * 5),
  };
  rows.sort(sorters[q.sort] || ((a, b) => Number(b.h.isFeatured) - Number(a.h.isFeatured) || sorters.popular(a, b)));

  const page = Math.max(parseInt(q.page) || 1, 1), limit = Math.min(Math.max(parseInt(q.limit) || 12, 1), 50);
  const total = rows.length;
  res.json({ total, page, pages: Math.ceil(total / limit) || 1, hostels: rows.slice((page - 1) * limit, page * limit).map(({ h, s }) => serialize(h, s, h.owner)) });
});

async function findVisible(idOrSlug, user) {
  const byId = /^[a-f\d]{24}$/i.test(idOrSlug);
  const h = await Hostel.findOne(byId ? { _id: idOrSlug } : { slug: idOrSlug }).populate("owner", "name");
  if (!h) throw new ApiError(404, "Hostel not found.");
  const privileged = user && (user.role === ROLES.ADMIN || String(h.owner._id) === String(user._id) || String(user.hostel) === String(h._id));
  const publiclyListed = h.isActive && h.verificationStatus !== "suspended" && (h.verificationStatus === "verified" || h.isDemo);
  if (!publiclyListed && !privileged) throw new ApiError(404, "Hostel not found.");
  return h;
}
exports.findVisible = findVisible;

exports.getOne = asyncHandler(async (req, res) => {
  const h = await findVisible(req.params.id, req.user);
  const stats = (await computeHostelStats([h._id])).get(String(h._id));
  Hostel.updateOne({ _id: h._id }, { $inc: { views: 1 } }).exec();
  res.json({ hostel: serialize(h, stats, h.owner) });
});

exports.map = asyncHandler(async (req, res) => {
  const hostels = await Hostel.find({ $and: [Hostel.publicFilter(), { "location.lat": { $exists: true } }] }).select("name slug area type location images verificationStatus isDemo ratingAvg");
  const stats = await computeHostelStats(hostels.map((h) => h._id));
  res.json({ hostels: hostels.map((h) => ({ _id: h._id, name: h.name, slug: h.slug, area: h.area, type: h.type, location: h.location, image: h.images[0]?.url, rating: h.ratingAvg, isDemo: h.isDemo, platformVerified: h.verificationStatus === "verified" && !h.isDemo, availableBeds: stats.get(String(h._id)).availableBeds, minRent: stats.get(String(h._id)).minRent })) });
});

exports.compare = asyncHandler(async (req, res) => {
  const ids = String(req.query.ids || "").split(",").filter((i) => /^[a-f\d]{24}$/i.test(i)).slice(0, 3);
  if (ids.length < 2) throw new ApiError(400, "Choose at least two hostels to compare.");
  const hostels = await Hostel.find({ $and: [Hostel.publicFilter(), { _id: { $in: ids } }] }).populate("owner", "name");
  const stats = await computeHostelStats(hostels.map((h) => h._id));
  res.json({ hostels: hostels.map((h) => serialize(h, stats.get(String(h._id)), h.owner)) });
});

exports.facilities = asyncHandler(async (req, res) => {
  res.json({ facilities: await HostelFacility.find({ isActive: true }).sort({ category: 1, label: 1 }) });
});

exports.mine = asyncHandler(async (req, res) => {
  const h = req.hostel;
  const stats = (await computeHostelStats([h._id])).get(String(h._id));
  const obj = serialize(h, stats, req.user);
  res.json({ hostel: { ...obj, licenseInfo: h.licenseInfo, verificationNote: h.verificationNote, isActive: h.isActive, reservationHours: h.reservationHours, images: h.images } });
});

exports.update = asyncHandler(async (req, res) => {
  const h = req.hostel;
  if (String(h._id) !== req.params.id) throw new ApiError(403, "You can only edit your own hostel.");
  const { fees, ...rest } = req.body;
  Object.assign(h, rest);
  if (fees) h.fees = { ...h.fees.toObject(), ...fees };
  await h.save();
  await logActivity(req, "hostel.update", "Hostel", h._id, { fields: Object.keys(req.body) }, h._id);
  res.json({ hostel: h });
});

exports.remove = asyncHandler(async (req, res) => {
  const h = await Hostel.findById(req.params.id);
  if (!h) throw new ApiError(404, "Hostel not found.");
  if (req.user.role !== ROLES.ADMIN && String(h.owner) !== String(req.user._id)) throw new ApiError(403, "You cannot delete this hostel.");
  if (await Booking.exists({ hostel: h._id, active: true })) throw new ApiError(409, "This hostel has active applications or residents. Resolve them first.");
  h.isActive = false; // soft delete: records and invoices are preserved
  await h.save();
  await logActivity(req, "hostel.deactivate", "Hostel", h._id, {}, h._id);
  res.json({ message: "Hostel deactivated and hidden from the platform." });
});

exports.addImages = asyncHandler(async (req, res) => {
  const h = req.hostel;
  if (String(h._id) !== req.params.id) throw new ApiError(403, "You can only edit your own hostel.");
  if (!req.files?.length) throw new ApiError(400, "Choose at least one image.");
  if (h.images.length + req.files.length > 40) throw new ApiError(400, "A hostel can have up to 40 photos.");
  const category = ["exterior", "reception", "room", "bathroom", "kitchen", "common", "security"].includes(req.body.category) ? req.body.category : "exterior";
  for (const f of req.files) { const img = await saveImage(f, "hostels"); h.images.push({ ...img, category }); }
  await h.save();
  res.status(201).json({ images: h.images });
});

exports.deleteImage = asyncHandler(async (req, res) => {
  const h = req.hostel;
  const img = h.images.id(req.params.imageId);
  if (!img) throw new ApiError(404, "Image not found.");
  await deleteImage(img.publicId);
  img.deleteOne();
  await h.save();
  res.json({ images: h.images });
});

/* ---------- verification documents ---------- */
exports.uploadDocument = asyncHandler(async (req, res) => {
  const h = req.hostel;
  if (!req.file) throw new ApiError(400, "Choose a file (JPG, PNG, WebP or PDF, max 5 MB).");
  const docType = req.body.docType;
  if (!["owner_cnic", "ownership_proof", "authorization_letter", "registration_license", "hostel_photo", "other"].includes(docType)) throw new ApiError(400, "Choose the document type.");
  const saved = await saveDocument(req.file);
  const doc = await VerificationDocument.create({ hostel: h._id, owner: req.user._id, docType, originalName: req.file.originalname, mimeType: req.file.mimetype, size: req.file.size, storage: saved.storage, path: saved.path });
  await logActivity(req, "document.upload", "VerificationDocument", doc._id, { docType }, h._id);
  res.status(201).json({ document: doc });
});

exports.listDocuments = asyncHandler(async (req, res) => {
  const hostelId = req.user.role === ROLES.ADMIN ? req.params.id : req.hostel._id;
  if (req.user.role !== ROLES.ADMIN && String(req.hostel._id) !== req.params.id) throw new ApiError(403, "Not allowed.");
  res.json({ documents: await VerificationDocument.find({ hostel: hostelId }).sort({ createdAt: -1 }).select("-path") });
});

exports.deleteDocument = asyncHandler(async (req, res) => {
  const doc = await VerificationDocument.findOne({ _id: req.params.docId, hostel: req.hostel._id });
  if (!doc) throw new ApiError(404, "Document not found.");
  if (doc.storage === "local") fs.promises.unlink(localDocPath(doc.path)).catch(() => {});
  await doc.deleteOne();
  res.json({ message: "Document removed." });
});

// Authenticated streaming: only the owning hostel owner and admins can open a private document.
exports.documentFile = asyncHandler(async (req, res) => {
  const doc = await VerificationDocument.findById(req.params.docId);
  if (!doc) throw new ApiError(404, "Document not found.");
  const allowed = req.user.role === ROLES.ADMIN || String(doc.owner) === String(req.user._id);
  if (!allowed) throw new ApiError(403, "You cannot open this document.");
  await logActivity(req, "document.view", "VerificationDocument", doc._id, {}, doc.hostel);
  if (doc.storage === "cloudinary") return res.redirect(signedDocUrl(doc));
  res.setHeader("Content-Type", doc.mimeType);
  res.setHeader("Content-Disposition", `inline; filename="${doc.originalName.replace(/[^\w.\- ]/g, "_")}"`);
  res.setHeader("Cache-Control", "private, no-store");
  fs.createReadStream(localDocPath(doc.path)).on("error", () => res.status(404).end()).pipe(res);
});

exports.submitVerification = asyncHandler(async (req, res) => {
  const h = req.hostel;
  if (!["not_submitted", "rejected"].includes(h.verificationStatus)) throw new ApiError(409, `Verification is already ${h.verificationStatus.replace("_", " ")}.`);
  const docs = await VerificationDocument.find({ hostel: h._id });
  const has = (t) => docs.some((d) => d.docType === t);
  if (!has("owner_cnic")) throw new ApiError(400, "Upload a copy of the owner CNIC first.");
  if (!has("ownership_proof") && !has("authorization_letter")) throw new ApiError(400, "Upload ownership proof or a management authorization letter.");
  if (h.images.length < 1) throw new ApiError(400, "Add at least one hostel photo first.");
  h.verificationStatus = "pending";
  h.verificationNote = undefined;
  await h.save();
  const admins = await User.find({ role: ROLES.ADMIN, isActive: true }).select("_id");
  await notify(admins.map((a) => a._id), { type: "verification_submitted", title: "Verification submitted", message: `${h.name} submitted documents for review.`, link: "/admin/hostels" });
  await logActivity(req, "hostel.submit_verification", "Hostel", h._id, {}, h._id);
  res.json({ hostel: h });
});

/* ---------- favorites ---------- */
exports.listFavorites = asyncHandler(async (req, res) => {
  const hostels = await Hostel.find({ $and: [Hostel.publicFilter(), { _id: { $in: req.user.favorites } }] }).populate("owner", "name");
  const stats = await computeHostelStats(hostels.map((h) => h._id));
  res.json({ hostels: hostels.map((h) => serialize(h, stats.get(String(h._id)), h.owner)), ids: req.user.favorites });
});
exports.addFavorite = asyncHandler(async (req, res) => {
  if (!(await Hostel.exists({ _id: req.params.id }))) throw new ApiError(404, "Hostel not found.");
  await User.updateOne({ _id: req.user._id }, { $addToSet: { favorites: req.params.id } });
  res.status(201).json({ message: "Saved to favorites." });
});
exports.removeFavorite = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { favorites: req.params.id } });
  res.json({ message: "Removed from favorites." });
});

exports.serialize = serialize;
