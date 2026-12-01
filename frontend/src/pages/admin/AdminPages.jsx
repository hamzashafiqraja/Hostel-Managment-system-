import { useState } from "react";
import { Building2, Users, ShieldCheck, BedDouble, ClipboardList, Wallet, AlertTriangle, Star, Plus, Eye, FileText } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend, LineChart, Line } from "recharts";
import api, { openFile } from "../../api/client";
import { useFetch, useAction } from "../../hooks/useApi";
import { PageHeader, StatCard, Table, StatusBadge, Button, Modal, Input, Select, Textarea, Checkbox, EmptyState, PageLoader, ErrorBox, Badge, Tabs, Stars, VerifyBadge, useConfirm } from "../../components/ui";
import { money, date, dateTime, label } from "../../utils/format";

const Load = ({ q, children }) => (q.loading ? <PageLoader /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : typeof children === "function" ? children() : children);

export function AdminHome() {
  const q = useFetch("/admin/dashboard");
  const t = q.data?.totals;
  return (
    <>
      <PageHeader title="Platform overview" subtitle="Live statistics across every hostel." />
      <Load q={q}>{() => (<>{t && <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={Building2} label="Total hostels" value={t.hostels} />
          <StatCard icon={ShieldCheck} label="Platform verified" value={t.verified} tone="teal" />
          <StatCard icon={ClipboardList} label="Pending verification" value={t.pending} tone="amber" />
          <StatCard icon={Users} label="Registered students" value={t.students} hint={`${t.owners} owners`} />
          <StatCard icon={BedDouble} label="Available seats" value={t.availableSeats} hint={`of ${t.totalSeats} total`} tone="teal" />
          <StatCard icon={BedDouble} label="Occupied seats" value={t.occupiedSeats} hint={`${t.reservedSeats} reserved`} />
          <StatCard icon={ClipboardList} label="Booking applications" value={t.applications} hint={`${t.successfulBookings} successful`} />
          <StatCard icon={AlertTriangle} label="Open complaints" value={t.openComplaints} tone={t.openComplaints ? "red" : "navy"} hint={`${t.reportedReviews} reported reviews`} />
        </div>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <div className="card p-5"><h2 className="mb-3 text-lg font-bold">Monthly revenue (verified payments)</h2>{q.data.monthlyRevenue.length ? <div className="h-64"><ResponsiveContainer><BarChart data={q.data.monthlyRevenue}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={12} /><YAxis fontSize={12} /><Tooltip formatter={(v) => money(v)} /><Bar dataKey="revenue" fill="#0e9f8e" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="py-12 text-center text-sm text-navy-400">No verified payments yet.</p>}</div>
          <div className="card p-5"><h2 className="mb-3 text-lg font-bold">Applications vs confirmed</h2>{q.data.monthlyBookings.length ? <div className="h-64"><ResponsiveContainer><LineChart data={q.data.monthlyBookings}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend /><Line type="monotone" dataKey="applications" stroke="#0b2545" strokeWidth={2} /><Line type="monotone" dataKey="confirmed" stroke="#0e9f8e" strokeWidth={2} /></LineChart></ResponsiveContainer></div> : <p className="py-12 text-center text-sm text-navy-400">No applications yet.</p>}</div>
        </div>
        <div className="card mt-5 p-5"><h2 className="mb-3 text-lg font-bold">Bookings by status</h2><div className="flex flex-wrap gap-2">{q.data.bookingsByStatus.map((b) => <span key={b.status} className="flex items-center gap-2 rounded-xl bg-navy-50 px-3 py-2 text-sm"><StatusBadge status={b.status} /><b>{b.count}</b></span>)}{q.data.bookingsByStatus.length === 0 && <p className="text-sm text-navy-400">None.</p>}</div></div>
      </>}</>)}</Load>
    </>
  );
}

