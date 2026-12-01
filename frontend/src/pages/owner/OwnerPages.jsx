import { useState } from "react";
import { Link } from "react-router-dom";
import { Users, BedDouble, Wallet, ClipboardList, Plus, Trash2, Pencil, Image as ImageIcon, Download, ShieldAlert, UserPlus, LogOut } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from "recharts";
import api, { openFile, imgUrl } from "../../api/client";
import { useFetch, useAction } from "../../hooks/useApi";
import { PageHeader, StatCard, Table, StatusBadge, Button, Modal, Input, Select, Textarea, Checkbox, EmptyState, PageLoader, ErrorBox, Badge, Tabs, VerifyBadge, useConfirm } from "../../components/ui";
import { MapPicker, ImageUploader, useFacilityList } from "../../components/hostel/HostelParts";
import { money, date, dateTime, label, AREAS } from "../../utils/format";

const Load = ({ q, children }) => (q.loading ? <PageLoader /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : typeof children === "function" ? children() : children);

/* ================= OVERVIEW ================= */
export function OwnerHome() {
  const me = useFetch("/hostels/mine/profile");
  const occ = useFetch("/owner/reports/occupancy");
  const fin = useFetch("/owner/reports/financial");
  const apps = useFetch("/owner/bookings", { status: "pending" });
  const h = me.data?.hostel;
  const colors = ["#0b2545", "#f2b84b", "#0e9f8e", "#c3cddd"];
  const t = occ.data?.totals;
  const pie = t ? [{ name: "Occupied", value: t.occupied }, { name: "Reserved", value: t.reserved }, { name: "Available", value: t.available }, { name: "Other", value: Math.max(t.total - t.occupied - t.reserved - t.available, 0) }].filter((x) => x.value > 0) : [];
  const outstanding = (fin.data?.outstanding || []).reduce((a, o) => a + o.due, 0);
  return (
    <Load q={me}>{() => (<>
      <PageHeader title={h?.name} subtitle="Your hostel at a glance." actions={h && <VerifyBadge verification={h.verification} />} />
      {h && h.verification.status !== "verified" && !h.verification.isDemo && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="flex items-center gap-2"><ShieldAlert size={18} />{h.verification.status === "pending" ? "Your documents are being reviewed. Your hostel is not public yet." : h.verification.status === "rejected" ? `Verification was rejected: ${h.verificationNote || "see the verification page"}.` : h.verification.status === "suspended" ? "Your hostel is suspended and hidden from the public." : "Your hostel is hidden until you submit documents and get verified."}</p>
          <Link to="verification" className="btn btn-primary btn-sm">Open verification</Link>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={BedDouble} label="Occupancy" value={occ.data ? `${occ.data.occupancyRate}%` : "…"} hint={t && `${t.occupied} of ${t.total} beds`} tone="teal" />
        <StatCard icon={Users} label="Free seats" value={h?.stats.availableBeds ?? "…"} />
        <StatCard icon={ClipboardList} label="Pending applications" value={apps.data?.bookings.length ?? "…"} tone="amber" />
        <StatCard icon={Wallet} label="Outstanding dues" value={money(outstanding)} tone={outstanding ? "red" : "navy"} hint={fin.data?.pendingVerification ? `${fin.data.pendingVerification} payment(s) to verify` : undefined} />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[2fr_1fr]">
        <div className="card p-5"><h2 className="mb-3 text-lg font-bold">Collected fees by month</h2>
          {fin.data?.monthly.length ? <div className="h-64"><ResponsiveContainer><BarChart data={fin.data.monthly}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v) => money(v)} /><Bar dataKey="collected" fill="#0e9f8e" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="py-10 text-center text-sm text-navy-400">Verified payments will appear here.</p>}</div>
        <div className="card p-5"><h2 className="mb-3 text-lg font-bold">Bed status</h2>
          {pie.length ? <div className="h-64"><ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>{pie.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer></div> : <p className="py-10 text-center text-sm text-navy-400">Add rooms to see occupancy.</p>}
          <div className="flex flex-wrap justify-center gap-3 text-xs">{pie.map((p, i) => <span key={p.name} className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full" style={{ background: colors[i % colors.length] }} />{p.name} {p.value}</span>)}</div></div>
      </div>
    </>)}</Load>
  );
}

/* ================= HOSTEL PROFILE ================= */
const PHOTO_CATS = ["exterior", "reception", "room", "bathroom", "kitchen", "common", "security"];
export function OwnerProfile() {
  const q = useFetch("/hostels/mine/profile");
  const facilities = useFacilityList();
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const [f, setF] = useState(null);
  const [cat, setCat] = useState("exterior");
  const h = q.data?.hostel;
  if (h && !f) setF({ name: h.name, description: h.description || "", type: h.type, area: h.area, address: h.address, phone: h.phone, whatsapp: h.whatsapp || "", email: h.email || "", licenseInfo: h.licenseInfo || "", location: h.location || null, facilities: h.facilities, fees: { ...h.fees }, rules: h.rules || "", emergencyContacts: h.emergencyContacts || [], nearbyInstitutions: h.nearbyInstitutions || [], reservationHours: h.reservationHours });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const save = async () => {
    const body = { ...f, location: f.location || undefined, whatsapp: f.whatsapp, email: f.email };
    if (await run(() => api.put(`/hostels/${h._id}`, body), "Hostel updated.")) q.reload();
  };
  const upload = async (files) => { const fd = new FormData(); fd.append("category", cat); files.forEach((x) => fd.append("images", x)); await api.post(`/hostels/${h._id}/images`, fd); q.reload(); };
  const delImg = async (i) => { if (await confirm({ title: "Delete this photo?", danger: true, confirmLabel: "Delete" }) && await run(() => api.delete(`/hostels/${h._id}/images/${i._id}`), "Photo deleted.")) q.reload(); };
  const toggleFac = (k) => set("facilities", f.facilities.includes(k) ? f.facilities.filter((x) => x !== k) : [...f.facilities, k]);
  const feeInput = (k, t) => <Input key={k} label={t} type="number" min="0" value={f.fees[k]} onChange={(e) => set("fees", { ...f.fees, [k]: Number(e.target.value) })} />;
  return (
    <Load q={q}>{() => (<>
      {f && <>
        <PageHeader title="Hostel profile" subtitle="What visitors see on your public page." actions={<Button variant="accent" busy={busy} onClick={save}>Save all changes</Button>} />
        <div className="space-y-5">
          <section className="card grid gap-4 p-5 sm:grid-cols-2"><h2 className="text-lg font-bold sm:col-span-2">Basic details</h2>
            <Input label="Hostel name" value={f.name} onChange={(e) => set("name", e.target.value)} />
            <Select label="Type" options={[{ value: "boys", label: "Boys" }, { value: "girls", label: "Girls" }, { value: "coed", label: "Co-education" }]} value={f.type} onChange={(e) => set("type", e.target.value)} />
            <Select label="Area" options={AREAS.includes(f.area) ? AREAS : [f.area, ...AREAS]} value={f.area} onChange={(e) => set("area", e.target.value)} />
            <Input label="Phone" value={f.phone} onChange={(e) => set("phone", e.target.value)} /><Input label="WhatsApp" value={f.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} /><Input label="Email" value={f.email} onChange={(e) => set("email", e.target.value)} />
            <Input className="sm:col-span-2" label="Address" value={f.address} onChange={(e) => set("address", e.target.value)} />
            <Textarea className="sm:col-span-2" label="Description" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} />
            <Input className="sm:col-span-2" label="Registration / licence number (private)" value={f.licenseInfo} onChange={(e) => set("licenseInfo", e.target.value)} hint="Shown as official only after an admin reviews your uploaded registration document." />
          </section>
          <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Location</h2><MapPicker value={f.location} onChange={(v) => set("location", v)} /></section>
          <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Facilities</h2><p className="mb-3 text-sm text-navy-500">Tick only what you actually provide. Only ticked items appear publicly.</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{facilities.map((fa) => <Checkbox key={fa.key} label={fa.label} checked={f.facilities.includes(fa.key)} onChange={() => toggleFac(fa.key)} />)}</div></section>
          <section className="card grid gap-4 p-5 sm:grid-cols-3"><h2 className="text-lg font-bold sm:col-span-3">Fees and charges (PKR)</h2>
            {feeInput("admissionFee", "Admission fee")}{feeInput("securityDeposit", "Security deposit")}{feeInput("messFee", "Mess fee / month")}{feeInput("electricity", "Electricity / month")}{feeInput("laundry", "Laundry / month")}{feeInput("other", "Other charges")}
            <Input label="Seat hold after acceptance (hours)" type="number" min="1" max="336" value={f.reservationHours} onChange={(e) => set("reservationHours", Number(e.target.value))} hint="How long an accepted student has to pay." />
          </section>
          <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Near universities and colleges</h2>
            {f.nearbyInstitutions.map((n, i) => <div key={i} className="mb-2 flex gap-2"><input className="input" placeholder="Institution" value={n.name} onChange={(e) => set("nearbyInstitutions", f.nearbyInstitutions.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} /><input className="input w-32" type="number" placeholder="Walk (min)" value={n.walkingMinutes} onChange={(e) => set("nearbyInstitutions", f.nearbyInstitutions.map((x, j) => j === i ? { ...x, walkingMinutes: Number(e.target.value) } : x))} /><button onClick={() => set("nearbyInstitutions", f.nearbyInstitutions.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 size={17} className="text-navy-300" /></button></div>)}
            <Button variant="outline" size="sm" onClick={() => set("nearbyInstitutions", [...f.nearbyInstitutions, { name: "", walkingMinutes: 10 }])}><Plus size={14} /> Add institution</Button></section>
          <section className="card grid gap-4 p-5 md:grid-cols-2"><div><h2 className="mb-2 text-lg font-bold">Hostel rules</h2><Textarea rows={7} value={f.rules} onChange={(e) => set("rules", e.target.value)} /></div>
            <div><h2 className="mb-2 text-lg font-bold">Emergency contacts</h2>
              {f.emergencyContacts.map((c, i) => <div key={i} className="mb-2 flex gap-2"><input className="input" placeholder="Label" value={c.label} onChange={(e) => set("emergencyContacts", f.emergencyContacts.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} /><input className="input" placeholder="Phone" value={c.phone} onChange={(e) => set("emergencyContacts", f.emergencyContacts.map((x, j) => j === i ? { ...x, phone: e.target.value } : x))} /><button onClick={() => set("emergencyContacts", f.emergencyContacts.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 size={17} className="text-navy-300" /></button></div>)}
              <Button variant="outline" size="sm" onClick={() => set("emergencyContacts", [...f.emergencyContacts, { label: "", phone: "" }])}><Plus size={14} /> Add contact</Button></div></section>
          <section className="card p-5"><h2 className="mb-3 text-lg font-bold">Photos</h2>
            <ImageUploader onUpload={upload} extra={<select className="input w-40" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Photo category">{PHOTO_CATS.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select>} />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{h.images.map((i) => <div key={i._id} className="relative"><img src={imgUrl(i.url)} alt={i.category} className="aspect-[4/3] w-full rounded-xl object-cover" /><Badge className="absolute left-2 top-2">{label(i.category)}</Badge><button onClick={() => delImg(i)} className="absolute right-2 top-2 rounded-full bg-white p-1.5 shadow" aria-label="Delete photo"><Trash2 size={14} className="text-red-600" /></button></div>)}</div>
            {h.images.length === 0 && <p className="mt-3 text-sm text-navy-400">No photos yet. Listings with photos get far more applications.</p>}</section>
        </div>
      </>}
    </>)}</Load>
  );
}

/* ================= ROOMS & BEDS ================= */
const BED_STYLE = { available: "border-teal-200 bg-teal-50 text-teal-800", reserved: "border-amber-200 bg-amber-50 text-amber-800", occupied: "border-navy-300 bg-navy-900 text-white", maintenance: "border-red-200 bg-red-50 text-red-700" };
function RoomForm({ room, hostelId, onClose, onDone }) {
  const [f, setF] = useState(room ? { roomNumber: room.roomNumber, type: room.type, bedCount: room.bedCount, rentPerBed: room.rentPerBed, bathroom: room.bathroom, hasAC: room.hasAC, status: room.status } : { roomNumber: "", type: "double", bedCount: 2, rentPerBed: 6000, bathroom: "shared", hasAC: false, status: "active" });
  const { run, busy } = useAction();
  const save = async () => {
    const body = { ...f, bedCount: Number(f.bedCount), rentPerBed: Number(f.rentPerBed) };
    const ok = await run(() => (room ? api.put(`/rooms/${room._id}`, body) : api.post(`/hostels/${hostelId}/rooms`, body)), room ? "Room updated." : "Room created with its beds.");
    if (ok) { onDone(); onClose(); }
  };
  return (
    <Modal open onClose={onClose} title={room ? `Edit room ${room.roomNumber}` : "Add a room"} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="accent" busy={busy} onClick={save}>Save room</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Room number" value={f.roomNumber} onChange={(e) => setF({ ...f, roomNumber: e.target.value })} />
        <Select label="Room type" options={["single", "double", "triple", "shared"]} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} />
        <Input label="Number of beds" type="number" min="1" max="12" value={f.bedCount} onChange={(e) => setF({ ...f, bedCount: e.target.value })} hint="Each bed becomes a bookable seat." />
        <Input label="Monthly rent per bed (PKR)" type="number" min="0" value={f.rentPerBed} onChange={(e) => setF({ ...f, rentPerBed: e.target.value })} />
        <Select label="Bathroom" options={["attached", "shared"]} value={f.bathroom} onChange={(e) => setF({ ...f, bathroom: e.target.value })} />
        {room && <Select label="Room status" options={[{ value: "active", label: "Active" }, { value: "maintenance", label: "Under maintenance" }]} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} />}
        <Checkbox className="sm:col-span-2" label="Air conditioned" checked={f.hasAC} onChange={(v) => setF({ ...f, hasAC: v })} />
      </div>
    </Modal>
  );
}

export function OwnerRooms() {
  const me = useFetch("/hostels/mine/profile");
  const hid = me.data?.hostel?._id;
  const q = useFetch(hid ? `/hostels/${hid}/rooms` : null, { manage: 1 });
  const [form, setForm] = useState(null);
  const confirm = useConfirm();
  const { run } = useAction();
  const del = async (r) => { if (await confirm({ title: `Delete room ${r.roomNumber}?`, message: "Its beds will be removed. This is blocked if any bed is reserved or occupied.", danger: true, confirmLabel: "Delete room" }) && await run(() => api.delete(`/rooms/${r._id}`), "Room deleted.")) q.reload(); };
  const bed = async (b, status) => { if (await run(() => api.patch(`/beds/${b._id}`, { status }), status === "maintenance" ? "Bed marked for maintenance." : "Bed released.")) q.reload(); };
  const upload = (r) => async (files) => { const fd = new FormData(); files.forEach((x) => fd.append("images", x)); await api.post(`/rooms/${r._id}/images`, fd); q.reload(); };
  const delImg = async (r, i) => { if (await run(() => api.delete(`/rooms/${r._id}/images/${i._id}`), "Photo deleted.")) q.reload(); };
  return (
    <>
      <PageHeader title="Rooms and beds" subtitle="Seat availability is calculated from these beds. You cannot type a number by hand." actions={<Button variant="accent" onClick={() => setForm({})}><Plus size={16} /> Add room</Button>} />
      <Load q={me}>{() => (<><Load q={q}>{() => (<>
        {q.data?.rooms.length === 0 ? <EmptyState icon={BedDouble} title="No rooms yet" hint="Add your first room. Beds are created automatically." action={<Button variant="accent" onClick={() => setForm({})}>Add room</Button>} /> : (
          <div className="space-y-4">{q.data.rooms.map((r) => (
            <div key={r._id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="flex items-center gap-2 text-lg font-bold">Room {r.roomNumber} <Badge tone="navy">{label(r.type)}</Badge>{r.status === "maintenance" && <Badge tone="red">Maintenance</Badge>}</h2>
                  <p className="text-sm text-navy-500">{money(r.rentPerBed)} per bed · {label(r.bathroom)} bathroom · {r.hasAC ? "AC" : "Non-AC"} · {r.availableBeds}/{r.totalBeds} free</p></div>
                <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setForm(r)}><Pencil size={14} /> Edit</Button><Button size="sm" variant="ghost" onClick={() => del(r)}><Trash2 size={14} /></Button></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">{r.beds.map((b) => (
                <div key={b._id} className={`w-36 rounded-xl border p-2.5 text-xs ${BED_STYLE[b.status]}`}>
                  <p className="flex items-center justify-between font-bold"><span>{b.label}</span><span className="capitalize">{b.status}</span></p>
                  {b.occupant && <p className="mt-1 truncate opacity-90">{b.occupant.name}</p>}
                  {b.status === "reserved" && b.reservedUntil && <p className="opacity-80">until {dateTime(b.reservedUntil)}</p>}
                  {b.status === "available" && <button className="mt-1 underline" onClick={() => bed(b, "maintenance")}>Mark maintenance</button>}
                  {b.status === "maintenance" && <button className="mt-1 underline" onClick={() => bed(b, "available")}>Release</button>}
                </div>))}</div>
              <div className="mt-4 border-t border-navy-50 pt-3"><ImageUploader label="Add room photos" onUpload={upload(r)} />
                {r.images?.length > 0 && <div className="mt-3 flex gap-2 overflow-x-auto">{r.images.map((i) => <div key={i._id} className="relative shrink-0"><img src={imgUrl(i.url)} alt="" className="h-20 w-28 rounded-lg object-cover" /><button onClick={() => delImg(r, i)} className="absolute right-1 top-1 rounded-full bg-white p-1" aria-label="Delete photo"><Trash2 size={12} className="text-red-600" /></button></div>)}</div>}</div>
            </div>))}</div>)}
      </>)}</Load></>)}</Load>
      {form && <RoomForm room={form._id ? form : null} hostelId={hid} onClose={() => setForm(null)} onDone={q.reload} />}
    </>
  );
}

/* ================= APPLICATIONS ================= */
export function OwnerApplications() {
  const q = useFetch("/owner/bookings");
  const [tab, setTab] = useState("pending");
  const [dlg, setDlg] = useState(null);
  const [note, setNote] = useState("");
  const [extra, setExtra] = useState({ messSubscribed: false, checkIn: "", deducted: 0 });
  const { run, busy } = useAction();
  const all = q.data?.bookings || [];
  const groups = { pending: ["pending", "under_review"], progress: ["accepted", "awaiting_payment", "confirmed"], residents: ["checked_in"], closed: ["rejected", "cancelled", "checked_out"] };
  const list = all.filter((b) => groups[tab].includes(b.status));
  const act = async (b, status, body = {}, msg) => {
    const r = await run(() => api.patch(`/bookings/${b._id}/status`, { status, ...body }), msg);
    if (r) { setDlg(null); setNote(""); q.reload(); }
  };
  const actions = (b) => ({
    pending: [["under_review", "Start review", "outline"], ["accepted", "Accept", "accent"], ["rejected", "Reject", "ghost"]],
    under_review: [["accepted", "Accept", "accent"], ["rejected", "Reject", "ghost"]],
    accepted: [["awaiting_payment", "Request payment", "accent"], ["cancelled", "Cancel", "ghost"]],
    awaiting_payment: [["cancelled", "Cancel", "ghost"]],
    confirmed: [["checked_in", "Check in", "accent"], ["cancelled", "Cancel", "ghost"]],
    checked_in: [["checked_out", "Check out", "outline"]],
  }[b.status] || []);
  const click = (b, s) => {
    if (["rejected", "cancelled", "checked_in", "checked_out", "accepted"].includes(s)) { setDlg({ b, s }); return; }
    act(b, s, {}, "Updated.");
  };
  const submitDlg = () => {
    const { b, s } = dlg;
    const body = { note: note || undefined };
    if (s === "checked_in") Object.assign(body, { messSubscribed: extra.messSubscribed, checkIn: extra.checkIn || undefined });
    if (s === "checked_out") Object.assign(body, { deducted: Number(extra.deducted) || 0, settlementNote: note || undefined });
    act(b, s, body, { accepted: "Accepted. The seat is reserved for the student.", rejected: "Application rejected and seat released.", cancelled: "Booking cancelled and seat released.", checked_in: "Student checked in.", checked_out: "Student checked out and seat released." }[s]);
  };
  return (
    <>
      <PageHeader title="Applications" subtitle="Review, accept, and move students through payment and check-in." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "pending", label: "New", count: all.filter((b) => groups.pending.includes(b.status)).length }, { value: "progress", label: "Accepted / payment", count: all.filter((b) => groups.progress.includes(b.status)).length }, { value: "residents", label: "Checked in", count: all.filter((b) => groups.residents.includes(b.status)).length }, { value: "closed", label: "Closed" }]} />
      <Load q={q}>{() => (<>
        <Table rows={list} empty="No applications in this tab."
          columns={[
            { title: "Student", render: (b) => <><b>{b.student.name}</b><br /><span className="text-xs text-navy-400">{b.student.phone}{b.student.studentProfile?.university ? ` · ${b.student.studentProfile.university}` : ""}</span></> },
            { title: "Seat", render: (b) => `Room ${b.room.roomNumber} · ${b.bed.label}` },
            { title: "Applied", render: (b) => dateTime(b.createdAt) },
            { title: "Message", render: (b) => <span className="line-clamp-2 max-w-[200px] text-xs">{b.message || "—"}</span> },
            { title: "Hold until", render: (b) => (["pending", "under_review", "accepted", "awaiting_payment"].includes(b.status) ? dateTime(b.reservedUntil) : "—") },
            { title: "Invoice", render: (b) => (b.initialInvoice ? <StatusBadge status={b.initialInvoice.status} /> : "—") },
            { title: "Status", render: (b) => <StatusBadge status={b.status} /> },
            { title: "Actions", render: (b) => <div className="flex flex-wrap gap-1.5">{actions(b).map(([s, t, v]) => <Button key={s} size="sm" variant={v} onClick={() => click(b, s)}>{t}</Button>)}{b.status === "awaiting_payment" && <Link to="../fees" className="btn btn-outline btn-sm">Verify payment</Link>}</div> },
          ]} />
      </>)}</Load>
      <Modal open={!!dlg} onClose={() => setDlg(null)} title={dlg ? `${label(dlg.s)}: ${dlg.b.student.name}` : ""} footer={<><Button variant="outline" onClick={() => setDlg(null)}>Back</Button><Button variant={["rejected", "cancelled"].includes(dlg?.s) ? "danger" : "accent"} busy={busy} onClick={submitDlg}>Confirm</Button></>}>
        <div className="space-y-4">
          {dlg?.s === "accepted" && <p className="text-sm text-navy-600">The seat will be reserved for the student for {" "}<b>your configured hold period</b>. Next, request payment to generate the admission invoice.</p>}
          {dlg?.s === "checked_in" && <><Input label="Check-in date" type="date" value={extra.checkIn} onChange={(e) => setExtra({ ...extra, checkIn: e.target.value })} hint="Leave empty for today." /><Checkbox label="Subscribe to mess" checked={extra.messSubscribed} onChange={(v) => setExtra({ ...extra, messSubscribed: v })} /></>}
          {dlg?.s === "checked_out" && <Input label="Deposit deduction (PKR)" type="number" min="0" value={extra.deducted} onChange={(e) => setExtra({ ...extra, deducted: e.target.value })} hint="Damages or unpaid dues kept from the security deposit. The rest is refunded." />}
          <Textarea label={dlg?.s === "rejected" ? "Reason (shown to the student)" : "Note (optional)"} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}

/* ================= RESIDENTS ================= */
export function OwnerResidents() {
  const [status, setStatus] = useState("active");
  const q = useFetch("/owner/residents", { status });
  const me = useFetch("/hostels/mine/profile");
  const [detail, setDetail] = useState(null);
  const [edit, setEdit] = useState(null);
  const [admit, setAdmit] = useState(false);
  const { run, busy } = useAction();
  const open = async (r) => { const { data } = await api.get(`/owner/residents/${r._id}`); setDetail(data); };
  const saveEdit = async () => { if (await run(() => api.patch(`/owner/residents/${edit._id}`, { messSubscribed: edit.messSubscribed, monthlyRent: Number(edit.monthlyRent), notes: edit.notes || undefined }), "Resident updated.")) { setEdit(null); q.reload(); } };
  return (
    <>
      <PageHeader title="Residents" subtitle="Admission records, rooms and dues." actions={<><Button variant="outline" size="sm" onClick={() => openFile("/owner/residents/export", "residents.csv")}><Download size={14} /> Export CSV</Button><Button variant="accent" size="sm" onClick={() => setAdmit(true)}><UserPlus size={14} /> Admit student</Button></>} />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: "active", label: "Current" }, { value: "checked_out", label: "Past residents" }]} />
      <Load q={q}>{() => (<>
        <Table rows={q.data?.residents || []} empty="No residents here yet."
          columns={[
            { title: "Student", render: (r) => <><b>{r.user.name}</b><br /><span className="text-xs text-navy-400">{r.user.phone} · {r.user.studentProfile?.university || "—"}</span></> },
            { title: "Room", render: (r) => `${r.room.roomNumber} · ${r.bed.label}` },
            { title: "Check-in", render: (r) => date(r.checkIn) },
            { title: status === "active" ? "Rent" : "Check-out", render: (r) => (status === "active" ? money(r.monthlyRent) : date(r.actualCheckOut)) },
            { title: "Dues", render: (r) => (r.outstanding ? <Badge tone="red">{money(r.outstanding)}</Badge> : <Badge tone="green">Clear</Badge>) },
            { title: "", render: (r) => <div className="flex flex-wrap items-center gap-1.5">{r.checkoutRequested && <Badge tone="amber"><LogOut size={11} /> Wants to leave</Badge>}<Button size="sm" variant="outline" onClick={() => open(r)}>Record</Button>{status === "active" && <Button size="sm" variant="ghost" onClick={() => setEdit({ ...r })}>Edit</Button>}</div> },
          ]} />
        {status === "active" && (q.data?.residents || []).some((r) => r.checkoutRequested) && <p className="mt-3 text-sm text-navy-500">To check a resident out, open <Link className="font-semibold text-teal-600" to="../applications">Applications → Checked in</Link> and use “Check out” to settle the deposit.</p>}
      </>)}</Load>

      <Modal open={!!detail} onClose={() => setDetail(null)} wide title="Student record">
        {detail && <div className="space-y-4 text-sm">
          <dl className="grid gap-3 sm:grid-cols-2">{[["Name", detail.student.name], ["Phone", detail.student.phone], ["Email", detail.student.email], ["CNIC", detail.student.cnic || "—"], ["University", detail.student.studentProfile?.university], ["Department", detail.student.studentProfile?.department], ["Student ID", detail.student.studentProfile?.studentId], ["Guardian", `${detail.student.studentProfile?.guardianName || "—"} · ${detail.student.studentProfile?.guardianPhone || ""}`], ["Emergency contact", detail.student.studentProfile?.emergencyContact], ["Check-in", date(detail.resident.checkIn)], ["Expected check-out", date(detail.resident.expectedCheckOut)], ["Security deposit", money(detail.resident.securityDeposit)]].map(([k, v]) => <div key={k}><dt className="text-navy-400">{k}</dt><dd className="font-semibold">{v || "—"}</dd></div>)}</dl>
          {detail.resident.depositSettlement?.settledAt && <p className="rounded-lg bg-navy-50 p-3">Deposit settled {date(detail.resident.depositSettlement.settledAt)}: refunded {money(detail.resident.depositSettlement.refunded)}, deducted {money(detail.resident.depositSettlement.deducted)}.</p>}
          <h3 className="font-bold">Recent invoices</h3>
          <ul className="divide-y divide-navy-50">{detail.invoices.map((i) => <li key={i._id} className="flex items-center justify-between py-2"><span>{i.invoiceNo} · {i.period || i.kind}</span><span className="flex items-center gap-2">{money(i.paidAmount)} / {money(i.total)} <StatusBadge status={i.status} /></span></li>)}{detail.invoices.length === 0 && <li className="py-2 text-navy-400">No invoices.</li>}</ul>
          <p className="text-xs text-navy-400">Sensitive details are visible only to you as this student’s hostel.</p>
        </div>}
      </Modal>
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Edit resident" footer={<><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button variant="accent" busy={busy} onClick={saveEdit}>Save</Button></>}>
        {edit && <div className="space-y-4"><Input label="Monthly rent (PKR)" type="number" value={edit.monthlyRent} onChange={(e) => setEdit({ ...edit, monthlyRent: e.target.value })} /><Checkbox label="Mess subscribed" checked={edit.messSubscribed} onChange={(v) => setEdit({ ...edit, messSubscribed: v })} /><Textarea label="Internal notes" value={edit.notes || ""} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></div>}
      </Modal>
      {admit && me.data && <AdmitModal hostelId={me.data.hostel._id} onClose={() => setAdmit(false)} onDone={q.reload} />}
    </>
  );
}

