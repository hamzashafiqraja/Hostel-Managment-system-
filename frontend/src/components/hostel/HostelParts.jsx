import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Heart, MapPin, Phone, MessageCircle, Users, Wifi, Utensils, ShieldCheck, Car, WashingMachine, Bath, Star, Upload, X, Scale, ChevronLeft, ChevronRight, Check } from "lucide-react";
import api, { imgUrl, errMsg } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { Badge, VerifyBadge, Stars } from "../ui";
import { money, HOSTEL_TYPE, waLink, MIRPUR_CENTER } from "../../utils/format";

/* ---------- facility catalogue (labels) ---------- */
let facilityCache = null;
export function useFacilityLabels() {
  const [map, setMap] = useState(facilityCache || {});
  useEffect(() => {
    if (facilityCache) return;
    api.get("/facilities").then((r) => {
      facilityCache = Object.fromEntries(r.data.facilities.map((f) => [f.key, f]));
      setMap(facilityCache);
    }).catch(() => {});
  }, []);
  return map;
}
export const useFacilityList = () => Object.values(useFacilityLabels());

const ICONS = { wifi: Wifi, mess: Utensils, cctv: ShieldCheck, security_guard: ShieldCheck, parking: Car, laundry: WashingMachine, attached_bathroom: Bath };

export function FacilityChips({ keys = [], limit, labels }) {
  const shown = limit ? keys.slice(0, limit) : keys;
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((k) => {
        const Icon = ICONS[k] || Check;
        return <span key={k} className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-1 text-xs font-medium text-navy-700"><Icon size={12} className="text-teal-600" />{labels[k]?.label || k}</span>;
      })}
      {limit && keys.length > limit && <span className="rounded-full px-2 py-1 text-xs font-medium text-navy-400">+{keys.length - limit} more</span>}
    </div>
  );
}

/* ---------- favorites + compare ---------- */
const COMPARE_KEY = "mh_compare";
export const getCompare = () => { try { return JSON.parse(sessionStorage.getItem(COMPARE_KEY) || "[]"); } catch { return []; } };
export function useCompare() {
  const [ids, setIds] = useState(getCompare());
  const toast = useToast();
  const toggle = (id) => {
    const cur = getCompare();
    let next;
    if (cur.includes(id)) next = cur.filter((x) => x !== id);
    else if (cur.length >= 3) { toast.error("You can compare up to 3 hostels."); return; }
    else next = [...cur, id];
    sessionStorage.setItem(COMPARE_KEY, JSON.stringify(next));
    setIds(next);
    window.dispatchEvent(new Event("mh:compare"));
  };
  useEffect(() => {
    const h = () => setIds(getCompare());
    window.addEventListener("mh:compare", h);
    return () => window.removeEventListener("mh:compare", h);
  }, []);
  return { ids, toggle };
}

export function FavoriteButton({ hostelId, className = "" }) {
  const { user, favorites, toggleFavorite } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const active = favorites.includes(String(hostelId));
  const click = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!user) { toast.error("Sign in to save hostels."); return nav("/login"); }
    if (user.role !== "student") return toast.error("Only student accounts can save favorites.");
    try { toast.success((await toggleFavorite(hostelId)) ? "Saved to favorites." : "Removed from favorites."); } catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <button onClick={click} aria-label={active ? "Remove from favorites" : "Save to favorites"} aria-pressed={active}
      className={`grid h-9 w-9 place-items-center rounded-full bg-white/95 shadow ${className}`}>
      <Heart size={18} className={active ? "fill-red-500 text-red-500" : "text-navy-600"} />
    </button>
  );
}