export function AdminHostels() {
  const [status, setStatus] = useState("pending");
  const q = useFetch("/admin/hostels", { status: status || undefined });
  const [sel, setSel] = useState(null);
  const [detail, setDetail] = useState(null);
  const [f, setF] = useState({ status: "verified", note: "", officialDocReviewed: false });
  const { run, busy } = useAction();
  const open = async (h) => { const { data } = await api.get(`/admin/hostels/${h._id}`); setDetail(data); setSel(h); setF({ status: h.verificationStatus === "pending" ? "verified" : h.verificationStatus, note: "", officialDocReviewed: !!h.officialDocReviewed }); };
  const decide = async () => { if (await run(() => api.patch(`/admin/hostels/${sel._id}/verification`, f), `Hostel marked ${label(f.status)}.`)) { setSel(null); q.reload(); } };
  const docDecision = async (d, s) => { if (await run(() => api.patch(`/admin/documents/${d._id}`, { status: s }), "Document updated.")) { const { data } = await api.get(`/admin/hostels/${sel._id}`); setDetail(data); } };
  const feature = async (h) => { if (await run(() => api.patch(`/admin/hostels/${h._id}/featured`), "Updated.")) q.reload(); };
  return (
    <>
      <PageHeader title="Hostels and verification" subtitle="Review identity, authority, address, photos and contact details before verifying." />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: "pending", label: "Pending" }, { value: "verified", label: "Verified" }, { value: "rejected", label: "Rejected" }, { value: "suspended", label: "Suspended" }, { value: "not_submitted", label: "Not submitted" }, { value: "", label: "All" }]} />
      <Load q={q}>{() => (<><Table rows={q.data?.hostels || []} empty="No hostels in this group."
        columns={[{ title: "Hostel", render: (h) => <><b>{h.name}</b> {h.isDemo && <Badge>Demo</Badge>}<br /><span className="text-xs text-navy-400">{h.area} · {label(h.type)}</span></> }, { title: "Owner", render: (h) => <>{h.owner?.name}<br /><span className="text-xs text-navy-400">{h.owner?.phone}</span></> }, { title: "Documents", key: "documentCount" }, { title: "Registered", render: (h) => date(h.createdAt) }, { title: "Status", render: (h) => <StatusBadge status={h.verificationStatus} /> }, { title: "Featured", render: (h) => <Checkbox checked={h.isFeatured} onChange={() => feature(h)} label="" /> },
          { title: "", render: (h) => <Button size="sm" variant="outline" onClick={() => open(h)}><Eye size={14} /> Review</Button> }]} /></>)}</Load>
      <Modal open={!!sel} onClose={() => setSel(null)} wide title={sel ? `Review: ${sel.name}` : ""} footer={<><Button variant="outline" onClick={() => setSel(null)}>Close</Button><Button variant="accent" busy={busy} onClick={decide}>Apply decision</Button></>}>
        {detail && <div className="space-y-5 text-sm">
          <dl className="grid gap-3 sm:grid-cols-2">{[["Owner", detail.hostel.owner.name], ["Owner CNIC", detail.ownerCnic || "—"], ["Owner phone", detail.hostel.owner.phone], ["Owner email", detail.hostel.owner.email], ["Address", detail.hostel.address], ["Declared licence no.", detail.hostel.licenseInfo || "—"], ["Hostel phone", detail.hostel.phone], ["Photos", `${detail.hostel.images.length} uploaded`]].map(([k, v]) => <div key={k}><dt className="text-navy-400">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
          <div><h3 className="mb-2 font-bold">Documents</h3><ul className="divide-y divide-navy-50">{detail.documents.map((d) => <li key={d._id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="flex items-center gap-2"><FileText size={15} />{label(d.docType)} · {d.originalName}</span><span className="flex items-center gap-2"><StatusBadge status={d.status} /><button className="font-semibold text-teal-600" onClick={() => openFile(`/documents/${d._id}/file`)}>Open</button><Button size="sm" variant="outline" onClick={() => docDecision(d, "accepted")}>Accept</Button><Button size="sm" variant="ghost" onClick={() => docDecision(d, "rejected")}>Reject</Button></span></li>)}{detail.documents.length === 0 && <li className="py-2 text-navy-400">No documents uploaded.</li>}</ul></div>
          <div className="grid gap-4 border-t border-navy-100 pt-4 sm:grid-cols-2">
            <Select label="Decision" options={[{ value: "verified", label: "Verify (Platform verified)" }, { value: "rejected", label: "Reject" }, { value: "suspended", label: "Suspend (hide from public)" }, { value: "pending", label: "Back to pending" }]} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} />
            <div className="flex items-end"><Checkbox label="I reviewed an official registration / licence document" checked={f.officialDocReviewed} onChange={(v) => setF({ ...f, officialDocReviewed: v })} /></div>
            <Textarea className="sm:col-span-2" label="Note to the owner" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
            <p className="text-xs text-navy-400 sm:col-span-2">The official-registration claim is only shown publicly if you tick this and a licence document exists. Verification needs the owner CNIC and an ownership or authorization document.</p></div>
        </div>}
      </Modal>
    </>
  );
}

