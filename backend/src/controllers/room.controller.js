const { Room, Bed, Booking, Hostel, User } = require("../models");
const { ApiError, asyncHandler } = require("../utils/ApiError");
const { releaseExpiredReservations } = require("../services/availability.service");
const { findVisible } = require("./hostel.controller");
const { saveImage, deleteImage } = require("../utils/storage");
const { ROLES } = require("../config/constants");
const logActivity = require("../utils/activityLogger");

const bedLabels = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `B${from + i}`);

// Public: rooms with seat availability derived from bed documents. Owners can request ?manage=1 for full detail.
exports.listForHostel = asyncHandler(async (req, res) => {
  const hostel = await findVisible(req.params.id, req.user);
  await releaseExpiredReservations();
  const isOwner = req.user && String(hostel.owner._id) === String(req.user._id);
  const manage = isOwner && req.query.manage === "1";
  const [rooms, beds] = await Promise.all([Room.find({ hostel: hostel._id }).sort({ roomNumber: 1 }).lean(), Bed.find({ hostel: hostel._id }).sort({ label: 1 }).lean()]);
  let occupantByBooking = {};
  if (manage) {
    const bookings = await Booking.find({ _id: { $in: beds.map((b) => b.currentBooking).filter(Boolean) } }).populate("student", "name phone").lean();
    occupantByBooking = Object.fromEntries(bookings.map((b) => [String(b._id), { name: b.student?.name, phone: b.student?.phone, status: b.status }]));
  }
  const out = rooms.map((r) => {
    const rb = beds.filter((b) => String(b.room) === String(r._id));
    const available = r.status === "active" ? rb.filter((b) => b.status === "available").length : 0;
    return {
      ...r, totalBeds: rb.length, availableBeds: available, occupiedBeds: rb.filter((b) => ["occupied", "reserved"].includes(b.status)).length,
      beds: rb.map((b) => manage
        ? { _id: b._id, label: b.label, status: b.status, reservedUntil: b.reservedUntil, occupant: occupantByBooking[String(b.currentBooking)] }
        : { _id: b._id, label: b.label, available: r.status === "active" && b.status === "available" }),
    };
  });
  res.json({ rooms: out });
});

exports.create = asyncHandler(async (req, res) => {
  const h = req.hostel;
  if (String(h._id) !== req.params.id) throw new ApiError(403, "You can only add rooms to your own hostel.");
  const room = await Room.create({ ...req.body, hostel: h._id });
  await Bed.insertMany(bedLabels(1, room.bedCount).map((label) => ({ hostel: h._id, room: room._id, label })));
  await logActivity(req, "room.create", "Room", room._id, { roomNumber: room.roomNumber }, h._id);
  res.status(201).json({ room });
});

exports.update = asyncHandler(async (req, res) => {
  const room = await Room.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!room) throw new ApiError(404, "Room not found.");
  const { bedCount, status, ...rest } = req.body;
  Object.assign(room, rest);

  if (bedCount && bedCount !== room.bedCount) {
    if (bedCount > room.bedCount) {
      await Bed.insertMany(bedLabels(room.bedCount + 1, bedCount).map((label) => ({ hostel: room.hostel, room: room._id, label, status: room.status === "maintenance" ? "maintenance" : "available" })));
    } else {
      const remove = bedLabels(bedCount + 1, room.bedCount);
      const busy = await Bed.countDocuments({ room: room._id, label: { $in: remove }, status: { $in: ["reserved", "occupied"] } });
      if (busy) throw new ApiError(409, "Cannot remove beds that are reserved or occupied.");
      await Bed.deleteMany({ room: room._id, label: { $in: remove } });
    }
    room.bedCount = bedCount;
  }
  if (status && status !== room.status) {
    room.status = status;
    if (status === "maintenance") await Bed.updateMany({ room: room._id, status: "available" }, { $set: { status: "maintenance" } });
    else await Bed.updateMany({ room: room._id, status: "maintenance" }, { $set: { status: "available" } });
  }
  await room.save();
  await logActivity(req, "room.update", "Room", room._id, {}, room.hostel);
  res.json({ room });
});

exports.remove = asyncHandler(async (req, res) => {
  const room = await Room.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!room) throw new ApiError(404, "Room not found.");
  if (await Bed.exists({ room: room._id, status: { $in: ["reserved", "occupied"] } })) throw new ApiError(409, "This room has reserved or occupied beds. Check residents out or cancel applications first.");
  await Bed.deleteMany({ room: room._id });
  for (const img of room.images) await deleteImage(img.publicId);
  await room.deleteOne();
  await logActivity(req, "room.delete", "Room", room._id, { roomNumber: room.roomNumber }, req.hostel._id);
  res.json({ message: "Room deleted." });
});

exports.addImages = asyncHandler(async (req, res) => {
  const room = await Room.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!room) throw new ApiError(404, "Room not found.");
  if (!req.files?.length) throw new ApiError(400, "Choose at least one image.");
  if (room.images.length + req.files.length > 10) throw new ApiError(400, "A room can have up to 10 photos.");
  for (const f of req.files) room.images.push(await saveImage(f, "rooms"));
  await room.save();
  res.status(201).json({ room });
});

exports.deleteImage = asyncHandler(async (req, res) => {
  const room = await Room.findOne({ _id: req.params.id, hostel: req.hostel._id });
  if (!room) throw new ApiError(404, "Room not found.");
  const img = room.images.id(req.params.imageId);
  if (!img) throw new ApiError(404, "Image not found.");
  await deleteImage(img.publicId);
  img.deleteOne();
  await room.save();
  res.json({ room });
});

// Owner can flag a free bed as under maintenance or release it again.
exports.setBedStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!["available", "maintenance"].includes(status)) throw new ApiError(400, "Status must be available or maintenance.");
  const from = status === "maintenance" ? "available" : "maintenance";
  const bed = await Bed.findOneAndUpdate({ _id: req.params.id, hostel: req.hostel._id, status: from }, { $set: { status } }, { new: true });
  if (!bed) throw new ApiError(409, "Only free beds can be marked for maintenance, and only maintenance beds can be released.");
  res.json({ bed });
});