function AdmitModal({ hostelId, onClose, onDone }) {
  const rooms = useFetch(`/hostels/${hostelId}/rooms`, { manage: 1 });
  const [f, setF] = useState({ studentEmail: "", bedId: "", expectedCheckOut: "", messSubscribed: false });
  const { run, busy } = useAction();
  const beds = (rooms.data?.rooms || []).flatMap((r) => r.status === "active" ? r.beds.filter((b) => b.status === "available").map((b) => ({ value: b._id, label: `Room ${r.roomNumber} · ${b.label} · ${money(r.rentPerBed)}` })) : []);
  const save = async () => { if (await run(() => api.post("/owner/residents/admit", { ...f, expectedCheckOut: f.expectedCheckOut || undefined }), "Student admitted.")) { onDone(); onClose(); } };
  return (
    <Modal open onClose={onClose} title="Admit a student directly" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="accent" busy={busy} disabled={!f.studentEmail || !f.bedId} onClick={save}>Admit</Button></>}>
      <div className="space-y-4"><p className="text-sm text-navy-500">For walk-ins. The student needs a registered account. The seat is marked occupied immediately.</p>
        <Input label="Student email" type="email" value={f.studentEmail} onChange={(e) => setF({ ...f, studentEmail: e.target.value })} />
        <Select label="Free seat" placeholder="Choose a seat" options={beds} value={f.bedId} onChange={(e) => setF({ ...f, bedId: e.target.value })} />
        <Input label="Expected check-out (optional)" type="date" value={f.expectedCheckOut} onChange={(e) => setF({ ...f, expectedCheckOut: e.target.value })} />
        <Checkbox label="Subscribe to mess" checked={f.messSubscribed} onChange={(v) => setF({ ...f, messSubscribed: v })} /></div>
    </Modal>
  );
}