export function AdminUsers() {
  const [role, setRole] = useState("");
  const [qs, setQs] = useState("");
  const q = useFetch("/admin/users", { role: role || undefined, q: qs || undefined });
  const { run } = useAction();
  const confirm = useConfirm();
  const toggle = async (u) => { if (await confirm({ title: `${u.isActive ? "Deactivate" : "Activate"} ${u.name}?`, message: u.isActive ? "They will no longer be able to sign in." : "They will be able to sign in again.", danger: u.isActive, confirmLabel: u.isActive ? "Deactivate" : "Activate" }) && await run(() => api.patch(`/admin/users/${u._id}/toggle`), "Updated.")) q.reload(); };
  return (
    <>
      <PageHeader title="Users" />
      <div className="mb-4 flex flex-wrap gap-3"><input className="input max-w-xs" placeholder="Search name or email" value={qs} onChange={(e) => setQs(e.target.value)} aria-label="Search users" /><Tabs value={role} onChange={setRole} tabs={[{ value: "", label: "All" }, { value: "student", label: "Students" }, { value: "owner", label: "Owners" }, { value: "reception", label: "Reception" }]} /></div>
      <Load q={q}>{() => (<><Table rows={q.data?.users || []}
        columns={[{ title: "Name", render: (u) => <><b>{u.name}</b> {u.isDemo && <Badge>Demo</Badge>}</> }, { title: "Email", key: "email" }, { title: "Phone", key: "phone" }, { title: "Role", render: (u) => label(u.role) }, { title: "Joined", render: (u) => date(u.createdAt) }, { title: "Last login", render: (u) => dateTime(u.lastLogin) }, { title: "Status", render: (u) => <StatusBadge status={u.isActive ? "active" : "suspended"} /> }, { title: "", render: (u) => u.role !== "super_admin" && <Button size="sm" variant="outline" onClick={() => toggle(u)}>{u.isActive ? "Deactivate" : "Activate"}</Button> }]} /></>)}</Load>
    </>
  );
}

export function AdminBookings() {
  const [status, setStatus] = useState("");
  const q = useFetch("/admin/bookings", { status: status || undefined });
  return (
    <>
      <PageHeader title="All bookings" />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: "", label: "All" }, ...["pending", "accepted", "awaiting_payment", "confirmed", "checked_in", "rejected", "cancelled"].map((s) => ({ value: s, label: label(s) }))]} />
      <Load q={q}>{() => (<><Table rows={q.data?.bookings || []} empty="No bookings."
        columns={[{ title: "Date", render: (b) => dateTime(b.createdAt) }, { title: "Student", render: (b) => b.student?.name }, { title: "Hostel", render: (b) => b.hostel?.name }, { title: "Seat", render: (b) => `${b.room?.roomNumber} · ${b.bed?.label}` }, { title: "Status", render: (b) => <StatusBadge status={b.status} /> }]} /></>)}</Load>
    </>
  );
}

