const ROLES = { ADMIN: "super_admin", OWNER: "owner", STUDENT: "student", RECEPTION: "reception" };

const BOOKING = {
  PENDING: "pending",
  UNDER_REVIEW: "under_review",
  ACCEPTED: "accepted",
  REJECTED: "rejected",
  AWAITING_PAYMENT: "awaiting_payment",
  CONFIRMED: "confirmed",
  CANCELLED: "cancelled",
  CHECKED_IN: "checked_in",
  CHECKED_OUT: "checked_out",
};

// Statuses in which the booking still occupies a bed (reserved or occupied).
const ACTIVE_BOOKING = [
  BOOKING.PENDING, BOOKING.UNDER_REVIEW, BOOKING.ACCEPTED,
  BOOKING.AWAITING_PAYMENT, BOOKING.CONFIRMED, BOOKING.CHECKED_IN,
];

// Allowed transitions of the booking state machine.
const TRANSITIONS = {
  pending: ["under_review", "accepted", "rejected", "cancelled"],
  under_review: ["accepted", "rejected", "cancelled"],
  accepted: ["awaiting_payment", "rejected", "cancelled"],
  awaiting_payment: ["confirmed", "cancelled", "rejected"],
  confirmed: ["checked_in", "cancelled"],
  checked_in: ["checked_out"],
  rejected: [],
  cancelled: [],
  checked_out: [],
};

const HOSTEL_TYPES = ["boys", "girls", "coed"];
const ROOM_TYPES = ["single", "double", "triple", "shared"];
const BED_STATUS = ["available", "reserved", "occupied", "maintenance"];
const VERIFICATION = ["not_submitted", "pending", "verified", "rejected", "suspended"];
const COMPLAINT_CATEGORIES = ["electricity", "water", "heater", "geyser", "wifi", "cleaning", "mess_food", "security", "room_maintenance", "other"];
const COMPLAINT_STATUS = ["submitted", "in_progress", "resolved", "rejected"];

const DEFAULT_FACILITIES = [
  ["iron", "Iron", "comfort"], ["room_heater", "Room heater", "comfort"], ["geyser", "Geyser", "comfort"],
  ["hot_water", "Hot water", "comfort"], ["cctv", "CCTV cameras", "security"], ["security_guard", "Security guard", "security"],
  ["reception", "Reception", "services"], ["wifi", "Wi-Fi", "services"], ["electricity_backup", "Electricity backup", "utilities"],
  ["generator_ups", "Generator / UPS", "utilities"], ["drinking_water", "Clean drinking water", "utilities"],
  ["attached_bathroom", "Attached bathroom", "rooms"], ["shared_bathroom", "Shared bathroom", "rooms"],
  ["laundry", "Laundry service", "services"], ["study_room", "Study room", "common"], ["common_room", "Common room", "common"],
  ["parking", "Parking", "services"], ["kitchen", "Kitchen", "food"], ["mess", "Mess", "food"],
  ["daily_cleaning", "Daily cleaning", "services"], ["furniture", "Furniture", "rooms"], ["bed_mattress", "Bed and mattress", "rooms"],
  ["wardrobe", "Wardrobe", "rooms"], ["study_table", "Study table", "rooms"], ["fans", "Fans", "rooms"],
  ["air_conditioning", "Air conditioning", "rooms"], ["fire_safety", "Fire safety equipment", "security"], ["first_aid", "First aid box", "security"],
];

module.exports = {
  ROLES, BOOKING, ACTIVE_BOOKING, TRANSITIONS, HOSTEL_TYPES, ROOM_TYPES, BED_STATUS,
  VERIFICATION, COMPLAINT_CATEGORIES, COMPLAINT_STATUS, DEFAULT_FACILITIES,
};
