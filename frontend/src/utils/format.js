export const money = (n) => (n === null || n === undefined ? "—" : `PKR ${Number(n).toLocaleString("en-PK")}`);
export const date = (d) => (d ? new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const dateTime = (d) => (d ? new Date(d).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
export const label = (s) => (s ? String(s).replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "");
export const HOSTEL_TYPE = { boys: "Boys", girls: "Girls", coed: "Co-education" };
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const waLink = (num, text = "Hello, I found your hostel on Mirpur Hostels.") => {
  const n = String(num || "").replace(/\D/g, "").replace(/^0/, "92");
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
};
export const COMPLAINT_CATEGORIES = ["electricity", "water", "heater", "geyser", "wifi", "cleaning", "mess_food", "security", "room_maintenance", "other"];
export const MIRPUR_CENTER = [33.1478, 73.7517];
export const AREAS = ["Sector A", "Sector B", "Sector C", "Sector D", "Sector F", "Kotli Road", "Allama Iqbal Road", "Chaksawari Road", "New City"];