/* ---------- hostel card ---------- */
export function HostelCard({ hostel: h, labels, compact }) {
  const { ids, toggle } = useCompare();
  const inCompare = ids.includes(h._id);
  const seats = h.stats.availableBeds;
  const wa = waLink(h.whatsapp || h.phone, `Hello, I am interested in ${h.name}.`);
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-navy-50">
        <Link to={`/hostels/${h.slug || h._id}`} tabIndex={-1} aria-hidden="true">
          <img src={imgUrl(h.images[0]?.url)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        </Link>
        <FavoriteButton hostelId={h._id} className="absolute right-3 top-3" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5"><VerifyBadge verification={h.verification} />{h.isFeatured && <Badge tone="amber">Featured</Badge>}</div>
        <span className={`absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold ${seats > 0 ? "bg-white text-teal-700" : "bg-navy-900 text-white"}`}>
          <Users size={12} className="mr-1 inline" />{seats > 0 ? `${seats} seat${seats > 1 ? "s" : ""} available` : "Fully booked"}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg font-bold leading-snug"><Link to={`/hostels/${h.slug || h._id}`} className="hover:text-teal-600">{h.name}</Link></h3>
            <Badge tone="navy">{HOSTEL_TYPE[h.type]}</Badge>
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm text-navy-500"><MapPin size={14} />{h.area}, Mirpur</p>
          {h.rating.count > 0 && <p className="mt-1 flex items-center gap-1.5 text-sm"><Stars value={h.rating.avg} /><span className="font-semibold">{h.rating.avg}</span><span className="text-navy-400">({h.rating.count})</span></p>}
        </div>
        {!compact && labels && <FacilityChips keys={h.facilities} limit={4} labels={labels} />}
        <div className="mt-auto flex items-end justify-between border-t border-navy-50 pt-3">
          <div><p className="text-xs text-navy-400">Monthly from</p><p className="text-xl font-bold text-navy-900">{money(h.stats.minRent)}</p></div>
          <div className="flex gap-1.5">
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm" aria-label={`WhatsApp ${h.name}`}><MessageCircle size={15} /></a>}
            <a href={`tel:${h.phone}`} className="btn btn-outline btn-sm" aria-label={`Call ${h.name}`}><Phone size={15} /></a>
            <Link to={`/hostels/${h.slug || h._id}`} className="btn btn-primary btn-sm">View details</Link>
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-navy-500">
          <input type="checkbox" checked={inCompare} onChange={() => toggle(h._id)} className="h-3.5 w-3.5 rounded border-navy-300 text-teal-500" /><Scale size={12} /> Compare
        </label>
      </div>
    </article>
  );
}

export function CompareBar() {
  const { ids } = useCompare();
  const nav = useNavigate();
  if (!ids.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-navy-100 bg-white p-3 shadow-lift">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <p className="text-sm font-semibold"><Scale size={16} className="mr-1.5 inline text-teal-600" />{ids.length} hostel{ids.length > 1 ? "s" : ""} selected {ids.length < 2 && <span className="font-normal text-navy-400">(pick at least 2)</span>}</p>
        <button disabled={ids.length < 2} onClick={() => nav("/compare")} className="btn btn-accent btn-sm">Compare now</button>
      </div>
    </div>
  );
}