export function AdminModeration() {
  const reviews = useFetch("/admin/reviews/reported");
  const complaints = useFetch("/complaints", { status: "submitted" });
  const { run } = useAction();
  const act = async (r, action) => { if (await run(() => api.patch(`/admin/reviews/${r._id}`, { action }), "Done.")) reviews.reload(); };
  return (
    <>
      <PageHeader title="Moderation and reports" />
      <h2 className="mb-3 text-lg font-bold">Reported reviews</h2>
      <Load q={reviews}>{() => (<>{reviews.data?.reviews.length === 0 ? <EmptyState icon={Star} title="Nothing reported" /> : <div className="space-y-3">{reviews.data.reviews.map((r) => (
        <div key={r._id} className="card p-4"><div className="flex items-center justify-between"><p className="font-semibold">{r.student?.name} on {r.hostel?.name} <StatusBadge status={r.status} /></p><Stars value={r.overall} /></div><p className="mt-1 text-sm">{r.comment || "—"}</p><p className="mt-1 text-xs text-navy-400">{r.reports.length} report(s)</p>
          <div className="mt-3 flex gap-2">{r.status === "visible" ? <Button size="sm" variant="danger" onClick={() => act(r, "hide")}>Hide review</Button> : <Button size="sm" variant="outline" onClick={() => act(r, "restore")}>Restore</Button>}<Button size="sm" variant="ghost" onClick={() => act(r, "dismiss")}>Dismiss reports</Button></div></div>))}</div>}</>)}</Load>
      <h2 className="mb-3 mt-8 text-lg font-bold">Open complaints across hostels</h2>
      <Load q={complaints}>{() => (<><Table rows={complaints.data?.complaints || []} empty="No open complaints." columns={[{ title: "Date", render: (c) => dateTime(c.createdAt) }, { title: "Hostel", render: (c) => c.hostel?.name }, { title: "Resident", render: (c) => c.student?.name }, { title: "Request", render: (c) => c.title }, { title: "Status", render: (c) => <StatusBadge status={c.status} /> }]} /></>)}</Load>
    </>
  );
}

export function AdminFacilities() {
  const q = useFetch("/admin/facilities");
  const [f, setF] = useState({ key: "", label: "", category: "" });
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const add = async () => { if (await run(() => api.post("/admin/facilities", { ...f, category: f.category || undefined }), "Facility added.")) { setF({ key: "", label: "", category: "" }); q.reload(); } };
  const toggle = async (x) => { if (await run(() => api.patch(`/admin/facilities/${x._id}/toggle`), "Updated.")) q.reload(); };
  const del = async (x) => { if (await confirm({ title: `Delete “${x.label}”?`, danger: true, confirmLabel: "Delete" }) && await run(() => api.delete(`/admin/facilities/${x._id}`), "Deleted.")) q.reload(); };
  return (
    <>
      <PageHeader title="Facilities catalogue" subtitle="Owners choose from these when describing their hostel." />
      <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-4 sm:items-end"><Input label="Key" placeholder="e.g. gym" value={f.key} onChange={(e) => setF({ ...f, key: e.target.value.toLowerCase() })} /><Input label="Label" placeholder="Gym" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /><Input label="Category" placeholder="common" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /><Button variant="accent" busy={busy} disabled={!f.key || !f.label} onClick={add}><Plus size={15} /> Add</Button></div>
      <Load q={q}>{() => (<><Table rows={q.data?.facilities || []} columns={[{ title: "Label", render: (x) => <b>{x.label}</b> }, { title: "Key", key: "key" }, { title: "Category", key: "category" }, { title: "Status", render: (x) => <StatusBadge status={x.isActive ? "active" : "hidden"} /> }, { title: "", render: (x) => <div className="flex gap-1.5"><Button size="sm" variant="outline" onClick={() => toggle(x)}>{x.isActive ? "Hide" : "Show"}</Button><Button size="sm" variant="ghost" onClick={() => del(x)}>Delete</Button></div> }]} /></>)}</Load>
    </>
  );
}

export function AdminLogs() {
  const [action, setAction] = useState("");
  const q = useFetch("/admin/logs", { action: action || undefined });
  return (
    <>
      <PageHeader title="Activity log" subtitle="Audit trail of important admin and owner actions." />
      <Select className="mb-4 max-w-xs" placeholder="All actions" options={["admin", "booking", "payment", "hostel", "document", "room", "invoice", "staff", "auth"]} value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter" />
      <Load q={q}>{() => (<><Table rows={q.data?.logs || []} empty="No activity." columns={[{ title: "Time", render: (l) => dateTime(l.createdAt) }, { title: "Actor", render: (l) => <>{l.actor?.name || "system"} <span className="text-xs text-navy-400">{l.actorRole}</span></> }, { title: "Action", render: (l) => <code className="text-xs">{l.action}</code> }, { title: "Details", render: (l) => <span className="text-xs text-navy-500">{l.meta ? JSON.stringify(l.meta).slice(0, 80) : ""}</span> }, { title: "IP", key: "ip" }]} /></>)}</Load>
    </>
  );
}