/* ---------- gallery ---------- */
export function Gallery({ images, rooms = [] }) {
  const all = [...images.map((i) => ({ url: i.url, cat: i.category })), ...rooms.flatMap((r) => (r.images || []).map((i) => ({ url: i.url, cat: `Room ${r.roomNumber}` })))];
  const [idx, setIdx] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  if (!all.length) all.push({ url: "", cat: "exterior" });
  const prev = () => setIdx((i) => (i - 1 + all.length) % all.length);
  const next = () => setIdx((i) => (i + 1) % all.length);
  return (
    <div>
      <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-navy-50">
        <button className="h-full w-full" onClick={() => setLightbox(true)} aria-label="Open photo"><img src={imgUrl(all[idx].url)} alt={`${all[idx].cat} photo`} className="h-full w-full object-cover" /></button>
        {all.length > 1 && (<>
          <button onClick={prev} className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow" aria-label="Previous photo"><ChevronLeft size={18} /></button>
          <button onClick={next} className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow" aria-label="Next photo"><ChevronRight size={18} /></button>
        </>)}
        <span className="absolute bottom-3 left-3 rounded-full bg-navy-900/80 px-3 py-1 text-xs font-semibold capitalize text-white">{all[idx].cat} · {idx + 1}/{all.length}</span>
      </div>
      {all.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {all.map((p, i) => <button key={i} onClick={() => setIdx(i)} aria-label={`Photo ${i + 1}`} className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-2 ${i === idx ? "ring-teal-500" : "ring-transparent"}`}><img src={imgUrl(p.url)} alt="" className="h-full w-full object-cover" loading="lazy" /></button>)}
        </div>
      )}
      {lightbox && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/85 p-4" onClick={() => setLightbox(false)}>
          <button className="absolute right-4 top-4 text-white" aria-label="Close"><X size={28} /></button>
          <img src={imgUrl(all[idx].url)} alt="" className="max-h-[88vh] max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}

/* ---------- maps ---------- */
const pinIcon = (text, cls = "") => L.divIcon({ className: "", html: `<div class="pin ${cls}">${text}</div>`, iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -16] });

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => { if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 }); else if (points.length === 1) map.setView(points[0], 15); }, [points, map]);
  return null;
}

export function HostelMap({ hostels, height = "h-[70vh]", single }) {
  const pts = hostels.filter((h) => h.location?.lat).map((h) => [h.location.lat, h.location.lng]);
  return (
    <MapContainer center={MIRPUR_CENTER} zoom={13} scrollWheelZoom className={`${height} w-full`}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitBounds points={pts} />
      {hostels.filter((h) => h.location?.lat).map((h) => (
        <Marker key={h._id} position={[h.location.lat, h.location.lng]} icon={pinIcon(h.availableBeds ?? "•", h.isDemo ? "demo" : h.platformVerified ? "ok" : "")}>
          {!single && (
            <Popup>
              <div className="w-48">
                <img src={imgUrl(h.image)} alt="" className="mb-2 h-24 w-full rounded-lg object-cover" />
                <p className="font-bold">{h.name}</p>
                <p className="text-xs text-slate-500">{h.area} · {HOSTEL_TYPE[h.type]}</p>
                <p className="my-1 text-xs">{h.availableBeds} seats free · from {money(h.minRent)}</p>
                {h.isDemo && <p className="mb-1 text-[11px] text-slate-500">Demo listing</p>}
                <div className="flex gap-2 text-xs font-semibold">
                  <Link to={`/hostels/${h.slug || h._id}`} className="text-teal-700">Open profile</Link>
                  <a href={`https://www.openstreetmap.org/directions?to=${h.location.lat},${h.location.lng}`} target="_blank" rel="noreferrer" className="text-navy-700">Directions</a>
                </div>
              </div>
            </Popup>
          )}
        </Marker>
      ))}
    </MapContainer>
  );
}

function ClickHandler({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }) });
  return null;
}
export function MapPicker({ value, onChange }) {
  const center = value?.lat ? [value.lat, value.lng] : MIRPUR_CENTER;
  return (
    <div>
      <MapContainer center={center} zoom={value?.lat ? 16 : 13} className="h-72 w-full">
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <ClickHandler onPick={onChange} />
        {value?.lat && <Marker position={[value.lat, value.lng]} icon={pinIcon("•", "ok")} />}
      </MapContainer>
      <p className="mt-1.5 text-xs text-navy-500">{value?.lat ? `Selected: ${value.lat}, ${value.lng}` : "Click the map to place your hostel."}</p>
    </div>
  );
}

/* ---------- image uploader ---------- */
export function ImageUploader({ onUpload, multiple = true, label = "Upload photos", accept = "image/jpeg,image/png,image/webp", extra }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const pick = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    const big = files.find((f) => f.size > 5 * 1024 * 1024);
    if (big) { toast.error(`${big.name} is larger than 5 MB.`); e.target.value = ""; return; }
    setBusy(true);
    try { await onUpload(files); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); e.target.value = ""; }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={ref} type="file" accept={accept} multiple={multiple} hidden onChange={pick} />
      <button type="button" disabled={busy} onClick={() => ref.current.click()} className="btn btn-outline btn-sm"><Upload size={15} />{busy ? "Uploading…" : label}</button>
      <span className="text-xs text-navy-400">JPG, PNG or WebP · max 5 MB each</span>
      {extra}
    </div>
  );
}
